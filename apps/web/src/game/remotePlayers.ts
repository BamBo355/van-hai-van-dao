import * as THREE from "three";
import {
  interpolatePresence,
  realmLabelForStage,
  robeColorById,
  type PresenceSample,
  type PresenceUpdate,
} from "@van-hai/shared";
import { createPlayer, type PlayerRig } from "./player";

/** Ảnh chụp một người chơi khác từ state server, kèm thời điểm nhận. */
export interface RemotePlayerSnapshot extends PresenceUpdate {
  sessionId: string;
  name: string;
  robeColor: string;
  /** Cảnh giới thật từ server (TASK-013). */
  realmStage: number;
  meditating: boolean;
  at: number;
}

interface RemoteEntry {
  rig: PlayerRig;
  label: THREE.Sprite;
  labelText: string;
  redrawLabel: (text: string) => void;
  prev: PresenceSample;
  next: PresenceSample;
  walking: boolean;
}

function makeNameLabel(text: string): {
  sprite: THREE.Sprite;
  redraw: (text: string) => void;
  dispose: () => void;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  const redraw = (value: string) => {
    const [name, realm] = value.split("\n");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(10,24,32,0.55)";
    ctx.beginPath();
    ctx.roundRect(56, 16, 400, realm ? 128 : 80, 24);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(name ?? value, 256, realm ? 58 : 56);
    if (realm) {
      ctx.font = "600 34px sans-serif";
      ctx.fillStyle = "#7dd3c8";
      ctx.fillText(realm, 256, 112);
    }
    texture.needsUpdate = true;
  };
  redraw(text);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.4, 1.4, 1);
  return {
    sprite,
    redraw,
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
      const labelText = `${snap.name}\n${realmLabelForStage(snap.realmStage)}${snap.meditating ? " · tọa thiền" : ""}`;
      const existing = this.entries.get(snap.sessionId);
      if (existing) {
        existing.prev = existing.next;
        existing.next = sample;
        if (existing.labelText !== labelText) {
          existing.labelText = labelText;
          existing.redrawLabel(labelText);
        }
      } else {
        const robe = robeColorById(snap.robeColor);
        const rig = createPlayer(this.scene, { robe: robe.robe, scarf: robe.scarf });
        const label = makeNameLabel(labelText);
        this.scene.add(label.sprite);
        this.disposers.set(snap.sessionId, label.dispose);
        this.entries.set(snap.sessionId, {
          rig,
          label: label.sprite,
          labelText,
          redrawLabel: label.redraw,
          prev: sample,
          next: sample,
          walking: false,
        });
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
