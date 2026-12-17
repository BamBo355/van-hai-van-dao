---
name: van-hai-van-dao
description: Bộ luật bắt buộc cho mọi agent tham gia dự án game online tu tiên 3D Vân Hải Vấn Đạo. Dùng khi thiết kế, viết code, sửa lỗi, tạo asset/nội dung, kiểm thử, review, deploy hoặc bàn giao bất kỳ phần nào của dự án, để Nexus (Muse), Linh Nhãn (profile Hermes trên Mac) và Nexus (PC) dùng cùng stack, cùng version, cùng kiến trúc và cùng quy trình claim/handoff.
metadata:
  version: 0.2.1
  status: approved
  canonical_location: .agent/skills/van-hai-van-dao/
---

# Vân Hải Vấn Đạo — Skill dùng chung cho Nexus, Linh Nhãn và Nexus (PC)

## 1. Mục đích

Skill này là hợp đồng kỹ thuật của dự án. Mọi agent phải đọc và tuân thủ trước khi nhận việc. Mục tiêu là ngăn ba lỗi chết người:

1. Mỗi agent tự chọn ngôn ngữ/framework khác nhau.
2. Mỗi máy chạy một version khác nhau.
3. Mỗi agent tự hiểu kiến trúc và trạng thái công việc theo trí nhớ riêng.

Nếu skill này mâu thuẫn với thói quen mặc định của agent, **skill này thắng**. Nếu skill mâu thuẫn với yêu cầu mới của chủ dự án, dừng lại, ghi rõ mâu thuẫn và chờ chủ dự án/Nexus cập nhật skill hoặc ADR; không tự ý phá luật.

## 2. Nguồn sự thật và thứ tự ưu tiên

```text
Yêu cầu mới nhất của chủ dự án
> Code đã merge vào main + lockfile
> ADR đã duyệt
> Skill này + stack.lock.json
> GitHub Issue/PR và handoff
> GDD/kiến trúc trong repo
> Trí nhớ/chat riêng của từng agent
```

- Bản skill chính thức nằm trong repo tại `.agent/skills/van-hai-van-dao/`.
- Không sửa bản copy local trên máy của từng agent. Muốn sửa skill phải mở PR vào bản chính thức.
- Khi claim task, agent phải ghi `skill_version` và commit của repo đang dùng.
- Quyết định chốt trong chat chưa ghi vào Issue/ADR/skill thì chưa phải quyết định chính thức.

## 3. Stack khóa cứng

Đọc chi tiết và version tại `references/stack-lock.md` và `stack.lock.json`.

Tóm tắt bắt buộc:

- **Ngôn ngữ chính:** TypeScript strict cho web, game client, game server, shared package và công cụ trong repo.
- **Web shell:** Next.js App Router.
- **3D client:** Three.js thuần trong Client Component/module game riêng. React chỉ làm vỏ web và HUD; không dùng React Three Fiber/drei trừ khi có ADR mới.
- **HUD state:** Zustand cho trạng thái HUD/settings; không dùng React state cho dữ liệu thay đổi mỗi frame.
- **Multiplayer server:** Colyseus, server authoritative.
- **Database:** PostgreSQL. **Cache/session/presence:** Redis.
- **Package manager:** npm, một `package-lock.json` duy nhất ở gốc monorepo.
- **Runtime:** Node.js 24 LTS, khóa bằng `.nvmrc`, `engines` và Docker image.
- **Asset 3D:** glTF/GLB, texture KTX2/Basis khi phù hợp, nén Draco/Meshopt theo pipeline đã duyệt.
- **README và tài liệu người dùng:** tiếng Việt; code, lệnh, tên biến, model ID và URL giữ nguyên.

### Cấm tự ý đưa vào dự án

- Python, Go, Rust, C#, Java hoặc ngôn ngữ khác cho game runtime/server.
- Unity, Godot, Babylon.js, PlayCanvas hoặc engine 3D khác.
- Framework web/server khác như Nuxt, Angular, NestJS, Express tự dựng thay Colyseus, trừ khi ADR mới được duyệt.
- Package manager khác như yarn/pnpm/bun trong cùng repo.
- CDN script Three.js không khóa version; mọi dependency phải qua `package.json` + lockfile.
- Tự nâng major/minor version trong task tính năng.

Python chỉ được dùng cho **công cụ offline** trong `tools/python/` khi task ghi rõ, ví dụ xử lý asset hoặc mô phỏng cân bằng. Đầu ra phải là file dữ liệu/asset đưa vào repo; Python không trở thành runtime của game và không được là điều kiện để chạy game.

## 4. Kiểm tra trước khi nhận việc

Mọi agent phải chạy checklist này trước khi sửa file:

1. `git pull` và xác nhận branch/commit hiện tại.
2. Đọc `AGENTS.md`, skill này, Issue của task và ADR liên quan.
3. Kiểm tra task ở trạng thái Ready, phụ thuộc đã Done và chưa có agent khác claim.
4. Claim task theo `references/collaboration.md`.
5. Kiểm tra `node -v`, `npm -v` và chạy script kiểm tra stack nếu repo đã có.
6. Xác nhận phạm vi file được phép sửa.
7. Nếu version/stack trên máy lệch khóa, **dừng và báo blocked**. Không tự đổi stack để “cho chạy được”.

## 5. Kiến trúc và ranh giới module

Đọc `references/architecture.md`. Cấu trúc monorepo chuẩn:

```text
apps/
  web/              # Next.js: trang chủ, auth, nhân vật, HUD shell
  game-server/      # Colyseus: room/zone, combat, loot, kinh tế
packages/
  shared/           # Type, protocol, hằng số dùng chung client/server
  game-data/        # Cảnh giới, công pháp, item, NPC, quest dạng dữ liệu
tools/              # Script TypeScript; Python offline chỉ khi được duyệt
docs/               # GDD, kiến trúc, ADR, handoff
.agent/skills/      # Skill chính thức dùng chung
```

Luật ranh giới:

- Client chỉ gửi **ý định hành động**; server quyết định sát thương, loot, tiền, vật phẩm, đột phá và giao dịch.
- Type/protocol dùng chung nằm trong `packages/shared`; không copy type sang hai nơi.
- Dữ liệu cân bằng nằm trong `packages/game-data`; không hard-code rải rác trong UI/server.
- Module game 3D không import code server. Server không import Three.js.
- Thay đổi protocol phải tăng `protocol_version` và ghi rõ tương thích ngược trong PR.

## 6. Quy trình làm việc

Đọc `references/collaboration.md`.

- Một task, một branch, một PR.
- Branch: `agent/<nexus-muse|linh-nhan|nexus-pc>/task-<id>-<slug>`.
- Không sửa trực tiếp `main`.
- Không sửa ngoài phạm vi đã claim. Muốn mở rộng phạm vi phải cập nhật Issue trước.
- Blocked thì báo sớm: đang chờ ai, cần quyết định gì, đã thử gì.
- Xong việc phải có PR, handoff và bằng chứng kiểm thử. “Chạy được trên máy tôi” không phải bằng chứng đủ.

## 7. Chuẩn code và kiểm thử

Đọc `references/coding-standards.md` và `references/testing-release.md`.

Tối thiểu trước khi mở PR:

```bash
npm ci
npm run check:stack
npm run lint
npm run typecheck
npm run test
npm run build
```

Nếu một lệnh chưa tồn tại ở giai đoạn scaffold, task phải ghi rõ và không được bịa kết quả. Thay đổi UI/3D phải kèm ảnh hoặc video kiểm chứng. Thay đổi server/kinh tế phải kèm test cho trường hợp gian lận, trùng giao dịch và mất kết nối khi phù hợp.

## 8. Thiết kế game không được tự ý phá

Đọc `references/game-design.md`.

- MVP là online theo zone/instance, không phải MMORPG khổng lồ ngay từ đầu.
- Ba trụ cột: bay sướng, tu luyện có lựa chọn, đột phá là sự kiện.
- Cảnh giới phải mở khả năng chơi thật, không chỉ tăng chỉ số.
- Không bán trực tiếp tu vi/cảnh giới/sức mạnh tối thượng.
- Tính năng ngoài phạm vi giai đoạn hiện tại phải vào Backlog, không lén đưa vào task.

## 9. Khi nào phải dừng và hỏi

Dừng, chuyển task sang Blocked và hỏi chủ dự án/Nexus khi:

- Stack/version trên máy không khớp khóa.
- Task yêu cầu thêm ngôn ngữ/framework/engine mới.
- Cần nâng major version hoặc thêm dependency lớn.
- Phạm vi file trùng task agent khác đang làm.
- Quyết định ảnh hưởng kinh tế, PvP, mất mát khi chết, monetization hoặc dữ liệu người chơi.
- Không kiểm chứng được kết quả nhưng sắp tuyên bố hoàn thành.

## 10. Quản trị nhiều skill

Dự án dùng mô hình skill lõi + skill chuyên ngành. Skill này là skill lõi và có quyền ưu tiên cao hơn mọi skill chuyên ngành `van-hai-*`.

- Chỉ dùng skill đã đăng ký trong `.agent/skills/registry.yaml`.
- Skill chuyên ngành không được tự đổi stack, version, kiến trúc hoặc quy trình claim/handoff của skill lõi.
- Thứ tự ưu tiên: yêu cầu của chủ dự án → ADR đã duyệt → skill lõi → skill chuyên ngành → skill chung bên ngoài.
- Thêm/sửa/loại bỏ skill phải qua PR, kiểm tra xung đột, tăng version và cập nhật registry.
- Hai skill mâu thuẫn mà thứ tự ưu tiên không giải quyết được thì dừng báo blocked, chờ Nexus/chủ dự án quyết định.

Chi tiết tại `references/skill-governance.md`.

## 11. Tài liệu tham chiếu

- `references/stack-lock.md` — stack, version và chính sách nâng cấp.
- `references/architecture.md` — monorepo, module, protocol, dữ liệu.
- `references/collaboration.md` — claim, heartbeat, handoff, chống trùng.
- `references/coding-standards.md` — chuẩn TypeScript/Three.js/server.
- `references/game-design.md` — vòng lặp, cảnh giới, phạm vi MVP.
- `references/testing-release.md` — kiểm thử, CI, deploy, rollback.
- `references/skill-governance.md` — quản trị skill lõi/skill chuyên ngành, registry và chống xung đột.
- `templates/` — mẫu task, claim, handoff và ADR.
- `scripts/check-stack.mjs` — script kiểm tra version/dependency cấm.
- `stack.lock.json` — dữ liệu máy đọc được về stack khóa.
