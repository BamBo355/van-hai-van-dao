# Phối hợp ba agent — claim, heartbeat, handoff

## 1. Vai trò

| Agent | Vai trò chính |
|---|---|
| Nexus | Kiến trúc, chia task, code lõi, review, tích hợp, deploy, trọng tài xung đột |
| Linh Nhãn (`linh-nhan`, profile Hermes trên Mac) | Chạy thử local, visual QA, asset, lỗi môi trường Mac |
| PC LLM/agent runner | Mô phỏng, nội dung/asset biến thể, batch test, task độc lập được giao |
| Chủ dự án | Tầm nhìn, phạm vi, cảm giác game, duyệt cổng lớn |

Vai trò không cho phép sửa ngoài task đã claim.

## 2. Trạng thái task

```text
Backlog → Ready → Claimed/In Progress → Review → Done
                                      ↘ Blocked
```

Chỉ claim task Ready, phụ thuộc đã Done và chưa có chủ.

## 3. Claim bắt buộc

Trước khi sửa file, agent phải:

1. Gán assignee/label agent.
2. Chuyển trạng thái sang Claimed/In Progress.
3. Comment claim theo `templates/claim.md`.
4. Tạo branch `agent/<agent>/task-<id>-<slug>`.
5. Ghi skill version, commit nền và phạm vi file.

Nếu hai agent claim trùng, timestamp sớm hơn thắng. Agent còn lại dừng ngay. Nexus quyết định khi tranh chấp.

## 4. Heartbeat và thu hồi

- Task nhỏ: cập nhật khi đổi hướng hoặc gặp blocked.
- Task kéo dài: heartbeat ít nhất mỗi ngày làm việc.
- Quá hạn không heartbeat, Nexus có thể thu hồi sau khi ghi lý do vào Issue.
- Agent bị thu hồi không tiếp tục push lên branch cũ nếu chưa được giao lại.

## 5. Handoff bắt buộc

Dùng `templates/handoff.md`. Task chỉ Done khi PR merge hoặc sản phẩm đã vào nguồn sự thật, kèm:

- Kết quả người chơi/hệ thống nhận được.
- PR/commit và file đã đổi.
- Quyết định/ADR liên quan.
- Bằng chứng kiểm thử.
- Giới hạn và rủi ro còn lại.
- Task được mở khóa và agent đề xuất tiếp theo.

## 6. Đánh thức agent

- GitHub webhook gửi sự kiện tới Discord/Telegram/Hermes.
- PC watcher polling GitHub hoặc nhận sự kiện qua Tailscale.
- Nexus kiểm tra board theo lịch/sự kiện.
- LLM trần không tự đồng bộ; phải có agent runner/watcher.

## 7. Xung đột

- Phạm vi file trùng nhau: task claim trước thắng; task sau chờ hoặc chia lại phạm vi.
- Muốn sửa file ngoài claim: cập nhật Issue và chờ xác nhận nếu file thuộc task khác.
- Quyết định trong chat phải ghi vào Issue/ADR trong cùng phiên làm việc.
