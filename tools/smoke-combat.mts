import { Client, type Room } from "@colyseus/sdk";
import {
  BEAST_REWARD_EXP,
  BEAST_SPOTS,
  PLAYER_ATTACK_COOLDOWN_MS,
  ZONE_ROOM,
  ZoneState,
  type CombatEvent,
  type ProgressionUpdate,
} from "@van-hai/shared";

/**
 * Smoke combat yêu thú (TASK-016) qua Colyseus thật, hai client:
 * A đánh từ xa bị từ chối → tới gần đánh trúng (B thấy máu yêu thú giảm) →
 * yêu thú đuổi/cắn A (máu A giảm, B thấy) → A hạ yêu thú nhận tu vi →
 * yêu thú respawn → A đứng cho yêu thú cắn chết → trọng thương → hồi sinh
 * tại bãi đáp đầy máu, tu vi không mất.
 * Chạy khi game-server dev đang chạy: npx tsx tools/smoke-combat.mts
 */
export type { CombatEvent };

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

async function moveTo(room: AnyRoom, x: number, z: number) {
  room.send("presence", { x, y: 30, z, yaw: 0, pitch: 0, bank: 0, mode: "walking", speed: 0 });
  await wait(150);
}

const suffix = Math.floor(Math.random() * 9000 + 1000);
const charA = await createCharacter(`Kiem Si ${suffix}`, "xich");
const charB = await createCharacter(`Quan Sat ${suffix}`, "luc");
console.log("CREATE OK", charA.name, charB.name);

const roomA = (await new Client(endpoint).joinOrCreate(
  ZONE_ROOM, { characterId: charA.id }, ZoneState,
)) as AnyRoom;
const roomB = (await new Client(endpoint).joinOrCreate(
  ZONE_ROOM, { characterId: charB.id }, ZoneState,
)) as AnyRoom;
roomA.onMessage("welcome", () => {});
roomB.onMessage("welcome", () => {});

const combatEventsA: CombatEvent[] = [];
const combatEventsB: CombatEvent[] = [];
roomA.onMessage("combat", (event: CombatEvent) => combatEventsA.push(event));
roomB.onMessage("combat", (event: CombatEvent) => combatEventsB.push(event));
let lastProgression: ProgressionUpdate | null = null;
roomA.onMessage("progression", (update: ProgressionUpdate) => { lastProgression = update; });

await wait(500);
if (roomA.state.beasts.size !== BEAST_SPOTS.length) {
  throw new Error(`số yêu thú sai: ${roomA.state.beasts.size}`);
}
const beastId = BEAST_SPOTS[0].id;
const beast = () => roomA.state.beasts.get(beastId)!;
console.log("BEASTS OK", [...roomA.state.beasts.values()].map((b) => `${b.name} ${b.hp}/${b.maxHp}`).join(", "));

// Đánh từ xa: server từ chối, máu yêu thú không đổi.
await moveTo(roomA, 0, -166);
const hpBeforeFar = beast().hp;
roomA.send("attack", { beastId });
await wait(400);
if (beast().hp !== hpBeforeFar) throw new Error(`đánh từ xa không bị từ chối: hp ${hpBeforeFar} -> ${beast().hp}`);
const rejectNotice = combatEventsA.find((e) => e.notice && e.damage === 0);
console.log("REJECT-FAR OK", rejectNotice?.notice);

// Tới gần ổ, bám theo yêu thú đánh tới khi hạ; B phải thấy máu giảm.
let killed = false;
for (let i = 0; i < 30 && !killed; i += 1) {
  const b = beast();
  await moveTo(roomA, b.x + 1.2, b.z);
  roomA.send("attack", { beastId });
  await wait(PLAYER_ATTACK_COOLDOWN_MS + 150);
  killed = !beast().alive;
}
if (!killed) throw new Error(`không hạ được yêu thú, hp còn ${beast().hp}`);
await wait(400);
const seenByB = roomB.state.beasts.get(beastId);
if (!seenByB || seenByB.alive) throw new Error("B không thấy yêu thú đã chết");
if (!combatEventsB.some((e) => e.kind === "beast_killed")) {
  throw new Error("B không nhận sự kiện beast_killed");
}
console.log("KILL OK", beast().name, "B thấy chết + sự kiện");
if (!lastProgression || (lastProgression as ProgressionUpdate).cultivationExp < BEAST_REWARD_EXP) {
  throw new Error(`không nhận tu vi thưởng: ${JSON.stringify(lastProgression)}`);
}
const expAfterKill = (lastProgression as ProgressionUpdate).cultivationExp;
console.log("REWARD OK tu vi", expAfterKill);

// Yêu thú cắn lại trong lúc đánh: máu A phải từng giảm (hoặc đã hồi).
const ownA = () => roomA.state.players.get(roomA.sessionId)!;
const bitten = combatEventsA.some((e) => e.kind === "player_hit" && e.sessionId === roomA.sessionId);
console.log(bitten ? "BEAST-BITE OK yêu thú đã cắn A" : "BEAST-BITE SKIP chưa kịp cắn");

// Chờ yêu thú respawn (20s) rồi đứng yên cho nó cắn chết.
console.log("chờ yêu thú respawn…");
for (let i = 0; i < 60 && !beast().alive; i += 1) await wait(500);
if (!beast().alive || beast().hp !== beast().maxHp) {
  throw new Error(`yêu thú không respawn đầy máu: alive=${beast().alive} hp=${beast().hp}`);
}
console.log("BEAST-RESPAWN OK", beast().name, `${beast().hp}/${beast().maxHp}`);

// Bám sát yêu thú, không đánh lại, chờ trọng thương rồi hồi sinh bãi đáp.
let died = false;
for (let i = 0; i < 90 && !died; i += 1) {
  const b = beast();
  await moveTo(roomA, b.x + 1, b.z);
  await wait(600);
  died = ownA().dead;
}
if (!died) throw new Error(`A không trọng thương, máu còn ${ownA().hp}`);
console.log("PLAYER-DIED OK máu", ownA().hp, "B thấy dead:", roomB.state.players.get(roomA.sessionId)?.dead);

for (let i = 0; i < 30 && ownA().dead; i += 1) await wait(500);
if (ownA().dead) throw new Error("A không hồi sinh");
if (ownA().hp !== ownA().maxHp) throw new Error(`hồi sinh không đầy máu: ${ownA().hp}/${ownA().maxHp}`);
if (Math.hypot(ownA().x - 0, ownA().z + 166) > 1) {
  throw new Error(`hồi sinh sai vị trí: ${ownA().x},${ownA().z}`);
}
console.log("PLAYER-RESPAWN OK tại bãi đáp, máu", `${ownA().hp}/${ownA().maxHp}`);

const restored = (await (await fetch(`${apiBase}/characters/${charA.id}`)).json()) as {
  character: { cultivationExp: number };
};
if (restored.character.cultivationExp < expAfterKill) {
  throw new Error(`chết làm mất tu vi: ${expAfterKill} -> ${restored.character.cultivationExp}`);
}
console.log("EXP-KEPT OK tu vi giữ", restored.character.cultivationExp);

await roomA.leave();
await roomB.leave();
await wait(100);
process.exit(0);
