{
const COLORS = ['#ff6a4d', '#58b7ff', '#ffc21a', '#ff9ecb', '#57d29b', '#b79bff', '#ff9d3c', '#3fd0d0', '#c3e03a', '#e9c9a0'];
const { store } = Spotify;
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX_CHIPS = 5;

let G = store.get('game');                 // laufendes Spiel (überlebt Neuladen)
let setup = store.get('setup') || { names: ['Spieler 1', 'Spieler 2', 'Spieler 3'], goal: 10, welt: true, de: true, from: 0, chips: true, voice: true };
let screen = 'home', busy = false, playing = false, turned = false, ticket = 0;

const save = () => store.set('game', G);
const online = () => !CONFIG.PREVIEW && Spotify.loggedIn();
const cur = () => G.players[G.turn];
const color = i => COLORS[i % COLORS.length];

/* ---------- Regeln ---------- */
const fits = (line, gap, year) => (gap === 0 || line[gap - 1].year <= year) && (gap === line.length || year <= line[gap].year);
function insert(line, song) { let i = line.findIndex(s => s.year > song.year); line.splice(i < 0 ? line.length : i, 0, song); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pool = s => SONGS.filter(x => s[x.pack] && x.year >= s.from);
function draw() {
  if (!G.deck.length) {                    // Stapel leer: abgelegte Songs neu mischen
    const used = new Set(G.players.flatMap(p => p.line.map(s => s.id)).concat(G.song?.id));
    G.deck = shuffle(pool(G.opt).filter(s => !used.has(s.id)));
  }
  return G.deck.pop() || null;
}
function newGame() {
  const seen = store.get('seen') || [];    // zuletzt gespielte Songs kommen ans Ende
  const age = s => { const i = seen.indexOf(s.id); return i < 0 ? 1e6 : i; };
  const deck = shuffle(pool(setup)).sort((a, b) => age(a) - age(b));   // gezogen wird vom Ende
  G = { opt: { ...setup }, turn: 0, phase: 'turn', deck, song: null, players: setup.names.map(name => ({ name, chips: setup.chips ? 2 : 0, line: [] })) };
  G.players.forEach(p => insert(p.line, draw()));
  nextSong();
}
function nextSong() {
  G.song = draw(); G.track = null; G.gap = null; G.thief = null; G.thiefGap = null; G.bonus = false; G.phase = 'turn';
  if (!G.song) G.phase = 'end';
  save();
}
function resolve() {
  const p = cur(), right = fits(p.line, G.gap, G.song.year);
  const stolen = !right && G.thief != null && fits(p.line, G.thiefGap, G.song.year);
  if (G.thief != null) G.players[G.thief].chips--;
  G.result = right ? 'right' : stolen ? 'stolen' : 'wrong';
  if (right) insert(p.line, G.song); else if (stolen) insert(G.players[G.thief].line, G.song);
  G.phase = 'reveal';
  save();
}
const winner = () => G.players.findIndex(p => p.line.length >= G.opt.goal);

/* ---------- Ton ---------- */
function speak(text) {
  if (!G?.opt.voice || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; speechSynthesis.speak(u); } catch {}
}
let toastT;
const toastEl = $('#toast');            // liegt bei offenem Dialog in dessen Ebene, sonst wäre er verdeckt
function toast(t) { const e = toastEl; (dlg.open ? dlg : document.body).append(e); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 5000); }
function stop() { ticket++; const was = playing; playing = false; if (online() && was) Promise.resolve(Spotify.pause()).catch(() => {}); }
let lock;
async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && G && screen === 'game') awake(); });

async function startSong() {
  if (busy) return;
  try { speechSynthesis?.cancel(); } catch {}
  awake();
  if (!online()) { G.phase = 'place'; save(); return render(); }
  Spotify.unlock();                        // noch im Fingertipp
  busy = true; render();
  const my = ++ticket;
  try {
    for (let tries = 0; ; tries++) {
      try { G.track = await Spotify.find(G.song); break; }
      catch (e) { if (e.code !== 'notfound' || tries > 5) throw e; if (my !== ticket) return; nextSong(); }
    }
    if (my !== ticket) return;
    await Spotify.play(G.track, G.song);
    if (my !== ticket) { Promise.resolve(Spotify.pause()).catch(() => {}); return; }
    playing = true; G.phase = 'place'; save();
  } catch (e) { if (my === ticket) { toast(e.message); if (e.code === 'auth') settings(); } }
  finally { busy = false; render(); }
}
async function audio(what) {
  if (busy) return;
  if (!playing && what === 'toggle') Spotify.unlock();
  busy = true;
  try {
    if (what === 'restart') { if (!playing) await Spotify.resume(G.track, G.song); await Spotify.restart(); playing = true; }
    else if (playing) { await Spotify.pause(); playing = false; }
    else if (stale) { G.track ||= await Spotify.find(G.song); save(); await Spotify.play(G.track, G.song); playing = true; stale = false; }
    else { await Spotify.resume(G.track, G.song); playing = true; }
  } catch (e) { toast(e.message || 'Das hat nicht geklappt.'); }
  busy = false; render();
}
Spotify.onStop = () => { playing = false; stale = true; render(); };
let stale = true;                          // nach Neuladen muss der Song neu gestartet werden

/* ---------- Bausteine ---------- */
const grooves = [184, 170, 156, 142, 128].map(r => `<circle cx="200" cy="200" r="${r}" fill="none" stroke="#453a4d" stroke-width="1.5"/>`).join('');
function disc(text, cls = '', attrs = '', label = 'Tippen') {
  const ring = text ? `<path id="arc" d="M200 200m-157 0a157 157 0 1 1 314 0a157 157 0 1 1-314 0" fill="none"/><text class="ring"><textPath href="#arc" textLength="968" lengthAdjust="spacing">${esc(text)}</textPath></text>` : '';
  const icon = cls.includes('playing') ? '<path d="M178 172h15v56h-15zM207 172h15v56h-15z"/>' : '<path d="M182 166l46 34-46 34z"/>';
  return `<button class="disc ${cls}" ${attrs} aria-label="${esc(label)}"><svg viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="198" fill="#1b1320"/><path d="M200 200L60 60A198 198 0 0 1 130 15zM200 200L340 340A198 198 0 0 1 270 385z" fill="#fff" opacity=".09"/>${text ? '' : grooves}<g class="spin">${ring}<circle cx="200" cy="200" r="98" fill="var(--c)"/><circle cx="200" cy="200" r="86" fill="none" stroke="#1b1320" stroke-width="3" stroke-dasharray="18 9"/></g><circle cx="200" cy="200" r="56" fill="#fffdf7"/><g fill="#1b1320">${icon}</g></svg></button>`;
}
const record = (s, cls = '') => `<i class="rec ${cls}"><em>${s.year}</em></i>`;
// Plattensammlung oben: alle gewonnenen Schallplatten, älteste zuerst
const shelf = (i, isNew) => `<div class="shelf" aria-label="Schallplatten von ${esc(G.players[i].name)}">${G.players[i].line.map(s => record(s, s.id === isNew ? 'hot' : '')).join('')}</div>`;
const card = (s, isNew) => `<li class="card ${isNew ? 'new' : ''}">${record(s)}<span><b>${esc(s.title)}</b>${esc(s.artist)}</span></li>`;
const topbar = left => `<div class="top"><b>${left}</b><button data-do="menu">Menü</button></div>`;
const chips = p => G.opt.chips ? ` · ${p.chips} ${p.chips === 1 ? 'Chip' : 'Chips'}` : '';
const scores = () => `<div class="score">${G.players.map((p, i) => `<div style="--p:${color(i)}"><span>${esc(p.name)}</span><small>${p.line.length} von ${G.opt.goal}${chips(p)}</small></div>`).join('')}</div>`;
function lineup(line, chosen, act, taken) {
  let h = '';
  for (let i = 0; i <= line.length; i++) {
    const a = line[i - 1]?.year, b = line[i]?.year;
    const label = i === chosen ? 'Hier kommt der Song hin' : i === taken ? `Platz von ${esc(cur().name)}` : a == null ? `Vor ${b}` : b == null ? `Nach ${a}` : a === b ? `Auch ${a}` : `Zwischen ${a} und ${b}`;
    h += `<li><button class="gap ${i === chosen ? 'on' : ''} ${i === taken ? 'taken' : ''}" ${i === taken ? 'disabled' : ''} aria-pressed="${i === chosen}" data-do="${act}" data-i="${i}">${label}</button></li>`;
    if (line[i]) h += card(line[i]);
  }
  return `<ol class="line">${h}</ol>`;
}
function nowPlaying(title) {
  const head = online()
    ? disc('', 'mini ' + (playing ? 'playing' : 'still'), 'data-do="toggle"', playing ? 'Pause' : 'Weiterspielen')
    : '';
  const sub = online() ? '<button class="plain" data-do="restart" style="padding-left:0">Von vorn hören</button>' : `<p><b>${esc(G.song.title)}</b><br>${esc(G.song.artist)}</p>`;
  return `<div class="now">${head}<div><h2>${title}</h2>${sub}</div></div>`;
}

/* ---------- Bildschirme ---------- */
const views = {
  home() {
    const can = G && G.phase !== 'end';
    return `<div class="grow mid"><h1>Hitlinie</h1>${disc('Hören · einordnen · gewinnen · Hören · einordnen · gewinnen · ', '', `data-do="${can ? 'resume' : 'setup'}"`, can ? 'Weiterspielen' : 'Neues Spiel')}
      <p>Ein Handy, 2 bis 10 Leute. Wer hat zuerst seinen Zeitstrahl voll?</p></div>
      <div class="stack">${can ? '<button class="main" data-do="resume">Weiterspielen</button><button data-do="setup">Neues Spiel</button>' : '<button class="main" data-do="setup">Neues Spiel</button>'}
      <div class="row"><button data-do="settings">${CONFIG.PREVIEW ? 'Über Spotify' : online() ? 'Spotify ist verbunden' : 'Spotify verbinden'}</button><button data-do="rules">Spielregeln</button></div></div>`;
  },
  setup() {
    const s = setup, n = pool(s).length, o = (v, t, c) => `<option value="${v}" ${v === c ? 'selected' : ''}>${t}</option>`;
    return `<div class="top"><button data-do="home">Zurück</button></div><h2>Wer spielt mit?</h2>
      <div class="players">${s.names.map((x, i) => `<div><input id="n${i}" data-name="${i}" maxlength="14" autocomplete="off" aria-label="Name von Spieler ${i + 1}" style="--p:${color(i)}" value="${esc(x)}"><button data-do="del" data-i="${i}" aria-label="Spieler ${i + 1} entfernen" ${s.names.length < 3 ? 'disabled' : ''}>−</button></div>`).join('')}</div>
      <button data-do="add" ${s.names.length > 9 ? 'disabled' : ''}>Spieler hinzufügen</button>
      <div class="field stack"><label>Schallplatten zum Sieg<select id="goal" data-set="goal">${[5, 7, 10, 12].map(v => o(v, v + ' Schallplatten', s.goal)).join('')}</select></label>
      <label>Zeitraum<select id="from" data-set="from">${o(0, 'Alle Jahrzehnte', s.from)}${o(1980, 'Ab 1980', s.from)}${o(2000, 'Ab 2000', s.from)}</select></label>
      ${[['welt', 'Internationale Hits'], ['de', 'Deutsche Hits'], ['chips', 'Mit Chips spielen'], ['voice', 'Ansagen vorlesen']].map(([k, t]) => `<label class="check"><input type="checkbox" id="${k}" data-set="${k}" ${s[k] ? 'checked' : ''}>${t}</label>`).join('')}</div>
      <div class="foot"><p class="mid" id="count">${countText(n)}</p><button class="main" data-do="start" ${ready(n) ? '' : 'disabled'}>Los geht’s</button></div>`;
  },
  game() { return views[G.phase](); },
  turn() {
    const p = cur(), t = `${p.name}, du bist dran · `;
    return `${topbar(`${p.line.length} von ${G.opt.goal} Schallplatten${chips(p)}`)}${shelf(G.turn)}<div class="grow mid"><h1>${esc(p.name)}, du bist dran</h1>
      ${disc(t + t, busy ? 'playing' : '', `data-do="play" ${busy ? 'disabled' : ''}`, 'Song abspielen')}
      <p><b>${busy ? 'Song wird geladen …' : online() ? 'Tippe auf die Platte, dann startet der Song.' : 'Tippe auf die Platte. Ohne Spotify zeigt sie dir den Titel statt der Musik.'}</b></p></div>
      ${G.opt.chips && p.chips >= 3 && !busy ? '<button data-do="buy">Schallplatte kaufen für 3 Chips</button>' : ''}`;
  },
  place() {
    const p = cur();
    return `${topbar(esc(p.name) + chips(p))}${shelf(G.turn)}${nowPlaying('Wo gehört der Song hin?')}${lineup(p.line, G.gap, 'gap')}
      <div class="foot"><button class="main" data-do="confirm" ${G.gap == null ? 'disabled' : ''}>Hier einordnen</button>
      ${G.opt.chips && p.chips > 0 ? '<button class="plain" data-do="skip">Anderer Song für 1 Chip</button>' : ''}</div>`;
  },
  doubt() {
    const others = G.players.map((p, i) => ({ p, i })).filter(x => x.i !== G.turn && x.p.chips > 0);
    if (G.thief != null) return `${topbar(esc(G.players[G.thief].name) + ' zweifelt')}${nowPlaying('Wo gehört er wirklich hin?')}${lineup(cur().line, G.thiefGap, 'thiefgap', G.gap)}
      <div class="foot"><button class="main" data-do="reveal" ${G.thiefGap == null ? 'disabled' : ''}>Auflösen</button><button class="plain" data-do="nodoubt">Doch nicht zweifeln</button></div>`;
    return `${topbar(esc(cur().name) + ' hat gelegt')}${nowPlaying('Zweifelt jemand?')}
      <div class="grow"><p>Wer glaubt, dass der Platz falsch ist, setzt 1 Chip und zeigt den richtigen. Stimmt das, wandert die Schallplatte in den eigenen Zeitstrahl.</p>
      <div class="stack">${others.map(x => `<button data-do="thief" data-i="${x.i}" style="background:${color(x.i)}">${esc(x.p.name)} zweifelt</button>`).join('')}</div></div>
      <div class="foot"><button class="main" data-do="reveal">Niemand, auflösen</button><button class="plain" data-do="back">Platz noch ändern</button></div>`;
  },
  reveal() {
    const s = G.song, p = cur(), w = winner(), t = G.thief != null ? G.players[G.thief].name : '';
    const own = G.result === 'stolen' ? G.thief : G.turn;
    const msg = { right: `Richtig, ${p.name}!`, stolen: `${t} holt sich die Schallplatte!`, wrong: `Leider falsch, ${p.name}.` }[G.result];
    const nx = G.players[(G.turn + 1) % G.players.length].name;
    return `${topbar('Auflösung')}${shelf(own, s.id)}<div class="grow mid"><h2>${esc(msg)}</h2><div class="big year">${s.year}</div>
      ${G.track?.img ? `<img class="cover" src="${esc(G.track.img)}" alt="Albumcover">` : ''}<p><b style="font-size:22px">${esc(s.title)}</b><br>${esc(s.artist)}</p>
      ${G.track?.url ? `<a href="${esc(G.track.url)}" target="_blank" rel="noopener" style="color:inherit;font-weight:700;padding:10px">Bei Spotify anhören</a>` : ''}</div>
      ${online() && G.track && G.opt.chips && p.chips < MAX_CHIPS || G.bonus ? `<button data-do="bonus" aria-pressed="${G.bonus}">${G.bonus ? 'Chip gutgeschrieben, zurücknehmen' : 'Titel und Interpret gewusst: 1 Chip'}</button>` : ''}
      ${scores()}<div class="foot"><button class="main" data-do="next">${w >= 0 ? 'Zum Ergebnis' : 'Weiter: ' + esc(nx)}</button></div>`;
  },
  end() {
    const best = Math.max(...G.players.map(p => p.line.length)), win = G.players.filter(p => p.line.length === best);
    return `<div class="grow"><div class="mid stack"><h1>${esc(win.map(p => p.name).join(' und '))} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!</h1></div>${scores()}
      <ol class="line">${win[0].line.map(s => card(s)).join('')}</ol></div><div class="foot"><button class="main" data-do="again">Noch eine Runde</button><button data-do="home">Startseite</button></div>`;
  }
};
const ready = n => n >= setup.names.length * 2 + 10;
const countText = n => ready(n) ? `${n} Songs im Stapel` : 'Wähle mindestens eine Songliste aus';

function render() {
  const inGame = screen === 'game' && G;
  const i = !inGame ? 2 : G.phase === 'doubt' && G.thief != null ? G.thief : G.phase === 'reveal' && G.result === 'stolen' ? G.thief : G.phase === 'end' ? G.players.reduce((b, p, k) => p.line.length > G.players[b].line.length ? k : b, 0) : G.turn;
  document.documentElement.style.setProperty('--c', color(i));
  $('meta[name=theme-color]').content = color(i);
  const key = screen + (inGame ? G.phase + G.turn + G.thief : ''), y = scrollY;
  app.innerHTML = views[screen]();
  app.classList.toggle('turned', turned && !!inGame);
  scrollTo(0, key === render.key ? y : turned && inGame ? document.body.scrollHeight : 0);
  render.key = key;
}
const go = s => { screen = s; render(); };
const announce = () => speak(`${cur().name}, du bist dran.`);

/* ---------- Dialoge ---------- */
function open(html) { dlg.innerHTML = `<div class="stack">${html}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const rules = () => open(`<h2>Spielregeln</h2><ol>
  <li>Legt das Handy in die Mitte. Jeder hat zu Beginn eine Schallplatte mit Jahreszahl.</li>
  <li>Wer dran ist, tippt auf die Platte und hört den Song.</li>
  <li>Dann wählt man den Platz im eigenen Zeitstrahl: vor, zwischen oder nach den Schallplatten, die schon liegen.</li>
  <li>Stimmt der Platz, gehört dir die Schallplatte. Bei gleichem Jahr zählen beide Seiten.</li>
  <li>Wer zuerst genug Schallplatten hat, gewinnt.</li></ol>
  <p><b>Chips:</b> Jeder startet mit 2, höchstens 5 sind möglich. 1 Chip tauscht den Song oder lässt dich einen fremden Platz anzweifeln. 3 Chips kaufen eine Schallplatte. Wer am Zug ist und Titel und Interpret laut nennt, bekommt 1 Chip.</p>
  <button class="main" data-do="close">Alles klar</button>`);
const menu = () => open(`<h2>Menü</h2>${scores()}<button data-do="turnview">Ansicht umdrehen</button><button data-do="voice">Ansagen ${G.opt.voice ? 'ausschalten' : 'einschalten'}</button><button data-do="rules">Spielregeln</button>${CONFIG.PREVIEW ? '' : '<button data-do="settings">Spotify und Wiedergabe</button>'}<button data-do="home">Zur Startseite</button><button class="main" data-do="close">Weiterspielen</button>`);
async function settings() {
  if (CONFIG.PREVIEW) return open(`<h2>Spotify</h2><p>Das hier ist die Vorschau. Sie kann Spotify nicht erreichen und zeigt deshalb den Titel an, statt den Song zu spielen. Die richtige App verbindet sich mit Spotify Premium.</p><button class="main" data-do="close">Verstanden</button>`);
  if (!Spotify.clientId()) return open(`<h2>Spotify einrichten</h2><p>Das machst du nur einmal. Du brauchst Spotify Premium.</p><ol>
    <li>Öffne <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a> und melde dich an.</li>
    <li>Tippe auf „Create app“. Name und Beschreibung sind frei.</li>
    <li>Trage bei „Redirect URIs“ genau diese Adresse ein:<code>${esc(Spotify.redirectUri())}</code><button data-do="copy" style="width:100%;margin-top:8px">Adresse kopieren</button></li>
    <li>Wähle „Web API“ und „Web Playback SDK“ aus und speichere.</li>
    <li>Kopiere die „Client ID“ hierher:</li></ol>
    <input id="client" aria-label="Client ID" placeholder="Client ID" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="main" data-do="client">Weiter zu Spotify</button><button class="plain" data-do="close">Später</button>`);
  if (!online()) return open(`<h2>Spotify verbinden</h2><p>Du wirst zu Spotify weitergeleitet und kommst danach hierher zurück.</p><button class="main" data-do="login">Mit Spotify verbinden</button>${CONFIG.SPOTIFY_CLIENT_ID ? '' : '<button data-do="noclient">Andere Client ID eingeben</button>'}<button class="plain" data-do="close">Später</button>`);
  const d = Spotify.device;
  open(`<h2>Wiedergabe</h2><p>Wo soll die Musik laufen?</p><div class="stack" id="devs"><button data-do="dev" ${d ? '' : 'class="main"'}>Dieses Handy</button>${d ? `<button class="main" data-do="close">${esc(d.name)}</button>` : ''}</div>
    <button data-do="finddev">Andere Geräte suchen</button><p>Für eine Box oder den Fernseher: dort kurz Spotify öffnen, dann hier suchen. Eine Bluetooth-Box koppelst du einfach mit dem Handy.</p><button data-do="logout">Spotify trennen</button><button class="plain" data-do="close">Fertig</button>`);
}

/* ---------- Aktionen ---------- */
const act = {
  home() { stop(); stale = true; dlg.close(); go('home'); },
  setup: () => go('setup'),
  resume() { go('game'); awake(); if (G.phase === 'turn') announce(); },
  add() { let k = setup.names.length + 1; while (setup.names.includes('Spieler ' + k)) k++; setup.names.push('Spieler ' + k); store.set('setup', setup); render(); },
  del(i) { setup.names.splice(i, 1); store.set('setup', setup); render(); },
  start() {
    setup.names = setup.names.map((n, i) => n.trim() || 'Spieler ' + (i + 1)); store.set('setup', setup);
    stop(); newGame(); go('game'); awake(); announce();
  },
  again() { act.start(); },
  async play() { await startSong(); if (playing) stale = false; },
  toggle: () => audio('toggle'),
  restart: () => stale ? (playing = false, audio('toggle')) : audio('restart'),
  gap(i) { G.gap = i; save(); render(); },
  confirm() {
    if (G.gap == null) return;
    if (G.opt.chips && G.players.some((p, i) => i !== G.turn && p.chips > 0)) { G.phase = 'doubt'; save(); render(); } else act.reveal();
  },
  back() { G.phase = 'place'; save(); render(); },
  thief(i) { G.thief = i; G.thiefGap = null; save(); render(); },
  nodoubt() { G.thief = null; G.thiefGap = null; save(); render(); },
  thiefgap(i) { G.thiefGap = i; save(); render(); },
  reveal() { resolve(); const seen = (store.get('seen') || []).filter(x => x !== G.song.id); seen.unshift(G.song.id); store.set('seen', seen.slice(0, 120)); render(); },
  bonus() { cur().chips += G.bonus ? -1 : 1; G.bonus = !G.bonus; save(); render(); },
  skip() { if (cur().chips < 1) return; stop(); cur().chips--; nextSong(); render(); },
  buy() {
    if (cur().chips < 3) return;
    cur().chips -= 3; G.gap = null; G.thief = null; insert(cur().line, G.song); G.result = 'right'; G.phase = 'reveal'; save(); render();
  },
  next() {
    stop();
    if (winner() >= 0) { G.phase = 'end'; save(); render(); return speak(`${G.players[winner()].name} gewinnt!`); }
    G.turn = (G.turn + 1) % G.players.length; nextSong(); render(); if (G.phase === 'turn') announce();
  },
  menu, rules, settings,
  close: () => dlg.close(),
  turnview() { turned = !turned; dlg.close(); render.key = ''; render(); },
  voice() { G.opt.voice = setup.voice = !G.opt.voice; save(); store.set('setup', setup); menu(); },
  async copy() { try { await navigator.clipboard.writeText(Spotify.redirectUri()); toast('Adresse kopiert'); } catch { toast('Halte die Adresse gedrückt, um sie zu kopieren.'); } },
  client() { const v = $('#client').value.trim(); if (!/^[0-9a-f]{32}$/i.test(v)) return toast('Die Client ID hat 32 Zeichen aus Ziffern und a bis f. Bitte noch einmal kopieren.'); store.set('client', v); Spotify.login(); },
  noclient() { store.set('client', null); settings(); },
  login: () => Spotify.login(),
  logout() { stop(); Spotify.logout(); dlg.close(); render(); },
  async finddev() {
    try {
      const l = await Spotify.devices();
      if (!l.length) return toast('Kein weiteres Gerät gefunden. Öffne dort kurz Spotify und such noch einmal.');
      $('#devs').innerHTML = '<button data-do="dev">Dieses Handy</button>' + l.map(d => `<button data-do="dev" data-id="${esc(d.id)}" data-n="${esc(d.name)}">${esc(d.name)}</button>`).join('');
    } catch (e) { toast(e.message); }
  },
  dev(_, b) { stop(); stale = true; Spotify.setDevice(b.dataset.id ? { id: b.dataset.id, name: b.dataset.n } : null); dlg.close(); render(); toast('Musik läuft auf: ' + (b.dataset.n || 'diesem Handy')); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) act[b.dataset.do](b.dataset.i == null ? undefined : +b.dataset.i, b); });
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.set;
  if (t.dataset.name != null) setup.names[+t.dataset.name] = t.value;
  else if (k) { setup[k] = t.type === 'checkbox' ? t.checked : +t.value; const n = pool(setup).length; $('#count').textContent = countText(n); $('[data-do=start]').disabled = !ready(n); }
  else return;
  store.set('setup', setup);
});
document.addEventListener('focusin', e => { if (/^Spieler \d+$/.test(e.target.value) && e.target.dataset.name != null) e.target.select(); });

if (G && (!G.players || !G.phase)) G = null;
render();
if (!CONFIG.PREVIEW) Spotify.handleRedirect().then(r => {
  if (r) { toast(r === true ? 'Spotify ist verbunden.' : r); render(); }
  Spotify.initPlayer();
});
window.HL = { fits, insert, get G() { return G; } };
}
