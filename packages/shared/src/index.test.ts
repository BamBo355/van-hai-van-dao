import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION, isProtocolCompatible } from "./index.js";

describe("protocol", () => {
  it("khóa protocol_version hiện tại", () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(isProtocolCompatible(1)).toBe(true);
    expect(isProtocolCompatible(999)).toBe(false);
  });
});
