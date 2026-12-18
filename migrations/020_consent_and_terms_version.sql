-- 020_consent_and_terms_version.sql
--
-- 1. CONSENT RECORDS
--    Every answer a visitor gives to the website's data and cookie notice,
--    kept as an append-only log (one row per answer, never edited). The admin
--    portal's Privacy & Consent tab reads it.
--
-- 2. CONSENT ON LEADS
--    A lead's latest answer, copied onto the lead so email sending can check
--    it quickly. marketing_consent FALSE means: no open pixel, no click
--    tracking, no source attribution for that person.
--
-- 3. AGREEMENT TERMS VERSION
--    The service agreement's standard terms were strengthened. Signed
--    agreements must keep rendering the exact text that was signed (it is
--    checked against the hash taken at signing), so every agreement records
--    which version of the terms it uses:
--      1 = the terms before this update  (everything already signed)
--      2 = the strengthened terms        (everything new or still unsigned)

CREATE TABLE IF NOT EXISTS consent_records (
    id             SERIAL PRIMARY KEY,
    visitor_id     VARCHAR(64)  NOT NULL,
    decision       VARCHAR(20)  NOT NULL,          -- accepted | declined | custom
    analytics      BOOLEAN      NOT NULL DEFAULT FALSE,
    marketing      BOOLEAN      NOT NULL DEFAULT FALSE,
    gpc            BOOLEAN      NOT NULL DEFAULT FALSE,
    policy_version VARCHAR(20),
    page           VARCHAR(300),
    source         VARCHAR(200),                   -- only stored with marketing consent
    user_agent     VARCHAR(400),
    ip_hash        VARCHAR(64),
    ip_coarse      VARCHAR(64),
    lead_id        INTEGER REFERENCES leads(id) ON DELETE SET NULL,
    created_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_consent_visitor ON consent_records (visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consent_created ON consent_records (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_consent_lead    ON consent_records (lead_id);

ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_visitor_id VARCHAR(64);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS tracking_consent   VARCHAR(20);   -- accepted | declined | custom | none
ALTER TABLE leads ADD COLUMN IF NOT EXISTS analytics_consent  BOOLEAN;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS marketing_consent  BOOLEAN;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_leads_consent_visitor ON leads (consent_visitor_id);

ALTER TABLE sales_agreements ADD COLUMN IF NOT EXISTS terms_version INTEGER;

-- Anything signed, or carrying any signature row (including provisional ones),
-- keeps the terms it was shown.
UPDATE sales_agreements sa
   SET terms_version = 1
 WHERE sa.terms_version IS NULL
   AND (sa.signed_at IS NOT NULL
        OR LOWER(COALESCE(sa.status,'')) IN ('signed','completed','active','scheduled')
        OR EXISTS (SELECT 1 FROM agreement_signatures sg WHERE sg.agreement_id = sa.id));

-- Everything else has not been signed yet, so it gets the new terms.
UPDATE sales_agreements SET terms_version = 2 WHERE terms_version IS NULL;

ALTER TABLE sales_agreements ALTER COLUMN terms_version SET DEFAULT 2;

-- Version 2 agreements ask for a separate tick-box on the protective terms
-- (liability, indemnity, jury and class waivers). The exact text the customer
-- ticked is stored with their signature.
ALTER TABLE agreement_signatures ADD COLUMN IF NOT EXISTS key_terms_acknowledged BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE agreement_signatures ADD COLUMN IF NOT EXISTS key_terms_text TEXT;
