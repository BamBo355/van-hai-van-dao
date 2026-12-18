import { Client } from "@colyseus/sdk";
import { ZONE_ROOM, ZoneState } from "@van-hai/shared";

/**
 * Smoke đồng bộ hai người chơi (TASK-010): nối 2 client thật vào cùng zone,
 * A gửi vị trí, B phải nhận qua state; A rời, B phải thấy A biến mất.
 * Chạy khi game-server dev đang chạy: npx tsx tools/smoke-zone.mts
 */
const endpoint = process.env.GAME_SERVER_URL ?? "ws://localhost:2567";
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

const clientA = new Client(endpoint);
const clientB = new Client(endpoint);
const roomA = await timeout(clientA.joinOrCreate(ZONE_ROOM, {}, ZoneState), "A join");
const roomB = await timeout(clientB.joinOrCreate(ZONE_ROOM, {}, ZoneState), "B join");
roomA.onMessage("welcome", () => {});
roomB.onMessage("welcome", () => {});
console.log("JOIN OK", roomA.sessionId, roomB.sessionId);

const sawA = new Promise<{ name: string; x: number }>((resolve) => {
  roomB.onStateChange((state) => {
    const other = state.players.get(roomA.sessionId);
    if (other && Math.abs(other.x - 42) < 0.01) resolve({ name: other.name, x: other.x });
  });
});
roomA.send("presence", { x: 42, y: 33, z: -100, yaw: 1.2, pitch: 0.1, bank: -0.3, mode: "flying", speed: 28 });
const seen = await timeout(sawA, "B thấy vị trí A");
console.log("SYNC OK", JSON.stringify(seen));

const sawLeave = new Promise<void>((resolve) => {
  roomB.onStateChange((state) => {
    if (!state.players.has(roomA.sessionId)) resolve();
  });
});
await roomA.leave();
await timeout(sawLeave, "B thấy A rời");
console.log("LEAVE OK");
await roomB.leave();
await wait(100);
process.exit(0);
