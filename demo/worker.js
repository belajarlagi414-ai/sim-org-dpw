/* SIM-ORG DPW — mesin demo di browser.
 * Menjalankan kode backend asli (demo/backend.js, hasil gabungan berkas .gs) di Web Worker dengan tiruan layanan
 * Google Apps Script: SpreadsheetApp, CacheService, PropertiesService, LockService, Utilities (SHA-256/HMAC/MD5),
 * DriveApp, UrlFetchApp, MailApp, ScriptApp, ContentService. Data contoh dibuat ulang di browser ini saja,
 * tidak pernah dikirim ke server mana pun. Status disimpan di sessionStorage tab (lewat halaman utama). */
(function () {
'use strict';
var TZ_OFF = 8 * 3600e3;                         // Asia/Makassar (WITA)
var SANDI_DEMO = 'demo1234';
var AKUN_DEMO = ['PLN-DPW-0136', 'PLN-DPW-0101', 'PLN-DPW-0108', 'PLN-DPW-0115', 'PLN-DPW-0122', 'PLN-DPW-0143', 'PLN-DPW-0150', 'PLN-DPW-0129'];

/* ================= Kriptografi sinkron (GAS bersifat sinkron, Web Crypto tidak) ================= */
var K256 = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function sha256(m) {
  var l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb), dv = new DataView(b.buffer), W = new Uint32Array(64);
  b.set(m); b[l] = 0x80; dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l / 536870912));
  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var ror = function (x, n) { return (x >>> n) | (x << (32 - n)); };
  for (var o = 0; o < nb; o += 64) {
    for (var i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (i = 16; i < 64; i++) { var x = W[i - 15], y = W[i - 2]; W[i] = (W[i - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + W[i - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0; }
    var a = H[0], c = H[1], d = H[2], e = H[3], f = H[4], g = H[5], h = H[6], k = H[7];
    for (i = 0; i < 64; i++) {
      var t1 = (k + (ror(f, 6) ^ ror(f, 11) ^ ror(f, 25)) + ((f & g) ^ (~f & h)) + K256[i] + W[i]) | 0;
      var t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
      k = h; h = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + c) | 0; H[2] = (H[2] + d) | 0; H[3] = (H[3] + e) | 0; H[4] = (H[4] + f) | 0; H[5] = (H[5] + g) | 0; H[6] = (H[6] + h) | 0; H[7] = (H[7] + k) | 0;
  }
  var out = new Uint8Array(32), od = new DataView(out.buffer); H.forEach(function (v, j) { od.setUint32(j * 4, v >>> 0); }); return out;
}
function hmac256(kunci, pesan) {
  if (kunci.length > 64) kunci = sha256(kunci);
  var k = new Uint8Array(64); k.set(kunci);
  var dalam = new Uint8Array(64 + pesan.length), luar = new Uint8Array(96);
  for (var i = 0; i < 64; i++) { dalam[i] = k[i] ^ 0x36; luar[i] = k[i] ^ 0x5c; }
  dalam.set(pesan, 64); luar.set(sha256(dalam), 64); return sha256(luar);
}
function md5(m) {
  var S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var K = []; for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  var l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb), dv = new DataView(b.buffer);
  b.set(m); b[l] = 0x80; dv.setUint32(nb - 8, (l * 8) >>> 0, true); dv.setUint32(nb - 4, Math.floor(l / 536870912), true);
  var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476, M = new Int32Array(16);
  for (var o = 0; o < nb; o += 64) {
    for (i = 0; i < 16; i++) M[i] = dv.getInt32(o + i * 4, true);
    var A = a0, B = b0, C = c0, D = d0;
    for (i = 0; i < 64; i++) {
      var F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) | 0; A = D; D = C; C = B; B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  var out = new Uint8Array(16), od = new DataView(out.buffer); [a0, b0, c0, d0].forEach(function (v, j) { od.setInt32(j * 4, v, true); }); return out;
}

/* ================= Byte, base64, Blob ================= */
var ENC = new TextEncoder(), DEC = new TextDecoder();
function keBytes(x) {
  if (x instanceof Uint8Array) return x;
  if (Array.isArray(x)) return Uint8Array.from(x, function (v) { return v & 255; });
  return ENC.encode(String(x));
}
function bertanda(u) { var a = new Array(u.length); for (var i = 0; i < u.length; i++) a[i] = u[i] > 127 ? u[i] - 256 : u[i]; return a; }
function b64dari(u) { var s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function b64ke(s) { var t = atob(String(s).replace(/\s/g, '')), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }
function acakHex(n) { var u = new Uint8Array(n); crypto.getRandomValues(u); return Array.from(u, function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
function uuid() { if (crypto.randomUUID) return crypto.randomUUID(); var h = acakHex(16); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32); }
function pad(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
function formatDate(d, tz, pola) {
  var t = new Date(d.getTime() + TZ_OFF), map = { yyyy: t.getUTCFullYear(), MM: pad(t.getUTCMonth() + 1), dd: pad(t.getUTCDate()), HH: pad(t.getUTCHours()), mm: pad(t.getUTCMinutes()), ss: pad(t.getUTCSeconds()) };
  return pola.replace(/yyyy|MM|dd|HH|mm|ss/g, function (k) { return map[k]; });
}
function GBlob(bytes, mime, nama) { this._b = keBytes(bytes); this._m = mime || 'application/octet-stream'; this._n = nama || 'blob'; }
GBlob.prototype = {
  getBytes: function () { return bertanda(this._b); }, getDataAsString: function () { return DEC.decode(this._b); }, getContentType: function () { return this._m; },
  getName: function () { return this._n; }, setName: function (n) { this._n = this._m === 'text/html' ? String(n).replace(/\.pdf$/i, '.html') : n; return this; },
  /* Konversi PDF tidak tersedia di browser: berkas disimpan sebagai HTML siap cetak (Ctrl+P → Simpan sebagai PDF). */
  getAs: function (m) { return m === 'application/pdf' ? new GBlob(this._b, 'text/html', this._n.replace(/\.\w+$/, '') + '.html') : new GBlob(this._b, m, this._n); }
};
var Utilities = {
  DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' },
  getUuid: uuid,
  computeDigest: function (alg, v) { if (alg === 'md5') return bertanda(md5(keBytes(v))); if (alg === 'sha256') return bertanda(sha256(keBytes(v))); throw new Error('Algoritma ' + alg + ' tidak tersedia di demo'); },
  computeHmacSha256Signature: function (v, k) { return bertanda(hmac256(keBytes(k), keBytes(v))); },
  base64Encode: function (v) { return b64dari(keBytes(v)); },
  base64EncodeWebSafe: function (v) { return b64dari(keBytes(v)).replace(/\+/g, '-').replace(/\//g, '_'); },
  base64Decode: function (s) { return bertanda(b64ke(s)); },
  base64DecodeWebSafe: function (s) { return bertanda(b64ke(String(s).replace(/-/g, '+').replace(/_/g, '/'))); },
  newBlob: function (d, m, n) { return new GBlob(d, m, n); },
  formatDate: formatDate, sleep: function () { }
};

/* ================= Spreadsheet (konversi nilai meniru Google Sheets) ================= */
var SS = {}, nSS = 0, hitTulis = 0;
function nilaiSheets(v, teks) {
  if (typeof v !== 'string') return v;
  if (v.charAt(0) === "'") return v.slice(1);
  if (teks) return v;
  if (v === 'TRUE' || v === 'FALSE') return v === 'TRUE';
  if (/^-?\d+(\.\d+)?$/.test(v) && v.length < 15 && !/^0\d/.test(v)) return Number(v);
  var m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - TZ_OFF);
  m = v.match(/^(\d{4})-(\d{2})$/); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, 1) - TZ_OFF);
  m = v.match(/^(\d{2}):(\d{2})$/); if (m) return new Date(Date.UTC(1899, 11, 30, +m[1], +m[2]) - TZ_OFF);
  return v;
}
function Sheet(nama) { this.nama = nama; this.data = []; this.maxRows = 1000; this.teks = {}; }
Sheet.prototype = {
  getName: function () { return this.nama; },
  getLastRow: function () { for (var r = this.data.length - 1; r >= 0; r--) if ((this.data[r] || []).some(function (x) { return x !== '' && x != null; })) return r + 1; return 0; },
  getLastColumn: function () { var c = 0; this.data.forEach(function (r) { for (var j = (r || []).length - 1; j >= 0; j--) if (r[j] !== '' && r[j] != null) { c = Math.max(c, j + 1); break; } }); return c; },
  getMaxRows: function () { return Math.max(this.maxRows, this.data.length); }, insertRowsAfter: function (a, n) { this.maxRows += n; },
  getRange: function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); },
  getDataRange: function () { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
  setFrozenRows: function () { return this; }, deleteRow: function () { }
};
function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
Range.prototype = {
  getValues: function () { var out = []; for (var i = 0; i < this.nr; i++) { var row = this.sh.data[this.r - 1 + i] || [], o = []; for (var j = 0; j < this.nc; j++) { var v = row[this.c - 1 + j]; o.push(v === undefined || v === null ? '' : v instanceof Date ? new Date(v) : v); } out.push(o); } return out; },
  setValues: function (v) {
    hitTulis++; var self = this;
    if (v.length !== this.nr || v.some(function (r) { return r.length !== self.nc; })) throw new Error('Ukuran setValues tidak cocok');
    if (this.r - 1 + this.nr > this.sh.getMaxRows()) throw new Error('Melebihi jumlah baris sheet ' + this.sh.nama);
    v.forEach(function (row, i) { var R = self.r - 1 + i; self.sh.data[R] = self.sh.data[R] || []; row.forEach(function (x, j) { var C = self.c - 1 + j; self.sh.data[R][C] = nilaiSheets(x, R > 0 && self.sh.teks[C]); }); });
    return this;
  },
  setNumberFormat: function (f) { if (f === '@') for (var j = 0; j < this.nc; j++) this.sh.teks[this.c - 1 + j] = true; return this; },
  clearContent: function () { hitTulis++; for (var i = 0; i < this.nr; i++) { var row = this.sh.data[this.r - 1 + i]; if (row) for (var j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } return this; },
  setFontWeight: function () { return this; }, setBackground: function () { return this; }, setFontColor: function () { return this; }
};
function Spreadsheet(nama, id) { this.id = id || 'DEMO' + (++nSS) + acakHex(12); this.nama = nama; this.sheets = id ? [] : [new Sheet('Sheet1')]; SS[this.id] = this; }
Spreadsheet.prototype = {
  getId: function () { return this.id; }, getUrl: function () { return '#demo-' + this.id; }, getName: function () { return this.nama; },
  getSheetByName: function (n) { for (var i = 0; i < this.sheets.length; i++) if (this.sheets[i].nama === n) return this.sheets[i]; return null; }, getSheets: function () { return this.sheets.slice(); },
  insertSheet: function (n) { var s = new Sheet(n); this.sheets.push(s); return s; }, deleteSheet: function (s) { this.sheets = this.sheets.filter(function (x) { return x !== s; }); }, getActiveSheet: function () { return this.sheets[0]; }
};
var SpreadsheetApp = { create: function (n) { return new Spreadsheet(n); }, openById: function (id) { if (!SS[id]) throw new Error('Spreadsheet tidak ditemukan'); return SS[id]; }, flush: function () { } };

/* ================= Cache, Properties, Lock ================= */
var CACHE = new Map();
var CacheObj = {
  get: function (k) { var e = CACHE.get(k); if (!e || e.x < Date.now()) return null; return e.v; },
  put: function (k, v, ttl) { v = String(v); if (v.length > 100000) throw new Error('Nilai cache melebihi 100KB'); CACHE.set(k, { v: v, x: Date.now() + (ttl || 600) * 1000 }); },
  getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = CacheObj.get(k); if (v != null) o[k] = v; }); return o; },
  putAll: function (m, ttl) { Object.keys(m).forEach(function (k) { CacheObj.put(k, m[k], ttl); }); }, remove: function (k) { CACHE.delete(k); }
};
var PROPS = {}, propUbah = false;
var Props = {
  getProperty: function (k) { return k in PROPS ? PROPS[k] : null; }, setProperty: function (k, v) { PROPS[k] = String(v); propUbah = true; return Props; },
  getProperties: function () { return Object.assign({}, PROPS); }, setProperties: function (o) { Object.keys(o).forEach(function (k) { PROPS[k] = String(o[k]); }); propUbah = true; return Props; },
  deleteProperty: function (k) { delete PROPS[k]; propUbah = true; return Props; }
};
var terkunci = false;
var Lock = { tryLock: function () { if (terkunci) return false; terkunci = true; return true; }, releaseLock: function () { terkunci = false; } };

/* ================= Drive ================= */
var FILES = {}, FOLDERS = {}, nF = 0, BERKAS_BARU = [];
function iter(arr) { var i = 0; return { hasNext: function () { return i < arr.length; }, next: function () { return arr[i++]; } }; }
function Folder(nama, induk, id) { this.id = id || 'FD' + (++nF) + acakHex(10); this.nama = nama; this.induk = induk; FOLDERS[this.id] = this; }
Folder.prototype = {
  getId: function () { return this.id; }, getName: function () { return this.nama; }, getUrl: function () { return '#demo-folder'; },
  createFolder: function (n) { return new Folder(n, this.id); },
  getFoldersByName: function (n) { var self = this; return iter(Object.keys(FOLDERS).map(function (k) { return FOLDERS[k]; }).filter(function (f) { return f.induk === self.id && f.nama === n; })); },
  createFile: function (b) { return new GFile(b, this.id); },
  getFiles: function () { var self = this; return iter(Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return f.induk === self.id && !f.trashed; })); }
};
function GFile(blob, induk, id, dibuat) { this.id = id || 'FL' + (++nF) + acakHex(10); this.blob = blob; this.induk = induk; this.trashed = false; this.dibuat = dibuat || new Date(); FILES[this.id] = this; if (!id) BERKAS_BARU.push(this.id); }
GFile.prototype = {
  getId: function () { return this.id; }, getName: function () { return this.blob.getName(); }, getBlob: function () { return this.blob; }, setSharing: function () { return this; },
  moveTo: function (f) { this.induk = f.id; return this; }, setTrashed: function (t) { this.trashed = t; return this; }, getDateCreated: function () { return this.dibuat; },
  makeCopy: function (n, f) { return new GFile(new GBlob(this.blob._b, this.blob._m, n), f.id); }
};
var DriveApp = {
  Access: { ANYONE_WITH_LINK: 'A' }, Permission: { VIEW: 'V' },
  createFolder: function (n) { return new Folder(n, null); },
  getFolderById: function (id) { if (!FOLDERS[id]) throw new Error('Folder tidak ada'); return FOLDERS[id]; },
  getFileById: function (id) {
    if (FILES[id]) return FILES[id];
    if (SS[id]) { var f = new GFile(new GBlob('ss', 'application/vnd.google-apps.spreadsheet', SS[id].nama), null, id); return f; }
    throw new Error('Berkas tidak ada');
  }
};

/* ================= Layanan luar (ditiru) ================= */
/* Baca bukti transfer (AI) ditiru: nominal = total tagihan yang dipilih, rekening = rekening organisasi. */
function ocrTiruan() {
  var p = (self._REQ && self._REQ.payload) || {}, ids = p.tagihan_ids || [], total = 0, user = {};
  ids.forEach(function (id) { var t = self.DB.get('Tagihan', id); if (t) { total += Number(t.jumlah) || 0; user = self.DB.get('Users', t.user_id) || user; } });
  var rek = (self.setelanJson_('REKENING', []) || [])[0] || {};
  return { adalah_bukti_transfer: true, nominal: total, tanggal: formatDate(new Date(), '', 'yyyy-MM-dd'), nama_pengirim: user.nama || 'Anggota', bank_asal: 'Bank BRI',
    bank_tujuan: rek.bank || 'Bank BRI', rekening_tujuan: rek.no || '', nama_penerima: rek.an || '', no_referensi: String(Date.now()).slice(-6) + acakHex(3).replace(/\D/g, '7').slice(0, 6), keyakinan: 0.94 };
}
var UrlFetchApp = {
  fetch: function (url) {
    var body = '{"status":true}';
    if (/generativelanguage\.googleapis\.com/.test(url)) body = JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ocrTiruan()) }] } }] });
    else if (/openrouter\.ai/.test(url)) body = JSON.stringify({ choices: [{ message: { content: JSON.stringify(ocrTiruan()) } }] });
    else if (/fonnte\.com/.test(url)) body = JSON.stringify({ status: false, reason: 'Mode demo: WhatsApp tidak dikirim' });
    return { getResponseCode: function () { return 200; }, getContentText: function () { return body; } };
  },
  fetchAll: function (reqs) { return reqs.map(function (q) { return UrlFetchApp.fetch(q.url, q); }); }
};
var MailApp = { sendEmail: function () { }, getRemainingDailyQuota: function () { return 100; } };
var PEMICU = [];
var ScriptApp = {
  getProjectTriggers: function () { return PEMICU.slice(); }, deleteTrigger: function (t) { var i = PEMICU.indexOf(t); if (i >= 0) PEMICU.splice(i, 1); },
  newTrigger: function (fn) { var t = { getHandlerFunction: function () { return fn; } }, b = { timeBased: function () { return b; }, everyMinutes: function () { return b; }, everyDays: function () { return b; }, atHour: function () { return b; }, create: function () { PEMICU.push(t); return t; } }; return b; },
  getOAuthToken: function () { return 'demo' }
};
var ContentService = { MimeType: { JSON: 'json' }, createTextOutput: function (s) { return { _s: s, setMimeType: function () { return this; }, getContent: function () { return this._s; } }; } };
var LOG = [];
var Logger = { log: function (s) { LOG.push(String(s)); } };
var Session = { getScriptTimeZone: function () { return 'Asia/Makassar'; } };
var MimeType = { HTML: 'text/html', PDF: 'application/pdf' };
var CacheService = { getScriptCache: function () { return CacheObj; } };
var PropertiesService = { getScriptProperties: function () { return Props; } };
var LockService = { getScriptLock: function () { return Lock; } };
console.warn = function () { };                 // peringatan LAMBAT dari backend tidak relevan di demo
/* Hanya layanan GAS yang dipasang sebagai global; sisanya tertutup di fungsi ini agar tidak bentrok dengan nama di backend. */
[['Utilities', Utilities], ['SpreadsheetApp', SpreadsheetApp], ['CacheService', CacheService], ['PropertiesService', PropertiesService], ['LockService', LockService], ['DriveApp', DriveApp],
  ['UrlFetchApp', UrlFetchApp], ['MailApp', MailApp], ['ScriptApp', ScriptApp], ['ContentService', ContentService], ['Logger', Logger], ['Session', Session], ['MimeType', MimeType]].forEach(function (x) { self[x[0]] = x[1]; });

importScripts('backend.js?v=' + (self.location.search.match(/v=([\w.]+)/) || [])[1]);

/* ================= Eksekusi (meniru satu eksekusi GAS per permintaan) ================= */
var RESET = '_DB={};_PEND={};_LOGBUF={};_NQ=0;_PROP=null;_PROP_UBAH={};_PROP_HAPUS={};_VERS=null;_SS={};_PERAN=null;_REQ=null;';
function eks(fn) { terkunci = false; (0, eval)(RESET); return fn(); }
function post(action, payload, token) { return JSON.parse(eks(function () { return self.doPost({ postData: { contents: JSON.stringify({ action: action, payload: payload || {}, token: token }) } }).getContent(); })); }

/* ================= Snapshot (disimpan halaman utama di sessionStorage) ================= */
function buatSnap() {
  var ss = Object.keys(SS).map(function (id) { var s = SS[id]; return { id: id, nama: s.nama, sheets: s.sheets.map(function (sh) { return { nama: sh.nama, maxRows: sh.maxRows, teks: sh.teks, data: sh.data }; }) }; });
  var files = Object.keys(FILES).map(function (k) { return FILES[k]; }).filter(function (f) { return f.induk !== null && f.blob._m !== 'application/vnd.google-apps.spreadsheet'; });
  var total = files.reduce(function (a, f) { return a + f.blob._b.length; }, 0), denganIsi = total < 1500000;
  return JSON.stringify({ v: 1, nSS: nSS, nF: nF, props: PROPS, ss: ss,
    folders: Object.keys(FOLDERS).map(function (k) { var f = FOLDERS[k]; return [f.id, f.nama, f.induk]; }),
    files: files.map(function (f) { return [f.id, f.induk, f.blob._n, f.blob._m, denganIsi ? b64dari(f.blob._b) : '', f.trashed ? 1 : 0, f.dibuat.getTime()]; }) },
  function (k, v) { var asli = this[k]; return asli instanceof Date ? { $d: asli.getTime() } : v; });
}
function pulihkan(teks) {
  var o = JSON.parse(teks, function (k, v) { return v && typeof v === 'object' && '$d' in v && Object.keys(v).length === 1 ? new Date(v.$d) : v; });
  if (!o || o.v !== 1) throw new Error('Snapshot demo tidak dikenali');
  PROPS = o.props; nSS = o.nSS; nF = o.nF;
  o.ss.forEach(function (s) { var sp = new Spreadsheet(s.nama, s.id); s.sheets.forEach(function (x) { var sh = sp.insertSheet(x.nama); sh.maxRows = x.maxRows; sh.teks = x.teks || {}; sh.data = x.data; }); });
  o.folders.forEach(function (f) { new Folder(f[1], f[2], f[0]); });
  o.files.forEach(function (f) { var g = new GFile(new GBlob(f[4] ? b64ke(f[4]) : 'Berkas demo', f[3], f[2]), f[1], f[0], new Date(f[6])); g.trashed = !!f[5]; });
}
function semai() {
  eks(function () { self.setupAppEnvironment(); });
  var log = LOG.join('\n'), sandiAwal = (log.match(/SANDI AWAL anggota baru : (\S+)/) || [])[1];
  if (!sandiAwal) throw new Error('Setup demo gagal (sandi awal tidak ditemukan).');
  eks(function () { self.isiDataContoh(); });
  PROPS.GEMINI_API_KEY = 'DEMO';                                   // AI baca bukti ditiru di ocrTiruan()
  PROPS.SESSION_SECRET = acakHex(32);
  AKUN_DEMO.forEach(function (nia) { var r = post('auth.aktivasi', { login: nia, sandi_lama: sandiAwal, sandi_baru: SANDI_DEMO, _dev: 'Demo' }); if (!r.ok) throw new Error('Akun demo ' + nia + ': ' + (r.error && r.error.message)); });
  LOG.length = 0;
}

/* ================= Pesan dari halaman ================= */
function kemasBerkas(ids) {
  var out = [], buf = [];
  ids.forEach(function (id) { var f = FILES[id]; if (!f || f.blob._m === 'application/vnd.google-apps.spreadsheet' || !/^image\//.test(f.blob._m)) return; var b = f.blob._b.slice().buffer; out.push({ id: id, mime: f.blob._m, buf: b }); buf.push(b); });
  return { daftar: out, transfer: buf };
}
var tSnap = null;
function jadwalSnap() { clearTimeout(tSnap); tSnap = setTimeout(function () { try { postMessage({ t: 'snap', snap: buatSnap() }); } catch (e) { } }, 400); }
self.onmessage = function (e) {
  var m = e.data || {};
  if (m.t === 'mulai') {
    try {
      var segar = !m.snap;
      if (m.snap) { try { pulihkan(m.snap); } catch (er) { SS = {}; FILES = {}; FOLDERS = {}; PROPS = {}; segar = true; } }
      if (segar) semai();
      BERKAS_BARU = [];
      var k = kemasBerkas(Object.keys(FILES));
      postMessage({ t: 'siap', segar: segar, berkas: k.daftar }, k.transfer);
      if (segar) jadwalSnap();
    } catch (er) { postMessage({ t: 'galat', pesan: er.message || String(er) }); }
    return;
  }
  if (m.t === 'req') {
    var t0 = hitTulis, body;
    propUbah = false; BERKAS_BARU = [];
    try { body = eks(function () { return self.doPost({ postData: { contents: m.body } }).getContent(); }); }
    catch (er) { body = JSON.stringify({ ok: false, error: { code: 'SERVER', message: 'Demo: ' + (er.message || er) } }); }
    var k2 = kemasBerkas(BERKAS_BARU);
    postMessage({ t: 'res', id: m.id, body: body, berkas: k2.daftar }, k2.transfer);
    if (hitTulis !== t0 || propUbah || BERKAS_BARU.length) jadwalSnap();
  }
};
})();
