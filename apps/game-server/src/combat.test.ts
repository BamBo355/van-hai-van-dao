import { describe, expect, it } from "vitest";
import {
  BEAST_DAMAGE,
  BEAST_MAX_HP,
  BEAST_RESPAWN_SECONDS,
  BEAST_REWARD_EXP,
  PLAYER_ATTACK_COOLDOWN_MS,
  PLAYER_RESPAWN_SECONDS,
  playerAttackDamage,
  playerMaxHp,
} from "@van-hai/shared";
import {
  newBeasts,
  newPlayerCombat,
  playerAttack,
  syncPlayerStage,
  tickCombat,
  type CombatPlayerRef,
} from "./combat.js";

const walking = (x: number, z: number) => ({ x, y: 30, z, mode: "walking" as const });

function ref(sessionId: string, x: number, z: number, stage = 1): CombatPlayerRef {
  return { sessionId, name: sessionId, pos: walking(x, z), combat: newPlayerCombat(stage) };
}

describe("combat yêu thú TASK-016", () => {
  it("máu/sát thương người chơi tăng theo tầng", () => {
    expect(playerMaxHp(1)).toBe(100);
    expect(playerMaxHp(2)).toBe(120);
    expect(playerAttackDamage(1)).toBe(12);
    expect(playerAttackDamage(9)).toBe(36);
    const combat = newPlayerCombat(1);
    combat.hp = 50;
    syncPlayerStage(combat, 2);
    expect(combat.maxHp).toBe(120);
    expect(combat.hp).toBe(70);
  });

  it("đánh trúng trong tầm trừ máu yêu thú, ngoài tầm/cooldown/bay đều bị từ chối", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    const combat = newPlayerCombat(1);
    const far = playerAttack(beasts, combat, walking(beast.x + 20, beast.z), 1, beast.id, 1000);
    expect(far.ok).toBe(false);
    expect(beast.hp).toBe(BEAST_MAX_HP);

    const flying = playerAttack(
      beasts, combat, { x: beast.x, y: 40, z: beast.z, mode: "flying" }, 1, beast.id, 1000,
    );
    expect(flying.ok).toBe(false);

    const hit = playerAttack(beasts, combat, walking(beast.x + 1, beast.z), 1, beast.id, 1000);
    expect(hit.ok).toBe(true);
    expect(hit.event?.kind).toBe("beast_hit");
    expect(beast.hp).toBe(BEAST_MAX_HP - playerAttackDamage(1));
    expect(beast.aggro).toBe(true);

    const tooFast = playerAttack(beasts, combat, walking(beast.x + 1, beast.z), 1, beast.id, 1100);
    expect(tooFast.ok).toBe(false);
    expect(beast.hp).toBe(BEAST_MAX_HP - playerAttackDamage(1));

    const unknown = playerAttack(beasts, combat, walking(beast.x, beast.z), 1, "khong-co", 5000);
    expect(unknown.ok).toBe(false);
  });

  it("hạ yêu thú nhận tu vi thưởng, yêu thú respawn đầy máu tại ổ", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    const combat = newPlayerCombat(9);
    let now = 1000;
    let last = playerAttack(beasts, combat, walking(beast.x + 1, beast.z), 9, beast.id, now);
    while (!last.killed) {
      now += PLAYER_ATTACK_COOLDOWN_MS;
      last = playerAttack(beasts, combat, walking(beast.x + 1, beast.z), 9, beast.id, now);
    }
    expect(last.rewardExp).toBe(BEAST_REWARD_EXP);
    expect(last.event?.kind).toBe("beast_killed");
    expect(beast.alive).toBe(false);

    const deadHit = playerAttack(
      beasts, combat, walking(beast.x + 1, beast.z), 9, beast.id, now + PLAYER_ATTACK_COOLDOWN_MS,
    );
    expect(deadHit.ok).toBe(false);

    tickCombat(beasts, [], 0.1, now + BEAST_RESPAWN_SECONDS * 1000 - 1);
    expect(beast.alive).toBe(false);
    tickCombat(beasts, [], 0.1, now + BEAST_RESPAWN_SECONDS * 1000);
    expect(beast.alive).toBe(true);
    expect(beast.hp).toBe(BEAST_MAX_HP);
    expect(beast.x).toBe(beast.homeX);
    expect(beast.z).toBe(beast.homeZ);
  });

  it("yêu thú đi tuần khi không ai gần, đuổi và cắn người đi bộ trong tầm aggro", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    const startX = beast.x;
    tickCombat(beasts, [], 0.1, 10_000);
    expect(beast.aggro).toBe(false);
    expect(Math.hypot(beast.x - beast.homeX, beast.z - beast.homeZ)).toBeLessThanOrEqual(4.5);
    expect(beast.x).not.toBe(startX);

    const player = ref("a", beast.x + 6, beast.z);
    tickCombat(beasts, [player], 0.1, 11_000);
    expect(beast.aggro).toBe(true);
    expect(beast.targetSessionId).toBe("a");
    expect(player.combat.hp).toBe(player.combat.maxHp);

    // Tới sát: cắn trừ máu, cooldown chặn nhịp cắn kế tiếp.
    player.pos = walking(beast.x + 1, beast.z);
    const events = tickCombat(beasts, [player], 0.1, 12_000);
    expect(events.some((e) => e.kind === "player_hit" && e.sessionId === "a")).toBe(true);
    expect(player.combat.hp).toBe(player.combat.maxHp - BEAST_DAMAGE);
    const hpAfterBite = player.combat.hp;
    tickCombat(beasts, [player], 0.1, 12_500);
    expect(player.combat.hp).toBe(hpAfterBite);
  });

  it("người bay trên cao không bị yêu thú nhắm", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    const flyer: CombatPlayerRef = {
      sessionId: "bay",
      name: "bay",
      pos: { x: beast.x + 1, y: 45, z: beast.z, mode: "flying" },
      combat: newPlayerCombat(1),
    };
    tickCombat(beasts, [flyer], 0.1, 20_000);
    expect(beast.aggro).toBe(false);
    expect(flyer.combat.hp).toBe(flyer.combat.maxHp);
  });

  it("chết trọng thương rồi hồi sinh đầy máu tại bãi đáp, không mất gì khác", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    const player = ref("a", beast.x + 1, beast.z);
    player.combat.hp = 8;
    const events = tickCombat(beasts, [player], 0.1, 30_000);
    expect(events.some((e) => e.kind === "player_died")).toBe(true);
    expect(player.combat.dead).toBe(true);
    expect(player.combat.hp).toBe(0);

    const attackWhileDead = playerAttack(beasts, player.combat, player.pos, 1, beast.id, 31_000);
    expect(attackWhileDead.ok).toBe(false);

    const early = tickCombat(beasts, [player], 0.1, 30_000 + PLAYER_RESPAWN_SECONDS * 1000 - 1);
    expect(early.some((e) => e.kind === "player_respawn")).toBe(false);
    expect(player.combat.dead).toBe(true);

    const respawn = tickCombat(beasts, [player], 0.1, 30_000 + PLAYER_RESPAWN_SECONDS * 1000);
    const event = respawn.find((e) => e.kind === "player_respawn");
    expect(event).toBeTruthy();
    expect(event?.x).toBe(0);
    expect(event?.z).toBe(-166);
    expect(player.combat.dead).toBe(false);
    expect(player.combat.hp).toBe(player.combat.maxHp);
  });

  it("ngoài combat 5 giây thì hồi máu dần", () => {
    const beasts = newBeasts();
    const player = ref("a", 0, -166);
    player.combat.hp = 50;
    player.combat.lastDamagedAt = 40_000;
    tickCombat(beasts, [player], 1, 44_000);
    expect(player.combat.hp).toBe(50);
    tickCombat(beasts, [player], 1, 45_000);
    expect(player.combat.hp).toBe(53);
  });

  it("bị kéo quá xa khỏi ổ thì yêu thú bỏ đuổi quay về", () => {
    const beasts = newBeasts();
    const beast = beasts[0]!;
    beast.x = beast.homeX + 17;
    beast.aggro = true;
    const player = ref("a", beast.x + 3, beast.z);
    tickCombat(beasts, [player], 0.1, 50_000);
    expect(beast.aggro).toBe(false);
    expect(player.combat.hp).toBe(player.combat.maxHp);
  });
});
