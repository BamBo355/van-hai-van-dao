# Vân Hải Vấn Đạo

Game online tu tiên/tiên hiệp 3D trên trình duyệt: ngự kiếm trên biển mây, khám phá thôn làng, tông môn và bí cảnh, tu luyện qua các cảnh giới, săn cơ duyên, luyện đan/luyện khí và cùng đạo hữu hộ pháp khi độ kiếp.

## Trạng thái

Dự án đang ở giai đoạn bootstrap. Repo hiện chứa skill dùng chung, lộ trình sản xuất và giao thức phối hợp ba agent. Code game sẽ được scaffold ở task riêng sau khi bootstrap được duyệt.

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

## Kiểm tra stack

```bash
node .agent/skills/van-hai-van-dao/scripts/check-stack.mjs .
```
