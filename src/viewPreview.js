
import * as THREE from 'three';

// Size of the preview picture (pixels)
const WIDTH = 320;
const HEIGHT = 180;

// Creates a "photo taker" that can take a picture of the stadium from any spot
export function createViewPreview(renderer, scene, mainCamera) {
  // A second camera, only used for taking previews
  const previewCamera = new THREE.PerspectiveCamera(60, WIDTH / HEIGHT, 0.5, 1000);

  // A small, invisible 2D canvas where the photo is stored
  const photo = document.createElement('canvas');
  photo.width = WIDTH;
  photo.height = HEIGHT;
  const ctx = photo.getContext('2d');

  const fullSize = new THREE.Vector2();

  // Take a photo from "eye", looking at "lookAt". Returns the picture as text (a data URL)
  return function capture(eye, lookAt) {
    previewCamera.position.copy(eye);
    previewCamera.lookAt(lookAt);

    const ratio = renderer.getPixelRatio();
    renderer.getSize(fullSize);

    // 1. Draw the preview into a small corner of the main canvas
    renderer.setViewport(0, 0, WIDTH, HEIGHT);
    renderer.render(scene, previewCamera);

    // 2. Copy that corner into our photo canvas (the corner is at the bottom left)
    const canvas = renderer.domElement;
    ctx.drawImage(
      canvas,
      0, canvas.height - HEIGHT * ratio, WIDTH * ratio, HEIGHT * ratio, // from: bottom-left corner
      0, 0, WIDTH, HEIGHT                                               // to: the whole photo
    );

    // 3. Put the main view back straight away (so the user never sees the trick)
    renderer.setViewport(0, 0, fullSize.x, fullSize.y);
    renderer.render(scene, mainCamera);

    // 4. Turn the photo into a picture the browser can show in an <img>
    return photo.toDataURL('image/jpeg', 0.85);
  };
}