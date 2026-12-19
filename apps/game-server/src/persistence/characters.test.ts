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
