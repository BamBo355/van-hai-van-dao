import { describe, expect, it } from "vitest";
import { HERB_SPOTS, MEDITATION_SPOT, NPC_POSITION, QUEST_REWARD_EXP } from "@van-hai/shared";
import {
  acceptQuest,
  harvestHerb,
  meditationTick,
  newQuestSession,
  startMeditation,
  stopMeditation,
  turnInQuest,
  type QuestActorPosition,
} from "./quest.js";

const atNpc: QuestActorPosition = { x: NPC_POSITION.x, y: 30, z: NPC_POSITION.z + 2, mode: "walking" };
const atHerb = (index: number): QuestActorPosition => ({
  x: HERB_SPOTS[index]!.x,
  y: 30,
  z: HERB_SPOTS[index]!.z,
  mode: "walking",
});
const farAway: QuestActorPosition = { x: 0, y: 30, z: -166, mode: "walking" };
const fresh = () =>
  newQuestSession({ cultivationExp: 0, questState: "none", questProgress: 0, harvestedHerbs: [] });

describe("nhiệm vụ Linh thảo đầu mùa (TASK-013, server authoritative)", () => {
  it("vòng trọn: nhận → hái 3 cây → trả → đột phá tầng 2", () => {
    const session = fresh();
    expect(acceptQuest(session, atNpc).ok).toBe(true);
    expect(session.progression.questState).toBe("active");
    for (let i = 0; i < 3; i += 1) {
      const result = harvestHerb(session, atHerb(i), HERB_SPOTS[i]!.id);
      expect(result.ok).toBe(true);
      expect(result.update.questProgress).toBe(i + 1);
    }
    const turnIn = turnInQuest(session, atNpc);
    expect(turnIn.ok).toBe(true);
    expect(turnIn.update.questState).toBe("done");
    expect(turnIn.update.cultivationExp).toBe(QUEST_REWARD_EXP);
    expect(turnIn.update.realmStage).toBe(2);
    expect(turnIn.update.breakthrough).toBe(true);
    // Trả lần hai / nhận lại đều bị từ chối, tu vi không cộng trùng.
    expect(turnInQuest(session, atNpc).ok).toBe(false);
    expect(acceptQuest(session, atNpc).ok).toBe(false);
    expect(session.progression.cultivationExp).toBe(QUEST_REWARD_EXP);
  });

  it("hái khi chưa nhận nhiệm vụ bị từ chối", () => {
    const session = fresh();
    const result = harvestHerb(session, atHerb(0), HERB_SPOTS[0]!.id);
    expect(result.ok).toBe(false);
    expect(session.progression.questProgress).toBe(0);
  });

  it("nhận/trả/hái từ xa hoặc đang bay đều bị từ chối", () => {
    const session = fresh();
    expect(acceptQuest(session, farAway).ok).toBe(false);
    expect(acceptQuest(session, { ...atNpc, mode: "flying", y: 44 }).ok).toBe(false);
    expect(acceptQuest(session, atNpc).ok).toBe(true);
    expect(harvestHerb(session, farAway, HERB_SPOTS[0]!.id).ok).toBe(false);
    expect(harvestHerb(session, { ...atHerb(0), y: 44, mode: "flying" }, HERB_SPOTS[0]!.id).ok).toBe(false);
    expect(session.progression.questProgress).toBe(0);
  });

  it("hái trùng một điểm và id lạ bị từ chối, tiến độ không tăng", () => {
    const session = fresh();
    acceptQuest(session, atNpc);
    expect(harvestHerb(session, atHerb(1), HERB_SPOTS[1]!.id).ok).toBe(true);
    expect(harvestHerb(session, atHerb(1), HERB_SPOTS[1]!.id).ok).toBe(false);
    expect(harvestHerb(session, atHerb(0), "cay-khong-ton-tai").ok).toBe(false);
    expect(session.progression.questProgress).toBe(1);
  });

  it("trả nhiệm vụ khi chưa đủ 3 cây bị từ chối", () => {
    const session = fresh();
    acceptQuest(session, atNpc);
    harvestHerb(session, atHerb(0), HERB_SPOTS[0]!.id);
    const result = turnInQuest(session, atNpc);
    expect(result.ok).toBe(false);
    expect(session.progression.cultivationExp).toBe(0);
    expect(session.progression.questState).toBe("active");
  });

  it("khôi phục giữa chừng: tiến độ đã hái giữ nguyên, hái tiếp cây còn lại", () => {
    const session = newQuestSession({
      cultivationExp: 0,
      questState: "active",
      questProgress: 2,
      harvestedHerbs: [HERB_SPOTS[0]!.id, HERB_SPOTS[2]!.id],
    });
    expect(session.progression.questProgress).toBe(2);
    expect(harvestHerb(session, atHerb(0), HERB_SPOTS[0]!.id).ok).toBe(false);
    expect(harvestHerb(session, atHerb(1), HERB_SPOTS[1]!.id).ok).toBe(true);
    expect(turnInQuest(session, atNpc).update.realmStage).toBe(2);
  });
});

describe("tọa thiền (TASK-013)", () => {
  const atSpot: QuestActorPosition = {
    x: MEDITATION_SPOT.x,
    y: 30,
    z: MEDITATION_SPOT.z,
    mode: "walking",
  };

  it("ngồi đúng vòng mới bắt đầu được, tick cộng tu vi từng giây", () => {
    const session = fresh();
    expect(startMeditation(session, farAway).ok).toBe(false);
    expect(startMeditation(session, atSpot).ok).toBe(true);
    expect(meditationTick(session, atSpot)?.update.cultivationExp).toBe(1);
    expect(meditationTick(session, atSpot)?.update.cultivationExp).toBe(2);
    expect(session.progression.cultivationExp).toBe(2);
  });

  it("đứng dậy/di chuyển thì dừng, không cộng thêm", () => {
    const session = fresh();
    startMeditation(session, atSpot);
    meditationTick(session, atSpot);
    const moved = meditationTick(session, { ...atSpot, x: atSpot.x + 3 });
    expect(moved?.update.meditating).toBe(false);
    expect(session.progression.cultivationExp).toBe(1);
    expect(meditationTick(session, atSpot)).toBeNull();

    startMeditation(session, atSpot);
    expect(stopMeditation(session).update.meditating).toBe(false);
    expect(meditationTick(session, atSpot)).toBeNull();
    expect(session.progression.cultivationExp).toBe(1);
  });

  it("sau 60s liên tục tọa thiền giảm còn +1/5s, vẫn đột phá được (TASK-014)", () => {
    const session = fresh();
    startMeditation(session, atSpot);
    let last = null;
    for (let i = 0; i < 60; i += 1) last = meditationTick(session, atSpot);
    expect(session.progression.cultivationExp).toBe(60);
    expect(last?.update.meditationSlowed).toBe(true);
    expect(last?.update.notice).toContain("chậm dần");
    // 4 nhịp kế không cộng, nhịp thứ 5 mới +1.
    for (let i = 0; i < 4; i += 1) {
      const tick = meditationTick(session, atSpot);
      expect(tick?.changed).toBe(false);
      expect(tick?.update.meditationSlowed).toBe(true);
    }
    expect(session.progression.cultivationExp).toBe(60);
    expect(meditationTick(session, atSpot)?.update.cultivationExp).toBe(61);
    // Đứng dậy ngồi lại thì tốc độ đầy đủ trở lại.
    stopMeditation(session);
    startMeditation(session, atSpot);
    const again = meditationTick(session, atSpot);
    expect(again?.update.cultivationExp).toBe(62);
    expect(again?.update.meditationSlowed).toBe(false);
  });

  it("tọa thiền qua ngưỡng thì đột phá tầng kế", () => {
    const session = newQuestSession({
      cultivationExp: QUEST_REWARD_EXP - 1,
      questState: "done",
      questProgress: 3,
      harvestedHerbs: HERB_SPOTS.map((spot) => spot.id),
    });
    startMeditation(session, atSpot);
    const tick = meditationTick(session, atSpot);
    expect(tick?.update.realmStage).toBe(2);
    expect(tick?.update.breakthrough).toBe(true);
  });
});
