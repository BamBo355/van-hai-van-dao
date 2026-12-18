import * as THREE from "three";
import { interpolatePresence, type PresenceSample, type PresenceUpdate } from "@van-hai/shared";
import { createPlayer, type PlayerRig } from "./player";

/** Ảnh chụp một người chơi khác từ state server, kèm thời điểm nhận. */
export interface RemotePlayerSnapshot extends PresenceUpdate {
  sessionId: string;
  name: string;
  at: number;
}

interface RemoteEntry {
  rig: PlayerRig;
  label: THREE.Sprite;
  prev: PresenceSample;
  next: PresenceSample;
  walking: boolean;
}

/** Màu áo/khăn cho người chơi khác, xoay vòng theo sessionId để dễ phân biệt. */
const PALETTE = [
  { robe: 0x7a4a8f, scarf: 0xf2c14e },
  { robe: 0x2e7d5b, scarf: 0xf2f2f2 },
  { robe: 0xa8542e, scarf: 0x3d7ea6 },
  { robe: 0x555f7a, scarf: 0xc94f4f },
];

function paletteFor(sessionId: string) {
  let hash = 0;
  for (let i = 0; i < sessionId.length; i += 1) hash = (hash * 31 + sessionId.charCodeAt(i)) % 997;
  return PALETTE[hash % PALETTE.length]!;
}

function makeNameLabel(text: string): { sprite: THREE.Sprite; dispose: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.roundRect(56, 24, 400, 80, 24);
  ctx.fill();
  ctx.fillStyle = "#134e4a";
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.4, 1.1, 1);
  return {
    sprite,
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

/**
 * Nhân vật người chơi khác trong zone (TASK-010).
 * Nhận snapshot từ state server, nội suy trễ một nhịp gửi cho mượt ở 12 Hz.
 */
export class RemotePlayers {
  private entries = new Map<string, RemoteEntry>();
  private disposers = new Map<string, () => void>();

  constructor(private scene: THREE.Scene) {}

  /** Đồng bộ danh sách người chơi khác; người rời phòng bị gỡ sạch. */
  sync(snapshots: RemotePlayerSnapshot[]): void {
    const seen = new Set<string>();
    for (const snap of snapshots) {
      seen.add(snap.sessionId);
      const sample: PresenceSample = { ...snap };
      const existing = this.entries.get(snap.sessionId);
      if (existing) {
        existing.prev = existing.next;
        existing.next = sample;
      } else {
        const rig = createPlayer(this.scene, paletteFor(snap.sessionId));
        const label = makeNameLabel(snap.name);
        this.scene.add(label.sprite);
        this.disposers.set(snap.sessionId, label.dispose);
        this.entries.set(snap.sessionId, { rig, label: label.sprite, prev: sample, next: sample, walking: false });
      }
    }
    for (const [sessionId, entry] of this.entries) {
      if (seen.has(sessionId)) continue;
      entry.rig.dispose();
      this.scene.remove(entry.label);
      this.disposers.get(sessionId)?.();
      this.disposers.delete(sessionId);
      this.entries.delete(sessionId);
    }
  }

  /** Cập nhật vị trí nội suy mỗi frame; renderAt là Date.now() hiện tại. */
  update(now: number): void {
    const renderAt = now - 100;
    for (const entry of this.entries.values()) {
      const pose = interpolatePresence(entry.prev, entry.next, renderAt);
      entry.rig.group.position.set(pose.x, pose.y, pose.z);
      entry.rig.group.rotation.y = -pose.yaw;
      entry.rig.group.rotation.x = -pose.pitch;
      entry.rig.group.rotation.z = pose.bank;
      const walking = pose.mode === "walking";
      if (walking !== entry.walking) {
        entry.walking = walking;
        entry.rig.setWalking(walking);
      }
      (entry.rig.trail.material as THREE.PointsMaterial).opacity = walking ? 0 : 0.45;
      entry.label.position.set(pose.x, pose.y + 3.1, pose.z);
    }
  }

  get count(): number {
    return this.entries.size;
  }

  dispose(): void {
    this.sync([]);
  }
}
