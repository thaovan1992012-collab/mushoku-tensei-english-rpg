import * as THREE from 'three';

let cachedToonGradient: THREE.DataTexture | null = null;
const outlineMaterialCache = new Map<number, THREE.MeshBasicMaterial>();
const faceTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Shared 3-step cel-shading gradient DataTexture (RGBAFormat for WebGL1/WebGL2 compatibility).
 */
export function getToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;

  const data = new Uint8Array([
    80, 80, 80, 255,
    175, 175, 175, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  cachedToonGradient = tex;
  return tex;
}

export interface ToonMaterialOptions {
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

/**
 * Creates a vibrant anime MeshToonMaterial using the shared 3-step gradient ramp.
 */
export function createToonMaterial(
  color: number | string,
  opts?: ToonMaterialOptions
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(),
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
}

/**
 * Attaches an inverted-hull anime ink outline child mesh to any Mesh.
 */
export function addOutline(
  mesh: THREE.Mesh,
  thickness = 1.045,
  outlineColor = 0x1a1020
): THREE.Mesh {
  let outlineMat = outlineMaterialCache.get(outlineColor);
  if (!outlineMat) {
    outlineMat = new THREE.MeshBasicMaterial({
      color: outlineColor,
      side: THREE.BackSide,
    });
    outlineMat.userData = { shared: true };
    outlineMaterialCache.set(outlineColor, outlineMat);
  }

  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData = { isOutline: true };
  mesh.add(outline);
  return outline;
}

/**
 * Generates a crisp 256x256 procedural anime face decal texture with glossy eyes,
 * sparkles, lashes, brows, blush, and a gentle smile.
 */
export function createAnimeFaceTexture(eyeColor: number | string): THREE.CanvasTexture {
  const c = new THREE.Color(eyeColor);
  const key = c.getHexString();
  const cached = faceTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const irisHex = `#${key}`;
    const darkIris = `#${c.clone().multiplyScalar(0.45).getHexString()}`;
    const brightIris = `#${c.clone().lerp(new THREE.Color(0xffffff), 0.5).getHexString()}`;

    const drawEye = (cx: number, cy: number, flip: number) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Eyebrow
      ctx.strokeStyle = '#2d1e2f';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-22 * flip, -44);
      ctx.quadraticCurveTo(0, -52, 22 * flip, -42);
      ctx.stroke();

      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 23, 27, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris base
      const grad = ctx.createLinearGradient(0, -22, 0, 22);
      grad.addColorStop(0, darkIris);
      grad.addColorStop(0.55, irisHex);
      grad.addColorStop(1, brightIris);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep pupil
      ctx.fillStyle = '#140c1c';
      ctx.beginPath();
      ctx.ellipse(0, 1, 7.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2 white sparkle highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-6, -8, 6.2, 5.2, -0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(6.5, 9, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Thick glossy upper eyelash
      ctx.strokeStyle = '#1a1020';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-25, -8);
      ctx.quadraticCurveTo(0, -33, 25, -6);
      ctx.stroke();

      // Subtle lower lash
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(26, 16, 32, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-14, 24);
      ctx.quadraticCurveTo(0, 28, 14, 24);
      ctx.stroke();

      ctx.restore();
    };

    drawEye(76, 122, 1);
    drawEye(180, 122, -1);

    // Soft anime cheek blush
    for (const bx of [58, 198]) {
      const blushGrad = ctx.createRadialGradient(bx, 160, 2, bx, 160, 22);
      blushGrad.addColorStop(0, 'rgba(255, 118, 152, 0.55)');
      blushGrad.addColorStop(1, 'rgba(255, 118, 152, 0)');
      ctx.fillStyle = blushGrad;
      ctx.beginPath();
      ctx.ellipse(bx, 160, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny anime nose shadow
    ctx.fillStyle = 'rgba(130, 75, 70, 0.45)';
    ctx.beginPath();
    ctx.arc(128, 152, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Cute smiling mouth
    ctx.strokeStyle = '#7c2d3c';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(114, 178);
    ctx.quadraticCurveTo(128, 190, 142, 178);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  faceTextureCache.set(key, tex);
  return tex;
}

/**
 * Safely disposes geometries, non-shared materials, and non-shared textures in an Object3D tree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !obj.userData?.isOutline) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        if (m.userData?.shared) continue;
        for (const value of Object.values(m)) {
          if (value instanceof THREE.Texture && !value.userData?.shared) {
            value.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}
