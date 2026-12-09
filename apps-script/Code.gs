/**
 * QUẦY GỌI MÓN – GOOGLE SHEET + APPS SCRIPT  (mã nguồn mở, làm bởi 103cookie)
 * Dán file này vào Apps Script của Google Sheet (Extensions > Apps Script). Cần file HTML tên "Index".
 * Mọi yêu cầu từ giao diện đi qua hàm api() và phải có MÃ BÍ MẬT ở tab CaiDat,
 * nên mở ứng dụng web cho "Anyone" vẫn không ai đọc được dữ liệu nếu không có mã.
 * Tab và cột còn thiếu (Topping, CaiDat, DaXoa, các cột mới) được tự thêm khi mở trang order.
 *
 *  Menu:      A Mã | B Tên | C Nhóm | D Giá tại quán | E Giá mang đi | F Cost tại quán | G Cost mang đi | H Còn bán
 *             I–K % (công thức) | L Cost NVL tại quán | M Cost NVL mang đi | N Màu ly
 *  KhachHang: A SĐT | B Tên | C Ngày đầu ghé | D Lần gần nhất | E Số lần ghé | F Tổng chi | G Ghi chú khẩu vị | H Đồng ý lưu SĐT
 *  DonHang:   A Mã đơn | B Thời gian | C SĐT | D Tên | E Mã món | F Tên món | G Hình thức | H Số lượng | I Đơn giá
 *             J Thành tiền | K Cost | L Lời | M Ghi chú | N Đếm đơn | O Đường | P Đá | Q Loại | R Topping | S Thanh toán
 *  Topping:   A Mã | B Tên | C Giá | D Cost | E Còn bán
 *  CaiDat:    A Mục | B Giá trị | C Ghi chú
 *  DaXoa:     như DonHang + T Xoá lúc (đơn đã xoá, dùng để hoàn tác)
 */

const SHEET_MENU = 'Menu', SHEET_KH = 'KhachHang', SHEET_DON = 'DonHang';
const SHEET_TOP = 'Topping', SHEET_CFG = 'CaiDat', SHEET_DEL = 'DaXoa';
const MANG_DI = 'Mang đi', TAI_QUAN = 'Tại quán', TANG = 'Tặng';
const DON_COLS = 19;
const DON_HEAD = ['Mã đơn', 'Thời gian', 'SĐT', 'Tên khách', 'Mã món', 'Tên món', 'Hình thức', 'Số lượng', 'Đơn giá',
  'Thành tiền', 'Cost', 'Lời trước thuế', 'Ghi chú', 'Đếm đơn', 'Đường', 'Đá', 'Loại', 'Topping', 'Thanh toán'];
const CFG_ROWS = [
  ['Tên quán', 'Quán của bạn', 'Hiện trên đầu trang order'],
  ['Dòng giới thiệu', 'cà phê & bánh nhà làm', 'Dòng chữ nhỏ dưới tên quán'],
  ['Link logo', '', 'Link ảnh logo (https://…png/jpg/webp). Để trống = dùng hình ly mặc định'],
  ['Mã bí mật', '', 'Tự tạo lần đầu. Nhập mã này trên máy order. Đổi mã = mọi máy phải nhập lại'],
  ['Số ly để được tặng 1', 10, 'Tích điểm: mua đủ số ly này được tặng 1 ly'],
  ['Tính bánh vào tích điểm', 'Không', 'Có / Không'],
  ['Mã ngân hàng (VietQR)', '', 'Ví dụ: VCB, MB, TCB, ACB, VPB, TPB, BIDV, ICB (VietinBank)'],
  ['Số tài khoản', '', 'Số tài khoản nhận chuyển khoản'],
  ['Tên chủ tài khoản', '', 'Viết hoa không dấu, ví dụ: NGUYEN VAN A'],
  ['Mã PIN quản lý', '', 'Để trống = không cần PIN khi sửa menu, xoá đơn']
];
const TOP_DEFAULT = [
  ['SHOT', 'Thêm shot espresso', 10000, '', 'Có'],
  ['TRCH', 'Trân châu', 5000, '', 'Có'],
  ['KCHE', 'Kem cheese', 10000, '', 'Có'],
  ['YMAC', 'Sữa yến mạch', 10000, '', 'Có']
];

function doGet() {
  try { ensureSetup_(); markSetup_(); } catch (e) {} // mở link /exec là tự tạo tab, cột và mã bí mật còn thiếu
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Quầy gọi món')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ================= Cổng duy nhất cho giao diện ================= */

const API = {
  getInit: () => getInit_(), searchCustomers: q => searchCustomers_(q), lookupCustomer: p => lookupCustomer_(p),
  saveOrder: o => saveOrder_(o), getTodayReport: () => getTodayReport_(),
  deleteOrder: (m, pin) => deleteOrder_(m, pin), restoreOrder: (m, pin) => restoreOrder_(m, pin),
  getMenuForEdit: pin => getMenuForEdit_(pin), saveMenuItem: (it, pin) => saveMenuItem_(it, pin),
  deleteMenuItem: (id, pin) => deleteMenuItem_(id, pin)
};

/** Gọi từ trang trong Apps Script (google.script.run.api). */
function api(fn, args, key) {
  try { return { ok: true, data: callApi_(fn, args, key) }; }
  catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

/** Gọi từ trang ngoài, ví dụ GitHub Pages (fetch POST, body là JSON dạng chữ). */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents || '{}');
    out = { ok: true, data: callApi_(req.fn, req.args || [], req.key) };
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function callApi_(fn, args, key) {
  if (!Object.prototype.hasOwnProperty.call(API, fn)) throw new Error('Không có chức năng ' + fn);
  // Chỉ kiểm tra tab/cột khi chưa kiểm tra hoặc khi code đổi phiên bản: đỡ đọc Sheet mỗi lần gọi
  if (!setupDone_()) { ensureSetup_(); markSetup_(); }
  let secret = settings_().secret;
  if (!secret) { ensureSetup_(); secret = settings_().secret; } // mã vừa bị xoá ở CaiDat: tạo mã mới
  if (!secret || String(key || '').trim() !== secret) throw new Error('SAI_MA: Sai mã bí mật. Xem mã ở tab CaiDat trong Google Sheet.');
  try {
    return API[fn].apply(null, Array.isArray(args) ? args : []);
  } catch (e) {
    if (/Không tìm thấy tab/.test(String(e && e.message))) resetSetup_(); // lần sau kiểm tra lại
    throw e;
  }
}

/* ---- Ghi nhớ để chạy nhanh ---- */
const CFG_CACHE = 'qgm_cfg', SETUP_PROP = 'qgm_setup';
let SS_ = null, TZ_ = null, CFG_ = null, SETUP_KEY_ = null;
function setupKey_() { // đổi khi code thêm tab/cột/mục cài đặt mới
  if (!SETUP_KEY_) SETUP_KEY_ = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
    JSON.stringify([DON_HEAD, CFG_ROWS, TOP_DEFAULT, DON_COLS]), Utilities.Charset.UTF_8));
  return SETUP_KEY_;
}
function setupDone_() { return PropertiesService.getScriptProperties().getProperty(SETUP_PROP) === setupKey_(); }
function markSetup_() { PropertiesService.getScriptProperties().setProperty(SETUP_PROP, setupKey_()); }
function resetSetup_() { try { PropertiesService.getScriptProperties().deleteProperty(SETUP_PROP); } catch (e) {} }
function clearCfgCache_() { CFG_ = null; try { CacheService.getScriptCache().remove(CFG_CACHE); } catch (e) {} }

/** Sửa tab CaiDat thì xoá bản nhớ tạm để trang order thấy ngay giá trị mới. */
function onEdit(e) {
  try { if (e && e.range && e.range.getSheet().getName() === SHEET_CFG) CacheService.getScriptCache().remove(CFG_CACHE); } catch (x) {}
}

/* ================= Tiện ích ================= */

function ss_() {
  if (SS_) return SS_;
  const s = SS_ = SpreadsheetApp.getActiveSpreadsheet();
  if (!s) throw new Error('Code chưa gắn với file Google Sheet. Mở file Sheet > Extensions > Apps Script rồi dán code ở đó.');
  return s;
}
function tz_() { return TZ_ || (TZ_ = ss_().getSpreadsheetTimeZone()); }
function sheet_(name) {
  const s = ss_();
  const sh = s.getSheetByName(name) || s.getSheets().find(x => x.getName().trim().toLowerCase() === name.toLowerCase());
  if (!sh) throw new Error('Không tìm thấy tab "' + name + '" trong Sheet. Kiểm tra tên tab: Menu, KhachHang, DonHang.');
  return sh;
}
function ms_(d) { return d instanceof Date ? d.getTime() : 0; }
function hour_(ms) { return Number(Utilities.formatDate(new Date(ms), tz_(), 'H')); }
function plain_(s) { // bỏ dấu, chữ thường: để tìm tên
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}
function normalizePhone_(p) {
  let s = String(p == null ? '' : p).trim().replace(/[^\d+]/g, '');
  if (s.startsWith('+84')) s = '0' + s.slice(3);
  else if (s.startsWith('84') && s.length === 11) s = '0' + s.slice(2);
  s = s.replace(/\D/g, '');
  if (/^\d{9}$/.test(s)) s = '0' + s;
  return s;
}
function isValidPhone_(s) { return /^0\d{9}$/.test(s); }
function isDessert_(m) { return m && m.nhom === 'Tráng miệng'; }

/* ================= Tự thêm tab/cột còn thiếu ================= */

function ensureSetup_() {
  const s = ss_();
  const don = sheet_(SHEET_DON);
  if (don.getMaxColumns() < DON_COLS) don.insertColumnsAfter(don.getMaxColumns(), DON_COLS - don.getMaxColumns());
  const h = don.getRange(1, 1, 1, DON_COLS).getValues()[0];
  if (h.some((v, i) => i >= 13 && !v)) don.getRange(1, 14, 1, DON_COLS - 13).setValues([DON_HEAD.slice(13)]);

  const menu = sheet_(SHEET_MENU);
  if (menu.getMaxColumns() < 14) menu.insertColumnsAfter(menu.getMaxColumns(), 14 - menu.getMaxColumns());
  if (!menu.getRange(1, 14).getValue()) menu.getRange(1, 14).setValue('Màu ly');

  if (!s.getSheetByName(SHEET_TOP)) {
    const t = s.insertSheet(SHEET_TOP);
    t.getRange(1, 1, 1, 5).setValues([['Mã', 'Tên topping', 'Giá', 'Cost', 'Còn bán']]).setFontWeight('bold');
    t.getRange(2, 1, TOP_DEFAULT.length, 5).setValues(TOP_DEFAULT);
    t.getRange(2, 3, 50, 2).setNumberFormat('#,##0');
    t.getRange('G1').setValue('Sửa giá ở cột C. Điền cost ở cột D để báo cáo lời chính xác. Đổi Còn bán thành Không để ẩn.');
  }
  let c = s.getSheetByName(SHEET_CFG);
  if (!c) {
    c = s.insertSheet(SHEET_CFG);
    c.getRange(1, 1, 1, 3).setValues([['Mục', 'Giá trị', 'Ghi chú']]).setFontWeight('bold');
    c.setColumnWidth(1, 220); c.setColumnWidth(2, 220); c.setColumnWidth(3, 420);
  }
  // Thêm các mục cài đặt còn thiếu (file cũ) và tự tạo mã bí mật
  const have = c.getDataRange().getValues().map(r => String(r[0]).trim());
  CFG_ROWS.forEach(row => {
    if (have.indexOf(row[0]) < 0) {
      const r = c.getLastRow() + 1;
      c.getRange(r, 1, 1, 3).setValues([row]);
      c.getRange(r, 2).setFontColor('#0000ff').setBackground('#fff2cc');
      have.push(row[0]);
    }
  });
  const vals = c.getDataRange().getValues();
  const iKey = vals.findIndex(r => String(r[0]).trim() === 'Mã bí mật');
  if (iKey >= 0 && !String(vals[iKey][1]).trim()) {
    c.getRange(iKey + 1, 2).setNumberFormat('@').setValue(Utilities.getUuid().replace(/-/g, '').slice(0, 10));
  }
  if (!s.getSheetByName(SHEET_DEL)) {
    const d = s.insertSheet(SHEET_DEL);
    d.getRange(1, 1, 1, DON_COLS + 1).setValues([DON_HEAD.concat(['Xoá lúc'])]).setFontWeight('bold');
    d.hideSheet();
  }
  clearCfgCache_();
}

function settings_() {
  if (CFG_) return CFG_;
  const cache = CacheService.getScriptCache();
  const hit = cache.get(CFG_CACHE);
  if (hit) { try { return CFG_ = JSON.parse(hit); } catch (e) {} }
  CFG_ = readSettings_();
  try { cache.put(CFG_CACHE, JSON.stringify(CFG_), 120); } catch (e) {} // nhớ 2 phút
  return CFG_;
}
function readSettings_() {
  const vals = sheet_(SHEET_CFG).getDataRange().getValues();
  const get = label => { const r = vals.find(v => String(v[0]).trim() === label); return r ? r[1] : ''; };
  const g = label => String(get(label)).trim();
  return {
    tenQuan: g('Tên quán') || 'Quán của bạn', slogan: g('Dòng giới thiệu'), logo: g('Link logo'), secret: g('Mã bí mật'),
    N: Math.max(1, parseInt(g('Số ly để được tặng 1'), 10) || 10),
    tinhBanh: g('Tính bánh vào tích điểm') === 'Có',
    bank: g('Mã ngân hàng (VietQR)'), acc: g('Số tài khoản'), accName: g('Tên chủ tài khoản'),
    pin: g('Mã PIN quản lý')
  };
}
function checkPin_(pin) {
  const p = settings_().pin;
  if (p && String(pin || '').trim() !== p) throw new Error('Sai mã PIN quản lý');
}

/* ================= Đọc dữ liệu ================= */

function getMenuAll_() {
  const sh = sheet_(SHEET_MENU);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 14).getValues().map((r, i) => ({
    row: i + 2,
    id: String(r[0]).trim(), ten: String(r[1]), nhom: String(r[2] || 'Khác'),
    giaTaiQuan: Number(r[3]) || 0, giaMangDi: Number(r[4]) || Number(r[3]) || 0,
    costTaiQuan: Number(r[5]) || 0, costMangDi: Number(r[6]) || Number(r[5]) || 0,
    conBan: String(r[7]).trim() !== 'Không', mau: String(r[13] || '').trim()
  })).filter(m => m.id);
}
function getMenu_() { return getMenuAll_().filter(m => m.conBan); }

function getToppings_() {
  const sh = ss_().getSheetByName(SHEET_TOP);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues()
    .filter(r => String(r[0]).trim() && String(r[4]).trim() !== 'Không')
    .map(r => ({ id: String(r[0]).trim(), ten: String(r[1]), gia: Number(r[2]) || 0, cost: Number(r[3]) || 0 }));
}

function rowToLine_(r) {
  return {
    maDon: String(r[0]), luc: ms_(r[1]), sdt: normalizePhone_(r[2]), ten: String(r[3] || ''),
    maMon: String(r[4]).trim(), mon: String(r[5]), hinhThuc: String(r[6] || TAI_QUAN),
    sl: Number(r[7]) || 1, gia: Number(r[8]) || 0, thanhTien: Number(r[9]) || 0,
    ghiChu: String(r[12] || ''), duong: String(r[14] || ''), da: String(r[15] || ''),
    loai: String(r[16] || ''), topping: String(r[17] || ''), thanhToan: String(r[18] || '')
  };
}
function getOrderLines_() {
  const sh = sheet_(SHEET_DON);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, DON_COLS).getValues().filter(r => r[0] !== '').map(rowToLine_);
}

function getCustomers_() {
  const sh = sheet_(SHEET_KH);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 8).getValues().map((r, i) => ({
    row: i + 2, sdt: normalizePhone_(r[0]), ten: String(r[1] || ''),
    dau: r[2], cuoi: r[3], soLan: Number(r[4]) || 0, tongChi: Number(r[5]) || 0, ghiChu: String(r[6] || '')
  })).filter(c => c.sdt);
}

function recent_(lines, customers) {
  const lastBy = {};
  lines.forEach(l => { if (l.sdt && (!lastBy[l.sdt] || l.luc > lastBy[l.sdt].luc)) lastBy[l.sdt] = l; });
  return customers.sort((a, b) => ms_(b.cuoi) - ms_(a.cuoi)).slice(0, 8)
    .map(c => ({ sdt: c.sdt, ten: c.ten, cuoi: ms_(c.cuoi), mon: lastBy[c.sdt] ? lastBy[c.sdt].mon : '' }));
}

/** Tích điểm: tính từ lịch sử đơn, nên đơn cũ cũng được tính. */
function loyalty_(sdt, lines, menuAll, cfg) {
  const byId = {};
  menuAll.forEach(m => byId[m.id] = m);
  let ly = 0, daTang = 0;
  lines.forEach(l => {
    if (l.sdt !== sdt) return;
    if (l.loai === TANG) { daTang += l.sl; return; }
    const m = byId[l.maMon];
    if (!m || cfg.tinhBanh || !isDessert_(m)) ly += l.sl;
  });
  const N = cfg.N, duocTang = Math.floor(ly / N);
  const conTang = Math.max(0, duocTang - daTang);
  return { N: N, ly: ly, daTang: daTang, conTang: conTang, tienDo: ly % N, conThieu: N - (ly % N) };
}

/* ================= Gọi từ giao diện ================= */

function getInit_() {
  const cfg = settings_();
  return {
    menu: getMenu_(), toppings: getToppings_(),
    recent: recent_(getOrderLines_(), getCustomers_()),
    settings: { tenQuan: cfg.tenQuan, slogan: cfg.slogan, logo: cfg.logo, N: cfg.N, tinhBanh: cfg.tinhBanh,
      bank: cfg.bank, acc: cfg.acc, accName: cfg.accName, hasPin: !!cfg.pin }
  };
}

/** Tìm theo tên (không cần dấu) hoặc 3–9 số cuối điện thoại. */
function searchCustomers_(q) {
  q = String(q || '').trim();
  if (!q) return [];
  const digits = q.replace(/\D/g, '');
  const isNum = digits.length >= 3 && /^[\d\s.]+$/.test(q);
  const key = plain_(q);
  return getCustomers_()
    .filter(c => isNum ? (digits.length <= 4 ? c.sdt.endsWith(digits) : c.sdt.includes(digits)) : plain_(c.ten).includes(key))
    .sort((a, b) => ms_(b.cuoi) - ms_(a.cuoi)).slice(0, 8)
    .map(c => ({ sdt: c.sdt, ten: c.ten, cuoi: ms_(c.cuoi), soLan: c.soLan }));
}

function lookupCustomer_(phone) {
  const sdt = normalizePhone_(phone);
  if (!isValidPhone_(sdt)) return { ok: false, msg: 'Số điện thoại cần đủ 10 số, bắt đầu bằng 0' };
  const cfg = settings_();
  const menuAll = getMenuAll_(), menu = menuAll.filter(m => m.conBan);
  const byId = {};
  menuAll.forEach(m => byId[m.id] = m);
  const kh = getCustomers_().find(c => c.sdt === sdt) || null;
  const lines = getOrderLines_();
  const mine = lines.filter(l => l.sdt === sdt);
  const nowH = hour_(Date.now());
  const buoiOf = h => h < 11 ? 'sáng' : h < 14 ? 'trưa' : h < 18 ? 'chiều' : 'tối';
  const buoi = buoiOf(nowH);

  const sugg = [];
  const add = (id, lyDo) => {
    if (id && byId[id] && byId[id].conBan && !sugg.some(s => s.id === id) && sugg.length < 3) sugg.push({ id, lyDo });
  };

  let fav = null, theoBuoi = null;
  const paid = mine.filter(l => l.loai !== TANG);
  if (paid.length) {
    const count = {};
    paid.forEach(l => count[l.maMon] = (count[l.maMon] || 0) + l.sl);
    const ranked = Object.keys(count).sort((a, b) => count[b] - count[a]);
    const top = ranked[0];
    fav = { id: top, ten: byId[top] ? byId[top].ten : (mine.find(l => l.maMon === top) || {}).mon, lan: count[top] };

    // Thói quen theo buổi: buổi này khách hay gọi món khác món quen
    const cb = {};
    paid.forEach(l => { if (buoiOf(hour_(l.luc)) === buoi) cb[l.maMon] = (cb[l.maMon] || 0) + l.sl; });
    const tb = Object.keys(cb).sort((a, b) => cb[b] - cb[a])[0];
    if (tb && cb[tb] >= 2 && tb !== top && byId[tb]) {
      theoBuoi = { buoi: buoi, id: tb, ten: byId[tb].ten, lan: cb[tb] };
      add(tb, 'Buổi ' + buoi + ' khách hay đổi sang món này (' + cb[tb] + ' lần)');
    }
    const tried = new Set(ranked);
    const topNhom = byId[top] ? byId[top].nhom : '';
    const fresh = menu.find(m => m.nhom === topNhom && !tried.has(m.id)) || menu.find(m => !tried.has(m.id) && !isDessert_(m));
    if (fresh) add(fresh.id, 'Chưa thử, cùng gu');
    const dessert = menu.find(isDessert_);
    if (dessert && !tried.has(dessert.id)) add(dessert.id, 'Gợi ý ăn kèm');
  } else {
    const since = Date.now() - 30 * 864e5;
    const count = {};
    lines.filter(l => l.luc >= since && byId[l.maMon] && byId[l.maMon].conBan && buoiOf(hour_(l.luc)) === buoi)
      .forEach(l => count[l.maMon] = (count[l.maMon] || 0) + l.sl);
    Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3).forEach(id => add(id, 'Bán chạy buổi ' + buoi));
    if (!sugg.length) menu.filter(m => m.nhom === (nowH < 12 ? 'Cà phê' : 'Matcha')).slice(0, 2)
      .forEach(m => add(m.id, nowH < 12 ? 'Hợp buổi sáng' : 'Hợp buổi chiều'));
  }

  const history = mine.slice(-12).sort((a, b) => b.luc - a.luc).map(l => ({
    maDon: l.maDon, luc: l.luc, id: l.maMon, mon: l.mon, hinhThuc: l.hinhThuc, sl: l.sl, gia: l.gia,
    thanhTien: l.thanhTien, ghiChu: l.ghiChu, duong: l.duong, da: l.da, loai: l.loai, topping: l.topping
  }));
  const soDon = new Set(mine.map(l => l.maDon)).size;

  return {
    ok: true, sdt: sdt, isNew: !kh && !mine.length,
    customer: kh ? { ten: kh.ten, soLan: soDon || kh.soLan, tongChi: kh.tongChi, ghiChu: kh.ghiChu } : null,
    soDon: soDon, fav: fav, theoBuoi: theoBuoi, history: history, suggestions: sugg,
    loyalty: loyalty_(sdt, lines, menuAll, cfg)
  };
}

/**
 * order = { sdt, ten, hinhThuc, dongY, thanhToan, items: [{ id, qty, note, duong, da, toppings:[mã], free }] }
 */
function saveOrder_(order) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    let sdt = normalizePhone_(order.sdt);
    if (!order.dongY || !isValidPhone_(sdt)) sdt = '';
    const ten = String(order.ten || '').trim();
    const mangDi = order.hinhThuc === MANG_DI;
    const thanhToan = order.thanhToan === 'Chuyển khoản' ? 'Chuyển khoản' : 'Tiền mặt';
    const cfg = settings_();
    const menuAll = getMenuAll_();
    const byId = {};
    menuAll.filter(m => m.conBan).forEach(m => byId[m.id] = m);
    const topById = {};
    getToppings_().forEach(t => topById[t.id] = t);
    const lines = getOrderLines_();

    // Kiểm tra ly tặng
    const freeQty = (order.items || []).filter(it => it.free).reduce((s, it) => s + Math.max(1, parseInt(it.qty, 10) || 1), 0);
    if (freeQty) {
      if (!sdt) return { ok: false, msg: 'Ly tặng chỉ dùng được cho khách có lưu số điện thoại' };
      const lo = loyalty_(sdt, lines, menuAll, cfg);
      if (freeQty > lo.conTang) return { ok: false, msg: 'Khách chỉ còn ' + lo.conTang + ' ly tặng' };
    }

    const now = new Date();
    const maDon = 'D' + Utilities.formatDate(now, tz_(), 'yyMMdd-HHmmss');
    const rows = [];
    let total = 0;
    (order.items || []).forEach(it => {
      const m = byId[it.id];
      if (!m) return;
      if (it.free && isDessert_(m) && !cfg.tinhBanh) return;
      const qty = Math.max(1, parseInt(it.qty, 10) || 1);
      const tops = (it.toppings || []).map(id => topById[id]).filter(Boolean);
      const topGia = tops.reduce((s, t) => s + t.gia, 0), topCost = tops.reduce((s, t) => s + t.cost, 0);
      const gia = (it.free ? 0 : (mangDi ? m.giaMangDi : m.giaTaiQuan)) + topGia;
      const cost = (mangDi ? m.costMangDi : m.costTaiQuan) + topCost;
      rows.push([
        maDon, now, sdt ? "'" + sdt : '', ten || (sdt ? '' : 'Khách lẻ'),
        m.id, m.ten, mangDi ? MANG_DI : TAI_QUAN, qty, gia, gia * qty, cost * qty, (gia - cost) * qty,
        String(it.note || '').slice(0, 200), rows.length === 0 ? 1 : 0, String(it.duong || ''), String(it.da || ''),
        it.free ? TANG : '', tops.map(t => t.ten).join(', '), thanhToan
      ]);
      total += gia * qty;
    });
    if (!rows.length) return { ok: false, msg: 'Đơn chưa có món nào' };

    const shDon = sheet_(SHEET_DON);
    const start = shDon.getLastRow() + 1;
    shDon.getRange(start, 1, rows.length, DON_COLS).setValues(rows);
    shDon.getRange(start, 2, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    shDon.getRange(start, 9, rows.length, 4).setNumberFormat('#,##0');

    rows.forEach(r => lines.push(rowToLine_([r[0], now, sdt].concat(r.slice(3)))));
    let lo = null;
    if (sdt) {
      upsertCustomer_(sdt, ten, lines);
      lo = loyalty_(sdt, lines, menuAll, cfg);
    }
    return { ok: true, maDon: maDon, total: total, khachLe: !sdt, loyalty: lo, recent: recent_(lines, getCustomers_()) };
  } finally {
    lock.releaseLock();
  }
}

/** Tạo hoặc cập nhật dòng khách; số lần ghé và tổng chi tính lại từ DonHang. */
function upsertCustomer_(sdt, ten, lines) {
  const sh = sheet_(SHEET_KH);
  const found = getCustomers_().find(c => c.sdt === sdt);
  const mine = lines.filter(l => l.sdt === sdt);
  const soLan = new Set(mine.map(l => l.maDon)).size;
  const tongChi = mine.reduce((s, l) => s + l.thanhTien, 0);
  const lucs = mine.map(l => l.luc).filter(Boolean);
  const dau = lucs.length ? new Date(Math.min.apply(null, lucs)) : '';
  const cuoi = lucs.length ? new Date(Math.max.apply(null, lucs)) : '';
  if (!found && !mine.length) return;
  const row = found ? found.row : sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 8).setValues([["'" + sdt, ten || (found ? found.ten : ''), dau, cuoi, soLan, tongChi,
    found ? found.ghiChu : '', 'Có']]);
  sh.getRange(row, 3, 1, 2).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange(row, 6).setNumberFormat('#,##0');
}

/* ---------- Báo cáo trong ngày ---------- */
function getTodayReport_() {
  const menuAll = getMenuAll_();
  const byId = {};
  menuAll.forEach(m => byId[m.id] = m);
  const tz = tz_();
  const d0 = Utilities.formatDate(new Date(), tz, 'yyyyMMdd');
  const yday = Utilities.formatDate(new Date(Date.now() - 864e5), tz, 'yyyyMMdd');
  const all = getOrderLines_();
  const day = l => Utilities.formatDate(new Date(l.luc), tz, 'yyyyMMdd');
  const today = all.filter(l => l.luc && day(l) === d0);
  const homQua = all.filter(l => l.luc && day(l) === yday).reduce((s, l) => s + l.thanhTien, 0);

  const items = {}, gio = {}, orders = {};
  let doanhThu = 0, soLy = 0, soMon = 0, tienMat = 0, chuyenKhoan = 0, lyTang = 0;
  today.forEach(l => {
    doanhThu += l.thanhTien; soMon += l.sl;
    if (!isDessert_(byId[l.maMon])) soLy += l.sl;
    if (l.loai === TANG) lyTang += l.sl;
    if (l.thanhToan === 'Chuyển khoản') chuyenKhoan += l.thanhTien; else tienMat += l.thanhTien;
    items[l.mon] = (items[l.mon] || 0) + l.sl;
    const h = hour_(l.luc);
    gio[h] = gio[h] || { don: new Set(), dt: 0 };
    gio[h].don.add(l.maDon); gio[h].dt += l.thanhTien;
    const o = orders[l.maDon] = orders[l.maDon] || { maDon: l.maDon, luc: l.luc, ten: l.ten, sdt: l.sdt, tong: 0, mon: [], thanhToan: l.thanhToan };
    o.tong += l.thanhTien;
    o.mon.push(l.sl + '× ' + l.mon.replace(/\s*\([^)]*\)/g, '') + (l.loai === TANG ? ' (tặng)' : ''));
  });
  const hours = [];
  for (let h = 6; h <= 22; h++) hours.push({ h: h, don: gio[h] ? gio[h].don.size : 0, dt: gio[h] ? gio[h].dt : 0 });
  return {
    doanhThu: doanhThu, homQua: homQua, soDon: Object.keys(orders).length, soLy: soLy, soMon: soMon, lyTang: lyTang,
    tienMat: tienMat, chuyenKhoan: chuyenKhoan,
    top: Object.keys(items).map(k => ({ ten: k, sl: items[k] })).sort((a, b) => b.sl - a.sl).slice(0, 6),
    gio: hours,
    orders: Object.values(orders).sort((a, b) => b.luc - a.luc).map(o => Object.assign(o, { mon: o.mon.join(', ') }))
  };
}

/* ---------- Xoá đơn + hoàn tác ---------- */
function deleteOrder_(maDon, pin) {
  checkPin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureSetup_();
    const sh = sheet_(SHEET_DON), del = sheet_(SHEET_DEL);
    const last = sh.getLastRow();
    if (last < 2) return { ok: false, msg: 'Không tìm thấy đơn' };
    const vals = sh.getRange(2, 1, last - 1, DON_COLS).getValues();
    const idx = [];
    vals.forEach((r, i) => { if (String(r[0]) === String(maDon)) idx.push(i); });
    if (!idx.length) return { ok: false, msg: 'Không tìm thấy đơn ' + maDon };
    const now = new Date();
    const moved = idx.map(i => vals[i].slice());
    const sdt = normalizePhone_(moved[0][2]);
    del.getRange(del.getLastRow() + 1, 1, moved.length, DON_COLS + 1)
      .setValues(moved.map(r => { const c = r.slice(); c[2] = c[2] ? "'" + normalizePhone_(c[2]) : ''; return c.concat([now]); }));
    for (let k = idx.length - 1; k >= 0; k--) sh.deleteRow(idx[k] + 2);
    const lines = getOrderLines_();
    if (sdt) upsertCustomer_(sdt, '', lines);
    return { ok: true, maDon: maDon, recent: recent_(lines, getCustomers_()) };
  } finally { lock.releaseLock(); }
}

function restoreOrder_(maDon, pin) {
  checkPin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_(SHEET_DON), del = sheet_(SHEET_DEL);
    const last = del.getLastRow();
    if (last < 2) return { ok: false, msg: 'Không còn đơn để hoàn tác' };
    const vals = del.getRange(2, 1, last - 1, DON_COLS + 1).getValues();
    const idx = [];
    vals.forEach((r, i) => { if (String(r[0]) === String(maDon)) idx.push(i); });
    if (!idx.length) return { ok: false, msg: 'Không tìm thấy đơn đã xoá ' + maDon };
    const back = idx.map(i => { const r = vals[i].slice(0, DON_COLS); r[2] = r[2] ? "'" + normalizePhone_(r[2]) : ''; return r; });
    const start = sh.getLastRow() + 1;
    sh.getRange(start, 1, back.length, DON_COLS).setValues(back);
    sh.getRange(start, 2, back.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
    sh.getRange(start, 9, back.length, 4).setNumberFormat('#,##0');
    for (let k = idx.length - 1; k >= 0; k--) del.deleteRow(idx[k] + 2);
    const lines = getOrderLines_();
    const sdt = normalizePhone_(back[0][2]);
    if (sdt) upsertCustomer_(sdt, '', lines);
    return { ok: true, maDon: maDon, recent: recent_(lines, getCustomers_()) };
  } finally { lock.releaseLock(); }
}

/* ---------- Sửa menu ngay trên trang ---------- */
function getMenuForEdit_(pin) {
  checkPin_(pin);
  return getMenuAll_();
}

function newMenuId_(ten, used) {
  const base = plain_(ten).replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'MON';
  let id = base, n = 2;
  while (used.has(id)) id = base + (n++);
  return id;
}

function saveMenuItem_(item, pin) {
  checkPin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureSetup_();
    const sh = sheet_(SHEET_MENU);
    const all = getMenuAll_();
    const ten = String(item.ten || '').trim();
    if (!ten) return { ok: false, msg: 'Chưa nhập tên món' };
    const gTQ = Math.max(0, Number(item.giaTaiQuan) || 0), gMD = Math.max(0, Number(item.giaMangDi) || gTQ);
    if (!gTQ) return { ok: false, msg: 'Chưa nhập giá' };
    const mau = /^#[0-9a-f]{6}$/i.test(item.mau || '') ? item.mau : '';
    const found = item.id ? all.find(m => m.id === item.id) : null;
    const cTQ = item.costTaiQuan === '' || item.costTaiQuan == null ? (found ? found.costTaiQuan : '') : Number(item.costTaiQuan) || 0;
    const cMD = item.costMangDi === '' || item.costMangDi == null ? (found ? found.costMangDi : '') : Number(item.costMangDi) || 0;
    const vals = [ten, String(item.nhom || 'Khác').trim(), gTQ, gMD, cTQ, cMD, item.conBan === false ? 'Không' : 'Có'];
    let row, id;
    if (found) {
      row = found.row; id = found.id;
      sh.getRange(row, 2, 1, 7).setValues([vals]);
    } else {
      id = newMenuId_(ten, new Set(all.map(m => m.id)));
      // Dùng lại dòng trống (món đã xoá) nếu có, không thì thêm dòng cuối
      const last = sh.getLastRow();
      const ids = last >= 2 ? sh.getRange(2, 1, last - 1, 1).getValues() : [];
      const gap = ids.findIndex(r => String(r[0]).trim() === '');
      row = gap >= 0 ? gap + 2 : last + 1;
      sh.getRange(row, 1, 1, 8).setValues([[id].concat(vals)]);
      sh.getRange(row, 9, 1, 3).setFormulas([[
        `=IF(D${row}>0,(D${row}-F${row})/D${row},0)`, `=IF(E${row}>0,(E${row}-G${row})/E${row},0)`, `=IF(D${row}>0,L${row}/D${row},0)`]]);
      sh.getRange(row, 9, 1, 3).setNumberFormat('0.0%');
    }
    sh.getRange(row, 4, 1, 4).setNumberFormat('#,##0');
    sh.getRange(row, 14).setValue(mau);
    return { ok: true, id: id, menu: getMenuAll_() };
  } finally { lock.releaseLock(); }
}

function deleteMenuItem_(id, pin) {
  checkPin_(pin);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const found = getMenuAll_().find(m => m.id === id);
    if (!found) return { ok: false, msg: 'Không tìm thấy món' };
    // Xoá nội dung dòng (không xoá hẳn dòng) để các công thức ở tab BaoCao, CanhBao không bị lỗi #REF!
    sheet_(SHEET_MENU).getRange(found.row, 1, 1, 14).clearContent();
    return { ok: true, menu: getMenuAll_() };
  } finally { lock.releaseLock(); }
}
