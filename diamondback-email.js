// ============================================================================
// diamondback-email.js  (Diamondback Coding LLC)
//
// ONE email design for everything we send: agreements, invoices, receipts,
// reminders, portal messages, welcome emails, marketing and holiday editions.
// The look is a plain business letter (Dec 2026): the black and white
// Diamondback Coding logo, a real photo where one helps, a short bold
// headline, ordinary paragraphs, one black button and a simple signature.
// No eyebrow labels, stat strips, badges or ribbons on marketing email.
//
// Email-client rules followed throughout:
//   * table layout, inline styles, no external CSS, no web fonts required
//     (Helvetica / Arial throughout);
//   * 600px column (680px for documents), fluid on phones;
//   * every colour pairing on white passes WCAG AA;
//   * buttons are bulletproof (table cell background, not an image);
//   * images always carry width, height and alt text, and the email still
//     reads correctly with images turned off;
//   * a hidden preheader so the inbox preview line is deliberate;
//   * light colour scheme declared so dark mode clients leave it alone.
//
// Options added for marketing: `image` (a photo across the top of the
// sheet) and `theme` (a holiday edition: a real seasonal photo).
// ============================================================================

const BRAND = {
    canvas:   '#FFFFFF',   // the page itself: a plain white letter
    paper:    '#FFFFFF',
    ink:      '#111111',   // headlines, buttons, the logo
    body:     '#2B2B2B',   // body text        (14.5:1 on white)
    muted:    '#5F5F5F',   // secondary text   (6.4:1 on white)
    faint:    '#6E6E6E',   // footer           (5.1:1 on white)
    panel:    '#F5F5F5',
    edge:     '#E2E2E2',
    hair:     '#ECECEC',
    gold:     '#F4C87E',   // kept for older transactional callouts only
    goldDeep: '#C9A35E',
    goldInk:  '#8A6418',
    positive: '#1C6B3A',
    positiveBg: '#EEF6F0',
    attention: '#A33A11',
    attentionBg: '#FBF0EA',
};

const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
// Kept as an export for older callers; everything is the one sans now.
const SERIF = FONT;

/* Holiday and seasonal editions: a real photo across the top (free to use
   under the Unsplash License, saved in public/assets/email at 1200 x 560).
   Buttons stay black on every edition. */
const THEMES = {
    holidays:     { label: 'Holiday season',   banner: 'photo-holiday-storefront.jpg',   alt: 'A small town shop window decorated for Christmas' },
    newyear:      { label: 'New year',         banner: 'photo-newyear-sparkler.jpg',     alt: 'A lit sparkler at dusk' },
    valentines:   { label: 'Valentine\'s Day', banner: 'photo-valentines-roses.jpg',     alt: 'A bouquet of red roses on a wooden table' },
    spring:       { label: 'Spring',           banner: 'photo-spring-bluebonnets.jpg',   alt: 'Bluebonnets in front of an old stone house in the Texas Hill Country' },
    july4:        { label: 'Independence Day', banner: 'photo-july4-porch-flag.jpg',     alt: 'An American flag on a front porch' },
    thanksgiving: { label: 'Thanksgiving',     banner: 'photo-thanksgiving-pumpkins.jpg',alt: 'Pumpkins and squash on tables at a farm stand' },
    blackfriday:  { label: 'Black Friday',     banner: 'photo-blackfriday-shopping.jpg', alt: 'A shopper carrying bags' },
};
for (const k of Object.keys(THEMES)) Object.assign(THEMES[k], { accent: BRAND.ink, accentInk: BRAND.muted, tint: BRAND.panel });

function company() {
    // Lazy so this module can be required from anywhere without a load-order
    // problem, and so the address always comes from the same settings the
    // agreements use.
    try { return require('./diamondback-documents').COMPANY; } catch (_) { return null; }
}

const SITE = (process.env.BASE_URL || process.env.PUBLIC_SITE_URL || 'https://diamondbackcoding.com').replace(/\/$/, '');
const ASSET_BASE = (process.env.EMAIL_ASSET_URL || `${SITE}/assets/email`).replace(/\/$/, '');
const asset = (name) => /^https?:\/\/|^file:/.test(name) ? name : `${ASSET_BASE}/${name}`;
/* The black and white logo (mark + DIAMONDBACK CODING), 544 x 88, on white. */
const LOGO_URL = process.env.EMAIL_WORDMARK_URL || asset('email-logo.png');
const MARK_URL = LOGO_URL;   // older name, same logo

function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function money(n) {
    const v = Number(n) || 0;
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const cap = (s) => { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };


/* Older emails were written with their own inline pieces: gold pill buttons,
   emoji, arrows on links, heavy all caps labels. This brings that markup in
   line with the design without touching the words someone typed. */
const EMOJI = /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2705}\u{274C}\u{2B50}\u{1F004}-\u{1F0CF}]\u{FE0F}?\s?)/gu;
function modernize(html) {
    if (!html) return html;
    let out = String(html).replace(EMOJI, '');
    out = out.replace(/\s*(?:&rarr;|→|&#8594;)\s*(?=<\/a>)/g, '');
    out = out.replace(/<a\b([^>]*?)style="([^"]*?(?:#F4C87E|#f4c87e|#E0B062|#e0b062)[^"]*)"([^>]*)>/g, (m, pre, style, post) =>
        `<a${pre}style="display:inline-block;background:${BRAND.ink};color:#FFFFFF;text-decoration:none;font-family:${FONT};font-weight:700;font-size:15px;padding:13px 24px;border-radius:4px;border:1px solid ${BRAND.ink};"${post}>`);
    out = out.replace(/background:\s*(?:#FFF8EC|#FDF6E9|#FFF7E6|#fef9ef|#F7F9FB)\b/gi, `background:${BRAND.panel}`);
    out = out.replace(/border-left:\s*4px solid #(?:F4C87E|7A5A18|C9A35E)/gi, `border-left:3px solid ${BRAND.edge}`);
    return out;
}
const plain = (t) => String(t || '').replace(EMOJI, '').replace(/\s*(?:→|&rarr;)\s*$/, '');

// ---------------------------------------------------------------- components

/** Plain paragraph. `html` is trusted markup; use esc() on user text first. */
function p(html, { size = 16, color = BRAND.body, margin = '0 0 16px', weight = 400 } = {}) {
    return `<p style="margin:${margin};font-family:${FONT};font-size:${size}px;line-height:1.6;color:${color};font-weight:${weight};">${html}</p>`;
}

/** Turn typed text (an admin's message) into safe paragraphs. */
function textToHtml(text) {
    const blocks = String(text || '').replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
    return blocks.filter(Boolean).map((b) => p(esc(b).replace(/\n/g, '<br>'))).join('');
}

/** Section heading: short and bold. */
function h2(text, { margin = '26px 0 10px' } = {}) {
    return `<h2 style="margin:${margin};font-family:${FONT};font-size:17px;line-height:1.35;font-weight:700;color:${BRAND.ink};">${esc(text)}</h2>`;
}

function divider(margin = '26px 0') {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};"><tr><td style="height:1px;line-height:1px;font-size:1px;background:${BRAND.hair};">&nbsp;</td></tr></table>`;
}

/** Black button (primary) or outlined button (secondary). `color` is ignored
    on purpose: every button is black so the emails stay black and white. */
function button(url, label, { variant = 'primary', align = 'left', margin = '24px 0 8px', full = false } = {}) {
    if (!url || !label) return '';
    const solid = variant !== 'secondary';
    const bg = solid ? BRAND.ink : BRAND.paper;
    const fg = solid ? '#FFFFFF' : BRAND.ink;
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${align}" style="margin:${margin};${full ? 'width:100%;' : ''}">
  <tr><td align="center" bgcolor="${bg}" style="background:${bg};border:1px solid ${BRAND.ink};border-radius:4px;mso-padding-alt:13px 24px;">
    <a href="${esc(url)}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;line-height:1.2;font-weight:700;color:${fg};text-decoration:none;">${esc(label)}</a>
  </td></tr></table><div style="clear:both;line-height:0;font-size:0;">&nbsp;</div>`;
}

/** Key and value rows between hairlines, like the agreement summary. */
function summary(pairs, { margin = '4px 0 24px' } = {}) {
    const rows = (pairs || []).filter(Boolean);
    if (!rows.length) return '';
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};border-top:1px solid ${BRAND.edge};border-bottom:1px solid ${BRAND.edge};">
${rows.map(([k, v, opts = {}], i) => `  <tr>
    <td valign="top" style="padding:11px 12px 11px 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${BRAND.muted};${i < rows.length - 1 ? `border-bottom:1px solid ${BRAND.hair};` : ''}">${esc(k)}</td>
    <td valign="top" align="right" style="padding:11px 0;font-family:${FONT};font-size:14.5px;line-height:1.5;font-weight:${opts.strong ? 700 : 500};color:${opts.color || BRAND.ink};${i < rows.length - 1 ? `border-bottom:1px solid ${BRAND.hair};` : ''}">${opts.html ? v : esc(v)}</td>
  </tr>`).join('\n')}
</table>`;
}

/** Large amount: "Amount due  $2,706.25  due January 15". */
function amount(label, value, sub = '', { tone = 'ink' } = {}) {
    const color = tone === 'positive' ? BRAND.positive : tone === 'attention' ? BRAND.attention : BRAND.ink;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:${BRAND.panel};border-radius:4px;">
  <tr><td style="padding:20px 22px 18px;">
    <div style="font-family:${FONT};font-size:13px;font-weight:600;color:${BRAND.muted};">${esc(label)}</div>
    <div style="font-family:${FONT};font-size:32px;line-height:1.2;font-weight:700;color:${color};margin-top:4px;">${esc(value)}</div>
    ${sub ? `<div style="font-family:${FONT};font-size:14px;color:${BRAND.muted};margin-top:4px;line-height:1.5;">${sub}</div>` : ''}
  </td></tr></table>`;
}

/** Line items with optional subtotal, tax, fee and total rows. */
function items(list, totals = []) {
    const rows = (list || []).filter(Boolean);
    const th = (t, align = 'left', w = '') => `<td align="${align}" ${w ? `width="${w}"` : ''} style="padding:0 0 8px;font-family:${FONT};font-size:13px;font-weight:700;color:${BRAND.muted};border-bottom:1px solid ${BRAND.ink};">${t}</td>`;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
  <tr>${th('Description')}${th('Qty', 'right', '44')}${th('Amount', 'right', '110')}</tr>
${rows.map((it) => `  <tr>
    <td style="padding:12px 12px 12px 0;font-family:${FONT};font-size:14.5px;color:${BRAND.ink};border-bottom:1px solid ${BRAND.hair};line-height:1.45;">${esc(it.description)}${it.detail ? `<div style="font-size:13px;color:${BRAND.muted};margin-top:3px;">${esc(it.detail)}</div>` : ''}</td>
    <td align="right" style="padding:12px 0;font-family:${FONT};font-size:14.5px;color:${BRAND.body};border-bottom:1px solid ${BRAND.hair};">${esc(it.quantity != null ? it.quantity : 1)}</td>
    <td align="right" style="padding:12px 0;font-family:${FONT};font-size:14.5px;color:${BRAND.ink};border-bottom:1px solid ${BRAND.hair};">${money(it.amount != null ? it.amount : (Number(it.quantity) || 1) * (Number(it.unit_price) || 0))}</td>
  </tr>`).join('\n')}
${(totals || []).filter(Boolean).map(([k, v, o = {}]) => `  <tr>
    <td colspan="2" align="right" style="padding:${o.total ? '14px' : '8px'} 12px ${o.total ? '4px' : '0'} 0;font-family:${FONT};font-size:${o.total ? 15 : 14}px;font-weight:${o.total ? 700 : 400};color:${o.total ? BRAND.ink : BRAND.muted};${o.total ? `border-top:1px solid ${BRAND.ink};` : ''}">${esc(k)}</td>
    <td align="right" style="padding:${o.total ? '14px' : '8px'} 0 ${o.total ? '4px' : '0'};font-family:${FONT};font-size:${o.total ? 18 : 14.5}px;font-weight:${o.total ? 700 : 500};color:${o.color || BRAND.ink};${o.total ? `border-top:1px solid ${BRAND.ink};` : ''}">${o.html ? v : esc(v)}</td>
  </tr>`).join('\n')}
</table>`;
}

/** A note set off with a rule on the left. tone: gold | positive | attention | neutral */
function callout(html, { tone = 'neutral', title = '' } = {}) {
    const map = {
        gold: [BRAND.panel, BRAND.goldDeep, BRAND.ink],
        positive: [BRAND.positiveBg, '#7FB892', BRAND.positive],
        attention: [BRAND.attentionBg, '#D9906E', BRAND.attention],
        neutral: [BRAND.panel, BRAND.edge, BRAND.ink],
    };
    const [bg, rule, head] = map[tone] || map.neutral;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;background:${bg};border-left:3px solid ${rule};">
  <tr><td style="padding:14px 16px;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${BRAND.body};">
    ${title ? `<div style="font-family:${FONT};font-size:14px;font-weight:700;color:${head};margin-bottom:3px;">${esc(title)}</div>` : ''}${html}
  </td></tr></table>`;
}

/** Numbered steps: [{ title, text }] */
function steps(list) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 18px;">
${(list || []).map((s, i) => `  <tr>
    <td width="26" valign="top" style="padding:0 0 14px;font-family:${FONT};font-size:15.5px;line-height:1.55;font-weight:700;color:${BRAND.ink};">${i + 1}.</td>
    <td valign="top" style="padding:0 0 14px;font-family:${FONT};font-size:15.5px;line-height:1.55;color:${BRAND.body};">
      <strong style="color:${BRAND.ink};">${esc(s.title)}</strong>${s.text ? `<br>${s.html ? s.text : esc(s.text)}` : ''}
    </td>
  </tr>`).join('\n')}
</table>`;
}

/** Row of 2 to 4 figures: [{ value, label }] (transactional use only). */
function stats(list) {
    const n = Math.max(1, (list || []).length);
    const w = Math.floor(100 / n);
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 22px;">
  <tr>${(list || []).map((s) => `<td width="${w}%" valign="top" style="padding:4px 8px 4px 0;">
    <div style="font-family:${FONT};font-size:24px;line-height:1.2;font-weight:700;color:${BRAND.ink};">${esc(s.value)}</div>
    <div style="font-family:${FONT};font-size:13px;color:${BRAND.muted};margin-top:2px;">${esc(s.label)}</div>
  </td>`).join('')}</tr>
</table>`;
}

/** Plain bullet list. Items are strings, or { title, text } for "Title. text." */
function features(list) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">
${(list || []).map((f) => {
        const txt = typeof f === 'string' ? esc(f)
            : `${f.title ? `<strong style="color:${BRAND.ink};">${esc(f.title)}.</strong>` : ''}${f.text ? `${f.title ? ' ' : ''}${esc(cap(f.text))}.` : ''}`;
        return `  <tr>
    <td width="20" valign="top" style="padding:0 0 9px;font-family:${FONT};font-size:16px;line-height:1.6;color:${BRAND.ink};">&bull;</td>
    <td valign="top" style="padding:0 0 9px;font-family:${FONT};font-size:16px;line-height:1.6;color:${BRAND.body};">${txt}</td>
  </tr>`;
    }).join('\n')}
</table>`;
}

/** Sign-off: "Thanks, / Taylor / Diamondback Coding / phone". */
function signoff(name = 'Taylor', role = 'Founder, Diamondback Coding') {
    const C = company() || {};
    const phone = C.phone || '';
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;">
  <tr><td style="font-family:${FONT};font-size:16px;line-height:1.55;color:${BRAND.body};">Thanks,<br>
    <strong style="color:${BRAND.ink};">${esc(name)}</strong><br>
    <span style="font-size:14px;color:${BRAND.muted};">${esc(role)}${phone ? `<br><a href="tel:${esc(String(phone).replace(/[^\d+]/g, ''))}" style="color:${BRAND.muted};text-decoration:none;">${esc(phone)}</a>` : ''}</span></td></tr></table>`;
}

/** A photo across the column. */
function imageBlock(img, width, { inset = 0 } = {}) {
    if (!img || !img.src) return '';
    const w = width - inset * 2;
    const h = img.height ? Math.round(img.height * (w / (img.width || w))) : Math.round(w * 0.46);
    const tag = `<img src="${esc(asset(img.src))}" width="${w}" height="${h}" alt="${esc(img.alt || '')}" style="display:block;width:100%;max-width:${w}px;height:auto;border:0;outline:none;text-decoration:none;background:${BRAND.panel};">`;
    return `<tr><td style="padding:0 ${inset}px;line-height:0;font-size:0;" class="${inset ? 'db-pad' : ''}">${img.href ? `<a href="${esc(img.href)}" target="_blank">${tag}</a>` : tag}</td></tr>`;
}

// -------------------------------------------------------------------- layout

/**
 * The page. Everything else is a block that goes in `body`.
 *
 * @param {object} o
 *   preheader  inbox preview text
 *   eyebrow    small grey label above the title (transactional status only)
 *   title      the headline (plain text)
 *   intro      first paragraph (html)
 *   body       blocks (html)
 *   cta        { url, label }      primary button after the body
 *   secondary  { url, label, text } quieter link under the button
 *   hero       { eyebrow, title, sub, big, code } offer box at the top
 *   image      { src, alt, href, width, height } photo across the top
 *   theme      a THEMES key: a seasonal photo
 *   unsubscribeUrl  marketing only; adds the unsubscribe line
 *   reason     why they got it (footer). Leave it out on marketing emails: the
 *              footer then says plainly that it is a marketing email (CAN-SPAM).
 *   wide       680px instead of 600px (documents)
 */
function layout(o = {}) {
    o = Object.assign({}, o, {
        title: plain(o.title), eyebrow: plain(o.eyebrow), preheader: plain(o.preheader),
        intro: modernize(o.intro), body: modernize(o.body), after: modernize(o.after),
        cta: o.cta ? { url: o.cta.url, label: plain(o.cta.label) } : o.cta,
    });
    const C = company() || {};
    const width = o.wide ? 680 : 600;
    const pad = 32;
    const T = o.theme && THEMES[o.theme] ? THEMES[o.theme] : null;
    const pre = o.preheader || o.title || '';
    const addr = C.addressOneLine || [C.street, C.city, C.state, C.zip].filter(Boolean).join(', ');
    const legal = C.llcName || 'Diamondback Coding LLC';
    const banner = T && T.banner && !o.image ? { src: T.banner, alt: o.bannerAlt || T.alt || T.label, width: 1200, height: 560 } : null;
    const img = o.image || banner;

    const hero = o.hero ? `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:${BRAND.panel};border-radius:4px;">
      <tr><td style="padding:20px 22px;font-family:${FONT};">
        ${o.hero.eyebrow ? `<div style="font-size:13px;font-weight:600;color:${BRAND.muted};">${esc(o.hero.eyebrow)}</div>` : ''}
        ${o.hero.big ? `<div class="db-hero-big" style="font-size:40px;line-height:1.1;font-weight:700;color:${BRAND.ink};margin-top:4px;">${esc(o.hero.big)}</div>` : ''}
        ${o.hero.title ? `<div style="font-size:18px;line-height:1.35;font-weight:700;color:${BRAND.ink};margin-top:${o.hero.big ? 2 : 4}px;">${esc(o.hero.title)}</div>` : ''}
        ${o.hero.sub ? `<div style="font-size:15px;line-height:1.55;color:${BRAND.body};margin-top:6px;">${o.hero.sub}</div>` : ''}
        ${o.hero.code ? `<div style="font-size:15px;color:${BRAND.body};margin-top:10px;">Code <strong style="color:${BRAND.ink};letter-spacing:.04em;">${esc(o.hero.code)}</strong></div>` : ''}
      </td></tr>
    </table>` : '';

    return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(o.title || 'Diamondback Coding')}</title>
<style>
  @media only screen and (max-width:640px){
    .db-wrap{ width:100% !important; }
    .db-pad{ padding-left:20px !important; padding-right:20px !important; }
    .db-h1{ font-size:23px !important; }
    .db-hero-big{ font-size:34px !important; }
    .db-logo{ width:190px !important; height:auto !important; }
  }
  a{ color:${BRAND.ink}; }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(pre)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.canvas}" style="background:${BRAND.canvas};">
<tr><td align="center" style="padding:20px 0 36px;">
<table role="presentation" class="db-wrap" width="${width}" cellpadding="0" cellspacing="0" border="0" style="width:${width}px;max-width:${width}px;background:${BRAND.paper};">

  <!-- logo -->
  <tr><td style="padding:14px ${pad}px 20px;" class="db-pad">
    <a href="${SITE}" target="_blank" style="text-decoration:none;"><img class="db-logo" src="${esc(LOGO_URL)}" width="230" height="37" alt="Diamondback Coding" style="display:block;border:0;width:230px;height:37px;"></a>
  </td></tr>

  ${imageBlock(img, width)}

  <!-- body -->
  <tr><td style="padding:${img ? 30 : 10}px ${pad}px 34px;" class="db-pad">
    ${hero}
    ${o.eyebrow ? `<div style="font-family:${FONT};font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;color:${BRAND.muted};margin:0 0 8px;">${esc(o.eyebrow)}</div>` : ''}
    ${o.title ? `<h1 class="db-h1" style="margin:0 0 18px;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:700;color:${BRAND.ink};">${esc(o.title)}</h1>` : ''}
    ${o.intro ? p(o.intro) : ''}
    ${o.body || ''}
    ${o.cta ? button(o.cta.url, o.cta.label) : ''}
    ${o.secondary ? `<div style="font-family:${FONT};font-size:14.5px;line-height:1.6;color:${BRAND.muted};margin-top:10px;">${o.secondary.text ? esc(o.secondary.text) + ' ' : ''}<a href="${esc(o.secondary.url)}" style="color:${BRAND.ink};text-decoration:underline;">${esc(o.secondary.label)}</a></div>` : ''}
    ${o.after || ''}
  </td></tr>

</table>

${footerHtml(o, width, pad, C, legal, addr)}

</td></tr></table>
</body></html>`;
}


function footerHtml(o, width, pad, C, legal, addr) {
    return `<!-- footer -->
<table role="presentation" class="db-wrap" width="${width}" cellpadding="0" cellspacing="0" border="0" style="width:${width}px;max-width:${width}px;">
  <tr><td style="padding:0 ${pad}px;" class="db-pad"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="height:1px;line-height:1px;font-size:1px;background:${BRAND.hair};">&nbsp;</td></tr></table></td></tr>
  <tr><td style="padding:18px ${pad}px 0;font-family:${FONT};font-size:12.5px;line-height:1.65;color:${BRAND.faint};" class="db-pad">
    ${esc(legal)}<br>
    ${addr ? `${esc(addr)}<br>` : ''}
    <a href="tel:${esc(String(C.phone || '').replace(/[^\d+]/g, ''))}" style="color:${BRAND.faint};text-decoration:underline;">${esc(C.phone || '')}</a>
    &nbsp;&middot;&nbsp; <a href="mailto:${esc(C.email || '')}" style="color:${BRAND.faint};text-decoration:underline;">${esc(C.email || '')}</a>
    &nbsp;&middot;&nbsp; <a href="${esc(C.website || SITE)}" style="color:${BRAND.faint};text-decoration:underline;">${esc(String(C.website || SITE).replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
    ${o.unsubscribeUrl ? `<br><br>${o.reason ? esc(o.reason) + ' ' : `This is a marketing email from ${esc(legal)}. If you would rather not hear from us, `}<a href="${esc(o.unsubscribeUrl)}" style="color:${BRAND.faint};text-decoration:underline;">${o.reason ? 'Unsubscribe' : 'unsubscribe here'}</a>${o.reason ? '' : ' and we will stop.'}`
      : (o.reason ? `<br><br>${esc(o.reason)}` : '')}
  </td></tr>
</table>`;
}


/** Product cards, two per row: [{ img, title, text, price, url, label }] */
function cards(list) {
    if (!(list || []).length) return '';
    const rows = []; for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 10px;">${rows.map(r => `<tr>${r.map((cd, j) => `
          <td width="50%" valign="top" style="padding:0 ${j === 0 ? 8 : 0}px 18px ${j === 1 ? 8 : 0}px;font-family:${FONT};">
            <a href="${esc(cd.url)}" target="_blank"><img src="${esc(asset(cd.img))}" width="260" alt="${esc(cd.title)}" style="display:block;width:100%;height:auto;border:0;"></a>
            <div style="font-size:15.5px;font-weight:700;color:${BRAND.ink};line-height:1.35;margin-top:10px;">${esc(cd.title)}</div>
            ${cd.text ? `<div style="font-size:14px;color:${BRAND.body};line-height:1.5;margin-top:2px;">${esc(cd.text)}</div>` : ''}
            ${cd.price ? `<div style="font-size:14px;color:${BRAND.muted};margin-top:2px;">${esc(cd.price)}</div>` : ''}
            <a href="${esc(cd.url)}" target="_blank" style="display:inline-block;margin-top:6px;font-size:14px;font-weight:700;color:${BRAND.ink};text-decoration:underline;">${esc(cd.label || 'Take a look')}</a>
          </td>`).join('')}${r.length < 2 ? '<td width="50%"></td>' : ''}</tr>`).join('')}</table>`;
}

/**
 * Older "poster" emails (promotions, client milestones). They now use the
 * same plain letter as everything else: the photo on top, the headline, the
 * text, one black button. Accepted options, for older callers:
 *   hero { src, alt, width, height, href }, title, intro, body, cta, cta2,
 *   cards [{ img, title, text, price, url, label }], band { title, text,
 *   buttons }, after, preheader, unsubscribeUrl. eyebrow, topline, rule,
 *   strip, serif, color and ctaFirst are accepted and ignored.
 */
function poster(o = {}) {
    const cardsHtml = cards(o.cards);
    const band = o.band ? (o.band.title ? h2(o.band.title) : '') + (o.band.text ? p(esc(o.band.text)) : '') +
        ((o.band.buttons || []).length ? p(o.band.buttons.map(b => `<a href="${esc(b.url)}" target="_blank" style="color:${BRAND.ink};text-decoration:underline;font-weight:600;">${esc(b.label)}</a>`).join('&nbsp;&nbsp;&middot;&nbsp;&nbsp;')) : '') : '';
    return layout({
        preheader: o.preheader,
        image: o.hero,
        title: o.title,
        intro: o.intro,
        body: (o.body || '') + cardsHtml + band,
        cta: o.cta || o.cta2,
        secondary: o.cta && o.cta2 && o.cta2.url !== o.cta.url ? { url: o.cta2.url, label: o.cta2.label } : null,
        after: o.after,
        unsubscribeUrl: o.unsubscribeUrl,
        reason: o.reason,
    });
}

/** A small branded web page (unsubscribe confirmations and the like). */
function page({ title, message, tone = 'neutral', detail = '' }) {
    const C = company() || {};
    const dot = tone === 'positive' ? BRAND.positive : tone === 'attention' ? BRAND.attention : BRAND.ink;
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Diamondback Coding</title><link rel="icon" href="/assets/diamondback-mark.png"></head>
<body style="margin:0;min-height:100vh;background:#FFFFFF;font-family:${FONT};display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;">
<div style="width:100%;max-width:520px;">
  <a href="/" style="display:inline-block;text-decoration:none;"><img src="/assets/email/email-logo.png" width="198" height="32" alt="Diamondback Coding" style="display:block;border:0;"></a>
  <div style="margin-top:34px;">
    <div style="width:10px;height:10px;border-radius:5px;background:${dot};margin-bottom:16px;"></div>
    <h1 style="margin:0 0 12px;font-family:${FONT};font-weight:700;font-size:27px;line-height:1.25;color:${BRAND.ink};">${esc(title)}</h1>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:${BRAND.body};">${esc(message)}</p>
    ${detail ? `<p style="margin:0;font-size:14.5px;line-height:1.6;color:${BRAND.muted};">${detail}</p>` : ''}
    <a href="/" style="display:inline-block;margin-top:22px;background:${BRAND.ink};color:#fff;border-radius:4px;padding:13px 24px;font-size:15px;font-weight:700;text-decoration:none;">Visit diamondbackcoding.com</a>
  </div>
  <p style="font-size:12.5px;color:${BRAND.faint};margin:40px 0 0;padding-top:16px;border-top:1px solid ${BRAND.hair};">${esc(C.llcName || 'Diamondback Coding LLC')} &middot; ${esc(C.phone || '')} &middot; ${esc(C.email || '')}</p>
</div></body></html>`;
}

module.exports = {
    page,
    BRAND, FONT, SERIF, SITE, MARK_URL, LOGO_URL, THEMES, asset,
    esc, money, p, textToHtml, h2, divider, button, summary, amount, items, callout, steps, stats, features, cards, signoff,
    layout, poster, modernize, plain,
};
