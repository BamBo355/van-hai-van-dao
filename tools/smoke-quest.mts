import { Client, type Room } from "@colyseus/sdk";
import {
  HERB_SPOTS,
  MEDITATION_SPOT,
  NPC_POSITION,
  QUEST_REWARD_EXP,
  ZONE_ROOM,
  ZoneState,
  type ProgressionUpdate,
} from "@van-hai/shared";

/**
 * Smoke vòng nhiệm vụ + tu luyện (TASK-013) qua Colyseus thật:
 * hái chưa nhận bị từ chối → nhận ở Trưởng thôn → hái xa/trùng bị từ chối →
 * hái đủ 3 → trả nhiệm vụ đột phá tầng 2 → tọa thiền cộng tu vi, di chuyển dừng →
 * rời phòng vào lại khôi phục tu vi/tiến độ; client B thấy cảnh giới tầng 2 của A.
 * Chạy khi game-server dev đang chạy: npx tsx tools/smoke-quest.mts
 */
export type { ProgressionUpdate };

const endpoint = process.env.GAME_SERVER_URL ?? "ws://localhost:2567";
const apiBase = endpoint.replace(/^ws/, "http");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

type AnyRoom = Room<unknown, ZoneState>;

/** Gửi một hành động và chờ đúng một message progression trả về. */
function act(room: AnyRoom, type: string, payload: Record<string, unknown> = {}): Promise<ProgressionUpdate> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout chờ progression sau ${type}`)), 8000);
    const handler = (update: ProgressionUpdate) => {
      clearTimeout(timer);
      resolve(update);
    };
    room.onMessage("progression", handler);
    room.send(type, payload);
  });
}

async function moveTo(room: AnyRoom, x: number, z: number) {
  room.send("presence", { x, y: 30, z, yaw: 0, pitch: 0, bank: 0, mode: "walking", speed: 0 });
  await wait(150); // qua nhịp giới hạn presence 20 Hz của server
}

const suffix = Math.floor(Math.random() * 9000 + 1000);
const charA = await createCharacter(`Tu Si ${suffix}`, "tu");
const charB = await createCharacter(`Quan Sat ${suffix}`, "luc");
console.log("CREATE OK", charA.name, charB.name);

const roomA = (await new Client(endpoint).joinOrCreate(
  ZONE_ROOM,
  { characterId: charA.id },
  ZoneState,
)) as AnyRoom;
const roomB = (await new Client(endpoint).joinOrCreate(
  ZONE_ROOM,
  { characterId: charB.id },
  ZoneState,
)) as AnyRoom;
roomA.onMessage("welcome", () => {});
roomB.onMessage("welcome", () => {});
// Kênh combat phát cả zone (TASK-016): đăng ký để SDK không cảnh báo.
roomA.onMessage("combat", () => {});
roomB.onMessage("combat", () => {});
console.log("JOIN OK", roomA.sessionId, roomB.sessionId);

// Hái khi chưa nhận nhiệm vụ: server phải từ chối, tiến độ giữ 0.
await moveTo(roomA, HERB_SPOTS[0].x, HERB_SPOTS[0].z);
let update = await act(roomA, "quest_harvest", { herbId: HERB_SPOTS[0].id });
if (update.questState !== "none" || update.questProgress !== 0) {
  throw new Error(`hái chưa nhận không bị từ chối: ${JSON.stringify(update)}`);
}
console.log("REJECT-NO-QUEST OK", update.notice);

// Nhận nhiệm vụ từ xa bị từ chối; tới gần Trưởng thôn mới nhận được.
update = await act(roomA, "quest_accept");
if (update.questState !== "none") throw new Error(`nhận từ xa không bị từ chối: ${JSON.stringify(update)}`);
await moveTo(roomA, NPC_POSITION.x, NPC_POSITION.z + 2);
update = await act(roomA, "quest_accept");
if (update.questState !== "active") throw new Error(`nhận nhiệm vụ thất bại: ${JSON.stringify(update)}`);
console.log("ACCEPT OK", update.notice);

// Hái từ xa bị từ chối.
update = await act(roomA, "quest_harvest", { herbId: HERB_SPOTS[0].id });
if (update.questProgress !== 0) throw new Error(`hái từ xa không bị từ chối: ${JSON.stringify(update)}`);
console.log("REJECT-FAR OK", update.notice);

// Hái đủ 3 cây; hái trùng cây đầu bị từ chối.
for (let i = 0; i < HERB_SPOTS.length; i += 1) {
  await moveTo(roomA, HERB_SPOTS[i]!.x, HERB_SPOTS[i]!.z);
  update = await act(roomA, "quest_harvest", { herbId: HERB_SPOTS[i]!.id });
  if (update.questProgress !== i + 1) throw new Error(`hái cây ${i} sai tiến độ: ${JSON.stringify(update)}`);
  console.log(`HARVEST ${i + 1}/3 OK`, update.notice);
}
update = await act(roomA, "quest_harvest", { herbId: HERB_SPOTS[2].id });
if (update.questProgress !== 3) throw new Error(`hái trùng không bị từ chối: ${JSON.stringify(update)}`);
console.log("REJECT-DUPLICATE OK", update.notice);

// Trả nhiệm vụ: tu vi = ngưỡng tầng 2, đột phá.
await moveTo(roomA, NPC_POSITION.x, NPC_POSITION.z + 2);
update = await act(roomA, "quest_turn_in");
if (update.questState !== "done" || update.cultivationExp !== QUEST_REWARD_EXP || update.realmStage !== 2) {
  throw new Error(`trả nhiệm vụ sai: ${JSON.stringify(update)}`);
}
console.log("TURN-IN + BREAKTHROUGH OK", update.notice);

// B phải thấy cảnh giới tầng 2 của A qua state.
await wait(300);
const seenByB = roomB.state.players.get(roomA.sessionId);
if (!seenByB || seenByB.realmStage !== 2) {
  throw new Error(`B không thấy tầng 2 của A: realmStage=${seenByB?.realmStage}`);
}
console.log("REMOTE-REALM OK", seenByB.name, "tầng", seenByB.realmStage);

// Tọa thiền: ngồi đúng vòng, chờ tick cộng tu vi; di chuyển thì dừng.
await moveTo(roomA, MEDITATION_SPOT.x, MEDITATION_SPOT.z);
update = await act(roomA, "meditate_start");
if (!update.meditating) throw new Error(`tọa thiền không bắt đầu: ${JSON.stringify(update)}`);
const expBefore = update.cultivationExp;
await wait(2300);
const restoredMid = (await (await fetch(`${apiBase}/characters/${charA.id}`)).json()) as {
  character: { cultivationExp: number; questState: string; questProgress: number; realmStage: number };
};
if (restoredMid.character.cultivationExp <= expBefore) {
  throw new Error(`tọa thiền không cộng tu vi/lưu DB: ${JSON.stringify(restoredMid.character)}`);
}
console.log("MEDITATE OK tu vi", expBefore, "->", restoredMid.character.cultivationExp);
await moveTo(roomA, MEDITATION_SPOT.x + 4, MEDITATION_SPOT.z);
await wait(1300);
const afterMove = (await (await fetch(`${apiBase}/characters/${charA.id}`)).json()) as typeof restoredMid;
const expAfterStop = afterMove.character.cultivationExp;
await wait(1300);
const afterWait = (await (await fetch(`${apiBase}/characters/${charA.id}`)).json()) as typeof restoredMid;
if (afterWait.character.cultivationExp !== expAfterStop) {
  throw new Error(
    `di chuyển rồi tu vi vẫn tăng: ${expAfterStop} -> ${afterWait.character.cultivationExp}`,
  );
}
console.log("MEDITATE-STOP OK tu vi giữ", expAfterStop);

// Rời phòng, vào lại: khôi phục tu vi/tầng/tiến độ.
await roomA.leave();
await wait(300);
const restored = (await (await fetch(`${apiBase}/characters/${charA.id}`)).json()) as typeof restoredMid;
const c = restored.character;
if (c.questState !== "done" || c.questProgress !== 3 || c.realmStage !== 2 || c.cultivationExp < QUEST_REWARD_EXP) {
  throw new Error(`khôi phục tiến trình sai: ${JSON.stringify(c)}`);
}
console.log("RESTORE OK", JSON.stringify(c));
await roomB.leave();
await wait(100);
process.exit(0);
