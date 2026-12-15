import * as THREE from 'three';
import { createSkyboxes } from './skyboxes.js'; // VIP glass boxes

// ---------- Settings ----------
const OVAL = 52 / 75;                          // squash the circle into an oval
const SECTIONS_PER_TIER = 20;                  // how many slices each tier is cut into
const GAP = THREE.MathUtils.degToRad(0.6);     // small aisle between sections
const VIP_PRICE = 5000;                        // price for the VIP Box (NPR)

const SEAT_SPACING = 0.6;                      // metres between seats in a row
const TAKEN_CHANCE = 0.3;                      // 30% of seats are already sold (demo)
const TAKEN_COLOR = new THREE.Color('#4a4a4a'); // dark grey for taken seats
const VIP_COLOR = '#d4a017';                   // gold

// ---------- Data: one object for each tier (prices in NPR) ----------
const TIERS = [
  { level: 1, name: 'Lower',  startRadius: 75,  startHeight: 1,  rows: 25, rowDepth: 0.8, rowRise: 0.4,  color: '#c0392b', sidePrice: 1500, endPrice: 1000 },
  { level: 2, name: 'Middle', startRadius: 96,  startHeight: 14, rows: 15, rowDepth: 0.8, rowRise: 0.5,  color: '#2a4d9b', sidePrice: 2500, endPrice: 1800 },
  { level: 3, name: 'Upper',  startRadius: 109, startHeight: 27, rows: 30, rowDepth: 0.8, rowRise: 0.55, color: '#b03a2e', sidePrice: 800,  endPrice: 500 },
];

// ---------- NEW: seat mosaics (words spelled with seat colours) ----------
// centre = which direction (0 = South, 90 = East, 180 = North, 270 = West)
// width  = how many degrees around the stadium the word covers
const MOSAICS = [
  { text: 'NEPAL', tier: 1, centre: 180, width: 80, color: '#f2f2f2' },
  { text: 'GRAND ARENA', tier: 1, centre: 0, width: 90, color: '#f2f2f2' },
];

// Draw each word on a tiny invisible canvas: one pixel = one seat
function createMosaic(mosaic, rows) {
  const W = 240;  // pixels across (about one per seat)
  const H = rows; // one pixel per row
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Black background, white letters
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(H * 0.8)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Stretch the word sideways so it fills 90% of the width
  const textWidth = ctx.measureText(mosaic.text).width;
  ctx.translate(W / 2, H / 2);
  ctx.scale((W * 0.9) / textWidth, 1);
  ctx.fillText(mosaic.text, 0, 0);

  return {
    ...mosaic, // copy text, tier, centre, width
    W,
    H,
    pixels: ctx.getImageData(0, 0, W, H).data, // the colour of every pixel
    seatColor: new THREE.Color(mosaic.color),
  };
}

const MOSAIC_LIST = MOSAICS.map((m) => createMosaic(m, TIERS.find((t) => t.level === m.tier).rows));

// Is this seat part of a mosaic letter? Returns the mosaic colour, or null
function mosaicColor(level, angleDeg, row, rows) {
  for (const m of MOSAIC_LIST) {
    if (m.tier !== level) continue;

    // How far is this seat from the middle of the word? (between -180° and 180°)
    let diff = angleDeg - m.centre;
    diff = ((diff + 540) % 360) - 180;
    if (Math.abs(diff) > m.width / 2) continue; // too far: not in this word

    // Turn the seat's position into a pixel on the canvas
    const u = 0.5 - diff / m.width;   // 0 = left edge, 1 = right edge (as seen from the pitch)
    const v = 1 - row / (rows - 1);   // 0 = top row, 1 = front row
    const px = Math.min(m.W - 1, Math.floor(u * m.W));
    const py = Math.min(m.H - 1, Math.floor(v * m.H));

    // Is that pixel white? (each pixel has 4 numbers: red, green, blue, alpha)
    if (m.pixels[(py * m.W + px) * 4] > 128) return m.seatColor;
  }
  return null;
}

// ---------- CHANGED: the shape of ONE seat - a curved plastic bucket seat ----------
// We draw the seat's SIDE outline, then stretch it sideways (like a cookie cutter)
function createSeatShape() {
  const side = new THREE.Shape();
  // x = forwards/backwards, y = up/down (in metres)
  side.moveTo(0.22, 0.40);                             // front edge of the seat, top
  side.lineTo(-0.10, 0.38);                            // seat top, towards the back
  side.quadraticCurveTo(-0.16, 0.40, -0.18, 0.50);     // curve up into the backrest
  side.lineTo(-0.20, 0.85);                            // backrest, front side, top
  side.lineTo(-0.26, 0.85);                            // top of the backrest
  side.lineTo(-0.24, 0.48);                            // backrest, back side
  side.quadraticCurveTo(-0.22, 0.33, -0.10, 0.32);     // curve under the seat
  side.lineTo(0.22, 0.34);                             // seat bottom, front
  side.closePath();

  // Stretch the outline 0.44 m wide
  const geometry = new THREE.ExtrudeGeometry(side, {
    depth: 0.44,
    bevelEnabled: false, // no rounded edges (keeps 60,000 seats fast)
    curveSegments: 4,    // few points on the curves (also for speed)
  });

  // Turn it so the seat faces forwards (+z) and is centred
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(0.22, 0, 0);
  return geometry;
}
const SEAT_GEOMETRY = createSeatShape(); // every seat shares this one shape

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

// ---------- Build all the seats for one section ----------
function createSeats(tier, index, seatColor) {
  const sliceSize = (Math.PI * 2) / SECTIONS_PER_TIER;
  const start = index * sliceSize + GAP;   // leave room for the aisle
  const usable = sliceSize - GAP * 2;      // the part of the slice seats can use

  // Step 1: work out where every seat goes (and its colour)
  const positions = [];
  const seatInfo = [];
  const colors = []; // NEW: each seat's own colour (normal or mosaic)

  for (let row = 0; row < tier.rows; row++) {
    const r = tier.startRadius + (row + 0.5) * tier.rowDepth; // middle of this step
    const y = tier.startHeight + row * tier.rowRise;          // height of this step

    // How many seats fit in this row?
    const rowLength = r * usable * (1 + OVAL) / 2;
    const seatsInRow = Math.max(1, Math.floor(rowLength / SEAT_SPACING));

    for (let s = 0; s < seatsInRow; s++) {
      const angle = start + (s + 0.5) * (usable / seatsInRow);
      const x = r * Math.sin(angle);
      const z = r * Math.cos(angle) * OVAL;

      positions.push({ x, y, z });
      seatInfo.push({
        row: row + 1,
        seat: s + 1,
        status: Math.random() < TAKEN_CHANCE ? 'taken' : 'available',
      });

      // NEW: is this seat part of a mosaic word?
      const angleDeg = THREE.MathUtils.radToDeg(angle);
      colors.push(mosaicColor(tier.level, angleDeg, row, tier.rows) || seatColor);
    }
  }

  // Step 2: draw them all at once with an InstancedMesh
  const material = new THREE.MeshStandardMaterial(); // colour is set per seat below
  const seats = new THREE.InstancedMesh(SEAT_GEOMETRY, material, positions.length);
  const helper = new THREE.Object3D(); // used to work out each seat's position and rotation

  positions.forEach((p, i) => {
    helper.position.set(p.x, p.y, p.z);
    helper.rotation.y = Math.atan2(-p.x, -p.z); // turn the seat to face the pitch
    helper.updateMatrix();
    seats.setMatrixAt(i, helper.matrix);

    const isTaken = seatInfo[i].status === 'taken';
    seats.setColorAt(i, isTaken ? TAKEN_COLOR : colors[i]);
  });

  seats.userData.seats = seatInfo; // the row, seat and status of every seat
  return seats;
}

// ---------- Build one section (one pizza slice) ----------
function createSection(tier, index, points) {
  const sliceSize = (Math.PI * 2) / SECTIONS_PER_TIER;
  const start = index * sliceSize + GAP / 2;

  // The concrete steps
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

  // Steps are grey concrete (alternating shades); VIP steps are light gold
  const concrete = new THREE.Color(isVIP ? '#c9b37e' : '#a6a6a6');
  if (!isVIP && index % 2 === 1) concrete.offsetHSL(0, 0, -0.05);

  const material = new THREE.MeshStandardMaterial({ color: concrete, side: THREE.DoubleSide });
  const section = new THREE.Mesh(geometry, material);
  section.scale.z = OVAL;

  // The seats sitting on these steps
  const seatColor = new THREE.Color(isVIP ? VIP_COLOR : tier.color);
  const seats = createSeats(tier, index, seatColor);
  const seatList = seats.userData.seats;
  const available = seatList.filter((s) => s.status === 'available').length;

  // The section's "ID card"
  const number = tier.level * 100 + index + 1; // e.g. 101, 215, 320
  section.name = `Section ${number}`;
  section.userData = {
    number: number,
    stand: isVIP ? 'VIP Box' : stand,
    tier: tier.name,
    price: price,
    totalSeats: seatList.length,
    availableSeats: available,
    seatMesh: seats, // link to this section's seats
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

  // Build every section of every tier, plus its seats
  const sections = [];
  let totalSeats = 0;

  for (const tier of TIERS) {
    const points = makeTierProfile(tier);
    for (let i = 0; i < SECTIONS_PER_TIER; i++) {
      const section = createSection(tier, i, points);
      stadium.add(section);
      stadium.add(section.userData.seatMesh);
      sections.push(section);
      totalSeats += section.userData.totalSeats;
    }
  }

  // Skyboxes - their glass fronts are clickable just like sections
  const skyboxes = createSkyboxes();
  stadium.add(skyboxes.group);
  skyboxes.clickable.forEach((glass) => {
    sections.push(glass);
    totalSeats += glass.userData.totalSeats;
  });
  skyboxes.seatMeshes.forEach((seats) => stadium.add(seats));

  // Keep a list of everything clickable (sections + skyboxes)
  stadium.userData.sections = sections;

  // Print information in the browser console (F12 → Console)
  console.log(`Total seats in the stadium: ${totalSeats.toLocaleString()}`);
  console.table(
    sections.map((s) => ({
      section: s.userData.number,
      stand: s.userData.stand,
      tier: s.userData.tier,
      price: s.userData.price,
      seats: s.userData.totalSeats,
      available: s.userData.availableSeats,
    }))
  );

  return stadium;
}