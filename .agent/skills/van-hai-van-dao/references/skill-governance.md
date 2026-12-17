# Quản trị nhiều skill — Vân Hải Vấn Đạo

## 1. Mô hình skill

Dự án dùng mô hình **skill lõi + skill chuyên ngành**:

- **Skill lõi** `van-hai-van-dao` là hiến pháp dự án: stack/version khóa, kiến trúc, claim/handoff, chuẩn code, thiết kế cốt lõi và kiểm thử.
- **Skill chuyên ngành** bổ sung chuyên môn sâu cho một phạm vi hẹp, ví dụ Three.js flight, Colyseus server, cân bằng game, asset pipeline, NPC content hoặc QA/release.
- Skill chung bên ngoài dự án chỉ là tham khảo; không được ghi đè luật dự án.

Mọi skill chính thức nằm trong `.agent/skills/` và phải được đăng ký trong `.agent/skills/registry.yaml`. Skill chưa đăng ký thì ba agent không được dùng cho dự án.

## 2. Thứ tự ưu tiên khi mâu thuẫn

```text
Yêu cầu mới nhất của chủ dự án
> ADR đã duyệt
> Skill lõi van-hai-van-dao
> Skill chuyên ngành van-hai-*
> Skill chung bên ngoài dự án
> Thói quen/trí nhớ riêng của từng agent
```

Skill chuyên ngành không được tự đổi ngôn ngữ, framework, engine, package manager hoặc version mà skill lõi đã khóa. Muốn đổi các thứ đó phải có ADR và chủ dự án duyệt, rồi cập nhật skill lõi trước.

Nếu hai skill mâu thuẫn mà thứ tự ưu tiên không giải quyết được, agent phải dừng, chuyển task sang Blocked và chờ Nexus/chủ dự án quyết định. Không tự chọn luật mình thích.

## 3. Quy tắc đặt tên và phạm vi

- Skill dự án dùng namespace `van-hai-*`.
- Mỗi skill chỉ phụ trách một phạm vi rõ ràng; mô tả kích hoạt phải nói rõ khi nào dùng và khi nào không dùng.
- Không tạo skill mới nếu nội dung chỉ là một đoạn ngắn có thể nằm trong references của skill hiện có.
- Không sao chép nguyên văn luật của skill lõi sang skill con; skill con phải tuyên bố kế thừa skill lõi và chỉ ghi phần chuyên ngành.
- Skill cho công cụ offline, ví dụ Python xử lý asset, phải ghi rõ phạm vi offline và thư mục được phép; không được hiểu thành quyền đưa ngôn ngữ đó vào runtime.

## 4. Quy trình thêm skill mới

1. Mở Issue đề xuất: vấn đề, phạm vi, task mẫu sẽ dùng skill, vì sao skill hiện có chưa đủ.
2. Kiểm tra trùng lặp/xung đột với registry và các skill hiện có.
3. Soạn skill trong branch riêng theo mẫu claim/handoff của dự án.
4. Thử skill với ít nhất ba tình huống: task đúng phạm vi, task ngoài phạm vi và task có nguy cơ xung đột với skill lõi.
5. Nexus review; chủ dự án duyệt skill mới hoặc thay đổi lớn.
6. Merge PR, cập nhật `registry.yaml`, tăng version và thông báo để Hermes/PC pull bản mới.
7. Khi claim task, agent ghi rõ skill lõi và skill chuyên ngành đang dùng cùng version.

## 5. Version và vòng đời

- Dùng semantic versioning cho từng skill.
- Patch: sửa chữ, làm rõ luật, không đổi hành vi bắt buộc.
- Minor: thêm luật/quy trình mới tương thích ngược.
- Major: đổi luật bắt buộc, phạm vi hoặc yêu cầu agent thay đổi cách làm.
- Skill không còn dùng thì đánh dấu `deprecated` trong registry, ghi skill thay thế và thời điểm loại bỏ; không xóa đột ngột khi task cũ còn tham chiếu.
- Không sửa bản copy local trên từng máy. Mọi thay đổi đi qua PR vào repo.

## 6. Kiểm soát xung đột

Trước khi merge skill mới/sửa skill, reviewer phải kiểm tra:

- Trigger/mô tả có giành task của skill khác không.
- Có luật nào mâu thuẫn skill lõi, ADR hoặc stack lock không.
- Có dependency/version mới bị lén đưa vào không.
- Có trùng nội dung khiến hai nơi cùng phải bảo trì không.
- Agent có biết phải dừng khi nào và hỏi ai không.

CI nên kiểm tra registry hợp lệ, skill được đăng ký tồn tại, version trong `SKILL.md` khớp registry và không có hai skill active trùng tên.
