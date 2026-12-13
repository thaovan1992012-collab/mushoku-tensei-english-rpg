import * as THREE from 'three';
import type { SpellType } from '../types/game';
import { disposeObject3D } from './CharacterBuilder3D';

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  gravity: number;
}

interface ActiveSpellEffect {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  circleMesh?: THREE.Mesh;
  projectile?: THREE.Mesh;
  startPos?: THREE.Vector3;
  endPos?: THREE.Vector3;
  impacted?: boolean;
  onImpact?: () => void;
  rings: { mesh: THREE.Mesh; maxScale: number }[];
  particles: ActiveParticle[];
  spinTargets: THREE.Object3D[];
}

function createMagicCircleTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 12;

    // Outer double rings
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 210, 0, Math.PI * 2);
    ctx.stroke();

    // Inner rune ring
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 145, 0, Math.PI * 2);
    ctx.stroke();

    // Overlapping Mushoku hexagram triangles
    const drawPolygon = (sides: number, radius: number, rotOffset: number) => {
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2 + rotOffset;
        const x = cx + Math.cos(a) * radius;
        const y = cy + Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    ctx.lineWidth = 4;
    drawPolygon(3, 208, -Math.PI / 2);
    drawPolygon(3, 208, Math.PI / 2);
    drawPolygon(6, 142, 0);

    // Radial rune ticks between outer rings
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 212, cy + Math.sin(a) * 212);
      ctx.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
      ctx.stroke();
    }

    // Center sigil core
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.userData = { shared: true };
  return tex;
}

const SPELL_COLORS: Record<SpellType, number> = {
  water_ball: 0x38bdf8,
  stone_cannon: 0xf59e0b,
  cumulonimbus: 0x60a5fa,
  quagmire: 0xd97706,
  sword_of_light: 0xfef08a,
  heal_aura: 0x34d399,
  boss_hit: 0xef4444,
};

export class SpellVFXManager {
  private scene: THREE.Scene;
  private activeEffects: ActiveSpellEffect[] = [];
  private circleTexture: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.circleTexture = createMagicCircleTexture();
  }

  private spawnMagicCircle(
    group: THREE.Group,
    pos: THREE.Vector3,
    color: number,
    radius = 2.1
  ): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.circleTexture,
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.08, pos.z);
    group.add(mesh);
    return mesh;
  }

  private spawnBurstParticles(
    effect: ActiveSpellEffect,
    center: THREE.Vector3,
    color: number,
    count: number,
    speed: number,
    gravity: number,
    size = 0.14
  ): void {
    const geo = new THREE.SphereGeometry(size, 6, 6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(center);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.65;
      const spd = speed * (0.5 + Math.random() * 0.7);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 1.5,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      effect.group.add(m);
      effect.particles.push({ mesh: m, vel, gravity });
    }
  }

  private spawnShockwaveRing(
    effect: ActiveSpellEffect,
    center: THREE.Vector3,
    color: number,
    maxScale: number
  ): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.75, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(center.x, 0.12, center.z);
    effect.group.add(ring);
    effect.rings.push({ mesh: ring, maxScale });
  }

  public triggerSpell(type: SpellType, origin: THREE.Vector3, target?: THREE.Vector3): void {
    const color = SPELL_COLORS[type];
    const dest = target ? target.clone() : origin.clone().add(new THREE.Vector3(0, 0, -5));
    const group = new THREE.Group();
    this.scene.add(group);

    const effect: ActiveSpellEffect = {
      group,
      elapsed: 0,
      duration: 1.45,
      rings: [],
      particles: [],
      spinTargets: [],
    };

    const casterCirclePos = type === 'quagmire' || type === 'cumulonimbus' ? dest : origin;
    effect.circleMesh = this.spawnMagicCircle(group, casterCirclePos, color, type === 'cumulonimbus' ? 3.1 : 2.1);

    if (type === 'water_ball') {
      const start = origin.clone().add(new THREE.Vector3(0, 1.35, 0));
      const end = dest.clone().add(new THREE.Vector3(0, 1.1, 0));
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 16, 16),
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 1.8,
          transparent: true,
          opacity: 0.9,
        })
      );
      ball.position.copy(start);
      group.add(ball);
      effect.projectile = ball;
      effect.startPos = start;
      effect.endPos = end;
      effect.duration = 1.25;
      effect.onImpact = () => {
        ball.visible = false;
        this.spawnBurstParticles(effect, end, 0x38bdf8, 22, 5.5, 11, 0.13);
        this.spawnShockwaveRing(effect, dest, 0x7dd3fc, 4.2);
      };
    } else if (type === 'stone_cannon') {
      const start = origin.clone().add(new THREE.Vector3(0, 1.4, 0));
      const end = dest.clone().add(new THREE.Vector3(0, 1.1, 0));
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({
          color: 0x92400e,
          emissive: 0xd97706,
          emissiveIntensity: 0.75,
          flatShading: true,
        })
      );
      rock.position.copy(start);
      group.add(rock);
      effect.projectile = rock;
      effect.spinTargets.push(rock);
      effect.startPos = start;
      effect.endPos = end;
      effect.duration = 1.2;
      effect.onImpact = () => {
        rock.visible = false;
        this.spawnBurstParticles(effect, end, 0xfbbf24, 20, 6.2, 14, 0.16);
        this.spawnShockwaveRing(effect, dest, 0xf59e0b, 4.6);
      };
    } else if (type === 'cumulonimbus') {
      effect.duration = 1.85;
      // Dark storm cloud cluster overhead
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x1e293b,
        transparent: true,
        opacity: 0.92,
      });
      const cloudGroup = new THREE.Group();
      cloudGroup.position.set(dest.x, 8.2, dest.z);
      for (let i = 0; i < 5; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 + (i % 2) * 0.4, 10, 10), cloudMat);
        puff.position.set((i - 2) * 0.95, (i % 2) * 0.35, Math.sin(i) * 0.6);
        cloudGroup.add(puff);
      }
      group.add(cloudGroup);

      // Jagged lightning bolt from cloud to target
      const boltMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      let prev = new THREE.Vector3(dest.x, 7.8, dest.z);
      for (let seg = 1; seg <= 6; seg++) {
        const t = seg / 6;
        const next = new THREE.Vector3(
          dest.x + (seg < 6 ? (Math.random() - 0.5) * 1.1 : 0),
          7.8 * (1 - t) + 0.1,
          dest.z + (seg < 6 ? (Math.random() - 0.5) * 1.1 : 0)
        );
        const dir = new THREE.Vector3().subVectors(next, prev);
        const len = dir.length();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 6), boltMat);
        cyl.position.copy(prev).addScaledVector(dir, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group.add(cyl);
        prev = next;
      }
      this.spawnShockwaveRing(effect, dest, 0x93c5fd, 5.5);
      this.spawnBurstParticles(effect, dest.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xfef08a, 24, 6.5, 10, 0.14);
    } else if (type === 'quagmire') {
      effect.duration = 2.0;
      const puddle = new THREE.Mesh(
        new THREE.CircleGeometry(2.8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x78350f,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        })
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(dest.x, 0.06, dest.z);
      group.add(puddle);
      this.spawnShockwaveRing(effect, dest, 0xf59e0b, 4.4);
      this.spawnBurstParticles(effect, dest.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xd97706, 18, 3.2, 7, 0.16);
    } else if (type === 'sword_of_light') {
      effect.duration = 1.15;
      const start = origin.clone().add(new THREE.Vector3(0, 1.35, 0));
      const end = dest.clone().add(new THREE.Vector3(0, 1.25, 0));
      const slash = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.14, 8, 20, Math.PI * 0.85),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        })
      );
      slash.position.copy(start);
      slash.lookAt(end);
      slash.rotateZ(-Math.PI * 0.42);
      group.add(slash);
      effect.projectile = slash;
      effect.startPos = start;
      effect.endPos = end;
      effect.onImpact = () => {
        this.spawnBurstParticles(effect, end, 0xfef9c3, 24, 7.5, 6, 0.14);
        this.spawnShockwaveRing(effect, dest, 0xfde047, 5.0);
      };
    } else if (type === 'heal_aura') {
      effect.duration = 1.65;
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(origin.x, 0.4, origin.z);
      group.add(halo);
      effect.spinTargets.push(halo);
      this.spawnBurstParticles(effect, origin.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x6ee7b7, 24, 2.8, -2.5, 0.12);
    } else {
      // 'boss_hit'
      effect.duration = 1.1;
      const center = (target ?? origin).clone();
      this.spawnShockwaveRing(effect, center, 0xef4444, 5.2);
      this.spawnBurstParticles(effect, center.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xf87171, 22, 6.8, 12, 0.16);
    }

    this.activeEffects.push(effect);
  }

  public update(dt: number): void {
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.elapsed += dt;
      const progress = Math.min(1, fx.elapsed / fx.duration);

      if (fx.circleMesh) {
        fx.circleMesh.rotation.z += dt * 2.4;
        const scale = Math.min(1.15, progress * 3.5);
        fx.circleMesh.scale.setScalar(scale);
        const mat = fx.circleMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = progress > 0.7 ? (1 - progress) / 0.3 : 0.92;
      }

      if (fx.projectile && fx.startPos && fx.endPos) {
        const flyT = Math.min(1, progress / 0.42);
        fx.projectile.position.lerpVectors(fx.startPos, fx.endPos, flyT);
        if (flyT >= 1 && !fx.impacted) {
          fx.impacted = true;
          fx.onImpact?.();
        }
      }

      for (const sp of fx.spinTargets) {
        sp.rotation.x += dt * 7;
        sp.rotation.y += dt * 5;
        if (sp.position.y < 2.2) {
          sp.position.y += dt * 1.1;
        }
      }

      for (const r of fx.rings) {
        const s = 1 + progress * r.maxScale;
        r.mesh.scale.set(s, s, 1);
        const mat = r.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 1 - progress);
      }

      for (const p of fx.particles) {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vel.y *= -0.35;
        }
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 1 - progress);
      }

      if (progress >= 1) {
        this.scene.remove(fx.group);
        disposeObject3D(fx.group);
        this.activeEffects.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const fx of this.activeEffects) {
      this.scene.remove(fx.group);
      disposeObject3D(fx.group);
    }
    this.activeEffects = [];
    this.circleTexture.dispose();
  }
}
