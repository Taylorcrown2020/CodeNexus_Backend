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
    return { start: f(s), end: f(e), year: y, text: `${f(s)} to ${f(e)}, ${y}` };
}
function firstName(lead) {
    const n = String((lead && lead.name) || '').trim();
    return n ? n.split(/\s+/)[0] : 'there';
}

const SERVICES = [
    { title: 'Custom websites', text: 'designed and built for your business, fast on any phone, and yours outright' },
    { title: 'Local SEO', text: 'so people searching in Austin and the Hill Country find you before a competitor' },
    { title: 'Custom CRM', text: 'leads, clients, invoices and follow ups in one place, set up around how you already work' },
];
const WHY = [
    { title: 'You own it', text: 'your site, your domain and your customer data, with no platform lock in' },
    { title: 'One price for the work', text: 'we charge for the project, never a cut of your sales' },
    { title: 'Local and reachable', text: 'a real person in Austin who answers the phone' },
];

/* Photos across the top of outreach and follow ups (from the website's own
   photography, cropped to 1200 x 560 in public/assets/email). */
const PHOTOS = {
    designer:  { src: 'photo-designer.jpg',     alt: 'A designer reviewing a website layout at a desk', width: 1200, height: 560 },
    checkout:  { src: 'photo-checkout.jpg',     alt: 'A customer paying online with a card', width: 1200, height: 560 },
    workspace: { src: 'photo-workspace.jpg',    alt: 'A laptop on a bright desk', width: 1200, height: 560 },
    store:     { src: 'photo-store-editor.jpg', alt: 'Editing an online store on a laptop', width: 1200, height: 560 },
    studio:    { src: 'photo-studio.jpg',       alt: 'A website on a desktop screen in a studio', width: 1200, height: 560 },
    phone:     { src: 'photo-phone.jpg',        alt: 'A phone held in one hand', width: 1200, height: 560 },
    brand:     { src: 'photo-brand.jpg',        alt: 'Brand strategy materials laid out on a table', width: 1200, height: 560 },
};

const ART = {
    valentines: { src: 'poster-valentines.png', width: 1200, height: 620, alt: 'Valentine\'s offer: 25% off' },
    love14:     { src: 'poster-love14.png', width: 1200, height: 620, alt: '14% off for Valentine\'s Day' },
    spring:     { src: 'poster-spring.png', width: 1200, height: 620, alt: 'Spring offer: 25% off' },
    blackfriday:{ src: 'poster-blackfriday.png', width: 1200, height: 620, alt: 'Black Friday: 25% off' },
    newclient:  { src: 'poster-newclient.png', width: 1200, height: 620, alt: 'New client offer: 25% off your first project' },
    flash:      { src: 'poster-flash-sale.png', width: 1200, height: 700, alt: 'Flash sale, 48 hours only: 20% off website refreshes' },
    welcome:    { src: 'poster-welcome.png', width: 1200, height: 640, alt: 'We\'re happy to have you' },
    shortlist:  { src: 'poster-shortlist.png', width: 1200, height: 520, alt: 'Still weighing it up?' },
    gift:       { src: 'poster-gift.png', width: 1200, height: 1000, alt: 'Here\'s a gift just for you: 15% off' },
    collage:    { src: 'poster-collage.png', width: 1200, height: 760, alt: 'Photos of small business owners at work' },
    referral:   { src: 'poster-referral.png', width: 1200, height: 560, alt: 'Know someone who needs a better website?' },
    checkup:    { src: 'poster-checkup.png', width: 1200, height: 560, alt: 'Website check-up' },
};

function codeChip(code, color) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:6px auto 4px;"><tr><td style="border:2px dashed ${color || E.BRAND.ink};border-radius:8px;padding:10px 22px;font-family:${E.FONT};font-size:13px;letter-spacing:.1em;color:${E.BRAND.muted};">USE CODE&nbsp; <strong style="color:${E.BRAND.ink};font-size:16px;letter-spacing:.14em;">${esc(code)}</strong></td></tr></table>`;
}
function fineprint(t) {
    return `<p style="margin:18px 0 0;font-family:${E.FONT};font-size:12.5px;line-height:1.55;color:${E.BRAND.muted};text-align:center;">${t}</p>`;
}

/* Promotions: artwork, a button straight under it, a short note in Taylor's
   voice, the code, a second button and the fine print. */
function promo({ ctx, art, color, window, code, headline, intro, fine, cta = 'Claim the offer', eyebrow }) {
    return E.poster({
        hero: Object.assign({ href: ctx.schedulingUrl }, art),
        preheader: `${art.alt}. New clients, through ${window.end}. Code ${code}.`,
        topline: `Offer runs ${window.text}`,
        color, ctaFirst: true,
        cta: { url: ctx.schedulingUrl, label: cta },
        eyebrow,
        title: `${firstName(ctx.lead)}, ${headline}`,
        intro,
        body: codeChip(code, color),
        cta2: { url: ctx.schedulingUrl, label: 'Book a 15 minute call' },
        after: fineprint(fine),
        unsubscribeUrl: ctx.unsubscribeUrl,
    });
}

const CARDS = (ctx) => [
    { img: 'card-website.jpg', title: 'Business website', text: 'Custom design, built to bring in calls', price: 'From $2,500', url: `${ctx.siteUrl}/website-design-development.html` },
    { img: 'card-store.jpg', title: 'Online store', text: 'Sell around the clock, no platform cut', price: 'From $5,500', url: `${ctx.siteUrl}/ecommerce-development.html` },
    { img: 'card-seo.jpg', title: 'Local SEO', text: 'Show up when people nearby search', price: 'From $1,800', url: `${ctx.siteUrl}/seo-digital-marketing.html` },
    { img: 'card-crm.jpg', title: 'Custom CRM', text: 'Every lead and client in one place', price: 'From $3,500', url: `${ctx.siteUrl}/diamondback-crm.html` },
];

/* Holiday notes: a greeting, an optional note typed in the admin (holiday
   hours, for example) and a sign off. No sales pitch. */
function holidayNote(ctx, { theme, eyebrow, title, intro, closing, defaultNote, noteTitle = 'Holiday hours', cta }) {
    const note = String(ctx.message || '').trim();
    return E.layout({
        theme,
        preheader: intro.slice(0, 110),
        eyebrow, title, intro,
        body: (note || defaultNote ? E.callout(note ? esc(note).replace(/\n/g, '<br>') : defaultNote, { tone: 'neutral', title: noteTitle }) : '') +
              (closing ? p(closing) : ''),
        cta: cta ? { url: ctx.schedulingUrl, label: cta } : null,
        after: E.signoff(),
        unsubscribeUrl: ctx.unsubscribeUrl,
    });
}

const TEMPLATES = {
    // ------------------------------------------------------------- outreach
    initial: {
        label: 'Initial outreach', group: 'Outreach',
        subject: (ctx) => `${firstName(ctx.lead)}, a better website for ${ctx.lead.company || 'your business'}`,
        html: (ctx) => E.layout({
            image: PHOTOS.designer,
            preheader: 'Custom websites, local SEO and CRMs for Austin and Hill Country businesses. You own everything we build.',
            eyebrow: 'An introduction',
            title: 'A website that brings in work, and a simple way to keep track of it.',
            intro: `Hi ${esc(firstName(ctx.lead))}, I'm Taylor. I run Diamondback Coding, a small studio in Austin that builds websites, local SEO and custom CRMs for businesses around Austin and the Hill Country.`,
            body: p('Most owners I talk to have the same three problems: a template site that looks like everyone else\'s, platform and app fees that keep creeping up, and leads spread across texts, email and paper. We fix those, and you own everything we build.') +
                  E.h2('What we do') + E.features(SERVICES) +
                  E.h2('How we work') + E.features(WHY) +
                  p('If you have fifteen minutes this week, I would like to hear what you are working on. I will tell you honestly whether we can help.', { margin: '4px 0 0' }),
            cta: { url: ctx.schedulingUrl, label: 'Book a 15 minute call' },
            secondary: { text: 'Or reply to this email, or call', url: `tel:${ctx.phoneDial}`, label: ctx.phone },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    zerotransactionfees: {
        label: 'Zero transaction fees', group: 'Outreach',
        subject: (ctx) => `${firstName(ctx.lead)}, what is your website platform really costing you?`,
        html: (ctx) => E.layout({
            image: PHOTOS.checkout,
            preheader: 'Plan fees, app subscriptions and per sale charges add up. A site you own never takes a cut.',
            hero: { eyebrow: 'Own your website', big: '0%', title: 'of your sales goes to us. Ever.', sub: 'We charge for the work, not a share of what you sell.' },
            eyebrow: 'Run the numbers',
            title: 'Small percentages add up to real money.',
            intro: `Hi ${esc(firstName(ctx.lead))}, hosted platforms usually charge a monthly plan, extra for the apps you need, and on some plans a fee on every sale on top of card processing. Each one looks small. Together they add up.`,
            body: feeTable([[75000, 2250], [200000, 6000], [500000, 15000]]) +
                  p('We charge for the project. Once your site is live, no percentage goes to us or to a platform, and you can move it anywhere you like.') +
                  E.h2('Why owners switch to us') + E.features([
                    { title: 'Built for you', text: 'every site starts from your business, not a theme thousands of others use' },
                    { title: 'One team for website, SEO and CRM', text: 'built to work together from the first day' },
                    { title: 'Real people', text: 'no ticket queue; call and you reach someone who knows your project' },
                  ]),
            cta: { url: ctx.schedulingUrl, label: 'See what you could keep' },
            secondary: { text: 'Fifteen minutes, no obligation.', url: `tel:${ctx.phoneDial}`, label: `Call ${ctx.phone}` },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    // ---------------------------------------------------------- follow-ups
    followup1: {
        label: '1. Initial follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `Following up, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            image: PHOTOS.workspace,
            eyebrow: 'Following up', title: 'Did my last note get buried?',
            body: 'I wrote a few days ago about your website. We build custom websites and CRMs that you own outright, with no platform taking a cut of your sales. If you have not had a chance to look, a short call is the quickest way to see whether we are a fit.',
            cta: 'Pick a time to talk' }),
    },
    followup2: {
        label: '2. Second follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `${firstName(ctx.lead)}, keep more of what you earn`,
        html: (ctx) => followup(ctx, {
            image: PHOTOS.store,
            eyebrow: 'One more thought', title: 'Keep more of what you earn.',
            body: 'Platform plans, apps and per sale fees quietly take a share of every order. A site you own takes nothing. For a business doing $200,000 a year, even 3% is $6,000 back in your pocket every year.',
            stats: [{ value: '$0', label: 'Taken from sales' }, { value: '100%', label: 'Yours to keep' }, { value: 'Austin', label: 'Local support' }],
            cta: 'Book a consultation' }),
    },
    followup3: {
        label: '3. Third follow-up', group: 'Follow-up sequence',
        subject: (ctx) => `Last note from me, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            image: PHOTOS.studio,
            eyebrow: 'Last note', title: 'I will leave it here for now.',
            body: 'I do not want to crowd your inbox, so this is my last note for a while. If a new website, better local search results or a proper system for your leads ever moves up your list, I would be glad to help. Just reply to this email.',
            cta: 'Book a call when the timing is right' }),
    },
    followupindefinite: {
        label: '4. Ongoing check-in', group: 'Follow-up sequence',
        subject: (ctx) => `Checking in, ${firstName(ctx.lead)}`,
        html: (ctx) => followup(ctx, {
            image: PHOTOS.phone,
            eyebrow: 'Checking in', title: 'Here when the timing is right.',
            body: 'It has been a while, so I wanted to check in. If anything has changed with your website, your search rankings or how you keep track of customers, I am happy to take a look and give you an honest opinion. No obligation.',
            cta: 'Schedule a call' }),
    },

    // -------------------------------------------------------------- promos
    valentinessale: {
        label: 'Valentine\'s Day sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Valentine's offer: 25% off your new website, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo({ ctx, window: w, art: ART.valentines, color: '#9E2B3B', code: 'VALENTINE25',
            headline: 'show your business some love this February.',
            intro: `Through ${esc(w.end)}, new clients get 25% off their first project. If a better website or a real system for your leads has been on your list, this is a good time to start.`,
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client. Cannot be combined with other offers.` }); },
    },
    springsale: {
        label: 'Spring sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Spring offer: 25% off for ${ctx.lead.company || firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 15); return promo({ ctx, window: w, art: ART.spring, color: '#2F5530', code: 'SPRING25',
            headline: 'spring is when customers start searching.',
            intro: 'Spring is when people around Austin and the Hill Country start looking for local services again. Launch a site that shows up and turns visitors into calls before the busy season, at 25% off.',
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    blackfriday: {
        label: 'Black Friday sale (25% off)', group: 'Promotions',
        subject: (ctx) => `Black Friday: 25% off your next project, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(11, 20, 12, 3); return promo({ ctx, window: w, art: ART.blackfriday, color: '#17150F', code: 'BLACKFRIDAY25',
            headline: 'start the new year with a site built to grow.',
            intro: 'Book your project by early December and start the new year with a website that ranks, converts and belongs entirely to you, at 25% off.',
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    initialsale: {
        label: 'New client offer (25% off)', group: 'Promotions',
        subject: (ctx) => `${firstName(ctx.lead)}, 25% off your first project with us`,
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 30); return promo({ ctx, window: w, art: ART.newclient, color: '#C2412D', code: 'WELCOME25',
            headline: 'your first project with us is 25% off.',
            intro: 'If you have been meaning to fix your website or get your leads out of spreadsheets and text threads, now is a good time. Your first project with us is 25% off for a limited time.',
            fine: `New clients only. 25% off one service: website development, or per user pricing on a custom CRM. Applies to projects started ${esc(w.text)}.` }); },
    },
    valentines14: {
        label: 'Valentine\'s 14% promo', group: 'Promotions',
        subject: (ctx) => `14% off for Valentine's, ${firstName(ctx.lead)}`,
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo({ ctx, window: w, art: ART.love14, color: '#9E2B3B', code: 'LOVE14',
            headline: 'a small thank you for Valentine\'s Day.',
            intro: 'A small thank you for the season: 14% off any new project booked before Valentine\'s Day.',
            fine: `New clients only. 14% off the initial project quote for work booked ${esc(w.text)}.` }); },
    },
    flashsale: {
        label: 'Flash sale (20% off refreshes, 48 hours)', group: 'Promotions',
        subject: (ctx) => `48 hours only: 20% off a website refresh, ${firstName(ctx.lead)}`,
        html: (ctx) => {
            const end = new Date(Date.now() + 48 * 3600e3).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/Chicago' });
            return E.poster({
                hero: Object.assign({ href: ctx.schedulingUrl }, ART.flash),
                preheader: `For the next 48 hours, 20% off a refresh of your current website. Ends ${end}.`,
                topline: `Limited time: ends ${end}`, color: '#C2412D', ctaFirst: true,
                cta: { url: ctx.schedulingUrl, label: 'Get 20% off' },
                title: 'Your website, refreshed for less.',
                intro: `Hi ${esc(firstName(ctx.lead))}, for the next 48 hours a refresh of your current website is 20% off: a new design, faster pages, clearer calls to action and the local SEO basics. Book a short call before ${esc(end)} and the price is locked in.`,
                body: codeChip('FLASH20', '#C2412D'),
                cta2: { url: ctx.schedulingUrl, label: 'Book before it ends' },
                after: fineprint(`20% off the quoted price of a website refresh booked by ${esc(end)}. New and returning clients. One offer per business.`),
                unsubscribeUrl: ctx.unsubscribeUrl,
            });
        },
    },
    shortlist: {
        label: 'Still weighing it up (packages)', group: 'Promotions',
        subject: (ctx) => `Still weighing it up, ${firstName(ctx.lead)}?`,
        html: (ctx) => E.poster({
            hero: Object.assign({ href: `${ctx.siteUrl}/pricing.html` }, ART.shortlist),
            preheader: 'The four projects most clients start with, and what they cost.',
            title: 'Got a shortlist?',
            intro: `Hi ${esc(firstName(ctx.lead))}, here are the four projects most of our clients start with, and roughly what they cost. Every price is quoted in writing before you commit, and you pay as the work is delivered.`,
            cards: CARDS(ctx),
            band: { bg: '#17150F', color: '#FFFFFF', title: 'Know your budget?', text: 'Tell us roughly what you have in mind and we will show you what it gets you.',
                buttons: [{ label: 'Under $3,000', url: ctx.schedulingUrl }, { label: '$3,000 to $8,000', url: ctx.schedulingUrl }, { label: '$8,000 and up', url: ctx.schedulingUrl }] },
            cta2: { url: ctx.schedulingUrl, label: 'Talk it through for 15 minutes' },
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    // ---------------------------------------------------------- client journey
    welcome: {
        label: 'Welcome, new client', group: 'Client journey',
        subject: (ctx) => `Welcome to Diamondback Coding, ${firstName(ctx.lead)}`,
        html: (ctx) => E.poster({
            hero: Object.assign({ href: ctx.portalUrl }, ART.welcome),
            preheader: 'Here is how the next few weeks work, and where to find everything.',
            title: 'We\u2019re glad you\u2019re here.',
            intro: `Hi ${esc(firstName(ctx.lead))}, thank you for choosing us. Here is how the next few weeks work, so nothing is a surprise.`,
            body: `<div style="text-align:left;">${E.steps([
                { title: 'Everything lives in your portal', text: 'Your agreement, invoices, project timeline and messages, in one place.' },
                { title: 'You see the work as it happens', text: 'A private preview link from the first build week. No waiting for a big reveal.' },
                { title: 'You pay as it is delivered', text: 'A down payment to start, then one invoice per milestone you approve.' },
                { title: 'Support after launch', text: '90 days of bug fixes are included. A care plan is there if you want one after that.' },
            ])}</div>`,
            cta: { url: ctx.portalUrl, label: 'Open your portal' },
            strip: [{ src: 'thumb-designer.jpg', alt: '' }, { src: 'thumb-brand.jpg', alt: '' }, { src: 'thumb-checkout.jpg', alt: '' }],
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },
    referral: {
        label: 'Referral ask (after launch)', group: 'Client journey',
        subject: (ctx) => `A small favor, ${firstName(ctx.lead)}`,
        html: (ctx) => E.poster({
            hero: Object.assign({ href: ctx.siteUrl }, ART.referral),
            preheader: 'Most of our best clients come from people like you.',
            title: 'Most of our best clients come from people like you.',
            intro: `Hi ${esc(firstName(ctx.lead))}, now that your project has been live for a while, I have a small favor to ask. If you know another owner who is unhappy with their website or drowning in leads they cannot keep track of, I would be grateful for an introduction.`,
            body: p('Reply to this email with their name, or forward this to them. I will take good care of them, and I will let you know how it goes.'),
            cta: { url: `mailto:contact@diamondbackcoding.com?subject=${encodeURIComponent('A referral from ' + (ctx.lead.name || 'a client'))}`, label: 'Introduce someone' },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },
    checkup: {
        label: 'Six month check-up', group: 'Client journey',
        subject: (ctx) => `${firstName(ctx.lead)}, time for a website check-up?`,
        html: (ctx) => E.poster({
            hero: Object.assign({ href: ctx.schedulingUrl }, ART.checkup),
            preheader: 'A free 20 minute review of speed, search and what is working.',
            title: 'How is your website doing?',
            intro: `Hi ${esc(firstName(ctx.lead))}, it has been about six months since launch, which is a good moment to look at how the site is performing. I will check speed, search rankings and which pages bring in calls, and tell you what I would change.`,
            body: `<div style="text-align:left;">${E.features([
                { title: 'Speed', text: 'how fast it loads on a phone, and what slows it down' },
                { title: 'Search', text: 'where you show up for the searches that matter' },
                { title: 'Leads', text: 'which pages turn visitors into calls and forms' },
            ])}</div>`,
            cta: { url: ctx.schedulingUrl, label: 'Book a free 20 minute check-up' },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },
    anniversary: {
        label: 'One year anniversary gift (15% off)', group: 'Client journey',
        subject: (ctx) => `A thank you gift for our first year, ${firstName(ctx.lead)}`,
        html: (ctx) => {
            const until = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' });
            return E.poster({
                hero: Object.assign({ href: ctx.schedulingUrl }, ART.gift),
                preheader: `15% off your next project, as a thank you. Good through ${until}.`,
                color: '#13233A',
                title: 'Thank you for a year together.',
                intro: `Hi ${esc(firstName(ctx.lead))}, it has been a year since we launched your project. As a thank you, your next project with us is 15% off: a new section, a store, local SEO, or anything on your list.`,
                body: codeChip('THANKYOU15', '#13233A'),
                cta: { url: ctx.schedulingUrl, label: 'Use my reward' },
                after: fineprint(`15% off the quoted price of one new project booked by ${esc(until)}. Not valid on maintenance plans.`),
                unsubscribeUrl: ctx.unsubscribeUrl,
            });
        },
    },
    applaud: {
        label: 'We applaud you (Small Business Saturday)', group: 'Holidays',
        subject: () => 'We applaud you',
        html: (ctx) => E.poster({
            hero: ART.collage,
            preheader: 'A note for Small Business Saturday, from one small business to another.',
            title: 'We applaud you.', serif: true, rule: '#D6336C',
            intro: `${esc(firstName(ctx.lead))}, you took an idea and turned it into a business people rely on. That is no small thing, and on Small Business Saturday we want to say it out loud.`,
            body: p('Running your own business can feel like you are the only one cheering for it. You are not. From one Austin small business to another: we see the early mornings, the weekends and the work nobody notices. Keep going.') +
                  p('If we can ever help, with your website, your search results or keeping track of customers, you know where to find us.', { margin: '0' }),
            cta: { url: ctx.siteUrl, label: 'Say hello' },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },

    // ------------------------------------------------------------- holidays
    holidaygreeting: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Holiday greeting', group: 'Holidays',
        subject: () => 'Happy holidays from Diamondback Coding',
        html: (ctx) => holidayNote(ctx, {
            theme: 'holidays', eyebrow: 'Season\'s greetings', title: `Happy holidays, ${firstName(ctx.lead)}.`,
            intro: 'As the year winds down, I wanted to say thank you. Whether we built something together this year or you simply let us into your inbox, it means a great deal to a small Austin business like ours.',
            defaultNote: `We take a short break between Christmas and New Year's Day. If anything urgent comes up with your website, call ${esc(ctx.phone)} and leave a message. We check messages every day.`,
            closing: 'Wishing you and your family a restful season and a strong start to the new year.' }),
    },
    newyear: {
        acceptsNote: 'A short note of your own (optional).',
        label: 'New year planning', group: 'Holidays',
        subject: (ctx) => `${firstName(ctx.lead)}, plans for the new year?`,
        html: (ctx) => E.layout({
            theme: 'newyear',
            preheader: 'A good time to plan your website, search visibility and lead tracking for the year ahead.',
            eyebrow: 'New year', title: 'A good time to plan the year ahead.',
            intro: `Hi ${esc(firstName(ctx.lead))}, January is when a lot of owners finally sit down with the list of things they meant to fix. If your website, your search visibility or how you track leads is on that list, I would be glad to help you plan it.`,
            body: E.features([
                    { title: 'Website refresh', text: 'a faster, clearer site that turns visitors into calls' },
                    { title: 'Local SEO plan', text: 'show up when people nearby search for what you do' },
                    { title: 'Lead tracking', text: 'a simple CRM so no inquiry slips through' },
                  ]) + (String(ctx.message || '').trim() ? textToHtml(ctx.message) : ''),
            cta: { url: ctx.schedulingUrl, label: 'Book a planning call' },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },
    july4: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Fourth of July', group: 'Holidays',
        subject: () => 'Happy Fourth of July from Diamondback Coding',
        html: (ctx) => holidayNote(ctx, {
            theme: 'july4', eyebrow: 'Independence Day', title: `Happy Fourth, ${firstName(ctx.lead)}.`,
            intro: 'From all of us in Austin, have a safe and happy Fourth of July. Thank you for supporting a small Texas business.',
            defaultNote: 'Our office is closed on July 4 and reopens the next business day. If something urgent comes up, call and leave a message.' }),
    },
    thanksgiving: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Thanksgiving', group: 'Holidays',
        subject: (ctx) => `Thank you, ${firstName(ctx.lead)}`,
        html: (ctx) => holidayNote(ctx, {
            theme: 'thanksgiving', eyebrow: 'Thanksgiving', title: 'Thank you for a great year.',
            intro: 'This time of year I like to stop and thank the people who make this business possible. Every project, referral and kind word this year has mattered.',
            defaultNote: 'Our office is closed Thursday and Friday for the holiday and reopens Monday.',
            closing: 'Wishing you a warm Thanksgiving with the people you love.' }),
    },

    // ------------------------------------------------- message-based (client)
    checkin:          msgTemplate('Check-in', 'Client', 'Checking in', 'Reply to this email'),
    referralrequest:  msgTemplate('Referral request', 'Client', 'A small favor', 'Refer a business', 'refer'),
    thankyou:         msgTemplate('Thank you', 'Client', 'Thank you', null),
    proposal:         msgTemplate('Proposal', 'Client', 'Your proposal', 'Book a call to go over it'),
    projectupdate:    msgTemplate('Project update', 'Client', 'Project update', 'Open your portal', 'portal'),
    invoicereminder:  msgTemplate('Invoice reminder', 'Client', 'A quick reminder', 'View and pay in your portal', 'portal'),
    projectcomplete:  msgTemplate('Project complete', 'Client', 'Your project is complete', 'See it in your portal', 'portal'),
    custom:           msgTemplate('Custom message', 'Other', null, null),
};

/** Yearly sales vs. what 3% in platform costs takes vs. what you keep with us. */
function feeTable(rows) {
    const B = E.BRAND, F = E.FONT;
    const th = (t, a) => `<td align="${a}" style="padding:0 0 9px;font-family:${F};font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;color:${B.muted};border-bottom:1px solid ${B.ink};">${t}</td>`;
    const td = (t, a, c) => `<td align="${a}" style="padding:13px 0;font-family:${a === 'left' ? F : E.SERIF};font-size:${a === 'left' ? 15 : 18}px;color:${c};border-bottom:1px solid ${B.hair};">${t}</td>`;
    const k = (n) => '$' + (n >= 1000 ? Math.round(n / 1000) + 'K' : n);
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 8px;">
  <tr>${th('Yearly sales', 'left')}${th('At 3% in platform costs', 'right')}${th('With us', 'right')}</tr>
  ${rows.map(([sales, fee]) => `<tr>${td(k(sales), 'left', B.ink)}${td('&minus;' + E.money(fee).replace('.00', ''), 'right', B.attention)}${td('$0', 'right', B.positive)}</tr>`).join('')}
</table>
<p style="margin:0 0 20px;font-family:${F};font-size:13px;line-height:1.55;color:${B.muted};">An illustration assuming platform, plan and app costs equal to 3% of sales. Card processing fees apply on any website.</p>`;
}

function followup(ctx, c) {
    return E.layout({
        image: c.image,
        preheader: c.body.slice(0, 120),
        eyebrow: c.eyebrow, title: c.title,
        intro: `Hi ${esc(firstName(ctx.lead))},`,
        body: p(esc(c.body)) + (c.stats ? E.stats(c.stats) : ''),
        cta: { url: ctx.schedulingUrl, label: c.cta },
        secondary: { text: 'Or reply here, or call', url: `tel:${ctx.phoneDial}`, label: ctx.phone },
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
            after: E.signoff(ctx.senderName || 'Taylor', ctx.senderName ? 'Diamondback Coding' : 'Founder, Diamondback Coding'),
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
    return Object.entries(TEMPLATES).map(([key, t]) => ({ key, label: t.label, group: t.group, messageBased: !!t.messageBased, acceptsNote: t.acceptsNote || null }));
}

module.exports = { render, list, TEMPLATES, seasonWindow, PHOTOS };
