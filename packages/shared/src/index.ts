import { schema, t, type SchemaType } from "@colyseus/schema";

/** Protocol v2 (TASK-010): thêm presence đồng bộ người chơi cùng zone. */
export const PROTOCOL_VERSION = 2 as const;

/** Tên phòng zone đầu tiên: Biển Mây — Thanh Khê. */
export const ZONE_ROOM = "zone-thanh-khe" as const;

/** Nhịp client gửi vị trí (Hz) và nhịp server chấp nhận tối đa. */
export const PRESENCE_SEND_HZ = 12;
export const PRESENCE_MAX_HZ = 20;

export type PlayerMode = "flying" | "walking" | "landing";

/** Cập nhật vị trí client gửi lên; server kiểm tra biên trước khi phát. */
export interface PresenceUpdate {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  bank: number;
  mode: PlayerMode;
  speed: number;
}

export type ClientMessage =
  | { type: "ping"; sentAt: number }
  | { type: "presence"; update: PresenceUpdate };

export type ServerMessage =
  | { type: "welcome"; protocolVersion: typeof PROTOCOL_VERSION; sessionId: string; name: string }
  | { type: "pong"; sentAt: number; serverTime: number };

export function isProtocolCompatible(version: number): boolean {
  return version === PROTOCOL_VERSION;
}

/** State một người chơi trong zone, đồng bộ bằng Colyseus Schema. */
export const PlayerState = schema(
  {
    name: t.string(),
    x: t.number(),
    y: t.number(),
    z: t.number(),
    yaw: t.number(),
    pitch: t.number(),
    bank: t.number(),
    mode: t.string(),
    speed: t.number(),
  },
  "PlayerState",
);
export type PlayerState = SchemaType<typeof PlayerState>;

/** State toàn zone: map sessionId -> người chơi. */
export const ZoneState = schema(
  {
    players: t.map(PlayerState),
  },
  "ZoneState",
);
export type ZoneState = SchemaType<typeof ZoneState>;

/**
 * Biên hợp lý của zone Biển Mây — Thanh Khê (mét).
 * Vị trí ở bước này là dữ liệu hiển thị; server vẫn kẹp biên để một client
 * lỗi/gian không kéo nhân vật ra ngoài thế giới hoặc bay nhanh bất thường.
 */
export const ZONE_BOUNDS = {
  radius: 320,
  minY: 0,
  maxY: 120,
  maxSpeed: 80,
  maxPitch: 1.2,
  maxBank: 1.2,
} as const;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Kiểm tra + kẹp một cập nhật vị trí từ client.
 * Trả null nếu dữ liệu hỏng (thiếu trường, NaN, mode lạ) để server bỏ qua.
 */
export function sanitizePresence(input: unknown): PresenceUpdate | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const fields = ["x", "y", "z", "yaw", "pitch", "bank", "speed"] as const;
  for (const field of fields) {
    if (!isFiniteNumber(raw[field])) return null;
  }
  if (raw.mode !== "flying" && raw.mode !== "walking" && raw.mode !== "landing") return null;
  let x = raw.x as number;
  let z = raw.z as number;
  const dist = Math.hypot(x, z);
  if (dist > ZONE_BOUNDS.radius) {
    const scale = ZONE_BOUNDS.radius / dist;
    x *= scale;
    z *= scale;
  }
  return {
    x,
    y: clamp(raw.y as number, ZONE_BOUNDS.minY, ZONE_BOUNDS.maxY),
    z,
    yaw: raw.yaw as number,
    pitch: clamp(raw.pitch as number, -ZONE_BOUNDS.maxPitch, ZONE_BOUNDS.maxPitch),
    bank: clamp(raw.bank as number, -ZONE_BOUNDS.maxBank, ZONE_BOUNDS.maxBank),
    mode: raw.mode,
    speed: clamp(raw.speed as number, 0, ZONE_BOUNDS.maxSpeed),
  };
}

/** Tên hiển thị tạm khi chưa có auth: "Đạo hữu 1234" theo sessionId. */
export function tempDisplayName(sessionId: string): string {
  let hash = 0;
  for (let i = 0; i < sessionId.length; i += 1) {
    hash = (hash * 31 + sessionId.charCodeAt(i)) % 10000;
  }
  return `Đạo hữu ${String(hash).padStart(4, "0")}`;
}

/** Một mẫu vị trí người chơi khác nhận từ server, kèm thời điểm nhận (ms). */
export interface PresenceSample extends PresenceUpdate {
  at: number;
}

/** Chênh góc ngắn nhất từ a tới b, kết quả trong [-PI, PI]. */
export function shortestAngleDelta(a: number, b: number): number {
  let delta = (b - a) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * Nội suy vị trí người chơi khác giữa hai mẫu gần nhất.
 * Render trễ một nhịp gửi để luôn có hai mẫu kẹp hai bên;
 * quá mẫu mới nhất thì ngoại suy ngắn tối đa maxExtrapolateMs rồi đứng yên.
 */
export function interpolatePresence(
  prev: PresenceSample,
  next: PresenceSample,
  renderAt: number,
  maxExtrapolateMs = 150,
): PresenceUpdate {
  const span = Math.max(next.at - prev.at, 1);
  const tRaw = (renderAt - prev.at) / span;
  const tMax = 1 + maxExtrapolateMs / span;
  const k = clamp(tRaw, 0, tMax);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return {
    x: lerp(prev.x, next.x),
    y: lerp(prev.y, next.y),
    z: lerp(prev.z, next.z),
    yaw: prev.yaw + shortestAngleDelta(prev.yaw, next.yaw) * k,
    pitch: lerp(prev.pitch, next.pitch),
    bank: lerp(prev.bank, next.bank),
    mode: k < 1 ? prev.mode : next.mode,
    speed: lerp(prev.speed, next.speed),
  };
}
