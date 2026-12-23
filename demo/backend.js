/* Dibangun otomatis oleh tools/bangun-demo.js dari 16 berkas backend. Jangan diedit langsung. */
/* ===== Admin.gs ===== */
/* ============================================================================
 * Admin.gs — Pengaturan sistem (biasa & rahasia via allowlist), peran &
 *            matriks izin, log audit, pemeliharaan (cache, cadangan), dan
 *            migrasi data dari spreadsheet lama (pola gas-migrasi-database:
 *            sumber hanya dibaca, cocok per nama header, dry-run, idempoten).
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
def_('peng.get', { m: 'pengaturan', i: 'l' }, function () {
  var nilai = {}; Object.keys(SETELAN_AWAL).forEach(function (k) { nilai[k] = setelan_(k); });
  var rahasia = {}; Object.keys(RAHASIA_DASHBOARD).forEach(function (k) {
    var ada = k === 'SANDI_AWAL' ? !!prop_('SANDI_AWAL_HASH') : !!prop_(k);
    rahasia[k] = { label: RAHASIA_DASHBOARD[k], ada: ada, samaran: k === 'SANDI_AWAL' ? (ada ? '••••••••' : '') : samarkan_(prop_(k)) };
  });
  var c = CacheService.getScriptCache(), info = { versi: APP_VERSION, zona: tz_(), ai_hari_ini: Number(c.get('ai_' + hariIni_())) || 0,
    antrean: DB.where('AntrianNotif', function (r) { return r.status === 'Antri'; }).length, anggota: DB.all('Users').length,
    db_url: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID'), log_url: 'https://docs.google.com/spreadsheets/d/' + prop_('LOG_SPREADSHEET_ID'), folder_url: 'https://drive.google.com/drive/folders/' + prop_('ROOT_FOLDER_ID') };
  try { info.kuota_email = MailApp.getRemainingDailyQuota(); } catch (e) { }
  return { nilai: nilai, keterangan: Object.keys(SETELAN_AWAL).reduce(function (o, k) { o[k] = SETELAN_AWAL[k][1]; return o; }, {}), rahasia: rahasia, info: info };
});
def_('peng.simpan', { m: 'pengaturan', i: 'u', tulis: true }, function (u, p) {
  var ubah = {}, er = {};
  Object.keys(p.nilai || {}).forEach(function (k) {
    if (!SETELAN_AWAL[k]) return; var v = teks_(p.nilai[k], 4000);
    if (k === 'REKENING') { try { var a = JSON.parse(v); if (!Array.isArray(a)) throw 0; } catch (e) { er.REKENING = 'Format rekening tidak valid'; return; } }
    if (k === 'NOTIF_MATRIKS' && v) { try { JSON.parse(v); } catch (e) { er[k] = 'JSON tidak valid'; return; } }
    if (k === 'APP_URL' && v && !/^https:\/\//.test(v)) { er.APP_URL = 'Harus diawali https://'; return; }
    if (DB.get('Pengaturan', k)) DB.update('Pengaturan', k, { nilai: v }); else DB.insert('Pengaturan', [{ id: k, nilai: v, keterangan: SETELAN_AWAL[k][1] }]);
    ubah[k] = v;
  });
  if (Object.keys(er).length) throw galat_('VALIDATION', 'Periksa isian pengaturan.', er);
  audit_(u, 'pengaturan', 'ubah', Object.keys(ubah).join(','), null, ubah); return { diubah: Object.keys(ubah).length };
});
/* Rahasia Kelas A: hanya kunci di allowlist; kosong = tidak berubah; __HAPUS__ = hapus. Tidak pernah dikembalikan utuh. */
def_('peng.rahasia', { m: 'pengaturan', i: 'u', tulis: true }, function (u, p) {
  var k = String(p.kunci || ''); if (!RAHASIA_DASHBOARD[k]) throw galat_('FORBIDDEN', 'Kunci ini tidak boleh diubah dari aplikasi.');
  var v = String(p.nilai == null ? '' : p.nilai).trim(); if (!v) return { ada: !!prop_(k), samaran: samarkan_(prop_(k)) };
  if (k === 'SANDI_AWAL') {
    if (v === '__HAPUS__') throw galat_('VALIDATION', 'Sandi awal tidak boleh dihapus.');
    validasiSandiBaru_(v); var salt = Utilities.getUuid(); setProp_('SANDI_AWAL_SALT', salt); setProp_('SANDI_AWAL_HASH', hashPass_(v, salt));
    audit_(u, 'pengaturan', 'ubah-rahasia', k); return { ada: true, samaran: '••••••••' };
  }
  if (v === '__HAPUS__') delProp_(k); else { if (v.length > 400 || /\s/.test(v)) throw galat_('VALIDATION', 'Format nilai tidak valid.'); setProp_(k, v); }
  audit_(u, 'pengaturan', v === '__HAPUS__' ? 'hapus-rahasia' : 'ubah-rahasia', k);
  return { ada: v !== '__HAPUS__', samaran: v === '__HAPUS__' ? '' : samarkan_(v) };
});

def_('peran.list', { m: 'pengaturan', i: 'l' }, function () {
  var jml = {}; DB.all('Users').forEach(function (r) { if (r.status !== 'Nonaktif') jml[r.role] = (jml[r.role] || 0) + 1; });
  return { peran: semuaPeran_().map(function (r) { var iz = {}; try { iz = JSON.parse(r.izin || '{}'); } catch (e) { } return { id: r.id, nama: r.nama, keterangan: r.keterangan, cakupan: r.cakupan, izin: iz, sistem: benar_(r.sistem), pengguna: jml[r.id] || 0 }; }), modul: MODUL };
});
def_('peran.simpan', { m: 'pengaturan', i: 'u', tulis: true }, function (u, p) {
  if (p.id === 'SUPERADMIN') throw galat_('VALIDATION', 'Peran Superadmin selalu memiliki akses penuh.');
  if (!teks_(p.nama)) throw galat_('VALIDATION', 'Nama peran wajib diisi.', { nama: 'Wajib' });
  var iz = {}; MODUL.forEach(function (m) { iz[m.id] = String((p.izin || {})[m.id] || '').replace(/[^lbuh]/g, '').split('').filter(function (c, i, a) { return a.indexOf(c) === i; }).join(''); if (iz[m.id] && iz[m.id].indexOf('l') < 0) iz[m.id] = 'l' + iz[m.id]; });
  var data = { nama: teks_(p.nama, 60), keterangan: teks_(p.keterangan, 200), cakupan: ['semua', 'daerah', 'diri'].indexOf(p.cakupan) >= 0 ? p.cakupan : 'semua', izin: JSON.stringify(iz) };
  var lama = p.id ? DB.get('Peran', p.id) : null, bawaan = p.id && !lama ? semuaPeran_().filter(function (r) { return r.id === p.id; })[0] : null;
  if (bawaan) { data.id = p.id; data.sistem = 'TRUE'; data.urutan = bawaan.urutan; DB.insert('Peran', [data]); audit_(u, 'pengaturan', 'ubah-peran', p.id, JSON.parse(bawaan.izin || '{}'), iz); return { id: p.id }; }
  if (lama) { DB.update('Peran', p.id, data); audit_(u, 'pengaturan', 'ubah-peran', p.id, JSON.parse(lama.izin || '{}'), iz); return { id: p.id }; }
  data.id = teks_(p.nama).toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 24); if (DB.get('Peran', data.id)) data.id += '_' + Date.now().toString(36).slice(-3).toUpperCase();
  data.sistem = ''; data.urutan = DB.all('Peran').length + 1; DB.insert('Peran', [data]); audit_(u, 'pengaturan', 'tambah-peran', data.id, null, iz); return { id: data.id };
});
def_('peran.hapus', { m: 'pengaturan', i: 'h', tulis: true }, function (u, p) {
  var r = DB.get('Peran', p.id); if (!r) throw galat_(semuaPeran_().some(function (x) { return x.id === p.id; }) ? 'VALIDATION' : 'NOT_FOUND', semuaPeran_().some(function (x) { return x.id === p.id; }) ? 'Peran bawaan tidak bisa dihapus.' : 'Peran tidak ditemukan.'); if (benar_(r.sistem)) throw galat_('VALIDATION', 'Peran bawaan tidak bisa dihapus.');
  if (DB.all('Users').some(function (x) { return x.role === p.id; })) throw galat_('VALIDATION', 'Masih ada pengguna dengan peran ini. Pindahkan dulu.');
  DB.update('Peran', p.id, { id: p.id, nama: r.nama + ' (dihapus)', izin: '{}', cakupan: 'diri' }); audit_(u, 'pengaturan', 'hapus-peran', p.id); return { id: p.id };
});

def_('audit.list', { m: 'pengaturan', i: 'l' }, function (u, p) {
  var rows = bacaLog_('Audit', 3000).filter(function (r) {
    if (p.modul && r.modul !== p.modul) return false; if (p.aksi && String(r.aksi).indexOf(p.aksi) < 0) return false;
    if (p.dari && String(r.pada) < p.dari) return false; if (p.sampai && String(r.pada).slice(0, 10) > p.sampai) return false;
    return cocokCari_(p.q, [r.nama, r.aksi, r.target, r.modul]);
  });
  return halaman_(rows, p, 50);
});
def_('audit.login', { m: 'pengaturan', i: 'l' }, function (u, p) { return halaman_(bacaLog_('LoginLog', 2000).filter(function (r) { return cocokCari_(p.q, [r.login, r.status, r.alasan, namaUser_(r.user_id)]); }).map(function (r) { r.nama = namaUser_(r.user_id); return r; }), p, 50); });

def_('sistem.cache', { m: 'pengaturan', i: 'u', tulis: true, kunci: false }, function (u) { bersihkanCache(); return { ok: true, pesan: 'Cache dibersihkan. Data dibaca ulang dari Google Sheets.' }; });
def_('sistem.cadangan', { m: 'pengaturan', i: 'u', tulis: true, kunci: false }, function (u) { var n = cadanganSekarang(); return { nama: n }; });

/* ---------- Migrasi dari spreadsheet lama ---------- */
function bukaSumber_(idOrUrl) {
  var m = String(idOrUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/), id = m ? m[1] : String(idOrUrl || '').trim();
  if (!id) throw galat_('VALIDATION', 'Isi ID atau URL spreadsheet lama.');
  if (id === prop_('SPREADSHEET_ID') || id === prop_('LOG_SPREADSHEET_ID')) throw galat_('VALIDATION', 'Itu spreadsheet aplikasi baru. Masukkan ID spreadsheet LAMA.');
  try { return SpreadsheetApp.openById(id); } catch (e) { throw galat_('VALIDATION', 'Spreadsheet tidak dapat dibuka. Pastikan ID benar dan berada di akun Google yang sama.'); }
}
function bacaSumber_(ss, nama) {
  var sh = ss.getSheetByName(nama); if (!sh) throw galat_('VALIDATION', 'Sheet "' + nama + '" tidak ditemukan.');
  var v = sh.getDataRange().getValues(); if (v.length <= 1) return [];
  var h = v[0].map(String);
  return v.slice(1).map(function (r, i) { var o = { _baris: i + 2 }; h.forEach(function (k, j) { if (k) o[k] = keString_(r[j]); }); return o; }).filter(function (o) { return Object.keys(o).some(function (k) { return k !== '_baris' && o[k] !== ''; }); });
}
def_('migrasi.pindai', { m: 'pengaturan', i: 'u' }, function (u, p) {
  var ss = bukaSumber_(p.sumber);
  return { nama: ss.getName(), sheet: ss.getSheets().map(function (sh) { var lc = sh.getLastColumn(); return { nama: sh.getName(), baris: Math.max(0, sh.getLastRow() - 1), header: lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String).filter(String) : [] }; }) };
});
var MIGRASI_TARGET = {
  anggota: ['nama', 'nia', 'nip', 'email', 'no_wa', 'daerah', 'unit_kerja', 'jabatan', 'bergabung'],
  kas: ['tanggal', 'jenis', 'kategori', 'uraian', 'nominal', 'daerah', 'akun']
};
def_('migrasi.jalankan', { m: 'pengaturan', i: 'u', tulis: true, kunci: false }, function (u, p) {
  var kolom = MIGRASI_TARGET[p.target]; if (!kolom) throw galat_('VALIDATION', 'Target migrasi tidak dikenal.');
  var src = bacaSumber_(bukaSumber_(p.sumber), p.sheet), peta = p.peta || {};
  var rows = src.map(function (r) { var o = { _baris: r._baris }; kolom.forEach(function (k) { if (peta[k]) o[k] = r[peta[k]]; }); if (o.tanggal) o.tanggal = String(o.tanggal).slice(0, 10); if (o.bergabung) o.bergabung = String(o.bergabung).slice(0, 10); return o; });
  if (p.target === 'anggota') {
    if (p.dry) return imporAnggota_(u, rows, true);
    return kunci_(function () { return imporAnggota_(u, rows, false); });
  }
  // kas: pakai validasi & deteksi ganda yang sama dengan impor Excel (maks 500 baris per jalan)
  var mulai = Number(p.mulai) || 0, potong = rows.slice(mulai, mulai + 500);
  if (p.dry) return { akan_diproses: potong.length, total: rows.length, contoh: potong.slice(0, 5) };
  var h = kunci_(function () { return aksiPeta_()['kas.impor'].fn(u, { rows: potong, nama_file: 'migrasi:' + p.sheet }); });
  h.berikutnya = mulai + 500 < rows.length ? mulai + 500 : null; h.total = rows.length; return h;
});

;
/* ===== Anggota.gs ===== */
/* ============================================================================
 * Anggota.gs — Direktori anggota (daftar, tambah/ubah, status, reset sandi,
 *              impor massal idempoten berdasarkan NIA), dan daftar DPU/daerah.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
var STATUS_ANGGOTA = ['Aktif', 'Cuti', 'Nonaktif'];
function barisAnggota_(r) {
  var pr = peran_(r.role);
  return { id: r.id, nama: r.nama, nia: r.nia, nip: r.nip, email: r.email, no_wa: r.no_wa, unit_kerja: r.unit_kerja, daerah_id: r.daerah_id, daerah: namaDaerah_(r.daerah_id),
    role: r.role, role_nama: pr.nama, jabatan: r.jabatan, status: r.status || 'Aktif', terverifikasi: benar_(r.terverifikasi), bergabung: String(r.bergabung || '').slice(0, 10),
    login_terakhir: r.login_terakhir, foto_id: r.foto_id, inisial: inisial_(r.nama), belum_aktivasi: !r.password_hash };
}

def_('anggota.list', { m: 'anggota', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), semua = DB.all('Users').filter(function (r) { return !dz || r.daerah_id === dz; }), bulan = periodeIni_();
  var unit = {}, aktif = 0, verif = 0, baru = 0;
  semua.forEach(function (r) { if (r.status !== 'Nonaktif') { aktif++; if (benar_(r.terverifikasi)) verif++; } if (r.unit_kerja) unit[String(r.unit_kerja).toLowerCase()] = 1; if (String(r.bergabung || r.dibuat_pada).slice(0, 7) === bulan) baru++; });
  var rows = semua.filter(function (r) {
    if (p.status && (r.status || 'Aktif') !== p.status) return false; if (p.role && r.role !== p.role) return false;
    return cocokCari_(p.q, [r.nama, r.nia, r.nip, r.email, r.unit_kerja, r.jabatan]);
  }).sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); }).map(barisAnggota_);
  var h = halaman_(rows, p, 25);
  h.kpi = { aktif: aktif, baru_bulan_ini: baru, daerah: DB.all('Daerah').filter(function (d) { return aktif_(d.aktif); }).length, unit: Object.keys(unit).length, terverifikasi: aktif ? Math.round(verif / aktif * 1000) / 10 : 0 };
  return h;
});

def_('anggota.cari', { diri: true }, function (u, p) {
  if (!['anggota', 'iuran', 'inbox', 'profil', 'surat_org', 'surat_keu', 'kegiatan'].some(function (m) { return boleh_(u, m, m === 'anggota' ? 'l' : 'b') || boleh_(u, m, 'u'); })) throw galat_('FORBIDDEN', 'Tidak ada akses pencarian anggota.');
  var dz = cakupanDaerah_(u, ''), q = teks_(p.q, 60);
  return DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && (!dz || r.daerah_id === dz) && (!p.pengurus || r.role !== 'ANGGOTA') && cocokCari_(q, [r.nama, r.nia, r.nip, r.jabatan]); })
    .slice(0, Number(p.n) || 20).map(function (r) { return { id: r.id, nama: r.nama, nia: r.nia, nip: r.nip, jabatan: r.jabatan, role: r.role, daerah: namaDaerah_(r.daerah_id), inisial: inisial_(r.nama) }; });
});

function validasiAnggota_(p, idSendiri) {
  var er = {};
  if (!teks_(p.nama)) er.nama = 'Nama wajib diisi';
  if (!teks_(p.nia)) er.nia = 'NIA wajib diisi';
  if (p.email && !emailValid_(p.email)) er.email = 'Email tidak valid';
  if (p.no_wa && !hpValid_(p.no_wa)) er.no_wa = 'Format 08…';
  if (p.daerah_id && !DB.get('Daerah', p.daerah_id)) er.daerah_id = 'Daerah tidak dikenal';
  var nia = teks_(p.nia).toLowerCase(), em = teks_(p.email).toLowerCase();
  DB.all('Users').forEach(function (r) { if (r.id === idSendiri) return; if (nia && String(r.nia).toLowerCase() === nia) er.nia = 'NIA sudah dipakai ' + r.nama; if (em && String(r.email).toLowerCase() === em) er.email = 'Email sudah dipakai ' + r.nama; });
  if (Object.keys(er).length) throw galat_('VALIDATION', 'Periksa kembali data anggota.', er);
}

def_('anggota.simpan', { m: 'anggota', i: 'b', tulis: true }, function (u, p) {
  if (p.id) wajib_(u, 'anggota', 'u');
  validasiAnggota_(p, p.id);
  var dz = cakupanDaerah_(u, ''); if (dz && p.daerah_id && p.daerah_id !== dz) throw galat_('FORBIDDEN', 'Anda hanya dapat mengelola anggota di daerah Anda.');
  var data = { nama: teks_(p.nama, 120), nia: teks_(p.nia, 40), nip: teks_(p.nip, 40), email: teks_(p.email, 120).toLowerCase(), no_wa: hp08_(p.no_wa), daerah_id: dz || teks_(p.daerah_id),
    unit_kerja: teks_(p.unit_kerja, 100), jabatan: teks_(p.jabatan, 100) || 'Anggota Biasa', status: STATUS_ANGGOTA.indexOf(p.status) >= 0 ? p.status : 'Aktif', terverifikasi: p.terverifikasi ? 'TRUE' : '', bergabung: teks_(p.bergabung, 10), diubah_pada: sekarang_() };
  var lama = p.id ? DB.get('Users', p.id) : null; if (p.id && !lama) throw galat_('NOT_FOUND', 'Anggota tidak ditemukan.');
  var role = lama ? lama.role : 'ANGGOTA';
  if (p.role && p.role !== role) { if (!boleh_(u, 'pengaturan', 'u')) throw galat_('FORBIDDEN', 'Mengubah kedudukan/peran memerlukan izin Pengaturan.'); if (!semuaPeran_().some(function (r) { return r.id === p.role; })) throw galat_('VALIDATION', 'Peran tidak dikenal.'); role = p.role; }
  data.role = role;
  aturKedudukan_(data, p.id);
  if (lama) {
    DB.update('Users', p.id, data);
    if (lama.role !== role || (data.status === 'Nonaktif' && lama.status !== 'Nonaktif')) cabutSesi_(p.id);
    audit_(u, 'anggota', 'ubah', p.id, barisAnggota_(lama), data); return { id: p.id };
  }
  data.id = idBaru_('USR'); data.password_hash = ''; data.salt = ''; data.wajib_ganti = 'TRUE'; data.gagal_login = 0; data.dibuat_pada = sekarang_(); data.bergabung = data.bergabung || hariIni_();
  DB.insert('Users', [data]); audit_(u, 'anggota', 'tambah', data.id, null, data);
  return { id: data.id, info: 'Akun dibuat. Anggota masuk dengan NIA dan SANDI AWAL, lalu wajib membuat sandi baru.' };
});

/** Kedudukan terstruktur: jabatan dibentuk otomatis dan satu kedudukan hanya untuk satu orang (per DPU untuk tingkat DPU). */
function aturKedudukan_(data, idSendiri) {
  var kd = kedudukan_(data.role);
  if (kd && kd.tingkat === 'DPU' && (!data.daerah_id || data.daerah_id === 'DPW')) throw galat_('VALIDATION', 'Pilih DPU asal untuk kedudukan ini.', { daerah_id: 'Wajib untuk pengurus DPU' });
  var baku = jabatanKedudukan_(data.role, data.daerah_id);
  if (baku) data.jabatan = baku;
  else if (!data.jabatan || data.jabatan === 'Anggota Biasa' && data.role !== 'ANGGOTA') data.jabatan = kd && kd.tingkat === 'DPU' ? 'Pengurus ' + namaDaerah_(data.daerah_id) : data.role === 'SUPERADMIN' ? 'Admin Sistem' : 'Anggota Biasa';
  if (kd && kd.unik && data.status !== 'Nonaktif') {
    var bentrok = DB.all('Users').filter(function (x) { return x.id !== idSendiri && x.role === data.role && x.status !== 'Nonaktif' && (kd.tingkat !== 'DPU' || x.daerah_id === data.daerah_id); })[0];
    if (bentrok) throw galat_('VALIDATION', 'Kedudukan ' + baku + ' sudah dipegang oleh ' + bentrok.nama + '. Ubah dulu kedudukan ' + bentrok.nama + ' agar tidak ganda.', { role: 'Sudah dipegang ' + bentrok.nama });
  }
}
/** Pemegang kedudukan terstruktur saat ini: { 'KETUA': {...}, 'KETUA_DPU|UP3S': {...} } untuk petunjuk di formulir. */
def_('anggota.kedudukan', { m: 'anggota', i: 'l' }, function () {
  var out = {};
  DB.all('Users').forEach(function (x) { var kd = kedudukan_(x.role); if (!kd || !kd.unik || x.status === 'Nonaktif') return; out[kd.tingkat === 'DPU' ? x.role + '|' + x.daerah_id : x.role] = { id: x.id, nama: x.nama }; });
  return out;
});

def_('anggota.resetSandi', { m: 'anggota', i: 'u', tulis: true }, function (u, p) {
  var r = DB.get('Users', p.id); if (!r) throw galat_('NOT_FOUND', 'Anggota tidak ditemukan.');
  if (r.role === 'SUPERADMIN' && u.role !== 'SUPERADMIN') throw galat_('FORBIDDEN', 'Hanya Superadmin yang dapat mereset sandi Superadmin.');
  var sandi = sandiAcak_(10), salt = Utilities.getUuid();
  DB.update('Users', p.id, { password_hash: hashPass_(sandi, salt), salt: salt, wajib_ganti: 'TRUE', gagal_login: 0, terkunci_sampai: '' });
  cabutSesi_(p.id); audit_(u, 'anggota', 'reset-sandi', p.id);
  return { sandi: sandi, pesan: 'Berikan sandi sementara ini kepada ' + r.nama + '. Sandi hanya tampil sekali dan wajib diganti saat masuk.' };
});

/* Impor massal idempoten: kunci = NIA. Anggota yang sudah ada hanya diperbarui pada kolom aman. */
def_('anggota.impor', { m: 'anggota', i: 'b', tulis: true }, function (u, p) { return imporAnggota_(u, p.rows || [], !!p.dry); });
function imporAnggota_(u, rows, dry) {
  rows = rows.slice(0, 2000);
  var dae = {}; DB.all('Daerah').forEach(function (d) { [d.id, d.kode, d.nama].forEach(function (k) { dae[String(k).toLowerCase().trim()] = d.id; }); });
  var perNia = {}, perEmail = {}; DB.all('Users').forEach(function (r) { perNia[String(r.nia).toLowerCase()] = r; if (r.email) perEmail[String(r.email).toLowerCase()] = r; });
  var hasil = { baru: 0, diperbarui: 0, lewati: 0, gagal: [] }, baru = [], now = sekarang_(), dz = cakupanDaerah_(u, ''), seen = {};
  rows.forEach(function (x, i) {
    var no = Number(x._baris) || i + 2, nia = teks_(x.nia, 40), nama = teks_(x.nama, 120), em = teks_(x.email, 120).toLowerCase();
    if (!nia || !nama) { hasil.gagal.push({ baris: no, alasan: 'NIA dan nama wajib' }); return; }
    if (seen[nia.toLowerCase()]) { hasil.lewati++; return; } seen[nia.toLowerCase()] = 1;
    var d = x.daerah ? dae[String(x.daerah).toLowerCase().trim()] : ''; if (x.daerah && !d) { hasil.gagal.push({ baris: no, alasan: 'Daerah "' + x.daerah + '" tidak dikenal' }); return; }
    if (dz && d !== dz) { hasil.gagal.push({ baris: no, alasan: 'Di luar daerah Anda' }); return; }
    if (em && !emailValid_(em)) { hasil.gagal.push({ baris: no, alasan: 'Email tidak valid' }); return; }
    var lama = perNia[nia.toLowerCase()];
    if (em && perEmail[em] && (!lama || perEmail[em].id !== lama.id)) { hasil.gagal.push({ baris: no, alasan: 'Email sudah dipakai anggota lain' }); return; }
    var data = { nama: nama, nip: teks_(x.nip, 40), email: em, no_wa: hp08_(x.no_wa), daerah_id: d || '', unit_kerja: teks_(x.unit_kerja, 100), jabatan: teks_(x.jabatan, 100) };
    if (lama) {
      var patch = {}; Object.keys(data).forEach(function (k) { if (data[k] !== '' && String(lama[k]) !== String(data[k])) patch[k] = data[k]; });
      if (Object.keys(patch).length) { hasil.diperbarui++; if (!dry) { patch.diubah_pada = now; DB.update('Users', lama.id, patch); } } else hasil.lewati++;
      return;
    }
    data.id = idBaru_('USR'); data.nia = nia; data.role = 'ANGGOTA'; data.status = 'Aktif'; data.jabatan = data.jabatan || 'Anggota Biasa'; data.bergabung = teks_(x.bergabung, 10) || hariIni_();
    data.password_hash = ''; data.salt = ''; data.wajib_ganti = 'TRUE'; data.gagal_login = 0; data.dibuat_pada = now; baru.push(data); hasil.baru++;
  });
  if (!dry && baru.length) DB.insert('Users', baru);
  if (!dry) audit_(u, 'anggota', 'impor', rows.length + ' baris', null, { baru: hasil.baru, diperbarui: hasil.diperbarui, gagal: hasil.gagal.length });
  hasil.gagal = hasil.gagal.slice(0, 100); hasil.dry = dry; return hasil;
}

def_('daerah.list', { m: 'anggota', i: 'l' }, function () {
  var hit = {}, unit = {}, peng = {};
  DB.all('Users').forEach(function (r) { if (r.status === 'Nonaktif') return; hit[r.daerah_id] = (hit[r.daerah_id] || 0) + 1; if (r.unit_kerja) (unit[r.daerah_id] = unit[r.daerah_id] || {})[String(r.unit_kerja).toLowerCase()] = 1; });
  DB.all('Pengurus').forEach(function (p) { if (aktif_(p.aktif) && /ketua/i.test(p.jabatan) && p.daerah_id) peng[p.daerah_id] = p.nama; });
  return DB.all('Daerah').sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); }).map(function (d) {
    return { id: d.id, kode: d.kode, nama: d.nama, keterangan: d.keterangan, aktif: aktif_(d.aktif), anggota: hit[d.id] || 0, unit: Object.keys(unit[d.id] || {}).length, ketua: peng[d.id] || '', urutan: Number(d.urutan) || 99 };
  });
});
def_('daerah.simpan', { m: 'anggota', i: 'u', tulis: true }, function (u, p) {
  if (!teks_(p.nama)) throw galat_('VALIDATION', 'Nama daerah wajib diisi.', { nama: 'Wajib' });
  var data = { kode: teks_(p.kode, 20).toUpperCase() || teks_(p.nama, 6).toUpperCase(), nama: teks_(p.nama, 100).toUpperCase(), keterangan: teks_(p.keterangan, 200), aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
  if (p.id && DB.get('Daerah', p.id)) DB.update('Daerah', p.id, data);
  else { data.id = data.kode.replace(/[^A-Z0-9]/g, '') || idBaru_('DPU'); if (DB.get('Daerah', data.id)) throw galat_('VALIDATION', 'Kode daerah sudah dipakai.', { kode: 'Sudah dipakai' }); data.urutan = DB.all('Daerah').length + 1; DB.insert('Daerah', [data]); }
  audit_(u, 'anggota', 'daerah', data.id || p.id, null, data); return data;
});

;
/* ===== Auth.gs ===== */
/* ============================================================================
 * Auth.gs — Masuk (NIA/email + sandi), aktivasi sandi pertama, boot satu
 *           panggilan, ganti sandi, keluar dari semua perangkat, riwayat masuk,
 *           akses darurat (Script Properties), dan profil akun sendiri.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
var USER_DARURAT = { id: 'darurat', role: 'SUPERADMIN', nama: 'Akses Darurat', daerah_id: '' };

function userPublik_(r) {
  if (!r) return null;
  var d = DB.get('Daerah', r.daerah_id) || {}, pr = peran_(r.role);
  return { id: r.id, nia: r.nia, nip: r.nip, nama: r.nama, email: r.email, no_wa: r.no_wa, role: r.role, role_nama: pr.nama, cakupan: pr.cakupan,
    daerah_id: r.daerah_id, daerah_nama: d.nama || 'DPW', unit_kerja: r.unit_kerja, jabatan: r.jabatan, status: r.status,
    terverifikasi: benar_(r.terverifikasi), bergabung: r.bergabung, foto_id: r.foto_id, inisial: inisial_(r.nama), login_terakhir: r.login_terakhir };
}
function cariLogin_(login) {
  login = String(login || '').trim().toLowerCase(); if (!login) return null;
  var rows = DB.all('Users');
  for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (String(r.nia).toLowerCase() === login || String(r.email).toLowerCase() === login || String(r.nip).toLowerCase() === login) return r; }
  return null;
}
function cocokSandi_(r, sandi) {
  if (!r.password_hash) {
    var h = prop_('SANDI_AWAL_HASH'), s = prop_('SANDI_AWAL_SALT');
    return !!h && samaAman_(hashPass_(sandi, s), h);
  }
  return samaAman_(hashPass_(sandi, r.salt), r.password_hash);
}
function catatLogin_(uid, login, status, alasan) {
  logTambah_('LoginLog', [{ pada: sekarang_(), user_id: uid || '-', login: teks_(login, 80), status: status, alasan: alasan || '', perangkat: teks_((_REQ && _REQ.payload && _REQ.payload._dev) || '', 120) }]);
}
function validasiSandiBaru_(s) {
  s = String(s || '');
  if (s.length < 8) throw galat_('VALIDATION', 'Sandi baru minimal 8 karakter.', { baru: 'Minimal 8 karakter' });
  if (!/\d/.test(s) || !/[A-Za-z]/.test(s)) throw galat_('VALIDATION', 'Sandi baru harus memuat huruf dan angka.', { baru: 'Gunakan huruf dan angka' });
}
function hasilMasuk_(u, r) { return { token: buatToken_(u), me: r ? userPublik_(r) : { id: u.id, nama: u.nama, role: u.role, role_nama: 'Superadmin', cakupan: 'semua', inisial: 'AD', daerah_nama: 'DPW', darurat: true } }; }

/* ---------- Akses darurat ---------- */
function masukDarurat_(sandi) {
  var kunciSampai = Number(prop_('DARURAT_KUNCI_SAMPAI', '0'));
  if (kunciSampai > Date.now()) throw galat_('LOCKED', 'Akses darurat terkunci sementara. Coba lagi dalam ' + Math.ceil((kunciSampai - Date.now()) / 60000) + ' menit.');
  var ok = prop_('EMERGENCY_PASS_HASH') && samaAman_(hashPass_(sandi, prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'));
  if (!ok) {
    var gagal = Number(prop_('DARURAT_GAGAL', '0')) + 1;
    if (gagal >= 5) { setProp_('DARURAT_KUNCI_SAMPAI', Date.now() + 15 * 60000); setProp_('DARURAT_GAGAL', 0); } else setProp_('DARURAT_GAGAL', gagal);
    catatLogin_('darurat', 'darurat', 'Ditolak', 'Sandi salah');
    throw galat_('AUTH_FAILED', 'Nama pengguna atau sandi salah.');
  }
  setProp_('DARURAT_GAGAL', 0);
  catatLogin_('darurat', 'darurat', 'Berhasil', '');
  audit_(USER_DARURAT, 'auth', 'masuk-darurat', 'darurat');
  return hasilMasuk_(USER_DARURAT, null);
}

function lewatKunci_(fn) {   // galat yang tetap menyimpan catatan (percobaan gagal, kunci akun)
  var h = kunci_(function () { try { return { data: fn() }; } catch (e) { if (e.code === 'AUTH_FAILED' || e.code === 'LOCKED') return { err: e }; throw e; } });
  if (h.err) throw h.err; return h.data;
}
def_('auth.login', { publik: true, tulis: true, kunci: false }, function (u, p) {
  var login = teks_(p.login, 120), sandi = String(p.sandi || '');
  if (!login || !sandi) throw galat_('VALIDATION', 'Isi NIA/email dan kata sandi.');
  return lewatKunci_(function () { return masuk_(login, sandi); });
});
function masuk_(login, sandi) {
  if (login.toLowerCase() === prop_('EMERGENCY_USER', 'darurat')) return masukDarurat_(sandi);
  var r = cariLogin_(login);
  if (!r) { catatLogin_('-', login, 'Ditolak', 'Akun tidak ditemukan'); throw galat_('AUTH_FAILED', 'NIA/email atau sandi salah.'); }
  if (r.status === 'Nonaktif') { catatLogin_(r.id, login, 'Ditolak', 'Akun nonaktif'); throw galat_('AUTH_FAILED', 'Akun Anda nonaktif. Hubungi Superadmin.'); }
  var kunciSampai = r.terkunci_sampai ? new Date(String(r.terkunci_sampai).replace(' ', 'T')).getTime() : 0;
  if (kunciSampai > Date.now()) throw galat_('LOCKED', 'Akun terkunci 15 menit karena terlalu banyak percobaan gagal.');
  if (!cocokSandi_(r, sandi)) {
    var g = (Number(r.gagal_login) || 0) + 1, patch = { gagal_login: g };
    if (g >= 5) { patch.terkunci_sampai = Utilities.formatDate(new Date(Date.now() + 15 * 60000), tz_(), 'yyyy-MM-dd HH:mm:ss'); patch.gagal_login = 0; }
    DB.update('Users', r.id, patch);
    catatLogin_(r.id, login, 'Ditolak', 'Sandi salah');
    throw galat_('AUTH_FAILED', g >= 5 ? 'Akun terkunci 15 menit karena 5 kali gagal.' : 'NIA/email atau sandi salah. Sisa ' + (5 - g) + ' percobaan.');
  }
  if (benar_(r.wajib_ganti) || !r.password_hash) {
    if (Number(r.gagal_login)) DB.update('Users', r.id, { gagal_login: 0 });
    return { wajib_ganti: true, nama: r.nama };
  }
  DB.update('Users', r.id, { gagal_login: 0, terkunci_sampai: '', login_terakhir: sekarang_() });
  catatLogin_(r.id, login, 'Berhasil', '');
  return hasilMasuk_({ id: r.id, role: r.role, nama: r.nama, daerah_id: r.daerah_id }, r);
}

def_('auth.aktivasi', { publik: true, tulis: true, kunci: false }, function (u, p) { return lewatKunci_(function () { return aktivasi_(p); }); });
function aktivasi_(p) {
  var r = cariLogin_(p.login);
  if (!r || r.status === 'Nonaktif' || !cocokSandi_(r, String(p.sandi_lama || ''))) { catatLogin_(r ? r.id : '-', teks_(p.login, 80), 'Ditolak', 'Aktivasi gagal'); throw galat_('AUTH_FAILED', 'NIA/email atau sandi awal salah.'); }
  validasiSandiBaru_(p.sandi_baru);
  if (String(p.sandi_baru) === String(p.sandi_lama)) throw galat_('VALIDATION', 'Sandi baru harus berbeda dari sandi awal.', { baru: 'Harus berbeda' });
  var salt = Utilities.getUuid();
  DB.update('Users', r.id, { password_hash: hashPass_(p.sandi_baru, salt), salt: salt, wajib_ganti: '', gagal_login: 0, terkunci_sampai: '', login_terakhir: sekarang_() });
  catatLogin_(r.id, teks_(p.login, 80), 'Berhasil', 'Aktivasi sandi');
  audit_({ id: r.id, nama: r.nama, role: r.role }, 'auth', 'aktivasi-sandi', r.id);
  return hasilMasuk_({ id: r.id, role: r.role, nama: r.nama, daerah_id: r.daerah_id }, r);
}

def_('auth.boot', { diri: true }, function (u) {
  var r = u.id === 'darurat' ? null : DB.get('Users', u.id);
  if (u.id !== 'darurat' && (!r || r.status === 'Nonaktif')) throw galat_('AUTH_REQUIRED', 'Akun tidak aktif. Silakan masuk kembali.');
  var me = r ? userPublik_(r) : hasilMasuk_(USER_DARURAT, null).me;
  var izin = {}; MODUL.forEach(function (m) { izin[m.id] = u.role === 'SUPERADMIN' ? 'lbuh' : ((peran_(u.role).izin || {})[m.id] || ''); });
  var branding = {}; SETELAN_PUBLIK.forEach(function (k) { branding[k] = setelan_(k); });
  var badge = { inbox: DB.where('Pesan', function (m) { return m.user_id === u.id && !m.dibaca && !m.diarsip; }).length };
  if (izin.iuran.indexOf('l') >= 0) { var dz = cakupanDaerah_(u, ''); badge.validasi = DB.where('Bukti', function (b) { return b.status === 'Menunggu' && (!dz || b.daerah_id === dz); }).length; }
  var suratH = []; if (izin.surat_org.indexOf('h') >= 0) suratH.push('organisasi'); if (izin.surat_keu.indexOf('h') >= 0) suratH.push('keuangan');
  if (suratH.length) badge.surat = DB.where('Surat', function (s) { return s.arah === 'keluar' && (s.status === 'Diajukan' || s.status === 'Ditinjau') && suratH.indexOf(s.jalur) >= 0; }).length;
  badge.tugas = DB.where('Tugas', function (t) { return t.user_id === u.id && !benar_(t.beres) && String(t.tanggal) <= hariIni_(); }).length;
  return {
    me: me, izin: izin, branding: branding,
    modul: MODUL.map(function (m) { return { id: m.id, nama: m.nama }; }),
    daerah: DB.all('Daerah').filter(function (d) { return aktif_(d.aktif); }).sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); }).map(function (d) { return { id: d.id, kode: d.kode, nama: d.nama }; }),
    akun_kas: DB.all('AkunKas').filter(function (a) { return aktif_(a.aktif); }).map(function (a) { return { id: a.id, nama: a.nama }; }),
    kategori_kas: DB.all('KasKategori').filter(function (k) { return aktif_(k.aktif); }).map(function (k) { return { id: k.id, nama: k.nama, jenis: k.jenis }; }),
    jenis_iuran: DB.all('JenisIuran').filter(function (j) { return aktif_(j.aktif); }).map(function (j) { return { id: j.id, nama: j.nama, tipe: j.tipe, nominal: Number(j.nominal) || 0, akun_id: j.akun_id }; }),
    peran: semuaPeran_().filter(function (p) { return !/\(dihapus\)$/.test(p.nama); }).map(function (p) { return { id: p.id, nama: p.nama }; }),
    kedudukan: KEDUDUKAN,
    badge: badge, server: { sekarang: sekarang_(), versi: APP_VERSION }
  };
});

def_('auth.gantiSandi', { diri: true, tulis: true }, function (u, p) {
  validasiSandiBaru_(p.baru);
  if (u.id === 'darurat') {
    if (!samaAman_(hashPass_(String(p.lama || ''), prop_('EMERGENCY_SALT')), prop_('EMERGENCY_PASS_HASH'))) throw galat_('VALIDATION', 'Sandi saat ini salah.', { lama: 'Sandi salah' });
    var s0 = Utilities.getUuid(); setProp_('EMERGENCY_SALT', s0); setProp_('EMERGENCY_PASS_HASH', hashPass_(p.baru, s0));
  } else {
    var r = DB.get('Users', u.id);
    if (!r || !cocokSandi_(r, String(p.lama || ''))) throw galat_('VALIDATION', 'Sandi saat ini salah.', { lama: 'Sandi salah' });
    var salt = Utilities.getUuid(); DB.update('Users', u.id, { password_hash: hashPass_(p.baru, salt), salt: salt, wajib_ganti: '', diubah_pada: sekarang_() });
  }
  cabutSesi_(u.id); Utilities.sleep(5);
  audit_(u, 'auth', 'ganti-sandi', u.id);
  return { token: buatToken_(u), pesan: 'Kata sandi diperbarui. Perangkat lain otomatis keluar.' };
});

def_('auth.keluarSemua', { diri: true, tulis: true }, function (u) {
  cabutSesi_(u.id); Utilities.sleep(5);
  audit_(u, 'auth', 'keluar-semua-perangkat', u.id);
  return { token: buatToken_(u) };
});

def_('auth.riwayat', { diri: true }, function (u) {
  return bacaLog_('LoginLog', 400).filter(function (r) { return r.user_id === u.id; }).slice(0, 15);
});

def_('akun.simpan', { diri: true, tulis: true, kunci: false }, function (u, p) {
  if (u.id === 'darurat') throw galat_('VALIDATION', 'Akses darurat tidak memiliki profil. Buat akun Superadmin di menu Anggota.');
  var foto = p.foto && p.foto.data ? simpanBerkas_(p.foto, 'FOLDER_PROFIL', ['Foto Anggota'], true) : null;
  return kunci_(function () {
    var patch = { diubah_pada: sekarang_() };
    if (p.no_wa !== undefined) { if (p.no_wa && !hpValid_(p.no_wa)) throw galat_('VALIDATION', 'Nomor WhatsApp tidak valid.', { no_wa: 'Format 08…' }); patch.no_wa = hp08_(p.no_wa); }
    if (p.email !== undefined) { if (p.email && !emailValid_(p.email)) throw galat_('VALIDATION', 'Email tidak valid.', { email: 'Email tidak valid' }); patch.email = teks_(p.email, 120).toLowerCase(); }
    if (foto) patch.foto_id = foto.id;
    var r = DB.update('Users', u.id, patch);
    audit_(u, 'akun', 'ubah-profil', u.id, null, { no_wa: patch.no_wa, email: patch.email, foto: !!foto });
    return userPublik_(r);
  });
});

;
/* ===== Config.gs ===== */
/* ============================================================================
 * Config.gs — Struktur tabel, modul & izin peran, kejadian notifikasi,
 *             pengaturan bawaan, dan data awal SIM-ORG DPW.
 * ==========================================================================*/
var APP_VERSION = '1.2.0';
var APP_JUDUL = 'Sistem Informasi Manajemen Organisasi Serikat Pekerja PT PLN (Persero) Indonesia Dewan Pimpinan Wilayah Bali';
var APP_NAMA = 'SIM-ORG DPW';

/* Tabel database. db: 'DB' (spreadsheet utama) atau 'LOG' (log). teks: kolom berformat teks (@). */
var TABEL = {
  Users:        { db: 'DB', kolom: ['id','nia','nip','nama','email','no_wa','role','daerah_id','unit_kerja','jabatan','status','terverifikasi','bergabung','password_hash','salt','wajib_ganti','gagal_login','terkunci_sampai','foto_id','dibuat_pada','diubah_pada','login_terakhir'], teks: ['nia','nip','no_wa'] },
  Daerah:       { db: 'DB', kolom: ['id','kode','nama','keterangan','urutan','aktif'] },
  Peran:        { db: 'DB', kolom: ['id','nama','keterangan','cakupan','izin','sistem','urutan'] },
  Pengaturan:   { db: 'DB', kolom: ['id','nilai','keterangan'] },
  AkunKas:      { db: 'DB', kolom: ['id','nama','keterangan','urutan','aktif'] },
  KasKategori:  { db: 'DB', kolom: ['id','nama','jenis','aktif'] },
  Kas:          { db: 'DB', kolom: ['id','tanggal','jenis','akun_id','kategori_id','uraian','nominal','daerah_id','sumber','ref_id','bukti_id','dibuat_oleh','dibuat_pada','diubah_oleh','diubah_pada','dihapus','dihapus_oleh','dihapus_pada','alasan_hapus'] },
  KasPeriode:   { db: 'DB', kolom: ['id','saldo_bank','saldo_sistem','selisih','status','catatan','oleh','pada'], teks: ['id'] },
  ImporLog:     { db: 'DB', kolom: ['id','jenis','nama_file','total','berhasil','gagal','catatan','oleh','pada'] },
  JenisIuran:   { db: 'DB', kolom: ['id','nama','tipe','nominal','akun_id','kategori_id','keterangan','aktif'] },
  Tagihan:      { db: 'DB', kolom: ['id','user_id','daerah_id','jenis_id','tipe','periode','kode','nama','jumlah_asal','potongan','jumlah','alasan_potongan','status','terbit_pada','jatuh_tempo','lunas_pada','bukti_id','oleh','keterangan'], teks: ['periode','kode'] },
  Bukti:        { db: 'DB', kolom: ['id','user_id','daerah_id','tagihan_ids','total','metode','file_id','file_hash','ocr_nominal','ocr_tanggal','ocr_pengirim','ocr_bank_tujuan','ocr_rekening','ocr_ref','ocr_yakin','ocr_penyedia','ocr_mentah','hasil','alasan','status','catatan','divalidasi_oleh','divalidasi_pada','no_kwitansi','diunggah_pada'], teks: ['ocr_ref','ocr_rekening'] },
  ReminderLog:  { db: 'DB', kolom: ['id','kunci','tagihan_id','user_id','jenis','pada'] },
  Surat:        { db: 'DB', kolom: ['id','arah','jalur','jenis','sifat','nomor','perihal','tujuan','tembusan','tanggal','isi','lampiran','status','pembuat','ttd2','disetujui_oleh','disetujui_pada','qr','pdf_id','asal','file_id','disposisi_ke','disposisi_catatan','catatan_revisi','daerah_id','dibuat_pada','diubah_pada'] },
  SuratRiwayat: { db: 'DB', kolom: ['id','surat_id','aksi','oleh','nama','pada','catatan'] },
  Kegiatan:     { db: 'DB', kolom: ['id','judul','tanggal','jam_mulai','jam_selesai','lokasi','tingkat','daerah_id','pic','ringkasan','pendaftaran','folder_id','sampul_id','video','dibuat_oleh','dibuat_pada'], teks: ['jam_mulai','jam_selesai'] },
  KegiatanMedia:{ db: 'DB', kolom: ['id','kegiatan_id','tipe','file_id','tautan','keterangan','oleh','pada'] },
  Hadir:        { db: 'DB', kolom: ['id','kegiatan_id','user_id','status','pada','oleh'] },
  Dokumen:      { db: 'DB', kolom: ['id','kategori','judul','nomor','tahun','terbit','versi','status','induk_id','file_id','format','ukuran','deskripsi','unduh','oleh','pada'] },
  Pengurus:     { db: 'DB', kolom: ['id','user_id','nama','nip','jabatan','bidang','atasan_id','urutan','daerah_id','mulai','selesai','foto_id','kontak','inti','aktif'], teks: ['nip','mulai','selesai'] },
  Pesan:        { db: 'DB', kolom: ['id','user_id','dari_id','dari_nama','kategori','penting','judul','isi','modul','ref_id','lampiran','dibaca','diarsip','pada'] },
  Tugas:        { db: 'DB', kolom: ['id','user_id','tanggal','mulai','selesai','teks','warna','sumber','ref','beres','beres_pada'], teks: ['mulai','selesai'] },
  Catatan:      { db: 'DB', kolom: ['id','user_id','isi','pada'] },
  AntrianNotif: { db: 'DB', kolom: ['id','kanal','tujuan','nama','subjek','pesan','event','ref_id','blast_id','status','percobaan','respon','dibuat','dikirim'], teks: ['tujuan'] },
  BlastWA:      { db: 'DB', kolom: ['id','judul','pesan','sasaran','total','terkirim','gagal','batch','jeda','status','oleh','pada','selesai'] },
  Kontak:       { db: 'DB', kolom: ['id','nama','email','no_wa','segmen','sumber','ref_id','daerah_id','tag','status_wa','cek_wa_pada','opt_out','catatan','jumlah_pesan','terakhir','dibuat','diubah'], teks: ['no_wa'] },
  Interaksi:    { db: 'DB', kolom: ['id','kontak_id','kanal','arah','ringkasan','ref_id','oleh','pada'] },
  Audit:        { db: 'LOG', log: true, kolom: ['pada','user_id','nama','role','modul','aksi','target','sebelum','sesudah','perangkat'] },
  LoginLog:     { db: 'LOG', log: true, kolom: ['pada','user_id','login','status','alasan','perangkat'] }
};

/* Modul sistem (baris matriks izin). Aksi: l=lihat, b=buat, u=ubah, h=hapus/validasi/setujui. */
var MODUL = [
  { id: 'dashboard',  nama: 'Dashboard & Laporan',      ket: 'Ringkasan eksekutif, statistik organisasi, dan ekspor laporan.' },
  { id: 'inbox',      nama: 'Kotak Masuk & Disposisi',  ket: 'Pesan internal, surat masuk, dan penerusan disposisi.' },
  { id: 'kegiatan',   nama: 'Kegiatan Organisasi',      ket: 'Agenda rapat, musyawarah, absensi, dan dokumentasi.' },
  { id: 'kas',        nama: 'Buku Kas & Keuangan',      ket: 'Pencatatan kas masuk, pengeluaran, impor Excel, tutup buku.' },
  { id: 'iuran',      nama: 'Iuran & Validasi',         ket: 'Tagihan iuran, validasi bukti bayar (OCR AI), tunggakan.' },
  { id: 'surat_org',  nama: 'Surat Organisasi',         ket: 'Jalur Ketua–Sekretaris: draf, penomoran, persetujuan.' },
  { id: 'surat_keu',  nama: 'Surat Keuangan',           ket: 'Jalur Ketua–Bendahara: draf, penomoran, persetujuan.' },
  { id: 'dokumen',    nama: 'Dokumen Resmi',            ket: 'Arsip SK, AD/ART, PKB, peraturan, dan notulen.' },
  { id: 'anggota',    nama: 'Anggota & Daerah',         ket: 'Basis data anggota, mutasi unit, dan daftar DPU.' },
  { id: 'profil',     nama: 'Profil & Struktur',        ket: 'Profil DPW dan susunan kepengurusan.' },
  { id: 'crm',        nama: 'Notifikasi & CRM',         ket: 'Kontak, blast WhatsApp, dan antrean notifikasi.' },
  { id: 'pengaturan', nama: 'Pengaturan Sistem',        ket: 'Konfigurasi umum, peran, keamanan, log audit, cadangan.' }
];

function izinDari_(o) { var r = {}; MODUL.forEach(function (m) { r[m.id] = o[m.id] || ''; }); return r; }
var PERAN_AWAL = [
  { id: 'SUPERADMIN', nama: 'Superadmin', ket: 'Pengelola teknis, akses penuh', cakupan: 'semua', urutan: 1,
    izin: izinDari_({ dashboard: 'lbuh', inbox: 'lbuh', kegiatan: 'lbuh', kas: 'lbuh', iuran: 'lbuh', surat_org: 'lbuh', surat_keu: 'lbuh', dokumen: 'lbuh', anggota: 'lbuh', profil: 'lbuh', crm: 'lbuh', pengaturan: 'lbuh' }) },
  { id: 'KETUA', nama: 'Ketua DPW', ket: 'Pimpinan, penyetuju surat', cakupan: 'semua', urutan: 2,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbuh', kegiatan: 'l', kas: 'l', iuran: 'l', surat_org: 'lbuh', surat_keu: 'lbuh', dokumen: 'lbuh', anggota: 'l', profil: 'l', crm: 'l' }) },
  { id: 'SEKRETARIS', nama: 'Sekretaris DPW', ket: 'Administrasi & surat organisasi', cakupan: 'semua', urutan: 3,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbu', kegiatan: 'lbuh', surat_org: 'lbu', dokumen: 'lbuh', anggota: 'l', profil: 'lu', crm: 'lb' }) },
  { id: 'BENDAHARA', nama: 'Bendahara DPW', ket: 'Kas, iuran, surat keuangan', cakupan: 'semua', urutan: 4,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbu', kegiatan: 'l', kas: 'lbuh', iuran: 'lbuh', surat_keu: 'lbu', dokumen: 'l', anggota: 'l', profil: 'l', crm: 'lb' }) },
  { id: 'KETUA_DPU', nama: 'Ketua DPU', ket: 'Pimpinan DPU, data sebatas daerahnya', cakupan: 'daerah', urutan: 4.1,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbu', kegiatan: 'lbu', kas: 'l', iuran: 'l', dokumen: 'l', anggota: 'l', profil: 'l' }) },
  { id: 'SEKRETARIS_DPU', nama: 'Sekretaris DPU', ket: 'Administrasi DPU: anggota & kegiatan daerahnya', cakupan: 'daerah', urutan: 4.2,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbu', kegiatan: 'lbuh', dokumen: 'l', anggota: 'lbu', profil: 'l' }) },
  { id: 'BENDAHARA_DPU', nama: 'Bendahara DPU', ket: 'Iuran & validasi bukti bayar di daerahnya', cakupan: 'daerah', urutan: 4.3,
    izin: izinDari_({ dashboard: 'l', inbox: 'lbu', kegiatan: 'l', kas: 'l', iuran: 'lbh', dokumen: 'l', anggota: 'l', profil: 'l' }) },
  { id: 'PENGURUS', nama: 'Pengurus DPU', ket: 'Pengurus unit lainnya, data sebatas daerahnya', cakupan: 'daerah', urutan: 5,
    izin: izinDari_({ dashboard: 'l', inbox: 'lb', kegiatan: 'lb', iuran: 'l', dokumen: 'l', anggota: 'l', profil: 'l' }) },
  { id: 'ANGGOTA', nama: 'Anggota Biasa', ket: 'Iuran sendiri, dokumen & kegiatan', cakupan: 'diri', urutan: 6,
    izin: izinDari_({ inbox: 'l', kegiatan: 'l', dokumen: 'l', profil: 'l' }) }
];

/* Kedudukan organisasi → peran aplikasi + jabatan otomatis.
 * tingkat DPW/DPU: jabatan dibentuk otomatis; unik: satu orang per kedudukan (per DPU untuk tingkat DPU);
 * bebas: jabatan boleh ditulis sendiri. */
var KEDUDUKAN = [
  { role: 'KETUA', label: 'Ketua DPW', tingkat: 'DPW', unik: true },
  { role: 'SEKRETARIS', label: 'Sekretaris DPW', tingkat: 'DPW', unik: true },
  { role: 'BENDAHARA', label: 'Bendahara DPW', tingkat: 'DPW', unik: true },
  { role: 'KETUA_DPU', label: 'Ketua', tingkat: 'DPU', unik: true },
  { role: 'SEKRETARIS_DPU', label: 'Sekretaris', tingkat: 'DPU', unik: true },
  { role: 'BENDAHARA_DPU', label: 'Bendahara', tingkat: 'DPU', unik: true },
  { role: 'PENGURUS', label: 'Pengurus', tingkat: 'DPU', bebas: true },
  { role: 'ANGGOTA', label: 'Anggota Biasa', tingkat: 'ANGGOTA' },
  { role: 'SUPERADMIN', label: 'Superadmin', tingkat: 'SISTEM', bebas: true }
];

var DAERAH_AWAL = [
  ['UID', 'DPU UID BALI'], ['UP3S', 'DPU UP3 BALI SELATAN'], ['UP3T', 'DPU UP3 BALI TIMUR'],
  ['UP3U', 'DPU UP3 BALI UTARA'], ['UP2D', 'DPU UP2D']
];
var AKUN_KAS_AWAL = [['KAS', 'Iuran Wajib', 'Iuran wajib anggota (bulanan & insidentil)'], ['DANA', 'Dana Solidaritas', 'Dana solidaritas anggota']];
var KATEGORI_AWAL = [
  ['IURAN', 'Iuran Anggota', 'masuk'], ['SOLID', 'Dana Solidaritas', 'masuk'], ['DONASI', 'Donasi & Hibah', 'masuk'], ['MASUKLAIN', 'Penerimaan Lain', 'masuk'],
  ['OPS', 'Operasional Sekretariat', 'keluar'], ['RAPAT', 'Kegiatan & Rapat', 'keluar'], ['SOSIAL', 'Bantuan Sosial Anggota', 'keluar'],
  ['ADVOKASI', 'Advokasi & Hukum', 'keluar'], ['KONSUMSI', 'Konsumsi & Akomodasi', 'keluar'], ['DIKLAT', 'Pelatihan & Diklat', 'keluar'],
  ['ATK', 'ATK & Cetak', 'keluar'], ['KELUARLAIN', 'Pengeluaran Lain', 'keluar'],
  ['SALDO', 'Penyesuaian Saldo (Masuk)', 'masuk'], ['SALDO_K', 'Penyesuaian Saldo (Keluar)', 'keluar']
];
var JENIS_IURAN_AWAL = [
  ['BULANAN', 'Iuran Bulanan', 'Bulanan', 50000, 'KAS', 'IURAN'],
  ['INSIDENTIL', 'Iuran Insidentil', 'Sekali', 150000, 'KAS', 'IURAN'],
  ['SOLIDARITAS', 'Dana Solidaritas', 'Sekali', 75000, 'DANA', 'SOLID']
];

/* Pengaturan biasa (Kelas C) — disimpan di sheet Pengaturan. publik: boleh dikirim ke frontend. */
var SETELAN_AWAL = {
  NAMA_ORG:        ['Serikat Pekerja PT PLN (Persero) Indonesia', 'Nama organisasi induk', 1],
  NAMA_DPW:        ['DPW Bali', 'Nama Dewan Pimpinan Wilayah', 1],
  KODE_DPW:        ['DPW-BALI', 'Kode DPW untuk penomoran surat', 1],
  ALAMAT:          ['Jl. Letda Tantular No. 1, Denpasar', 'Alamat sekretariat', 1],
  TELP:            ['(0361) 000-000', 'Telepon sekretariat', 1],
  EMAIL:           ['dpw.bali@sp-pln.or.id', 'Email resmi', 1],
  VISI:            ['Mewujudkan serikat pekerja yang kuat, mandiri, dan bermartabat.', 'Visi', 1],
  MISI:            ['Memperjuangkan hak dan kesejahteraan anggota; Membangun hubungan industrial yang harmonis; Meningkatkan kapasitas anggota.', 'Misi (pisahkan dengan ;)', 1],
  PERIODE:         ['2025–2029', 'Masa bakti kepengurusan', 1],
  FORMAT_NOMOR:    ['{no}/{dpw}/{kode}/{bln}/{thn}', 'Format nomor surat', 0],
  KOP_SURAT:       ['', 'Kop surat (diatur lewat menu Surat → Kop Surat)', 0],
  REKENING:        ['[{"bank":"Bank BRI","no":"0000-01-000000-50-1","an":"DPW SP PLN Bali"}]', 'Rekening tujuan iuran (JSON)', 1],
  JATUH_TEMPO_HARI:['10', 'Tanggal jatuh tempo tagihan bulanan', 0],
  OCR_TOLERANSI:   ['0', 'Toleransi selisih nominal (Rp)', 0],
  OCR_AMBANG:      ['0.8', 'Ambang keyakinan AI', 0],
  OCR_MAKS_HARI:   ['60', 'Umur maksimal tanggal transfer (hari)', 0],
  AUTO_SETUJUI:    ['off', 'Setujui otomatis bukti berstatus Cocok', 0],
  AI_PENYEDIA:     ['gemini', 'Penyedia AI utama (gemini/openrouter)', 0],
  AI_MODEL_GEMINI: ['gemini-flash-latest', 'Model Gemini (vision)', 0],
  AI_MODEL_OR:     ['google/gemini-2.5-flash', 'Model OpenRouter (vision)', 0],
  NOTIF_WA_AKTIF:  ['off', 'Saklar utama WhatsApp', 0],
  NOTIF_EMAIL_AKTIF:['on', 'Saklar utama Email', 0],
  NOTIF_MATRIKS:   ['', 'Matriks notifikasi per kejadian (JSON)', 0],
  BLAST_BATCH:     ['20', 'Ukuran batch blast WA', 0],
  BLAST_JEDA:      ['5', 'Jeda antar pesan blast (detik)', 0],
  SESI_JAM:        ['12', 'Masa berlaku sesi (jam)', 0],
  SESI_DIAM_MENIT: ['30', 'Keluar otomatis bila tidak aktif (menit)', 1],
  APP_URL:         ['', 'Alamat frontend (untuk tautan di pesan)', 1],
  KEEP_WARM:       ['on', 'Hangatkan cache tiap menit', 0]
};
var SETELAN_PUBLIK = ['NAMA_ORG','NAMA_DPW','KODE_DPW','ALAMAT','TELP','EMAIL','VISI','MISI','PERIODE','REKENING','SESI_DIAM_MENIT','APP_URL'];

/* Rahasia Kelas A yang boleh disimpan lewat menu Pengaturan (allowlist). */
var RAHASIA_DASHBOARD = {
  GEMINI_API_KEY:     'Kunci API Google Gemini (OCR AI utama)',
  OPENROUTER_API_KEY: 'Kunci API OpenRouter (OCR AI cadangan)',
  FONNTE_TOKEN:       'Token WhatsApp Gateway Fonnte',
  SANDI_AWAL:         'Sandi awal akun baru (wajib diganti saat login pertama)'
};

/* Kejadian notifikasi: template {variabel}. */
var NOTIF_EVENTS = {
  TAGIHAN_TERBIT:   { label: 'Tagihan iuran terbit', wa: true, email: false, subjek: 'Tagihan {nama_tagihan}',
    pesan: 'Yth. {nama},\nTagihan *{nama_tagihan}* sebesar *{jumlah}* telah terbit. Jatuh tempo: {jatuh_tempo}.\nBayar & unggah bukti di: {link}\n— {dpw}' },
  BUKTI_MASUK:      { label: 'Bukti iuran baru (ke Bendahara)', wa: false, email: true, subjek: 'Bukti iuran baru menunggu validasi',
    pesan: 'Ada {jumlah_bukti} bukti iuran baru menunggu validasi. Buka: {link}\n— SIM-ORG DPW' },
  BAYAR_DISETUJUI:  { label: 'Pembayaran disetujui', wa: true, email: true, subjek: 'Pembayaran iuran diterima',
    pesan: 'Yth. {nama},\nPembayaran *{nama_tagihan}* sebesar *{jumlah}* telah DITERIMA. No. kwitansi: {kwitansi}.\nTerima kasih.\n— {dpw}' },
  BAYAR_DITOLAK:    { label: 'Pembayaran ditolak', wa: true, email: true, subjek: 'Bukti pembayaran perlu diperbaiki',
    pesan: 'Yth. {nama},\nBukti pembayaran *{nama_tagihan}* belum dapat diterima.\nAlasan: {alasan}\nSilakan unggah ulang: {link}\n— {dpw}' },
  PENGINGAT_H3:     { label: 'Pengingat 3 hari sebelum jatuh tempo', wa: true, email: false, subjek: 'Pengingat iuran',
    pesan: 'Yth. {nama},\nTagihan *{nama_tagihan}* ({jumlah}) jatuh tempo {jatuh_tempo}. Abaikan bila sudah membayar.\n— {dpw}' },
  PENGINGAT_H0:     { label: 'Pengingat hari jatuh tempo', wa: true, email: false, subjek: 'Iuran jatuh tempo hari ini',
    pesan: 'Yth. {nama},\nHari ini jatuh tempo *{nama_tagihan}* ({jumlah}). Bayar & unggah bukti: {link}\n— {dpw}' },
  TUNGGAKAN:        { label: 'Pengingat tunggakan (manual)', wa: true, email: false, subjek: 'Pemberitahuan tunggakan iuran',
    pesan: 'Yth. {nama},\nTercatat {jumlah_tagihan} tagihan belum lunas dengan total *{jumlah}*. Mohon segera diselesaikan.\n{link}\n— {dpw}' },
  SURAT_DIAJUKAN:   { label: 'Surat diajukan ke Ketua', wa: false, email: true, subjek: 'Surat menunggu persetujuan: {perihal}',
    pesan: 'Surat "{perihal}" diajukan oleh {oleh} dan menunggu persetujuan Anda.\n{link}' },
  SURAT_REVISI:     { label: 'Surat diminta revisi', wa: false, email: true, subjek: 'Revisi surat: {perihal}',
    pesan: 'Surat "{perihal}" diminta revisi.\nCatatan: {catatan}\n{link}' },
  SURAT_DISETUJUI:  { label: 'Surat disetujui', wa: false, email: true, subjek: 'Surat disetujui: {nomor}',
    pesan: 'Surat "{perihal}" telah disetujui dengan nomor {nomor}.\n{link}' },
  DISPOSISI:        { label: 'Disposisi surat masuk', wa: true, email: true, subjek: 'Disposisi: {perihal}',
    pesan: 'Anda menerima disposisi surat "{perihal}" dari {oleh}.\nCatatan: {catatan}\n{link}' },
  KEGIATAN_BARU:    { label: 'Kegiatan baru diumumkan', wa: false, email: false, subjek: 'Kegiatan: {judul}',
    pesan: 'Kegiatan *{judul}* pada {tanggal} pukul {jam} di {lokasi}.\n{link}\n— {dpw}' },
  BLAST:            { label: 'Blast WhatsApp manual', wa: true, email: false, subjek: '{judul}', pesan: '{pesan}' }
};

;
/* ===== Core.gs ===== */
/* ============================================================================
 * Core.gs — Pintu masuk REST API (doGet/doPost), batch & _sesudah, registry aksi
 *           + RBAC, Script Properties (satu pintu), kriptografi, token sesi HMAC,
 *           CacheX berversi (L2), audit & helper umum.
 * ==========================================================================*/

/* ---------- Script Properties: baca sekali, tulis sekali per eksekusi ---------- */
var PROPS = PropertiesService.getScriptProperties();
var _PROP = null, _PROP_UBAH = {}, _PROP_HAPUS = {};
function prop_(k, def) { if (!_PROP) _PROP = PROPS.getProperties(); var v = _PROP[k]; return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v; }
function setProp_(k, v) { if (!_PROP) _PROP = PROPS.getProperties(); _PROP[k] = String(v); _PROP_UBAH[k] = String(v); delete _PROP_HAPUS[k]; }
function delProp_(k) { if (!_PROP) _PROP = PROPS.getProperties(); delete _PROP[k]; delete _PROP_UBAH[k]; _PROP_HAPUS[k] = 1; }
function flushProp_() {
  if (Object.keys(_PROP_UBAH).length) { PROPS.setProperties(_PROP_UBAH); _PROP_UBAH = {}; }
  Object.keys(_PROP_HAPUS).forEach(function (k) { PROPS.deleteProperty(k); }); _PROP_HAPUS = {};
}
function setPropLangsung_(k, v) { PROPS.setProperty(k, String(v)); if (_PROP) _PROP[k] = String(v); }

/* ---------- Kriptografi ---------- */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Math.random()).forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 10); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
function hashPass_(pass, salt) { var h = String(pass); for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt)); return h; }
function samaAman_(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
function secret_() { var s = prop_('SESSION_SECRET'); if (!s) { s = acak_(64); setPropLangsung_('SESSION_SECRET', s); } return s; }
function hmac_(s, kunci) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, kunci || secret_())).replace(/=+$/, ''); }
function hashPendek_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s)).slice(0, 16); }
function qrSig_(teks) { var k = prop_('QR_SECRET'); if (!k) { k = acak_(48); setPropLangsung_('QR_SECRET', k); } return hmac_(teks, k).slice(0, 12); }

/* ---------- Token sesi HMAC tanpa penyimpanan ---------- */
function buatToken_(u) {
  var jam = Number(setelan_('SESI_JAM', '12')) || 12, now = Date.now();
  var body = Utilities.base64EncodeWebSafe(JSON.stringify({ u: u.id, r: u.role, n: u.nama, d: u.daerah_id || '', i: now, x: now + jam * 3600e3 })).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}
function verifikasiToken_(t, sesi) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var rev = Number(CacheService.getScriptCache().get('rev_' + p.u) || prop_('REV_' + p.u) || 0);
    if (p.i < rev) return null;
    var u = { id: p.u, role: p.r, nama: p.n, daerah_id: p.d || '', iat: p.i, exp: p.x };
    if (sesi && p.x - Date.now() < (p.x - p.i) / 2) sesi.tokenBaru = buatToken_(u);   // sesi bergeser (sliding)
    return u;
  } catch (e) { return null; }
}
function cabutSesi_(uid) { var t = String(Date.now()); setProp_('REV_' + uid, t); CacheService.getScriptCache().put('rev_' + uid, t, 21600); }

/* ---------- CacheX: nilai besar dipecah, kepala ditulis terakhir ---------- */
var CacheX = {
  SZ: 90000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key); if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = []; for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (var j = 0; j < n; j++) { if (parts[keys[j]] == null) return null; s += parts[keys[j]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 30) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl); return true;
    } catch (e) { return false; }
  }
};
var _VERS = null;
function versi_(lingkup) {
  if (!_VERS) { var raw = CacheService.getScriptCache().get('vers'); _VERS = raw ? JSON.parse(raw) : {}; }
  if (!_VERS[lingkup]) { _VERS[lingkup] = Utilities.getUuid().slice(0, 8); CacheService.getScriptCache().put('vers', JSON.stringify(_VERS), 21600); }
  return _VERS[lingkup];
}
function naikkanVersi_(lingkup) {
  var c = CacheService.getScriptCache(), raw = c.get('vers'); _VERS = raw ? JSON.parse(raw) : {};
  lingkup.forEach(function (s) { _VERS[s] = Utilities.getUuid().slice(0, 8); });
  c.put('vers', JSON.stringify(_VERS), 21600);
}
/** Jalankan manual setelah mengedit Sheets langsung. */
function bersihkanCache() { CacheService.getScriptCache().remove('vers'); _VERS = null; Logger.log('✅ Cache dibersihkan. Data dibaca ulang dari Sheets.'); }

/* ---------- Galat & respons ---------- */
function galat_(code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields; return e; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Registry aksi (tidak bergantung urutan berkas di editor) ----------
 * o: { m: modul, i: 'l'|'b'|'u'|'h', tulis, publik, diri (cukup login), kunci: false (fungsi mengunci sendiri) } */
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };
var _A = null;
function aksiPeta_() { if (!_A) { _A = {}; REG.forEach(function (o) { _A[o.nama] = o; }); } return _A; }

/* ---------- Pintu masuk ---------- */
var _NQ = 0, _REQ = null;
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.w) return json_({ ok: true, data: hangatkan_(String(p.w)) });
    return json_({ ok: true, data: { app: APP_NAMA, versi: APP_VERSION, siap: !!prop_('SPREADSHEET_ID') } });
  } catch (err) { return json_({ ok: false, error: { code: 'SERVER', message: err.message } }); }
}

function doPost(e) {
  var t0 = Date.now(), req;
  try { req = JSON.parse(e.postData.contents); }
  catch (x) { return json_({ ok: false, error: { code: 'VALIDATION', message: 'Format permintaan tidak valid.' } }); }
  _NQ = 0;
  pastikanDataTerbaru_();
  var res;
  if (req.action === 'batch') {
    var calls = (req.payload && req.payload.calls) || [];
    res = { ok: true, data: calls.slice(0, 10).map(function (c) {
      var a = aksiPeta_()[c.action];
      if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } };
      return jalankan_({ action: c.action, token: req.token, payload: c.payload || {} });
    }) };
  } else {
    var sesudah = req.payload && req.payload._sesudah;
    if (sesudah) delete req.payload._sesudah;
    res = jalankan_(req);
    if (res.ok && sesudah) res.sesudah = bacaSesudah_(sesudah, res, req.token);
  }
  res.ms = Date.now() - t0; res.v = APP_VERSION;
  if (_NQ > 0) res.nq = _NQ;
  if (res.ms > 5000) console.warn('LAMBAT ' + req.action + ' ' + res.ms + ' ms');
  return json_(res);
}

function bacaSesudah_(daftar, res, tokenAwal) {
  var token = res.tokenBaru || (res.data && res.data.token) || tokenAwal;
  return (daftar || []).slice(0, 6).map(function (c) {
    var a = aksiPeta_()[c[0]];
    if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } };
    return jalankan_({ action: c[0], token: token, payload: c[1] || {} });
  });
}

/* Aksi baca berat yang di-cache per pengguna (L2, 5 menit, kunci memuat versi data). */
var CACHE_AKSI = { 'auth.boot': 1, 'dash.data': 1, 'dash.anggota': 1, 'kas.list': 1, 'iuran.tagihan': 1, 'iuran.antrean': 1, 'iuran.rekap': 1,
  'iuran.saya': 1, 'lap.data': 1, 'surat.list': 1, 'dokumen.list': 1, 'kegiatan.list': 1, 'anggota.list': 1, 'profil.lihat': 1,
  'inbox.list': 1, 'inbox.ringkas': 1, 'peran.list': 1, 'crm.list': 1, 'tugas.list': 1, 'iuran.jenis': 1, 'kop.get': 1, 'anggota.kedudukan': 1 };

function jalankan_(req) {
  _REQ = req;
  var a = aksiPeta_()[req.action], p = req.payload || {}, sesi = {}, u = null, kunci = null;
  try {
    if (!a) throw galat_('VALIDATION', 'Aksi "' + req.action + '" tidak dikenal.');
    if (!a.publik) {
      u = verifikasiToken_(req.token, sesi);
      if (!u) throw galat_('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk kembali.');
      if (!a.diri && !boleh_(u, a.m, a.i)) throw galat_('FORBIDDEN', 'Anda tidak memiliki izin untuk aksi ini.');
    }
    if (!a.tulis && CACHE_AKSI[req.action] && !p._fresh) {
      kunci = 'r_' + APP_VERSION + '_' + versi_('data') + '_' + (u ? u.id : 'publik') + '_' + req.action + '_' + hashPendek_(JSON.stringify(p));
      var hit = CacheX.get(kunci);
      if (hit) { hit.cached = true; if (sesi.tokenBaru) hit.tokenBaru = sesi.tokenBaru; return hit; }
    }
    delete p._fresh;
    var data = (a.tulis && a.kunci !== false) ? kunci_(function () { return a.fn(u, p); }) : a.fn(u, p);
    var res = { ok: true, data: data === undefined ? null : data };
    if (kunci) CacheX.put(kunci, res, 300);
    if (Object.keys(_PEND).length || Object.keys(_LOGBUF).length || Object.keys(_PROP_UBAH).length) kunciDanFlush_();
    if (sesi.tokenBaru) res = Object.assign({}, res, { tokenBaru: sesi.tokenBaru });
    return res;
  } catch (err) {
    _PEND = {}; _LOGBUF = {};
    if (!err.code) console.error(req.action + ': ' + (err.stack || err.message));
    return { ok: false, error: { code: err.code || 'SERVER', message: err.code ? err.message : 'Terjadi kesalahan server: ' + err.message, fields: err.fields || null } };
  }
}

/* ---------- RBAC ---------- */
/** Semua peran: isi sheet Peran + peran bawaan versi baru yang belum ada di sheet (tanpa perlu setup ulang). */
function semuaPeran_() {
  var ada = {}, rows = DB.all('Peran').map(function (r) { ada[r.id] = 1; return r; });
  PERAN_AWAL.forEach(function (p) { if (!ada[p.id]) rows.push({ id: p.id, nama: p.nama, keterangan: p.ket, cakupan: p.cakupan, izin: JSON.stringify(p.izin), sistem: 'TRUE', urutan: p.urutan }); });
  return rows.sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); });
}
function kedudukan_(role) { for (var i = 0; i < KEDUDUKAN.length; i++) if (KEDUDUKAN[i].role === role) return KEDUDUKAN[i]; return null; }
/** Jabatan baku untuk kedudukan terstruktur, mis. 'Ketua DPU UP3 BALI SELATAN'. Kosong bila jabatannya bebas. */
function jabatanKedudukan_(role, daerahId) {
  var k = kedudukan_(role); if (!k || k.bebas) return '';
  if (k.tingkat === 'DPU') return k.label + ' ' + namaDaerah_(daerahId);
  return k.label;
}
function peranMap_() { var m = {}; semuaPeran_().forEach(function (r) { var iz = {}; try { iz = JSON.parse(r.izin || '{}'); } catch (e) { } m[r.id] = { nama: r.nama, cakupan: r.cakupan || 'semua', izin: iz }; }); return m; }
var _PERAN = null;
function peran_(role) { if (!_PERAN) _PERAN = peranMap_(); return _PERAN[role] || { nama: role, cakupan: 'diri', izin: {} }; }
function boleh_(u, modul, izin) {
  if (!u) return false;
  if (u.role === 'SUPERADMIN') return true;
  if (!modul) return true;
  var iz = (peran_(u.role).izin || {})[modul] || '';
  return iz.indexOf(izin || 'l') >= 0;
}
function wajib_(u, modul, izin) { if (!boleh_(u, modul, izin)) throw galat_('FORBIDDEN', 'Anda tidak memiliki izin untuk aksi ini.'); }
/** Filter daerah sesuai cakupan peran: pengurus DPU dikunci ke daerahnya. */
function cakupanDaerah_(u, diminta) {
  if (u && u.role !== 'SUPERADMIN' && peran_(u.role).cakupan === 'daerah') return u.daerah_id || '__none__';
  return diminta && diminta !== 'semua' ? diminta : '';
}

/* ---------- Pengaturan biasa (sheet Pengaturan) ---------- */
function setelan_(k, def) {
  try { var r = DB.get('Pengaturan', k); if (r && r.nilai !== '' && r.nilai !== undefined) return String(r.nilai); } catch (e) { }
  if (SETELAN_AWAL[k]) return SETELAN_AWAL[k][0];
  return def === undefined ? '' : def;
}
function setelanJson_(k, def) { try { var v = setelan_(k, ''); return v ? JSON.parse(v) : def; } catch (e) { return def; } }

/* ---------- Waktu & format ---------- */
function tz_() { return Session.getScriptTimeZone() || 'Asia/Makassar'; }
function sekarang_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'); }
function hariIni_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function periodeIni_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM'); }
var BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
var BULAN_ROMAWI = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
function labelPeriode_(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})/); return m ? BULAN[+m[2] - 1] + ' ' + m[1] : String(p || ''); }
function tglIndo_(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1].slice(0, 3) + ' ' + m[1] : String(s || ''); }
function rupiah_(n) { n = Math.round(Number(n) || 0); return 'Rp ' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (n < 0 ? ' (-)' : ''); }
function num_(v) { if (typeof v === 'number') return v; var s = String(v || '').replace(/[^\d,.-]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, ''); return Number(s) || 0; }
function aktif_(v) { return !(v === false || v === 'FALSE' || v === 'false'); }
function benar_(v) { return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1' || v === 'ya' || v === 'YA'; }
function teks_(v, maks) { v = String(v == null ? '' : v).trim(); return maks ? v.slice(0, maks) : v; }
function hp08_(v) { var s = String(v || '').replace(/\D/g, ''); if (!s) return ''; if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.indexOf('8') === 0) s = '0' + s; return s; }
function hp62_(v) { var s = hp08_(v); return s ? '62' + s.slice(1) : ''; }
function hpValid_(v) { return /^08\d{7,12}$/.test(hp08_(v)); }
function emailValid_(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim()); }
function inisial_(nama) { return String(nama || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(''); }
var _IDN = 0;
function idBaru_(prefix) { _IDN = (_IDN + 1) % 1296; return prefix + '-' + Date.now().toString(36).toUpperCase() + ('0' + _IDN.toString(36).toUpperCase()).slice(-2); }
function nomorBerikut_(kunci) { var n = Number(prop_(kunci, '0')) + 1; setProp_(kunci, n); return n; }
function halaman_(rows, p, per) {
  per = Math.min(Number(p.per) || per || 50, 5000); var hal = Math.max(1, Number(p.hal) || 1);
  return { rows: rows.slice((hal - 1) * per, hal * per), total: rows.length, hal: hal, per: per };
}
function cocokCari_(q, teksArr) { q = String(q || '').toLowerCase().trim(); if (!q) return true; var s = teksArr.join(' ').toLowerCase(); return q.split(/\s+/).every(function (w) { return s.indexOf(w) >= 0; }); }

/* ---------- Audit (append-only ke spreadsheet LOG) ---------- */
var POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, d) {
  d = d || 0; if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, d + 1); });
  var out = {}; Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], d + 1); }); return out;
}
function ringkasJson_(o) { if (o == null || o === '') return ''; var s = JSON.stringify(redaksi_(o)); return s.length > 1500 ? s.slice(0, 1500) + '…' : s; }
function audit_(u, modul, aksi, target, sebelum, sesudah) {
  logTambah_('Audit', [{ pada: sekarang_(), user_id: u ? u.id : '-', nama: u ? u.nama : '-', role: u ? u.role : '-', modul: modul, aksi: aksi,
    target: target || '', sebelum: ringkasJson_(sebelum), sesudah: ringkasJson_(sesudah), perangkat: teks_((_REQ && _REQ.payload && _REQ.payload._dev) || '', 120) }]);
}

/* ---------- Pesan dalam aplikasi (Kotak Masuk) ---------- */
function pesanKe_(userIds, o) {
  var now = sekarang_(), seen = {};
  (userIds || []).forEach(function (uid) {
    if (!uid || seen[uid]) return; seen[uid] = 1;
    DB.insert('Pesan', [{ id: idBaru_('MSG'), user_id: uid, dari_id: o.dari_id || 'sistem', dari_nama: o.dari_nama || 'Sistem SIM-ORG', kategori: o.kategori || 'Sistem',
      penting: o.penting ? 'TRUE' : '', judul: teks_(o.judul, 200), isi: teks_(o.isi, 5000), modul: o.modul || '', ref_id: o.ref_id || '', lampiran: o.lampiran || '', dibaca: '', diarsip: '', pada: now }]);
  });
}
function userDenganIzin_(modul, izin) {
  return DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && (r.role === 'SUPERADMIN' ? false : boleh_({ role: r.role }, modul, izin)); }).map(function (r) { return r.id; });
}

/* ---------- Berkas Drive ---------- */
function folderSub_(kunciProp, jalur) {
  var root = DriveApp.getFolderById(prop_(kunciProp));
  (jalur || []).forEach(function (n) { var it = root.getFoldersByName(n); root = it.hasNext() ? it.next() : root.createFolder(n); });
  return root;
}
/** f: { nama, mime, data(base64) }. Mengembalikan { id, nama, ukuran, mime, hash }. */
function simpanBerkas_(f, kunciProp, jalur, publik) {
  if (!f || !f.data) throw galat_('VALIDATION', 'Berkas kosong.');
  var bytes = Utilities.base64Decode(String(f.data).replace(/^data:[^,]+,/, ''));
  if (bytes.length > 10 * 1024 * 1024) throw galat_('VALIDATION', 'Ukuran berkas maksimal 10 MB.');
  var mime = f.mime || 'application/octet-stream';
  if (!/^(image\/(jpeg|png|webp|gif)|application\/pdf|application\/vnd\.openxmlformats|application\/msword|application\/vnd\.ms-excel|text\/csv)/.test(mime)) throw galat_('VALIDATION', 'Jenis berkas tidak didukung.');
  var blob = Utilities.newBlob(bytes, mime, teks_(f.nama || 'berkas', 120));
  var file = folderSub_(kunciProp, jalur).createFile(blob);
  if (publik) { try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.warn('Berbagi publik ditolak domain: ' + e.message); } }
  var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)).slice(0, 32);
  return { id: file.getId(), nama: file.getName(), ukuran: bytes.length, mime: mime, hash: hash };
}
function ambilBerkas_(id) {
  var f = DriveApp.getFileById(id), b = f.getBlob();
  return { nama: f.getName(), mime: b.getContentType(), ukuran: b.getBytes().length, data: Utilities.base64Encode(b.getBytes()) };
}
function ukuranLabel_(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

;
/* ===== Dashboard.gs ===== */
/* ============================================================================
 * Dashboard.gs — Ringkasan pengurus (saldo per akun kas, info anggota per
 *                bulan/tahun, ringkasan iuran, anggota per daerah), beranda
 *                anggota, dan data Laporan tahunan.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
function tglGabung_(r) { return String(r.bergabung || r.dibuat_pada || '').slice(0, 10); }

def_('dash.data', { m: 'dashboard', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), hasil = { server: sekarang_(), daerah: dz };
  if (boleh_(u, 'kas', 'l')) hasil.saldo = saldoAkun_(dz);
  // Info anggota
  var users = DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && (!dz || r.daerah_id === dz); });
  var mode = p.mode === 'tahun' ? 'tahun' : 'bulan', now = new Date(), titik = [];
  if (mode === 'bulan') for (var i = 5; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); titik.push(Utilities.formatDate(d, tz_(), 'yyyy-MM')); }
  else for (var y = 4; y >= 0; y--) titik.push(String(now.getFullYear() - y));
  var seri = titik.map(function (t) {
    var baru = users.filter(function (r) { return tglGabung_(r).indexOf(t) === 0; }).length;
    var total = users.filter(function (r) { var g = tglGabung_(r); return g && g.slice(0, t.length) <= t; }).length;
    return { label: mode === 'bulan' ? BULAN[Number(t.slice(5)) - 1].slice(0, 3) : t, kunci: t, baru: baru, total: total };
  });
  var akhir = seri[seri.length - 1], sblm = seri[seri.length - 2] || { baru: 0 };
  var thn = String(now.getFullYear()), bulanJalan = now.getMonth() + 1;
  var baruTahunIni = users.filter(function (r) { return tglGabung_(r).indexOf(thn) === 0; }).length;
  hasil.anggota = { total: users.length, daerah: DB.all('Daerah').filter(function (d) { return aktif_(d.aktif); }).length, baru: akhir.baru, baru_sebelum: sblm.baru,
    naik_persen: sblm.baru ? Math.round((akhir.baru - sblm.baru) / sblm.baru * 100) : null, rata: Math.round(baruTahunIni / bulanJalan * 10) / 10, mode: mode, seri: seri,
    yoy: (function () { var tl = users.filter(function (r) { var g = tglGabung_(r); return g && g < thn; }).length; return tl ? Math.round((users.length - tl) / tl * 1000) / 10 : null; })() };
  // Ringkasan iuran periode berjalan
  if (boleh_(u, 'iuran', 'l')) {
    var per = p.periode || periodeIni_(), st = { lunas: 0, siap: 0, cek: 0, ditolak: 0, belum: 0 }, buktiMap = {};
    DB.all('Bukti').forEach(function (b) { buktiMap[b.id] = b; });
    var ditolak = {}; DB.all('Bukti').forEach(function (b) { if (b.status === 'Ditolak') String(b.tagihan_ids).split(',').forEach(function (id) { ditolak[id] = 1; }); });
    DB.all('Tagihan').forEach(function (t) {
      if (t.status === 'Batal' || t.periode !== per || (dz && t.daerah_id !== dz)) return;
      var s = statusTagihan_(t);
      if (s === 'Lunas' || s === 'Gratis') st.lunas++;
      else if (s === 'Menunggu') { var b = buktiMap[t.bukti_id] || {}; if (b.hasil === 'Cocok') st.siap++; else st.cek++; }
      else if (ditolak[t.id]) st.ditolak++;
      else st.belum++;
    });
    st.total = st.lunas + st.siap + st.cek + st.ditolak + st.belum; st.periode = per; st.periode_label = labelPeriode_(per);
    hasil.iuran = st;
  }
  // Anggota per daerah
  var perDaerah = {}; DB.all('Daerah').forEach(function (d) { if (aktif_(d.aktif) && (!dz || d.id === dz)) perDaerah[d.id] = { id: d.id, nama: d.nama, urutan: Number(d.urutan) || 99, total: 0, contoh: [] }; });
  users.forEach(function (r) { var o = perDaerah[r.daerah_id]; if (!o) return; o.total++; if (o.contoh.length < 4) o.contoh.push(inisial_(r.nama)); });
  hasil.per_daerah = Object.keys(perDaerah).map(function (k) { return perDaerah[k]; }).sort(function (a, b) { return a.urutan - b.urutan; });
  // Surat & kegiatan (untuk peran tanpa akses keuangan)
  var jalur = []; if (boleh_(u, 'surat_org', 'l')) jalur.push('organisasi'); if (boleh_(u, 'surat_keu', 'l')) jalur.push('keuangan');
  if (jalur.length) { var al = {}; STATUS_SURAT.forEach(function (s) { al[s] = 0; }); DB.all('Surat').forEach(function (s) { if (s.arah === 'keluar' && jalur.indexOf(s.jalur) >= 0 && al[s.status] !== undefined) al[s.status]++; }); hasil.surat = al; }
  if (boleh_(u, 'kegiatan', 'l')) hasil.kegiatan = kegiatanMendatang_(4);
  return hasil;
});

function kegiatanMendatang_(n) {
  var h = hariIni_();
  return DB.all('Kegiatan').filter(function (k) { return k.pendaftaran !== 'Batal' && String(k.tanggal).slice(0, 10) >= h; })
    .sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)); }).slice(0, n)
    .map(function (k) { return { id: k.id, judul: k.judul, tanggal: String(k.tanggal).slice(0, 10), jam: k.jam_mulai, lokasi: k.lokasi, sampul_id: k.sampul_id }; });
}

def_('dash.anggota', { diri: true }, function (u) {
  var peta = petaUser_(), saya = DB.all('Tagihan').filter(function (t) { return t.user_id === u.id && t.status !== 'Batal'; }).map(function (t) { return barisTagihan_(t, peta); })
    .sort(function (a, b) { return String(b.periode).localeCompare(String(a.periode)) || String(a.jatuh_tempo).localeCompare(String(b.jatuh_tempo)); });
  var terbuka = saya.filter(function (t) { return ST_TERBUKA.indexOf(t.status) >= 0; });
  var r = DB.get('Users', u.id) || {}, h = hariIni_();
  var keg = DB.all('Kegiatan').filter(function (k) { return k.pendaftaran !== 'Batal'; }).sort(function (a, b) { return Math.abs(new Date(a.tanggal) - new Date(h)) - Math.abs(new Date(b.tanggal) - new Date(h)); }).slice(0, 4)
    .map(function (k) { return { id: k.id, judul: k.judul, tanggal: String(k.tanggal).slice(0, 10), sampul_id: k.sampul_id, lokasi: k.lokasi }; });
  var dok = DB.all('Dokumen').filter(function (d) { return d.status === 'Berlaku'; }).sort(function (a, b) { return String(b.pada).localeCompare(String(a.pada)); }).slice(0, 3)
    .map(function (d) { return { id: d.id, judul: d.judul, format: d.format, ukuran: ukuranLabel_(d.ukuran), kategori: d.kategori }; });
  return { nama: r.nama || u.nama, daerah: namaDaerah_(r.daerah_id), tagihan: terbuka, total_terbuka: terbuka.reduce(function (a, t) { return a + t.jumlah; }, 0),
    riwayat: saya.filter(function (t) { return ST_TERBUKA.indexOf(t.status) < 0; }).slice(0, 4), rekening: setelanJson_('REKENING', []), kegiatan: keg, dokumen: dok,
    inbox: DB.where('Pesan', function (m) { return m.user_id === u.id && !m.dibaca && !m.diarsip; }).length };
});

def_('lap.data', { m: 'dashboard', i: 'l' }, function (u, p) {
  var tahun = String(p.tahun || hariIni_().slice(0, 4)), dz = cakupanDaerah_(u, p.daerah), hasil = { tahun: tahun };
  var tahunAda = {}; DB.all('Kas').forEach(function (r) { tahunAda[String(r.tanggal).slice(0, 4)] = 1; }); tahunAda[hariIni_().slice(0, 4)] = 1;
  hasil.tahun_list = Object.keys(tahunAda).filter(function (t) { return /^\d{4}$/.test(t); }).sort().reverse();
  if (boleh_(u, 'kas', 'l')) {
    var awal = 0, bulan = []; for (var i = 0; i < 12; i++) bulan.push({ label: BULAN[i].slice(0, 3), masuk: 0, keluar: 0, saldo: 0 });
    var komp = {}, kat = {}; DB.all('KasKategori').forEach(function (k) { kat[k.id] = k.nama; });
    kasAktif_().forEach(function (r) {
      if (dz && r.daerah_id !== dz) return; var t = String(r.tanggal), n = num_(r.nominal), sg = r.jenis === 'keluar' ? -1 : 1;
      if (t.slice(0, 4) < tahun) { awal += sg * n; return; } if (t.slice(0, 4) > tahun) return;
      var b = bulan[Number(t.slice(5, 7)) - 1]; if (!b) return; if (sg < 0) { b.keluar += n; komp[r.kategori_id] = (komp[r.kategori_id] || 0) + n; } else b.masuk += n;
    });
    var s = awal; bulan.forEach(function (b) { s += b.masuk - b.keluar; b.saldo = s; });
    var totalKeluar = Object.keys(komp).reduce(function (a, k) { return a + komp[k]; }, 0);
    var urut = Object.keys(komp).map(function (k) { return { nama: kat[k] || k, nominal: komp[k] }; }).sort(function (a, b) { return b.nominal - a.nominal; });
    var top = urut.slice(0, 6), lain = urut.slice(6).reduce(function (a, x) { return a + x.nominal; }, 0); if (lain) top.push({ nama: 'Lainnya', nominal: lain });
    top.forEach(function (x) { x.persen = totalKeluar ? Math.round(x.nominal / totalKeluar * 100) : 0; });
    hasil.kas = { saldo_awal: awal, bulan: bulan, total_masuk: bulan.reduce(function (a, b) { return a + b.masuk; }, 0), total_keluar: totalKeluar, komposisi: top };
  }
  if (boleh_(u, 'iuran', 'l')) {
    var m = {}; DB.all('Daerah').forEach(function (d) { if (aktif_(d.aktif) && (!dz || d.id === dz)) m[d.id] = { nama: d.nama, total: 0, lunas: 0 }; });
    DB.all('Tagihan').forEach(function (t) { if (t.status === 'Batal' || String(t.periode).slice(0, 4) !== tahun || t.tipe !== 'Bulanan' || !m[t.daerah_id]) return; m[t.daerah_id].total++; var st = statusTagihan_(t); if (st === 'Lunas' || st === 'Gratis') m[t.daerah_id].lunas++; });
    var arr = Object.keys(m).map(function (k) { var o = m[k]; o.persen = o.total ? Math.round(o.lunas / o.total * 100) : 0; return o; });
    var tt = arr.reduce(function (a, o) { return a + o.total; }, 0), tl = arr.reduce(function (a, o) { return a + o.lunas; }, 0);
    hasil.kepatuhan = { daerah: arr, rata: tt ? Math.round(tl / tt * 1000) / 10 : 0 };
  }
  var jl = [['Surat Organisasi', 'keluar', 'organisasi', 'surat_org'], ['Surat Keuangan', 'keluar', 'keuangan', 'surat_keu'], ['Surat Masuk', 'masuk', null, 'surat_org']].filter(function (x) { return boleh_(u, x[3], 'l'); });
  if (jl.length) hasil.surat = jl.map(function (x) {
    var o = { jalur: x[0], Draf: 0, Ditinjau: 0, Disetujui: 0, Terkirim: 0 };
    DB.all('Surat').forEach(function (s) {
      if (s.arah !== x[1] || (x[2] && s.jalur !== x[2]) || String(s.dibuat_pada).slice(0, 4) !== tahun) return;
      var k = s.status === 'Diajukan' || s.status === 'Revisi' ? 'Ditinjau' : s.status === 'Arsip' || s.status === 'Diterima' || s.status === 'Didisposisi' ? 'Terkirim' : s.status; if (o[k] !== undefined) o[k]++;
    }); return o;
  });
  return hasil;
});

;
/* ===== DataContoh.gs ===== */
/* ============================================================================
 * DataContoh.gs — OPSIONAL. Jalankan isiDataContoh() sekali untuk mencoba
 *                 aplikasi dengan data contoh (anggota, kas, iuran, surat,
 *                 kegiatan, dokumen). Jangan dijalankan di database produksi.
 * ==========================================================================*/
function isiDataContoh() {
  if (!prop_('SPREADSHEET_ID')) throw new Error('Jalankan setupAppEnvironment() dulu.');
  kunci_(function () {
    if (DB.all('Users').length > 5) throw new Error('Database sudah berisi anggota. Data contoh dibatalkan.');
    var depan = ['I Made', 'I Ketut', 'Ni Luh', 'I Gede', 'Ni Made', 'I Wayan', 'Ni Komang', 'I Nyoman', 'Putu', 'Kadek', 'Komang', 'Dewa', 'Ayu', 'Agus', 'Dewi', 'Rina', 'Budi', 'Siti', 'Hendra', 'Fajar'];
    var belakang = ['Surya Pratama', 'Wulandari', 'Mahendra', 'Darmawan', 'Lestari', 'Suardika', 'Pratiwi', 'Saputra', 'Arsana', 'Wirawan', 'Kusuma', 'Santoso', 'Rahayu', 'Nugroho', 'Wijaya', 'Astuti', 'Permana', 'Yasa', 'Sudarma', 'Antara'];
    var unit = { UID: ['UID Bali', 'UPT Bali'], UP3S: ['UP3 Bali Selatan', 'ULP Kuta'], UP3T: ['UP3 Bali Timur', 'ULP Gianyar'], UP3U: ['UP3 Bali Utara', 'ULP Singaraja'], UP2D: ['UP2D Bali'] };
    var daerah = DAERAH_AWAL.map(function (d) { return d[0]; }), now = new Date(), users = [], fmt = function (d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); };
    // akun contoh per kedudukan (indeks → NIA PLN-DPW-0101, 0108, 0115, 0122, 0136, 0143, 0150); indeks 4 (0129) = anggota biasa
    var inti = { 0: ['Surya Atmaja', 'KETUA', 'UID'], 1: ['Rina Kusuma', 'SEKRETARIS', 'UP3T'], 2: ['Hendra Wijaya', 'BENDAHARA', 'UP3U'], 3: ['Ketut Suardika', 'KETUA_DPU', 'UP3T'],
      5: ['Made Prasetya', 'SUPERADMIN', 'UID'], 6: ['Luh Wulandari', 'SEKRETARIS_DPU', 'UP3T'], 7: ['Gede Mahendra', 'BENDAHARA_DPU', 'UP3T'] };
    var namaD = {}; DB.all('Daerah').forEach(function (x) { namaD[x.id] = x.nama; }); DAERAH_AWAL.forEach(function (x) { namaD[x[0]] = namaD[x[0]] || x[1]; });
    var jabatanContoh = function (role, dz) { var k = kedudukan_(role); return role === 'SUPERADMIN' ? 'Admin Sistem' : k.tingkat === 'DPU' ? k.label + ' ' + namaD[dz] : k.label; };
    for (var i = 0; i < 80; i++) {
      var ik = inti[i], d = ik ? ik[2] : daerah[i % daerah.length], nm = ik ? ik[0] : depan[i % depan.length] + ' ' + belakang[(i * 7) % belakang.length];
      var gab = new Date(now.getFullYear() - (i % 4 === 0 ? 1 : 0), now.getMonth() - (i % 9), 1 + (i % 27));
      users.push({ id: 'USR-C' + ('00' + i).slice(-3), nia: 'PLN-DPW-' + ('000' + (101 + i * 7)).slice(-4), nip: String(89000000 + i * 1373), nama: nm, email: 'anggota' + (i + 1) + '@contoh.id',
        no_wa: '0812' + ('0000000' + (3400000 + i * 977)).slice(-7), role: ik ? ik[1] : 'ANGGOTA', daerah_id: d, unit_kerja: unit[d][i % unit[d].length],
        jabatan: ik ? jabatanContoh(ik[1], d) : 'Anggota Biasa', status: !ik && i % 23 === 7 ? 'Cuti' : 'Aktif', terverifikasi: i % 11 === 5 ? '' : 'TRUE', bergabung: fmt(gab), password_hash: '', salt: '', wajib_ganti: 'TRUE', gagal_login: 0, dibuat_pada: sekarang_() });
    }
    DB.insert('Users', users);
    DB.insert('Pengurus', [['Surya Atmaja', 'Ketua DPW', 'Organisasi', 1, 'TRUE', 'USR-C000'], ['Budi Santoso', 'Wakil Ketua', 'Organisasi', 2, 'TRUE', ''], ['Rina Kusuma', 'Sekretaris DPW', 'Organisasi', 3, 'TRUE', 'USR-C001'],
      ['Hendra Wijaya', 'Bendahara DPW', 'Keuangan', 4, 'TRUE', 'USR-C002'], ['Dimas Pratama', 'Ketua Bidang Advokasi', 'Advokasi', 5, '', ''], ['Nadia Lestari', 'Ketua Bidang Humas', 'Humas', 6, '', ''],
      ['Agus Pratama', 'Wakil Sekretaris DPW', 'Organisasi', 7, '', ''], ['Dewi Lestari', 'Wakil Bendahara DPW', 'Keuangan', 8, '', ''], ['Ketut Suardika', 'Ketua Bidang Organisasi', 'Organisasi', 9, '', 'USR-C003']]
      .map(function (x, i) { return { id: 'PGR-C' + i, user_id: x[5], nama: x[0], nip: String(89041201 + i * 3011), jabatan: x[1], bidang: x[2], atasan_id: i === 0 ? '' : (i < 4 ? 'PGR-C0' : 'PGR-C1'), urutan: x[3], daerah_id: daerah[i % 5], mulai: '2025', selesai: '2029', kontak: '', inti: x[4], aktif: 'TRUE' }; }));
    // Kas 12 bulan
    var kas = [], kat = ['OPS', 'RAPAT', 'SOSIAL', 'ADVOKASI', 'KONSUMSI', 'DIKLAT', 'ATK'], ur = ['Biaya operasional sekretariat', 'Rapat pengurus', 'Santunan duka anggota', 'Pendampingan advokasi', 'Konsumsi rapat', 'Pelatihan anggota', 'Pengadaan ATK'];
    kas.push({ id: 'KAS-C000', tanggal: fmt(new Date(now.getFullYear() - 1, now.getMonth() - 1, 28)), jenis: 'masuk', akun_id: 'KAS', kategori_id: 'MASUKLAIN', uraian: 'Saldo awal pindahan buku lama', nominal: 25000000, daerah_id: '', sumber: 'impor', dibuat_oleh: 'sistem', dibuat_pada: sekarang_() });
    kas.push({ id: 'KAS-C001', tanggal: fmt(new Date(now.getFullYear() - 1, now.getMonth() - 1, 28)), jenis: 'masuk', akun_id: 'DANA', kategori_id: 'SOLID', uraian: 'Saldo awal dana solidaritas', nominal: 12000000, daerah_id: '', sumber: 'impor', dibuat_oleh: 'sistem', dibuat_pada: sekarang_() });
    for (var m = 11; m >= 0; m--) for (var k = 0; k < 4; k++) {
      var tg = new Date(now.getFullYear(), now.getMonth() - m, 3 + k * 6); if (tg > now) continue; var j = (m + k) % kat.length;
      kas.push({ id: 'KAS-C' + m + '-' + k, tanggal: fmt(tg), jenis: k === 0 ? 'masuk' : 'keluar', akun_id: k === 3 ? 'DANA' : 'KAS', kategori_id: k === 0 ? 'DONASI' : kat[j], uraian: k === 0 ? 'Donasi kegiatan anggota' : ur[j], nominal: k === 0 ? 2500000 : 350000 + ((m * 7 + k * 13) % 9) * 150000, daerah_id: k === 2 ? daerah[m % 5] : '', sumber: 'manual', dibuat_oleh: 'USR-C002', dibuat_pada: sekarang_() });
    }
    DB.insert('Kas', kas);
    // Tagihan bulanan 6 bulan terakhir
    var tagihan = [], bukti = [];
    for (var b = 5; b >= 0; b--) {
      var per = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - b, 1), tz_(), 'yyyy-MM');
      users.forEach(function (us, n) {
        var st = b >= 2 ? (n % 13 === 4 ? 'Terlambat' : 'Lunas') : b === 1 ? (n % 5 === 0 ? 'Terlambat' : 'Lunas') : (n % 3 === 0 ? 'Lunas' : n % 7 === 1 ? 'Menunggu' : 'Belum Bayar');
        var t = { id: 'TGH-C' + per.replace('-', '') + '-' + n, user_id: us.id, daerah_id: us.daerah_id, jenis_id: 'BULANAN', tipe: 'Bulanan', periode: per, kode: per, nama: 'Iuran Bulanan ' + labelPeriode_(per), jumlah_asal: 50000, potongan: 0, jumlah: 50000, alasan_potongan: '',
          status: st, terbit_pada: per + '-01 08:00:00', jatuh_tempo: per + '-10', lunas_pada: st === 'Lunas' ? per + '-08 10:00:00' : '', bukti_id: '', oleh: 'USR-C002', keterangan: '' };
        if (st === 'Menunggu') { var hb = ['Cocok', 'Perlu Cek Ulang', 'Cocok', 'Tidak Valid'][n % 4]; t.bukti_id = 'BKT-C' + n;
          bukti.push({ id: t.bukti_id, user_id: us.id, daerah_id: us.daerah_id, tagihan_ids: t.id, total: 50000, metode: 'Transfer', file_id: '', file_hash: 'contoh-' + n, ocr_nominal: hb === 'Tidak Valid' ? 25000 : 50000, ocr_tanggal: fmt(now), ocr_pengirim: hb === 'Perlu Cek Ulang' ? 'Budi S.' : us.nama, ocr_bank_tujuan: 'BRI', ocr_rekening: '000001000000501',
            ocr_ref: String(2412180000 + n), ocr_yakin: hb === 'Cocok' ? 0.94 : 0.81, ocr_penyedia: 'contoh', hasil: hb, alasan: hb === 'Cocok' ? '' : hb === 'Tidak Valid' ? 'Nominal: Kurang Rp 25.000' : 'Nama pengirim: Nama berbeda — kemungkinan ditransfer keluarga', status: 'Menunggu', diunggah_pada: sekarang_() }); }
        tagihan.push(t);
      });
    }
    DB.insert('Tagihan', tagihan); if (bukti.length) DB.insert('Bukti', bukti);
    // Surat
    var surat = [['Undangan Rapat Kerja Wilayah 2026', 'Undangan Rapat', 'Seluruh Ketua DPU', 'Disetujui'], ['Surat Tugas Kunjungan DPU UP3 Bali Timur', 'Surat Tugas', 'DPU UP3 BALI TIMUR', 'Diajukan'], ['Surat Edaran Iuran Akhir Tahun', 'Surat Edaran', 'Bendahara DPU', 'Draf']];
    DB.insert('Surat', surat.map(function (s, i) { return { id: 'SRT-C' + i, arah: 'keluar', jalur: 'organisasi', jenis: s[1], sifat: 'Biasa', nomor: s[3] === 'Disetujui' ? '001/DPW-BALI/ORG/' + BULAN_ROMAWI[now.getMonth()] + '/' + now.getFullYear() : '', perihal: s[0], tujuan: s[2], tembusan: '', tanggal: fmt(now),
      isi: 'Dengan hormat,\n\nSehubungan dengan ' + s[0].toLowerCase() + ', bersama ini kami sampaikan pemberitahuan kepada Bapak/Ibu.\n\nDemikian disampaikan, atas perhatiannya kami ucapkan terima kasih.', lampiran: '[]', status: s[3], pembuat: 'USR-C001', ttd2: 'USR-C001',
      disetujui_oleh: s[3] === 'Disetujui' ? 'USR-C000' : '', disetujui_pada: s[3] === 'Disetujui' ? sekarang_() : '', qr: s[3] === 'Disetujui' ? qrSig_('S.SRT-C' + i) : '', dibuat_pada: sekarang_(), diubah_pada: sekarang_() }; }));
    setProp_('NOSURAT_ORG_' + now.getFullYear(), 1);
    // Kegiatan
    DB.insert('Kegiatan', [['Rapat Kerja Wilayah (Rakerwil) ' + now.getFullYear(), 9, '09:00', '16:00', 'Aula Kantor Wilayah PLN Lt. 3', 'Surya Atmaja (Ketua DPW)', ''], ['Sosialisasi PKB & Hak Pekerja', 14, '10:00', '12:00', 'Ruang Rapat UP3 Bali Selatan', 'Rina Kusuma (Sekretaris)', 'Dibuka'],
      ['Evaluasi Laporan Keuangan Triwulan', -12, '09:00', '11:30', 'Kantor Sekretariat DPW', 'Hendra Wijaya (Bendahara)', ''], ['Rapat Koordinasi K3', -25, '14:00', '16:00', 'Aula UP3 Bali Utara', 'Ketut Suardika', '']]
      .map(function (x, i) { var t = new Date(now.getTime() + x[1] * 864e5); return { id: 'KGT-C' + i, judul: x[0], tanggal: fmt(t), jam_mulai: x[2], jam_selesai: x[3], lokasi: x[4], tingkat: 'DPW', daerah_id: '', pic: x[5], ringkasan: 'Agenda ' + x[0] + '.', pendaftaran: x[6], video: '[]', dibuat_oleh: 'USR-C001', dibuat_pada: sekarang_() }; }));
    DB.insert('Hadir', users.slice(0, 18).map(function (us, i) { return { id: 'HDR-C' + i, kegiatan_id: 'KGT-C' + (i % 4), user_id: us.id, status: 'Hadir', pada: sekarang_(), oleh: us.id }; }));
    audit_(USER_DARURAT, 'sistem', 'data-contoh', 'isiDataContoh', null, { anggota: users.length, kas: kas.length, tagihan: tagihan.length });
  });
  // Dokumen contoh (PDF kecil dibuat dari HTML)
  var dok = [['SK Pengurus', 'SK Pengangkatan Pengurus DPW Periode 2025–2029', '012/SK-DPW/SP-PLN/2025'], ['AD/ART & PKB', 'Anggaran Dasar & Anggaran Rumah Tangga Serikat Pekerja', '004/AD-ART/MUNAS/2024'], ['Peraturan Organisasi', 'Pedoman Pengelolaan Keuangan & Iuran DPW', '027/PO-KEU/DPW/2025'], ['Notulen Rapat', 'Notulen Rapat Pengurus Bulan Lalu', '089/NOT/DPW/2026']];
  var files = dok.map(function (d) { var b = Utilities.newBlob('<h2>' + d[1] + '</h2><p>Nomor: ' + d[2] + '</p><p>Dokumen contoh SIM-ORG DPW.</p>', 'text/html', 'x.html').getAs('application/pdf').setName(d[1] + '.pdf');
    var f = folderSub_('FOLDER_DOKUMEN', [d[0].replace(/[\/\\&]/g, '-')]).createFile(b); try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { } return { id: f.getId(), ukuran: b.getBytes().length }; });
  kunci_(function () { DB.insert('Dokumen', dok.map(function (d, i) { return { id: 'DOK-C' + i, kategori: d[0], judul: d[1], nomor: d[2], tahun: d[2].slice(-4), terbit: d[2].slice(-4) + '-02-14', versi: 1, status: 'Berlaku', induk_id: '', file_id: files[i].id, format: 'PDF', ukuran: files[i].ukuran, deskripsi: '', unduh: 0, oleh: 'USR-C001', pada: sekarang_() }; })); });
  Logger.log('✅ Data contoh dibuat: 80 anggota, kas 12 bulan, iuran 6 bulan, surat, kegiatan, dokumen.');
  Logger.log('   Akun contoh (sandi = SANDI AWAL dari log setup): Ketua PLN-DPW-0101 · Sekretaris PLN-DPW-0108 · Bendahara PLN-DPW-0115 · Pengurus DPU PLN-DPW-0122 · Anggota PLN-DPW-0129');
}

;
/* ===== Db.gs ===== */
/* ============================================================================
 * Db.gs — Mesin data turbo2: tabel penuh di memori, cache tabel berversi (L1)
 *         dengan write-through, unit-of-work (_PEND → flush_ blok setValues),
 *         lock pendek untuk tulis, dan log append-only.
 * ==========================================================================*/
var _SS = {}, _DB = {}, _PEND = {}, _LOGBUF = {};

function ss_(jenis) {
  jenis = jenis || 'DB';
  if (!_SS[jenis]) {
    var id = prop_(jenis === 'LOG' ? 'LOG_SPREADSHEET_ID' : 'SPREADSHEET_ID');
    if (!id) throw galat_('SETUP', 'Database belum disiapkan. Jalankan setupAppEnvironment() di editor Apps Script.');
    _SS[jenis] = SpreadsheetApp.openById(id);
  }
  return _SS[jenis];
}
function sheet_(t) {
  var def = TABEL[t]; if (!def) throw new Error('Tabel ' + t + ' tidak terdaftar.');
  var sh = ss_(def.db).getSheetByName(t);
  if (!sh) throw galat_('SETUP', 'Tab "' + t + '" tidak ada. Jalankan setupAppEnvironment() lagi (aman diulang).');
  return sh;
}
function keString_(v) {
  if (v instanceof Date) {
    var tz = tz_(), jam = Utilities.formatDate(v, tz, 'HH:mm');
    return v.getFullYear() < 1901 ? jam : Utilities.formatDate(v, tz, jam === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
  }
  return v;
}
function muatTabel_(t) {
  if (_DB[t]) return _DB[t];
  var key = 't_' + t + '_' + versi_('tab_' + t), hit = CacheX.get(key);
  if (hit) { _DB[t] = { head: hit.head, rows: hit.rows, n0: hit.rows.length, idx: null }; return _DB[t]; }
  var sh = sheet_(t), last = sh.getLastRow(), lastCol = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {}, kosong = true;
    head.forEach(function (h, j) { if (h) { o[h] = keString_(r[j]); if (o[h] !== '') kosong = false; } });
    if (kosong) o.__kosong = true; return o;
  });
  _DB[t] = { head: head, rows: rows, n0: rows.length, idx: null };
  CacheX.put(key, { head: head, rows: rows }, 3600);
  return _DB[t];
}
function indeks_(t) {
  var d = muatTabel_(t);
  if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (r.id !== '' && r.id != null) d.idx[r.id] = i; }); d.idxN = d.rows.length; }
  return d.idx;
}
function sel_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v)) v = "'" + v;
  if (typeof v === 'string' && v.length > 49000) v = v.slice(0, 49000);
  return v;
}
var DB = {
  all: function (t) { return muatTabel_(t).rows.filter(function (r) { return !r.__kosong; }); },
  get: function (t, id) { if (id === '' || id == null) return null; var i = indeks_(t)[id]; return i === undefined ? null : muatTabel_(t).rows[i]; },
  where: function (t, fn) { return this.all(t).filter(fn); },
  find: function (t, k, v) { var r = muatTabel_(t).rows; for (var i = 0; i < r.length; i++) if (!r[i].__kosong && String(r[i][k]) === String(v)) return r[i]; return null; },
  insert: function (t, rows) {
    var d = muatTabel_(t), p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    rows.forEach(function (r) { var o = {}; d.head.forEach(function (h) { if (h) o[h] = r[h] === undefined ? '' : r[h]; }); d.rows.push(o); p.tambah.push(o); });
    return rows;
  },
  update: function (t, id, patch) {
    var d = muatTabel_(t), i = indeks_(t)[id];
    if (i === undefined) throw galat_('NOT_FOUND', 'Data ' + id + ' tidak ditemukan.');
    Object.keys(patch).forEach(function (k) { if (d.head.indexOf(k) >= 0) d.rows[i][k] = patch[k]; });
    var p = _PEND[t] = _PEND[t] || { tambah: [], ubah: {} };
    if (i < d.n0) p.ubah[i] = 1;
    return d.rows[i];
  },
  /** Tulis ulang seluruh isi tab (untuk pembersihan berkala; di dalam lock). */
  replaceAll: function (t, rows) { var d = muatTabel_(t); d.rows = rows.slice(); d.idx = null; _PEND[t] = { tambah: [], ubah: {}, semua: true }; }
};
function logTambah_(t, rows) { _LOGBUF[t] = (_LOGBUF[t] || []).concat(rows); }
function bacaLog_(t, n) {
  var sh = sheet_(t), last = sh.getLastRow(), head = TABEL[t].kolom; if (last < 2) return [];
  var mulai = Math.max(2, last - n + 1), vals = sh.getRange(mulai, 1, last - mulai + 1, head.length).getValues();
  return vals.map(function (r) { var o = {}; head.forEach(function (h, j) { o[h] = keString_(r[j]); }); return o; }).reverse();
}

function flush_() {
  var ubahTab = [];
  Object.keys(_PEND).forEach(function (t) {
    var p = _PEND[t], d = _DB[t], sh = sheet_(t), head = d.head;
    var baris = function (r) { return head.map(function (c) { return c ? sel_(r[c]) : ''; }); };
    if (p.semua) {
      var maks = sh.getMaxRows(); if (maks > 1) sh.getRange(2, 1, maks - 1, head.length).clearContent();
      if (d.rows.length) { if (d.rows.length + 1 > maks) sh.insertRowsAfter(maks, d.rows.length + 1 - maks + 200); sh.getRange(2, 1, d.rows.length, head.length).setValues(d.rows.map(baris)); }
      d.n0 = d.rows.length; ubahTab.push(t); return;
    }
    var idx = Object.keys(p.ubah).map(Number).sort(function (a, b) { return a - b; }), i = 0;
    while (i < idx.length) {
      var a = idx[i], b = a;
      while (i + 1 < idx.length && idx[i + 1] - b <= 1) { i++; b = idx[i]; }
      sh.getRange(a + 2, 1, b - a + 1, head.length).setValues(d.rows.slice(a, b + 1).map(baris));
      i++;
    }
    if (p.tambah.length) {
      var mulai = d.n0 + 2, perlu = mulai + p.tambah.length - 1, mx = sh.getMaxRows();
      if (perlu > mx) sh.insertRowsAfter(mx, perlu - mx + 500);
      sh.getRange(mulai, 1, p.tambah.length, head.length).setValues(p.tambah.map(baris));
      d.n0 = d.rows.length;
    }
    ubahTab.push(t);
  });
  Object.keys(_LOGBUF).forEach(function (t) {
    var rows = _LOGBUF[t]; if (!rows.length) return;
    var sh = sheet_(t), head = TABEL[t].kolom, last = sh.getLastRow();
    sh.getRange(last + 1, 1, rows.length, head.length).setValues(rows.map(function (r) { return head.map(function (h) { return sel_(r[h]); }); }));
  });
  _LOGBUF = {};
  if (ubahTab.length) {
    naikkanVersi_(ubahTab.map(function (t) { return 'tab_' + t; }).concat(['data']));
    ubahTab.forEach(function (t) { var d = _DB[t]; CacheX.put('t_' + t + '_' + versi_('tab_' + t), { head: d.head, rows: d.rows }, 3600); });
  }
  _PEND = {};
  flushProp_();
}

function kunci_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw galat_('SERVER_BUSY', 'Server sedang sibuk. Mencoba ulang otomatis…');
  try { _DB = {}; _VERS = null; _PERAN = null; var r = fn(); flush_(); return r; }
  catch (e) { _PEND = {}; _DB = {}; _LOGBUF = {}; _PROP_UBAH = {}; _PROP_HAPUS = {}; throw e; }
  finally { l.releaseLock(); }
}
function kunciDanFlush_() { var l = LockService.getScriptLock(); if (!l.tryLock(15000)) return; try { flush_(); } finally { l.releaseLock(); } }

/* ---------- Hangatkan cache (dipanggil frontend saat dibuka & pemicu menit) ---------- */
function hangatkan_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (c.get(flag)) return 'lewati';
  c.put(flag, '1', lingkup === 'tick' ? 50 : 60);
  if (!prop_('SPREADSHEET_ID')) return 'belum-setup';
  ['Users', 'Peran', 'Pengaturan', 'Daerah', 'AkunKas', 'JenisIuran', 'Tagihan', 'Bukti', 'Kas', 'Pesan'].forEach(function (t) { try { muatTabel_(t); } catch (e) { } });
  return 'ok';
}

;
/* ===== Inbox.gs ===== */
/* ============================================================================
 * Inbox.gs — Kotak Masuk (pesan internal, surat masuk, disposisi, notifikasi
 *            sistem & iuran), Tugas Saya (manual + otomatis dari antrean),
 *            dan Catatan pribadi.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
function barisPesan_(m) {
  var lamp = []; try { lamp = JSON.parse(m.lampiran || '[]'); } catch (e) { }
  return { id: m.id, dari_id: m.dari_id, dari_nama: m.dari_nama, kategori: m.kategori, penting: benar_(m.penting), judul: m.judul, isi: m.isi, modul: m.modul, ref_id: m.ref_id,
    lampiran: lamp, dibaca: !!m.dibaca, diarsip: !!m.diarsip, pada: m.pada, inisial: inisial_(m.dari_nama) };
}
function tabPesan_(m, tab) {
  if (tab === 'arsip') return !!m.diarsip; if (m.diarsip) return false;
  if (tab === 'belum') return !m.dibaca; if (tab === 'surat') return m.kategori === 'Surat Masuk' || m.kategori === 'Surat';
  if (tab === 'disposisi') return m.kategori === 'Disposisi'; if (tab === 'sistem') return ['Sistem', 'Iuran'].indexOf(m.kategori) >= 0;
  return true;
}
def_('inbox.list', { diri: true }, function (u, p) {
  var milik = DB.where('Pesan', function (m) { return m.user_id === u.id; }), hitung = { semua: 0, belum: 0, surat: 0, disposisi: 0, sistem: 0, arsip: 0 };
  milik.forEach(function (m) { Object.keys(hitung).forEach(function (t) { if (tabPesan_(m, t)) hitung[t]++; }); });
  var rows = milik.filter(function (m) { return tabPesan_(m, p.tab || 'semua') && cocokCari_(p.q, [m.judul, m.dari_nama, m.isi]); })
    .sort(function (a, b) { return String(b.pada).localeCompare(String(a.pada)); }).slice(0, 200).map(barisPesan_);
  return { rows: rows, hitung: hitung };
});
def_('inbox.ringkas', { diri: true }, function (u) {
  var b = { inbox: DB.where('Pesan', function (m) { return m.user_id === u.id && !m.dibaca && !m.diarsip; }).length };
  if (boleh_(u, 'iuran', 'l')) { var dz = cakupanDaerah_(u, ''); b.validasi = DB.where('Bukti', function (x) { return x.status === 'Menunggu' && (!dz || x.daerah_id === dz); }).length; }
  return b;
});
function pesanMilik_(u, id) { var m = DB.get('Pesan', id); if (!m || m.user_id !== u.id) throw galat_('NOT_FOUND', 'Pesan tidak ditemukan.'); return m; }
def_('inbox.baca', { diri: true, tulis: true }, function (u, p) { var m = pesanMilik_(u, p.id); if (!m.dibaca) DB.update('Pesan', m.id, { dibaca: sekarang_() }); return { id: m.id }; });
def_('inbox.bacaSemua', { diri: true, tulis: true }, function (u) { var n = 0, now = sekarang_(); DB.all('Pesan').forEach(function (m) { if (m.user_id === u.id && !m.dibaca) { DB.update('Pesan', m.id, { dibaca: now }); n++; } }); return { dibaca: n }; });
def_('inbox.arsip', { diri: true, tulis: true }, function (u, p) { var m = pesanMilik_(u, p.id); DB.update('Pesan', m.id, { diarsip: p.batal ? '' : sekarang_(), dibaca: m.dibaca || sekarang_() }); return { id: m.id }; });
def_('inbox.kirim', { m: 'inbox', i: 'b', tulis: true }, function (u, p) {
  if (!teks_(p.judul)) throw galat_('VALIDATION', 'Perihal pesan wajib diisi.', { judul: 'Wajib' }); if (!teks_(p.isi)) throw galat_('VALIDATION', 'Isi pesan wajib diisi.', { isi: 'Wajib' });
  var ke = (p.ke || []).slice(0, 200);
  if (p.ke_peran) ke = ke.concat(DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && p.ke_peran.indexOf(r.role) >= 0; }).map(function (r) { return r.id; }));
  if (p.balas_id) { var asal = pesanMilik_(u, p.balas_id); if (asal.dari_id && asal.dari_id !== 'sistem') ke.push(asal.dari_id); }
  ke = ke.filter(function (id) { return id !== u.id && DB.get('Users', id); });
  if (!ke.length) throw galat_('VALIDATION', 'Pilih minimal satu penerima.', { ke: 'Wajib' });
  if (ke.length > 300) throw galat_('VALIDATION', 'Penerima terlalu banyak. Gunakan Blast WA di menu CRM untuk pengumuman massal.');
  pesanKe_(ke, { dari_id: u.id, dari_nama: u.nama, kategori: 'Pesan', penting: !!p.penting, judul: p.judul, isi: p.isi, modul: '', ref_id: p.balas_id || '' });
  audit_(u, 'inbox', 'kirim-pesan', ke.length + ' penerima', null, { judul: p.judul }); return { terkirim: ke.length };
});
def_('inbox.berkas', { diri: true }, function (u, p) {
  var m = pesanMilik_(u, p.id), lamp = []; try { lamp = JSON.parse(m.lampiran || '[]'); } catch (e) { }
  if (!lamp.some(function (l) { return l.id === p.file_id; })) throw galat_('FORBIDDEN', 'Berkas tidak terkait pesan ini.');
  return ambilBerkas_(p.file_id);
});

/* ---------- Tugas Saya ---------- */
var WARNA_TUGAS = ['#EF7E2B', '#B469BC', '#93B67E', '#58C3BA'];
def_('tugas.list', { diri: true }, function (u) {
  var h = hariIni_(), milik = DB.where('Tugas', function (t) { return t.user_id === u.id; });
  var buka = milik.filter(function (t) { return !benar_(t.beres); }).sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.mulai).localeCompare(String(b.mulai)); });
  var beres = milik.filter(function (t) { return benar_(t.beres); }).sort(function (a, b) { return String(b.beres_pada).localeCompare(String(a.beres_pada)); }).slice(0, 50);
  var otomatis = [];
  if (boleh_(u, 'iuran', 'h')) { var dz = cakupanDaerah_(u, ''), b = DB.where('Bukti', function (x) { return x.status === 'Menunggu' && (!dz || x.daerah_id === dz); }); var cek = b.filter(function (x) { return x.hasil !== 'Cocok'; }).length;
    if (b.length) otomatis.push({ id: 'auto-iuran', teks: 'Validasi ' + b.length + ' bukti iuran' + (cek ? ' (' + cek + ' perlu cek ulang)' : ''), warna: WARNA_TUGAS[0], tautan: '#/iuran', sumber: 'otomatis' }); }
  var jalur = []; if (boleh_(u, 'surat_org', 'h')) jalur.push('organisasi'); if (boleh_(u, 'surat_keu', 'h')) jalur.push('keuangan');
  if (jalur.length) { var s = DB.where('Surat', function (x) { return x.arah === 'keluar' && jalur.indexOf(x.jalur) >= 0 && (x.status === 'Diajukan' || x.status === 'Ditinjau'); }).length; if (s) otomatis.push({ id: 'auto-surat', teks: 'Tinjau ' + s + ' surat yang menunggu persetujuan', warna: WARNA_TUGAS[1], tautan: '#/surat?jalur=' + jalur[0], sumber: 'otomatis' }); }
  var rev = DB.where('Surat', function (x) { return x.pembuat === u.id && x.status === 'Revisi'; }).length; if (rev) otomatis.push({ id: 'auto-revisi', teks: 'Perbaiki ' + rev + ' surat yang diminta revisi', warna: WARNA_TUGAS[0], tautan: '#/surat', sumber: 'otomatis' });
  var disp = DB.where('Pesan', function (m) { return m.user_id === u.id && m.kategori === 'Disposisi' && !m.diarsip; }).length; if (disp) otomatis.push({ id: 'auto-disposisi', teks: 'Tindak lanjuti ' + disp + ' disposisi', warna: WARNA_TUGAS[3], tautan: '#/inbox?tab=disposisi', sumber: 'otomatis' });
  var f = function (t) { return { id: t.id, tanggal: String(t.tanggal).slice(0, 10), mulai: t.mulai, selesai: t.selesai, teks: t.teks, warna: t.warna, beres: benar_(t.beres), beres_pada: t.beres_pada, terlambat: String(t.tanggal) < h, sumber: t.sumber || 'manual', tautan: t.ref || '' }; };
  return { hari_ini: buka.map(f), selesai: beres.map(f), otomatis: otomatis };
});
def_('tugas.simpan', { diri: true, tulis: true }, function (u, p) {
  if (!teks_(p.teks)) throw galat_('VALIDATION', 'Keterangan tugas wajib diisi.', { teks: 'Wajib' });
  var data = { tanggal: teks_(p.tanggal, 10) || hariIni_(), mulai: teks_(p.mulai, 5), selesai: teks_(p.selesai, 5), teks: teks_(p.teks, 200), warna: WARNA_TUGAS.indexOf(p.warna) >= 0 ? p.warna : WARNA_TUGAS[DB.where('Tugas', function (t) { return t.user_id === u.id; }).length % 4] };
  if (p.id) { var t = DB.get('Tugas', p.id); if (!t || t.user_id !== u.id) throw galat_('NOT_FOUND', 'Tugas tidak ditemukan.'); DB.update('Tugas', p.id, data); return { id: p.id }; }
  data.id = idBaru_('TGS'); data.user_id = u.id; data.sumber = 'manual'; data.beres = ''; DB.insert('Tugas', [data]); return { id: data.id };
});
def_('tugas.status', { diri: true, tulis: true }, function (u, p) { var t = DB.get('Tugas', p.id); if (!t || t.user_id !== u.id) throw galat_('NOT_FOUND', 'Tugas tidak ditemukan.'); DB.update('Tugas', p.id, { beres: p.beres ? 'TRUE' : '', beres_pada: p.beres ? sekarang_() : '' }); return { id: p.id }; });
def_('tugas.hapus', { diri: true, tulis: true }, function (u, p) { var t = DB.get('Tugas', p.id); if (!t || t.user_id !== u.id) throw galat_('NOT_FOUND', 'Tugas tidak ditemukan.'); DB.update('Tugas', p.id, { user_id: '__hapus__' }); return { id: p.id }; });

/* ---------- Catatan pribadi ---------- */
def_('catatan.list', { diri: true }, function (u) { return DB.where('Catatan', function (c) { return c.user_id === u.id; }).sort(function (a, b) { return String(b.pada).localeCompare(String(a.pada)); }).slice(0, 100).map(function (c) { return { id: c.id, isi: c.isi, pada: c.pada }; }); });
def_('catatan.simpan', { diri: true, tulis: true }, function (u, p) {
  if (!teks_(p.isi)) throw galat_('VALIDATION', 'Catatan kosong.');
  if (p.id) { var c = DB.get('Catatan', p.id); if (!c || c.user_id !== u.id) throw galat_('NOT_FOUND', 'Catatan tidak ditemukan.'); DB.update('Catatan', p.id, { isi: teks_(p.isi, 3000), pada: sekarang_() }); return { id: p.id }; }
  var id = idBaru_('CTT'); DB.insert('Catatan', [{ id: id, user_id: u.id, isi: teks_(p.isi, 3000), pada: sekarang_() }]); return { id: id };
});
def_('catatan.hapus', { diri: true, tulis: true }, function (u, p) { var c = DB.get('Catatan', p.id); if (!c || c.user_id !== u.id) throw galat_('NOT_FOUND', 'Catatan tidak ditemukan.'); DB.update('Catatan', p.id, { user_id: '__hapus__' }); return { id: p.id }; });

;
/* ===== Iuran.gs ===== */
/* ============================================================================
 * Iuran.gs — Modul tagihan & pembayaran iuran (pola gas-tagihan-pembayaran):
 *   jenis iuran, input saldo manual, terbit banyak periode sekali klik (baris terpisah),
 *   1 bukti untuk banyak tagihan, OCR AI + aturan pencocokan, validasi
 *   semua-atau-tidak, kwitansi ber-QR HMAC, rekap tunggakan & pengingat.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
var ST_TERBUKA = ['Belum Bayar', 'Terlambat'];

function jatuhTempoDefault_(periode, tipe) {
  if (tipe === 'Bulanan' && /^\d{4}-\d{2}$/.test(periode)) { var h = ('0' + Math.min(28, Number(setelan_('JATUH_TEMPO_HARI', '10')) || 10)).slice(-2); return periode + '-' + h; }
  var d = new Date(); d.setDate(d.getDate() + 14); return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
}
function statusTagihan_(t) { if (t.status === 'Belum Bayar' && t.jatuh_tempo && String(t.jatuh_tempo).slice(0, 10) < hariIni_()) return 'Terlambat'; return t.status; }
function barisTagihan_(t, peta) {
  var us = peta.user[t.user_id] || {};
  return { id: t.id, user_id: t.user_id, nama_anggota: us.nama || '-', nia: us.nia || '', daerah_id: t.daerah_id, daerah: namaDaerah_(t.daerah_id), jenis_id: t.jenis_id, tipe: t.tipe,
    periode: t.periode, periode_label: t.tipe === 'Bulanan' ? labelPeriode_(t.periode) : t.nama, nama: t.nama, jumlah_asal: num_(t.jumlah_asal), potongan: num_(t.potongan),
    jumlah: num_(t.jumlah), status: statusTagihan_(t), jatuh_tempo: String(t.jatuh_tempo).slice(0, 10), lunas_pada: t.lunas_pada, bukti_id: t.bukti_id };
}
function petaUser_() { var m = {}; DB.all('Users').forEach(function (r) { m[r.id] = r; }); return { user: m }; }

/* ---------- Jenis iuran ---------- */
def_('iuran.jenis', { m: 'iuran', i: 'l' }, function () {
  var akun = {}; DB.all('AkunKas').forEach(function (a) { akun[a.id] = a.nama; });
  return DB.all('JenisIuran').map(function (j) { return { id: j.id, nama: j.nama, tipe: j.tipe, nominal: num_(j.nominal), akun_id: j.akun_id, akun: akun[j.akun_id] || j.akun_id, kategori_id: j.kategori_id, keterangan: j.keterangan, aktif: aktif_(j.aktif) }; });
});
def_('iuran.jenis.simpan', { m: 'iuran', i: 'u', tulis: true }, function (u, p) {
  var er = {}; if (!teks_(p.nama)) er.nama = 'Wajib'; if (!(num_(p.nominal) >= 0)) er.nominal = 'Angka'; if (!DB.get('AkunKas', p.akun_id)) er.akun_id = 'Pilih akun';
  if (Object.keys(er).length) throw galat_('VALIDATION', 'Periksa isian jenis iuran.', er);
  var data = { nama: teks_(p.nama, 80), tipe: p.tipe === 'Sekali' ? 'Sekali' : 'Bulanan', nominal: num_(p.nominal), akun_id: p.akun_id, kategori_id: p.kategori_id || 'IURAN', keterangan: teks_(p.keterangan, 200), aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
  if (p.id && DB.get('JenisIuran', p.id)) DB.update('JenisIuran', p.id, data); else { data.id = teks_(p.id).toUpperCase() || idBaru_('JNS'); DB.insert('JenisIuran', [data]); }
  audit_(u, 'iuran', 'jenis-iuran', data.id || p.id, null, data); return data;
});
/* ---------- Terbitkan tagihan ---------- */
def_('iuran.terbit', { m: 'iuran', i: 'b', tulis: true }, function (u, p) {
  var j = DB.get('JenisIuran', p.jenis_id); if (!j) throw galat_('VALIDATION', 'Pilih jenis iuran.', { jenis_id: 'Wajib' });
  var kodeList = j.tipe === 'Bulanan' ? (p.periode || []).filter(function (x) { return /^\d{4}-\d{2}$/.test(x); }).slice(0, 12) : [teks_(p.kode, 30) || (j.id + '-' + periodeIni_())];
  if (!kodeList.length) throw galat_('VALIDATION', 'Pilih minimal satu periode.', { periode: 'Wajib' });
  var nominal = p.nominal === '' || p.nominal == null ? num_(j.nominal) : num_(p.nominal);
  var dz = cakupanDaerah_(u, ''), target = DB.all('Users').filter(function (r) {
    if (r.status === 'Nonaktif') return false; if (dz && r.daerah_id !== dz) return false;
    if (p.sasaran === 'daerah') return (p.daerah_ids || []).indexOf(r.daerah_id) >= 0;
    if (p.sasaran === 'pilih') return (p.user_ids || []).indexOf(r.id) >= 0;
    return true;
  });
  var ada = {}; DB.all('Tagihan').forEach(function (t) { if (t.status !== 'Batal') ada[t.user_id + '|' + t.jenis_id + '|' + t.kode] = 1; });
  var baru = [], lewati = 0, total = 0, now = sekarang_(), perUser = {};
  target.forEach(function (r) {
    kodeList.forEach(function (kode) {
      if (ada[r.id + '|' + j.id + '|' + kode]) { lewati++; return; }
      var jml = Math.max(0, nominal);
      var t = { id: idBaru_('TGH'), user_id: r.id, daerah_id: r.daerah_id, jenis_id: j.id, tipe: j.tipe, periode: j.tipe === 'Bulanan' ? kode : periodeIni_(), kode: kode,
        nama: j.tipe === 'Bulanan' ? j.nama + ' ' + labelPeriode_(kode) : (teks_(p.nama, 80) || j.nama), jumlah_asal: nominal, potongan: 0, jumlah: jml, alasan_potongan: '',
        status: jml === 0 ? 'Gratis' : 'Belum Bayar', terbit_pada: now, jatuh_tempo: teks_(p.jatuh_tempo, 10) || jatuhTempoDefault_(kode, j.tipe), lunas_pada: '', bukti_id: '', oleh: u.id, keterangan: teks_(p.keterangan, 200) };
      baru.push(t); total += jml; (perUser[r.id] = perUser[r.id] || []).push(t);
    });
  });
  if (p.dry) return { akan_dibuat: baru.length, dilewati: lewati, anggota: Object.keys(perUser).length, total: total };
  if (baru.length > 6000) throw galat_('VALIDATION', 'Terlalu banyak tagihan sekaligus (' + baru.length + '). Terbitkan per daerah atau per 3 bulan.');
  if (baru.length) DB.insert('Tagihan', baru);
  antreNotif_('TAGIHAN_TERBIT', Object.keys(perUser).map(function (uid) {
    var ts = perUser[uid], jml = ts.reduce(function (a, t) { return a + t.jumlah; }, 0);
    return { user: DB.get('Users', uid), vars: { nama_tagihan: ts.map(function (t) { return t.nama; }).join(', '), jumlah: rupiah_(jml), jatuh_tempo: tglIndo_(ts[0].jatuh_tempo) }, ref: ts[0].id };
  }).filter(function (x) { return x.vars.jumlah !== 'Rp 0'; }));
  audit_(u, 'iuran', 'terbit', j.id, null, { periode: kodeList, dibuat: baru.length, dilewati: lewati, total: total });
  return { dibuat: baru.length, dilewati: lewati, anggota: Object.keys(perUser).length, total: total };
});

def_('iuran.tagihan', { m: 'iuran', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), peta = petaUser_(), per = p.periode || '';
  var rows = DB.all('Tagihan').filter(function (t) {
    if (t.status === 'Batal' && p.status !== 'Batal') return false;
    if (dz && t.daerah_id !== dz) return false; if (per && t.periode !== per) return false; if (p.jenis && t.jenis_id !== p.jenis) return false;
    if (p.status && statusTagihan_(t) !== p.status) return false;
    var us = peta.user[t.user_id] || {}; return cocokCari_(p.q, [us.nama, us.nia, t.nama]);
  }).map(function (t) { return barisTagihan_(t, peta); });
  var tung = tunggakanPerUser_(dz);
  rows.forEach(function (r) { r.tunggakan_bulan = (tung[r.user_id] || {}).bulan || 0; });
  rows.sort(function (a, b) { return String(b.periode).localeCompare(String(a.periode)) || String(a.nama_anggota).localeCompare(String(b.nama_anggota)); });
  var hasil = halaman_(rows, p, 50);
  hasil.kepatuhan = kepatuhanDaerah_(per || periodeIni_(), dz, p.jenis || 'BULANAN');
  hasil.ringkas = { belum: 0, tunggakan_2: 0 };
  rows.forEach(function (r) { if (ST_TERBUKA.indexOf(r.status) >= 0) hasil.ringkas.belum++; });
  Object.keys(tung).forEach(function (k) { if (tung[k].bulan > 2) hasil.ringkas.tunggakan_2++; });
  return hasil;
});

function kepatuhanDaerah_(periode, dz, jenis) {
  var m = {}; DB.all('Daerah').forEach(function (d) { if (!dz || d.id === dz) m[d.id] = { id: d.id, nama: d.nama, total: 0, lunas: 0, menunggu: 0, tunggak: 0, nominal_tunggak: 0 }; });
  DB.all('Tagihan').forEach(function (t) {
    if (t.status === 'Batal' || t.periode !== periode || (jenis && t.jenis_id !== jenis)) return;
    var o = m[t.daerah_id]; if (!o) return; o.total++;
    var st = statusTagihan_(t); if (st === 'Lunas' || st === 'Gratis') o.lunas++; else if (st === 'Menunggu') o.menunggu++; else { o.tunggak++; o.nominal_tunggak += num_(t.jumlah); }
  });
  return Object.keys(m).map(function (k) { var o = m[k]; o.persen = o.total ? Math.round(o.lunas / o.total * 100) : 0; return o; });
}
function tunggakanPerUser_(dz) {
  var m = {};
  DB.all('Tagihan').forEach(function (t) {
    if (dz && t.daerah_id !== dz) return; var st = statusTagihan_(t); if (ST_TERBUKA.indexOf(st) < 0) return;
    var o = m[t.user_id] = m[t.user_id] || { user_id: t.user_id, jumlah: 0, nominal: 0, bulan: 0, ids: [] };
    o.jumlah++; o.nominal += num_(t.jumlah); o.ids.push(t.id); if (st === 'Terlambat') o.bulan++;
  });
  return m;
}

def_('iuran.batal', { m: 'iuran', i: 'h', tulis: true }, function (u, p) {
  var n = 0, gagal = 0, dz = cakupanDaerah_(u, '');
  (p.ids || []).slice(0, 2000).forEach(function (id) {
    var t = DB.get('Tagihan', id); if (!t) return; if (dz && t.daerah_id !== dz) { gagal++; return; }
    if (['Belum Bayar', 'Terlambat', 'Gratis'].indexOf(t.status) < 0 || t.bukti_id) { gagal++; return; }
    DB.update('Tagihan', id, { status: 'Batal', keterangan: teks_('Dibatalkan: ' + (p.alasan || ''), 200) }); n++;
  });
  audit_(u, 'iuran', 'batal-tagihan', (p.ids || []).length + ' tagihan', null, { batal: n, ditolak: gagal });
  return { batal: n, ditolak: gagal };
});

/* ---------- Anggota: tagihan saya & unggah bukti ---------- */
def_('iuran.saya', { diri: true }, function (u) {
  var peta = petaUser_(), semua = DB.all('Tagihan').filter(function (t) { return t.user_id === u.id && t.status !== 'Batal'; }).map(function (t) { return barisTagihan_(t, peta); });
  semua.sort(function (a, b) { return String(b.periode).localeCompare(String(a.periode)) || String(b.jatuh_tempo).localeCompare(String(a.jatuh_tempo)); });
  var bukti = DB.all('Bukti').filter(function (b) { return b.user_id === u.id; }).sort(function (a, b) { return String(b.diunggah_pada).localeCompare(String(a.diunggah_pada)); }).slice(0, 20)
    .map(function (b) { return { id: b.id, total: num_(b.total), hasil: b.hasil, status: b.status, alasan: b.alasan, catatan: b.catatan, no_kwitansi: b.no_kwitansi, diunggah_pada: b.diunggah_pada, metode: b.metode }; });
  return { terbuka: semua.filter(function (t) { return ST_TERBUKA.indexOf(t.status) >= 0; }), riwayat: semua.slice(0, 36), bukti: bukti, rekening: setelanJson_('REKENING', []) };
});

def_('iuran.unggah', { diri: true, tulis: true, kunci: false }, function (u, p) {
  var ids = (p.tagihan_ids || []).slice(0, 24); if (!ids.length) throw galat_('VALIDATION', 'Pilih tagihan yang dibayar.');
  var uid = p.user_id && boleh_(u, 'iuran', 'h') ? p.user_id : u.id;
  var tg = ids.map(function (id) { var t = DB.get('Tagihan', id); if (!t || t.user_id !== uid) throw galat_('FORBIDDEN', 'Tagihan tidak valid.'); if (ST_TERBUKA.indexOf(statusTagihan_(t)) < 0) throw galat_('VALIDATION', t.nama + ' tidak sedang menunggu pembayaran.'); return t; });
  var total = tg.reduce(function (a, t) { return a + num_(t.jumlah); }, 0);
  var bulan = periodeIni_();
  var f = simpanBerkas_(p.file, 'FOLDER_BUKTI', [bulan.slice(0, 4), bulan.slice(5)], false);
  if (DB.find('Bukti', 'file_hash', f.hash)) { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { } throw galat_('VALIDATION', 'Bukti ini sudah pernah diunggah.'); }
  var ocr = bacaBuktiAI_(p.file);                          // UrlFetch di luar lock
  var user = DB.get('Users', uid) || {}, nilai = nilaiBukti_(ocr, total, user, tg);
  return kunci_(function () {
    tg.forEach(function (t) { var cur = DB.get('Tagihan', t.id); if (ST_TERBUKA.indexOf(statusTagihan_(cur)) < 0) throw galat_('VALIDATION', cur.nama + ' sudah diproses.'); });
    var b = { id: idBaru_('BKT'), user_id: uid, daerah_id: user.daerah_id || '', tagihan_ids: ids.join(','), total: total, metode: 'Transfer', file_id: f.id, file_hash: f.hash,
      ocr_nominal: ocr.nominal == null ? '' : ocr.nominal, ocr_tanggal: ocr.tanggal || '', ocr_pengirim: ocr.nama_pengirim || '', ocr_bank_tujuan: ocr.bank_tujuan || '', ocr_rekening: ocr.rekening_tujuan || '',
      ocr_ref: ocr.no_referensi || '', ocr_yakin: ocr.keyakinan == null ? '' : ocr.keyakinan, ocr_penyedia: ocr.penyedia || '', ocr_mentah: teks_(ocr.mentah, 2000), hasil: nilai.hasil, alasan: nilai.alasan,
      status: 'Menunggu', catatan: '', divalidasi_oleh: '', divalidasi_pada: '', no_kwitansi: '', diunggah_pada: sekarang_() };
    if (ocr.no_referensi && DB.where('Bukti', function (x) { return x.ocr_ref && String(x.ocr_ref) === String(ocr.no_referensi) && x.status !== 'Ditolak'; }).length) { b.hasil = 'Tidak Valid'; b.alasan = 'Nomor referensi sudah dipakai bukti lain.'; nilai.cek.push({ label: 'No. referensi unik', terbaca: String(ocr.no_referensi), seharusnya: 'Belum pernah dipakai', status: 'bad', catatan: 'Sudah dipakai bukti lain' }); }
    DB.insert('Bukti', [b]);
    tg.forEach(function (t) { DB.update('Tagihan', t.id, { status: 'Menunggu', bukti_id: b.id }); });
    audit_(u, 'iuran', 'unggah-bukti', b.id, null, { total: total, hasil: b.hasil });
    if (b.hasil === 'Cocok' && setelan_('AUTO_SETUJUI', 'off') === 'on') setujuiBukti_(b, { id: 'sistem', nama: 'Validasi Otomatis', role: 'SUPERADMIN' }, 'Disetujui otomatis (Cocok)');
    return { bukti_id: b.id, hasil: b.hasil, alasan: b.alasan, total: total, cek: nilai.cek, ocr: { nominal: ocr.nominal, tanggal: ocr.tanggal, pengirim: ocr.nama_pengirim, bank_tujuan: ocr.bank_tujuan, rekening: ocr.rekening_tujuan, ref: ocr.no_referensi, yakin: ocr.keyakinan, penyedia: ocr.penyedia, galat: ocr.galat }, status: DB.get('Bukti', b.id).status };
  });
});

/* ---------- Bendahara: antrean & validasi ---------- */
def_('iuran.antrean', { m: 'iuran', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), peta = petaUser_(), st = p.status || 'Menunggu', hitung = { Cocok: 0, 'Perlu Cek Ulang': 0, 'Tidak Valid': 0 };
  var rows = DB.all('Bukti').filter(function (b) {
    if (dz && b.daerah_id !== dz) return false; if (st !== 'Semua' && b.status !== st) return false;
    if (b.status === 'Menunggu' && hitung[b.hasil] !== undefined) hitung[b.hasil]++;
    if (p.hasil && b.hasil !== p.hasil) return false;
    var us = peta.user[b.user_id] || {}; return cocokCari_(p.q, [us.nama, us.nia, b.id]);
  }).sort(function (a, b) { return String(b.diunggah_pada).localeCompare(String(a.diunggah_pada)); }).slice(0, 300).map(function (b) {
    var us = peta.user[b.user_id] || {};
    return { id: b.id, user_id: b.user_id, nama: us.nama || '-', nia: us.nia || '', daerah: namaDaerah_(b.daerah_id), total: num_(b.total), hasil: b.hasil, alasan: b.alasan, status: b.status, metode: b.metode, diunggah_pada: b.diunggah_pada, jumlah_tagihan: String(b.tagihan_ids).split(',').filter(String).length, no_kwitansi: b.no_kwitansi };
  });
  return { rows: rows, hitung: hitung };
});

function detailBukti_(b) {
  var peta = petaUser_(), us = peta.user[b.user_id] || {}, tg = String(b.tagihan_ids).split(',').filter(String).map(function (id) { var t = DB.get('Tagihan', id); return t ? barisTagihan_(t, peta) : null; }).filter(Boolean);
  var ocr = { nominal: b.ocr_nominal === '' ? null : num_(b.ocr_nominal), tanggal: b.ocr_tanggal, nama_pengirim: b.ocr_pengirim, bank_tujuan: b.ocr_bank_tujuan, rekening_tujuan: b.ocr_rekening, no_referensi: b.ocr_ref, keyakinan: b.ocr_yakin === '' ? null : Number(b.ocr_yakin), penyedia: b.ocr_penyedia };
  var nilai = b.metode === 'Tunai' ? { cek: [] } : nilaiBukti_(ocr, num_(b.total), us, tg);
  return { id: b.id, user_id: b.user_id, nama: us.nama, nia: us.nia, daerah: namaDaerah_(b.daerah_id), total: num_(b.total), hasil: b.hasil, alasan: b.alasan, status: b.status, metode: b.metode, catatan: b.catatan,
    ocr: ocr, cek: nilai.cek, tagihan: tg, file_id: b.file_id, no_kwitansi: b.no_kwitansi, divalidasi_oleh: namaUser_(b.divalidasi_oleh), divalidasi_pada: b.divalidasi_pada, diunggah_pada: b.diunggah_pada };
}
def_('iuran.bukti', { diri: true }, function (u, p) {
  var b = DB.get('Bukti', p.id); if (!b) throw galat_('NOT_FOUND', 'Bukti tidak ditemukan.');
  if (b.user_id !== u.id) { wajib_(u, 'iuran', 'l'); var dz = cakupanDaerah_(u, ''); if (dz && b.daerah_id !== dz) throw galat_('FORBIDDEN', 'Di luar cakupan daerah Anda.'); }
  var d = detailBukti_(b);
  if (p.gambar !== false && b.file_id) { try { d.berkas = ambilBerkas_(b.file_id); } catch (e) { d.berkas = null; d.berkas_galat = 'Berkas bukti tidak dapat dibuka.'; } }
  return d;
});

function setujuiBukti_(b, u, catatan) {
  var tahun = hariIni_().slice(0, 4), no = 'KW-' + tahun + '-' + ('00000' + nomorBerikut_('SEQ_KW_' + tahun)).slice(-6), now = sekarang_(), user = DB.get('Users', b.user_id) || {};
  var perAkun = {}, nama = [];
  String(b.tagihan_ids).split(',').filter(String).forEach(function (id) {
    var t = DB.get('Tagihan', id); if (!t) return; DB.update('Tagihan', id, { status: 'Lunas', lunas_pada: now, bukti_id: b.id });
    var j = DB.get('JenisIuran', t.jenis_id) || {}, ak = j.akun_id || 'KAS', o = perAkun[ak] = perAkun[ak] || { jumlah: 0, kat: j.kategori_id || 'IURAN', nama: [] };
    o.jumlah += num_(t.jumlah); o.nama.push(t.nama); nama.push(t.nama);
  });
  Object.keys(perAkun).forEach(function (ak) {
    var o = perAkun[ak]; if (!o.jumlah) return;
    DB.insert('Kas', [{ id: idBaru_('KAS'), tanggal: hariIni_(), jenis: 'masuk', akun_id: ak, kategori_id: o.kat, uraian: o.nama.join(', ') + ' — ' + (user.nama || ''), nominal: o.jumlah,
      daerah_id: b.daerah_id, sumber: 'iuran', ref_id: no, bukti_id: b.id, dibuat_oleh: u.id, dibuat_pada: now }]);
  });
  DB.update('Bukti', b.id, { status: 'Disetujui', divalidasi_oleh: u.id, divalidasi_pada: now, no_kwitansi: no, catatan: teks_(catatan || '', 300) });
  antreNotif_('BAYAR_DISETUJUI', [{ user: user, vars: { nama_tagihan: nama.join(', '), jumlah: rupiah_(b.total), kwitansi: no }, ref: b.id }]);
  pesanKe_([b.user_id], { kategori: 'Iuran', judul: 'Pembayaran diterima — ' + no, isi: 'Pembayaran ' + nama.join(', ') + ' sebesar ' + rupiah_(b.total) + ' telah divalidasi. Kwitansi dapat diunduh di menu Iuran Saya.', modul: 'iuran', ref_id: b.id });
  audit_(u, 'iuran', 'setujui', b.id, null, { kwitansi: no, total: b.total });
  return no;
}
function tolakBukti_(b, u, alasan) {
  var user = DB.get('Users', b.user_id) || {}, nama = [];
  String(b.tagihan_ids).split(',').filter(String).forEach(function (id) { var t = DB.get('Tagihan', id); if (!t) return; nama.push(t.nama); DB.update('Tagihan', id, { status: 'Belum Bayar', bukti_id: '' }); });
  DB.update('Bukti', b.id, { status: 'Ditolak', divalidasi_oleh: u.id, divalidasi_pada: sekarang_(), catatan: teks_(alasan, 300) });
  antreNotif_('BAYAR_DITOLAK', [{ user: user, vars: { nama_tagihan: nama.join(', '), alasan: alasan }, ref: b.id }]);
  pesanKe_([b.user_id], { kategori: 'Iuran', penting: true, judul: 'Bukti pembayaran ditolak', isi: 'Bukti untuk ' + nama.join(', ') + ' belum dapat diterima. Alasan: ' + alasan + '. Silakan unggah ulang di menu Iuran Saya.', modul: 'iuran', ref_id: b.id });
  audit_(u, 'iuran', 'tolak', b.id, null, { alasan: alasan });
}

def_('iuran.validasi', { m: 'iuran', i: 'h', tulis: true }, function (u, p) {
  var b = DB.get('Bukti', p.id); if (!b) throw galat_('NOT_FOUND', 'Bukti tidak ditemukan.');
  if (b.status !== 'Menunggu') throw galat_('VALIDATION', 'Bukti ini sudah ' + b.status.toLowerCase() + ' oleh ' + namaUser_(b.divalidasi_oleh) + '.');
  var dz = cakupanDaerah_(u, ''); if (dz && b.daerah_id !== dz) throw galat_('FORBIDDEN', 'Di luar cakupan daerah Anda.');
  if (p.koreksi) {
    var k = p.koreksi, patch = {};
    if (k.nominal !== undefined && k.nominal !== '') patch.ocr_nominal = num_(k.nominal);
    if (k.tanggal) patch.ocr_tanggal = teks_(k.tanggal, 10); if (k.ref !== undefined) patch.ocr_ref = teks_(k.ref, 60);
    if (Object.keys(patch).length) { DB.update('Bukti', b.id, patch); audit_(u, 'iuran', 'koreksi-ocr', b.id, null, patch); }
  }
  if (p.aksi === 'tolak') { if (!teks_(p.alasan)) throw galat_('VALIDATION', 'Alasan penolakan wajib diisi.', { alasan: 'Wajib' }); tolakBukti_(b, u, teks_(p.alasan, 300)); return { status: 'Ditolak' }; }
  return { status: 'Disetujui', no_kwitansi: setujuiBukti_(b, u, p.catatan) };
});

def_('iuran.setujuiCocok', { m: 'iuran', i: 'h', tulis: true }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), n = 0, total = 0;
  DB.all('Bukti').filter(function (b) { return b.status === 'Menunggu' && b.hasil === 'Cocok' && (!dz || b.daerah_id === dz); }).slice(0, 150).forEach(function (b) { setujuiBukti_(b, u, 'Setujui massal (Cocok)'); n++; total += num_(b.total); });
  return { disetujui: n, total: total };
});

def_('iuran.tunai', { m: 'iuran', i: 'h', tulis: true }, function (u, p) {
  var ids = (p.tagihan_ids || []).slice(0, 24); if (!ids.length) throw galat_('VALIDATION', 'Pilih tagihan.');
  var tg = ids.map(function (id) { var t = DB.get('Tagihan', id); if (!t || t.user_id !== p.user_id || ST_TERBUKA.indexOf(statusTagihan_(t)) < 0) throw galat_('VALIDATION', 'Tagihan tidak valid atau sudah diproses.'); return t; });
  var user = DB.get('Users', p.user_id) || {}, total = tg.reduce(function (a, t) { return a + num_(t.jumlah); }, 0), dzT = cakupanDaerah_(u, '');
  if (dzT && user.daerah_id !== dzT) throw galat_('FORBIDDEN', 'Di luar cakupan daerah Anda.');
  var b = { id: idBaru_('BKT'), user_id: p.user_id, daerah_id: user.daerah_id || '', tagihan_ids: ids.join(','), total: total, metode: 'Tunai', hasil: 'Cocok', alasan: 'Pembayaran tunai dicatat ' + u.nama, status: 'Menunggu', diunggah_pada: sekarang_() };
  DB.insert('Bukti', [b]); var no = setujuiBukti_(DB.get('Bukti', b.id), u, teks_(p.catatan || 'Tunai', 300));
  return { bukti_id: b.id, no_kwitansi: no };
});

/* ---------- Rekap tunggakan & pengingat ---------- */
def_('iuran.rekap', { m: 'iuran', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), peta = petaUser_(), tung = tunggakanPerUser_(dz), per = p.periode || periodeIni_();
  var daerah = kepatuhanDaerah_(per, dz, p.jenis || 'BULANAN'), tot = { tagihan: 0, nominal: 0, tunggakan: 0, anggota_tunggak: 0, anggota_aktif: 0 };
  DB.all('Tagihan').forEach(function (t) { if (t.status === 'Batal' || (dz && t.daerah_id !== dz) || t.periode !== per) return; tot.tagihan++; tot.nominal += num_(t.jumlah); });
  tot.anggota_aktif = DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && (!dz || r.daerah_id === dz); }).length;
  var perDaerah = {};
  var daftar = Object.keys(tung).map(function (k) {
    var o = tung[k], us = peta.user[k] || {}; tot.tunggakan += o.nominal; tot.anggota_tunggak++;
    var pd = perDaerah[us.daerah_id] = perDaerah[us.daerah_id] || { nominal: 0, anggota: 0 }; pd.nominal += o.nominal; pd.anggota++;
    return { user_id: k, nama: us.nama || '-', nia: us.nia || '', no_wa: us.no_wa || '', daerah: namaDaerah_(us.daerah_id), daerah_id: us.daerah_id, jumlah: o.jumlah, nominal: o.nominal, bulan: o.bulan };
  }).sort(function (a, b) { return b.bulan - a.bulan || b.nominal - a.nominal; });
  daerah.forEach(function (d) { var pd = perDaerah[d.id] || {}; d.tunggakan_total = pd.nominal || 0; d.anggota_tunggak = pd.anggota || 0; });
  return { periode: per, total: tot, daerah: daerah, daftar: daftar.slice(0, 500) };
});

def_('iuran.ingatkan', { m: 'iuran', i: 'b', tulis: true }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), tung = tunggakanPerUser_(dz), hari = hariIni_(), n = 0, sudah = {};
  DB.all('ReminderLog').forEach(function (r) { if (String(r.pada).slice(0, 10) === hari && r.jenis === 'TUNGGAKAN') sudah[r.user_id] = 1; });
  var daftar = Object.keys(tung).filter(function (k) { return (!p.user_ids || p.user_ids.indexOf(k) >= 0) && !sudah[k]; }).map(function (k) {
    var o = tung[k]; n++;
    DB.insert('ReminderLog', [{ id: idBaru_('RML'), kunci: 'TUNGGAKAN|' + k + '|' + hari, tagihan_id: o.ids.join(','), user_id: k, jenis: 'TUNGGAKAN', pada: sekarang_() }]);
    return { user: DB.get('Users', k), vars: { jumlah_tagihan: o.jumlah, jumlah: rupiah_(o.nominal) }, ref: k };
  });
  var antre = antreNotif_('TUNGGAKAN', daftar);
  daftar.forEach(function (d) { if (d.user) pesanKe_([d.user.id], { kategori: 'Iuran', penting: true, judul: 'Pengingat tunggakan iuran', isi: 'Tercatat ' + d.vars.jumlah_tagihan + ' tagihan belum lunas dengan total ' + d.vars.jumlah + '. Mohon segera diselesaikan.', modul: 'iuran' }); });
  audit_(u, 'iuran', 'kirim-pengingat', dz || 'semua', null, { anggota: n, pesan: antre });
  return { anggota: n, pesan_antre: antre, wa_aktif: setelan_('NOTIF_WA_AKTIF') === 'on', email_aktif: setelan_('NOTIF_EMAIL_AKTIF') === 'on' };
});

/* ---------- Kwitansi ---------- */
function payloadKwitansi_(b) {
  var us = DB.get('Users', b.user_id) || {}, items = String(b.tagihan_ids).split(',').filter(String).map(function (id) { var t = DB.get('Tagihan', id) || {}; return { nama: t.nama, jumlah: num_(t.jumlah) }; });
  return { no: b.no_kwitansi, sig: qrSig_(b.no_kwitansi), tanggal: String(b.divalidasi_pada).slice(0, 10), nama: us.nama, nia: us.nia, daerah: namaDaerah_(b.daerah_id), items: items, total: num_(b.total), metode: b.metode,
    validator: namaUser_(b.divalidasi_oleh), dpw: setelan_('NAMA_DPW'), org: setelan_('NAMA_ORG'), alamat: setelan_('ALAMAT') };
}
def_('iuran.kwitansi', { diri: true }, function (u, p) {
  var b = DB.get('Bukti', p.bukti_id); if (!b || b.status !== 'Disetujui') throw galat_('NOT_FOUND', 'Kwitansi tidak tersedia.');
  if (b.user_id !== u.id) wajib_(u, 'iuran', 'l');
  return payloadKwitansi_(b);
});

/* ---------- Tugas harian (dipanggil pemicuHarian, di dalam lock) ---------- */
function tandaiTerlambat_() { var h = hariIni_(); DB.all('Tagihan').forEach(function (t) { if (t.status === 'Belum Bayar' && t.jatuh_tempo && String(t.jatuh_tempo).slice(0, 10) < h) DB.update('Tagihan', t.id, { status: 'Terlambat' }); }); }
function pengingatOtomatis_() {
  var h = hariIni_(), d3 = Utilities.formatDate(new Date(Date.now() + 3 * 864e5), tz_(), 'yyyy-MM-dd'), sudah = {};
  DB.all('ReminderLog').forEach(function (r) { sudah[r.kunci] = 1; });
  ['H3', 'H0'].forEach(function (jenis) {
    var tgl = jenis === 'H3' ? d3 : h, daftar = [];
    DB.all('Tagihan').forEach(function (t) {
      if (t.status !== 'Belum Bayar' || String(t.jatuh_tempo).slice(0, 10) !== tgl || sudah[jenis + '|' + t.id]) return;
      DB.insert('ReminderLog', [{ id: idBaru_('RML'), kunci: jenis + '|' + t.id, tagihan_id: t.id, user_id: t.user_id, jenis: jenis, pada: sekarang_() }]);
      daftar.push({ user: DB.get('Users', t.user_id), vars: { nama_tagihan: t.nama, jumlah: rupiah_(t.jumlah), jatuh_tempo: tglIndo_(t.jatuh_tempo) }, ref: t.id });
    });
    antreNotif_('PENGINGAT_' + jenis, daftar);
  });
  var menunggu = DB.where('Bukti', function (b) { return b.status === 'Menunggu'; }).length;
  if (menunggu) antreNotif_('BUKTI_MASUK', userDenganIzin_('iuran', 'h').map(function (id) { return { user: DB.get('Users', id), vars: { jumlah_bukti: menunggu }, ref: h }; }));
}

/* ---------- Input saldo manual ----------
 * Pengurus mengisi besaran saldo sebenarnya untuk satu akun kas pada suatu tanggal. Sistem menghitung selisih
 * terhadap saldo tercatat per tanggal itu, lalu mencatat selisihnya di Buku Kas sebagai "Penyesuaian Saldo"
 * (masuk bila bertambah, keluar bila berkurang), sehingga riwayat tetap utuh dan bisa diaudit. */
function saldoPerTanggal_(akunId, dz, tgl) {
  var s = 0;
  kasAktif_().forEach(function (r) {
    if (r.akun_id !== akunId || (dz && r.daerah_id !== dz)) return;
    if (tgl && String(r.tanggal).slice(0, 10) > tgl) return;
    s += (r.jenis === 'keluar' ? -1 : 1) * num_(r.nominal);
  });
  return s;
}
def_('iuran.saldo.info', { m: 'kas', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), peta = petaKas_();
  var riwayat = DB.all('Kas').filter(function (r) { return r.sumber === 'saldo-manual' && !benar_(r.dihapus) && (!dz || r.daerah_id === dz); })
    .sort(function (a, b) { return String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); }).slice(0, 50)
    .map(function (r) { return { id: r.id, tanggal: r.tanggal, akun: (peta.akun[r.akun_id] || {}).nama || r.akun_id, daerah: r.daerah_id ? namaDaerah_(r.daerah_id) : 'Seluruh DPW',
      perubahan: (r.jenis === 'keluar' ? -1 : 1) * num_(r.nominal), uraian: r.uraian, oleh: namaUser_(r.dibuat_oleh), pada: r.dibuat_pada }; });
  return { akun: saldoAkun_(dz).filter(function (a) { return peta.akun[a.id] && aktif_(peta.akun[a.id].aktif); }), riwayat: riwayat, daerah: dz || '' };
});
def_('iuran.saldo.atur', { m: 'kas', i: 'b', tulis: true }, function (u, p) {
  var tgl = teks_(p.tanggal, 10), akun = DB.get('AkunKas', p.akun_id), saldo = p.saldo === '' || p.saldo == null ? NaN : num_(p.saldo), er = {};
  if (!akun) er.akun_id = 'Pilih akun kas';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) er.tanggal = 'Tanggal wajib diisi';
  else if (tgl > hariIni_()) er.tanggal = 'Tanggal tidak boleh melewati hari ini';
  if (!(saldo >= 0)) er.saldo = 'Isi besaran saldo (angka, minimal 0)';
  if (Object.keys(er).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', er);
  if (u.role !== 'SUPERADMIN' && periodeDitutup_(tgl)) throw galat_('VALIDATION', 'Periode ' + labelPeriode_(tgl) + ' sudah tutup buku.', { tanggal: 'Periode sudah tutup buku' });
  var dz = cakupanDaerah_(u, p.daerah_id === 'DPW' ? '' : teks_(p.daerah_id));
  if (dz && !DB.get('Daerah', dz)) throw galat_('VALIDATION', 'Daerah tidak dikenal.', { daerah_id: 'Pilih daerah' });
  var sebelum = saldoPerTanggal_(akun.id, dz, tgl), selisih = saldo - sebelum;
  if (selisih === 0) throw galat_('VALIDATION', 'Saldo ' + akun.nama + ' per tanggal itu sudah ' + rupiah_(saldo) + '. Tidak ada yang perlu dicatat.', { saldo: 'Sama dengan saldo tercatat' });
  var kat = selisih > 0 ? 'SALDO' : 'SALDO_K';
  if (!DB.get('KasKategori', kat)) upgradeData_();
  var ket = teks_(p.keterangan, 200), data = { id: idBaru_('KAS'), tanggal: tgl, jenis: selisih > 0 ? 'masuk' : 'keluar', akun_id: akun.id, kategori_id: kat,
    uraian: 'Input saldo manual ' + akun.nama + ' menjadi ' + rupiah_(saldo) + (ket ? ' · ' + ket : ''), nominal: Math.abs(selisih), daerah_id: dz || '',
    sumber: 'saldo-manual', ref_id: '', bukti_id: '', dibuat_oleh: u.id, dibuat_pada: sekarang_() };
  DB.insert('Kas', [data]);
  audit_(u, 'kas', 'saldo-manual', data.id, { saldo: sebelum }, { saldo: saldo, akun: akun.id, daerah: dz || 'DPW', tanggal: tgl });
  return { id: data.id, akun: akun.nama, sebelum: sebelum, sesudah: saldo, selisih: selisih };
});

;
/* ===== Kas.gs ===== */
/* ============================================================================
 * Kas.gs — Buku kas (masuk/keluar per akun kas), soft delete + pulihkan,
 *          impor Excel (dicek ulang di server), rekonsiliasi & tutup buku,
 *          kategori dan akun kas.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
function namaDaerah_(id) { if (!id || id === 'DPW') return String(setelan_('NAMA_DPW', 'DPW')).toUpperCase(); var d = DB.get('Daerah', id); return d ? d.nama : id; }
function namaUser_(id) { if (id === 'darurat') return 'Akses Darurat'; if (id === 'sistem') return 'Sistem'; var r = DB.get('Users', id); return r ? r.nama : (id || '-'); }
function kasAktif_() { return DB.all('Kas').filter(function (r) { return !benar_(r.dihapus); }); }
function periodeDitutup_(tanggal) { var p = DB.get('KasPeriode', String(tanggal || '').slice(0, 7)); return !!(p && p.status === 'Ditutup'); }
function saldoAkun_(dz) {
  var akun = {}; DB.all('AkunKas').forEach(function (a) { akun[a.id] = { id: a.id, nama: a.nama, saldo: 0 }; });
  kasAktif_().forEach(function (r) { if (dz && r.daerah_id !== dz) return; var a = akun[r.akun_id] || (akun[r.akun_id] = { id: r.akun_id, nama: r.akun_id, saldo: 0 }); a.saldo += (r.jenis === 'keluar' ? -1 : 1) * num_(r.nominal); });
  return Object.keys(akun).map(function (k) { return akun[k]; });
}
function barisKas_(r, peta) {
  return { id: r.id, tanggal: r.tanggal, jenis: r.jenis, akun_id: r.akun_id, akun: (peta.akun[r.akun_id] || {}).nama || r.akun_id, kategori_id: r.kategori_id,
    kategori: (peta.kat[r.kategori_id] || {}).nama || r.kategori_id, uraian: r.uraian, nominal: num_(r.nominal), daerah_id: r.daerah_id, daerah: namaDaerah_(r.daerah_id),
    sumber: r.sumber || 'manual', ref_id: r.ref_id, bukti_id: r.bukti_id, dihapus: benar_(r.dihapus), alasan_hapus: r.alasan_hapus, oleh: namaUser_(r.dibuat_oleh), saldo: r._saldo };
}
function petaKas_() { var a = {}, k = {}; DB.all('AkunKas').forEach(function (x) { a[x.id] = x; }); DB.all('KasKategori').forEach(function (x) { k[x.id] = x; }); return { akun: a, kat: k }; }

def_('kas.list', { m: 'kas', i: 'l' }, function (u, p) {
  var dz = cakupanDaerah_(u, p.daerah), peta = petaKas_();
  var semua = DB.all('Kas').filter(function (r) { return (!dz || r.daerah_id === dz) && (!p.akun || r.akun_id === p.akun); });
  semua.sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.dibuat_pada).localeCompare(String(b.dibuat_pada)); });
  var s = 0; semua.forEach(function (r) { if (!benar_(r.dihapus)) { s += (r.jenis === 'keluar' ? -1 : 1) * num_(r.nominal); } r._saldo = s; });
  var dari = p.dari || '', sampai = p.sampai || '', masuk = 0, keluar = 0;
  var rows = semua.filter(function (r) {
    if (dari && String(r.tanggal) < dari) return false; if (sampai && String(r.tanggal).slice(0, 10) > sampai) return false;
    if (benar_(r.dihapus) && !p.terhapus) return false;
    if (p.jenis && r.jenis !== p.jenis) return false; if (p.kategori && r.kategori_id !== p.kategori) return false;
    if (!cocokCari_(p.q, [r.uraian, r.id, (peta.kat[r.kategori_id] || {}).nama || ''])) return false;
    if (!benar_(r.dihapus)) { if (r.jenis === 'keluar') keluar += num_(r.nominal); else masuk += num_(r.nominal); }
    return true;
  }).reverse().map(function (r) { return barisKas_(r, peta); });
  var hasil = halaman_(rows, p, 50);
  hasil.ringkas = { akun: saldoAkun_(dz), masuk: masuk, keluar: keluar, saldo: s };
  hasil.ditutup = DB.all('KasPeriode').filter(function (x) { return x.status === 'Ditutup'; }).map(function (x) { return x.id; });
  return hasil;
});

def_('kas.simpan', { m: 'kas', i: 'b', tulis: true, kunci: false }, function (u, p) {
  var f = p.lampiran && p.lampiran.data ? simpanBerkas_(p.lampiran, 'FOLDER_BUKTI', ['Kas', String(p.tanggal || '').slice(0, 4)], false) : null;
  return kunci_(function () {
    if (p.id) wajib_(u, 'kas', 'u');
    var tgl = teks_(p.tanggal, 10), nominal = num_(p.nominal), er = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) er.tanggal = 'Tanggal wajib diisi';
    if (['masuk', 'keluar'].indexOf(p.jenis) < 0) er.jenis = 'Pilih Masuk atau Keluar';
    if (!(nominal > 0)) er.nominal = 'Nominal harus lebih dari 0';
    if (!teks_(p.uraian)) er.uraian = 'Uraian wajib diisi';
    if (!DB.get('AkunKas', p.akun_id)) er.akun_id = 'Pilih akun kas';
    if (!DB.get('KasKategori', p.kategori_id)) er.kategori_id = 'Pilih kategori';
    if (Object.keys(er).length) throw galat_('VALIDATION', 'Periksa kembali isian yang ditandai.', er);
    if (u.role !== 'SUPERADMIN' && periodeDitutup_(tgl)) throw galat_('VALIDATION', 'Periode ' + labelPeriode_(tgl) + ' sudah tutup buku.');
    var dz = cakupanDaerah_(u, p.daerah_id); var data = { tanggal: tgl, jenis: p.jenis, akun_id: p.akun_id, kategori_id: p.kategori_id, uraian: teks_(p.uraian, 300), nominal: nominal, daerah_id: dz || (p.daerah_id === 'DPW' ? '' : teks_(p.daerah_id)) };
    if (f) data.bukti_id = f.id;
    if (p.id) {
      var lama = DB.get('Kas', p.id); if (!lama) throw galat_('NOT_FOUND', 'Transaksi tidak ditemukan.');
      if (lama.sumber === 'iuran') throw galat_('VALIDATION', 'Transaksi dari iuran diubah lewat menu Iuran & Validasi.');
      if (u.role !== 'SUPERADMIN' && periodeDitutup_(lama.tanggal)) throw galat_('VALIDATION', 'Periode transaksi ini sudah tutup buku.');
      var sebelum = JSON.parse(JSON.stringify(lama)); data.diubah_oleh = u.id; data.diubah_pada = sekarang_();
      DB.update('Kas', p.id, data); audit_(u, 'kas', 'ubah', p.id, sebelum, data); return { id: p.id };
    }
    data.id = idBaru_('KAS'); data.sumber = 'manual'; data.dibuat_oleh = u.id; data.dibuat_pada = sekarang_();
    DB.insert('Kas', [data]); audit_(u, 'kas', 'tambah', data.id, null, data);
    return { id: data.id };
  });
});

def_('kas.hapus', { m: 'kas', i: 'h', tulis: true }, function (u, p) {
  var r = DB.get('Kas', p.id); if (!r) throw galat_('NOT_FOUND', 'Transaksi tidak ditemukan.');
  if (!teks_(p.alasan)) throw galat_('VALIDATION', 'Alasan penghapusan wajib diisi.', { alasan: 'Wajib diisi' });
  if (u.role !== 'SUPERADMIN' && periodeDitutup_(r.tanggal)) throw galat_('VALIDATION', 'Periode transaksi ini sudah tutup buku.');
  if (r.sumber === 'iuran') throw galat_('VALIDATION', 'Transaksi dari iuran tidak bisa dihapus di sini. Batalkan validasinya di menu Iuran.');
  DB.update('Kas', p.id, { dihapus: 'TRUE', dihapus_oleh: u.id, dihapus_pada: sekarang_(), alasan_hapus: teks_(p.alasan, 300) });
  audit_(u, 'kas', 'hapus', p.id, { uraian: r.uraian, nominal: r.nominal }, { alasan: p.alasan });
  return { id: p.id };
});

def_('kas.pulihkan', { m: 'pengaturan', i: 'h', tulis: true }, function (u, p) {
  var r = DB.get('Kas', p.id); if (!r || !benar_(r.dihapus)) throw galat_('NOT_FOUND', 'Transaksi terhapus tidak ditemukan.');
  DB.update('Kas', p.id, { dihapus: '', dihapus_oleh: '', dihapus_pada: '', alasan_hapus: '' });
  audit_(u, 'kas', 'pulihkan', p.id); return { id: p.id };
});

/* Impor Excel: baris sudah divalidasi di browser, dicek ulang di sini. Maks 500 baris per panggilan. */
def_('kas.impor', { m: 'kas', i: 'b', tulis: true }, function (u, p) {
  var rows = (p.rows || []).slice(0, 500), hasil = { berhasil: 0, gagal: [], lewati: 0 };
  var kat = {}, akun = {}, dae = {}; DB.all('KasKategori').forEach(function (k) { kat[k.id.toLowerCase()] = k; kat[String(k.nama).toLowerCase()] = k; });
  DB.all('AkunKas').forEach(function (a) { akun[a.id.toLowerCase()] = a; akun[String(a.nama).toLowerCase()] = a; });
  DB.all('Daerah').forEach(function (d) { dae[d.id.toLowerCase()] = d.id; dae[String(d.kode).toLowerCase()] = d.id; dae[String(d.nama).toLowerCase()] = d.id; });
  var sidik = {}; kasAktif_().forEach(function (r) { sidik[r.tanggal + '|' + num_(r.nominal) + '|' + String(r.uraian).toLowerCase()] = 1; });
  var baru = [], now = sekarang_();
  rows.forEach(function (x, i) {
    var no = Number(x._baris) || i + 2, tgl = teks_(x.tanggal, 10), jenis = String(x.jenis || '').toLowerCase().trim(), nom = num_(x.nominal);
    var k = kat[String(x.kategori || '').toLowerCase().trim()], a = akun[String(x.akun || 'KAS').toLowerCase().trim()] || akun.kas;
    var dn = String(x.daerah || '').toLowerCase().trim(), d = !dn || /^dpw/.test(dn) ? '' : dae[dn];
    var salah = !/^\d{4}-\d{2}-\d{2}$/.test(tgl) ? 'Tanggal tidak valid' : ['masuk', 'keluar'].indexOf(jenis) < 0 ? 'Jenis harus masuk/keluar' : !(nom > 0) ? 'Nominal harus angka > 0' :
      !k ? 'Kategori tidak terdaftar' : !teks_(x.uraian) ? 'Uraian kosong' : d === undefined ? 'Daerah tidak dikenal' : !a ? 'Akun kas tidak dikenal' : (periodeDitutup_(tgl) ? 'Periode sudah tutup buku' : '');
    if (salah) { hasil.gagal.push({ baris: no, alasan: salah }); return; }
    var s = tgl + '|' + nom + '|' + teks_(x.uraian).toLowerCase(); if (sidik[s]) { hasil.lewati++; return; } sidik[s] = 1;
    baru.push({ id: idBaru_('KAS'), tanggal: tgl, jenis: jenis, akun_id: a.id, kategori_id: k.id, uraian: teks_(x.uraian, 300), nominal: nom, daerah_id: d, sumber: 'impor', dibuat_oleh: u.id, dibuat_pada: now });
  });
  if (baru.length) DB.insert('Kas', baru);
  hasil.berhasil = baru.length;
  DB.insert('ImporLog', [{ id: idBaru_('IMP'), jenis: 'kas', nama_file: teks_(p.nama_file, 120), total: rows.length, berhasil: baru.length, gagal: hasil.gagal.length, catatan: JSON.stringify(hasil.gagal.slice(0, 50)), oleh: u.id, pada: now }]);
  audit_(u, 'kas', 'impor', p.nama_file, null, { berhasil: baru.length, gagal: hasil.gagal.length, lewati: hasil.lewati });
  return hasil;
});

def_('kas.periode', { m: 'kas', i: 'l' }, function (u) {
  var per = {}; kasAktif_().forEach(function (r) { var k = String(r.tanggal).slice(0, 7); var o = per[k] = per[k] || { id: k, masuk: 0, keluar: 0 }; if (r.jenis === 'keluar') o.keluar += num_(r.nominal); else o.masuk += num_(r.nominal); });
  var kunci = Object.keys(per).sort(), s = 0;
  var tutup = {}; DB.all('KasPeriode').forEach(function (r) { tutup[r.id] = r; });
  return kunci.map(function (k) { s += per[k].masuk - per[k].keluar; var t = tutup[k] || {}; return { id: k, label: labelPeriode_(k), masuk: per[k].masuk, keluar: per[k].keluar, saldo: s, status: t.status || 'Terbuka', saldo_bank: t.saldo_bank === '' || t.saldo_bank == null ? null : num_(t.saldo_bank), selisih: t.selisih === '' || t.selisih == null ? null : num_(t.selisih), catatan: t.catatan || '', oleh: t.oleh ? namaUser_(t.oleh) : '', pada: t.pada || '' }; }).reverse();
});

def_('kas.periode.simpan', { m: 'kas', i: 'u', tulis: true }, function (u, p) {
  var id = teks_(p.periode, 7); if (!/^\d{4}-\d{2}$/.test(id)) throw galat_('VALIDATION', 'Periode tidak valid.');
  var lama = DB.get('KasPeriode', id);
  if (lama && lama.status === 'Ditutup' && p.tutup === false && u.role !== 'SUPERADMIN') throw galat_('FORBIDDEN', 'Hanya Superadmin yang dapat membuka kembali periode.');
  var s = 0; kasAktif_().forEach(function (r) { if (String(r.tanggal).slice(0, 7) <= id) s += (r.jenis === 'keluar' ? -1 : 1) * num_(r.nominal); });
  var bank = p.saldo_bank === '' || p.saldo_bank == null ? '' : num_(p.saldo_bank);
  var data = { saldo_bank: bank, saldo_sistem: s, selisih: bank === '' ? '' : bank - s, status: p.tutup ? 'Ditutup' : 'Terbuka', catatan: teks_(p.catatan, 300), oleh: u.id, pada: sekarang_() };
  if (lama) DB.update('KasPeriode', id, data); else { data.id = id; DB.insert('KasPeriode', [data]); }
  audit_(u, 'kas', p.tutup ? 'tutup-buku' : 'rekonsiliasi', id, null, data);
  return data;
});

def_('kas.kategori.simpan', { m: 'kas', i: 'u', tulis: true }, function (u, p) {
  if (!teks_(p.nama)) throw galat_('VALIDATION', 'Nama kategori wajib diisi.', { nama: 'Wajib' });
  var data = { nama: teks_(p.nama, 80), jenis: p.jenis === 'keluar' ? 'keluar' : 'masuk', aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
  if (p.id && DB.get('KasKategori', p.id)) DB.update('KasKategori', p.id, data); else { data.id = teks_(p.id) || idBaru_('KAT'); DB.insert('KasKategori', [data]); }
  audit_(u, 'kas', 'kategori', data.id || p.id, null, data); return data;
});
def_('kas.akun.simpan', { m: 'kas', i: 'u', tulis: true }, function (u, p) {
  if (!teks_(p.nama)) throw galat_('VALIDATION', 'Nama akun kas wajib diisi.', { nama: 'Wajib' });
  var data = { nama: teks_(p.nama, 80), keterangan: teks_(p.keterangan, 200), aktif: p.aktif === false ? 'FALSE' : 'TRUE' };
  if (p.id && DB.get('AkunKas', p.id)) DB.update('AkunKas', p.id, data); else { data.id = teks_(p.id).toUpperCase() || idBaru_('AKN'); data.urutan = DB.all('AkunKas').length + 1; DB.insert('AkunKas', [data]); }
  audit_(u, 'kas', 'akun-kas', data.id || p.id, null, data); return data;
});

;
/* ===== Notifikasi.gs ===== */
/* ============================================================================
 * Notifikasi.gs — Modul notifikasi WA (Fonnte) + Email + CRM Kontak
 *   (pola gas-notifikasi-wa-crm): antrean non-blocking, dua lapis saklar
 *   (kanal + matriks kejadian), normalisasi nomor 08…/62…, blast ber-batch
 *   dengan jeda, cek nomor WA terdaftar, opt-out, riwayat interaksi.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
function waAktif_() { return setelan_('NOTIF_WA_AKTIF', 'off') === 'on' && !!prop_('FONNTE_TOKEN'); }
function emailAktif_() { return setelan_('NOTIF_EMAIL_AKTIF', 'on') === 'on'; }
function matriksNotif_() { var m = setelanJson_('NOTIF_MATRIKS', {}); Object.keys(NOTIF_EVENTS).forEach(function (k) { if (!m[k]) m[k] = { wa: NOTIF_EVENTS[k].wa, email: NOTIF_EVENTS[k].email }; }); return m; }
function isiTemplate_(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (a, k) { return v[k] !== undefined && v[k] !== null ? String(v[k]) : ''; }); }

/** Masukkan notifikasi ke antrean (dipanggil di dalam lock bersama tulis utama). daftar: [{ user | penerima:{nama,hp,email}, vars, ref }] */
function antreNotif_(event, daftar) {
  try {
    var waOn = waAktif_(), emOn = emailAktif_(); if (!waOn && !emOn) return 0;
    var m = matriksNotif_()[event], ev = NOTIF_EVENTS[event]; if (!ev || !m || (!m.wa && !m.email)) return 0;
    var dasar = { dpw: setelan_('NAMA_DPW'), org: setelan_('NAMA_ORG'), link: setelan_('APP_URL') }, rows = [], now = sekarang_();
    var optOut = {}; DB.all('Kontak').forEach(function (k) { if (benar_(k.opt_out)) { if (k.no_wa) optOut[hp08_(k.no_wa)] = 1; if (k.email) optOut[String(k.email).toLowerCase()] = 1; } });
    (daftar || []).forEach(function (d) {
      var pn = d.penerima || (d.user ? { nama: d.user.nama, hp: d.user.no_wa, email: d.user.email } : null); if (!pn) return;
      var v = Object.assign({}, dasar, { nama: pn.nama || 'Bapak/Ibu' }, d.vars || {});
      if (waOn && m.wa && hpValid_(pn.hp) && !(event === 'BLAST' && optOut[hp08_(pn.hp)])) rows.push({ id: idBaru_('ANT'), kanal: 'WA', tujuan: hp62_(pn.hp), nama: pn.nama, subjek: '', pesan: isiTemplate_(ev.pesan, v), event: event, ref_id: d.ref || '', blast_id: d.blast || '', status: 'Antri', percobaan: 0, dibuat: now });
      if (emOn && m.email && emailValid_(pn.email)) rows.push({ id: idBaru_('ANT'), kanal: 'EMAIL', tujuan: String(pn.email).trim(), nama: pn.nama, subjek: isiTemplate_(ev.subjek, v), pesan: isiTemplate_(ev.pesan, v), event: event, ref_id: d.ref || '', blast_id: '', status: 'Antri', percobaan: 0, dibuat: now });
    });
    if (!rows.length) return 0;
    DB.insert('AntrianNotif', rows); setProp_('ANTRIAN_ADA', '1'); _NQ += rows.length;
    return rows.length;
  } catch (e) { console.error('antreNotif_ ' + event + ': ' + e.message); return 0; }
}

/* ---------- Pengiriman (di luar lock) ---------- */
function kirimWaBanyak_(daftar) {
  var token = prop_('FONNTE_TOKEN'); if (!token) return daftar.map(function () { return { ok: false, respon: 'Token Fonnte belum diisi' }; });
  try {
    var res = UrlFetchApp.fetch('https://api.fonnte.com/send', { method: 'post', muteHttpExceptions: true, headers: { Authorization: token },
      payload: { data: JSON.stringify(daftar.map(function (d) { return { target: d.target, message: d.message, delay: '2' }; })), countryCode: '62' } });
    var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
    if (res.getResponseCode() === 200 && j.status !== false) return daftar.map(function () { return { ok: true, respon: 'terkirim' }; });
    if (daftar.length === 1) return [{ ok: false, respon: teks_(j.reason || j.detail || res.getContentText(), 200) }];
  } catch (e) { if (daftar.length === 1) return [{ ok: false, respon: e.message }]; }
  // cadangan: kirim satu per satu secara paralel
  var req = daftar.map(function (d) { return { url: 'https://api.fonnte.com/send', method: 'post', muteHttpExceptions: true, headers: { Authorization: token }, payload: { target: d.target, message: d.message, countryCode: '62' } }; });
  return UrlFetchApp.fetchAll(req).map(function (r) { var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { } return { ok: r.getResponseCode() === 200 && j.status !== false, respon: teks_(j.reason || j.detail || 'ok', 200) }; });
}
function kirimEmail_(r) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, respon: 'Kuota email harian habis', tunda: true };
    MailApp.sendEmail({ to: r.tujuan, subject: r.subjek || setelan_('NAMA_DPW'), body: r.pesan, name: 'SIM-ORG ' + setelan_('NAMA_DPW'),
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#1E2433">' + String(r.pesan).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '<hr style="border:0;border-top:1px solid #E6EAF0"><small style="color:#8C95A5">' + setelan_('NAMA_DPW') + ' · ' + setelan_('NAMA_ORG') + '</small></div>' });
    return { ok: true, respon: 'terkirim' };
  } catch (e) { return { ok: false, respon: teks_(e.message, 200) }; }
}

/** Proses antrean non-blast. Dipanggil pemicu tiap menit dan notif.kuras dari frontend. */
function prosesAntrean_(maks) {
  if (prop_('ANTRIAN_ADA') !== '1') return 0;
  var c = CacheService.getScriptCache(); if (c.get('antrean_jalan')) return 0; c.put('antrean_jalan', '1', 60);
  try {
    var ambil = DB.all('AntrianNotif').filter(function (r) { return r.status === 'Antri' && !r.blast_id && Number(r.percobaan) < 3; }).slice(0, maks || 20);
    if (!ambil.length) { kunci_(function () { if (!DB.all('AntrianNotif').some(function (r) { return r.status === 'Antri' && !r.blast_id; })) setProp_('ANTRIAN_ADA', '0'); }); return 0; }
    var hasil = {}, wa = ambil.filter(function (r) { return r.kanal === 'WA'; });
    if (wa.length) { if (!waAktif_()) wa.forEach(function (r) { hasil[r.id] = { ok: false, respon: 'WA nonaktif', batal: true }; }); else kirimWaBanyak_(wa.map(function (r) { return { target: r.tujuan, message: r.pesan }; })).forEach(function (h, i) { hasil[wa[i].id] = h; }); }
    ambil.filter(function (r) { return r.kanal === 'EMAIL'; }).forEach(function (r) { hasil[r.id] = emailAktif_() ? kirimEmail_(r) : { ok: false, respon: 'Email nonaktif', batal: true }; });
    kunci_(function () {
      var now = sekarang_();
      Object.keys(hasil).forEach(function (id) { var cur = DB.get('AntrianNotif', id); if (!cur) return; var h = hasil[id], coba = (Number(cur.percobaan) || 0) + (h.tunda ? 0 : 1);
        DB.update('AntrianNotif', id, { status: h.ok ? 'Terkirim' : h.batal ? 'Batal' : coba >= 3 ? 'Gagal' : 'Antri', percobaan: coba, respon: h.respon, dikirim: h.ok ? now : '' }); });
      catatInteraksi_(ambil.filter(function (r) { return (hasil[r.id] || {}).ok; }));
    });
    return ambil.length;
  } finally { c.remove('antrean_jalan'); }
}
function catatInteraksi_(rows) {
  if (!rows.length) return; var peta = {}; DB.all('Kontak').forEach(function (k) { if (k.no_wa) peta['WA|' + hp62_(k.no_wa)] = k; if (k.email) peta['EMAIL|' + String(k.email).toLowerCase()] = k; });
  var now = sekarang_();
  rows.forEach(function (r) { var k = peta[r.kanal + '|' + String(r.tujuan).toLowerCase()]; if (!k) return;
    DB.update('Kontak', k.id, { jumlah_pesan: (Number(k.jumlah_pesan) || 0) + 1, terakhir: now });
    DB.insert('Interaksi', [{ id: idBaru_('INT'), kontak_id: k.id, kanal: r.kanal, arah: 'Keluar', ringkasan: (NOTIF_EVENTS[r.event] || {}).label || r.event, ref_id: r.ref_id, oleh: 'sistem', pada: now }]); });
}

def_('notif.kuras', { diri: true, tulis: true, kunci: false }, function () { return { diproses: prosesAntrean_(10) }; });

def_('notif.status', { m: 'crm', i: 'l' }, function () {
  var m = matriksNotif_(), hitung = { Antri: 0, Terkirim: 0, Gagal: 0, Batal: 0 }, semua = DB.all('AntrianNotif');
  semua.forEach(function (r) { if (hitung[r.status] !== undefined) hitung[r.status]++; });
  var kuota = null; try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) { }
  return { wa_aktif: setelan_('NOTIF_WA_AKTIF') === 'on', email_aktif: setelan_('NOTIF_EMAIL_AKTIF') === 'on', token_ada: !!prop_('FONNTE_TOKEN'), token: samarkan_(prop_('FONNTE_TOKEN')),
    kuota_email: kuota, hitung: hitung, kejadian: Object.keys(NOTIF_EVENTS).map(function (k) { return { id: k, label: NOTIF_EVENTS[k].label, wa: !!m[k].wa, email: !!m[k].email, template: NOTIF_EVENTS[k].pesan }; }),
    terakhir: semua.slice(-60).reverse().map(function (r) { return { id: r.id, kanal: r.kanal, tujuan: r.kanal === 'WA' ? String(r.tujuan).replace(/(\d{4})\d+(\d{3})/, '$1•••$2') : r.tujuan, nama: r.nama, event: r.event, status: r.status, respon: r.respon, dibuat: r.dibuat, dikirim: r.dikirim }; }) };
});
def_('notif.simpan', { m: 'crm', i: 'u', tulis: true }, function (u, p) {
  var set = function (k, v) { if (DB.get('Pengaturan', k)) DB.update('Pengaturan', k, { nilai: v }); else DB.insert('Pengaturan', [{ id: k, nilai: v, keterangan: (SETELAN_AWAL[k] || [])[1] || '' }]); };
  if (p.wa_aktif !== undefined) set('NOTIF_WA_AKTIF', p.wa_aktif ? 'on' : 'off');
  if (p.email_aktif !== undefined) set('NOTIF_EMAIL_AKTIF', p.email_aktif ? 'on' : 'off');
  if (p.matriks) { var m = {}; Object.keys(NOTIF_EVENTS).forEach(function (k) { var x = p.matriks[k] || {}; m[k] = { wa: !!x.wa, email: !!x.email }; }); set('NOTIF_MATRIKS', JSON.stringify(m)); }
  audit_(u, 'crm', 'ubah-notifikasi', 'NOTIF', null, { wa: p.wa_aktif, email: p.email_aktif }); return { ok: true };
});
def_('notif.tes', { m: 'crm', i: 'u' }, function (u, p) {
  var pesan = 'Tes notifikasi SIM-ORG ' + setelan_('NAMA_DPW') + ' — ' + sekarang_();
  if (p.kanal === 'EMAIL') { if (!emailValid_(p.tujuan)) throw galat_('VALIDATION', 'Email tujuan tidak valid.'); var e = kirimEmail_({ tujuan: p.tujuan, subjek: 'Tes notifikasi', pesan: pesan }); if (!e.ok) throw galat_('VALIDATION', 'Email gagal: ' + e.respon); return e; }
  if (!hpValid_(p.tujuan)) throw galat_('VALIDATION', 'Nomor WA tidak valid (format 08…).');
  var r = kirimWaBanyak_([{ target: hp62_(p.tujuan), message: pesan }])[0]; if (!r.ok) throw galat_('VALIDATION', 'WA gagal: ' + r.respon); return r;
});
def_('notif.ulang', { m: 'crm', i: 'u', tulis: true }, function (u, p) { var n = 0; DB.all('AntrianNotif').forEach(function (r) { if (r.status === 'Gagal' && (!p.ids || p.ids.indexOf(r.id) >= 0)) { DB.update('AntrianNotif', r.id, { status: 'Antri', percobaan: 0 }); n++; } }); if (n) setProp_('ANTRIAN_ADA', '1'); return { diulang: n }; });

/* ---------- CRM Kontak ---------- */
def_('crm.list', { m: 'crm', i: 'l' }, function (u, p) {
  var semua = DB.all('Kontak'), seg = {}, tag = {}, st = { Terdaftar: 0, 'Tidak Terdaftar': 0, 'Belum Dicek': 0 }, opt = 0;
  semua.forEach(function (k) { seg[k.segmen] = (seg[k.segmen] || 0) + 1; String(k.tag || '').split(',').map(function (t) { return t.trim(); }).filter(String).forEach(function (t) { tag[t] = (tag[t] || 0) + 1; });
    st[k.status_wa || 'Belum Dicek'] = (st[k.status_wa || 'Belum Dicek'] || 0) + 1; if (benar_(k.opt_out)) opt++; });
  var rows = semua.filter(function (k) {
    if (p.segmen && k.segmen !== p.segmen) return false; if (p.daerah && k.daerah_id !== p.daerah) return false;
    if (p.tag && String(k.tag).split(',').map(function (t) { return t.trim(); }).indexOf(p.tag) < 0) return false;
    if (p.status_wa && (k.status_wa || 'Belum Dicek') !== p.status_wa) return false; if (p.opt_out === true && !benar_(k.opt_out)) return false;
    return cocokCari_(p.q, [k.nama, k.no_wa, k.email, k.tag]);
  }).sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); }).map(function (k) { return { id: k.id, nama: k.nama, email: k.email, no_wa: k.no_wa, segmen: k.segmen, daerah: k.daerah_id ? namaDaerah_(k.daerah_id) : '', tag: k.tag, status_wa: k.status_wa || 'Belum Dicek', opt_out: benar_(k.opt_out), catatan: k.catatan, jumlah_pesan: Number(k.jumlah_pesan) || 0, terakhir: k.terakhir }; });
  var h = halaman_(rows, p, 50); h.segmen = seg; h.tag = tag; h.status_wa = st; h.opt_out = opt; h.total_semua = semua.length; return h;
});
def_('crm.sync', { m: 'crm', i: 'u', tulis: true }, function (u) {
  var peta = {}; DB.all('Kontak').forEach(function (k) { if (k.sumber === 'anggota') peta[k.ref_id] = k; });
  var now = sekarang_(), baru = [], ubah = 0;
  DB.all('Users').forEach(function (r) {
    var seg = r.status === 'Nonaktif' ? 'Nonaktif' : r.role === 'ANGGOTA' ? 'Anggota' : 'Pengurus', data = { nama: r.nama, email: String(r.email || '').toLowerCase(), no_wa: hp08_(r.no_wa), segmen: seg, daerah_id: r.daerah_id };
    var k = peta[r.id];
    if (k) { var beda = Object.keys(data).some(function (x) { return String(k[x]) !== String(data[x]); }); if (beda) { if (hp08_(k.no_wa) !== data.no_wa) data.status_wa = ''; data.diubah = now; DB.update('Kontak', k.id, data); ubah++; } }
    else baru.push(Object.assign({ id: idBaru_('KTK'), sumber: 'anggota', ref_id: r.id, tag: '', status_wa: '', opt_out: '', catatan: '', jumlah_pesan: 0, dibuat: now, diubah: now }, data));
  });
  if (baru.length) DB.insert('Kontak', baru);
  audit_(u, 'crm', 'sinkron', 'Kontak', null, { baru: baru.length, diperbarui: ubah }); return { baru: baru.length, diperbarui: ubah };
});
def_('crm.simpan', { m: 'crm', i: 'u', tulis: true }, function (u, p) {
  var k = DB.get('Kontak', p.id); if (!k) throw galat_('NOT_FOUND', 'Kontak tidak ditemukan.');
  var patch = { diubah: sekarang_() }; if (p.tag !== undefined) patch.tag = String(p.tag).split(',').map(function (t) { return teks_(t, 30); }).filter(String).join(', ');
  if (p.catatan !== undefined) patch.catatan = teks_(p.catatan, 500); if (p.opt_out !== undefined) patch.opt_out = p.opt_out ? 'YA' : '';
  DB.update('Kontak', p.id, patch); return { id: p.id };
});
def_('crm.cekWa', { m: 'crm', i: 'u', tulis: true, kunci: false }, function (u, p) {
  var token = prop_('FONNTE_TOKEN'); if (!token) throw galat_('VALIDATION', 'Token Fonnte belum diisi di Pengaturan → Integrasi.');
  var daftar = DB.all('Kontak').filter(function (k) { return hpValid_(k.no_wa) && (p.ids ? p.ids.indexOf(k.id) >= 0 : !k.status_wa); }).slice(0, 50);
  if (!daftar.length) return { dicek: 0 };
  var res = UrlFetchApp.fetch('https://api.fonnte.com/validate', { method: 'post', muteHttpExceptions: true, headers: { Authorization: token }, payload: { target: daftar.map(function (k) { return hp62_(k.no_wa); }).join(','), countryCode: '62' } });
  var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) { }
  if (j.status === false || !j.registered) throw galat_('VALIDATION', 'Fonnte menolak: ' + teks_(j.reason || res.getContentText(), 150));
  var reg = {}; (j.registered || []).forEach(function (n) { reg[String(n)] = 1; });
  return kunci_(function () { var now = sekarang_(), n = 0; daftar.forEach(function (k) { DB.update('Kontak', k.id, { status_wa: reg[hp62_(k.no_wa)] ? 'Terdaftar' : 'Tidak Terdaftar', cek_wa_pada: now }); n++; }); return { dicek: n, terdaftar: Object.keys(reg).length }; });
});
def_('crm.interaksi', { m: 'crm', i: 'l' }, function (u, p) { return DB.where('Interaksi', function (r) { return r.kontak_id === p.kontak_id; }).sort(function (a, b) { return String(b.pada).localeCompare(String(a.pada)); }).slice(0, 50).map(function (r) { return { kanal: r.kanal, arah: r.arah, ringkasan: r.ringkasan, oleh: namaUser_(r.oleh), pada: r.pada }; }); });
def_('crm.interaksi.simpan', { m: 'crm', i: 'b', tulis: true }, function (u, p) {
  if (!DB.get('Kontak', p.kontak_id) || !teks_(p.ringkasan)) throw galat_('VALIDATION', 'Isi ringkasan interaksi.');
  DB.insert('Interaksi', [{ id: idBaru_('INT'), kontak_id: p.kontak_id, kanal: teks_(p.kanal, 20) || 'Telepon', arah: p.arah === 'Masuk' ? 'Masuk' : 'Keluar', ringkasan: teks_(p.ringkasan, 500), ref_id: '', oleh: u.id, pada: sekarang_() }]);
  DB.update('Kontak', p.kontak_id, { terakhir: sekarang_() }); return { ok: true };
});

/* ---------- Blast WA ---------- */
def_('crm.blast', { m: 'crm', i: 'b', tulis: true }, function (u, p) {
  if (!teks_(p.judul) || !teks_(p.pesan)) throw galat_('VALIDATION', 'Isi judul dan pesan blast.', { pesan: 'Wajib' });
  if (!prop_('FONNTE_TOKEN')) throw galat_('VALIDATION', 'Token Fonnte belum diisi. Buka Pengaturan → Integrasi & Cadangan.');
  var s = p.sasaran || {}, target = DB.all('Kontak').filter(function (k) {
    if (benar_(k.opt_out) || !hpValid_(k.no_wa) || k.status_wa === 'Tidak Terdaftar') return false;
    if (s.segmen && k.segmen !== s.segmen) return false; if (s.daerah && k.daerah_id !== s.daerah) return false;
    if (s.tag && String(k.tag).split(',').map(function (t) { return t.trim(); }).indexOf(s.tag) < 0) return false; return true;
  });
  if (p.dry) return { penerima: target.length };
  if (!target.length) throw galat_('VALIDATION', 'Tidak ada kontak yang cocok dengan sasaran (opt-out dan nomor tidak terdaftar dikecualikan).');
  var id = idBaru_('BLW'), now = sekarang_(), batch = [10, 20, 50].indexOf(Number(p.batch)) >= 0 ? Number(p.batch) : Number(setelan_('BLAST_BATCH', '20')), jeda = Math.min(15, Math.max(3, Number(p.jeda) || Number(setelan_('BLAST_JEDA', '5'))));
  DB.insert('BlastWA', [{ id: id, judul: teks_(p.judul, 120), pesan: teks_(p.pesan, 2000), sasaran: JSON.stringify(s), total: target.length, terkirim: 0, gagal: 0, batch: batch, jeda: jeda, status: 'Berjalan', oleh: u.id, pada: now, selesai: '' }]);
  DB.insert('AntrianNotif', target.map(function (k) { return { id: idBaru_('ANT'), kanal: 'WA', tujuan: hp62_(k.no_wa), nama: k.nama, subjek: p.judul, pesan: isiTemplate_(p.pesan, { nama: k.nama, dpw: setelan_('NAMA_DPW'), link: setelan_('APP_URL') }), event: 'BLAST', ref_id: k.id, blast_id: id, status: 'Antri', percobaan: 0, dibuat: now }; }));
  audit_(u, 'crm', 'blast', id, null, { judul: p.judul, penerima: target.length }); return { id: id, penerima: target.length, batch: batch, jeda: jeda };
});
def_('crm.blast.list', { m: 'crm', i: 'l' }, function () { return DB.all('BlastWA').sort(function (a, b) { return String(b.pada).localeCompare(String(a.pada)); }).slice(0, 30).map(function (b) { return { id: b.id, judul: b.judul, total: Number(b.total) || 0, terkirim: Number(b.terkirim) || 0, gagal: Number(b.gagal) || 0, status: b.status, batch: b.batch, jeda: b.jeda, oleh: namaUser_(b.oleh), pada: b.pada, selesai: b.selesai }; }); });
def_('crm.blast.stop', { m: 'crm', i: 'h', tulis: true }, function (u, p) {
  var b = DB.get('BlastWA', p.id); if (!b || b.status !== 'Berjalan') throw galat_('VALIDATION', 'Blast tidak sedang berjalan.');
  DB.update('BlastWA', p.id, { status: 'Dihentikan', selesai: sekarang_() });
  DB.all('AntrianNotif').forEach(function (r) { if (r.blast_id === p.id && r.status === 'Antri') DB.update('AntrianNotif', r.id, { status: 'Batal' }); });
  return { status: 'Dihentikan' };
});
/** Dipanggil pemicu tiap menit: satu batch per blast, jeda antar pesan, berhenti sebelum batas waktu. */
function prosesBlast_() {
  if (!prop_('SPREADSHEET_ID')) return;
  var jalan = DB.all('BlastWA').filter(function (b) { return b.status === 'Berjalan'; }); if (!jalan.length) return;
  var t0 = Date.now();
  jalan.forEach(function (b) {
    if (Date.now() - t0 > 240000) return;
    var antre = DB.all('AntrianNotif').filter(function (r) { return r.blast_id === b.id && r.status === 'Antri'; }).slice(0, Number(b.batch) || 20), hasil = {};
    antre.forEach(function (r, i) { if (Date.now() - t0 > 240000) return; if (i) Utilities.sleep((Number(b.jeda) || 5) * 1000); hasil[r.id] = kirimWaBanyak_([{ target: r.tujuan, message: r.pesan }])[0]; });
    kunci_(function () {
      var ok = 0, gagal = 0, now = sekarang_();
      Object.keys(hasil).forEach(function (id) { var h = hasil[id]; DB.update('AntrianNotif', id, { status: h.ok ? 'Terkirim' : 'Gagal', percobaan: 1, respon: h.respon, dikirim: h.ok ? now : '' }); if (h.ok) ok++; else gagal++; });
      catatInteraksi_(antre.filter(function (r) { return (hasil[r.id] || {}).ok; }));
      var cur = DB.get('BlastWA', b.id), sisa = DB.all('AntrianNotif').some(function (r) { return r.blast_id === b.id && r.status === 'Antri'; });
      DB.update('BlastWA', b.id, { terkirim: (Number(cur.terkirim) || 0) + ok, gagal: (Number(cur.gagal) || 0) + gagal, status: sisa ? cur.status : 'Selesai', selesai: sisa ? '' : now });
    });
  });
}
function bersihkanAntreanLama_() {
  var batas = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), tz_(), 'yyyy-MM-dd'), rows = DB.all('AntrianNotif');
  var sisa = rows.filter(function (r) { return r.status === 'Antri' || String(r.dibuat).slice(0, 10) >= batas; });
  if (sisa.length < rows.length) DB.replaceAll('AntrianNotif', sisa);
}

;
/* ===== OcrAI.gs ===== */
/* ============================================================================
 * OcrAI.gs — Membaca bukti transfer dengan AI (Gemini utama, OpenRouter
 *            cadangan, OCR bawaan Drive sebagai pilihan terakhir) dan aturan
 *            pencocokan → Cocok / Perlu Cek Ulang / Tidak Valid.
 *            Kunci API hanya di Script Properties. AI tidak pernah menyetujui
 *            sendiri; keputusan akhir di Bendahara.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
var PROMPT_OCR = 'Anda membaca gambar bukti transfer bank atau e-wallet di Indonesia. Balas HANYA JSON valid dengan kunci: ' +
  '{"adalah_bukti_transfer": boolean, "nominal": angka rupiah tanpa titik/koma atau null, "tanggal": "YYYY-MM-DD" atau null, ' +
  '"nama_pengirim": teks atau null, "bank_asal": teks atau null, "bank_tujuan": teks atau null, "rekening_tujuan": digit nomor rekening/akun tujuan atau null, ' +
  '"nama_penerima": teks atau null, "no_referensi": nomor referensi/ID transaksi atau null, "keyakinan": angka 0 sampai 1}. ' +
  'Jangan menebak: isi null bila tidak terbaca. Nominal adalah jumlah yang ditransfer (bukan biaya admin).';

function bacaBuktiAI_(file) {
  var data = String(file.data || '').replace(/^data:[^,]+,/, ''), mime = file.mime || 'image/jpeg';
  var urutan = setelan_('AI_PENYEDIA', 'gemini') === 'openrouter' ? ['openrouter', 'gemini'] : ['gemini', 'openrouter'], galat = [];
  for (var i = 0; i < urutan.length; i++) {
    var pv = urutan[i], kunci = prop_(pv === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY');
    if (!kunci) { galat.push(pv + ': kunci belum diisi'); continue; }
    try { var o = pv === 'gemini' ? panggilGemini_(kunci, data, mime) : panggilOpenRouter_(kunci, data, mime); o.penyedia = pv; hitungAI_(); return normalOcr_(o); }
    catch (e) { galat.push(pv + ': ' + e.message); }
  }
  try { if (/^image\//.test(mime) || mime === 'application/pdf') { var t = ocrDrive_(data, mime); var o2 = uraiTeksBukti_(t); o2.penyedia = 'drive-ocr'; o2.mentah = t.slice(0, 2000); return normalOcr_(o2); } }
  catch (e) { galat.push('drive-ocr: ' + e.message); }
  return { penyedia: 'manual', keyakinan: 0, galat: galat.join(' · ') || 'AI tidak tersedia', nominal: null };
}
function hitungAI_() { try { var c = CacheService.getScriptCache(), k = 'ai_' + hariIni_(); c.put(k, String((Number(c.get(k)) || 0) + 1), 86400); } catch (e) { } }

function panggilGemini_(kunci, data, mime) {
  var model = setelan_('AI_MODEL_GEMINI', 'gemini-flash-latest');
  var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': kunci },
    payload: JSON.stringify({ contents: [{ parts: [{ text: PROMPT_OCR }, { inline_data: { mime_type: mime, data: data } }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
  });
  var kode = res.getResponseCode(), body = res.getContentText();
  if (kode !== 200) throw new Error('HTTP ' + kode + ' ' + body.slice(0, 160));
  var j = JSON.parse(body), teks = (((j.candidates || [])[0] || {}).content || {}).parts;
  teks = (teks || []).map(function (p) { return p.text || ''; }).join('');
  var o = jsonDariTeks_(teks); o.mentah = teks.slice(0, 2000); return o;
}
function panggilOpenRouter_(kunci, data, mime) {
  var model = setelan_('AI_MODEL_OR', 'google/gemini-2.5-flash'), url = 'data:' + mime + ';base64,' + data;
  var bagian = mime === 'application/pdf' ? { type: 'file', file: { filename: 'bukti.pdf', file_data: url } } : { type: 'image_url', image_url: { url: url } };
  var res = UrlFetchApp.fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + kunci, 'X-Title': 'SIM-ORG DPW' },
    payload: JSON.stringify({ model: model, temperature: 0, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT_OCR }, bagian] }] })
  });
  var kode = res.getResponseCode(), body = res.getContentText();
  if (kode !== 200) throw new Error('HTTP ' + kode + ' ' + body.slice(0, 160));
  var teks = ((((JSON.parse(body).choices || [])[0] || {}).message) || {}).content || '';
  if (Array.isArray(teks)) teks = teks.map(function (p) { return p.text || ''; }).join('');
  var o = jsonDariTeks_(teks); o.mentah = String(teks).slice(0, 2000); return o;
}
function jsonDariTeks_(t) { var m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('Balasan AI bukan JSON'); return JSON.parse(m[0]); }

/* OCR bawaan Google Drive (layanan lanjutan Drive v2), lalu ambil angka dengan pola sederhana. */
function ocrDrive_(data, mime) {
  if (typeof Drive === 'undefined' || !Drive.Files) throw new Error('layanan Drive belum aktif');
  var blob = Utilities.newBlob(Utilities.base64Decode(data), mime, 'ocr-bukti');
  var f = Drive.Files.insert({ title: 'ocr-bukti-sementara', mimeType: 'application/vnd.google-apps.document' }, blob, { ocr: true, ocrLanguage: 'id' });
  try {
    var url = (f.exportLinks || {})['text/plain'];
    return UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getContentText();
  } finally { try { DriveApp.getFileById(f.id).setTrashed(true); } catch (e) { } }
}
function uraiTeksBukti_(t) {
  var o = { adalah_bukti_transfer: /transfer|berhasil|sukses|rekening|ref|transaksi/i.test(t), keyakinan: 0.5 };
  var nom = (t.match(/Rp\.?\s?([\d.,]{4,})/i) || [])[1]; if (nom) o.nominal = num_(nom);
  var tgl = t.match(/(\d{1,2})[\s\/\-.]([A-Za-z]{3,}|\d{1,2})[\s\/\-.](\d{4})/);
  if (tgl) { var b = isNaN(tgl[2]) ? ['jan','feb','mar','apr','mei','jun','jul','agu','sep','okt','nov','des'].indexOf(tgl[2].slice(0, 3).toLowerCase().replace('may', 'mei').replace('aug', 'agu').replace('oct', 'okt').replace('dec', 'des')) + 1 : Number(tgl[2]); if (b > 0) o.tanggal = tgl[3] + '-' + ('0' + b).slice(-2) + '-' + ('0' + tgl[1]).slice(-2); }
  var ref = (t.match(/(?:ref(?:erensi)?|no\.?\s*transaksi|id\s*transaksi)[^\d]{0,12}(\d{6,})/i) || [])[1]; if (ref) o.no_referensi = ref;
  return o;
}
function normalOcr_(o) {
  var r = {};
  r.adalah_bukti_transfer = o.adalah_bukti_transfer !== false;
  r.nominal = o.nominal == null || o.nominal === '' ? null : num_(o.nominal);
  r.tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(o.tanggal || '')) ? o.tanggal : null;
  ['nama_pengirim', 'bank_asal', 'bank_tujuan', 'nama_penerima'].forEach(function (k) { r[k] = o[k] ? teks_(o[k], 80) : null; });
  r.rekening_tujuan = o.rekening_tujuan ? String(o.rekening_tujuan).replace(/[^\d]/g, '').slice(0, 30) || null : null;
  r.no_referensi = o.no_referensi ? teks_(o.no_referensi, 60).replace(/\s/g, '') : null;
  r.keyakinan = o.keyakinan == null ? null : Math.max(0, Math.min(1, Number(o.keyakinan) || 0));
  r.penyedia = o.penyedia; r.mentah = o.mentah || ''; r.galat = o.galat || '';
  return r;
}

/* ---------- Aturan pencocokan ---------- */
function miripNama_(a, b) {
  var t = function (s) { return String(s || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 3; }); };
  var x = t(a), y = t(b); if (!x.length || !y.length) return false;
  return x.some(function (w) { return y.some(function (v) { return v === w || (w.length >= 4 && v.indexOf(w) === 0) || (v.length >= 4 && w.indexOf(v) === 0); }); });
}
function nilaiBukti_(ocr, total, user, tagihan) {
  var cek = [], tol = num_(setelan_('OCR_TOLERANSI', '0')), ambang = Number(setelan_('OCR_AMBANG', '0.8')) || 0.8, maksHari = Number(setelan_('OCR_MAKS_HARI', '60')) || 60;
  var tambah = function (label, terbaca, seharusnya, st, cat) { cek.push({ label: label, terbaca: terbaca == null || terbaca === '' ? '—' : String(terbaca), seharusnya: seharusnya, status: st, catatan: cat || '' }); };
  if (ocr.penyedia === 'manual') { tambah('Pembacaan AI', ocr.galat || 'Tidak tersedia', 'Terbaca', 'warn', 'Periksa manual'); return { hasil: 'Perlu Cek Ulang', alasan: 'AI tidak dapat membaca bukti. Periksa manual.', cek: cek }; }
  if (ocr.adalah_bukti_transfer === false) tambah('Jenis gambar', 'Bukan bukti transfer', 'Bukti transfer', 'bad');
  // Nominal
  if (ocr.nominal == null) tambah('Nominal', null, rupiah_(total), 'warn', 'Tidak terbaca');
  else {
    var sel = ocr.nominal - total;
    if (Math.abs(sel) <= tol) tambah('Nominal', rupiah_(ocr.nominal), rupiah_(total), 'ok');
    else if (sel > 0) tambah('Nominal', rupiah_(ocr.nominal), rupiah_(total), 'warn', 'Lebih ' + rupiah_(sel));
    else if (-sel <= Math.max(10000, total * 0.1)) tambah('Nominal', rupiah_(ocr.nominal), rupiah_(total), 'warn', 'Kurang ' + rupiah_(-sel));
    else tambah('Nominal', rupiah_(ocr.nominal), rupiah_(total), 'bad', 'Kurang ' + rupiah_(-sel));
  }
  // Tanggal
  var periode = (tagihan[0] || {}).periode_label || labelPeriode_((tagihan[0] || {}).periode);
  if (!ocr.tanggal) tambah('Tanggal', null, periode, 'warn', 'Tidak terbaca');
  else {
    var umur = (new Date(hariIni_()) - new Date(ocr.tanggal)) / 864e5;
    tambah('Tanggal', tglIndo_(ocr.tanggal), periode || '≤ ' + maksHari + ' hari', umur < -1 ? 'warn' : umur > maksHari ? 'warn' : 'ok', umur < -1 ? 'Tanggal di masa depan' : umur > maksHari ? 'Lebih dari ' + maksHari + ' hari' : '');
  }
  // Rekening tujuan
  var rek = setelanJson_('REKENING', []), digit = rek.map(function (r) { return String(r.no || '').replace(/\D/g, ''); }).filter(String), label = rek.map(function (r) { return r.bank + ' ' + r.no; }).join(' / ');
  if (ocr.rekening_tujuan) {
    var ok = digit.some(function (d) { var a = ocr.rekening_tujuan, k = Math.min(a.length, d.length, 6); return k >= 4 && (a.slice(-k) === d.slice(-k) || a.indexOf(d) >= 0 || d.indexOf(a) >= 0); });
    tambah('Rekening tujuan', (ocr.bank_tujuan ? ocr.bank_tujuan + ' ' : '') + ocr.rekening_tujuan, label, ok ? 'ok' : 'bad', ok ? 'Sesuai' : 'Rekening berbeda');
  } else if (ocr.bank_tujuan || ocr.nama_penerima) {
    var cocokBank = rek.some(function (r) { return miripNama_(r.bank, ocr.bank_tujuan) || miripNama_(r.an, ocr.nama_penerima); });
    tambah('Rekening tujuan', ocr.bank_tujuan || ocr.nama_penerima, label, cocokBank ? 'ok' : 'warn', cocokBank ? 'Bank/penerima sesuai' : 'Tidak dapat dipastikan');
  } else tambah('Rekening tujuan', null, label, 'warn', 'Tidak terbaca');
  // Nomor referensi
  tambah('No. referensi', ocr.no_referensi, 'Unik', ocr.no_referensi ? 'ok' : 'warn', ocr.no_referensi ? '' : 'Tidak terbaca');
  // Nama pengirim
  if (ocr.nama_pengirim) { var m = miripNama_(ocr.nama_pengirim, user.nama); tambah('Nama pengirim', ocr.nama_pengirim, user.nama || '-', m ? 'ok' : 'warn', m ? '' : 'Nama berbeda — kemungkinan ditransfer keluarga'); }
  else tambah('Nama pengirim', null, user.nama || '-', 'warn', 'Tidak terbaca');
  // Keyakinan
  if (ocr.keyakinan != null) tambah('Keyakinan AI', String(ocr.keyakinan).replace('.', ','), '≥ ' + String(ambang).replace('.', ','), ocr.keyakinan >= ambang ? 'ok' : 'warn');
  var bad = cek.filter(function (c) { return c.status === 'bad'; }), warn = cek.filter(function (c) { return c.status === 'warn'; });
  var hasil = bad.length ? 'Tidak Valid' : warn.length ? 'Perlu Cek Ulang' : 'Cocok';
  var alasan = (bad.length ? bad : warn).map(function (c) { return c.label + (c.catatan ? ': ' + c.catatan : ''); }).join('; ');
  return { hasil: hasil, alasan: alasan, cek: cek };
}

def_('ai.tes', { m: 'pengaturan', i: 'u' }, function (u, p) {
  var pv = p.penyedia === 'openrouter' ? 'openrouter' : 'gemini', kunci = prop_(pv === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY');
  if (!kunci) throw galat_('VALIDATION', 'Kunci API ' + pv + ' belum diisi.');
  var t0 = Date.now();
  // gambar 1×1 piksel: cukup untuk menguji kunci & model
  var png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  try { var o = pv === 'gemini' ? panggilGemini_(kunci, png, 'image/png') : panggilOpenRouter_(kunci, png, 'image/png'); return { ok: true, penyedia: pv, model: setelan_(pv === 'gemini' ? 'AI_MODEL_GEMINI' : 'AI_MODEL_OR'), ms: Date.now() - t0, contoh: o }; }
  catch (e) { throw galat_('VALIDATION', 'Tes ' + pv + ' gagal: ' + e.message); }
});

;
/* ===== Organisasi.gs ===== */
/* ============================================================================
 * Organisasi.gs — Kegiatan (agenda, absensi, dokumentasi foto/video),
 *                 Dokumen Resmi (versi, unduh), Profil DPW & susunan pengurus.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
function statusKegiatan_(k) {
  var h = hariIni_(), t = String(k.tanggal).slice(0, 10);
  if (t > h) return k.pendaftaran === 'Dibuka' ? 'Pendaftaran Dibuka' : 'Terjadwal';
  if (t === h) { var jam = Utilities.formatDate(new Date(), tz_(), 'HH:mm'); if (k.jam_selesai && jam > String(k.jam_selesai)) return 'Selesai'; if (k.jam_mulai && jam < String(k.jam_mulai)) return 'Terjadwal'; return 'Berlangsung'; }
  return 'Selesai';
}
function barisKegiatan_(k, hadir, uid) {
  var h = hadir[k.id] || [];
  return { id: k.id, judul: k.judul, tanggal: String(k.tanggal).slice(0, 10), jam_mulai: k.jam_mulai, jam_selesai: k.jam_selesai, lokasi: k.lokasi, tingkat: k.tingkat || 'DPW',
    daerah_id: k.daerah_id, daerah: k.daerah_id ? namaDaerah_(k.daerah_id) : '', pic: k.pic, ringkasan: k.ringkasan, pendaftaran: k.pendaftaran, sampul_id: k.sampul_id,
    status: statusKegiatan_(k), peserta: h.length, contoh: h.slice(0, 3).map(function (x) { return inisial_(namaUser_(x.user_id)); }), saya_hadir: h.some(function (x) { return x.user_id === uid; }) };
}
function petaHadir_() { var m = {}; DB.all('Hadir').forEach(function (r) { if (r.status === 'Batal') return; (m[r.kegiatan_id] = m[r.kegiatan_id] || []).push(r); }); return m; }

def_('kegiatan.list', { m: 'kegiatan', i: 'l' }, function (u, p) {
  var hadir = petaHadir_(), bulan = periodeIni_(), dz = cakupanDaerah_(u, p.daerah);
  var semua = DB.all('Kegiatan').filter(function (k) { return k.pendaftaran !== 'Batal' && (!dz || !k.daerah_id || k.daerah_id === dz); }).map(function (k) { return barisKegiatan_(k, hadir, u.id); });
  var kpi = { bulan_ini: 0, akan: 0, selesai: 0 };
  semua.forEach(function (k) { if (k.tanggal.slice(0, 7) === bulan) { kpi.bulan_ini++; if (k.status === 'Selesai') kpi.selesai++; } if (k.status !== 'Selesai' && k.status !== 'Berlangsung') kpi.akan++; });
  var tab = p.tab || 'semua', rows = semua.filter(function (k) {
    if (tab === 'akan' && (k.status === 'Selesai' || k.status === 'Berlangsung')) return false;
    if (tab === 'berlangsung' && k.status !== 'Berlangsung') return false; if (tab === 'selesai' && k.status !== 'Selesai') return false;
    if (p.bulan && k.tanggal.slice(0, 7) !== p.bulan) return false;
    return cocokCari_(p.q, [k.judul, k.lokasi, k.pic]);
  });
  var h = hariIni_(); rows.sort(function (a, b) { var fa = a.tanggal >= h, fb = b.tanggal >= h; if (fa !== fb) return fa ? -1 : 1; return fa ? a.tanggal.localeCompare(b.tanggal) : b.tanggal.localeCompare(a.tanggal); });
  return { rows: rows.slice(0, 200), kpi: kpi };
});

def_('kegiatan.get', { m: 'kegiatan', i: 'l' }, function (u, p) {
  var k = DB.get('Kegiatan', p.id); if (!k || k.pendaftaran === 'Batal') throw galat_('NOT_FOUND', 'Kegiatan tidak ditemukan.');
  var hadir = petaHadir_(), d = barisKegiatan_(k, hadir, u.id), video = []; try { video = JSON.parse(k.video || '[]'); } catch (e) { }
  d.video = video;
  d.media = DB.where('KegiatanMedia', function (m) { return m.kegiatan_id === k.id && m.tipe !== 'hapus'; }).map(function (m) { return { id: m.id, tipe: m.tipe, file_id: m.file_id, tautan: m.tautan, keterangan: m.keterangan }; });
  d.hadir = (hadir[k.id] || []).map(function (x) { var r = DB.get('Users', x.user_id) || {}; return { user_id: x.user_id, nama: r.nama || x.user_id, daerah: namaDaerah_(r.daerah_id), status: x.status, pada: x.pada }; });
  d.boleh_ubah = boleh_(u, 'kegiatan', 'u'); return d;
});

def_('kegiatan.simpan', { m: 'kegiatan', i: 'b', tulis: true, kunci: false }, function (u, p) {
  var sampul = p.sampul && p.sampul.data ? simpanBerkas_(p.sampul, 'FOLDER_KEGIATAN', [String(p.tanggal || '').slice(0, 4), 'Sampul'], true) : null;
  return kunci_(function () {
    var er = {}; if (!teks_(p.judul)) er.judul = 'Wajib'; if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.tanggal || ''))) er.tanggal = 'Wajib'; if (!teks_(p.lokasi)) er.lokasi = 'Wajib';
    if (Object.keys(er).length) throw galat_('VALIDATION', 'Lengkapi data kegiatan.', er);
    var data = { judul: teks_(p.judul, 150), tanggal: p.tanggal, jam_mulai: teks_(p.jam_mulai, 5), jam_selesai: teks_(p.jam_selesai, 5), lokasi: teks_(p.lokasi, 150), tingkat: p.daerah_id ? 'Daerah' : 'DPW',
      daerah_id: cakupanDaerah_(u, p.daerah_id) || teks_(p.daerah_id), pic: teks_(p.pic, 120), ringkasan: teks_(p.ringkasan, 3000), pendaftaran: p.pendaftaran ? 'Dibuka' : '',
      video: JSON.stringify((p.video || []).filter(function (v) { return /^https?:\/\//.test(v); }).slice(0, 10)) };
    if (sampul) data.sampul_id = sampul.id;
    if (p.id) { wajib_(u, 'kegiatan', 'u'); if (!DB.get('Kegiatan', p.id)) throw galat_('NOT_FOUND', 'Kegiatan tidak ditemukan.'); DB.update('Kegiatan', p.id, data); audit_(u, 'kegiatan', 'ubah', p.id, null, data); return { id: p.id }; }
    data.id = idBaru_('KGT'); data.dibuat_oleh = u.id; data.dibuat_pada = sekarang_(); DB.insert('Kegiatan', [data]);
    audit_(u, 'kegiatan', 'tambah', data.id, null, { judul: data.judul });
    if (p.umumkan) antreNotif_('KEGIATAN_BARU', DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && (!data.daerah_id || r.daerah_id === data.daerah_id); }).map(function (r) { return { user: r, vars: { judul: data.judul, tanggal: tglIndo_(data.tanggal), jam: data.jam_mulai || '-', lokasi: data.lokasi }, ref: data.id }; }));
    return { id: data.id };
  });
});
def_('kegiatan.hapus', { m: 'kegiatan', i: 'h', tulis: true }, function (u, p) { DB.update('Kegiatan', p.id, { pendaftaran: 'Batal' }); audit_(u, 'kegiatan', 'hapus', p.id); return { id: p.id }; });

def_('kegiatan.media', { m: 'kegiatan', i: 'b', tulis: true, kunci: false }, function (u, p) {
  var k = DB.get('Kegiatan', p.kegiatan_id); if (!k) throw galat_('NOT_FOUND', 'Kegiatan tidak ditemukan.');
  var f = simpanBerkas_(p.file, 'FOLDER_KEGIATAN', [String(k.tanggal).slice(0, 4), String(k.tanggal).slice(0, 10) + ' ' + teks_(k.judul, 60).replace(/[\/\\]/g, '-')], true);
  return kunci_(function () {
    var row = { id: idBaru_('MED'), kegiatan_id: k.id, tipe: 'foto', file_id: f.id, tautan: '', keterangan: teks_(p.keterangan, 200), oleh: u.id, pada: sekarang_() };
    DB.insert('KegiatanMedia', [row]); if (!DB.get('Kegiatan', k.id).sampul_id) DB.update('Kegiatan', k.id, { sampul_id: f.id });
    return { id: row.id, file_id: f.id };
  });
});
def_('kegiatan.media.hapus', { m: 'kegiatan', i: 'h', tulis: true }, function (u, p) {
  var m = DB.get('KegiatanMedia', p.id); if (!m) throw galat_('NOT_FOUND', 'Foto tidak ditemukan.');
  DB.update('KegiatanMedia', p.id, { tipe: 'hapus' }); try { DriveApp.getFileById(m.file_id).setTrashed(true); } catch (e) { }
  return { id: p.id };
});
def_('kegiatan.absen', { diri: true, tulis: true }, function (u, p) {
  var k = DB.get('Kegiatan', p.kegiatan_id); if (!k || k.pendaftaran === 'Batal') throw galat_('NOT_FOUND', 'Kegiatan tidak ditemukan.');
  var uid = p.user_id && p.user_id !== u.id ? (wajib_(u, 'kegiatan', 'u'), p.user_id) : u.id;
  if (uid === u.id && !boleh_(u, 'kegiatan', 'u')) { var st = statusKegiatan_(k); if (st === 'Selesai' && String(k.tanggal).slice(0, 10) < hariIni_()) throw galat_('VALIDATION', 'Absensi kegiatan ini sudah ditutup.'); }
  var ada = DB.where('Hadir', function (r) { return r.kegiatan_id === k.id && r.user_id === uid && r.status !== 'Batal'; })[0];
  if (ada && p.status === 'Batal') { DB.update('Hadir', ada.id, { status: 'Batal' }); return { hadir: false }; }
  if (ada) return { hadir: true };
  DB.insert('Hadir', [{ id: idBaru_('HDR'), kegiatan_id: k.id, user_id: uid, status: p.status === 'Izin' ? 'Izin' : 'Hadir', pada: sekarang_(), oleh: u.id }]);
  return { hadir: true };
});

/* ---------- Dokumen resmi ---------- */
var KATEGORI_DOK = ['SK Pengurus', 'AD/ART & PKB', 'Peraturan Organisasi', 'Berita Acara', 'Notulen Rapat', 'SOP'];
function barisDok_(d) { return { id: d.id, kategori: d.kategori, judul: d.judul, nomor: d.nomor, tahun: d.tahun, terbit: String(d.terbit).slice(0, 10), versi: Number(d.versi) || 1, status: d.status, induk_id: d.induk_id, file_id: d.file_id, format: d.format, ukuran: ukuranLabel_(d.ukuran), deskripsi: d.deskripsi, unduh: Number(d.unduh) || 0, oleh: namaUser_(d.oleh), pada: d.pada }; }
def_('dokumen.list', { m: 'dokumen', i: 'l' }, function (u, p) {
  var semua = DB.all('Dokumen').filter(function (d) { return d.status !== 'Dihapus'; }), hitung = { Semua: 0 }, tahun = {};
  KATEGORI_DOK.forEach(function (k) { hitung[k] = 0; });
  semua.forEach(function (d) { hitung.Semua++; hitung[d.kategori] = (hitung[d.kategori] || 0) + 1; if (d.tahun) tahun[d.tahun] = 1; });
  var rows = semua.filter(function (d) { return (!p.kategori || p.kategori === 'Semua' || d.kategori === p.kategori) && (!p.tahun || String(d.tahun) === String(p.tahun)) && (p.arsip || d.status === 'Berlaku' || p.kategori) && cocokCari_(p.q, [d.judul, d.nomor, d.deskripsi]); })
    .sort(function (a, b) { return (a.status === 'Berlaku' ? 0 : 1) - (b.status === 'Berlaku' ? 0 : 1) || String(b.terbit).localeCompare(String(a.terbit)); }).map(barisDok_);
  return { rows: rows, hitung: hitung, kategori: KATEGORI_DOK, tahun: Object.keys(tahun).sort().reverse() };
});
def_('dokumen.unggah', { m: 'dokumen', i: 'b', tulis: true, kunci: false }, function (u, p) {
  if (KATEGORI_DOK.indexOf(p.kategori) < 0) throw galat_('VALIDATION', 'Pilih kategori dokumen.', { kategori: 'Wajib' });
  if (!teks_(p.judul)) throw galat_('VALIDATION', 'Judul dokumen wajib diisi.', { judul: 'Wajib' });
  var f = simpanBerkas_(p.file, 'FOLDER_DOKUMEN', [p.kategori.replace(/[\/\\&]/g, '-')], true);
  return kunci_(function () {
    var induk = p.ganti_id ? DB.get('Dokumen', p.ganti_id) : null, terbit = teks_(p.terbit, 10) || hariIni_();
    var data = { id: idBaru_('DOK'), kategori: p.kategori, judul: teks_(p.judul, 200), nomor: teks_(p.nomor, 80), tahun: terbit.slice(0, 4), terbit: terbit, versi: induk ? (Number(induk.versi) || 1) + 1 : 1,
      status: 'Berlaku', induk_id: induk ? (induk.induk_id || induk.id) : '', file_id: f.id, format: (String(f.nama).split('.').pop() || '').toUpperCase().slice(0, 5), ukuran: f.ukuran, deskripsi: teks_(p.deskripsi, 500), unduh: 0, oleh: u.id, pada: sekarang_() };
    if (induk) DB.update('Dokumen', induk.id, { status: 'Arsip' });
    DB.insert('Dokumen', [data]); audit_(u, 'dokumen', induk ? 'versi-baru' : 'unggah', data.id, null, { judul: data.judul, versi: data.versi });
    return barisDok_(data);
  });
});
def_('dokumen.ubah', { m: 'dokumen', i: 'u', tulis: true }, function (u, p) {
  var d = DB.get('Dokumen', p.id); if (!d) throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.');
  var patch = {}; ['judul', 'nomor', 'deskripsi'].forEach(function (k) { if (p[k] !== undefined) patch[k] = teks_(p[k], 300); });
  if (p.kategori && KATEGORI_DOK.indexOf(p.kategori) >= 0) patch.kategori = p.kategori; if (p.status === 'Berlaku' || p.status === 'Arsip') patch.status = p.status;
  if (p.terbit) { patch.terbit = teks_(p.terbit, 10); patch.tahun = patch.terbit.slice(0, 4); }
  DB.update('Dokumen', p.id, patch); audit_(u, 'dokumen', 'ubah', p.id, null, patch); return { id: p.id };
});
def_('dokumen.hapus', { m: 'dokumen', i: 'h', tulis: true }, function (u, p) { DB.update('Dokumen', p.id, { status: 'Dihapus' }); audit_(u, 'dokumen', 'hapus', p.id); return { id: p.id }; });
def_('dokumen.unduh', { m: 'dokumen', i: 'l', tulis: true }, function (u, p) {
  var d = DB.get('Dokumen', p.id); if (!d || d.status === 'Dihapus') throw galat_('NOT_FOUND', 'Dokumen tidak ditemukan.');
  DB.update('Dokumen', p.id, { unduh: (Number(d.unduh) || 0) + 1 });
  return { file_id: d.file_id, lihat: 'https://drive.google.com/file/d/' + d.file_id + '/view', unduh: 'https://drive.google.com/uc?export=download&id=' + d.file_id };
});

/* ---------- Profil DPW & pengurus ---------- */
var KUNCI_PROFIL = ['NAMA_DPW', 'NAMA_ORG', 'ALAMAT', 'TELP', 'EMAIL', 'VISI', 'MISI', 'PERIODE'];
def_('profil.lihat', { m: 'profil', i: 'l' }, function (u) {
  var prof = {}; KUNCI_PROFIL.forEach(function (k) { prof[k] = setelan_(k); });
  var peng = DB.all('Pengurus').filter(function (r) { return aktif_(r.aktif); }).sort(function (a, b) { return (Number(a.urutan) || 99) - (Number(b.urutan) || 99); })
    .map(function (r) { var us = r.user_id ? DB.get('Users', r.user_id) : null; return { id: r.id, user_id: r.user_id, nama: r.nama || (us && us.nama), nip: r.nip || (us && us.nip) || '', jabatan: r.jabatan, bidang: r.bidang, atasan_id: r.atasan_id, urutan: Number(r.urutan) || 99,
      daerah_id: r.daerah_id, daerah: r.daerah_id ? namaDaerah_(r.daerah_id) : namaDaerah_(''), mulai: r.mulai, selesai: r.selesai, foto_id: r.foto_id || (us && us.foto_id) || '', kontak: r.kontak, inti: benar_(r.inti), inisial: inisial_(r.nama || (us && us.nama)) }; });
  var bidang = {}; peng.forEach(function (x) { if (x.bidang) bidang[x.bidang] = 1; });
  return { profil: prof, statistik: { daerah: DB.all('Daerah').filter(function (d) { return aktif_(d.aktif); }).length, anggota: DB.all('Users').filter(function (r) { return r.status === 'Aktif' || r.status === 'Cuti'; }).length, pengurus: peng.length },
    pengurus: peng, bidang: Object.keys(bidang), boleh_ubah: boleh_(u, 'profil', 'u') };
});
def_('profil.simpan', { m: 'profil', i: 'u', tulis: true }, function (u, p) {
  KUNCI_PROFIL.forEach(function (k) { if (p[k] === undefined) return; var v = teks_(p[k], 1500); if (DB.get('Pengaturan', k)) DB.update('Pengaturan', k, { nilai: v }); else DB.insert('Pengaturan', [{ id: k, nilai: v, keterangan: (SETELAN_AWAL[k] || [])[1] || '' }]); });
  audit_(u, 'profil', 'ubah-profil', 'DPW', null, p); return { ok: true };
});
def_('pengurus.simpan', { m: 'profil', i: 'u', tulis: true, kunci: false }, function (u, p) {
  var foto = p.foto && p.foto.data ? simpanBerkas_(p.foto, 'FOLDER_PROFIL', ['Foto Pengurus'], true) : null;
  return kunci_(function () {
    var us = p.user_id ? DB.get('Users', p.user_id) : null;
    if (!teks_(p.nama) && !us) throw galat_('VALIDATION', 'Pilih anggota atau isi nama.', { nama: 'Wajib' }); if (!teks_(p.jabatan)) throw galat_('VALIDATION', 'Jabatan wajib diisi.', { jabatan: 'Wajib' });
    var data = { user_id: us ? us.id : '', nama: teks_(p.nama) || us.nama, nip: teks_(p.nip) || (us ? us.nip : ''), jabatan: teks_(p.jabatan, 100), bidang: teks_(p.bidang, 60), atasan_id: teks_(p.atasan_id), urutan: Number(p.urutan) || 50,
      daerah_id: teks_(p.daerah_id) || (us ? us.daerah_id : ''), mulai: teks_(p.mulai, 4) || String(setelan_('PERIODE')).slice(0, 4), selesai: teks_(p.selesai, 4) || String(setelan_('PERIODE')).slice(-4), kontak: teks_(p.kontak, 120), inti: p.inti ? 'TRUE' : '', aktif: 'TRUE' };
    if (foto) data.foto_id = foto.id;
    if (p.id) { DB.update('Pengurus', p.id, data); audit_(u, 'profil', 'ubah-pengurus', p.id, null, data); return { id: p.id }; }
    data.id = idBaru_('PGR'); DB.insert('Pengurus', [data]); audit_(u, 'profil', 'tambah-pengurus', data.id, null, data); return { id: data.id };
  });
});
def_('pengurus.hapus', { m: 'profil', i: 'u', tulis: true }, function (u, p) { DB.update('Pengurus', p.id, { aktif: 'FALSE' }); audit_(u, 'profil', 'hapus-pengurus', p.id); return { id: p.id }; });

;
/* ===== Setup.gs ===== */
/* ============================================================================
 * Setup.gs — setupAppEnvironment() (idempoten, aman diulang), rahasia awal,
 *            folder Drive, spreadsheet DB & LOG, data awal, pemicu, cadangan,
 *            fungsi pemeliharaan (resetAksesDarurat, rotasiSecretSesi).
 * ==========================================================================*/
var FOLDER_SUB = { FOLDER_BUKTI: '01_Bukti_Iuran', FOLDER_SURAT: '02_Surat', FOLDER_KEGIATAN: '03_Kegiatan', FOLDER_DOKUMEN: '04_Dokumen_Resmi',
  FOLDER_PROFIL: '05_Profil', FOLDER_IMPOR: '06_Impor_Excel', FOLDER_CADANGAN: '07_Cadangan' };

/** Jalankan sekali dari editor. Aman dijalankan ulang: tidak menimpa rahasia & data. */
function setupAppEnvironment() {
  Logger.log('🚀 Memulai setup ' + APP_NAMA + ' v' + APP_VERSION + '…');
  setupRahasia_();
  // 1) Folder Drive
  var root = folderAda_(PROPS.getProperty('ROOT_FOLDER_ID'));
  if (!root) { root = DriveApp.createFolder('SIM-ORG DPW'); setPropLangsung_('ROOT_FOLDER_ID', root.getId()); Logger.log('📁 Folder dibuat: ' + root.getUrl()); }
  Object.keys(FOLDER_SUB).forEach(function (k) {
    if (folderAda_(PROPS.getProperty(k))) return;
    var it = root.getFoldersByName(FOLDER_SUB[k]), f = it.hasNext() ? it.next() : root.createFolder(FOLDER_SUB[k]);
    setPropLangsung_(k, f.getId());
  });
  // 2) Spreadsheet
  var db = ssAda_(PROPS.getProperty('SPREADSHEET_ID'));
  if (!db) { db = SpreadsheetApp.create('SIM-ORG DPW — Database'); DriveApp.getFileById(db.getId()).moveTo(root); setPropLangsung_('SPREADSHEET_ID', db.getId()); Logger.log('🗃️ Database: ' + db.getUrl()); }
  var lg = ssAda_(PROPS.getProperty('LOG_SPREADSHEET_ID'));
  if (!lg) { lg = SpreadsheetApp.create('SIM-ORG DPW — Log Audit'); DriveApp.getFileById(lg.getId()).moveTo(root); setPropLangsung_('LOG_SPREADSHEET_ID', lg.getId()); }
  Object.keys(TABEL).forEach(function (t) { siapkanTab_(TABEL[t].db === 'LOG' ? lg : db, t, TABEL[t]); });
  [db, lg].forEach(function (s) { var d = s.getSheetByName('Sheet1') || s.getSheetByName('Lembar1'); if (d && s.getSheets().length > 1) s.deleteSheet(d); });
  SpreadsheetApp.flush();
  _PROP = null; _SS = {}; _DB = {}; bersihkanCache();
  // 3) Data awal (hanya bila tabel masih kosong)
  kunci_(function () { isiDataAwal_(); });
  // 4) Pemicu
  pasangPemicu_();
  bersihkanCache();
  Logger.log('🌐 Tes koneksi: Deploy sebagai Aplikasi web, buka URL /exec → harus tampil {"ok":true…');
  Logger.log('✅ Setup selesai');
}

function folderAda_(id) { try { return id ? DriveApp.getFolderById(id) : null; } catch (e) { return null; } }
function ssAda_(id) { try { return id ? SpreadsheetApp.openById(id) : null; } catch (e) { return null; } }

function siapkanTab_(ss, nama, def) {
  var sh = ss.getSheetByName(nama);
  if (!sh) sh = ss.insertSheet(nama);
  var lastCol = sh.getLastColumn(), head = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  var tambah = def.kolom.filter(function (k) { return head.indexOf(k) < 0; });
  if (tambah.length) { sh.getRange(1, head.length + 1, 1, tambah.length).setValues([tambah]); head = head.concat(tambah); }
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#181C25').setFontColor('#FBD12D');
  sh.setFrozenRows(1);
  (def.teks || []).forEach(function (k) { var j = head.indexOf(k); if (j >= 0) sh.getRange(2, j + 1, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@'); });
  if (def.kolom.indexOf('id') >= 0) { var j = head.indexOf('id'); sh.getRange(2, j + 1, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat('@'); }
  if (tambah.length) Logger.log('  • ' + nama + ': +' + tambah.length + ' kolom');
}

function setupRahasia_() {
  _PROP = null;
  if (!PROPS.getProperty('SESSION_SECRET')) setPropLangsung_('SESSION_SECRET', acak_(64));
  if (!PROPS.getProperty('QR_SECRET')) setPropLangsung_('QR_SECRET', acak_(48));
  if (!PROPS.getProperty('EMERGENCY_PASS_HASH')) {
    var sandi = sandiAcak_(16), salt = Utilities.getUuid();
    PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali)');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  }
  if (!PROPS.getProperty('SANDI_AWAL_HASH')) {
    var awal = 'SP' + sandiAcak_(8), s2 = Utilities.getUuid();
    PROPS.setProperties({ SANDI_AWAL_SALT: s2, SANDI_AWAL_HASH: hashPass_(awal, s2) });
    Logger.log('🔑 SANDI AWAL anggota baru : ' + awal + '  (bisa diganti di Pengaturan → Keamanan & Akun)');
  }
  _PROP = null;
}

function isiDataAwal_() {
  var now = sekarang_();
  var peranAda = {}; DB.all('Peran').forEach(function (r) { peranAda[r.id] = 1; });
  DB.insert('Peran', PERAN_AWAL.filter(function (p) { return !peranAda[p.id]; }).map(function (p) { return { id: p.id, nama: p.nama, keterangan: p.ket, cakupan: p.cakupan, izin: JSON.stringify(p.izin), sistem: 'TRUE', urutan: p.urutan }; }));
  if (!DB.all('Daerah').length) DB.insert('Daerah', DAERAH_AWAL.map(function (d, i) { return { id: d[0], kode: d[0], nama: d[1], keterangan: '', urutan: i + 1, aktif: 'TRUE' }; }));
  if (!DB.all('AkunKas').length) DB.insert('AkunKas', AKUN_KAS_AWAL.map(function (a, i) { return { id: a[0], nama: a[1], keterangan: a[2], urutan: i + 1, aktif: 'TRUE' }; }));
  if (!DB.all('KasKategori').length) DB.insert('KasKategori', KATEGORI_AWAL.map(function (k) { return { id: k[0], nama: k[1], jenis: k[2], aktif: 'TRUE' }; }));
  if (!DB.all('JenisIuran').length) DB.insert('JenisIuran', JENIS_IURAN_AWAL.map(function (j) { return { id: j[0], nama: j[1], tipe: j[2], nominal: j[3], akun_id: j[4], kategori_id: j[5], keterangan: '', aktif: 'TRUE' }; }));
  var ada = {}; DB.all('Pengaturan').forEach(function (r) { ada[r.id] = 1; });
  var baru = Object.keys(SETELAN_AWAL).filter(function (k) { return !ada[k]; }).map(function (k) { return { id: k, nilai: SETELAN_AWAL[k][0], keterangan: SETELAN_AWAL[k][1] }; });
  if (baru.length) DB.insert('Pengaturan', baru);
  if (!ada.NOTIF_MATRIKS) { var m = {}; Object.keys(NOTIF_EVENTS).forEach(function (k) { m[k] = { wa: NOTIF_EVENTS[k].wa, email: NOTIF_EVENTS[k].email }; }); var r = DB.get('Pengaturan', 'NOTIF_MATRIKS'); if (r) r.nilai = JSON.stringify(m); }
  upgradeData_(); setProp_('DATA_VERSI', APP_VERSION);
  audit_(USER_DARURAT, 'sistem', 'setup', APP_VERSION, null, { waktu: now });
}

/* Penyesuaian data bawaan saat aplikasi diperbarui. Aman diulang dan hanya mengubah nilai bawaan lama,
 * sehingga nama yang sudah diganti sendiri oleh pengurus tidak disentuh. */
function upgradeData_() {
  var kas = DB.get('AkunKas', 'KAS');
  if (kas && kas.nama === 'Kas Iuran Insidentil') DB.update('AkunKas', 'KAS', { nama: 'Iuran Wajib', keterangan: 'Iuran wajib anggota (bulanan & insidentil)' });
  KATEGORI_AWAL.forEach(function (k) { if (/^SALDO/.test(k[0]) && !DB.get('KasKategori', k[0])) DB.insert('KasKategori', [{ id: k[0], nama: k[1], jenis: k[2], aktif: 'TRUE' }]); });
}
/* Dipanggil di awal setiap permintaan: menjalankan upgradeData_ sekali setelah versi backend baru di-deploy. */
function pastikanDataTerbaru_() {
  if (prop_('DATA_VERSI') === APP_VERSION || !prop_('SPREADSHEET_ID')) return;
  try {
    kunci_(function () {
      if (PROPS.getProperty('DATA_VERSI') === APP_VERSION) return;
      upgradeData_(); setProp_('DATA_VERSI', APP_VERSION);
      audit_(USER_DARURAT, 'sistem', 'upgrade-data', APP_VERSION, null, null);
    });
  } catch (e) { console.warn('upgradeData_: ' + e.message); }
}

function pasangPemicu_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['pemicuMenit', 'pemicuHarian'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('pemicuMenit').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('pemicuHarian').timeBased().everyDays(1).atHour(1).create();
  Logger.log('⏰ Pemicu dipasang: pemicuMenit (tiap 1 menit) & pemicuHarian (pukul 01.00)');
}

/* ---------- Pemicu ---------- */
function pemicuMenit() {
  try { prosesAntrean_(25); } catch (e) { console.error('antrean: ' + e.message); }
  try { prosesBlast_(); } catch (e) { console.error('blast: ' + e.message); }
  if (prop_('SPREADSHEET_ID') && setelan_('KEEP_WARM', 'on') !== 'off') hangatkan_('tick');
}
function pemicuHarian() {
  try { cadanganSekarang(); } catch (e) { console.error('cadangan: ' + e.message); }
  try { kunci_(function () { tandaiTerlambat_(); pengingatOtomatis_(); bersihkanAntreanLama_(); }); } catch (e) { console.error('harian: ' + e.message); }
}

/** Salin spreadsheet database ke folder 07_Cadangan; simpan 30 salinan terakhir. */
function cadanganSekarang() {
  var folder = DriveApp.getFolderById(prop_('FOLDER_CADANGAN')), nama = 'Cadangan DB ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm');
  DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy(nama, folder);
  var files = [], it = folder.getFiles(); while (it.hasNext()) files.push(it.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }).slice(30).forEach(function (f) { f.setTrashed(true); });
  Logger.log('💾 ' + nama);
  return nama;
}

/** Buat sandi darurat baru (bila lupa). Sandi muncul di Log eksekusi. */
function resetAksesDarurat() {
  var p = sandiAcak_(16), salt = Utilities.getUuid();
  PROPS.setProperties({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  PROPS.deleteProperty('DARURAT_KUNCI_SAMPAI'); PROPS.deleteProperty('DARURAT_GAGAL');
  _PROP = null; setPropLangsung_('REV_darurat', String(Date.now()));
  Logger.log('🔐 Akses darurat baru: darurat / ' + p);
}
/** Ganti secret sesi: semua pengguna otomatis keluar. */
function rotasiSecretSesi() { setPropLangsung_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi aktif berakhir.'); }

;
/* ===== Surat.gs ===== */
/* ============================================================================
 * Surat.gs — Surat keluar dua jalur (Organisasi: Ketua–Sekretaris;
 *            Keuangan: Ketua–Bendahara): draf → diajukan → ditinjau → revisi/
 *            disetujui (nomor otomatis + QR HMAC) → PDF → terkirim → arsip.
 *            Surat masuk + disposisi. Verifikasi publik surat & kwitansi.
 * ==========================================================================*/
var REG = REG || [];
var def_ = def_ || function (n, o, fn) { o.fn = fn; o.nama = n; REG.push(o); };   // aman untuk urutan berkas apa pun
var JALUR = { organisasi: { modul: 'surat_org', kode: 'ORG', label: 'Organisasi' }, keuangan: { modul: 'surat_keu', kode: 'KEU', label: 'Keuangan' } };
var STATUS_SURAT = ['Draf', 'Diajukan', 'Ditinjau', 'Revisi', 'Disetujui', 'Terkirim', 'Arsip'];
function jalur_(j) { var x = JALUR[j]; if (!x) throw galat_('VALIDATION', 'Jalur surat tidak valid.'); return x; }
function riwayatSurat_(id, aksi, u, catatan) { DB.insert('SuratRiwayat', [{ id: idBaru_('SRW'), surat_id: id, aksi: aksi, oleh: u.id, nama: u.nama, pada: sekarang_(), catatan: teks_(catatan, 500) }]); }
function ttdInfo_(id) { var r = DB.get('Users', id); return r ? { id: r.id, nama: r.nama, nip: r.nip, jabatan: r.jabatan, inisial: inisial_(r.nama) } : null; }
function penyetuju_(jalur) { var m = jalur_(jalur).modul; return DB.all('Users').filter(function (r) { return r.status !== 'Nonaktif' && r.role !== 'SUPERADMIN' && boleh_({ role: r.role }, m, 'h'); }); }
function barisSurat_(s) {
  var t1 = ttdInfo_(s.disetujui_oleh) || (penyetuju_(s.jalur).filter(function (r) { return r.role === 'KETUA'; }).map(function (r) { return ttdInfo_(r.id); })[0] || null), t2 = ttdInfo_(s.ttd2);
  return { id: s.id, arah: s.arah, jalur: s.jalur, jenis: s.jenis, sifat: s.sifat, nomor: s.nomor, perihal: s.perihal, tujuan: s.tujuan, asal: s.asal, tanggal: String(s.tanggal || s.dibuat_pada).slice(0, 10),
    status: s.status, pembuat: namaUser_(s.pembuat), pembuat_id: s.pembuat, ttd: [t1, t2].filter(Boolean).map(function (x) { return x.inisial; }), disposisi_ke: s.disposisi_ke, daerah: s.daerah_id ? namaDaerah_(s.daerah_id) : '' };
}
function aksesSurat_(u, s, izin) {
  var m = s.arah === 'masuk' ? (s.jalur === 'keuangan' ? 'surat_keu' : 'surat_org') : jalur_(s.jalur).modul;
  if (boleh_(u, m, izin || 'l')) return true;
  if (s.arah === 'masuk' && String(s.disposisi_ke).split(',').indexOf(u.id) >= 0) return true;
  throw galat_('FORBIDDEN', 'Anda tidak memiliki akses ke surat ini.');
}
function formatNomor_(no, jalur, tgl) {
  var d = String(tgl || hariIni_());
  return setelan_('FORMAT_NOMOR', '{no}/{dpw}/{kode}/{bln}/{thn}').replace('{no}', ('00' + no).slice(-3)).replace('{dpw}', setelan_('KODE_DPW', 'DPW'))
    .replace('{kode}', jalur_(jalur).kode).replace('{bln}', BULAN_ROMAWI[Number(d.slice(5, 7)) - 1] || '').replace('{thn}', d.slice(0, 4));
}

def_('surat.list', { diri: true }, function (u, p) {
  var arah = p.arah === 'masuk' ? 'masuk' : 'keluar', jalur = p.jalur || 'organisasi';
  if (arah === 'keluar') wajib_(u, jalur_(jalur).modul, 'l');
  var bolehOrg = boleh_(u, 'surat_org', 'l'), bolehKeu = boleh_(u, 'surat_keu', 'l');
  if (arah === 'masuk' && !bolehOrg && !bolehKeu && !boleh_(u, 'inbox', 'l')) throw galat_('FORBIDDEN', 'Anda tidak memiliki akses ke surat masuk.');
  var semua = DB.all('Surat').filter(function (s) {
    if (s.arah !== arah) return false;
    if (arah === 'keluar') return s.jalur === jalur;
    return (s.jalur === 'keuangan' ? bolehKeu : bolehOrg) || String(s.disposisi_ke).split(',').indexOf(u.id) >= 0;
  });
  var alur = {}; STATUS_SURAT.forEach(function (st) { alur[st] = 0; }); var bulan = periodeIni_(), aktif = 0;
  semua.forEach(function (s) { if (alur[s.status] !== undefined) alur[s.status]++; if (String(s.dibuat_pada).slice(0, 7) === bulan) aktif++; });
  var rows = semua.filter(function (s) { return (!p.status || s.status === p.status) && cocokCari_(p.q, [s.nomor, s.perihal, s.tujuan, s.asal, s.jenis]); })
    .sort(function (a, b) { return String(b.dibuat_pada).localeCompare(String(a.dibuat_pada)); }).map(barisSurat_);
  var h = halaman_(rows, p, 25); h.alur = alur; h.aktif_bulan_ini = aktif; h.total_semua = semua.length; return h;
});

def_('surat.get', { diri: true }, function (u, p) {
  var s = DB.get('Surat', p.id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.'); aksesSurat_(u, s, 'l');
  var lamp = []; try { lamp = JSON.parse(s.lampiran || '[]'); } catch (e) { }
  var m = s.arah === 'masuk' ? (s.jalur === 'keuangan' ? 'surat_keu' : 'surat_org') : jalur_(s.jalur).modul;
  return Object.assign(barisSurat_(s), { isi: s.isi, tembusan: s.tembusan, lampiran: lamp, catatan_revisi: s.catatan_revisi, disposisi_catatan: s.disposisi_catatan, file_id: s.file_id, pdf_id: s.pdf_id,
    qr: s.qr ? 'S.' + s.id + '.' + s.qr : '', disetujui_pada: s.disetujui_pada,
    ttd1: ttdInfo_(s.disetujui_oleh) || (penyetuju_(s.jalur || 'organisasi').filter(function (r) { return r.role === 'KETUA'; }).map(function (r) { return ttdInfo_(r.id); })[0] || null), ttd2: ttdInfo_(s.ttd2),
    boleh: { ubah: ['Draf', 'Revisi'].indexOf(s.status) >= 0 && (s.pembuat === u.id || boleh_(u, m, 'h')) && boleh_(u, m, 'b'), setujui: boleh_(u, m, 'h'), disposisi: s.arah === 'masuk' && boleh_(u, m, 'h') },
    riwayat: DB.where('SuratRiwayat', function (r) { return r.surat_id === s.id; }).sort(function (a, b) { return String(a.pada).localeCompare(String(b.pada)); }),
    kop: { org: setelan_('NAMA_ORG'), dpw: setelan_('NAMA_DPW'), alamat: setelan_('ALAMAT'), telp: setelan_('TELP'), email: setelan_('EMAIL') } });
});

def_('surat.simpan', { diri: true, tulis: true, kunci: false }, function (u, p) {
  var jalur = p.jalur || 'organisasi', m = jalur_(jalur).modul; wajib_(u, m, 'b');
  var baru = (p.lampiran_baru || []).slice(0, 5).map(function (f) { var x = simpanBerkas_(f, 'FOLDER_SURAT', ['Lampiran', hariIni_().slice(0, 4)], false); return { id: x.id, nama: x.nama, ukuran: x.ukuran }; });
  return kunci_(function () {
    var er = {}; if (!teks_(p.perihal)) er.perihal = 'Wajib diisi'; if (!teks_(p.tujuan)) er.tujuan = 'Wajib diisi'; if (!teks_(p.isi)) er.isi = 'Isi surat kosong';
    if (Object.keys(er).length) throw galat_('VALIDATION', 'Lengkapi isian surat.', er);
    var data = { jalur: jalur, jenis: teks_(p.jenis, 60) || 'Surat', sifat: teks_(p.sifat, 20) || 'Biasa', perihal: teks_(p.perihal, 200), tujuan: teks_(p.tujuan, 300), tembusan: teks_(p.tembusan, 500), isi: teks_(p.isi, 20000), tanggal: teks_(p.tanggal, 10) || hariIni_(), diubah_pada: sekarang_() };
    if (p.id) {
      var s = DB.get('Surat', p.id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.');
      if (['Draf', 'Revisi'].indexOf(s.status) < 0) throw galat_('VALIDATION', 'Surat berstatus ' + s.status + ' tidak bisa diubah.');
      if (s.pembuat !== u.id && !boleh_(u, m, 'h')) throw galat_('FORBIDDEN', 'Hanya pembuat atau penyetuju yang dapat mengubah draf ini.');
      var lamp = []; try { lamp = JSON.parse(s.lampiran || '[]'); } catch (e) { }
      lamp = lamp.filter(function (l) { return (p.lampiran_hapus || []).indexOf(l.id) < 0; }).concat(baru); data.lampiran = JSON.stringify(lamp);
      DB.update('Surat', p.id, data); riwayatSurat_(p.id, 'Draf diperbarui', u); return { id: p.id };
    }
    data.id = idBaru_('SRT'); data.arah = 'keluar'; data.status = 'Draf'; data.pembuat = u.id; data.dibuat_pada = sekarang_(); data.lampiran = JSON.stringify(baru);
    var pr = DB.get('Users', u.id); data.ttd2 = pr && ['SEKRETARIS', 'BENDAHARA'].indexOf(pr.role) >= 0 ? u.id : (penandaTanganKedua_(jalur) || '');
    DB.insert('Surat', [data]); riwayatSurat_(data.id, 'Draf dibuat', u); audit_(u, m, 'buat-surat', data.id, null, { perihal: data.perihal });
    return { id: data.id };
  });
});
function penandaTanganKedua_(jalur) { var role = jalur === 'keuangan' ? 'BENDAHARA' : 'SEKRETARIS'; var r = DB.all('Users').filter(function (x) { return x.role === role && x.status !== 'Nonaktif'; })[0]; return r ? r.id : ''; }

function ubahStatusSurat_(u, id, dari, ke, izin, catatan) {
  var s = DB.get('Surat', id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.');
  var m = jalur_(s.jalur).modul; wajib_(u, m, izin);
  if (dari.indexOf(s.status) < 0) throw galat_('VALIDATION', 'Surat berstatus ' + s.status + ', tidak bisa diproses.');
  DB.update('Surat', id, { status: ke, diubah_pada: sekarang_() }); riwayatSurat_(id, ke, u, catatan);
  return s;
}
def_('surat.ajukan', { diri: true, tulis: true }, function (u, p) {
  var s = ubahStatusSurat_(u, p.id, ['Draf', 'Revisi'], 'Diajukan', 'b');
  var ids = penyetuju_(s.jalur).map(function (r) { return r.id; });
  pesanKe_(ids, { dari_id: u.id, dari_nama: u.nama, kategori: 'Surat', judul: 'Menunggu persetujuan: ' + s.perihal, isi: u.nama + ' mengajukan surat "' + s.perihal + '" untuk ditinjau.', modul: 'surat', ref_id: s.id });
  antreNotif_('SURAT_DIAJUKAN', ids.map(function (id) { return { user: DB.get('Users', id), vars: { perihal: s.perihal, oleh: u.nama }, ref: s.id }; }));
  return { status: 'Diajukan' };
});
def_('surat.tinjau', { diri: true, tulis: true }, function (u, p) { var s = DB.get('Surat', p.id); if (!s || s.status !== 'Diajukan') return { status: s ? s.status : '' }; ubahStatusSurat_(u, p.id, ['Diajukan'], 'Ditinjau', 'h'); return { status: 'Ditinjau' }; });
def_('surat.revisi', { diri: true, tulis: true }, function (u, p) {
  if (!teks_(p.catatan)) throw galat_('VALIDATION', 'Tulis catatan revisi.', { catatan: 'Wajib' });
  var s = ubahStatusSurat_(u, p.id, ['Diajukan', 'Ditinjau'], 'Revisi', 'h', p.catatan); DB.update('Surat', p.id, { catatan_revisi: teks_(p.catatan, 1000) });
  pesanKe_([s.pembuat], { dari_id: u.id, dari_nama: u.nama, kategori: 'Surat', penting: true, judul: 'Revisi diminta: ' + s.perihal, isi: p.catatan, modul: 'surat', ref_id: s.id });
  antreNotif_('SURAT_REVISI', [{ user: DB.get('Users', s.pembuat), vars: { perihal: s.perihal, catatan: p.catatan }, ref: s.id }]);
  return { status: 'Revisi' };
});
def_('surat.setujui', { diri: true, tulis: true }, function (u, p) {
  var s = ubahStatusSurat_(u, p.id, ['Diajukan', 'Ditinjau'], 'Disetujui', 'h');
  var tgl = hariIni_(), no = nomorBerikut_('NOSURAT_' + jalur_(s.jalur).kode + '_' + tgl.slice(0, 4)), nomor = formatNomor_(no, s.jalur, tgl);
  DB.update('Surat', p.id, { nomor: nomor, tanggal: tgl, disetujui_oleh: u.id === 'darurat' ? '' : u.id, disetujui_pada: sekarang_(), qr: qrSig_('S.' + s.id), catatan_revisi: '' });
  pesanKe_([s.pembuat], { dari_id: u.id, dari_nama: u.nama, kategori: 'Surat', judul: 'Surat disetujui: ' + nomor, isi: 'Surat "' + s.perihal + '" telah disetujui dengan nomor ' + nomor + '.', modul: 'surat', ref_id: s.id });
  antreNotif_('SURAT_DISETUJUI', [{ user: DB.get('Users', s.pembuat), vars: { perihal: s.perihal, nomor: nomor }, ref: s.id }]);
  audit_(u, jalur_(s.jalur).modul, 'setujui-surat', s.id, null, { nomor: nomor });
  return { status: 'Disetujui', nomor: nomor };
});
def_('surat.kirim', { diri: true, tulis: true }, function (u, p) { ubahStatusSurat_(u, p.id, ['Disetujui'], 'Terkirim', 'b'); return { status: 'Terkirim' }; });
def_('surat.arsip', { diri: true, tulis: true }, function (u, p) { ubahStatusSurat_(u, p.id, ['Disetujui', 'Terkirim', 'Diterima', 'Didisposisi'], 'Arsip', 'b'); return { status: 'Arsip' }; });
def_('surat.hapus', { diri: true, tulis: true }, function (u, p) {
  var s = DB.get('Surat', p.id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.');
  if (s.status !== 'Draf' || (s.pembuat !== u.id && !boleh_(u, jalur_(s.jalur).modul, 'h'))) throw galat_('VALIDATION', 'Hanya draf milik Anda yang dapat dihapus.');
  DB.update('Surat', p.id, { status: 'Arsip', catatan_revisi: 'Draf dibatalkan' }); riwayatSurat_(p.id, 'Draf dibatalkan', u); return { status: 'Arsip' };
});

/* PDF final dibuat dari HTML yang dirakit di browser (berisi QR), dikonversi di server lalu disimpan ke Drive. */
def_('surat.pdf', { diri: true, tulis: true, kunci: false }, function (u, p) {
  var s = DB.get('Surat', p.id); if (!s || ['Disetujui', 'Terkirim', 'Arsip'].indexOf(s.status) < 0) throw galat_('VALIDATION', 'PDF hanya untuk surat yang sudah disetujui.');
  aksesSurat_(u, s, 'l'); if (!p.html || String(p.html).length > 3e6) throw galat_('VALIDATION', 'Isi PDF tidak valid.');
  var nama = String(s.nomor || s.id).replace(/[\/\\:*?"<>|]/g, '-') + ' ' + teks_(s.perihal, 60) + '.pdf';
  var pdf = Utilities.newBlob(String(p.html), 'text/html', 'surat.html').getAs('application/pdf').setName(nama);
  var f = folderSub_('FOLDER_SURAT', ['Keluar', String(s.tanggal || hariIni_()).slice(0, 4)]).createFile(pdf);
  return kunci_(function () { var lama = DB.get('Surat', p.id).pdf_id; DB.update('Surat', p.id, { pdf_id: f.getId() }); if (lama) { try { DriveApp.getFileById(lama).setTrashed(true); } catch (e) { } } riwayatSurat_(p.id, 'PDF diarsipkan', u); return { pdf_id: f.getId() }; });
});

def_('surat.berkas', { diri: true }, function (u, p) {
  var s = DB.get('Surat', p.id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.'); aksesSurat_(u, s, 'l');
  var lamp = []; try { lamp = JSON.parse(s.lampiran || '[]'); } catch (e) { }
  var izin = [s.pdf_id, s.file_id].concat(lamp.map(function (l) { return l.id; })).filter(String);
  if (izin.indexOf(p.file_id) < 0) throw galat_('FORBIDDEN', 'Berkas tidak terkait surat ini.');
  return ambilBerkas_(p.file_id);
});

/* ---------- Surat masuk & disposisi ---------- */
def_('surat.masuk.simpan', { diri: true, tulis: true, kunci: false }, function (u, p) {
  var jalur = p.jalur === 'keuangan' ? 'keuangan' : 'organisasi'; wajib_(u, jalur_(jalur).modul, 'b');
  var f = p.file && p.file.data ? simpanBerkas_(p.file, 'FOLDER_SURAT', ['Masuk', hariIni_().slice(0, 4)], false) : null;
  return kunci_(function () {
    var er = {}; if (!teks_(p.asal)) er.asal = 'Wajib'; if (!teks_(p.perihal)) er.perihal = 'Wajib';
    if (Object.keys(er).length) throw galat_('VALIDATION', 'Lengkapi data surat masuk.', er);
    var data = { id: idBaru_('SRM'), arah: 'masuk', jalur: jalur, jenis: teks_(p.jenis, 60) || 'Surat Masuk', sifat: teks_(p.sifat, 20) || 'Biasa', nomor: teks_(p.nomor, 80), perihal: teks_(p.perihal, 200),
      asal: teks_(p.asal, 200), tujuan: setelan_('NAMA_DPW'), tanggal: teks_(p.tanggal, 10) || hariIni_(), isi: teks_(p.isi, 5000), status: 'Diterima', pembuat: u.id, file_id: f ? f.id : '', lampiran: '[]', dibuat_pada: sekarang_(), diubah_pada: sekarang_() };
    DB.insert('Surat', [data]); riwayatSurat_(data.id, 'Surat masuk dicatat', u);
    var ids = penyetuju_(jalur).map(function (r) { return r.id; });
    pesanKe_(ids, { dari_id: u.id, dari_nama: data.asal, kategori: 'Surat Masuk', judul: data.perihal, isi: (data.isi || 'Surat masuk dari ' + data.asal) + (data.nomor ? '\n\nNomor: ' + data.nomor : ''), modul: 'surat', ref_id: data.id, lampiran: f ? JSON.stringify([{ id: f.id, nama: f.nama, ukuran: f.ukuran }]) : '' });
    audit_(u, jalur_(jalur).modul, 'surat-masuk', data.id, null, { perihal: data.perihal });
    return { id: data.id };
  });
});
def_('surat.disposisi', { diri: true, tulis: true }, function (u, p) {
  var s = DB.get('Surat', p.id); if (!s) throw galat_('NOT_FOUND', 'Surat tidak ditemukan.');
  wajib_(u, s.jalur === 'keuangan' ? 'surat_keu' : 'surat_org', 'h');
  var ke = (p.ke || []).filter(function (id) { return DB.get('Users', id); }); if (!ke.length) throw galat_('VALIDATION', 'Pilih penerima disposisi.', { ke: 'Wajib' });
  DB.update('Surat', p.id, { status: s.arah === 'masuk' ? 'Didisposisi' : s.status, disposisi_ke: ke.join(','), disposisi_catatan: teks_(p.catatan, 1000), diubah_pada: sekarang_() });
  riwayatSurat_(p.id, 'Disposisi ke ' + ke.map(namaUser_).join(', '), u, p.catatan);
  pesanKe_(ke, { dari_id: u.id, dari_nama: u.nama, kategori: 'Disposisi', penting: true, judul: 'Disposisi: ' + s.perihal, isi: (p.catatan || '-') + '\n\nAsal surat: ' + (s.asal || s.tujuan), modul: 'surat', ref_id: s.id, lampiran: s.file_id ? JSON.stringify([{ id: s.file_id, nama: 'Pindaian surat' }]) : '' });
  antreNotif_('DISPOSISI', ke.map(function (id) { return { user: DB.get('Users', id), vars: { perihal: s.perihal, oleh: u.nama, catatan: p.catatan || '-' }, ref: s.id }; }));
  return { disposisi: ke.length };
});

/* ---------- Verifikasi publik (QR) ---------- */
def_('verif.cek', { publik: true }, function (u, p) {
  var k = teks_(p.k, 120), titik = k.lastIndexOf('.'); if (titik < 0) return { valid: false };
  var isi = k.slice(0, titik), sig = k.slice(titik + 1);
  if (!samaAman_(qrSig_(isi), sig)) return { valid: false };
  var samar = function (n) { return String(n || '').split(/\s+/).map(function (w) { return w.charAt(0) + '***'; }).join(' '); };
  if (isi.indexOf('S.') === 0) {
    var s = DB.get('Surat', isi.slice(2)); if (!s || !s.nomor) return { valid: false };
    var t1 = ttdInfo_(s.disetujui_oleh), t2 = ttdInfo_(s.ttd2);
    return { valid: true, jenis: 'surat', nomor: s.nomor, perihal: s.perihal, tanggal: tglIndo_(s.tanggal), status: s.status,
      penanda_tangan: [t1 ? (t1.jabatan || 'Ketua') + ' — ' + t1.nama : 'Ketua DPW', t2 ? (t2.jabatan || 'Penanda tangan') + ' — ' + t2.nama : ''].filter(String).join(' & '), dpw: setelan_('NAMA_DPW'), org: setelan_('NAMA_ORG') };
  }
  var b = DB.find('Bukti', 'no_kwitansi', isi); if (!b) return { valid: false };
  var us = DB.get('Users', b.user_id) || {};
  return { valid: true, jenis: 'kwitansi', nomor: isi, nama: samar(us.nama), total: rupiah_(b.total), tanggal: tglIndo_(b.divalidasi_pada), status: b.status, dpw: setelan_('NAMA_DPW'), org: setelan_('NAMA_ORG') };
});

/* ---------- Kop surat (diatur pengurus; logo disimpan di Drive) ---------- */
function kopBawaan_() {
  var dpw = String(setelan_('NAMA_DPW') || '').replace(/^DPW\s*/i, '');
  return { baris1: String(setelan_('NAMA_ORG') || '').toUpperCase(), baris2: ('DEWAN PIMPINAN WILAYAH ' + dpw).toUpperCase().trim(),
    baris3: [setelan_('ALAMAT'), setelan_('TELP') ? 'Telp. ' + setelan_('TELP') : '', setelan_('EMAIL')].filter(String).join(' · '), baris4: '',
    ukuran1: 14, ukuran2: 13, ukuran3: 9.5, huruf: 'serif', garis: 'ganda', tinggi_logo: 62, logo_kiri: 'bawaan', logo_kanan: '' };
}
function bacaKop_() {
  var k = kopBawaan_(), simpan = {}; try { simpan = JSON.parse(setelan_('KOP_SURAT') || '{}') || {}; } catch (e) { }
  Object.keys(simpan).forEach(function (x) { if (simpan[x] !== undefined && simpan[x] !== null) k[x] = simpan[x]; });
  k.disesuaikan = Object.keys(simpan).length > 0; return k;
}
function dataUrlBerkas_(id) { if (!id || id === 'bawaan') return id || ''; try { var f = ambilBerkas_(id); return 'data:' + f.mime + ';base64,' + f.data; } catch (e) { return ''; } }
def_('kop.get', { diri: true }, function () {
  var k = bacaKop_(); k.logo_kiri_url = dataUrlBerkas_(k.logo_kiri); k.logo_kanan_url = dataUrlBerkas_(k.logo_kanan); return k;
});
def_('kop.simpan', { diri: true, tulis: true, kunci: false }, function (u, p) {
  if (!(boleh_(u, 'surat_org', 'u') || boleh_(u, 'surat_keu', 'u') || boleh_(u, 'pengaturan', 'u'))) throw galat_('FORBIDDEN', 'Mengatur kop surat memerlukan izin ubah surat atau pengaturan.');
  var lama = bacaKop_(), nilai = '';
  if (!p.reset) {
    var logo = function (v, sekarang) {
      if (v && typeof v === 'object' && v.data) { if (!/^image\/(png|jpeg|webp|gif)$/.test(v.mime || '')) throw galat_('VALIDATION', 'Logo harus berupa gambar PNG/JPG.'); return simpanBerkas_(v, 'FOLDER_SURAT', ['Kop'], false).id; }
      if (v === 'tetap') return sekarang; return v === 'bawaan' ? 'bawaan' : '';
    };
    var angkaAman = function (v, min, max, def) { v = Number(v); return v >= min && v <= max ? v : def; };
    var k = { baris1: teks_(p.baris1, 160), baris2: teks_(p.baris2, 160), baris3: teks_(p.baris3, 300), baris4: teks_(p.baris4, 300),
      ukuran1: angkaAman(p.ukuran1, 8, 24, 14), ukuran2: angkaAman(p.ukuran2, 8, 24, 13), ukuran3: angkaAman(p.ukuran3, 6, 16, 9.5), tinggi_logo: angkaAman(p.tinggi_logo, 30, 110, 62),
      huruf: ['serif', 'sans'].indexOf(p.huruf) >= 0 ? p.huruf : 'serif', garis: ['ganda', 'tebal', 'tipis', 'tanpa'].indexOf(p.garis) >= 0 ? p.garis : 'ganda',
      logo_kiri: logo(p.logo_kiri, lama.logo_kiri), logo_kanan: logo(p.logo_kanan, lama.logo_kanan) };
    if (!k.baris1 && !k.baris2) throw galat_('VALIDATION', 'Isi minimal baris nama organisasi.', { baris1: 'Wajib' });
    nilai = JSON.stringify(k);
  }
  kunci_(function () { if (DB.get('Pengaturan', 'KOP_SURAT')) DB.update('Pengaturan', 'KOP_SURAT', { nilai: nilai }); else DB.insert('Pengaturan', [{ id: 'KOP_SURAT', nilai: nilai, keterangan: SETELAN_AWAL.KOP_SURAT[1] }]); });
  audit_(u, 'surat', p.reset ? 'reset-kop' : 'ubah-kop', 'KOP_SURAT', null, nilai ? JSON.parse(nilai) : null);
  return { ok: true };
});
