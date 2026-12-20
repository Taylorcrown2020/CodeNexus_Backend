// ========================================
// diamondback-appointments.js
// Scheduled calls: everything the person entered when they booked, one
// place to see it, and the status changes the admin portal needs
// (complete, no-show, cancel, notes). Mounted from server.js:
//   require('./diamondback-appointments')({ app, pool, authenticateToken });
// ========================================
'use strict';

module.exports = function initAppointments({ app, pool, authenticateToken }) {
    let ready = null;
    function ensure() {
        if (!ready) {
            ready = pool.query(`
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS lead_id INTEGER;
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS lead_phone VARCHAR(50);
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS company VARCHAR(255);
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS client_message TEXT;
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS source VARCHAR(50);
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS booking_details JSONB;
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS admin_notes TEXT;
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
                ALTER TABLE appointments ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMP;
            `).catch(e => { ready = null; console.error('[APPOINTMENTS] schema:', e.message); });
        }
        return ready;
    }
    ensure();

    const clean = (v, max = 2000) => {
        const s = String(v == null ? '' : v).trim();
        return s ? s.slice(0, max) : null;
    };

    /**
     * Save the details a booking form sent onto the appointment and fill the
     * lead's blanks (phone, company). Called by the booking routes after they
     * insert the appointment row.
     */
    async function recordBookingDetails(appointmentId, d = {}) {
        await ensure();
        const email = clean(d.email, 255);
        let leadId = d.leadId || null;
        if (!leadId && email) {
            const r = await pool.query('SELECT id FROM leads WHERE LOWER(email)=LOWER($1) ORDER BY id DESC LIMIT 1', [email]);
            leadId = r.rows[0] ? r.rows[0].id : null;
        }
        const details = {};
        for (const [k, v] of Object.entries(d.extra || {})) { const c = clean(v, 500); if (c) details[k] = c; }
        await pool.query(
            `UPDATE appointments SET lead_id = COALESCE($2, lead_id), lead_phone = COALESCE($3, lead_phone),
                    company = COALESCE($4, company), client_message = COALESCE($5, client_message),
                    source = COALESCE($6, source), booking_details = COALESCE($7::jsonb, booking_details), updated_at = NOW()
              WHERE id = $1`,
            [appointmentId, leadId, clean(d.phone, 50), clean(d.company, 255), clean(d.message, 5000),
             clean(d.source, 50), Object.keys(details).length ? JSON.stringify(details) : null]);
        if (leadId) {
            await pool.query(
                `UPDATE leads SET phone = COALESCE(NULLIF(phone,''), $2), company = COALESCE(NULLIF(company,''), $3) WHERE id = $1`,
                [leadId, clean(d.phone, 50), clean(d.company, 255)]).catch(() => {});
        }
        return leadId;
    }

    // Full details for one scheduled call.
    app.get('/api/appointments/:id/details', authenticateToken, async (req, res) => {
        try {
            await ensure();
            const id = parseInt(req.params.id, 10);
            if (!id) return res.status(400).json({ success: false, message: 'Invalid appointment.' });
            const r = await pool.query(
                `SELECT a.*, COALESCE(a.lead_id, l.id) AS lead_id_resolved,
                        l.name AS lead_full_name, l.phone AS lead_phone_on_file, l.company AS lead_company,
                        l.status AS lead_status, l.lead_temperature, l.project_type, l.budget, l.timeline,
                        l.message AS lead_message, l.source AS lead_source, l.created_at AS lead_created_at,
                        l.is_customer
                   FROM appointments a
                   LEFT JOIN leads l ON l.id = a.lead_id OR (a.lead_id IS NULL AND LOWER(l.email) = LOWER(a.lead_email))
                  WHERE a.id = $1
                  ORDER BY l.id DESC NULLS LAST LIMIT 1`, [id]);
            if (!r.rows.length) return res.status(404).json({ success: false, message: 'Appointment not found.' });
            const a = r.rows[0];
            const history = await pool.query(
                `SELECT id, scheduled_time, event_type, status FROM appointments
                  WHERE LOWER(lead_email) = LOWER($1) AND id <> $2 ORDER BY scheduled_time DESC LIMIT 10`,
                [a.lead_email || '', id]);
            if (!a.viewed_at) pool.query('UPDATE appointments SET viewed_at = NOW() WHERE id = $1', [id]).catch(() => {});
            res.json({ success: true, appointment: a, history: history.rows });
        } catch (e) {
            console.error('[APPOINTMENTS] details:', e.message);
            res.status(500).json({ success: false, message: 'Could not load this appointment.' });
        }
    });

    // Status and notes. ("Mark complete" in the admin portal sends this.)
    const STATUSES = ['scheduled', 'completed', 'cancelled', 'no_show', 'rescheduled'];
    app.put('/api/appointments/:id', authenticateToken, async (req, res) => {
        try {
            await ensure();
            const id = parseInt(req.params.id, 10);
            const { status, adminNotes } = req.body || {};
            if (status && !STATUSES.includes(status)) return res.status(400).json({ success: false, message: 'Unknown status.' });
            const r = await pool.query(
                `UPDATE appointments SET status = COALESCE($2, status),
                        admin_notes = COALESCE($3, admin_notes),
                        completed_at = CASE WHEN $2 = 'completed' THEN NOW() ELSE completed_at END,
                        cancelled_at = CASE WHEN $2 = 'cancelled' THEN NOW() ELSE cancelled_at END,
                        updated_at = NOW()
                  WHERE id = $1 RETURNING *`,
                [id, status || null, adminNotes == null ? null : String(adminNotes).slice(0, 5000)]);
            if (!r.rows.length) return res.status(404).json({ success: false, message: 'Appointment not found.' });
            res.json({ success: true, appointment: r.rows[0] });
        } catch (e) {
            console.error('[APPOINTMENTS] update:', e.message);
            res.status(500).json({ success: false, message: 'Could not update this appointment.' });
        }
    });

    return { recordBookingDetails, ensure };
};
