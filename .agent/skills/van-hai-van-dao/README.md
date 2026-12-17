# Cài đặt skill Vân Hải Vấn Đạo cho ba agent

## Nguyên tắc

Chỉ có một bản skill chính thức trong repo game:

```text
.agent/skills/van-hai-van-dao/
```

Không sửa bản copy riêng trên từng máy. Mọi thay đổi skill đi qua PR vào repo, tăng version và ghi lý do.

## Nexus

- Đọc skill từ repo trước mỗi task.
- Nếu môi trường Nexus hỗ trợ custom skill, đăng ký bản trong repo hoặc đồng bộ từ repo; không duy trì bản sửa tay riêng.

## Linh Nhãn — profile Hermes trên Mac

- Clone repo game về Mac.
- Trỏ thư mục skill của profile Linh Nhãn tới `.agent/skills/van-hai-van-dao/` bằng symlink nếu Hermes hỗ trợ, hoặc cấu hình profile đọc skill từ repo.
- Trước task phải `git pull` để nhận skill mới nhất.

## LLM/agent runner trên PC

- Clone repo game về PC.
- Agent runner nạp `SKILL.md` vào ngữ cảnh hệ thống/task và đọc `references/` theo nhu cầu.
- Watcher chỉ nhận task khi đã kiểm tra skill version, Node version và claim trên GitHub.

## Kiểm tra stack

Từ gốc repo game:

```bash
node .agent/skills/van-hai-van-dao/scripts/check-stack.mjs .
```

Khi scaffold xong, thêm vào `package.json`:

```json
{
  "scripts": {
    "check:stack": "node .agent/skills/van-hai-van-dao/scripts/check-stack.mjs ."
  }
}
```

CI phải chạy `npm run check:stack` và chặn merge nếu lệch stack/version hoặc có dependency cấm.
