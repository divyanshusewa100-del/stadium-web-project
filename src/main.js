import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStadium } from './stadium.js';
import { setupSectionPicker } from './sectionPicker.js';
import { setupAtmosphere } from './atmosphere.js'; // NEW: lights, roof, floodlights, day/night

// ---------- 1. Scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#87ceeb'); // sky blue

// ---------- 2. Camera ----------
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  1,    // nearest distance - stops flickering lines on the pitch
  1000  // furthest distance
);
camera.position.set(0, 140, 200); // x = side, y = height, z = distance

// ---------- 3. Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // sharp on high-resolution screens
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('#app').appendChild(renderer.domElement);

// ---------- 4. Lights ----------
// MOVED: all lights now live in atmosphere.js (see section 10)

// ---------- 5. Mouse controls ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;                 // smooth movement
controls.maxPolarAngle = Math.PI / 2 - 0.05;   // stop the camera going under the ground
controls.minDistance = 20;                     // closest zoom
controls.maxDistance = 400;                    // furthest zoom

// ---------- 6. Ground around the stadium ----------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.MeshStandardMaterial({ color: '#555555' })
);
ground.rotation.x = -Math.PI / 2; // lay it flat
ground.position.y = -0.3;         // a bit lower, so it never flickers with the grass
scene.add(ground);

// ---------- 7. The pitch (105 m long, 68 m wide, like a real one) ----------
const pitch = new THREE.Mesh(
  new THREE.PlaneGeometry(105, 68),
  new THREE.MeshStandardMaterial({ color: '#2e8b57' })
);
pitch.rotation.x = -Math.PI / 2; // lay it flat
scene.add(pitch);

// ---------- 8. White lines ----------
const lineMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const LINE = 0.3; // line thickness in metres

// Draws one flat white strip
function addStrip(sizeX, sizeZ, x, z) {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), lineMaterial);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(x, 0.05, z); // a tiny bit above the grass
  scene.add(strip);
}

// Draws a rectangle outline using 4 strips
function addRectangle(sizeX, sizeZ, x, z) {
  addStrip(sizeX, LINE, x, z - sizeZ / 2); // top
  addStrip(sizeX, LINE, x, z + sizeZ / 2); // bottom
  addStrip(LINE, sizeZ, x - sizeX / 2, z); // left
  addStrip(LINE, sizeZ, x + sizeX / 2, z); // right
}

addRectangle(105, 68, 0, 0);          // outside lines
addStrip(LINE, 68, 0, 0);             // halfway line
addRectangle(16.5, 40.3, -44.25, 0);  // left penalty box
addRectangle(16.5, 40.3, 44.25, 0);   // right penalty box
addRectangle(5.5, 18.3, -49.75, 0);   // left goal box
addRectangle(5.5, 18.3, 49.75, 0);    // right goal box

// Centre circle and centre spot
const circle = new THREE.Mesh(new THREE.RingGeometry(9, 9.3, 64), lineMaterial);
circle.rotation.x = -Math.PI / 2;
circle.position.y = 0.05;
scene.add(circle);

const spot = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), lineMaterial);
spot.rotation.x = -Math.PI / 2;
spot.position.y = 0.05;
scene.add(spot);

// ---------- 9. The stadium ----------
const stadium = createStadium();
scene.add(stadium);

// Make sections and seats clickable (and let it fly the camera)
setupSectionPicker(camera, renderer, stadium.userData.sections, controls);

// ---------- 10. Lights, roof, floodlights and day/night (NEW) ----------
// This must come AFTER everything else is added, so shadows are turned on for all of it
setupAtmosphere(scene, renderer);

// ---------- 11. Animation loop ----------
renderer.setAnimationLoop(() => {
  controls.update(); // needed for smooth movement
  renderer.render(scene, camera);
});

// ---------- 12. Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});