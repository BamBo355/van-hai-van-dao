export interface Realm {
  id: string;
  name: string;
  group: "ha" | "trung" | "thuong";
  unlocks: string;
}

export const REALMS: readonly Realm[] = [
  { id: "luyen-khi", name: "Luyện Khí", group: "ha", unlocks: "Khinh công ngắn" },
  { id: "truc-co", name: "Trúc Cơ", group: "ha", unlocks: "Ngự kiếm ngắn" },
  { id: "ket-dan", name: "Kết Đan", group: "ha", unlocks: "Bay xa, đan hỏa, động phủ cơ bản" },
  { id: "nguyen-anh", name: "Nguyên Anh", group: "trung", unlocks: "Nguyên thần xuất khiếu" },
  { id: "hoa-than", name: "Hóa Thần", group: "trung", unlocks: "Dịch chuyển ngắn" },
  { id: "luyen-hu", name: "Luyện Hư", group: "trung", unlocks: "Bí cảnh không gian" },
  { id: "hop-the", name: "Hợp Thể", group: "thuong", unlocks: "Kỹ năng diện rộng" },
  { id: "dai-thua", name: "Đại Thừa", group: "thuong", unlocks: "Chuẩn bị độ kiếp" },
  { id: "do-kiep", name: "Độ Kiếp", group: "thuong", unlocks: "Phi thăng" },
] as const;

export function realmById(id: string): Realm | undefined {
  return REALMS.find((realm) => realm.id === id);
}
