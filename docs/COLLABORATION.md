# Giao thức phối hợp Nexus – Linh Nhãn – Nexus (PC)

> Mục tiêu: ba agent cùng hiểu một trạng thái dự án, không làm trùng việc, và khi một agent xong phần A thì hai agent còn lại tự biết A đã xong để nhận phần tiếp theo.

## 1. Nguyên tắc cốt lõi

Không đồng bộ bằng trí nhớ trong chat. Đồng bộ bằng bốn thứ:

1. **Một nguồn sự thật duy nhất** cho code, tài liệu, quyết định và trạng thái công việc.
2. **Khóa việc (claim/lease)** trước khi làm, để không ai nhận trùng.
3. **Bàn giao có cấu trúc** khi xong, để agent tiếp theo không phải đoán.
4. **Sự kiện tự động** (webhook/polling) để agent được đánh thức khi có việc mới.

Thứ tự ưu tiên khi thông tin mâu thuẫn:

```text
Code đã merge vào main
> Quyết định đã ghi trong ADR
> Trạng thái Issue/PR trên GitHub
> Tài liệu trong repo
> Nội dung chat của từng agent
```

Quyết định chốt trong chat mà chưa ghi vào repo/Issue thì chưa coi là quyết định chính thức.

---

## 2. Kiến trúc tổng thể

```mermaid
flowchart TD
    H[Huynh<br/>Product Owner, duyệt cổng lớn] --> O[Nexus<br/>Kiến trúc, điều phối, review, tích hợp]
    O <--> G[(GitHub Repo<br/>code, docs, ADR, PR)]
    O <--> I[GitHub Issues / Projects<br/>task, claim, trạng thái, phụ thuộc]
    HM[Linh Nhãn (Hermes Mac)<br/>chạy thử local, asset, visual QA] <--> G
    HM <--> I
    PC[LLM + agent runner trên PC<br/>tác vụ nặng, mô phỏng, sinh nội dung] <--> G
    PC <--> I
    I -->|webhook / polling| N[Discord hoặc Telegram<br/>thông báo sự kiện]
    N --> HM
    N --> PC
    I -->|kiểm tra định kỳ| O
```

### Vai trò đề xuất

| Thành viên | Vai trò chính | Không nên làm |
|---|---|---|
| Huynh | Chốt tầm nhìn, phạm vi, cảm giác game, duyệt mốc lớn | Vi quản lý từng task nhỏ |
| Nexus | Kiến trúc, chia task, code client/server quan trọng, review PR, tích hợp, deploy, kiểm chứng | Tự ý đổi phạm vi lớn chưa qua huynh |
| Linh Nhãn (`linh-nhan`) | Chạy game trên Mac, kiểm tra hình ảnh/điều khiển, quản lý asset local, sửa lỗi môi trường Mac, nhận thông báo qua gateway | Sửa cùng module với Nexus khi chưa claim |
| LLM trên PC | Sinh/biến thể asset và nội dung, mô phỏng cân bằng, chạy batch test/render, phân tích log, code task độc lập được giao | Tự merge code, tự đổi kiến trúc, giữ kết quả chỉ trên PC |

Lưu ý: **LLM trần trên PC không tự biết có việc mới**. PC cần một agent runner/watcher có khả năng đọc GitHub, nhận task, chạy model/công cụ, commit/push và báo cáo. Tương tự, Hermes và Nexus cũng cần cơ chế kiểm tra sự kiện; không agent nào tự đồng bộ chỉ vì đã từng đọc chat.

---

## 3. Nguồn sự thật dùng chung

### 3.1. Repo GitHub

Một repo riêng cho game, ví dụ `van-hai-van-dao`. Cấu trúc tài liệu tối thiểu:

```text
AGENTS.md                  # Luật chung mọi agent bắt buộc đọc
README.md                  # Cách chạy dự án, tiếng Việt
docs/
  GDD.md                   # Thiết kế game
  ARCHITECTURE.md          # Kiến trúc kỹ thuật
  ROADMAP.md               # Giai đoạn và cổng kiểm chứng
  STATUS.md                # Trạng thái hiện tại, ưu tiên tự sinh từ Issues/PR
  decisions/
    ADR-0001-*.md          # Mỗi quyết định lớn một file
  handoffs/
    TASK-0001.md           # Bàn giao quan trọng, nếu cần lưu lâu dài
.agent/
  PROTOCOL.md              # Giao thức claim/handoff
  roles.yaml               # Vai trò và vùng sở hữu
  task-template.md
  handoff-template.md
```

### 3.2. GitHub Issues/Projects

Mỗi việc là một Issue có mã ổn định, ví dụ `TASK-014`. Issue chứa:

- Mục tiêu và lý do.
- Phạm vi được phép sửa.
- File/module dự kiến chạm vào.
- Task phụ thuộc phải xong trước.
- Tiêu chí hoàn thành.
- Agent được đề xuất nhận việc.
- Trạng thái, người đang claim, branch và PR liên quan.

GitHub Projects dùng các cột:

```text
Backlog → Ready → Claimed/In Progress → Review → Done
                                      ↘ Blocked
```

Chỉ task ở **Ready** và đã xong mọi phụ thuộc mới được claim.

---

## 4. Quy trình nhận việc chống trùng

```mermaid
sequenceDiagram
    participant A as Agent muốn nhận việc
    participant I as GitHub Issue
    participant O as Nexus điều phối
    participant B as Hai agent còn lại

    A->>I: Đọc task Ready, kiểm tra phụ thuộc
    A->>I: Claim: assignee + label agent + branch + phạm vi file
    I-->>B: Sự kiện task đã có chủ
    A->>A: Làm trên branch riêng, cập nhật heartbeat
    A->>I: Mở PR + handoff + bằng chứng kiểm thử
    I-->>O: Sự kiện chờ review
    O->>I: Review, merge hoặc yêu cầu sửa
    I-->>B: Task Done, task phụ thuộc chuyển Ready
    B->>I: Agent phù hợp claim task tiếp theo
```

### Luật claim

1. Trước khi làm, agent phải `git pull`, đọc `AGENTS.md`, task, ADR liên quan và kiểm tra Issue chưa có chủ.
2. Claim bằng cách đồng thời:
   - Gán assignee hoặc label `agent:nexus-muse`, `agent:linh-nhan`, `agent:nexus-pc`.
   - Chuyển trạng thái sang `Claimed/In Progress`.
   - Comment theo mẫu claim bên dưới.
   - Tạo branch riêng: `agent/nexus-muse/task-014-flight-camera`.
3. Không claim nếu task chưa Ready, còn phụ thuộc chưa Done, hoặc phạm vi file trùng task đang chạy.
4. Nếu hai agent claim gần như cùng lúc, claim có timestamp sớm hơn thắng; agent còn lại dừng ngay và chọn việc khác. Nexus là trọng tài khi tranh chấp.
5. Claim có thời hạn thuê việc (lease):
   - Task nhỏ: heartbeat ít nhất mỗi 2 giờ làm việc.
   - Task lớn: cập nhật tiến độ ít nhất mỗi ngày.
   - Quá hạn không heartbeat và không báo blocked thì Nexus có thể thu hồi, ghi rõ lý do và giao lại.
6. Muốn mở rộng phạm vi file phải comment xin mở rộng trước khi sửa, để tránh đụng task khác.

### Mẫu comment claim

```markdown
CLAIM
- Agent: hermes
- Task: TASK-014
- Branch: agent/hermes/task-014-flight-camera
- Phạm vi file: src/game/camera/*, src/game/player/*
- Kế hoạch: ...
- Kiểm thử dự kiến: ...
- Heartbeat tiếp theo: ...
```

---

## 5. Quy trình bàn giao khi xong phần A

Agent không được chỉ nói “xong rồi”. Một task chỉ Done khi có PR đã merge hoặc sản phẩm đã vào nguồn sự thật, kèm handoff.

### Mẫu handoff

```markdown
HANDOFF — TASK-014
- Kết quả: Đã làm được gì, người chơi nhìn thấy/thao tác được gì
- PR/commit: ...
- File đã đổi: ...
- Quyết định đã chốt: ... (liên kết ADR nếu có)
- Đã kiểm thử: lệnh chạy, kết quả, ảnh/video nếu là UI/3D
- Chưa làm / giới hạn: ...
- Rủi ro còn lại: ...
- Task được mở khóa: TASK-015, TASK-016
- Việc tiếp theo đề xuất: agent nào nên nhận, vì sao
```

Sau khi PR merge:

1. Issue A chuyển `Done`.
2. Hệ thống kiểm tra các task phụ thuộc vào A.
3. Task nào đủ điều kiện thì chuyển `Ready`.
4. Webhook/polling gửi sự kiện cho Hermes, PC và Nexus.
5. Agent phù hợp claim task tiếp theo theo đúng quy trình.
6. Nếu task tiếp theo cần quyết định của huynh, trạng thái là `Blocked: waiting-owner`, không agent nào tự đoán.

---

## 6. Cơ chế tự động đánh thức agent

### Giai đoạn 1 — thủ công nhưng có kỷ luật

- GitHub Issues/Projects + branch/PR + mẫu claim/handoff.
- Discord/Telegram nhận thông báo GitHub.
- Mỗi agent khi bắt đầu phiên đều đọc board và các handoff mới.
- Phù hợp để chạy ngay, ít hạ tầng.

### Giai đoạn 2 — bán tự động

- GitHub webhook gửi sự kiện tới Discord/Telegram và Hermes gateway.
- PC chạy watcher kiểm tra GitHub mỗi 1–5 phút hoặc nhận webhook qua Tailscale.
- Nexus kiểm tra board theo lịch hoặc khi huynh nhắn.
- Script tự chuyển task phụ thuộc sang Ready khi task trước Done.

### Giai đoạn 3 — điều phối tự động

- Một orchestrator nhỏ (có thể viết bằng Node/TypeScript hoặc n8n) đọc Issues/PR.
- Khi task Ready, orchestrator chọn agent theo vai trò, độ ưu tiên và trạng thái bận/rảnh.
- Gửi brief đóng gói sẵn cho agent; agent chỉ việc claim và làm.
- Dashboard hiển thị ai đang làm gì, task nào blocked, task nào chờ huynh duyệt.

Không nên nhảy thẳng tới giai đoạn 3. Chạy giai đoạn 1 vài tuần để thấy quy trình thật, rồi tự động hóa điểm đau lặp lại.

---

## 7. Phân vùng sở hữu để tránh xung đột code

Ví dụ ma trận sở hữu ban đầu:

| Khu vực | Chủ chính | Người review |
|---|---|---|
| Kiến trúc, server, database | Nexus | Huynh duyệt quyết định lớn |
| Gameplay client, camera, HUD | Nexus | Hermes kiểm tra trên Mac |
| Asset, animation, visual QA | Linh Nhãn | Nexus review tích hợp |
| Nội dung NPC, nhiệm vụ, mô phỏng cân bằng | PC LLM | Nexus/Hermes kiểm chứng |
| Deploy, CI, bảo mật | Nexus | Huynh duyệt production |
| GDD, phạm vi, cảm giác game | Huynh | Nexus phản biện và ghi ADR |

Sở hữu không có nghĩa là độc quyền vĩnh viễn. Agent khác vẫn nhận task trong khu vực đó nếu claim rõ ràng và có review của chủ khu vực.

Luật code:

- Không sửa trực tiếp `main`.
- Một task, một branch, một PR nhỏ nhất có thể.
- PR phải liên kết Issue và ghi cách kiểm thử.
- Thay đổi database/migration chỉ một task chạy tại một thời điểm.
- File dùng chung như cấu hình, schema, danh sách asset phải claim riêng.
- Không để kết quả quan trọng chỉ nằm trên Mac/PC; phải push branch hoặc đưa asset lên kho dùng chung.

---

## 8. Ví dụ một chuỗi việc

```text
TASK-010 Nexus: Thiết kế flight controller và HUD
    ↓ merge + handoff
TASK-011 Linh Nhãn: Chạy thử trên Mac, quay video, báo điểm giật camera
TASK-012 PC LLM: Mô phỏng đường cong tốc độ/độ cao, đề xuất thông số
    ↓ cả hai Done
TASK-013 Nexus: Tích hợp thông số, sửa camera, mở khóa combat trên không
```

TASK-011 và TASK-012 chạy song song được vì không sửa cùng file. TASK-013 chỉ Ready khi cả hai xong. Đây là cách chia việc đúng: song song theo đầu ra độc lập, nối tiếp theo phụ thuộc thật.

---

## 9. An toàn và quyền truy cập

- Mỗi agent dùng token riêng, quyền tối thiểu; thu hồi được độc lập.
- Không đưa mật khẩu, API key, token vào repo, Issue, PR hay handoff.
- PC không mở cổng public cho watcher/model; ưu tiên Tailscale hoặc polling ra GitHub.
- Branch protection: PR mới được merge, kiểm thử tự động phải qua.
- Deploy production và thay đổi dữ liệu thật cần huynh duyệt.
- Asset sinh bằng AI phải ghi nguồn/model và điều kiện sử dụng.

---

## 10. Kế hoạch triển khai hệ phối hợp

### Ngày 1

- Tạo repo game và board.
- Đưa `AGENTS.md`, giao thức này, GDD, roadmap vào repo.
- Tạo nhãn agent/trạng thái/ưu tiên và mẫu Issue/PR.
- Chia 10–15 task đầu tiên theo phụ thuộc.

### Tuần đầu

- Chạy thủ công claim/handoff.
- Nexus điều phối, Linh Nhãn và Nexus (PC) chỉ nhận task Ready.
- Cuối tuần xem lại: có trùng việc không, handoff thiếu gì, task nào hay blocked.

### Sau khi quy trình ổn

- Nối webhook GitHub → Discord/Telegram/Hermes.
- Viết watcher cho PC.
- Tự động chuyển task phụ thuộc sang Ready.
- Làm dashboard trạng thái và bản tóm tắt hằng ngày.

---

## 11. Mẫu task

```markdown
# TASK-000 — Tên việc

## Mục tiêu

## Bối cảnh và tài liệu liên quan

## Phạm vi được phép sửa

## Ngoài phạm vi

## Phụ thuộc
- TASK-...

## Tiêu chí hoàn thành
- [ ] ...

## Kiểm thử bắt buộc

## Agent đề xuất
- nexus / hermes / pc

## Rủi ro và điểm cần huynh quyết định
```

## 12. Luật ngắn gọn cho mọi agent

1. Đọc board trước khi làm.
2. Chưa claim thì chưa sửa.
3. Đang có chủ thì không chen vào.
4. Làm trên branch riêng.
5. Blocked thì báo sớm, ghi rõ cần ai quyết định gì.
6. Xong thì PR + handoff + bằng chứng kiểm thử.
7. Quyết định quan trọng phải ghi ADR.
8. Không để tri thức quan trọng chỉ nằm trong chat hoặc trên một máy.
