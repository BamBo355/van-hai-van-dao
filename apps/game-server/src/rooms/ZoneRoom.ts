import { Room, type Client } from "colyseus";
import {
  PRESENCE_MAX_HZ,
  PROTOCOL_VERSION,
  PlayerState,
  ZoneState,
  sanitizePresence,
  tempDisplayName,
  type ServerMessage,
} from "@van-hai/shared";

/**
 * Phòng zone Biển Mây — Thanh Khê (TASK-010).
 * State người chơi đồng bộ bằng Colyseus Schema; client gửi vị trí của mình,
 * server kiểm tra biên + giới hạn nhịp rồi ghi vào state để phát cho người khác.
 * Vị trí là dữ liệu hiển thị ở bước này; combat/loot/kinh tế/đột phá vẫn
 * server authoritative ở các task sau.
 */
export class ZoneRoom extends Room<{ state: ZoneState }> {
  private lastPresenceAt = new Map<string, number>();

  override onCreate(): void {
    this.state = new ZoneState();

    this.onMessage("ping", (client: Client, message: { sentAt?: unknown }) => {
      const pong: ServerMessage = {
        type: "pong",
        sentAt: typeof message?.sentAt === "number" ? message.sentAt : 0,
        serverTime: Date.now(),
      };
      client.send("pong", pong);
    });

    this.onMessage("presence", (client: Client, message: unknown) => {
      const now = Date.now();
      const last = this.lastPresenceAt.get(client.sessionId) ?? 0;
      if (now - last < 1000 / PRESENCE_MAX_HZ) return;
      const update = sanitizePresence(message);
      if (!update) return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      this.lastPresenceAt.set(client.sessionId, now);
      player.x = update.x;
      player.y = update.y;
      player.z = update.z;
      player.yaw = update.yaw;
      player.pitch = update.pitch;
      player.bank = update.bank;
      player.mode = update.mode;
      player.speed = update.speed;
    });
  }

  override onJoin(client: Client): void {
    const player = new PlayerState();
    player.name = tempDisplayName(client.sessionId);
    // Điểm xuất phát khớp client, lệch ngang theo thứ tự vào để không chồng nhau.
    player.x = (this.state.players.size % 5) * 6 - 12;
    player.y = 20;
    player.z = 40;
    player.mode = "flying";
    this.state.players.set(client.sessionId, player);

    const welcome: ServerMessage = {
      type: "welcome",
      protocolVersion: PROTOCOL_VERSION,
      sessionId: client.sessionId,
      name: player.name,
    };
    // Gửi ở tick kế tiếp: client chỉ đăng ký được handler sau khi
    // joinOrCreate() resolve, gửi ngay trong onJoin sẽ tới trước handler
    // và @colyseus/sdk cảnh báo onMessage chưa đăng ký.
    this.clock.setTimeout(() => client.send("welcome", welcome), 0);
  }

  override onLeave(client: Client): void {
    this.state.players.delete(client.sessionId);
    this.lastPresenceAt.delete(client.sessionId);
  }
}
