import { describe, expect, it } from "vitest";
import { ISLAND, canLand, canTakeOff, clampToIsland, easeOutCubic, landingPosition, nearIsland, nearNpc, nearPad, shouldShowLandPrompt, signOpacity } from "./islandMath";

const pad = { x: ISLAND.padX, y: ISLAND.surfaceY + 4, z: ISLAND.padZ };

describe("điều kiện đáp đảo Thanh Khê", () => {
  it("gần bãi + thấp + chậm thì đáp được", () => {
    expect(canLand(pad, 10)).toBe(true);
    expect(canLand({ ...pad, y: ISLAND.surfaceY + ISLAND.landMaxHeightAbove }, ISLAND.landMaxSpeed)).toBe(true);
  });

  it("quá nhanh hoặc quá cao hoặc xa bãi thì không đáp được", () => {
    expect(canLand(pad, ISLAND.landMaxSpeed + 1)).toBe(false);
    expect(canLand({ ...pad, y: ISLAND.surfaceY + ISLAND.landMaxHeightAbove + 1 }, 8)).toBe(false);
    expect(canLand({ ...pad, x: ISLAND.padX + ISLAND.landRadius + 1 }, 8)).toBe(false);
    expect(canLand({ ...pad, y: ISLAND.surfaceY - 3 }, 8)).toBe(false);
  });

  it("vùng gợi ý đáp rộng hơn vùng đáp thật", () => {
    expect(nearIsland({ x: 0, y: 40, z: ISLAND.centerZ + 30 })).toBe(true);
    expect(nearIsland({ x: 0, y: 20, z: 40 })).toBe(false);
  });
});

describe("đi bộ trên đảo", () => {
  it("trong đảo giữ nguyên, vượt mép bị kẹp về bán kính cho phép", () => {
    expect(clampToIsland(ISLAND.centerX + 3, ISLAND.centerZ)).toEqual({ x: ISLAND.centerX + 3, z: ISLAND.centerZ });
    const clamped = clampToIsland(ISLAND.centerX + 100, ISLAND.centerZ);
    expect(Math.hypot(clamped.x - ISLAND.centerX, clamped.z - ISLAND.centerZ)).toBeCloseTo(
      ISLAND.radius - ISLAND.walkMargin,
    );
  });

  it("gần NPC mới nói chuyện được, cất cánh chỉ khi đang đi bộ", () => {
    expect(nearNpc({ x: ISLAND.npcX + 2, y: ISLAND.surfaceY, z: ISLAND.npcZ })).toBe(true);
    expect(nearNpc({ x: ISLAND.padX, y: ISLAND.surfaceY, z: ISLAND.padZ })).toBe(false);
    expect(canTakeOff("walking")).toBe(true);
    expect(canTakeOff("flying")).toBe(false);
  });
});

describe("đánh bóng đáp TASK-009", () => {
  it("landing lerp từ điểm bấm F về tâm bãi, không snap một frame", () => {
    const from = { x: 10, y: ISLAND.surfaceY + 9, z: ISLAND.padZ + 8 };
    expect(landingPosition(from, 0)).toEqual(from);
    const mid = landingPosition(from, 0.5);
    expect(mid.x).toBeLessThan(from.x);
    expect(mid.x).toBeGreaterThan(ISLAND.padX);
    expect(mid.y).toBeLessThan(from.y);
    expect(mid.y).toBeGreaterThan(ISLAND.surfaceY);
    expect(landingPosition(from, 1)).toEqual({ x: ISLAND.padX, y: ISLAND.surfaceY, z: ISLAND.padZ });
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });

  it("cooldown prompt đáp sau cất cánh và cần rời xa mới hiện lại", () => {
    expect(shouldShowLandPrompt({ canLandNow: true, cooldownRemaining: 1.5, armed: true })).toBe(false);
    expect(shouldShowLandPrompt({ canLandNow: true, cooldownRemaining: 0, armed: false })).toBe(false);
    expect(shouldShowLandPrompt({ canLandNow: true, cooldownRemaining: 0, armed: true })).toBe(true);
    expect(shouldShowLandPrompt({ canLandNow: false, cooldownRemaining: 0, armed: true })).toBe(false);
  });

  it("prompt cất cánh chỉ gần bãi, biển tên mờ khi camera gần", () => {
    expect(nearPad({ x: ISLAND.padX + 3, y: ISLAND.surfaceY, z: ISLAND.padZ })).toBe(true);
    expect(nearPad({ x: ISLAND.npcX, y: ISLAND.surfaceY, z: ISLAND.npcZ })).toBe(false);
    expect(signOpacity(10)).toBe(0);
    expect(signOpacity(60)).toBe(1);
    expect(signOpacity(26)).toBeGreaterThan(0);
    expect(signOpacity(26)).toBeLessThan(1);
  });
});
