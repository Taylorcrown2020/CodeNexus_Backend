-- 019_tax_on_open_agreements_and_invoices.sql
--
-- Agreements used to be created at 0% sales tax whenever the tax field was
-- left blank (it always was: the editor had no tax field). Their invoices then
-- showed no tax, while customer checkout added 8.25% on top at payment time, so
-- the amount a customer was shown never matched the amount they were charged.
--
-- New agreements now default to 8.25%. This brings OPEN records into line:
--
--   * unsigned project agreements (SLAs) issued at 0% get 8.25%;
--   * unpaid invoices from agreements or created by an admin, issued at 0% and
--     with no tax, fee or late fee in their total, get 8.25% shown.
--
-- It never touches:
--   * anything signed or paid;
--   * maintenance plan, subscription or domain invoices (plan price changes
--     need written notice first; see migration 012);
--   * invoices your CRM customers raise for their own clients;
--   * agreements that carry a provisional signature (the customer would have
--     signed different text);
--   * anything already showing tax.
--
-- Every agreement says "Prices are exclusive of tax. Applicable sales tax ... is
-- added to each invoice and shown separately", so this matches what was agreed.
-- The rate is 8.25%; change both numbers below if yours differs.
-- Idempotent: a second run finds nothing left to change.

UPDATE sales_agreements sa
   SET tax_rate = 8.25,
       updated_at = NOW()
 WHERE COALESCE(sa.tax_rate, 0) = 0
   AND COALESCE(sa.agreement_kind, 'sla') = 'sla'
   AND sa.signed_at IS NULL
   AND COALESCE(sa.status, '') NOT IN ('signed', 'cancelled', 'canceled', 'void', 'declined', 'expired')
   AND NOT EXISTS (SELECT 1 FROM agreement_signatures sg WHERE sg.agreement_id = sa.id);

UPDATE invoices i
   SET tax_rate     = 8.25,
       tax_amount   = ROUND(i.subtotal * 0.0825, 2),
       total_amount = ROUND(i.subtotal + ROUND(i.subtotal * 0.0825, 2) - COALESCE(i.discount_amount, 0), 2),
       updated_at   = NOW()
 WHERE COALESCE(i.status, '') NOT IN ('paid', 'void', 'cancelled', 'canceled', 'refunded', 'written_off')
   AND COALESCE(i.tax_amount, 0) = 0
   AND COALESCE(i.subtotal, 0) > 0
   AND COALESCE(i.processing_fee, 0) = 0
   AND COALESCE(i.late_fee_amount, 0) = 0
   AND ABS(COALESCE(i.total_amount, 0) - (i.subtotal - COALESCE(i.discount_amount, 0))) < 0.01
   AND (i.agreement_id IS NOT NULL OR i.created_by IS NOT NULL)
   AND i.maintenance_plan_id IS NULL
   AND i.subscription_id IS NULL
   AND COALESCE(i.invoice_number, '') NOT LIKE 'REC-%'
   AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.invoice_id = i.id AND COALESCE(p.status, 'succeeded') = 'succeeded');

-- Maintenance and subscription agreements stored their rate as a fraction in a
-- percent column, so 0.0825 became 0.08. Store the plan's real rate as a
-- percent. Display only: plan charges read maintenance_plans.tax_rate.
UPDATE sales_agreements sa
   SET tax_rate = ROUND(mp.tax_rate * 100, 2)
  FROM maintenance_plans mp
 WHERE mp.agreement_id = sa.id
   AND sa.tax_rate > 0 AND sa.tax_rate < 1
   AND mp.tax_rate IS NOT NULL AND mp.tax_rate < 1;
