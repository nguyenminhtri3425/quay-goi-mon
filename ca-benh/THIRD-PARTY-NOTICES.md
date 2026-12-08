# Thông báo giấy phép bên thứ ba

Ứng dụng "Ca bệnh an toàn" dùng các thành phần sau. Ứng dụng giữ nguyên mã nguồn và thông báo bản quyền của chúng. Trong app, các thông báo này nằm ở trang **Pháp lý, giấy phép và miễn trừ trách nhiệm**.

| Thành phần | Phiên bản | Giấy phép | Nguồn |
|---|---|---|---|
| tesseract.js | 7.0.0 | Apache License 2.0 | https://github.com/naptha/tesseract.js |
| tesseract.js-core: bản WebAssembly của Tesseract OCR, kèm Leptonica | 7.0.0 | Apache License 2.0 (Tesseract), giấy phép kiểu BSD (Leptonica) | https://github.com/naptha/tesseract.js-core |
| Dữ liệu ngôn ngữ `eng` (tessdata_best, bản int) qua gói `@tesseract.js-data/eng` | 1.0.0 | Apache License 2.0 (dữ liệu), MIT (gói npm) | https://github.com/tesseract-ocr/tessdata_best |
| buffer, ieee754, regenerator-runtime, zlib.js: thư viện đóng gói sẵn trong `worker.min.js` | theo bản build của tesseract.js 7.0.0 | MIT, BSD-3-Clause | xem `tess/licenses/worker-bundled-notices.txt` |
| Phông chữ Be Vietnam Pro, tải từ Google Fonts | — | SIL Open Font License 1.1 | https://github.com/bettergui/BeVietnamPro |

Toàn văn Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0

`tess/lay-thu-vien.sh` tải các file thư viện và chép kèm toàn văn giấy phép vào `tess/licenses/`. Khi publish artifact, các file đó được phát cùng `index.html`. Bản Apps Script tải thư viện từ cdn.jsdelivr.net và trỏ liên kết giấy phép về kho GitHub gốc.

## Dịch vụ, không phải mã nguồn mở

- **Claude API (Anthropic):** soạn bản nháp ở bước 5, theo điều khoản thương mại của Anthropic.
- **Google Apps Script, Sheets, Drive:** lưu dữ liệu khi kết nối Sheet, theo điều khoản của Google.

## Mã nguồn của ứng dụng

Mã nguồn của chính ứng dụng thuộc chủ sở hữu dự án và chưa được công bố theo giấy phép mã nguồn mở. Chữ ký tay, che ảnh, chú thích ảnh và vẽ thẻ được viết riêng, không dùng thư viện ngoài.
