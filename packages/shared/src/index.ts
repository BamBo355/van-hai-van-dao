import { schema, t, type SchemaType } from "@colyseus/schema";

/** Protocol v5 (TASK-016): combat yêu thú + máu người chơi. */
export const PROTOCOL_VERSION = 5 as const;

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
  | { type: "presence"; update: PresenceUpdate }
  | { type: "quest_accept" }
  | { type: "quest_harvest"; herbId: string }
  | { type: "quest_turn_in" }
  | { type: "meditate_start" }
  | { type: "meditate_stop" }
  /** Đánh thường một yêu thú; server kiểm tra tầm/cooldown (TASK-016). */
  | { type: "attack"; beastId: string };

/** Tiến trình tu luyện/nhiệm vụ server gửi về sau mỗi thay đổi (TASK-013). */
export interface ProgressionUpdate {
  cultivationExp: number;
  realmStage: number;
  questState: QuestState;
  questProgress: number;
  harvestedHerbs: string[];
  meditating: boolean;
  /** Tọa thiền đã qua 60s liên tục, tốc độ giảm còn +1/5s (TASK-014). */
  meditationSlowed?: boolean;
  /** Thông báo cho người chơi (nhận/hái/trả/từ chối/đột phá), nếu có. */
  notice?: string;
  /** true đúng nhịp tầng tăng để client chạy hiệu ứng đột phá. */
  breakthrough?: boolean;
}

/** Sự kiện combat server phát cho cả zone để hiện số sát thương/hiệu ứng (TASK-016). */
export interface CombatEvent {
  kind: "beast_hit" | "player_hit" | "beast_killed" | "player_died" | "player_respawn";
  beastId?: string;
  sessionId?: string;
  /** Sát thương của nhịp này (0 với chết/hồi sinh). */
  damage: number;
  x: number;
  y: number;
  z: number;
  notice?: string;
}

export type ServerMessage =
  | {
      type: "welcome";
      protocolVersion: typeof PROTOCOL_VERSION;
      sessionId: string;
      name: string;
      character: CharacterProfile | null;
    }
  | { type: "pong"; sentAt: number; serverTime: number }
  | ({ type: "progression" } & ProgressionUpdate)
  | ({ type: "combat" } & CombatEvent);

export function isProtocolCompatible(version: number): boolean {
  return version === PROTOCOL_VERSION;
}

/** State một người chơi trong zone, đồng bộ bằng Colyseus Schema. */
export const PlayerState = schema(
  {
    name: t.string(),
    robeColor: t.string(),
    x: t.number(),
    y: t.number(),
    z: t.number(),
    yaw: t.number(),
    pitch: t.number(),
    bank: t.number(),
    mode: t.string(),
    speed: t.number(),
    /** Cảnh giới thật (TASK-013) để người khác thấy, server quyết định. */
    realmStage: t.number(),
    meditating: t.boolean(),
    /** Máu combat (TASK-016), server quyết định. */
    hp: t.number(),
    maxHp: t.number(),
    dead: t.boolean(),
  },
  "PlayerState",
);
export type PlayerState = SchemaType<typeof PlayerState>;

/** State một yêu thú trong zone (TASK-016), server AI quyết định vị trí/máu. */
export const BeastState = schema(
  {
    name: t.string(),
    x: t.number(),
    y: t.number(),
    z: t.number(),
    yaw: t.number(),
    hp: t.number(),
    maxHp: t.number(),
    alive: t.boolean(),
    /** Đang đuổi/đánh một người chơi, để client đổi màu mắt/nhãn. */
    aggro: t.boolean(),
  },
  "BeastState",
);
export type BeastState = SchemaType<typeof BeastState>;

/** State toàn zone: người chơi theo sessionId + yêu thú theo id cố định. */
export const ZoneState = schema(
  {
    players: t.map(PlayerState),
    beasts: t.map(BeastState),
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

/** Màu áo chọn khi tạo nhân vật; id lưu DB, hex dùng render client. */
export const ROBE_COLORS = [
  { id: "thanh", name: "Thanh y", robe: 0x3e6b8f, scarf: 0xc94f4f },
  { id: "tu", name: "Tử y", robe: 0x7a4a8f, scarf: 0xf2c14e },
  { id: "luc", name: "Lục y", robe: 0x2e7d5b, scarf: 0xf2f2f2 },
  { id: "xich", name: "Xích y", robe: 0xa8542e, scarf: 0x3d7ea6 },
  { id: "huyen", name: "Huyền y", robe: 0x555f7a, scarf: 0xc94f4f },
] as const;
export type RobeColorId = (typeof ROBE_COLORS)[number]["id"];

export function isRobeColorId(value: unknown): value is RobeColorId {
  return typeof value === "string" && ROBE_COLORS.some((c) => c.id === value);
}

export function robeColorById(id: string) {
  return ROBE_COLORS.find((c) => c.id === id) ?? ROBE_COLORS[0];
}

/** Cảnh giới khởi đầu của mọi nhân vật mới; server quyết định, client không gửi. */
export const START_REALM = "luyen-khi" as const;
export const START_REALM_STAGE = 1 as const;
export const START_REALM_LABEL = "Luyện Khí tầng 1" as const;

export interface CharacterPosition {
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: PlayerMode;
}

/** Hồ sơ nhân vật server trả về client (TASK-011). */
export interface CharacterProfile {
  id: string;
  name: string;
  robeColor: RobeColorId;
  realm: string;
  realmStage: number;
  position: CharacterPosition;
  /** Tu vi + nhiệm vụ đầu tiên (TASK-013), server là nguồn sự thật. */
  cultivationExp: number;
  questState: QuestState;
  questProgress: number;
  harvestedHerbs: string[];
}

/**
 * Bảng ngưỡng tu vi Luyện Khí tầng 1-9 (TASK-013), dùng chung client+server:
 * tầng suy từ tu vi, không lưu trùng. Thưởng nhiệm vụ đầu = đúng ngưỡng tầng 2.
 */
export const CULTIVATION_STAGE_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500] as const;
export const QUEST_NAME = "Linh thảo đầu mùa" as const;
export const QUEST_HERB_COUNT = 3 as const;
export const QUEST_REWARD_EXP = CULTIVATION_STAGE_THRESHOLDS[1];
/** Tọa thiền: tu vi cộng mỗi giây thời gian thật, server tick. */
export const MEDITATION_EXP_PER_SECOND = 1 as const;
/** Giới hạn mềm tọa thiền (TASK-014): 60s đầu +1/giây, sau đó +1 mỗi 5 giây. */
export const MEDITATION_FULL_RATE_SECONDS = 60 as const;
export const MEDITATION_SLOWED_INTERVAL_SECONDS = 5 as const;

/**
 * Tu vi cộng ở nhịp tọa thiền thứ (secondsBefore + 1), secondsBefore là số
 * giây đã ngồi liên tục trước nhịp này. Vẫn đột phá được khi đã giảm tốc.
 */
export function meditationExpGain(secondsBefore: number): number {
  const before = Number.isFinite(secondsBefore) ? Math.max(0, Math.floor(secondsBefore)) : 0;
  if (before < MEDITATION_FULL_RATE_SECONDS) return MEDITATION_EXP_PER_SECOND;
  const slowedTick = before - MEDITATION_FULL_RATE_SECONDS + 1;
  return slowedTick % MEDITATION_SLOWED_INTERVAL_SECONDS === 0 ? MEDITATION_EXP_PER_SECOND : 0;
}

export type QuestState = "none" | "active" | "done";

/** Tầng Luyện Khí (1-9) suy từ tu vi; tu vi âm/hỏng coi như 0. */
export function cultivationStage(exp: number): number {
  const safe = Number.isFinite(exp) ? Math.max(0, Math.floor(exp)) : 0;
  let stage = 1;
  for (let i = 1; i < CULTIVATION_STAGE_THRESHOLDS.length; i += 1) {
    if (safe >= CULTIVATION_STAGE_THRESHOLDS[i]!) stage = i + 1;
  }
  return stage;
}

export function realmLabelForExp(exp: number): string {
  return `Luyện Khí tầng ${cultivationStage(exp)}`;
}

export function realmLabelForStage(stage: number): string {
  const safe = Number.isFinite(stage) ? Math.min(9, Math.max(1, Math.floor(stage))) : 1;
  return `Luyện Khí tầng ${safe}`;
}

/** Tu vi cần để lên tầng kế; null khi đã tầng 9. */
export function nextStageThreshold(exp: number): number | null {
  const stage = cultivationStage(exp);
  return stage >= CULTIVATION_STAGE_THRESHOLDS.length ? null : CULTIVATION_STAGE_THRESHOLDS[stage]!;
}

/** Tiến độ thanh tu vi trong tầng hiện tại, 0..1. */
export function stageProgress(exp: number): number {
  const safe = Number.isFinite(exp) ? Math.max(0, exp) : 0;
  const stage = cultivationStage(safe);
  const floor = CULTIVATION_STAGE_THRESHOLDS[stage - 1]!;
  const ceil = nextStageThreshold(safe);
  if (ceil === null) return 1;
  return clamp((safe - floor) / (ceil - floor), 0, 1);
}

/**
 * Điểm cố định trên Thanh Khê Đảo (mặt đảo y=30, tâm 0,-180) dùng chung
 * client render + server kiểm tra khoảng cách (TASK-013).
 * Khớp ISLAND ở client: NPC (5,-172), bãi đáp (0,-166).
 */
export const ISLAND_SURFACE_Y = 30 as const;
export const NPC_POSITION = { x: 5, z: -172 } as const;
export const NPC_TALK_RADIUS = 4.5 as const;
export const HERB_SPOTS = [
  { id: "thanh-linh-1", x: -9, z: -189 },
  { id: "thanh-linh-2", x: 12, z: -187 },
  { id: "thanh-linh-3", x: -14, z: -176 },
] as const;
export type HerbId = (typeof HERB_SPOTS)[number]["id"];
export const HERB_PICK_RADIUS = 3 as const;
/** Vòng tọa thiền cạnh Trưởng thôn, ngoài bán kính nói chuyện để phím E không bị NPC chiếm. */
export const MEDITATION_SPOT = { x: 9.5, z: -168 } as const;
export const MEDITATION_RADIUS = 2.5 as const;

export function herbSpotById(id: unknown): (typeof HERB_SPOTS)[number] | null {
  return HERB_SPOTS.find((spot) => spot.id === id) ?? null;
}

/** Chuẩn hóa danh sách điểm đã hái từ DB/client: chỉ id hợp lệ, không trùng. */
export function sanitizeHarvestedHerbs(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const valid = new Set<string>(HERB_SPOTS.map((spot) => spot.id));
  return [...new Set(input.filter((id): id is string => typeof id === "string" && valid.has(id)))];
}


/**
 * Combat đầu tiên (TASK-016): hằng số dùng chung client hiển thị + server
 * quyết định. Máu/sát thương người chơi tăng theo tầng Luyện Khí.
 */
export const BEAST_SPOTS = [
  { id: "thanh-lang-1", name: "Thanh Lang", x: -11, z: -184, color: 0x5b7a99 },
  { id: "thanh-lang-2", name: "Thanh Lang", x: 13, z: -180, color: 0x5b7a99 },
  { id: "ho-yeu-1", name: "Hồ Yêu", x: -5, z: -194, color: 0xc97b3d },
  { id: "thach-quy-1", name: "Thạch Quy", x: 7, z: -193, color: 0x6b7f5e },
] as const;
export type BeastId = (typeof BEAST_SPOTS)[number]["id"];
export const BEAST_MAX_HP = 60 as const;
export const BEAST_DAMAGE = 10 as const;
export const BEAST_REWARD_EXP = 15 as const;
export const BEAST_RESPAWN_SECONDS = 20 as const;
export const BEAST_AGGRO_RADIUS = 10 as const;
export const BEAST_LEASH_RADIUS = 16 as const;
export const BEAST_ATTACK_RANGE = 1.9 as const;
export const BEAST_ATTACK_COOLDOWN_MS = 1200 as const;
export const BEAST_PATROL_RADIUS = 4 as const;
export const BEAST_PATROL_SPEED = 1.2 as const;
export const BEAST_CHASE_SPEED = 4.6 as const;
/** Đánh thường người chơi: tầm cận chiến + cooldown, server kiểm tra cả hai. */
export const PLAYER_ATTACK_RANGE = 2.8 as const;
export const PLAYER_ATTACK_COOLDOWN_MS = 600 as const;
/** Chết trọng thương bao lâu thì hồi sinh tại bãi đáp, đầy máu, không mất tu vi. */
export const PLAYER_RESPAWN_SECONDS = 5 as const;
/** Ngoài combat 5 giây thì hồi máu dần. */
export const PLAYER_REGEN_DELAY_MS = 5000 as const;
export const PLAYER_REGEN_PER_SECOND = 3 as const;
/** Bãi đáp Thanh Khê Đảo, điểm hồi sinh (khớp ISLAND ở client). */
export const RESPAWN_POINT = { x: 0, y: ISLAND_SURFACE_Y, z: -166 } as const;

export function beastSpotById(id: unknown): (typeof BEAST_SPOTS)[number] | null {
  return BEAST_SPOTS.find((spot) => spot.id === id) ?? null;
}

/** Máu tối đa theo tầng Luyện Khí 1-9. */
export function playerMaxHp(stage: number): number {
  const safe = Number.isFinite(stage) ? Math.min(9, Math.max(1, Math.floor(stage))) : 1;
  return 100 + (safe - 1) * 20;
}

/** Sát thương đánh thường theo tầng Luyện Khí 1-9. */
export function playerAttackDamage(stage: number): number {
  const safe = Number.isFinite(stage) ? Math.min(9, Math.max(1, Math.floor(stage))) : 1;
  return 12 + (safe - 1) * 3;
}

const BLOCKED_NAME_PARTS = ["admin", "system", "fuck", "shit", "địt", "đụ", "lồn", "cặc"];

/**
 * Chuẩn hóa + kiểm tra đạo hiệu: 2–16 ký tự chữ/số/khoảng trắng,
 * không ký tự đặc biệt, không từ cấm. Trả tên đã chuẩn hóa hoặc null.
 */
export function validateCharacterName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 16) return null;
  if (!/^[\p{L}\p{N} ]+$/u.test(name)) return null;
  if (!/\p{L}/u.test(name)) return null;
  const lower = name.toLowerCase();
  if (BLOCKED_NAME_PARTS.some((part) => lower.includes(part))) return null;
  return name;
}

/** Khóa so trùng đạo hiệu: không phân biệt hoa thường/dấu cách thừa. */
export function characterNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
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
