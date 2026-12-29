// ============================================================================
// diamondback-marketing.js — Diamondback Coding
//
// Every outreach, follow-up, promotion and client-update email in one place,
// built on diamondback-email.js. Rewritten Dec 2026 to read like a note from
// Taylor: a real photo, a short headline, plain paragraphs, one button. The follow-up sender, marketing blasts,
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

/* Real photos across the top. Website concepts are our own studio work; the
   seasonal and client photos are free to use under the Unsplash License
   (see public/assets/email/PHOTO-CREDITS.txt). All sit in public/assets/email. */
const PHOTOS = {
    designer:  { src: 'photo-designer.jpg',     alt: 'A designer reviewing a website layout at a desk', width: 1200, height: 560 },
    checkout:  { src: 'photo-checkout.jpg',     alt: 'A customer paying online with a card', width: 1200, height: 560 },
    workspace: { src: 'photo-workspace.jpg',    alt: 'A laptop on a bright desk', width: 1200, height: 560 },
    store:     { src: 'photo-store-editor.jpg', alt: 'Editing an online store on a laptop', width: 1200, height: 560 },
    studio:    { src: 'photo-studio.jpg',       alt: 'A website on a desktop screen in a studio', width: 1200, height: 560 },
    phone:     { src: 'photo-phone.jpg',        alt: 'A phone held in one hand', width: 1200, height: 560 },
    brand:     { src: 'photo-brand.jpg',        alt: 'Brand strategy materials laid out on a table', width: 1200, height: 560 },
    // Website design concepts
    northwind: { src: 'photo-northwind.jpg',      alt: 'A clean photography website open on a laptop', width: 1200, height: 641 },
    storeLaptop:{ src: 'photo-store-laptop.jpg',  alt: 'Editing an online store on a laptop', width: 1200, height: 651 },
    oakstone:  { src: 'photo-oakstone-v2.jpg',    alt: 'The Oakstone luxury home builder website, a modern stone and glass house at dusk', width: 1200, height: 675 },
    purevolt:  { src: 'photo-cleanvolt.jpg',      alt: 'The CleanVolt clean energy website on a desktop screen', width: 1200, height: 760 },
    legacy:    { src: 'photo-loving-legacy.jpg',  alt: 'A family photography website on a laptop', width: 1200, height: 641 },
    willowPine:{ src: 'photo-willow-pine.jpg',    alt: 'A Texas family photography website on a desktop and phone', width: 1200, height: 857 },
    seo:       { src: 'photo-seo-results.jpg',    alt: 'A wedding photography website next to a search performance panel', width: 1200, height: 641 },
    crownag:   { src: 'photo-crownag-v2.jpg',     alt: 'The CrownAg farm website among other design concepts', width: 1200, height: 760 },
    glass:     { src: 'photo-glass.jpg',          alt: 'A modern glass office building against a blue sky', width: 933, height: 500 },
    // Real photos for promotions, holidays and client milestones (Unsplash License)
    holidayShop: { src: 'photo-holiday-storefront.jpg',   alt: 'A small town shop window decorated for Christmas', width: 1200, height: 560 },
    sparkler:    { src: 'photo-newyear-sparkler.jpg',     alt: 'A lit sparkler at dusk', width: 1200, height: 560 },
    roses:       { src: 'photo-valentines-roses.jpg',     alt: 'A bouquet of red roses on a wooden table', width: 1200, height: 560 },
    tulips:      { src: 'photo-valentines-tulips.jpg',    alt: 'Pink and purple tulips', width: 1200, height: 560 },
    bluebonnets: { src: 'photo-spring-bluebonnets.jpg',   alt: 'Bluebonnets in front of an old stone house in the Texas Hill Country', width: 1200, height: 560 },
    porchFlag:   { src: 'photo-july4-porch-flag.jpg',     alt: 'An American flag on a front porch', width: 1200, height: 560 },
    pumpkins:    { src: 'photo-thanksgiving-pumpkins.jpg',alt: 'Pumpkins and squash on tables at a farm stand', width: 1200, height: 560 },
    shopping:    { src: 'photo-blackfriday-shopping.jpg', alt: 'A shopper carrying bags', width: 1200, height: 560 },
    storefront:  { src: 'photo-open-storefront.jpg',      alt: 'A small shop front with open signs and flower pots', width: 1200, height: 560 },
    openSign:    { src: 'photo-open-sign-owner.jpg',      alt: 'A cafe owner holding a sign that says yes we are open', width: 1200, height: 560 },
    hourglass:   { src: 'photo-flash-hourglass.jpg',      alt: 'A wooden hourglass with the sand running', width: 1200, height: 560 },
    gift:        { src: 'photo-gift-boxes.jpg',           alt: 'Wrapped gift boxes', width: 1200, height: 560 },
    welcome:     { src: 'photo-welcome-handshake.jpg',    alt: 'Two people shaking hands across a desk', width: 1200, height: 560 },
    handshake:   { src: 'photo-referral-handshake.jpg',   alt: 'Two business owners shaking hands over coffee', width: 1200, height: 560 },
};

const hello = () => p('Hello,');
const bullets = (list) => E.features(list);
const B = E.BRAND, F = E.FONT;
const strong = (t) => `<strong style="color:${B.ink};">${t}</strong>`;

/* Two or four pictures side by side (design concepts, CRM screens). */
function gallery(items, { caption = true } = {}) {
    const rows = []; for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 14px;">${rows.map(r => `<tr>${r.map((it, j) => `
      <td width="50%" valign="top" style="padding:0 ${j === 0 ? 7 : 0}px 14px ${j === 1 ? 7 : 0}px;">
        <img src="${esc(E.asset(it.src))}" width="261" alt="${esc(it.alt || '')}" style="display:block;width:100%;height:auto;border:0;background:${B.panel};">
        ${caption && it.caption ? `<div style="font-family:${F};font-size:13.5px;line-height:1.45;color:${B.muted};margin-top:7px;">${esc(it.caption)}</div>` : ''}
      </td>`).join('')}${r.length < 2 ? '<td width="50%"></td>' : ''}</tr>`).join('')}</table>`;
}

/** Yearly sales vs. what a 2% platform fee takes vs. with us. */
function feeTable(rows) {
    const th = (t, a) => `<td align="${a}" style="padding:0 0 8px;font-family:${F};font-size:13px;font-weight:700;color:${B.muted};border-bottom:1px solid ${B.ink};">${t}</td>`;
    const td = (t, a, bold) => `<td align="${a}" style="padding:11px 0;font-family:${F};font-size:15.5px;font-weight:${bold ? 700 : 400};color:${B.ink};border-bottom:1px solid ${B.hair};">${t}</td>`;
    const k = (n) => '$' + Math.round(n / 1000) + 'K';
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;">
  <tr>${th('Online sales per year', 'left')}${th('A 2% platform fee costs', 'right')}${th('With us', 'right')}</tr>
  ${rows.map(([sales, fee]) => `<tr>${td(k(sales), 'left')}${td(E.money(fee).replace('.00', ''), 'right')}${td('$0', 'right', true)}</tr>`).join('')}
</table>
<p style="margin:0 0 18px;font-family:${F};font-size:13px;line-height:1.5;color:${B.muted};">Example only, using a 2% platform fee. Card processing fees are charged by your payment processor on every website, including ours, and are not shown here.</p>`;
}

function fineprint(t) {
    return `<p style="margin:22px 0 0;font-family:${F};font-size:12.5px;line-height:1.55;color:${B.muted};">${t}</p>`;
}
const codeLine = (code, how = 'when you book, or just mention it on our call') =>
    p(`Use code ${strong(esc(code))} ${how}.`);

/* A note from Taylor: photo, headline, Hello, the text, one button. */
function note(ctx, { image, theme, title, preheader, body, cta, ctaUrl, secondary = true, after = '', ps = '' }) {
    return E.layout({
        image, theme, title, preheader,
        intro: 'Hello,',
        body,
        cta: cta ? { url: ctaUrl || ctx.schedulingUrl, label: cta } : null,
        secondary: secondary && cta ? { text: 'Or reply to this email, or call', url: `tel:${ctx.phoneDial}`, label: ctx.phone } : null,
        after: E.signoff() + (ps ? p(`P.S. ${ps}`, { margin: '20px 0 0', size: 15, color: B.muted }) : '') + after,
        unsubscribeUrl: ctx.unsubscribeUrl,
    });
}

/* Promotions: photo, headline, a short note, the code, a button, fine print. */
function promo(ctx, { image, window, code, title, preheader, body, cta = 'Book a call', fine }) {
    return note(ctx, {
        image, title, preheader: preheader || `${title}. Through ${window.end}.`,
        body: body + codeLine(code),
        cta,
        after: fineprint(fine),
    });
}

/* Holiday notes: a greeting, holiday hours (typed in the admin, or the
   standard line), a closing. No sales pitch. */
function holidayNote(ctx, { theme, title, text, closing, defaultNote, noteTitle = 'Holiday hours', cta }) {
    const typed = String(ctx.message || '').trim();
    const hours = typed ? esc(typed).replace(/\n/g, '<br>') : defaultNote;
    return note(ctx, {
        theme, title, preheader: text.slice(0, 110),
        body: p(text) + (hours ? p(`${strong(noteTitle + ':')} ${hours}`) : '') + (closing ? p(closing) : ''),
        cta, secondary: false,
    });
}

const CARDS = (ctx) => [
    { img: 'card-website.jpg', title: 'Business website', text: 'Custom design, built to bring in calls', price: 'From $2,500', url: `${ctx.siteUrl}/website-design-development.html` },
    { img: 'card-store.jpg', title: 'Online store', text: 'Sell online with no platform cut', price: 'From $5,500', url: `${ctx.siteUrl}/ecommerce-development.html` },
    { img: 'card-seo.jpg', title: 'Local SEO', text: 'Show up when people nearby search', price: 'From $1,800', url: `${ctx.siteUrl}/seo-digital-marketing.html` },
    { img: 'card-crm.jpg', title: 'Custom CRM', text: 'Every lead and client in one place', price: 'From $3,500', url: `${ctx.siteUrl}/diamondback-crm.html` },
];

const TEMPLATES = {
    // ------------------------------------------------------------- outreach
    initial: {
        label: 'Initial outreach', group: 'Outreach',
        subject: (ctx) => 'A web designer here in Austin',
        html: (ctx) => note(ctx, {
            image: PHOTOS.northwind,
            preheader: 'I build websites, local SEO and simple CRMs for small businesses around Austin and the Hill Country.',
            title: 'I build websites for local businesses.',
            body: p(`My name is Taylor, and I run Diamondback Coding here in Austin. I build websites, local SEO and simple systems for keeping track of customers, for small businesses around Austin and the Texas Hill Country.`) +
                  p(`A lot of the owners I talk to have a site that is slow on a phone, hard to update, or just does not bring in calls anymore. That is the kind of thing I fix. When the work is done, you own the site outright. I do not take a cut of your sales and I do not lock you into a platform.`) +
                  p(`If it would help, I can look at your current site and tell you honestly what I would change. It takes about 15 minutes and there is no cost.`),
            cta: 'Pick a time to talk',
        }),
    },

    zerotransactionfees: {
        label: 'Zero transaction fees', group: 'Outreach',
        subject: (ctx) => 'Stop paying a fee on every sale',
        html: (ctx) => note(ctx, {
            image: PHOTOS.storeLaptop,
            preheader: 'You pay your card processor\u2019s normal rate. We never add a platform fee on top of it.',
            title: 'You should not have to pay a fee on every sale.',
            body: p(`When a customer pays you online, two kinds of fees can come out of that sale. Only one of them has to.`) +
                  p(`${strong('Card processing.')} Stripe, Square, PayPal or your bank charges a small rate on every card payment, online or in person. Every business pays this, and it is the same with us.`) +
                  p(`${strong('Platform fees.')} Some website builders take their own cut on top of card processing. Squarespace\u2019s entry plan adds a fee to each sale, and Shopify adds one when you use a payment processor other than its own. Those fees grow right along with your sales, and that is before monthly plans and paid apps.`) +
                  p(`With a Diamondback site, there is no second fee. We charge for building the site, not a percentage of what you sell. After that, your customer\u2019s payment goes through your card processor and into your bank, and nothing else comes out of it.`) +
                  p(`Here is what a 2% platform fee adds up to over a year:`, { margin: '0 0 8px' }) +
                  feeTable([[75000, 1500], [200000, 4000], [500000, 10000]]) +
                  p(`If you tell me what you use now, I will show you what you are paying in platform fees and what you would keep.`),
            cta: 'See what you would keep',
        }),
    },

    seo: {
        label: 'Local SEO', group: 'Outreach',
        subject: (ctx) => 'Are customers finding you on Google?',
        html: (ctx) => note(ctx, {
            image: PHOTOS.seo,
            preheader: 'Most people choose from the first few businesses Google shows them.',
            title: 'When people nearby search for what you do, do they find you?',
            body: p(`Most people pick from the first few businesses Google shows them. If you are not one of them, a lot of customers never see you at all.`) +
                  p(`Getting there usually comes down to a few things:`, { margin: '0 0 8px' }) +
                  bullets([
                    'A complete, active Google Business Profile',
                    'A page on your site for each service and each town you serve',
                    'A site that loads quickly on a phone',
                    'A steady stream of new reviews',
                  ]) +
                  p(`I set that up, send you a short report each month in plain English, and you own all of it.`) +
                  p(`If you would like, I will run a free check on how you show up right now and send you what I find.`),
            cta: 'Get a free search check',
        }),
    },

    crm: {
        label: 'Custom CRM', group: 'Outreach',
        subject: (ctx) => 'Where do your new leads end up?',
        html: (ctx) => note(ctx, {
            preheader: 'A simple system that keeps every lead, follow up and invoice in one place.',
            title: 'Keeping track of leads without the sticky notes.',
            body: p(`If your new inquiries live in texts, voicemails, an inbox and a notepad, a few of them are probably slipping through. It happens to almost everyone.`) +
                  p(`I build simple CRMs for small businesses. Every lead lands in one place, you can see at a glance who is ready to buy, follow up emails go out on schedule, and you can send invoices from the same screen.`) +
                  gallery([
                    { src: 'crm-summitpeak.jpg', alt: 'A lead card showing a lead score of 88 and a moving soon tag', caption: 'Each lead gets a score, so you know who to call first.' },
                    { src: 'crm-ai-strategy.jpg', alt: 'A lead card showing a lead score of 92 and an available tag', caption: 'Notes, status and next steps in one card.' },
                  ]) +
                  p(`It is set up around the way you already work, and there are no per seat fees that go up every year.`),
            cta: 'See a quick demo',
        }),
    },

    ourwork: {
        label: 'Design concepts (portfolio)', group: 'Outreach',
        subject: (ctx) => 'A few sites from our studio',
        html: (ctx) => note(ctx, {
            image: PHOTOS.crownag,
            preheader: 'A few design concepts from our studio, each one designed from scratch.',
            title: 'A few recent design concepts.',
            body: p(`It is easier to show than to explain, so here are a few design concepts from our studio. Each one was designed from scratch for the kind of business it is for.`) +
                  gallery([
                    { src: 'work-jake-miller.jpg', alt: 'A landscape photography website on a desktop and phone', caption: 'Landscape photography' },
                    { src: 'work-cleanvolt.jpg', alt: 'The CleanVolt clean energy website', caption: 'Clean energy company' },
                    { src: 'work-oakstone-v2.jpg', alt: 'The Oakstone home builder website', caption: 'Custom home builder' },
                    { src: 'work-loving-legacy.jpg', alt: 'A family photography website', caption: 'Family portrait studio' },
                  ]) +
                  p(`Yours would be built the same way, around your customers, your services and your town.`),
            cta: 'Let\u2019s talk about yours',
        }),
    },

    // ---------------------------------------------------------- follow-ups
    followup1: {
        label: '1. Initial follow-up', group: 'Follow-up sequence',
        subject: (ctx) => 'Following up on my last email',
        html: (ctx) => followup(ctx, {
            image: PHOTOS.oakstone,
            body: [
                'I sent you a note a few days ago about your website and wanted to make sure it did not get lost.',
                'The picture above is one of the sites we designed recently. Everything we build starts from scratch for the business, not from a template.',
                'If you have 15 minutes this week, I would be glad to show you what yours could look like.',
            ],
            cta: 'Pick a time that works' }),
    },
    followup2: {
        label: '2. Second follow-up', group: 'Follow-up sequence',
        subject: (ctx) => 'What your website should be doing for you',
        html: (ctx) => followup(ctx, {
            image: PHOTOS.purevolt,
            body: [
                'A good small business website does three things. It tells people exactly what you do, it makes it easy for them to call or book, and it shows up when someone nearby searches.',
                'If yours is missing one of those, you are probably losing a few customers to a competitor who simply looks better online. That is usually a fixable problem, and often not an expensive one.',
                'Want me to take a quick look and tell you what I would change?',
            ],
            cta: 'Book a free consultation' }),
    },
    followup3: {
        label: '3. Third follow-up', group: 'Follow-up sequence',
        subject: (ctx) => 'My last note for a while',
        html: (ctx) => followup(ctx, {
            image: PHOTOS.legacy,
            body: [
                'I do not want to crowd your inbox, so this will be my last note for a while.',
                'If a new website, better Google results or an easier way to keep track of customers moves up your list, just reply to this email. I will be glad to help whenever the timing is right.',
            ],
            cta: 'Book a call when you are ready' }),
    },
    followupindefinite: {
        label: '4. Ongoing check-in', group: 'Follow-up sequence',
        subject: (ctx) => 'Checking in',
        html: (ctx) => followup(ctx, {
            image: PHOTOS.willowPine,
            body: [
                'It has been a while, so I wanted to check in.',
                'If anything has changed with your website, your search results or how you handle new leads, I am happy to take a look and give you an honest opinion. No cost and no pressure.',
            ],
            cta: 'Schedule a quick call' }),
    },

    // -------------------------------------------------------------- promos
    valentinessale: {
        label: 'Valentine\'s Day sale (25% off)', group: 'Promotions',
        subject: (ctx) => "25% off a new website through Valentine's Day",
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo(ctx, { window: w, image: PHOTOS.roses, code: 'VALENTINE25',
            title: `25% off your first project through ${w.end}.`,
            body: p(`If a new website or a better way to handle your leads has been on your list, February is a good month to start.`) +
                  p(`New clients get 25% off their first project with us through ${esc(w.end)}.`),
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client. Cannot be combined with other offers.` }); },
    },
    springsale: {
        label: 'Spring sale (25% off)', group: 'Promotions',
        subject: (ctx) => 'Spring offer: 25% off a new website',
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 15); return promo(ctx, { window: w, image: PHOTOS.bluebonnets, code: 'SPRING25',
            title: 'Get your website ready before the spring rush.',
            body: p(`Spring is when people around Austin and the Hill Country start looking for local services again. If your website is not ready for that, now is a good time to fix it.`) +
                  p(`Through ${esc(w.end)}, new clients get 25% off their first project.`),
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    blackfriday: {
        label: 'Black Friday sale (25% off)', group: 'Promotions',
        subject: (ctx) => 'Black Friday: 25% off your next project',
        html: (ctx) => { const w = seasonWindow(11, 20, 12, 3); return promo(ctx, { window: w, image: PHOTOS.shopping, code: 'BLACKFRIDAY25',
            title: 'Our Black Friday offer: 25% off.',
            body: p(`This is the one big sale we run each year. Book a project by ${esc(w.end)} and it is 25% off, so you can start the new year with a website that works and belongs entirely to you.`),
            fine: `New clients only. 25% off the initial project quote for work booked ${esc(w.text)}. One offer per client.` }); },
    },
    initialsale: {
        label: 'New client offer (25% off)', group: 'Promotions',
        subject: (ctx) => '25% off your first project with us',
        html: (ctx) => { const w = seasonWindow(3, 1, 4, 30); return promo(ctx, { window: w, image: PHOTOS.storefront, code: 'WELCOME25',
            title: 'Your first project with us is 25% off.',
            body: p(`If you have been meaning to fix your website or get your leads out of spreadsheets and text threads, this is a good time to do it.`) +
                  p(`For new clients, the first project is 25% off through ${esc(w.end)}.`),
            fine: `New clients only. 25% off one service: website development, or per user pricing on a custom CRM. Applies to projects started ${esc(w.text)}.` }); },
    },
    valentines14: {
        label: 'Valentine\'s 14% promo', group: 'Promotions',
        subject: (ctx) => "14% off for Valentine's",
        html: (ctx) => { const w = seasonWindow(2, 1, 2, 14); return promo(ctx, { window: w, image: PHOTOS.tulips, code: 'LOVE14',
            title: 'A small Valentine\u2019s thank you.',
            body: p(`As a small thank you this season, any new project booked by Valentine\u2019s Day is 14% off.`),
            fine: `New clients only. 14% off the initial project quote for work booked ${esc(w.text)}.` }); },
    },
    flashsale: {
        label: 'Flash sale (20% off refreshes, 48 hours)', group: 'Promotions',
        subject: (ctx) => '48 hours: 20% off a website refresh',
        html: (ctx) => {
            const end = new Date(Date.now() + 48 * 3600e3).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/Chicago' });
            return note(ctx, {
                image: PHOTOS.hourglass,
                preheader: `For the next 48 hours, 20% off a refresh of your current website. Ends ${end}.`,
                title: '20% off a website refresh, for the next 48 hours.',
                body: p(`For the next two days, a refresh of your current website is 20% off. That covers a new design, faster pages, clearer buttons for calling or booking, and the local SEO basics.`) +
                      p(`Book a short call before ${esc(end)} and the price is locked in.`) +
                      codeLine('FLASH20'),
                cta: 'Book before it ends',
                after: fineprint(`20% off the quoted price of a website refresh booked by ${esc(end)}. New and returning clients. One offer per business.`),
            });
        },
    },
    shortlist: {
        label: 'Still weighing it up (packages)', group: 'Promotions',
        subject: (ctx) => 'What our projects usually cost',
        html: (ctx) => note(ctx, {
            preheader: 'The four projects most clients start with, and roughly what they cost.',
            title: 'What most clients start with.',
            body: p(`If you are still weighing things up, here are the four projects most of our clients start with and roughly what they cost. Every price is quoted in writing before you commit, and you pay as the work is delivered.`) +
                  E.cards(CARDS(ctx)) +
                  p(`If you tell me roughly what you have to spend, I will tell you honestly what it can get you.`),
            cta: 'Talk it through for 15 minutes',
        }),
    },

    // ---------------------------------------------------------- client journey
    welcome: {
        label: 'Welcome, new client', group: 'Client journey',
        subject: (ctx) => 'Welcome to Diamondback Coding',
        html: (ctx) => E.layout({
            image: PHOTOS.welcome,
            preheader: 'Here is how the next few weeks work, and where to find everything.',
            title: 'Welcome aboard.',
            intro: 'Hello,',
            body: p(`Thank you for choosing us. Here is how the next few weeks will go, so nothing is a surprise.`) +
                  E.steps([
                    { title: 'Everything lives in your portal', text: 'Your agreement, invoices, project timeline and messages, all in one place.' },
                    { title: 'You see the work as it happens', text: 'You get a private preview link from the first week of the build.' },
                    { title: 'You pay as it is delivered', text: 'A down payment to start, then one invoice for each milestone you approve.' },
                    { title: 'Support after launch', text: '90 days of bug fixes are included. A care plan is there if you want one after that.' },
                  ]),
            cta: { url: ctx.portalUrl, label: 'Open your portal' },
            after: E.signoff(),
            unsubscribeUrl: ctx.unsubscribeUrl,
        }),
    },
    referral: {
        label: 'Referral ask (after launch)', group: 'Client journey',
        subject: (ctx) => 'A small favor',
        html: (ctx) => note(ctx, {
            image: PHOTOS.handshake,
            preheader: 'Most of my best clients come from people like you.',
            body: p(`Now that your site has been live for a while, I have a small favor to ask.`) +
                  p(`Most of my best clients come from referrals. If you know another owner who is unhappy with their website or struggling to keep up with leads, I would be grateful for an introduction.`) +
                  p(`Just reply with their name, or forward this email to them. I will take good care of them and let you know how it goes.`),
            cta: 'Introduce someone',
            ctaUrl: `mailto:contact@diamondbackcoding.com?subject=${encodeURIComponent('A referral from ' + (ctx.lead.name || 'a client'))}`,
            secondary: false,
        }),
    },
    checkup: {
        label: 'Six month check-up', group: 'Client journey',
        subject: (ctx) => 'Time for a website check-up?',
        html: (ctx) => note(ctx, {
            image: PHOTOS.workspace,
            preheader: 'A free 20 minute review of speed, search and what is working.',
            body: p(`It has been about six months since your site launched, which is a good time to see how it is doing. I will look at:`, { margin: '0 0 8px' }) +
                  bullets([
                    'How fast it loads on a phone, and what slows it down',
                    'Where you show up on Google for the searches that matter',
                    'Which pages bring in calls and form fills',
                  ]) +
                  p(`Then I will tell you what I would change. It is free and takes about 20 minutes.`),
            cta: 'Book a free check-up',
        }),
    },
    anniversary: {
        label: 'One year anniversary gift (15% off)', group: 'Client journey',
        subject: (ctx) => 'A thank you for our first year',
        html: (ctx) => {
            const until = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' });
            return note(ctx, {
                image: PHOTOS.gift,
                preheader: `15% off your next project, as a thank you. Good through ${until}.`,
                title: 'Thank you for a year together.',
                body: p(`It has been a year since we launched your project. As a thank you, your next project with us is 15% off through ${esc(until)}. That could be a new section, an online store, local SEO, or anything else on your list.`) +
                      codeLine('THANKYOU15', 'when you book'),
                cta: 'Use my 15% off',
                after: fineprint(`15% off the quoted price of one new project booked by ${esc(until)}. Not valid on maintenance plans.`),
            });
        },
    },
    applaud: {
        label: 'Small Business Saturday', group: 'Holidays',
        subject: () => 'Happy Small Business Saturday',
        html: (ctx) => note(ctx, {
            image: PHOTOS.openSign,
            preheader: 'A note for Small Business Saturday, from one small business to another.',
            title: 'Happy Small Business Saturday.',
            body: p(`Running your own business takes a lot of early mornings, late nights and work nobody else sees. Today seemed like a good day to say we notice it.`) +
                  p(`From one small business to another, thank you for what you do for your customers and your town.`) +
                  p(`If we can ever help with your website, your Google results or keeping track of customers, you know where to find us.`),
            cta: null,
        }),
    },

    // ------------------------------------------------------------- holidays
    holidaygreeting: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Holiday greeting', group: 'Holidays',
        subject: () => 'Happy holidays from Diamondback Coding',
        html: (ctx) => holidayNote(ctx, {
            theme: 'holidays', title: 'Happy holidays.',
            text: 'As the year winds down, I wanted to say thank you. Whether we worked together this year or you have simply let us into your inbox, it means a lot to a small business like ours.',
            defaultNote: `We take a short break between Christmas and New Year\u2019s Day. If anything urgent comes up with your website, call ${esc(ctx.phone)} and leave a message. We check messages every day.`,
            closing: 'Wishing you and your family a restful season and a good start to the new year.' }),
    },
    newyear: {
        acceptsNote: 'A short note of your own (optional).',
        label: 'New year planning', group: 'Holidays',
        subject: (ctx) => 'Plans for the new year?',
        html: (ctx) => note(ctx, {
            theme: 'newyear',
            preheader: 'A good time to plan your website, search results and lead tracking for the year ahead.',
            title: 'Happy new year.',
            body: p(`January is when a lot of owners finally sit down with the list of things they meant to fix last year. If any of these are on yours, I would be glad to help you plan them out:`, { margin: '0 0 8px' }) +
                  bullets([
                    'A faster, clearer website that turns visitors into calls',
                    'Showing up when people nearby search for what you do',
                    'A simple CRM so no inquiry slips through',
                  ]) + (String(ctx.message || '').trim() ? textToHtml(ctx.message) : ''),
            cta: 'Book a planning call',
        }),
    },
    july4: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Fourth of July', group: 'Holidays',
        subject: () => 'Happy Fourth of July from Diamondback Coding',
        html: (ctx) => holidayNote(ctx, {
            theme: 'july4', title: 'Happy Fourth of July.',
            text: 'From all of us at Diamondback Coding, have a safe and happy Fourth. Thank you for supporting a small Texas business.',
            defaultNote: 'Our office is closed on July 4 and reopens the next business day. If something urgent comes up, call and leave a message.' }),
    },
    thanksgiving: {
        acceptsNote: 'Holiday hours (optional). Leave blank to use the standard note.',
        label: 'Thanksgiving', group: 'Holidays',
        subject: (ctx) => 'Happy Thanksgiving',
        html: (ctx) => holidayNote(ctx, {
            theme: 'thanksgiving', title: 'Happy Thanksgiving.',
            text: 'This time of year I like to stop and thank the people who make this business possible. Every project, referral and kind word this year has mattered.',
            defaultNote: 'Our office is closed Thursday and Friday for the holiday and reopens Monday.',
            closing: 'Wishing you a good Thanksgiving with the people you love.' }),
    },

    // ------------------------------------------------- message-based (client)
    checkin:          msgTemplate('Check-in', 'Client', 'Reply to this email'),
    referralrequest:  msgTemplate('Referral request', 'Client', 'Refer a business', 'refer'),
    thankyou:         msgTemplate('Thank you', 'Client', null),
    proposal:         msgTemplate('Proposal', 'Client', 'Book a call to go over it', 'schedule', PHOTOS.glass),
    projectupdate:    msgTemplate('Project update', 'Client', 'Open your portal', 'portal'),
    invoicereminder:  msgTemplate('Invoice reminder', 'Client', 'View and pay in your portal', 'portal'),
    projectcomplete:  msgTemplate('Project complete', 'Client', 'See it in your portal', 'portal'),
    custom:           msgTemplate('Custom message', 'Other', null),
};

function followup(ctx, c) {
    return note(ctx, {
        image: c.image,
        preheader: c.body[0].slice(0, 120),
        body: c.body.map((t) => p(esc(t))).join(''),
        cta: c.cta,
    });
}

/* Typed messages: no headline (the subject already says it), just the text. */
function msgTemplate(label, group, ctaLabel, ctaTarget = 'schedule', image = null) {
    return {
        label, group, messageBased: true,
        subject: (ctx) => ctx.subject || `${label} from Diamondback Coding`,
        html: (ctx) => E.layout({
            image: image || undefined,
            preheader: String(ctx.message || '').replace(/\s+/g, ' ').slice(0, 120),
            title: '',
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
