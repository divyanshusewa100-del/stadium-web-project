import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSurroundings } from './surroundings.js';
import { createPitch } from './pitch.js';           // NEW: pitch, lines and goals
import { createStadium } from './stadium.js';
import { createScoreboard } from './scoreboard.js'; // NEW: scoreboard
import { setupSectionPicker } from './sectionPicker.js';
import { setupCameraShow } from './cameraShow.js';
import { setupAtmosphere } from './atmosphere.js';

// ---------- 1. Scene ----------
const scene = new THREE.Scene();

// ---------- 2. Camera ----------
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  1,    // nearest distance
  1000  // furthest distance
);
camera.position.set(0, 140, 200);

// ---------- 3. Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // sharp on high-resolution screens
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('#app').appendChild(renderer.domElement);

// ---------- 4. Mouse controls ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;                 // smooth movement
controls.maxPolarAngle = Math.PI / 2 - 0.05;   // stop the camera going under the ground
controls.minDistance = 20;                     // closest zoom
controls.maxDistance = 400;                    // furthest zoom

// ---------- 5. Build the world ----------
scene.add(createSurroundings()); // park, trees, paths
scene.add(createPitch());        // NEW: striped grass, lines, goals

const stadium = createStadium(); // tiers, sections, seats
scene.add(stadium);

scene.add(createScoreboard());   // NEW: scoreboard on the roof

// ---------- 6. Interaction ----------
setupSectionPicker(camera, renderer, stadium.userData.sections, controls); // clicking, panel, flights
setupCameraShow(camera, controls, renderer);                               // intro and auto-rotate

// ---------- 7. Lights, roof, floodlights, fog and day/night ----------
// This must come AFTER everything else is added, so shadows are turned on for all of it
setupAtmosphere(scene, renderer);

// ---------- 8. Animation loop ----------
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

// ---------- 9. Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});