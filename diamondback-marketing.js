// ============================================================================
// diamondback-marketing.js — Diamondback Coding
//
// Every outreach, follow-up, promotion and client-update email in one place,
// built on diamondback-email.js. The follow-up sender, marketing blasts,
// auto-campaigns and the admin preview all call render(), so what you preview
// is byte-for-byte what is sent.
//
// These used to be ~2,100 lines of separate hand-built HTML inside server.js:
// three different street addresses, an orange that isn't ours, offer dates
// hard-coded to 2026, an e-commerce "subscribe & save" line, and a
// "Valentine's 14%" template that was actually a copy of the spring sale.
// Several message-based templates (check-in, thank you, proposal, project
// update, invoice reminder, custom) crashed on send because they referenced
// an unsubscribe variable that was never defined.
// ============================================================================

const E = require('./diamondback-email');
const { esc, p, textToHtml } = E;

/** Next occurrence of a yearly window, as display strings. */
function seasonWindow(startMonth, startDay, endMonth, endDay) {
    const now = new Date();
    let y = now.getFullYear();
    const end = new Date(y, endMonth - 1, endDay, 23, 59);
    if (now > end) y += 1;
    const s = new Date(y, startMonth - 1, startDay), e = new Date(y, endMonth - 1, endDay);
    const f = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    return { start: f(s), end: f(e), year: y, text: `${f(s)} – ${f(e)}, ${y}` };
}
function firstName(lead) {
    const n = String((lead && lead.name) || '').trim();
    return n ? n.split(/\s+/)[0] : 'there';
}

const SERVICES = [
    { title: 'Custom websites', text: 'designed and built from scratch, fast on every phone, and yours outright' },
    { title: 'Local SEO', text: 'so people searching in Austin and the Hill Country find you first' },
    { title: 'Custom CRM', text: 'every lead, client, invoice and follow-up in one system built around how you work' },
];
const WHY = [
    { title: 'You own it', text: 'your site, your customer data, no platform lock-in' },
    { title: 'Zero transaction fees', text: 'we charge once for the work; every sale after that is yours' },
    { title: 'Local and reachable', text: 'a real person in Austin who answers the phone' },
];

function promo({ ctx, eyebrow, big, title, sub, code, window, intro, headline, cta = 'Claim the offer', fine }) {
    return E.layout({
        preheader: `${big} ${title} — ${window.text}. New clients, code ${code}.`,
        hero: { eyebrow, big, title, sub, code, tone: 'ink' },
        eyebrow: `Offer runs ${window.text}`,
        title: headline ? `${firstName(ctx.lead)}, ${headline}` : `${firstName(ctx.lead)}, this is a great time to build.`,
        intro,
        body: E.features(SERVICES) +
              E.callout(fine, { tone: 'gold', title: 'The fine print' }),
        cta: { url: ctx.schedulingUrl, label: cta },
        secondary: { text: 'Prefer to talk it through?', url: `tel:${ctx.phoneDial}`, label: `Call ${ctx.phone}` },
        unsubscribeUrl: ctx.unsubscribeUrl,
    });
}

const TEMPLATES = {
    // ------------------------------------------------------------- outreach
    initial: {
        label: 'Initial outreach', group: 'Outreach',
        subject: (ctx) => `${firstName(ctx.lead)}, a better website for ${ctx.lead.company || 'your business'}`,
        html: (ctx) => E.layout({
            preheader: 'Custom websites, local SEO and CRMs for Austin and Hill Country businesses — owned by you, zero transaction fees.',
            eyebrow: 'An introduction',
            title: 'Websites and systems that work as hard as you do.',
            intro: `Hi ${esc(firstName(ctx.lead))}, I'm Taylor, founder of Diamondback Coding. We build custom websites, local SEO and custom CRMs for businesses in Austin and across the Texas Hill Country.`,
            body: p('Most small businesses are stuck with a template site that looks like everyone else\'s, a platform that takes a cut of every sale, and leads scattered across texts, emails and sticky notes. We fix all three, and you own everything we build.') +
                  E.h2('What we do') + E.features(SERVICES) +
                  E.h2('Why businesses choose us') + E.features(WHY) +
                  p('If you have fifteen minutes this week, I\'d love to hear what you\'re working on and show you what we\'d do.', { margin: '4px 0 0' }),
            cta: { url: ctx.schedulingUrl, label: 'Book a 15-minute call' },
            secondary: { text: 'Or reply to this email, or call', url: `tel:${ctx.phoneDial}`, label: ctx.phone },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    zerotransactionfees: {
        label: 'Zero transaction fees', group: 'Outreach',
        subject: (ctx) => `${firstName(ctx.lead)}, how much are platform fees costing you?`,
        html: (ctx) => E.layout({
            preheader: 'Shopify, Squarespace and Wix take 2–5% of every sale. A site you own takes nothing.',
            hero: { eyebrow: 'Zero transaction fees', big: '$0', title: 'in platform fees. Every sale is yours.', tone: 'ink' },
            eyebrow: 'Run the numbers',
            title: 'Every sale you make, they take a cut.',
            intro: `Hi ${esc(firstName(ctx.lead))}, Shopify, Squarespace and Wix charge 2–5% on every transaction. It's easy to miss, and it adds up fast.`,
            body: feeTable([[75000, 2250], [200000, 6000], [500000, 15000]]) +
                  p('We charge once for the work. After that, every dollar you earn stays with you, not with a platform that did nothing to earn it.') +
                  E.h2('What sets us apart') + E.features([
                    { title: 'Custom-built, not templated', text: 'every site starts from scratch, not a $12 theme thousands of others use' },
                    { title: 'Website, SEO and CRM, one team', text: 'built to work together from day one' },
                    { title: 'Real people', text: 'no ticket queue; we pick up the phone' },
                  ]),
            cta: { url: ctx.schedulingUrl, label: 'See what you could keep' },
            secondary: { text: 'No obligation, no pitch deck, 15 minutes.', url: `tel:${ctx.phoneDial}`, label: `Call ${ctx.phone}` },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    // ---------------------------------------------------------- follow-ups
    followup1: {
        label: '1 · Initial follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `Following up, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            eyebrow: 'Just a quick note', title: 'Still thinking it over?',
            body: 'I wanted to check in on my last message. We build custom websites and CRM platforms that you own outright: no subscriptions to a platform, no transaction fees. If you haven\'t had a chance to look us over, five minutes on a call is all it takes to see if we\'re a fit.',
            cta: 'Schedule a quick call' }),
    },
    followup2: {
        label: '2 · Second follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `${firstName(ctx.lead)}, keep 100% of your revenue`,
        html: (ctx) => followup(ctx, {
            eyebrow: 'Following up again', title: 'You keep 100% of your revenue.',
            body: 'Platforms like Shopify and Squarespace quietly take 2–5% of every sale. With a custom Diamondback site that money stays with you, forever. For a business doing $200,000 a year, that can be $10,000 back every year.',
            stats: [{ value: '$0', label: 'Platform fees' }, { value: '100%', label: 'Ownership' }, { value: 'Local', label: 'Austin support' }],
            cta: 'Schedule a consultation' }),
    },
    followup3: {
        label: '3 · Third follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `Last note from me, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            eyebrow: 'One last thing', title: 'No pressure. I just wanted you to have this.',
            body: 'I won\'t keep filling your inbox. Before I go: our clients get custom-built websites they fully own, CRM systems tailored to how they work, and real human support. No templates and no platform lock-in. If the timing ever makes sense, we\'ll be here.',
            cta: 'Book a call when you\'re ready' }),
    },
    followupindefinite: {
        label: '∞ · Ongoing check-in', group: 'Follow-up sequence',
        subject: (ctx) => `Checking in, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            eyebrow: 'Checking in', title: 'We\'re here when the timing is right.',
            body: 'Timing isn\'t always right, and that\'s fine. When it is, we\'d love to talk about how a custom website or CRM can take work off your plate and keep more revenue in your business. No obligation, just a conversation.',
            cta: 'Schedule a call' }),
    },

    // -------------------------------------------------------------- promos
    valentinessale: {
        label: 'Valentine\'s Day sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Valentine's: 25% off your new website, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo({ ctx, window: w, eyebrow: 'Valentine\'s Day sale', big: '25% OFF', title: 'Show your business some love.', sub: 'Our biggest offer of the season on websites, SEO and custom CRMs.', code: 'VALENTINE25',
            headline: 'show your business some love this February.', 
            intro: 'For two weeks, new clients get 25% off their first project. If a better website or a real system for your leads has been on your list, this is the moment.',
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client. Not combinable with other offers.` }); },
    },
    springsale: {
        label: 'Spring sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Spring event: 25% off for ${ctx.lead.company || firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 15); return promo({ ctx, window: w, eyebrow: 'Spring event', big: '25% OFF', title: 'Fresh season, fresh website.', sub: 'Websites, local SEO and custom CRMs, all 25% off for new clients.', code: 'SPRING25',
            headline: 'spring is when customers start searching.', 
            intro: 'Spring is when Hill Country customers start searching again. Launch a site that ranks and converts before they do, at 25% off.',
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    blackfriday: {
        label: 'Black Friday sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Black Friday: 25% off, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(11, 20, 12, 3); return promo({ ctx, window: w, eyebrow: 'Black Friday', big: '25% OFF', title: 'Our biggest offer of the year.', sub: 'Start the new year with a website and CRM built to grow with you.', code: 'BLACKFRIDAY25',
            headline: 'start the new year with a site built to grow.', 
            intro: 'Book your project by early December and start January with a site that ranks, converts and is entirely yours, at 25% off.',
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    initialsale: {
        label: 'New client offer (25% off)', group: 'Promotions',
        subject: (ctx) => `${firstName(ctx.lead)}, 25% off your first project`,
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 30); return promo({ ctx, window: w, eyebrow: 'Limited time', big: '25% OFF', title: 'your first project with us.', sub: 'Choose one: 25% off website development, or 25% off per user on a custom CRM.', code: 'WELCOME25',
            headline: 'your first project with us is 25% off.', 
            intro: 'Transform how your business shows up online and how it handles every lead. For a limited time, your first project with us is 25% off.',
            fine: `New clients only. 25% off one service: website development, or per-user pricing on a custom CRM. Applies to projects started ${esc(w.text)}.` }); },
    },
    valentines14: {
        label: 'Valentine\'s 14% promo', group: 'Promotions',
        subject: (ctx) => `14% off for Valentine's, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo({ ctx, window: w, eyebrow: 'For February 14th', big: '14% OFF', title: 'A little love for your business.', sub: '14% off any new website, SEO or CRM project.', code: 'LOVE14',
            headline: 'a small thank-you, just in time for Valentine\'s.', 
            intro: 'A small thank-you for the season: 14% off any new project booked before Valentine\'s Day.',
            fine: `New clients only. 14% off the initial project quote for work booked ${esc(w.text)}.` }); },
    },

    // ------------------------------------------------- message-based (client)
    checkin:          msgTemplate('Check-in', 'Client', 'Just checking in', 'Reply to this email'),
    referralrequest:  msgTemplate('Referral request', 'Client', 'A small favour', 'Refer a business'),
    thankyou:         msgTemplate('Thank you', 'Client', 'Thank you', null),
    proposal:         msgTemplate('Proposal', 'Client', 'Your proposal', 'Book a call to go over it'),
    projectupdate:    msgTemplate('Project update', 'Client', 'Project update', 'Open your portal', 'portal'),
    invoicereminder:  msgTemplate('Invoice reminder', 'Client', 'Friendly reminder', 'View and pay in your portal', 'portal'),
    projectcomplete:  msgTemplate('Project complete', 'Client', 'Your project is complete', 'See it in your portal', 'portal'),
    custom:           msgTemplate('Custom message', 'Other', null, null),
};

/** Yearly sales vs. what a 3% platform fee takes vs. what you keep with us. */
function feeTable(rows) {
    const B = E.BRAND, F = E.FONT;
    const th = (t, a) => `<td align="${a}" style="padding:0 0 10px;font-family:${F};font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:${B.muted};border-bottom:2px solid ${B.ink};">${t}</td>`;
    const td = (t, a, c, w) => `<td align="${a}" style="padding:13px 0;font-family:${F};font-size:15px;font-weight:${w};color:${c};border-bottom:1px solid ${B.edge};">${t}</td>`;
    const k = (n) => '$' + (n >= 1000 ? Math.round(n / 1000) + 'K' : n);
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;">
  <tr>${th('Yearly sales', 'left')}${th('Platform takes (3%)', 'right')}${th('With us', 'right')}</tr>
  ${rows.map(([sales, fee]) => `<tr>${td(k(sales), 'left', B.ink, 700)}${td('&minus;' + E.money(fee).replace('.00', ''), 'right', B.attention, 600)}${td('$0', 'right', B.positive, 800)}</tr>`).join('')}
</table>
<p style="margin:0 0 18px;font-family:${F};font-size:12.5px;color:${B.muted};">Based on a 3% platform transaction fee; many charge more.</p>`;
}

function followup(ctx, c) {
    return E.layout({
        preheader: c.body.slice(0, 120),
        eyebrow: c.eyebrow, title: c.title,
        intro: `Hi ${esc(firstName(ctx.lead))},`,
        body: p(esc(c.body)) + (c.stats ? E.stats(c.stats) : ''),
        cta: { url: ctx.schedulingUrl, label: c.cta },
        secondary: { text: 'Or just reply here, or call', url: `tel:${ctx.phoneDial}`, label: ctx.phone },
        after: E.signoff(),
        unsubscribeUrl: ctx.unsubscribeUrl,
    });
}

function msgTemplate(label, group, eyebrow, ctaLabel, ctaTarget = 'schedule') {
    return {
        label, group, messageBased: true,
        subject: (ctx) => ctx.subject || `${label} from Diamondback Coding`,
        html: (ctx) => E.layout({
            preheader: String(ctx.message || '').replace(/\s+/g, ' ').slice(0, 120),
            eyebrow: eyebrow || undefined,
            title: ctx.subject || label,
            body: textToHtml(ctx.message || ''),
            cta: ctaLabel ? { url: ctaTarget === 'portal' ? ctx.portalUrl : ctaTarget === 'refer' ? ctx.siteUrl : ctx.schedulingUrl, label: ctaLabel } : null,
            after: E.signoff(ctx.senderName || 'The Diamondback Coding team', ctx.senderName ? 'Diamondback Coding' : 'Austin, Texas'),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    };
}

/**
 * Render a template.
 * ctx: { lead, subject, message, unsubscribeUrl, schedulingUrl, portalUrl, siteUrl, bookingHTML, senderName }
 * Returns { key, subject, html }.
 */
function render(key, ctx = {}) {
    const C = require('./diamondback-documents').COMPANY;
    // {{name}} / {{Name}} / {{first_name}} in a subject or message become the lead's first name.
    const fn = firstName(ctx.lead || {});
    const personal = (v) => String(v || '').replace(/\{\{\s*(name|Name|first_name|firstName)\s*\}\}/g, fn);
    const full = {
        lead: ctx.lead || {},
        subject: personal(ctx.subject),
        message: personal(ctx.message),
        unsubscribeUrl: ctx.unsubscribeUrl || null,
        schedulingUrl: ctx.schedulingUrl || `${E.SITE}/contact.html`,
        portalUrl: ctx.portalUrl || `${E.SITE}/customer_portal.html`,
        siteUrl: ctx.siteUrl || E.SITE,
        bookingHTML: ctx.bookingHTML || '',
        senderName: ctx.senderName || null,
        phone: C.phone, phoneDial: String(C.phone || '').replace(/[^\d+]/g, ''),
    };
    const t = TEMPLATES[key] || TEMPLATES.custom;
    const subject = (t.messageBased || !full.subject) ? t.subject(full) : full.subject;
    return { key: TEMPLATES[key] ? key : 'custom', subject, html: t.html({ ...full, subject }) };
}

function list() {
    return Object.entries(TEMPLATES).map(([key, t]) => ({ key, label: t.label, group: t.group, messageBased: !!t.messageBased }));
}

module.exports = { render, list, TEMPLATES, seasonWindow };
