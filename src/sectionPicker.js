import * as THREE from 'three';

const CURRENCY = 'NPR'; // Nepalese rupees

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

// NEW: what each seat colour means (shown in the legend)
const LEGEND = [
  { color: '#c0392b', label: 'Available: Lower & Upper' },
  { color: '#2a4d9b', label: 'Available: Middle' },
  { color: '#d4a017', label: 'Available: VIP Box' },
  { color: '#4a4a4a', label: 'Taken' },
  { color: '#2ecc71', label: 'Your seat' },
];

export function setupSectionPicker(camera, renderer, sections, controls) {
  const raycaster = new THREE.Raycaster(); // the invisible laser
  const mouse = new THREE.Vector2();       // mouse position for the laser

  // ---------- What the user is pointing at or has chosen ----------
  let hovered = null;    // section under the mouse
  let selected = null;   // section that was clicked
  let chosenSeat = null; // the seat you picked: { mesh, index, originalColor }

  // ---------- Create the popup box (plain HTML) ----------
  const popup = document.createElement('div');
  popup.id = 'section-popup';
  popup.hidden = true;
  document.body.appendChild(popup);

  // ---------- NEW: colour legend (bottom left) ----------
  const legend = document.createElement('div');
  legend.id = 'seat-legend';
  legend.innerHTML =
    '<div class="legend-title">Seat colours</div>' +
    LEGEND.map(
      (item) => `
        <div class="legend-row">
          <span class="legend-swatch" style="background:${item.color}"></span>
          ${item.label}
        </div>`
    ).join('');
  document.body.appendChild(legend);

  // ---------- "Back to stadium view" button ----------
  const overviewButton = document.createElement('button');
  overviewButton.id = 'overview-button';
  overviewButton.textContent = '⟲ Stadium view';
  overviewButton.onclick = () => {
    selectSection(null);
    flyTo(OVERVIEW_POSITION, OVERVIEW_TARGET);
  };
  document.body.appendChild(overviewButton);

  // ---------- Camera flight ----------
  let flight = null; // where the camera is flying to: { position, target }

  function flyTo(position, target) {
    flight = { position: position.clone(), target: target.clone() };
  }

  // Runs every frame: move the camera a little closer to its goal each time
  function flightStep() {
    if (flight) {
      camera.position.lerp(flight.position, FLY_SPEED);
      controls.target.lerp(flight.target, FLY_SPEED);
      if (camera.position.distanceTo(flight.position) < 0.5) flight = null; // arrived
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

  // Fly to a spot in front of the section, looking at it from the pitch side
  function flyToSection(section) {
    const centre = sectionCentre(section);
    const cameraSpot = new THREE.Vector3(centre.x * 0.65, centre.y + 10, centre.z * 0.65);
    flyTo(cameraSpot, centre);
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

  // ---------- Popup ----------
  function openPopup(html, x, y) {
    popup.innerHTML = html;
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.hidden = false;
    popup.querySelector('.popup-close').onclick = () => (popup.hidden = true);

    // NEW: replay the pop-in animation every time the popup opens
    popup.classList.remove('pop');
    void popup.offsetWidth; // tiny trick: makes the browser "forget" the old animation
    popup.classList.add('pop');
  }

  function sectionPopupHTML(info) {
    return `
      <button class="popup-close" aria-label="Close">×</button>
      <div class="popup-label">From</div>
      <div class="popup-title">${info.stand}</div>
      <div class="popup-sub">${info.tier} tier · Section ${info.number}</div>
      <div class="popup-sub">● ${info.availableSeats} of ${info.totalSeats} seats left</div>
      <div class="popup-price">${CURRENCY} ${info.price.toLocaleString()}</div>
      <div class="popup-sub">Click a seat to choose it</div>
    `;
  }

  function seatPopupHTML(section, seat) {
    const info = section.userData;
    const isTaken = seat.status === 'taken';
    const priceLine = isTaken
      ? ''
      : `<div class="popup-price">${CURRENCY} ${info.price.toLocaleString()}</div>`;

    return `
      <button class="popup-close" aria-label="Close">×</button>
      <div class="popup-label">Row ${seat.row} · Seat ${seat.seat}</div>
      <div class="popup-title">${isTaken ? 'Taken' : 'Available'}</div>
      <div class="popup-sub">${info.stand} · ${info.tier} tier · Section ${info.number}</div>
      ${priceLine}
    `;
  }

  // ---------- Choosing a seat ----------
  function clearChosenSeat() {
    if (!chosenSeat) return;
    chosenSeat.mesh.setColorAt(chosenSeat.index, chosenSeat.originalColor);
    chosenSeat.mesh.instanceColor.needsUpdate = true;
    chosenSeat = null;
  }

  function chooseSeat(index, x, y) {
    const seatMesh = selected.userData.seatMesh;
    const seat = seatMesh.userData.seats[index]; // row, seat number and status

    if (seat.status === 'available') {
      clearChosenSeat(); // only one seat at a time (for now)

      const originalColor = new THREE.Color();
      seatMesh.getColorAt(index, originalColor);
      seatMesh.setColorAt(index, MY_SEAT_COLOR);
      seatMesh.instanceColor.needsUpdate = true;

      chosenSeat = { mesh: seatMesh, index, originalColor };
    }

    openPopup(seatPopupHTML(selected, seat), x, y);
  }

  // ---------- Choosing a section ----------
  function selectSection(section) {
    if (section !== selected) clearChosenSeat();

    const isNew = section && section !== selected;
    const old = selected;
    selected = section;
    paint(old);
    paint(selected);

    if (section) {
      if (isNew) flyToSection(section); // fly in to the new section
      // Show the section popup at the top middle of the screen
      openPopup(sectionPopupHTML(section.userData), window.innerWidth / 2, 200);
    } else {
      popup.hidden = true;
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

    const overSeat = findSeat() !== null;
    canvas.style.cursor = section || overSeat ? 'pointer' : 'default';
  });

  // Click: only count it if the mouse didn't move (so dragging doesn't click)
  let downX = 0;
  let downY = 0;

  canvas.addEventListener('pointerdown', (event) => {
    downX = event.clientX;
    downY = event.clientY;
    flight = null; // if the user grabs the camera, stop any flight
  });

  canvas.addEventListener('pointerup', (event) => {
    const moved = Math.abs(event.clientX - downX) + Math.abs(event.clientY - downY);
    if (moved > 5) return; // it was a drag, not a click

    aimLaser(event);

    // 1. Did we click a seat in the selected section?
    const seatIndex = findSeat();
    if (seatIndex !== null) {
      chooseSeat(seatIndex, event.clientX, event.clientY);
      return;
    }

    // 2. Otherwise, did we click a section (or empty space)?
    selectSection(findSection());
  });
}