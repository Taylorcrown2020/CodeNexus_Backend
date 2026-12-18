/* =====================================================================
   diamondback-consent.js  —  data and cookie consent records
   ---------------------------------------------------------------------
   Public:  POST /api/public/consent       a visitor's choice from the banner
   Admin:   GET  /api/admin/consent        stats + log (filter, search, page)
            GET  /api/admin/consent/export CSV of the log
            GET  /api/admin/consent/lead/:id   one lead's consent history

   Every choice is stored as its own row (an audit trail, never edited). A
   lead is linked to the visitor who submitted the contact form, using the
   first-party "db_consent" cookie the banner sets, and the lead's latest
   choice is copied onto the lead so the rest of the app can respect it:

     marketing declined  ->  no email open pixel, no click tracking,
                             no source/referrer attribution for that lead
     analytics declined  ->  Google Analytics never loads (browser side)

   IP addresses are not stored. A salted hash is kept so repeated abuse can
   be spotted, plus the first three parts of an IPv4 address (city-level at
   most) for the record of where consent came from.
   ===================================================================== */
'use strict';
const crypto = require('crypto');

const POLICY_VERSION = '2026-12';
const SALT = process.env.CONSENT_SALT || process.env.JWT_SECRET || 'diamondback-consent';

module.exports = function initConsent({ app, pool, authenticateToken, sendEmail, emailDesign, BASE_URL = 'https://diamondbackcoding.com' }) {

    // ------------------------------------------------------------ helpers
    function clientIp(req) {
        const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        return (fwd || req.ip || (req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, '');
    }
    function ipHash(ip) {
        return ip ? crypto.createHash('sha256').update(SALT + '|' + ip).digest('hex').slice(0, 32) : null;
    }
    function ipCoarse(ip) {
        if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.split('.').slice(0, 3).join('.') + '.0';
        if (ip.includes(':')) return ip.split(':').slice(0, 3).join(':') + '::';
        return null;
    }
    function parseConsentCookie(req) {
        const m = String(req.headers.cookie || '').match(/(?:^|;\s*)db_consent=([^;]*)/);
        if (!m) return null;
        const out = {};
        try {
            decodeURIComponent(m[1]).split('&').forEach((kv) => {
                const [k, ...v] = kv.split('=');
                if (k) out[k] = v.join('=');
            });
        } catch (_) { return null; }
        if (!out.id || !/^[A-Za-z0-9-]{6,64}$/.test(out.id)) return null;
        return {
            visitorId: out.id,
            analytics: out.a === '1',
            marketing: out.m === '1',
            decision: ['accepted', 'declined', 'custom'].includes(out.d) ? out.d : null,
            policyVersion: out.v || null,
        };
    }
    function summarise(analytics, marketing) {
        return analytics && marketing ? 'accepted' : (!analytics && !marketing ? 'declined' : 'custom');
    }

    // Small in-memory throttle: the endpoint is public.
    const hits = new Map();
    function throttled(key) {
        const now = Date.now();
        const h = (hits.get(key) || []).filter((t) => now - t < 60000);
        h.push(now); hits.set(key, h);
        if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k);
        return h.length > 30;
    }

    async function copyToLead(leadId, c) {
        await pool.query(
            `UPDATE leads SET consent_visitor_id = COALESCE($2, consent_visitor_id),
                              tracking_consent   = $3,
                              analytics_consent  = $4,
                              marketing_consent  = $5,
                              consent_updated_at = NOW()
              WHERE id = $1`,
            [leadId, c.visitorId || null, summarise(c.analytics, c.marketing), !!c.analytics, !!c.marketing]
        );
    }

    // ------------------------------------------------------------ public: record a choice
    app.post('/api/public/consent', async (req, res) => {
        try {
            const b = req.body || {};
            const visitorId = String(b.visitorId || '');
            if (!/^[A-Za-z0-9-]{6,64}$/.test(visitorId)) {
                return res.status(400).json({ success: false, message: 'Invalid visitor id.' });
            }
            const ip = clientIp(req);
            if (throttled(ipHash(ip) || visitorId)) return res.status(429).json({ success: false, message: 'Too many requests.' });

            const gpc = b.gpc === true || req.headers['sec-gpc'] === '1';
            const analytics = b.analytics === true;
            const marketing = b.marketing === true && !gpc;
            const decision = summarise(analytics, marketing);
            const clip = (v, n) => (v == null ? null : String(v).slice(0, n));

            // Is this visitor already a known lead? Then their choice follows them.
            const linked = (await pool.query(
                'SELECT id FROM leads WHERE consent_visitor_id = $1 ORDER BY id DESC LIMIT 1', [visitorId]
            ).catch(() => ({ rows: [] }))).rows[0];

            await pool.query(
                `INSERT INTO consent_records
                   (visitor_id, decision, analytics, marketing, gpc, policy_version, page, source,
                    user_agent, ip_hash, ip_coarse, lead_id)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
                [visitorId, decision, analytics, marketing, gpc, clip(b.policyVersion || POLICY_VERSION, 20),
                 clip(b.page, 300), marketing ? clip(b.source, 200) : null,
                 clip(req.headers['user-agent'], 400), ipHash(ip), ipCoarse(ip), linked ? linked.id : null]
            );
            if (linked) await copyToLead(linked.id, { visitorId, analytics, marketing });
            res.json({ success: true, decision });
        } catch (e) {
            console.error('[CONSENT] record failed:', e.message);
            res.status(500).json({ success: false, message: 'Could not save your choice.' });
        }
    });

    // ------------------------------------------------------------ link the contact form to the choice
    // Mounted ahead of the existing POST /api/leads handler. It changes
    // nothing about that handler: once the response has gone out, it finds the
    // lead by email and records the visitor's choice on it.
    app.post('/api/leads', (req, res, next) => {
        if (req.headers.authorization) return next();          // admin-created leads: no browser consent
        const c = parseConsentCookie(req);
        const email = req.body && req.body.email;
        res.on('finish', async () => {
            if (res.statusCode >= 300 || !email) return;
            try {
                const lead = (await pool.query('SELECT id FROM leads WHERE LOWER(email) = LOWER($1) ORDER BY id DESC LIMIT 1', [email])).rows[0];
                if (!lead) return;
                if (c) {
                    await copyToLead(lead.id, c);
                    await pool.query('UPDATE consent_records SET lead_id = $1 WHERE visitor_id = $2 AND lead_id IS NULL', [lead.id, c.visitorId]);
                } else {
                    // No banner answer yet (or cookies blocked): treat as not consented.
                    await pool.query(
                        `UPDATE leads SET tracking_consent = COALESCE(tracking_consent, 'none'),
                                          marketing_consent = COALESCE(marketing_consent, FALSE),
                                          analytics_consent = COALESCE(analytics_consent, FALSE)
                          WHERE id = $1`, [lead.id]);
                }
            } catch (e) {
                console.warn('[CONSENT] could not link lead:', e.message);
            }
        });
        next();
    });

    // ------------------------------------------------------------ used by email sending
    /**
     * May this lead's emails carry open/click tracking?
     * Only with marketing consent from the banner. Leads with no browser
     * choice on record (added by you, imported, older leads) are untracked
     * only if they have actually declined; 'none' is treated as declined
     * because they never agreed.
     */
    async function leadAllowsTracking(leadId) {
        if (!leadId) return true;
        try {
            const r = (await pool.query('SELECT tracking_consent, marketing_consent FROM leads WHERE id = $1', [leadId])).rows[0];
            if (!r || r.tracking_consent == null) return true;       // older records: no answer was ever asked for
            return r.marketing_consent === true;
        } catch (_) { return true; }
    }

    // ------------------------------------------------------------ admin
    const FILTERS = {
        accepted: `cr.decision = 'accepted'`,
        declined: `cr.decision = 'declined'`,
        custom: `cr.decision = 'custom'`,
        gpc: `cr.gpc = TRUE`,
        leads: `cr.lead_id IS NOT NULL`,
    };

    function buildWhere(q) {
        const where = [], vals = [];
        if (q.filter && FILTERS[q.filter]) where.push(FILTERS[q.filter]);
        if (q.q) {
            vals.push('%' + String(q.q).slice(0, 80) + '%');
            where.push(`(cr.visitor_id ILIKE $${vals.length} OR l.name ILIKE $${vals.length} OR l.email ILIKE $${vals.length} OR cr.page ILIKE $${vals.length})`);
        }
        if (q.from) { vals.push(q.from); where.push(`cr.created_at >= $${vals.length}::date`); }
        if (q.to) { vals.push(q.to); where.push(`cr.created_at < ($${vals.length}::date + 1)`); }
        return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', vals };
    }

    app.get('/api/admin/consent', authenticateToken, async (req, res) => {
        try {
            const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
            const offset = Math.max(0, Number(req.query.offset) || 0);
            const w = buildWhere(req.query);
            const rows = (await pool.query(
                `SELECT cr.id, cr.visitor_id, cr.decision, cr.analytics, cr.marketing, cr.gpc, cr.policy_version,
                        cr.page, cr.source, cr.user_agent, cr.ip_coarse, cr.created_at, cr.lead_id,
                        l.name AS lead_name, l.email AS lead_email
                   FROM consent_records cr LEFT JOIN leads l ON l.id = cr.lead_id
                   ${w.sql}
                  ORDER BY cr.created_at DESC, cr.id DESC
                  LIMIT ${limit} OFFSET ${offset}`, w.vals)).rows;
            const total = Number((await pool.query(
                `SELECT COUNT(*) FROM consent_records cr LEFT JOIN leads l ON l.id = cr.lead_id ${w.sql}`, w.vals)).rows[0].count);

            // Headline numbers count PEOPLE (each visitor's latest choice), not clicks.
            const s = (await pool.query(`
                WITH latest AS (
                  SELECT DISTINCT ON (visitor_id) visitor_id, decision, gpc, created_at
                    FROM consent_records ORDER BY visitor_id, created_at DESC, id DESC)
                SELECT COUNT(*)::int AS visitors,
                       COUNT(*) FILTER (WHERE decision='accepted')::int AS accepted,
                       COUNT(*) FILTER (WHERE decision='declined')::int AS declined,
                       COUNT(*) FILTER (WHERE decision='custom')::int AS custom,
                       COUNT(*) FILTER (WHERE gpc)::int AS gpc,
                       COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days')::int AS last30
                  FROM latest`)).rows[0];
            const leads = (await pool.query(`
                SELECT COUNT(*) FILTER (WHERE marketing_consent IS TRUE)::int AS tracked,
                       COUNT(*) FILTER (WHERE tracking_consent IS NOT NULL AND marketing_consent IS NOT TRUE)::int AS untracked
                  FROM leads`)).rows[0];
            res.json({ success: true, policyVersion: POLICY_VERSION, stats: { ...s, leadsTracked: leads.tracked, leadsUntracked: leads.untracked }, total, records: rows });
        } catch (e) {
            console.error('[CONSENT] admin list failed:', e.message);
            res.status(500).json({ success: false, message: 'Could not load consent records.' });
        }
    });

    app.get('/api/admin/consent/export', authenticateToken, async (req, res) => {
        try {
            const w = buildWhere(req.query);
            const rows = (await pool.query(
                `SELECT cr.created_at, cr.visitor_id, cr.decision, cr.analytics, cr.marketing, cr.gpc, cr.policy_version,
                        cr.page, cr.source, cr.ip_coarse, cr.user_agent, l.name AS lead_name, l.email AS lead_email
                   FROM consent_records cr LEFT JOIN leads l ON l.id = cr.lead_id
                   ${w.sql} ORDER BY cr.created_at DESC LIMIT 50000`, w.vals)).rows;
            const cols = ['created_at', 'visitor_id', 'decision', 'analytics', 'marketing', 'gpc', 'policy_version', 'page', 'source', 'ip_coarse', 'user_agent', 'lead_name', 'lead_email'];
            const cell = (v) => {
                if (v == null) return '';
                let s = v instanceof Date ? v.toISOString() : String(v);
                if (/^[=+\-@]/.test(s)) s = "'" + s;                    // no spreadsheet formulas
                return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
            };
            const csv = [cols.join(',')].concat(rows.map((r) => cols.map((c) => cell(r[c])).join(','))).join('\n');
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="consent-log-${new Date().toISOString().slice(0, 10)}.csv"`);
            res.send(csv);
        } catch (e) {
            res.status(500).json({ success: false, message: 'Could not export.' });
        }
    });

    app.get('/api/admin/consent/lead/:id', authenticateToken, async (req, res) => {
        try {
            const lead = (await pool.query(
                'SELECT id, tracking_consent, analytics_consent, marketing_consent, consent_updated_at, consent_visitor_id FROM leads WHERE id = $1',
                [req.params.id])).rows[0];
            if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });
            const history = (await pool.query(
                `SELECT decision, analytics, marketing, gpc, page, created_at FROM consent_records
                  WHERE lead_id = $1 OR (visitor_id = $2 AND $2 IS NOT NULL) ORDER BY created_at DESC LIMIT 50`,
                [lead.id, lead.consent_visitor_id])).rows;
            res.json({ success: true, lead, history });
        } catch (e) {
            res.status(500).json({ success: false, message: 'Could not load consent.' });
        }
    });


    // =================================================================
    // PRIVACY REQUESTS  (California Consumer Privacy Act and similar laws)
    // -----------------------------------------------------------------
    // Public:  POST /api/public/privacy-requests          submit a request
    //          GET  /api/public/privacy-requests/verify   email link
    // Admin:   GET  /api/admin/privacy-requests           list + counts
    //          GET  /api/admin/privacy-requests/:id       one, with what we hold
    //          PATCH /api/admin/privacy-requests/:id      status / note / reply
    //
    // Deadlines the law sets, and that the admin list counts down to:
    //   * confirm receipt within 10 business days  (our verification and
    //     acknowledgment emails go out immediately, which covers this)
    //   * answer within 45 calendar days of receipt, extendable once by
    //     another 45 days with notice to the person.
    // Opt-out requests need no identity check, so they take effect at once.
    // =================================================================
    const PR_TYPES = {
        know:    'See what personal information you hold about me',
        copy:    'Send me a copy of my personal information',
        delete:  'Delete my personal information',
        correct: 'Correct my personal information',
        optout:  'Do not sell or share my personal information',
        limit:   'Limit the use of my sensitive personal information',
        other:   'Something else',
    };
    const PR_STATUSES = ['unverified', 'open', 'in_progress', 'extended', 'completed', 'denied'];
    const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);
    function addBusinessDays(d, n) {
        const x = new Date(d);
        while (n > 0) { x.setDate(x.getDate() + 1); const w = x.getDay(); if (w !== 0 && w !== 6) n--; }
        return x;
    }
    const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
    const E = emailDesign;

    async function prMail(to, subject, title, intro, bodyHtml) {
        if (!sendEmail || !E) return;
        const html = E.layout({
            preheader: subject, eyebrow: 'Privacy request', title, intro,
            body: bodyHtml || '',
            reason: 'You received this because a privacy request was made with this email address at diamondbackcoding.com.',
        });
        try { await sendEmail({ to, subject, html, emailType: 'privacy_request' }); }
        catch (e) { console.warn('[PRIVACY] email failed:', e.message); }
    }

    // Opting out of sale/sharing applies straight away to anything we hold
    // for that email: no marketing tracking, recorded in the consent log.
    async function applyOptOut(email, requestId) {
        const leads = (await pool.query('SELECT id, consent_visitor_id FROM leads WHERE LOWER(email) = LOWER($1)', [email])).rows;
        for (const l of leads) {
            await pool.query(
                `UPDATE leads SET tracking_consent = 'declined', marketing_consent = FALSE, consent_updated_at = NOW() WHERE id = $1`, [l.id]);
            await pool.query(
                `INSERT INTO consent_records (visitor_id, decision, analytics, marketing, gpc, policy_version, page, lead_id)
                 VALUES ($1, 'declined', FALSE, FALSE, FALSE, $2, $3, $4)`,
                [l.consent_visitor_id || ('request-' + requestId), POLICY_VERSION, 'privacy request #' + requestId, l.id]);
        }
        return leads.length;
    }

    app.post('/api/public/privacy-requests', async (req, res) => {
        try {
            const b = req.body || {};
            if (b.website) return res.json({ success: true });            // honeypot: bots fill hidden fields
            const ip = clientIp(req);
            if (throttled('pr|' + (ipHash(ip) || ''))) return res.status(429).json({ success: false, message: 'Too many requests. Please try again in a minute.' });
            const type = String(b.type || '');
            const name = String(b.name || '').trim().slice(0, 120);
            const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
            if (!PR_TYPES[type]) return res.status(400).json({ success: false, message: 'Choose what you would like us to do.' });
            if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Enter your name and a valid email address.' });
            if (b.isAgent && !String(b.agentName || '').trim()) return res.status(400).json({ success: false, message: 'Enter the authorized agent\'s name.' });

            const token = crypto.randomBytes(24).toString('hex');
            const now = new Date();
            const isOptOut = type === 'optout' || type === 'limit';
            const r = (await pool.query(
                `INSERT INTO privacy_requests
                    (request_type, name, email, state, relationship, details, is_agent, agent_name, agent_email,
                     status, verify_token_hash, verified_at, acknowledge_by, due_at, ip_hash, user_agent)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`,
                [type, name, email, String(b.state || '').slice(0, 40) || null, String(b.relationship || '').slice(0, 40) || null,
                 String(b.details || '').slice(0, 4000) || null, !!b.isAgent, String(b.agentName || '').slice(0, 120) || null,
                 String(b.agentEmail || '').slice(0, 200) || null,
                 isOptOut ? 'open' : 'unverified', isOptOut ? null : hashToken(token), isOptOut ? now : null,
                 addBusinessDays(now, 10), addDays(now, 45), ipHash(ip), String(req.headers['user-agent'] || '').slice(0, 400)]
            )).rows[0];

            if (isOptOut) {
                const n = await applyOptOut(email, r.id);
                await prMail(email, 'We received your privacy request', 'Your opt-out is in effect',
                    `Hi ${E.esc(name.split(' ')[0])}, we received your request (reference PR-${r.id}).`,
                    E.p(type === 'limit'
                        ? 'We do not use sensitive personal information for anything beyond providing our services. We have recorded your request and turned off marketing tracking for this email address.'
                        : 'We do not sell or share personal information. We have recorded your request and turned off marketing tracking for this email address.') +
                    E.p(n ? 'This applies to the records we already hold for you.' : 'We have no records for this email address yet; if you contact us later, your choice will apply.'));
                return res.json({ success: true, reference: 'PR-' + r.id, verified: true, message: 'Your opt-out request is in effect.' });
            }

            const link = `${BASE_URL}/api/public/privacy-requests/verify?id=${r.id}&token=${token}`;
            await prMail(email, 'Please confirm your privacy request', 'Confirm your request',
                `Hi ${E.esc(name.split(' ')[0])}, we received a request to: <strong>${E.esc(PR_TYPES[type])}</strong>.`,
                E.p('To protect your information, please confirm this request came from you. The link works for 14 days.') +
                E.button(link, 'Confirm my request', { margin: '6px 0 22px' }) +
                E.p(`Reference: PR-${r.id}. If you did not make this request, you can ignore this email.`));
            res.json({ success: true, reference: 'PR-' + r.id, verified: false,
                message: 'Check your email for a link to confirm your request. We will respond within 45 days of receiving it.' });
        } catch (e) {
            console.error('[PRIVACY] submit failed:', e.message);
            res.status(500).json({ success: false, message: 'We could not submit your request. Please email us instead.' });
        }
    });

    app.get('/api/public/privacy-requests/verify', async (req, res) => {
        const show = (title, message, tone) => res.status(200).send(E ? E.page({ title, message, tone }) : `<h1>${title}</h1><p>${message}</p>`);
        try {
            const id = Number(req.query.id), token = String(req.query.token || '');
            const r = (await pool.query('SELECT * FROM privacy_requests WHERE id = $1', [id])).rows[0];
            if (!r || !token || r.verify_token_hash !== hashToken(token)) return show('Link not valid', 'This confirmation link is not valid. Please submit your request again, or email us.', 'attention');
            if (r.verified_at) return show('Already confirmed', `Your request PR-${r.id} is confirmed. We will respond by ${new Date(r.due_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`, 'positive');
            if (Date.now() - new Date(r.created_at).getTime() > 14 * 86400000) return show('Link expired', 'This link has expired. Please submit your request again.', 'attention');
            await pool.query(`UPDATE privacy_requests SET verified_at = NOW(), status = 'open', updated_at = NOW() WHERE id = $1`, [r.id]);
            await prMail(r.email, `We received your privacy request PR-${r.id}`, 'Request confirmed',
                `Hi ${E.esc(String(r.name).split(' ')[0])}, thank you for confirming.`,
                E.summary([['Reference', 'PR-' + r.id], ['Request', PR_TYPES[r.request_type]], ['Response by', new Date(r.due_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })]]) +
                E.p('We may contact you if we need more information to find your records or confirm your identity.'));
            show('Request confirmed', `Thank you. Your request PR-${r.id} is confirmed, and we will respond by ${new Date(r.due_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`, 'positive');
        } catch (e) {
            console.error('[PRIVACY] verify failed:', e.message);
            show('Something went wrong', 'Please try the link again, or email us.', 'attention');
        }
    });

    app.get('/api/admin/privacy-requests', authenticateToken, async (req, res) => {
        try {
            const where = [], vals = [];
            if (req.query.status === 'active') where.push(`status IN ('unverified','open','in_progress','extended')`);
            else if (req.query.status && PR_STATUSES.includes(req.query.status)) { vals.push(req.query.status); where.push(`status = $${vals.length}`); }
            const rows = (await pool.query(
                `SELECT id, request_type, name, email, state, relationship, is_agent, agent_name, status, created_at,
                        verified_at, acknowledge_by, due_at, extended_at, completed_at, admin_note
                   FROM privacy_requests ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
                  ORDER BY CASE WHEN status IN ('completed','denied') THEN 1 ELSE 0 END, due_at ASC, id DESC LIMIT 300`, vals)).rows;
            const c = (await pool.query(`
                SELECT COUNT(*) FILTER (WHERE status IN ('open','in_progress','extended'))::int AS open,
                       COUNT(*) FILTER (WHERE status = 'unverified')::int AS unverified,
                       COUNT(*) FILTER (WHERE status IN ('open','in_progress','extended') AND due_at < NOW())::int AS overdue,
                       COUNT(*) FILTER (WHERE status IN ('open','in_progress','extended') AND due_at BETWEEN NOW() AND NOW() + INTERVAL '7 days')::int AS due_soon,
                       COUNT(*) FILTER (WHERE status = 'completed' AND completed_at > NOW() - INTERVAL '365 days')::int AS completed_year
                  FROM privacy_requests`)).rows[0];
            res.json({ success: true, types: PR_TYPES, counts: c, requests: rows });
        } catch (e) {
            console.error('[PRIVACY] admin list failed:', e.message);
            res.status(500).json({ success: false, message: 'Could not load privacy requests.' });
        }
    });

    app.get('/api/admin/privacy-requests/:id', authenticateToken, async (req, res) => {
        try {
            const r = (await pool.query('SELECT * FROM privacy_requests WHERE id = $1', [req.params.id])).rows[0];
            if (!r) return res.status(404).json({ success: false, message: 'Request not found.' });
            delete r.verify_token_hash; delete r.ip_hash;
            // What we hold for this email, to answer a "know" or plan a "delete".
            const leads = (await pool.query(
                `SELECT id, name, email, phone, company, status, is_customer, created_at, tracking_consent, marketing_consent
                   FROM leads WHERE LOWER(email) = LOWER($1)`, [r.email])).rows;
            const ids = leads.map((l) => l.id);
            const count = async (sql) => ids.length ? Number((await pool.query(sql, [ids]).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n) : 0;
            const holdings = {
                leads,
                messages: await count('SELECT COUNT(*)::int AS n FROM client_messages WHERE lead_id = ANY($1)'),
                invoices: await count('SELECT COUNT(*)::int AS n FROM invoices WHERE lead_id = ANY($1)'),
                agreements: await count('SELECT COUNT(*)::int AS n FROM sales_agreements WHERE lead_id = ANY($1)'),
                emails: await count('SELECT COUNT(*)::int AS n FROM email_log WHERE lead_id = ANY($1)'),
                consentRecords: await count('SELECT COUNT(*)::int AS n FROM consent_records WHERE lead_id = ANY($1)'),
            };
            res.json({ success: true, request: r, typeLabel: PR_TYPES[r.request_type], holdings });
        } catch (e) {
            console.error('[PRIVACY] admin view failed:', e.message);
            res.status(500).json({ success: false, message: 'Could not load that request.' });
        }
    });

    app.patch('/api/admin/privacy-requests/:id', authenticateToken, async (req, res) => {
        try {
            const b = req.body || {};
            const r = (await pool.query('SELECT * FROM privacy_requests WHERE id = $1', [req.params.id])).rows[0];
            if (!r) return res.status(404).json({ success: false, message: 'Request not found.' });
            const sets = ['updated_at = NOW()'], vals = [];
            const add = (sql, v) => { vals.push(v); sets.push(sql.replace('?', '$' + vals.length)); };
            if (b.note !== undefined) add('admin_note = ?', String(b.note).slice(0, 4000));
            let mail = null;
            if (b.status) {
                if (!PR_STATUSES.includes(b.status) || b.status === 'unverified') return res.status(400).json({ success: false, message: 'Unknown status.' });
                add('status = ?', b.status);
                const first = String(r.name || '').split(' ')[0];
                if (b.status === 'extended') {
                    if (r.extended_at) return res.status(400).json({ success: false, message: 'A request can only be extended once.' });
                    if (!String(b.reply || '').trim()) return res.status(400).json({ success: false, message: 'Tell the person why you need more time.' });
                    const newDue = addDays(r.due_at, 45);
                    add('due_at = ?', newDue); sets.push('extended_at = NOW()');
                    mail = ['We need a little more time on your privacy request', 'More time needed',
                        `Hi ${E.esc(first)}, we are still working on your request PR-${r.id}.`,
                        E.p(E.esc(b.reply)) + E.p(`We will respond by ${newDue.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`)];
                }
                if (b.status === 'completed' || b.status === 'denied') {
                    if (!String(b.reply || '').trim()) return res.status(400).json({ success: false, message: 'Write the response that will be emailed to the person.' });
                    sets.push('completed_at = NOW()'); add('response = ?', String(b.reply).slice(0, 8000));
                    mail = [`Your privacy request PR-${r.id}`, b.status === 'completed' ? 'Your request is complete' : 'About your request',
                        `Hi ${E.esc(first)}, here is our response to your request to: ${E.esc(PR_TYPES[r.request_type]).toLowerCase()}.`,
                        E.textToHtml ? E.textToHtml(b.reply) : E.p(E.esc(b.reply))];
                }
            }
            vals.push(r.id);
            await pool.query(`UPDATE privacy_requests SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
            if (mail) await prMail(r.email, mail[0], mail[1], mail[2], mail[3]);
            res.json({ success: true, emailed: !!mail });
        } catch (e) {
            console.error('[PRIVACY] admin update failed:', e.message);
            res.status(500).json({ success: false, message: 'Could not update the request.' });
        }
    });

    // Retention, as the privacy policy states: consent records 3 years.
    // Privacy requests are kept (the CCPA requires records of them for 24 months).
    async function pruneOldConsent() {
        try {
            const r = await pool.query(`DELETE FROM consent_records WHERE created_at < NOW() - INTERVAL '3 years'`);
            if (r.rowCount) console.log(`[CONSENT] removed ${r.rowCount} consent records older than 3 years`);
        } catch (_) { /* table not created yet on first boot */ }
    }
    setTimeout(pruneOldConsent, 60 * 1000).unref?.();
    setInterval(pruneOldConsent, 24 * 60 * 60 * 1000).unref?.();

    return { leadAllowsTracking, parseConsentCookie, POLICY_VERSION };
};
