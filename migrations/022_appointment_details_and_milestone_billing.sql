-- 022: scheduled call details + milestone billing
-- Appointments keep everything the person entered when they booked.
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS lead_id INTEGER;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS lead_phone VARCHAR(50);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS company VARCHAR(255);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS client_message TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS source VARCHAR(50);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS booking_details JSONB;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMP;

-- Agreements: client business, timeline, milestone billing, support, hosting.
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS client_business_name VARCHAR(255);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS client_signer_title VARCHAR(120);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS client_address TEXT;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS billing_model VARCHAR(20);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS late_fee_pct NUMERIC(6,3);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS late_grace_days INTEGER;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS support_days INTEGER;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS hosting_arrangement VARCHAR(20);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS hosting_monthly_estimate NUMERIC(10,2);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS hosting_months INTEGER;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS hosting_notes TEXT;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS third_party_notes TEXT;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS maintenance_offer VARCHAR(255);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS maintenance_monthly NUMERIC(10,2);
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS additional_terms TEXT;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS survey_sent_at TIMESTAMP;

-- Each milestone carries its share of the price and its time period.
ALTER TABLE agreement_milestones ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2);
ALTER TABLE agreement_milestones ADD COLUMN IF NOT EXISTS duration_days INTEGER;
ALTER TABLE agreement_milestones ADD COLUMN IF NOT EXISTS start_date DATE;

-- The project timeline row knows which agreement milestone it bills.
ALTER TABLE project_milestones ADD COLUMN IF NOT EXISTS agreement_milestone_id INTEGER;
ALTER TABLE project_milestones ADD COLUMN IF NOT EXISTS amount NUMERIC(12,2);
ALTER TABLE project_milestones ADD COLUMN IF NOT EXISTS invoice_id INTEGER;

-- Invoices know their milestone, and how many late charges were added.
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS agreement_milestone_id INTEGER;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS project_milestone_id INTEGER;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS late_charge_periods INTEGER DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS late_charge_base NUMERIC(12,2);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_invoice_agreement_milestone
    ON invoices (agreement_milestone_id) WHERE agreement_milestone_id IS NOT NULL;

-- New agreements use version 4 terms (milestone billing). Unsigned version 3
-- drafts stay on version 3 until they are edited with a milestone schedule.
ALTER TABLE sales_agreements ALTER COLUMN terms_version SET DEFAULT 4;
