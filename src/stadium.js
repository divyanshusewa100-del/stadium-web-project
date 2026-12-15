import * as THREE from 'three';

// ---------- Settings ----------
const OVAL = 52 / 75;                          // squash the circle into an oval
const SECTIONS_PER_TIER = 20;                  // how many slices each tier is cut into
const GAP = THREE.MathUtils.degToRad(0.6);     // small aisle between sections
const VIP_PRICE = 5000;                        // price for the VIP Box (NPR)

// ---------- Data: one object for each tier (prices in NPR) ----------
const TIERS = [
  { level: 1, name: 'Lower',  startRadius: 75,  startHeight: 1,  rows: 25, rowDepth: 0.8, rowRise: 0.4,  color: '#c0392b', sidePrice: 1500, endPrice: 1000 },
  { level: 2, name: 'Middle', startRadius: 96,  startHeight: 14, rows: 15, rowDepth: 0.8, rowRise: 0.5,  color: '#2a4d9b', sidePrice: 2500, endPrice: 1800 },
  { level: 3, name: 'Upper',  startRadius: 109, startHeight: 24, rows: 30, rowDepth: 0.8, rowRise: 0.55, color: '#b03a2e', sidePrice: 800,  endPrice: 500 },
];

// ---------- Side view of a tier (the steps) ----------
function makeTierProfile(tier) {
  const points = [];
  let r = tier.startRadius;
  let h = tier.startHeight;

  points.push(new THREE.Vector2(r, 0)); // bottom of front wall
  points.push(new THREE.Vector2(r, h)); // top of front wall

  for (let i = 0; i < tier.rows; i++) {
    r += tier.rowDepth;
    points.push(new THREE.Vector2(r, h)); // step back
    h += tier.rowRise;
    points.push(new THREE.Vector2(r, h)); // step up
  }

  points.push(new THREE.Vector2(r + 1, h)); // walkway at the top
  points.push(new THREE.Vector2(r + 1, 0)); // back wall
  return points;
}

// ---------- Which stand is at this angle? ----------
// 0° = South (nearest the camera), 90° = East, 180° = North, 270° = West
function getStandName(angleDeg) {
  if (angleDeg >= 315 || angleDeg < 45) return 'South Stand';
  if (angleDeg < 135) return 'East Stand';
  if (angleDeg < 225) return 'North Stand';
  return 'West Stand';
}

// ---------- Build one section (one pizza slice) ----------
function createSection(tier, index, points) {
  const sliceSize = (Math.PI * 2) / SECTIONS_PER_TIER;  // size of one slice
  const start = index * sliceSize + GAP / 2;            // where this slice starts

  // LatheGeometry(points, smoothness, start angle, slice size)
  const geometry = new THREE.LatheGeometry(points, 12, start, sliceSize - GAP);

  // Work out the section's details
  const centreAngle = (index + 0.5) * (360 / SECTIONS_PER_TIER);
  const stand = getStandName(centreAngle);
  const isSide = stand === 'South Stand' || stand === 'North Stand';
  const isVIP = tier.level === 2 && (index === 0 || index === SECTIONS_PER_TIER - 1);

  let price;
  if (isVIP) price = VIP_PRICE;
  else if (isSide) price = tier.sidePrice;
  else price = tier.endPrice;

  // Colour: VIP is gold; other sections alternate light and dark
  const color = new THREE.Color(isVIP ? '#d4a017' : tier.color);
  if (!isVIP && index % 2 === 1) color.offsetHSL(0, 0, 0.06);

  const material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
  const section = new THREE.Mesh(geometry, material);
  section.scale.z = OVAL;

  // Save the section's information inside the mesh (we'll use it for clicking)
  const number = tier.level * 100 + index + 1; // e.g. 101, 215, 320
  section.name = `Section ${number}`;
  section.userData = {
    number: number,
    stand: isVIP ? 'VIP Box' : stand,
    tier: tier.name,
    price: price,
  };

  return section;
}

// ---------- Build the whole stadium ----------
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
  apron.position.y = -0.05;
  stadium.add(apron);

  // Build every section of every tier
  const sections = [];
  for (const tier of TIERS) {
    const points = makeTierProfile(tier);
    for (let i = 0; i < SECTIONS_PER_TIER; i++) {
      const section = createSection(tier, i, points);
      stadium.add(section);
      sections.push(section);
    }
  }

  // Keep a list of all sections so we can click them later
  stadium.userData.sections = sections;

  // Print a table of all sections (open the browser console with F12 to see it)
  console.table(sections.map((s) => s.userData));

  return stadium;
}