// ============================================================================
// diamondback-autopilot.js  (Diamondback Coding LLC)
//
// Hands-off email. Three switches in the admin portal:
//
//   1. Lead follow-ups. Every new lead is enrolled the moment it arrives and
//      moves through the follow-up sequence on its own, until it opts out,
//      becomes a customer, books a call, is marked lost, or you pause it.
//   2. Client emails. Welcome when a lead becomes a client, a referral ask
//      30 days after the project completes, a check-up at six months and an
//      anniversary gift at one year.
//   3. Yearly calendar. Promotions and holiday emails go out on their dates
//      to the audience you choose (leads, clients or everyone).
//
// Plus a behaviour trigger: a lead who clicks a link in one of our emails and
// has not booked gets the "Still weighing it up?" packages email the next day,
// and you get a hot-lead alert.
//
// Safety rules, always on:
//   * never emails anyone who unsubscribed, said no to marketing on the
//     website, belongs to a CRM subscriber (their own leads), or has no email;
//   * one send per person per step, enforced by a unique key in the database,
//     so a restart or a second server can never double send;
//   * a frequency cap between marketing emails (3 days by default);
//   * only sends inside the send window (9 to 11 AM Central, by default);
//   * client emails only fire for events after you switch them on, so turning
//     it on does not email every past client at once.
//
//   const autopilot = require('./diamondback-autopilot')({ app, pool, authenticateToken,
//       sendTrackedEmail, sendDirectEmail, marketing, BASE_URL, SCHEDULING_URL });
// ============================================================================
'use strict';
const crypto = require('crypto');

const TZ = 'America/Chicago';
const LOCK_KEY = 778899;

const DEFAULTS = {
    followups: {
        enabled: false,
        enabledAt: null,
        since: null,
        includeExisting: false,
        steps: [
            { template: 'followup1', days: 3 },
            { template: 'followup2', days: 7 },
            { template: 'followup3', days: 14 },
        ],
        repeatTemplate: 'followupindefinite',
        repeatEveryDays: 90,
        initialForImported: true,
        pauseStatuses: ['qualified', 'pending', 'proposal', 'negotiation', 'in_conversation'],
        stopStatuses: ['lost', 'closed', 'won', 'converted', 'dead', 'customer', 'archived', 'spam'],
    },
    clients: {
        enabled: false,
        enabledAt: null,
        welcome: true,
        referralDays: 30, referral: true,
        checkupDays: 182, checkup: true,
        anniversaryDays: 365, anniversary: true,
    },
    triggers: {
        shortlist: true,          // clicked an email link, has not booked
        shortlistDelayHours: 20,
        hotLeadAlert: true,       // email you when a lead clicks
    },
    calendar: {
        enabled: false,
        enabledAt: null,
        entries: [
            { key: 'newyear',        template: 'newyear',         rule: { type: 'fixed', month: 1, day: 6 },  audience: 'everyone',  enabled: true },
            { key: 'valentines',     template: 'valentinessale',  rule: { type: 'fixed', month: 2, day: 2 },  audience: 'leads',     enabled: true },
            { key: 'spring',         template: 'springsale',      rule: { type: 'fixed', month: 3, day: 10 }, audience: 'leads',     enabled: true },
            { key: 'flash',          template: 'flashsale',       rule: { type: 'fixed', month: 6, day: 10 }, audience: 'leads',     enabled: true },
            { key: 'july4',          template: 'july4',           rule: { type: 'fixed', month: 7, day: 2 },  audience: 'everyone',  enabled: true },
            { key: 'flash-fall',     template: 'flashsale',       rule: { type: 'fixed', month: 9, day: 16 }, audience: 'leads',     enabled: false },
            { key: 'thanksgiving',   template: 'thanksgiving',    rule: { type: 'thanksgiving', offset: -2 }, audience: 'customers', enabled: true },
            { key: 'blackfriday',    template: 'blackfriday',     rule: { type: 'thanksgiving', offset: 1 },  audience: 'leads',     enabled: true },
            { key: 'smallbiz',       template: 'applaud',         rule: { type: 'thanksgiving', offset: 2 },  audience: 'everyone',  enabled: true },
            { key: 'holidays',       template: 'holidaygreeting', rule: { type: 'fixed', month: 12, day: 15 }, audience: 'everyone', enabled: true },
        ],
    },
    sending: {
        windowStart: 9, windowEnd: 11,      // hours, Central time
        followupDays: [1, 2, 3, 4, 5],      // Monday..Friday
        capDays: 3,                         // gap between marketing emails to one person
        batchSize: 150,                     // per run; the rest go on the next run
        dailySummary: true,
    },
};

module.exports = function initAutopilot({ app, pool, authenticateToken, sendTrackedEmail, sendDirectEmail, marketing, BASE_URL, SCHEDULING_URL }) {
    const SITE = String(BASE_URL || 'https://diamondbackcoding.com').replace(/\/$/, '');
    const SCHED = SCHEDULING_URL || `${SITE}/schedule.html`;

    // ----------------------------------------------------------------- schema
    let ready = null;
    function ensure() {
        if (!ready) {
            ready = pool.query(`
                CREATE TABLE IF NOT EXISTS autopilot_settings (
                    id INTEGER PRIMARY KEY DEFAULT 1, data JSONB NOT NULL DEFAULT '{}'::jsonb,
                    updated_at TIMESTAMP DEFAULT NOW(), CHECK (id = 1));
                CREATE TABLE IF NOT EXISTS autopilot_sends (
                    id SERIAL PRIMARY KEY, lead_id INTEGER NOT NULL, send_key VARCHAR(80) NOT NULL,
                    kind VARCHAR(20) NOT NULL, template VARCHAR(60) NOT NULL, subject TEXT,
                    status VARCHAR(20) NOT NULL DEFAULT 'sending', error TEXT,
                    created_at TIMESTAMP DEFAULT NOW(), sent_at TIMESTAMP,
                    UNIQUE (lead_id, send_key));
                CREATE INDEX IF NOT EXISTS idx_autopilot_sends_lead ON autopilot_sends(lead_id, sent_at DESC);
                CREATE INDEX IF NOT EXISTS idx_autopilot_sends_time ON autopilot_sends(created_at DESC);
                CREATE TABLE IF NOT EXISTS autopilot_runs (
                    id SERIAL PRIMARY KEY, started_at TIMESTAMP DEFAULT NOW(), finished_at TIMESTAMP,
                    source VARCHAR(20), sent INTEGER DEFAULT 0, failed INTEGER DEFAULT 0, skipped INTEGER DEFAULT 0,
                    note TEXT);
                ALTER TABLE leads ADD COLUMN IF NOT EXISTS autopilot_paused BOOLEAN DEFAULT FALSE;
                INSERT INTO autopilot_settings (id, data) VALUES (1, '{}'::jsonb) ON CONFLICT (id) DO NOTHING;
            `).catch((e) => { ready = null; console.error('[AUTOPILOT] schema:', e.message); throw e; });
        }
        return ready;
    }
    ensure().catch(() => {});

    // --------------------------------------------------------------- settings
    function merge(base, over) {
        if (Array.isArray(base)) return Array.isArray(over) ? over : base;
        if (base && typeof base === 'object') {
            const out = {};
            for (const k of new Set([...Object.keys(base), ...Object.keys(over || {})])) {
                out[k] = over && k in over ? merge(base[k], over[k]) : base[k];
            }
            return out;
        }
        return over === undefined ? base : over;
    }
    async function getSettings() {
        await ensure();
        const r = await pool.query('SELECT data FROM autopilot_settings WHERE id = 1');
        return merge(DEFAULTS, (r.rows[0] && r.rows[0].data) || {});
    }
    async function saveSettings(next) {
        const cur = await getSettings();
        const merged = merge(cur, next || {});
        // Record when each switch was turned on: the client journey and the
        // "existing leads" rule only act on events after this moment.
        for (const k of ['followups', 'clients', 'calendar']) {
            if (merged[k].enabled) merged[k].enabledAt = cur[k].enabled && cur[k].enabledAt ? cur[k].enabledAt : new Date().toISOString();
            else merged[k].enabledAt = null;
        }
        // New leads are enrolled from the first time follow-ups were switched on,
        // so pausing autopilot for a week does not strand that week's leads.
        merged.followups.since = cur.followups.since || (merged.followups.enabled ? merged.followups.enabledAt : null);
        // keep values sane
        const s = merged.sending;
        s.windowStart = clampInt(s.windowStart, 0, 23, 9); s.windowEnd = clampInt(s.windowEnd, s.windowStart + 1, 24, 11);
        s.capDays = clampInt(s.capDays, 0, 30, 3); s.batchSize = clampInt(s.batchSize, 10, 1000, 150);
        merged.followups.steps = (merged.followups.steps || []).filter(x => x && marketing.TEMPLATES[x.template])
            .map(x => ({ template: x.template, days: clampInt(x.days, 1, 365, 7) })).slice(0, 8);
        merged.followups.repeatEveryDays = clampInt(merged.followups.repeatEveryDays, 0, 365, 90);
        await pool.query('UPDATE autopilot_settings SET data = $1, updated_at = NOW() WHERE id = 1', [JSON.stringify(merged)]);
        return merged;
    }
    const clampInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

    // ------------------------------------------------------------- time helpers
    function chicago(d = new Date()) {
        const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false, weekday: 'short' })
            .formatToParts(d).reduce((o, p) => (o[p.type] = p.value, o), {});
        const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[parts.weekday];
        return { y: +parts.year, m: +parts.month, d: +parts.day, h: +parts.hour % 24, wd, ymd: `${parts.year}-${parts.month}-${parts.day}` };
    }
    function ymd(y, m, d) { return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
    function dateFor(rule, year) {
        if (!rule) return null;
        if (rule.type === 'fixed') return ymd(year, rule.month, rule.day);
        if (rule.type === 'thanksgiving') {
            // fourth Thursday of November
            const first = new Date(Date.UTC(year, 10, 1)).getUTCDay();
            const day = 1 + ((4 - first + 7) % 7) + 21 + (rule.offset || 0);
            const dt = new Date(Date.UTC(year, 10, day));
            return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
        }
        if (rule.type === 'nth') {
            // rule.n-th rule.weekday (0=Sun) of rule.month; n = -1 for the last one
            let dt;
            if (rule.n > 0) {
                const first = new Date(Date.UTC(year, rule.month - 1, 1)).getUTCDay();
                dt = new Date(Date.UTC(year, rule.month - 1, 1 + ((rule.weekday - first + 7) % 7) + (rule.n - 1) * 7 + (rule.offset || 0)));
            } else {
                const last = new Date(Date.UTC(year, rule.month, 0));
                dt = new Date(Date.UTC(year, rule.month - 1, last.getUTCDate() - ((last.getUTCDay() - rule.weekday + 7) % 7) + (rule.offset || 0)));
            }
            return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
        }
        return null;
    }
    const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

    // ----------------------------------------------------------- who is eligible
    const NOT_OURS = `(l.source IS NULL OR l.source NOT IN ('crm-portal','company-user'))
        AND l.client_portal_id IS NULL AND l.individual_owner_id IS NULL`;
    const REACHABLE = `l.email IS NOT NULL AND l.email <> '' AND COALESCE(l.unsubscribed, FALSE) = FALSE
        AND l.marketing_consent IS DISTINCT FROM FALSE AND COALESCE(l.autopilot_paused, FALSE) = FALSE`;

    async function token(lead) {
        if (lead.unsubscribe_token) return lead.unsubscribe_token;
        const t = crypto.randomBytes(32).toString('hex');
        await pool.query('UPDATE leads SET unsubscribe_token = $1 WHERE id = $2', [t, lead.id]);
        return t;
    }
    async function recentlyMarketed(leadId, capDays) {
        if (!capDays) return false;
        const r = await pool.query(
            `SELECT 1 FROM autopilot_sends WHERE lead_id = $1 AND status = 'sent' AND kind <> 'alert' AND sent_at > NOW() - ($2 || ' days')::interval LIMIT 1`,
            [leadId, String(capDays)]);
        return !!r.rows.length;
    }

    /** Claim a (lead, key) slot, send, record the outcome. Returns 'sent' | 'dup' | 'failed'. */
    async function send(lead, key, kind, template, dryRun, out) {
        if (dryRun) { out.preview.push({ leadId: lead.id, name: lead.name, email: lead.email, kind, template, key }); return 'sent'; }
        const claim = await pool.query(
            `INSERT INTO autopilot_sends (lead_id, send_key, kind, template) VALUES ($1,$2,$3,$4)
             ON CONFLICT (lead_id, send_key) DO NOTHING RETURNING id`, [lead.id, key, kind, template]);
        if (!claim.rows.length) return 'dup';
        const id = claim.rows[0].id;
        try {
            const unsub = await token(lead);
            const r = marketing.render(template, {
                lead: { name: lead.name, email: lead.email, company: lead.company },
                unsubscribeUrl: `${SITE}/api/unsubscribe/${unsub}`,
                schedulingUrl: SCHED, portalUrl: `${SITE}/customer_portal.html`, siteUrl: SITE,
            });
            await sendTrackedEmail({
                leadId: lead.id, to: lead.email, subject: r.subject, html: r.html,
                isMarketing: kind !== 'followup', emailType: 'autopilot-' + kind,
            });
            await pool.query(`UPDATE autopilot_sends SET status='sent', sent_at=NOW(), subject=$2 WHERE id=$1`, [id, r.subject]);
            out.sent.push({ leadId: lead.id, email: lead.email, template, kind });
            return 'sent';
        } catch (e) {
            await pool.query(`UPDATE autopilot_sends SET status='failed', error=$2 WHERE id=$1`, [id, String(e.message).slice(0, 500)]);
            out.failed.push({ leadId: lead.id, email: lead.email, template, error: e.message });
            return 'failed';
        }
    }

    // ---------------------------------------------------------- lead sequence
    async function runFollowups(S, now, dryRun, out, budget) {
        const F = S.followups;
        if (!F.enabled) return;
        if (!S.sending.followupDays.includes(now.wd)) { out.notes.push('Follow-ups only go out on the chosen weekdays.'); return; }
        const since = F.includeExisting ? '1970-01-01' : (F.since || F.enabledAt || new Date().toISOString());
        const stop = F.stopStatuses.map(x => String(x).toLowerCase());
        const pause = F.pauseStatuses.map(x => String(x).toLowerCase());
        const leads = (await pool.query(`
            SELECT l.id, l.name, l.email, l.company, l.source, l.status, l.created_at, l.last_contact_date,
                   l.unsubscribe_token, COALESCE(l.follow_up_count,0) AS follow_up_count,
                   EXTRACT(EPOCH FROM (NOW() - (SELECT MAX(sent_at) FROM autopilot_sends s WHERE s.lead_id = l.id AND s.kind = 'followup' AND s.status='sent'))) AS step_age,
                   EXTRACT(EPOCH FROM (NOW() - l.last_contact_date::timestamp)) AS contact_age,
                   EXTRACT(EPOCH FROM (NOW() - l.created_at)) AS created_age,
                   (SELECT COUNT(*) FROM autopilot_sends s WHERE s.lead_id = l.id AND s.kind = 'followup' AND s.status='sent') AS steps_done,
                   (SELECT COUNT(*) FROM email_log e WHERE e.lead_id = l.id) AS emails_ever,
                   EXISTS (SELECT 1 FROM appointments a WHERE (a.lead_id = l.id OR LOWER(a.lead_email) = LOWER(l.email))
                           AND COALESCE(a.status,'scheduled') IN ('scheduled','confirmed','rescheduled','completed')
                           AND a.scheduled_time > NOW() - INTERVAL '21 days') AS has_call,
                   EXISTS (SELECT 1 FROM auto_campaigns ac WHERE ac.lead_id = l.id AND ac.is_active = TRUE) AS on_custom_campaign
              FROM leads l
             WHERE ${NOT_OURS} AND ${REACHABLE}
               AND COALESCE(l.is_customer, FALSE) = FALSE
               AND l.created_at >= ($1::timestamptz)::timestamp
             ORDER BY l.created_at ASC
             LIMIT 2000`, [since])).rows;

        for (const l of leads) {
            if (budget.left <= 0) { out.notes.push('Batch limit reached; the rest go out on the next run.'); return; }
            const st = String(l.status || 'new').toLowerCase();
            if (stop.includes(st)) { out.skipped.push({ leadId: l.id, why: 'status ' + st }); continue; }
            if (pause.includes(st)) { out.skipped.push({ leadId: l.id, why: 'in conversation (' + st + ')' }); continue; }
            if (l.has_call) { out.skipped.push({ leadId: l.id, why: 'call booked' }); continue; }
            if (l.on_custom_campaign) { out.skipped.push({ leadId: l.id, why: 'on a custom campaign' }); continue; }

            const inbound = !l.source || ['website', 'scheduling', 'contact', 'contact-form', 'chat'].includes(String(l.source).toLowerCase());
            const done = Number(l.steps_done) || 0;
            // The clock restarts whenever anyone emailed them; before that it runs from when the lead arrived.
            const ages = [l.step_age, l.contact_age].filter(v => v != null).map(Number);
            const ageDays = (ages.length ? Math.min(...ages) : Number(l.created_age)) / 86400;

            let template = null, key = null;
            if (done === 0 && F.initialForImported && !inbound && Number(l.emails_ever) === 0) {
                template = 'initial'; key = 'seq:initial';
            } else {
                // steps already sent, counting the initial outreach as step zero
                const sentKeys = (await pool.query(`SELECT send_key FROM autopilot_sends WHERE lead_id=$1 AND kind='followup' AND status='sent'`, [l.id])).rows.map(r => r.send_key);
                const nextIdx = F.steps.findIndex((_, i) => !sentKeys.includes('seq:' + (i + 1)));
                if (nextIdx >= 0) {
                    if (ageDays >= F.steps[nextIdx].days) { template = F.steps[nextIdx].template; key = 'seq:' + (nextIdx + 1); }
                } else if (F.repeatEveryDays > 0 && F.repeatTemplate && ageDays >= F.repeatEveryDays) {
                    template = F.repeatTemplate; key = 'seq:repeat:' + now.ymd;
                }
            }
            if (!template) continue;
            const r = await send(l, key, 'followup', template, dryRun, out);
            if (r === 'sent') budget.left--;
        }
    }

    // ------------------------------------------------------- behaviour trigger
    async function runTriggers(S, now, dryRun, out, budget) {
        const T = S.triggers;
        if (!S.followups.enabled || (!T.shortlist && !T.hotLeadAlert)) return;
        const rows = (await pool.query(`
            SELECT l.id, l.name, l.email, l.company, l.unsubscribe_token, MAX(e.clicked_at) AS clicked_at, EXTRACT(EPOCH FROM (NOW() - MAX(e.clicked_at))) AS click_age
              FROM email_log e JOIN leads l ON l.id = e.lead_id
             WHERE e.clicked_at > NOW() - INTERVAL '5 days'
               AND ${NOT_OURS} AND ${REACHABLE} AND COALESCE(l.is_customer, FALSE) = FALSE
               AND NOT EXISTS (SELECT 1 FROM appointments a WHERE (a.lead_id = l.id OR LOWER(a.lead_email) = LOWER(l.email)) AND a.scheduled_time > NOW() - INTERVAL '21 days')
             GROUP BY l.id`)).rows;
        for (const l of rows) {
            const clicked = new Date(l.clicked_at);
            if (T.hotLeadAlert && !dryRun) {
                const k = await pool.query(`INSERT INTO autopilot_sends (lead_id, send_key, kind, template, status, sent_at)
                    VALUES ($1, $2, 'alert', 'hot-lead', 'sent', NOW()) ON CONFLICT DO NOTHING RETURNING id`, [l.id, 'alert:click:' + clicked.toISOString().slice(0, 10)]);
                if (k.rows.length) out.alerts.push({ leadId: l.id, name: l.name, email: l.email, at: clicked });
            }
            if (T.shortlist && budget.left > 0 && Number(l.click_age) / 3600 >= T.shortlistDelayHours) {
                const had = await pool.query(`SELECT 1 FROM autopilot_sends WHERE lead_id=$1 AND template='shortlist' AND status='sent' AND sent_at > NOW() - INTERVAL '60 days'`, [l.id]);
                if (had.rows.length || await recentlyMarketed(l.id, 1)) continue;
                const r = await send(l, 'trig:shortlist:' + now.ymd, 'trigger', 'shortlist', dryRun, out);
                if (r === 'sent') budget.left--;
            }
        }
    }

    // ---------------------------------------------------------- client journey
    async function runClients(S, now, dryRun, out, budget) {
        const C = S.clients;
        if (!C.enabled || !C.enabledAt) return;
        const on = new Date(C.enabledAt);
        const clients = (await pool.query(`
            SELECT l.id, l.name, l.email, l.company, l.unsubscribe_token,
                   EXTRACT(EPOCH FROM (NOW() - COALESCE(l.client_account_created_at, l.portal_welcome_sent_at, l.updated_at, l.created_at))) AS became_client,
                   EXTRACT(EPOCH FROM (NOW() - (SELECT MAX(sa.completed_at) FROM sales_agreements sa WHERE sa.lead_id = l.id AND sa.completed_at IS NOT NULL))) AS completed_at
              FROM leads l
             WHERE COALESCE(l.is_customer, FALSE) = TRUE AND ${NOT_OURS} AND ${REACHABLE}`)).rows;
        const steps = [
            C.welcome && { key: 'client:welcome', template: 'welcome', from: 'became_client', days: 0 },
            C.referral && { key: 'client:referral', template: 'referral', from: 'completed_at', days: C.referralDays },
            C.checkup && { key: 'client:checkup', template: 'checkup', from: 'completed_at', days: C.checkupDays },
            C.anniversary && { key: 'client:anniversary', template: 'anniversary', from: 'completed_at', days: C.anniversaryDays },
        ].filter(Boolean);
        for (const l of clients) {
            for (const st of steps) {
                if (budget.left <= 0) return;
                if (l[st.from] == null) continue;
                // seconds since the event, measured by the database clock, so
                // server and database time zones never disagree
                const due = new Date(Date.now() - Number(l[st.from]) * 1000 + st.days * 864e5);
                if (due > new Date() || due < on) continue;       // not yet, or happened before you switched it on
                if (st.template !== 'welcome' && await recentlyMarketed(l.id, S.sending.capDays)) continue;
                const r = await send(l, st.key, 'client', st.template, dryRun, out);
                if (r === 'sent') budget.left--;
            }
        }
    }

    // --------------------------------------------------------- yearly calendar
    function calendarFor(S, year) {
        return (S.calendar.entries || []).map(e => ({ ...e, date: dateFor(e.rule, year) })).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    }
    async function audience(kind) {
        const where = kind === 'customers' ? 'COALESCE(l.is_customer,FALSE) = TRUE'
            : kind === 'leads' ? `COALESCE(l.is_customer,FALSE) = FALSE AND LOWER(COALESCE(l.status,'new')) NOT IN ('lost','dead','spam','archived')`
            : `LOWER(COALESCE(l.status,'new')) NOT IN ('lost','dead','spam','archived')`;
        return (await pool.query(`SELECT l.id, l.name, l.email, l.company, l.unsubscribe_token FROM leads l
            WHERE ${where} AND ${NOT_OURS} AND ${REACHABLE} ORDER BY l.id`)).rows;
    }
    async function runCalendar(S, now, dryRun, out, budget) {
        if (!S.calendar.enabled) return;
        for (const e of calendarFor(S, now.y)) {
            if (!e.enabled || !e.date || !marketing.TEMPLATES[e.template]) continue;
            const late = daysBetween(e.date, now.ymd);
            if (late < 0 || late > 3) continue;           // its day, or up to 3 days after if a run was missed
            const key = `camp:${now.y}:${e.key}`;
            for (const l of await audience(e.audience)) {
                if (budget.left <= 0) { out.notes.push('Batch limit reached; the rest go out on the next run.'); return; }
                const done = await pool.query('SELECT 1 FROM autopilot_sends WHERE lead_id=$1 AND send_key=$2', [l.id, key]);
                if (done.rows.length) continue;
                if (await recentlyMarketed(l.id, Math.min(S.sending.capDays, 2))) { out.skipped.push({ leadId: l.id, why: 'emailed recently' }); continue; }
                const r = await send(l, key, 'campaign', e.template, dryRun, out);
                if (r === 'sent') budget.left--;
            }
        }
    }

    // ------------------------------------------------------------------ runner
    let running = false;
    async function run({ source = 'timer', force = false, dryRun = false } = {}) {
        await ensure();
        const S = await getSettings();
        const now = chicago();
        const out = { sent: [], failed: [], skipped: [], preview: [], alerts: [], notes: [], inWindow: true };
        const anyOn = S.followups.enabled || S.clients.enabled || S.calendar.enabled;
        if (!anyOn && !dryRun) { out.notes.push('Autopilot is off.'); return out; }
        if (!force && !dryRun && (now.h < S.sending.windowStart || now.h >= S.sending.windowEnd)) {
            out.inWindow = false; out.notes.push('Outside the send window.'); return out;
        }
        if (running) { out.notes.push('Already running.'); return out; }
        running = true;
        const lock = await pool.connect();
        let got = false, runId = null;
        try {
            got = (await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])).rows[0].ok;
            if (!got) { out.notes.push('Another server is running autopilot right now.'); return out; }
            if (!dryRun) runId = (await pool.query(`INSERT INTO autopilot_runs (source) VALUES ($1) RETURNING id`, [source])).rows[0].id;
            const budget = { left: S.sending.batchSize };
            const sim = dryRun ? { ...S, followups: { ...S.followups, enabled: true, enabledAt: S.followups.enabledAt || new Date(0).toISOString() },
                clients: { ...S.clients, enabled: true, enabledAt: S.clients.enabledAt || new Date().toISOString() },
                calendar: { ...S.calendar, enabled: true } } : S;
            await runFollowups(sim, now, dryRun, out, budget);
            await runTriggers(sim, now, dryRun, out, budget);
            await runClients(sim, now, dryRun, out, budget);
            await runCalendar(sim, now, dryRun, out, budget);
            if (!dryRun && out.alerts.length) await alertHotLeads(out.alerts).catch(e => out.notes.push('Alert email failed: ' + e.message));
            if (!dryRun && S.sending.dailySummary && (out.sent.length || out.failed.length)) await summary(out).catch(() => {});
            return out;
        } finally {
            if (runId) await pool.query(`UPDATE autopilot_runs SET finished_at=NOW(), sent=$2, failed=$3, skipped=$4, note=$5 WHERE id=$1`,
                [runId, out.sent.length, out.failed.length, out.skipped.length, out.notes.join(' ').slice(0, 500)]).catch(() => {});
            if (got) await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
            lock.release(); running = false;
        }
    }

    function adminEmail() {
        try { return require('./diamondback-documents').COMPANY.email; } catch (_) { return process.env.ADMIN_EMAIL || 'contact@diamondbackcoding.com'; }
    }
    async function alertHotLeads(list) {
        const E = require('./diamondback-email');
        const html = E.layout({
            eyebrow: 'Autopilot', title: list.length === 1 ? `${list[0].name || list[0].email} is looking` : `${list.length} leads are looking`,
            intro: 'These leads clicked a link in one of your emails and have not booked a call. A quick personal reply now is worth more than any automated email.',
            body: E.summary(list.map(x => [x.name || 'Lead', x.email])),
            cta: { url: `${SITE}/admin_portal.html`, label: 'Open the admin portal' },
            reason: 'Sent by autopilot because hot-lead alerts are on.',
        });
        await sendDirectEmail({ to: adminEmail(), subject: list.length === 1 ? `Hot lead: ${list[0].name || list[0].email} clicked your email` : `${list.length} hot leads clicked your emails`, html, emailType: 'autopilot-alert' });
    }
    async function summary(out) {
        const E = require('./diamondback-email');
        const by = {};
        out.sent.forEach(s => { by[s.template] = (by[s.template] || 0) + 1; });
        const label = (k) => (marketing.TEMPLATES[k] && marketing.TEMPLATES[k].label) || k;
        const html = E.layout({
            eyebrow: 'Autopilot', title: `Autopilot sent ${out.sent.length} email${out.sent.length === 1 ? '' : 's'} today`,
            body: E.summary(Object.entries(by).map(([k, n]) => [label(k), String(n)])) +
                  (out.failed.length ? E.callout(`${out.failed.length} could not be sent. The details are on the Autopilot page.`, { tone: 'attention' }) : ''),
            cta: { url: `${SITE}/admin_portal.html`, label: 'See the details' },
            reason: 'Sent by autopilot because the daily summary is on. Turn it off on the Autopilot page.',
        });
        await sendDirectEmail({ to: adminEmail(), subject: `Autopilot: ${out.sent.length} sent today`, html, emailType: 'autopilot-summary' });
    }

    // Upcoming: what the next 30 days of the calendar look like.
    async function upcoming(S) {
        const now = chicago(); const list = [];
        for (const y of [now.y, now.y + 1]) {
            for (const e of calendarFor(S, y)) {
                const d = daysBetween(now.ymd, e.date);
                if (d >= 0 && d <= 60) list.push({ ...e, inDays: d });
            }
        }
        const counts = {};
        for (const a of ['leads', 'customers', 'everyone']) counts[a] = (await audience(a)).length;
        return list.map(e => ({ ...e, audienceSize: counts[e.audience] || 0 }));
    }

    // ------------------------------------------------------------------ routes
    // Settings must never come from a cache, or a saved change can look lost.
    app.use('/api/autopilot', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
    async function updatedAt() { const r = await pool.query('SELECT updated_at FROM autopilot_settings WHERE id = 1'); return r.rows[0] && r.rows[0].updated_at; }

    app.get('/api/autopilot', authenticateToken, async (req, res) => {
        try {
            const S = await getSettings();
            const now = chicago();
            const [recent, stats, runs, enrolled] = await Promise.all([
                pool.query(`SELECT s.*, l.name, l.email FROM autopilot_sends s LEFT JOIN leads l ON l.id = s.lead_id
                             WHERE s.kind <> 'alert' ORDER BY s.created_at DESC LIMIT 60`),
                pool.query(`SELECT kind, COUNT(*) FILTER (WHERE status='sent' AND sent_at > NOW() - INTERVAL '30 days') AS sent30,
                                   COUNT(*) FILTER (WHERE status='failed' AND created_at > NOW() - INTERVAL '30 days') AS failed30
                              FROM autopilot_sends GROUP BY kind`),
                pool.query(`SELECT * FROM autopilot_runs ORDER BY id DESC LIMIT 5`),
                pool.query(`SELECT COUNT(*)::int AS n FROM leads l WHERE ${NOT_OURS} AND ${REACHABLE} AND COALESCE(l.is_customer,FALSE)=FALSE
                             AND LOWER(COALESCE(l.status,'new')) IN ('new','contacted')`),
            ]);
            res.json({
                success: true, settings: S,
                templates: marketing.list(),
                // each entry at its next date: this year's if it is today or later (or
                // within the 3 day catch-up), otherwise next year's
                calendar: calendarFor(S, now.y).map((e, i) => {
                    if (e.date && daysBetween(e.date, now.ymd) > 3) return { ...e, date: dateFor(e.rule, now.y + 1) };
                    return e;
                }).sort((a, b) => (a.date || '').localeCompare(b.date || '')),
                upcoming: await upcoming(S),
                recent: recent.rows, stats: stats.rows, runs: runs.rows, enrolled: enrolled.rows[0].n, updatedAt: await updatedAt(),
                now: { ...now, inWindow: now.h >= S.sending.windowStart && now.h < S.sending.windowEnd },
            });
        } catch (e) { console.error('[AUTOPILOT] get:', e); res.status(500).json({ success: false, message: e.message }); }
    });
    app.put('/api/autopilot', authenticateToken, async (req, res) => {
        try {
            const S = await saveSettings((req.body || {}).settings || req.body || {});
            res.json({ success: true, settings: S, updatedAt: await updatedAt() });
        } catch (e) {
            console.error('[AUTOPILOT] save failed:', e);
            res.status(500).json({ success: false, message: 'Could not save: ' + e.message });
        }
    });
    app.post('/api/autopilot/run', authenticateToken, async (req, res) => {
        try {
            const b = req.body || {};
            const out = await run({ source: 'admin', force: true, dryRun: !!b.dryRun });
            res.json({ success: true, result: { sent: out.sent.length, failed: out.failed, preview: out.preview.slice(0, 300), previewCount: out.preview.length, skipped: out.skipped.length, notes: out.notes, alerts: out.alerts.length } });
        } catch (e) { console.error('[AUTOPILOT] run:', e); res.status(500).json({ success: false, message: e.message }); }
    });
    app.get('/api/autopilot/preview/:template', authenticateToken, (req, res) => {
        try {
            const r = marketing.render(req.params.template, { lead: { name: 'Jordan Mills', company: 'Jordan Roofing' }, unsubscribeUrl: `${SITE}/api/unsubscribe/preview`, schedulingUrl: SCHED, siteUrl: SITE });
            res.json({ success: true, subject: r.subject, html: r.html });
        } catch (e) { res.status(400).json({ success: false, message: e.message }); }
    });
    app.post('/api/autopilot/lead/:id/pause', authenticateToken, async (req, res) => {
        try {
            await ensure();
            const paused = !!(req.body || {}).paused;
            await pool.query('UPDATE leads SET autopilot_paused = $1 WHERE id = $2', [paused, req.params.id]);
            res.json({ success: true, paused });
        } catch (e) { res.status(500).json({ success: false, message: e.message }); }
    });
    app.get('/api/autopilot/lead/:id', authenticateToken, async (req, res) => {
        try {
            await ensure();
            const l = (await pool.query('SELECT id, autopilot_paused FROM leads WHERE id=$1', [req.params.id])).rows[0];
            const s = await pool.query('SELECT send_key, template, kind, status, sent_at, created_at FROM autopilot_sends WHERE lead_id=$1 ORDER BY created_at DESC', [req.params.id]);
            res.json({ success: true, paused: !!(l && l.autopilot_paused), sends: s.rows });
        } catch (e) { res.status(500).json({ success: false, message: e.message }); }
    });
    app.post('/api/cron/autopilot', async (req, res) => {
        const t = req.headers['x-cron-token'] || (req.query || {}).token;
        if (!process.env.CRON_TOKEN || t !== process.env.CRON_TOKEN) return res.status(401).json({ success: false, message: 'Invalid cron token.' });
        try {
            const out = await run({ source: 'cron', force: (req.query || {}).force === '1' });
            res.json({ success: true, sent: out.sent.length, failed: out.failed.length, notes: out.notes });
        } catch (e) { res.status(500).json({ success: false, message: e.message }); }
    });

    // --------------------------------------------------------------- scheduler
    // Checks every 10 minutes; sends only inside the window. Set
    // AUTOPILOT_SCHEDULER=off to rely on the cron route instead.
    if (String(process.env.AUTOPILOT_SCHEDULER || 'on').toLowerCase() !== 'off') {
        const tick = () => run({ source: 'timer' }).then(o => {
            if (o.sent.length || o.failed.length) console.log(`[AUTOPILOT] sent ${o.sent.length}, failed ${o.failed.length}`);
        }).catch(e => console.error('[AUTOPILOT] run failed:', e.message));
        setTimeout(tick, 60 * 1000).unref?.();
        setInterval(tick, 10 * 60 * 1000).unref?.();
        console.log('[AUTOPILOT] scheduler on (every 10 minutes, inside the send window)');
    }

    return { run, getSettings, saveSettings, dateFor, calendarFor, DEFAULTS };
};
