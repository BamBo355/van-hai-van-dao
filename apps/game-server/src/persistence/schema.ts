import { doublePrecision, integer, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * Bảng nhân vật (TASK-011) — migration đầu tiên của dự án.
 * Chưa có auth: client giữ characterId ở localStorage; tài khoản sẽ nối
 * vào bảng này ở task auth sau. Cảnh giới do server quyết định.
 */
export const characters = pgTable("characters", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 32 }).notNull(),
  /** Khóa so trùng đạo hiệu (lowercase), unique. */
  nameKey: varchar("name_key", { length: 32 }).notNull().unique(),
  robeColor: varchar("robe_color", { length: 32 }).notNull(),
  realm: varchar("realm", { length: 32 }).notNull().default("luyen-khi"),
  realmStage: integer("realm_stage").notNull().default(1),
  lastX: doublePrecision("last_x").notNull().default(0),
  lastY: doublePrecision("last_y").notNull().default(20),
  lastZ: doublePrecision("last_z").notNull().default(40),
  lastYaw: doublePrecision("last_yaw").notNull().default(0),
  lastMode: varchar("last_mode", { length: 16 }).notNull().default("flying"),
  /** Tu vi + nhiệm vụ đầu tiên (TASK-013); tầng suy từ tu vi, không lưu trùng. */
  cultivationExp: integer("cultivation_exp").notNull().default(0),
  questState: varchar("quest_state", { length: 16 }).notNull().default("none"),
  questProgress: integer("quest_progress").notNull().default(0),
  /** Id các điểm linh thảo đã hái, nối bằng dấu phẩy — chống hái trùng sau reload. */
  questHarvested: varchar("quest_harvested", { length: 128 }).notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CharacterRow = typeof characters.$inferSelect;
