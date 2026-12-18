import { Server } from "colyseus";
import type { Request, Response } from "express";
import { LobbyRoom } from "./rooms/LobbyRoom.js";

const port = Number(process.env.GAME_SERVER_PORT ?? 2567);

const gameServer = new Server({
  express: (app) => {
    app.get("/health", (_req: Request, res: Response) => {
      res.json({ ok: true, service: "van-hai-game-server" });
    });
  },
});
gameServer.define("lobby", LobbyRoom);

await gameServer.listen(port);
console.log(`[game-server] listening on :${port} (health: /health, room: lobby)`);
