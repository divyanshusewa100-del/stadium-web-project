import * as THREE from 'three';

const CURRENCY = 'NPR'; // Nepalese rupees

// How much each section glows
const NO_GLOW = new THREE.Color('#000000');
const HOVER_GLOW = new THREE.Color('#333333');
const SELECTED_GLOW = new THREE.Color('#777777');

// Colour of the seat you choose
const MY_SEAT_COLOR = new THREE.Color('#2ecc71'); // green

export function setupSectionPicker(camera, renderer, sections) {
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

    const seatHits = raycaster.intersectObject(selected.userData.seatMesh);
    if (seatHits.length === 0) return null;

    // Make sure another section isn't in front of the seat
    const sectionHits = raycaster.intersectObjects(sections);
    const blocked =
      sectionHits.length > 0 &&
      sectionHits[0].object !== selected &&
      sectionHits[0].distance < seatHits[0].distance;

    return blocked ? null : seatHits[0].instanceId; // instanceId = which copy was hit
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
  }

  function sectionPopupHTML(info) {
    return `
      <button class="popup-close" aria-label="Close">×</button>
      <div class="popup-label">From</div>
      <div class="popup-title">${info.stand}</div>
      <div class="popup-sub">${info.tier} tier · Section ${info.number}</div>
      <div class="popup-sub">● ${info.availableSeats} of ${info.totalSeats} seats left</div>
      <div class="popup-price">${CURRENCY} ${info.price.toLocaleString()}</div>
      <div class="popup-sub">Zoom in and click a seat to choose it</div>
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
    // Put the seat back to its original colour
    chosenSeat.mesh.setColorAt(chosenSeat.index, chosenSeat.originalColor);
    chosenSeat.mesh.instanceColor.needsUpdate = true;
    chosenSeat = null;
  }

  function chooseSeat(index, x, y) {
    const seatMesh = selected.userData.seatMesh;
    const seat = seatMesh.userData.seats[index]; // row, seat number and status

    if (seat.status === 'available') {
      clearChosenSeat(); // only one seat at a time (for now)

      // Remember the seat's colour, then paint it green
      const originalColor = new THREE.Color();
      seatMesh.getColorAt(index, originalColor);
      seatMesh.setColorAt(index, MY_SEAT_COLOR);
      seatMesh.instanceColor.needsUpdate = true; // tell Three.js the colours changed

      chosenSeat = { mesh: seatMesh, index, originalColor };
    }

    openPopup(seatPopupHTML(selected, seat), x, y);
  }

  // ---------- Choosing a section ----------
  function selectSection(section, x, y) {
    if (section !== selected) clearChosenSeat(); // new section = forget the old seat

    const old = selected;
    selected = section;
    paint(old);
    paint(selected);

    if (section) openPopup(sectionPopupHTML(section.userData), x, y);
    else popup.hidden = true;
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
    selectSection(findSection(), event.clientX, event.clientY);
  });
}