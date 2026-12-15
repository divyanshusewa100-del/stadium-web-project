
import * as THREE from 'three';

// ---------- Settings ----------
const LENGTH = 105;   // pitch length (metres)
const WIDTH = 68;     // pitch width
const STRIPES = 14;   // number of mowing stripes
const LINE = 0.3;     // white line thickness
const LINE_Y = 0.05;  // lines sit a tiny bit above the grass

// ---------- Striped grass texture (a picture drawn with code) ----------
function createStripeTexture() {
  const canvas = document.createElement('canvas'); // an invisible drawing board
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const stripeWidth = canvas.width / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e8b57' : '#38a066'; // dark, light, dark, light...
    ctx.fillRect(i * stripeWidth, 0, stripeWidth + 1, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas); // turn the drawing into a texture
  texture.colorSpace = THREE.SRGBColorSpace;       // show the colours correctly
  texture.anisotropy = 8;                          // stays sharp when seen at an angle
  return texture;
}

// ---------- One goal (posts, crossbar and net) ----------
// side = -1 for the left goal, 1 for the right goal
function createGoal(side) {
  const goal = new THREE.Group();
  goal.position.x = side * (LENGTH / 2);

  const white = new THREE.MeshStandardMaterial({ color: '#ffffff' });
  const postShape = new THREE.CylinderGeometry(0.12, 0.12, 2.44, 12); // real goal: 2.44 m high

  // Two posts, 7.32 m apart (real goal size)
  for (const z of [-3.66, 3.66]) {
    const post = new THREE.Mesh(postShape, white);
    post.position.set(0, 1.22, z);
    goal.add(post);
  }

  // Crossbar across the top
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.56, 12), white);
  bar.rotation.x = Math.PI / 2; // lie it sideways
  bar.position.y = 2.44;
  goal.add(bar);

  // Net: a see-through box made of white lines, behind the goal line
  const net = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2.44, 7.32, 4, 5, 14), // the last 3 numbers = how many squares
    new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.5 })
  );
  net.position.set(side * 1, 1.22, 0); // 1 m behind the line
  goal.add(net);

  return goal;
}

// ---------- The whole pitch ----------
export function createPitch() {
  const pitch = new THREE.Group();
  pitch.name = 'pitch';

  // Grass with stripes
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(LENGTH, WIDTH),
    new THREE.MeshStandardMaterial({ map: createStripeTexture() })
  );
  grass.rotation.x = -Math.PI / 2; // lay it flat
  pitch.add(grass);

  // ----- White lines -----
  const lineMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  // One flat white strip
  function addStrip(sizeX, sizeZ, x, z) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), lineMaterial);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, LINE_Y, z);
    pitch.add(strip);
  }

  // A rectangle outline (4 strips)
  function addRectangle(sizeX, sizeZ, x, z) {
    addStrip(sizeX, LINE, x, z - sizeZ / 2); // top
    addStrip(sizeX, LINE, x, z + sizeZ / 2); // bottom
    addStrip(LINE, sizeZ, x - sizeX / 2, z); // left
    addStrip(LINE, sizeZ, x + sizeX / 2, z); // right
  }

  // A flat white circle or ring
  function addRound(geometry, x) {
    const round = new THREE.Mesh(geometry, lineMaterial);
    round.rotation.x = -Math.PI / 2;
    round.position.set(x, LINE_Y, 0);
    pitch.add(round);
  }

  addRectangle(LENGTH, WIDTH, 0, 0);    // outside lines
  addStrip(LINE, WIDTH, 0, 0);          // halfway line
  addRectangle(16.5, 40.3, -44.25, 0);  // left penalty box
  addRectangle(16.5, 40.3, 44.25, 0);   // right penalty box
  addRectangle(5.5, 18.3, -49.75, 0);   // left goal box
  addRectangle(5.5, 18.3, 49.75, 0);    // right goal box

  addRound(new THREE.RingGeometry(9, 9.3, 64), 0);    // centre circle
  addRound(new THREE.CircleGeometry(0.4, 32), 0);     // centre spot
  addRound(new THREE.CircleGeometry(0.3, 32), -41.5); // left penalty spot (11 m from goal)
  addRound(new THREE.CircleGeometry(0.3, 32), 41.5);  // right penalty spot

  // ----- Goals -----
  pitch.add(createGoal(-1));
  pitch.add(createGoal(1));

  return pitch;
}