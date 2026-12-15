import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSkyboxes } from './skyboxes.js'; // NEW: VIP glass boxes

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
// CHANGED: the upper tier now starts at 27 m (was 24) to make room for the skyboxes
const TIERS = [
  { level: 1, name: 'Lower',  startRadius: 75,  startHeight: 1,  rows: 25, rowDepth: 0.8, rowRise: 0.4,  color: '#c0392b', sidePrice: 1500, endPrice: 1000 },
  { level: 2, name: 'Middle', startRadius: 96,  startHeight: 14, rows: 15, rowDepth: 0.8, rowRise: 0.5,  color: '#2a4d9b', sidePrice: 2500, endPrice: 1800 },
  { level: 3, name: 'Upper',  startRadius: 109, startHeight: 27, rows: 30, rowDepth: 0.8, rowRise: 0.55, color: '#b03a2e', sidePrice: 800,  endPrice: 500 },
];

// ---------- The shape of ONE seat (a seat base + a backrest) ----------
function createSeatShape() {
  const base = new THREE.BoxGeometry(0.5, 0.1, 0.45);
  base.translate(0, 0.4, 0.05);   // lift the seat up off the step

  const back = new THREE.BoxGeometry(0.5, 0.5, 0.08);
  back.translate(0, 0.65, -0.2);  // backrest behind the seat

  return mergeGeometries([base, back]); // join them into one shape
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

  // Step 1: work out where every seat goes
  const positions = [];
  const seatInfo = [];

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
    seats.setColorAt(i, isTaken ? TAKEN_COLOR : seatColor);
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

  // NEW: skyboxes - their glass fronts are clickable just like sections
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