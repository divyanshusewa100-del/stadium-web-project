
import * as THREE from 'three';

// ---------- What the scoreboard shows (change these to anything) ----------
const HOME = 'LIONS';
const AWAY = 'RANGERS';
const HOME_SCORE = 0;
const AWAY_SCORE = 0;
const INFO = 'KICK-OFF 20:00';

// ---------- Draw the screen with code ----------
function createScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');

  // Black background
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Small text at the top
  ctx.fillStyle = '#9a9a9a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(INFO, 512, 60);

  // Team names
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(HOME, 210, 205);
  ctx.fillText(AWAY, 814, 205);

  // The score, big and yellow
  ctx.fillStyle = '#ffd400';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.fillText(`${HOME_SCORE} : ${AWAY_SCORE}`, 512, 205);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// ---------- The scoreboard, standing on the roof behind the East goal ----------
export function createScoreboard() {
  const board = new THREE.Group();
  board.name = 'scoreboard';
  board.position.set(132, 56, 0);   // above the East Stand roof
  board.rotation.y = -Math.PI / 2;  // turn it to face the pitch

  // Dark frame
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(32, 12, 1),
    new THREE.MeshStandardMaterial({ color: '#222222' })
  );
  board.add(frame);

  // The screen (MeshBasicMaterial = always bright, even at night)
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 10),
    new THREE.MeshBasicMaterial({ map: createScreenTexture() })
  );
  screen.position.z = 0.51; // just in front of the frame
  board.add(screen);

  // Two legs holding it up
  const legShape = new THREE.BoxGeometry(0.8, 8, 0.8);
  const legMaterial = new THREE.MeshStandardMaterial({ color: '#555555' });
  for (const x of [-12, 12]) {
    const leg = new THREE.Mesh(legShape, legMaterial);
    leg.position.set(x, -10, 0);
    board.add(leg);
  }

  return board;
}