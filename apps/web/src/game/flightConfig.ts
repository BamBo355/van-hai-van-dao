/** Toàn bộ thông số cảm giác bay gom một chỗ để tinh chỉnh nhanh (TASK-006). */
export const flightConfig = {
  /** Tốc độ (m/s) */
  minSpeed: 6,
  cruiseSpeed: 28,
  boostSpeed: 48,
  dashImpulse: 14,
  /** Quán tính: hệ số giảm chấn mũ cho tốc độ (1/s), lớn = bắt tốc nhanh */
  speedDamp: 0.9,
  throttleRate: 0.55,
  /** Lái chuột */
  mouseSensitivity: 0.0022,
  steerDamp: 7,
  maxPitch: 0.85,
  keyTurnRate: 0.9,
  /** Banking (rad) */
  maxBank: 0.85,
  bankPerTurnRate: 0.55,
  bankDamp: 5,
  /** Boost: năng lượng 0..1 */
  boostDrain: 0.45,
  boostRegen: 0.16,
  dashCooldown: 2.5,
  /** Nâng/hạ trực tiếp E/Q (m/s) */
  verticalSpeed: 10,
  verticalDamp: 4,
  /** Vùng bay: bán kính mềm + trần/sàn mềm (m) */
  boundaryRadius: 240,
  boundarySoftStart: 200,
  ceiling: 95,
  floor: 3,
  /** Camera */
  cameraNear: 9,
  cameraFar: 16,
  cameraHeight: 3.2,
  cameraDamp: 4.5,
  fovBase: 62,
  fovBoost: 76,
  fovDamp: 3,
  /** HUD cập nhật tiết lưu (giây) */
  hudInterval: 0.1,
} as const;
