import { describe, expect, it, vi } from "vitest";
import type { PresenceUpdate } from "@van-hai/shared";
import { PresenceSender } from "./presence";

const atHerb: PresenceUpdate = {
  x: -14,
  y: 30,
  z: -173.8,
  yaw: 0,
  pitch: 0,
  bank: 0,
  mode: "walking",
  speed: 0,
};

describe("PresenceSender (TASK-015)", () => {
  it("chưa join room thì không ghi đã gửi, nhịp sau gửi lại cùng vị trí", () => {
    const sender = new PresenceSender();
    // Room chưa join: gói bị bỏ, không được coi là đã gửi.
    expect(sender.offer(atHerb, () => false)).toBe(false);
    expect(sender.offer(atHerb, () => false)).toBe(false);
    // Join xong: cùng vị trí đứng yên vẫn phải gửi để server biết chỗ thật.
    const deliver = vi.fn(() => true);
    expect(sender.offer(atHerb, deliver)).toBe(true);
    expect(deliver).toHaveBeenCalledWith(atHerb);
  });

  it("đã gửi rồi thì vị trí không đổi đáng kể bị nén như cũ", () => {
    const sender = new PresenceSender();
    const deliver = vi.fn(() => true);
    expect(sender.offer(atHerb, deliver)).toBe(true);
    expect(sender.offer({ ...atHerb, x: atHerb.x + 0.03 }, deliver)).toBe(false);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it("di chuyển quá ngưỡng, đổi hướng hoặc đổi mode thì gửi tiếp", () => {
    const sender = new PresenceSender();
    const deliver = vi.fn(() => true);
    expect(sender.offer(atHerb, deliver)).toBe(true);
    expect(sender.offer({ ...atHerb, x: atHerb.x + 0.06 }, deliver)).toBe(true);
    expect(sender.offer({ ...atHerb, x: atHerb.x + 0.06, yaw: 0.02 }, deliver)).toBe(true);
    expect(sender.offer({ ...atHerb, x: atHerb.x + 0.06, yaw: 0.02, mode: "flying" }, deliver)).toBe(true);
    expect(deliver).toHaveBeenCalledTimes(4);
  });

  it("mất room giữa chừng thì vị trí mới được gửi lại khi nối lại", () => {
    const sender = new PresenceSender();
    expect(sender.offer(atHerb, () => true)).toBe(true);
    const moved = { ...atHerb, x: atHerb.x + 2 };
    expect(sender.offer(moved, () => false)).toBe(false);
    const deliver = vi.fn(() => true);
    expect(sender.offer(moved, deliver)).toBe(true);
    expect(deliver).toHaveBeenCalledWith(moved);
  });
});
