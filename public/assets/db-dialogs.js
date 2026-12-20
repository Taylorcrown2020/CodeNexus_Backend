/* Diamondback dialogs: designed replacements for the browser's alert(),
   confirm() and prompt() boxes.
     dbAlert(message, { title })                       -> Promise<void>
     dbConfirm(message, { title, okLabel, cancelLabel, danger }) -> Promise<boolean>
     dbPrompt(message, defaultValue, { title, okLabel, placeholder }) -> Promise<string|null>
     dbChoose(title, message, [{ label, value, note, primary }]) -> Promise<value|null>
   window.alert is routed here too, so any remaining alert() call gets the
   designed dialog. Colours follow the page (admin editions, portal theme). */
(function () {
  'use strict';
  if (window.dbConfirm && window.__dbDialogs) return;
  window.__dbDialogs = true;

  var css = [
    '.dbd-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;',
    'background:rgba(27,25,21,.46);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:dbdFade .16s ease}',
    'body.ed-night .dbd-ov{background:rgba(0,0,0,.66)}',
    '@keyframes dbdFade{from{opacity:0}to{opacity:1}}@keyframes dbdRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '.dbd-box{width:min(460px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--ed-sheet,#fffdf8);color:var(--ed-ink,#1b1915);',
    'border:1px solid var(--ed-rule-2,rgba(27,25,21,.2));border-radius:6px;box-shadow:0 40px 110px -40px rgba(40,30,12,.5);',
    'font-family:var(--ed-sans,Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif);animation:dbdRise .24s cubic-bezier(.2,.8,.2,1)}',
    '.dbd-top{display:flex;align-items:flex-start;gap:14px;padding:24px 26px 6px}',
    '.dbd-ic{flex:0 0 34px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--ed-rule-2,rgba(27,25,21,.2));color:var(--ed-accent,#8e6a27)}',
    '.dbd-ic svg{width:16px;height:16px}',
    '.dbd-box.danger .dbd-ic{color:var(--ed-red,#9a2f22);border-color:currentColor}',
    '.dbd-title{font:500 21px/1.2 var(--ed-serif,Fraunces,Georgia,serif);letter-spacing:-.01em;margin:4px 0 0}',
    '.dbd-msg{padding:8px 26px 4px 74px;font-size:14.5px;line-height:1.6;color:var(--ed-ink-2,#4a453c);white-space:pre-line;overflow-wrap:anywhere}',
    '.dbd-field{padding:12px 26px 0 74px}',
    '.dbd-field input{width:100%;box-sizing:border-box;min-height:42px;padding:10px 12px;border-radius:3px;border:1px solid var(--ed-rule-2,rgba(27,25,21,.2));',
    'background:var(--ed-sheet,#fff);color:var(--ed-ink,#1b1915);font:500 14.5px var(--ed-sans,Inter,sans-serif);outline:none}',
    '.dbd-field input:focus{border-color:var(--ed-rule-ink,rgba(27,25,21,.82));box-shadow:0 0 0 3px var(--ed-accent-soft,rgba(142,106,39,.1))}',
    '.dbd-choices{display:flex;flex-direction:column;gap:8px;padding:14px 26px 0 74px}',
    '.dbd-choice{text-align:left;padding:12px 14px;border:1px solid var(--ed-rule-2,rgba(27,25,21,.2));border-radius:4px;background:transparent;color:var(--ed-ink,#1b1915);cursor:pointer;font:600 14px/1.3 inherit}',
    '.dbd-choice small{display:block;margin-top:3px;font-weight:400;font-size:12.5px;color:var(--ed-muted,#7e7669)}',
    '.dbd-choice:hover,.dbd-choice:focus-visible{border-color:var(--ed-rule-ink,rgba(27,25,21,.82));outline:none}',
    '.dbd-choice.primary{box-shadow:inset 2px 0 0 var(--ed-accent,#8e6a27)}',
    '.dbd-foot{display:flex;justify-content:flex-end;gap:10px;padding:22px 26px 22px;flex-wrap:wrap}',
    '.dbd-btn{min-height:38px;padding:0 18px;border-radius:3px;cursor:pointer;font:600 12.5px/1 var(--ed-sans,Inter,sans-serif);letter-spacing:.02em;',
    'border:1px solid var(--ed-rule-2,rgba(27,25,21,.2));background:transparent;color:var(--ed-ink,#1b1915)}',
    '.dbd-btn:hover{border-color:var(--ed-rule-ink,rgba(27,25,21,.82))}',
    '.dbd-btn.ok{background:var(--ed-ink,#1b1915);border-color:var(--ed-ink,#1b1915);color:var(--ed-on-ink,#fffdf8);text-transform:uppercase;letter-spacing:.14em;font-size:11px}',
    '.dbd-btn.ok:hover{background:var(--ed-accent,#8e6a27);border-color:var(--ed-accent,#8e6a27);color:var(--ed-on-accent,#fff)}',
    '.dbd-box.danger .dbd-btn.ok{background:var(--ed-red,#9a2f22);border-color:var(--ed-red,#9a2f22);color:#fff}',
    '@media (max-width:520px){.dbd-msg,.dbd-field,.dbd-choices{padding-left:26px}.dbd-foot .dbd-btn{flex:1 1 40%}}'
  ].join('');
  var st = document.createElement('style'); st.id = 'db-dialogs-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var ICON = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'
  };
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  // Strip the emoji and shouting that old messages used, keep the words.
  var tidy = function (t) { return String(t == null ? '' : t).replace(/[\u2600-\u27BF\uFE0F]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDD00-\uDFFF]/g, '').replace(/^\s+/, ''); };
  var DANGER = /\b(delete|remove|permanently|revoke|reset|drop|terminate|turn off|cannot be undone|can't be undone)\b/i;

  function guessTitle(msg, kind) {
    var mm = /^[^\n]*?[.?!](?=\s|$)|^[^\n]+/.exec(tidy(msg)); var first = mm ? mm[0] : '';
    if (first.length && first.length <= 70) return first.replace(/[:]$/, '');
    return kind === 'alert' ? 'Notice' : kind === 'prompt' ? 'Enter a value' : 'Please confirm';
  }
  function guessOk(msg) {
    var m = tidy(msg);
    if (/\bdelete\b/i.test(m)) return 'Delete';
    if (/\bremove\b/i.test(m)) return 'Remove';
    if (/\bsend\b/i.test(m)) return 'Send';
    if (/\brevoke\b/i.test(m)) return 'Revoke';
    if (/\breset\b/i.test(m)) return 'Reset';
    if (/\bturn off\b/i.test(m)) return 'Turn off';
    if (/\bcancel this\b|\bcancel the\b/i.test(m)) return 'Yes, cancel';
    if (/\bconvert\b/i.test(m)) return 'Convert';
    return 'Continue';
  }

  var stack = [];
  function open(opts) {
    return new Promise(function (resolve) {
      var prevFocus = document.activeElement;
      var ov = document.createElement('div'); ov.className = 'dbd-ov'; ov.setAttribute('role', 'presentation');
      var box = document.createElement('div');
      box.className = 'dbd-box' + (opts.danger ? ' danger' : '');
      box.setAttribute('role', opts.kind === 'alert' ? 'alertdialog' : 'dialog'); box.setAttribute('aria-modal', 'true');
      var msg = tidy(opts.message);
      var title = opts.title || guessTitle(msg, opts.kind);
      if (!opts.title && msg.indexOf(title) === 0) msg = msg.slice(title.length).replace(/^[\s.?!:]+/, '');
      var html = '<div class="dbd-top"><span class="dbd-ic">' + ICON[opts.icon || (opts.danger ? 'warn' : opts.kind === 'prompt' ? 'pen' : opts.kind === 'alert' ? 'info' : 'ask')] +
        '</span><h3 class="dbd-title" id="dbdT">' + esc(title) + '</h3></div>';
      if (msg) html += '<div class="dbd-msg">' + esc(msg) + '</div>';
      if (opts.kind === 'prompt') html += '<div class="dbd-field"><input type="text" aria-labelledby="dbdT" placeholder="' + esc(opts.placeholder || '') + '"></div>';
      if (opts.kind === 'choose') {
        html += '<div class="dbd-choices">' + opts.choices.map(function (c, i) {
          return '<button type="button" class="dbd-choice' + (c.primary ? ' primary' : '') + '" data-i="' + i + '">' + esc(c.label) + (c.note ? '<small>' + esc(c.note) + '</small>' : '') + '</button>';
        }).join('') + '</div><div class="dbd-foot"><button type="button" class="dbd-btn" data-act="cancel">Go back</button></div>';
      } else {
        html += '<div class="dbd-foot">' + (opts.kind === 'alert' ? '' : '<button type="button" class="dbd-btn" data-act="cancel">' + esc(opts.cancelLabel || 'Go back') + '</button>') +
          '<button type="button" class="dbd-btn ok" data-act="ok">' + esc(opts.okLabel || (opts.kind === 'alert' ? 'OK' : opts.kind === 'prompt' ? 'Save' : guessOk(opts.message))) + '</button></div>';
      }
      box.innerHTML = html; box.setAttribute('aria-labelledby', 'dbdT');
      ov.appendChild(box); document.body.appendChild(ov); stack.push(ov);
      var input = box.querySelector('input');
      if (input) input.value = opts.defaultValue == null ? '' : String(opts.defaultValue);
      function done(v) {
        document.removeEventListener('keydown', onKey, true);
        stack.splice(stack.indexOf(ov), 1);
        ov.remove();
        try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (_) {}
        resolve(v);
      }
      var cancelValue = opts.kind === 'confirm' ? false : opts.kind === 'alert' ? undefined : null;
      function ok() { done(opts.kind === 'prompt' ? input.value : opts.kind === 'alert' ? undefined : true); }
      function onKey(e) {
        if (stack[stack.length - 1] !== ov) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(cancelValue); }
        else if (e.key === 'Enter' && opts.kind !== 'choose' && (!e.target || e.target.tagName !== 'BUTTON' || e.target.dataset.act === 'ok')) { e.preventDefault(); e.stopPropagation(); ok(); }
        else if (e.key === 'Tab') {
          var f = box.querySelectorAll('button, input'); if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      document.addEventListener('keydown', onKey, true);
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'ok') ok();
        else if (b.dataset.act === 'cancel') done(cancelValue);
        else if (b.dataset.i != null) done(opts.choices[Number(b.dataset.i)].value);
      });
      ov.addEventListener('mousedown', function (e) { if (e.target === ov && opts.kind !== 'alert') done(cancelValue); });
      setTimeout(function () {
        if (input) { input.focus(); input.select(); }
        else { var p = box.querySelector('.dbd-choice.primary') || box.querySelector('[data-act="ok"]') || box.querySelector('button'); if (p) p.focus(); }
      }, 20);
    });
  }

  window.dbAlert = function (message, o) { o = o || {}; return open({ kind: 'alert', message: message, title: o.title, okLabel: o.okLabel, danger: o.danger }); };
  window.dbConfirm = function (message, o) {
    o = o || {};
    return open({ kind: 'confirm', message: message, title: o.title, okLabel: o.okLabel, cancelLabel: o.cancelLabel,
      danger: o.danger != null ? o.danger : DANGER.test(String(message)) });
  };
  window.dbPrompt = function (message, defaultValue, o) {
    o = o || {};
    return open({ kind: 'prompt', message: o.title ? message : '', title: o.title || tidy(message), defaultValue: defaultValue, okLabel: o.okLabel, placeholder: o.placeholder });
  };
  window.dbChoose = function (title, message, choices) { return open({ kind: 'choose', title: title, message: message, choices: choices || [] }); };
  // Any alert() left anywhere opens the designed dialog instead of the browser's box.
  window.alert = function (message) { window.dbAlert(message); };
})();
