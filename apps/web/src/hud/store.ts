import { create } from "zustand";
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
  setConnection: (connection: HudState["connection"]) => void;
  setZone: (zoneCount: number, zoneNotice: string | null) => void;
  setCharacter: (characterName: string | null, realmLabel: string | null) => void;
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
  setConnection: (connection) => set({ connection }),
  setZone: (zoneCount, zoneNotice) => set({ zoneCount, zoneNotice }),
  setCharacter: (characterName, realmLabel) => set({ characterName, realmLabel }),
  setFlight: (snapshot) => set(snapshot),
  setLocked: (locked) => set({ locked }),
}));
