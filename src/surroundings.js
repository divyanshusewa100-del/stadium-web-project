
import * as THREE from 'three';

// ---------- Settings ----------
const OVAL = 52 / 75;        // same oval shape as the stadium
const PLAZA_RADIUS = 170;    // stone area around the stadium
const ROAD_INNER = 215;      // ring road (inside edge)
const ROAD_OUTER = 228;      // ring road (outside edge)
const PATH_COUNT = 8;        // footpaths from the road to the stadium
const PATH_WIDTH = 6;
const TREE_COUNT = 1200;
const PARK_SIZE = 450;       // trees are placed from -450 to +450 metres

// The angle of each footpath (spread evenly around the stadium)
const PATH_ANGLES = [];
for (let i = 0; i < PATH_COUNT; i++) {
  PATH_ANGLES.push((i / PATH_COUNT) * Math.PI * 2 + Math.PI / PATH_COUNT);
}

// ---------- Big grass area ----------
function createGrass() {
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ color: '#5f9e48' })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.4; // lowest layer
  return grass;
}

// ---------- Plaza, ring road and footpaths ----------
// Built as circles, then the whole group is squashed into an oval like the stadium
function createGroundFeatures() {
  const group = new THREE.Group();
  group.scale.z = OVAL;

  // Stone plaza around the stadium
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(PLAZA_RADIUS, 128),
    new THREE.MeshStandardMaterial({ color: '#c8c4bb' })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = -0.3;
  group.add(plaza);

  // Ring road
  const road = new THREE.Mesh(
    new THREE.RingGeometry(ROAD_INNER, ROAD_OUTER, 128),
    new THREE.MeshStandardMaterial({ color: '#6b6b6b' })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = -0.28;
  group.add(road);

  // Footpaths: each one sits inside a "pivot" that we turn to the right angle
  const pathMaterial = new THREE.MeshStandardMaterial({ color: '#d9d3c7' });
  const pathLength = ROAD_INNER - PLAZA_RADIUS + 4;
  const pathMiddle = (PLAZA_RADIUS + ROAD_INNER) / 2;

  for (const angle of PATH_ANGLES) {
    const pivot = new THREE.Object3D();
    pivot.rotation.y = angle; // turn to face this direction

    const path = new THREE.Mesh(new THREE.PlaneGeometry(PATH_WIDTH, pathLength), pathMaterial);
    path.rotation.x = -Math.PI / 2; // lay flat
    path.position.set(0, -0.27, pathMiddle); // move out from the centre
    pivot.add(path);
    group.add(pivot);
  }

  return group;
}

// ---------- Is this spot free for a tree? ----------
function isFreeForTree(x, z) {
  // Undo the oval squash, so we can measure distance like on a circle
  const ux = x;
  const uz = z / OVAL;
  const distance = Math.hypot(ux, uz);

  if (distance < PLAZA_RADIUS + 10) return false;                          // on the plaza
  if (distance > ROAD_INNER - 6 && distance < ROAD_OUTER + 6) return false; // on the road

  // On a footpath?
  const angle = Math.atan2(ux, uz);
  for (const pathAngle of PATH_ANGLES) {
    let diff = angle - pathAngle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // keep between -180° and 180°
    const sideways = Math.abs(distance * Math.sin(diff));
    if (Math.abs(diff) < Math.PI / 2 && distance < ROAD_OUTER && sideways < PATH_WIDTH) {
      return false;
    }
  }

  return true;
}

// ---------- Trees (two InstancedMeshes: trunks and leafy tops) ----------
function createTrees() {
  const trunkShape = new THREE.CylinderGeometry(0.4, 0.6, 4, 6);
  trunkShape.translate(0, 2, 0); // stand on the ground
  const crownShape = new THREE.IcosahedronGeometry(3.5, 1); // a round, low-poly ball
  crownShape.translate(0, 6.5, 0); // sit on top of the trunk

  const trunks = new THREE.InstancedMesh(
    trunkShape,
    new THREE.MeshStandardMaterial({ color: '#6b4423' }),
    TREE_COUNT
  );
  const crowns = new THREE.InstancedMesh(
    crownShape,
    new THREE.MeshStandardMaterial({ flatShading: true }), // flat shading = stylised look
    TREE_COUNT
  );

  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  let placed = 0;
  let tries = 0;

  while (placed < TREE_COUNT && tries < TREE_COUNT * 10) {
    tries++;

    // Pick a random spot in the park
    const x = (Math.random() * 2 - 1) * PARK_SIZE;
    const z = (Math.random() * 2 - 1) * PARK_SIZE;
    if (!isFreeForTree(x, z)) continue; // spot taken? try again

    // Random size and rotation, so trees don't all look the same
    const size = 0.7 + Math.random() * 0.8;
    helper.position.set(x, 0, z);
    helper.scale.set(size, size, size);
    helper.rotation.y = Math.random() * Math.PI * 2;
    helper.updateMatrix();

    trunks.setMatrixAt(placed, helper.matrix);
    crowns.setMatrixAt(placed, helper.matrix);

    // Slightly different green for each tree
    color.setHSL(0.27 + Math.random() * 0.06, 0.45, 0.25 + Math.random() * 0.12);
    crowns.setColorAt(placed, color);

    placed++;
  }

  // In case not every tree found a spot
  trunks.count = placed;
  crowns.count = placed;

  return [trunks, crowns];
}

// ---------- Everything around the stadium ----------
export function createSurroundings() {
  const surroundings = new THREE.Group();
  surroundings.name = 'surroundings';

  surroundings.add(createGrass());
  surroundings.add(createGroundFeatures());
  surroundings.add(...createTrees());

  return surroundings;
}