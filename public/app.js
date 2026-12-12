/* ============================================================
   Pixel 8 Pro — Android Simulator Engine
   ============================================================ */
'use strict';

/* ---------------- Utilities ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = n => String(n).padStart(2, '0');
const now = () => new Date();

function fmtTime(d = now()) {
  let h = d.getHours() % 12; if (h === 0) h = 12;
  return `${h}:${pad(d.getMinutes())}`;
}
function fmtDate(d = now()) {
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
function fmtFullDate(d = now()) {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}
function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}
function ripple(el, e) {
  const r = el.getBoundingClientRect();
  const x = (e?.clientX ?? r.left + r.width / 2) - r.left;
  const y = (e?.clientY ?? r.top + r.height / 2) - r.top;
  const d = Math.max(r.width, r.height) * 1.1;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${x - d / 2}px;top:${y - d / 2}px`;
  el.appendChild(s);
  setTimeout(() => s.remove(), 600);
}
function bindRipple(root) {
  $$('.ripple-host', root).forEach(el => {
    el.addEventListener('pointerdown', e => ripple(el, e));
  });
}

/* ---------------- State ---------------- */
const state = {
  booted: false,
  locked: true,
  screenOn: true,
  battery: 85,
  volume: 70,
  brightness: 85,
  darkMode: true,
  wallpaper: 'aurora',
  openApps: [],          // stack of app ids
  notifications: [],
  photos: [],            // camera captures
  flashlight: false,
  wifi: true,
  bluetooth: false,
  airplane: false,
  dnd: false,
  rotation: false,
  model: 'pixel',
  currentApp: null,
};

const WALLPAPERS = {
  aurora:   { name: 'Aurora',   css: 'linear-gradient(160deg,#0f2027 0%,#203a43 30%,#2c5364 55%,#7c8cf8 100%)', primary: '#7c8cf8', container: '#2a3266', secondary: '#3a3f5c' },
  sunset:   { name: 'Sunset',   css: 'linear-gradient(165deg,#2b1055 0%,#7597de 40%,#ff8a65 75%,#ffd54f 100%)', primary: '#ff8a65', container: '#5c2a1e', secondary: '#5c4033' },
  ocean:    { name: 'Ocean',    css: 'linear-gradient(170deg,#000428 0%,#004e92 55%,#00c9a7 100%)', primary: '#00c9a7', container: '#0b3d3a', secondary: '#14424f' },
  forest:   { name: 'Forest',   css: 'linear-gradient(160deg,#0b2e1f 0%,#14532d 45%,#4ade80 100%)', primary: '#4ade80', container: '#14532d', secondary: '#1e3a2f' },
  sakura:   { name: 'Sakura',   css: 'linear-gradient(165deg,#3a1c4d 0%,#a855f7 45%,#f9a8d4 100%)', primary: '#f472b6', container: '#4a1d3f', secondary: '#3f2a52' },
  mono:     { name: 'Graphite', css: 'linear-gradient(160deg,#0a0a0c 0%,#232329 55%,#3a3a42 100%)', primary: '#9aa0b4', container: '#2a2a32', secondary: '#33333d' },
};

function applyWallpaper(id) {
  state.wallpaper = id;
  const w = WALLPAPERS[id];
  $('#wallpaper').style.background = w.css;
  const root = document.documentElement;
  root.style.setProperty('--md-primary', w.primary);
  root.style.setProperty('--md-primary-container', w.container);
  root.style.setProperty('--md-secondary-container', w.secondary);
  // ambient bg echo
  $('#ambientBg').style.background =
    `radial-gradient(ellipse 80% 60% at 20% 20%, ${w.primary}30, transparent 60%),` +
    `radial-gradient(ellipse 70% 55% at 85% 80%, ${w.primary}22, transparent 60%), #05060a`;
  // screen brightness
  $('#wallpaperTint').style.background =
    state.darkMode ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)';
}

/* ---------------- App registry ---------------- */
const APPS = [
  { id: 'phone', name: 'Phone', icon: 'phone', bg: 'linear-gradient(135deg,#34c759,#1d9e46)' },
  { id: 'messages', name: 'Messages', icon: 'messages', bg: 'linear-gradient(135deg,#42a5f5,#1e88e5)' },
  { id: 'camera', name: 'Camera', icon: 'camera', bg: 'linear-gradient(135deg,#424242,#212121)' },
  { id: 'photos', name: 'Photos', icon: 'photos', bg: 'linear-gradient(135deg,#ab47bc,#8e24aa)' },
  { id: 'chrome', name: 'Chrome', icon: 'chrome', bg: 'linear-gradient(135deg,#4285f4,#34a853)' },
  { id: 'gmail', name: 'Gmail', icon: 'mail', bg: 'linear-gradient(135deg,#ea4335,#c5221f)' },
  { id: 'maps', name: 'Maps', icon: 'maps', bg: 'linear-gradient(135deg,#66bb6a,#2e7d32)' },
  { id: 'clock', name: 'Clock', icon: 'clock', bg: 'linear-gradient(135deg,#5c6bc0,#3949ab)' },
  { id: 'calc', name: 'Calculator', icon: 'calculator', bg: 'linear-gradient(135deg,#ffa726,#fb8c00)' },
  { id: 'weather', name: 'Weather', icon: 'weather', bg: 'linear-gradient(135deg,#29b6f6,#0288d1)' },
  { id: 'music', name: 'Music', icon: 'music', bg: 'linear-gradient(135deg,#ec407a,#d81b60)' },
  { id: 'files', name: 'Files', icon: 'files', bg: 'linear-gradient(135deg,#ffb300,#ff8f00)' },
  { id: 'store', name: 'Play Store', icon: 'store', bg: 'linear-gradient(135deg,#00acc1,#00838f)' },
  { id: 'keep', name: 'Keep', icon: 'keep', bg: 'linear-gradient(135deg,#fdd835,#fbc02d)' },
  { id: 'drive', name: 'Drive', icon: 'drive', bg: 'linear-gradient(135deg,#9ccc65,#558b2f)' },
  { id: 'youtube', name: 'YouTube', icon: 'youtube', bg: 'linear-gradient(135deg,#ef5350,#c62828)' },
  { id: 'calendar', name: 'Calendar', icon: 'calendar', bg: 'linear-gradient(135deg,#7986cb,#3f51b5)' },
  { id: 'settings', name: 'Settings', icon: 'settings', bg: 'linear-gradient(135deg,#78909c,#546e7a)' },
];
const APP_ICON_PATHS = {
  phone: 'M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.56 3.57.56a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.56 3.57a1 1 0 01-.25 1.02z',
  messages: 'M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2zM7 11h10v2H7zm0-4h10v2H7z',
  camera: 'M12 12a3.2 3.2 0 100 6.4 3.2 3.2 0 000-6.4zm8-5h-3.17l-1.83-2h-6L7.17 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2zm-8 13a5 5 0 110-10 5 5 0 010 10z',
  photos: 'M12 3a4 4 0 00-4 4c0 2 4 5 4 5s4-3 4-5a4 4 0 00-4-4zm0 18a4 4 0 004-4c0-2-4-5-4-5s-4 3-4 5a4 4 0 004 4zm9-9a4 4 0 00-4-4c-2 0-5 4-5 4s3 4 5 4a4 4 0 004-4zM3 12a4 4 0 004 4c2 0 5-4 5-4S9 8 7 8a4 4 0 00-4 4z',
  chrome: 'M12 2a10 10 0 00-8.66 5h5.9a5.8 5.8 0 018.93 1.6l2.95-5.1A9.95 9.95 0 0012 2zm-8.66 5A10 10 0 0012 22l2.95-5.1a5.8 5.8 0 01-5.02-8.3zm8.66 15a10 10 0 009.95-9h-5.9a5.8 5.8 0 01-7.4 4zM12 8a4 4 0 100 8 4 4 0 000-8z',
  mail: 'M20 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 4l-8 5-8-5V6l8 5 8-5z',
  maps: 'M12 2a8 8 0 00-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 00-8-8zm0 11a3 3 0 110-6 3 3 0 010 6z',
  clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 11h5v-2h-4V5h-2v7a1 1 0 001 1z',
  calculator: 'M19 2H5a2 2 0 00-2 2v16a2 2 0 002 2h14a2 2 0 002-2V4a2 2 0 00-2-2zm-1 5H6V5h12zm-8 4H7V9h3zm5 0h-3V9h3zm-5 4H7v-2h3zm5 0h-3v-2h3zm-5 4H7v-2h3zm5 0h-3v-2h3z',
  weather: 'M6 19a5 5 0 010-10 7 7 0 0113.5 2A4 4 0 0119 19H6zm6-17v3m-8 1l2 2m16-2l-2 2M3 13H1m22 0h-2',
  music: 'M12 3v12.3a4 4 0 11-2-3.46V6l10-2v11.3a4 4 0 11-2-3.46V3z',
  files: 'M10 4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z',
  store: 'M4 3v18l17-9L4 3zm2 3.4L16.8 12 6 17.6z',
  keep: 'M12 2a7 7 0 00-4 12.74V18h8v-3.26A7 7 0 0012 2zm-3 18h6v2H9z',
  drive: 'M8.5 3h6l7 12h-6zM6.8 6L2 15l3 5h6l-3-5 4-7zM11 15h11l-3 5H8z',
  youtube: 'M21.6 7.2a2.5 2.5 0 00-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 00-1.8 1.8A26 26 0 002 12a26 26 0 00.4 4.8 2.5 2.5 0 001.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 001.8-1.8A26 26 0 0022 12a26 26 0 00-.4-4.8zM10 15V9l5 3z',
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zm0 16H5V9h14zm-9-8H7v3h3zm5 0h-3v3h3z',
  settings: 'M19.4 13a7.7 7.7 0 000-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 00-1.7-1L15 3h-4l-.4 3a7.5 7.5 0 00-1.7 1l-2.4-1-2 3.4L6.5 11a7.7 7.7 0 000 2l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 001.7 1l.4 3h4l.4-3a7.5 7.5 0 001.7-1l2.4 1 2-3.4zM13 15a3 3 0 110-6 3 3 0 010 6z',
};
function appGlyph(name, size = 28) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor"><path d="${APP_ICON_PATHS[name] || APP_ICON_PATHS.settings}"/></svg>`;
}
const DOCK = ['phone', 'messages', 'chrome', 'camera'];
const appById = id => APPS.find(a => a.id === id);

/* ---------------- Home / drawer rendering ---------------- */
function iconHTML(app, badge = 0) {
  return `<div class="app-icon ripple-host" data-app="${app.id}">
    <div class="icon-tile" style="background:${app.bg}">${appGlyph(app.icon)}</div>
    ${badge ? `<span class="badge">${badge}</span>` : ''}
    <span class="icon-label">${app.name}</span>
  </div>`;
}
function renderHome() {
  const grid = $('#appGrid');
  const homeApps = APPS.filter(a => !DOCK.includes(a.id));
  grid.innerHTML = homeApps.map(a => iconHTML(a, a.id === 'messages' ? 3 : a.id === 'gmail' ? 5 : 0)).join('');
  $('#dock').innerHTML = DOCK.map(id => iconHTML(appById(id))).join('');
  bindRipple(grid); bindRipple($('#dock'));
  $$('.app-icon', grid).forEach(el => el.addEventListener('click', () => openApp(el.dataset.app)));
  $$('.app-icon', $('#dock')).forEach(el => el.addEventListener('click', () => openApp(el.dataset.app)));
}
function renderDrawer(filter = '') {
  const g = $('#drawerGrid');
  const list = APPS.filter(a => a.name.toLowerCase().includes(filter.toLowerCase()));
  g.innerHTML = list.map(a => iconHTML(a)).join('') ||
    `<p style="grid-column:1/-1;text-align:center;color:rgba(255,255,255,.5);padding:30px">No apps found</p>`;
  bindRipple(g);
  $$('.app-icon', g).forEach(el => el.addEventListener('click', () => {
    closeDrawer();
    openApp(el.dataset.app);
  }));
}
function openDrawer() { $('#appDrawer').classList.add('open'); renderDrawer(); }
function closeDrawer() { $('#appDrawer').classList.remove('open'); $('#drawerSearchInput').value = ''; }

/* ---------------- Window manager ---------------- */
const winEls = {}; // appId -> element

function openApp(id) {
  if (!state.screenOn) return;
  if (state.locked) { unlock(); }
  closeShade(); closeRecents(); closeDrawer();
  hideKeyboard();

  // bring to front if already open
  if (winEls[id]) {
    const el = winEls[id];
    $('#appLayer').appendChild(el);
    state.openApps = state.openApps.filter(a => a !== id);
    state.openApps.push(id);
    state.currentApp = id;
    el.classList.remove('closing');
    el.style.zIndex = 10 + state.openApps.length;
    return;
  }

  const app = appById(id);
  const win = document.createElement('div');
  win.className = 'app-window opening';
  win.dataset.app = id;
  win.style.zIndex = 10 + state.openApps.length + 1;
  win.innerHTML = `
    <div class="app-header">
      <button class="back-btn" data-close>‹</button>
      <h2>${app.name}</h2>
      <span class="app-header-icon">${appGlyph(app.icon, 22)}</span>
    </div>
    <div class="app-body" id="body-${id}"></div>`;
  $('#appLayer').appendChild(win);
  winEls[id] = win;
  state.openApps.push(id);
  state.currentApp = id;
  $('#homeScreen').classList.add('app-open');

  $('[data-close]', win).addEventListener('click', () => closeApp(id));
  bindRipple(win);

  // render app content
  const body = $(`#body-${id}`, win);
  if (APP_RENDERERS[id]) APP_RENDERERS[id](body, id);
  else body.innerHTML = `<p style="padding:24px;color:var(--md-on-surface-variant)">Coming soon</p>`;

  setTimeout(() => win.classList.remove('opening'), 450);
  updateRecents();
}

function closeApp(id) {
  const el = winEls[id];
  if (!el) return;
  el.classList.add('closing');
  state.openApps = state.openApps.filter(a => a !== id);
  if (state.currentApp === id) state.currentApp = state.openApps[state.openApps.length - 1] || null;
  if (!state.openApps.length) $('#homeScreen').classList.remove('app-open');
  setTimeout(() => { el.remove(); delete winEls[id]; }, 320);
  updateRecents();
}
function goHome() {
  if (state.locked) return;
  closeShade(); closeRecents(); closeDrawer(); hideKeyboard();
  // animate all windows away
  [...state.openApps].forEach(id => closeApp(id));
  state.currentApp = null;
  $('#homeScreen').classList.remove('app-open');
}

/* ---------------- Recents ---------------- */
function updateRecents() {
  const list = $('#recentsList');
  if (!state.openApps.length) {
    list.innerHTML = `<p style="color:var(--md-on-surface-variant);text-align:center;padding:40px 0">No recent apps</p>`;
    return;
  }
  list.innerHTML = [...state.openApps].reverse().map(id => {
    const a = appById(id);
    return `<div class="recent-card" data-app="${id}">
      <div class="rc-icon" style="background:${a.bg}">${appGlyph(a.icon, 24)}</div>
      <div><div class="rc-name">${a.name}</div><div class="rc-sub">Tap to resume</div></div>
    </div>`;
  }).join('');
  $$('.recent-card', list).forEach(el => el.addEventListener('click', () => {
    closeRecents(); openApp(el.dataset.app);
  }));
}
function openRecents() { updateRecents(); $('#recents').classList.add('open'); }
function closeRecents() { $('#recents').classList.remove('open'); }

/* ---------------- Notification shade + QS ---------------- */
const SYSTEM_ICON_PATHS = {
  wifi: 'M1 9l2 2a13 13 0 0118 0l2-2C16.6 1.6 7.4 1.6 1 9zm4 4l2 2a7 7 0 0110 0l2-2a10 10 0 00-14 0zm5 5l2 2 2-2a3 3 0 00-4 0z',
  bluetooth: 'M17.7 7.7L12 2h-1v7.6L6.4 5 5 6.4l5.3 5.3L5 17l1.4 1.4 4.6-4.6V22h1l5.7-5.7-5-5 5-3.6zM13 5.8l1.9 1.9L13 9V5.8zm1.9 10.3L13 18v-3.8l1.9 1.9z',
  flash: 'M7 2v11h3v9l7-12h-4l3-8z', airplane: 'M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V21l-2 1.5V24l3.5-1 3.5 1v-1.5L13 21v-7.5z',
  dnd: 'M12 2a10 10 0 100 20 10 10 0 000-20zm5 11H7v-2h10z', rotate: 'M17.65 6.35A8 8 0 104 12H1l4 4 4-4H6a6 6 0 111.76-4.24L6 9h7V2l-2.35 2.35a8 8 0 017 2z',
  dark: 'M12 2a9 9 0 100 18 9 9 0 000-18zm0 16V4a7 7 0 010 14z', battery: 'M16 4h-1V2H9v2H8a2 2 0 00-2 2v14a2 2 0 002 2h8a2 2 0 002-2V6a2 2 0 00-2-2zm0 14H8V8h8z',
};
function systemGlyph(name) { return `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="${SYSTEM_ICON_PATHS[name] || SYSTEM_ICON_PATHS.wifi}"/></svg>`; }
const QS_TILES = [
  { id: 'wifi', icon: 'wifi', label: 'Wi-Fi', sub: () => state.wifi ? 'HomeNet' : 'Off', on: () => state.wifi, toggle: () => { state.wifi = !state.wifi; toast(state.wifi ? 'Wi-Fi on' : 'Wi-Fi off'); } },
  { id: 'bt', icon: 'bluetooth', label: 'Bluetooth', sub: () => state.bluetooth ? 'On' : 'Off', on: () => state.bluetooth, toggle: () => { state.bluetooth = !state.bluetooth; toast(state.bluetooth ? 'Bluetooth on' : 'Bluetooth off'); } },
  { id: 'flash', icon: 'flash', label: 'Flashlight', sub: () => state.flashlight ? 'On' : 'Off', on: () => state.flashlight, toggle: () => toggleFlashlight() },
  { id: 'airplane', icon: 'airplane', label: 'Airplane', sub: () => state.airplane ? 'On' : 'Off', on: () => state.airplane, toggle: () => { state.airplane = !state.airplane; toast(state.airplane ? 'Airplane mode on' : 'Airplane mode off'); } },
  { id: 'dnd', icon: 'dnd', label: 'DND', sub: () => state.dnd ? 'On' : 'Off', on: () => state.dnd, toggle: () => { state.dnd = !state.dnd; toast(state.dnd ? 'Do Not Disturb on' : 'DND off'); } },
  { id: 'rotate', icon: 'rotate', label: 'Auto-rotate', sub: () => state.rotation ? 'On' : 'Off', on: () => state.rotation, toggle: () => { state.rotation = !state.rotation; toast('Auto-rotate ' + (state.rotation ? 'on' : 'off')); } },
  { id: 'dark', icon: 'dark', label: 'Dark theme', sub: () => state.darkMode ? 'On' : 'Off', on: () => state.darkMode, toggle: () => setDarkMode(!state.darkMode) },
  { id: 'battery', icon: 'battery', label: 'Battery', sub: () => state.battery + '%', on: () => false, toggle: () => toast(`Battery: ${state.battery}% · 5050 mAh`) },
];
function renderQS() {
  $('#qsGrid').innerHTML = QS_TILES.map(t =>
    `<div class="qs-tile ripple-host ${t.on() ? 'on' : ''}" data-qs="${t.id}">
      <span class="qs-icon">${systemGlyph(t.icon)}</span>
      <div class="qs-label">${t.label}</div>
      <div class="qs-sub">${t.sub()}</div>
    </div>`).join('');
  bindRipple($('#qsGrid'));
  $$('.qs-tile').forEach(el => el.addEventListener('click', () => {
    QS_TILES.find(t => t.id === el.dataset.qs).toggle();
    renderQS();
  }));
}
function setDarkMode(on) {
  state.darkMode = on;
  document.documentElement.style.setProperty('--md-surface', on ? '#12131a' : '#f2f2f7');
  document.documentElement.style.setProperty('--md-surface-container', on ? '#1c1e28' : '#e8e8ef');
  document.documentElement.style.setProperty('--md-on-surface', on ? '#e4e5ee' : '#1a1b24');
  document.documentElement.style.setProperty('--md-on-surface-variant', on ? '#9a9cb0' : '#5f6368');
  document.documentElement.style.setProperty('--md-outline', on ? '#2e3040' : '#d5d5de');
  applyWallpaper(state.wallpaper);
  renderQS();
  toast(on ? 'Dark theme on' : 'Light theme on');
}
function toggleFlashlight() {
  state.flashlight = !state.flashlight;
  $('#wallpaperTint').style.background = state.flashlight
    ? 'radial-gradient(circle at 50% 50%, rgba(255,255,220,.35), rgba(0,0,0,.1))'
    : (state.darkMode ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)');
  renderQS();
  toast(state.flashlight ? '🔦 Flashlight on' : 'Flashlight off');
}
function pushNotification(icon, bg, title, text) {
  const key = title.toLowerCase().includes('message') ? 'messages' : title.toLowerCase().includes('gmail') ? 'mail' : title.toLowerCase().includes('calendar') ? 'calendar' : title.toLowerCase().includes('weather') ? 'weather' : 'settings';
  const n = { icon: appGlyph(key, 20), bg, title, text, time: fmtTime() };
  state.notifications.unshift(n);
  renderNotifications();
  if (!state.locked && !state.dnd) toast(`${title}: ${text}`, 3000);
}
function renderNotifications() {
  const html = state.notifications.length
    ? state.notifications.map(n => `
      <div class="notif-card">
        <div class="n-icon" style="background:${n.bg}">${n.icon}</div>
        <div class="n-body"><div class="n-title">${n.title}</div><div class="n-text">${n.text}</div></div>
        <span class="n-time">${n.time}</span>
      </div>`).join('')
    : `<p style="text-align:center;color:rgba(255,255,255,.45);padding:22px 0;font-size:13px">No notifications</p>`;
  $('#notifList').innerHTML = html;
  $('#lockNotifs').innerHTML = state.notifications.slice(0, 3).map(n => `
    <div class="notif-card" style="background:rgba(0,0,0,.35);backdrop-filter:blur(14px)">
      <div class="n-icon" style="background:${n.bg}">${n.icon}</div>
      <div class="n-body"><div class="n-title">${n.title}</div><div class="n-text">${n.text}</div></div>
      <span class="n-time">${n.time}</span>
    </div>`).join('');
}
function openShade() { renderQS(); renderNotifications(); $('#shade').classList.add('open'); }
function closeShade() { $('#shade').classList.remove('open'); }

/* ---------------- Lock / unlock ---------------- */
function lock() {
  state.locked = true;
  $('#lockScreen').classList.remove('unlocked');
  $('#lockScreen').style.display = 'flex';
  goHome();
  renderNotifications();
}
function unlock() {
  if (!state.locked) return;
  state.locked = false;
  $('#lockScreen').classList.add('unlocked');
  setTimeout(() => { $('#lockScreen').style.display = 'none'; }, 600);
  toast('Welcome back 👋');
}

/* ---------------- Boot ---------------- */
function boot() {
  const fill = $('#bootBarFill');
  let p = 0;
  const iv = setInterval(() => {
    p = Math.min(100, p + Math.random() * 22 + 8);
    fill.style.width = p + '%';
    if (p >= 100) {
      clearInterval(iv);
      setTimeout(() => {
        $('#bootScreen').classList.add('done');
        state.booted = true;
        setTimeout(() => {
          $('#bootScreen').style.display = 'none';
          // seed notifications
          pushNotification('💬', 'linear-gradient(135deg,#42a5f5,#1e88e5)', 'Messages', 'Mom: Dinner at 7? 🍝');
          pushNotification('✉️', 'linear-gradient(135deg,#ea4335,#c5221f)', 'Gmail', 'Your receipt from Google Store');
          pushNotification('📅', 'linear-gradient(135deg,#7986cb,#3f51b5)', 'Calendar', 'Design review in 30 min');
        }, 500);
      }, 350);
    }
  }, 260);
}

/* ---------------- Status bar / clock ---------------- */
function tickClock() {
  const t = fmtTime();
  $('#sbTime').textContent = t;
  $('#shadeTime').textContent = t;
  $('#cwTime').textContent = t;
  $('#cwDate').textContent = fmtFullDate();
  $('#lockTime').textContent = t;
  $('#lockDate').textContent = fmtFullDate();
  $('#shadeDate').textContent = fmtDate();
}
function tickBattery() {
  // slow drain
  if (Math.random() < 0.12 && state.battery > 5) state.battery--;
  $('#sbBattFill').style.width = state.battery + '%';
  $('#sbBattPct').textContent = state.battery;
  const capacity = DEVICE_UI[state.model]?.battery || 5050;
  $('#statBattery').textContent = `${Math.round(capacity * state.battery / 100)} mAh (${state.battery}%)`;
  if (state.battery <= 15) $('#sbBattFill').style.background = '#ff5252';
  else $('#sbBattFill').style.background = '#fff';
}

/* ---------------- Volume HUD ---------------- */
let volTimer;
function volumeGlyph(level) {
  const waves = level === 0 ? '' : level < 40 ? '<path d="M16 9a5 5 0 010 6" fill="none" stroke="currentColor" stroke-width="2"/>' : '<path d="M16 9a5 5 0 010 6m3-9a9 9 0 010 12" fill="none" stroke="currentColor" stroke-width="2"/>';
  const mute = level === 0 ? '<path d="m16 9 5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="2"/>' : '';
  return `<svg class="ui-icon" viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9z"/>${waves}${mute}</svg>`;
}
function showVolume(delta) {
  state.volume = clamp(state.volume + delta, 0, 100);
  $('#vhFill').style.width = state.volume + '%';
  $('#vhPct').textContent = state.volume + '%';
  $('#vhIcon').innerHTML = volumeGlyph(state.volume);
  $('#volumeHud').classList.add('show');
  clearTimeout(volTimer);
  volTimer = setTimeout(() => $('#volumeHud').classList.remove('show'), 1600);
}

/* ---------------- Power / screen ---------------- */
function setScreen(on) {
  state.screenOn = on;
  $('#screenOff').classList.toggle('on', !on);
  if (!on) { closeShade(); closeRecents(); }
}
function powerPress() {
  if (!state.screenOn) { setScreen(true); return; }
  $('#powerMenu').classList.add('open');
}

/* ---------------- Screenshot ---------------- */
function screenshot() {
  const flash = $('#flash');
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  const c = $('#shotCanvas'), ctx = c.getContext('2d');
  const w = WALLPAPERS[state.wallpaper];
  const g = ctx.createLinearGradient(0, 0, 412, 915);
  const cols = w.css.match(/#[0-9a-fA-F]{6}/g) || ['#203a43', '#7c8cf8'];
  g.addColorStop(0, cols[0]); g.addColorStop(1, cols[cols.length - 1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 412, 915);
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.font = '300 64px Roboto, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(fmtTime(), 206, 200);
  ctx.font = '16px Roboto, sans-serif';
  ctx.fillText(fmtFullDate(), 206, 230);
  ctx.font = '13px Roboto, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillText(`${DEVICE_UI[state.model]?.name || 'Android device'} · Android Simulator`, 206, 880);
  $('#shotModal').classList.add('open');
  toast('📸 Screenshot saved to Photos');
  state.photos.unshift({ emoji: '🖼️', grad: w.css, time: fmtTime() });
  if (winEls.photos) APP_RENDERERS.photos($(`#body-photos`), 'photos');
}

/* ---------------- Keyboard ---------------- */
let kbTarget = null;
function showKeyboard(input) {
  kbTarget = input;
  $('#keyboard').classList.add('show');
}
function hideKeyboard() { $('#keyboard').classList.remove('show'); kbTarget = null; }
function buildKeyboard() {
  const rows = $$('.kb-row[data-row]');
  rows.forEach(rowEl => {
    rowEl.innerHTML = rowEl.dataset.row.split('').map(ch =>
      `<button class="kb-key" data-key="${ch}">${ch}</button>`).join('');
  });
  $$('.kb-key').forEach(k => k.addEventListener('click', () => {
    if (!kbTarget) return;
    const key = k.dataset.key;
    if (key === 'backspace') kbTarget.value = kbTarget.value.slice(0, -1);
    else if (key === 'space') kbTarget.value += ' ';
    else if (key === 'enter') { kbTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); kbTarget.dispatchEvent(new Event('change')); }
    else if (key === 'shift') { /* caps toggle visual */ k.classList.toggle('active'); }
    else kbTarget.value += key;
    kbTarget.dispatchEvent(new Event('input'));
  }));
}
/* On touch devices show the on-screen keyboard; on PC/laptop let the
   physical keyboard type directly (no popup keyboard). */
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
function bindInputs(root) {
  $$('input[type="text"], input:not([type])', root).forEach(inp => {
    inp.addEventListener('focus', () => { if (IS_TOUCH) showKeyboard(inp); });
    inp.addEventListener('blur', () => setTimeout(hideKeyboard, 150));
    // physical keyboard in use -> hide the on-screen keyboard
    inp.addEventListener('keydown', e => {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') hideKeyboard();
    });
  });
}

/* ---------- Back action (shared by nav button, Esc, right-click) ---------- */
function doBack() {
  if ($('#shotModal').classList.contains('open')) return $('#shotModal').classList.remove('open');
  if ($('#keyboard').classList.contains('show')) return hideKeyboard();
  if ($('#shade').classList.contains('open')) return closeShade();
  if ($('#appDrawer').classList.contains('open')) return closeDrawer();
  if ($('#recents').classList.contains('open')) return closeRecents();
  if ($('#powerMenu').classList.contains('open')) return $('#powerMenu').classList.remove('open');
  if (state.currentApp) closeApp(state.currentApp);
}

/* ---------- Fullscreen (PC/laptop) ---------- */
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen not available'));
}

/* ---------- Keyboard shortcuts (PC/laptop) ---------- */
function initKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable;
    if (e.key === 'Escape') {
      if ($('#viewer3d').classList.contains('open')) { window.closeViewer3d?.(); return; }
      if (typing) { document.activeElement.blur(); hideKeyboard(); return; }
      doBack();
      return;
    }
    if (typing) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Home') { e.preventDefault(); goHome(); }
    else if (k === 'v') window.openViewer3d?.();
    else if (k === 's') screenshot();
    else if (k === 'p') powerPress();
    else if (k === 'f') toggleFullscreen();
  });
}

/* ---------- Auto-fit phone to viewport (PC/laptop + mobile) ---------- */
function fitPhone() {
  const phone = $('#phone');
  if (!phone || phone.classList.contains('landscape')) return;
  const panelW = innerWidth > 900 ? 320 : 0;
  const availW = innerWidth - panelW - 32;
  const availH = innerHeight - 32;
  const s = Math.min(1.06, availH / 937, availW / 434);
  document.documentElement.style.setProperty('--scale', Math.max(0.3, s));
}

const DEVICE_UI = {
  pixel: { name: 'Pixel 8 Pro', os: 'Android 15 · Pixel UI', chipset: 'Google Tensor G3', display: '6.7-inch LTPO OLED · 120Hz', battery: 5050, ram: '12 GB', frame: 'linear-gradient(145deg,#3a3d47,#1a1b21 40%,#2c2e37 70%,#14151a)', radius: '54px' },
  galaxy: { name: 'Galaxy S24 Ultra', os: 'Android · One UI', chipset: 'Snapdragon 8 Gen 3 for Galaxy', display: '6.8-inch Dynamic AMOLED 2X · 120Hz', battery: 5000, ram: '12 GB', frame: 'linear-gradient(145deg,#73777d,#292b30 45%,#111216)', radius: '36px' },
  s26ultra: { name: 'Galaxy S26 Ultra', os: 'Android · One UI', chipset: 'Flagship mobile SoC (simulated)', display: '6.9-inch Dynamic AMOLED · 120Hz', battery: 5000, ram: '12 GB', frame: 'linear-gradient(145deg,#7d8791,#282b31 45%,#101216)', radius: '38px' },
  nothing: { name: 'Nothing Phone (2)', os: 'Nothing OS · Android', chipset: 'Snapdragon 8+ Gen 1', display: '6.7-inch LTPO OLED · 120Hz', battery: 4700, ram: '12 GB', frame: 'linear-gradient(145deg,#f0f1f2,#aeb2b7 48%,#dedfe1)', radius: '30px' },
};
function applyDeviceModel(model, notify = true) {
  const cfg = DEVICE_UI[model];
  if (!cfg) return;
  state.model = model;
  window.__androidModel = model;
  document.body.dataset.device = model;
  $('#deviceTitle').textContent = cfg.name;
  $('#deviceSubtitle').textContent = cfg.os;
  $('#statDisplay').textContent = cfg.display;
  $('#statChip').textContent = cfg.chipset;
  $('#statRam').textContent = cfg.ram;
  $('#statAndroid').textContent = cfg.os;
  $('#bootText').textContent = model === 'pixel' ? 'Google' : model === 'nothing' ? 'NOTHING' : 'SAMSUNG';
  document.title = `${cfg.name} — Android Simulator`;
  const phone = $('#phone');
  phone.style.borderRadius = cfg.radius;
  phone.style.background = cfg.frame;
  $$('.pill-btn[data-model]').forEach(b => b.classList.toggle('active', b.dataset.model === model));
  if (state.currentApp === 'camera') APP_RENDERERS.camera($('#body-camera'));
  if (state.currentApp === 'settings') APP_RENDERERS.settings($('#body-settings'));
  if (notify) {
    window.dispatchEvent(new CustomEvent('android-model-change', { detail: model }));
    toast(`${cfg.name} selected`);
  }
}

/* ---------------- Gestures ---------------- */
function initGestures() {
  const screen = $('#screen');
  let startY = null, startX = null, dragging = false, mode = null;

  screen.addEventListener('pointerdown', e => {
    if (!state.screenOn || !state.booted) return;
    startY = e.clientY; startX = e.clientX; dragging = true; mode = null;
  });
  screen.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dy = e.clientY - startY;
    const dx = e.clientX - startX;
    // swipe down from top -> shade
    if (startY < 90 && dy > 30 && !$('#shade').classList.contains('open')) { mode = 'shade'; openShade(); }
    // swipe up from bottom -> home / drawer
    if (startY > window.innerHeight - 140 && dy < -40) {
      if (state.locked) { mode = 'unlock'; }
      else if (state.currentApp) { mode = 'home'; goHome(); }
      else if (!$('#appDrawer').classList.contains('open')) { mode = 'drawer'; openDrawer(); }
      dragging = false;
    }
    // swipe down to close shade
    if ($('#shade').classList.contains('open') && dy > 60 && startY < 200) { closeShade(); dragging = false; }
  });
  screen.addEventListener('pointerup', e => {
    if (mode === 'unlock') unlock();
    dragging = false; startY = null;
  });

  // lock screen swipe / fingerprint
  $('#lockFingerprint').addEventListener('click', unlock);
  $('#lockScreen').addEventListener('pointerdown', e => {
    const y0 = e.clientY;
    const h = ev => {
      if (y0 - ev.clientY > 70) { unlock(); cleanup(); }
    };
    const cleanup = () => { window.removeEventListener('pointermove', h); window.removeEventListener('pointerup', cleanup); };
    window.addEventListener('pointermove', h);
    window.addEventListener('pointerup', cleanup);
  });

  // drawer drag handle
  $('.drawer-handle').addEventListener('click', closeDrawer);
  $('#drawerSearchInput').addEventListener('input', e => renderDrawer(e.target.value));

  // nav bar
  $('#navHome').addEventListener('click', goHome);
  $('#navBack').addEventListener('click', doBack);
  // PC: right-click on the phone = Back
  screen.addEventListener('contextmenu', e => { e.preventDefault(); doBack(); });
  $('#navRecents').addEventListener('click', () => {
    $('#recents').classList.contains('open') ? closeRecents() : openRecents();
  });
  $('#recentsClear').addEventListener('click', () => {
    [...state.openApps].forEach(closeApp);
    closeRecents();
  });

  // shade buttons
  $('#shadeSettingsBtn').addEventListener('click', () => { closeShade(); openApp('settings'); });
  $('#shadePowerBtn').addEventListener('click', () => { closeShade(); $('#powerMenu').classList.add('open'); });
  $('#brightnessSlider').addEventListener('input', e => {
    state.brightness = +e.target.value;
    $('#wallpaperTint').style.background = `rgba(0,0,0,${(100 - state.brightness) / 220})`;
  });

  // hardware buttons
  $('#hwPower').addEventListener('click', powerPress);
  $('#hwVolUp').addEventListener('click', () => showVolume(10));
  $('#hwVolDown').addEventListener('click', () => showVolume(-10));

  // power menu
  $('#pmCancel').addEventListener('click', () => $('#powerMenu').classList.remove('open'));
  $('#pmPowerOff').addEventListener('click', () => { $('#powerMenu').classList.remove('open'); setScreen(false); toast('Screen off — press Power to wake'); });
  $('#pmRestart').addEventListener('click', () => {
    $('#powerMenu').classList.remove('open');
    $('#bootScreen').style.display = 'flex'; $('#bootScreen').classList.remove('done');
    $('#bootBarFill').style.width = '0%';
    lock(); boot();
  });
  $('#pmEmergency').addEventListener('click', () => { $('#powerMenu').classList.remove('open'); toast('🚨 Emergency SOS — help is on the way'); });

  // side panel controls
  $('#powerBtn').addEventListener('click', powerPress);
  $('#screenshotBtn').addEventListener('click', screenshot);
  $('#fsBtn').addEventListener('click', toggleFullscreen);
  $('#shotClose').addEventListener('click', () => $('#shotModal').classList.remove('open'));
  $('#rotateBtn').addEventListener('click', () => {
    $('#phone').classList.toggle('landscape');
    toast($('#phone').classList.contains('landscape') ? 'Landscape' : 'Portrait');
  });
  $$('.pill-btn[data-model]').forEach(b => b.addEventListener('click', () => applyDeviceModel(b.dataset.model)));

  // lock shortcuts
  $('#lockFlash').addEventListener('click', e => { e.stopPropagation(); toggleFlashlight(); });
  $('#lockCamera').addEventListener('click', e => { e.stopPropagation(); unlock(); setTimeout(() => openApp('camera'), 350); });

  // search bar
  $('#searchBar').addEventListener('click', () => { openDrawer(); setTimeout(() => $('#drawerSearchInput').focus(), 400); });
  $('#clockWidget').addEventListener('click', () => openApp('clock'));

  // 3D tilt on desktop
  const stage = $('#stage'), wrap = $('#phoneWrap');
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    wrap.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
  });
  stage.addEventListener('pointerleave', () => { wrap.style.transform = 'rotateY(0) rotateX(0)'; });
}

/* ============================================================
   APP RENDERERS
   ============================================================ */
const APP_RENDERERS = {};

/* ---------- Phone ---------- */
const CONTACTS = [
  { name: 'Mom', phone: '(555) 010-2030', color: '#e91e63' },
  { name: 'Alex Rivera', phone: '(555) 014-7788', color: '#3f51b5' },
  { name: 'Sam Chen', phone: '(555) 019-3344', color: '#009688' },
  { name: 'Jordan Lee', phone: '(555) 012-9900', color: '#ff9800' },
  { name: 'Taylor Kim', phone: '(555) 017-5566', color: '#9c27b0' },
  { name: 'Casey Morgan', phone: '(555) 011-2233', color: '#4caf50' },
];
APP_RENDERERS.phone = (body) => {
  body.innerHTML = `
    <div class="clock-tabs" id="phTabs">
      <button class="active" data-t="dialer">Keypad</button>
      <button data-t="contacts">Contacts</button>
      <button data-t="recents">Recents</button>
    </div>
    <div id="phDialer">
      <div class="dialer-display" id="dialDisplay"></div>
      <div class="dialer-grid" id="dialGrid"></div>
      <button class="call-btn" id="callBtn">📞</button>
    </div>
    <div id="phContacts" style="display:none"></div>
    <div id="phRecents" style="display:none"></div>`;
  const keys = ['1','2','3','4','5','6','7','8','9','*','0','#'];
  const subs = {'2':'ABC','3':'DEF','4':'GHI','5':'JKL','6':'MNO','7':'PQRS','8':'TUV','9':'WXYZ'};
  $('#dialGrid', body).innerHTML = keys.map(k =>
    `<button class="dialer-key" data-k="${k}">${k}${subs[k] ? `<small>${subs[k]}</small>` : ''}</button>`).join('');
  let num = '';
  const disp = $('#dialDisplay', body);
  $$('.dialer-key', body).forEach(b => b.addEventListener('click', () => {
    num += b.dataset.k; disp.textContent = num;
  }));
  $('#callBtn', body).addEventListener('click', () => startCall(num || '(555) 010-2030', 'Unknown'));
  $('#phContacts', body).innerHTML = CONTACTS.map(c => `
    <div class="contact-row" data-name="${c.name}" data-phone="${c.phone}">
      <div class="avatar" style="background:${c.color}">${c.name[0]}</div>
      <div class="row-main"><div class="row-title">${c.name}</div><div class="row-sub">${c.phone}</div></div>
      <span>📞</span>
    </div>`).join('');
  $$('.contact-row', body).forEach(r => r.addEventListener('click', () => startCall(r.dataset.phone, r.dataset.name)));
  $('#phRecents', body).innerHTML = CONTACTS.slice(0, 4).map((c, i) => `
    <div class="contact-row" data-name="${c.name}" data-phone="${c.phone}">
      <div class="avatar" style="background:${c.color}">${c.name[0]}</div>
      <div class="row-main"><div class="row-title">${c.name}</div><div class="row-sub">${i % 2 ? 'Incoming' : 'Outgoing'} · ${i + 2} min ago</div></div>
    </div>`).join('');
  $$('#phRecents .contact-row', body).forEach(r => r.addEventListener('click', () => startCall(r.dataset.phone, r.dataset.name)));
  $$('#phTabs button', body).forEach(b => b.addEventListener('click', () => {
    $$('#phTabs button', body).forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    $('#phDialer', body).style.display = b.dataset.t === 'dialer' ? 'block' : 'none';
    $('#phContacts', body).style.display = b.dataset.t === 'contacts' ? 'block' : 'none';
    $('#phRecents', body).style.display = b.dataset.t === 'recents' ? 'block' : 'none';
  }));
};
function startCall(phone, name) {
  const win = winEls.phone;
  if (!win) return;
  const body = $('#body-phone', win);
  const c = CONTACTS.find(x => x.name === name) || { color: '#5c6bc0' };
  body.innerHTML = `
    <div class="incall">
      <div class="ic-avatar" style="background:${c.color}">${(name || '?')[0]}</div>
      <div class="ic-name">${name}</div>
      <div class="ic-status">${phone}</div>
      <div class="ic-timer" id="callTimer">00:00</div>
      <div class="incall-btns">
        <button id="muteBtn">🎙️</button>
        <button id="endCall" class="end-call">📞</button>
        <button id="spkBtn">🔊</button>
      </div>
    </div>`;
  let s = 0;
  const iv = setInterval(() => {
    s++;
    const el = $('#callTimer', win);
    if (!el) { clearInterval(iv); return; }
    el.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  }, 1000);
  $('#endCall', win).addEventListener('click', () => {
    clearInterval(iv);
    toast(`Call ended · ${pad(Math.floor(s / 60))}:${pad(s % 60)}`);
    APP_RENDERERS.phone(body);
  });
  $('#muteBtn', win).addEventListener('click', e => { e.target.textContent = e.target.textContent === '🎙️' ? '🔇' : '🎙️'; toast('Muted'); });
  $('#spkBtn', win).addEventListener('click', () => toast('Speaker on'));
}

/* ---------- Messages ---------- */
const THREADS = [
  { name: 'Mom', color: '#e91e63', msgs: [
    { from: 'them', text: 'Hey sweetie! How are you? 💛' },
    { from: 'me', text: 'Great! Just got a new phone 📱' },
    { from: 'them', text: 'Ooh nice! Dinner Sunday at 7?' },
    { from: 'me', text: 'Wouldn\'t miss it! 🍝' },
  ], unread: 2 },
  { name: 'Alex Rivera', color: '#3f51b5', msgs: [
    { from: 'them', text: 'Did you see the game last night??' },
    { from: 'me', text: 'Insane ending! 🏀' },
  ], unread: 1 },
  { name: 'Sam Chen', color: '#009688', msgs: [
    { from: 'them', text: 'Sending you the files now 📎' },
  ], unread: 0 },
];
const AUTO_REPLIES = ['Haha totally! 😄', 'Sounds good 👍', 'Let me check and get back to you', 'Nice! 📱', 'For real?? 😮', 'Okay perfect, see you then!'];
APP_RENDERERS.messages = (body) => {
  body.innerHTML = `<div id="msgList"></div><button class="fab" id="newMsg">✏️ New</button>`;
  const list = $('#msgList', body);
  function renderList() {
    list.innerHTML = THREADS.map((t, i) => `
      <div class="msg-row" data-i="${i}">
        <div class="avatar" style="background:${t.color}">${t.name[0]}</div>
        <div class="row-main">
          <div class="row-title">${t.name}</div>
          <div class="row-sub">${t.msgs[t.msgs.length - 1].text}</div>
        </div>
        ${t.unread ? `<span class="unread-dot"></span>` : ''}
        <span class="row-time">${t.unread ? 'now' : '2h'}</span>
      </div>`).join('');
    $$('.msg-row', list).forEach(r => r.addEventListener('click', () => openThread(+r.dataset.i)));
  }
  function openThread(i) {
    const t = THREADS[i];
    t.unread = 0;
    body.innerHTML = `
      <div class="chat-area">
        <div class="chat-messages" id="chatMsgs">
          ${t.msgs.map(m => `<div class="bubble ${m.from}">${m.text}</div>`).join('')}
        </div>
        <div class="chat-input-row">
          <input type="text" id="chatInput" placeholder="Message ${t.name}…" autocomplete="off">
          <button class="chat-send" id="chatSend">➤</button>
        </div>
      </div>`;
    bindInputs(body);
    const msgs = $('#chatMsgs', body);
    msgs.scrollTop = msgs.scrollHeight;
    const send = () => {
      const inp = $('#chatInput', body);
      const v = inp.value.trim();
      if (!v) return;
      t.msgs.push({ from: 'me', text: v });
      msgs.insertAdjacentHTML('beforeend', `<div class="bubble me">${v}</div>`);
      msgs.scrollTop = msgs.scrollHeight;
      inp.value = '';
      setTimeout(() => {
        const reply = AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)];
        t.msgs.push({ from: 'them', text: reply });
        if (winEls.messages && state.currentApp === 'messages') {
          msgs.insertAdjacentHTML('beforeend', `<div class="bubble them">${reply}</div>`);
          msgs.scrollTop = msgs.scrollHeight;
        }
      }, 1400);
    };
    $('#chatSend', body).addEventListener('click', send);
    $('#chatInput', body).addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  }
  $('#newMsg', body).addEventListener('click', () => toast('New conversation'));
  renderList();
};

/* ---------- Camera ---------- */
APP_RENDERERS.camera = (body) => {
  const modeSets = {
    pixel: ['Night Sight', 'Portrait', 'Photo', 'Video', 'Panorama'],
    galaxy: ['Portrait', 'Pro', 'Photo', 'Video', 'More'],
    s26ultra: ['Portrait', 'Pro', '200MP', 'Video', 'More'],
    nothing: ['Portrait', 'Photo', 'Video', 'Time-lapse'],
  };
  const modes = modeSets[state.model] || modeSets.pixel;
  const sceneMarkup = `<svg viewBox="0 0 420 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="camSky" x2="0" y2="1"><stop stop-color="#739dc4"/><stop offset="1" stop-color="#f5c58d"/></linearGradient></defs><rect width="420" height="640" fill="url(#camSky)"/><circle cx="310" cy="150" r="55" fill="#ffe2a5" opacity=".9"/><path d="M0 390 105 235l96 140 82-112 137 151v226H0z" fill="#536f70"/><path d="m0 455 125-116 98 120 94-82 103 92v171H0z" fill="#283d41"/><path d="M0 510q115-45 210 0t210 0v130H0z" fill="#426875"/></svg>`;
  body.innerHTML = `
    <div class="camera-view device-camera-${state.model}">
      <div class="camera-preview" id="camPreview">
        <div class="camera-scene" id="camScene" data-scene="0">${sceneMarkup}</div>
        <div class="camera-grid-lines"></div>
        <div class="camera-top-controls">
          <button class="cam-flip" id="camFlashBtn" aria-label="Toggle flash">${systemGlyph('flash')}</button>
          <button class="cam-flip" id="camTimerBtn" aria-label="Set timer">${appGlyph('clock', 20)}</button>
        </div>
      </div>
      <div class="camera-controls">
        <div class="camera-modes" id="camModes">${modes.map((m, i) => `<span data-m="${m}" class="${m === (state.model === 's26ultra' ? '200MP' : 'Photo') ? 'active' : ''}">${m}</span>`).join('')}</div>
        <div class="camera-shutter-row">
          <div class="cam-thumb" id="camThumb"></div>
          <button class="shutter" id="shutterBtn" aria-label="Take photo"></button>
          <button class="cam-flip" id="flipBtn" aria-label="Switch camera">${systemGlyph('rotate')}</button>
        </div>
      </div>
    </div>`;
  let si = 0, flash = false;
  $('#flipBtn', body).addEventListener('click', () => {
    si = (si + 1) % 4;
    $('#camScene', body).dataset.scene = si;
    toast('Camera flipped');
  });
  $('#camFlashBtn', body).addEventListener('click', e => {
    flash = !flash;
    e.target.style.background = flash ? '#ffd54f' : 'rgba(255,255,255,.15)';
    toast(flash ? 'Flash on' : 'Flash off');
  });
  $('#camTimerBtn', body).addEventListener('click', () => toast('3s timer set'));
  $$('#camModes span', body).forEach(s => s.addEventListener('click', () => {
    $$('#camModes span', body).forEach(x => x.classList.remove('active'));
    s.classList.add('active');
    toast(s.dataset.m + ' mode');
  }));
  $('#shutterBtn', body).addEventListener('click', () => {
    const f = $('#flash');
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    const grads = [
      'linear-gradient(160deg,#1a2a4a,#6a8aaa 60%,#c8a878)',
      'linear-gradient(160deg,#2b1055,#ff8a65)',
      'linear-gradient(160deg,#0b2e1f,#4ade80)',
      'linear-gradient(160deg,#000428,#00c9a7)',
    ];
    const g = grads[Math.floor(Math.random() * grads.length)];
    state.photos.unshift({ emoji: '', grad: g, time: fmtTime() });
    $('#camThumb', body).style.background = g;
    toast('Saved to Photos');
    if (navigator.vibrate) navigator.vibrate(30);
  });
};

/* ---------- Photos ---------- */
const STOCK_PHOTOS = [
  { emoji: '🏖️', grad: 'linear-gradient(160deg,#29b6f6,#fff9c4)' },
  { emoji: '🐶', grad: 'linear-gradient(160deg,#ffcc80,#ff8a65)' },
  { emoji: '🌅', grad: 'linear-gradient(160deg,#5e35b1,#ff7043)' },
  { emoji: '🎂', grad: 'linear-gradient(160deg,#f48fb1,#ce93d8)' },
  { emoji: '🏔️', grad: 'linear-gradient(160deg,#90caf9,#e1bee7)' },
  { emoji: '🌸', grad: 'linear-gradient(160deg,#f8bbd0,#fff3e0)' },
  { emoji: '🚗', grad: 'linear-gradient(160deg,#78909c,#cfd8dc)' },
  { emoji: '🍕', grad: 'linear-gradient(160deg,#ffab91,#ffe082)' },
  { emoji: '🎸', grad: 'linear-gradient(160deg,#b39ddb,#f48fb1)' },
];
APP_RENDERERS.photos = (body) => {
  const all = [...state.photos, ...STOCK_PHOTOS];
  body.innerHTML = `
    <div class="photos-grid" id="photosGrid">
      ${all.map((p, i) => `<div class="photo-cell" data-i="${i}" style="background:${p.grad};display:grid;place-items:center;font-size:34px">${p.emoji}</div>`).join('')}
    </div>
    <div class="photo-viewer" id="photoViewer">
      <div class="pv-img" id="pvImg"></div>
      <div class="pv-bar">
        <button id="pvShare">↗️</button><button id="pvFav">❤️</button>
        <button id="pvDel">🗑️</button><button id="pvClose">✕</button>
      </div>
    </div>`;
  $$('.photo-cell', body).forEach(c => c.addEventListener('click', () => {
    const p = all[+c.dataset.i];
    const pv = $('#pvImg', body);
    pv.style.background = p.grad;
    pv.textContent = p.emoji;
    $('#photoViewer', body).classList.add('open');
  }));
  $('#pvClose', body).addEventListener('click', () => $('#photoViewer', body).classList.remove('open'));
  $('#pvShare', body).addEventListener('click', () => toast('Shared via Nearby Share'));
  $('#pvFav', body).addEventListener('click', e => { e.target.textContent = e.target.textContent === '❤️' ? '🤍' : '❤️'; });
  $('#pvDel', body).addEventListener('click', () => { $('#photoViewer', body).classList.remove('open'); toast('Moved to trash'); });
};

/* ---------- Clock ---------- */
APP_RENDERERS.clock = (body) => {
  body.innerHTML = `
    <div class="clock-tabs" id="ckTabs">
      <button class="active" data-t="world">World</button>
      <button data-t="stop">Stopwatch</button>
      <button data-t="timer">Timer</button>
      <button data-t="alarm">Alarms</button>
    </div>
    <div id="ckWorld"></div>
    <div id="ckStop" style="display:none">
      <div class="big-timer" id="stopTime">00:00.0</div>
      <div class="timer-btns">
        <button class="btn-ghost" id="stopLap">Lap</button>
        <button class="btn-primary" id="stopToggle">Start</button>
      </div>
      <div id="lapList" style="padding:14px 20px"></div>
    </div>
    <div id="ckTimer" style="display:none">
      <div class="big-timer" id="timerTime">05:00</div>
      <div class="timer-btns">
        <button class="btn-ghost" id="timerReset">Reset</button>
        <button class="btn-primary" id="timerToggle">Start</button>
      </div>
      <div style="display:flex;justify-content:center;gap:8px;margin-top:16px">
        ${[1, 5, 10, 15].map(m => `<button class="btn-ghost" data-min="${m}" style="padding:8px 16px;border-radius:999px;border:none;color:#fff;cursor:pointer">${m}m</button>`).join('')}
      </div>
    </div>
    <div id="ckAlarm" style="display:none"></div>`;
  const cities = [
    { name: 'Athens', tz: 'Europe/Athens' }, { name: 'New York', tz: 'America/New_York' },
    { name: 'London', tz: 'Europe/London' }, { name: 'Tokyo', tz: 'Asia/Tokyo' },
    { name: 'Sydney', tz: 'Australia/Sydney' }, { name: 'San Francisco', tz: 'America/Los_Angeles' },
  ];
  const worldEl = $('#ckWorld', body);
  function renderWorld() {
    worldEl.innerHTML = cities.map(c => {
      const t = new Date().toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', minute: '2-digit' });
      return `<div class="contact-row"><div class="row-main"><div class="row-title">${c.name}</div><div class="row-sub">Today</div></div><span style="font-size:20px;font-weight:300">${t}</span></div>`;
    }).join('');
  }
  renderWorld();
  setInterval(() => { if (winEls.clock) renderWorld(); }, 30000);

  // stopwatch
  let swStart = null, swElapsed = 0, swIv = null;
  const swEl = $('#stopTime', body);
  const fmtSw = ms => `${pad(Math.floor(ms / 60000))}:${pad(Math.floor(ms / 1000) % 60)}.${Math.floor(ms / 100) % 10}`;
  $('#stopToggle', body).addEventListener('click', e => {
    if (swIv) { clearInterval(swIv); swIv = null; swElapsed += Date.now() - swStart; e.target.textContent = 'Resume'; }
    else {
      swStart = Date.now();
      swIv = setInterval(() => { swEl.textContent = fmtSw(swElapsed + Date.now() - swStart); }, 50);
      e.target.textContent = 'Pause';
    }
  });
  $('#stopLap', body).addEventListener('click', () => {
    $('#lapList', body).insertAdjacentHTML('afterbegin', `<div class="day-row"><span>Lap</span><b>${swEl.textContent}</b></div>`);
  });

  // timer
  let tLeft = 300, tIv = null;
  const tEl = $('#timerTime', body);
  const fmtT = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  $$('#ckTimer [data-min]', body).forEach(b => b.addEventListener('click', () => {
    tLeft = +b.dataset.min * 60; tEl.textContent = fmtT(tLeft);
  }));
  $('#timerToggle', body).addEventListener('click', e => {
    if (tIv) { clearInterval(tIv); tIv = null; e.target.textContent = 'Start'; return; }
    e.target.textContent = 'Pause';
    tIv = setInterval(() => {
      tLeft--;
      tEl.textContent = fmtT(Math.max(0, tLeft));
      if (tLeft <= 0) { clearInterval(tIv); tIv = null; e.target.textContent = 'Start'; toast('⏰ Timer done!'); }
    }, 1000);
  });
  $('#timerReset', body).addEventListener('click', () => {
    clearInterval(tIv); tIv = null; tLeft = 300; tEl.textContent = '05:00';
    $('#timerToggle', body).textContent = 'Start';
  });

  $('#ckAlarm', body).innerHTML = [
    { t: '7:00 AM', label: 'Wake up', on: true }, { t: '8:30 AM', label: 'Gym', on: true },
    { t: '9:00 PM', label: 'Read', on: false },
  ].map(a => `<div class="setting-row"><div class="row-main"><div class="row-title">${a.t}</div><div class="row-sub">${a.label}</div></div><div class="toggle ${a.on ? 'on' : ''}"></div></div>`).join('');
  $$('#ckAlarm .toggle', body).forEach(t => t.addEventListener('click', () => t.classList.toggle('on')));

  $$('#ckTabs button', body).forEach(b => b.addEventListener('click', () => {
    $$('#ckTabs button', body).forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    const map = { world: 'ckWorld', stop: 'ckStop', timer: 'ckTimer', alarm: 'ckAlarm' };
    Object.values(map).forEach(id => $(`#${id}`, body).style.display = 'none');
    $(`#${map[b.dataset.t]}`, body).style.display = 'block';
  }));
};

/* ---------- Calculator ---------- */
APP_RENDERERS.calc = (body) => {
  body.innerHTML = `
    <div class="calc-sub" id="calcSub"></div>
    <div class="calc-display" id="calcDisp">0</div>
    <div class="calc-grid" id="calcGrid"></div>`;
  const keys = [
    ['C', 'fn'], ['⌫', 'fn'], ['%', 'fn'], ['÷', 'op'],
    ['7', ''], ['8', ''], ['9', ''], ['×', 'op'],
    ['4', ''], ['5', ''], ['6', ''], ['−', 'op'],
    ['1', ''], ['2', ''], ['3', ''], ['+', 'op'],
    ['±', 'fn'], ['0', ''], ['.', ''], ['=', 'eq'],
  ];
  $('#calcGrid', body).innerHTML = keys.map(([k, c]) =>
    `<button class="calc-key ${c}" data-k="${k}">${k}</button>`).join('');
  let cur = '0', prev = null, op = null, fresh = true;
  const disp = $('#calcDisp', body), sub = $('#calcSub', body);
  const show = () => { disp.textContent = cur; sub.textContent = prev !== null && op ? `${prev} ${op}` : ''; };
  const calc = (a, b, o) => {
    a = parseFloat(a); b = parseFloat(b);
    return o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : o === '÷' ? (b === 0 ? NaN : a / b) : b;
  };
  $$('.calc-key', body).forEach(btn => btn.addEventListener('click', () => {
    const k = btn.dataset.k;
    if (/\d/.test(k)) { cur = fresh || cur === '0' ? k : cur + k; fresh = false; }
    else if (k === '.') { if (!cur.includes('.')) cur += '.'; fresh = false; }
    else if (k === 'C') { cur = '0'; prev = null; op = null; fresh = true; }
    else if (k === '⌫') { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
    else if (k === '±') { cur = String(-parseFloat(cur)); }
    else if (k === '%') { cur = String(parseFloat(cur) / 100); }
    else if (k === '=') {
      if (prev !== null && op) {
        const r = calc(prev, cur, op);
        cur = isNaN(r) ? 'Error' : String(Math.round(r * 1e10) / 1e10);
        prev = null; op = null; fresh = true;
      }
    } else {
      if (prev !== null && op && !fresh) {
        const r = calc(prev, cur, op);
        prev = String(r);
      } else prev = cur;
      op = k; fresh = true;
    }
    show();
  }));
};

/* ---------- Settings ---------- */
APP_RENDERERS.settings = (body) => {
  body.innerHTML = `
    <div class="setting-group">Device</div>
    <div class="setting-group">${state.model === 'galaxy' || state.model === 's26ultra' ? 'Connections' : 'Device'}</div>
    <div class="setting-row" data-go="wallpaper"><div class="s-icon" style="background:#7c8cf8">${appGlyph('photos', 21)}</div><div class="row-main"><div class="row-title">Wallpaper & style</div><div class="row-sub">${state.model === 'nothing' ? 'Glyphs & personalization' : state.model === 'pixel' ? 'Material You colors' : 'Wallpapers and themes'}</div></div><span class="chev">›</span></div>
    <div class="setting-row"><div class="s-icon" style="background:#42a5f5">${systemGlyph('wifi')}</div><div class="row-main"><div class="row-title">Network & internet</div><div class="row-sub">${state.wifi ? 'Wi-Fi · HomeNet' : 'Wi-Fi off'}</div></div><span class="chev">›</span></div>
    <div class="setting-row"><div class="s-icon" style="background:#66bb6a">${systemGlyph('battery')}</div><div class="row-main"><div class="row-title">Battery</div><div class="row-sub">${state.battery}% · Battery saver off</div></div><span class="chev">›</span></div>
    <div class="setting-row"><div class="s-icon" style="background:#ab47bc">${systemGlyph('dnd')}</div><div class="row-main"><div class="row-title">Notifications</div><div class="row-sub">3 apps</div></div><span class="chev">›</span></div>
    <div class="setting-group">Preferences</div>
    <div class="setting-row"><div class="s-icon" style="background:#ffa726">${systemGlyph('dark')}</div><div class="row-main"><div class="row-title">Dark theme</div></div><div class="toggle ${state.darkMode ? 'on' : ''}" id="setDark"></div></div>
    <div class="setting-row"><div class="s-icon" style="background:#26a69a">${systemGlyph('flash')}</div><div class="row-main"><div class="row-title">Flashlight</div></div><div class="toggle ${state.flashlight ? 'on' : ''}" id="setFlash"></div></div>
    <div class="setting-row"><div class="s-icon" style="background:#ef5350">${systemGlyph('dnd')}</div><div class="row-main"><div class="row-title">Do Not Disturb</div></div><div class="toggle ${state.dnd ? 'on' : ''}" id="setDnd"></div></div>
    <div class="setting-group">System</div>
    <div class="setting-row" data-go="about"><div class="s-icon" style="background:#78909c">${appGlyph('settings', 21)}</div><div class="row-main"><div class="row-title">About phone</div><div class="row-sub">${DEVICE_UI[state.model].name}</div></div><span class="chev">›</span></div>
    <div id="setDetail" style="display:none"></div>`;
  $('#setDark', body).addEventListener('click', e => { setDarkMode(!state.darkMode); e.target.classList.toggle('on', state.darkMode); });
  $('#setFlash', body).addEventListener('click', e => { toggleFlashlight(); e.target.classList.toggle('on', state.flashlight); });
  $('#setDnd', body).addEventListener('click', e => { state.dnd = !state.dnd; e.target.classList.toggle('on', state.dnd); toast(state.dnd ? 'DND on' : 'DND off'); });

  const detail = $('#setDetail', body);
  $$('.setting-row[data-go]', body).forEach(r => r.addEventListener('click', () => {
    detail.style.display = 'block';
    if (r.dataset.go === 'wallpaper') {
      detail.innerHTML = `<div class="setting-group">Wallpaper (changes Material You)</div>
        <div class="wallpaper-grid">${Object.entries(WALLPAPERS).map(([id, w]) =>
          `<div class="wallpaper-opt ${state.wallpaper === id ? 'selected' : ''}" data-w="${id}" style="background:${w.css}"><span>${w.name}</span></div>`).join('')}
        </div>`;
      $$('.wallpaper-opt', detail).forEach(o => o.addEventListener('click', () => {
        applyWallpaper(o.dataset.w);
        $$('.wallpaper-opt', detail).forEach(x => x.classList.remove('selected'));
        o.classList.add('selected');
        toast(`Wallpaper: ${WALLPAPERS[o.dataset.w].name}`);
      }));
    } else {
      detail.innerHTML = `<div class="setting-group">About</div>
        <div style="padding:16px 20px;line-height:2;font-size:14px">
          <div>Device: <b>${DEVICE_UI[state.model].name}</b></div>
          <div>Software: <b>${DEVICE_UI[state.model].os}</b></div>
          <div>Build: <b>${state.model === 'pixel' ? 'AP3A.241105.008' : state.model === 'nothing' ? 'Nothing OS simulation' : 'One UI simulation'}</b></div>
          <div>Chip: <b>${DEVICE_UI[state.model].chipset}</b></div>
          <div>Display: <b>${DEVICE_UI[state.model].display}</b></div>
          <div>RAM: <b>${DEVICE_UI[state.model].ram}</b> · Storage: <b>256 GB</b></div>
          <div>Battery: <b>${DEVICE_UI[state.model].battery} mAh</b></div>
          <div>Simulator: <b>The Android Simulation</b></div>
        </div>`;
    }
    detail.scrollIntoView({ behavior: 'smooth' });
  }));
};

/* ---------- Chrome ---------- */
const PAGES = {
  'google.com': { title: 'Google', html: `<h1>Google</h1><p>Search the world's information, including webpages, images, videos and more.</p><p style="margin-top:14px;background:#f1f3f4;padding:12px;border-radius:12px">🔍 Try searching for <b>android</b>, <b>weather</b> or <b>news</b></p>` },
  'android.com': { title: 'Android', html: `<h1>Android 15</h1><p>The most personal, private and intelligent mobile OS ever. Material You, satellite connectivity, and smarter AI.</p><p>✨ Dynamic color · 🔒 Private Space · 🛰️ Satellite messaging</p>` },
  'weather.com': { title: 'Weather', html: `<h1>Athens, GA</h1><p>☀️ 72° Sunny<br>💨 8 mph NW · 💧 45% humidity<br>UV Index: 6 (High)</p>` },
  'news.com': { title: 'News', html: `<h1>Top Stories</h1><p>📰 <b>Pixel 9 leaks</b> — new design language expected<br>📰 <b>Android 16</b> developer preview drops<br>📰 <b>Material You</b> gets even more personal</p>` },
  'default': { title: 'New Tab', html: `<h1>New Tab</h1><p>Welcome to Chrome. Try visiting <a>google.com</a>, <a>android.com</a>, <a>weather.com</a> or <a>news.com</a>.</p><div style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:10px">${['google.com','android.com','weather.com','news.com'].map(s => `<div style="background:#f1f3f4;padding:14px;border-radius:12px;font-size:13px">🌐 ${s}</div>`).join('')}</div>` },
};
APP_RENDERERS.chrome = (body) => {
  body.innerHTML = `
    <div class="chrome-bar">
      <button id="chBack">‹</button>
      <input type="text" id="chUrl" value="google.com" autocomplete="off">
      <button id="chGo">↻</button>
    </div>
    <div class="chrome-page" id="chPage"></div>`;
  bindInputs(body);
  const page = $('#chPage', body), url = $('#chUrl', body);
  function load(u) {
    u = (u || 'google.com').replace(/^https?:\/\//, '').replace(/\/$/, '');
    const p = PAGES[u] || PAGES.default;
    page.innerHTML = p.html;
    url.value = u;
    $$('a', page).forEach(a => a.addEventListener('click', e => { e.preventDefault(); load(a.textContent); }));
  }
  $('#chGo', body).addEventListener('click', () => load(url.value));
  url.addEventListener('keydown', e => { if (e.key === 'Enter') load(url.value); });
  $('#chBack', body).addEventListener('click', () => load('default'));
  load('google.com');
};

/* ---------- Gmail ---------- */
const MAILS = [
  { from: 'Google Store', subject: 'Your Pixel 8 Pro has shipped! 📦', preview: 'Your order arrives Thursday…', time: '9:12 AM', read: false, color: '#4285f4' },
  { from: 'GitHub', subject: '[The-Android-Simulation] New star ⭐', preview: 'hellolonez63 starred your repo', time: '8:47 AM', read: false, color: '#24292e' },
  { from: 'Mom', subject: 'Sunday dinner 🍝', preview: 'Bring dessert!', time: 'Yesterday', read: false, color: '#e91e63' },
  { from: 'Spotify', subject: 'Your Weekly Mix is ready 🎧', preview: 'Fresh tracks picked for you', time: 'Yesterday', read: true, color: '#1db954' },
  { from: 'Airbnb', subject: 'Your trip to Athens 🏛️', preview: 'Check-in details inside', time: 'Mon', read: true, color: '#ff5a5f' },
];
APP_RENDERERS.gmail = (body) => {
  body.innerHTML = `<div id="mailList"></div><button class="fab" id="composeBtn">✏️ Compose</button>`;
  const list = $('#mailList', body);
  function render() {
    list.innerHTML = MAILS.map((m, i) => `
      <div class="mail-row ${m.read ? 'read' : ''}" data-i="${i}">
        <span class="m-dot"></span>
        <div class="avatar" style="background:${m.color};width:40px;height:40px;font-size:14px">${m.from[0]}</div>
        <div class="row-main">
          <div class="row-title" style="${m.read ? 'font-weight:400' : ''}">${m.from}</div>
          <div class="row-sub">${m.subject}</div>
          <div class="row-sub" style="font-size:12px">${m.preview}</div>
        </div>
        <span class="row-time">${m.time}</span>
      </div>`).join('');
    $$('.mail-row', list).forEach(r => r.addEventListener('click', () => {
      const m = MAILS[+r.dataset.i];
      m.read = true;
      body.innerHTML = `
        <div style="padding:20px">
          <button class="back-btn" id="mailBack" style="margin-bottom:14px">‹</button>
          <h3 style="font-size:19px;margin-bottom:8px">${m.subject}</h3>
          <p style="color:var(--md-on-surface-variant);font-size:13px;margin-bottom:16px">From ${m.from} · ${m.time}</p>
          <p style="line-height:1.7;font-size:14.5px">Hi there! 👋<br><br>${m.preview}<br><br>Thanks for using Gmail in the Android Simulator. This is a demo inbox — everything here is fictional.<br><br>Best regards,<br>${m.from}</p>
        </div>`;
      $('#mailBack', body).addEventListener('click', () => APP_RENDERERS.gmail(body));
      render();
    }));
  }
  $('#composeBtn', body).addEventListener('click', () => toast('Compose is disabled in demo'));
  render();
};

/* ---------- Maps ---------- */
APP_RENDERERS.maps = (body) => {
  body.innerHTML = `
    <div class="map-view">
      <div class="map-roads"></div><div class="map-park"></div><div class="map-water"></div>
      <div class="map-pin">📍</div>
      <div class="map-search">🔍 <span>Search in Athens</span></div>
      <div class="map-card">
        <h3 style="font-size:18px">Downtown Athens</h3>
        <p style="font-size:13px;color:#5f6368;margin:4px 0 12px">Georgia, USA · 4.8 ⭐ (2.3k)</p>
        <div style="display:flex;gap:8px">
          <button class="btn-primary" style="flex:1;padding:11px;border:none;border-radius:999px;color:#fff;cursor:pointer" id="mapDir">🧭 Directions</button>
          <button class="btn-ghost" style="flex:1;padding:11px;border:none;border-radius:999px;background:#e8f0fe;color:#1a73e8;cursor:pointer" id="mapSave">🔖 Save</button>
        </div>
      </div>
    </div>`;
  $('#mapDir', body).addEventListener('click', () => toast('🧭 12 min · 2.4 mi via Broad St'));
  $('#mapSave', body).addEventListener('click', () => toast('Saved to Favorites'));
};

/* ---------- Weather ---------- */
APP_RENDERERS.weather = (body) => {
  const hours = [['Now','☀️',72],['1PM','☀️',74],['2PM','🌤️',75],['3PM','🌤️',74],['4PM','⛅',73],['5PM','⛅',71],['6PM','🌥️',69],['7PM','🌥️',67],['8PM','🌙',65]];
  const days = [['Today','☀️','65° / 78°'],['Wed','🌤️','64° / 76°'],['Thu','🌦️','62° / 71°'],['Fri','⛈️','60° / 68°'],['Sat','🌤️','63° / 75°'],['Sun','☀️','66° / 79°']];
  body.innerHTML = `
    <div class="weather-hero">
      <div style="font-size:16px">Athens, Georgia</div>
      <div class="w-temp">72°</div>
      <div class="w-cond">Sunny · H:78° L:65°</div>
      <div style="font-size:13px;color:var(--md-on-surface-variant);margin-top:6px">Feels like 74° · 💨 8 mph · 💧 45%</div>
    </div>
    <div class="setting-group">Hourly forecast</div>
    <div class="hourly">${hours.map(h => `<div class="hour-card"><div class="h-time">${h[0]}</div><div class="h-icon">${h[1]}</div><div class="h-temp">${h[2]}°</div></div>`).join('')}</div>
    <div class="setting-group">7-day forecast</div>
    ${days.map(d => `<div class="day-row"><span style="width:70px">${d[0]}</span><span>${d[1]}</span><b>${d[2]}</b></div>`).join('')}`;
};

/* ---------- Music ---------- */
const TRACKS = [
  { title: 'Midnight City Lights', artist: 'Neon Coast', emoji: '🌃', grad: 'linear-gradient(135deg,#5e35b1,#3949ab)' },
  { title: 'Golden Hour Drive', artist: 'Solstice', emoji: '🌅', grad: 'linear-gradient(135deg,#fb8c00,#e53935)' },
  { title: 'Ocean Eyes', artist: 'Marina Blue', emoji: '🌊', grad: 'linear-gradient(135deg,#00acc1,#00838f)' },
  { title: 'Forest Rain', artist: 'The Pines', emoji: '🌲', grad: 'linear-gradient(135deg,#43a047,#1b5e20)' },
];
APP_RENDERERS.music = (body) => {
  let ti = 0, playing = false, prog = 35, iv = null;
  body.innerHTML = `
    <div class="now-playing">
      <div class="album-art" id="albumArt"></div>
      <h3 id="trackTitle" style="font-size:20px"></h3>
      <p id="trackArtist" style="color:var(--md-on-surface-variant);font-size:14px;margin-top:3px"></p>
      <div class="progress-track"><div class="progress-fill" id="progFill"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--md-on-surface-variant)"><span id="progCur">1:12</span><span>3:24</span></div>
      <div class="player-controls">
        <button id="prevBtn">⏮️</button>
        <button class="play-main" id="playBtn">▶️</button>
        <button id="nextBtn">⏭️</button>
      </div>
    </div>
    <div class="setting-group">Up next</div>
    <div id="trackList"></div>`;
  function renderTrack() {
    const t = TRACKS[ti];
    $('#albumArt', body).style.background = t.grad;
    $('#albumArt', body).textContent = t.emoji;
    $('#trackTitle', body).textContent = t.title;
    $('#trackArtist', body).textContent = t.artist;
    $('#trackList', body).innerHTML = TRACKS.map((x, i) =>
      `<div class="contact-row" data-i="${i}"><div class="avatar" style="background:${x.grad};border-radius:12px">${x.emoji}</div><div class="row-main"><div class="row-title">${x.title}</div><div class="row-sub">${x.artist}</div></div>${i === ti ? '<span>🔊</span>' : ''}</div>`).join('');
    $$('#trackList .contact-row', body).forEach(r => r.addEventListener('click', () => { ti = +r.dataset.i; prog = 0; renderTrack(); }));
  }
  function tick() {
    prog = (prog + 1) % 100;
    $('#progFill', body).style.width = prog + '%';
    const s = Math.floor(prog * 2.04);
    $('#progCur', body).textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
  }
  $('#playBtn', body).addEventListener('click', e => {
    playing = !playing;
    e.target.textContent = playing ? '⏸️' : '▶️';
    if (playing) iv = setInterval(tick, 1000); else clearInterval(iv);
  });
  $('#nextBtn', body).addEventListener('click', () => { ti = (ti + 1) % TRACKS.length; prog = 0; renderTrack(); });
  $('#prevBtn', body).addEventListener('click', () => { ti = (ti - 1 + TRACKS.length) % TRACKS.length; prog = 0; renderTrack(); });
  renderTrack();
};

/* ---------- Files ---------- */
APP_RENDERERS.files = (body) => {
  const files = [
    { icon: '📄', bg: '#e8f0fe', name: 'Resume.pdf', sub: 'PDF · 240 KB · Dec 10' },
    { icon: '🖼️', bg: '#fce8e6', name: 'vacation.jpg', sub: 'Image · 4.2 MB · Dec 8' },
    { icon: '🎵', bg: '#e6f4ea', name: 'playlist.mp3', sub: 'Audio · 8.1 MB · Dec 5' },
    { icon: '📦', bg: '#fef7e0', name: 'backup.zip', sub: 'Archive · 128 MB · Dec 1' },
    { icon: '📝', bg: '#f3e8fd', name: 'notes.txt', sub: 'Text · 12 KB · Nov 28' },
    { icon: '🎬', bg: '#e8f0fe', name: 'birthday.mp4', sub: 'Video · 96 MB · Nov 20' },
  ];
  body.innerHTML = `
    <div class="setting-group">Recent files</div>
    ${files.map(f => `<div class="file-row"><div class="file-icon" style="background:${f.bg}">${f.icon}</div><div class="row-main"><div class="row-title">${f.name}</div><div class="row-sub">${f.sub}</div></div></div>`).join('')}
    <div class="setting-group">Storage</div>
    <div style="padding:6px 20px">
      <div class="progress-track" style="margin:8px 0"><div class="progress-fill" style="width:62%"></div></div>
      <p style="font-size:13px;color:var(--md-on-surface-variant)">159 GB of 256 GB used</p>
    </div>`;
  $$('.file-row', body).forEach(r => r.addEventListener('click', () => toast('Opening…')));
};

/* ---------- Play Store ---------- */
APP_RENDERERS.store = (body) => {
  const storeApps = [
    { icon: '🎮', bg: 'linear-gradient(135deg,#7c4dff,#651fff)', name: 'Pixel Quest', cat: 'Games' },
    { icon: '🧘', bg: 'linear-gradient(135deg,#26a69a,#00897b)', name: 'Calm Mind', cat: 'Health' },
    { icon: '💰', bg: 'linear-gradient(135deg,#66bb6a,#2e7d32)', name: 'Budgetly', cat: 'Finance' },
    { icon: '🎨', bg: 'linear-gradient(135deg,#ec407a,#c2185b)', name: 'Sketch Pro', cat: 'Art' },
    { icon: '🌍', bg: 'linear-gradient(135deg,#42a5f5,#1565c0)', name: 'Lingua', cat: 'Education' },
    { icon: '🏃', bg: 'linear-gradient(135deg,#ffa726,#ef6c00)', name: 'RunTrack', cat: 'Fitness' },
  ];
  body.innerHTML = `
    <div class="store-hero"><h3 style="font-size:18px">Featured</h3><p style="font-size:13px;opacity:.85;margin-top:3px">Best apps of the season</p></div>
    <div class="setting-group">Top apps</div>
    <div class="store-row">${storeApps.map(a => `
      <div class="store-app"><div class="sa-icon" style="background:${a.bg}">${a.icon}</div><div class="sa-name">${a.name}</div><div class="sa-name" style="font-size:10px">${a.cat}</div><button class="install-btn">Install</button></div>`).join('')}
    </div>
    <div class="setting-group">Recommended</div>
    ${storeApps.slice(0, 4).map(a => `<div class="contact-row"><div class="avatar" style="background:${a.bg};border-radius:14px">${a.icon}</div><div class="row-main"><div class="row-title">${a.name}</div><div class="row-sub">⭐ 4.${Math.floor(Math.random() * 9)} · ${a.cat}</div></div><button class="install-btn">Install</button></div>`).join('')}`;
  $$('.install-btn', body).forEach(b => b.addEventListener('click', () => {
    b.textContent = 'Installing…';
    setTimeout(() => { b.textContent = 'Open'; toast('Installed! 🎉'); }, 1200);
  }));
};

/* ---------- Keep ---------- */
const NOTES = [
  { title: 'Trip ideas ✈️', body: 'Athens → Santorini → Crete. Book flights by Friday!', color: '#fef7e0' },
  { title: 'Shopping list', body: '🥛 Milk\n🥚 Eggs\n🍞 Bread\n☕ Coffee beans', color: '#e8f0fe' },
  { title: 'Project ideas', body: 'Android simulator in the browser. Ship it! 🚀', color: '#e6f4ea' },
];
APP_RENDERERS.keep = (body) => {
  body.innerHTML = `<div id="notesList"></div><button class="fab" id="addNote">＋ Note</button>`;
  function render() {
    $('#notesList', body).innerHTML = NOTES.map((n, i) =>
      `<div class="note-card" data-i="${i}" style="background:${n.color};color:#202124"><h4>${n.title}</h4><p style="color:#5f6368;white-space:pre-line">${n.body}</p></div>`).join('');
    $$('.note-card', body).forEach(c => c.addEventListener('click', () => {
      const n = NOTES[+c.dataset.i];
      body.innerHTML = `
        <div style="padding:20px">
          <button class="back-btn" id="noteBack" style="margin-bottom:14px">‹</button>
          <input type="text" id="noteTitle" value="${n.title}" style="width:100%;background:none;border:none;outline:none;color:#fff;font-size:20px;font-weight:500;margin-bottom:10px;font-family:inherit">
          <textarea id="noteBody" style="width:100%;min-height:220px;background:rgba(255,255,255,.06);border:none;outline:none;color:#fff;border-radius:14px;padding:14px;font-size:14px;font-family:inherit;resize:none">${n.body}</textarea>
          <button class="btn-primary" id="noteSave" style="margin-top:12px;padding:11px 26px;border:none;border-radius:999px;color:#fff;cursor:pointer">Save</button>
        </div>`;
      bindInputs(body);
      $('#noteBack', body).addEventListener('click', () => APP_RENDERERS.keep(body));
      $('#noteSave', body).addEventListener('click', () => {
        n.title = $('#noteTitle', body).value; n.body = $('#noteBody', body).value;
        toast('Note saved'); APP_RENDERERS.keep(body);
      });
    }));
  }
  $('#addNote', body).addEventListener('click', () => {
    NOTES.unshift({ title: 'New note', body: 'Tap to edit…', color: '#f3e8fd' });
    render();
  });
  render();
};

/* ---------- Drive ---------- */
APP_RENDERERS.drive = (body) => {
  const items = [
    { icon: '📁', name: 'Documents', sub: 'Folder · 24 items' },
    { icon: '📁', name: 'Photos 2026', sub: 'Folder · 156 items' },
    { icon: '📄', name: 'Budget 2026.xlsx', sub: 'Spreadsheet · Dec 9' },
    { icon: '📄', name: 'Contract.pdf', sub: 'PDF · Dec 3' },
    { icon: '🎬', name: 'Demo reel.mp4', sub: 'Video · Nov 30' },
  ];
  body.innerHTML = `
    <div class="setting-group">My Drive</div>
    ${items.map(f => `<div class="file-row"><div class="file-icon" style="background:#e6f4ea">${f.icon}</div><div class="row-main"><div class="row-title">${f.name}</div><div class="row-sub">${f.sub}</div></div></div>`).join('')}
    <p style="padding:16px 20px;font-size:12px;color:var(--md-on-surface-variant)">☁️ Synced · 15 GB of 100 GB used</p>`;
};

/* ---------- YouTube ---------- */
APP_RENDERERS.youtube = (body) => {
  const vids = [
    { thumb: '🚀', grad: 'linear-gradient(135deg,#5e35b1,#3949ab)', title: 'I Built an Android Phone in a Browser', ch: 'CodeLab', views: '1.2M views · 3 days ago' },
    { thumb: '🎸', grad: 'linear-gradient(135deg,#e53935,#8e0000)', title: 'Top 10 Guitar Riffs of 2026', ch: 'SoundWave', views: '856K views · 1 week ago' },
    { thumb: '🍜', grad: 'linear-gradient(135deg,#fb8c00,#e65100)', title: 'Perfect Ramen in 15 Minutes', ch: 'Kitchen Pro', views: '2.4M views · 2 weeks ago' },
    { thumb: '🏔️', grad: 'linear-gradient(135deg,#00897b,#004d40)', title: 'Hiking the Alps — 4K Drone Film', ch: 'Wander', views: '432K views · 5 days ago' },
  ];
  body.innerHTML = `<div id="ytList">${vids.map((v, i) => `
    <div class="yt-row" data-i="${i}" style="cursor:pointer;padding:10px 14px">
      <div style="height:170px;border-radius:16px;background:${v.grad};display:grid;place-items:center;font-size:52px;position:relative">${v.thumb}<span style="position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,.75);padding:2px 7px;border-radius:6px;font-size:11px">${['12:04','8:31','15:22','10:47'][i]}</span></div>
      <div style="display:flex;gap:10px;margin-top:10px">
        <div class="avatar" style="background:${v.grad};width:36px;height:36px;font-size:13px">${v.ch[0]}</div>
        <div><div style="font-size:14px;font-weight:500;line-height:1.35">${v.title}</div><div style="font-size:12px;color:var(--md-on-surface-variant);margin-top:2px">${v.ch} · ${v.views}</div></div>
      </div>
    </div>`).join('')}</div>
    <div id="ytPlayer" style="display:none;position:absolute;inset:0;background:#000;z-index:5;flex-direction:column">
      <div style="flex:1;display:grid;place-items:center;font-size:80px" id="ytStage">▶️</div>
      <div style="padding:16px"><div style="font-size:15px;font-weight:500" id="ytTitle"></div>
      <div style="display:flex;gap:18px;margin-top:10px;font-size:13px;color:rgba(255,255,255,.7)"><span>👍 24K</span><span>💬 1.2K</span><span>↗️ Share</span></div></div>
      <button id="ytClose" style="position:absolute;top:52px;left:16px;background:rgba(0,0,0,.5);border:none;color:#fff;width:38px;height:38px;border-radius:50%;cursor:pointer">‹</button>
    </div>`;
  $$('.yt-row', body).forEach(r => r.addEventListener('click', () => {
    const v = vids[+r.dataset.i];
    const p = $('#ytPlayer', body);
    p.style.display = 'flex';
    $('#ytStage', body).style.background = v.grad;
    $('#ytStage', body).textContent = v.thumb;
    $('#ytTitle', body).textContent = v.title;
  }));
  $('#ytClose', body).addEventListener('click', () => { $('#ytPlayer', body).style.display = 'none'; });
};

/* ---------- Calendar ---------- */
APP_RENDERERS.calendar = (body) => {
  const d = now();
  const year = d.getFullYear(), month = d.getMonth();
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const monthName = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let i = 1; i <= days; i++) {
    const isToday = i === d.getDate();
    cells += `<span style="aspect-ratio:1;display:grid;place-items:center;border-radius:50%;font-size:13px;${isToday ? 'background:var(--md-primary);color:#fff;font-weight:700' : ''}">${i}</span>`;
  }
  body.innerHTML = `
    <div style="padding:18px 20px 6px"><h3 style="font-size:20px">${monthName}</h3></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:10px 16px;text-align:center;color:var(--md-on-surface-variant);font-size:11px">
      ${['S','M','T','W','T','F','S'].map(x => `<span>${x}</span>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:0 16px 14px">${cells}</div>
    <div class="setting-group">Today</div>
    <div class="contact-row"><div class="avatar" style="background:#4285f4;border-radius:12px">🎨</div><div class="row-main"><div class="row-title">Design review</div><div class="row-sub">10:00 – 11:00 AM</div></div></div>
    <div class="contact-row"><div class="avatar" style="background:#34a853;border-radius:12px">🏋️</div><div class="row-main"><div class="row-title">Gym session</div><div class="row-sub">6:00 – 7:00 PM</div></div></div>
    <div class="contact-row"><div class="avatar" style="background:#ea4335;border-radius:12px">🍝</div><div class="row-main"><div class="row-title">Dinner with Mom</div><div class="row-sub">7:00 PM</div></div></div>`;
};

/* ============================================================
   INIT
   ============================================================ */
function init() {
  applyWallpaper('aurora');
  applyDeviceModel(state.model, false);
  window.addEventListener('android-model-change', e => applyDeviceModel(e.detail, false));
  renderHome();
  renderDrawer();
  renderQS();
  renderNotifications();
  buildKeyboard();
  initGestures();
  initKeyboardShortcuts();
  fitPhone();
  window.addEventListener('resize', fitPhone);
  tickClock();
  tickBattery();
  setInterval(tickClock, 1000);
  setInterval(tickBattery, 8000);
  boot();

  // periodic fake notifications
  const fakeNotifs = [
    ['💬', 'linear-gradient(135deg,#42a5f5,#1e88e5)', 'Messages', 'Alex: Game tonight? 🎮'],
    ['📧', 'linear-gradient(135deg,#ea4335,#c5221f)', 'Gmail', 'New message from GitHub'],
    ['🌤️', 'linear-gradient(135deg,#29b6f6,#0288d1)', 'Weather', 'Rain expected tomorrow'],
  ];
  let ni = 0;
  setInterval(() => {
    if (!state.booted || !state.screenOn) return;
    const [i, b, t, x] = fakeNotifs[ni++ % fakeNotifs.length];
    pushNotification(i, b, t, x);
  }, 45000);
}

document.addEventListener('DOMContentLoaded', init);
