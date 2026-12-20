// ========================================
// diamondback-surveys.js
// Client satisfaction survey: sent when an agreement is completed (all
// milestones done and paid), or by hand from the admin portal. The answer
// page is public/survey.html; the token in the link is the only key.
//   const surveys = require('./diamondback-surveys')({ app, pool, authenticateToken, sendEmail, emailDesign, BASE_URL });
// ========================================
'use strict';
const crypto = require('crypto');

module.exports = function initSurveys({ app, pool, authenticateToken, sendEmail, emailDesign, BASE_URL = 'https://diamondbackcoding.com' }) {
    const SITE = String(BASE_URL || 'https://diamondbackcoding.com').replace(/\/$/, '');
    const E = emailDesign;

    let ready = null;
    function ensure() {
        if (!ready) {
            ready = pool.query(`
                CREATE TABLE IF NOT EXISTS surveys (
                    id SERIAL PRIMARY KEY, token VARCHAR(64) UNIQUE NOT NULL, lead_id INTEGER,
                    customer_name VARCHAR(255), customer_email VARCHAR(255), service_type VARCHAR(100),
                    appointment_id INTEGER, rating INTEGER, responses JSONB, comments TEXT,
                    sent_at TIMESTAMP, completed_at TIMESTAMP, created_at TIMESTAMP DEFAULT NOW());
                ALTER TABLE surveys ADD COLUMN IF NOT EXISTS agreement_id INTEGER;
            `).catch((e) => { ready = null; console.error('[SURVEYS] schema:', e.message); });
        }
        return ready;
    }
    ensure();

    const SERVICE_NAMES = {
        web_development: 'website', ecommerce: 'online store', seo: 'SEO work', crm_implementation: 'CRM',
        custom_software: 'software', integration: 'integration',
    };

    function surveyEmail({ name, link, serviceType }) {
        const first = String(name || '').trim().split(/\s+/)[0] || 'there';
        const what = SERVICE_NAMES[serviceType] || 'project';
        return E.layout({
            title: 'Two minutes on how we did',
            preheader: `Three short questions about your ${what}. Your answers go straight to Taylor.`,
            eyebrow: 'Project complete',
            body: [
                E.p(`Hi ${E.esc(first)},`),
                E.p(`Now that your ${E.esc(what)} is finished, I'd be grateful for two minutes of honest feedback. There are three short questions, and your answers come straight to me.`),
                E.p('What worked, what didn’t, and what you’d change all help us do better work for the next client, and for you if we work together again.'),
            ].join(''),
            cta: { url: link, label: 'Answer three questions' },
            after: E.signoff(),
            reason: 'You received this because we recently completed a project for you.',
        });
    }

    async function createAndSend({ leadId = null, name, email, serviceType = null, agreementId = null, appointmentId = null }) {
        await ensure();
        if (!email) throw new Error('No email address for the survey.');
        const token = crypto.randomBytes(24).toString('hex');
        await pool.query(
            `INSERT INTO surveys (token, lead_id, customer_name, customer_email, service_type, appointment_id, agreement_id, sent_at, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW())`,
            [token, leadId, name || null, email, serviceType, appointmentId, agreementId]);
        const link = `${SITE}/survey.html?token=${token}`;
        await sendEmail({ to: email, subject: 'Two minutes on how we did?', html: surveyEmail({ name, link, serviceType }), emailType: 'survey', leadId });
        return { token, link };
    }

    // Public: what the survey page needs to greet the person.
    app.get('/api/public/survey/:token', async (req, res) => {
        try {
            await ensure();
            const r = await pool.query(
                `SELECT customer_name, service_type, completed_at FROM surveys WHERE token = $1`, [String(req.params.token || '').slice(0, 64)]);
            if (!r.rows.length) return res.status(404).json({ success: false, message: 'This survey link is not valid.' });
            const s = r.rows[0];
            res.json({ success: true, firstName: String(s.customer_name || '').split(/\s+/)[0] || '', service: SERVICE_NAMES[s.service_type] || 'project', already: !!s.completed_at });
        } catch (e) { res.status(500).json({ success: false, message: 'Could not load the survey.' }); }
    });

    app.post('/api/public/survey/:token', async (req, res) => {
        try {
            await ensure();
            const b = req.body || {};
            const rating = Math.max(1, Math.min(5, parseInt(b.rating, 10) || 0));
            if (!parseInt(b.rating, 10)) return res.status(400).json({ success: false, message: 'Please choose a rating.' });
            const nps = b.recommend === '' || b.recommend == null ? null : Math.max(0, Math.min(10, parseInt(b.recommend, 10)));
            const responses = { recommend: nps, bestPart: String(b.bestPart || '').slice(0, 2000), improve: String(b.improve || '').slice(0, 2000), testimonialOk: !!b.testimonialOk };
            const r = await pool.query(
                `UPDATE surveys SET rating=$2, responses=$3, comments=$4, completed_at=NOW()
                  WHERE token=$1 AND completed_at IS NULL RETURNING id`,
                [String(req.params.token || '').slice(0, 64), rating, JSON.stringify(responses), String(b.comments || responses.improve || '').slice(0, 4000)]);
            if (!r.rows.length) {
                const exists = await pool.query('SELECT completed_at FROM surveys WHERE token=$1', [String(req.params.token || '').slice(0, 64)]);
                if (!exists.rows.length) return res.status(404).json({ success: false, message: 'This survey link is not valid.' });
                return res.json({ success: true, already: true });
            }
            res.json({ success: true });
        } catch (e) { console.error('[SURVEYS] submit:', e.message); res.status(500).json({ success: false, message: 'Could not save your answers. Please try again.' }); }
    });

    // Admin: send a survey to a lead by hand.
    app.post('/api/admin/leads/:id/send-survey', authenticateToken, async (req, res) => {
        try {
            const l = (await pool.query('SELECT id, name, email FROM leads WHERE id=$1', [req.params.id])).rows[0];
            if (!l) return res.status(404).json({ success: false, message: 'Lead not found.' });
            const out = await createAndSend({ leadId: l.id, name: l.name, email: l.email, serviceType: (req.body || {}).serviceType || null });
            res.json({ success: true, message: `Survey sent to ${l.email}.`, link: out.link });
        } catch (e) { res.status(500).json({ success: false, message: e.message }); }
    });

    return { createAndSend, surveyEmail };
};
