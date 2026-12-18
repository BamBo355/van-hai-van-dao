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
export function canTakeOff(mode: "flying" | "walking"): boolean {
  return mode === "walking";
}
