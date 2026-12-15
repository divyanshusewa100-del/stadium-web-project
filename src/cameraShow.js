
// ---------- Settings ----------
const INTRO_SECONDS = 8;    // how long the opening flyover takes
const IDLE_SECONDS = 10;    // start auto-rotating after this many seconds of no touching
const ROTATE_SPEED = 0.6;   // how fast the auto-rotate spins

// Where the intro starts and ends (distance from centre and height)
const START = { radius: 300, height: 220 }; // high and far away
const END = { radius: 200, height: 140 };   // the normal overview

// Easing: starts slow, speeds up in the middle, slows down at the end
function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function setupCameraShow(camera, controls, renderer) {
  let introRunning = true;
  const introStart = performance.now(); // the time when the intro began (in milliseconds)
  let lastActive = performance.now();   // the last time the user touched anything

  controls.enabled = false;             // the user can't move the camera during the intro
  controls.autoRotateSpeed = ROTATE_SPEED;

  // ---------- "Click anywhere to skip" message ----------
  const hint = document.createElement('div');
  hint.textContent = 'Click anywhere to skip';
  hint.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    padding: 8px 16px; border-radius: 999px;
    background: rgba(0, 0, 0, 0.5); color: #ffffff;
    font: 14px system-ui, sans-serif; pointer-events: none;
  `;
  document.body.appendChild(hint);

  // ---------- Finish the intro ----------
  function endIntro() {
    if (!introRunning) return;
    introRunning = false;
    controls.enabled = true; // give the camera back to the user
    hint.remove();
    lastActive = performance.now();
  }

  // ---------- Remember when the user does something ----------
  function markActive() {
    lastActive = performance.now();
    controls.autoRotate = false;
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', () => {
    endIntro();
    markActive();
  });
  canvas.addEventListener('wheel', markActive);

  // ---------- Runs every frame ----------
  function tick(now) {
    if (introRunning) {
      // How far through the intro are we? (0 = start, 1 = finished)
      const t = Math.min((now - introStart) / (INTRO_SECONDS * 1000), 1);
      const e = easeInOut(t);

      // Go one full circle around, getting closer and lower
      const angle = (1 - e) * Math.PI * 2;
      const radius = START.radius + (END.radius - START.radius) * e;
      const height = START.height + (END.height - START.height) * e;

      camera.position.set(radius * Math.sin(angle), height, radius * Math.cos(angle));
      controls.target.set(0, 0, 0);
      camera.lookAt(0, 0, 0);

      if (t >= 1) endIntro();
    } else {
      // Auto-rotate only when idle AND looking at the whole stadium (not a section)
      const idle = (now - lastActive) / 1000 > IDLE_SECONDS;
      const lookingAtCentre = controls.target.length() < 1;
      controls.autoRotate = idle && lookingAtCentre;
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}