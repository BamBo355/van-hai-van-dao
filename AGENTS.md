# AGENTS.md — Luật bắt buộc cho mọi agent

Dự án này được triển khai bởi Nexus (`nexus-muse`), Linh Nhãn (`linh-nhan`, profile Hermes riêng cho dự án trên Mac) và Nexus (PC) (`nexus-pc`). Trong task/label/branch/claim/handoff luôn dùng mã định danh, không ghi mỗi chữ “Nexus”.

## Trước khi nhận việc

1. Đọc `.agent/skills/registry.yaml`, skill lõi `.agent/skills/van-hai-van-dao/SKILL.md` và skill chuyên ngành đã đăng ký liên quan tới task.
2. Đọc Issue của task, ADR liên quan và kiểm tra task ở trạng thái Ready.
3. Claim task theo giao thức trong skill trước khi sửa bất kỳ file nào.
4. Ghi skill version, commit nền, branch và phạm vi file trong comment claim.
5. Kiểm tra Node/npm và stack lock. Lệch version thì dừng báo blocked, không tự đổi stack.

## Luật không được phá

- TypeScript strict là ngôn ngữ chính; Next.js + Three.js thuần + Colyseus + PostgreSQL + Redis.
- Không tự đưa Python/Go/Rust/C#, engine 3D khác, framework khác hoặc package manager khác vào runtime.
- Không nâng version trong task tính năng.
- Một task, một branch, một PR; không sửa ngoài phạm vi đã claim.
- Server authoritative cho combat, loot, kinh tế, đột phá và giao dịch.
- Xong việc phải có PR, handoff và bằng chứng kiểm thử.
- Quyết định quan trọng phải ghi vào Issue/ADR, không chỉ nằm trong chat.

Chi tiết đầy đủ nằm trong `.agent/skills/van-hai-van-dao/`.

Skill chuyên ngành không được ghi đè skill lõi. Skill chưa đăng ký trong registry thì không được dùng cho dự án.
