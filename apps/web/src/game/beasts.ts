import * as THREE from "three";
import { BEAST_SPOTS, ISLAND_SURFACE_Y, beastSpotById, type CombatEvent } from "@van-hai/shared";

/** Ảnh chụp một yêu thú từ state server (TASK-016). */
export interface BeastSnapshot {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  aggro: boolean;
}

interface BeastEntry {
  group: THREE.Group;
  body: THREE.Group;
  label: THREE.Sprite;
  labelKey: string;
  redrawLabel: (name: string, hp: number, maxHp: number, aggro: boolean) => void;
  eyeMaterial: THREE.MeshStandardMaterial;
  legs: THREE.Mesh[];
  tail: THREE.Mesh;
  target: BeastSnapshot;
  flashT: number;
  lungeT: number;
  deathT: number;
}

interface DamageNumber {
  sprite: THREE.Sprite;
  redraw: (text: string, color: string) => void;
  life: number;
  active: boolean;
}

function makeBeastLabel(): {
  sprite: THREE.Sprite;
  redraw: (name: string, hp: number, maxHp: number, aggro: boolean) => void;
  dispose: () => void;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  const redraw = (name: string, hp: number, maxHp: number, aggro: boolean) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = aggro ? "rgba(60,12,16,0.72)" : "rgba(10,24,32,0.55)";
    ctx.beginPath();
    ctx.roundRect(86, 10, 340, 118, 24);
    ctx.fill();
    ctx.fillStyle = aggro ? "#fca5a5" : "rgba(255,255,255,0.96)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 42px sans-serif";
    ctx.fillText(name, 256, 48);
    // Thanh máu dưới tên.
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.roundRect(126, 82, 260, 26, 13);
    ctx.fill();
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    if (ratio > 0) {
      ctx.fillStyle = ratio > 0.35 ? "#dc2626" : "#7f1d1d";
      ctx.beginPath();
      ctx.roundRect(126, 82, Math.max(26, 260 * ratio), 26, 13);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(`${Math.ceil(hp)}/${maxHp}`, 256, 96);
    texture.needsUpdate = true;
  };
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.6, 1.15, 1);
  return { sprite, redraw, dispose: () => { texture.dispose(); material.dispose(); } };
}

function makeDamageNumber(): DamageNumber & { dispose: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  const redraw = (text: string, color: string) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "bold 64px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(20,16,10,0.85)";
    ctx.strokeText(text, 128, 64);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 64);
    texture.needsUpdate = true;
  };
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.9, 0.95, 1);
  sprite.visible = false;
  return {
    sprite,
    redraw,
    life: 0,
    active: false,
    dispose: () => { texture.dispose(); material.dispose(); },
  };
}

/**
 * Yêu thú placeholder quanh Thanh Khê Đảo (TASK-016): thân thú bốn chân
 * dựng primitive, nhãn tên + thanh máu, số sát thương nổi.
 * Vị trí/máu do server quyết định, client nội suy cho mượt.
 */
export class Beasts {
  private entries = new Map<string, BeastEntry>();
  private disposables: { dispose: () => void }[] = [];
  private numbers: (DamageNumber & { dispose: () => void })[] = [];

  constructor(private scene: THREE.Scene) {
    for (let i = 0; i < 12; i += 1) {
      const number = makeDamageNumber();
      this.scene.add(number.sprite);
      this.numbers.push(number);
    }
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private buildBeast(snap: BeastSnapshot): BeastEntry {
    const spot = beastSpotById(snap.id);
    const color = spot?.color ?? 0x5b7a99;
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const fur = this.track(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    const dark = this.track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }));

    const furLight = this.track(new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.95,
    }));
    const torso = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.62, 20, 16)), fur);
    torso.scale.set(0.85, 0.8, 1.5);
    torso.position.y = 0.82;
    torso.castShadow = true;
    body.add(torso);
    const chest = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.5, 16, 12)), furLight);
    chest.scale.set(0.82, 0.85, 1);
    chest.position.set(0, 0.78, -0.55);
    body.add(chest);
    // Bờm lông quanh cổ.
    const mane = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.62, 0.85, 12)), dark);
    mane.rotation.x = -Math.PI / 2.3;
    mane.position.set(0, 1.02, -0.62);
    body.add(mane);
    const head = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.4, 20, 16)), fur);
    head.scale.set(0.9, 0.92, 1.05);
    head.position.set(0, 1.12, -1.0);
    head.castShadow = true;
    body.add(head);
    const snout = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.21, 0.62, 10)), furLight);
    snout.rotation.x = -Math.PI / 2;
    snout.position.set(0, 1.0, -1.48);
    body.add(snout);
    const nose = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.085, 10, 8)), dark);
    nose.position.set(0, 1.04, -1.76);
    body.add(nose);
    for (const dx of [-0.21, 0.21]) {
      const ear = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.14, 0.48, 8)), fur);
      ear.position.set(dx, 1.56, -0.88);
      ear.rotation.z = dx < 0 ? 0.18 : -0.18;
      body.add(ear);
      const earInner = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.07, 0.3, 6)),
        this.track(new THREE.MeshStandardMaterial({ color: 0xd98a94, roughness: 0.8 })));
      earInner.position.set(dx, 1.52, -0.97);
      body.add(earInner);
    }
    // Sừng nhỏ phát sáng giữa trán — dấu hiệu yêu thú.
    const horn = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.07, 0.34, 8)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.5 })));
    horn.rotation.x = -0.5;
    horn.position.set(0, 1.52, -1.12);
    body.add(horn);
    const eyeMaterial = this.track(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xdc2626, emissiveIntensity: 0.7 }),
    );
    for (const dx of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.055, 8, 8)), eyeMaterial);
      eye.position.set(dx, 1.2, -1.34);
      body.add(eye);
    }
    const legs: THREE.Mesh[] = [];
    for (const [dx, dz] of [[-0.32, -0.55], [0.32, -0.55], [-0.32, 0.6], [0.32, 0.6]] as const) {
      const leg = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.13, 0.09, 0.78, 8)), fur);
      leg.position.set(dx, 0.4, dz);
      leg.castShadow = true;
      body.add(leg);
      legs.push(leg);
      const paw = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.13, 10, 8)), dark);
      paw.scale.set(1, 0.55, 1.35);
      paw.position.set(dx, 0.07, dz - 0.06);
      body.add(paw);
    }
    const tail = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.2, 1.15, 10)), furLight);
    tail.rotation.x = Math.PI / 2.5;
    tail.position.set(0, 1.0, 1.2);
    body.add(tail);
    // Vòng đỏ dưới chân để nhận ra yêu thú từ xa.
    const ring = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(1.05, 0.05, 8, 36)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.9 })),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.07;
    group.add(ring);

    const label = makeBeastLabel();
    label.redraw(snap.name, snap.hp, snap.maxHp, snap.aggro);
    label.sprite.position.y = 2.45;
    group.add(label.sprite);
    this.disposables.push(label);
    group.position.set(snap.x, ISLAND_SURFACE_Y, snap.z);
    this.scene.add(group);
    return {
      group,
      body,
      label: label.sprite,
      labelKey: `${snap.hp}|${snap.aggro}|${snap.alive}`,
      redrawLabel: label.redraw,
      eyeMaterial,
      legs,
      tail,
      target: snap,
      flashT: 0,
      lungeT: 0,
      deathT: snap.alive ? 0 : 1,
    };
  }

  sync(snapshots: BeastSnapshot[]): void {
    for (const snap of snapshots) {
      let entry = this.entries.get(snap.id);
      if (!entry) {
        entry = this.buildBeast(snap);
        this.entries.set(snap.id, entry);
      }
      entry.target = snap;
      const key = `${Math.ceil(snap.hp)}|${snap.aggro}|${snap.alive}`;
      if (key !== entry.labelKey) {
        entry.labelKey = key;
        entry.redrawLabel(snap.name, snap.hp, snap.maxHp, snap.aggro);
      }
      entry.eyeMaterial.emissiveIntensity = snap.aggro ? 2.2 : 0.7;
    }
  }

  /** Yêu thú sống gần nhất trong tầm chọn mục tiêu, để phím đánh thường nhắm. */
  nearestAlive(x: number, z: number, maxDistance: number): BeastSnapshot | null {
    let best: BeastSnapshot | null = null;
    let bestDist = maxDistance;
    for (const entry of this.entries.values()) {
      if (!entry.target.alive) continue;
      const dist = Math.hypot(entry.target.x - x, entry.target.z - z);
      if (dist <= bestDist) {
        bestDist = dist;
        best = entry.target;
      }
    }
    return best;
  }

  /** Số sát thương nổi + chớp thân/lung khi có sự kiện combat từ server. */
  onCombatEvent(event: CombatEvent, ownSessionId: string | null): void {
    if (event.damage > 0) {
      const number = this.numbers.find((n) => !n.active) ?? this.numbers[0]!;
      const mine = event.sessionId !== undefined && event.sessionId === ownSessionId;
      const onPlayer = event.kind === "player_hit" || event.kind === "player_died";
      number.redraw(
        `-${event.damage}`,
        onPlayer ? (mine ? "#dc2626" : "#f97316") : "#b45309",
      );
      number.sprite.position.set(event.x, ISLAND_SURFACE_Y + 2.6, event.z);
      number.sprite.visible = true;
      (number.sprite.material as THREE.SpriteMaterial).opacity = 1;
      number.life = 0;
      number.active = true;
    }
    if (event.beastId) {
      const entry = this.entries.get(event.beastId);
      if (entry) {
        if (event.kind === "beast_hit" || event.kind === "beast_killed") entry.flashT = 1;
        if (event.kind === "player_hit" || event.kind === "player_died") entry.lungeT = 1;
      }
    }
  }

  update(dt: number, elapsed: number): void {
    for (const entry of this.entries.values()) {
      const target = entry.target;
      const k = Math.min(1, dt * 10);
      entry.group.position.x += (target.x - entry.group.position.x) * k;
      entry.group.position.z += (target.z - entry.group.position.z) * k;
      entry.group.position.y = ISLAND_SURFACE_Y;
      const desiredYaw = -target.yaw;
      let delta = desiredYaw - entry.group.rotation.y;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      entry.group.rotation.y += delta * k;
      // Nhịp thở/đi: thân nhấp nhô nhẹ; chết thì ngã nghiêng mờ dần.
      entry.deathT = target.alive
        ? Math.max(0, entry.deathT - dt * 2)
        : Math.min(1, entry.deathT + dt * 1.6);
      entry.body.rotation.z = entry.deathT * (Math.PI / 2.2);
      entry.body.position.y = target.alive
        ? Math.abs(Math.sin(elapsed * (target.aggro ? 9 : 4))) * 0.06
        : 0;
      entry.label.visible = target.alive;
      entry.group.visible = entry.deathT < 1 || target.alive;
      entry.flashT = Math.max(0, entry.flashT - dt * 5);
      entry.lungeT = Math.max(0, entry.lungeT - dt * 4);
      const flash = entry.flashT > 0 ? 1 + entry.flashT * 0.12 : 1;
      entry.body.scale.setScalar(flash);
      entry.body.position.z = entry.lungeT > 0 ? -Math.sin(entry.lungeT * Math.PI) * 0.45 : 0;
      const gait = target.alive ? (target.aggro ? 11 : 5.5) : 0;
      entry.legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(elapsed * gait + (i % 2 === 0 ? 0 : Math.PI) + (i > 1 ? 0.6 : 0)) * (target.aggro ? 0.5 : 0.28);
      });
      entry.tail.rotation.z = Math.sin(elapsed * (target.aggro ? 7 : 3.2)) * 0.32;
    }
    for (const number of this.numbers) {
      if (!number.active) continue;
      number.life += dt;
      number.sprite.position.y += dt * 1.1;
      (number.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - number.life / 1.1);
      if (number.life >= 1.1) {
        number.active = false;
        number.sprite.visible = false;
      }
    }
  }

  dispose(): void {
    for (const entry of this.entries.values()) this.scene.remove(entry.group);
    for (const number of this.numbers) {
      this.scene.remove(number.sprite);
      number.dispose();
    }
    this.disposables.forEach((item) => item.dispose());
    this.entries.clear();
  }
}

/** Điểm yêu thú cố định để QA/debug đặt vị trí, không phụ thuộc state. */
export const DEBUG_BEAST = BEAST_SPOTS[0];
