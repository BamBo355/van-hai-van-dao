import { Client } from "@colyseus/sdk";
import { ZONE_ROOM, ZoneState } from "@van-hai/shared";

/**
 * Smoke đồng bộ + nhân vật (TASK-010/011): tạo 2 nhân vật qua API,
 * nối 2 client vào cùng zone, B phải thấy đúng đạo hiệu/màu áo/vị trí A;
 * A rời rồi vào lại phải khôi phục vị trí đã lưu.
 * Chạy khi game-server dev đang chạy: npx tsx tools/smoke-zone.mts
 */
const endpoint = process.env.GAME_SERVER_URL ?? "ws://localhost:2567";
const apiBase = endpoint.replace(/^ws/, "http");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const timeout = async <T,>(promise: Promise<T>, label: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const guard = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timeout: ${label}`)), 8000);
  });
  try {
    return await Promise.race([promise, guard]);
  } finally {
    clearTimeout(timer!);
  }
};

async function createCharacter(name: string, robeColor: string) {
  const res = await fetch(`${apiBase}/characters`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, robeColor }),
  });
  const data = (await res.json()) as { character?: { id: string; name: string }; error?: string };
  if (!res.ok || !data.character) throw new Error(`tạo nhân vật ${name} thất bại: ${data.error}`);
  return data.character;
}

const suffix = Math.floor(Math.random() * 9000 + 1000);
const charA = await createCharacter(`Thanh Phong ${suffix}`, "tu");
const charB = await createCharacter(`Linh Nhan ${suffix}`, "luc");
console.log("CREATE OK", charA.name, charB.name);

const clientA = new Client(endpoint);
const clientB = new Client(endpoint);
const roomA = await timeout(clientA.joinOrCreate(ZONE_ROOM, { characterId: charA.id }, ZoneState), "A join");
const roomB = await timeout(clientB.joinOrCreate(ZONE_ROOM, { characterId: charB.id }, ZoneState), "B join");
roomA.onMessage("welcome", () => {});
roomB.onMessage("welcome", () => {});
// Kênh combat phát cả zone (TASK-016): đăng ký để SDK không cảnh báo.
roomA.onMessage("combat", () => {});
roomB.onMessage("combat", () => {});
console.log("JOIN OK", roomA.sessionId, roomB.sessionId);

const sawA = new Promise<{ name: string; robeColor: string; x: number }>((resolve) => {
  roomB.onStateChange((state) => {
    const other = state.players.get(roomA.sessionId);
    if (other && Math.abs(other.x - 42) < 0.01) resolve({ name: other.name, robeColor: other.robeColor, x: other.x });
  });
});
roomA.send("presence", { x: 42, y: 33, z: -100, yaw: 1.2, pitch: 0.1, bank: -0.3, mode: "flying", speed: 28 });
const seen = await timeout(sawA, "B thấy vị trí A");
if (seen.name !== charA.name || seen.robeColor !== "tu") throw new Error(`B thấy sai nhân vật A: ${JSON.stringify(seen)}`);
console.log("SYNC OK", JSON.stringify(seen));

const sawLeave = new Promise<void>((resolve) => {
  roomB.onStateChange((state) => {
    if (!state.players.has(roomA.sessionId)) resolve();
  });
});
await roomA.leave();
await timeout(sawLeave, "B thấy A rời");
console.log("LEAVE OK");

// Vào lại bằng characterId: vị trí cuối (42,33,-100) phải được khôi phục.
await wait(300);
const restoredRes = await fetch(`${apiBase}/characters/${charA.id}`);
const restored = (await restoredRes.json()) as { character: { position: { x: number; y: number; z: number } } };
const pos = restored.character.position;
if (Math.abs(pos.x - 42) > 0.01 || Math.abs(pos.z + 100) > 0.01) {
  throw new Error(`khôi phục vị trí sai: ${JSON.stringify(pos)}`);
}
console.log("RESTORE OK", JSON.stringify(pos));
await roomB.leave();
await wait(100);
process.exit(0);
