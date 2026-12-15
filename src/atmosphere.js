import * as THREE from 'three';

const OVAL = 52 / 75; // same oval shape as stadium.js

// Settings for each mode
const DAY = { sky: '#87ceeb', skyLight: 1.5, sun: 2, flood: 0, glow: 0.2 };
const NIGHT = { sky: '#0b1026', skyLight: 0.15, sun: 0.1, flood: 4, glow: 3 };

// ---------- Roof over the North Stand ----------
function createRoof() {
  const roof = new THREE.Group();
  roof.name = 'roof';

  const metal = new THREE.MeshStandardMaterial({
    color: '#e9ecef',
    metalness: 0.3,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });

  // Side view of the roof: a sloped line from front edge to back edge
  const points = [new THREE.Vector2(100, 47), new THREE.Vector2(137, 50)];

  // Spin it only part of the way round (about 85°), centred on the North Stand
  const start = Math.PI - 0.75;
  const size = 1.5;
  const sheet = new THREE.Mesh(new THREE.LatheGeometry(points, 48, start, size), metal);
  sheet.scale.z = OVAL;
  roof.add(sheet);

  // Pillars holding up the back of the roof
  const pillarShape = new THREE.CylinderGeometry(0.6, 0.6, 50, 12);
  for (let i = 0; i <= 5; i++) {
    const angle = start + (i / 5) * size;
    const pillar = new THREE.Mesh(pillarShape, metal);
    pillar.position.set(137 * Math.sin(angle), 25, 137 * Math.cos(angle) * OVAL);
    roof.add(pillar);
  }

  return roof;
}

// ---------- Four floodlight towers ----------
function createFloodlights() {
  const towers = [];
  const poleMaterial = new THREE.MeshStandardMaterial({ color: '#8a8a8a' });

  for (const degrees of [45, 135, 225, 315]) {
    const angle = THREE.MathUtils.degToRad(degrees);
    const x = 150 * Math.sin(angle);
    const z = 150 * Math.cos(angle) * OVAL;

    const tower = new THREE.Group();
    tower.position.set(x, 0, z);
    tower.rotation.y = Math.atan2(-x, -z); // face the pitch

    // The pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 60, 12), poleMaterial);
    pole.position.y = 30;
    tower.add(pole);

    // The light panel at the top (it glows at night)
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(12, 6, 1.5),
      new THREE.MeshStandardMaterial({ color: '#dddddd', emissive: '#fff6d5', emissiveIntensity: 0.2 })
    );
    head.position.y = 62;
    head.rotation.x = 0.4; // tilt down towards the pitch
    tower.add(head);

    // The actual light beam, pointing at the centre spot
    // SpotLight(colour, brightness, distance, beam width, soft edge, fade)
    const light = new THREE.SpotLight('#fff6d5', 0, 0, Math.PI / 6, 0.5, 0);
    light.position.set(0, 62, 0);
    tower.add(light);

    towers.push({ tower, head, light });
  }

  return towers;
}

// ---------- Set up all lighting, the roof, towers and the day/night button ----------
export function setupAtmosphere(scene, renderer) {
  // Turn on shadows
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // soft edges

  // NEW: fog - far-away things fade into the sky colour (starts at 450 m, full at 1000 m)
  scene.fog = new THREE.Fog(DAY.sky, 450, 1000);

  // Soft light from the sky
  const skyLight = new THREE.HemisphereLight('#ffffff', '#444444', DAY.skyLight);
  scene.add(skyLight);

  // The sun (casts shadows)
  const sun = new THREE.DirectionalLight('#ffffff', DAY.sun);
  sun.position.set(80, 150, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); // shadow sharpness
  sun.shadow.bias = -0.0005;
  const box = sun.shadow.camera;      // the area that gets shadows
  box.left = -160;
  box.right = 160;
  box.top = 160;
  box.bottom = -160;
  box.near = 10;
  box.far = 400;
  scene.add(sun);

  // Roof and floodlight towers
  scene.add(createRoof());
  const floodlights = createFloodlights();
  floodlights.forEach((f) => scene.add(f.tower));

  // Let every normal object cast and receive shadows (not seats or trees, to keep it fast)
  scene.traverse((object) => {
    if (object.isMesh && !object.isInstancedMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  // ---------- Day / night switch ----------
  function applyMode(mode) {
    scene.background = new THREE.Color(mode.sky);
    scene.fog.color.set(mode.sky); // NEW: fog matches the sky
    skyLight.intensity = mode.skyLight;
    sun.intensity = mode.sun;
    floodlights.forEach((f) => {
      f.light.intensity = mode.flood;
      f.head.material.emissiveIntensity = mode.glow;
    });
  }

  let isNight = false;
  const button = document.createElement('button');
  button.id = 'daynight-button';
  button.textContent = '🌙 Night match';
  button.onclick = () => {
    isNight = !isNight; // flip between true and false
    applyMode(isNight ? NIGHT : DAY);
    button.textContent = isNight ? '☀ Day' : '🌙 Night match';
  };
  document.body.appendChild(button);

  applyMode(DAY); // start in daytime
}