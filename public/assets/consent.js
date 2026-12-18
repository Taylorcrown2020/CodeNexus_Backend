/* =====================================================================
   Diamondback Coding: data and cookie consent
   ---------------------------------------------------------------------
   One script for every public page. It:
     1. shows the data disclosure and cookie choices on a visitor's
        first visit (and again if the policy version changes),
     2. loads Google Analytics ONLY after the visitor allows analytics,
     3. honours the browser's Global Privacy Control signal,
     4. records each choice with the server so the admin portal can show
        who accepted and who declined, and
     5. leaves a first-party "db_consent" cookie that the contact forms
        send automatically, so a lead is linked to the choice it made.
   Anything a visitor declines is never loaded or collected.
   ===================================================================== */
(function () {
  'use strict';

  var POLICY_VERSION = '2026-12';
  var GA_ID = 'G-BPM3E78KK0';
  var COOKIE = 'db_consent';
  var MAX_AGE_DAYS = 365;

  // ------------------------------------------------------------ storage
  function readCookie() {
    var m = document.cookie.match(/(?:^|;\s*)db_consent=([^;]*)/);
    if (!m) return null;
    var out = {};
    decodeURIComponent(m[1]).split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) out[p[0]] = p.slice(1).join('=');
    });
    return {
      id: out.id || null,
      v: out.v || null,
      analytics: out.a === '1',
      marketing: out.m === '1',
      decision: out.d || null,
      at: Number(out.t || 0)
    };
  }

  function writeCookie(c) {
    var val = 'id=' + c.id + '&v=' + POLICY_VERSION + '&a=' + (c.analytics ? 1 : 0) +
      '&m=' + (c.marketing ? 1 : 0) + '&d=' + c.decision + '&t=' + Date.now();
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = COOKIE + '=' + encodeURIComponent(val) + '; Max-Age=' + (MAX_AGE_DAYS * 86400) +
      '; Path=/; SameSite=Lax' + secure;
  }

  function newId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  var gpc = navigator.globalPrivacyControl === true;
  var saved = readCookie();
  var current = saved && saved.v === POLICY_VERSION ? saved : null;
  var visitorId = (saved && saved.id) || newId();

  // ------------------------------------------------------------ analytics
  function loadAnalytics() {
    if (window.__dbGaLoaded) { window['ga-disable-' + GA_ID] = false; return; }
    window.__dbGaLoaded = true;
    window['ga-disable-' + GA_ID] = false;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });
  }

  function stopAnalytics() {
    window['ga-disable-' + GA_ID] = true;
    // Remove Google Analytics cookies already set on this site.
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (/^_ga/.test(name) || name === '_gid' || name === '_gat') {
        var host = location.hostname, parts = host.split('.');
        var domains = ['', host];
        if (parts.length > 1) domains.push('.' + parts.slice(-2).join('.'));
        domains.forEach(function (d) {
          document.cookie = name + '=; Max-Age=0; Path=/' + (d ? '; Domain=' + d : '');
        });
      }
    });
  }

  function apply(c) {
    if (c && c.analytics) loadAnalytics(); else stopAnalytics();
    try { window.dispatchEvent(new CustomEvent('db-consent', { detail: c })); } catch (e) {}
  }

  // ------------------------------------------------------------ server log
  function record(c) {
    var body = JSON.stringify({
      visitorId: visitorId,
      decision: c.decision,
      analytics: !!c.analytics,
      marketing: !!c.marketing,
      gpc: gpc,
      policyVersion: POLICY_VERSION,
      page: location.pathname,
      // Where the visitor came from is marketing data: only sent with consent.
      source: c.marketing ? (new URLSearchParams(location.search).get('utm_source') || (document.referrer ? (function () { try { return new URL(document.referrer).hostname; } catch (e) { return ''; } })() : '')) : ''
    });
    try {
      fetch('/api/public/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true, credentials: 'same-origin' });
    } catch (e) {}
  }

  function decide(analytics, marketing, decision) {
    // The browser's privacy signal always wins for marketing tracking.
    if (gpc) marketing = false;
    var c = { id: visitorId, analytics: !!analytics, marketing: !!marketing, decision: decision };
    writeCookie(c);
    current = c;
    record(c);
    apply(c);
    close();
  }

  // ------------------------------------------------------------ UI
  var css = '' +
    '.dbc-wrap{position:fixed;left:20px;bottom:20px;z-index:2147483000;max-width:440px;width:calc(100% - 40px);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#fff;' +
      'background:rgba(14,14,16,.96);border:1px solid rgba(255,255,255,.12);border-radius:20px;box-shadow:0 30px 80px -20px rgba(0,0,0,.75);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);' +
      'padding:22px 22px 20px;opacity:0;transform:translateY(14px);transition:opacity .25s ease,transform .25s ease;}' +
    '.dbc-wrap.on{opacity:1;transform:none;}' +
    '.dbc-eyebrow{font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;font-weight:800;color:#f4c87e;margin:0 0 8px;}' +
    '.dbc-h{font-size:19px;font-weight:800;letter-spacing:-.01em;margin:0 0 12px;}' +
    '.dbc-sec{margin:0 0 12px;}' +
    '.dbc-sec b{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:rgba(255,255,255,.55);margin:0 0 4px;font-weight:700;}' +
    '.dbc-sec p{margin:0;font-size:13.5px;line-height:1.6;color:rgba(255,255,255,.82);}' +
    '.dbc-sec a,.dbc-link{color:#f4c87e;text-decoration:underline;text-underline-offset:2px;}' +
    '.dbc-gpc{font-size:12.5px;line-height:1.5;color:#d8cab2;background:rgba(244,200,126,.08);border:1px solid rgba(244,200,126,.25);border-radius:12px;padding:9px 11px;margin:0 0 12px;}' +
    '.dbc-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;}' +
    '.dbc-btn{flex:1 1 0;min-width:110px;min-height:44px;border-radius:12px;font:inherit;font-size:13px;font-weight:800;letter-spacing:.04em;cursor:pointer;padding:0 14px;transition:transform .15s ease,background .15s ease;}' +
    '.dbc-btn:hover{transform:translateY(-1px);}' +
    '.dbc-btn:focus-visible{outline:2px solid #f4c87e;outline-offset:2px;}' +
    // Accept and Decline look identical on purpose: California's rules (and
    // basic fairness) require the privacy-protective choice to be just as easy
    // and just as prominent as the other one.
    '.dbc-yes,.dbc-no{background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.38);}' +
    '.dbc-yes:hover,.dbc-no:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.6);}' +
    '.dbc-honored{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;line-height:1.5;color:#c8f0d8;background:rgba(52,211,153,.10);border:1px solid rgba(52,211,153,.35);border-radius:12px;padding:9px 11px;margin:0 0 12px;}' +
    '.dbc-honored strong{color:#fff;}' +
    '.dbc-note{font-size:12px;line-height:1.55;color:rgba(255,255,255,.6);margin:10px 0 14px;}' +
    '.dbc-note a{color:inherit;text-decoration:underline;text-underline-offset:2px;}' +
    '.dbc-more{flex-basis:100%;background:none;border:0;color:rgba(255,255,255,.7);font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:2px;cursor:pointer;padding:6px 0 0;min-height:32px;}' +
    '.dbc-opts{display:none;margin:4px 0 0;border-top:1px solid rgba(255,255,255,.1);padding-top:12px;}' +
    '.dbc-wrap.choose .dbc-opts{display:block;}' +
    '.dbc-opt{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.07);}' +
    '.dbc-opt:last-child{border-bottom:0;}' +
    '.dbc-opt strong{display:block;font-size:13.5px;}' +
    '.dbc-opt span{display:block;font-size:12.5px;line-height:1.5;color:rgba(255,255,255,.62);margin-top:2px;}' +
    '.dbc-sw{position:relative;flex:0 0 44px;width:44px;height:26px;margin-top:2px;}' +
    '.dbc-sw input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1;}' +
    '.dbc-sw i{position:absolute;inset:0;border-radius:26px;background:rgba(255,255,255,.2);transition:background .2s;}' +
    '.dbc-sw i:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s;}' +
    '.dbc-sw input:checked+i{background:#f4c87e;}' +
    '.dbc-sw input:checked+i:after{left:21px;}' +
    '.dbc-sw input:disabled+i{opacity:.55;}' +
    '.dbc-sw input:focus-visible+i{outline:2px solid #f4c87e;outline-offset:2px;}' +
    '.dbc-always{flex:0 0 auto;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#f4c87e;padding:5px 10px;border:1px solid rgba(244,200,126,.35);border-radius:999px;margin-top:2px;}' +
    '.dbc-form-notice{font-size:12px;line-height:1.55;opacity:.72;margin:10px 0 12px;text-align:left;}' +
    '.dbc-form-notice a{color:inherit;text-decoration:underline;text-underline-offset:2px;}' +
    '.dbc-foot{margin-top:10px;font-size:12px;color:rgba(255,255,255,.5);}' +
    '@media (max-width:600px){.dbc-wrap{left:10px;right:10px;bottom:10px;width:auto;max-width:none;padding:18px 16px 16px;border-radius:18px;max-height:calc(100dvh - 20px);overflow:auto;}' +
      '.dbc-btn{min-width:0;}}' +
    '@media (prefers-reduced-motion:reduce){.dbc-wrap,.dbc-btn{transition:none;}}';

  var root = null;

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }

  function open(prefsOpen) {
    if (root) { root.classList.toggle('choose', !!prefsOpen); return; }
    if (!document.getElementById('dbc-style')) {
      var st = document.createElement('style'); st.id = 'dbc-style'; st.textContent = css; document.head.appendChild(st);
    }
    var a = current ? current.analytics : false;
    var m = current ? current.marketing : false;
    root = el(
      '<section class="dbc-wrap" role="dialog" aria-modal="false" aria-labelledby="dbc-h" aria-describedby="dbc-desc">' +
        '<div class="dbc-eyebrow">Your privacy</div>' +
        '<h2 class="dbc-h" id="dbc-h">Your data and cookies</h2>' +
        (gpc ? '<div class="dbc-honored" role="status"><span aria-hidden="true">&#10003;</span><span><strong>Opt-Out Request Honored.</strong> Your browser sent a Global Privacy Control signal, so we do not sell or share your personal information and marketing tracking is off. You can still choose about analytics.</span></div>' : '') +
        '<div id="dbc-desc">' +
          '<div class="dbc-sec"><b>Data we collect</b><p>When you contact us, we keep what you type (your name, email, phone and project details) to reply and to do the work. We also log basic technical data, such as your IP address and browser, to keep this site secure. We never sell your personal data.</p></div>' +
          '<div class="dbc-sec"><b>Cookies</b><p>Necessary cookies keep the site working and remember this choice. With your OK, we also use analytics cookies (Google Analytics) to learn which pages help people, and marketing tracking to measure our emails and see how visitors find us. Read our <a href="privacy_policy.html#cookies">privacy policy</a>.</p></div>' +
          '<div class="dbc-sec"><b>Your rights</b><p>You can ask to see, correct or delete the personal information we hold about you. <a href="privacy_request.html">Make a privacy request</a>.</p></div>' +
        '</div>' +
        '<div class="dbc-opts" id="dbc-opts">' +
          '<div class="dbc-opt"><div><strong>Necessary</strong><span>Site security, forms, and remembering your choice. Always on.</span></div>' +
            '<span class="dbc-always">Always on</span></div>' +
          '<div class="dbc-opt"><div><strong>Analytics</strong><span>Google Analytics: pages visited, device and approximate location. Shown to us only in totals.</span></div>' +
            '<label class="dbc-sw"><input type="checkbox" id="dbc-a"' + (a ? ' checked' : '') + ' aria-label="Analytics cookies"><i></i></label></div>' +
          '<div class="dbc-opt"><div><strong>Marketing</strong><span>' + (gpc ? 'Off. Opt-Out Request Honored for your browser\'s privacy signal.' : 'Whether our emails are opened or clicked, and which site or ad brought you here.') + '</span></div>' +
            '<label class="dbc-sw"><input type="checkbox" id="dbc-m"' + (m ? ' checked' : '') + (gpc ? ' disabled' : '') + ' aria-label="Marketing tracking"><i></i></label></div>' +
        '</div>' +
        '<div class="dbc-btns">' +
          '<button type="button" class="dbc-btn dbc-no" data-dbc="decline">Decline</button>' +
          '<button type="button" class="dbc-btn dbc-yes" data-dbc="accept">Accept all</button>' +
          '<button type="button" class="dbc-more" data-dbc="choose" aria-controls="dbc-opts" aria-expanded="false">Choose what to allow</button>' +
        '</div>' +
      '</section>'
    );
    document.body.appendChild(root);
    if (prefsOpen) showChoices();
    requestAnimationFrame(function () { root.classList.add('on'); });

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dbc]'); if (!b) return;
      var act = b.getAttribute('data-dbc');
      if (act === 'accept') decide(true, true, gpc ? 'custom' : 'accepted');
      else if (act === 'decline') decide(false, false, 'declined');
      else if (act === 'choose') showChoices();
      else if (act === 'save') {
        var aa = document.getElementById('dbc-a').checked, mm = document.getElementById('dbc-m').checked && !gpc;
        decide(aa, mm, aa && mm ? 'accepted' : (!aa && !mm ? 'declined' : 'custom'));
      }
    });
  }

  function showChoices() {
    if (!root) return;
    root.classList.add('choose');
    var more = root.querySelector('[data-dbc="choose"]');
    if (more) {
      more.textContent = 'Save my choices';
      more.setAttribute('data-dbc', 'save');
      more.setAttribute('aria-expanded', 'true');
      more.className = 'dbc-btn dbc-no';
      more.style.flexBasis = '100%';
    }
  }

  function close() {
    if (!root) return;
    var r = root; root = null;
    r.classList.remove('on');
    setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 260);
  }

  // A "Cookie settings" link in every footer, so a choice can be changed.
  function addFooterLink() {
    document.querySelectorAll('[data-cookie-settings]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); open(true); });
    });
    var lists = document.querySelectorAll('.foot-legal');
    lists.forEach(function (ul) {
      if (ul.querySelector('[data-dbc-footer]')) return;
      var li = document.createElement('li');
      li.innerHTML = '<a href="#cookie-settings" data-dbc-footer>Your Privacy Choices</a>';
      li.firstChild.addEventListener('click', function (e) { e.preventDefault(); open(true); });
      ul.appendChild(li);
    });
    if (location.hash === '#cookie-settings') open(true);
  }

  // ------------------------------------------------------------ notice at collection
  // Every form that asks for an email address gets a short notice above its
  // submit button, as California's privacy law requires at the point where
  // personal information is collected.
  function addCollectionNotices() {
    if (!document.getElementById('dbc-style')) {
      var st = document.createElement('style'); st.id = 'dbc-style'; st.textContent = css; document.head.appendChild(st);
    }
    document.querySelectorAll('form').forEach(function (f) {
      if (f.hasAttribute('data-dbc-notice') || !f.querySelector('input[type="email"], input[name="email"]')) return;
      if (f.closest('.dbc-wrap')) return;
      f.setAttribute('data-dbc-notice', '1');
      var btn = f.querySelector('button[type="submit"], input[type="submit"]') || f.querySelector('button:not([type="button"])');
      var p = document.createElement('p');
      p.className = 'dbc-form-notice';
      p.innerHTML = 'We use the details you send to reply to you and to provide our services. We do not sell or share your personal information. ' +
        'See our <a href="privacy_policy.html#notice-at-collection">Notice at Collection and Privacy Policy</a>.';
      if (btn && btn.parentNode) btn.parentNode.insertBefore(p, btn); else f.appendChild(p);
    });
  }

  // ------------------------------------------------------------ public API
  window.DBConsent = {
    get: function () { return current ? { analytics: current.analytics, marketing: current.marketing, decision: current.decision } : null; },
    allows: function (cat) { return !!(current && current[cat]); },
    open: function () { open(true); },
    visitorId: function () { return visitorId; },
    policyVersion: POLICY_VERSION
  };

  function start() {
    addFooterLink();
    addCollectionNotices();
    if (current) { apply(current); return; }
    // A saved choice under an older policy keeps working until the visitor
    // answers the new disclosure, except that nothing new is turned on.
    if (saved && saved.v !== POLICY_VERSION) apply({ analytics: false, marketing: false });
    open(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
