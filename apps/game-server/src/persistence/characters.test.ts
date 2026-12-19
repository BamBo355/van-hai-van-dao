import { describe, expect, it } from "vitest";
import {
  DrizzleCharacterRepository,
  MemoryCharacterRepository,
  clampCharacterPosition,
  createCharacter,
  handleCreateCharacterRequest,
  isUniqueViolation,
  type CharacterRepository,
} from "./characters.js";
import type { Db } from "./db.js";

describe("nhân vật lưu trữ (TASK-011, kho bộ nhớ fallback)", () => {
  it("tạo nhân vật Luyện Khí tầng 1 ở điểm xuất phát", async () => {
    const repo = new MemoryCharacterRepository();
    const result = await createCharacter(repo, { name: "Thanh Phong", robeColor: "tu" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.character.name).toBe("Thanh Phong");
    expect(result.character.robeColor).toBe("tu");
    expect(result.character.realm).toBe("luyen-khi");
    expect(result.character.realmStage).toBe(1);
    expect(result.character.cultivationExp).toBe(0);
    expect(result.character.questState).toBe("none");
    expect(result.character.questProgress).toBe(0);
    expect(result.character.position).toEqual({ x: 0, y: 20, z: 40, yaw: 0, mode: "flying" });
  });

  it("chặn đạo hiệu trùng (không phân biệt hoa thường) và dữ liệu xấu", async () => {
    const repo = new MemoryCharacterRepository();
    await createCharacter(repo, { name: "Thanh Phong", robeColor: "thanh" });
    const dup = await createCharacter(repo, { name: "thanh phong", robeColor: "luc" });
    expect(dup.ok).toBe(false);
    expect((await createCharacter(repo, { name: "A!", robeColor: "thanh" })).ok).toBe(false);
    expect((await createCharacter(repo, { name: "Hợp Lệ", robeColor: "hong" })).ok).toBe(false);
  });

  it("lưu vị trí rồi khôi phục đúng theo characterId", async () => {
    const repo = new MemoryCharacterRepository();
    const created = await createCharacter(repo, { name: "Linh Nhãn", robeColor: "luc" });
    if (!created.ok) throw new Error("tạo nhân vật thất bại");
    await repo.savePosition(created.character.id, { x: 12, y: 30, z: -40, yaw: 1.5, mode: "walking" });
    const restored = await repo.getById(created.character.id);
    expect(restored?.name).toBe("Linh Nhãn");
    expect(restored?.position).toEqual({ x: 12, y: 30, z: -40, yaw: 1.5, mode: "walking" });
    expect(await repo.getById("khong-ton-tai")).toBeNull();
  });

  it("lưu tiến trình nhiệm vụ/tu vi rồi khôi phục nguyên vẹn (TASK-013)", async () => {
    const repo = new MemoryCharacterRepository();
    const created = await createCharacter(repo, { name: "Tu Luyện", robeColor: "thanh" });
    if (!created.ok) throw new Error("tạo nhân vật thất bại");
    await repo.saveProgression(created.character.id, {
      cultivationExp: 100,
      questState: "done",
      questProgress: 3,
      harvestedHerbs: ["thanh-linh-1", "thanh-linh-2", "thanh-linh-3"],
    });
    const restored = await repo.getById(created.character.id);
    expect(restored?.cultivationExp).toBe(100);
    expect(restored?.realmStage).toBe(2);
    expect(restored?.questState).toBe("done");
    expect(restored?.questProgress).toBe(3);
    expect(restored?.harvestedHerbs).toHaveLength(3);
    // Dữ liệu hỏng bị chuẩn hóa: id lạ bỏ, tiến độ khớp số cây thật.
    await repo.saveProgression(created.character.id, {
      cultivationExp: -10,
      questState: "active",
      questProgress: 99,
      harvestedHerbs: ["thanh-linh-1", "cay-gia"],
    });
    const cleaned = await repo.getById(created.character.id);
    expect(cleaned?.cultivationExp).toBe(0);
    expect(cleaned?.questProgress).toBe(1);
    expect(cleaned?.harvestedHerbs).toEqual(["thanh-linh-1"]);
  });

  it("kẹp biên vị trí lưu, bỏ dữ liệu hỏng", () => {
    const clamped = clampCharacterPosition({ x: 10000, y: 999, z: 0, yaw: 0, mode: "flying" });
    expect(clamped).not.toBeNull();
    expect(Math.hypot(clamped!.x, clamped!.z)).toBeCloseTo(320);
    expect(clamped!.y).toBe(120);
    expect(clampCharacterPosition({ x: Number.NaN, y: 1, z: 1, yaw: 0, mode: "flying" })).toBeNull();
  });
  it("nhận diện unique_violation bọc trong DrizzleQueryError.cause (TASK-012)", async () => {
    // Mô phỏng đúng lỗi Linh Nhãn gặp trên Postgres thật: mã 23505 ở cause.
    const pgError = Object.assign(new Error("duplicate key"), { code: "23505" });
    const drizzleError = Object.assign(new Error("Failed query: insert into characters"), {
      cause: pgError,
    });
    expect(isUniqueViolation(drizzleError)).toBe(true);
    expect(isUniqueViolation(pgError)).toBe(true);
    expect(isUniqueViolation(new Error("lỗi khác"))).toBe(false);

    const db = {
      insert: () => ({
        values: () => ({
          returning: async () => {
            throw drizzleError;
          },
        }),
      }),
    } as unknown as Db;
    const repo = new DrizzleCharacterRepository(db);
    const result = await repo.create("Đức An", "tu");
    expect(result).toEqual({
      ok: false,
      error: "Đạo hiệu đã có người dùng, hãy chọn tên khác.",
      status: 409,
    });
  });

  it("handler POST trả JSON 409/500, không lộ SQL hay HTML (TASK-012)", async () => {
    const dupRepo: CharacterRepository = {
      kind: "postgres",
      create: async () => ({
        ok: false,
        error: "Đạo hiệu đã có người dùng, hãy chọn tên khác.",
        status: 409,
      }),
      getById: async () => null,
      savePosition: async () => {},
      saveProgression: async () => {},
    };
    const dup = await handleCreateCharacterRequest(dupRepo, { name: "Đức An", robeColor: "tu" });
    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({ error: "Đạo hiệu đã có người dùng, hãy chọn tên khác." });

    const brokenRepo: CharacterRepository = {
      ...dupRepo,
      create: async () => {
        throw new Error("Failed query: insert into \"characters\" ...");
      },
    };
    const broken = await handleCreateCharacterRequest(brokenRepo, {
      name: "Đức An",
      robeColor: "tu",
    });
    expect(broken.status).toBe(500);
    expect(JSON.stringify(broken.body)).not.toContain("insert");
    expect(JSON.stringify(broken.body)).not.toContain("<");
  });
});
