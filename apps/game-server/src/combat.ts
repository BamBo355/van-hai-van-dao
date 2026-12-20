import {
  BEAST_AGGRO_RADIUS,
  BEAST_ATTACK_COOLDOWN_MS,
  BEAST_ATTACK_RANGE,
  BEAST_CHASE_SPEED,
  BEAST_DAMAGE,
  BEAST_LEASH_RADIUS,
  BEAST_MAX_HP,
  BEAST_PATROL_RADIUS,
  BEAST_PATROL_SPEED,
  BEAST_RESPAWN_SECONDS,
  BEAST_REWARD_EXP,
  BEAST_SPOTS,
  ISLAND_SURFACE_Y,
  PLAYER_ATTACK_COOLDOWN_MS,
  PLAYER_ATTACK_RANGE,
  PLAYER_REGEN_DELAY_MS,
  PLAYER_REGEN_PER_SECOND,
  PLAYER_RESPAWN_SECONDS,
  RESPAWN_POINT,
  beastSpotById,
  playerAttackDamage,
  playerMaxHp,
  type CombatEvent,
  type PlayerMode,
} from "@van-hai/shared";

/**
 * Logic combat yêu thú (TASK-016), thuần để test.
 * Server authoritative: client chỉ gửi ý định đánh một yêu thú,
 * server kiểm tra tầm/cooldown/mode theo vị trí server đang giữ.
 * AI yêu thú chạy theo nhịp tick của ZoneRoom (10 Hz).
 */
export interface CombatActorPosition {
  x: number;
  y: number;
  z: number;
  mode: PlayerMode;
}

export interface PlayerCombatState {
  hp: number;
  maxHp: number;
  dead: boolean;
  /** Thời điểm (ms) hồi sinh, 0 khi còn sống. */
  respawnAt: number;
  lastAttackAt: number;
  lastDamagedAt: number;
}

export interface BeastEntity {
  id: string;
  name: string;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  aggro: boolean;
  targetSessionId: string | null;
  attackReadyAt: number;
  respawnAt: number;
  patrolPhase: number;
}

export function newPlayerCombat(stage: number): PlayerCombatState {
  const maxHp = playerMaxHp(stage);
  return { hp: maxHp, maxHp, dead: false, respawnAt: 0, lastAttackAt: 0, lastDamagedAt: 0 };
}

/** Tầng tăng: máu tối đa tăng theo, cộng phần chênh vào máu hiện tại. */
export function syncPlayerStage(combat: PlayerCombatState, stage: number): void {
  const nextMax = playerMaxHp(stage);
  if (nextMax > combat.maxHp) combat.hp = Math.min(nextMax, combat.hp + (nextMax - combat.maxHp));
  combat.maxHp = nextMax;
  combat.hp = Math.min(combat.hp, combat.maxHp);
}

export function newBeasts(): BeastEntity[] {
  return BEAST_SPOTS.map((spot, index) => ({
    id: spot.id,
    name: spot.name,
    homeX: spot.x,
    homeZ: spot.z,
    x: spot.x,
    z: spot.z,
    yaw: 0,
    hp: BEAST_MAX_HP,
    maxHp: BEAST_MAX_HP,
    alive: true,
    aggro: false,
    targetSessionId: null,
    attackReadyAt: 0,
    respawnAt: 0,
    patrolPhase: index * 1.7,
  }));
}

function distanceXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

/** Người chơi có thể bị yêu thú nhắm: đi bộ trên mặt đảo, còn sống. */
function targetable(pos: CombatActorPosition, combat: PlayerCombatState): boolean {
  return !combat.dead && pos.mode === "walking" && Math.abs(pos.y - ISLAND_SURFACE_Y) <= 4;
}

export interface AttackResult {
  ok: boolean;
  /** Thông báo từ chối cho riêng người đánh, nếu có. */
  notice?: string;
  event?: CombatEvent;
  /** Yêu thú chết bởi đòn này: tu vi thưởng cho người kết liễu. */
  rewardExp: number;
  killed: boolean;
}

/**
 * Một đòn đánh thường của người chơi lên yêu thú.
 * Từ chối khi: yêu thú không tồn tại/đã chết, người đánh đã chết,
 * không đi bộ trên đảo, ngoài tầm, hoặc chưa hết cooldown.
 */
export function playerAttack(
  beasts: BeastEntity[],
  combat: PlayerCombatState,
  pos: CombatActorPosition,
  stage: number,
  beastId: unknown,
  now: number,
): AttackResult {
  const reject = (notice: string): AttackResult => ({ ok: false, notice, rewardExp: 0, killed: false });
  const spot = beastSpotById(beastId);
  const beast = spot ? beasts.find((b) => b.id === spot.id) : undefined;
  if (!beast) return reject("Yêu thú không tồn tại.");
  if (combat.dead) return reject("Đạo hữu đang trọng thương, chờ hồi sinh.");
  if (!targetable(pos, combat)) return reject("Chỉ đánh được khi đi bộ trên đảo.");
  if (!beast.alive) return reject(`${beast.name} đã bị hạ, chờ nó hồi sinh.`);
  if (now - combat.lastAttackAt < PLAYER_ATTACK_COOLDOWN_MS) {
    return reject("Đòn đánh chưa hồi, chờ một nhịp.");
  }
  if (distanceXZ(pos.x, pos.z, beast.x, beast.z) > PLAYER_ATTACK_RANGE) {
    return reject(`Đứng gần ${beast.name} rồi mới đánh trúng được.`);
  }
  combat.lastAttackAt = now;
  const damage = playerAttackDamage(stage);
  beast.hp = Math.max(0, beast.hp - damage);
  beast.aggro = true;
  const killed = beast.hp <= 0;
  if (killed) {
    beast.alive = false;
    beast.aggro = false;
    beast.targetSessionId = null;
    beast.respawnAt = now + BEAST_RESPAWN_SECONDS * 1000;
  }
  return {
    ok: true,
    rewardExp: killed ? BEAST_REWARD_EXP : 0,
    killed,
    event: {
      kind: killed ? "beast_killed" : "beast_hit",
      beastId: beast.id,
      damage,
      x: beast.x,
      y: ISLAND_SURFACE_Y,
      z: beast.z,
      ...(killed
        ? { notice: `Hạ ${beast.name}, nhận ${BEAST_REWARD_EXP} tu vi.` }
        : {}),
    },
  };
}

export interface CombatPlayerRef {
  sessionId: string;
  name: string;
  pos: CombatActorPosition;
  combat: PlayerCombatState;
}

function moveToward(beast: BeastEntity, tx: number, tz: number, speed: number, dt: number): void {
  const dx = tx - beast.x;
  const dz = tz - beast.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return;
  const step = Math.min(dist, speed * dt);
  beast.x += (dx / dist) * step;
  beast.z += (dz / dist) * step;
  // yaw khớp quy ước client: hướng mặt (sin yaw, -cos yaw).
  beast.yaw = Math.atan2(dx, -dz);
}

/**
 * Một nhịp AI yêu thú + hồi máu/hồi sinh người chơi.
 * Trả các sự kiện để ZoneRoom phát cho cả zone.
 */
export function tickCombat(
  beasts: BeastEntity[],
  players: CombatPlayerRef[],
  dtSeconds: number,
  now: number,
): CombatEvent[] {
  const events: CombatEvent[] = [];

  for (const player of players) {
    const combat = player.combat;
    if (combat.dead) {
      if (now >= combat.respawnAt) {
        combat.dead = false;
        combat.hp = combat.maxHp;
        combat.respawnAt = 0;
        combat.lastDamagedAt = 0;
        // Cập nhật luôn vị trí trong nhịp này để yêu thú không cắn lại
        // ngay tại chỗ chết trước khi ZoneRoom dời state.
        player.pos = { x: RESPAWN_POINT.x, y: RESPAWN_POINT.y, z: RESPAWN_POINT.z, mode: "walking" };
        events.push({
          kind: "player_respawn",
          sessionId: player.sessionId,
          damage: 0,
          x: RESPAWN_POINT.x,
          y: RESPAWN_POINT.y,
          z: RESPAWN_POINT.z,
          notice: "Đạo hữu tỉnh lại tại bãi đáp Thanh Khê Đảo, máu đã đầy.",
        });
      }
      continue;
    }
    // Hồi máu ngoài combat.
    if (
      combat.hp < combat.maxHp &&
      combat.lastDamagedAt > 0 &&
      now - combat.lastDamagedAt >= PLAYER_REGEN_DELAY_MS
    ) {
      combat.hp = Math.min(combat.maxHp, combat.hp + PLAYER_REGEN_PER_SECOND * dtSeconds);
    }
  }

  for (const beast of beasts) {
    if (!beast.alive) {
      if (now >= beast.respawnAt) {
        beast.alive = true;
        beast.hp = beast.maxHp;
        beast.x = beast.homeX;
        beast.z = beast.homeZ;
        beast.aggro = false;
        beast.targetSessionId = null;
      }
      continue;
    }

    // Chọn mục tiêu: người đi bộ gần nhất trong bán kính aggro,
    // hoặc người vừa đánh nó (aggro giữ tới khi leash/chết/mục tiêu rời đảo).
    let target: CombatPlayerRef | null = null;
    let targetDist = Infinity;
    for (const player of players) {
      if (!targetable(player.pos, player.combat)) continue;
      const dist = distanceXZ(beast.x, beast.z, player.pos.x, player.pos.z);
      if (dist < targetDist) {
        targetDist = dist;
        target = player;
      }
    }
    const leashDist = distanceXZ(beast.x, beast.z, beast.homeX, beast.homeZ);
    const chasing =
      target !== null &&
      leashDist <= BEAST_LEASH_RADIUS &&
      (targetDist <= BEAST_AGGRO_RADIUS || beast.aggro);

    if (chasing && target) {
      beast.aggro = true;
      beast.targetSessionId = target.sessionId;
      if (targetDist > BEAST_ATTACK_RANGE) {
        moveToward(beast, target.pos.x, target.pos.z, BEAST_CHASE_SPEED, dtSeconds);
      } else {
        beast.yaw = Math.atan2(target.pos.x - beast.x, -(target.pos.z - beast.z));
        if (now >= beast.attackReadyAt) {
          beast.attackReadyAt = now + BEAST_ATTACK_COOLDOWN_MS;
          const combat = target.combat;
          combat.hp = Math.max(0, combat.hp - BEAST_DAMAGE);
          combat.lastDamagedAt = now;
          const died = combat.hp <= 0;
          if (died) {
            combat.dead = true;
            combat.respawnAt = now + PLAYER_RESPAWN_SECONDS * 1000;
            beast.aggro = false;
            beast.targetSessionId = null;
          }
          events.push({
            kind: died ? "player_died" : "player_hit",
            beastId: beast.id,
            sessionId: target.sessionId,
            damage: BEAST_DAMAGE,
            x: target.pos.x,
            y: ISLAND_SURFACE_Y,
            z: target.pos.z,
            ...(died
              ? {
                  notice: `Đạo hữu trọng thương dưới vuốt ${beast.name}, ${PLAYER_RESPAWN_SECONDS} giây nữa hồi sinh tại bãi đáp.`,
                }
              : {}),
          });
        }
      }
    } else {
      // Hết mục tiêu hoặc bị kéo quá xa khỏi ổ: quay về tuần quanh điểm gốc, hồi đầy máu khi về ổ.
      beast.aggro = false;
      beast.targetSessionId = null;
      const angle = now / 6000 + beast.patrolPhase;
      const wx = beast.homeX + Math.cos(angle) * BEAST_PATROL_RADIUS;
      const wz = beast.homeZ + Math.sin(angle) * BEAST_PATROL_RADIUS;
      moveToward(beast, wx, wz, BEAST_PATROL_SPEED, dtSeconds);
      if (leashDist <= BEAST_PATROL_RADIUS + 1 && beast.hp < beast.maxHp) {
        beast.hp = Math.min(beast.maxHp, beast.hp + 5 * dtSeconds);
      }
    }
  }
  return events;
}
