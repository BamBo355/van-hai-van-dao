/** Toán đảo Thanh Khê thuần, không phụ thuộc Three.js — test bằng vitest (TASK-008). */

export const ISLAND = {
  name: "Thanh Khê Đảo",
  centerX: 0,
  centerZ: -180,
  surfaceY: 30,
  radius: 20,
  padX: 0,
  padZ: -166,
  npcX: 5,
  npcZ: -172,
  npcName: "Trưởng thôn Thanh Khê",
  /** Điều kiện đáp: gần bãi, thấp, chậm. */
  landRadius: 14,
  landMaxHeightAbove: 14,
  landMaxSpeed: 16,
  hintRadius: 34,
  walkSpeed: 5.5,
  walkMargin: 1.5,
  talkRadius: 4.5,
  /** Đánh bóng TASK-009: đáp lerp + cooldown prompt + prompt cất cánh + biển tên. */
  landingDuration: 0.8,
  landPromptCooldown: 2,
  landPromptRearmDistance: 20,
  takeOffPromptRadius: 6,
  signFadeNear: 18,
  signFadeFar: 34,
} as const;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export function distanceXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

/** Đủ điều kiện đáp xuống bãi: gần bãi đáp, không quá cao, tốc độ đủ chậm. */
export function canLand(position: Vec3Like, speed: number): boolean {
  return (
    distanceXZ(position.x, position.z, ISLAND.padX, ISLAND.padZ) <= ISLAND.landRadius &&
    position.y >= ISLAND.surfaceY - 2 &&
    position.y <= ISLAND.surfaceY + ISLAND.landMaxHeightAbove &&
    speed <= ISLAND.landMaxSpeed
  );
}

/** Đang ở vùng lân cận đảo: HUD gợi ý giảm tốc/hạ thấp để đáp. */
export function nearIsland(position: Vec3Like): boolean {
  return distanceXZ(position.x, position.z, ISLAND.centerX, ISLAND.centerZ) <= ISLAND.hintRadius;
}

/** Kẹp vị trí đi bộ trong mặt đảo, chừa lề mép đảo. */
export function clampToIsland(x: number, z: number): { x: number; z: number } {
  const dx = x - ISLAND.centerX;
  const dz = z - ISLAND.centerZ;
  const dist = Math.hypot(dx, dz);
  const max = ISLAND.radius - ISLAND.walkMargin;
  if (dist <= max || dist === 0) return { x, z };
  const scale = max / dist;
  return { x: ISLAND.centerX + dx * scale, z: ISLAND.centerZ + dz * scale };
}

export function nearNpc(position: Vec3Like): boolean {
  return distanceXZ(position.x, position.z, ISLAND.npcX, ISLAND.npcZ) <= ISLAND.talkRadius;
}

/** Cất cánh chỉ từ trạng thái đi bộ trên đảo. */
export function canTakeOff(mode: "flying" | "walking" | "landing"): boolean {
  return mode === "walking";
}

/** Ease đáp: nhanh lúc đầu, chậm dần khi chạm bãi. */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
}

/** Vị trí trong lúc đáp: lerp từ điểm bấm F về tâm bãi đáp, t 0..1. */
export function landingPosition(from: Vec3Like, t: number): Vec3Like {
  const k = easeOutCubic(t);
  return {
    x: from.x + (ISLAND.padX - from.x) * k,
    y: from.y + (ISLAND.surfaceY - from.y) * k,
    z: from.z + (ISLAND.padZ - from.z) * k,
  };
}

/**
 * Prompt đáp chỉ hiện khi đủ điều kiện đáp, hết cooldown sau cất cánh
 * và đã rời xa bãi (>20m) ít nhất một lần kể từ lần cất cánh gần nhất.
 */
export function shouldShowLandPrompt(input: {
  canLandNow: boolean;
  cooldownRemaining: number;
  armed: boolean;
}): boolean {
  return input.canLandNow && input.cooldownRemaining <= 0 && input.armed;
}

/** Prompt cất cánh chỉ hiện khi đứng gần bãi đáp. */
export function nearPad(position: Vec3Like): boolean {
  return distanceXZ(position.x, position.z, ISLAND.padX, ISLAND.padZ) <= ISLAND.takeOffPromptRadius;
}

/** Biển tên 3D mờ dần khi camera quá gần, tránh chữ phóng to cắt mép màn hình. */
export function signOpacity(distance: number): number {
  if (distance <= ISLAND.signFadeNear) return 0;
  if (distance >= ISLAND.signFadeFar) return 1;
  return (distance - ISLAND.signFadeNear) / (ISLAND.signFadeFar - ISLAND.signFadeNear);
}
