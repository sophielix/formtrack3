// ═══════════════════════════════════════════════════════════
// MARCHE JAPONAISE — app.js
// ═══════════════════════════════════════════════════════════

const DB_KEY = 'mj_seances';
let currentPeriod = 'semaine';
let charts = {};

// ── STORAGE ──────────────────────────────────────────────
function loadData() {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || []; }
  catch { return []; }
}
function saveData(d) {
  localStorage.setItem(DB_KEY, JSON.stringify(d));
}
function addSeance(s) {
  const d = loadData(); d.push(s); saveData(d);
}

// ── NAVIGATION ───────────────────────────────────────────
function goTo(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
  document.getElementById('nav-' + name).classList.add('active');
  renderScreen(name);
  // destroy stale charts
  Object.keys(charts).forEach(k => { try { charts[k].destroy(); } catch{} });
  charts = {};
}
function renderScreen(name) {
  if (name === 'home') renderHome();
  else if (name === 'trophees') renderTrophees();
  else if (name === 'stats') renderStats();
  else if (name === 'lieux') renderLieux();
  else if (name === 'progres') renderProgres();
}

// ── MODAL ────────────────────────────────────────────────
function openAddMenu() {
  document.getElementById('modal-add').classList.add('open');
  document.getElementById('form-manual').style.display = 'none';
  document.getElementById('form-import').style.display = 'none';
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('f-date').value = today;
}
function closeModalAdd(e) {
  if (e.target === document.getElementById('modal-add'))
    document.getElementById('modal-add').classList.remove('open');
}
function closeModal() { document.getElementById('modal-add').classList.remove('open'); }
function showFormManual() { document.getElementById('form-manual').style.display = 'block'; document.getElementById('form-import').style.display = 'none'; }
function showImportCSV() { document.getElementById('form-import').style.display = 'block'; document.getElementById('form-manual').style.display = 'none'; }

// ── TOAST ────────────────────────────────────────────────
function showToast(msg, dur = 2500) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), dur);
}

// ── SAVE MANUAL ──────────────────────────────────────────
function saveManual() {
  const dist = parseFloat(document.getElementById('f-dist').value);
  const duree = parseInt(document.getElementById('f-duree').value);
  if (!document.getElementById('f-date').value || !dist || !duree) {
    showToast('⚠️ Date, distance et durée requis'); return;
  }
  const s = {
    id: Date.now(),
    date: document.getElementById('f-date').value,
    lieu: document.getElementById('f-lieu').value || 'Non renseigné',
    distance: dist,
    meteo: document.getElementById('f-meteo').value,
    duree: duree,
    fc: parseInt(document.getElementById('f-fc').value) || null,
    rythme: document.getElementById('f-rythme').value,
    fastest: document.getElementById('f-fastest').value,
    slowest: document.getElementById('f-slowest').value,
    kcal: parseInt(document.getElementById('f-kcal').value) || null,
    comment: document.getElementById('f-comment').value
  };
  addSeance(s);
  closeModal();
  showToast('✅ Séance enregistrée !');
  renderHome();
}

// ── CSV IMPORT ───────────────────────────────────────────
function handleCSV(input) {
  const file = input.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const text = e.target.result;
    const lines = text.trim().split('\n');
    if (lines.length < 2) { showToast('⚠️ CSV vide ou invalide'); return; }
    // detect separator
    const sep = lines[0].includes(';') ? ';' : ',';
    const headers = lines[0].split(sep).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    const existing = loadData();
    let count = 0;
    for (let i = 1; i < lines.length; i++) {
      const row = splitCSVRow(lines[i], sep);
      if (row.length < 2) continue;
      const get = (names) => {
        for (const n of names) {
          const idx = headers.findIndex(h => h.includes(n));
          if (idx !== -1) return (row[idx] || '').trim().replace(/"/g, '');
        }
        return '';
      };
      const s = {
        id: Date.now() + i,
        date: normalizeDate(get(['date'])),
        lieu: get(['lieu', 'place', 'location']) || 'Non renseigné',
        distance: parseFloat(get(['distance', 'dist', 'km']).replace(',', '.')) || 0,
        meteo: get(['météo', 'meteo', 'weather', 'météorologie']),
        duree: parseDuration(get(['durée', 'duree', 'duration', 'temps'])),
        fc: parseInt(get(['fréquence', 'fc', 'cardio', 'bpm', 'heart'])) || null,
        rythme: get(['rythme_moy', 'rythme moyen', 'allure', 'pace']),
        fastest: get(['rapide', 'fast', 'quick', 'plus rapide']),
        slowest: get(['lent', 'slow', 'plus lent']),
        kcal: parseInt(get(['kcal', 'calorie', 'calories'])) || null,
        comment: get(['commentaire', 'comment', 'note'])
      };
      if (s.date && s.distance > 0) { existing.push(s); count++; }
    }
    saveData(existing);
    closeModal();
    showToast(`✅ ${count} séance(s) importée(s)`);
    renderHome();
  };
  reader.readAsText(file);
}

function splitCSVRow(row, sep) {
  const res = []; let cur = ''; let inQ = false;
  for (let c of row) {
    if (c === '"') { inQ = !inQ; }
    else if (c === sep && !inQ) { res.push(cur); cur = ''; }
    else cur += c;
  }
  res.push(cur); return res;
}

function normalizeDate(s) {
  if (!s) return '';
  s = s.trim();
  // DD/MM/YYYY → YYYY-MM-DD
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split('/'); return `${y}-${m}-${d}`;
  }
  // DD-MM-YYYY
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
    const [d, m, y] = s.split('-'); return `${y}-${m}-${d}`;
  }
  return s; // already YYYY-MM-DD or unknown
}

function parseDuration(s) {
  if (!s) return 0;
  s = s.trim();
  if (/^\d+$/.test(s)) return parseInt(s);
  // HH:MM:SS or MM:SS
  const parts = s.split(':');
  if (parts.length === 3) return parseInt(parts[0]) * 60 + parseInt(parts[1]);
  if (parts.length === 2) return parseInt(parts[0]);
  return parseInt(s) || 0;
}

// ── HELPERS ──────────────────────────────────────────────
function fmtDist(km) { return km >= 10 ? km.toFixed(1) : km.toFixed(2); }
function fmtDate(s) {
  if (!s) return '—';
  const d = new Date(s + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
function fmtDateLong(s) {
  if (!s) return '—';
  const d = new Date(s + 'T00:00:00');
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
function getMonth(s) { return s ? s.substring(0, 7) : ''; }
function getYear(s) { return s ? s.substring(0, 4) : ''; }
function getWeek(s) {
  const d = new Date(s + 'T00:00:00');
  d.setHours(0,0,0,0); d.setDate(d.getDate() + 4 - (d.getDay()||7));
  const y = new Date(d.getFullYear(), 0, 1);
  return d.getFullYear() + '-W' + Math.ceil(((d - y) / 86400000 + 1) / 7);
}
function avg(arr) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0; }
function sum(arr) { return arr.reduce((a,b)=>a+b,0); }

function filterByPeriod(data, period) {
  const now = new Date();
  return data.filter(s => {
    const d = new Date(s.date + 'T00:00:00');
    if (period === 'semaine') {
      const start = new Date(now); start.setDate(now.getDate() - now.getDay() + 1); start.setHours(0,0,0,0);
      return d >= start;
    }
    if (period === 'mois') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (period === 'annee') return d.getFullYear() === now.getFullYear();
    return true;
  });
}

function paceToSec(s) {
  if (!s) return 0;
  s = s.toString().trim().replace(/[''']/g, "'").replace(/[""]/g, '"');
  const m = s.match(/(\d+)'(\d+)[""'']?/);
  if (m) return parseInt(m[1]) * 60 + parseInt(m[2]);
  const m2 = s.match(/(\d+):(\d+)/);
  if (m2) return parseInt(m2[1]) * 60 + parseInt(m2[2]);
  return 0;
}

function secToPace(sec) {
  if (!sec) return '—';
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return `${m}'${s.toString().padStart(2,'0')}''`;
}

// ── HOME ─────────────────────────────────────────────────
function renderHome() {
  const data = loadData();
  const sorted = [...data].sort((a,b) => b.date.localeCompare(a.date));

  if (data.length === 0) {
    document.getElementById('home-subtitle').textContent = 'Commencez à enregistrer vos séances';
    document.getElementById('home-hero').innerHTML = `
      <div class="empty"><div class="empty-icon">🚶‍♀️</div>
      <h3>Aucune séance</h3>
      <p>Appuyez sur <strong>+</strong> pour enregistrer votre première marche japonaise.</p></div>`;
    document.getElementById('home-streak').innerHTML = '';
    document.getElementById('home-tip').innerHTML = renderTip();
    document.getElementById('home-recent').innerHTML = '';
    document.getElementById('home-recent-label').style.display = 'none';
    document.getElementById('home-conseil').innerHTML = renderConseil(data);
    return;
  }

  const totalDist = sum(data.map(s => s.distance));
  const totalSeances = data.length;
  const totalKcal = sum(data.filter(s=>s.kcal).map(s=>s.kcal));
  const thisMonth = filterByPeriod(data, 'mois');
  const thisWeek = filterByPeriod(data, 'semaine');

  document.getElementById('home-subtitle').textContent = `${totalSeances} séance${totalSeances>1?'s':''} · ${fmtDist(totalDist)} km au total`;

  document.getElementById('home-hero').innerHTML = `
    <div class="hero-card">
      <div style="display:flex;align-items:baseline;gap:2px">
        <span class="big-num">${fmtDist(totalDist)}</span>
        <span class="big-unit">km</span>
      </div>
      <div class="big-label">Distance totale parcourue</div>
      <div class="divider"></div>
      <div class="hero-row">
        <div class="hero-stat"><div class="v">${totalSeances}</div><div class="l">Séances</div></div>
        <div class="hero-stat"><div class="v">${thisMonth.length}</div><div class="l">Ce mois</div></div>
        <div class="hero-stat"><div class="v">${thisWeek.length}</div><div class="l">Cette sem.</div></div>
        <div class="hero-stat"><div class="v">${totalKcal > 0 ? Math.round(totalKcal/1000)+'k' : '—'}</div><div class="l">kcal total</div></div>
      </div>
    </div>`;

  // Streak
  const streak = computeStreak(data);
  if (streak > 0) {
    document.getElementById('home-streak').innerHTML = `
      <div class="streak-card">
        <div class="streak-icon">🔥</div>
        <div class="streak-text">
          <h3>${streak} semaine${streak>1?'s':''} consécutive${streak>1?'s':''}</h3>
          <p>Vous avez marché chaque semaine — continuez !</p>
        </div>
      </div>`;
  } else document.getElementById('home-streak').innerHTML = '';

  document.getElementById('home-tip').innerHTML = renderTip();

  // Dernières séances
  const recent = sorted.slice(0, 5);
  document.getElementById('home-recent-label').style.display = 'block';
  document.getElementById('home-recent').innerHTML = recent.map(s => {
    const d = new Date(s.date + 'T00:00:00');
    const day = d.getDate();
    const mon = d.toLocaleDateString('fr-FR', {month:'short'});
    return `<div class="recent-item">
      <div class="recent-date"><div class="day">${day}</div>${mon}</div>
      <div class="recent-info">
        <div class="place">${s.lieu}</div>
        <div class="meta">${s.duree} min · ${s.meteo||''}${s.fc ? ' · ❤️ '+s.fc+' bpm' : ''}</div>
      </div>
      <div class="recent-right">
        <div class="dist">${fmtDist(s.distance)}</div>
        <div class="unit">km</div>
      </div>
    </div>`;
  }).join('');
  document.getElementById('home-conseil').innerHTML = renderConseil(data);
}

function computeStreak(data) {
  if (!data.length) return 0;
  const weeks = new Set(data.map(s => getWeek(s.date)));
  const now = new Date();
  let streak = 0;
  for (let i = 0; i < 52; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i * 7);
    if (weeks.has(getWeek(d.toISOString().split('T')[0]))) streak++;
    else break;
  }
  return streak;
}

const TIPS = [
  { icon: '⏱️', text: 'En marche japonaise, <strong>l\'alternance</strong> est la clé : 3 min rapides, 3 min normales. La régularité des intervalles maximise les bénéfices cardio.' },
  { icon: '👟', text: 'Adoptez une <strong>posture active</strong> : dos droit, regard à l\'horizon, bras en mouvement. Un bon alignement réduit la fatigue sur la durée.' },
  { icon: '💧', text: 'Hydratez-vous <strong>avant</strong> la séance. Pour 30 min de marche japonaise, buvez 200–300 ml d\'eau dans les 30 min précédentes.' },
  { icon: '📐', text: 'La marche rapide doit vous essouffler légèrement, <strong>sans vous empêcher de parler</strong>. C\'est la zone cible pour optimiser votre endurance.' },
  { icon: '🌡️', text: 'Échauffez-vous 3–4 min à allure normale avant de démarrer les intervalles. Vos muscles et articulations vous remercieront !' },
  { icon: '🧘', text: 'Profitez de la marche lente pour <strong>récupérer activement</strong> : respirez profondément, relâchez les épaules, contrôlez votre foulée.' },
];

function renderTip() {
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  return `<div class="tip-card"><div class="tip-icon">${tip.icon}</div><div class="tip-text"><p>${tip.text}</p></div></div>`;
}

const CONSEILS = [
  { title: 'Le saviez-vous ?', text: 'La marche japonaise (ou "walking japonais") a été popularisée par les travaux du professeur Hiroshi Nose de l\'Université de Shinshu. 5 mois de pratique régulière améliorent significativement la capacité aérobie.' },
  { title: 'Fréquence idéale', text: '3 à 4 séances par semaine suffisent pour observer des bénéfices mesurables sur la tension artérielle, la condition physique et le sommeil.' },
  { title: 'Rythme cible', text: 'Lors des phases rapides, visez 60–70 % de votre fréquence cardiaque maximale (220 − votre âge). En phase lente, descendez sous les 50 %.' },
];

function renderConseil(data) {
  const c = CONSEILS[data.length % CONSEILS.length];
  return `<div class="conseil-card"><h4>💡 ${c.title}</h4><p>${c.text}</p></div>`;
}

// ── STATS ────────────────────────────────────────────────
function setPeriod(p) {
  currentPeriod = p;
  document.querySelectorAll('.period-tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  Object.keys(charts).forEach(k => { try { charts[k].destroy(); } catch{} });
  charts = {};
  renderStats();
}

function renderStats() {
  const all = loadData();
  const data = filterByPeriod(all, currentPeriod);
  const el = document.getElementById('stats-content');

  if (all.length === 0) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📊</div><h3>Aucune donnée</h3><p>Enregistrez vos premières séances pour voir vos statistiques.</p></div>`;
    return;
  }

  if (data.length === 0) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📅</div><h3>Aucune séance</h3><p>Aucune donnée pour cette période.</p></div>`;
    return;
  }

  const sorted = [...data].sort((a,b) => a.date.localeCompare(b.date));
  const totalDist = sum(data.map(s => s.distance));
  const totalMin = sum(data.map(s => s.duree));
  const avgDist = avg(data.map(s => s.distance));
  const avgFC = data.filter(s=>s.fc).length ? Math.round(avg(data.filter(s=>s.fc).map(s=>s.fc))) : null;
  const totalKcal = sum(data.filter(s=>s.kcal).map(s=>s.kcal));
  const avgPaceSec = data.filter(s=>paceToSec(s.rythme)).length ?
    avg(data.filter(s=>paceToSec(s.rythme)).map(s=>paceToSec(s.rythme))) : 0;

  const best = [...data].sort((a,b)=>b.distance-a.distance)[0];
  const fastest = data.filter(s=>paceToSec(s.rythme)>0).sort((a,b)=>paceToSec(a.rythme)-paceToSec(b.rythme))[0];

  el.innerHTML = `
    <div class="stat-grid">
      <div class="stat-box accent"><div class="val" style="color:var(--accent)">${fmtDist(totalDist)}</div><div class="lbl">km total</div></div>
      <div class="stat-box"><div class="val">${data.length}</div><div class="lbl">Séances</div></div>
      <div class="stat-box green"><div class="val" style="color:var(--accent3)">${Math.floor(totalMin/60)}h${totalMin%60<10?'0':''}${totalMin%60}</div><div class="lbl">Temps total</div></div>
      <div class="stat-box"><div class="val">${fmtDist(avgDist)}</div><div class="lbl">Dist. moyenne</div></div>
      <div class="stat-box blue"><div class="val" style="color:var(--accent4)">${avgFC || '—'}</div><div class="lbl">FC moy. (bpm)</div></div>
      <div class="stat-box"><div class="val">${totalKcal > 0 ? totalKcal.toLocaleString('fr-FR') : '—'}</div><div class="lbl">kcal total</div></div>
    </div>

    <div class="stat-grid">
      <div class="stat-box"><div class="val" style="font-size:16px">${avgPaceSec ? secToPace(Math.round(avgPaceSec)) : '—'}</div><div class="lbl">Rythme moyen</div></div>
      <div class="stat-box"><div class="val" style="font-size:18px">${best ? fmtDist(best.distance)+' km' : '—'}</div><div class="lbl">Meilleure distance</div><div class="sub">${best ? fmtDate(best.date) : ''}</div></div>
    </div>

    <div class="card">
      <div class="card-title">Distance par séance</div>
      <div class="chart-wrap"><canvas id="chart-dist"></canvas></div>
    </div>

    ${renderHeatmap(all)}

    <div class="card">
      <div class="card-title">Fréquence cardiaque moyenne</div>
      <div class="chart-wrap"><canvas id="chart-fc"></canvas></div>
    </div>

    ${renderMeteoStats(data)}
    ${renderFunnyStats(all)}
  `;

  // Chart distance
  setTimeout(() => {
    const labels = sorted.map(s => fmtDate(s.date));
    const dists = sorted.map(s => s.distance);
    const ctx1 = document.getElementById('chart-dist');
    if (ctx1) charts['dist'] = new Chart(ctx1, {
      type: 'bar',
      data: { labels, datasets: [{ data: dists, backgroundColor: 'rgba(232,98,58,0.7)', borderRadius: 6, borderSkipped: false }] },
      options: chartOpts('km', 'rgba(232,98,58,1)')
    });

    // Chart FC
    const fcData = sorted.filter(s => s.fc);
    const ctx2 = document.getElementById('chart-fc');
    if (ctx2 && fcData.length) charts['fc'] = new Chart(ctx2, {
      type: 'line',
      data: {
        labels: fcData.map(s => fmtDate(s.date)),
        datasets: [{ data: fcData.map(s=>s.fc), borderColor: 'rgba(122,179,224,0.9)', backgroundColor: 'rgba(122,179,224,0.1)', pointBackgroundColor: 'rgba(122,179,224,1)', tension: 0.4, fill: true, pointRadius: 4 }]
      },
      options: chartOpts('bpm', 'rgba(122,179,224,1)')
    });
  }, 50);
}

function chartOpts(unit, color) {
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: {
      callbacks: { label: ctx => ` ${ctx.parsed.y} ${unit}` },
      backgroundColor: '#1a1d27', borderColor: '#2e3347', borderWidth: 1,
      titleColor: '#f0ede8', bodyColor: '#9fa3b0'
    }},
    scales: {
      x: { grid: { color: 'rgba(46,51,71,0.5)' }, ticks: { color: '#5a5f70', font: { size: 11 }, maxRotation: 45 } },
      y: { grid: { color: 'rgba(46,51,71,0.5)' }, ticks: { color: '#5a5f70', font: { size: 11 } } }
    }
  };
}

function renderHeatmap(data) {
  const countByDate = {};
  data.forEach(s => { countByDate[s.date] = (countByDate[s.date]||0) + 1; });
  const today = new Date(); today.setHours(0,0,0,0);
  const start = new Date(today); start.setDate(today.getDate() - 83); // 12 weeks
  const days = ['L','M','M','J','V','S','D'];
  let cells = '<div class="heatmap-days">' + days.map(d=>`<div class="heatmap-day">${d}</div>`).join('') + '</div><div class="heatmap">';
  for (let i = 0; i < 84; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = d.toISOString().split('T')[0];
    const c = countByDate[key] || 0;
    const cls = c === 0 ? '' : c === 1 ? 'h1' : c === 2 ? 'h2' : c === 3 ? 'h3' : 'h4';
    cells += `<div class="heatmap-cell ${cls}" title="${key}: ${c} séance${c>1?'s':''}"></div>`;
  }
  cells += '</div>';
  return `<div class="card"><div class="card-title">Activité — 12 dernières semaines</div>${cells}</div>`;
}

function renderMeteoStats(data) {
  const mc = {};
  data.forEach(s => { if (s.meteo) mc[s.meteo] = (mc[s.meteo]||0)+1; });
  const entries = Object.entries(mc).sort((a,b)=>b[1]-a[1]);
  if (!entries.length) return '';
  return `<div class="card"><div class="card-title">Météo des séances</div>
    ${entries.map(([m,c]) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">
      <span style="font-size:15px">${m}</span>
      <div style="display:flex;align-items:center;gap:8px">
        <div style="height:6px;width:${Math.round(c/data.length*100)}px;background:var(--accent);border-radius:3px;max-width:120px"></div>
        <span style="font-size:13px;color:var(--text2)">${c}</span>
      </div>
    </div>`).join('')}
  </div>`;
}

function renderFunnyStats(data) {
  if (data.length < 3) return '';
  const totalDist = sum(data.map(s => s.distance));
  const totalMin = sum(data.map(s => s.duree));
  const totalKcal = sum(data.filter(s=>s.kcal).map(s=>s.kcal));

  const funs = [
    { icon: '🗼', text: `Avec <strong>${fmtDist(totalDist)} km</strong> parcourus, vous pourriez faire <strong>${(totalDist / 0.324).toFixed(0)} fois</strong> le tour de la Tour Eiffel (324 m).` },
    { icon: '☕', text: `Vos séances ont brûlé environ <strong>${totalKcal > 0 ? totalKcal.toLocaleString('fr-FR') : '~'+ data.length*170} kcal</strong> — soit <strong>${Math.round((totalKcal||data.length*170) / 65)}</strong> expressos.` },
    { icon: '🎵', text: `En <strong>${Math.floor(totalMin/60)}h${totalMin%60<10?'0':''}${totalMin%60}</strong> de marche, vous avez pu écouter <strong>${Math.round(totalMin/4)}</strong> morceaux de 4 minutes.` },
    { icon: '🚂', text: `${fmtDist(totalDist)} km à pied = <strong>${Math.round(totalDist/5)} trajets</strong> d'un bout à l'autre du métro parisien (ligne 13 : ~25 km).` },
  ];

  return `<div class="card">
    <div class="card-title">Stats insolites</div>
    ${funs.filter((_,i)=>i<3).map(f=>`
      <div class="fun-stat" style="background:none;border:none;padding:10px 0;border-bottom:1px solid var(--border)">
        <span class="fun-icon">${f.icon}</span>
        <div class="fun-text"><p>${f.text}</p></div>
      </div>`).join('')}
  </div>`;
}

// ── TROPHÉES ─────────────────────────────────────────────
const TROPHEES = [
  // DÉBUTS
  { id:1, emoji:'👣', name:'Premier pas', cond:'1ère séance enregistrée', tier:'bronze', check: d=>d.length>=1 },
  { id:2, emoji:'🚶', name:'Apprenti marcheur', cond:'5 séances au total', tier:'bronze', check: d=>d.length>=5 },
  { id:3, emoji:'🎒', name:'En route !', cond:'10 séances', tier:'bronze', check: d=>d.length>=10 },
  { id:4, emoji:'🏅', name:'Régulier', cond:'25 séances', tier:'silver', check: d=>d.length>=25 },
  { id:5, emoji:'🏆', name:'Assidu', cond:'50 séances', tier:'gold', check: d=>d.length>=50 },
  { id:6, emoji:'💎', name:'Centenaire', cond:'100 séances', tier:'gold', check: d=>d.length>=100 },
  { id:7, emoji:'👑', name:'Maître marcheur', cond:'200 séances', tier:'gold', check: d=>d.length>=200 },
  { id:8, emoji:'🌟', name:'Légendaire', cond:'365 séances', tier:'gold', check: d=>d.length>=365 },

  // DISTANCE
  { id:10, emoji:'📍', name:'1 km franchi', cond:'1 km en une séance', tier:'bronze', check: d=>d.some(s=>s.distance>=1) },
  { id:11, emoji:'🛤️', name:'3 km d\'un trait', cond:'3 km en une séance', tier:'bronze', check: d=>d.some(s=>s.distance>=3) },
  { id:12, emoji:'🚩', name:'5 km !', cond:'5 km en une séance', tier:'silver', check: d=>d.some(s=>s.distance>=5) },
  { id:13, emoji:'🎯', name:'8 km', cond:'8 km en une séance', tier:'silver', check: d=>d.some(s=>s.distance>=8) },
  { id:14, emoji:'🌉', name:'10 km', cond:'10 km en une séance', tier:'gold', check: d=>d.some(s=>s.distance>=10) },
  { id:15, emoji:'🏔️', name:'Marathon mou', cond:'20 km en une séance', tier:'gold', check: d=>d.some(s=>s.distance>=20) },
  { id:16, emoji:'🌍', name:'10 km au total', cond:'10 km cumulés', tier:'bronze', check: d=>sum(d.map(s=>s.distance))>=10 },
  { id:17, emoji:'🌍', name:'50 km cumulés', cond:'50 km au total', tier:'bronze', check: d=>sum(d.map(s=>s.distance))>=50 },
  { id:18, emoji:'🌏', name:'100 km !', cond:'100 km cumulés', tier:'silver', check: d=>sum(d.map(s=>s.distance))>=100 },
  { id:19, emoji:'🌐', name:'250 km', cond:'250 km cumulés', tier:'silver', check: d=>sum(d.map(s=>s.distance))>=250 },
  { id:20, emoji:'🚀', name:'500 km', cond:'500 km cumulés', tier:'gold', check: d=>sum(d.map(s=>s.distance))>=500 },
  { id:21, emoji:'🛸', name:'1 000 km', cond:'1000 km cumulés', tier:'gold', check: d=>sum(d.map(s=>s.distance))>=1000 },
  { id:22, emoji:'⭐', name:'Tokyo à Kyoto', cond:'500 km (distance Tokyo–Kyoto)', tier:'gold', check: d=>sum(d.map(s=>s.distance))>=450 },
  { id:23, emoji:'🌸', name:'Tour du Japon', cond:'3 000 km cumulés', tier:'gold', check: d=>sum(d.map(s=>s.distance))>=3000 },

  // DURÉE
  { id:30, emoji:'⏱️', name:'Demi-heure', cond:'30 min en une séance', tier:'bronze', check: d=>d.some(s=>s.duree>=30) },
  { id:31, emoji:'🕐', name:'Une heure pile', cond:'60 min en une séance', tier:'silver', check: d=>d.some(s=>s.duree>=60) },
  { id:32, emoji:'⏳', name:'Endurant', cond:'90 min en une séance', tier:'gold', check: d=>d.some(s=>s.duree>=90) },
  { id:33, emoji:'🕰️', name:'10 h de marche', cond:'600 min cumulées (10h)', tier:'bronze', check: d=>sum(d.map(s=>s.duree))>=600 },
  { id:34, emoji:'⌚', name:'24 h cumulées', cond:'1440 min cumulées', tier:'silver', check: d=>sum(d.map(s=>s.duree))>=1440 },
  { id:35, emoji:'🎖️', name:'100 h de marche', cond:'6000 min cumulées', tier:'gold', check: d=>sum(d.map(s=>s.duree))>=6000 },

  // RÉGULARITÉ
  { id:40, emoji:'📅', name:'7 jours d\'affilée', cond:'7 séances en 7 jours', tier:'silver', check: d=>checkConsecutiveDays(d,7) },
  { id:41, emoji:'🗓️', name:'2 semaines', cond:'14 séances en 14 jours', tier:'silver', check: d=>checkConsecutiveDays(d,14) },
  { id:42, emoji:'📆', name:'Un mois de folie', cond:'30 séances en 30 jours', tier:'gold', check: d=>checkConsecutiveDays(d,30) },
  { id:43, emoji:'🌙', name:'3x cette semaine', cond:'3 séances dans la même semaine', tier:'bronze', check: d=>checkWeekCount(d,3) },
  { id:44, emoji:'⭐', name:'5x cette semaine', cond:'5 séances dans la même semaine', tier:'silver', check: d=>checkWeekCount(d,5) },
  { id:45, emoji:'💥', name:'Marche du mois', cond:'12 séances dans le même mois', tier:'silver', check: d=>checkMonthCount(d,12) },
  { id:46, emoji:'🏁', name:'Mois parfait', cond:'20 séances dans le même mois', tier:'gold', check: d=>checkMonthCount(d,20) },
  { id:47, emoji:'🔥', name:'Routine établie', cond:'4 semaines consécutives avec séance', tier:'bronze', check: d=>computeStreak(d)>=4 },
  { id:48, emoji:'🌊', name:'Dans le flux', cond:'8 semaines consécutives', tier:'silver', check: d=>computeStreak(d)>=8 },
  { id:49, emoji:'🏯', name:'Discipline japonaise', cond:'26 semaines consécutives (6 mois)', tier:'gold', check: d=>computeStreak(d)>=26 },

  // CALORIES
  { id:50, emoji:'🍙', name:'100 kcal', cond:'100 kcal en une séance', tier:'bronze', check: d=>d.some(s=>s.kcal>=100) },
  { id:51, emoji:'🍱', name:'200 kcal', cond:'200 kcal en une séance', tier:'bronze', check: d=>d.some(s=>s.kcal>=200) },
  { id:52, emoji:'🔥', name:'300 kcal', cond:'300 kcal en une séance', tier:'silver', check: d=>d.some(s=>s.kcal>=300) },
  { id:53, emoji:'🍣', name:'1 000 kcal total', cond:'1000 kcal cumulées', tier:'bronze', check: d=>sum(d.filter(s=>s.kcal).map(s=>s.kcal))>=1000 },
  { id:54, emoji:'🎆', name:'5 000 kcal', cond:'5000 kcal cumulées', tier:'silver', check: d=>sum(d.filter(s=>s.kcal).map(s=>s.kcal))>=5000 },
  { id:55, emoji:'💪', name:'10 000 kcal', cond:'10000 kcal cumulées', tier:'gold', check: d=>sum(d.filter(s=>s.kcal).map(s=>s.kcal))>=10000 },

  // FRÉQUENCE CARDIAQUE
  { id:60, emoji:'❤️', name:'Cœur actif', cond:'FC > 100 bpm lors d\'une séance', tier:'bronze', check: d=>d.some(s=>s.fc&&s.fc>100) },
  { id:61, emoji:'💓', name:'Zone cardio', cond:'FC > 120 bpm lors d\'une séance', tier:'bronze', check: d=>d.some(s=>s.fc&&s.fc>120) },
  { id:62, emoji:'💗', name:'Effort intense', cond:'FC > 140 bpm lors d\'une séance', tier:'silver', check: d=>d.some(s=>s.fc&&s.fc>140) },
  { id:63, emoji:'🫀', name:'Données cardio', cond:'10 séances avec FC renseignée', tier:'bronze', check: d=>d.filter(s=>s.fc).length>=10 },
  { id:64, emoji:'📉', name:'Cœur entraîné', cond:'FC moy. < 100 bpm sur 5 séances', tier:'silver', check: d=>{ const fcs=d.filter(s=>s.fc).slice(-5); return fcs.length>=5 && avg(fcs.map(s=>s.fc))<100; } },

  // RYTHME
  { id:70, emoji:'🐢', name:'Premier rythme', cond:'Rythme renseigné sur une séance', tier:'bronze', check: d=>d.some(s=>s.rythme&&paceToSec(s.rythme)>0) },
  { id:71, emoji:'🐇', name:'Sous les 10 min/km', cond:'Rythme moyen < 10\'00\'\'', tier:'bronze', check: d=>d.some(s=>paceToSec(s.rythme)>0&&paceToSec(s.rythme)<600) },
  { id:72, emoji:'⚡', name:'Sous les 9 min/km', cond:'Rythme moyen < 9\'00\'\'', tier:'silver', check: d=>d.some(s=>paceToSec(s.rythme)>0&&paceToSec(s.rythme)<540) },
  { id:73, emoji:'🚀', name:'Sous les 8 min/km', cond:'Rythme moyen < 8\'00\'\'', tier:'gold', check: d=>d.some(s=>paceToSec(s.rythme)>0&&paceToSec(s.rythme)<480) },
  { id:74, emoji:'🔱', name:'Intervalle sub-7', cond:'Intervalle rapide < 7\'00\'\'/km', tier:'gold', check: d=>d.some(s=>paceToSec(s.fastest)>0&&paceToSec(s.fastest)<420) },
  { id:75, emoji:'📈', name:'Progression rythme', cond:'Rythme moyen amélioré sur 10 séances', tier:'silver', check: d=>checkPaceImprovement(d,10) },

  // LIEUX
  { id:80, emoji:'📌', name:'Explorateur', cond:'2 lieux différents', tier:'bronze', check: d=>new Set(d.map(s=>s.lieu)).size>=2 },
  { id:81, emoji:'🗺️', name:'Découvreur', cond:'5 lieux différents', tier:'bronze', check: d=>new Set(d.map(s=>s.lieu)).size>=5 },
  { id:82, emoji:'🌍', name:'Grand voyageur', cond:'10 lieux différents', tier:'silver', check: d=>new Set(d.map(s=>s.lieu)).size>=10 },
  { id:83, emoji:'🧭', name:'Globe-marcheur', cond:'20 lieux différents', tier:'gold', check: d=>new Set(d.map(s=>s.lieu)).size>=20 },
  { id:84, emoji:'🏠', name:'Terrain de prédilection', cond:'10 séances au même endroit', tier:'silver', check: d=>checkSamePlace(d,10) },
  { id:85, emoji:'👑', name:'Lieu favori', cond:'25 séances au même endroit', tier:'gold', check: d=>checkSamePlace(d,25) },

  // MÉTÉO
  { id:90, emoji:'☀️', name:'Enfant du soleil', cond:'10 séances par beau temps', tier:'bronze', check: d=>d.filter(s=>s.meteo&&s.meteo.includes('Ensoleillé')).length>=10 },
  { id:91, emoji:'🌧️', name:'Intrépide', cond:'Une séance sous la pluie', tier:'bronze', check: d=>d.some(s=>s.meteo&&s.meteo.includes('Pluie')) },
  { id:92, emoji:'❄️', name:'Courageux(se)', cond:'Une séance sous la neige', tier:'silver', check: d=>d.some(s=>s.meteo&&s.meteo.includes('Neige')) },
  { id:93, emoji:'🌬️', name:'Inébranlable', cond:'5 séances par vent', tier:'bronze', check: d=>d.filter(s=>s.meteo&&s.meteo.includes('Venteux')).length>=5 },
  { id:94, emoji:'🌈', name:'Toutes conditions', cond:'Marché avec 4 météos différentes', tier:'silver', check: d=>new Set(d.filter(s=>s.meteo).map(s=>s.meteo)).size>=4 },
  { id:95, emoji:'🌦️', name:'Marcheur tout-terrain', cond:'Marché avec 5 météos différentes', tier:'gold', check: d=>new Set(d.filter(s=>s.meteo).map(s=>s.meteo)).size>=5 },

  // SAISONNIERS & SPÉCIAUX
  { id:100, emoji:'🌸', name:'Hanami', cond:'Séance en avril', tier:'bronze', check: d=>d.some(s=>new Date(s.date+'T00:00:00').getMonth()===3) },
  { id:101, emoji:'🍁', name:'Momiji', cond:'Séance en novembre', tier:'bronze', check: d=>d.some(s=>new Date(s.date+'T00:00:00').getMonth()===10) },
  { id:102, emoji:'☃️', name:'Marche hivernale', cond:'Séance en décembre ou janvier', tier:'bronze', check: d=>d.some(s=>[0,11].includes(new Date(s.date+'T00:00:00').getMonth())) },
  { id:103, emoji:'🌞', name:'Marche estivale', cond:'Séance en juillet ou août', tier:'bronze', check: d=>d.some(s=>[6,7].includes(new Date(s.date+'T00:00:00').getMonth())) },
  { id:104, emoji:'🎍', name:'Nouvel An actif', cond:'Séance le 1er janvier', tier:'silver', check: d=>d.some(s=>s.date.endsWith('-01-01')) },
  { id:105, emoji:'🎄', name:'Marche de Noël', cond:'Séance le 25 décembre', tier:'silver', check: d=>d.some(s=>s.date.endsWith('-12-25')) },
  { id:106, emoji:'🌅', name:'Matin de marche', cond:'Commentaire mentionnant "matin" ou "tôt"', tier:'bronze', check: d=>d.some(s=>s.comment&&/(matin|tôt|aube|lever)/i.test(s.comment)) },
  { id:107, emoji:'🌃', name:'Marche nocturne', cond:'Commentaire mentionnant "soir" ou "nuit"', tier:'bronze', check: d=>d.some(s=>s.comment&&/(soir|nuit|crépuscule)/i.test(s.comment)) },

  // COMMENTAIRES & DONNÉES
  { id:110, emoji:'📝', name:'Bon élève', cond:'10 séances avec commentaire', tier:'bronze', check: d=>d.filter(s=>s.comment&&s.comment.trim()).length>=10 },
  { id:111, emoji:'📓', name:'Journal assidu', cond:'25 séances commentées', tier:'silver', check: d=>d.filter(s=>s.comment&&s.comment.trim()).length>=25 },
  { id:112, emoji:'📊', name:'Data lover', cond:'10 séances avec toutes les données', tier:'silver', check: d=>d.filter(s=>s.fc&&s.kcal&&s.rythme).length>=10 },
  { id:113, emoji:'📥', name:'Import maîtrisé', cond:'Importer un fichier CSV', tier:'bronze', check: d=>d.length>=2 }, // proxy

  // VOLUME HEBDO / MENSUEL
  { id:120, emoji:'📐', name:'50 km ce mois', cond:'50 km dans un même mois', tier:'silver', check: d=>checkMonthDist(d,50) },
  { id:121, emoji:'📏', name:'100 km ce mois', cond:'100 km dans un même mois', tier:'gold', check: d=>checkMonthDist(d,100) },
  { id:122, emoji:'🔬', name:'20 km cette semaine', cond:'20 km dans une même semaine', tier:'silver', check: d=>checkWeekDist(d,20) },
  { id:123, emoji:'🧬', name:'40 km cette semaine', cond:'40 km dans une même semaine', tier:'gold', check: d=>checkWeekDist(d,40) },
  { id:124, emoji:'🎗️', name:'200 km en un an', cond:'200 km dans la même année', tier:'silver', check: d=>checkYearDist(d,200) },
  { id:125, emoji:'🎖️', name:'500 km en un an', cond:'500 km dans la même année', tier:'gold', check: d=>checkYearDist(d,500) },

  // JAPONAIS & THÉMATIQUES
  { id:130, emoji:'🗾', name:'Esprit japonais', cond:'Renseigner le lieu "Japon" ou "japonais"', tier:'bronze', check: d=>d.some(s=>/(japon|japan|tokyo|kyoto|osaka)/i.test(s.lieu)) },
  { id:131, emoji:'⛩️', name:'Wa — harmonie', cond:'30 séances complétées', tier:'silver', check: d=>d.length>=30 },
  { id:132, emoji:'🍵', name:'Ma — espace & temps', cond:'Durée moyenne > 28 min sur 10 séances', tier:'silver', check: d=>{const l=d.slice(-10);return l.length>=10&&avg(l.map(s=>s.duree))>28;} },
  { id:133, emoji:'🎋', name:'Mushin — esprit vide', cond:'50 km en 1 mois', tier:'silver', check: d=>checkMonthDist(d,50) },
  { id:134, emoji:'🥋', name:'Kata — la forme', cond:'Rythme moyen stable (±30 sec) sur 5 séances', tier:'silver', check: d=>checkPaceConsistency(d,5,30) },
  { id:135, emoji:'🌺', name:'Ikigai — raison d\'être', cond:'100 séances franchies', tier:'gold', check: d=>d.length>=100 },
  { id:136, emoji:'⚡', name:'Kiai — énergie', cond:'5 séances avec FC > 130 bpm', tier:'silver', check: d=>d.filter(s=>s.fc&&s.fc>130).length>=5 },
  { id:137, emoji:'🏯', name:'Shogun', cond:'365 km cumulés', tier:'gold', check: d=>sum(d.map(s=>s.distance))>=365 },
  { id:138, emoji:'🌙', name:'Tsuki — la lune', cond:'Séance dans chacun des 12 mois', tier:'gold', check: d=>new Set(d.map(s=>new Date(s.date+'T00:00:00').getMonth())).size===12 },
  { id:139, emoji:'☀️', name:'Taiyō — le soleil', cond:'Séance tous les jours d\'une semaine', tier:'gold', check: d=>checkFullWeek(d) },

  // PROGRESSION
  { id:140, emoji:'📈', name:'En progression', cond:'Distance moyenne en hausse sur 2 mois', tier:'silver', check: d=>checkDistImprovement(d) },
  { id:141, emoji:'🎓', name:'Expert en intervalles', cond:'20 séances avec intervalles renseignés', tier:'silver', check: d=>d.filter(s=>s.fastest&&s.slowest).length>=20 },
  { id:142, emoji:'🏋️', name:'Intensité maximale', cond:'Écart intervalle rapide/lent > 3 min', tier:'silver', check: d=>d.some(s=>{ const f=paceToSec(s.fastest),sl=paceToSec(s.slowest); return f>0&&sl>0&&(sl-f)>=180; }) },
  { id:143, emoji:'🎯', name:'Précision', cond:'Distance de 3.0 km exactement', tier:'bronze', check: d=>d.some(s=>Math.abs(s.distance-3.0)<0.05) },
  { id:144, emoji:'💯', name:'Perfection', cond:'30 min exactement, 3 séances', tier:'silver', check: d=>d.filter(s=>s.duree===30).length>=3 },
  { id:145, emoji:'🔄', name:'Routine matinale', cond:'5 séances le même jour de la semaine', tier:'bronze', check: d=>checkSameDayOfWeek(d,5) },
  { id:146, emoji:'📣', name:'Ambassadrice', cond:'50 séances enregistrées', tier:'silver', check: d=>d.length>=50 },
  { id:147, emoji:'🌟', name:'Ultime régularité', cond:'52 semaines consécutives', tier:'gold', check: d=>computeStreak(d)>=52 },
  { id:148, emoji:'🏅', name:'All-star', cond:'20 trophées débloqués', tier:'gold', check: (d,unlocked)=>unlocked>=20 },
  { id:149, emoji:'👸', name:'Championne de marche', cond:'500 séances', tier:'gold', check: d=>d.length>=500 },
  { id:150, emoji:'🌈', name:'Légende vivante', cond:'50 trophées débloqués', tier:'gold', check: (d,unlocked)=>unlocked>=50 },
];

// Check helpers
function checkConsecutiveDays(data, n) {
  const dates = new Set(data.map(s => s.date));
  const sorted = [...dates].sort();
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i-1]+'T00:00:00');
    const cur = new Date(sorted[i]+'T00:00:00');
    const diff = (cur - prev) / 86400000;
    if (diff === 1) { streak++; if (streak >= n) return true; }
    else streak = 1;
  }
  return false;
}
function checkWeekCount(data, n) {
  const wc = {};
  data.forEach(s => { const w = getWeek(s.date); wc[w] = (wc[w]||0)+1; });
  return Object.values(wc).some(c => c >= n);
}
function checkMonthCount(data, n) {
  const mc = {};
  data.forEach(s => { const m = getMonth(s.date); mc[m] = (mc[m]||0)+1; });
  return Object.values(mc).some(c => c >= n);
}
function checkSamePlace(data, n) {
  const pc = {};
  data.forEach(s => { pc[s.lieu] = (pc[s.lieu]||0)+1; });
  return Object.values(pc).some(c => c >= n);
}
function checkMonthDist(data, km) {
  const md = {};
  data.forEach(s => { const m = getMonth(s.date); md[m] = (md[m]||0)+s.distance; });
  return Object.values(md).some(v => v >= km);
}
function checkWeekDist(data, km) {
  const wd = {};
  data.forEach(s => { const w = getWeek(s.date); wd[w] = (wd[w]||0)+s.distance; });
  return Object.values(wd).some(v => v >= km);
}
function checkYearDist(data, km) {
  const yd = {};
  data.forEach(s => { const y = getYear(s.date); yd[y] = (yd[y]||0)+s.distance; });
  return Object.values(yd).some(v => v >= km);
}
function checkPaceImprovement(data, n) {
  const paced = data.filter(s=>paceToSec(s.rythme)>0);
  if (paced.length < n) return false;
  const first5 = avg(paced.slice(0,5).map(s=>paceToSec(s.rythme)));
  const last5 = avg(paced.slice(-5).map(s=>paceToSec(s.rythme)));
  return last5 < first5 - 10;
}
function checkPaceConsistency(data, n, maxDelta) {
  const paced = data.filter(s=>paceToSec(s.rythme)>0).slice(-n);
  if (paced.length < n) return false;
  const paces = paced.map(s=>paceToSec(s.rythme));
  const mn = Math.min(...paces), mx = Math.max(...paces);
  return (mx - mn) <= maxDelta;
}
function checkFullWeek(data) {
  const dateSet = new Set(data.map(s=>s.date));
  for (const date of dateSet) {
    const d = new Date(date+'T00:00:00');
    const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay()+6)%7));
    let full = true;
    for (let i=0;i<7;i++) {
      const dd = new Date(mon); dd.setDate(mon.getDate()+i);
      if (!dateSet.has(dd.toISOString().split('T')[0])) { full=false; break; }
    }
    if (full) return true;
  }
  return false;
}
function checkDistImprovement(data) {
  const now = new Date();
  const m1 = filterByMonth(data, now.getFullYear(), now.getMonth());
  const m2 = filterByMonth(data, now.getFullYear(), now.getMonth()-1);
  if (!m1.length || !m2.length) return false;
  return avg(m1.map(s=>s.distance)) > avg(m2.map(s=>s.distance));
}
function checkSameDayOfWeek(data, n) {
  const dc = {};
  data.forEach(s => { const day = new Date(s.date+'T00:00:00').getDay(); dc[day]=(dc[day]||0)+1; });
  return Object.values(dc).some(c=>c>=n);
}
function filterByMonth(data, year, month) {
  return data.filter(s => { const d=new Date(s.date+'T00:00:00'); return d.getFullYear()===year && d.getMonth()===month; });
}

function renderTrophees() {
  const data = loadData();
  let unlocked = 0;
  const results = TROPHEES.map(t => {
    const ok = t.check(data, unlocked);
    if (ok) unlocked++;
    return { ...t, ok };
  });
  // recompute with final unlocked count for meta-trophies
  const final = TROPHEES.map(t => ({ ...t, ok: t.check(data, unlocked) }));
  const totalUnlocked = final.filter(t=>t.ok).length;

  document.getElementById('trophy-intro-wrap').innerHTML = `
    <div class="trophy-intro">
      <div class="trophy-count-big">${totalUnlocked}</div>
      <div class="trophy-intro-text">
        <h3>Trophées débloqués</h3>
        <p>sur 150 disponibles</p>
      </div>
    </div>`;
  document.getElementById('trophy-pct').textContent = `${totalUnlocked} / 150`;
  document.getElementById('trophy-bar-fill').style.width = `${(totalUnlocked/150*100).toFixed(1)}%`;

  const sections = [
    { title: '🏃 Débuts & séances', ids: [1,2,3,4,5,6,7,8] },
    { title: '📏 Distance', ids: [10,11,12,13,14,15,16,17,18,19,20,21,22,23] },
    { title: '⏱️ Durée & effort', ids: [30,31,32,33,34,35] },
    { title: '📅 Régularité', ids: [40,41,42,43,44,45,46,47,48,49] },
    { title: '🔥 Calories', ids: [50,51,52,53,54,55] },
    { title: '❤️ Fréquence cardiaque', ids: [60,61,62,63,64] },
    { title: '⚡ Rythme', ids: [70,71,72,73,74,75] },
    { title: '📍 Lieux', ids: [80,81,82,83,84,85] },
    { title: '☀️ Météo', ids: [90,91,92,93,94,95] },
    { title: '🗓️ Saisonniers', ids: [100,101,102,103,104,105,106,107] },
    { title: '📊 Données', ids: [110,111,112,113] },
    { title: '📈 Volume', ids: [120,121,122,123,124,125] },
    { title: '⛩️ Esprit japonais', ids: [130,131,132,133,134,135,136,137,138,139] },
    { title: '🎯 Maîtrise', ids: [140,141,142,143,144,145,146,147,148,149,150] },
  ];

  const byId = Object.fromEntries(final.map(t=>[t.id,t]));
  let html = '';
  sections.forEach(sec => {
    html += `<div class="trophy-section-title">${sec.title}</div><div class="trophy-grid">`;
    sec.ids.forEach(id => {
      const t = byId[id]; if (!t) return;
      const tierClass = t.tier === 'gold' ? 'gold' : t.tier === 'silver' ? 'silver-t' : 'bronze-t';
      html += `<div class="trophy-item ${tierClass} ${t.ok?'unlocked':'locked'}">
        <div class="trophy-emoji">${t.emoji}</div>
        <div class="trophy-name">${t.name}</div>
        <div class="trophy-cond">${t.cond}</div>
      </div>`;
    });
    html += '</div>';
  });
  document.getElementById('trophy-list').innerHTML = html;
}

// ── LIEUX ────────────────────────────────────────────────
function renderLieux() {
  const data = loadData();
  const el = document.getElementById('lieux-content');
  if (!data.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📍</div><h3>Aucun lieu</h3><p>Vos lieux de marche apparaîtront ici.</p></div>`;
    return;
  }
  const lc = {}, ld = {}, lmin = {};
  data.forEach(s => {
    lc[s.lieu] = (lc[s.lieu]||0)+1;
    ld[s.lieu] = (ld[s.lieu]||0)+s.distance;
    lmin[s.lieu] = (lmin[s.lieu]||0)+s.duree;
  });
  const sorted = Object.entries(lc).sort((a,b)=>b[1]-a[1]);
  const rankLabels = ['r1','r2','r3'];
  let html = `<div style="padding:4px 16px 12px;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:var(--text3);font-weight:600;">${sorted.length} lieu${sorted.length>1?'x':''} visité${sorted.length>1?'s':''}</div>`;
  sorted.forEach(([lieu, count], i) => {
    html += `<div class="lieu-item">
      <div class="lieu-rank ${rankLabels[i]||''}">${i+1}</div>
      <div class="lieu-info">
        <h4>${lieu}</h4>
        <p>${fmtDist(ld[lieu])} km · ${Math.floor(lmin[lieu]/60)}h${lmin[lieu]%60<10?'0':''}${lmin[lieu]%60} de marche</p>
      </div>
      <div class="lieu-stats">
        <div class="visits">${count}</div>
        <div class="lbl">séance${count>1?'s':''}</div>
      </div>
    </div>`;
  });
  el.innerHTML = html;
}

// ── PROGRÈS ──────────────────────────────────────────────
function renderProgres() {
  const data = loadData();
  const el = document.getElementById('progres-content');
  if (data.length < 2) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📈</div><h3>Pas encore assez de données</h3><p>Enregistrez au moins 2 séances pour visualiser votre progression.</p></div>`;
    return;
  }
  const sorted = [...data].sort((a,b)=>a.date.localeCompare(b.date));

  // Monthly aggregates
  const monthly = {};
  sorted.forEach(s => {
    const m = getMonth(s.date);
    if (!monthly[m]) monthly[m] = { dist:0, count:0, fc:[], pace:[], kcal:0 };
    monthly[m].dist += s.distance;
    monthly[m].count++;
    if (s.fc) monthly[m].fc.push(s.fc);
    if (paceToSec(s.rythme)) monthly[m].pace.push(paceToSec(s.rythme));
    if (s.kcal) monthly[m].kcal += s.kcal;
  });
  const months = Object.keys(monthly).sort();

  // Best records
  const bestDist = [...sorted].sort((a,b)=>b.distance-a.distance)[0];
  const bestKcal = sorted.filter(s=>s.kcal).sort((a,b)=>b.kcal-a.kcal)[0];
  const fastestPace = sorted.filter(s=>paceToSec(s.rythme)>0).sort((a,b)=>paceToSec(a.rythme)-paceToSec(b.rythme))[0];

  const now = new Date();
  const thisM = filterByPeriod(data,'mois');
  const lastMData = data.filter(s=>{const d=new Date(s.date+'T00:00:00');return d.getMonth()===(now.getMonth()-1+12)%12&&d.getFullYear()===(now.getMonth()===0?now.getFullYear()-1:now.getFullYear());});

  const distChange = lastMData.length ? ((sum(thisM.map(s=>s.distance))-sum(lastMData.map(s=>s.distance)))/sum(lastMData.map(s=>s.distance))*100) : 0;

  el.innerHTML = `
    <div style="padding:0 16px 16px;">
      <div class="card-title" style="padding:0 0 10px;">Records personnels</div>
      <div class="stat-grid">
        <div class="stat-box accent">
          <div class="val" style="font-size:20px;color:var(--accent)">${fmtDist(bestDist.distance)} km</div>
          <div class="lbl">Plus longue séance</div>
          <div class="sub">${fmtDate(bestDist.date)}</div>
        </div>
        <div class="stat-box green">
          <div class="val" style="font-size:20px;color:var(--accent3)">${fastestPace ? secToPace(paceToSec(fastestPace.rythme)) : '—'}</div>
          <div class="lbl">Meilleur rythme</div>
          <div class="sub">${fastestPace ? fmtDate(fastestPace.date) : ''}</div>
        </div>
      </div>
    </div>

    <div class="prog-metric">
      <div class="prog-metric-header">
        <h4>Distance mensuelle (km)</h4>
        ${distChange !== 0 ? `<span class="prog-badge ${distChange>0?'up':'down'}">${distChange>0?'▲':'▼'} ${Math.abs(distChange).toFixed(0)}%</span>` : ''}
      </div>
      <div class="chart-wrap"><canvas id="chart-monthly-dist"></canvas></div>
    </div>

    <div class="prog-metric">
      <div class="prog-metric-header"><h4>Nombre de séances par mois</h4></div>
      <div class="chart-wrap"><canvas id="chart-monthly-count"></canvas></div>
    </div>

    ${data.filter(s=>paceToSec(s.rythme)).length>=3 ? `
    <div class="prog-metric">
      <div class="prog-metric-header"><h4>Évolution du rythme (min/km)</h4></div>
      <div class="chart-wrap"><canvas id="chart-pace"></canvas></div>
    </div>` : ''}

    <div class="card">
      <div class="card-title">Tendances clés</div>
      ${renderTendances(data, sorted)}
    </div>
  `;

  setTimeout(() => {
    const mLabels = months.map(m => { const [y,mo]=m.split('-'); return new Date(y,parseInt(mo)-1).toLocaleDateString('fr-FR',{month:'short',year:'2-digit'}); });

    const ctx1 = document.getElementById('chart-monthly-dist');
    if (ctx1) charts['mdist'] = new Chart(ctx1, {
      type: 'bar',
      data: { labels: mLabels, datasets: [{ data: months.map(m=>+monthly[m].dist.toFixed(2)), backgroundColor:'rgba(232,98,58,0.7)', borderRadius:5 }] },
      options: chartOpts('km','rgba(232,98,58,1)')
    });

    const ctx2 = document.getElementById('chart-monthly-count');
    if (ctx2) charts['mcount'] = new Chart(ctx2, {
      type: 'bar',
      data: { labels: mLabels, datasets: [{ data: months.map(m=>monthly[m].count), backgroundColor:'rgba(110,198,160,0.7)', borderRadius:5 }] },
      options: chartOpts('séances','rgba(110,198,160,1)')
    });

    const pacedSeances = sorted.filter(s=>paceToSec(s.rythme)>0);
    const ctx3 = document.getElementById('chart-pace');
    if (ctx3 && pacedSeances.length>=3) charts['pace'] = new Chart(ctx3, {
      type:'line',
      data:{
        labels: pacedSeances.map(s=>fmtDate(s.date)),
        datasets:[{ data: pacedSeances.map(s=>+(paceToSec(s.rythme)/60).toFixed(2)), borderColor:'rgba(240,160,96,0.9)', backgroundColor:'rgba(240,160,96,0.1)', tension:0.4, fill:true, pointRadius:3 }]
      },
      options: {
        ...chartOpts('min/km','rgba(240,160,96,1)'),
        scales: { x:{grid:{color:'rgba(46,51,71,0.5)'},ticks:{color:'#5a5f70',font:{size:10},maxRotation:45}}, y:{grid:{color:'rgba(46,51,71,0.5)'},ticks:{color:'#5a5f70',font:{size:10},callback:v=>Math.floor(v)+"'"+String(Math.round((v%1)*60)).padStart(2,'0')+'"' },reverse:true } }
      }
    });
  }, 50);
}

function renderTendances(data, sorted) {
  const totalDist = sum(data.map(s=>s.distance));
  const totalSeances = data.length;
  const avgDist = avg(data.map(s=>s.distance));
  const paced = data.filter(s=>paceToSec(s.rythme)>0);
  const items = [
    { icon:'📏', label:'Distance moyenne par séance', val: fmtDist(avgDist)+' km' },
    { icon:'⏱️', label:'Durée moyenne', val: Math.round(avg(data.map(s=>s.duree)))+' min' },
    { icon:'🔥', label:'Kcal par séance', val: data.filter(s=>s.kcal).length ? Math.round(avg(data.filter(s=>s.kcal).map(s=>s.kcal)))+' kcal' : '—' },
    { icon:'❤️', label:'FC moyenne globale', val: data.filter(s=>s.fc).length ? Math.round(avg(data.filter(s=>s.fc).map(s=>s.fc)))+' bpm' : '—' },
    { icon:'🗓️', label:'Jour favori', val: getFavDay(data) },
    { icon:'📍', label:'Lieu le plus fréquenté', val: getFavLieu(data) },
  ];
  return items.map(it=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
    <span style="font-size:13px;color:var(--text2)">${it.icon} ${it.label}</span>
    <span style="font-size:14px;font-weight:600">${it.val}</span>
  </div>`).join('');
}

function getFavDay(data) {
  const dc = {};
  const jours = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
  data.forEach(s => { const d = new Date(s.date+'T00:00:00').getDay(); dc[d]=(dc[d]||0)+1; });
  const max = Object.entries(dc).sort((a,b)=>b[1]-a[1])[0];
  return max ? jours[max[0]] : '—';
}
function getFavLieu(data) {
  const lc = {};
  data.forEach(s => { lc[s.lieu]=(lc[s.lieu]||0)+1; });
  const max = Object.entries(lc).sort((a,b)=>b[1]-a[1])[0];
  return max ? max[0] : '—';
}

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderHome();
});
