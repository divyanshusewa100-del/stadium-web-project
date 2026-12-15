import './style.css';
import * as THREE from 'three';

// 1. The scene: the "world" that holds everything
const scene = new THREE.Scene();
scene.background = new THREE.Color('#87ceeb'); // sky blue

// 2. The camera: our eye looking at the world
const camera = new THREE.PerspectiveCamera(
  75,                                      // how wide the view is
  window.innerWidth / window.innerHeight,  // screen shape
  0.1,                                     // nearest thing we can see
  1000                                     // farthest thing we can see
);
camera.position.z = 5; // move the camera back so we can see the cube

// 3. The renderer: draws the world onto the screen
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('#app').appendChild(renderer.domElement);

// 4. Lights: without light, everything looks black
const sunLight = new THREE.DirectionalLight('#ffffff', 2);
sunLight.position.set(5, 5, 5);
scene.add(sunLight);
scene.add(new THREE.AmbientLight('#ffffff', 0.5));

// 5. Our first object: a green cube
const geometry = new THREE.BoxGeometry(2, 2, 2);                       // the shape
const material = new THREE.MeshStandardMaterial({ color: '#2e8b57' }); // the look
const cube = new THREE.Mesh(geometry, material);                       // shape + look
scene.add(cube);

// 6. Animation: runs about 60 times every second
renderer.setAnimationLoop(() => {
  cube.rotation.x += 0.01;
  cube.rotation.y += 0.01;
  renderer.render(scene, camera);
});

// 7. Keep it looking right when the window changes size
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});