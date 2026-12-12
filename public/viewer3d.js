/* ============================================================
   Pixel 8 Pro — 3D Model Viewer (Three.js)
   Procedural model: polished frame, glass back, camera bar,
   Tensor G3 + battery internals, live screen texture.
   ============================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = s => document.querySelector(s);

/* Real Pixel 8 Pro dimensions (mm) scaled by 1/20 */
const W = 76.7 / 20, H = 162.6 / 20, D = 8.9 / 20, R = 0.42;

const COLORS = {
  // Subtle, tone-on-tone Pixel back marks: each G stays in the phone's color family.
  obsidian:  { frame: 0x3a3a3e, back: 0x232326, gLogo: 0x505057 },
  porcelain: { frame: 0xd9d2c2, back: 0xe9e3d6, gLogo: 0xc8c1b3 },
  bay:       { frame: 0x8fb4d4, back: 0xb9d5ea, gLogo: 0x91b6d3 },
  mint:      { frame: 0xa9d9ba, back: 0xc9eed6, gLogo: 0x9bcbb0 },
};

const V = {
  inited: false, open: false, raf: 0, captureTimer: 0,
  liveScreen: true, labelsOn: true,
  renderer: null, scene: null, camera: null, controls: null,
  phone: null, parts: {}, texture: null, labelDefs: [],
};

/* ---------- canvas texture helpers ---------- */
function makeGLogoTexture(color, mirroredForBack = false) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  // A vector-drawn Google G mark, not a font glyph. The ring, open right side,
  // and crossbar reproduce the brand silhouette while remaining monochrome.
  if (mirroredForBack) { x.translate(256, 0); x.scale(-1, 1); }
  x.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  x.beginPath();
  x.arc(128, 128, 110, 0, Math.PI * 2);
  x.arc(128, 128, 68, 0, Math.PI * 2, true);
  x.fill('evenodd');
  // Open the ring at the right, then bridge it with Google's signature bar.
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.moveTo(128, 128);
  x.arc(128, 128, 128, -Math.PI / 4, Math.PI / 4);
  x.closePath();
  x.fill();
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  x.fillRect(128, 108, 112, 40);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeBatteryTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#26282e'; x.fillRect(0, 0, 512, 1024);
  x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 6; x.strokeRect(14, 14, 484, 996);
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.font = '600 44px Roboto, Arial'; x.textAlign = 'center';
  x.fillText('Li-ion', 256, 120);
  x.font = '500 38px Roboto, Arial'; x.fillStyle = 'rgba(255,255,255,.55)';
  x.fillText('5050 mAh', 256, 180);
  x.fillText('3.87 V', 256, 235);
  x.fillStyle = 'rgba(124,140,248,.9)';
  x.font = '600 40px Roboto, Arial';
  x.fillText('Google', 256, 880);
  x.font = '500 34px Roboto, Arial'; x.fillStyle = 'rgba(255,255,255,.5)';
  x.fillText('Designed by Google', 256, 930);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function paintFallbackScreen() {
  const c = document.createElement('canvas'); c.width = 412; c.height = 915;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 412, 915);
  g.addColorStop(0, '#0f2027'); g.addColorStop(.55, '#2c5364'); g.addColorStop(1, '#7c8cf8');
  x.fillStyle = g; x.fillRect(0, 0, 412, 915);
  x.fillStyle = '#fff'; x.textAlign = 'center';
  const d = new Date();
  let h = d.getHours() % 12; if (!h) h = 12;
  x.font = '300 84px Roboto, Arial';
  x.fillText(`${h}:${String(d.getMinutes()).padStart(2, '0')}`, 206, 220);
  x.font = '400 22px Roboto, Arial'; x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), 206, 262);
  x.font = '64px Arial';
  const icons = ['📞', '💬', '📷', '🌸', '🌐', '✉️', '🗺️', '🕐', '🧮', '☀️', '🎵', '📁', '▶️', '📝', '💾', '📺', '📅', '⚙️'];
  icons.forEach((ic, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    x.fillText(ic, 62 + col * 72, 420 + row * 86);
  });
  x.fillStyle = 'rgba(255,255,255,.92)';
  x.beginPath(); x.roundRect(46, 800, 320, 52, 26); x.fill();
  x.fillStyle = '#5f6368'; x.font = '400 20px Roboto, Arial'; x.textAlign = 'left';
  x.fillText('🔍  Search', 70, 834);
  return c;
}

/* ---------- model ---------- */
function buildPhone() {
  const phone = new THREE.Group();
  const col = COLORS.obsidian;

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: col.frame, metalness: 0.95, roughness: 0.26,
    clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.2,
  });
  const backMat = new THREE.MeshPhysicalMaterial({
    color: col.back, metalness: 0.05, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.9,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.45, metalness: 0.3 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1830, metalness: 0.4, roughness: 0.06,
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6,
  });
  const lensRingMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1e, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2,
  });

  /* --- frame (polished aluminum unibody) --- */
  const frame = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, R), frameMat);
  frame.castShadow = true; frame.receiveShadow = true;
  phone.add(frame);

  /* --- back glass --- */
  const backGlass = new THREE.Mesh(new RoundedBoxGeometry(W - 0.1, H - 0.1, 0.07, 6, R - 0.05), backMat);
  backGlass.position.z = -D / 2 + 0.02;
  backGlass.castShadow = true;
  phone.add(backGlass);

  /* --- G logo --- */
  const gLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshBasicMaterial({ map: makeGLogoTexture(col.gLogo, true), transparent: true, toneMapped: false })
  );
  gLogo.position.set(0, 0.35, -D / 2 - 0.018);
  gLogo.rotation.y = Math.PI;
  phone.add(gLogo);

  /* --- camera bar (signature Pixel visor) --- */
  const camBar = new THREE.Group();
  const bar = new THREE.Mesh(new RoundedBoxGeometry(W - 0.55, 0.92, 0.14, 5, 0.44), frameMat);
  bar.castShadow = true;
  camBar.add(bar);

  const lensDefs = [
    { x: -1.28, r: 0.27 },  // main
    { x: -0.62, r: 0.21 },  // ultrawide
    { x: 0.04,  r: 0.23 },  // telephoto
  ];
  lensDefs.forEach(({ x, r }) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.045, r + 0.045, 0.05, 40), lensRingMat);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0, -0.075);
    camBar.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.055, 40), lensMat);
    lens.rotation.x = Math.PI / 2; lens.position.set(x, 0, -0.085);
    camBar.add(lens);
    const glint = new THREE.Mesh(new THREE.CircleGeometry(r * 0.32, 24),
      new THREE.MeshBasicMaterial({ color: 0x4a7ab5, transparent: true, opacity: 0.85, toneMapped: false }));
    glint.position.set(x - r * 0.22, r * 0.22, -0.115);
    glint.rotation.y = Math.PI;
    camBar.add(glint);
  });
  // flash + sensors (right end of bar)
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0x443d1e, roughness: 0.3 }));
  flash.rotation.x = Math.PI / 2; flash.position.set(0.78, 0.12, -0.075);
  camBar.add(flash);
  [[1.12, 0.14], [1.34, -0.1]].forEach(([x, y]) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), blackMat);
    s.rotation.x = Math.PI / 2; s.position.set(x, y, -0.075);
    camBar.add(s);
  });
  camBar.position.set(0, H / 2 - 1.05, -D / 2 - 0.05);
  phone.add(camBar);

  /* --- screen assembly (front) --- */
  const screenGroup = new THREE.Group();
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(W - 0.07, H - 0.07, 0.03, 6, R - 0.04), blackMat);
  screenGroup.add(bezel);
  V.texture = new THREE.CanvasTexture(paintFallbackScreen());
  V.texture.colorSpace = THREE.SRGBColorSpace;
  V.texture.anisotropy = 8;
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.26, H - 0.26),
    new THREE.MeshBasicMaterial({ map: V.texture, toneMapped: false })
  );
  screenMesh.position.z = 0.018;
  screenGroup.add(screenMesh);
  // glass reflection layer
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.26, H - 0.26),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, clearcoat: 1, envMapIntensity: 1.4 })
  );
  glass.position.z = 0.022;
  screenGroup.add(glass);
  screenGroup.position.z = D / 2 - 0.005;
  phone.add(screenGroup);

  /* --- side buttons (right edge) --- */
  const powerBtn = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.95, 0.16, 3, 0.03), frameMat);
  powerBtn.position.set(W / 2 + 0.01, 1.55, 0);
  phone.add(powerBtn);
  const volBtn = new THREE.Mesh(new RoundedBoxGeometry(0.07, 1.5, 0.16, 3, 0.03), frameMat);
  volBtn.position.set(W / 2 + 0.01, 0.35, 0);
  phone.add(volBtn);

  /* --- USB-C + speaker holes (bottom) --- */
  const usbc = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.09, 0.2, 2, 0.04), blackMat);
  usbc.position.set(0, -H / 2 + 0.01, 0);
  phone.add(usbc);
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10), blackMat);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(-1.35 + i * 0.14, -H / 2 + 0.01, 0);
    phone.add(hole);
  }

  /* --- internals (revealed in exploded view) --- */
  const internals = new THREE.Group();
  const battery = new THREE.Mesh(
    new RoundedBoxGeometry(W - 0.7, H - 2.6, 0.16, 4, 0.18),
    new THREE.MeshStandardMaterial({ map: makeBatteryTexture(), roughness: 0.6, metalness: 0.1 })
  );
  battery.position.set(0, -0.9, 0);
  internals.add(battery);
  const pcb = new THREE.Mesh(new RoundedBoxGeometry(W - 0.7, 2.4, 0.05, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x1d5c38, roughness: 0.5, metalness: 0.3 }));
  pcb.position.set(0, H / 2 - 2.1, 0.02);
  internals.add(pcb);
  const chip = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.85, 0.1, 2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.35, metalness: 0.5 }));
  chip.position.set(-0.7, H / 2 - 2.1, 0.09);
  internals.add(chip);
  const chipLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3),
    new THREE.MeshBasicMaterial({ map: makeGLogoTexture(0xdedee5), transparent: true, toneMapped: false }));
  chipLabel.position.set(-0.7, H / 2 - 2.1, 0.145);
  internals.add(chipLabel);
  const camModule = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.8, 0.14, 2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x2a2c33, roughness: 0.4, metalness: 0.6 }));
  camModule.position.set(-0.5, H / 2 - 1.15, 0.05);
  internals.add(camModule);
  internals.visible = false;
  phone.add(internals);

  V.parts = { frameMat, backMat, backGlass, camBar, screenGroup, internals, gLogo, frame };

  /* labels */
  V.labelDefs = [
    { text: 'Camera bar · 48MP triple', pos: new THREE.Vector3(-1.3, H / 2 - 1.05, -0.5) },
    { text: '6.7" LTPO OLED · 120Hz', pos: new THREE.Vector3(1.2, 2.6, 0.35) },
    { text: 'Google Tensor G3', pos: new THREE.Vector3(-0.7, H / 2 - 2.1, 0.4), needsExplode: true },
    { text: '5050 mAh battery', pos: new THREE.Vector3(0.9, -1.6, 0.3), needsExplode: true },
    { text: 'Polished aluminum frame', pos: new THREE.Vector3(W / 2 + 0.3, 0.9, 0) },
    { text: 'USB-C · speakers', pos: new THREE.Vector3(0.9, -H / 2 + 0.2, 0.2) },
  ];
  return phone;
}

/* ---------- scene setup ---------- */
function initScene() {
  const canvas = $('#viewerCanvas');
  V.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  V.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  V.renderer.shadowMap.enabled = true;
  V.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  V.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  V.renderer.toneMappingExposure = 1.05;

  V.scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(V.renderer);
  V.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  V.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  V.camera.position.set(5.2, 1.6, 9.5);

  V.controls = new OrbitControls(V.camera, canvas);
  V.controls.enableDamping = true;
  V.controls.dampingFactor = 0.06;
  V.controls.autoRotate = true;
  V.controls.autoRotateSpeed = 1.4;
  V.controls.minDistance = 4.5;
  V.controls.maxDistance = 22;
  V.controls.target.set(0, 0.2, 0);

  // lights
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(6, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8;
  key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.0004;
  V.scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb4ff, 1.1);
  rim.position.set(-7, 4, -6);
  V.scene.add(rim);
  V.scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  // ground shadow catcher
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ opacity: 0.32 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -H / 2 - 1.4;
  ground.receiveShadow = true;
  V.scene.add(ground);

  V.phone = buildPhone();
  V.phone.position.y = 0.35;
  V.scene.add(V.phone);

  // labels DOM
  const wrap = $('#v3Labels');
  V.labelDefs.forEach(d => {
    const el = document.createElement('div');
    el.className = 'v3-label';
    el.innerHTML = `<span class="dot"></span>${d.text}`;
    wrap.appendChild(el);
    d.el = el;
  });

  onResize();
  window.addEventListener('resize', onResize);
  V.inited = true;
  window.__v3ready = true;
}

function onResize() {
  if (!V.renderer) return;
  const w = innerWidth, h = innerHeight;
  V.renderer.setSize(w, h, false);
  V.camera.aspect = w / h;
  V.camera.updateProjectionMatrix();
}

/* ---------- exploded view ---------- */
function setExplode(t) {
  const p = V.parts;
  if (!p.screenGroup) return;
  p.screenGroup.position.z = D / 2 - 0.005 + t * 1.5;
  p.backGlass.position.z = -D / 2 + 0.02 - t * 1.5;
  p.camBar.position.z = -D / 2 - 0.05 - t * 2.6;
  p.gLogo.position.z = -D / 2 - 0.018 - t * 1.5;
  p.internals.visible = t > 0.04;
  p.internals.position.z = t * 0.4;
}

/* ---------- color variants ---------- */
function setColor(name) {
  const c = COLORS[name];
  if (!c) return;
  V.parts.frameMat.color.setHex(c.frame);
  V.parts.backMat.color.setHex(c.back);
  V.parts.gLogo.material.map = makeGLogoTexture(c.gLogo, true);
  V.parts.gLogo.material.needsUpdate = true;
}

/* ---------- live screen capture ---------- */
async function captureScreen() {
  if (!V.open || !V.liveScreen || !V.texture) return;
  const screenEl = document.querySelector('.screen');
  if (!screenEl) return;
  try {
    if (typeof window.html2canvas !== 'function') throw new Error('no h2c');
    const canvas = await window.html2canvas(screenEl, {
      scale: 0.55, logging: false, backgroundColor: '#000', useCORS: true,
    });
    V.texture.image = canvas;
    V.texture.needsUpdate = true;
  } catch (e) {
    V.texture.image = paintFallbackScreen();
    V.texture.needsUpdate = true;
  }
}

/* ---------- labels projection ---------- */
const _v = new THREE.Vector3();
function updateLabels(explodeT) {
  V.labelDefs.forEach(d => {
    if (!V.labelsOn || (d.needsExplode && explodeT < 0.3)) { d.el.style.opacity = '0'; return; }
    _v.copy(d.pos);
    if (d.needsExplode) _v.z += explodeT * 0.4;
    _v.y += 0.35; // float above phone
    V.phone.localToWorld(_v);
    _v.project(V.camera);
    if (_v.z > 1) { d.el.style.opacity = '0'; return; }
    d.el.style.opacity = '1';
    d.el.style.left = ((_v.x * 0.5 + 0.5) * innerWidth) + 'px';
    d.el.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  });
}

/* ---------- loop ---------- */
function loop() {
  if (!V.open) return;
  V.raf = requestAnimationFrame(loop);
  V.controls.update();
  const t = +($('#v3Explode')?.value || 0) / 100;
  V.phone.rotation.z = Math.sin(performance.now() * 0.0004) * 0.02;
  V.renderer.render(V.scene, V.camera);
  updateLabels(t);
}

/* ---------- open / close ---------- */
function openViewer() {
  const overlay = $('#viewer3d');
  overlay.classList.add('open');
  V.open = true;
  if (!V.inited) {
    try { initScene(); }
    catch (e) {
      overlay.innerHTML = '<div class="v3-fallback">⚠️ WebGL is not available in this browser.<br>Try Chrome or Edge for the 3D view.</div>';
      return;
    }
  }
  onResize();
  loop();
  captureScreen();
  V.captureTimer = setInterval(captureScreen, 1400);
}
function closeViewer() {
  $('#viewer3d').classList.remove('open');
  V.open = false;
  cancelAnimationFrame(V.raf);
  clearInterval(V.captureTimer);
}

/* ---------- UI wiring ---------- */
$('#open3dBtn')?.addEventListener('click', openViewer);
$('#close3dBtn')?.addEventListener('click', closeViewer);
// expose for keyboard shortcuts (app.js) — Esc closes via central handler
window.openViewer3d = openViewer;
window.closeViewer3d = closeViewer;
$('#v3Explode')?.addEventListener('input', e => setExplode(+e.target.value / 100));
$('#v3Rotate')?.addEventListener('click', e => {
  V.controls.autoRotate = !V.controls.autoRotate;
  e.currentTarget.classList.toggle('active', V.controls.autoRotate);
});
$('#v3LabelsBtn')?.addEventListener('click', e => {
  V.labelsOn = !V.labelsOn;
  e.currentTarget.classList.toggle('active', V.labelsOn);
});
$('#v3Live')?.addEventListener('click', e => {
  V.liveScreen = !V.liveScreen;
  e.currentTarget.classList.toggle('active', V.liveScreen);
  if (V.liveScreen) captureScreen();
});
$('#v3Reset')?.addEventListener('click', () => {
  V.camera.position.set(5.2, 1.6, 9.5);
  V.controls.target.set(0, 0.2, 0);
});
$$('#v3Swatches button').forEach(b => b.addEventListener('click', () => {
  $$('#v3Swatches button').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  setColor(b.dataset.c);
}));
function $$(s) { return [...document.querySelectorAll(s)]; }
