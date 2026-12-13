import * as THREE from 'three';
import type {
  BossArchetype,
  Character3DAppearance,
  HatStyle,
  Pet3DAppearance,
  WeaponStyle,
} from '../types/game';
import {
  addOutline,
  createAnimeFaceTexture,
  createToonMaterial,
  disposeObject3D,
} from './AnimeMaterials';

export { disposeObject3D };

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  headGroup: THREE.Group;
  auraRing?: THREE.Mesh;
}

function enableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData?.isOutline) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function buildWeaponMesh(style: WeaponStyle, accentColor: number): THREE.Group | null {
  if (style === 'none') return null;
  const g = new THREE.Group();

  if (style === 'wooden_staff') {
    const woodMat = createToonMaterial(0x8c522b);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 1.48, 8), woodMat);
    staff.position.y = 0.28;
    addOutline(staff, 1.08);
    g.add(staff);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.02, 6, 14),
      createToonMaterial(0xd99b52)
    );
    ring.position.y = 1.06;
    addOutline(ring, 1.07);
    g.add(ring);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.05, 0),
      createToonMaterial(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.5 })
    );
    gem.position.y = 1.06;
    g.add(gem);
  } else if (style === 'aqua_heartia') {
    const shaftMat = createToonMaterial(0xfbbf24, { emissive: 0x78350f, emissiveIntensity: 0.2 });
    const wrapMat = createToonMaterial(0x1d4ed8);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 1.58, 10), shaftMat);
    shaft.position.y = 0.32;
    addOutline(shaft, 1.08);
    g.add(shaft);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.34, 10), wrapMat);
    grip.position.y = 0.04;
    addOutline(grip, 1.08);
    g.add(grip);

    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.024, 8, 18, Math.PI * 1.38),
      shaftMat
    );
    crescent.position.y = 1.18;
    crescent.rotation.z = -Math.PI * 0.19;
    addOutline(crescent, 1.07);
    g.add(crescent);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 16, 16),
      createToonMaterial(0x7dd3fc, {
        emissive: 0x38bdf8,
        emissiveIntensity: 2.0,
      })
    );
    orb.position.y = 1.2;
    g.add(orb);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.012, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    halo.position.y = 1.2;
    halo.rotation.x = Math.PI * 0.42;
    g.add(halo);
  } else if (style === 'katana') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.28, 8), createToonMaterial(0x1e293b));
    hilt.position.y = -0.04;
    addOutline(hilt, 1.08);
    g.add(hilt);

    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.024, 12), createToonMaterial(0xfbbf24));
    guard.position.y = 0.11;
    addOutline(guard, 1.07);
    g.add(guard);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 1.08, 0.06),
      createToonMaterial(0xf1f5f9, { emissive: 0x93c5fd, emissiveIntensity: 0.45 })
    );
    blade.position.y = 0.65;
    addOutline(blade, 1.08);
    g.add(blade);
  } else if (style === 'great_sword') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.34, 8), createToonMaterial(0x78350f));
    hilt.position.y = -0.05;
    addOutline(hilt, 1.08);
    g.add(hilt);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.08), createToonMaterial(0xf59e0b));
    cross.position.y = 0.12;
    addOutline(cross, 1.06);
    g.add(cross);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 1.26, 0.04),
      createToonMaterial(0xe2e8f0, { emissive: 0x60a5fa, emissiveIntensity: 0.25 })
    );
    blade.position.y = 0.76;
    addOutline(blade, 1.06);
    g.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.102, 0.24, 4), createToonMaterial(0xe2e8f0));
    tip.position.y = 1.49;
    tip.rotation.y = Math.PI / 4;
    addOutline(tip, 1.06);
    g.add(tip);
  } else if (style === 'trident') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.65, 8), createToonMaterial(0xdc2626));
    pole.position.y = 0.35;
    addOutline(pole, 1.08);
    g.add(pole);

    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.055), createToonMaterial(0xfbbf24));
    cross.position.y = 1.15;
    addOutline(cross, 1.06);
    g.add(cross);

    const prongMat = createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.75 });
    for (const offset of [-0.12, 0, 0.12]) {
      const h = offset === 0 ? 0.38 : 0.28;
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.028, h, 6), prongMat);
      prong.position.set(offset, 1.15 + h * 0.5, 0);
      addOutline(prong, 1.08);
      g.add(prong);
    }
  } else if (style === 'dragon_aura') {
    const col = accentColor || 0xfbbf24;
    const auraMat = createToonMaterial(col, {
      emissive: col,
      emissiveIntensity: 1.9,
      transparent: true,
      opacity: 0.9,
    });
    const gauntlet = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), auraMat);
    gauntlet.position.y = 0.02;
    g.add(gauntlet);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 6, 16), auraMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  return g;
}

function buildHat(style: HatStyle, primaryColor: number, secondaryColor: number): THREE.Group | null {
  if (style === 'none') return null;
  const g = new THREE.Group();

  if (style === 'wizard') {
    const hatMat = createToonMaterial(primaryColor, { side: THREE.DoubleSide });
    const bandMat = createToonMaterial(secondaryColor);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.032, 20), hatMat);
    brim.position.y = 0.18;
    brim.rotation.x = -0.06;
    addOutline(brim, 1.045);
    g.add(brim);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.075, 16), bandMat);
    band.position.y = 0.22;
    addOutline(band, 1.05);
    g.add(band);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.54, 16), hatMat);
    cone.position.set(0, 0.48, -0.03);
    cone.rotation.x = -0.18;
    addOutline(cone, 1.05);
    g.add(cone);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.19, 10), hatMat);
    tip.position.set(0.03, 0.71, -0.13);
    tip.rotation.x = -0.55;
    tip.rotation.z = -0.2;
    addOutline(tip, 1.06);
    g.add(tip);
  } else if (style === 'hood') {
    const hoodMat = createToonMaterial(primaryColor, { side: THREE.DoubleSide });
    const cowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.295, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      hoodMat
    );
    cowl.position.set(0, 0.03, -0.02);
    cowl.rotation.x = -0.22;
    addOutline(cowl, 1.045);
    g.add(cowl);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.032, 8, 18), createToonMaterial(secondaryColor));
    trim.position.set(0, 0.04, 0.08);
    trim.rotation.x = 0.25;
    addOutline(trim, 1.05);
    g.add(trim);
  } else if (style === 'crown') {
    const goldMat = createToonMaterial(0xfbbf24, {
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.205, 0.075, 14), goldMat);
    base.position.y = 0.21;
    addOutline(base, 1.05);
    g.add(base);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 5), goldMat);
      spike.position.set(Math.sin(angle) * 0.19, 0.29, Math.cos(angle) * 0.19);
      addOutline(spike, 1.06);
      g.add(spike);
    }

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      createToonMaterial(0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 1.5 })
    );
    gem.position.set(0, 0.22, 0.215);
    g.add(gem);
  } else if (style === 'glasses') {
    const frameMat = createToonMaterial(0x1e293b);
    const lensMat = createToonMaterial(0xbae6fd, { transparent: true, opacity: 0.35 });
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 16), frameMat);
      ring.position.set(side * 0.08, 0.01, 0.242);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.053, 14), lensMat);
      lens.position.set(side * 0.08, 0.01, 0.241);
      g.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.012), frameMat);
    bridge.position.set(0, 0.015, 0.243);
    g.add(bridge);
  } else if (style === 'armored_helm') {
    const steelMat = createToonMaterial(0xcbd5e1);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      steelMat
    );
    dome.position.y = 0.04;
    addOutline(dome, 1.045);
    g.add(dome);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.17, 0.36), createToonMaterial(secondaryColor));
    crest.position.set(0, 0.31, -0.02);
    addOutline(crest, 1.05);
    g.add(crest);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.065, 0.19), steelMat);
    visor.position.set(0, 0.095, 0.13);
    addOutline(visor, 1.05);
    g.add(visor);
  }

  return g;
}

export function buildCharacterMesh(
  appearance: Character3DAppearance,
  weaponOverride?: WeaponStyle
): CharacterRig {
  const group = new THREE.Group();
  const primaryMat = createToonMaterial(appearance.primaryColor);
  const secondaryMat = createToonMaterial(appearance.secondaryColor);
  const skinMat = createToonMaterial(appearance.skinColor);
  const hairMat = createToonMaterial(appearance.hairColor);
  const bootMat = createToonMaterial(0x27272a);

  // Legs (pivot at hip y = 0.62)
  const legGeo = new THREE.CylinderGeometry(0.088, 0.074, 0.56, 10);
  legGeo.translate(0, -0.28, 0);

  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.115, 0.62, 0);
  addOutline(leftLeg, 1.06);
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.115, 0.21), bootMat);
  leftBoot.position.set(0, -0.56, 0.03);
  addOutline(leftBoot, 1.06);
  leftLeg.add(leftBoot);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo.clone(), bootMat);
  rightLeg.position.set(0.115, 0.62, 0);
  addOutline(rightLeg, 1.06);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.115, 0.21), bootMat);
  rightBoot.position.set(0, -0.56, 0.03);
  addOutline(rightBoot, 1.06);
  rightLeg.add(rightBoot);
  group.add(rightLeg);

  // Flared anime tunic skirt + chest + belt + collar
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.32, 0.45, 16), primaryMat);
  skirt.position.y = 0.66;
  addOutline(skirt, 1.045);
  group.add(skirt);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.195, 0.46, 16), primaryMat);
  chest.position.y = 1.07;
  addOutline(chest, 1.045);
  group.add(chest);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.095, 16), secondaryMat);
  sash.position.y = 0.87;
  addOutline(sash, 1.045);
  group.add(sash);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.038, 8, 16), secondaryMat);
  collar.position.y = 1.29;
  collar.rotation.x = Math.PI / 2;
  addOutline(collar, 1.05);
  group.add(collar);

  // Flowing anime cape
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.47, 0.84, 0.045),
    createToonMaterial(appearance.secondaryColor, { side: THREE.DoubleSide })
  );
  cape.position.set(0, 0.88, -0.2);
  cape.rotation.x = 0.15;
  addOutline(cape, 1.045);
  group.add(cape);

  // Arms (pivot at shoulder y = 1.24)
  const armGeo = new THREE.CylinderGeometry(0.07, 0.058, 0.46, 10);
  armGeo.translate(0, -0.22, 0);

  const leftArm = new THREE.Mesh(armGeo, primaryMat);
  leftArm.position.set(-0.275, 1.24, 0);
  addOutline(leftArm, 1.06);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
  leftHand.position.set(0, -0.46, 0);
  addOutline(leftHand, 1.06);
  leftArm.add(leftHand);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo.clone(), primaryMat);
  rightArm.position.set(0.275, 1.24, 0);
  addOutline(rightArm, 1.06);
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
  rightHand.position.set(0, -0.46, 0);
  addOutline(rightHand, 1.06);
  rightArm.add(rightHand);
  group.add(rightArm);

  // Weapon
  const effectiveWeapon = weaponOverride ?? appearance.weaponStyle;
  const weaponMesh = buildWeaponMesh(
    effectiveWeapon,
    appearance.auraColor ?? appearance.secondaryColor
  );
  if (weaponMesh) {
    weaponMesh.position.set(0, -0.46, 0.08);
    weaponMesh.rotation.x = Math.PI * 0.36;
    rightArm.add(weaponMesh);
  }

  // Head group with anime cel-shaded sphere + CanvasTexture face decal + spiky hair strands
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 18), skinMat);
  head.scale.set(1, 1.03, 0.96);
  addOutline(head, 1.045);
  headGroup.add(head);

  // Anime face decal projected cleanly onto front of head
  const eyeColor = appearance.auraColor ?? appearance.primaryColor;
  const faceTex = createAnimeFaceTexture(eyeColor);
  const faceDecal = new THREE.Mesh(
    new THREE.SphereGeometry(0.238, 18, 16, -Math.PI * 0.28, Math.PI * 0.56, Math.PI * 0.3, Math.PI * 0.45),
    new THREE.MeshBasicMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
    })
  );
  faceDecal.scale.set(1, 1.03, 0.97);
  faceDecal.rotation.y = Math.PI * 0.5; // Center Phi=0 onto +Z forward face
  headGroup.add(faceDecal);

  // Vibrant layered anime hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.252, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.025, -0.02);
  hairCap.rotation.x = -0.25;
  addOutline(hairCap, 1.045);
  headGroup.add(hairCap);

  const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.36, 0.14), hairMat);
  backHair.position.set(0, -0.05, -0.185);
  backHair.rotation.x = 0.16;
  addOutline(backHair, 1.05);
  headGroup.add(backHair);

  // Side locks framing face
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.3, 6), hairMat);
    sideLock.position.set(side * 0.195, -0.04, 0.065);
    sideLock.rotation.z = side * 0.14;
    sideLock.rotation.x = Math.PI;
    addOutline(sideLock, 1.06);
    headGroup.add(sideLock);
  }

  // Layered spiky anime bangs + top ahoge strand
  for (let i = -2; i <= 2; i++) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 5), hairMat);
    bang.position.set(i * 0.058, 0.135, 0.215 - Math.abs(i) * 0.015);
    bang.rotation.x = Math.PI * 0.88;
    bang.rotation.z = i * -0.16;
    addOutline(bang, 1.06);
    headGroup.add(bang);
  }

  const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 5), hairMat);
  ahoge.position.set(0.02, 0.32, 0);
  ahoge.rotation.z = -0.35;
  ahoge.rotation.x = -0.2;
  addOutline(ahoge, 1.06);
  headGroup.add(ahoge);

  const hat = buildHat(appearance.hatStyle, appearance.primaryColor, appearance.secondaryColor);
  if (hat) {
    headGroup.add(hat);
  }

  group.add(headGroup);

  // Glowing aura ring (triggers Bloom!)
  let auraRing: THREE.Mesh | undefined;
  if (appearance.auraColor !== undefined) {
    auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.58, 28),
      createToonMaterial(appearance.auraColor, {
        emissive: appearance.auraColor,
        emissiveIntensity: 1.85,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.04;
    group.add(auraRing);
  }

  if (appearance.scale && appearance.scale !== 1) {
    group.scale.setScalar(appearance.scale);
  }

  enableShadows(group);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    auraRing,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  time: number,
  isMoving: boolean,
  isCasting = false
): void {
  if (isCasting) {
    const pulse = Math.sin(time * 16) * 0.08;
    rig.rightArm.rotation.x = -Math.PI * 0.72 + pulse;
    rig.leftArm.rotation.x = -Math.PI * 0.45 - pulse;
    rig.rightArm.rotation.z = -0.25;
    rig.leftArm.rotation.z = 0.25;
    rig.headGroup.rotation.x = -0.12;
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
  } else if (isMoving) {
    const stride = Math.sin(time * 9.5);
    rig.leftLeg.rotation.x = stride * 0.58;
    rig.rightLeg.rotation.x = -stride * 0.58;
    rig.leftArm.rotation.x = -stride * 0.48;
    rig.rightArm.rotation.x = stride * 0.42;
    rig.leftArm.rotation.z = 0.08;
    rig.rightArm.rotation.z = -0.08;
    rig.headGroup.position.y = 1.54 + Math.abs(Math.cos(time * 9.5)) * 0.035;
    rig.headGroup.rotation.x = 0.05;
  } else {
    const breath = Math.sin(time * 2.4);
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
    rig.leftArm.rotation.x = breath * 0.05;
    rig.rightArm.rotation.x = -breath * 0.05;
    rig.leftArm.rotation.z = 0.1 + breath * 0.02;
    rig.rightArm.rotation.z = -0.1 - breath * 0.02;
    rig.headGroup.position.y = 1.54 + breath * 0.015;
    rig.headGroup.rotation.y = Math.sin(time * 1.1) * 0.08;
    rig.headGroup.rotation.x = 0;
  }

  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * (isCasting ? 3.5 : 0.9);
    const s = 1 + Math.sin(time * (isCasting ? 10 : 3)) * 0.08;
    rig.auraRing.scale.set(s, s, 1);
  }
}

function addChibiPetEyes(
  parent: THREE.Group,
  eyeColor: number,
  spacingX: number,
  posY: number,
  posZ: number,
  size = 0.036
): void {
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1020 });
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.CircleGeometry(size, 10), scleraMat);
    sclera.position.set(side * spacingX, posY, posZ);
    parent.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(size * 0.72, 10), irisMat);
    iris.position.set(side * spacingX, posY - 0.002, posZ + 0.002);
    parent.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(size * 0.4, 8), pupilMat);
    pupil.position.set(side * spacingX, posY - 0.003, posZ + 0.004);
    parent.add(pupil);

    const sparkle = new THREE.Mesh(new THREE.CircleGeometry(size * 0.24, 6), scleraMat);
    sparkle.position.set(side * spacingX - size * 0.24, posY + size * 0.24, posZ + 0.006);
    parent.add(sparkle);
  }
}

export function buildPetMesh(pet: Pet3DAppearance): THREE.Group {
  const g = new THREE.Group();
  const primaryMat = createToonMaterial(pet.primaryColor);
  const accentMat = createToonMaterial(pet.accentColor);

  if (pet.species === 'wolf') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.72), primaryMat);
    body.position.y = 0.36;
    addOutline(body, 1.05);
    g.add(body);

    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), accentMat);
    mane.position.set(0, 0.46, 0.25);
    addOutline(mane, 1.05);
    g.add(mane);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.32), primaryMat);
    head.position.set(0, 0.56, 0.38);
    addOutline(head, 1.05);
    g.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), accentMat);
    snout.position.set(0, 0.5, 0.56);
    addOutline(snout, 1.06);
    g.add(snout);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 5), primaryMat);
      ear.position.set(side * 0.11, 0.75, 0.34);
      addOutline(ear, 1.06);
      g.add(ear);
    }
    addChibiPetEyes(g, 0xfbbf24, 0.085, 0.59, 0.545, 0.036);

    for (const lx of [-0.13, 0.13]) {
      for (const lz of [-0.24, 0.22]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.26, 8), primaryMat);
        leg.position.set(lx, 0.13, lz);
        addOutline(leg, 1.06);
        g.add(leg);
      }
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 7), accentMat);
    tail.position.set(0, 0.45, -0.46);
    tail.rotation.x = -0.9;
    addOutline(tail, 1.05);
    g.userData.tail = tail;
    g.add(tail);
  } else if (pet.species === 'wyrm') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), primaryMat);
    body.scale.set(0.9, 0.85, 1.35);
    body.position.y = 0.25;
    addOutline(body, 1.05);
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.3), primaryMat);
    head.position.set(0, 0.42, 0.32);
    addOutline(head, 1.05);
    g.add(head);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 5), accentMat);
      horn.position.set(side * 0.08, 0.58, 0.24);
      horn.rotation.x = -0.4;
      addOutline(horn, 1.06);
      g.add(horn);
    }
    addChibiPetEyes(g, 0x38bdf8, 0.075, 0.44, 0.475, 0.035);

    const wings = new THREE.Group();
    const wingMat = createToonMaterial(pet.accentColor, {
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.28), wingMat);
      wing.position.set(side * 0.32, 0.38, -0.02);
      wing.rotation.z = side * 0.35;
      addOutline(wing, 1.05);
      wings.add(wing);
    }
    g.userData.wings = wings;
    g.add(wings);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 6), primaryMat);
    tail.position.set(0, 0.24, -0.45);
    tail.rotation.x = -Math.PI * 0.42;
    addOutline(tail, 1.05);
    g.userData.tail = tail;
    g.add(tail);
  } else if (pet.species === 'sprite') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      createToonMaterial(pet.primaryColor, {
        emissive: pet.primaryColor,
        emissiveIntensity: 1.6,
      })
    );
    core.position.y = 0.28;
    addOutline(core, 1.05);
    g.add(core);
    addChibiPetEyes(g, 0x0ea5e9, 0.065, 0.3, 0.195, 0.032);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 6, 20),
      createToonMaterial(pet.accentColor, { emissive: pet.accentColor, emissiveIntensity: 1.7 })
    );
    halo.position.y = 0.28;
    halo.rotation.x = Math.PI * 0.35;
    g.add(halo);

    const wings = new THREE.Group();
    const wingMat = createToonMaterial(pet.accentColor, {
      transparent: true,
      opacity: 0.78,
      emissive: pet.accentColor,
      emissiveIntensity: 0.8,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), wingMat);
      wing.scale.set(1.4, 0.8, 1);
      wing.position.set(side * 0.25, 0.32, -0.05);
      wing.rotation.y = side * 0.4;
      wings.add(wing);
    }
    g.userData.wings = wings;
    g.add(wings);
  } else if (pet.species === 'treant') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.42, 8), primaryMat);
    trunk.position.y = 0.22;
    addOutline(trunk, 1.05);
    g.add(trunk);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), accentMat);
    canopy.position.y = 0.54;
    addOutline(canopy, 1.05);
    g.add(canopy);
    addChibiPetEyes(g, 0xfbbf24, 0.06, 0.3, 0.165, 0.032);
  } else if (pet.species === 'golem') {
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), primaryMat);
    torso.position.y = 0.35;
    addOutline(torso, 1.05);
    g.add(torso);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0),
      createToonMaterial(pet.accentColor, { emissive: pet.accentColor, emissiveIntensity: 1.8 })
    );
    core.position.set(0, 0.35, 0.2);
    g.add(core);

    for (const side of [-1, 1]) {
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), primaryMat);
      fist.position.set(side * 0.34, 0.3, 0.05);
      addOutline(fist, 1.06);
      g.add(fist);
    }
  } else if (pet.species === 'owl') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), primaryMat);
    body.scale.set(1, 1.2, 0.95);
    body.position.y = 0.3;
    addOutline(body, 1.05);
    g.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), accentMat);
    belly.position.set(0, 0.26, 0.12);
    addOutline(belly, 1.05);
    g.add(belly);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), createToonMaterial(0xf59e0b));
    beak.position.set(0, 0.38, 0.24);
    beak.rotation.x = Math.PI / 2;
    addOutline(beak, 1.06);
    g.add(beak);

    addChibiPetEyes(g, 0xfacc15, 0.085, 0.42, 0.215, 0.042);

    for (const side of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), primaryMat);
      tuft.position.set(side * 0.13, 0.56, 0.04);
      tuft.rotation.z = side * -0.25;
      addOutline(tuft, 1.06);
      g.add(tuft);
    }
  } else if (pet.species === 'cat') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), primaryMat);
    body.scale.set(0.95, 0.85, 1.3);
    body.position.y = 0.24;
    addOutline(body, 1.05);
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), primaryMat);
    head.position.set(0, 0.42, 0.2);
    addOutline(head, 1.05);
    g.add(head);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      createToonMaterial(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.4 })
    );
    bell.position.set(0, 0.28, 0.28);
    addOutline(bell, 1.06);
    g.add(bell);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), accentMat);
      ear.position.set(side * 0.11, 0.58, 0.18);
      addOutline(ear, 1.06);
      g.add(ear);
    }
    addChibiPetEyes(g, 0x34d399, 0.068, 0.44, 0.372, 0.036);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.36, 8), accentMat);
    tail.position.set(0, 0.36, -0.32);
    tail.rotation.x = -0.7;
    addOutline(tail, 1.06);
    g.userData.tail = tail;
    g.add(tail);
  } else if (pet.species === 'slime') {
    const jelly = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      createToonMaterial(pet.primaryColor, {
        transparent: true,
        opacity: 0.88,
        emissive: pet.accentColor,
        emissiveIntensity: 0.55,
      })
    );
    jelly.position.y = 0.04;
    jelly.scale.set(1.15, 0.9, 1.15);
    addOutline(jelly, 1.045);
    g.add(jelly);
    addChibiPetEyes(g, 0x38bdf8, 0.085, 0.18, 0.265, 0.036);
  } else {
    // 'doll' — Chibi Roxy Migurdia Figurine with anime face decal & mini wizard hat!
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.44, 14), primaryMat);
    cloak.position.y = 0.22;
    addOutline(cloak, 1.05);
    g.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 16), createToonMaterial(0xfde2c8));
    head.position.y = 0.5;
    addOutline(head, 1.05);
    g.add(head);

    const faceTex = createAnimeFaceTexture(0x3b82f6);
    const faceDecal = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 14, -Math.PI * 0.28, Math.PI * 0.56, Math.PI * 0.3, Math.PI * 0.45),
      new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, alphaTest: 0.04, depthWrite: false })
    );
    faceDecal.position.y = 0.5;
    faceDecal.rotation.y = Math.PI * 0.5;
    g.add(faceDecal);

    const hairMat = createToonMaterial(0x3b82f6);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.174, 14, 14), hairMat);
    hairBack.position.set(0, 0.51, -0.03);
    addOutline(hairBack, 1.05);
    g.add(hairBack);

    for (const side of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.02, 0.28, 6), hairMat);
      braid.position.set(side * 0.155, 0.4, 0.02);
      addOutline(braid, 1.06);
      g.add(braid);
    }

    const hatGroup = buildHat('wizard', pet.accentColor || 0x4c1d95, 0xfbbf24);
    if (hatGroup) {
      hatGroup.scale.setScalar(0.65);
      hatGroup.position.y = 0.53;
      g.add(hatGroup);
    }
  }

  if (pet.auraColor !== undefined) {
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.41, 22),
      createToonMaterial(pet.auraColor, {
        emissive: pet.auraColor,
        emissiveIntensity: 1.75,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.03;
    g.add(aura);
  }

  enableShadows(g);
  return g;
}

export function animatePet(
  petGroup: THREE.Group,
  time: number,
  targetPos: THREE.Vector3,
  floats: boolean
): void {
  const dx = targetPos.x - petGroup.position.x;
  const dz = targetPos.z - petGroup.position.z;
  const distSq = dx * dx + dz * dz;

  petGroup.position.x += dx * 0.08;
  petGroup.position.z += dz * 0.08;

  const baseY = floats
    ? 0.42 + Math.sin(time * 3.4) * 0.14
    : Math.abs(Math.sin(time * 7)) * (distSq > 0.02 ? 0.12 : 0.02);
  petGroup.position.y = baseY;

  if (distSq > 0.004) {
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - petGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    petGroup.rotation.y += diff * 0.14;
  }

  const wings = petGroup.userData.wings as THREE.Group | undefined;
  if (wings) {
    wings.rotation.x = Math.sin(time * 12) * 0.28;
  }
  const tail = petGroup.userData.tail as THREE.Object3D | undefined;
  if (tail) {
    tail.rotation.z = Math.sin(time * 6) * 0.25;
  }
}

export function buildBossMesh(archetype: BossArchetype, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mainMat = createToonMaterial(colorHex);
  const darkMat = createToonMaterial(0x18181b);
  const glowMat = createToonMaterial(colorHex, {
    emissive: colorHex,
    emissiveIntensity: 1.85,
  });

  if (archetype === 'treant') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.72, 2.5, 10),
      createToonMaterial(0x523422)
    );
    trunk.position.y = 1.25;
    addOutline(trunk, 1.045);
    g.add(trunk);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat);
    core.position.set(0, 1.45, 0.46);
    g.add(core);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), mainMat);
      canopy.position.set(Math.cos(a) * 0.55, 2.6 + (i % 2) * 0.3, Math.sin(a) * 0.55);
      addOutline(canopy, 1.045);
      g.add(canopy);
    }

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.2, 1.6, 7),
        createToonMaterial(0x4a2c1c)
      );
      arm.position.set(side * 0.95, 1.55, 0.25);
      arm.rotation.z = side * 0.65;
      addOutline(arm, 1.05);
      g.add(arm);
    }
  } else if (archetype === 'demon_beast') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.9), mainMat);
    body.position.y = 1.05;
    addOutline(body, 1.045);
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.72, 0.85), mainMat);
    head.position.set(0, 1.45, 1.05);
    addOutline(head, 1.045);
    g.add(head);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.72, 6), darkMat);
      horn.position.set(side * 0.34, 1.98, 0.92);
      horn.rotation.x = 0.45;
      addOutline(horn, 1.05);
      g.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), glowMat);
      eye.position.set(side * 0.22, 1.52, 1.46);
      g.add(eye);
    }

    for (let i = 0; i < 4; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 5), glowMat);
      spine.position.set(0, 1.72, 0.5 - i * 0.45);
      spine.rotation.x = -0.3;
      g.add(spine);
    }

    for (const lx of [-0.42, 0.42]) {
      for (const lz of [-0.68, 0.65]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.9, 8), darkMat);
        leg.position.set(lx, 0.45, lz);
        addOutline(leg, 1.05);
        g.add(leg);
      }
    }
  } else if (archetype === 'assassin') {
    const rig = buildCharacterMesh(
      {
        primaryColor: 0x1e1b4b,
        secondaryColor: colorHex,
        hairColor: 0x0f172a,
        skinColor: 0xd1d5db,
        hatStyle: 'hood',
        auraColor: colorHex,
        weaponStyle: 'katana',
        scale: 1.35,
      },
      'katana'
    );
    const offDagger = buildWeaponMesh('katana', colorHex);
    if (offDagger) {
      offDagger.scale.setScalar(0.75);
      offDagger.position.set(0, -0.45, 0.08);
      offDagger.rotation.x = Math.PI * 0.4;
      rig.leftArm.add(offDagger);
    }
    g.add(rig.group);
  } else if (archetype === 'badigadi') {
    const skinMat = createToonMaterial(colorHex);
    const goldArmor = createToonMaterial(0xfbbf24, { emissive: 0x78350f, emissiveIntensity: 0.3 });

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.15, 10), darkMat);
      leg.position.set(side * 0.34, 0.58, 0);
      addOutline(leg, 1.045);
      g.add(leg);
    }

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.54, 1.45, 12), skinMat);
    chest.position.y = 1.82;
    addOutline(chest, 1.045);
    g.add(chest);

    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), goldArmor);
      pauldron.position.set(side * 0.82, 2.38, 0);
      addOutline(pauldron, 1.045);
      g.add(pauldron);
    }

    for (let tier = 0; tier < 3; tier++) {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 1.05, 8), skinMat);
        arm.position.set(side * (0.92 + tier * 0.08), 2.35 - tier * 0.34, 0.15);
        arm.rotation.z = side * (0.55 + tier * 0.25);
        arm.rotation.x = -0.35;
        addOutline(arm, 1.05);
        g.add(arm);
      }
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 14), skinMat);
    head.position.y = 2.82;
    addOutline(head, 1.045);
    g.add(head);
    addChibiPetEyes(g, 0xfef08a, 0.14, 2.86, 0.35, 0.065);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 6), goldArmor);
      horn.position.set(side * 0.28, 3.22, 0.05);
      horn.rotation.z = side * -0.45;
      addOutline(horn, 1.05);
      g.add(horn);
    }
  } else if (archetype === 'hydra') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), mainMat);
    body.scale.set(1.1, 0.8, 1.45);
    body.position.y = 0.85;
    addOutline(body, 1.04);
    g.add(body);

    const crystalMat = createToonMaterial(0x7dd3fc, {
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
    });

    const headConfigs = [
      { x: -0.95, y: 2.15, z: 1.05, rotZ: 0.25 },
      { x: 0, y: 2.65, z: 1.25, rotZ: 0 },
      { x: 0.95, y: 2.15, z: 1.05, rotZ: -0.25 },
    ];
    for (const cfg of headConfigs) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.45, 8), mainMat);
      neck.position.set(cfg.x * 0.55, cfg.y * 0.65, cfg.z * 0.6);
      neck.rotation.x = 0.45;
      neck.rotation.z = cfg.rotZ;
      addOutline(neck, 1.05);
      g.add(neck);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.62), mainMat);
      head.position.set(cfg.x, cfg.y, cfg.z);
      addOutline(head, 1.05);
      g.add(head);

      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crystalMat);
      crest.position.set(cfg.x, cfg.y + 0.25, cfg.z - 0.1);
      g.add(crest);
    }
  } else if (archetype === 'orsted') {
    const rig = buildCharacterMesh(
      {
        primaryColor: 0xf1f5f9,
        secondaryColor: 0x475569,
        hairColor: 0xf8fafc,
        skinColor: 0xf8fafc,
        hatStyle: 'none',
        auraColor: 0xfbbf24,
        weaponStyle: 'dragon_aura',
        scale: 1.48,
      },
      'dragon_aura'
    );
    g.add(rig.group);

    const haloOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.048, 8, 32),
      createToonMaterial(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 2.0 })
    );
    haloOuter.position.set(0, 1.92, -0.35);
    g.userData.halo = haloOuter;
    g.add(haloOuter);
  } else {
    const rig = buildCharacterMesh(
      {
        primaryColor: 0x451a03,
        secondaryColor: colorHex,
        hairColor: 0x27272a,
        skinColor: 0xd6a47e,
        hatStyle: 'armored_helm',
        auraColor: colorHex,
        weaponStyle: 'great_sword',
        scale: 1.42,
      },
      'great_sword'
    );
    g.add(rig.group);
  }

  // Boss magic sigil ring under feet (glowing for Bloom!)
  const sigil = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.44, 32),
    createToonMaterial(colorHex, {
      emissive: colorHex,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    })
  );
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.y = 0.05;
  g.userData.sigil = sigil;
  g.add(sigil);

  enableShadows(g);
  return g;
}
