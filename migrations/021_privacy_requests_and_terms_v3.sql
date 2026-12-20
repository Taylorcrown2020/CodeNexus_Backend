-- 021_privacy_requests_and_terms_v3.sql
--
-- 1. PRIVACY REQUESTS
--    Requests to see, copy, delete or correct personal information, or to opt
--    out, made through privacy_request.html. The admin portal counts down to
--    the legal deadlines stored here (acknowledge within 10 business days,
--    answer within 45 days, extendable once by 45 more).
--
-- 2. AGREEMENT TERMS VERSION 3 (California-ready)
--    Agreements that nobody has signed yet move to version 3. Anything signed,
--    or carrying any signature row, keeps the version it was signed under.

CREATE TABLE IF NOT EXISTS privacy_requests (
    id                SERIAL PRIMARY KEY,
    request_type      VARCHAR(20)  NOT NULL,      -- know | copy | delete | correct | optout | limit | other
    name              VARCHAR(120) NOT NULL,
    email             VARCHAR(200) NOT NULL,
    state             VARCHAR(40),
    relationship      VARCHAR(40),
    details           TEXT,
    is_agent          BOOLEAN      NOT NULL DEFAULT FALSE,
    agent_name        VARCHAR(120),
    agent_email       VARCHAR(200),
    status            VARCHAR(20)  NOT NULL DEFAULT 'unverified',  -- unverified | open | in_progress | extended | completed | denied
    verify_token_hash VARCHAR(64),
    verified_at       TIMESTAMP,
    acknowledge_by    TIMESTAMP,
    due_at            TIMESTAMP    NOT NULL,
    extended_at       TIMESTAMP,
    completed_at      TIMESTAMP,
    response          TEXT,
    admin_note        TEXT,
    ip_hash           VARCHAR(64),
    user_agent        VARCHAR(400),
    created_at        TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_status ON privacy_requests (status, due_at);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_email  ON privacy_requests (LOWER(email));

UPDATE sales_agreements sa
   SET terms_version = 3
 WHERE COALESCE(sa.terms_version, 2) = 2
   AND sa.signed_at IS NULL
   AND LOWER(COALESCE(sa.status,'')) NOT IN ('signed','completed','active','scheduled')
   AND NOT EXISTS (SELECT 1 FROM agreement_signatures sg WHERE sg.agreement_id = sa.id);

ALTER TABLE sales_agreements ALTER COLUMN terms_version SET DEFAULT 3;
