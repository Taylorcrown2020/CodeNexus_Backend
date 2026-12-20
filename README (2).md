# Essential update: only new and changed files

These are only the files that are new or changed since the **admin redesign** package. It assumes everything from that package (and the earlier ones) is already pushed. If it isn't, use the full billing-and-email package instead.

## Copy to your repo

**Repo root (backend), 14 files**
- New: `diamondback-appointments.js`, `diamondback-autopilot.js`, `diamondback-surveys.js`, `diamondback-terms-v4.js`
- Changed: `server.js`, `diamondback-lifecycle.js`, `diamondback-documents.js`, `diamondback-document-routes.js`, `diamondback-email.js`, `diamondback-marketing.js`, `diamondback-portal.js`, `diamondback-pricing.js`, `diamondback-dunning.js`, `diamondback-late-fees.js`

**migrations/**
- `022_appointment_details_and_milestone_billing.sql`. It runs automatically when the server restarts.

**public/**
- Admin and portal: `admin_portal.html`, `customer_portal.html`, `diamondback-crm.html`, `schedule.html`, `apply.html`
- Client survey page (new): `survey.html`
- Pages with the new payment and support wording: `pricing.html`, `terms_of_service.html`, `process.html`, `index.html`, `website-design-development.html`, `ecommerce-development.html`, and the 10 `web-design-*-tx.html` city pages
- `assets/db-dialogs.js` (new; the designed pop-ups)
- `assets/email/` (new folder; artwork and photos the emails load)

Then commit, push, and turn on what you want on the **Autopilot** page.

## Left out on purpose

- Twelve pages where the only change was the contact form option ("No, new here" instead of the dash): 404, about, automated-follow-up, blog, careers, contact, portfolio, privacy_policy, privacy_request, seo-digital-marketing, service-areas, work. They work fine as they are.
- Files that haven't changed since the last package: `email-config.js`, `diamondback-consent.js`, `admin-login.html`, `assets/consent.js`, `sitemap.xml`, and migrations 019 to 021.
- `diamondback-automation.js`. It's switched off in `server.js`, so its small wording change doesn't matter.
- The `tools/` scripts. They're only for redrawing the email art.
