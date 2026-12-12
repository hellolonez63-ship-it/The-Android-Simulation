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

/* Device dimensions are scaled from millimeters to the viewer's scene units. */
const DEVICE_SPECS = {
  pixel: { name: 'Pixel 8 Pro', brand: 'Google', battery: 5050, w: 76.7, h: 162.6, d: 8.9, radius: 0.42, frame: 0x3a3a3e, back: 0x232326, logo: 0x505057, camera: 'visor', palette: [
    ['Obsidian', 0x3a3a3e, 0x232326, 0x505057], ['Porcelain', 0xd9d2c2, 0xe9e3d6, 0xc8c1b3], ['Bay', 0x8fb4d4, 0xb9d5ea, 0x91b6d3], ['Mint', 0xa9d9ba, 0xc9eed6, 0x9bcbb0]
  ] },
  galaxy: { name: 'Galaxy S24 Ultra', brand: 'Samsung', battery: 5000, w: 79.0, h: 162.3, d: 8.6, radius: 0.25, frame: 0x777b80, back: 0x25272a, logo: 0x777b80, camera: 'individual', palette: [
    ['Titanium Black', 0x777b80, 0x25272a, 0x777b80], ['Titanium Gray', 0xaaa9a4, 0x8e8b85, 0x686660], ['Titanium Violet', 0x80738f, 0x574d65, 0x998aa9], ['Titanium Yellow', 0xc8b978, 0xc3b789, 0x94895f]
  ] },
  s26ultra: { name: 'Galaxy S26 Ultra', brand: 'Samsung', battery: 5000, w: 78.1, h: 163.4, d: 7.9, radius: 0.28, frame: 0x777b80, back: 0x1f2226, logo: 0x707782, camera: 'samsungNext', palette: [
    ['Phantom Black', 0x777b80, 0x1f2226, 0x707782], ['Arctic Silver', 0xb5bac0, 0xd5d8dc, 0x8c9299], ['Cobalt Violet', 0x776f96, 0x4d4666, 0x9388b6], ['Sky Blue', 0x7cabc5, 0xa9cbdc, 0x6e99b2]
  ] },
  nothing: { name: 'Nothing Phone (2)', brand: 'Nothing', battery: 4700, w: 76.4, h: 162.1, d: 8.6, radius: 0.5, frame: 0xc5c7c9, back: 0xe7e8e9, logo: 0x969a9d, camera: 'glyph', palette: [
    ['Dark Gray', 0x64676a, 0x343638, 0x92979b], ['White', 0xd0d1d2, 0xe7e8e9, 0x969a9d]
  ] },
};
let W = 76.7 / 20, H = 162.6 / 20, D = 8.9 / 20, R = 0.42;

const V = {
  inited: false, open: false, raf: 0, captureTimer: 0,
  liveScreen: true, labelsOn: true,
  renderer: null, scene: null, camera: null, controls: null,
  phone: null, parts: {}, texture: null, labelDefs: [],
  device: 'pixel', colorIndex: 0, colorSpec: null,
};

/* ---------- canvas texture helpers ---------- */
const GOOGLE_G_PATH = new Path2D(
  'M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z'
);
function makeGLogoTexture(color) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  // Google G silhouette, rendered tone-on-tone for each Pixel finish.
  x.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  x.save();
  x.translate(14, 14);
  x.scale(9.5, 9.5);
  x.fill(GOOGLE_G_PATH);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeBrandTexture(brand, color) {
  if (brand === 'Google') return makeGLogoTexture(color);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (brand === 'Samsung') {
    x.font = '700 32px Arial, sans-serif';
    x.fillText('SAMSUNG', 128, 128);
  } else {
    x.font = '700 28px Arial, sans-serif';
    x.fillText('NOTHING', 128, 128);
    x.strokeStyle = x.fillStyle; x.lineWidth = 4;
    [70, 88, 168, 186].forEach(px => { x.beginPath(); x.arc(px, 80, 3, 0, Math.PI * 2); x.stroke(); });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeChipTexture(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#181a1f'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#858b92'; x.lineWidth = 5; x.strokeRect(5, 5, 502, 246);
  x.fillStyle = '#d5d8dc'; x.font = '700 60px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 128, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeBatteryTexture(capacity = 5000, brand = 'Google') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#26282e'; x.fillRect(0, 0, 512, 1024);
  x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 6; x.strokeRect(14, 14, 484, 996);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(256, 285); x.lineTo(256, 810); x.stroke();
  x.strokeRect(34, 300, 208, 492); x.strokeRect(270, 300, 208, 492);
  x.fillStyle = 'rgba(255,255,255,.75)';
  x.font = '600 44px Roboto, Arial'; x.textAlign = 'center';
  x.fillText('Li-ion', 256, 120);
  x.font = '500 38px Roboto, Arial'; x.fillStyle = 'rgba(255,255,255,.55)';
  x.fillText(`${capacity} mAh`, 256, 180);
  x.fillText('3.87 V · Li-polymer', 256, 235);
  x.fillStyle = 'rgba(124,140,248,.9)';
  x.font = '600 40px Roboto, Arial';
  x.fillText(brand, 256, 880);
  x.font = '500 34px Roboto, Arial'; x.fillStyle = 'rgba(255,255,255,.5)';
  x.fillText('High-density battery pack', 256, 930);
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
function buildPhone(deviceName = V.device) {
  V.device = DEVICE_SPECS[deviceName] ? deviceName : 'pixel';
  const spec = DEVICE_SPECS[V.device];
  const color = spec.palette[V.colorIndex % spec.palette.length];
  const col = { frame: color[1], back: color[2], logo: color[3] };
  V.colorSpec = color;
  W = spec.w / 20; H = spec.h / 20; D = spec.d / 20; R = spec.radius;
  const phone = new THREE.Group();

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: col.frame, metalness: 0.95, roughness: 0.26,
    clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.2,
  });
  const nothingBack = spec.brand === 'Nothing';
  const backMat = new THREE.MeshPhysicalMaterial({
    color: col.back, metalness: 0.05, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.9,
    transparent: nothingBack, opacity: nothingBack ? 0.76 : 1, transmission: nothingBack ? 0.22 : 0,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.45, metalness: 0.3 });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1830, metalness: 0.4, roughness: 0.06,
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6,
  });
  const lensRingMat = new THREE.MeshPhysicalMaterial({
    color: col.frame, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2,
  });
  let cameraRingMat = lensRingMat;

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
    new THREE.MeshBasicMaterial({ map: makeBrandTexture(spec.brand, col.logo), transparent: true, toneMapped: false })
  );
  gLogo.position.set(0, 0.35, -D / 2 - 0.018);
  gLogo.rotation.y = Math.PI;
  phone.add(gLogo);

  /* --- camera system: distinct industrial design for each OEM --- */
  let camBar;
  if (spec.camera === 'visor') {
  camBar = new THREE.Group();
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
  V.parts.camBar = camBar;
  } else {
    const cameraAssembly = new THREE.Group();
    const lensCount = spec.camera === 'samsungNext' ? 4 : 3;
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x111b2b, metalness: 0.45, roughness: 0.08, clearcoat: 1 });
    const ringMat = new THREE.MeshStandardMaterial({ color: col.frame, metalness: 0.85, roughness: 0.25 });
    cameraRingMat = ringMat;
    const positions = spec.camera === 'glyph'
      ? [[-1.12, 2.95], [-1.12, 2.18], [-1.12, 1.42]]
      : spec.camera === 'samsungNext'
        ? [[-1.18, 3.12], [-1.18, 2.37], [-1.18, 1.62], [-1.18, 0.87]]
        : [[-1.18, 3.05], [-1.18, 2.28], [-1.18, 1.51], [-1.18, 0.74]];
    positions.slice(0, lensCount).forEach(([x, y], i) => {
      const r = spec.camera === 'glyph' ? 0.32 : (i === 0 ? 0.3 : 0.25);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.07, r + 0.07, 0.085, 48), ringMat);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y, -0.075); cameraAssembly.add(ring);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.09, 48), lensMat);
      lens.rotation.x = Math.PI / 2; lens.position.set(x, y, -0.11); cameraAssembly.add(lens);
      const glint = new THREE.Mesh(new THREE.CircleGeometry(r * 0.28, 24), new THREE.MeshBasicMaterial({ color: 0x86baff, transparent: true, opacity: 0.8 }));
      glint.position.set(x - 0.05, y + 0.06, -0.16); cameraAssembly.add(glint);
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfff2cf }));
    flash.position.set(-0.45, 3.06, -0.08); cameraAssembly.add(flash);
    if (spec.camera === 'samsungNext') {
      // Raised, sculpted camera island plus periscope window.
      const island = new THREE.Mesh(new RoundedBoxGeometry(0.92, 3.22, 0.16, 4, 0.28), backMat);
      island.position.set(-1.18, 1.98, 0.015); cameraAssembly.add(island);
      const periscope = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.32, 0.08, 3, 0.07), lensMat);
      periscope.position.set(-0.43, 1.1, -0.04); cameraAssembly.add(periscope);
    }
    if (spec.camera === 'glyph') {
      // Transparent-back style glyph light channels, made from real emissive geometry.
      const glyphMat = new THREE.MeshBasicMaterial({ color: 0xf5f6f7 });
      [[-0.25, 2.75, 0.07, 1.15], [0.2, 2.15, 0.07, 1.55], [0.62, 2.6, 0.07, 0.75]].forEach(([x, y, w, h]) => {
        const strip = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.035, 3, w / 2), glyphMat);
        strip.position.set(x, y, -0.055); cameraAssembly.add(strip);
      });
    }
    cameraAssembly.position.z = -D / 2 - 0.05;
    phone.add(cameraAssembly);
    camBar = cameraAssembly;
    V.parts.camBar = cameraAssembly;
  }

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
  // Centered under-display selfie camera, polished sensor ring and earpiece slit.
  const selfieRing = new THREE.Mesh(new THREE.CircleGeometry(0.085, 40), lensRingMat);
  selfieRing.position.set(0, H / 2 - 0.34, 0.026); screenGroup.add(selfieRing);
  const selfieLens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 40), lensMat);
  selfieLens.position.set(0, H / 2 - 0.34, 0.028); screenGroup.add(selfieLens);
  const earpiece = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.035, 0.018, 3, 0.015), blackMat);
  earpiece.position.set(0, H / 2 - 0.11, 0.024); screenGroup.add(earpiece);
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
    new THREE.MeshStandardMaterial({ map: makeBatteryTexture(spec.battery, spec.brand), roughness: 0.6, metalness: 0.1 })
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
  const chipMark = V.device === 'pixel' ? 'TENSOR G3' : 'MOBILE SOC';
  const chipLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35),
    new THREE.MeshBasicMaterial({ map: makeChipTexture(chipMark), toneMapped: false }));
  chipLabel.position.set(-0.7, H / 2 - 2.1, 0.145);
  internals.add(chipLabel);
  const camModule = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.8, 0.14, 2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x2a2c33, roughness: 0.4, metalness: 0.6 }));
  camModule.position.set(-0.5, H / 2 - 1.15, 0.05);
  internals.add(camModule);

  // Layered thermal hardware, camera carriers, RF shields and connectors.
  const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x41434a, metalness: 0.38, roughness: 0.55 });
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x8a8e93, metalness: 0.82, roughness: 0.32 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb76e3e, metalness: 0.84, roughness: 0.28 });
  const connectorMat = new THREE.MeshStandardMaterial({ color: 0xd0b26e, metalness: 0.76, roughness: 0.3 });
  const addBox = (w, h, d, mat, x, y, z, radius = 0.06) => {
    const part = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), mat);
    part.position.set(x, y, z); part.castShadow = true; part.receiveShadow = true; internals.add(part); return part;
  };
  // Full-width graphite vapor chamber and nested copper heat spreader.
  addBox(W - 1.0, 3.0, 0.035, graphiteMat, 0.05, -0.65, 0.105, 0.12);
  addBox(W - 1.25, 2.72, 0.018, copperMat, 0.05, -0.65, 0.13, 0.1);
  // Independently modeled RF shields, memory package and power-management ICs.
  addBox(1.0, 0.7, 0.07, shieldMat, 0.45, H / 2 - 2.0, 0.12, 0.08);
  addBox(0.62, 0.54, 0.075, shieldMat, 1.0, H / 2 - 2.8, 0.12, 0.06);
  addBox(0.52, 0.42, 0.06, blackMat, -1.3, H / 2 - 2.85, 0.12, 0.05);
  // Three concentric wireless-charging / NFC coils, plus flex ribbon tails.
  [0.66, 0.77, 0.88].forEach((r, i) => {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 72), copperMat);
    coil.position.set(0.05, -0.65, 0.17 + i * 0.006); internals.add(coil);
  });
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.45, H / 2 - 1.0, 0.2), new THREE.Vector3(-0.1, H / 2 - 0.85, 0.2),
    new THREE.Vector3(0.6, H / 2 - 0.9, 0.2), new THREE.Vector3(1.0, H / 2 - 1.3, 0.2),
  ]);
  internals.add(new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 32, 0.045, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xd3a84f, metalness: 0.4, roughness: 0.42 })));
  // USB daughterboard, speaker chamber, haptic motor, microphones and antenna contacts.
  addBox(1.5, 0.34, 0.09, new THREE.MeshStandardMaterial({ color: 0x1a503d, metalness: 0.35, roughness: 0.5 }), 0, -H / 2 + 0.7, 0.1, 0.06);
  addBox(0.66, 0.48, 0.16, blackMat, 1.15, -H / 2 + 0.86, 0.1, 0.12);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.13, 32), shieldMat);
  motor.rotation.x = Math.PI / 2; motor.position.set(-1.12, -0.25, 0.16); internals.add(motor);
  [0, 1, 2, 3].forEach(i => addBox(0.15, 0.12, 0.035, connectorMat, -1.05 + i * 0.2, H / 2 - 0.78, 0.16, 0.025));
  // Visible fasteners and model-specific modules make the exploded assembly legible.
  [[-1.55, 3.35], [1.55, 3.35], [-1.55, -3.35], [1.55, -3.35]].forEach(([x, y]) => {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 16), shieldMat);
    screw.rotation.x = Math.PI / 2; screw.position.set(x, y, 0.16); internals.add(screw);
  });
  if (spec.brand === 'Samsung') {
    const sPen = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, H - 1.2, 24), blackMat);
    sPen.position.set(W / 2 - 0.28, 0, -0.01); internals.add(sPen);
    addBox(1.1, 0.52, 0.075, shieldMat, 1.08, H / 2 - 3.0, 0.19, 0.06);
  }
  if (spec.brand === 'Nothing') {
    // Glyph phone's transparent-back identity: dedicated light guide and driver board.
    [0.5, 0.68, 0.86].forEach(r => {
      const guide = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 64),
        new THREE.MeshBasicMaterial({ color: 0xe5e8eb }));
      guide.position.set(0.1, 1.0, 0.21); internals.add(guide);
    });
    addBox(0.8, 0.45, 0.08, new THREE.MeshStandardMaterial({ color: 0xeeeef0, metalness: 0.15, roughness: 0.5 }), 1.0, 1.0, 0.18);
  }
  internals.visible = false;
  phone.add(internals);

  V.parts = { frameMat, backMat, backGlass, camBar, cameraRingMat, screenGroup, internals, gLogo, frame };

  /* device-specific component callouts */
  const chipName = V.device === 'pixel' ? 'Tensor G3 application processor' : 'Mobile application processor';
  const batteryName = V.device === 'pixel' ? '5050 mAh dual-cell battery' : V.device === 'nothing' ? '4700 mAh battery pack' : '5000 mAh dual-cell battery';
  V.labelDefs = [
    { text: spec.camera === 'visor' ? 'Triple camera visor · telephoto + ultrawide' : spec.camera === 'glyph' ? 'Triple camera · Glyph light guide' : 'Multi-camera array · periscope optics', pos: new THREE.Vector3(-1.3, H / 2 - 1.05, -0.5) },
    { text: `${spec.name} display · adaptive high refresh`, pos: new THREE.Vector3(1.2, 2.6, 0.35) },
    { text: chipName, pos: new THREE.Vector3(-0.7, H / 2 - 2.1, 0.4), needsExplode: true },
    { text: batteryName, pos: new THREE.Vector3(0.9, -1.6, 0.3), needsExplode: true },
    { text: `${spec.brand} precision frame · antenna breaks`, pos: new THREE.Vector3(W / 2 + 0.3, 0.9, 0) },
    { text: 'USB-C daughterboard · speaker chamber', pos: new THREE.Vector3(0.9, -H / 2 + 0.2, 0.2), needsExplode: true },
    { text: 'Vapor chamber · copper heat spreader', pos: new THREE.Vector3(1.05, -0.5, 0.28), needsExplode: true },
    ...(spec.brand === 'Samsung' ? [{ text: 'S Pen silo + RF shield stack', pos: new THREE.Vector3(W / 2 - 0.2, 0.1, 0.3), needsExplode: true }] : []),
    ...(spec.brand === 'Nothing' ? [{ text: 'Glyph interface light guides', pos: new THREE.Vector3(0.8, 1.4, -0.25) }] : []),
  ];
  return phone;
}

/* ---------- scene setup ---------- */
function initScene() {
  V.device = DEVICE_SPECS[window.__androidModel] ? window.__androidModel : 'pixel';
  V.colorIndex = 0;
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
  V.ground = ground;

  V.phone = buildPhone(V.device);
  V.phone.position.y = 0.35;
  V.scene.add(V.phone);
  mountLabels();
  renderSwatches();
  const deviceSelect = $('#v3DeviceSelect');
  if (deviceSelect) deviceSelect.value = V.device;
  updateViewerTitle();

  onResize();
  window.addEventListener('resize', onResize);
  V.inited = true;
  window.__v3ready = true;
}

function mountLabels() {
  const wrap = $('#v3Labels');
  if (!wrap) return;
  wrap.innerHTML = '';
  V.labelDefs.forEach(d => {
    const el = document.createElement('div');
    el.className = 'v3-label';
    el.innerHTML = `<span class="dot"></span>${d.text}`;
    wrap.appendChild(el);
    d.el = el;
  });
}
function updateViewerTitle() {
  const title = $('#v3Title');
  if (title) title.innerHTML = `${DEVICE_SPECS[V.device].name} <span>· Detailed 3D model</span>`;
  const select = $('#v3DeviceSelect');
  if (select) select.value = V.device;
}
function disposePhone(group) {
  if (!group) return;
  group.traverse(obj => {
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.filter(Boolean).forEach(mat => {
      Object.values(mat).forEach(v => { if (v?.isTexture) v.dispose(); });
      mat.dispose?.();
    });
  });
}
function rebuildDevice(name) {
  if (!DEVICE_SPECS[name]) return;
  if (!V.inited) { V.device = name; return; }
  if (V.device === name) return;
  V.scene.remove(V.phone);
  disposePhone(V.phone);
  V.device = name; V.colorIndex = 0;
  V.phone = buildPhone(name);
  V.phone.position.y = 0.35;
  V.scene.add(V.phone);
  V.ground.position.y = -H / 2 - 1.4;
  V.controls.target.set(0, 0.15, 0);
  V.camera.position.set(5.2, 1.6, 9.5);
  $('#v3Explode').value = 0;
  mountLabels(); renderSwatches(); updateViewerTitle();
  setExplode(0);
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

/* ---------- device finishes ---------- */
function renderSwatches() {
  const wrap = $('#v3Swatches');
  if (!wrap) return;
  const spec = DEVICE_SPECS[V.device];
  wrap.innerHTML = spec.palette.map((c, i) =>
    `<button type="button" data-index="${i}" class="${i === V.colorIndex ? 'active' : ''}" style="background:#${c[2].toString(16).padStart(6, '0')}" title="${c[0]}" aria-label="${c[0]}"></button>`
  ).join('');
  $$('button', wrap).forEach(b => b.addEventListener('click', () => setColor(+b.dataset.index)));
}
function setColor(index) {
  const spec = DEVICE_SPECS[V.device];
  const c = spec?.palette[index];
  if (!c || !V.parts.frameMat) return;
  V.colorIndex = index; V.colorSpec = c;
  V.parts.frameMat.color.setHex(c[1]);
  V.parts.backMat.color.setHex(c[2]);
  V.parts.cameraRingMat?.color.setHex(c[1]);
  V.parts.gLogo.material.map?.dispose();
  V.parts.gLogo.material.map = makeBrandTexture(spec.brand, c[3]);
  V.parts.gLogo.material.needsUpdate = true;
  renderSwatches();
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
  if (!V.camera || !V.controls) return;
  V.camera.position.set(5.2, 1.6, 9.5);
  V.controls.target.set(0, 0.2, 0);
});
$('#v3DeviceSelect')?.addEventListener('change', e => {
  window.__androidModel = e.target.value;
  rebuildDevice(e.target.value);
  window.dispatchEvent(new CustomEvent('android-model-change', { detail: e.target.value }));
});
window.addEventListener('android-model-change', e => {
  const name = e.detail;
  if (!DEVICE_SPECS[name]) return;
  if (V.inited) rebuildDevice(name); else V.device = name;
  const select = $('#v3DeviceSelect');
  if (select) select.value = name;
});
function $$(s, root = document) { return [...root.querySelectorAll(s)]; }
