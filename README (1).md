# Diamondback Coding: milestone billing, agreements v4, call details, pop-ups and email redesign

This package includes everything from the earlier packages that is not live yet. Production on Render was still running old backend code at the last check, so copy **all** of these files.

## Install

1. Copy the files into your repo (Taylorcrown2020/CodeNexus_Backend):
   - every `.js` file in this folder goes to the **repo root** (replace the old ones)
   - `migrations/*.sql` goes to `migrations/`
   - everything in `public/` goes to `public/` (including `public/assets/email/`, which is new)
   - `tools/email_art.py` is optional; it redraws the holiday banners
2. Commit and push. Render redeploys, and the migrations (019 to 022) run automatically when the server starts.
3. After the deploy, open the admin portal. If it shows the "server not updated" banner, the push did not reach Render.

Nothing new needs to be set in Render. Optional settings:
- `COMPANY_LLC_NAME` (default `Diamondback Coding LLC`)
- `DEFAULT_DEPOSIT_PCT` (default `30`)
- `EMAIL_ASSET_URL` (default `https://diamondbackcoding.com/assets/email`)

## What changed

**Scheduled calls.** Click any call (dashboard, schedule, calendar, setup calls) to open a panel with everything the person entered: name, email, phone, business, message, where they booked from and past calls. You can mark it complete, no show or cancelled and keep private notes.

**Sales agreements (terms version 4).**
- Diamondback Coding LLC is the provider. The client's business name, signer title and address go into the agreement.
- Service-specific terms for websites, ecommerce, SEO, CRM implementation, custom software and integrations.
- A project start date and target completion date. Each milestone has a time period (3 days to 6 months), and target dates follow on from the start date.
- **No payment at the end.** A down payment of 30% (you can set 20% to 50%) is due on signing. Each milestone has its own cost, and the milestones must add up to the rest of the price. Tax is worked out per payment, and the last one absorbs any rounding cent, so the total always matches.
- When you mark a milestone complete on the Project Timelines tab, its invoice is created and sent by email, by text and in the portal. Invoices are due within 14 days (you can change this).
- Late charges: 1.5% per 30 days after a 5 day grace period (both editable). The daily job adds the charge to the unpaid invoice once per period.
- Post-launch support: 90 days of bug fixes, with what is excluded spelled out. A maintenance plan is offered as a separate, optional subscription.
- Hosting and third-party costs depend on the client: they host it, you set it up billed to them, it comes with a maintenance plan, it is included for a set number of months, or none is needed.
- An agreement **cannot be completed while any invoice is unpaid**. Once everything is paid it completes by itself (or you can complete it), any open timeline milestones turn green, and the client gets a thank you email with a short survey (`/survey.html`).
- Agreements signed before this update still show exactly the text that was signed (checked by fingerprint).

**Customer portal.** The project timeline shows each milestone's payment: what it will cost, the invoice when it is due, and when it is paid.

**Pop-ups.** Every notice, confirmation and question in the admin portal, the customer portal and the CRM now uses a designed pop-up in place of the browser's default box.

**Emails.** One design for every email (about 100 in all), with plainer, more professional wording and the LLC footer. Marketing emails have photos from the website. There are seven holiday editions with original banner art: holiday season, new year, Valentine's Day, spring, Fourth of July, Thanksgiving and Black Friday. Four new holiday templates (Holiday greeting, New year planning, Fourth of July and Thanksgiving) are in the email pickers, with a box for your holiday hours.

## Please check

- **Have a Texas attorney review the version 4 agreement terms** before you use them with clients. I am not a lawyer, and this is not legal advice.
- The "zero transaction fees" email now states plainly that card processing fees apply on any website, and labels its table as an illustration. That keeps the claim accurate.
- Rotate any secrets that were ever committed in `.env`.
