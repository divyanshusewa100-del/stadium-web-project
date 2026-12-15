import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Settings ----------
const OVAL = 52 / 75;          // same oval shape as the stadium
const COUNT = 24;              // number of skyboxes around the stadium
const RADIUS = 107.5;          // distance from the centre (back wall touches the upper tier)
const FLOOR_Y = 22;            // height of the box floor (just above the middle tier)
const WIDTH = 18;              // box size in metres
const HEIGHT = 4;
const DEPTH = 3;
const PRICE = 7500;            // NPR per seat
const CHAIRS_PER_ROW = 8;
const CHAIR_SPACING = 2;
const TAKEN_CHANCE = 0.3;
const LEATHER = new THREE.Color('#7b4a2e'); // brown leather
const TAKEN_COLOR = new THREE.Color('#4a4a4a');

// ---------- Shared materials (made once, used by every box) ----------
const wallMaterial = new THREE.MeshStandardMaterial({ color: '#d9d4cc' });
const woodMaterial = new THREE.MeshStandardMaterial({
  color: '#a0704f',
  emissive: '#ffcc99',      // a warm glow, like lights inside the box
  emissiveIntensity: 0.25,
});
const frameMaterial = new THREE.MeshStandardMaterial({ color: '#2b2b2b' });

// ---------- One leather armchair (seat + backrest + two arms) ----------
function createArmchairShape() {
  const seat = new THREE.BoxGeometry(0.8, 0.35, 0.8);
  seat.translate(0, 0.35, 0);
  const back = new THREE.BoxGeometry(0.8, 0.8, 0.2);
  back.translate(0, 0.75, -0.35);
  const leftArm = new THREE.BoxGeometry(0.15, 0.3, 0.8);
  leftArm.translate(-0.42, 0.6, 0);
  const rightArm = new THREE.BoxGeometry(0.15, 0.3, 0.8);
  rightArm.translate(0.42, 0.6, 0);
  return mergeGeometries([seat, back, leftArm, rightArm]);
}
const ARMCHAIR = createArmchairShape();

// Small helper: add a box-shaped part to a group
function addPart(group, sizeX, sizeY, sizeZ, x, y, z, material) {
  const part = new THREE.Mesh(new THREE.BoxGeometry(sizeX, sizeY, sizeZ), material);
  part.position.set(x, y, z);
  group.add(part);
  return part;
}

// ---------- Build one skybox ----------
// Inside the box: x = left/right, y = up, z = towards the pitch
function createSkybox(i) {
  const angle = ((i + 0.5) / COUNT) * Math.PI * 2;
  const x = RADIUS * Math.sin(angle);
  const z = RADIUS * Math.cos(angle) * OVAL;

  const box = new THREE.Group();
  box.name = `Skybox ${i + 1}`;
  box.position.set(x, FLOOR_Y, z);
  box.rotation.y = Math.atan2(-x, -z); // face the pitch

  // Walls, floor and roof
  addPart(box, WIDTH, 0.2, DEPTH, 0, -0.1, 0, wallMaterial);                        // floor
  addPart(box, WIDTH + 0.4, 0.3, DEPTH + 0.6, 0, HEIGHT + 0.15, 0.3, wallMaterial); // roof (sticks out a bit)
  addPart(box, WIDTH, HEIGHT, 0.2, 0, HEIGHT / 2, -DEPTH / 2, woodMaterial);        // back wall (warm wood)
  addPart(box, 0.2, HEIGHT, DEPTH, -WIDTH / 2, HEIGHT / 2, 0, wallMaterial);        // left wall
  addPart(box, 0.2, HEIGHT, DEPTH, WIDTH / 2, HEIGHT / 2, 0, wallMaterial);         // right wall
  addPart(box, WIDTH - 0.4, 0.35, 1.3, 0, 0.175, -0.85, woodMaterial);              // step for the back row
  addPart(box, WIDTH, 0.6, 0.25, 0, 0.3, DEPTH / 2, frameMaterial);                 // dark frame under the glass

  // The glass front (this is what you click - each box has its own material so it can glow)
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH - 0.4, HEIGHT - 0.6),
    new THREE.MeshStandardMaterial({
      color: '#bfe6ff',
      transparent: true,
      opacity: 0.3,        // see-through
      roughness: 0.05,     // shiny
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  glass.position.set(0, HEIGHT / 2 + 0.3, DEPTH / 2);
  box.add(glass);

  // Work out the box's position in the world, so the chairs can be placed correctly
  box.updateMatrixWorld(true);

  // ----- Armchairs: 2 rows of 8 (one InstancedMesh per box) -----
  const total = CHAIRS_PER_ROW * 2;
  const seats = new THREE.InstancedMesh(ARMCHAIR, new THREE.MeshStandardMaterial(), total);
  const seatInfo = [];
  const helper = new THREE.Object3D();
  const worldMatrix = new THREE.Matrix4();
  let n = 0;

  for (let row = 0; row < 2; row++) {
    for (let s = 0; s < CHAIRS_PER_ROW; s++) {
      // Position inside the box
      helper.position.set(
        (s - (CHAIRS_PER_ROW - 1) / 2) * CHAIR_SPACING, // spread left to right
        row * 0.35,                                     // back row sits on the step
        0.55 - row * 1.2                                // back row is further back
      );
      helper.updateMatrix();

      // Box position × chair position = chair position in the world
      worldMatrix.multiplyMatrices(box.matrixWorld, helper.matrix);
      seats.setMatrixAt(n, worldMatrix);

      const status = Math.random() < TAKEN_CHANCE ? 'taken' : 'available';
      seats.setColorAt(n, status === 'taken' ? TAKEN_COLOR : LEATHER);
      seatInfo.push({ row: row + 1, seat: s + 1, status });
      n++;
    }
  }
  seats.userData.seats = seatInfo;

  // The box's "ID card" (stored on the glass, because that's what gets clicked)
  glass.name = box.name;
  glass.userData = {
    number: i + 1,
    stand: 'VIP Skybox',
    tier: 'VIP',
    isSkybox: true,      // lets the panel show it differently from normal blocks
    gate: 'VIP',
    price: PRICE,
    totalSeats: total,
    availableSeats: seatInfo.filter((s) => s.status === 'available').length,
    seatMesh: seats,
  };

  return { box, glass, seats };
}

// ---------- Build all the skyboxes ----------
export function createSkyboxes() {
  const group = new THREE.Group();
  group.name = 'skyboxes';

  const clickable = []; // the glass fronts
  const seatMeshes = []; // the armchairs

  for (let i = 0; i < COUNT; i++) {
    const { box, glass, seats } = createSkybox(i);
    group.add(box);
    clickable.push(glass);
    seatMeshes.push(seats);
  }

  return { group, clickable, seatMeshes };
}