# ADR-0001 — Scaffold monorepo và chốt stack nền

- Trạng thái: đã duyệt (chủ dự án duyệt kế hoạch scaffold 18/12/2026)
- Agent: nexus-muse
- Skill: van-hai-van-dao v0.2.1

## Quyết định

1. Monorepo npm workspaces: `apps/web`, `apps/game-server`, `packages/shared`, `packages/game-data`; một `package-lock.json` gốc; `packageManager` pin `npm@11.17.0`; Node 24 LTS.
2. Next.js **16.5.3** (patch mới hơn baseline 16.5.2, cùng dòng 16.5), React 19.3.1, Three.js 0.187.0 thuần, Zustand 5.1.0, Tailwind CSS 4.3.5.
3. Colyseus 0.18.12 + `@colyseus/sdk` 0.18.10, server authoritative, room `lobby` cho scaffold.
4. ORM: **Drizzle** (`drizzle-orm` 0.45.4, `drizzle-kit` 0.31.11) với PostgreSQL; scaffold chỉ đặt nền schema/migration rỗng.
5. TypeScript **5.9.3**: bản 7.x mới nhất không tương thích peer `typescript >=4.8.4 <6.1.0` của `typescript-eslint`/`eslint-config-next` tại thời điểm scaffold. Nâng TypeScript là task riêng khi hệ sinh thái hỗ trợ.
6. Docker dev: `postgres:17.6-alpine`, `redis:7.4-alpine` (pin tag, không `latest`).

## Hệ quả

- Mọi dependency trực tiếp pin exact; nâng version theo quy trình trong skill.
- Linh Nhãn và Nexus (PC) pull `main` sau merge và chạy `npm ci` bằng đúng lockfile.
