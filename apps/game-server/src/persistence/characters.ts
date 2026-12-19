import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  QUEST_HERB_COUNT,
  START_REALM,
  START_REALM_STAGE,
  characterNameKey,
  cultivationStage,
  isRobeColorId,
  sanitizeHarvestedHerbs,
  sanitizePresence,
  validateCharacterName,
  type CharacterPosition,
  type CharacterProfile,
  type QuestState,
  type RobeColorId,
} from "@van-hai/shared";
import type { Db } from "./db.js";
import { characters, type CharacterRow } from "./schema.js";

/** Vị trí xuất phát khi tạo nhân vật mới. */
export const SPAWN_POSITION: CharacterPosition = { x: 0, y: 20, z: 40, yaw: 0, mode: "flying" };

export type CreateCharacterResult =
  | { ok: true; character: CharacterProfile }
  | { ok: false; error: string; status: 400 | 409 };

export const DUPLICATE_NAME_ERROR = "Đạo hiệu đã có người dùng, hãy chọn tên khác.";

/**
 * 23505 = unique_violation. Drizzle bọc lỗi pg trong DrizzleQueryError nên
 * mã nằm ở error.cause.code, không phải error.code — duyệt đệ quy chuỗi cause.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current && typeof current === "object"; depth++) {
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Kho nhân vật. Bản Drizzle/PostgreSQL là đường chính;
 * bản bộ nhớ là fallback dev/test khi chưa có Postgres (mất khi restart server).
 */
/** Tiến trình tu luyện/nhiệm vụ cần lưu ngay khi thay đổi (TASK-013). */
export interface CharacterProgression {
  cultivationExp: number;
  questState: QuestState;
  questProgress: number;
  harvestedHerbs: string[];
}

export interface CharacterRepository {
  readonly kind: "postgres" | "memory";
  create(name: string, robeColor: RobeColorId): Promise<CreateCharacterResult>;
  getById(id: string): Promise<CharacterProfile | null>;
  savePosition(id: string, position: CharacterPosition): Promise<void>;
  saveProgression(id: string, progression: CharacterProgression): Promise<void>;
}

/** Chuẩn hóa tiến trình trước khi lưu/đọc: kẹp biên, tiến độ khớp số cây đã hái. */
export function normalizeProgression(input: Partial<CharacterProgression>): CharacterProgression {
  const harvestedHerbs = sanitizeHarvestedHerbs(input.harvestedHerbs);
  const questState: QuestState =
    input.questState === "active" || input.questState === "done" ? input.questState : "none";
  return {
    cultivationExp: Number.isFinite(input.cultivationExp)
      ? Math.max(0, Math.floor(input.cultivationExp!))
      : 0,
    questState,
    questProgress: Math.min(QUEST_HERB_COUNT, harvestedHerbs.length),
    harvestedHerbs,
  };
}

function rowToProfile(row: CharacterRow): CharacterProfile {
  const progression = normalizeProgression({
    cultivationExp: row.cultivationExp,
    questState: row.questState as QuestState,
    questProgress: row.questProgress,
    harvestedHerbs: row.questHarvested ? row.questHarvested.split(",") : [],
  });
  return {
    id: row.id,
    name: row.name,
    robeColor: isRobeColorId(row.robeColor) ? row.robeColor : "thanh",
    realm: row.realm,
    // Tầng suy từ tu vi (nguồn sự thật), cột realm_stage chỉ giữ tương thích cũ.
    realmStage: cultivationStage(progression.cultivationExp),
    ...progression,
    position: {
      x: row.lastX,
      y: row.lastY,
      z: row.lastZ,
      yaw: row.lastYaw,
      mode: row.lastMode === "walking" || row.lastMode === "landing" ? row.lastMode : "flying",
    },
  };
}

export class DrizzleCharacterRepository implements CharacterRepository {
  readonly kind = "postgres" as const;
  constructor(private db: Db) {}

  async create(name: string, robeColor: RobeColorId): Promise<CreateCharacterResult> {
    try {
      const [row] = await this.db
        .insert(characters)
        .values({
          name,
          nameKey: characterNameKey(name),
          robeColor,
          realm: START_REALM,
          realmStage: START_REALM_STAGE,
          lastX: SPAWN_POSITION.x,
          lastY: SPAWN_POSITION.y,
          lastZ: SPAWN_POSITION.z,
          lastYaw: SPAWN_POSITION.yaw,
          lastMode: SPAWN_POSITION.mode,
        })
        .returning();
      return { ok: true, character: rowToProfile(row!) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { ok: false, error: DUPLICATE_NAME_ERROR, status: 409 };
      }
      throw error;
    }
  }

  async getById(id: string): Promise<CharacterProfile | null> {
    const [row] = await this.db.select().from(characters).where(eq(characters.id, id)).limit(1);
    return row ? rowToProfile(row) : null;
  }

  async savePosition(id: string, position: CharacterPosition): Promise<void> {
    await this.db
      .update(characters)
      .set({
        lastX: position.x,
        lastY: position.y,
        lastZ: position.z,
        lastYaw: position.yaw,
        lastMode: position.mode,
        updatedAt: new Date(),
      })
      .where(eq(characters.id, id));
  }

  async saveProgression(id: string, progression: CharacterProgression): Promise<void> {
    const clean = normalizeProgression(progression);
    await this.db
      .update(characters)
      .set({
        cultivationExp: clean.cultivationExp,
        questState: clean.questState,
        questProgress: clean.questProgress,
        questHarvested: clean.harvestedHerbs.join(","),
        realmStage: cultivationStage(clean.cultivationExp),
        updatedAt: new Date(),
      })
      .where(eq(characters.id, id));
  }
}

export class MemoryCharacterRepository implements CharacterRepository {
  readonly kind = "memory" as const;
  private byId = new Map<string, CharacterProfile>();
  private nameKeys = new Set<string>();

  async create(name: string, robeColor: RobeColorId): Promise<CreateCharacterResult> {
    const key = characterNameKey(name);
    if (this.nameKeys.has(key)) {
      return { ok: false, error: DUPLICATE_NAME_ERROR, status: 409 };
    }
    const character: CharacterProfile = {
      id: randomUUID(),
      name,
      robeColor,
      realm: START_REALM,
      realmStage: START_REALM_STAGE,
      cultivationExp: 0,
      questState: "none",
      questProgress: 0,
      harvestedHerbs: [],
      position: { ...SPAWN_POSITION },
    };
    this.byId.set(character.id, character);
    this.nameKeys.add(key);
    return { ok: true, character: structuredClone(character) };
  }

  async getById(id: string): Promise<CharacterProfile | null> {
    const found = this.byId.get(id);
    return found ? structuredClone(found) : null;
  }

  async savePosition(id: string, position: CharacterPosition): Promise<void> {
    const found = this.byId.get(id);
    if (found) found.position = { ...position };
  }

  async saveProgression(id: string, progression: CharacterProgression): Promise<void> {
    const found = this.byId.get(id);
    if (!found) return;
    const clean = normalizeProgression(progression);
    Object.assign(found, clean, { realmStage: cultivationStage(clean.cultivationExp) });
  }
}

/** Kiểm tra dữ liệu tạo nhân vật từ client rồi mới ghi kho. */
export async function createCharacter(
  repo: CharacterRepository,
  input: unknown,
): Promise<CreateCharacterResult> {
  const raw = (input ?? {}) as Record<string, unknown>;
  const name = validateCharacterName(raw.name);
  if (!name) {
    return { ok: false, error: "Đạo hiệu phải dài 2–16 ký tự, chỉ gồm chữ, số và khoảng trắng.", status: 400 };
  }
  if (!isRobeColorId(raw.robeColor)) {
    return { ok: false, error: "Màu áo không hợp lệ.", status: 400 };
  }
  return repo.create(name, raw.robeColor);
}

/** Kẹp biên vị trí trước khi lưu, dùng chung luật presence của zone. */
export function clampCharacterPosition(position: CharacterPosition): CharacterPosition | null {
  const clean = sanitizePresence({ ...position, pitch: 0, bank: 0, speed: 0 });
  if (!clean) return null;
  return { x: clean.x, y: clean.y, z: clean.z, yaw: clean.yaw, mode: clean.mode };
}

/**
 * Xử lý POST /characters thành {status, body} JSON thuần để route không bao
 * giờ rơi vào trang lỗi HTML mặc định của Express (lộ SQL khi trùng tên).
 */
export async function handleCreateCharacterRequest(
  repo: CharacterRepository,
  input: unknown,
): Promise<{ status: number; body: { character: CharacterProfile } | { error: string } }> {
  try {
    const result = await createCharacter(repo, input);
    if (!result.ok) return { status: result.status, body: { error: result.error } };
    return { status: 201, body: { character: result.character } };
  } catch (error) {
    console.error("[game-server] tạo nhân vật thất bại:", error);
    return { status: 500, body: { error: "Máy chủ game gặp lỗi, hãy thử lại sau." } };
  }
}
