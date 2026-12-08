  // ==== patch notes (begin) ====
  // What's new alerts (2026-12-08, Kimari: "Add patch note alerts to the game"). The notes live in patch-notes.json (newest first);
  // scripts/patch-notes.py copies them in here and puts this block in index.html. On open: a What's new card with every update you
  // haven't seen yet. While playing: checks patch-notes.json on the server, and when a newer update is out, a banner offers to save
  // and reload into it. Phone → Settings → Patch notes shows them all. Test hook window.__pn.
  (function () {
    const PN_LOCAL = /*PN_DATA*/[]/*PN_DATA_END*/;
    if (!PN_LOCAL.length) return;
    const KEY = 'mw3d.patchSeen', SNOOZE = 'mw3d.patchLater', BUILD = PN_LOCAL[0].id;
    const TEST = /[?&]test=1/.test(location.search) && !/[?&]patch=1/.test(location.search);
    const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
    const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const sget = k => { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
    const sput = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} };
    // a brand-new player (no save when the game started loading) doesn't need a list of old updates
    const hadSave = !!get(SAVE_KEY) || !!get(KEY);
    const st = document.createElement('style'); st.textContent = `
#pn { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: max(14px, env(safe-area-inset-top, 0px)) max(14px, env(safe-area-inset-right, 0px)) max(14px, env(safe-area-inset-bottom, 0px)) max(14px, env(safe-area-inset-left, 0px)); background: rgba(5, 4, 8, 0.62); font-family: var(--body); color: var(--fg); opacity: 0; transition: opacity 0.25s; }
#pn.on { opacity: 1; }
#pn .pn-card { width: min(520px, 100%); max-height: 100%; display: flex; flex-direction: column; background: rgba(22, 18, 28, 0.97); border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 18px 50px rgba(0,0,0,0.6); overflow: hidden; transform: translateY(10px) scale(0.98); transition: transform 0.25s; }
#pn.on .pn-card { transform: none; }
#pn .pn-head { padding: 16px 18px 10px; border-bottom: 1px solid var(--line); }
#pn .pn-head small { display: block; color: var(--accent); letter-spacing: 0.14em; text-transform: uppercase; font-size: 12px; font-weight: 700; }
#pn .pn-head h2 { font-family: var(--display); font-weight: 400; font-size: 24px; margin: 2px 0 0; line-height: 1.1; }
#pn .pn-body { overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 6px 18px 4px; overscroll-behavior: contain; touch-action: pan-y; }
#pn .pn-up { padding: 10px 0 8px; border-bottom: 1px solid rgba(255,255,255,0.06); }
#pn .pn-up:last-child { border-bottom: 0; }
#pn .pn-up h3 { margin: 0; font-size: 19px; font-weight: 700; letter-spacing: 0.01em; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
#pn .pn-up h3 span { color: var(--muted); font-size: 13px; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; }
#pn .pn-up h3 i { font-style: normal; font-size: 11px; font-weight: 700; letter-spacing: 0.1em; color: #121016; background: var(--accent); border-radius: 6px; padding: 1px 6px; }
#pn ul { margin: 6px 0 0; padding-left: 18px; }
#pn li { font-size: 16px; line-height: 1.3; margin: 0 0 5px; color: #ddd6e6; }
#pn .pn-foot { display: flex; gap: 8px; padding: 12px 18px 16px; border-top: 1px solid var(--line); }
#pn .pn-foot button, #pnbar button { flex: 1; font-family: var(--body); font-weight: 700; font-size: 17px; letter-spacing: 0.04em; border-radius: 12px; border: 1px solid var(--line); background: #2a2432; color: var(--fg); padding: 11px 12px; cursor: pointer; }
#pn .pn-foot button.go, #pnbar button.go { background: var(--accent); border-color: var(--accent); color: #121016; }
#pnbar { position: fixed; z-index: 59; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 10px); transform: translate(-50%, -140%); width: min(460px, calc(100% - 24px)); display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 14px; background: rgba(22, 18, 28, 0.96); border: 1px solid var(--accent); border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); font-family: var(--body); color: var(--fg); transition: transform 0.3s; }
#pnbar.on { transform: translate(-50%, 0); }
#pnbar .t { flex: 1; min-width: 0; font-size: 15px; line-height: 1.2; }
#pnbar .t b { display: block; color: var(--accent); font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; }
#pnbar button { flex: 0 0 auto; font-size: 15px; padding: 8px 12px; border-radius: 10px; }
`; document.head.appendChild(st);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const upHtml = (n, isNew) => `<div class="pn-up"><h3>${esc(n.title)}<span>${esc(n.date || '')}</span>${isNew ? '<i>NEW</i>' : ''}</h3><ul>${(n.items || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
    function closeCard() { const el = document.getElementById('pn'); if (!el) return; el.classList.remove('on'); setTimeout(() => el.remove(), 260); }
    // kind 'new' = what's new since you last played; 'all' = Settings → Patch notes
    function showCard(kind, list, seenId) {
      const old = document.getElementById('pn'); if (old) old.remove();
      const el = document.createElement('div'); el.id = 'pn';
      el.innerHTML = `<div class="pn-card" role="dialog" aria-label="Patch notes"><div class="pn-head"><small>${kind === 'new' ? 'Update' : 'Murda Worth SR'}</small><h2>${kind === 'new' ? "What's new" : 'Patch notes'}</h2></div>
        <div class="pn-body">${list.map(n => upHtml(n, kind === 'all' && seenId !== undefined && n.id > seenId)).join('')}</div>
        <div class="pn-foot"><button class="go" data-pn="ok">${kind === 'new' ? "Let's ride" : 'Close'}</button></div></div>`;
      document.body.appendChild(el);
      // taps on the card must not reach the game underneath
      for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) el.addEventListener(ev, e => e.stopPropagation());
      el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-pn]')) { put(KEY, BUILD); closeCard(); } });
      requestAnimationFrame(() => el.classList.add('on'));
      return el;
    }
    // on open: every update newer than the last one you saw (up to 6), or the last 3 if you played before patch notes existed
    function whatsNew() {
      const seen = get(KEY);
      if (seen >= BUILD) return null;
      if (!hadSave) { put(KEY, BUILD); return null; }
      const fresh = seen ? PN_LOCAL.filter(n => n.id > seen).slice(0, 6) : PN_LOCAL.slice(0, 3);
      return fresh.length ? showCard('new', fresh) : null;
    }
    // while playing: a newer update on the server than the one running
    let remote = null, lastCheck = 0;
    async function check(force) {
      if (!force && Date.now() - lastCheck < 60000) return null; lastCheck = Date.now();
      try {
        const r = await fetch('patch-notes.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return null;
        const d = await r.json(); const notes = (d && d.notes || []).filter(n => n && n.id);
        if (!notes.length) return null; remote = notes;
        if (notes[0].id > BUILD && sget(SNOOZE) !== notes[0].id) banner(notes.filter(n => n.id > BUILD));
        return notes[0].id;
      } catch (e) { return null; }
    }
    function banner(fresh) {
      if (document.getElementById('pnbar')) return;
      const el = document.createElement('div'); el.id = 'pnbar';
      el.innerHTML = `<div class="t"><b>New update is out</b>${esc(fresh[0].title)}${fresh.length > 1 ? ` + ${fresh.length - 1} more` : ''}</div><button class="go" data-b="up">Update</button><button data-b="later">Later</button>`;
      document.body.appendChild(el);
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, e => e.stopPropagation());
      el.querySelector('[data-b="later"]').onclick = () => { sput(SNOOZE, fresh[0].id); el.classList.remove('on'); setTimeout(() => el.remove(), 320); };
      el.querySelector('[data-b="up"]').onclick = () => update(fresh[0].id);
      requestAnimationFrame(() => el.classList.add('on'));
    }
    function update(id) {
      try { if (typeof save === 'function') save(); } catch (e) {}
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
      // a new address makes the Home Screen app fetch the page fresh instead of an old cached copy
      const q = location.search.replace(/[?&]u=[^&]*/g, '').replace(/^&/, '?');
      location.replace(location.pathname + (q ? q + '&' : '?') + 'u=' + encodeURIComponent(id) + location.hash);
    }
    // tidy the ?u= off the address after an update
    if (/[?&]u=/.test(location.search)) try { const q = location.search.replace(/[?&]u=[^&]*/g, '').replace(/^&/, '?'); history.replaceState(null, '', location.pathname + (q === '?' ? '' : q) + location.hash); } catch (e) {}
    // Settings → Patch notes
    { const _pnPhoneApp = phoneApp;
      phoneApp = function (id) {
        const r = _pnPhoneApp.apply(this, arguments);
        if (id === 'settings') {
          const sc = document.querySelector('.ph-screen .ph-list'); if (!sc) return r;
          const unseen = PN_LOCAL.filter(n => n.id > get(KEY)).length;
          const reset = sc.querySelector('[data-s="reset"]');
          const html = `<button class="ph-row" data-pnr="1"><b>Patch notes</b><span>${unseen ? unseen + ' new' : "What's new"}</span></button>`;
          if (reset) reset.insertAdjacentHTML('beforebegin', html); else sc.insertAdjacentHTML('beforeend', html);
          sc.querySelector('[data-pnr]').onclick = () => { const seen = get(KEY); try { closePhone(); } catch (e) {} showCard('all', PN_LOCAL.slice(0, 15), seen); };
        }
        return r;
      };
    }
    // wait for the loading screen to go, then show what's new; then keep an eye out for updates
    if (!TEST) {
      const t0 = Date.now();
      const iv = setInterval(() => {
        const ld = document.getElementById('loading');
        if (ld && !ld.hidden && Date.now() - t0 < 180000) return;
        clearInterval(iv);
        setTimeout(() => { whatsNew(); setTimeout(() => check(true), 6000); }, 1200);
      }, 500);
      setInterval(() => { if (!document.hidden) check(); }, 10 * 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    }
    window.__pn = { PN_LOCAL, BUILD, KEY, whatsNew, check, showCard, banner, update, get remote() { return remote; }, hadSave };
  })();
  // ==== patch notes (end) ====
