import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import {
  DrizzleCharacterRepository,
  MemoryCharacterRepository,
  type CharacterRepository,
} from "./characters.js";
import * as schema from "./schema.js";

export type Db = NodePgDatabase<typeof schema>;

/** Nạp .env ở gốc repo (hoặc thư mục hiện tại) nếu biến chưa có — không thêm dependency dotenv. */
function loadDotEnv(): void {
  for (const candidate of [join(process.cwd(), ".env"), join(process.cwd(), "../../.env")]) {
    if (!existsSync(candidate)) continue;
    for (const line of readFileSync(candidate, "utf8").split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && process.env[match[1]!] === undefined) {
        process.env[match[1]!] = match[2]!.replace(/^["']|["']$/g, "");
      }
    }
    return;
  }
}

let repositoryPromise: Promise<CharacterRepository> | undefined;

/**
 * Kho nhân vật dùng chung cho API + ZoneRoom.
 * Có DATABASE_URL và Postgres nối được: chạy migration rồi dùng Drizzle.
 * Không có/không nối được: fallback bộ nhớ để dev không Docker vẫn chơi được
 * (nhân vật mất khi restart server — QA Postgres thật cần docker compose up).
 */
export function getCharacterRepository(): Promise<CharacterRepository> {
  repositoryPromise ??= (async () => {
    loadDotEnv();
    const url = process.env.DATABASE_URL;
    if (!url) {
      console.warn("[game-server] DATABASE_URL chưa cấu hình — nhân vật lưu bộ nhớ tạm.");
      return new MemoryCharacterRepository();
    }
    try {
      const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 3000 });
      const db = drizzle(pool, { schema });
      const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "../../drizzle");
      await migrate(db, { migrationsFolder });
      console.log("[game-server] PostgreSQL sẵn sàng, migration đã áp dụng.");
      return new DrizzleCharacterRepository(db);
    } catch (error) {
      console.warn(
        "[game-server] Không nối được PostgreSQL — nhân vật lưu bộ nhớ tạm.",
        error instanceof Error ? error.message : error,
      );
      return new MemoryCharacterRepository();
    }
  })();
  return repositoryPromise;
}
