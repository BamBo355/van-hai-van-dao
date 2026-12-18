import { Room, type Client } from "colyseus";
import { PROTOCOL_VERSION, type ServerMessage } from "@van-hai/shared";

export class LobbyRoom extends Room {
  override onCreate(): void {
    this.onMessage("ping", (client: Client, message: { sentAt?: unknown }) => {
      const pong: ServerMessage = {
        type: "pong",
        sentAt: typeof message?.sentAt === "number" ? message.sentAt : 0,
        serverTime: Date.now(),
      };
      client.send("pong", pong);
    });
  }

  override onJoin(client: Client): void {
    const welcome: ServerMessage = {
      type: "welcome",
      protocolVersion: PROTOCOL_VERSION,
      sessionId: client.sessionId,
    };
    client.send("welcome", welcome);
  }
}
