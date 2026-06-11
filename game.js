import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js";

const root = document.getElementById("scene-root");
const shell = document.getElementById("game-shell");
const paintFill = document.getElementById("paint-fill");
const paintPercent = document.getElementById("paint-percent");
const modeReadout = document.getElementById("mode-readout");
const modeToggle = document.getElementById("mode-toggle");
const switchControl = document.getElementById("switch-control");
const leftControl = document.getElementById("left-control");
const rightControl = document.getElementById("right-control");
const inkCanvas = document.getElementById("ink-fx");
const inkCtx = inkCanvas.getContext("2d", { alpha: true });

const laneX = [-3.35, 0, 3.35];
const palette = [0x00e7ff, 0xff3f9a, 0xffb23d, 0x9aff2f, 0xffffff];
const clock = new THREE.Clock();
const pointer = new THREE.Vector2();
const tmpColor = new THREE.Color();

const state = {
  lane: 1,
  lanePosition: 0,
  pigment: 0,
  score: 0,
  speed: 28,
  distance: 0,
  mode: "3d",
  modeBlend: 0,
  switchPulse: 0,
  lastTime: 0,
};

let renderer;
let scene;
let camera;
let worldGroup;
let carGroup;
let trackSurface;
let trackEdgeLines;
let laneLines;
let skylineLines;
let starField;
let bodyMaterial;
let cockpitMaterial;
let wheelMaterial;
let neonMaterial;
let carOutlineMaterials = [];
let buildings = [];
let collectibles = [];
let bursts = [];
let inkLines = [];
let liveryPieces = [];

init();
animate();

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3efe4);
  scene.fog = new THREE.Fog(0xf3efe4, 32, 120);

  camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 240);
  camera.position.set(0, 5.7, 10.5);
  camera.lookAt(0, 0.7, -12);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);

  worldGroup = new THREE.Group();
  scene.add(worldGroup);

  addLighting();
  createTrack();
  createCity();
  createCar();
  createCollectibles();
  createStarField();
  bindControls();
  resizeInkCanvas();
  updateLook(0);
}

function addLighting() {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x090909, 1.1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-8, 13, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 60;
  key.shadow.camera.left = -20;
  key.shadow.camera.right = 20;
  key.shadow.camera.top = 20;
  key.shadow.camera.bottom = -20;
  scene.add(key);

  const cyan = new THREE.PointLight(0x00e7ff, 2.4, 38);
  cyan.position.set(-7, 3.2, -8);
  scene.add(cyan);

  const magenta = new THREE.PointLight(0xff3f9a, 2.2, 36);
  magenta.position.set(7, 3.7, -16);
  scene.add(magenta);
}

function createTrack() {
  const roadGeometry = new THREE.PlaneGeometry(13.2, 180, 1, 1);
  trackSurface = new THREE.Mesh(
    roadGeometry,
    new THREE.MeshStandardMaterial({
      color: 0xf3efe4,
      roughness: 0.86,
      metalness: 0.02,
      transparent: true,
      opacity: 0.92,
    }),
  );
  trackSurface.rotation.x = -Math.PI / 2;
  trackSurface.position.z = -58;
  trackSurface.receiveShadow = true;
  worldGroup.add(trackSurface);

  laneLines = new THREE.Group();
  worldGroup.add(laneLines);
  for (let i = 0; i < 78; i += 1) {
    const z = -122 + i * 2.2;
    addTrackDash(-1.68, z, i);
    addTrackDash(1.68, z, i);
    addTrackDash(-5.9, z, i, true);
    addTrackDash(5.9, z, i, true);
  }

  const edgeGeometry = new THREE.BufferGeometry();
  const verts = [];
  for (let i = 0; i < 34; i += 1) {
    const z = -130 + i * 4.2;
    verts.push(-6.6, 0.035, z, -9.2, 0.035, z - 2.5);
    verts.push(6.6, 0.035, z, 9.2, 0.035, z - 2.5);
  }
  edgeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  trackEdgeLines = new THREE.LineSegments(
    edgeGeometry,
    new THREE.LineBasicMaterial({
      color: 0x08090a,
      transparent: true,
      opacity: 0.9,
    }),
  );
  worldGroup.add(trackEdgeLines);
}

function addTrackDash(x, z, index, edge = false) {
  const mat = new THREE.MeshStandardMaterial({
    color: edge ? 0x08090a : 0x101010,
    emissive: edge ? 0x000000 : 0x000000,
    roughness: 0.68,
    metalness: 0.08,
  });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(edge ? 0.08 : 0.06, 0.035, edge ? 1.55 : 1.18), mat);
  dash.position.set(x, 0.052, z);
  dash.userData.baseZ = z;
  dash.userData.tintIndex = index % palette.length;
  laneLines.add(dash);
}

function createCity() {
  const seeded = mulberry32(1327);
  for (let i = 0; i < 42; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = -126 + i * 3.3;
    const x = side * (9.8 + seeded() * 9);
    const height = 2.2 + seeded() * 10;
    const width = 1.3 + seeded() * 2.4;
    const depth = 1.2 + seeded() * 5.8;
    const color = palette[i % palette.length];
    buildings.push(createBuilding(x, z, width, height, depth, color, seeded));
  }

  skylineLines = new THREE.Group();
  worldGroup.add(skylineLines);
  for (let i = 0; i < 30; i += 1) {
    const line = makeLine(
      [
        [-18 + i * 1.25, 0.2 + (i % 4) * 0.28, -92 - (i % 7) * 4],
        [-17.2 + i * 1.25, 5.2 + (i % 5) * 0.55, -97 - (i % 7) * 4],
      ],
      0x08090a,
      0.34,
    );
    skylineLines.add(line);
  }
}

function createBuilding(x, z, width, height, depth, color, seeded) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.52,
    metalness: 0.42,
    transparent: true,
    opacity: 0,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.y = height / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry),
    new THREE.LineBasicMaterial({ color: 0x08090a, transparent: true, opacity: 0.86 }),
  );
  outline.position.copy(mesh.position);
  group.add(outline);

  const windowGroup = new THREE.Group();
  const rows = Math.max(2, Math.floor(height / 1.35));
  for (let r = 0; r < rows; r += 1) {
    const windowLine = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.62, 0.035, 0.035),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
    );
    windowLine.position.set(0, 0.7 + r * 1.08, depth / 2 + 0.024);
    windowGroup.add(windowLine);
  }
  group.add(windowGroup);

  group.position.set(x, 0, z);
  group.rotation.y = (seeded() - 0.5) * 0.22;
  group.userData = { mesh, outline, windowGroup, color, baseZ: z, side: Math.sign(x) };
  worldGroup.add(group);
  return group;
}

function createCar() {
  carGroup = new THREE.Group();
  carGroup.position.set(laneX[state.lane], 0.27, 4.1);
  scene.add(carGroup);

  bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf9f7ef,
    roughness: 0.78,
    metalness: 0.02,
    clearcoat: 0.15,
    transparent: true,
    opacity: 0.62,
  });
  cockpitMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf9f7ef,
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.5,
    transparent: true,
    opacity: 0.42,
  });
  wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.38,
    metalness: 0.24,
  });
  neonMaterial = new THREE.MeshBasicMaterial({
    color: 0x00e7ff,
    transparent: true,
    opacity: 0,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.42, 4.2), bodyMaterial);
  chassis.position.y = 0.54;
  chassis.castShadow = true;
  carGroup.add(chassis);
  addOutline(chassis, 0x08090a, 0.96);

  const nose = new THREE.Mesh(createWedgeGeometry(2.05, 0.38, 2.2), bodyMaterial);
  nose.position.set(0, 0.52, -2.3);
  nose.castShadow = true;
  carGroup.add(nose);
  addOutline(nose, 0x08090a, 0.96);

  const rear = new THREE.Mesh(createWedgeGeometry(2.45, 0.72, 1.15), bodyMaterial);
  rear.position.set(0, 0.7, 2.5);
  rear.rotation.y = Math.PI;
  rear.castShadow = true;
  carGroup.add(rear);
  addOutline(rear, 0x08090a, 0.96);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.46, 1.18), cockpitMaterial);
  cockpit.position.set(0, 0.98, -0.35);
  cockpit.castShadow = true;
  carGroup.add(cockpit);
  addOutline(cockpit, 0x08090a, 0.88);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.52), bodyMaterial);
  wing.position.set(0, 1.08, 2.55);
  wing.castShadow = true;
  carGroup.add(wing);
  addOutline(wing, 0x08090a, 0.82);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.76, 1.32), bodyMaterial);
  fin.position.set(0, 1.1, 1.52);
  fin.castShadow = true;
  carGroup.add(fin);
  addOutline(fin, 0x08090a, 0.9);

  addWheel(-1.25, 0.33, -1.25);
  addWheel(1.25, 0.33, -1.25);
  addWheel(-1.28, 0.34, 1.55);
  addWheel(1.28, 0.34, 1.55);

  const stripGeometry = new THREE.BoxGeometry(0.06, 0.03, 4.5);
  [
    [-0.52, 0x00e7ff],
    [0.52, 0xff3f9a],
  ].forEach(([x, color]) => {
    const strip = new THREE.Mesh(stripGeometry, neonMaterial.clone());
    strip.material.color.setHex(color);
    strip.position.set(x, 0.78, -0.05);
    liveryPieces.push(strip);
    carGroup.add(strip);
  });

  const sideGlowGeometry = new THREE.BoxGeometry(0.06, 0.06, 3.5);
  [
    [-1.16, 0x00e7ff],
    [1.16, 0xffb23d],
  ].forEach(([x, color]) => {
    const glow = new THREE.Mesh(sideGlowGeometry, neonMaterial.clone());
    glow.material.color.setHex(color);
    glow.position.set(x, 0.42, -0.1);
    liveryPieces.push(glow);
    carGroup.add(glow);
  });
}

function addWheel(x, y, z) {
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 12, 22), wheelMaterial);
  wheel.position.set(x, y, z);
  wheel.rotation.y = Math.PI / 2;
  wheel.castShadow = true;
  carGroup.add(wheel);
  addOutline(wheel, 0x08090a, 0.98);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.62, metalness: 0.14 }),
  );
  hub.position.copy(wheel.position);
  hub.rotation.z = Math.PI / 2;
  carGroup.add(hub);
  addOutline(hub, 0x08090a, 0.78);
}

function addOutline(mesh, color, opacity) {
  const line = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, 20),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  );
  line.position.copy(mesh.position);
  line.rotation.copy(mesh.rotation);
  line.scale.copy(mesh.scale);
  carOutlineMaterials.push(line.material);
  carGroup.add(line);
}

function createCollectibles() {
  for (let i = 0; i < 18; i += 1) {
    collectibles.push(createCollectible(i));
  }
}

function createCollectible(index) {
  const color = palette[index % palette.length];
  const group = new THREE.Group();
  const shape = index % 3 === 0
    ? new THREE.IcosahedronGeometry(0.42, 0)
    : index % 3 === 1
      ? new THREE.SphereGeometry(0.36, 18, 12)
      : new THREE.OctahedronGeometry(0.44);

  const core = new THREE.Mesh(
    shape,
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.18,
    }),
  );
  group.add(core);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.025, 8, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.68 }),
  );
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  const light = new THREE.PointLight(color, 0.55, 5);
  group.add(light);

  group.userData = { core, ring, color, lane: index % 3 };
  resetCollectible(group, -16 - index * 6.8);
  worldGroup.add(group);
  return group;
}

function createStarField() {
  const vertices = [];
  const colors = [];
  const color = new THREE.Color();
  const seeded = mulberry32(987);
  for (let i = 0; i < 260; i += 1) {
    vertices.push((seeded() - 0.5) * 82, 4 + seeded() * 22, -18 - seeded() * 126);
    color.setHex(palette[i % palette.length]);
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  starField = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  scene.add(starField);
}

function bindControls() {
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
      moveLane(-1);
    }
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
      moveLane(1);
    }
    if (event.key === " " || event.key === "Tab" || event.key.toLowerCase() === "x") {
      event.preventDefault();
      toggleMode();
    }
  });

  leftControl.addEventListener("pointerdown", () => moveLane(-1));
  rightControl.addEventListener("pointerdown", () => moveLane(1));
  modeToggle.addEventListener("click", toggleMode);
  switchControl.addEventListener("click", toggleMode);

  shell.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX / window.innerWidth - 0.5;
    pointer.y = event.clientY / window.innerHeight - 0.5;
  });
}

function animate(time = 0) {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);
  state.lastTime = time;
  updateGame(dt, time * 0.001);
  renderInkFx(dt);
  renderer.render(scene, camera);
}

function updateGame(dt, time) {
  const p = THREE.MathUtils.clamp(state.pigment / 100, 0, 1);
  const targetModeBlend = state.mode === "2d" ? 1 : 0;
  state.modeBlend = THREE.MathUtils.damp(state.modeBlend, targetModeBlend, 5.5, dt);
  state.switchPulse = Math.max(0, state.switchPulse - dt * 1.7);

  state.distance += (state.speed + p * 17) * dt;
  state.lanePosition = THREE.MathUtils.damp(state.lanePosition, laneX[state.lane], 10, dt);

  carGroup.position.x = state.lanePosition;
  carGroup.rotation.z = THREE.MathUtils.damp(carGroup.rotation.z, (laneX[state.lane] - carGroup.position.x) * -0.05, 6, dt);
  carGroup.rotation.y = Math.sin(time * 3) * 0.015 + pointer.x * 0.035;
  carGroup.position.y = 0.27 + Math.sin(time * 11) * 0.012;
  carGroup.scale.y = THREE.MathUtils.lerp(1, 0.09, state.modeBlend);

  updateLook(dt);
  updateTrack(dt, p);
  updateCity(dt, p);
  updateCollectibles(dt, time);
  updateBursts(dt);
  updateCamera(dt, time);
  updateHud(p);
}

function updateLook(dt) {
  const p = THREE.MathUtils.clamp(state.pigment / 100, 0, 1);
  const mode = state.modeBlend;
  const reality = smoothStep(p);
  const paper = new THREE.Color(0xf3efe4);
  const night = new THREE.Color(0x08090a);
  const fogSketch = new THREE.Color(0xf3efe4);
  const fogReal = new THREE.Color(0x101015);

  scene.background = paper.clone().lerp(night, reality * (1 - mode * 0.25));
  scene.fog.color.copy(fogSketch.lerp(fogReal, reality * (1 - mode * 0.2)));
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.15, 1.35, reality) + state.switchPulse * 0.24;

  trackSurface.material.color.copy(new THREE.Color(0xf3efe4).lerp(new THREE.Color(0x161616), reality * (1 - mode * 0.18)));
  trackSurface.material.roughness = THREE.MathUtils.lerp(0.88, 0.44, reality);
  trackSurface.material.metalness = THREE.MathUtils.lerp(0.02, 0.34, reality);

  bodyMaterial.color.copy(new THREE.Color(0xf8f5eb).lerp(new THREE.Color(0x111113), reality * 0.38));
  bodyMaterial.emissive = tmpColor.setHex(0x000000);
  bodyMaterial.roughness = THREE.MathUtils.lerp(0.82, 0.23, reality);
  bodyMaterial.metalness = THREE.MathUtils.lerp(0.02, 0.86, reality);
  bodyMaterial.clearcoat = THREE.MathUtils.lerp(0.12, 0.92, reality);
  bodyMaterial.opacity = THREE.MathUtils.lerp(0.54, 1, reality) * THREE.MathUtils.lerp(1, 0.78, mode);

  cockpitMaterial.color.copy(new THREE.Color(0xf8f5eb).lerp(new THREE.Color(0x071923), reality));
  cockpitMaterial.opacity = THREE.MathUtils.lerp(0.38, 0.78, reality);
  cockpitMaterial.metalness = THREE.MathUtils.lerp(0.05, 0.4, reality);
  cockpitMaterial.roughness = THREE.MathUtils.lerp(0.6, 0.14, reality);

  wheelMaterial.color.copy(new THREE.Color(0x181818).lerp(new THREE.Color(0x050505), reality));
  wheelMaterial.metalness = THREE.MathUtils.lerp(0.2, 0.62, reality);

  carOutlineMaterials.forEach((material) => {
    material.color.copy(new THREE.Color(0x08090a).lerp(new THREE.Color(0xffffff), reality * 0.72));
    material.opacity = THREE.MathUtils.lerp(0.96, 0.2, reality) + mode * 0.55;
  });

  liveryPieces.forEach((piece, index) => {
    piece.material.opacity = THREE.MathUtils.clamp(reality * 1.08 - index * 0.04, 0, 0.94);
  });

  starField.material.opacity = reality * 0.8 * (1 - mode * 0.46);
}

function updateTrack(dt, p) {
  const distance = state.distance;
  laneLines.children.forEach((dash, index) => {
    dash.position.z = wrapZ(dash.userData.baseZ + (distance % 171), -130, 24);
    const glow = smoothStep(p);
    const color = palette[(dash.userData.tintIndex + Math.floor(distance * 0.03)) % palette.length];
    dash.material.color.copy(new THREE.Color(0x101010).lerp(new THREE.Color(color), glow * 0.72));
    dash.material.emissive.copy(new THREE.Color(0x000000).lerp(new THREE.Color(color), glow * 0.9));
    dash.material.emissiveIntensity = glow * (index % 2 === 0 ? 0.75 : 0.45);
  });

  trackEdgeLines.position.z = distance % 4.2;
  trackEdgeLines.material.color.copy(new THREE.Color(0x08090a).lerp(new THREE.Color(0x00e7ff), smoothStep(p)));
  trackEdgeLines.material.opacity = THREE.MathUtils.lerp(0.72, 0.42, p);
}

function updateCity(dt, p) {
  const reality = smoothStep(p);
  buildings.forEach((building, index) => {
    building.position.z += (state.speed + p * 17) * dt;
    if (building.position.z > 19) {
      building.position.z -= 156 + (index % 5) * 1.8;
    }
    const { mesh, outline, windowGroup, color } = building.userData;
    mesh.material.opacity = reality * 0.76;
    mesh.material.color.copy(new THREE.Color(0xf3efe4).lerp(new THREE.Color(color), reality));
    mesh.material.emissive = new THREE.Color(color);
    mesh.material.emissiveIntensity = reality * 0.18;
    outline.material.color.copy(new THREE.Color(0x08090a).lerp(new THREE.Color(0xffffff), reality * 0.35));
    outline.material.opacity = THREE.MathUtils.lerp(0.82, 0.24, reality) + state.modeBlend * 0.45;
    windowGroup.children.forEach((windowLine, row) => {
      windowLine.material.color.setHex(palette[(index + row) % palette.length]);
      windowLine.material.opacity = reality * (0.32 + ((index + row) % 4) * 0.09);
    });
  });

  skylineLines.position.z = (state.distance * 0.32) % 22;
  skylineLines.children.forEach((line) => {
    line.material.opacity = THREE.MathUtils.lerp(0.34, 0.1, reality) + state.modeBlend * 0.16;
  });
}

function updateCollectibles(dt, time) {
  const travel = (state.speed + state.pigment * 0.17) * dt;
  collectibles.forEach((item, index) => {
    item.position.z += travel;
    item.rotation.x += dt * (1.1 + index * 0.03);
    item.rotation.y -= dt * (1.7 + index * 0.02);
    item.userData.ring.rotation.z += dt * 2.2;
    item.position.y = 0.92 + Math.sin(time * 4 + index) * 0.12;

    if (item.position.z > 9.5) {
      resetCollectible(item, -92 - index * 4.5);
    }

    const closeZ = Math.abs(item.position.z - carGroup.position.z) < 1.15;
    const closeX = Math.abs(item.position.x - carGroup.position.x) < 1.05;
    if (closeZ && closeX) {
      collect(item);
      resetCollectible(item, -102 - index * 3.7);
    }
  });
}

function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i -= 1) {
    const burst = bursts[i];
    burst.life -= dt;
    burst.mesh.position.addScaledVector(burst.velocity, dt);
    burst.mesh.rotation.x += dt * burst.spin;
    burst.mesh.rotation.y += dt * burst.spin * 0.7;
    burst.mesh.scale.multiplyScalar(1 + dt * 1.8);
    burst.mesh.material.opacity = Math.max(0, burst.life / burst.maxLife);
    if (burst.life <= 0) {
      worldGroup.remove(burst.mesh);
      burst.mesh.geometry.dispose();
      burst.mesh.material.dispose();
      bursts.splice(i, 1);
    }
  }
}

function updateCamera(dt, time) {
  const mode = state.modeBlend;
  const targetPos3 = new THREE.Vector3(state.lanePosition * 0.22, 5.7 + pointer.y * 0.4, 10.7);
  const targetPos2 = new THREE.Vector3(state.lanePosition * 0.06, 17.5, 11.5);
  const targetPos = targetPos3.lerp(targetPos2, mode);
  camera.position.lerp(targetPos, 1 - Math.exp(-dt * 4.5));

  const look3 = new THREE.Vector3(state.lanePosition * 0.18, 0.65, -11.6);
  const look2 = new THREE.Vector3(state.lanePosition * 0.04, 0.1, 1.2);
  const look = look3.lerp(look2, mode);
  camera.lookAt(look);
  camera.fov = THREE.MathUtils.lerp(58, 34, mode);
  camera.updateProjectionMatrix();

  worldGroup.rotation.z = Math.sin(time * 1.7) * 0.003 + state.switchPulse * Math.sin(time * 18) * 0.035;
  worldGroup.rotation.x = THREE.MathUtils.lerp(0, -0.035, mode);
}

function updateHud(p) {
  const percent = Math.round(p * 100);
  paintFill.style.width = `${percent}%`;
  paintPercent.value = `${percent}%`;
  paintPercent.textContent = `${percent}%`;
  modeReadout.textContent = state.mode.toUpperCase();
}

function moveLane(delta) {
  state.lane = THREE.MathUtils.clamp(state.lane + delta, 0, laneX.length - 1);
  spawnInkLines(delta < 0 ? "left" : "right", 10);
}

function toggleMode() {
  state.mode = state.mode === "3d" ? "2d" : "3d";
  state.switchPulse = 1;
  shell.classList.remove("is-switching");
  void shell.offsetWidth;
  shell.classList.add("is-switching");
  window.setTimeout(() => shell.classList.remove("is-switching"), 820);
  spawnInkLines("switch", 38);
}

function collect(item) {
  state.score += 1;
  state.pigment = Math.min(100, state.pigment + 6.5);
  state.switchPulse = Math.min(1, state.switchPulse + 0.24);
  spawnBurst(item.position, item.userData.color);
  spawnInkLines("collect", 18, item.userData.color);
}

function resetCollectible(item, z) {
  const lane = Math.floor(Math.random() * laneX.length);
  item.userData.lane = lane;
  item.position.set(laneX[lane], 0.92, z - Math.random() * 18);
  item.visible = true;
}

function spawnBurst(position, color) {
  for (let i = 0; i < 12; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.08 + Math.random() * 0.12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      }),
    );
    mesh.position.copy(position);
    const velocity = new THREE.Vector3((Math.random() - 0.5) * 6, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 5);
    bursts.push({
      mesh,
      velocity,
      spin: 4 + Math.random() * 7,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
    });
    worldGroup.add(mesh);
  }
}

function spawnInkLines(type, count, color = 0xffffff) {
  for (let i = 0; i < count; i += 1) {
    const side = type === "left" ? -1 : type === "right" ? 1 : Math.random() > 0.5 ? 1 : -1;
    inkLines.push({
      x: window.innerWidth * (0.5 + (Math.random() - 0.5) * 0.34),
      y: window.innerHeight * (0.45 + (Math.random() - 0.5) * 0.42),
      vx: side * (180 + Math.random() * 540),
      vy: (Math.random() - 0.5) * 420,
      len: 28 + Math.random() * 120,
      life: 0.36 + Math.random() * 0.58,
      maxLife: 0.94,
      width: 1 + Math.random() * 2.2,
      color,
    });
  }
}

function renderInkFx(dt) {
  inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
  if (inkLines.length === 0) return;
  inkCtx.save();
  inkCtx.globalCompositeOperation = "lighter";
  const scale = window.devicePixelRatio || 1;
  for (let i = inkLines.length - 1; i >= 0; i -= 1) {
    const line = inkLines[i];
    line.life -= dt;
    line.x += line.vx * dt;
    line.y += line.vy * dt;
    line.vx *= 0.985;
    line.vy *= 0.985;
    const alpha = Math.max(0, line.life / line.maxLife);
    const c = new THREE.Color(line.color);
    inkCtx.strokeStyle = `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
    inkCtx.lineWidth = line.width * scale;
    inkCtx.beginPath();
    inkCtx.moveTo(line.x * scale, line.y * scale);
    inkCtx.lineTo((line.x - line.vx * 0.025 - line.len) * scale, (line.y - line.vy * 0.025) * scale);
    inkCtx.stroke();
    if (line.life <= 0) inkLines.splice(i, 1);
  }
  inkCtx.restore();
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  resizeInkCanvas();
}

function resizeInkCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  inkCanvas.width = Math.floor(window.innerWidth * ratio);
  inkCanvas.height = Math.floor(window.innerHeight * ratio);
}

function createWedgeGeometry(width, height, depth) {
  const hw = width / 2;
  const hd = depth / 2;
  const vertices = new Float32Array([
    -hw, -height / 2, hd,
    hw, -height / 2, hd,
    hw * 0.7, height / 2, hd * 0.6,
    -hw * 0.7, height / 2, hd * 0.6,
    -hw * 0.38, -height / 2, -hd,
    hw * 0.38, -height / 2, -hd,
    hw * 0.18, height / 2, -hd,
    -hw * 0.18, height / 2, -hd,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    3, 2, 6, 3, 6, 7,
    1, 5, 6, 1, 6, 2,
    0, 3, 7, 0, 7, 4,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeLine(points, color, opacity) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  return new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  );
}

function wrapZ(value, min, max) {
  const range = max - min;
  return ((((value - min) % range) + range) % range) + min;
}

function smoothStep(value) {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
}

function mulberry32(seed) {
  return function rand() {
    let t = seed += 0x6d2b79f5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
