import * as THREE from 'three';

// The stadium is an oval, not a circle.
// We build a circle, then squash it to this shape.
const OVAL = 52 / 75;

// Builds one tier (ring of stepped seating) around the pitch
function createTier(startRadius, startHeight, rows, rowDepth, rowRise, color) {
  // A side view of the tier, drawn as points (distance from centre, height)
  const points = [];
  let r = startRadius;
  let h = startHeight;

  points.push(new THREE.Vector2(r, 0)); // bottom of the front wall
  points.push(new THREE.Vector2(r, h)); // top of the front wall

  // Make the steps: go back one row, then up one row, again and again
  for (let i = 0; i < rows; i++) {
    r += rowDepth;
    points.push(new THREE.Vector2(r, h)); // step back
    h += rowRise;
    points.push(new THREE.Vector2(r, h)); // step up
  }

  points.push(new THREE.Vector2(r + 1, h)); // walkway at the top
  points.push(new THREE.Vector2(r + 1, 0)); // back wall down to the ground

  // Spin that side view all the way round, like a pottery wheel
  const geometry = new THREE.LatheGeometry(points, 128);
  const material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
  const tier = new THREE.Mesh(geometry, material);

  tier.scale.z = OVAL; // squash the circle into an oval
  return tier;
}

// Builds the whole stadium and gives it back as one group
export function createStadium() {
  const stadium = new THREE.Group();
  stadium.name = 'stadium';

  // Dark grass between the pitch and the stands
  const apron = new THREE.Mesh(
    new THREE.CircleGeometry(76, 128),
    new THREE.MeshStandardMaterial({ color: '#246b45' })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.scale.y = OVAL;
  apron.position.y = -0.05; // just below the pitch
  stadium.add(apron);

  // Three tiers: (start distance, start height, rows, row depth, row height, colour)
  stadium.add(createTier(75, 1, 25, 0.8, 0.4, '#c0392b'));   // lower tier (red)
  stadium.add(createTier(96, 14, 15, 0.8, 0.5, '#2a4d9b'));  // middle tier (blue)
  stadium.add(createTier(109, 24, 30, 0.8, 0.55, '#b03a2e')); // upper tier (red)

  return stadium;
}