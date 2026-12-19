import {
  HERB_PICK_RADIUS,
  ISLAND_SURFACE_Y,
  MEDITATION_FULL_RATE_SECONDS,
  meditationExpGain,
  MEDITATION_RADIUS,
  MEDITATION_SPOT,
  NPC_POSITION,
  NPC_TALK_RADIUS,
  QUEST_HERB_COUNT,
  QUEST_NAME,
  QUEST_REWARD_EXP,
  cultivationStage,
  herbSpotById,
  realmLabelForExp,
  type PlayerMode,
  type ProgressionUpdate,
} from "@van-hai/shared";
import {
  normalizeProgression,
  type CharacterProgression,
} from "./persistence/characters.js";

/**
 * Logic nhiệm vụ "Linh thảo đầu mùa" + tọa thiền (TASK-013), thuần để test.
 * Server authoritative: mọi hành động kiểm tra trạng thái + khoảng cách
 * theo vị trí server đang giữ, client chỉ gửi ý định.
 */
export interface QuestActorPosition {
  x: number;
  y: number;
  z: number;
  mode: PlayerMode;
}

export interface QuestSessionState {
  progression: CharacterProgression;
  meditating: boolean;
  /** Vị trí bắt đầu tọa thiền để phát hiện di chuyển mà dừng. */
  meditationAnchor: { x: number; z: number } | null;
  /** Số giây đã tọa thiền liên tục, để giảm tốc sau 60s (TASK-014). */
  meditationSeconds: number;
}

export interface QuestActionResult {
  ok: boolean;
  /** Tiến trình có thay đổi cần lưu DB ngay hay không. */
  changed: boolean;
  update: ProgressionUpdate;
}

export function newQuestSession(progression: CharacterProgression): QuestSessionState {
  return { progression: normalizeProgression(progression), meditating: false, meditationAnchor: null, meditationSeconds: 0 };
}

function toUpdate(session: QuestSessionState, notice?: string, breakthrough = false): ProgressionUpdate {
  const p = session.progression;
  return {
    cultivationExp: p.cultivationExp,
    realmStage: cultivationStage(p.cultivationExp),
    questState: p.questState,
    questProgress: p.questProgress,
    harvestedHerbs: [...p.harvestedHerbs],
    meditating: session.meditating,
    meditationSlowed: session.meditating && session.meditationSeconds >= MEDITATION_FULL_RATE_SECONDS,
    ...(notice ? { notice } : {}),
    ...(breakthrough ? { breakthrough: true } : {}),
  };
}

function reject(session: QuestSessionState, notice: string): QuestActionResult {
  return { ok: false, changed: false, update: toUpdate(session, notice) };
}

function accept(
  session: QuestSessionState,
  notice: string,
  stageBefore: number,
): QuestActionResult {
  const stageAfter = cultivationStage(session.progression.cultivationExp);
  const breakthrough = stageAfter > stageBefore;
  const text = breakthrough
    ? `${notice} Đột phá ${realmLabelForExp(session.progression.cultivationExp)}!`
    : notice;
  return { ok: true, changed: true, update: toUpdate(session, text, breakthrough) };
}

function distanceXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

/** Đứng đi bộ trên mặt đảo, đủ gần một điểm cố định. */
function nearOnIsland(pos: QuestActorPosition, spot: { x: number; z: number }, radius: number): boolean {
  return (
    pos.mode === "walking" &&
    Math.abs(pos.y - ISLAND_SURFACE_Y) <= 4 &&
    distanceXZ(pos.x, pos.z, spot.x, spot.z) <= radius
  );
}

export function acceptQuest(session: QuestSessionState, pos: QuestActorPosition): QuestActionResult {
  if (session.progression.questState !== "none") {
    return reject(session, "Đạo hữu đã nhận nhiệm vụ này rồi.");
  }
  if (!nearOnIsland(pos, NPC_POSITION, NPC_TALK_RADIUS)) {
    return reject(session, "Hãy tới gần Trưởng thôn để nhận nhiệm vụ.");
  }
  const stageBefore = cultivationStage(session.progression.cultivationExp);
  session.progression = normalizeProgression({ ...session.progression, questState: "active" });
  return accept(
    session,
    `Đã nhận nhiệm vụ "${QUEST_NAME}": hái ${QUEST_HERB_COUNT} cây Thanh Linh Thảo quanh đảo.`,
    stageBefore,
  );
}

export function harvestHerb(
  session: QuestSessionState,
  pos: QuestActorPosition,
  herbId: unknown,
): QuestActionResult {
  const spot = herbSpotById(herbId);
  if (!spot) return reject(session, "Cây linh thảo không tồn tại.");
  if (session.progression.questState === "none") {
    return reject(session, "Chưa nhận nhiệm vụ — hãy gặp Trưởng thôn trước đã.");
  }
  if (session.progression.questState === "done") {
    return reject(session, "Nhiệm vụ đã hoàn thành, linh thảo để dành cho đạo hữu khác.");
  }
  if (session.progression.harvestedHerbs.includes(spot.id)) {
    return reject(session, "Cây này đạo hữu đã hái rồi.");
  }
  if (!nearOnIsland(pos, spot, HERB_PICK_RADIUS)) {
    return reject(session, "Đứng gần cây Thanh Linh Thảo rồi mới hái được.");
  }
  const stageBefore = cultivationStage(session.progression.cultivationExp);
  const harvestedHerbs = [...session.progression.harvestedHerbs, spot.id];
  session.progression = normalizeProgression({ ...session.progression, harvestedHerbs });
  const progress = session.progression.questProgress;
  return accept(
    session,
    progress >= QUEST_HERB_COUNT
      ? `Đã hái đủ ${QUEST_HERB_COUNT}/${QUEST_HERB_COUNT} cây — quay lại gặp Trưởng thôn trả nhiệm vụ.`
      : `Đã hái Thanh Linh Thảo (${progress}/${QUEST_HERB_COUNT}).`,
    stageBefore,
  );
}

export function turnInQuest(session: QuestSessionState, pos: QuestActorPosition): QuestActionResult {
  if (session.progression.questState === "none") {
    return reject(session, "Đạo hữu chưa nhận nhiệm vụ nào.");
  }
  if (session.progression.questState === "done") {
    return reject(session, "Nhiệm vụ đã trả rồi.");
  }
  if (session.progression.questProgress < QUEST_HERB_COUNT) {
    return reject(
      session,
      `Chưa đủ linh thảo (${session.progression.questProgress}/${QUEST_HERB_COUNT}).`,
    );
  }
  if (!nearOnIsland(pos, NPC_POSITION, NPC_TALK_RADIUS)) {
    return reject(session, "Hãy tới gần Trưởng thôn để trả nhiệm vụ.");
  }
  const stageBefore = cultivationStage(session.progression.cultivationExp);
  session.progression = normalizeProgression({
    ...session.progression,
    questState: "done",
    cultivationExp: session.progression.cultivationExp + QUEST_REWARD_EXP,
  });
  return accept(
    session,
    `Trưởng thôn nhận linh thảo, truyền cho đạo hữu ${QUEST_REWARD_EXP} tu vi.`,
    stageBefore,
  );
}

export function startMeditation(
  session: QuestSessionState,
  pos: QuestActorPosition,
): QuestActionResult {
  if (session.meditating) return reject(session, "Đạo hữu đang tọa thiền rồi.");
  if (!nearOnIsland(pos, MEDITATION_SPOT, MEDITATION_RADIUS)) {
    return reject(session, "Hãy đứng trong vòng tọa thiền cạnh Trưởng thôn.");
  }
  session.meditating = true;
  session.meditationAnchor = { x: pos.x, z: pos.z };
  session.meditationSeconds = 0;
  return {
    ok: true,
    changed: false,
    update: toUpdate(session, "Ngồi xuống tọa thiền, linh khí chậm rãi vào đan điền…"),
  };
}

export function stopMeditation(session: QuestSessionState, notice?: string): QuestActionResult {
  const was = session.meditating;
  session.meditating = false;
  session.meditationAnchor = null;
  session.meditationSeconds = 0;
  return {
    ok: was,
    changed: false,
    update: toUpdate(session, notice ?? (was ? "Đạo hữu đứng dậy, kết thúc tọa thiền." : undefined)),
  };
}

/**
 * Một nhịp tọa thiền 1 giây thời gian thật phía server.
 * Di chuyển khỏi điểm ngồi / rời mặt đảo / đổi mode đều dừng, không cộng tu vi.
 */
export function meditationTick(
  session: QuestSessionState,
  pos: QuestActorPosition,
): QuestActionResult | null {
  if (!session.meditating) return null;
  const anchor = session.meditationAnchor;
  const moved = anchor ? distanceXZ(pos.x, pos.z, anchor.x, anchor.z) > 0.8 : true;
  if (moved || !nearOnIsland(pos, MEDITATION_SPOT, MEDITATION_RADIUS + 0.5)) {
    return stopMeditation(session, "Tọa thiền gián đoạn vì đạo hữu đã di chuyển.");
  }
  const stageBefore = cultivationStage(session.progression.cultivationExp);
  const gain = meditationExpGain(session.meditationSeconds);
  session.meditationSeconds += 1;
  const justSlowed = session.meditationSeconds === MEDITATION_FULL_RATE_SECONDS;
  if (gain > 0) {
    session.progression = normalizeProgression({
      ...session.progression,
      cultivationExp: session.progression.cultivationExp + gain,
    });
  }
  const stageAfter = cultivationStage(session.progression.cultivationExp);
  if (stageAfter > stageBefore) {
    return {
      ok: true,
      changed: true,
      update: toUpdate(
        session,
        `Linh khí hội tụ — đột phá ${realmLabelForExp(session.progression.cultivationExp)}!`,
        true,
      ),
    };
  }
  return {
    ok: true,
    changed: gain > 0,
    update: toUpdate(
      session,
      justSlowed
        ? "Linh khí quanh vòng đã loãng — tọa thiền chậm dần, từ giờ +1 tu vi mỗi 5 giây."
        : undefined,
    ),
  };
}
