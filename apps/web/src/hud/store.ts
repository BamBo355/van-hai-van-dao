import { create } from "zustand";
import type { QuestState } from "@van-hai/shared";
import type { FlightHudSnapshot } from "@/game/createScene";

interface HudState extends FlightHudSnapshot {
  connection: "offline" | "connecting" | "online";
  locked: boolean;
  /** Số đạo hữu trong zone (gồm mình) + thông báo vào/rời gần nhất. */
  zoneCount: number;
  zoneNotice: string | null;
  /** Đạo hiệu + cảnh giới của chính mình (TASK-011). */
  characterName: string | null;
  realmLabel: string | null;
  /** Tu vi + nhiệm vụ đầu tiên (TASK-013), server gửi về. */
  cultivationExp: number;
  questState: QuestState;
  questProgress: number;
  meditating: boolean;
  /** Tọa thiền đã giảm tốc sau 60s liên tục (TASK-014). */
  meditationSlowed: boolean;
  progressionNotice: string | null;
  /** Chữ nổi đột phá giữa màn hình, tự tắt sau 2.5s (TASK-014). */
  breakthroughLabel: string | null;
  /** Máu combat của chính mình (TASK-016), server gửi qua state. */
  hp: number;
  maxHp: number;
  dead: boolean;
  combatNotice: string | null;
  setCombat: (combat: { hp: number; maxHp: number; dead: boolean; combatNotice: string | null }) => void;
  setConnection: (connection: HudState["connection"]) => void;
  setZone: (zoneCount: number, zoneNotice: string | null) => void;
  setCharacter: (characterName: string | null, realmLabel: string | null) => void;
  setProgression: (progression: {
    cultivationExp: number;
    realmLabel: string;
    questState: QuestState;
    questProgress: number;
    meditating: boolean;
    meditationSlowed: boolean;
    progressionNotice: string | null;
    breakthroughLabel: string | null;
  }) => void;
  setFlight: (snapshot: FlightHudSnapshot) => void;
  setLocked: (locked: boolean) => void;
}

export const useHudStore = create<HudState>((set) => ({
  connection: "offline",
  location: "Biển Mây",
  locked: false,
  speedKmh: 0,
  altitude: 0,
  heading: 0,
  distanceKm: 0,
  boost: 1,
  boundary: false,
  targetName: "Thanh Khê Đảo",
  targetDistance: 0,
  mode: "flying",
  prompt: null,
  dialog: false,
  zoneCount: 0,
  zoneNotice: null,
  characterName: null,
  realmLabel: null,
  cultivationExp: 0,
  questState: "none",
  questProgress: 0,
  meditating: false,
  meditationSlowed: false,
  progressionNotice: null,
  breakthroughLabel: null,
  hp: 100,
  maxHp: 100,
  dead: false,
  combatNotice: null,
  setCombat: (combat) => set(combat),
  setConnection: (connection) => set({ connection }),
  setZone: (zoneCount, zoneNotice) => set({ zoneCount, zoneNotice }),
  setCharacter: (characterName, realmLabel) => set({ characterName, realmLabel }),
  setProgression: (progression) => set(progression),
  setFlight: (snapshot) => set(snapshot),
  setLocked: (locked) => set({ locked }),
}));
