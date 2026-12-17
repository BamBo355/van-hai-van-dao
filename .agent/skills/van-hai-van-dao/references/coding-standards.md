# Chuẩn code — Vân Hải Vấn Đạo

## TypeScript

- Bật `strict`; không dùng `any` nếu không có lý do ghi rõ.
- Type dùng chung đặt trong `packages/shared`.
- Hàm/module nhỏ, tên rõ nghĩa; tránh file “god object”.
- Không copy/paste logic giữa client và server; trích xuất vào shared khi thật sự dùng chung.
- Lỗi phải có ngữ cảnh đủ để debug, không nuốt lỗi im lặng.
- README/tài liệu người dùng bằng tiếng Việt; code và tên biến bằng tiếng Anh.

## Next.js/React/HUD

- Next.js App Router; Server Component mặc định, Client Component chỉ khi cần tương tác/browser API.
- Three.js chỉ chạy phía client và được tải động khi cần.
- Zustand cho HUD/settings; không đưa vị trí nhân vật mỗi frame vào React state.
- HUD phải đọc được trên desktop và mobile; không để chữ tràn hoặc che thao tác chính.

## Three.js

- Pin exact version; đọc migration guide khi nâng cấp.
- Tách scene, world generation, player controller, camera rig, effects và asset loader.
- Dùng delta time có clamp, damping/lerp cho camera và vận tốc.
- InstancedMesh/LOD cho vật lặp lại; giới hạn pixel ratio theo chất lượng.
- Dispose tài nguyên GPU và listener khi unmount/rời zone.
- Không để model tự vẽ chữ quan trọng; chữ HUD/UI do code/DOM vẽ.

## Colyseus/server

- Server authoritative cho combat, loot, kinh tế, đột phá và giao dịch.
- Kiểm tra input, quyền, khoảng cách, hồi chiêu, tài nguyên và tốc độ.
- Message/protocol có type và version trong shared package.
- Giao dịch tài sản dùng transaction + idempotency key.
- Log đủ để truy vết giao dịch và gian lận, không log secret.

## Dữ liệu game

- Cảnh giới, công pháp, item, NPC, quest và quái là dữ liệu có schema.
- ID ổn định, không đổi tùy tiện sau khi phát hành.
- Thay đổi cân bằng phải ghi lý do và ảnh hưởng dự kiến trong PR.
