-- 017_admin_tab_repairs.sql
-- Three admin portal tabs returned errors on a fresh database:
--   * Projects (/api/projects, /api/client/:id/projects) queried a `projects`
--     table that was never created. The real table is client_projects, which
--     the agreement timeline already uses. A simple view gives the legacy
--     routes the names they expect, reading and writing the SAME rows, so the
--     Projects tab and the customer timeline can't drift apart.
--   * Subscriptions (/api/admin/subscriptions) selected company_users.sending_email.
--   * Surveys (/api/admin/surveys) needed the surveys table, which only the
--     disabled automation module created.
-- Safe to re-run.

ALTER TABLE client_projects ADD COLUMN IF NOT EXISTS budget NUMERIC(12,2);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                    WHERE table_schema = current_schema() AND table_name = 'projects') THEN
        EXECUTE $v$
            CREATE VIEW projects AS
            SELECT id, lead_id, project_name AS name, description, status,
                   start_date, end_date, budget, created_at, updated_at,
                   agreement_id, invoice_id, est_completion_date, completed_at, progress
              FROM client_projects
        $v$;
    END IF;
END $$;

ALTER TABLE company_users ADD COLUMN IF NOT EXISTS sending_email VARCHAR(255);

CREATE TABLE IF NOT EXISTS surveys (
    id SERIAL PRIMARY KEY,
    token VARCHAR(64) UNIQUE NOT NULL,
    lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,
    customer_name VARCHAR(255),
    customer_email VARCHAR(255),
    service_type VARCHAR(160),
    appointment_id INTEGER,
    rating INTEGER,
    responses JSONB DEFAULT '{}'::jsonb,
    comments TEXT,
    sent_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
