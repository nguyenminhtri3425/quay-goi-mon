# ☕ Quầy gọi món – phần mềm order quán cà phê miễn phí

Khách đọc số điện thoại, quầy biết ngay lần trước khách uống gì, còn mấy ly nữa được tặng, và nên gợi ý món gì hôm nay. Dữ liệu lưu thẳng vào **Google Sheet của quán bạn**: không thuê máy chủ, không phí hằng tháng.

Làm bởi **[103cookie](assets/103cookie-logo.webp)** · Mã nguồn mở, giấy phép MIT · Ai cũng dùng được.

![Màn hình order](docs/man-hinh-order.jpg)

## Tính năng

- **Tra khách bằng giọng nói hoặc gõ:** số điện thoại, 4 số cuối hoặc tên (không cần dấu). Đủ 10 số là tự tra.
- **Thẻ khách:** món lần trước, đường/đá, món hay gọi, tổng chi, lịch sử gần đây. Máy đọc to kết quả bằng tiếng Việt.
- **Gợi ý món:** món chưa thử cùng gu, món ăn kèm, thói quen theo buổi (ví dụ "buổi chiều khách hay đổi sang trà đào").
- **Tích điểm:** đủ 10 ly tặng 1 (đổi số ly ở tab CaiDat). Thẻ hiện "còn 2 ly nữa được tặng", giọng đọc báo khi khách đủ điểm, bấm "🎁 Ly tặng" là món về 0đ.
- **Một đơn nhiều món**, mỗi món chỉnh riêng đường, đá, ghi chú và **topping tính tiền** (thêm shot, trân châu, kem cheese…).
- **Thanh toán:** tiền mặt (tự tính tiền thối) hoặc chuyển khoản với **mã VietQR có sẵn số tiền**.
- **Báo cáo hôm nay:** doanh thu so với hôm qua, số đơn, số ly, giờ đông khách, món bán chạy, tiền mặt/chuyển khoản.
- **Sửa menu ngay trên trang:** thêm, xoá, đổi giá, đổi màu ly, tạm ẩn món.
- **Xoá đơn có nút Hoàn tác.**
- **Cảnh báo trong Google Sheet:** doanh thu dưới mục tiêu, món bán chậm, cost nguyên liệu cao, email báo cáo 21h mỗi ngày.

![Báo cáo hôm nay](docs/bao-cao.jpg)

## Dùng thử

Mở trang GitHub Pages của dự án rồi bấm **"Xem thử với dữ liệu mẫu"**. Mọi tính năng chạy ngay trong trình duyệt với dữ liệu giả, không lưu gì cả.

## Cài cho quán của bạn (khoảng 10 phút)

Cần: một tài khoản Google và máy tính để cài lần đầu.

**1. Tạo Google Sheet**
- Tải file [`Mau-Google-Sheet.xlsx`](Mau-Google-Sheet.xlsx) lên Google Drive, mở bằng Google Sheets.
- Chọn **File > Save as Google Sheets**. Từ đây làm trên file mới.
- Vào **File > Settings > Time zone**, chọn **(GMT+07:00)**.

**2. Dán code vào Apps Script**
- Trong file Sheet, vào **Extensions > Apps Script**.
- Xoá code có sẵn trong `Code.gs`, dán nội dung [`apps-script/Code.gs`](apps-script/Code.gs).
- Bấm **+ > Script**, đặt tên `CanhBao`, dán [`apps-script/CanhBao.gs`](apps-script/CanhBao.gs).
- Bấm **+ > HTML**, đặt tên `Index` (chữ I hoa), dán [`index.html`](index.html).
- Bấm **Save**.

**3. Triển khai**
- **Deploy > New deployment**, bấm ⚙️ chọn **Web app**.
- **Execute as:** Me. **Who has access:** Anyone.
- Bấm **Deploy**, cho phép quyền. Khi Google báo "chưa xác minh", chọn **Advanced > Go to … (unsafe)**: đây là code của chính bạn.
- Copy link **Web app URL** (đuôi `/exec`).

**4. Lấy mã bí mật và cài đặt quán**
- Mở link `/exec` một lần. Tab **CaiDat** trong Sheet sẽ tự có **Mã bí mật**.
- Điền ở tab CaiDat: tên quán, link logo (nếu có), mã ngân hàng, số tài khoản, tên chủ tài khoản (để hiện VietQR), mã PIN quản lý (nên đặt).
- Sửa menu và giá ở tab **Menu**. Giá trong file mẫu chỉ là ví dụ.

**5. Mở trang order trên máy ở quầy (chọn 1 trong 2)**
- **Link `/exec`:** dùng được ngay, nhập mã bí mật một lần. Nút micro có thể bị Google chặn; khi đó dùng đọc chính tả của máy (Mac: Fn hai lần; Windows: Win + H; tablet: nút micro trên bàn phím).
- **Trang GitHub Pages của dự án:** bấm nút kết nối, dán link `/exec` và mã bí mật. **Nút micro chạy bình thường.** Máy tự nhớ, lần sau mở là dùng.

**6. Cảnh báo và email (tuỳ chọn)**
- Tải lại Google Sheet, chọn menu **☕ Quán > Tạo / cập nhật tab Cảnh báo**.
- Muốn có email mỗi tối: chọn **☕ Quán > Bật email báo cáo 21h mỗi ngày**.

## Cập nhật phiên bản mới

Dán đè các file mới vào Apps Script, rồi vào **Deploy > Manage deployments > ✏️ > Version: New version > Deploy**. Link `/exec` giữ nguyên, dữ liệu giữ nguyên. Tab và cột mới được tự thêm.

Xem bản mới có gì và cần dán lại file nào trong [`CHANGELOG.md`](CHANGELOG.md).

## Dữ liệu và bảo mật

- Số điện thoại, đơn hàng, doanh thu **chỉ nằm trong Google Sheet của bạn**. Repo này không chứa dữ liệu của quán nào.
- Mọi yêu cầu đọc hoặc ghi đều phải kèm **mã bí mật**. Không có mã thì link `/exec` không trả dữ liệu.
- Chỉ đưa mã cho nhân viên. Lộ mã thì xoá mã ở tab CaiDat: mã mới tự tạo, mọi máy phải nhập lại.
- Mã PIN quản lý bảo vệ việc sửa menu và xoá đơn.
- Chỉ lưu số điện thoại khi khách đồng ý (có ô tick trên trang order).

## Hỏi nhanh

| Gặp lỗi | Cách xử lý |
|---|---|
| "Micro chưa được cho phép" | Dùng trang GitHub Pages, hoặc đọc chính tả của máy. Trang xem thử trên Claude luôn chặn micro. |
| Giọng đọc lơ lớ | Mở bằng Microsoft Edge (giọng HoaiMy/NamMinh), hoặc cài giọng tiếng Việt vào máy. |
| Không hiện mã QR | Điền đủ mã ngân hàng, số tài khoản ở tab CaiDat. |
| "Sai mã bí mật" | Xem lại mã ở tab CaiDat, bấm nút kết nối trên trang để nhập lại. |
| "Không kết nối được Apps Script" | Kiểm tra link đuôi `/exec` và quyền **Anyone** khi Deploy. |

## Các file

| File | Dùng để |
|---|---|
| `index.html` | Trang order: dán vào Apps Script (tên `Index`), đồng thời là trang GitHub Pages |
| `apps-script/Code.gs` | Phần xử lý dữ liệu trong Google Sheet |
| `apps-script/CanhBao.gs` | Tab cảnh báo và email báo cáo hằng ngày |
| `Mau-Google-Sheet.xlsx` | File Google Sheet mẫu, menu ví dụ |
| `CHANGELOG.md` | Nhật ký cập nhật: mỗi bản mới có gì |
| `docs/` | Ảnh chụp màn hình |

## Giấy phép

MIT. Bạn được dùng, sửa, chia sẻ miễn phí, kể cả cho mục đích kinh doanh. Vui lòng giữ dòng ghi công **"Làm bởi 103cookie"**.

Nếu phần mềm giúp ích cho quán bạn, ghé **103cookie** uống một ly nhé ♥
