# Kiểm thử và phát hành — Vân Hải Vấn Đạo

## Trước PR

Chạy các lệnh repo đã định nghĩa:

```bash
npm ci
npm run check:stack
npm run lint
npm run typecheck
npm run test
npm run build
```

Không bịa kết quả. Lệnh nào chưa tồn tại hoặc không chạy được phải ghi rõ trong PR.

## Bằng chứng theo loại thay đổi

| Thay đổi | Bằng chứng tối thiểu |
|---|---|
| UI/HUD | Ảnh desktop + mobile, trạng thái tràn chữ |
| 3D/camera/bay | Video hoặc chuỗi ảnh, FPS/thiết bị/chất lượng đồ họa |
| Combat/server | Test logic, test input gian lận khi phù hợp |
| Kinh tế/vật phẩm | Test transaction, trùng yêu cầu, mất kết nối |
| Database | Migration lên/xuống hoặc kế hoạch rollback |
| Asset | Nguồn/giấy phép, kích thước, polygon/texture, ảnh trong scene |
| Dependency/version | Changelog/migration guide, test hồi quy, cập nhật stack lock |

## CI và merge

- PR phải qua kiểm tra stack, lint, typecheck, test và build.
- Không merge khi lockfile lệch hoặc có dependency cấm.
- Reviewer kiểm tra phạm vi file đúng claim.
- Deploy production cần chủ dự án duyệt.
- Mọi bản phát hành phải có cách rollback hoặc ghi rõ vì sao không rollback được.

## Báo cáo hiệu năng

Ghi thiết bị, trình duyệt, độ phân giải, Graphics Low/Auto/High, FPS trung bình và FPS thấp. Không tuyên bố “mượt” chỉ bằng cảm giác trên một máy mạnh.
