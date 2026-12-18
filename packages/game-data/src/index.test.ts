import { describe, expect, it } from "vitest";
import { REALMS, realmById } from "./index.js";

describe("cảnh giới", () => {
  it("có 9 cảnh giới, ID duy nhất, đúng thứ tự hạ/trung/thượng", () => {
    expect(REALMS).toHaveLength(9);
    expect(new Set(REALMS.map((r) => r.id)).size).toBe(9);
    expect(REALMS[0]?.id).toBe("luyen-khi");
    expect(REALMS.at(-1)?.id).toBe("do-kiep");
    expect(realmById("ket-dan")?.name).toBe("Kết Đan");
  });
});
