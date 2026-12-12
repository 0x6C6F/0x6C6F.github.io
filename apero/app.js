'use strict';
const $ = (s) => document.querySelector(s);
const minute = 60000,
  hour = minute * 60,
  day = 24 * hour;
const now = () => Date.now();
const clock = (t) => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
const date = (t, opts = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Date(t).toLocaleDateString('de-CH', opts);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const ico = (i, n = 20) =>
  '<svg width="' +
  n +
  '" height="' +
  n +
  '" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
  icons[i] +
  '</svg>';
const btn = (a, html, cls = '', label = '') =>
  '<button type="button" data-act="' +
  a +
  '" class="' +
  cls +
  '"' +
  (label ? ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' : '') +
  '>' +
  html +
  '</button>';
const portrait = (n, size = 36, status = false) =>
  `<span class="face" style="--size:${size}px;background-position:${((n % 4) * 100) / 3}% ${Math.floor(n / 4) * 50}%" aria-hidden="true">${status ? '<i></i>' : ''}</span>`;
const roleLabels = ['Gastgeber', 'Snacks', 'Getränke'],
  roleDetails = ['', 'Chips & Knabbereien', 'Bier & alkoholfrei'];
const ids = ['home', 'people', 'stats'],
  navNames = ['Übersicht', 'Nachbarn', 'Statistik'];
const dlg = $('dialog'),
  storageKey = 'apero.quartier.v1';
let page = 0,
  view = 0,
  period = 30,
  draft,
  toastTimer,
  saveError = false;
function makeGroup(name, sample = false) {
  const g = { name, people: [], roles: [null, null, null], events: [], news: [], unread: false };
  if (sample) {
    const second = name === 'Seefeld';
    const names = second
      ? ['Yuki', 'Eva', 'Noah', 'Julia']
      : ['Lena', 'Marco', 'Sophie', 'Lukas', 'Amélie', 'Ruth', 'Peter'];
    const pics = second ? [8, 9, 10, 11] : [0, 1, 2, 3, 5, 6, 7];
    const places = [
      'Garten',
      'Dachterrasse',
      'Balkon',
      'Innenhof',
      'Wintergarten',
      'Veranda',
      'Gartensitzplatz',
    ];
    const base = Math.floor(now() / (15 * minute)) * 15 * minute;
    g.people = names.map((name, i) => ({
      name,
      pic: pics[i],
      id: i + 1,
      place: places[i],
      ...(i < (second ? 2 : 4)
        ? { start: base - [40, 15, 30, 0][i] * minute, end: base + [150, 105, 210, 135][i] * minute }
        : {}),
    }));
    g.demo = true;
    g.roles = [1, 2, second ? null : 3];
    for (const [i, d] of [
      2, 5, 6, 10, 12, 14, 18, 21, 25, 27, 31, 35, 38, 42, 46, 50, 54, 60, 64, 69, 75, 80, 84, 88,
    ].entries()) {
      if (second && i % 2 === 1) continue;
      const t = new Date(now() - day * d);
      t.setHours(17 + (i % 3), i % 2 ? 30 : 0, 0, 0);
      g.events.push({
        t: +t,
        host: names[[1, 0, 3, 0, 2, 1, 0, 2, 1, 3, 2][i % 11]],
        count: Math.min(names.length + 1, [5, 4, 6, 3, 5, 7, 4][i % 7]),
      });
    }
    g.news = g.people
      .filter((p) => p.end)
      .sort((a, b) => b.start - a.start)
      .map((p) => ({
        pic: p.pic,
        text: p.name + ' ist bis ' + clock(p.end) + ' Uhr bereit.',
        t: p.start,
      }));
    g.unread = true;
  }
  return g;
}
const initial = () => ({
  me: { name: 'Nico', pic: 4, id: 0, place: 'Terrasse' },
  groups: [makeGroup('Wipkingen', true), makeGroup('Seefeld', true)],
  index: 0,
});
function load() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || initial();
  } catch {
    return initial();
  }
}
let db = load(),
  g = db.groups[db.index];
const people = () => [...g.people, { ...db.me, ...g.self }];
const find = (id) => people().find((p) => p.id === id);
const ready = () => people().filter((p) => p.end > now());
const active = (p) => p?.end > now();
const label = (p) => (p?.id === 0 ? 'Du' : esc(p?.name));
const eta = (p) =>
  p.arrival > now()
    ? 'In ' + Math.ceil((p.arrival - now()) / minute) + ' Min. da'
    : 'Bis ' + clock(p.end) + ' Uhr';
function logNews(text, pic = null) {
  g.news.unshift({ text, pic, t: now() });
  g.news.length = Math.min(40, g.news.length);
  g.unread = true;
}
function save() {
  try {
    const json = JSON.stringify(db);
    if (localStorage.getItem(storageKey) !== json) localStorage.setItem(storageKey, json);
    saveError = false;
  } catch {
    saveError = true;
  }
}
function clean() {
  for (const p of people()) {
    if (p.end && !active(p)) {
      const target = p.id === 0 ? g.self : g.people.find((x) => x.id === p.id);
      target.end = null;
      logNews(p.name + ' ist nicht mehr dabei.', p.pic);
    }
  }
  g.roles = g.roles.map((id) => (active(find(id)) ? id : null));
  if (g.party && !ready().length) g.party = null;
  if (g.party && g.roles[0] === null) {
    const replacement = ready()[0];
    g.roles[0] = replacement.id;
    if (g.events[0]?.t === g.party.t) g.events[0].host = replacement.name;
    logNews(replacement.name + ' übernimmt als Gastgeber.', replacement.pic);
  }
}
function toast(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').classList.add('on');
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3300);
}
function celebrate() {
  spritzScene.cheers();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    confetti({
      particleCount: 92,
      spread: 78,
      startVelocity: 42,
      origin: { y: 0.62 },
      colors: ['#fa562e', '#f3b643', '#459d89', '#a89cf1'],
      disableForReducedMotion: true,
    });
}
function render() {
  clean();
  save();
  $('main').classList.remove('refresh');
  $('header').innerHTML = `<div class="wrap bar">
 ${btn('nav:0', '<img src="assets/mark.svg" alt="">Apéro', 'brand', 'Apéro – Startseite')}
 <nav>${navNames.map((name, i) => btn('nav:' + i, ico(['House', 'Users', 'ChartColumn'][i], 19) + name, page === i ? 'current' : '')).join('')}</nav>
 <div class="account">${btn('region', ico('MapPin', 18) + '<span>' + esc(g.name) + '</span>' + ico('ChevronDown', 15), 'region', g.name + ' – Region wechseln')}
 ${btn('news', ico('Bell', 22) + (g.unread ? '<i></i>' : ''), 'bell', 'Benachrichtigungen')}
 ${btn('person:0', portrait(db.me.pic, 40), 'profile', 'Mein Profil – ' + db.me.name)}</div></div>`;
  $('main').innerHTML = [overview, neighbours, stats][page]();
  spritzScene.mount($('.hero'));
  $('nav .current').setAttribute('aria-current', 'page');
  document
    .querySelectorAll('.segments button')
    .forEach((b) => b.setAttribute('aria-pressed', b.classList.contains('selected')));
  $('footer').innerHTML =
    `<div>${btn('info', ico('Info', 15) + (saveError ? 'Speichern nicht verfügbar' : 'Lokale Demo'), 'footlink')}<span>·</span>${btn('reset', 'Demo zurücksetzen', 'footlink')}</div>${btn('licenses', 'Bild- & Lizenzhinweise', 'footlink')}`;
}
function overview() {
  const ps = ready(),
    me = active(find(0)),
    host = find(g.roles[0]);
  return `<section class="hero"><div class="heroText">
 <div class="date">${ico('Sun', 20)}${date(now())}</div>
 <h1>${g.party ? 'Apéro <em>läuft!</em>' : me ? 'Du bist <em>dabei!</em>' : 'Lust auf <em>Apéro?</em>'}</h1>
 <div class="summary">${
   g.party
     ? btn(
         'person:' + host.id,
         portrait(host.pic, 36) +
           '<b>Bei ' +
           esc(host.name) +
           '</b>' +
           (host.place ? ' · ' + esc(host.place) : ''),
         'hostLink',
       )
     : `<div class="stack">${ps
         .slice(0, 5)
         .map((p) => portrait(p.pic, 38))
         .join(
           '',
         )}</div><span>${ps.length ? '<b>' + ps.length + ' von ' + people().length + '</b> Nachbarn bereit' : 'Wer macht den Anfang?'}</span>`
 }</div>
 <div class="actions">${btn('join:0', (me ? ico('Check', 22) : '<span class="clink"></span>') + (me ? 'Bis ' + clock(find(0).end) + ' dabei' : 'Ich bin dabei!') + (me ? ico('ChevronDown', 16) : ''), 'primary')}
 ${g.party ? btn('end', ico('CircleStop', 19) + 'Beenden', 'secondary') : btn('flash', ico('Zap', 19) + 'Blitz-Apéro', 'secondary')}</div>
 </div></section>
 <div class="columns">${timeline(ps)}${assignments()}</div>`;
}
function timeline(ps) {
  const t = now(),
    start = t - hour,
    span = 5 * hour;
  const x = (v) => Math.max(0, Math.min(100, (100 * (v - start)) / span));
  let first = new Date(start);
  first.setMinutes(0, 0, 0);
  let ticks = '';
  for (let tt = +first + hour; tt <= start + span; tt += hour) {
    if (x(tt) > 94 || x(tt) < 4 || Math.abs(x(tt) - 20) < 11) continue;
    ticks += `<div class="tick hideSmall" style="left:${x(tt)}%"><span>${clock(tt)}</span></div>`;
  }
  for (const m of [90, 180]) {
    ticks += `<div class="tick compact" style="left:${20 + m / 3}%"><span>${clock(t + m * minute)}</span></div>`;
  }
  const rows = ps
    .map((p, i) => {
      const a = x(p.start),
        b = x(p.end);
      const travelling = p.arrival > t;
      const name = p.id === 0 ? 'Du' : p.name;
      const accessible = view
        ? ''
        : name +
          ' bis ' +
          clock(p.end) +
          ' · seit ' +
          clock(p.start) +
          (travelling ? ' · Ankunft um ' + clock(p.arrival) : '');
      return btn(
        'person:' + p.id,
        `<span class="who">${portrait(p.pic, 38, true)}<strong>${label(p)}</strong></span>
   ${
     view
       ? `<span class="listtime">${p.arrival > t ? ico('Footprints', 17) + ' In ' + Math.ceil((p.arrival - t) / minute) + ' Min. da · ' : ''}${clock(p.start)} – ${clock(p.end)}</span>${ico('ChevronRight', 17)}`
       : `<span class="track"><span class="strip s${i % 5}" style="left:${a}%;width:${b - a}%">${travelling ? '<i style="width:' + Math.min(100, ((x(p.arrival) - a) / (b - a)) * 100) + '%"></i>' : ''}</span></span><span class="until">bis ${clock(p.end)}</span>`
   }`,
        'chartrow',
        accessible,
      );
    })
    .join('');
  return `<section class="panel time"><div class="heading"><h2>Wer ist bereit? <small>${ps.length}</small></h2>
 <div class="segments">${btn('view:0', ico('ChartNoAxesGantt', 19), view ? '' : 'selected', 'Zeitleiste')}${btn('view:1', ico('List', 19), view ? 'selected' : '', 'Liste')}</div></div>
 ${
   ps.length
     ? `<div class="chart ${view ? 'aslist' : ''}">${view ? '' : `<div class="axis">${ticks}<div class="tick live" style="left:20%"><span>Jetzt</span></div></div>`}${rows}</div>`
     : '<div class="empty">' +
       ico('Sunset', 40) +
       'Noch keine Zusagen. Melde dich an oder füge Nachbarn hinzu.</div>'
 }
 ${!view && ps.some((p) => p.arrival > t) ? '<div class="legend"><i></i> Unterwegs bis zur Ankunft</div>' : ''}
 <div class="timeFoot">${btn('nav:1', 'Alle Nachbarn ' + ico('ArrowRight', 17), 'link')}${btn(
   'nav:1',
   '<span class="stack">' +
     people()
       .filter((p) => !active(p))
       .slice(0, 4)
       .map((p) => portrait(p.pic, 30))
       .join('') +
     '</span>',
   'other',
   'Weitere Nachbarn ansehen',
 )}</div></section>`;
}
function assignments() {
  return `<section class="panel jobs"><div class="heading"><h2>Wer bringt was?</h2></div><div class="joblist">${g.roles
    .map((id, i) => {
      const p = find(id);
      return btn(
        'role:' + i,
        `<span class="art art${i}"></span><strong>${roleLabels[i]}</strong><span class="assignee">${p ? portrait(p.pic, 31) + '<span>' + label(p) + '</span>' : 'Offen'}${ico('ChevronDown', 16)}</span>`,
        'role',
      );
    })
    .join(
      '',
    )}</div>${btn('dice', ico('Dices', 21) + (g.roles.some((r) => r !== null) ? 'Neu auslosen' : 'Rollen auslosen'), 'shuffle')}</section>`;
}
function neighbours() {
  return `<div class="pageTitle"><div><div class="date">${ico('MapPin', 18)}${esc(g.name)}</div><h1>Nachbarn <em>(${people().length})</em></h1></div>${btn('new', ico('UserPlus') + 'Nachbar hinzufügen', 'primary')}</div>
 <div class="cards">${people()
   .map(
     (p) => `<article class="panel neighbour">
 ${btn('person:' + p.id, portrait(p.pic, 58) + '<div><h2>' + esc(p.name) + (p.id === 0 ? ' (du)' : '') + '</h2><span>' + esc(p.place || 'Kein Standort') + '</span></div>' + ico('Pencil', 17), 'identity')}
 ${btn('join:' + p.id, '<i class="dot"></i>' + (active(p) ? eta(p) : 'Nicht bereit') + ico('ChevronDown', 16), 'availability ' + (active(p) ? 'yes' : ''))}
 </article>`,
   )
   .join('')}</div>`;
}
function stats() {
  const events = g.events.filter((e) => e.t >= now() - period * day),
    n = events.length,
    week = Array(7).fill(0),
    hosts = new Map();
  events.forEach((e) => {
    week[(new Date(e.t).getDay() + 6) % 7]++;
    hosts.set(e.host, 1 + (hosts.get(e.host) || 0));
  });
  const top = [...hosts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<div class="pageTitle"><div><div class="date">${ico('MapPin', 18)}${esc(g.name)}</div><h1>Apéro<em>-Statistik</em></h1></div><div class="segments periods">${[7, 30, 90].map((x) => btn('period:' + x, x + ' Tage', x === period ? 'selected' : '')).join('')}</div></div>
 ${
   n
     ? `<div class="metrics">${[
         [n, 'Apéros'],
         [
           Number((events.reduce((s, e) => s + e.count, 0) / n).toFixed(1)).toLocaleString('de-CH'),
           'Personen im Schnitt',
         ],
         [hosts.size, 'Gastgeber'],
       ]
         .map(
           ([v, l], i) =>
             '<div class="panel metric"><span class="art art' +
             i +
             '"></span><div><h2>' +
             v +
             '</h2>' +
             l +
             '</div></div>',
         )
         .join('')}</div>
 <div class="columns stats"><section class="panel"><h2>Beliebte Wochentage</h2><div class="week">${week.map((c, i) => `<div><b>${c}</b><i class="s${i % 5}" style="height:${3 + (110 * c) / Math.max(...week)}px"></i>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][i]}</div>`).join('')}</div></section>
 <section class="panel"><h2>Wer lädt ein?</h2><div class="ranking">${top.map(([name, c], i) => `<div><b>${esc(name)}</b><div><i class="s${i}" style="width:${(100 * c) / top[0][1]}%"></i></div>${c}×</div>`).join('')}</div></section></div>
 <section class="panel history"><h2>Letzte Apéros</h2>${events
   .slice(0, 8)
   .map(
     (e) =>
       `<div><span>${date(e.t, { day: '2-digit', month: '2-digit' })} · ${clock(e.t)}</span> <b>Bei ${esc(e.host)}</b><span>${ico('Users', 16)} ${e.count}</span></div>`,
   )
   .join('')}</section>`
     : '<div class="panel empty">' +
       ico('ChartColumn', 42) +
       'Noch keine Apéros in diesem Zeitraum.</div>'
 }`;
}
function modal(title, body, sub = '') {
  dlg.innerHTML =
    btn('close', ico('X'), 'close', 'Schliessen') +
    '<h2 id="dlgTitle">' +
    title +
    '</h2>' +
    (sub ? '<p>' + sub + '</p>' : '') +
    body;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function done(text, party = false) {
  dlg.close();
  render();
  if (text) toast(text);
  if (party) celebrate();
}
const full = (a, s, icon = '') => btn(a, (icon ? ico(icon) : '') + s, 'primary wide');
function confirmDialog(title, sub, a, ok) {
  modal(title, full(a, ok) + btn('close', 'Abbrechen', 'plain wide'), sub);
}
function join(id) {
  const p = find(id);
  if (!p) return;
  const isMe = id === 0;
  const title = isMe ? 'Wie lange bist du dabei?' : 'Wie lange ist ' + esc(p.name) + ' dabei?';
  const durations = [1, 2, 3, 4]
    .map((h) => btn('duration:' + h, '<b>' + h + '</b>' + (h === 1 ? 'Stunde' : 'Stunden'), 'option'))
    .join('');
  const arrivals = [0, 5, 10, 15, 30]
    .map((m) => btn('arrival:' + m, m ? m + ' Min.' : 'Jetzt', 'arrival'))
    .join('');
  draft = { id, h: 2, m: 0 };
  modal(
    title,
    `<div class="durations">${durations}</div><h3>${isMe ? 'Wann bist du da?' : 'Ankunft'}</h3><div class="arrivals">${arrivals}</div><p id="summary"></p>
 ${full('confirmJoin', active(p) ? 'Zeit aktualisieren' : isMe ? 'Ich bin dabei!' : 'Zusagen', 'Check')}
 ${active(p) ? btn('leave:' + id, isMe ? 'Abmelden' : 'Zusage zurücknehmen', 'plain red wide') : ''}`,
    active(p)
      ? 'Aktuell bis ' + clock(p.end) + ' Uhr angemeldet.'
      : 'Nach Ablauf der Zeit endet die Zusage automatisch.',
  );
  updateTime();
}
function updateTime() {
  for (const b of dlg.querySelectorAll('.option,.arrival')) {
    const picked = b.dataset.act === 'duration:' + draft.h || b.dataset.act === 'arrival:' + draft.m;
    b.classList.toggle('picked', picked);
    b.setAttribute('aria-pressed', picked);
  }
  $('#summary').textContent =
    'Ankunft um ' +
    clock(now() + draft.m * minute) +
    ' · Bereit bis ' +
    clock(now() + draft.h * hour) +
    ' Uhr';
}
function setTime(id, h, m) {
  const p = find(id);
  if (!p) return;
  const v = { start: now(), end: h ? now() + h * hour : null, arrival: now() + m * minute };
  if (id === 0) g.self = v;
  else
    Object.assign(
      g.people.find((p) => p.id === id),
      v,
    );
  logNews(p.name + (h ? ' ist bis ' + clock(v.end) + ' Uhr bereit.' : ' hat sich abgemeldet.'), p.pic);
  if (g.party && h) g.party.count = Math.max(g.party.count, ready().length);
  if (g.party && g.events[0]?.t === g.party.t) g.events[0].count = g.party.count;
}
function editPerson(id) {
  const p =
    id === -1
      ? { name: '', place: '', pic: people().reduce((n, p) => (p.pic === n ? n + 1 : n), 8) % 12 }
      : find(id);
  if (!p) return;
  draft = { id, pic: p.pic };
  modal(
    id < 0 ? 'Nachbar hinzufügen' : id === 0 ? 'Mein Profil' : 'Profil bearbeiten',
    `<form id="edit"><label>Vorname<input required name="nickname" maxlength="26" value="${esc(p.name)}" placeholder="Vorname" autocomplete="off" pattern=".*\\S.*"></label>
 <label>Treffpunkt <span>(optional)</span><input name="place" value="${esc(p.place)}" maxlength="60" placeholder="z. B. Garten oder Terrasse"></label>
 <h3>Profilbild</h3><div class="portraitGrid">${Array.from({ length: 12 }, (_, i) => btn('pic:' + i, portrait(i, 44), i === p.pic ? 'chosen' : '', 'Profilbild ' + (i + 1))).join('')}</div>
 <button class="primary wide">${id < 0 ? 'Hinzufügen' : 'Speichern'}</button></form>
 ${id >= 0 ? btn('join:' + id, active(p) ? 'Zusage ändern oder abmelden' : 'Für den Apéro anmelden', 'plain wide') : ''}
 ${id > 0 ? btn('delete:' + id, 'Aus dem Quartier entfernen', 'plain red wide') : ''}`,
    id === 0
      ? 'Dein Profil gilt für alle Regionen auf diesem Gerät.'
      : 'Diese Angaben bleiben in der lokalen Demo.',
  );
}
function regions() {
  modal(
    'Deine Regionen',
    `<div class="choices">${db.groups.map((s, i) => `<div class="choiceRow">${btn('switch:' + i, ico('MapPin') + '<span>' + esc(s.name) + '</span>' + (i === db.index ? ico('Check') : ''), 'choice')}${s.demo ? '' : btn('removeGroup:' + i, ico('Trash2', 17), 'plain red', 'Region löschen')}</div>`).join('')}</div>
 <form id="regionForm"><label>Neue Region<input name="region" placeholder="Name der Region" maxlength="32" required pattern=".*\\S.*"></label><button class="primary wide">Region erstellen</button></form>`,
    'Jede Region hat ihre eigene Nachbarschaft und Statistik.',
  );
}
function assign(i) {
  const ps = ready();
  modal(
    roleLabels[i] + ' auswählen',
    `<div class="choices">${ps.map((p) => btn('select:' + i + ':' + p.id, portrait(p.pic) + '<span>' + label(p) + (i === 0 && p.place ? ' · ' + esc(p.place) : '') + '</span>' + (p.id === g.roles[i] ? ico('Check') : ''), 'choice')).join('')}
 ${i === 0 && g.party ? '' : btn('select:' + i + ':-1', ico('Minus') + 'Offen lassen', 'choice')}</div>${ps.length ? '' : full('join:0', 'Ich bin dabei!')}`,
    ps.length
      ? i === 0
        ? 'Wo findet der Apéro statt?'
        : roleDetails[i]
      : 'Es ist noch niemand bereit.',
  );
}
function draw() {
  const ps = ready();
  if (!ps.length) {
    modal(
      'Noch niemand bereit',
      full('join:0', 'Ich bin dabei!'),
      'Zum Auslosen braucht es mindestens eine Zusage.',
    );
    return;
  }
  for (let i = ps.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ps[i], ps[j]] = [ps[j], ps[i]];
  }
  draft = { roles: roleLabels.map((_, i) => ps[i % ps.length].id) };
  if (ps.length > 1 && draft.roles.every((v, i) => g.roles[i] === v))
    draft.roles = [draft.roles[1], draft.roles[0], ps.length > 2 ? draft.roles[2] : draft.roles[1]];
  modal(
    'Das Los entscheidet!',
    `<div class="draw">${draft.roles.map((id, i) => `<div class="role"><span class="art art${i}"></span><strong>${roleLabels[i]}</strong><span class="assignee">${portrait(find(id).pic, 32)}<span>${label(find(id))}</span></span></div>`).join('')}</div>${full('accept', 'Übernehmen', 'Check')}${btn('dice', ico('Dices', 18) + 'Noch einmal würfeln', 'plain wide')}`,
    ps.length < 3
      ? 'In kleinen Runden übernimmt eine Person mehrere Aufgaben.'
      : 'Die Rollen werden unter allen Bereiten verteilt.',
  );
}
function setRoles(roles) {
  g.roles = roles;
  if (g.party && roles[0] != null && g.events[0]?.t === g.party.t)
    g.events[0].host = find(roles[0]).name;
  logNews(
    'Rollen aktualisiert. ' +
      roles.map((id, i) => roleLabels[i] + ': ' + (find(id)?.name || 'offen')).join(' · '),
  );
}
function action(value) {
  const [a, num, extra] = value.split(':'),
    i = Number(num);
  switch (a) {
    case 'nav':
      page = i;
      dlg.close();
      render();
      scrollTo(0, 0);
      break;
    case 'view':
      view = i;
      render();
      break;
    case 'period':
      period = i;
      render();
      break;
    case 'close':
      dlg.close();
      break;
    case 'join':
      join(i);
      break;
    case 'duration':
      draft.h = i;
      updateTime();
      break;
    case 'arrival':
      draft.m = i;
      updateTime();
      break;
    case 'confirmJoin':
      setTime(draft.id, draft.h, draft.m);
      done('Zusage bis ' + clock(find(draft.id).end) + ' Uhr gespeichert', draft.id === 0);
      break;
    case 'leave':
      setTime(i, 0, 0);
      done('Zusage zurückgenommen');
      break;
    case 'person':
      editPerson(i);
      break;
    case 'new':
      editPerson(-1);
      break;
    case 'pic':
      draft.pic = i;
      dlg
        .querySelectorAll('.portraitGrid button')
        .forEach((b, j) => b.classList.toggle('chosen', i === j));
      break;
    case 'delete':
      confirmDialog(
        esc(find(i).name) + ' entfernen?',
        'Damit werden auch die aktuelle Zusage und die zugeteilten Rollen dieser Person entfernt.',
        'deleted:' + i,
        'Entfernen',
      );
      break;
    case 'deleted':
      g.people = g.people.filter((p) => p.id !== i);
      done('Nachbar entfernt');
      break;
    case 'region':
      regions();
      break;
    case 'switch':
      db.index = i;
      g = db.groups[i];
      done();
      break;
    case 'removeGroup':
      confirmDialog(
        'Region löschen?',
        'Die Gruppe „' + esc(db.groups[i].name) + '“ und ihre lokalen Daten werden gelöscht.',
        'removed:' + i,
        'Region löschen',
      );
      break;
    case 'removed':
      db.groups.splice(i, 1);
      db.index = Math.max(db.groups.indexOf(g), 0);
      g = db.groups[db.index];
      done('Region gelöscht');
      break;
    case 'role':
      assign(i);
      break;
    case 'select': {
      const roles = [...g.roles];
      roles[i] = extra === '-1' ? null : Number(extra);
      setRoles(roles);
      done('Rollen aktualisiert');
      break;
    }
    case 'dice':
      draw();
      break;
    case 'accept':
      setRoles(draft.roles);
      done('Rollen übernommen', true);
      break;
    case 'flash':
      confirmDialog(
        'Blitz-Apéro starten?',
        'Der Apéro beginnt sofort bei ' +
          (find(g.roles[0]) ? esc(find(g.roles[0]).name) : 'dir') +
          '. ' +
          (active(find(0)) ? '' : 'Du bist für zwei Stunden dabei. ') +
          'In der Demo wird niemand ausserhalb dieses Browsers benachrichtigt.',
        'start',
        'Jetzt starten',
      );
      break;
    case 'start': {
      if (!active(find(0))) setTime(0, 2, 0);
      if (g.roles[0] === null) g.roles[0] = 0;
      const host = find(g.roles[0]);
      g.party = { t: now(), count: ready().length };
      g.events.unshift({ ...g.party, host: host.name });
      logNews('Blitz-Apéro bei ' + host.name + ' gestartet!', host.pic);
      done('Der Apéro läuft!', true);
      break;
    }
    case 'end':
      confirmDialog(
        'Apéro beenden?',
        'Alle aktuellen Zusagen und Rollen werden aufgehoben. Der Apéro bleibt in der Statistik.',
        'ended',
        'Apéro beenden',
      );
      break;
    case 'ended':
      g.party = null;
      g.people.forEach((p) => (p.end = null));
      g.self = {};
      logNews('Der Apéro ist beendet. Bis zum nächsten Mal!');
      done('Apéro beendet');
      break;
    case 'news':
      g.unread = false;
      save();
      $('.bell i')?.remove();
      modal(
        'Benachrichtigungen',
        '<div class="news">' +
          (g.news.length
            ? g.news
                .map(
                  (n) =>
                    '<div>' +
                    (n.pic === null ? ico('BellRing', 24) : portrait(n.pic)) +
                    '<span>' +
                    esc(n.text) +
                    '<small>' +
                    date(n.t, { day: 'numeric', month: 'long' }) +
                    ' · ' +
                    clock(n.t) +
                    '</small></span></div>',
                )
                .join('')
            : 'Noch keine Aktivitäten.') +
          '</div>',
        'Aktivitäten in ' + esc(g.name) + ' · nur auf diesem Gerät',
      );
      break;
    case 'info':
      modal(
        'Lokale Demo',
        full('close', 'Verstanden'),
        'Alle Personen und die anfänglichen Apéros sind erfunden. Änderungen bleiben in diesem Browser. Unter „Nachbarn“ kannst du für jede Person zu- und absagen. Ein Blitz-Apéro startet eine Runde und zählt für die Statistik. Es werden keine Nachrichten versendet.',
      );
      break;
    case 'licenses':
      modal(
        'Bild- & Lizenzhinweise',
        '<a href="assets/Lizenzen.txt" target="_blank" rel="noopener">Open-Source-Lizenzen anzeigen</a>',
        'Illustrationen und fiktive Porträts wurden mit KI erstellt. Schriften von DM Sans und Fraunces, Symbole von Lucide, Konfetti von canvas-confetti.',
      );
      break;
    case 'reset':
      confirmDialog(
        'Demo zurücksetzen?',
        'Alle Änderungen, selbst erstellten Regionen und Zusagen auf diesem Gerät gehen verloren.',
        'resetAll',
        'Zurücksetzen',
      );
      break;
    case 'resetAll':
      db = initial();
      g = db.groups[0];
      page = view = 0;
      period = 30;
      done('Demo zurückgesetzt');
      break;
  }
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]');
  if (b) action(b.dataset.act);
  else if (ev.target === dlg) {
    const r = dlg.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      dlg.close();
  }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (e.target.id === 'edit') {
    const name = f.get('nickname').trim(),
      place = f.get('place').trim();
    if (!name) return;
    const update = { name, place, pic: draft.pic };
    if (draft.id === -1) g.people.push({ ...update, id: now() });
    else Object.assign(draft.id === 0 ? db.me : g.people.find((p) => p.id === draft.id), update);
    done('Profil gespeichert');
  } else {
    const name = f.get('region').trim();
    if (!name) return;
    if (db.groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
      const input = dlg.querySelector('input');
      input.setCustomValidity('Diese Region gibt es bereits.');
      input.reportValidity();
      input.oninput = () => input.setCustomValidity('');
      return;
    }
    db.groups.push(makeGroup(name));
    db.index = db.groups.length - 1;
    g = db.groups[db.index];
    page = 1;
    done('Region erstellt');
  }
});
function refresh() {
  if (dlg.open) {
    if (g.people.concat([g.self]).some((p) => p?.end && p.end <= now()))
      done('Eine Zusage ist abgelaufen.');
    else if ($('#summary')) updateTime();
  } else if (!document.hidden) {
    const focus = document.activeElement.dataset.act;
    render();
    $('main').classList.add('refresh');
    if (focus) document.querySelector('[data-act="' + focus + '"]')?.focus({ preventScroll: true });
  }
}
window.addEventListener('storage', (e) => {
  if (e.key === storageKey) {
    db = load();
    g = db.groups[db.index];
    dlg.close();
    render();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
setInterval(refresh, 30000);
render();
