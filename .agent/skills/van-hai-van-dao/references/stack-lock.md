# Stack Lock — Vân Hải Vấn Đạo

## 1. Baseline khởi tạo

Baseline dưới đây là điểm bắt đầu để scaffold. Khi scaffold thật, Nexus phải kiểm chứng lại version trên npm/official docs trong cùng ngày, ghi version chính xác đã cài vào `package.json`, `package-lock.json` và `stack.lock.json` trong cùng một PR. Sau khi PR scaffold merge, **lockfile là sự thật**, không agent nào tự dùng version “mới hơn cho tốt”.

| Hạng mục | Khóa bắt buộc | Ghi chú |
|---|---|---|
| Node.js | 24 LTS | `.nvmrc` ghi `24`; Docker dùng image Node 24; `engines` khóa dòng 24 |
| Package manager | npm | Một `package-lock.json` ở gốc repo; cấm yarn/pnpm/bun lockfile |
| Ngôn ngữ | TypeScript strict | Web, client, server, shared, tools chính |
| Web | Next.js 16.5.2, App Router | Baseline kiểm chứng 17/12/2026; chỉ nâng theo quy trình nâng cấp |
| React | Dòng React 19 đi kèm Next.js đã khóa | Version chính xác do lockfile scaffold quyết định |
| 3D | Three.js 0.187.0 | Baseline kiểm chứng 17/12/2026; pin exact, không dùng `latest` |
| HUD state | Zustand | Chỉ HUD/settings; không state mỗi frame |
| CSS | Tailwind CSS v4 | Version chính xác trong lockfile |
| Multiplayer | Colyseus dòng 0.18 | Version patch chính xác phải pin khi scaffold; client dùng `@colyseus/sdk` cùng dòng |
| Database | PostgreSQL | Version server ghi trong Docker/Compose và tài liệu deploy |
| Cache/presence | Redis | Version server ghi trong Docker/Compose |
| Asset | GLB/glTF, KTX2/Basis, Draco/Meshopt | Theo pipeline asset đã duyệt |

## 2. Luật version

- Dependency trực tiếp phải pin exact version trong `package.json` khi scaffold, trừ khi Nexus ghi ngoại lệ trong ADR.
- Không dùng `latest`, `*`, URL GitHub không khóa commit, hoặc CDN không khóa version cho code production.
- `npm ci` là lệnh cài đặt chuẩn. Không dùng `npm install` tùy tiện làm thay đổi lockfile ngoài task dependency.
- Nếu `package.json`, lockfile và `stack.lock.json` lệch nhau, task bị blocked cho tới khi Nexus xử lý.
- Máy Mac, PC và môi trường Nexus phải dùng cùng Node major và cùng lockfile. Khác hệ điều hành được phép; khác runtime/dependency thì không.

## 3. Chính sách nâng cấp

- **Patch bảo mật:** task riêng, ưu tiên cao, kiểm thử hồi quy.
- **Minor:** xét theo tháng/quý, task riêng, đọc changelog/migration guide.
- **Major:** cần ADR, kế hoạch migration, nhánh riêng và chủ dự án duyệt.
- Không nâng version trong task tính năng/sửa lỗi không liên quan.
- Chỉ một agent thực hiện nâng cấp tại một thời điểm. Sau khi merge, hai agent còn lại rebase/pull trước khi tiếp tục.
- Three.js và Colyseus phải đọc migration guide mỗi lần nâng vì API có thể thay đổi giữa các dòng.

## 4. Dependency mới

Thêm dependency phải ghi trong Issue/PR:

1. Vấn đề cần giải quyết.
2. Vì sao code hiện có/thư viện đã khóa không đủ.
3. Kích thước, giấy phép, mức bảo trì và rủi ro bảo mật.
4. Ảnh hưởng bundle/server.
5. Cách gỡ bỏ nếu không còn dùng.

Dependency lớn, engine mới, ngôn ngữ mới hoặc framework mới cần ADR và chủ dự án duyệt.

## 5. Cấm mặc định

- Python/Go/Rust/C#/Java cho runtime game/server.
- Unity/Godot/Babylon.js/PlayCanvas.
- React Three Fiber/drei, trừ ADR mới.
- ORM, state library, UI kit hoặc physics engine thứ hai chồng lên lựa chọn đã khóa.
- Tự viết lại hệ thống đã có trong stack chỉ vì agent quen cách khác.

Python offline trong `tools/python/` là ngoại lệ hẹp: phải có `README.md` tiếng Việt, khóa version thư viện, đầu ra xác định và không ảnh hưởng lệnh chạy game.
