# Vân Hải Vấn Đạo

Game online tu tiên/tiên hiệp 3D trên trình duyệt: ngự kiếm trên biển mây, khám phá thôn làng, tông môn và bí cảnh, tu luyện qua các cảnh giới, săn cơ duyên, luyện đan/luyện khí và cùng đạo hữu hộ pháp khi độ kiếp.

## Trạng thái

Đã có prototype bay ngự kiếm, đảo Thanh Khê đáp được + NPC, đồng bộ hai người chơi cùng zone, nhân vật có đạo hiệu lưu PostgreSQL (TASK-011) và vòng chơi đầu tiên: nhiệm vụ "Linh thảo đầu mùa" hái 3 cây Thanh Linh Thảo, trả nhiệm vụ đột phá Luyện Khí tầng 2, tọa thiền cạnh Trưởng thôn tăng tu vi theo thời gian thật (TASK-013, server authoritative, tiến trình lưu PostgreSQL) và combat đầu tiên (TASK-016): 4 yêu thú quanh đảo (Thanh Lang, Hồ Yêu, Thạch Quy) đi tuần/đuổi/cắn, đánh thường bằng chuột trái hoặc phím J khi đi bộ, hạ yêu thú nhận tu vi, chết trọng thương hồi sinh tại bãi đáp đầy máu không mất tu vi. Hình ảnh đã đại tu toàn diện (TASK-018): trời shader bình minh, biển mây mềm nhiều lớp, đảo đá displaced với tùng cong/đèn lồng/thác nhỏ, nhân vật/yêu thú dựng chi tiết, HUD kính mờ, bóng đổ mềm và màu phim ACES — toàn bộ bằng code Three.js thuần, không asset ngoài. Tông môn thuộc các task tiếp theo.

## Ba trụ cột trải nghiệm

1. Bay phải sướng.
2. Tu luyện phải có lựa chọn.
3. Đột phá phải là sự kiện.

## Stack khóa

- TypeScript strict
- Next.js App Router
- Three.js thuần cho game client
- Colyseus cho multiplayer server authoritative
- PostgreSQL và Redis
- Node.js 24 LTS, npm và một `package-lock.json` duy nhất

Chi tiết version và chính sách nâng cấp nằm trong `.agent/skills/van-hai-van-dao/references/stack-lock.md`.

## Phối hợp ba agent

Dự án được triển khai bởi Nexus (`nexus-muse`), Linh Nhãn (`linh-nhan`, profile Hermes trên Mac) và Nexus (PC) (`nexus-pc`). Mọi agent phải đọc sổ đăng ký `.agent/skills/registry.yaml` và skill lõi `.agent/skills/van-hai-van-dao/SKILL.md`, claim task trước khi sửa file và bàn giao bằng PR kèm handoff. Skill chuyên ngành chỉ được dùng khi đã đăng ký và không được ghi đè skill lõi.

- Lộ trình: `docs/ROADMAP.md`
- Giao thức phối hợp: `docs/COLLABORATION.md`
- Luật cho agent: `AGENTS.md`

## Chạy dev

Yêu cầu Node.js 24 LTS và npm 11.17.0 (pin trong `packageManager`, dùng `corepack enable`).

```bash
npm ci
docker compose up -d        # PostgreSQL + Redis cho dev
cp .env.example .env        # DATABASE_URL cho game-server (migration tự chạy khi khởi động)
npm run dev                 # web :3000 + game-server :2567
```

Kiểm chứng trước PR:

```bash
npm run check:stack
npm run lint
npm run typecheck
npm run test
npm run build
```

Cấu trúc: `apps/web` (Next.js + Three.js), `apps/game-server` (Colyseus + Drizzle), `packages/shared` (protocol), `packages/game-data` (dữ liệu cảnh giới). Quyết định scaffold: `docs/adr/ADR-0001-scaffold-stack.md`.
