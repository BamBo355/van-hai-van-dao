import { flightConfig } from "./flightConfig";

/** Toán bay thuần, không phụ thuộc Three.js — test bằng vitest. */

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Giảm chấn mũ không phụ thuộc FPS: tiến về target với hệ số lambda (1/s). */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

/** Một bước quán tính tốc độ: không nhảy tức thì, không vượt trần boost. */
export function stepSpeed(current: number, target: number, dt: number): number {
  const next = damp(current, target, flightConfig.speedDamp, dt);
  return clamp(next, 0, flightConfig.boostSpeed + flightConfig.dashImpulse);
}

export function clampPitch(pitch: number): number {
  return clamp(pitch, -flightConfig.maxPitch, flightConfig.maxPitch);
}

/**
 * Banking theo tốc độ rẽ: rẽ phải (turnRate > 0) nghiêng phải (bank < 0
 * theo trục z của nhân vật), rẽ trái ngược lại; bị kẹp ở maxBank.
 */
export function bankFromTurnRate(turnRate: number): number {
  return clamp(-turnRate * flightConfig.bankPerTurnRate, -flightConfig.maxBank, flightConfig.maxBank);
}

/** Heading độ 0..360 từ góc lái theta (0 = Bắc/-Z, 90 = Đông/+X). */
export function headingDegrees(theta: number): number {
  const deg = (theta * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Góc lái ngắn nhất từ current tới target, kết quả trong [-PI, PI]. */
export function shortestAngleDelta(current: number, target: number): number {
  let delta = (target - current) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * Biên mềm: trong vùng an toàn trả 0; càng vượt boundarySoftStart càng
 * đẩy mạnh về tâm (hệ số 0..1), không tường cứng.
 */
export function softBoundaryStrength(distanceFromCenter: number): number {
  const { boundarySoftStart, boundaryRadius } = flightConfig;
  if (distanceFromCenter <= boundarySoftStart) return 0;
  return clamp((distanceFromCenter - boundarySoftStart) / (boundaryRadius - boundarySoftStart), 0, 1);
}

/** Trần/sàn mềm cho độ cao. */
export function clampAltitude(y: number): number {
  return clamp(y, flightConfig.floor, flightConfig.ceiling);
}
