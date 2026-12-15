import * as THREE from 'three';
import { createPanel } from './panel.js';
import { createViewPreview } from './viewPreview.js';

const CURRENCY = 'NPR'; // used in the hover tooltip

// How much each section glows
const NO_GLOW = new THREE.Color('#000000');
const HOVER_GLOW = new THREE.Color('#333333');
const SELECTED_GLOW = new THREE.Color('#777777');

// Colour of the seat you choose
const MY_SEAT_COLOR = new THREE.Color('#2ecc71'); // green

// Camera flight settings
const OVERVIEW_POSITION = new THREE.Vector3(0, 140, 200); // the starting "whole stadium" view
const OVERVIEW_TARGET = new THREE.Vector3(0, 0, 0);       // looking at the centre spot
const FLY_SPEED = 0.08;                                   // 0.01 = very slow, 0.2 = very fast
const NEAREST_SEAT_RANGE = 1.5;                           // how far (metres) a "near miss" can be

// Zoom limits (how close the camera may get to what it's looking at)
const NORMAL_MIN_DISTANCE = 20;     // whole-stadium view (same as main.js)
const SECTION_MIN_DISTANCE = 2;     // when a block is chosen, you can zoom right in
const SEAT_VIEW_MIN_DISTANCE = 0.5; // sitting in the seat

// Seat view settings
const EYE_HEIGHT = 1.2;             // a sitting person's eyes are about 1.2 m above the seat
const LOOK_DISTANCE = 2;            // turn around a point 2 m in front (like turning your head)
const PITCH_CENTRE = new THREE.Vector3(0, 0, 0);

// Close-up distances
const SECTION_CLOSEUP_DISTANCE = 8; // metres in front of the block
const SEAT_CLOSEUP_DISTANCE = 2.5;  // metres in front of a seat

export function setupSectionPicker(camera, renderer, sections, controls, scene) {
  const raycaster = new THREE.Raycaster(); // the invisible laser
  const mouse = new THREE.Vector2();       // mouse position for the laser

  // ---------- What the user is pointing at or has chosen ----------
  let hovered = null;    // section under the mouse
  let selected = null;   // section that was clicked
  let chosenSeat = null; // the seat you picked: { mesh, index, originalColor }

  // ---------- The side panel ----------
  const panel = createPanel();
  panel.showStart();

  // ---------- The photo taker for view previews ----------
  const capturePreview = createViewPreview(renderer, scene, camera);

  // ---------- Small tooltip that follows the mouse ----------
  const tip = document.createElement('div');
  tip.id = 'hover-tip';
  tip.hidden = true;
  document.body.appendChild(tip);

  // ---------- "Back to stadium view" button ----------
  const overviewButton = document.createElement('button');
  overviewButton.id = 'overview-button';
  overviewButton.textContent = '⟲ Stadium view';
  overviewButton.onclick = () => {
    selectSection(null);
    flyTo(OVERVIEW_POSITION, OVERVIEW_TARGET); // normal 20 m limit comes back on arrival
  };
  document.body.appendChild(overviewButton);

  // ---------- Camera flight ----------
  let flight = null; // where the camera is flying to: { position, target, onArrive }

  // onArrive runs when the camera gets there.
  // By default it puts the normal zoom limit back.
  function flyTo(position, target, onArrive = () => (controls.minDistance = NORMAL_MIN_DISTANCE)) {
    flight = { position: position.clone(), target: target.clone(), onArrive };
  }

  // Used when arriving at a block or a close-up: allow zooming right in
  const allowCloseZoom = () => (controls.minDistance = SECTION_MIN_DISTANCE);

  // Runs every frame: move the camera a little closer to its goal each time
  function flightStep() {
    if (flight) {
      camera.position.lerp(flight.position, FLY_SPEED);
      controls.target.lerp(flight.target, FLY_SPEED);

      if (camera.position.distanceTo(flight.position) < 0.05) {
        const done = flight.onArrive;
        flight = null; // arrived
        if (done) done();
      }
    }
    requestAnimationFrame(flightStep);
  }
  flightStep();

  // ---------- Seat positions (worked out once, then remembered) ----------
  function seatPositions(seatMesh) {
    if (!seatMesh.userData.positions) {
      const matrix = new THREE.Matrix4();
      const list = [];
      for (let i = 0; i < seatMesh.count; i++) {
        seatMesh.getMatrixAt(i, matrix);
        list.push(new THREE.Vector3().setFromMatrixPosition(matrix));
      }
      seatMesh.userData.positions = list;
    }
    return seatMesh.userData.positions;
  }

  // The middle point of all the seats in a section
  function sectionCentre(section) {
    const list = seatPositions(section.userData.seatMesh);
    const centre = new THREE.Vector3();
    list.forEach((p) => centre.add(p));
    return centre.divideScalar(list.length);
  }

  // A flat direction (no up/down) from a point towards the pitch
  function towardPitch(point) {
    return PITCH_CENTRE.clone().sub(point).setY(0).normalize();
  }

  // Fly to a spot in front of the section, looking at it from the pitch side
  function flyToSection(section) {
    const centre = sectionCentre(section);
    const cameraSpot = new THREE.Vector3(centre.x * 0.65, centre.y + 10, centre.z * 0.65);
    flyTo(cameraSpot, centre, allowCloseZoom);
  }

  // Fly very close to the middle of the block
  function flyToSectionCloseUp(section) {
    const centre = sectionCentre(section);
    const cameraSpot = centre.clone().add(towardPitch(centre).multiplyScalar(SECTION_CLOSEUP_DISTANCE));
    cameraSpot.y += 3; // a little above the seats, looking slightly down
    flyTo(cameraSpot, centre, allowCloseZoom);
  }

  // Fly very close to one seat
  function flyToSeatCloseUp(seatMesh, index) {
    const seatSpot = seatPositions(seatMesh)[index];
    const target = seatSpot.clone();
    target.y += 0.5; // look at the middle of the seat

    const cameraSpot = seatSpot.clone().add(towardPitch(seatSpot).multiplyScalar(SEAT_CLOSEUP_DISTANCE));
    cameraSpot.y += 1.5;
    flyTo(cameraSpot, target, allowCloseZoom);
  }

  // Where your eyes would be in a seat, and a point just in front of you
  function seatEye(seatMesh, index) {
    const eye = seatPositions(seatMesh)[index].clone();
    eye.y += EYE_HEIGHT;

    const direction = PITCH_CENTRE.clone().sub(eye).normalize();
    const lookPoint = eye.clone().add(direction.multiplyScalar(LOOK_DISTANCE));
    return { eye, lookPoint };
  }

  // Fly into a seat and look at the pitch
  function flyToSeatView(seatMesh, index) {
    const { eye, lookPoint } = seatEye(seatMesh, index);
    controls.minDistance = SEAT_VIEW_MIN_DISTANCE; // allow the camera to get this close
    flyTo(eye, lookPoint, null); // null = keep the small zoom limit when we arrive
  }

  // Find the seat closest to a point (for clicks that land just next to a chair)
  function nearestSeat(seatMesh, point) {
    const list = seatPositions(seatMesh);
    let bestIndex = null;
    let bestDistance = NEAREST_SEAT_RANGE;
    list.forEach((p, i) => {
      const d = p.distanceTo(point);
      if (d < bestDistance) {
        bestDistance = d;
        bestIndex = i;
      }
    });
    return bestIndex;
  }

  // ---------- Aim the laser from the camera through the mouse ----------
  function aimLaser(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
  }

  // Which section does the laser hit?
  function findSection() {
    const hits = raycaster.intersectObjects(sections);
    return hits.length > 0 ? hits[0].object : null;
  }

  // Which seat does the laser hit? (only seats in the selected section)
  function findSeat() {
    if (!selected) return null;

    const seatMesh = selected.userData.seatMesh;
    const sectionHits = raycaster.intersectObjects(sections);
    const front = sectionHits[0]; // the closest section the laser hits

    // 1. Did the laser hit a chair directly?
    const seatHits = raycaster.intersectObject(seatMesh);
    if (seatHits.length > 0) {
      const blocked = front && front.object !== selected && front.distance < seatHits[0].distance;
      if (!blocked) return seatHits[0].instanceId;
    }

    // 2. Missed the chair but hit the steps of this section? Pick the nearest seat
    if (front && front.object === selected) {
      return nearestSeat(seatMesh, front.point);
    }

    return null;
  }

  // ---------- Section glow ----------
  function glowFor(section) {
    if (section === selected) return SELECTED_GLOW;
    if (section === hovered) return HOVER_GLOW;
    return NO_GLOW;
  }

  function paint(section) {
    if (section) section.material.emissive.copy(glowFor(section));
  }

  // ---------- Show the chosen seat as a ticket with a view photo ----------
  function showChosenSeat(section, seatMesh, index) {
    const info = section.userData;
    const seat = seatMesh.userData.seats[index];

    // Take the photo from this seat
    const { eye } = seatEye(seatMesh, index);
    const preview = capturePreview(eye, PITCH_CENTRE);

    panel.showSeat(info, seat, preview, {
      closeup: () => flyToSeatCloseUp(seatMesh, index),
      view: () => showSeatView(section, seatMesh, index, preview),
      book: () => panel.showBooked(info, seat, preview),
    });
  }

  // ---------- Go into seat view and update the panel ----------
  function showSeatView(section, seatMesh, index, preview) {
    const info = section.userData;
    const seat = seatMesh.userData.seats[index];

    flyToSeatView(seatMesh, index);

    panel.showSeatView(info, seat, {
      back: () => {
        flyToSeatCloseUp(seatMesh, index); // back to the close-up of your seat
        showChosenSeat(section, seatMesh, index);
      },
      book: () => panel.showBooked(info, seat, preview),
    });
  }

  // ---------- Choosing a seat ----------
  function clearChosenSeat() {
    if (!chosenSeat) return;
    chosenSeat.mesh.setColorAt(chosenSeat.index, chosenSeat.originalColor);
    chosenSeat.mesh.instanceColor.needsUpdate = true;
    chosenSeat = null;
  }

  function chooseSeat(index) {
    const section = selected;
    const seatMesh = section.userData.seatMesh;
    const seat = seatMesh.userData.seats[index]; // row, seat number and status

    // Always fly in close to the seat you clicked
    flyToSeatCloseUp(seatMesh, index);

    // Taken? Just tell the user
    if (seat.status === 'taken') {
      panel.showTaken(section.userData, seat);
      return;
    }

    clearChosenSeat(); // only one seat at a time (for now)

    // Remember the seat's colour, then paint it green
    const originalColor = new THREE.Color();
    seatMesh.getColorAt(index, originalColor);
    seatMesh.setColorAt(index, MY_SEAT_COLOR);
    seatMesh.instanceColor.needsUpdate = true;

    chosenSeat = { mesh: seatMesh, index, originalColor };
    showChosenSeat(section, seatMesh, index);
  }

  // ---------- Choosing a section ----------
  function selectSection(section) {
    if (section && section === selected) return; // same block again: nothing changes

    clearChosenSeat(); // new block (or none) = forget the old seat

    const old = selected;
    selected = section;
    paint(old);
    paint(selected);

    if (section) {
      flyToSection(section);
      panel.showSection(section.userData, {
        closeup: () => flyToSectionCloseUp(section),
      });
    } else {
      panel.showStart();
    }
  }

  // ---------- Listen to the mouse ----------
  const canvas = renderer.domElement;

  // Hover: runs every time the mouse moves
  canvas.addEventListener('pointermove', (event) => {
    aimLaser(event);
    const section = findSection();

    if (section !== hovered) {
      const old = hovered;
      hovered = section;
      paint(old);
      paint(hovered);
    }

    // Show the tooltip next to the mouse
    if (section) {
      const info = section.userData;
      tip.textContent = `${info.stand} · Block ${info.number} · ${CURRENCY} ${info.price.toLocaleString()}`;
      tip.style.left = event.clientX + 14 + 'px';
      tip.style.top = event.clientY + 14 + 'px';
      tip.hidden = false;
    } else {
      tip.hidden = true;
    }

    const overSeat = findSeat() !== null;
    canvas.style.cursor = section || overSeat ? 'pointer' : 'default';
  });

  // Hide the tooltip when the mouse leaves the 3D view
  canvas.addEventListener('pointerleave', () => (tip.hidden = true));

  // Click: only count it if the mouse didn't move (so dragging doesn't click)
  let downX = 0;
  let downY = 0;

  canvas.addEventListener('pointerdown', (event) => {
    downX = event.clientX;
    downY = event.clientY;

    // If the user grabs the camera, stop any flight (and finish its job first)
    if (flight) {
      const done = flight.onArrive;
      flight = null;
      if (done) done();
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const moved = Math.abs(event.clientX - downX) + Math.abs(event.clientY - downY);
    if (moved > 5) return; // it was a drag, not a click

    aimLaser(event);

    // 1. Did we click a seat in the selected section?
    const seatIndex = findSeat();
    if (seatIndex !== null) {
      chooseSeat(seatIndex);
      return;
    }

    // 2. Otherwise, did we click a section (or empty space)?
    selectSection(findSection());
  });
}