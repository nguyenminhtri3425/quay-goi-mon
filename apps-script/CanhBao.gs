/**
 * CẢNH BÁO DOANH THU & SỐ MÓN
 * Thêm file này vào Apps Script (bấm + > Script, đặt tên CanhBao), dán vào, Lưu.
 * Tải lại file Google Sheet: trên thanh menu sẽ có mục "☕ Quán".
 *   - Tạo / cập nhật tab Cảnh báo
 *   - Gửi báo cáo hôm nay qua email
 *   - Bật / tắt email báo cáo 21h mỗi ngày
 * Cần tab Menu, DonHang như file gốc (DonHang: B Thời gian, E Mã món, H Số lượng, J Thành tiền, L Lời).
 */

const CB_SHEET = 'CanhBao';
const CB_ITEM_ROWS = 40;          // số món tối đa theo dõi
const CB_ITEM_START = 21;         // dòng bắt đầu bảng theo món
const CB_DEFAULTS = [             // [nhãn, giá trị mặc định, định dạng, giải thích]
  ['Doanh thu mục tiêu / ngày', 3000000, '#,##0', 'Sửa theo mục tiêu của quán'],
  ['Số món mục tiêu / ngày', 100, '#,##0', 'Tổng số ly + bánh bán ra'],
  ['Báo giảm khi thấp hơn', 0.2, '0%', 'So với trung bình 7 ngày trước / tuần trước'],
  ['Món bán chậm: dưới (món / 7 ngày)', 10, '#,##0', 'Ít hơn số này trong 7 ngày là báo bán chậm'],
  ['% lời trước thuế tối thiểu', 0.25, '0%', 'Lời tháng này thấp hơn mức này là báo'],
  ['% cost NVL tối đa', 0.6, '0%', 'Món có cost nguyên liệu / giá bán cao hơn là báo']
];

/** Chỉ chủ file Sheet (người mở Sheet) mới chạy được các chức năng này. */
function chuSheet_() {
  const me = Session.getActiveUser().getEmail(), owner = Session.getEffectiveUser().getEmail();
  if (!me || me !== owner) throw new Error('Chỉ chủ Google Sheet mới chạy được chức năng này.');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('☕ Quán')
    .addItem('Tạo / cập nhật tab Cảnh báo', 'taoTabCanhBao')
    .addSeparator()
    .addItem('Gửi báo cáo hôm nay qua email', 'guiBaoCaoCuoiNgay')
    .addItem('Bật email báo cáo 21h mỗi ngày', 'batNhacHangNgay')
    .addItem('Tắt email báo cáo hằng ngày', 'tatNhacHangNgay')
    .addToUi();
}

/** Tạo (hoặc làm lại) tab CanhBao. Giữ nguyên các mục tiêu bạn đã sửa. */
function taoTabCanhBao() {
  chuSheet_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CB_SHEET);
  let targets = CB_DEFAULTS.map(d => d[1]);
  if (sh) {
    const old = sh.getRange(4, 2, CB_DEFAULTS.length, 1).getValues();
    targets = targets.map((v, i) => (old[i][0] === '' || old[i][0] == null) ? v : old[i][0]);
    sh.clear();
    sh.clearConditionalFormatRules();
  } else {
    sh = ss.insertSheet(CB_SHEET);
  }

  const WINE = '#6e1f22', CREAM = '#fbf3e6', BLUE = '#0000ff', YELLOW = '#fff2cc';
  const head = (r, text) => sh.getRange(r, 1, 1, 7).merge().setValue(text)
    .setFontWeight('bold').setFontSize(12).setFontColor(WINE).setBackground(CREAM);
  const tableHead = (r, cols) => sh.getRange(r, 1, 1, cols.length).setValues([cols])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground(WINE).setWrap(true);

  sh.getRange('A1').setValue('CẢNH BÁO DOANH THU & SỐ MÓN').setFontSize(15).setFontWeight('bold').setFontColor(WINE);
  sh.getRange('A2').setValue('Tự cập nhật theo tab DonHang. Chỉ sửa các ô chữ xanh nền vàng. Bảng theo món cần khoảng 7 ngày dữ liệu mới chính xác.')
    .setFontColor('#7a6455').setFontStyle('italic');

  // ---- Mục tiêu
  head(3, 'MỤC TIÊU & NGƯỠNG CẢNH BÁO');
  CB_DEFAULTS.forEach((d, i) => {
    const r = 4 + i;
    sh.getRange(r, 1).setValue(d[0]);
    sh.getRange(r, 2).setValue(targets[i]).setNumberFormat(d[2]).setFontColor(BLUE).setBackground(YELLOW).setFontWeight('bold');
    sh.getRange(r, 3).setValue(d[3]).setFontColor('#7a6455');
  });

  // ---- Hôm nay
  const T = 'DonHang!B:B,">="&TODAY(),DonHang!B:B,"<"&(TODAY()+1)';
  const P7 = 'DonHang!B:B,">="&(TODAY()-7),DonHang!B:B,"<"&TODAY()';
  const LW = 'DonHang!B:B,">="&(TODAY()-7),DonHang!B:B,"<"&(TODAY()-6)';
  const M = 'DonHang!B:B,">="&DATE(YEAR(TODAY()),MONTH(TODAY()),1),DonHang!B:B,"<"&DATE(YEAR(TODAY()),MONTH(TODAY())+1,1)';
  head(11, 'HÔM NAY (xem chính xác nhất lúc cuối ngày)');
  tableHead(12, ['Chỉ số', 'Thực tế', 'Mục tiêu / so sánh', '% đạt', 'Trạng thái']);
  const rows = [
    ['Doanh thu hôm nay', '=SUMIFS(DonHang!J:J,' + T + ')', '=$B$4', '=IF(C13>0,B13/C13,0)',
     '=IF(C13=0,"",IF(D13>=1,"✅ Đạt mục tiêu",IF(D13>=0.7,"⚠️ Gần đạt","🔴 Thấp so với mục tiêu")))'],
    ['Số món bán hôm nay', '=SUMIFS(DonHang!H:H,' + T + ')', '=$B$5', '=IF(C14>0,B14/C14,0)',
     '=IF(C14=0,"",IF(D14>=1,"✅ Đạt mục tiêu",IF(D14>=0.7,"⚠️ Gần đạt","🔴 Thấp so với mục tiêu")))'],
    ['Doanh thu so với TB 7 ngày trước', '=B13', '=SUMIFS(DonHang!J:J,' + P7 + ')/7', '=IF(C15>0,B15/C15,0)',
     '=IF(C15=0,"Chưa đủ dữ liệu",IF(D15<1-$B$6,"🔴 Giảm mạnh so với trung bình",IF(D15<1,"⚠️ Thấp hơn trung bình","✅ Bằng hoặc cao hơn TB")))'],
    ['Doanh thu so với cùng thứ tuần trước', '=B13', '=SUMIFS(DonHang!J:J,' + LW + ')', '=IF(C16>0,B16/C16,0)',
     '=IF(C16=0,"Chưa đủ dữ liệu",IF(D16<1-$B$6,"🔴 Giảm mạnh so với tuần trước","✅ Ổn"))'],
    ['% lời trước thuế tháng này', '=IFERROR(SUMIFS(DonHang!L:L,' + M + ')/SUMIFS(DonHang!J:J,' + M + '),0)', '=$B$8', '',
     '=IF(SUMIFS(DonHang!J:J,' + M + ')=0,"Chưa có đơn",IF(B17>=C17,"✅ Ổn","🔴 Lời thấp hơn mức tối thiểu"))']
  ];
  rows.forEach((row, i) => {
    const r = 13 + i;
    sh.getRange(r, 1).setValue(row[0]);
    sh.getRange(r, 2, 1, 4).setFormulas([row.slice(1)]);
  });
  sh.getRange('B13:C13').setNumberFormat('#,##0');
  sh.getRange('B14:C14').setNumberFormat('#,##0');
  sh.getRange('B15:C16').setNumberFormat('#,##0');
  sh.getRange('B17:C17').setNumberFormat('0.0%');
  sh.getRange('D13:D16').setNumberFormat('0%');

  // ---- Theo món
  head(19, 'THEO MÓN – 7 NGÀY GẦN NHẤT (tính cả hôm nay)');
  tableHead(20, ['Món', 'Số món 7 ngày qua', '7 ngày trước đó', 'Thay đổi', '% cost NVL', 'Bán', 'Cost']);
  const W1 = 'DonHang!B:B,">="&(TODAY()-6),DonHang!B:B,"<"&(TODAY()+1)';
  const W0 = 'DonHang!B:B,">="&(TODAY()-13),DonHang!B:B,"<"&(TODAY()-6)';
  const f = [];
  for (let i = 0; i < CB_ITEM_ROWS; i++) {
    const r = CB_ITEM_START + i, m = 2 + i;
    f.push([
      `=IF(Menu!A${m}="","",Menu!B${m})`,
      `=IF(A${r}="","",SUMIFS(DonHang!H:H,DonHang!E:E,Menu!A${m},${W1}))`,
      `=IF(A${r}="","",SUMIFS(DonHang!H:H,DonHang!E:E,Menu!A${m},${W0}))`,
      `=IF(OR(A${r}="",N(C${r})=0),"",B${r}/C${r}-1)`,
      `=IF(OR(A${r}="",N(Menu!D${m})=0,N(Menu!L${m})=0),"",Menu!L${m}/Menu!D${m})`,
      `=IF(A${r}="","",IF(Menu!H${m}="Không","Ngưng bán",IF(COUNTA(DonHang!A2:A)=0,"Chưa có dữ liệu",IF(B${r}<$B$7,"🔴 Bán chậm",IF(AND(N(C${r})>0,N(D${r})<=-$B$6),"⚠️ Giảm mạnh","✅ Tốt")))))`,
      `=IF(OR(A${r}="",E${r}=""),"",IF(E${r}>$B$9,"⚠️ Cost NVL cao","✅ Ổn"))`
    ]);
  }
  sh.getRange(CB_ITEM_START, 1, CB_ITEM_ROWS, 7).setFormulas(f);
  sh.getRange(CB_ITEM_START, 2, CB_ITEM_ROWS, 2).setNumberFormat('#,##0');
  sh.getRange(CB_ITEM_START, 4, CB_ITEM_ROWS, 1).setNumberFormat('+0%;-0%;0%');
  sh.getRange(CB_ITEM_START, 5, CB_ITEM_ROWS, 1).setNumberFormat('0%');

  // ---- Tô màu trạng thái
  const status = [sh.getRange('E13:E17'), sh.getRange(CB_ITEM_START, 6, CB_ITEM_ROWS, 2)];
  const rule = (txt, bg, fg) => SpreadsheetApp.newConditionalFormatRule()
    .whenTextContains(txt).setBackground(bg).setFontColor(fg).setBold(true).setRanges(status).build();
  sh.setConditionalFormatRules([
    rule('🔴', '#f8d7d5', '#8e1c17'),
    rule('⚠️', '#fdebc8', '#8a5300'),
    rule('✅', '#dcefdc', '#1f5e2a')
  ]);

  sh.setColumnWidth(1, 270); sh.setColumnWidth(2, 130); sh.setColumnWidth(3, 260);
  sh.setColumnWidths(4, 2, 100); sh.setColumnWidth(6, 230); sh.setColumnWidth(7, 150);
  sh.setFrozenRows(2);
  ss.setActiveSheet(sh);
  SpreadsheetApp.getActive().toast('Đã tạo tab Cảnh báo. Sửa mục tiêu ở các ô vàng.', '☕ Quán', 5);
}

/** Gửi email tóm tắt hôm nay + các cảnh báo cho chủ Sheet. */
function guiBaoCaoCuoiNgay(e) {
  if (!(e && e.triggerUid)) chuSheet_(); // chạy tự động lúc 21h thì bỏ qua kiểm tra
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CB_SHEET);
  if (!sh) { taoTabCanhBao(); sh = ss.getSheetByName(CB_SHEET); }
  SpreadsheetApp.flush();

  const today = sh.getRange('A13:E17').getDisplayValues();
  const items = sh.getRange(CB_ITEM_START, 1, CB_ITEM_ROWS, 7).getDisplayValues()
    .filter(r => r[0] && (/🔴|⚠️/.test(r[5]) || /⚠️/.test(r[6])));
  const tz = ss.getSpreadsheetTimeZone();
  const ngay = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');
  const coCanhBao = today.some(r => /🔴|⚠️/.test(r[4])) || items.length > 0;

  const td = 'style="padding:6px 10px;border-bottom:1px solid #eadfce"';
  let html = `<div style="font-family:Arial,sans-serif;color:#3b1d18">
    <h2 style="color:#6e1f22;margin:0 0 6px">Báo cáo ngày ${ngay}</h2>
    <p style="margin:0 0 14px;color:#7a6455">${coCanhBao ? 'Có mục cần chú ý bên dưới.' : 'Mọi chỉ số đều ổn.'}</p>
    <table style="border-collapse:collapse;font-size:14px">
    <tr style="background:#6e1f22;color:#fff"><th ${td}>Chỉ số</th><th ${td}>Thực tế</th><th ${td}>Mục tiêu / so sánh</th><th ${td}>Trạng thái</th></tr>`;
  today.forEach(r => { html += `<tr><td ${td}>${r[0]}</td><td ${td}><b>${r[1]}</b></td><td ${td}>${r[2]}</td><td ${td}>${r[4]}</td></tr>`; });
  html += '</table>';
  if (items.length) {
    html += `<h3 style="color:#6e1f22;margin:18px 0 6px">Món cần chú ý</h3><table style="border-collapse:collapse;font-size:14px">
      <tr style="background:#6e1f22;color:#fff"><th ${td}>Món</th><th ${td}>7 ngày qua</th><th ${td}>Thay đổi</th><th ${td}>Bán</th><th ${td}>Cost</th></tr>`;
    items.forEach(r => { html += `<tr><td ${td}>${r[0]}</td><td ${td}>${r[1]}</td><td ${td}>${r[3]}</td><td ${td}>${r[5]}</td><td ${td}>${r[6]}</td></tr>`; });
    html += '</table>';
  }
  html += `<p style="margin-top:16px"><a href="${ss.getUrl()}#gid=${sh.getSheetId()}">Mở tab Cảnh báo</a></p></div>`;

  const to = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to: to, subject: (coCanhBao ? '⚠️ ' : '✅ ') + 'Báo cáo quán ngày ' + ngay, htmlBody: html });
  try { SpreadsheetApp.getActive().toast('Đã gửi báo cáo tới ' + to, '☕ Quán', 5); } catch (e) {} // chạy tự động thì không có toast
}

/** Bật gửi email lúc khoảng 21h mỗi ngày (theo múi giờ của Sheet). */
function batNhacHangNgay() {
  chuSheet_();
  tatNhacHangNgay_(true);
  ScriptApp.newTrigger('guiBaoCaoCuoiNgay').timeBased().everyDays(1).atHour(21).create();
  SpreadsheetApp.getActive().toast('Đã bật: mỗi ngày khoảng 21h sẽ có email báo cáo.', '☕ Quán', 5);
}

function tatNhacHangNgay() { chuSheet_(); tatNhacHangNgay_(false); }
function tatNhacHangNgay_(silent) {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'guiBaoCaoCuoiNgay')
    .forEach(t => ScriptApp.deleteTrigger(t));
  if (!silent) SpreadsheetApp.getActive().toast('Đã tắt email báo cáo hằng ngày.', '☕ Quán', 5);
}
