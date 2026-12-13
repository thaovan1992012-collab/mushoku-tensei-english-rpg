import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  ArcId,
  Character3DAppearance,
  EnemyBoss,
  NpcCharacter,
  Pet3DAppearance,
  SpellVfxEvent,
  WeaponStyle,
} from '../types/game';
import {
  animateCharacterRig,
  animatePet,
  buildBossMesh,
  buildCharacterMesh,
  buildPetMesh,
  disposeObject3D,
  type CharacterRig,
} from '../engine/CharacterBuilder3D';
import { buildZoneEnvironment, type ZoneBuildResult } from '../engine/WorldBuilder3D';
import { SpellVFXManager } from '../engine/SpellVFX3D';

export interface GameCanvas3DProps {
  currentArc: ArcId;
  playerAppearance: Character3DAppearance;
  playerWeapon: WeaponStyle;
  petAppearance?: Pet3DAppearance;
  npcs: NpcCharacter[];
  boss?: EnemyBoss;
  defeatedBossIds: string[];
  spellEvent?: SpellVfxEvent | null;
  onSelectNpc: (npc: NpcCharacter) => void;
  onSelectBoss: (boss: EnemyBoss) => void;
  onPlayerMove?: (pos: [number, number, number]) => void;
}

interface NpcEntity {
  data: NpcCharacter;
  rig: CharacterRig;
  hitGroup: THREE.Group;
}

const ARENA_RADIUS = 20.5;
const PLAYER_SPEED = 6.8;

function findEntityFromHit(
  obj: THREE.Object3D | null
): { type: 'npc' | 'boss'; id: string } | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (curr.userData?.entityType === 'npc' && typeof curr.userData.entityId === 'string') {
      return { type: 'npc', id: curr.userData.entityId };
    }
    if (curr.userData?.entityType === 'boss' && typeof curr.userData.entityId === 'string') {
      return { type: 'boss', id: curr.userData.entityId };
    }
    curr = curr.parent;
  }
  return null;
}

export const GameCanvas3D: React.FC<GameCanvas3DProps> = ({
  currentArc,
  playerAppearance,
  playerWeapon,
  petAppearance,
  npcs,
  boss,
  defeatedBossIds,
  spellEvent,
  onSelectNpc,
  onSelectBoss,
  onPlayerMove,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const npcLabelMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const bossLabelRef = useRef<HTMLButtonElement | null>(null);

  // Latest callbacks & props refs for animation/input handlers
  const callbacksRef = useRef({ onSelectNpc, onSelectBoss, onPlayerMove });
  const npcsRef = useRef<NpcCharacter[]>(npcs);
  const bossRef = useRef<EnemyBoss | undefined>(boss);

  useEffect(() => {
    callbacksRef.current = { onSelectNpc, onSelectBoss, onPlayerMove };
    npcsRef.current = npcs;
    bossRef.current = boss;
  }, [onSelectNpc, onSelectBoss, onPlayerMove, npcs, boss]);

  // Three.js persistent scene objects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const zoneRef = useRef<ZoneBuildResult | null>(null);
  const playerRigRef = useRef<CharacterRig | null>(null);
  const petGroupRef = useRef<THREE.Group | null>(null);
  const petFloatsRef = useRef<boolean>(true);
  const npcEntitiesRef = useRef<NpcEntity[]>([]);
  const bossGroupRef = useRef<THREE.Group | null>(null);
  const vfxRef = useRef<SpellVFXManager | null>(null);
  const waypointRef = useRef<THREE.Mesh | null>(null);

  // Player & camera runtime state
  const playerPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 7.5));
  const playerYawRef = useRef<number>(Math.PI);
  const moveTargetRef = useRef<THREE.Vector3 | null>(null);
  const castUntilRef = useRef<number>(0);
  const keysRef = useRef<Set<string>>(new Set());
  const virtualInputRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cameraOrbitRef = useRef<{ yaw: number; pitch: number; distance: number }>({
    yaw: 0,
    pitch: 0.42,
    distance: 10.5,
  });

  // Mobile / Mouse control pad state
  const [padMode, setPadMode] = useState<'dpad' | 'joystick' | 'hidden'>('joystick');
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  // 1. Initialize core WebGL scene, lights, camera, renderer, input & RAF loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 180);
    cameraRef.current = camera;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    let bloomEnabled = !isCoarsePointer;
    let currentDpr = isCoarsePointer ? 1 : Math.min(window.devicePixelRatio, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Anime Post-Processing Bloom Pipeline
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(currentDpr);
    composer.setSize(width, height);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.55,
      0.4,
      0.85
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // Vibrant Anime Lighting (Hemisphere + Warm Key Sun + Cool Rim/Backlight)
    const hemiLight = new THREE.HemisphereLight(0xfef9c3, 0x3b2f63, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sunLight.position.set(16, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 80;
    const d = 26;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    rimLight.position.set(-16, 14, -18);
    scene.add(rimLight);

    // Ground click waypoint ring
    const waypoint = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    waypoint.rotation.x = -Math.PI / 2;
    waypoint.position.y = 0.06;
    waypoint.visible = false;
    scene.add(waypoint);
    waypointRef.current = waypoint;

    // Spell VFX Manager
    const vfx = new SpellVFXManager(scene);
    vfxRef.current = vfx;

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', handleResize);

    // Keyboard controls
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keysRef.current.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Pointer orbit, zoom, click-to-move, raycast NPC/Boss
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pointerNdc = new THREE.Vector2();

    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;
    let activeButton = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      activeButton = e.button;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      dragDistance += Math.hypot(dx, dy);
      prevX = e.clientX;
      prevY = e.clientY;

      if (activeButton === 2 || dragDistance > 6) {
        cameraOrbitRef.current.yaw -= dx * 0.007;
        cameraOrbitRef.current.pitch = Math.max(
          0.16,
          Math.min(1.18, cameraOrbitRef.current.pitch + dy * 0.006)
        );
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      const wasClick = dragDistance <= 6 && activeButton === 0;
      isDragging = false;
      if (!wasClick) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const interactables: THREE.Object3D[] = [];
      for (const npc of npcEntitiesRef.current) {
        interactables.push(npc.hitGroup);
      }
      if (bossGroupRef.current) {
        interactables.push(bossGroupRef.current);
      }

      const hits = raycaster.intersectObjects(interactables, true);
      if (hits.length > 0) {
        const entity = findEntityFromHit(hits[0].object);
        if (entity?.type === 'npc') {
          const found = npcsRef.current.find((n) => n.id === entity.id);
          if (found) {
            callbacksRef.current.onSelectNpc(found);
            return;
          }
        } else if (entity?.type === 'boss' && bossRef.current && bossRef.current.id === entity.id) {
          callbacksRef.current.onSelectBoss(bossRef.current);
          return;
        }
      }

      // Otherwise click on ground to walk
      const hitPoint = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        const r = Math.hypot(hitPoint.x, hitPoint.z);
        if (r > ARENA_RADIUS) {
          hitPoint.x = (hitPoint.x / r) * ARENA_RADIUS;
          hitPoint.z = (hitPoint.z / r) * ARENA_RADIUS;
        }
        hitPoint.y = 0;
        moveTargetRef.current = hitPoint;
        if (waypointRef.current) {
          waypointRef.current.position.set(hitPoint.x, 0.06, hitPoint.z);
          waypointRef.current.visible = true;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraOrbitRef.current.distance = Math.max(
        5,
        Math.min(18, cameraOrbitRef.current.distance + e.deltaY * 0.008)
      );
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('wheel', onWheel, { passive: false });
    canvasEl.addEventListener('contextmenu', onContextMenu);

    // Projection helper for 2D floating labels
    const projVec = new THREE.Vector3();
    const updateLabelPosition = (
      el: HTMLElement | null | undefined,
      worldX: number,
      worldY: number,
      worldZ: number,
      viewW: number,
      viewH: number
    ) => {
      if (!el) return;
      projVec.set(worldX, worldY, worldZ).project(camera);
      if (projVec.z > 1 || projVec.z < -1) {
        el.style.display = 'none';
        return;
      }
      const x = (projVec.x * 0.5 + 0.5) * viewW;
      const y = (-projVec.y * 0.5 + 0.5) * viewH;
      if (x < -80 || x > viewW + 80 || y < -80 || y > viewH + 80) {
        el.style.display = 'none';
        return;
      }
      el.style.display = 'flex';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    let lastTime = performance.now();
    let lastMoveEmit = 0;
    let rafId = 0;
    let perfWindowSec = 0;
    let perfFrames = 0;
    const smoothLookAt = new THREE.Vector3(0, 1.3, 7.5);
    const petTargetPos = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(0.05, rawDt);
      lastTime = now;
      const elapsedSec = now / 1000;

      // Performance safeguard: disable bloom & clamp DPR to 1 if average frame time > 33ms over 2s
      if (bloomEnabled && rawDt > 0 && rawDt < 0.5) {
        perfWindowSec += rawDt;
        perfFrames += 1;
        if (perfWindowSec >= 2.0) {
          const avgFrameTime = perfWindowSec / perfFrames;
          if (avgFrameTime > 0.033) {
            bloomEnabled = false;
            if (currentDpr > 1) {
              currentDpr = 1;
              renderer.setPixelRatio(1);
              composer.setPixelRatio(1);
              handleResize();
            }
          }
          perfWindowSec = 0;
          perfFrames = 0;
        }
      }

      // Movement input (keyboard + virtual joystick/D-pad)
      const keys = keysRef.current;
      let inputX = virtualInputRef.current.x;
      let inputY = virtualInputRef.current.y;
      if (keys.has('w') || keys.has('arrowup')) inputY -= 1;
      if (keys.has('s') || keys.has('arrowdown')) inputY += 1;
      if (keys.has('a') || keys.has('arrowleft')) inputX -= 1;
      if (keys.has('d') || keys.has('arrowright')) inputX += 1;

      const inputLen = Math.hypot(inputX, inputY);
      let isMoving = false;
      const pPos = playerPosRef.current;

      if (inputLen > 0.08) {
        moveTargetRef.current = null;
        if (waypointRef.current) waypointRef.current.visible = false;

        const nx = inputX / Math.max(1, inputLen);
        const ny = inputY / Math.max(1, inputLen);
        const camYaw = cameraOrbitRef.current.yaw;
        const moveX = nx * Math.cos(camYaw) + ny * Math.sin(camYaw);
        const moveZ = -nx * Math.sin(camYaw) + ny * Math.cos(camYaw);

        pPos.x += moveX * PLAYER_SPEED * dt;
        pPos.z += moveZ * PLAYER_SPEED * dt;
        playerYawRef.current = Math.atan2(moveX, moveZ);
        isMoving = true;
      } else if (moveTargetRef.current) {
        const dx = moveTargetRef.current.x - pPos.x;
        const dz = moveTargetRef.current.z - pPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.18) {
          const step = Math.min(dist, PLAYER_SPEED * dt);
          pPos.x += (dx / dist) * step;
          pPos.z += (dz / dist) * step;
          playerYawRef.current = Math.atan2(dx, dz);
          isMoving = true;
        } else {
          moveTargetRef.current = null;
          if (waypointRef.current) waypointRef.current.visible = false;
        }
      }

      // Clamp to playable arena
      const radial = Math.hypot(pPos.x, pPos.z);
      if (radial > ARENA_RADIUS) {
        pPos.x = (pPos.x / radial) * ARENA_RADIUS;
        pPos.z = (pPos.z / radial) * ARENA_RADIUS;
      }

      if (isMoving && now - lastMoveEmit > 160) {
        lastMoveEmit = now;
        callbacksRef.current.onPlayerMove?.([pPos.x, pPos.y, pPos.z]);
      }

      // Animate waypoint pulse
      if (waypointRef.current?.visible) {
        const ws = 1 + Math.sin(elapsedSec * 7) * 0.16;
        waypointRef.current.scale.set(ws, ws, 1);
      }

      // Update player rig
      if (playerRigRef.current) {
        playerRigRef.current.group.position.copy(pPos);
        let yawDiff = playerYawRef.current - playerRigRef.current.group.rotation.y;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        playerRigRef.current.group.rotation.y += yawDiff * 0.2;
        const isCasting = now < castUntilRef.current;
        animateCharacterRig(playerRigRef.current, elapsedSec, isMoving, isCasting);
      }

      // Update pet following slightly behind-left of player
      if (petGroupRef.current) {
        const yaw = playerYawRef.current;
        petTargetPos.set(
          pPos.x - Math.sin(yaw) * 1.35 - Math.cos(yaw) * 0.95,
          0,
          pPos.z - Math.cos(yaw) * 1.35 + Math.sin(yaw) * 0.95
        );
        animatePet(petGroupRef.current, elapsedSec, petTargetPos, petFloatsRef.current);
      }

      // Animate NPCs idle & face slightly toward player when close
      for (let i = 0; i < npcEntitiesRef.current.length; i++) {
        const ent = npcEntitiesRef.current[i];
        animateCharacterRig(ent.rig, elapsedSec + i * 0.9, false, false);
        const dx = pPos.x - ent.hitGroup.position.x;
        const dz = pPos.z - ent.hitGroup.position.z;
        if (dx * dx + dz * dz < 25) {
          const targetAngle = Math.atan2(dx, dz);
          let diff = targetAngle - ent.hitGroup.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ent.hitGroup.rotation.y += diff * 0.05;
        }
      }

      // Animate Boss sigil & subtle menace hover
      if (bossGroupRef.current) {
        const sigil = bossGroupRef.current.userData.sigil as THREE.Mesh | undefined;
        if (sigil) {
          sigil.rotation.z = elapsedSec * 0.85;
        }
        const halo = bossGroupRef.current.userData.halo as THREE.Mesh | undefined;
        if (halo) {
          halo.rotation.z = -elapsedSec * 0.7;
        }
      }

      // Update zone environment & Spell VFX
      zoneRef.current?.update(elapsedSec, dt);
      vfx.update(dt);

      // Update 3rd-person orbit camera
      const orbit = cameraOrbitRef.current;
      const desiredLookAt = new THREE.Vector3(pPos.x, 1.35, pPos.z);
      smoothLookAt.lerp(desiredLookAt, 0.14);
      const horizDist = Math.cos(orbit.pitch) * orbit.distance;
      const camX = smoothLookAt.x + Math.sin(orbit.yaw) * horizDist;
      const camY = smoothLookAt.y + Math.sin(orbit.pitch) * orbit.distance;
      const camZ = smoothLookAt.z + Math.cos(orbit.yaw) * horizDist;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(smoothLookAt);

      // Keep shadow camera centered around player
      sunLight.position.set(pPos.x + 16, 26, pPos.z + 14);
      sunLight.target.position.copy(pPos);
      sunLight.target.updateMatrixWorld();

      if (bloomEnabled) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Update projected 2D floating labels over NPC & Boss heads
      const viewW = container.clientWidth || window.innerWidth;
      const viewH = container.clientHeight || window.innerHeight;
      for (const npc of npcsRef.current) {
        const labelEl = npcLabelMapRef.current.get(npc.id);
        const hScale = npc.appearance.scale ?? 1;
        updateLabelPosition(
          labelEl,
          npc.position[0],
          npc.position[1] + 2.25 * hScale,
          npc.position[2],
          viewW,
          viewH
        );
      }
      if (bossRef.current) {
        const b = bossRef.current;
        updateLabelPosition(
          bossLabelRef.current,
          b.position[0],
          b.position[1] + 3.55,
          b.position[2],
          viewW,
          viewH
        );
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('contextmenu', onContextMenu);

      if (zoneRef.current) {
        scene.remove(zoneRef.current.group);
        zoneRef.current.dispose();
        zoneRef.current = null;
      }
      if (playerRigRef.current) {
        scene.remove(playerRigRef.current.group);
        disposeObject3D(playerRigRef.current.group);
        playerRigRef.current = null;
      }
      if (petGroupRef.current) {
        scene.remove(petGroupRef.current);
        disposeObject3D(petGroupRef.current);
        petGroupRef.current = null;
      }
      for (const ent of npcEntitiesRef.current) {
        scene.remove(ent.hitGroup);
        disposeObject3D(ent.hitGroup);
      }
      npcEntitiesRef.current = [];
      if (bossGroupRef.current) {
        scene.remove(bossGroupRef.current);
        disposeObject3D(bossGroupRef.current);
        bossGroupRef.current = null;
      }
      if (waypointRef.current) {
        scene.remove(waypointRef.current);
        disposeObject3D(waypointRef.current);
        waypointRef.current = null;
      }

      vfx.dispose();
      vfxRef.current = null;
      composer.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  // 2. Rebuild only zone environment when currentArc changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (zoneRef.current) {
      scene.remove(zoneRef.current.group);
      zoneRef.current.dispose();
      zoneRef.current = null;
    }

    const built = buildZoneEnvironment(currentArc);
    zoneRef.current = built;
    scene.add(built.group);
    scene.background = new THREE.Color(built.skyColor);
    scene.fog = new THREE.FogExp2(built.fogColor, built.fogDensity);

    // Reset player to arc entrance facing center
    playerPosRef.current.set(0, 0, 7.5);
    playerYawRef.current = Math.PI;
    moveTargetRef.current = null;
    if (waypointRef.current) waypointRef.current.visible = false;
  }, [currentArc]);

  // 3. Rebuild only player mesh when playerAppearance or playerWeapon changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (playerRigRef.current) {
      scene.remove(playerRigRef.current.group);
      disposeObject3D(playerRigRef.current.group);
      playerRigRef.current = null;
    }

    const rig = buildCharacterMesh(playerAppearance, playerWeapon);
    rig.group.position.copy(playerPosRef.current);
    rig.group.rotation.y = playerYawRef.current;
    scene.add(rig.group);
    playerRigRef.current = rig;
  }, [playerAppearance, playerWeapon]);

  // 4. Rebuild pet mesh when petAppearance changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (petGroupRef.current) {
      scene.remove(petGroupRef.current);
      disposeObject3D(petGroupRef.current);
      petGroupRef.current = null;
    }

    if (petAppearance) {
      const petMesh = buildPetMesh(petAppearance);
      petMesh.position.set(
        playerPosRef.current.x - 1.2,
        0,
        playerPosRef.current.z + 1.2
      );
      scene.add(petMesh);
      petGroupRef.current = petMesh;
      petFloatsRef.current = petAppearance.floats;
    }
  }, [petAppearance]);

  // 5. Rebuild NPC meshes when npcs array changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    for (const ent of npcEntitiesRef.current) {
      scene.remove(ent.hitGroup);
      disposeObject3D(ent.hitGroup);
    }
    npcEntitiesRef.current = [];

    for (const npc of npcs) {
      const hitGroup = new THREE.Group();
      hitGroup.position.set(npc.position[0], npc.position[1], npc.position[2]);
      hitGroup.userData = { entityType: 'npc', entityId: npc.id };

      const rig = buildCharacterMesh(npc.appearance);
      hitGroup.add(rig.group);

      // Subtle glowing base ring to indicate interactive NPC
      const indicator = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.76, 24),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        })
      );
      indicator.rotation.x = -Math.PI / 2;
      indicator.position.y = 0.04;
      hitGroup.add(indicator);

      scene.add(hitGroup);
      npcEntitiesRef.current.push({ data: npc, rig, hitGroup });
    }
  }, [npcs]);

  // 6. Rebuild Boss mesh when boss or defeated status changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (bossGroupRef.current) {
      scene.remove(bossGroupRef.current);
      disposeObject3D(bossGroupRef.current);
      bossGroupRef.current = null;
    }

    if (boss) {
      const mesh = buildBossMesh(boss.archetype, boss.colorHex);
      mesh.position.set(boss.position[0], boss.position[1], boss.position[2]);
      mesh.userData = { ...mesh.userData, entityType: 'boss', entityId: boss.id };

      const isDefeated = defeatedBossIds.includes(boss.id);
      if (isDefeated) {
        mesh.scale.multiplyScalar(0.85);
      }
      scene.add(mesh);
      bossGroupRef.current = mesh;
    }
  }, [boss, defeatedBossIds]);

  // 7. Trigger 3D spell VFX when spellEvent changes
  useEffect(() => {
    if (!spellEvent || !vfxRef.current) return;
    const origin = playerPosRef.current.clone();
    const target = spellEvent.targetPosition
      ? new THREE.Vector3(
          spellEvent.targetPosition[0],
          spellEvent.targetPosition[1],
          spellEvent.targetPosition[2]
        )
      : bossGroupRef.current
        ? bossGroupRef.current.position.clone()
        : origin.clone().add(new THREE.Vector3(0, 0, -6));

    vfxRef.current.triggerSpell(spellEvent.type, origin, target);
    castUntilRef.current = performance.now() + 850;
  }, [spellEvent]);

  // Virtual Joystick handlers
  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joystickOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      pointerId: e.pointerId,
    };
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = joystickOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const maxRadius = 32;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnobOffset({ x: kx, y: ky });
    virtualInputRef.current = {
      x: kx / maxRadius,
      y: ky / maxRadius,
    };
  };

  const handleJoystickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joystickOriginRef.current || joystickOriginRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    joystickOriginRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    virtualInputRef.current = { x: 0, y: 0 };
  };

  const setDpadDir = (x: number, y: number) => {
    virtualInputRef.current = { x, y };
  };

  const isBossDefeated = boss ? defeatedBossIds.includes(boss.id) : false;

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-950">
      {/* Three.js WebGL Mount */}
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating 2D Projected Labels over NPCs & Boss */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {npcs.map((npc) => (
          <button
            key={npc.id}
            type="button"
            ref={(el) => {
              if (el) npcLabelMapRef.current.set(npc.id, el);
              else npcLabelMapRef.current.delete(npc.id);
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectNpc(npc);
            }}
            style={{ display: 'none', left: 0, top: 0 }}
            className="pointer-events-auto absolute flex-col items-center gap-0.5 group focus:outline-none"
          >
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/40 animate-bounce">
              !
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-amber-300/40 text-center shadow-lg group-hover:border-amber-300 transition-colors">
              <span className="block text-xs font-bold text-amber-200 leading-tight whitespace-nowrap">
                {npc.name}
              </span>
              <span className="block text-[10px] text-slate-300 leading-tight whitespace-nowrap">
                {npc.titleVn}
              </span>
            </span>
          </button>
        ))}

        {boss && (
          <button
            type="button"
            ref={bossLabelRef}
            onClick={(e) => {
              e.stopPropagation();
              onSelectBoss(boss);
            }}
            style={{ display: 'none', left: 0, top: 0 }}
            className="pointer-events-auto absolute flex-col items-center gap-0.5 group focus:outline-none"
          >
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] shadow-lg whitespace-nowrap ${
                isBossDefeated
                  ? 'bg-emerald-500/90 text-slate-950 border border-emerald-200/60'
                  : 'bg-rose-600/95 text-white border border-rose-300/60 animate-pulse'
              }`}
            >
              {isBossDefeated
                ? `✓ Đã hạ • Band ${boss.bandTarget.toFixed(1)}`
                : `⚔️ Band ${boss.bandTarget.toFixed(1)}`}
            </span>
            <span className="px-3 py-1 rounded-lg bg-slate-950/85 backdrop-blur-md border border-rose-400/50 text-center shadow-xl group-hover:border-rose-300 transition-colors">
              <span className="block text-xs font-extrabold text-rose-200 leading-tight whitespace-nowrap">
                {boss.name}
              </span>
              <span className="block text-[10px] text-slate-300 leading-tight whitespace-nowrap">
                {boss.titleVn}
              </span>
            </span>
          </button>
        )}
      </div>

      {/* Bottom-left Touch / Mouse Movement Controls + Mode Toggle */}
      <div
        className="absolute bottom-4 left-4 z-20 flex flex-col items-start gap-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setPadMode((prev) =>
                prev === 'joystick' ? 'dpad' : prev === 'dpad' ? 'hidden' : 'joystick'
              )
            }
            className="px-2.5 py-1 rounded-full bg-slate-900/80 hover:bg-slate-800/90 text-[11px] font-semibold text-slate-200 border border-slate-600/60 backdrop-blur-md shadow-md transition"
            title="Chuyển đổi điều khiển di chuyển"
          >
            {padMode === 'joystick'
              ? '🕹️ Joystick'
              : padMode === 'dpad'
                ? '✚ D-Pad'
                : '🎮 Hiện điều khiển'}
          </button>
        </div>

        {padMode === 'joystick' && (
          <div
            onPointerDown={handleJoystickDown}
            onPointerMove={handleJoystickMove}
            onPointerUp={handleJoystickUp}
            onPointerCancel={handleJoystickUp}
            className="relative w-24 h-24 rounded-full bg-slate-900/55 border border-sky-300/35 backdrop-blur-md shadow-xl touch-none flex items-center justify-center cursor-pointer"
          >
            <div className="w-14 h-14 rounded-full border border-white/10 pointer-events-none" />
            <div
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
              className="absolute w-10 h-10 rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 border-2 border-white/80 shadow-lg pointer-events-none"
            />
          </div>
        )}

        {padMode === 'dpad' && (
          <div className="grid grid-cols-3 gap-1 w-28 h-28 p-1.5 rounded-2xl bg-slate-900/65 border border-slate-600/50 backdrop-blur-md shadow-xl touch-none">
            <div />
            <button
              type="button"
              onPointerDown={() => setDpadDir(0, -1)}
              onPointerUp={() => setDpadDir(0, 0)}
              onPointerLeave={() => setDpadDir(0, 0)}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white text-xs font-bold flex items-center justify-center"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDpadDir(-1, 0)}
              onPointerUp={() => setDpadDir(0, 0)}
              onPointerLeave={() => setDpadDir(0, 0)}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white text-xs font-bold flex items-center justify-center"
            >
              ◀
            </button>
            <div className="rounded-lg bg-slate-950/60 border border-slate-700/50" />
            <button
              type="button"
              onPointerDown={() => setDpadDir(1, 0)}
              onPointerUp={() => setDpadDir(0, 0)}
              onPointerLeave={() => setDpadDir(0, 0)}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white text-xs font-bold flex items-center justify-center"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDpadDir(0, 1)}
              onPointerUp={() => setDpadDir(0, 0)}
              onPointerLeave={() => setDpadDir(0, 0)}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white text-xs font-bold flex items-center justify-center"
            >
              ▼
            </button>
            <div />
          </div>
        )}
      </div>
    </div>
  );
};

export default GameCanvas3D;
