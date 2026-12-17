# Kiến trúc — Vân Hải Vấn Đạo

## 1. Monorepo

```text
apps/
  web/                 # Next.js App Router
    src/app/
    src/game/          # Three.js client, camera, world, effects
    src/hud/           # React HUD + Zustand
  game-server/         # Colyseus authoritative server
    src/rooms/
    src/systems/
    src/persistence/
packages/
  shared/              # Type, protocol, enum, hằng số dùng chung
  game-data/           # Dữ liệu cảnh giới/công pháp/item/NPC/quest
tools/                 # Script TypeScript; Python offline chỉ khi được duyệt
docs/
.agent/skills/
```

## 2. Ranh giới trách nhiệm

| Phần | Được làm | Không được làm |
|---|---|---|
| Next.js web | Trang, auth shell, nhân vật, HUD, tải game client | Chứa logic combat/kinh tế quyết định kết quả |
| Three.js client | Render, camera, animation, hiệu ứng, dự đoán chuyển động | Tự quyết định loot, sát thương, tiền, đột phá |
| Colyseus server | Room/zone, trạng thái authoritative, combat, loot, kinh tế, chống gian lận | Import Three.js hoặc phụ thuộc DOM |
| Shared package | Type/protocol/hằng số thuần | Chứa logic riêng của client hoặc server |
| Game-data | Dữ liệu cân bằng có schema và test | Chứa code UI hoặc truy cập database trực tiếp |

## 3. Protocol client/server

- Mọi message có tên rõ ràng, schema/type trong `packages/shared`.
- `protocol_version` tăng khi thay đổi không tương thích ngược.
- Client gửi ý định: di chuyển, dùng kỹ năng, nhặt vật phẩm, yêu cầu đột phá.
- Server kiểm tra quyền, khoảng cách, hồi chiêu, tài nguyên, trạng thái và tốc độ trước khi áp dụng.
- Không tin timestamp, vị trí, sát thương hoặc số lượng vật phẩm do client tự khai.
- Giao dịch vật phẩm/linh thạch dùng transaction và idempotency key.

## 4. Dữ liệu

- PostgreSQL giữ tài khoản, nhân vật, vật phẩm, tông môn, giao dịch và tiến trình bền vững.
- Redis giữ session, presence, cache và trạng thái tạm; không là nguồn sự thật duy nhất cho tài sản người chơi.
- Migration chỉ chạy theo thứ tự, một task migration tại một thời điểm.
- Dữ liệu game-data phải có ID ổn định; không đổi ID đã phát hành nếu không có migration.

## 5. Hiệu năng client

- Game loop dùng delta time có clamp.
- Không cập nhật React state mỗi frame; HUD cập nhật có tần suất giới hạn.
- Dùng InstancedMesh cho cây, đá, mây nhỏ, nhà và vật lặp lại.
- Asset tải theo zone, có LOD và ngân sách polygon/texture.
- Giới hạn devicePixelRatio theo Graphics Low/Auto/High.
- Dispose geometry/material/texture/listener khi rời zone hoặc unmount.
- WebGL không khả dụng phải có màn hình dự phòng rõ ràng.

## 6. Bảo mật

- Token/secret không nằm trong repo, Issue, PR, log hoặc handoff.
- Mỗi agent dùng credential riêng, quyền tối thiểu.
- Server kiểm tra mọi hành động ảnh hưởng tài sản và sức mạnh.
- Không mở cổng public cho model/watcher trên PC; ưu tiên polling hoặc Tailscale.
