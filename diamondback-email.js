// ============================================================================
// diamondback-email.js — Diamondback Coding
//
// ONE email design for everything we send: agreements, invoices, receipts,
// reminders, portal messages, welcome emails, marketing. It is the email
// version of the document customers see in their portal (black masthead,
// white page, panel summaries, gold accents) so an email, the portal and the
// PDF all look like they came from the same company, because they did.
//
// Email-client rules followed throughout:
//   * table layout, inline styles, no external CSS, no web fonts required;
//   * 600px column (680px for documents), fluid on phones;
//   * every colour pairing on white passes WCAG AA; gold is only used on
//     black or as a non-text accent, never as body text on white;
//   * buttons are bulletproof (table cell background, not an image);
//   * a hidden preheader so the inbox preview line is deliberate;
//   * light colour scheme declared so dark-mode clients don't invert the
//     masthead into an unreadable grey.
// ============================================================================

const BRAND = {
    canvas:   '#EDECE8',   // warm stone behind the card
    paper:    '#FFFFFF',
    ink:      '#0B0B0D',   // headings, masthead
    body:     '#3A4049',   // body text        — 10.9:1 on white
    muted:    '#5C646F',   // secondary text   —  6.0:1 on white
    faint:    '#7A818B',   // footer on canvas —  3.9:1 (12px, non-essential)
    panel:    '#F5F4F1',
    edge:     '#E5E3DD',
    gold:     '#F4C87E',   // on black only, or as a fill behind ink text
    goldDeep: '#C9A35E',
    goldInk:  '#7A5A18',   // gold you can read on white — 6.7:1
    positive: '#15803D',
    positiveBg: '#ECF7EF',
    attention: '#A33A11',
    attentionBg: '#FBEFE9',
};

const FONT = "'Inter','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif";

function company() {
    // Lazy so this module can be required from anywhere without a load-order
    // problem, and so the address always comes from the same settings the
    // agreements use.
    try { return require('./diamondback-documents').COMPANY; } catch (_) { return null; }
}

const SITE = (process.env.BASE_URL || process.env.PUBLIC_SITE_URL || 'https://diamondbackcoding.com').replace(/\/$/, '');
const MARK_URL = process.env.EMAIL_LOGO_URL || `${SITE}/assets/diamondback-mark.png`;

function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function money(n) {
    const v = Number(n) || 0;
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---------------------------------------------------------------- components

/** Plain paragraph. `html` is trusted markup; use esc() on user text first. */
function p(html, { size = 15.5, color = BRAND.body, margin = '0 0 16px', weight = 400 } = {}) {
    return `<p style="margin:${margin};font-family:${FONT};font-size:${size}px;line-height:1.7;color:${color};font-weight:${weight};">${html}</p>`;
}

/** Turn typed text (an admin's message) into safe paragraphs. */
function textToHtml(text) {
    const blocks = String(text || '').replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
    return blocks.filter(Boolean).map((b) => p(esc(b).replace(/\n/g, '<br>'))).join('');
}

function h2(text, { margin = '28px 0 12px' } = {}) {
    return `<h2 style="margin:${margin};font-family:${FONT};font-size:12px;letter-spacing:.14em;text-transform:uppercase;font-weight:800;color:${BRAND.ink};">${esc(text)}</h2>`;
}

function divider(margin = '26px 0') {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};"><tr><td style="height:1px;line-height:1px;font-size:1px;background:${BRAND.edge};">&nbsp;</td></tr></table>`;
}

/** Primary (gold on ink text) or secondary (outlined) button. */
function button(url, label, { variant = 'primary', align = 'left', margin = '26px 0 6px', full = false } = {}) {
    if (!url || !label) return '';
    const primary = variant === 'primary';
    const dark = variant === 'dark';
    const bg = primary ? BRAND.gold : dark ? BRAND.ink : BRAND.paper;
    const fg = primary ? BRAND.ink : dark ? BRAND.gold : BRAND.ink;
    const border = primary ? BRAND.goldDeep : dark ? BRAND.ink : BRAND.ink;
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${align}" style="margin:${margin};${full ? 'width:100%;' : ''}">
  <tr><td align="center" bgcolor="${bg}" style="background:${bg};border:1px solid ${border};border-radius:10px;">
    <a href="${esc(url)}" target="_blank" style="display:block;padding:15px 30px;font-family:${FONT};font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:${fg};text-decoration:none;">${esc(label)}</a>
  </td></tr></table><div style="clear:both;line-height:0;font-size:0;">&nbsp;</div>`;
}

/** Key/value panel, like the summary block on the agreement. */
function summary(pairs, { margin = '0 0 22px' } = {}) {
    const rows = (pairs || []).filter(Boolean);
    if (!rows.length) return '';
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};background:${BRAND.panel};border:1px solid ${BRAND.edge};border-radius:12px;border-collapse:separate;">
${rows.map(([k, v, opts = {}], i) => `  <tr>
    <td style="padding:12px 16px;font-family:${FONT};font-size:13px;color:${BRAND.muted};${i < rows.length - 1 ? `border-bottom:1px solid ${BRAND.edge};` : ''}">${esc(k)}</td>
    <td align="right" style="padding:12px 16px;font-family:${FONT};font-size:14px;font-weight:${opts.strong ? 800 : 600};color:${opts.color || BRAND.ink};${i < rows.length - 1 ? `border-bottom:1px solid ${BRAND.edge};` : ''}">${opts.html ? v : esc(v)}</td>
  </tr>`).join('\n')}
</table>`;
}

/** Big amount callout: "Amount due  $2,706.25  due Jan 15". */
function amount(label, value, sub = '', { tone = 'ink' } = {}) {
    const color = tone === 'positive' ? BRAND.positive : tone === 'attention' ? BRAND.attention : BRAND.ink;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;background:${BRAND.ink};border-radius:14px;">
  <tr><td style="padding:22px 24px;">
    <div style="font-family:${FONT};font-size:11px;letter-spacing:.16em;text-transform:uppercase;font-weight:800;color:${BRAND.gold};">${esc(label)}</div>
    <div style="font-family:${FONT};font-size:34px;line-height:1.15;font-weight:800;letter-spacing:-.03em;color:#FFFFFF;margin-top:6px;">${esc(value)}</div>
    ${sub ? `<div style="font-family:${FONT};font-size:13.5px;color:#D6D3CC;margin-top:6px;line-height:1.5;">${sub}</div>` : ''}
  </td></tr></table>${tone !== 'ink' ? `<!-- tone ${color} -->` : ''}`;
}

/** Line items with optional subtotal/tax/fee/total rows. */
function items(list, totals = []) {
    const rows = (list || []).filter(Boolean);
    const th = (t, align = 'left', w = '') => `<td align="${align}" ${w ? `width="${w}"` : ''} style="padding:0 0 10px;font-family:${FONT};font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:${BRAND.muted};border-bottom:2px solid ${BRAND.ink};">${t}</td>`;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
  <tr>${th('Description')}${th('Qty', 'right', '44')}${th('Amount', 'right', '110')}</tr>
${rows.map((it) => `  <tr>
    <td style="padding:13px 12px 13px 0;font-family:${FONT};font-size:14px;color:${BRAND.ink};border-bottom:1px solid ${BRAND.edge};line-height:1.45;"><strong style="font-weight:600;">${esc(it.description)}</strong>${it.detail ? `<div style="font-size:12.5px;color:${BRAND.muted};margin-top:3px;">${esc(it.detail)}</div>` : ''}</td>
    <td align="right" style="padding:13px 0;font-family:${FONT};font-size:14px;color:${BRAND.body};border-bottom:1px solid ${BRAND.edge};">${esc(it.quantity != null ? it.quantity : 1)}</td>
    <td align="right" style="padding:13px 0;font-family:${FONT};font-size:14px;font-weight:600;color:${BRAND.ink};border-bottom:1px solid ${BRAND.edge};">${money(it.amount != null ? it.amount : (Number(it.quantity) || 1) * (Number(it.unit_price) || 0))}</td>
  </tr>`).join('\n')}
${(totals || []).filter(Boolean).map(([k, v, o = {}]) => `  <tr>
    <td colspan="2" align="right" style="padding:${o.total ? '14px' : '8px'} 12px ${o.total ? '4px' : '0'} 0;font-family:${FONT};font-size:${o.total ? 15 : 13.5}px;font-weight:${o.total ? 800 : 500};color:${o.total ? BRAND.ink : BRAND.muted};${o.total ? `border-top:2px solid ${BRAND.ink};` : ''}">${esc(k)}</td>
    <td align="right" style="padding:${o.total ? '14px' : '8px'} 0 ${o.total ? '4px' : '0'};font-family:${FONT};font-size:${o.total ? 18 : 14}px;font-weight:${o.total ? 800 : 600};color:${o.color || BRAND.ink};${o.total ? `border-top:2px solid ${BRAND.ink};` : ''}">${o.html ? v : esc(v)}</td>
  </tr>`).join('\n')}
</table>`;
}

/** Tinted note. tone: gold | positive | attention | neutral */
function callout(html, { tone = 'neutral', title = '' } = {}) {
    const map = {
        gold: ['#FBF5E8', '#E8D3A6', BRAND.goldInk],
        positive: [BRAND.positiveBg, '#BFE3CA', BRAND.positive],
        attention: [BRAND.attentionBg, '#F0C9B6', BRAND.attention],
        neutral: [BRAND.panel, BRAND.edge, BRAND.ink],
    };
    const [bg, border, head] = map[tone] || map.neutral;
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;background:${bg};border:1px solid ${border};border-radius:12px;">
  <tr><td style="padding:16px 18px;font-family:${FONT};font-size:14px;line-height:1.65;color:${BRAND.body};">
    ${title ? `<div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:800;color:${head};margin-bottom:6px;">${esc(title)}</div>` : ''}${html}
  </td></tr></table>`;
}

/** Numbered steps: [{ title, text }] */
function steps(list) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
${(list || []).map((s, i) => `  <tr>
    <td width="40" valign="top" style="padding:0 0 16px;"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:${BRAND.ink};color:${BRAND.gold};font-family:${FONT};font-size:12px;font-weight:800;text-align:center;">${i + 1}</div></td>
    <td valign="top" style="padding:3px 0 16px;font-family:${FONT};">
      <div style="font-size:15px;font-weight:700;color:${BRAND.ink};">${esc(s.title)}</div>
      ${s.text ? `<div style="font-size:14px;line-height:1.6;color:${BRAND.muted};margin-top:3px;">${s.html ? s.text : esc(s.text)}</div>` : ''}
    </td>
  </tr>`).join('\n')}
</table>`;
}

/** Row of 2–4 stats: [{ value, label }] */
function stats(list) {
    const w = Math.floor(100 / Math.max(1, (list || []).length));
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
  <tr>${(list || []).map((s, i) => `<td width="${w}%" align="center" valign="top" style="padding:18px 8px;background:${BRAND.panel};border:1px solid ${BRAND.edge};${i ? 'border-left:0;' : ''}${i === 0 ? 'border-radius:12px 0 0 12px;' : ''}${i === list.length - 1 ? 'border-radius:0 12px 12px 0;' : ''}">
    <div style="font-family:${FONT};font-size:26px;font-weight:800;letter-spacing:-.02em;color:${BRAND.ink};">${esc(s.value)}</div>
    <div style="font-family:${FONT};font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:${BRAND.muted};margin-top:4px;">${esc(s.label)}</div>
  </td>`).join('')}</tr>
</table>`;
}

/** Feature list with gold ticks: [{ title, text }] */
function features(list) {
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
${(list || []).map((f) => `  <tr>
    <td width="30" valign="top" style="padding:2px 0 14px;"><div style="width:20px;height:20px;line-height:20px;border-radius:10px;background:${BRAND.ink};color:${BRAND.gold};font-family:${FONT};font-size:11px;font-weight:800;text-align:center;">&#10003;</div></td>
    <td valign="top" style="padding:0 0 14px;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${BRAND.body};"><strong style="color:${BRAND.ink};font-weight:700;">${esc(f.title)}</strong>${f.text ? ` &mdash; ${esc(f.text)}` : ''}</td>
  </tr>`).join('\n')}
</table>`;
}

/** Sign-off block. */
function signoff(name = 'Taylor', role = 'Founder, Diamondback Coding') {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;">
  <tr><td style="font-family:${FONT};font-size:15px;line-height:1.6;color:${BRAND.body};">Warm regards,<br>
    <strong style="color:${BRAND.ink};">${esc(name)}</strong><br>
    <span style="font-size:13px;color:${BRAND.muted};">${esc(role)}</span></td></tr></table>`;
}

// -------------------------------------------------------------------- layout

/**
 * The page. Everything else is a block that goes in `body`.
 *
 * @param {object} o
 *   preheader  inbox preview text
 *   eyebrow    small gold label above the title
 *   title      the headline (plain text)
 *   intro      first paragraph (html)
 *   body       blocks (html)
 *   cta        { url, label }      primary button after the body
 *   secondary  { url, label }      quieter link under the button
 *   hero       { eyebrow, title, sub, big, tone } full-width banner under the masthead
 *   unsubscribeUrl  marketing only; adds the unsubscribe line
 *   reason     why they got it (footer), defaults sensibly
 *   wide       680px instead of 600px (documents)
 */
function layout(o = {}) {
    const C = company() || {};
    const width = o.wide ? 680 : 600;
    const pre = o.preheader || o.title || '';
    const addr = C.addressOneLine || [C.street, C.city, C.state, C.zip].filter(Boolean).join(', ');
    const heroTone = (o.hero && o.hero.tone) || 'ink';
    const heroBg = heroTone === 'gold' ? BRAND.gold : heroTone === 'paper' ? BRAND.panel : BRAND.ink;
    const heroFg = heroTone === 'ink' ? '#FFFFFF' : BRAND.ink;
    const heroAccent = heroTone === 'ink' ? BRAND.gold : BRAND.goldInk;

    return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(o.title || 'Diamondback Coding')}</title>
<style>
  @media only screen and (max-width:640px){
    .db-wrap{ width:100% !important; }
    .db-pad{ padding-left:22px !important; padding-right:22px !important; }
    .db-h1{ font-size:25px !important; }
    .db-hero-big{ font-size:56px !important; }
    .db-hide-sm{ display:none !important; }
  }
  a{ color:${BRAND.ink}; }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(pre)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.canvas}" style="background:${BRAND.canvas};">
<tr><td align="center" style="padding:28px 12px 40px;">
<table role="presentation" class="db-wrap" width="${width}" cellpadding="0" cellspacing="0" border="0" style="width:${width}px;max-width:${width}px;">

  <!-- masthead -->
  <tr><td bgcolor="${BRAND.ink}" style="background:${BRAND.ink};border-radius:18px 18px 0 0;padding:22px 34px;" class="db-pad">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" width="44"><a href="${SITE}" target="_blank" style="text-decoration:none;"><img src="${esc(MARK_URL)}" width="36" height="36" alt="" style="display:block;border:0;width:36px;height:36px;border-radius:9px;"></a></td>
      <td valign="middle" style="padding-left:12px;"><a href="${SITE}" target="_blank" style="text-decoration:none;font-family:${FONT};font-size:13px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:#FFFFFF;">Diamondback Coding</a></td>
      <td valign="middle" align="right" class="db-hide-sm" style="font-family:${FONT};font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:${BRAND.gold};">Web &middot; SEO &middot; CRM</td>
    </tr></table>
  </td></tr>
  <tr><td height="3" style="height:3px;line-height:3px;font-size:3px;background:${BRAND.goldDeep};background-image:linear-gradient(90deg,#7A5A18,#F4C87E,#7A5A18);">&nbsp;</td></tr>

  ${o.hero ? `<!-- hero -->
  <tr><td bgcolor="${heroBg}" align="center" style="background:${heroBg};padding:42px 34px 40px;" class="db-pad">
    ${o.hero.eyebrow ? `<div style="font-family:${FONT};font-size:12px;letter-spacing:.24em;text-transform:uppercase;font-weight:800;color:${heroAccent};">${esc(o.hero.eyebrow)}</div>` : ''}
    ${o.hero.big ? `<div class="db-hero-big" style="font-family:${FONT};font-size:76px;line-height:1;font-weight:900;letter-spacing:-.05em;color:${heroFg};margin-top:12px;">${esc(o.hero.big)}</div>` : ''}
    ${o.hero.title ? `<div style="font-family:${FONT};font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-.02em;color:${heroFg};margin-top:${o.hero.big ? 10 : 12}px;">${esc(o.hero.title)}</div>` : ''}
    ${o.hero.sub ? `<div style="font-family:${FONT};font-size:15px;line-height:1.6;color:${heroTone === 'ink' ? '#D6D3CC' : BRAND.body};margin-top:10px;">${o.hero.sub}</div>` : ''}
    ${o.hero.code ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:20px auto 0;"><tr><td style="border:2px dashed ${heroAccent};border-radius:10px;padding:10px 20px;font-family:${FONT};font-size:13px;letter-spacing:.16em;font-weight:800;color:${heroFg};">CODE&nbsp; <span style="color:${heroAccent};">${esc(o.hero.code)}</span></td></tr></table>` : ''}
  </td></tr>` : ''}

  <!-- body -->
  <tr><td bgcolor="${BRAND.paper}" style="background:${BRAND.paper};padding:38px 34px 36px;border-radius:0 0 18px 18px;" class="db-pad">
    ${o.eyebrow ? `<div style="font-family:${FONT};font-size:11px;letter-spacing:.18em;text-transform:uppercase;font-weight:800;color:${BRAND.goldInk};margin:0 0 10px;">${esc(o.eyebrow)}</div>` : ''}
    ${o.title ? `<h1 class="db-h1" style="margin:0 0 18px;font-family:${FONT};font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-.025em;color:${BRAND.ink};">${esc(o.title)}</h1>` : ''}
    ${o.intro ? p(o.intro) : ''}
    ${o.body || ''}
    ${o.cta ? button(o.cta.url, o.cta.label) : ''}
    ${o.secondary ? `<div style="font-family:${FONT};font-size:13.5px;color:${BRAND.muted};margin-top:10px;">${o.secondary.text ? esc(o.secondary.text) + ' ' : ''}<a href="${esc(o.secondary.url)}" style="color:${BRAND.ink};font-weight:700;">${esc(o.secondary.label)}</a></div>` : ''}
    ${o.after || ''}
  </td></tr>

  <!-- footer -->
  <tr><td style="padding:26px 34px 0;" class="db-pad">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="font-family:${FONT};font-size:12px;line-height:1.75;color:${BRAND.faint};">
        <strong style="color:${BRAND.ink};letter-spacing:.14em;text-transform:uppercase;font-size:11px;">Diamondback Coding</strong><br>
        Websites, SEO and custom CRMs for Austin and the Texas Hill Country<br>
        ${esc(addr)}<br>
        <a href="tel:${esc(String(C.phone || '').replace(/[^\d+]/g, ''))}" style="color:${BRAND.ink};text-decoration:none;font-weight:600;">${esc(C.phone || '')}</a>
        &nbsp;&middot;&nbsp; <a href="mailto:${esc(C.email || '')}" style="color:${BRAND.ink};text-decoration:none;font-weight:600;">${esc(C.email || '')}</a>
        &nbsp;&middot;&nbsp; <a href="${esc(C.website || SITE)}" style="color:${BRAND.ink};text-decoration:none;font-weight:600;">${esc(String(C.website || SITE).replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
        ${o.unsubscribeUrl ? `<br><br>${esc(o.reason || 'You received this because you were in touch with Diamondback Coding.')} <a href="${esc(o.unsubscribeUrl)}" style="color:${BRAND.faint};text-decoration:underline;">Unsubscribe</a>`
          : (o.reason ? `<br><br>${esc(o.reason)}` : '')}
      </td>
    </tr></table>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
}

/** A small branded web page (unsubscribe confirmations and the like). */
function page({ title, message, tone = 'neutral', detail = '' }) {
    const C = company() || {};
    const dot = tone === 'positive' ? BRAND.positive : tone === 'attention' ? BRAND.attention : BRAND.goldDeep;
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Diamondback Coding</title><link rel="icon" href="/assets/diamondback-mark.png"></head>
<body style="margin:0;min-height:100vh;background:${BRAND.canvas};font-family:${FONT};display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;">
<div style="width:100%;max-width:520px;">
  <div style="background:${BRAND.ink};border-radius:18px 18px 0 0;padding:20px 28px;display:flex;align-items:center;gap:12px;">
    <img src="/assets/diamondback-mark.png" width="34" height="34" alt="" style="border-radius:8px;">
    <a href="/" style="color:#fff;text-decoration:none;font-size:13px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;">Diamondback Coding</a>
  </div>
  <div style="height:3px;background:linear-gradient(90deg,#7A5A18,#F4C87E,#7A5A18);"></div>
  <div style="background:#fff;border-radius:0 0 18px 18px;padding:40px 32px;">
    <div style="width:12px;height:12px;border-radius:6px;background:${dot};margin-bottom:18px;"></div>
    <h1 style="margin:0 0 12px;font-size:26px;line-height:1.2;letter-spacing:-.02em;color:${BRAND.ink};">${esc(title)}</h1>
    <p style="margin:0 0 12px;font-size:15.5px;line-height:1.7;color:${BRAND.body};">${esc(message)}</p>
    ${detail ? `<p style="margin:0;font-size:14px;line-height:1.7;color:${BRAND.muted};">${detail}</p>` : ''}
    <a href="/" style="display:inline-block;margin-top:22px;background:${BRAND.gold};color:${BRAND.ink};border:1px solid ${BRAND.goldDeep};border-radius:10px;padding:13px 24px;font-size:12.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;">Visit diamondbackcoding.com</a>
  </div>
  <p style="text-align:center;font-size:12px;color:${BRAND.faint};margin:18px 0 0;">${esc(C.phone || '')} &middot; ${esc(C.email || '')}</p>
</div></body></html>`;
}

module.exports = {
    page,
    BRAND, FONT, SITE, MARK_URL,
    esc, money, p, textToHtml, h2, divider, button, summary, amount, items, callout, steps, stats, features, signoff,
    layout,
};
