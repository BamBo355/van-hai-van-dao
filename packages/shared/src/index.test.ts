import { describe, expect, it } from "vitest";
import {
  BEAST_SPOTS,
  CULTIVATION_STAGE_THRESHOLDS,
  HERB_SPOTS,
  PROTOCOL_VERSION,
  QUEST_REWARD_EXP,
  ZONE_BOUNDS,
  cultivationStage,
  realmLabelForExp,
  sanitizeHarvestedHerbs,
  stageProgress,
  interpolatePresence,
  isProtocolCompatible,
  sanitizePresence,
  tempDisplayName,
  validateCharacterName,
  beastSpotById,
  characterNameKey,
  playerAttackDamage,
  playerMaxHp,
  isRobeColorId,
  type PresenceSample,
} from "./index.js";

describe("protocol", () => {
  it("khóa protocol_version hiện tại", () => {
    expect(PROTOCOL_VERSION).toBe(5);
    expect(isProtocolCompatible(5)).toBe(true);
    expect(isProtocolCompatible(4)).toBe(false);
    expect(isProtocolCompatible(999)).toBe(false);
  });
});

const base = { x: 10, y: 30, z: -40, yaw: 0.5, pitch: 0.1, bank: -0.2, mode: "flying", speed: 28 };

describe("sanitizePresence", () => {
  it("giữ nguyên cập nhật hợp lệ", () => {
    expect(sanitizePresence(base)).toEqual(base);
  });

  it("kẹp vị trí vượt biên zone, trần độ cao và tốc độ", () => {
    const out = sanitizePresence({ ...base, x: 10000, z: 0, y: 999, speed: 999, pitch: 9, bank: -9 });
    expect(out).not.toBeNull();
    expect(Math.hypot(out!.x, out!.z)).toBeCloseTo(ZONE_BOUNDS.radius);
    expect(out!.y).toBe(ZONE_BOUNDS.maxY);
    expect(out!.speed).toBe(ZONE_BOUNDS.maxSpeed);
    expect(out!.pitch).toBe(ZONE_BOUNDS.maxPitch);
    expect(out!.bank).toBe(-ZONE_BOUNDS.maxBank);
  });

  it("bỏ qua dữ liệu hỏng", () => {
    expect(sanitizePresence(null)).toBeNull();
    expect(sanitizePresence({ ...base, x: Number.NaN })).toBeNull();
    expect(sanitizePresence({ ...base, mode: "teleport" })).toBeNull();
    expect(sanitizePresence({ x: 1 })).toBeNull();
  });
});

describe("tempDisplayName", () => {
  it("sinh tên Đạo hữu 4 số, ổn định theo sessionId", () => {
    expect(tempDisplayName("abc123")).toMatch(/^Đạo hữu \d{4}$/);
    expect(tempDisplayName("abc123")).toBe(tempDisplayName("abc123"));
  });
});

describe("interpolatePresence", () => {
  const prev: PresenceSample = { ...base, mode: "flying", x: 0, yaw: Math.PI - 0.1, at: 1000 };
  const next: PresenceSample = { ...base, mode: "walking", x: 10, yaw: -Math.PI + 0.1, at: 1100 };

  it("nội suy giữa hai mẫu", () => {
    const mid = interpolatePresence(prev, next, 1050);
    expect(mid.x).toBeCloseTo(5);
    expect(mid.mode).toBe("flying");
  });

  it("yaw quay theo đường ngắn nhất qua mốc PI", () => {
    const mid = interpolatePresence(prev, next, 1050);
    expect(Math.abs(Math.abs(mid.yaw) - Math.PI)).toBeLessThan(0.01);
  });

  it("ngoại suy ngắn rồi đứng yên, không chạy vô hạn", () => {
    const far = interpolatePresence(prev, next, 5000);
    const capped = interpolatePresence(prev, next, 1250);
    expect(far.x).toBeCloseTo(capped.x);
    expect(far.mode).toBe("walking");
  });
});

describe("validateCharacterName (TASK-011)", () => {
  it("chuẩn hóa khoảng trắng và giữ dấu tiếng Việt", () => {
    expect(validateCharacterName("  Thanh   Phong ")).toBe("Thanh Phong");
    expect(validateCharacterName("Linh Nhãn")).toBe("Linh Nhãn");
  });
  it("chặn tên ngắn/dài/ký tự đặc biệt/toàn số/từ cấm", () => {
    expect(validateCharacterName("A")).toBeNull();
    expect(validateCharacterName("Tên Rất Dài Hơn Mười Sáu Ký Tự")).toBeNull();
    expect(validateCharacterName("Phong!@#")).toBeNull();
    expect(validateCharacterName("12345")).toBeNull();
    expect(validateCharacterName("admin123")).toBeNull();
    expect(validateCharacterName(null)).toBeNull();
  });
  it("khóa so trùng không phân biệt hoa thường", () => {
    expect(characterNameKey("Thanh Phong")).toBe(characterNameKey("thanh  phong"));
  });
  it("màu áo chỉ nhận id trong palette", () => {
    expect(isRobeColorId("thanh")).toBe(true);
    expect(isRobeColorId("hong")).toBe(false);
    expect(isRobeColorId(123)).toBe(false);
  });
});

describe("tu vi / ngưỡng đột phá (TASK-013)", () => {
  it("tầng suy từ tu vi, thưởng nhiệm vụ đủ đột phá tầng 2", () => {
    expect(cultivationStage(0)).toBe(1);
    expect(cultivationStage(QUEST_REWARD_EXP - 1)).toBe(1);
    expect(cultivationStage(QUEST_REWARD_EXP)).toBe(2);
    expect(realmLabelForExp(QUEST_REWARD_EXP)).toBe("Luyện Khí tầng 2");
    expect(cultivationStage(CULTIVATION_STAGE_THRESHOLDS[8]!)).toBe(9);
    expect(cultivationStage(999999)).toBe(9);
    expect(cultivationStage(-5)).toBe(1);
    expect(cultivationStage(Number.NaN)).toBe(1);
  });
  it("thanh tu vi chạy trong tầng hiện tại", () => {
    expect(stageProgress(0)).toBe(0);
    expect(stageProgress(50)).toBeCloseTo(0.5);
    expect(stageProgress(QUEST_REWARD_EXP)).toBe(0);
    expect(stageProgress(999999)).toBe(1);
  });
  it("3 điểm linh thảo cố định, danh sách đã hái được chuẩn hóa", () => {
    expect(HERB_SPOTS).toHaveLength(3);
    expect(sanitizeHarvestedHerbs([HERB_SPOTS[0].id, HERB_SPOTS[0].id, "gia", 42])).toEqual([
      HERB_SPOTS[0].id,
    ]);
    expect(sanitizeHarvestedHerbs("khong-phai-mang")).toEqual([]);
  });
});

describe("combat hằng số (TASK-016)", () => {
  it("4 yêu thú cố định trên đảo, tra theo id", () => {
    expect(BEAST_SPOTS).toHaveLength(4);
    for (const spot of BEAST_SPOTS) {
      expect(Math.hypot(spot.x, spot.z + 180)).toBeLessThan(20);
    }
    expect(beastSpotById("thanh-lang-1")?.name).toBe("Thanh Lang");
    expect(beastSpotById("khong-co")).toBeNull();
    expect(beastSpotById(42)).toBeNull();
  });

  it("máu/sát thương theo tầng, kẹp ngoài khoảng", () => {
    expect(playerMaxHp(1)).toBe(100);
    expect(playerMaxHp(9)).toBe(260);
    expect(playerMaxHp(99)).toBe(260);
    expect(playerAttackDamage(1)).toBe(12);
    expect(playerAttackDamage(0)).toBe(12);
  });
});
