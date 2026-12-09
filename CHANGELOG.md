# Nhật ký cập nhật

Mỗi khi có bản mới: dán đè các file được nhắc tới vào Apps Script, rồi vào **Deploy > Manage deployments > ✏️ > Version: New version > Deploy**. Link `/exec` và dữ liệu trong Google Sheet giữ nguyên.

## v1.1 – 08/12/2026

**Cần dán lại:** `apps-script/Code.gs`

- **Kết nối và tra khách nhanh hơn.** Trước đây mỗi lần bấm (kết nối, tra khách, lưu đơn) phần mềm đều kiểm tra lại toàn bộ tab, cột và mã bí mật trong Sheet. Giờ chỉ kiểm tra một lần, rồi nhớ lại; chỉ kiểm tra lại khi mở link `/exec`, khi bản code mới có thêm cột hoặc mục cài đặt, hoặc khi thiếu tab.
- Tab **CaiDat** được nhớ tạm tối đa 2 phút. Sửa ô trong CaiDat thì thường thấy ngay; nếu chưa thấy, đợi tối đa 2 phút.
- Xoá mã bí mật ở CaiDat vẫn tự tạo mã mới như cũ.
- Lần đầu chạy bản này, Google có thể hỏi cấp quyền thêm (bộ nhớ của script): bấm cho phép.

## v1.0 – 07/12/2026

Bản đầu tiên.

- Phần mềm order quán cà phê, lưu vào Google Sheet: tra khách bằng giọng nói hoặc số điện thoại, gợi ý món, tích điểm, thanh toán tiền mặt hoặc VietQR, báo cáo hôm nay, sửa menu, xoá đơn có hoàn tác, tab cảnh báo và email báo cáo 21h.
- Mở link `/exec` là tự tạo các tab, cột, mục cài đặt và mã bí mật còn thiếu.
- Bản xem thử: hiện rõ nút **Kết nối Google Sheet**.
- Báo rõ nguyên nhân khi không kết nối được Apps Script.
