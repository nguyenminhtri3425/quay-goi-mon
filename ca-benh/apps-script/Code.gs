/**
 * CA BỆNH AN TOÀN – GOOGLE SHEET + APPS SCRIPT
 * Dán file này vào Apps Script của Google Sheet "Ca bệnh an toàn – Dữ liệu" (Extensions > Apps Script).
 * Cần thêm file HTML tên "Index" (dán nội dung ca-benh/index.html).
 *
 * Nguyên tắc (theo tài liệu Mindset):
 *  - Mọi yêu cầu đi qua api() và phải có MA_BI_MAT ở tab CaiDat.
 *  - Hai kho tách biệt: HoSoDongY (có danh tính) và GoiTruyenThong / Anh (chỉ mã ca).
 *  - Chỉ nhận ảnh ĐÃ ẩn danh trên máy. Ảnh gốc không bao giờ được gửi lên.
 *  - Khóa Claude API nằm trong Script Properties, không bao giờ ghi vào Sheet.
 *  - Claude chỉ nhận tóm tắt không tên, không mã ca, và ảnh ẩn danh khi người bệnh đồng ý.
 */

const SH = { CFG: 'CaiDat', DY: 'HoSoDongY', GT: 'GoiTruyenThong', ANH: 'Anh', LOG: 'NhatKy' };
const HEAD = {
  CaiDat: ['Khoa', 'GiaTri', 'GhiChu'],
  HoSoDongY: ['MaCa', 'ChuyenKhoa', 'BacSi', 'HoTenNguoiBenh', 'NamSinh', 'NguoiKy', 'LyDoDaiDien', 'HoTenDaiDien', 'QuanHe',
    'MucDich', 'AnhCDHA', 'AnhLamSang', 'TruocSau', 'TuoiGioiTomTat', 'Kenh', 'ThoiHan', 'HetHan', 'BietQuyenRut',
    'KhongAnhHuong', 'DongYAI', 'ChuKyFileId', 'KyLuc', 'MaKiemChung', 'RutLuc'],
  GoiTruyenThong: ['MaCa', 'ChuyenKhoa', 'BacSi', 'TaoLuc', 'TrangThai', 'Tuoi', 'Gioi', 'ChanDoan', 'DieuTri', 'KetQua',
    'ThongDiep', 'BaiDuyet', 'KenhDuyet', 'DuyetLuc', 'DaDang', 'CanGoBai', 'DaGoLuc'],
  Anh: ['MaCa', 'FileId', 'Loai', 'Nhan', 'SoOChe', 'TaiLenLuc', 'Link'],
  NhatKy: ['ThoiGian', 'MaCa', 'NguoiThucHien', 'HanhDong']
};
const CFG_ROWS = [
  ['MA_BI_MAT', '', 'Chuỗi bí mật app gửi kèm mỗi lần lưu. Tự tạo nếu để trống. Đổi mã = mọi máy phải nhập lại.'],
  ['THU_MUC_ANH_ID', '', 'ID thư mục Drive lưu ảnh ẩn danh và chữ ký'],
  ['TEN_DON_VI', '', 'Tên bệnh viện/phòng khám (chỉ hiện trên phiếu đồng ý, không hiện trên bài)'],
  ['MUI_GIO', 'Asia/Ho_Chi_Minh', ''],
  ['MO_HINH_CLAUDE', 'claude-opus-5-5', 'Model Claude dùng ở bước 5'],
  ['MUC_SUY_NGHI', 'low', 'low / medium / high. Thấp = nhanh hơn, đủ cho viết nháp bài']
];
const CLIN_TXT = { mask: 'Có, phải che mặt', nomask: 'Có, không cần che mặt', no: 'Không' };

/* ---------------- Web app ---------------- */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Ca bệnh an toàn')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Ca bệnh an toàn')
    .addItem('Cài đặt lần đầu', 'caiDat')
    .addItem('Xem mã bí mật', 'xemMa')
    .addItem('Đặt khóa Claude API', 'datKhoaClaude')
    .addItem('Kiểm tra hết hạn / cần gỡ bài', 'kiemTraHetHan')
    .addToUi();
}

/* ---------------- Cài đặt ---------------- */
function ensure_() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(HEAD).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const h = HEAD[name];
    const cur = sh.getRange(1, 1, 1, h.length).getValues()[0];
    if (cur.join('|') !== h.join('|')) {
      sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setFontColor('#ffffff')
        .setBackground(name === SH.DY ? '#b3261e' : '#00875a');
      sh.setFrozenRows(1);
    }
  });
  const cfg = ss.getSheetByName(SH.CFG);
  const keys = cfg.getRange(1, 1, Math.max(cfg.getLastRow(), 1), 1).getValues().map(function (r) { return r[0]; });
  CFG_ROWS.forEach(function (r) { if (keys.indexOf(r[0]) < 0) cfg.appendRow(r); });
  if (!cfgGet_('MA_BI_MAT')) cfgSet_('MA_BI_MAT', Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase());
}

function caiDat() {
  ensure_();
  const ui = SpreadsheetApp.getUi();
  const root = rootFolder_();
  childFolder_(root, 'ChuKy');
  childFolder_(root, 'AnhAnDanh');
  // Chỉ chủ sở hữu được sửa tab có danh tính. (Bảo vệ chỉ chặn sửa; người được chia sẻ Sheet vẫn XEM được.)
  const dy = SpreadsheetApp.getActive().getSheetByName(SH.DY);
  if (!dy.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) {
    const p = dy.protect().setDescription('Hồ sơ đồng ý có danh tính');
    p.removeEditors(p.getEditors());
    if (p.canDomainEdit()) p.setDomainEdit(false);
  }
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'kiemTraHetHan'; })) {
    ScriptApp.newTrigger('kiemTraHetHan').timeBased().everyDays(1).atHour(7).create();
  }
  ui.alert('Đã cài đặt xong.\n\nMã bí mật: ' + cfgGet_('MA_BI_MAT') +
    '\nNhập mã này trên điện thoại khi mở web app lần đầu.\n\nKhông chia sẻ Sheet này: tab HoSoDongY chứa họ tên, năm sinh và chữ ký người bệnh.');
}

function xemMa() { ensure_(); SpreadsheetApp.getUi().alert('Mã bí mật: ' + cfgGet_('MA_BI_MAT')); }

function datKhoaClaude() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Khóa Claude API', 'Dán khóa API (bắt đầu bằng sk-ant-). Khóa lưu trong Script Properties, không ghi vào Sheet. Để trống rồi OK để xóa khóa.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const k = r.getResponseText().trim();
  const props = PropertiesService.getScriptProperties();
  if (k) { props.setProperty('ANTHROPIC_API_KEY', k); ui.alert('Đã lưu khóa.'); }
  else { props.deleteProperty('ANTHROPIC_API_KEY'); ui.alert('Đã xóa khóa. Bước 5 sẽ chỉ có "Tự soạn từ tóm tắt".'); }
}

/* Chạy hằng ngày: đồng ý hết hạn → gắn cờ cần gỡ bài, gửi email cho chủ Sheet. */
function kiemTraHetHan() {
  ensure_();
  const now = Date.now(), dy = table_(SH.DY), gt = table_(SH.GT), canGo = [];
  dy.rows.forEach(function (r) {
    const het = ms_(r.HetHan);
    if (!het || het > now || r.RutLuc) return;
    const g = gt.rows.find(function (x) { return x.MaCa === r.MaCa; });
    if (g && g.DaDang && !g.DaGoLuc) {
      if (!g.CanGoBai) { setCells_(SH.GT, g._row, { CanGoBai: 'Hết hạn đồng ý', TrangThai: 'Hết hạn đồng ý' }); log_(r.MaCa, 'Hệ thống', 'Đồng ý hết hạn → cần gỡ bài'); }
      canGo.push(r.MaCa + ' (' + g.DaDang + ')');
    }
  });
  gt.rows.forEach(function (g) { if (g.CanGoBai && !g.DaGoLuc && g.CanGoBai !== 'Hết hạn đồng ý') canGo.push(g.MaCa + ' (' + g.DaDang + ', ' + g.CanGoBai + ')'); });
  if (canGo.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '[Ca bệnh an toàn] ' + canGo.length + ' ca cần gỡ bài',
      'Các ca sau cần gỡ bài đã đăng:\n\n' + canGo.join('\n') + '\n\nSau khi gỡ, bấm "Đã gỡ xong" trong ứng dụng.');
  }
  return canGo;
}

/* ---------------- API cho giao diện ---------------- */
function api(token, action, p) {
  ensure_();
  const secret = String(cfgGet_('MA_BI_MAT') || '');
  if (!secret || String(token || '') !== secret) throw new Error('Sai mã bí mật');
  p = p || {};
  switch (action) {
    case 'ping': return { ok: true, donVi: cfgGet_('TEN_DON_VI') || '', coClaude: !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') };
    case 'createCase': return createCase_(p);
    case 'saveConsent': return saveConsent_(p);
    case 'uploadImage': return uploadImage_(p);
    case 'deleteImage': return deleteImage_(p);
    case 'saveCase': return saveCase_(p);
    case 'withdraw': return withdraw_(p);
    case 'takedown': return takedown_(p);
    case 'deleteCase': return deleteCase_(p);
    case 'listCases': return listCases_();
    case 'getCase': return getCase_(p);
    case 'getConsent': return getConsent_(p);
    case 'claude': return claude_(p);
  }
  throw new Error('Không rõ thao tác: ' + action);
}

function createCase_(p) {
  if (!p.specialty || !p.doctor) throw new Error('Thiếu chuyên khoa hoặc bác sĩ');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const y = new Date().getFullYear();
    let n = 0;
    table_(SH.GT).rows.forEach(function (r) { const m = String(r.MaCa).match(/^CA-(\d{4})-(\d+)$/); if (m && +m[1] === y) n = Math.max(n, +m[2]); });
    const code = 'CA-' + y + '-' + ('000' + (n + 1)).slice(-4);
    const now = new Date();
    append_(SH.GT, { MaCa: code, ChuyenKhoa: p.specialty, BacSi: p.doctor, TaoLuc: now, TrangThai: 'Bước 2/6 · Đồng ý' });
    log_(code, p.doctor, 'Tạo ca (' + p.specialty + ')', now);
    return { code: code, createdAt: now.getTime() };
  } finally { lock.releaseLock(); }
}

function saveConsent_(p) {
  const k = p.consent || {}, code = p.code;
  if (!code || !k.signature) throw new Error('Thiếu mã ca hoặc chữ ký');
  if (table_(SH.DY).rows.some(function (r) { return r.MaCa === code; })) return { ok: true, existed: true };
  const sig = childFolder_(rootFolder_(), 'ChuKy').createFile(blob_(k.signature, code + '-chu-ky.png'));
  const yn = function (v) { return v ? 'Có' : 'Không'; };
  const months = k.duration && k.duration.type === 'months' ? k.duration.months : 0;
  append_(SH.DY, {
    MaCa: code, ChuyenKhoa: k.specialty || '', BacSi: k.doctor || '', HoTenNguoiBenh: k.patientName || '', NamSinh: k.birthYear || '',
    NguoiKy: k.signer === 'rep' ? 'Người đại diện' : 'Người bệnh', LyDoDaiDien: k.repReason || '', HoTenDaiDien: k.repName || '', QuanHe: k.repRelation || '',
    MucDich: yn(k.purpose), AnhCDHA: yn(k.imaging), AnhLamSang: CLIN_TXT[k.clinical] || 'Không', TruocSau: yn(k.ba), TuoiGioiTomTat: yn(k.info),
    Kenh: (k.channels || []).join(', '), ThoiHan: months ? months + ' tháng' : 'Đến khi rút lại',
    HetHan: months ? new Date(addMonths_(k.signedAt, months)) : '', BietQuyenRut: yn(k.withdraw), KhongAnhHuong: yn(k.noimpact), DongYAI: yn(k.ai),
    ChuKyFileId: sig.getId(), KyLuc: new Date(k.signedAt || Date.now()), MaKiemChung: k.verify || '', RutLuc: ''
  });
  const g = findRow_(SH.GT, code);
  if (g) setCells_(SH.GT, g, { TrangThai: 'Bước 3/6 · Ảnh' });
  log_(code, k.doctor || '', k.signer === 'rep' ? 'Người đại diện (' + k.repRelation + ') ký đồng ý' : 'Người bệnh tự ký đồng ý', new Date(k.signedAt || Date.now()));
  return { ok: true, fileId: sig.getId() };
}

function uploadImage_(p) {
  const code = p.code;
  if (!code || !/^data:image\/(jpeg|png);base64,/.test(p.data || '')) throw new Error('Ảnh không hợp lệ');
  const dy = table_(SH.DY).rows.find(function (r) { return r.MaCa === code; });
  if (!dy) throw new Error('Ca chưa có đồng ý hợp lệ trên Sheet');
  if (dy.RutLuc) throw new Error('Người bệnh đã rút đồng ý');
  if (p.type === 'imaging' && dy.AnhCDHA !== 'Có') throw new Error('Người bệnh không cho phép ảnh chẩn đoán hình ảnh');
  if (p.type === 'clinical' && !/^Có/.test(dy.AnhLamSang)) throw new Error('Người bệnh không cho phép ảnh lâm sàng');
  if (p.replaceFileId) deleteImage_({ code: code, fileId: p.replaceFileId, silent: true });
  const folder = childFolder_(childFolder_(rootFolder_(), 'AnhAnDanh'), code);
  const f = folder.createFile(blob_(p.data, code + '-' + (p.label || 'anh') + '-' + Date.now() + '.jpg'));
  append_(SH.ANH, { MaCa: code, FileId: f.getId(), Loai: p.type === 'imaging' ? 'Chẩn đoán hình ảnh' : 'Lâm sàng', Nhan: p.label || '', SoOChe: p.rects || 0, TaiLenLuc: new Date(), Link: f.getUrl() });
  log_(code, p.who || '', (p.replaceFileId ? 'Thay ảnh (che thêm)' : 'Tải ảnh đã ẩn danh') + ' · ' + (p.rects || 0) + ' ô che');
  return { fileId: f.getId() };
}

function deleteImage_(p) {
  const t = table_(SH.ANH);
  const r = t.rows.find(function (x) { return x.MaCa === p.code && x.FileId === p.fileId; });
  try { DriveApp.getFileById(p.fileId).setTrashed(true); } catch (e) {}
  if (r) t.sheet.deleteRow(r._row);
  if (!p.silent) log_(p.code, p.who || '', 'Xóa một ảnh');
  return { ok: true };
}

function saveCase_(p) {
  const c = p.c || {}, code = p.code;
  const row = findRow_(SH.GT, code);
  if (!row) throw new Error('Không thấy ca ' + code);
  const posted = (c.posted || []).map(function (x) { return x.ch; });
  const vals = {
    ChuyenKhoa: c.specialty || '', BacSi: c.doctor || '', TrangThai: c.status || '', Tuoi: c.age || '', Gioi: c.sex || '', ChanDoan: c.dx || '', DieuTri: c.tx || '', KetQua: c.out || '', ThongDiep: c.msg || '',
    BaiDuyet: c.review ? c.review.text : '', KenhDuyet: c.review ? c.review.channel : '', DuyetLuc: c.review ? new Date(c.review.at) : '',
    DaDang: posted.filter(function (v, i) { return posted.indexOf(v) === i; }).join(', ')
  };
  if (c.takedownAt) vals.DaGoLuc = new Date(c.takedownAt);
  setCells_(SH.GT, row, vals);
  (p.logs || []).forEach(function (l) { log_(code, p.who || '', l.m, new Date(l.t)); });
  return { ok: true, sent: (p.logs || []).length };
}

function withdraw_(p) {
  const at = new Date(p.at || Date.now());
  const d = findRow_(SH.DY, p.code); if (d) setCells_(SH.DY, d, { RutLuc: at });
  const g = table_(SH.GT).rows.find(function (r) { return r.MaCa === p.code; });
  if (g) setCells_(SH.GT, g._row, { TrangThai: 'Đã rút đồng ý', CanGoBai: g.DaDang ? 'Người bệnh rút đồng ý' : '' });
  log_(p.code, p.who || '', 'Người bệnh rút đồng ý' + (g && g.DaDang ? ' → cần gỡ bài trên ' + g.DaDang : ''), at);
  return { ok: true };
}

function takedown_(p) {
  const g = findRow_(SH.GT, p.code);
  if (g) setCells_(SH.GT, g, { DaGoLuc: new Date(), CanGoBai: 'Đã gỡ' });
  log_(p.code, p.who || '', 'Bác sĩ xác nhận đã gỡ bài');
  return { ok: true };
}

/* Quy trình xóa theo yêu cầu (Luật BVDLCN): xóa hồ sơ, ảnh, chữ ký; nhật ký chỉ giữ mã ca. */
function deleteCase_(p) {
  const code = p.code;
  const dy = table_(SH.DY).rows.find(function (r) { return r.MaCa === code; });
  if (dy && dy.ChuKyFileId) { try { DriveApp.getFileById(dy.ChuKyFileId).setTrashed(true); } catch (e) {} }
  const anh = childFolder_(rootFolder_(), 'AnhAnDanh').getFoldersByName(code);
  while (anh.hasNext()) anh.next().setTrashed(true);
  [SH.DY, SH.GT, SH.ANH].forEach(function (name) {
    const t = table_(name);
    t.rows.filter(function (r) { return r.MaCa === code; }).map(function (r) { return r._row; }).sort(function (a, b) { return b - a; })
      .forEach(function (r) { t.sheet.deleteRow(r); });
  });
  log_(code, p.who || '', 'Xóa toàn bộ dữ liệu ca (hồ sơ đồng ý, ảnh, chữ ký)');
  return { ok: true };
}

function listCases_() {
  const dy = table_(SH.DY).rows;
  return table_(SH.GT).rows.map(function (g) {
    const d = dy.find(function (r) { return r.MaCa === g.MaCa; });
    return {
      code: g.MaCa, specialty: g.ChuyenKhoa, doctor: g.BacSi, createdAt: ms_(g.TaoLuc), status: g.TrangThai,
      posted: g.DaDang || '', needTakedown: !!(g.CanGoBai && g.CanGoBai !== 'Đã gỡ' && !g.DaGoLuc), withdrawn: d ? ms_(d.RutLuc) : 0, signed: !!d
    };
  });
}

function getCase_(p) {
  const code = p.code;
  const g = table_(SH.GT).rows.find(function (r) { return r.MaCa === code; });
  if (!g) throw new Error('Không thấy ca ' + code);
  const d = table_(SH.DY).rows.find(function (r) { return r.MaCa === code; });
  let scope = null;
  if (d) {
    const months = parseInt(d.ThoiHan, 10) || 0;
    scope = {
      imaging: d.AnhCDHA === 'Có', clinical: d.AnhLamSang === CLIN_TXT.mask ? 'mask' : d.AnhLamSang === CLIN_TXT.nomask ? 'nomask' : 'no',
      ba: d.TruocSau === 'Có', info: d.TuoiGioiTomTat === 'Có', ai: d.DongYAI === 'Có',
      channels: String(d.Kenh || '').split(',').map(function (s) { return s.trim(); }).filter(String),
      duration: months ? { type: 'months', months: months } : { type: 'until' }, signedAt: ms_(d.KyLuc),
      signer: d.NguoiKy === 'Người đại diện' ? 'rep' : 'self', relation: d.QuanHe || '', expiresAt: ms_(d.HetHan) || null, verify: d.MaKiemChung || ''
    };
  }
  const images = table_(SH.ANH).rows.filter(function (r) { return r.MaCa === code; }).map(function (r) {
    let data = '';
    try { const b = DriveApp.getFileById(r.FileId).getBlob(); data = 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); } catch (e) {}
    return { fileId: r.FileId, type: r.Loai === 'Lâm sàng' ? 'clinical' : 'imaging', label: r.Nhan || 'Ca', rects: +r.SoOChe || 0, data: data, at: ms_(r.TaiLenLuc) };
  }).filter(function (i) { return i.data; });
  const logs = table_(SH.LOG).rows.filter(function (r) { return r.MaCa === code; }).map(function (r) { return { t: ms_(r.ThoiGian), m: r.HanhDong }; });
  const posted = String(g.DaDang || '').split(',').map(function (s) { return s.trim(); }).filter(String).map(function (ch) { return { ch: ch, at: ms_(g.DuyetLuc) }; });
  return {
    code: code, specialty: g.ChuyenKhoa, doctor: g.BacSi, createdAt: ms_(g.TaoLuc), scope: scope,
    summary: { age: g.Tuoi ? String(g.Tuoi) : '', sex: g.Gioi || '', dx: g.ChanDoan || '', tx: g.DieuTri || '', out: g.KetQua || '', msg: g.ThongDiep || '' },
    review: g.BaiDuyet ? { text: g.BaiDuyet, channel: g.KenhDuyet, at: ms_(g.DuyetLuc) } : null,
    posted: posted, withdrawn: d ? ms_(d.RutLuc) : 0, takedownAt: ms_(g.DaGoLuc), images: images, logs: logs
  };
}

/* Chỉ dùng để xuất lại phiếu đồng ý trên máy khác. */
function getConsent_(p) {
  const d = table_(SH.DY).rows.find(function (r) { return r.MaCa === p.code; });
  if (!d) throw new Error('Không thấy hồ sơ đồng ý');
  let sig = '';
  try { const b = DriveApp.getFileById(d.ChuKyFileId).getBlob(); sig = 'data:image/png;base64,' + Utilities.base64Encode(b.getBytes()); } catch (e) {}
  const months = parseInt(d.ThoiHan, 10) || 0;
  const clin = d.AnhLamSang === CLIN_TXT.mask ? 'mask' : d.AnhLamSang === CLIN_TXT.nomask ? 'nomask' : 'no';
  log_(p.code, p.who || '', 'Xuất lại phiếu đồng ý từ Sheet');
  return {
    id: p.code, code: d.MaCa, specialty: d.ChuyenKhoa, doctor: d.BacSi, patientName: d.HoTenNguoiBenh, birthYear: d.NamSinh,
    signer: d.NguoiKy === 'Người đại diện' ? 'rep' : 'self', repReason: d.LyDoDaiDien, repName: d.HoTenDaiDien, repRelation: d.QuanHe,
    purpose: d.MucDich === 'Có', imaging: d.AnhCDHA === 'Có', clinical: clin, ba: d.TruocSau === 'Có', info: d.TuoiGioiTomTat === 'Có',
    channels: String(d.Kenh || '').split(',').map(function (s) { return s.trim(); }).filter(String),
    duration: months ? { type: 'months', months: months } : { type: 'until' }, withdraw: d.BietQuyenRut === 'Có', noimpact: d.KhongAnhHuong === 'Có',
    ai: d.DongYAI === 'Có', signature: sig, signedAt: ms_(d.KyLuc), verify: d.MaKiemChung, withdrawnAt: ms_(d.RutLuc) || null
  };
}

/* Bước 5: gọi Claude Messages API. Ảnh chỉ gửi khi người bệnh đồng ý cho AI (máy kiểm tra, Sheet kiểm lại). */
function claude_(p) {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Chưa đặt khóa Claude API (menu Ca bệnh an toàn > Đặt khóa Claude API).');
  let images = (p.images || []).slice(0, 4);
  if (images.length) {
    const d = table_(SH.DY).rows.find(function (r) { return r.MaCa === p.code; });
    if (!d || d.DongYAI !== 'Có' || d.RutLuc) images = [];
  }
  const content = images.filter(function (u) { return /^data:image\/(jpeg|png);base64,/.test(u); }).map(function (u) {
    return { type: 'image', source: { type: 'base64', media_type: u.slice(5, u.indexOf(';')), data: u.slice(u.indexOf(',') + 1) } };
  });
  content.push({ type: 'text', text: String(p.prompt || '') });
  const body = {
    model: cfgGet_('MO_HINH_CLAUDE') || 'claude-opus-5-5',
    max_tokens: 16000,
    output_config: { effort: cfgGet_('MUC_SUY_NGHI') || 'low' },
    fallbacks: 'default',
    messages: [{ role: 'user', content: content }]
  };
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
    payload: JSON.stringify(body)
  });
  const code = res.getResponseCode();
  let j = {};
  try { j = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
  if (code !== 200) throw new Error('Claude API lỗi ' + code + (j.error && j.error.message ? ': ' + j.error.message : ''));
  if (j.stop_reason === 'refusal') throw new Error('Claude từ chối yêu cầu này. Hãy dùng "Tự soạn từ tóm tắt".');
  const text = (j.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  log_(p.code, p.who || '', 'Claude viết nháp qua Sheet (' + (content.length - 1) + ' ảnh ẩn danh)');
  return { text: text, truncated: j.stop_reason === 'max_tokens', sentImages: content.length - 1 };
}

/* ---------------- Tiện ích ---------------- */
function cfgGet_(k) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH.CFG); if (!sh) return '';
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === k) return v[i][1];
  return '';
}
function cfgSet_(k, val) {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH.CFG), v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === k) { sh.getRange(i + 1, 2).setValue(val); return; }
  sh.appendRow([k, val, '']);
}
function table_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name), v = sh.getDataRange().getValues(), h = HEAD[name];
  const rows = [];
  for (let i = 1; i < v.length; i++) {
    if (v[i].every(function (c) { return c === ''; })) continue;
    const o = { _row: i + 1 };
    h.forEach(function (k, j) { o[k] = v[i][j]; });
    rows.push(o);
  }
  return { sheet: sh, rows: rows };
}
function findRow_(name, code) { const r = table_(name).rows.find(function (x) { return x.MaCa === code; }); return r ? r._row : 0; }
function append_(name, obj) { SpreadsheetApp.getActive().getSheetByName(name).appendRow(HEAD[name].map(function (k) { return obj[k] === undefined ? '' : obj[k]; })); }
function setCells_(name, row, obj) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name), h = HEAD[name];
  Object.keys(obj).forEach(function (k) { const c = h.indexOf(k); if (c >= 0) sh.getRange(row, c + 1).setValue(obj[k]); });
}
function log_(code, who, msg, at) { append_(SH.LOG, { ThoiGian: at || new Date(), MaCa: code, NguoiThucHien: who || '', HanhDong: msg }); }
function ms_(v) { if (!v) return 0; if (v instanceof Date) return v.getTime(); const t = new Date(v).getTime(); return isNaN(t) ? 0 : t; }
function addMonths_(t, m) { const d = new Date(t); d.setMonth(d.getMonth() + m); return d.getTime(); }
function blob_(dataUrl, name) {
  const i = dataUrl.indexOf(',');
  const mime = dataUrl.slice(5, dataUrl.indexOf(';'));
  return Utilities.newBlob(Utilities.base64Decode(dataUrl.slice(i + 1)), mime, name);
}
function rootFolder_() {
  const id = String(cfgGet_('THU_MUC_ANH_ID') || '').trim();
  if (!id) throw new Error('Chưa điền THU_MUC_ANH_ID ở tab CaiDat');
  return DriveApp.getFolderById(id);
}
function childFolder_(parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
