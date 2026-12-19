import { Room, type Client } from "colyseus";
import {
  PRESENCE_MAX_HZ,
  PROTOCOL_VERSION,
  PlayerState,
  ZoneState,
  sanitizePresence,
  tempDisplayName,
  type CharacterProfile,
  type PlayerMode,
  type ServerMessage,
} from "@van-hai/shared";
import { clampCharacterPosition, type CharacterRepository } from "../persistence/characters.js";
import { getCharacterRepository } from "../persistence/db.js";

/**
 * Phòng zone Biển Mây — Thanh Khê (TASK-010).
 * State người chơi đồng bộ bằng Colyseus Schema; client gửi vị trí của mình,
 * server kiểm tra biên + giới hạn nhịp rồi ghi vào state để phát cho người khác.
 * Vị trí là dữ liệu hiển thị ở bước này; combat/loot/kinh tế/đột phá vẫn
 * server authoritative ở các task sau.
 */
export class ZoneRoom extends Room<{ state: ZoneState }> {
  private lastPresenceAt = new Map<string, number>();
  /** sessionId -> characterId để lưu vị trí (TASK-011). */
  private characterIds = new Map<string, string>();
  private characters: CharacterRepository | null = null;
  private saveTimer: ReturnType<typeof setInterval> | null = null;

  private async savePositions(): Promise<void> {
    if (!this.characters) return;
    for (const [sessionId, characterId] of this.characterIds) {
      const player = this.state.players.get(sessionId);
      if (!player) continue;
      const position = clampCharacterPosition({
        x: player.x, y: player.y, z: player.z, yaw: player.yaw,
        mode: player.mode as PlayerMode,
      });
      if (position) await this.characters.savePosition(characterId, position).catch(() => {});
    }
  }

  override async onCreate(): Promise<void> {
    this.state = new ZoneState();
    this.characters = await getCharacterRepository();
    // Lưu vị trí theo nhịp thưa 10 giây; rời phòng lưu ngay ở onLeave.
    this.saveTimer = setInterval(() => void this.savePositions(), 10_000);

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

  override async onJoin(client: Client, options?: { characterId?: unknown }): Promise<void> {
    // Nhân vật thật nếu client gửi characterId hợp lệ; không thì tên tạm như TASK-010.
    let character: CharacterProfile | null = null;
    if (this.characters && typeof options?.characterId === "string") {
      character = await this.characters.getById(options.characterId).catch(() => null);
    }
    const player = new PlayerState();
    if (character) {
      player.name = character.name;
      player.robeColor = character.robeColor;
      player.x = character.position.x;
      player.y = character.position.y;
      player.z = character.position.z;
      player.yaw = character.position.yaw;
      player.mode = character.position.mode;
      this.characterIds.set(client.sessionId, character.id);
    } else {
      player.name = tempDisplayName(client.sessionId);
      player.robeColor = "thanh";
      // Điểm xuất phát khớp client, lệch ngang theo thứ tự vào để không chồng nhau.
      player.x = (this.state.players.size % 5) * 6 - 12;
      player.y = 20;
      player.z = 40;
      player.mode = "flying";
    }
    this.state.players.set(client.sessionId, player);

    const welcome: ServerMessage = {
      type: "welcome",
      protocolVersion: PROTOCOL_VERSION,
      sessionId: client.sessionId,
      name: player.name,
      character,
    };
    // Gửi ở tick kế tiếp: client chỉ đăng ký được handler sau khi
    // joinOrCreate() resolve, gửi ngay trong onJoin sẽ tới trước handler
    // và @colyseus/sdk cảnh báo onMessage chưa đăng ký.
    this.clock.setTimeout(() => client.send("welcome", welcome), 0);
  }

  override async onLeave(client: Client): Promise<void> {
    const characterId = this.characterIds.get(client.sessionId);
    const player = this.state.players.get(client.sessionId);
    if (this.characters && characterId && player) {
      const position = clampCharacterPosition({
        x: player.x, y: player.y, z: player.z, yaw: player.yaw,
        mode: player.mode as PlayerMode,
      });
      if (position) await this.characters.savePosition(characterId, position).catch(() => {});
    }
    this.state.players.delete(client.sessionId);
    this.lastPresenceAt.delete(client.sessionId);
    this.characterIds.delete(client.sessionId);
  }

  override onDispose(): void {
    if (this.saveTimer) clearInterval(this.saveTimer);
  }
}
