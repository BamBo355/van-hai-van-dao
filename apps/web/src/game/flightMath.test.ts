import { describe, expect, it } from "vitest";
import { flightConfig } from "./flightConfig";
import {
  bankFromTurnRate,
  clampAltitude,
  clampPitch,
  headingDegrees,
  shortestAngleDelta,
  softBoundaryStrength,
  stepSpeed,
} from "./flightMath";

describe("toán bay TASK-006", () => {
  it("tăng tốc có quán tính, không nhảy tức thì và không vượt trần", () => {
    const oneFrame = stepSpeed(6, flightConfig.cruiseSpeed, 1 / 60);
    expect(oneFrame).toBeGreaterThan(6);
    expect(oneFrame).toBeLessThan(flightConfig.cruiseSpeed);
    let speed = 6;
    for (let i = 0; i < 60 * 10; i += 1) speed = stepSpeed(speed, 999, 1 / 60);
    expect(speed).toBeLessThanOrEqual(flightConfig.boostSpeed + flightConfig.dashImpulse);
  });

  it("banking đúng dấu khi rẽ và bị kẹp", () => {
    expect(bankFromTurnRate(1)).toBeLessThan(0); // rẽ phải nghiêng phải
    expect(bankFromTurnRate(-1)).toBeGreaterThan(0); // rẽ trái nghiêng trái
    expect(Math.abs(bankFromTurnRate(99))).toBeLessThanOrEqual(flightConfig.maxBank);
  });

  it("pitch bị kẹp chống lộn vòng", () => {
    expect(clampPitch(99)).toBe(flightConfig.maxPitch);
    expect(clampPitch(-99)).toBe(-flightConfig.maxPitch);
  });

  it("biên mềm: trong vùng an toàn bằng 0, vượt biên đẩy tối đa về tâm", () => {
    expect(softBoundaryStrength(flightConfig.boundarySoftStart - 1)).toBe(0);
    const mid = softBoundaryStrength((flightConfig.boundarySoftStart + flightConfig.boundaryRadius) / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(softBoundaryStrength(flightConfig.boundaryRadius + 50)).toBe(1);
  });

  it("heading và góc ngắn nhất đúng", () => {
    expect(headingDegrees(0)).toBe(0);
    expect(headingDegrees(Math.PI / 2)).toBeCloseTo(90);
    expect(headingDegrees(-Math.PI / 2)).toBeCloseTo(270);
    expect(shortestAngleDelta(3.1, -3.1)).toBeGreaterThan(0);
    expect(Math.abs(shortestAngleDelta(3.1, -3.1))).toBeLessThan(0.1);
  });

  it("độ cao bị kẹp trần/sàn mềm", () => {
    expect(clampAltitude(999)).toBe(flightConfig.ceiling);
    expect(clampAltitude(-5)).toBe(flightConfig.floor);
  });
});
