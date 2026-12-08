/* Paris Roulette – logica dell'app (nessuna libreria, nessun backend) */
(function () {
  'use strict';

  const KEY = 'paris-roulette-v1';
  const LV = { 1: '🟢 Light', 2: '🟠 Hot', 3: '🔴 Extreme' };
  const WHEEL_SLICES = 8;
  const SPIN_MS = 5000;

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* ---------------- stato ---------------- */
  let state = load();
  let selected = null;
  let busy = false;

  function fresh() {
    return { version: 1, day: 1, spinsPerDay: 1, players: DEFAULT_PLAYERS.map(p => Object.assign({}, p)), assignments: [] };
  }
  function norm(s) {
    s.spinsPerDay = Math.min(5, Math.max(1, (s.spinsPerDay | 0) || 1));
    return s;
  }
  function valid(s) {
    return s && Array.isArray(s.players) && s.players.length > 1 && Array.isArray(s.assignments) && typeof s.day === 'number';
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (valid(s)) return norm(s); }
    } catch (e) { /* ignora */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Non riesco a salvare: esporta i dati!'); }
  }

  const player = id => state.players.find(p => p.id === id) || { id, name: '?', emoji: '❓' };
  const mission = id => MISSIONS.find(m => m.id === id);
  const spinsToday = id => state.assignments.filter(a => a.playerId === id && a.day === state.day).length;
  const hasSpun = id => spinsToday(id) >= state.spinsPerDay; // ha finito i giri di oggi

  /* ---------------- estrazioni ---------------- */
  function pickMission() {
    const used = new Set(state.assignments.map(a => a.missionId));
    let pool = MISSIONS.filter(m => !used.has(m.id));
    if (!pool.length) pool = MISSIONS.slice(); // finite tutte: si ricomincia
    return pool[rnd(pool.length)];
  }

  // Il complice è a caso, ma chi lo è stato meno volte ha più probabilità
  function pickComplice(spinnerId) {
    const counts = {};
    state.assignments.forEach(a => { if (a.complice) counts[a.complice] = (counts[a.complice] || 0) + 1; });
    const others = state.players.filter(p => p.id !== spinnerId);
    const w = others.map(p => 1 / Math.pow(1 + (counts[p.id] || 0), 2));
    let r = Math.random() * w.reduce((x, y) => x + y, 0);
    for (let i = 0; i < others.length; i++) { r -= w[i]; if (r <= 0) return others[i].id; }
    return others[others.length - 1].id;
  }

  /* ---------------- ruota ---------------- */
  const canvas = $('#wheel');
  drawWheel(canvas, ['🥐', '🗼', '🎭', '🎤', '🥖', '💍', '🦁', '👻']);

  function spin() {
    if (busy) return;
    const p = state.players.find(x => x.id === selected);
    if (!p) return toast('Scegli prima chi gira 👆');
    if (hasSpun(p.id)) return toast(p.name + ' ha finito i giri di oggi');

    busy = true;
    updateSpinBtn();

    // Il risultato si decide e si salva SUBITO: ricaricare la pagina non permette di rigirare
    const m = pickMission();
    const a = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      playerId: p.id, missionId: m.id,
      complice: m.complice ? pickComplice(p.id) : null,
      day: state.day, done: false, rifiutata: false, penitenza: null
    };
    state.assignments.push(a);
    save();

    // La ruota mostra 8 candidati, il vincitore è quello già estratto
    const cands = shuffle([m].concat(shuffle(MISSIONS.filter(x => x.id !== m.id)).slice(0, WHEEL_SLICES - 1)));
    const idx = cands.indexOf(m);
    const step = 360 / cands.length;
    const center = (idx + 0.5) * step;
    const jitter = (Math.random() - 0.5) * step * 0.7;

    canvas.style.transition = 'none';
    canvas.style.transform = 'rotate(0deg)';
    drawWheel(canvas, cands.map(x => x.emoji));
    void canvas.offsetWidth; // forza il reflow
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    canvas.style.transition = 'transform ' + (reduce ? 0.6 : SPIN_MS / 1000) + 's cubic-bezier(.12,.62,.08,1)';
    canvas.style.transform = 'rotate(' + (360 * 6 - center + jitter) + 'deg)';

    setTimeout(() => {
      busy = false;
      renderAll();
      showCard(a, true);
    }, (reduce ? 700 : SPIN_MS + 250));
  }

  /* ---------------- carta risultato ---------------- */
  function showCard(a, fresh) {
    const m = mission(a.missionId);
    const p = player(a.playerId);
    const egg = EASTER_EGGS.some(e => e.player === p.id && e.mission === m.id);

    $('#card').innerHTML =
      '<div class="who">' + esc(p.emoji) + ' ' + esc(p.name) + ' · Giorno ' + a.day + '</div>' +
      '<div class="big">' + m.emoji + '</div>' +
      '<span class="lv">' + LV[m.livello] + '</span>' +
      '<h2>' + esc(m.nome) + '</h2>' +
      '<p>' + esc(m.testo) + '</p>' +
      (m.complice
        ? '<div class="slot"><div class="slot-label">🎯 Il tuo complice</div><div class="slot-win" id="slotWin">🎰</div></div>'
        : '') +
      (egg ? '<div class="egg">🔥 Il destino ha parlato: la missione porta il tuo nome!</div>' : '') +
      '<div id="penBox">' + penHtml(a) + '</div>' +
      '<div class="actions">' +
      '<button class="btn primary" id="okBtn">' + (fresh ? 'Accetto la sfida 🔥' : 'Chiudi') + '</button>' +
      (!a.rifiutata && !a.done ? '<button class="btn ghost" id="refuseBtn">🙅 Rifiuto (penitenza)</button>' : '') +
      '</div>';

    $('#modal').classList.remove('hidden');
    $('#okBtn').onclick = closeCard;
    const rb = $('#refuseBtn');
    if (rb) rb.onclick = () => refuse(a, rb);

    if (m.complice) runSlot(a, fresh);
    if (fresh) { confetti(); if (navigator.vibrate) navigator.vibrate([40, 60, 40]); }
  }

  function penHtml(a) {
    return a.rifiutata ? '<div class="pen">🙅 Rifiutata. Penitenza: ' + esc(a.penitenza) + '</div>' : '';
  }

  function closeCard() { $('#modal').classList.add('hidden'); }

  function refuse(a, btn) {
    a.rifiutata = true;
    a.done = false;
    a.penitenza = PENITENZE[rnd(PENITENZE.length)];
    save();
    $('#penBox').innerHTML = penHtml(a);
    btn.remove();
    renderAll();
  }

  // Slot machine: scorre i nomi e si ferma sul complice già estratto
  function runSlot(a, animate) {
    const win = $('#slotWin');
    const final = player(a.complice);
    const show = p => { win.textContent = p.emoji + ' ' + p.name; };
    if (!animate) { show(final); win.classList.add('final'); return; }
    const others = state.players.filter(p => p.id !== a.playerId);
    let i = 0;
    const t = setInterval(() => show(others[i++ % others.length]), 90);
    setTimeout(() => { clearInterval(t); show(final); win.classList.add('final'); }, 2300);
  }

  /* ---------------- schermate ---------------- */
  function renderPlayers() {
    const box = $('#players');
    box.innerHTML = '';
    state.players.forEach(p => {
      const b = document.createElement('button');
      b.className = 'chip' + (selected === p.id ? ' sel' : '') + (hasSpun(p.id) ? ' done' : '');
      b.innerHTML = '<span class="e">' + esc(p.emoji) + '</span><span class="n">' + esc(p.name) + '</span>' +
        (hasSpun(p.id) ? '<span class="ok">✓</span>'
          : (state.spinsPerDay > 1 && spinsToday(p.id) ? '<span class="ok">' + spinsToday(p.id) + '/' + state.spinsPerDay + '</span>' : ''));
      b.onclick = () => { selected = p.id; renderPlayers(); updateSpinBtn(); };
      box.appendChild(b);
    });
  }

  function updateSpinBtn() {
    const b = $('#spinBtn');
    const p = state.players.find(x => x.id === selected);
    b.disabled = busy || !p || hasSpun(p.id);
    b.textContent = busy ? '…' : (!p ? 'GIRA!' : hasSpun(p.id) ? 'GIRI FINITI' : 'GIRA, ' + p.name.toUpperCase() + '!' +
      (state.spinsPerDay > 1 ? ' (' + (spinsToday(p.id) + 1) + '/' + state.spinsPerDay + ')' : ''));
  }

  function renderStorico() {
    const box = $('#storicoList');
    box.innerHTML = '';
    state.players.forEach(p => {
      const list = state.assignments.filter(a => a.playerId === p.id).sort((x, y) => x.day - y.day);
      const fatte = list.filter(a => a.done).length;
      const g = document.createElement('div');
      g.className = 'group';
      g.innerHTML = '<h3><span>' + esc(p.emoji) + ' ' + esc(p.name) + '</span><small>' + fatte + '/' + list.length + ' fatte</small></h3>';
      if (!list.length) g.insertAdjacentHTML('beforeend', '<p class="empty">Nessuna missione ancora.</p>');
      list.forEach(a => {
        const m = mission(a.missionId);
        const sub = 'Giorno ' + a.day + (a.complice ? ' · 🎯 ' + esc(player(a.complice).name) : '') + (a.rifiutata ? ' · rifiutata' : '');
        g.insertAdjacentHTML('beforeend',
          '<div class="item' + (a.rifiutata ? ' refused' : '') + '" data-id="' + a.id + '">' +
          '<div class="em">' + m.emoji + '</div>' +
          '<div class="tx" data-open="1"><div class="nm">' + esc(m.nome) + '</div><div class="sub">' + sub + '</div></div>' +
          '<div class="act">' +
          (a.rifiutata ? '' : '<label><input type="checkbox" data-done="1"' + (a.done ? ' checked' : '') + '> Fatta</label>') +
          '<button class="linkbtn" data-undo="1">Annulla</button></div></div>');
      });
      box.appendChild(g);
    });
  }

  $('#storicoList').addEventListener('click', e => {
    const item = e.target.closest('.item');
    if (!item) return;
    const a = state.assignments.find(x => x.id === item.dataset.id);
    if (!a) return;
    if (e.target.dataset.undo) {
      if (confirm('Annullare questa missione? Potrà rigirare e la missione tornerà disponibile.')) {
        state.assignments = state.assignments.filter(x => x.id !== a.id);
        save(); renderAll();
      }
    } else if (e.target.dataset.done) {
      a.done = e.target.checked; save(); renderStorico();
    } else if (e.target.closest('[data-open]')) {
      showCard(a, false);
    }
  });

  function renderMissioni() {
    const q = $('#search').value.trim().toLowerCase();
    const used = new Set(state.assignments.map(a => a.missionId));
    const list = MISSIONS.filter(m => !q || (m.nome + ' ' + m.testo).toLowerCase().includes(q));
    $('#missioniCount').textContent = list.length + ' missioni · ' + used.size + ' già estratte';
    $('#missioniList').innerHTML = list.map(m =>
      '<div class="mission' + (used.has(m.id) ? ' used' : '') + '"><div class="em">' + m.emoji + '</div><div>' +
      '<div class="nm">' + esc(m.nome) + ' ' + (m.complice ? '🎯' : '') + ' <span class="lvdot">' + LV[m.livello].slice(0, 2) + '</span></div>' +
      '<div class="tx">' + esc(m.testo) + '</div></div></div>').join('');
  }
  $('#search').addEventListener('input', renderMissioni);

  function renderAltro() {
    $('#dayBig').textContent = state.day;
    $('#spinsBig').textContent = state.spinsPerDay;
    $('#rule1').innerHTML = state.spinsPerDay === 1
      ? 'Ognuno gira la ruota <b>una volta al giorno</b>.'
      : 'Ognuno gira la ruota <b>' + state.spinsPerDay + ' volte al giorno</b>.';
    const box = $('#playerEdit');
    box.innerHTML = '';
    state.players.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = '<span style="font-size:1.5rem">' + esc(p.emoji) + '</span>';
      const inp = document.createElement('input');
      inp.className = 'input'; inp.value = p.name; inp.maxLength = 20; inp.setAttribute('aria-label', 'Nome giocatore ' + (i + 1));
      inp.onchange = () => {
        const v = inp.value.trim();
        if (v) { p.name = v; save(); renderAll(); } else inp.value = p.name;
      };
      row.appendChild(inp);
      box.appendChild(row);
    });
  }

  function renderAll() {
    $('#dayBadge').textContent = 'Giorno ' + state.day;
    renderPlayers(); updateSpinBtn(); renderStorico(); renderMissioni(); renderAltro();
  }

  /* ---------------- giorno ---------------- */
  $('#dayMinus').onclick = () => { if (state.day > 1) { state.day--; save(); renderAll(); } };
  $('#dayPlus').onclick = () => { if (state.day < 9) { state.day++; save(); renderAll(); } };

  $('#spinsMinus').onclick = () => { if (state.spinsPerDay > 1) { state.spinsPerDay--; save(); renderAll(); } };
  $('#spinsPlus').onclick = () => { if (state.spinsPerDay < 5) { state.spinsPerDay++; save(); renderAll(); } };

  /* ---------------- esporta / importa ---------------- */
  const enc = s => { const b = new TextEncoder().encode(s); let bin = ''; b.forEach(c => { bin += String.fromCharCode(c); }); return btoa(bin); };
  const dec = s => { const bin = atob(s); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); };

  function importText(t) {
    t = t.trim();
    let obj = null;
    try { obj = JSON.parse(t); } catch (e) { try { obj = JSON.parse(dec(t)); } catch (e2) { obj = null; } }
    if (!valid(obj)) return false;
    state = norm(obj); save(); renderAll();
    return true;
  }

  $('#copyBtn').onclick = () => {
    const code = enc(JSON.stringify(state));
    const done = () => toast('Codice copiato! Incollalo dove vuoi salvarlo.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => fallbackCopy(code, done));
    else fallbackCopy(code, done);
  };
  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { toast('Copia non riuscita: usa "Scarica file"'); }
    ta.remove();
  }
  $('#downloadBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'paris-roulette-giorno' + state.day + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  $('#importBtn').onclick = () => {
    if (!$('#importText').value.trim()) return toast('Incolla prima il codice');
    if (!confirm('Importare sostituisce la partita attuale. Continuare?')) return;
    if (importText($('#importText').value)) { $('#importText').value = ''; toast('Partita importata ✅'); }
    else toast('Codice non valido');
  };
  $('#importFile').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { $('#importText').value = String(r.result); toast('File caricato: premi Importa'); };
    r.readAsText(f);
    e.target.value = '';
  };
  $('#resetBtn').onclick = () => {
    if (confirm('Azzerare TUTTO (missioni estratte e storico)? Esporta prima se vuoi un backup.')) {
      state = fresh(); selected = null; save(); renderAll();
    }
  };

  /* ---------------- navigazione ---------------- */
  document.querySelectorAll('.tab').forEach(t => {
    t.onclick = () => {
      document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
      document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + t.dataset.view));
      window.scrollTo(0, 0);
    };
  });
  $('#spinBtn').onclick = spin;

  /* ---------------- toast e coriandoli ---------------- */
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('#confetti');
    const ctx = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    const cols = ['#e63946', '#f6b93b', '#fbf3e1', '#3a86ff', '#06d6a0', '#ef476f'];
    const ps = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 15, vy: -Math.random() * 14 - 4,
      s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: cols[rnd(cols.length)]
    }));
    let t = 0;
    (function frame() {
      ctx.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.35; p.vx *= 0.99; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        ctx.restore();
      });
      if (++t < 150) requestAnimationFrame(frame); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  renderAll();
})();
