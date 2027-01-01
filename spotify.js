// Spotify: Anmeldung (PKCE, ohne Server), Songsuche und Wiedergabe.
const Spotify = (() => {
  const API = 'https://api.spotify.com/v1', AUTH = 'https://accounts.spotify.com';
  const SCOPES = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state';
  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem('hl_' + k)); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem('hl_' + k) : localStorage.setItem('hl_' + k, JSON.stringify(v)); } catch {} }
  };
  const fail = (code, msg) => Object.assign(new Error(msg), { code });
  const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const clientId = () => CONFIG.SPOTIFY_CLIENT_ID || store.get('client') || '';
  const loggedIn = () => !!store.get('token');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rnd = n => b64(crypto.getRandomValues(new Uint8Array(n)));

  let player = null, sdkId = null, sdkError = '', refreshing = null, blocked = false;
  // Zielgerät: null = dieses Handy (im Browser), sonst ein Spotify-Connect-Gerät
  let device = store.get('device');

  async function login() {
    const verifier = rnd(64), state = rnd(16);
    store.set('pkce', { verifier, state });
    const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    location.assign(AUTH + '/authorize?' + new URLSearchParams({
      client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES,
      code_challenge_method: 'S256', code_challenge: challenge, state
    }));
  }
  async function tokenRequest(body) {
    const r = await fetch(AUTH + '/api/token', { method: 'POST', body: new URLSearchParams({ client_id: clientId(), ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === 'invalid_grant' && body.grant_type === 'refresh_token') logout();
      throw fail('auth', 'Die Spotify-Anmeldung hat nicht geklappt. Bitte neu verbinden.');
    }
    const old = store.get('token') || {};
    store.set('token', { access: j.access_token, refresh: j.refresh_token || old.refresh, until: Date.now() + (j.expires_in - 60) * 1000 });
    return j.access_token;
  }
  // Nach der Rückkehr von Spotify. Liefert true, 'Fehlertext' oder null (kein Login-Rücksprung).
  async function handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return null;
    history.replaceState(null, '', redirectUri());
    const p = store.get('pkce'); store.set('pkce', null);
    if (q.has('error')) return 'Du hast die Verbindung bei Spotify abgebrochen.';
    if (!p || p.state !== q.get('state')) return 'Die Anmeldung war abgelaufen. Bitte noch einmal verbinden.';
    try { await tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: p.verifier }); return true; }
    catch (e) { return e.message; }
  }
  async function token(force) {
    const t = store.get('token');
    if (!t) throw fail('auth', 'Bitte zuerst mit Spotify verbinden.');
    if (!force && Date.now() < t.until) return t.access;
    // Der Refresh-Token wechselt bei jeder Nutzung: nie zwei Anfragen gleichzeitig.
    return refreshing ||= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh }).finally(() => refreshing = null);
  }
  async function api(method, path, body, retry = true) {
    let r;
    const t = await token();
    try {
      r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + t, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    } catch { throw fail('net', 'Keine Verbindung zu Spotify. Ist das Internet an?'); }
    if (r.status === 401 && retry) { await token(true); return api(method, path, body, false); }
    if (r.ok) { const txt = await r.text(); try { return JSON.parse(txt); } catch { return null; } }
    const err = await r.json().catch(() => ({}));
    const reason = err.error?.reason;
    if (r.status === 429) throw fail('rate', 'Spotify braucht eine kurze Pause. Versuch es gleich noch einmal.');
    if (r.status === 404) throw fail('device', 'Spotify findet das Abspielgerät gerade nicht.');
    if (reason === 'PREMIUM_REQUIRED') throw fail('premium', 'Zum Abspielen braucht das Konto Spotify Premium.');
    if (r.status === 403) throw fail('forbidden', 'Spotify lehnt das ab. Ist dein Konto Premium und in deiner Spotify-App unter „User Management“ eingetragen?');
    throw fail('api', 'Spotify meldet einen Fehler (' + r.status + ').');
  }
  function logout() {
    store.set('token', null); store.set('device', null); device = null;
    expected = null; dropPlayer();
  }

  function initPlayer() {
    if (player || !loggedIn()) return;
    const make = () => {
      if (player || !loggedIn()) return;
      sdkError = '';
      player = new window.Spotify.Player({ name: 'Hitlinie', volume: 0.8, getOAuthToken: cb => token().then(cb, () => {}) });
      player.addListener('ready', e => { sdkId = e.device_id; });
      player.addListener('not_ready', () => { sdkId = null; });
      player.addListener('autoplay_failed', () => { blocked = true; });
      // Nach dem Songende hängt Spotify gern etwas anderes an: sofort stoppen.
      const own = player;
      player.addListener('player_state_changed', s => {
        if (own !== player || device || !expected || !s || s.paused || matches(s.track_window?.current_track)) return;
        expected = null; own.pause(); api_.onStop?.();
      });
      player.addListener('initialization_error', () => { sdkError = 'Dieser Browser kann Spotify nicht direkt abspielen. Wähle unter „Wiedergabe“ ein anderes Gerät.'; });
      player.addListener('authentication_error', () => { sdkError = 'Die Spotify-Anmeldung ist abgelaufen. Bitte neu verbinden.'; });
      player.addListener('account_error', () => { sdkError = 'Zum Abspielen braucht das Konto Spotify Premium.'; });
      player.connect();
    };
    if (window.Spotify?.Player) return make();
    window.onSpotifyWebPlaybackSDKReady = make;
    if (!document.getElementById('sdk')) {
      const s = document.createElement('script');
      s.id = 'sdk'; s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.onerror = () => { s.remove(); sdkError = 'Der Spotify-Player konnte nicht geladen werden.'; };
      document.head.append(s);
    }
  }
  // Muss direkt im Fingertipp laufen, sonst bleibt das iPhone stumm.
  function unlock() { initPlayer(); try { player?.activateElement()?.catch?.(() => {}); } catch {} }

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/\(.*?\)|\[.*?\]/g, '').replace(/ - .*$/, '').replace(/[^a-z0-9]/g, '');
  const BAD = /karaoke|instrumental|tribute|cover|remix|sped up|slowed|nightcore|acoustic|\blive\b|8-?bit|re-?recorded|workout/i;
  function pick(items, song) {
    const T = norm(song.title), A = norm(song.artist);
    return (items || []).filter(t => t && t.is_playable !== false).map(t => {
      const names = t.artists.map(a => norm(a.name)), title = norm(t.name);
      const artistOk = names.some(n => n && (n === A || A.includes(n) || n.includes(A)));
      const titleOk = title === T || title.startsWith(T) || (title.length > 3 && T.startsWith(title));
      if (!artistOk || !titleOk) return null;
      let score = title === T ? 3 : 1;
      if (BAD.test(t.name + ' ' + t.album.name) && !BAD.test(song.title)) score -= 5;
      return { t, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score)[0]?.t || null;
  }
  async function find(song) {
    const cache = store.get('tracks') || {};
    if (cache[song.id]) return cache[song.id];
    const plain = song.title.replace(/\(.*?\)/g, '').replace(/["]/g, '').trim() || song.title;
    for (const q of [`track:"${plain}" artist:"${song.artist}"`, `${plain} ${song.artist}`]) {
      const r = await api('GET', '/search?' + new URLSearchParams({ q, type: 'track', limit: 10 }));
      const t = pick(r?.tracks?.items, song);
      if (t) return cache[song.id] = { uri: t.uri, url: t.external_urls?.spotify, img: (t.album.images[1] || t.album.images[0])?.url }, store.set('tracks', cache), cache[song.id];
    }
    throw fail('notfound', 'Song nicht gefunden');
  }
  // Läuft wirklich dieser Song? Spotify liefert für manche Länder eine andere ID, darum zählt auch der Name.
  const isTrack = (t, track, song) => !!t && (t.uri === track.uri || t.linked_from?.uri === track.uri || !!pick([{ ...t, is_playable: true }], song));
  let expected = null;                     // { track, song }: nur dieser Song darf gerade laufen
  const matches = t => !!expected && isTrack(t, expected.track, expected.song);

  async function sdkState() { const s = await player?.getCurrentState(); return s && { paused: s.paused, track: s.track_window?.current_track }; }
  async function deviceState() { const s = await api('GET', '/me/player'); return s && { paused: !s.is_playing, track: s.item }; }
  // Wartet, bis der richtige Song läuft. 'ok' | 'paused' (richtiger Song, aber stumm) | 'wrong'
  async function confirm(read, ms, step) {
    let last = 'wrong';
    for (const end = Date.now() + ms; Date.now() < end;) {
      await wait(step);
      const s = await read();
      last = s && matches(s.track) ? (s.paused ? 'paused' : 'ok') : 'wrong';
      if (last === 'ok' || (last === 'paused' && blocked)) return last;
    }
    return last;
  }
  function dropPlayer() { player?.disconnect(); player = null; sdkId = null; }

  async function play(track, song) {
    expected = null; blocked = false;
    if (!device) {
      for (let i = 0; i < 40 && !sdkId && !sdkError; i++) await wait(250);
      if (!sdkId) throw fail('device', sdkError || 'Der Player ist noch nicht bereit. Tippe gleich noch einmal.');
    }
    const target = device;
    const start = () => api('PUT', '/me/player/play?device_id=' + encodeURIComponent(target ? target.id : sdkId), { uris: [track.uri], position_ms: 0 });
    // Spotify bestätigt Befehle manchmal, ohne den Song zu wechseln. Darum prüfen und notfalls erneut senden.
    for (let tries = 0; tries < 3; tries++) {
      try { await start(); }
      catch (e) { if (e.code !== 'device' || tries === 2) throw e; await wait(1200); continue; }
      expected = { track, song };
      let r = target ? await confirm(deviceState, 4000, 900) : await confirm(sdkState, 3500, 200);
      if (r === 'paused' && !target) {     // richtiger Song, nur noch stumm
        blocked = false; await player.resume();
        r = await confirm(sdkState, 2000, 200);
        if (r !== 'ok') { expected = null; throw fail('tap', 'Dein Handy hat den Ton noch blockiert. Tippe noch einmal auf die Platte.'); }
      }
      if (r === 'ok') return;
      expected = null;
    }
    if (target) { await Promise.resolve(pause()).catch(() => {}); throw fail('stuck', 'Das Gerät spielt den neuen Song nicht ab. Tippe noch einmal.'); }
    dropPlayer(); initPlayer();            // Player hängt: neu aufbauen, der nächste Tipp schaltet den Ton frei
    throw fail('stuck', 'Spotify hat sich verschluckt. Tippe noch einmal auf die Platte.');
  }
  const pause = () => device ? api('PUT', '/me/player/pause?device_id=' + encodeURIComponent(device.id)) : player?.pause();
  async function resume(track, song) {
    const s = await (device ? deviceState() : sdkState());
    if (!s || !matches(s.track)) return play(track, song);   // nie einen fremden Song fortsetzen
    return device ? api('PUT', '/me/player/play?device_id=' + encodeURIComponent(device.id)) : player.resume();
  }
  const restart = () => device ? api('PUT', '/me/player/seek?position_ms=0&device_id=' + encodeURIComponent(device.id)) : player?.seek(0);
  const devices = async () => ((await api('GET', '/me/player/devices'))?.devices || []).filter(d => d.id && d.id !== sdkId && !d.is_restricted);
  const setDevice = d => { device = d; store.set('device', d); };

  const api_ = { store, redirectUri, clientId, loggedIn, login, logout, handleRedirect, initPlayer, unlock, find, play, pause, resume, restart, devices, setDevice, get device() { return device; }, _pick: pick, onStop: null };
  return api_;
})();
