import { Server } from "colyseus";
import type { NextFunction, Request, Response } from "express";
import { ZONE_ROOM } from "@van-hai/shared";
import { handleCreateCharacterRequest } from "./persistence/characters.js";
import { getCharacterRepository } from "./persistence/db.js";
import { ZoneRoom } from "./rooms/ZoneRoom.js";

const port = Number(process.env.GAME_SERVER_PORT ?? 2567);
const characters = await getCharacterRepository();

function readJsonBody(req: Request): Promise<unknown> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk: Buffer) => {
      data += chunk.toString();
      if (data.length > 16_384) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}

const gameServer = new Server({
  express: (app) => {
    // Web dev chạy khác cổng nên API nhân vật cần CORS.
    app.use((_req: Request, res: Response, next: NextFunction) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      next();
    });
    app.options(/.*/, (_req: Request, res: Response) => res.sendStatus(204));
    app.get("/health", (_req: Request, res: Response) => {
      res.json({ ok: true, service: "van-hai-game-server", characters: characters.kind });
    });
    // Tạo nhân vật (TASK-011): đạo hiệu + màu áo, cảnh giới server quyết định.
    app.post("/characters", async (req: Request, res: Response) => {
      const { status, body } = await handleCreateCharacterRequest(characters, await readJsonBody(req));
      res.status(status).json(body);
    });
    // Khôi phục nhân vật theo characterId client giữ ở localStorage.
    app.get("/characters/:id", async (req: Request, res: Response) => {
      try {
        const id = typeof req.params.id === "string" ? req.params.id : "";
        const character = await characters.getById(id);
        if (!character) {
          res.status(404).json({ error: "Không tìm thấy nhân vật." });
          return;
        }
        res.json({ character });
      } catch (error) {
        console.error("[game-server] khôi phục nhân vật thất bại:", error);
        res.status(500).json({ error: "Máy chủ game gặp lỗi, hãy thử lại sau." });
      }
    });
  },
});
gameServer.define(ZONE_ROOM, ZoneRoom);

await gameServer.listen(port);
console.log(`[game-server] listening on :${port} (health: /health, room: ${ZONE_ROOM}, characters: ${characters.kind})`);
