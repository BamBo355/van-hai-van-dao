import { create } from "zustand";

interface HudState {
  connection: "offline" | "connecting" | "online";
  location: string;
  setConnection: (connection: HudState["connection"]) => void;
}

export const useHudStore = create<HudState>((set) => ({
  connection: "offline",
  location: "Biển Mây (scaffold)",
  setConnection: (connection) => set({ connection }),
}));
