# Migration Drizzle

Migration `0000_characters.sql` (TASK-011) tạo bảng `characters`;
`0001_quest_cultivation.sql` (TASK-013) thêm `cultivation_exp`, `quest_state`,
`quest_progress`, `quest_harvested` cho nhiệm vụ đầu tiên + tu luyện.

Game server tự áp dụng migration khi khởi động nếu có `DATABASE_URL`
và nối được PostgreSQL (dev: `docker compose up -d` ở gốc repo, sao chép
`.env.example` thành `.env`). Không có Postgres, server fallback lưu nhân
vật trong bộ nhớ tạm để dev/test vẫn chạy — nhân vật sẽ mất khi restart.

Sinh migration mới sau khi sửa `src/persistence/schema.ts`:

```bash
npm run db:generate -w @van-hai/game-server
```
