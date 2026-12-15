import * as THREE from 'three';

const CURRENCY = 'NPR'; // Nepalese rupees

// How much each section glows
const NO_GLOW = new THREE.Color('#000000');
const HOVER_GLOW = new THREE.Color('#333333');
const SELECTED_GLOW = new THREE.Color('#777777');

export function setupSectionPicker(camera, renderer, sections) {
  const raycaster = new THREE.Raycaster(); // the invisible laser
  const mouse = new THREE.Vector2();       // mouse position for the laser
  let hovered = null;  // section under the mouse
  let selected = null; // section that was clicked

  // ---------- Create the popup box (plain HTML) ----------
  const popup = document.createElement('div');
  popup.id = 'section-popup';
  popup.hidden = true;
  document.body.appendChild(popup);

  // ---------- Fire the laser and see which section it hits ----------
  function findSection(event) {
    // Convert mouse position to numbers from -1 to 1 (what Three.js expects)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(sections);
    return hits.length > 0 ? hits[0].object : null; // the closest hit, or nothing
  }

  // ---------- Glow ----------
  function glowFor(section) {
    if (section === selected) return SELECTED_GLOW;
    if (section === hovered) return HOVER_GLOW;
    return NO_GLOW;
  }

  function paint(section) {
    if (section) section.material.emissive.copy(glowFor(section));
  }

  // ---------- Show and hide the popup ----------
  function showPopup(section, x, y) {
    const info = section.userData; // the section's "ID card"

    popup.innerHTML = `
      <button class="popup-close" aria-label="Close">×</button>
      <div class="popup-label">From</div>
      <div class="popup-title">${info.stand}</div>
      <div class="popup-sub">${info.tier} tier · Section ${info.number}</div>
      <div class="popup-sub">● ${info.availableSeats} of ${info.totalSeats} seats left</div>
      <div class="popup-price">${CURRENCY} ${info.price.toLocaleString()}</div>
    `;
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.hidden = false;

    popup.querySelector('.popup-close').onclick = () => select(null);
  }

  function select(section, x, y) {
    const old = selected;
    selected = section;
    paint(old);
    paint(selected);

    if (section) showPopup(section, x, y);
    else popup.hidden = true;
  }

  // ---------- Listen to the mouse ----------
  const canvas = renderer.domElement;

  // Hover: runs every time the mouse moves
  canvas.addEventListener('pointermove', (event) => {
    const section = findSection(event);
    if (section !== hovered) {
      const old = hovered;
      hovered = section;
      paint(old);
      paint(hovered);
    }
    canvas.style.cursor = section ? 'pointer' : 'default';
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

    const section = findSection(event);
    select(section, event.clientX, event.clientY);
  });
}