# Ca bệnh an toàn – cài lên Google Sheet (khoảng 10 phút)

App chạy được theo hai cách:

- **Artifact trên claude.ai:** lưu trên máy, có Claude sẵn ở bước 5. Hợp để dùng thử.
- **Web App của Apps Script (hướng dẫn này):** lưu vào Google Sheet và Drive, mở ca từ nhiều máy, có nhật ký chung, email nhắc gỡ bài.

## 1. Mở Sheet dữ liệu

Sheet **"Ca bệnh an toàn – Dữ liệu"** đã có sẵn trong thư mục Drive dự án, đủ các tab HoSoDongY, GoiTruyenThong, Anh, NhatKy, CaiDat.

## 2. Dán code

1. Trong Sheet: **Extensions > Apps Script**.
2. Xoá code có sẵn trong `Code.gs`, dán nội dung [`apps-script/Code.gs`](apps-script/Code.gs).
3. Bấm **+ > HTML**, đặt tên `Index` (chữ I hoa), dán toàn bộ [`index.html`](index.html).
4. Bấm **Save**.

## 3. Cài đặt lần đầu

1. Quay lại Sheet, tải lại trang. Menu **Ca bệnh an toàn** hiện ra.
2. Chọn **Ca bệnh an toàn > Cài đặt lần đầu**, cho phép quyền. Script sẽ:
   - tạo mã bí mật, ghi vào tab CaiDat;
   - tạo thư mục `ChuKy` và `AnhAnDanh` trong thư mục Drive ghi ở `THU_MUC_ANH_ID`;
   - khoá sửa tab HoSoDongY (chỉ chủ sở hữu);
   - đặt lịch kiểm tra hết hạn đồng ý lúc 7h mỗi ngày, gửi email nếu có ca cần gỡ bài.
3. (Tuỳ chọn) **Ca bệnh an toàn > Đặt khóa Claude API** để bước 5 gọi Claude. Khóa nằm trong Script Properties, không ghi vào Sheet. Không có khóa thì bước 5 dùng "Tự soạn từ tóm tắt".

## 4. Triển khai

1. Trong Apps Script: **Deploy > New deployment**, bấm ⚙️ chọn **Web app**.
2. **Execute as:** Me. **Who has access:** chọn **Anyone with Google account** (an toàn hơn) hoặc **Anyone** nếu bác sĩ không dùng tài khoản Google. Mọi yêu cầu đều phải có mã bí mật.
3. **Deploy**, cho phép quyền, copy link **Web app URL** (đuôi `/exec`).
4. Mở link trên điện thoại, nhập mã bí mật một lần. Có thể "Thêm vào màn hình chính" để mở như app.

Mỗi lần sửa code: **Deploy > Manage deployments > ✏️ > Version: New version > Deploy**. Link giữ nguyên.

## Dữ liệu đi đâu

| Dữ liệu | Nơi lưu | Ai thấy |
|---|---|---|
| Họ tên, năm sinh, người ký, các mục đồng ý | Tab HoSoDongY | Người được chia sẻ Sheet (khoá sửa chỉ chặn sửa, không chặn xem) |
| Chữ ký tay (PNG) | Drive › ChuKy | Theo quyền thư mục Drive |
| Ảnh đã ẩn danh | Drive › AnhAnDanh › mã ca, và tab Anh | Theo quyền thư mục Drive |
| Tóm tắt, bài đã duyệt, kênh đã đăng | Tab GoiTruyenThong | Người được chia sẻ Sheet |
| Ai làm gì, lúc nào | Tab NhatKy | Người được chia sẻ Sheet |
| Gửi Claude ở bước 5 | Tóm tắt không tên, không mã ca; ảnh ẩn danh chỉ khi người bệnh đồng ý cho AI (Sheet kiểm lại) | Anthropic API |

Ảnh gốc không bao giờ rời điện thoại: app vẽ lại ảnh (xoá EXIF/GPS) và che xong mới gửi lên.

**Xoá ca** trong app sẽ xoá dòng ở cả ba tab dữ liệu, đưa ảnh và chữ ký vào thùng rác Drive (Drive tự xoá hẳn sau 30 ngày; muốn xoá ngay thì dọn thùng rác). Nhật ký chỉ giữ mã ca và dòng "Xóa toàn bộ dữ liệu ca".

## Tự dò chữ trên ảnh (bước 3)

- Bản Apps Script tải tesseract.js 7.0.0 và dữ liệu ngôn ngữ từ cdn.jsdelivr.net ở lần bấm đầu tiên (khoảng vài MB), sau đó trình duyệt lưu lại. Ảnh không rời điện thoại.
- Bản artifact phát kèm các file này. Chạy `tess/lay-thu-vien.sh` trước khi publish.
- Giấy phép các thư viện: xem [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) và trang **Pháp lý** trong app.

## Lưu ý trước khi dùng thật

- Tab HoSoDongY là dữ liệu sức khỏe kèm danh tính (dữ liệu nhạy cảm theo NĐ 356/2025). Dùng tài khoản Google Workspace của bệnh viện thay Gmail cá nhân, và **không chia sẻ Sheet** cho người không phụ trách.
- Checklist đồng ý là bản dựng theo luật; cần pháp chế bệnh viện rà lại, hoặc thay bằng mẫu riêng của bệnh viện.
- Lần đầu mở app, mỗi máy phải đồng ý điều khoản sử dụng và miễn trừ trách nhiệm (trang **Pháp lý** ở chân trang). Nếu sửa điều khoản, tăng `TERMS_V` trong `index.html` để mọi máy đồng ý lại.
- Apps Script giới hạn thời gian mỗi lần gọi ngoài. Nếu bước 5 báo hết giờ, giữ `MUC_SUY_NGHI` ở `low` trong tab CaiDat.
- Ca tạo khi chưa kết nối Sheet chỉ nằm trên máy đó.
