import { create } from "zustand";
import type { FlightHudSnapshot } from "@/game/createScene";

interface HudState extends FlightHudSnapshot {
  connection: "offline" | "connecting" | "online";
  locked: boolean;
  setConnection: (connection: HudState["connection"]) => void;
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
  setConnection: (connection) => set({ connection }),
  setFlight: (snapshot) => set(snapshot),
  setLocked: (locked) => set({ locked }),
}));
