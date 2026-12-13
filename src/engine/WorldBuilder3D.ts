import * as THREE from 'three';
import type { ArcId } from '../types/game';
import { addOutline, createToonMaterial, disposeObject3D } from './AnimeMaterials';

export interface ZoneBuildResult {
  group: THREE.Group;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

interface ParticleConfig {
  count: number;
  color: number;
  size: number;
  spreadXZ: number;
  minY: number;
  maxY: number;
  vy: number;
  drift: number;
  opacity: number;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

function createCloudTexture(tintHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    const puffs = [
      [75, 72, 46],
      [122, 54, 58],
      [172, 68, 48],
      [128, 78, 52],
    ];
    for (const [cx, cy, r] of puffs) {
      const g = ctx.createRadialGradient(cx, cy - r * 0.18, r * 0.15, cx, cy, r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      g.addColorStop(0.6, tintHex);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Makoto Shinkai vertical gradient sky-dome + soft painted billboard clouds.
 */
function createAnimeSkyDome(
  zenithColor: number,
  midColor: number,
  horizonColor: number,
  cloudTint: string,
  cloudCount = 12
): { skyGroup: THREE.Group; update: (time: number) => void } {
  const skyGroup = new THREE.Group();

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(zenithColor) },
      uMid: { value: new THREE.Color(midColor) },
      uHorizon: { value: new THREE.Color(horizonColor) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float t = clamp(h, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.35, t));
        col = mix(col, uZenith, smoothstep(0.32, 0.92, t));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 24), skyMat);
  skyGroup.add(dome);

  const cloudTex = createCloudTexture(cloudTint);
  const clouds: { sprite: THREE.Sprite; angle: number; radius: number; y: number; speed: number }[] = [];
  for (let i = 0; i < cloudCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const angle = (i / cloudCount) * Math.PI * 2;
    const radius = 85 + (i % 3) * 28;
    const y = 28 + (i % 4) * 11;
    const scale = 28 + (i % 3) * 10;
    sprite.scale.set(scale * 2.1, scale, 1);
    sprite.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    skyGroup.add(sprite);
    clouds.push({ sprite, angle, radius, y, speed: 0.012 + (i % 3) * 0.004 });
  }

  return {
    skyGroup,
    update: (time: number) => {
      for (const c of clouds) {
        const a = c.angle + time * c.speed;
        c.sprite.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
      }
    },
  };
}

function createAmbientParticles(
  cfg: ParticleConfig
): { points: THREE.Points; update: (time: number, dt: number) => void } {
  const positions = new Float32Array(cfg.count * 3);
  const phases = new Float32Array(cfg.count);
  for (let i = 0; i < cfg.count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * cfg.spreadXZ;
    positions[i * 3 + 1] = cfg.minY + Math.random() * (cfg.maxY - cfg.minY);
    positions[i * 3 + 2] = (Math.random() - 0.5) * cfg.spreadXZ;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: cfg.color,
    size: cfg.size,
    map: createSoftParticleTexture(),
    transparent: true,
    opacity: cfg.opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);

  const update = (time: number, dt: number) => {
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < cfg.count; i++) {
      const idx = i * 3;
      arr[idx + 1] += cfg.vy * dt;
      arr[idx] += Math.sin(time * 1.4 + phases[i]) * cfg.drift * dt;
      arr[idx + 2] += Math.cos(time * 1.1 + phases[i]) * cfg.drift * dt;

      if (cfg.vy < 0 && arr[idx + 1] < cfg.minY) {
        arr[idx + 1] = cfg.maxY;
        arr[idx] = (Math.random() - 0.5) * cfg.spreadXZ;
        arr[idx + 2] = (Math.random() - 0.5) * cfg.spreadXZ;
      } else if (cfg.vy > 0 && arr[idx + 1] > cfg.maxY) {
        arr[idx + 1] = cfg.minY;
        arr[idx] = (Math.random() - 0.5) * cfg.spreadXZ;
        arr[idx + 2] = (Math.random() - 0.5) * cfg.spreadXZ;
      }
    }
    posAttr.needsUpdate = true;
  };

  return { points, update };
}

function createTerrain(
  groundColor: number,
  hillColor: number,
  hillSeedOffset: number,
  maxHillHeight = 5.5
): THREE.Group {
  const g = new THREE.Group();

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(78, 48),
    createToonMaterial(groundColor)
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);

  const hillMat = createToonMaterial(hillColor);
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + hillSeedOffset * 0.13;
    const dist = 31 + (i % 3) * 5;
    const radius = 8 + (i % 4) * 2.5;
    const height = maxHillHeight * (0.65 + (i % 3) * 0.25);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), hillMat);
    hill.position.set(Math.cos(angle) * dist, height * 0.42, Math.sin(angle) * dist);
    hill.rotation.y = angle;
    hill.receiveShadow = true;
    hill.castShadow = true;
    addOutline(hill, 1.02);
    g.add(hill);
  }

  return g;
}

function createTree(trunkColor: number, leafColor: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.45 * scale, 2.6 * scale, 8),
    createToonMaterial(trunkColor)
  );
  trunk.position.y = 1.3 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  addOutline(trunk, 1.04);
  g.add(trunk);

  const leafMat = createToonMaterial(leafColor);
  const offsets = [
    [0, 3.3, 0, 1.45],
    [-0.85, 2.75, 0.5, 1.05],
    [0.85, 2.8, -0.45, 1.1],
    [0.15, 2.9, 0.85, 0.95],
  ];
  for (const [ox, oy, oz, r] of offsets) {
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), leafMat);
    canopy.position.set(ox * scale, oy * scale, oz * scale);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    addOutline(canopy, 1.03);
    g.add(canopy);
  }
  return g;
}

function buildBuenaZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x1d4ed8, 0x38bdf8, 0xdbeafe, 'rgba(255, 248, 252, 0.88)', 14);
  group.add(sky.skyGroup);

  group.add(createTerrain(0x65b84b, 0x3b8c3e, 1, 6.2));

  // Stone cobble path
  const stoneMat = createToonMaterial(0xb8c0cc);
  for (let i = 0; i < 12; i++) {
    const tile = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.08, 7), stoneMat);
    tile.position.set(Math.sin(i * 0.35) * 0.8 - 1.5, 0.04, -10 + i * 1.55);
    tile.receiveShadow = true;
    addOutline(tile, 1.03);
    group.add(tile);
  }

  // Greyrat two-story timber cottage
  const house = new THREE.Group();
  house.position.set(-12, 0, -11);
  house.rotation.y = 0.45;
  const wallMat = createToonMaterial(0xfff4e0);
  const timberMat = createToonMaterial(0x7c4a26);
  const roofMat = createToonMaterial(0xc2410c);
  const winGlow = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.8, 5.6), wallMat);
  body.position.y = 2.4;
  body.castShadow = true;
  body.receiveShadow = true;
  addOutline(body, 1.02);
  house.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.1, 4), roofMat);
  roof.position.y = 6.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  addOutline(roof, 1.025);
  house.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 0.85), stoneMat);
  chimney.position.set(2.1, 6.3, -1.2);
  addOutline(chimney, 1.04);
  house.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 0.15), timberMat);
  door.position.set(0, 1.05, 2.82);
  addOutline(door, 1.04);
  house.add(door);

  for (const wx of [-2.1, 2.1]) {
    for (const wy of [1.6, 3.6]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.12), winGlow);
      win.position.set(wx, wy, 2.82);
      house.add(win);
    }
  }
  const cottageLight = new THREE.PointLight(0xfbbf24, 2.2, 16);
  cottageLight.position.set(0, 2.5, 4.5);
  house.add(cottageLight);
  group.add(house);

  const giantOak = createTree(0x6b3e26, 0x22c55e, 2.1);
  giantOak.position.set(12.5, 0, -9);
  group.add(giantOak);

  const treeCoords: [number, number, number, number][] = [
    [-19, 6, 1.2, 0xf9a8d4], // Sakura blossom tree
    [18, 8, 1.35, 0x4ade80],
    [6, -18, 1.1, 0xf9a8d4],
    [-8, -20, 1.4, 0x22c55e],
  ];
  for (const [tx, tz, sc, leafCol] of treeCoords) {
    const t = createTree(0x6b3e26, leafCol, sc);
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  // Training dummy
  const dummy = new THREE.Group();
  dummy.position.set(8.5, 0, 5.5);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.8, 8), timberMat);
  post.position.y = 0.9;
  addOutline(post, 1.05);
  dummy.add(post);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.16), timberMat);
  cross.position.y = 1.4;
  addOutline(cross, 1.05);
  dummy.add(cross);
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.25, 0.85, 10),
    createToonMaterial(0xfacc15)
  );
  straw.position.y = 1.3;
  addOutline(straw, 1.045);
  dummy.add(straw);
  group.add(dummy);

  const sakuraPetals = createAmbientParticles({
    count: 85,
    color: 0xfbcfe8,
    size: 0.3,
    spreadXZ: 40,
    minY: 0.2,
    maxY: 7.5,
    vy: -0.55,
    drift: 1.4,
    opacity: 0.9,
  });
  group.add(sakuraPetals.points);

  const fireflies = createAmbientParticles({
    count: 65,
    color: 0xd9f99d,
    size: 0.24,
    spreadXZ: 36,
    minY: 0.4,
    maxY: 4.2,
    vy: 0.22,
    drift: 0.9,
    opacity: 0.85,
  });
  group.add(fireflies.points);

  return {
    group,
    skyColor: 0x60a5fa,
    fogColor: 0xbae6fd,
    fogDensity: 0.0085,
    update: (time, dt) => {
      sky.update(time);
      sakuraPetals.update(time, dt);
      fireflies.update(time, dt);
      cottageLight.intensity = 2.0 + Math.sin(time * 5) * 0.25;
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildRoaZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x4c1d95, 0xe11d48, 0xfdba74, 'rgba(255, 200, 175, 0.82)', 12);
  group.add(sky.skyGroup);

  group.add(createTerrain(0x9a7b60, 0x6b4232, 2, 5.5));

  const tileMatA = createToonMaterial(0xf5f5f4);
  const tileMatB = createToonMaterial(0x78716c);
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -4; gz <= 4; gz++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.08, 2.3),
        (gx + gz) % 2 === 0 ? tileMatA : tileMatB
      );
      tile.position.set(gx * 2.4, 0.04, gz * 2.4);
      tile.receiveShadow = true;
      group.add(tile);
    }
  }

  // Boreas Crimson-Gold Mansion Facade
  const mansion = new THREE.Group();
  mansion.position.set(0, 0, -17.5);
  const wallMat = createToonMaterial(0xfff1f2);
  const crimsonMat = createToonMaterial(0xb91c1c);
  const goldMat = createToonMaterial(0xfbbf24, { emissive: 0xb45309, emissiveIntensity: 0.25 });

  const mainHall = new THREE.Mesh(new THREE.BoxGeometry(20, 8.5, 6), wallMat);
  mainHall.position.y = 4.25;
  mainHall.castShadow = true;
  mainHall.receiveShadow = true;
  addOutline(mainHall, 1.018);
  mansion.add(mainHall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(21.2, 2.2, 6.8), crimsonMat);
  roof.position.y = 9.4;
  addOutline(roof, 1.02);
  mansion.add(roof);

  for (let i = -3; i <= 3; i += 2) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 8.2, 12), goldMat);
    col.position.set(i * 2.4, 4.1, 3.2);
    col.castShadow = true;
    addOutline(col, 1.04);
    mansion.add(col);
  }

  const banners: THREE.Mesh[] = [];
  for (const bx of [-7.5, 7.5]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.2, 8), goldMat);
    pole.position.set(bx, 3.1, 4.2);
    addOutline(pole, 1.06);
    mansion.add(pole);

    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.06), crimsonMat);
    banner.position.set(bx, 4.4, 4.32);
    addOutline(banner, 1.04);
    mansion.add(banner);
    banners.push(banner);
  }
  group.add(mansion);

  const rack = new THREE.Group();
  rack.position.set(-10.5, 0, 4);
  const woodMat = createToonMaterial(0x78350f);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.2), woodMat);
  beam.position.y = 1.1;
  addOutline(beam, 1.04);
  rack.add(beam);
  for (const sx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.2), woodMat);
    leg.position.set(sx, 0.65, 0);
    addOutline(leg, 1.05);
    rack.add(leg);
  }
  const steelMat = createToonMaterial(0xe2e8f0);
  for (let i = -2; i <= 2; i++) {
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.04), steelMat);
    sword.position.set(i * 0.35, 0.9, 0.14);
    sword.rotation.z = 0.08;
    addOutline(sword, 1.06);
    rack.add(sword);
  }
  group.add(rack);

  const warmLight = new THREE.PointLight(0xf59e0b, 2.8, 28);
  warmLight.position.set(0, 6, -11);
  group.add(warmLight);

  const motes = createAmbientParticles({
    count: 75,
    color: 0xfde68a,
    size: 0.24,
    spreadXZ: 36,
    minY: 0.3,
    maxY: 5,
    vy: 0.18,
    drift: 0.7,
    opacity: 0.78,
  });
  group.add(motes.points);

  return {
    group,
    skyColor: 0xe8796b,
    fogColor: 0xf3a683,
    fogDensity: 0.0095,
    update: (time, dt) => {
      sky.update(time);
      motes.update(time, dt);
      for (const b of banners) {
        b.rotation.x = Math.sin(time * 2.5) * 0.08;
      }
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildDemonZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x140826, 0x4c1d95, 0xa21caf, 'rgba(192, 132, 252, 0.45)', 10);
  group.add(sky.skyGroup);

  group.add(createTerrain(0x28193d, 0x3b1f5c, 3, 9.5));

  const crackMat = createToonMaterial(0xe879f9, {
    emissive: 0xc026d3,
    emissiveIntensity: 1.9,
  });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 11), crackMat);
    crack.position.set(Math.cos(angle) * 11, 0.03, Math.sin(angle) * 11);
    crack.rotation.y = angle + 0.4;
    group.add(crack);
  }

  const spireMat = createToonMaterial(0x1f1233);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 17 + (i % 3) * 4;
    const h = 6 + (i % 4) * 2.8;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4 + (i % 2) * 0.6, h, 5), spireMat);
    spire.position.set(Math.cos(a) * r, h * 0.46, Math.sin(a) * r);
    spire.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
    spire.castShadow = true;
    addOutline(spire, 1.03, 0x090412);
    group.add(spire);
  }

  const crystals: THREE.Mesh[] = [];
  const crystalMat = createToonMaterial(0xf0abfc, {
    emissive: 0xc026d3,
    emissiveIntensity: 2.0,
  });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), crystalMat);
    c.position.set(Math.cos(a) * 12.5, 3.2 + (i % 2), Math.sin(a) * 12.5);
    c.userData.baseY = c.position.y;
    c.userData.phase = i * 1.1;
    addOutline(c, 1.05, 0x3b0764);
    group.add(c);
    crystals.push(c);
  }

  const purpleLight = new THREE.PointLight(0xd946ef, 3.5, 32);
  purpleLight.position.set(0, 6, 0);
  group.add(purpleLight);

  const embers = createAmbientParticles({
    count: 115,
    color: 0xf0abfc,
    size: 0.3,
    spreadXZ: 38,
    minY: 0.2,
    maxY: 7,
    vy: 0.78,
    drift: 1.1,
    opacity: 0.92,
  });
  group.add(embers.points);

  return {
    group,
    skyColor: 0x2e1065,
    fogColor: 0x4c1d95,
    fogDensity: 0.015,
    update: (time, dt) => {
      sky.update(time);
      embers.update(time, dt);
      for (const c of crystals) {
        c.rotation.y = time * 0.9 + (c.userData.phase as number);
        c.position.y =
          (c.userData.baseY as number) + Math.sin(time * 2 + (c.userData.phase as number)) * 0.45;
      }
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildMillisZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x0284c7, 0x38bdf8, 0xe0f2fe, 'rgba(255, 255, 255, 0.94)', 14);
  group.add(sky.skyGroup);

  group.add(createTerrain(0xe2e8f0, 0xcbd5e1, 4, 4.5));

  const marbleMat = createToonMaterial(0xffffff);
  const goldMat = createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.35 });

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.4, 0.16, 36), marbleMat);
  plaza.position.y = 0.08;
  plaza.receiveShadow = true;
  addOutline(plaza, 1.01);
  group.add(plaza);

  const goldRing = new THREE.Mesh(new THREE.RingGeometry(11.6, 12.1, 40), goldMat);
  goldRing.rotation.x = -Math.PI / 2;
  goldRing.position.y = 0.17;
  group.add(goldRing);

  const fountain = new THREE.Group();
  fountain.position.set(0, 0.16, -2.5);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.65, 24), marbleMat);
  basin.position.y = 0.32;
  addOutline(basin, 1.025);
  fountain.add(basin);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.35, 0.12, 24),
    createToonMaterial(0x38bdf8, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.88,
    })
  );
  water.position.y = 0.62;
  fountain.add(water);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.4, 12), marbleMat);
  spire.position.y = 1.2;
  addOutline(spire, 1.04);
  fountain.add(spire);

  const crystalTop = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 0),
    createToonMaterial(0x7dd3fc, {
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
    })
  );
  crystalTop.position.y = 2.95;
  addOutline(crystalTop, 1.04);
  fountain.add(crystalTop);
  group.add(fountain);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pillar = new THREE.Group();
    pillar.position.set(Math.cos(a) * 14.8, 0, Math.sin(a) * 14.8);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 6.2, 12), marbleMat);
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    addOutline(shaft, 1.03);
    pillar.add(shaft);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 1.3), goldMat);
    cap.position.y = 6.35;
    addOutline(cap, 1.04);
    pillar.add(cap);
    group.add(pillar);
  }

  const holyMotes = createAmbientParticles({
    count: 85,
    color: 0xfef08a,
    size: 0.25,
    spreadXZ: 32,
    minY: 0.5,
    maxY: 6.5,
    vy: 0.35,
    drift: 0.5,
    opacity: 0.85,
  });
  group.add(holyMotes.points);

  return {
    group,
    skyColor: 0x38bdf8,
    fogColor: 0xdbeafe,
    fogDensity: 0.0075,
    update: (time, dt) => {
      sky.update(time);
      holyMotes.update(time, dt);
      crystalTop.rotation.y = time * 1.1;
      crystalTop.position.y = 2.95 + Math.sin(time * 2.5) * 0.18;
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildRanoaZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x334155, 0x64748b, 0xe2e8f0, 'rgba(241, 245, 249, 0.85)', 12);
  group.add(sky.skyGroup);

  group.add(createTerrain(0xeef2ff, 0xc7d2fe, 5, 6.5));

  const stoneMat = createToonMaterial(0x64748b);
  const snowMat = createToonMaterial(0xf8fafc);

  const quad = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.8, 0.14, 36), stoneMat);
  quad.position.y = 0.07;
  quad.receiveShadow = true;
  addOutline(quad, 1.01);
  group.add(quad);

  const arcaneMat = createToonMaterial(0x7dd3fc, {
    emissive: 0x38bdf8,
    emissiveIntensity: 1.9,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const arcaneOuter = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.15, 48), arcaneMat);
  arcaneOuter.rotation.x = -Math.PI / 2;
  arcaneOuter.position.y = 0.16;
  group.add(arcaneOuter);

  const arcaneInner = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.45, 6), arcaneMat);
  arcaneInner.rotation.x = -Math.PI / 2;
  arcaneInner.position.y = 0.165;
  group.add(arcaneInner);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arch = new THREE.Group();
    arch.position.set(Math.cos(a) * 16.5, 0, Math.sin(a) * 16.5);
    arch.rotation.y = -a + Math.PI / 2;

    for (const side of [-2.2, 2.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), stoneMat);
      col.position.set(side, 3.25, 0);
      col.castShadow = true;
      addOutline(col, 1.025);
      arch.add(col);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 4), snowMat);
      spire.position.set(side, 7.7, 0);
      spire.rotation.y = Math.PI / 4;
      addOutline(spire, 1.03);
      arch.add(spire);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.2, 1.2), stoneMat);
    lintel.position.y = 6.2;
    addOutline(lintel, 1.025);
    arch.add(lintel);

    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.8 })
    );
    lantern.position.set(0, 5.2, 0);
    arch.add(lantern);

    group.add(arch);
  }

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const pine = createTree(0x523927, 0xf1f5f9, 1.15);
    pine.position.set(Math.cos(a) * 21, 0, Math.sin(a) * 21);
    group.add(pine);
  }

  const snow = createAmbientParticles({
    count: 190,
    color: 0xffffff,
    size: 0.26,
    spreadXZ: 42,
    minY: 0,
    maxY: 11,
    vy: -1.45,
    drift: 0.9,
    opacity: 0.9,
  });
  group.add(snow.points);

  return {
    group,
    skyColor: 0x94a3b8,
    fogColor: 0xe2e8f0,
    fogDensity: 0.011,
    update: (time, dt) => {
      sky.update(time);
      snow.update(time, dt);
      arcaneInner.rotation.z = time * 0.25;
      arcaneOuter.rotation.z = -time * 0.12;
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildBegarittZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x0369a1, 0xf59e0b, 0xfef3c7, 'rgba(255, 240, 210, 0.8)', 10);
  group.add(sky.skyGroup);

  group.add(createTerrain(0xf0c26e, 0xd4963f, 6, 7.5));

  const sandstoneMat = createToonMaterial(0xe0a458);
  const monolithMat = createToonMaterial(0x4b3b2c);
  const portalGlowMat = createToonMaterial(0x7dd3fc, {
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
  });

  const ruins: [number, number, number, number][] = [
    [-12, -10, 5.5, 3.2],
    [12, -11, 4.8, 3.8],
    [-14, 9, 4.2, 2.8],
    [13, 10, 5.2, 3.4],
  ];
  for (const [rx, rz, w, h] of ruins) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.3), sandstoneMat);
    wall.position.set(rx, h * 0.5, rz);
    wall.rotation.y = rx * 0.12;
    wall.castShadow = true;
    wall.receiveShadow = true;
    addOutline(wall, 1.025);
    group.add(wall);
  }

  const runeRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const mono = new THREE.Group();
    mono.position.set(Math.cos(a) * 14.5, 0, Math.sin(a) * 14.5);

    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 5.5, 4), monolithMat);
    obelisk.position.y = 2.75;
    obelisk.castShadow = true;
    addOutline(obelisk, 1.03);
    mono.add(obelisk);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), portalGlowMat);
    core.position.y = 6.1;
    mono.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 8, 24), portalGlowMat);
    ring.position.y = 3.2;
    ring.rotation.x = Math.PI * 0.4;
    mono.add(ring);
    runeRings.push(ring);

    group.add(mono);
  }

  const sandMotes = createAmbientParticles({
    count: 115,
    color: 0xfef08a,
    size: 0.25,
    spreadXZ: 40,
    minY: 0.2,
    maxY: 4.5,
    vy: 0.14,
    drift: 2.2,
    opacity: 0.72,
  });
  group.add(sandMotes.points);

  return {
    group,
    skyColor: 0xf59e0b,
    fogColor: 0xfde68a,
    fogDensity: 0.01,
    update: (time, dt) => {
      sky.update(time);
      sandMotes.update(time, dt);
      for (const r of runeRings) {
        r.rotation.z = time * 1.4;
      }
    },
    dispose: () => disposeObject3D(group),
  };
}

function buildOrstedZone(): ZoneBuildResult {
  const group = new THREE.Group();
  const sky = createAnimeSkyDome(0x090517, 0x3b0764, 0x7e22ce, 'rgba(250, 204, 21, 0.3)', 8);
  group.add(sky.skyGroup);

  const islandMat = createToonMaterial(0x1f1b33);
  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(23, 21, 1.4, 24), islandMat);
  topDisc.position.y = -0.7;
  topDisc.receiveShadow = true;
  addOutline(topDisc, 1.012, 0x090514);
  group.add(topDisc);

  const underside = new THREE.Mesh(new THREE.ConeGeometry(21, 14, 12), islandMat);
  underside.position.y = -8.4;
  underside.rotation.x = Math.PI;
  addOutline(underside, 1.015, 0x090514);
  group.add(underside);

  const vortexGold = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const vortexPurple = createToonMaterial(0xc084fc, {
    emissive: 0x9333ea,
    emissiveIntensity: 1.7,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  const stormRing1 = new THREE.Mesh(new THREE.RingGeometry(12, 14.5, 48), vortexGold);
  stormRing1.position.y = 14;
  stormRing1.rotation.x = Math.PI / 2;
  group.add(stormRing1);

  const stormRing2 = new THREE.Mesh(new THREE.RingGeometry(17, 20, 48), vortexPurple);
  stormRing2.position.y = 15.5;
  stormRing2.rotation.x = Math.PI / 2;
  group.add(stormRing2);

  const pillarCores: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Group();
    p.position.set(Math.cos(a) * 17.5, 0, Math.sin(a) * 17.5);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 5.5, 6), islandMat);
    base.position.y = 2.75;
    base.castShadow = true;
    addOutline(base, 1.03, 0x090514);
    p.add(base);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), vortexGold);
    core.position.y = 6.3;
    p.add(core);
    pillarCores.push(core);

    group.add(p);
  }

  const flashLight = new THREE.PointLight(0xfef08a, 0, 50);
  flashLight.position.set(0, 12, 0);
  group.add(flashLight);

  const stormMotes = createAmbientParticles({
    count: 135,
    color: 0xfef08a,
    size: 0.3,
    spreadXZ: 40,
    minY: 0.4,
    maxY: 12,
    vy: 0.95,
    drift: 1.8,
    opacity: 0.95,
  });
  group.add(stormMotes.points);

  return {
    group,
    skyColor: 0x0f0b1e,
    fogColor: 0x2e1065,
    fogDensity: 0.011,
    update: (time, dt) => {
      sky.update(time);
      stormMotes.update(time, dt);
      stormRing1.rotation.z = time * 0.45;
      stormRing2.rotation.z = -time * 0.3;
      for (let i = 0; i < pillarCores.length; i++) {
        pillarCores[i].rotation.y = time * 1.8 + i;
        pillarCores[i].position.y = 6.3 + Math.sin(time * 3 + i) * 0.25;
      }
      const pulse = Math.sin(time * 2.3) * Math.sin(time * 5.7);
      flashLight.intensity = pulse > 0.82 ? 7.5 : 0.6;
    },
    dispose: () => disposeObject3D(group),
  };
}

export function buildZoneEnvironment(arcId: ArcId): ZoneBuildResult {
  switch (arcId) {
    case 'buena':
      return buildBuenaZone();
    case 'roa':
      return buildRoaZone();
    case 'demon':
      return buildDemonZone();
    case 'millis':
      return buildMillisZone();
    case 'ranoa':
      return buildRanoaZone();
    case 'begaritt':
      return buildBegarittZone();
    case 'orsted':
      return buildOrstedZone();
  }
}
