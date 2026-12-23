/* SIM-ORG DPW — inti frontend: utilitas, klien API (turbo2), lapisan data SWR + batch + prefetch,
 * sesi, komponen UI (toast, modal, form, tabel, grafik SVG), router instan, dan shell aplikasi. */
'use strict';
var VERSI = '1.2.0';
var CFG = window.CONFIG || {};
/* Identitas aplikasi (tampilan saja; bukan rahasia). Mode demo aktif bila URL memuat #demo/?demo atau dipilih di landing page. */
var APLIKASI = {
  nama: 'SIM-ORG DPW',
  judul: 'Sistem Informasi Manajemen Organisasi Serikat Pekerja PT PLN (Persero) Indonesia Dewan Pimpinan Wilayah Bali',
  organisasi: 'SERIKAT PEKERJA PT PLN (PERSERO) INDONESIA',
  wilayah: 'DEWAN PIMPINAN WILAYAH BALI',
  ringkas: 'SP PLN (Persero) Indonesia · DPW Bali',
  demo: false,
  demoTersedia: true          // false = sembunyikan tombol "Coba akun demo" di halaman login
};

/* ================= Utilitas ================= */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function elDari(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function angka(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp ' + angka(Math.abs(n)); }
function rpJt(n) { n = Number(n) || 0; return Math.abs(n) >= 1e6 ? 'Rp ' + (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' jt' : rp(n); }
var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var BLN3 = BLN.map(function (b) { return b.slice(0, 3); });
function tgl(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BLN3[+m[2] - 1] + ' ' + m[1] : (s || '—'); }
function tglPanjang(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : (s || ''); }
function jamDari(s) { var m = String(s || '').match(/(\d{2}):(\d{2})/); return m ? m[1] + ':' + m[2] : ''; }
function labelPeriode(p) { var m = String(p || '').match(/^(\d{4})-(\d{2})$/); return m ? BLN[+m[2] - 1] + ' ' + m[1] : p; }
function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function periodeIni() { return hariIni().slice(0, 7); }
function tambahBulan(p, n) { var d = new Date(+p.slice(0, 4), +p.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
function waktuLalu(s) {
  if (!s) return ''; var t = new Date(String(s).replace(' ', 'T')).getTime(); if (isNaN(t)) return s;
  var d = (Date.now() - t) / 1000; if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' menit lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu';
  if (d < 172800) return 'Kemarin'; if (d < 604800) return Math.floor(d / 86400) + ' hari lalu'; return tgl(s);
}
function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(''); }
var WARNA_AV = ['#2D5E5B', '#FD7601', '#B55CC0', '#46C5BE', '#779996', '#EF7E2B', '#447BDD', '#93B67E'];
function warnaDari(s) { var h = 0; String(s || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) | 0; }); return WARNA_AV[Math.abs(h) % WARNA_AV.length]; }
function avatar(nama, o) { o = o || {}; var isi = o.foto ? '<img src="' + fotoUrl(o.foto, 96) + '" alt="" loading="lazy">' : esc(o.ini || inisial(nama)); return '<span class="av ' + (o.kelas || '') + '" style="background:' + warnaDari(nama) + '" title="' + esc(nama) + '">' + isi + '</span>'; }
function fotoUrl(id, sz) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (sz || 600); }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function ikon(n, kls) { var p = (window.IKON || {})[n] || (window.IKON || {})['circle'] || ''; return '<svg class="ik ' + (kls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
var _skrip = {};
function muatSkrip(src) { if (!_skrip[src]) _skrip[src] = new Promise(function (ok, gagal) { var s = document.createElement('script'); s.src = src + '?v=' + VERSI; s.onload = ok; s.onerror = function () { delete _skrip[src]; gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }); return _skrip[src]; }
function salinTeks(t) { (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Tersalin ke papan klip', 'ok'); }, function () { prompt('Salin teks berikut:', t); }); }
function perangkat() { var u = navigator.userAgent, b = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Browser', o = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : ''; return b + (o ? ' di ' + o : ''); }

/* ================= Klien API (POST text/plain, tanpa preflight) ================= */
var BACA = {};
function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.boot auth.riwayat dash.data dash.anggota lap.data kas.list kas.periode iuran.jenis iuran.saldo.info iuran.tagihan iuran.antrean iuran.bukti iuran.saya iuran.rekap iuran.kwitansi ' +
  'surat.list surat.get surat.berkas verif.cek kegiatan.list kegiatan.get dokumen.list profil.lihat anggota.list anggota.cari daerah.list inbox.list inbox.ringkas inbox.berkas tugas.list catatan.list ' +
  'peng.get peran.list audit.list audit.login notif.status crm.list crm.interaksi crm.blast.list migrasi.pindai ai.tes notif.tes kop.get anggota.kedudukan');
/* Pesan jelas bila tampilan memanggil fitur yang belum ada di server Apps Script (backend belum diperbarui / belum Deploy versi baru). */
function pesanAksiLama(m) {
  if (!/^Aksi ".+" tidak dikenal\.$/.test(m || '')) return m;
  return m + ' Server Apps Script belum diperbarui ke versi ' + VERSI + (API.versiServer ? ' (masih ' + API.versiServer + ')' : '') + '. Ganti semua berkas backend, lalu Deploy → Kelola deployment → Versi baru.';
}
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);
var Muat = { n: 0, mulai: function () { this.n++; var b = $('#bilah'); if (b) { b.classList.add('jalan'); b.style.width = '70%'; } }, selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n) { var b = $('#bilah'); if (b) { b.style.width = '100%'; setTimeout(function () { if (!Muat.n) { b.classList.remove('jalan'); b.style.width = '0'; } }, 250); } } } };
var API = {
  token: '', putus: false, lastMs: 0,
  siap: function () { return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CFG.GAS_URL || '') || /^http:\/\/localhost/.test(CFG.GAS_URL || ''); },
  panggil: function (action, payload, o) {
    o = o || {}; var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!BACA[action] && action !== 'batch') req.payload._dev = perangkat();
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v && res.v !== self.versiServer) { self.versiServer = res.v; if (window.Shell && Shell.cekVersi) Shell.cekVersi(); }
      if (res.nq > 0) kurasNotif();
      if (!res.ok) { var er = res.error || {}; er.message = pesanAksiLama(er.message); if (er.code === 'AUTH_REQUIRED' && !/^auth\.(login|aktivasi)$/.test(action)) Sesi.berakhir(er.message); throw new ApiError(er.code, er.message, er.fields); }
      if (!BACA[action] && action !== 'batch' && !o.tanpaSegar) Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) { if (!o.diam) Muat.selesai(); throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.'); });
  },
  _kirim: function (req, o, coba) {
    var self = this, ctrl = window.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 60000);
    var bolehUlang = BACA[req.action] || req.action === 'batch';
    if (!this.siap()) return Promise.reject(new ApiError('KONFIG', 'Konfigurasi belum lengkap: isi alamat server di js/config.js.'));
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.putus = false;
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true;
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (err && /Server membalas/.test(err.message) ? err.message : 'Tidak dapat terhubung ke server. Periksa koneksi internet.'));
      });
  },
  hangatkan: function (l) { try { var k = 'warm_' + l, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000 || !this.siap()) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_URL + '?w=' + l, { mode: 'no-cors' }).catch(function () { }); } catch (e) { } }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true, tanpaSegar: true }).catch(function () { }); }, 600);

/* ================= Data: SWR + dedupe + epoch + batch per tik + prefetch ================= */
function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl; this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
    return this._jaringan(a, p, k, false, o.paksa);
  },
  _jaringan: function (a, p, k, latar, segarkan) {
    var self = this, ep = this.epoch; if (this.inflight[k]) return this.inflight[k];
    var pp = segarkan ? Object.assign({}, p, { _fresh: true }) : p;
    var pr = this._antre(a, pp, latar).then(function (d) {
      delete self.inflight[k]; if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d); self.c[k] = { d: d, t: Date.now(), h: h }; self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) { var self = this; return new Promise(function (ok, gagal) { if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); } self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam }); }); },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) }).then(function (hasil) {
          paket.forEach(function (j, i) { var r = hasil[i] || {}; if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
            if (r.ok) j.ok(r.data); else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, pesanAksiLama((r.error || {}).message))); } });
        }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
  },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) { var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); }; if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900); },
  simpanSesi: debounce(function () { try { var o = {}; Object.keys(Data.c).filter(function (k) { return k.indexOf('iuran.bukti') !== 0 && k.indexOf('surat.berkas') !== 0; }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o)); } catch (e) { } }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
/* Tulis: data halaman yang sedang tampil ikut dibaca ulang di eksekusi yang sama (_sesudah), jadi layar terbarui tanpa panggilan kedua. */
function T(a, p, o) {
  o = o || {};
  if (o.sesudah === undefined && !o.tanpaSegar && !/^auth\./.test(a) && Router.saat && Router.saat.def.muat) { try { var m = Router.saat.def.muat(Router.saat.q); if (m && m.length) o.sesudah = m.slice(0, 4); } catch (e) { } }
  return API.panggil(a, p, o);
}

/* ================= Sesi ================= */
var Sesi = {
  boot: null, me: null, wilayah: '',
  uid: function () { return this.me ? this.me.id : 'anon'; },
  muatAwal: function () {
    try { var t = sessionStorage.getItem('tok') || localStorage.getItem('simorg_tok'); var me = JSON.parse(sessionStorage.getItem('me') || localStorage.getItem('simorg_me') || 'null'); if (t && me) { API.token = t; this.me = me; } } catch (e) { }
    try { this.wilayah = sessionStorage.getItem('wil_' + this.uid()) || ''; } catch (e) { }
  },
  ingat: function () { try { return localStorage.getItem('simorg_ingat') !== '0'; } catch (e) { return false; } },
  simpanToken: function (t) { API.token = t; try { sessionStorage.setItem('tok', t); if (this.ingat()) localStorage.setItem('simorg_tok', t); } catch (e) { } },
  simpan: function (token, me, ingat) {
    try { localStorage.setItem('simorg_ingat', ingat ? '1' : '0'); if (!ingat) { localStorage.removeItem('simorg_tok'); localStorage.removeItem('simorg_me'); } } catch (e) { }
    this.me = me; this.simpanToken(token);
    try { sessionStorage.setItem('me', JSON.stringify(me)); if (ingat) localStorage.setItem('simorg_me', JSON.stringify({ id: me.id, nama: me.nama, role: me.role, inisial: me.inisial })); } catch (e) { }
  },
  terapkanBoot: function (b) { this.boot = b; this.me = b.me; try { sessionStorage.setItem('boot_' + b.me.id, JSON.stringify(b)); sessionStorage.setItem('me', JSON.stringify(b.me)); } catch (e) { } if (this.terkunciDaerah()) this.wilayah = b.me.daerah_id || ''; },
  bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid()) || 'null'); } catch (e) { return null; } },
  muatBoot: function () { return API.panggil('auth.boot', {}).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  hapus: function () { Data.hapusSemua(); API.token = ''; try { sessionStorage.clear(); localStorage.removeItem('simorg_tok'); localStorage.removeItem('simorg_me'); } catch (e) { } this.boot = null; this.me = null; },
  berakhir: function (pesan) { if (!this.me) return; this.hapus(); Shell.hapus(); Router.ke('login'); setTimeout(function () { toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'peringatan'); }, 50); },
  keluar: function () { this.hapus(); Shell.hapus(); location.hash = '#/login'; Router.tampilkan(); },
  boleh: function (modul, i) { var iz = (this.boot && this.boot.izin) || {}; return (iz[modul] || '').indexOf(i || 'l') >= 0; },
  pengurus: function () { var iz = (this.boot && this.boot.izin) || {}; return (iz.dashboard || '').indexOf('l') >= 0; },
  terkunciDaerah: function () { return this.boot && this.boot.me && this.boot.me.cakupan === 'daerah'; },
  daerahNama: function (id) { if (!id) return 'Semua Daerah'; var d = ((this.boot && this.boot.daerah) || []).filter(function (x) { return x.id === id; })[0]; return d ? d.nama : id; },
  setWilayah: function (id) { this.wilayah = id || ''; try { sessionStorage.setItem('wil_' + this.uid(), this.wilayah); } catch (e) { } Shell.gambarWilayah(); Router.segarkanDiam(true); }
};

/* ================= UI dasar ================= */
function toast(pesan, jenis) {
  var box = $('#toast'); if (!box) return;
  var n = elDari('<div class="toast ' + (jenis || '') + '">' + ikon(jenis === 'galat' ? 'circle-alert' : jenis === 'peringatan' ? 'triangle-alert' : 'circle-check') + '<span></span></div>');
  n.querySelector('span').textContent = pesan; box.appendChild(n);
  setTimeout(function () { n.style.transition = 'opacity .3s'; n.style.opacity = '0'; setTimeout(function () { n.remove(); }, 300); }, jenis === 'galat' ? 4800 : 2800);
}
function galatKe(er) { toast((er && er.message) || 'Terjadi kesalahan.', 'galat'); }
var Modal = {
  buka: function (o) {
    var lat = elDari('<div class="latar-modal ' + (o.laci ? 'laci' : '') + '"><div class="modal ' + (o.lebar || '') + '" role="dialog" aria-modal="true"><div class="modal-kepala"><h3></h3><button class="btn-ikon" data-tutup aria-label="Tutup">' + ikon('x') + '</button></div><div class="modal-isi"></div><div class="modal-kaki"></div></div></div>');
    lat.querySelector('h3').textContent = o.judul || ''; lat.querySelector('.modal-isi').innerHTML = o.isi || '';
    var kaki = lat.querySelector('.modal-kaki'); if (!o.tombol || !o.tombol.length) kaki.remove(); else kaki.innerHTML = o.tombol.join('');
    var m = { el: lat, isi: lat.querySelector('.modal-isi'), tutup: function (v) { lat.remove(); document.removeEventListener('keydown', esc); if (o.saatTutup) o.saatTutup(v); } };
    var esc = function (e) { if (e.key === 'Escape') m.tutup(); };
    lat.addEventListener('mousedown', function (e) { if (e.target === lat && !o.tetap) m.tutup(); });
    lat.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) m.tutup(); });
    document.addEventListener('keydown', esc); document.body.appendChild(lat);
    var f = lat.querySelector('input:not([type=hidden]):not([type=checkbox]),textarea,select'); if (f && !o.tanpaFokus) setTimeout(function () { f.focus(); }, 50);
    if (o.saatBuka) o.saatBuka(m);
    return m;
  },
  form: function (o) {
    var m = Modal.buka({ judul: o.judul, lebar: o.lebar, laci: o.laci, tetap: true, isi: '<form class="form" novalidate>' + o.isi + '<button type="submit" hidden></button></form>',
      tombol: ['<button class="btn btn-abu" data-tutup type="button">Batal</button>', '<button class="btn ' + (o.kelasSimpan || 'btn-primer') + '" data-simpan type="button">' + (o.ikonSimpan ? ikon(o.ikonSimpan) : '') + esc(o.labelSimpan || 'Simpan') + '</button>'], saatBuka: o.saatBuka });
    var form = m.el.querySelector('form'), btn = m.el.querySelector('[data-simpan]');
    var jalan = function (e) {
      if (e) e.preventDefault(); if (btn.disabled) return; bersihGalat(form);
      var data = ambilForm(form), cek = wajibKosong(form); if (cek) { tampilGalat(form, cek); return; }
      btn.disabled = true; btn.classList.add('muat');
      Promise.resolve(o.simpan(data, m, form)).then(function (r) { btn.disabled = false; btn.classList.remove('muat'); if (r !== false) m.tutup(r); },
        function (er) { btn.disabled = false; btn.classList.remove('muat'); if (er && er.fields) tampilGalat(form, er.fields); galatKe(er); });
    };
    form.addEventListener('submit', jalan); btn.addEventListener('click', jalan);
    return m;
  }
};
function konfirmasi(o) {
  return new Promise(function (ok) {
    var selesai = false;
    var m = Modal.buka({ judul: o.judul || 'Konfirmasi', tetap: !!o.alasan, isi: '<p style="font-size:14px;color:var(--teks-2);line-height:1.55">' + (o.pesanHtml || esc(o.pesan || '')) + '</p>' +
      (o.alasan ? '<div class="medan" style="margin-top:14px"><label>' + esc(o.alasan) + ' <span class="wajib">*</span></label><textarea class="inp" name="alasan" rows="3" placeholder="' + esc(o.ph || '') + '"></textarea><span class="galat" hidden>Wajib diisi</span></div>' : '') + (o.catatan ? '<p class="bantu" style="margin-top:10px">' + esc(o.catatan) + '</p>' : ''),
      tombol: ['<button class="btn btn-abu" data-tutup>Batal</button>', '<button class="btn ' + (o.bahaya ? 'btn-bahaya' : 'btn-primer') + '" data-ya>' + esc(o.label || 'Ya, lanjutkan') + '</button>'],
      tanpaFokus: !o.alasan, saatTutup: function () { if (!selesai) ok(false); } });
    m.el.querySelector('[data-ya]').addEventListener('click', function () {
      var a = m.el.querySelector('[name=alasan]'); if (a && !a.value.trim()) { a.classList.add('salah'); a.nextElementSibling.hidden = false; a.focus(); return; }
      selesai = true; m.tutup(); ok(a ? a.value.trim() : true);
    });
  });
}
var Menu = {
  aktif: null,
  buka: function (pemicu, html, o) {
    o = o || {}; this.tutup(); var m = elDari('<div class="menu">' + html + '</div>'); document.body.appendChild(m);
    var r = pemicu.getBoundingClientRect(), w = Math.max(m.offsetWidth, o.lebar || 220); m.style.minWidth = w + 'px';
    var kiri = o.kanan ? r.right - w : r.left; kiri = Math.max(8, Math.min(kiri, window.innerWidth - w - 8));
    m.style.left = kiri + 'px'; m.style.top = (r.bottom + window.scrollY + 6) + 'px'; m.style.position = 'absolute';
    this.aktif = m; setTimeout(function () { document.addEventListener('click', Menu._luar); }, 0);
    m.addEventListener('click', function (e) { var b = e.target.closest('[data-pilih]'); if (b && o.pilih) { Menu.tutup(); o.pilih(b.getAttribute('data-pilih'), b); } });
    return m;
  },
  _luar: function (e) { if (Menu.aktif && !Menu.aktif.contains(e.target)) Menu.tutup(); },
  tutup: function () { if (this.aktif) { this.aktif.remove(); this.aktif = null; } document.removeEventListener('click', Menu._luar); }
};
function kosong(ik, judul, pesan, cta) { return '<div class="kosong"><div class="lingkar">' + ikon(ik || 'inbox') + '</div><b>' + esc(judul) + '</b><p>' + esc(pesan || '') + '</p>' + (cta || '') + '</div>'; }
function skeleton(jenis) {
  var sk = function (w, h, extra) { return '<div class="sk" style="width:' + w + ';height:' + h + 'px;' + (extra || '') + '"></div>'; };
  var kepala = '<div style="margin-bottom:20px">' + sk('220px', 30) + sk('340px', 14, 'margin-top:10px') + '</div>';
  if (jenis === 'tabel') return kepala + '<div class="kartu">' + [0, 1, 2, 3, 4, 5, 6].map(function () { return '<div style="padding:14px 18px;border-bottom:1px solid var(--garis-dalam);display:flex;gap:14px">' + sk('32px', 32, 'border-radius:50%') + sk('40%', 14, 'margin-top:9px') + sk('20%', 14, 'margin-top:9px;margin-left:auto') + '</div>'; }).join('') + '</div>';
  if (jenis === 'kartu') return kepala + '<div class="grid g3">' + [0, 1, 2, 3, 4, 5].map(function () { return '<div class="kartu" style="padding:16px">' + sk('40px', 40) + sk('80%', 16, 'margin-top:14px') + sk('60%', 12, 'margin-top:8px') + sk('100%', 34, 'margin-top:16px') + '</div>'; }).join('') + '</div>';
  return kepala + '<div class="grid g-dash">' + '<div class="kartu" style="padding:18px">' + sk('40%', 18) + sk('100%', 180, 'margin-top:18px') + '</div><div class="kartu" style="padding:18px">' + sk('50%', 18) + sk('180px', 180, 'margin:18px auto 0;border-radius:50%') + '</div></div>';
}
function lencana(teks, v) { return '<span class="lencana ' + (v || 'mute') + '">' + esc(teks) + '</span>'; }
var VARIAN_STATUS = { 'Lunas': 'ok', 'Gratis': 'ok', 'Disetujui': 'ok', 'Aktif': 'ok', 'Cocok': 'ok', 'Berlaku': 'ok', 'Terkirim': 'teal', 'Terdaftar': 'ok', 'Berhasil': 'ok', 'Selesai': 'mute', 'Hadir': 'ok',
  'Menunggu': 'warn', 'Diajukan': 'warn', 'Perlu Cek Ulang': 'warn', 'Cuti': 'warn', 'Terjadwal': 'warn', 'Pendaftaran Dibuka': 'info', 'Berlangsung': 'teal', 'Antri': 'warn', 'Berjalan': 'info',
  'Ditinjau': 'info', 'Diterima': 'info', 'Didisposisi': 'info', 'Ditolak': 'bad', 'Tidak Valid': 'bad', 'Terlambat': 'bad', 'Gagal': 'bad', 'Tidak Terdaftar': 'bad', 'Revisi': 'revisi',
  'Draf': 'mute', 'Arsip': 'mute', 'Nonaktif': 'mute', 'Belum Bayar': 'mute', 'Batal': 'mute', 'Dihentikan': 'mute', 'Belum Dicek': 'mute', 'Terbuka': 'mute', 'Ditutup': 'gelap', 'Izin': 'info' };
function lencanaStatus(s, label) { return lencana(label || s, VARIAN_STATUS[s] || 'mute'); }

/* ================= Form ================= */
/** medan({ n, l, t, v, opsi:[[v,l]], wajib, ph, bantu, attr, kelas }) */
function medan(o) {
  var t = o.t || 'text', id = 'f_' + o.n + '_' + Math.random().toString(36).slice(2, 6), v = o.v == null ? '' : o.v, inp, wj = o.wajib ? ' data-wajib="1"' : '', at = o.attr || '';
  if (t === 'select') inp = '<select class="inp" id="' + id + '" name="' + o.n + '"' + wj + ' ' + at + '>' + (o.kosong !== false ? '<option value="">' + esc(o.ph || 'Pilih…') + '</option>' : '') + (o.opsi || []).map(function (x) { var val = Array.isArray(x) ? x[0] : x, lb = Array.isArray(x) ? x[1] : x; return '<option value="' + esc(val) + '"' + (String(val) === String(v) ? ' selected' : '') + '>' + esc(lb) + '</option>'; }).join('') + '</select>';
  else if (t === 'textarea') inp = '<textarea class="inp" id="' + id + '" name="' + o.n + '" rows="' + (o.baris || 4) + '" placeholder="' + esc(o.ph || '') + '"' + wj + ' ' + at + '>' + esc(v) + '</textarea>';
  else if (t === 'uang') inp = '<div class="awalan"><span>Rp</span><input class="inp" id="' + id + '" name="' + o.n + '" data-uang="1" inputmode="numeric" value="' + esc(v === '' ? '' : angka(v)) + '" placeholder="' + esc(o.ph || '0') + '"' + wj + ' ' + at + '></div>';
  else if (t === 'sandi') inp = '<div class="sandi"><input class="inp" type="password" id="' + id + '" name="' + o.n + '" autocomplete="' + (o.auto || 'current-password') + '" placeholder="' + esc(o.ph || '') + '"' + wj + ' ' + at + '><button type="button" data-lihat aria-label="Tampilkan sandi">' + ikon('eye') + '</button></div>';
  else if (t === 'checkbox') return '<label class="cek"><input type="checkbox" name="' + o.n + '"' + (v ? ' checked' : '') + ' ' + at + '> ' + esc(o.l) + '</label>';
  else inp = '<input class="inp" type="' + t + '" id="' + id + '" name="' + o.n + '" value="' + esc(v) + '" placeholder="' + esc(o.ph || '') + '"' + wj + ' ' + at + '>';
  return '<div class="medan ' + (o.kelas || '') + '"><label for="' + id + '">' + esc(o.l) + (o.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + inp + (o.bantu ? '<span class="bantu">' + esc(o.bantu) + '</span>' : '') + '<span class="galat" hidden></span></div>';
}
function ambilForm(f) {
  var o = {};
  $$('input,select,textarea', f).forEach(function (x) {
    if (!x.name || x.type === 'file') return;
    if (x.type === 'checkbox') { if (x.hasAttribute('data-multi')) { o[x.name] = o[x.name] || []; if (x.checked) o[x.name].push(x.value); } else o[x.name] = x.checked; return; }
    if (x.type === 'radio') { if (x.checked) o[x.name] = x.value; return; }
    o[x.name] = x.hasAttribute('data-uang') ? (Number(String(x.value).replace(/\D/g, '')) || 0) : x.value.trim();
  });
  return o;
}
function wajibKosong(f) { var er = null; $$('[data-wajib]', f).forEach(function (x) { if (!String(x.value || '').trim() || (x.hasAttribute('data-uang') && !Number(String(x.value).replace(/\D/g, '')))) { er = er || {}; er[x.name] = 'Wajib diisi'; } }); return er; }
function bersihGalat(f) { $$('.salah', f).forEach(function (x) { x.classList.remove('salah'); }); $$('.galat', f).forEach(function (x) { x.hidden = true; }); }
function tampilGalat(f, fields) {
  var pertama = null;
  Object.keys(fields || {}).forEach(function (k) { var x = f.querySelector('[name="' + k + '"]'); if (!x) return; x.classList.add('salah'); var m = x.closest('.medan'); var g = m && m.querySelector('.galat'); if (g) { g.textContent = fields[k]; g.hidden = false; } pertama = pertama || x; });
  if (pertama) pertama.focus();
}
document.addEventListener('input', function (e) {
  var x = e.target; if (x.hasAttribute && x.hasAttribute('data-uang')) { var pos = x.value.length - x.selectionStart, n = String(x.value).replace(/\D/g, ''); x.value = n ? angka(n) : ''; try { x.selectionStart = x.selectionEnd = Math.max(0, x.value.length - pos); } catch (er) { } }
  if (x.classList && x.classList.contains('salah')) { x.classList.remove('salah'); var g = x.closest('.medan') && x.closest('.medan').querySelector('.galat'); if (g) g.hidden = true; }
});
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-lihat]'); if (b) { var i = b.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = ikon(i.type === 'password' ? 'eye' : 'eye-off'); } });

/* ================= Berkas: pilih, kompres, unduh, cetak ================= */
function pilihBerkas(o) { o = o || {}; return new Promise(function (ok) { var i = document.createElement('input'); i.type = 'file'; i.accept = o.accept || ''; i.multiple = !!o.multiple; i.onchange = function () { ok(Array.prototype.slice.call(i.files || [])); }; i.click(); }); }
function bacaBerkas(f, o) {
  o = o || {}; var maks = o.maksMB || 10;
  if (f.size > maks * 1048576 && !/^image\//.test(f.type)) return Promise.reject(new ApiError('VALIDATION', 'Ukuran berkas maksimal ' + maks + ' MB.'));
  if (/^image\/(jpeg|png|webp)$/.test(f.type) && o.kompres !== false) return kompresGambar(f, o.sisi || 1600, o.mutu || 0.82);
  return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok({ nama: f.name, mime: f.type || 'application/octet-stream', data: String(r.result).split(',')[1], ukuran: f.size, url: r.result }); }; r.onerror = gagal; r.readAsDataURL(f); });
}
function kompresGambar(f, sisi, mutu) {
  return new Promise(function (ok, gagal) {
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var s = Math.min(1, sisi / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      var d = c.toDataURL('image/jpeg', mutu); ok({ nama: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: d.split(',')[1], ukuran: Math.round(d.length * 0.75), url: d });
    };
    img.onerror = function () { URL.revokeObjectURL(url); gagal(new ApiError('VALIDATION', 'Gambar tidak dapat dibaca.')); }; img.src = url;
  });
}
function bukaBase64(b, unduh) {
  var bin = atob(b.data), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  var url = URL.createObjectURL(new Blob([arr], { type: b.mime || 'application/octet-stream' }));
  if (unduh) { var a = document.createElement('a'); a.href = url; a.download = b.nama || 'berkas'; document.body.appendChild(a); a.click(); a.remove(); } else window.open(url, '_blank');
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
}
function cetakHtml(html, judul) {
  var w = window.open('', '_blank'); if (!w) { toast('Izinkan pop-up untuk mencetak.', 'peringatan'); return; }
  w.document.write('<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>' + esc(judul || 'Cetak') + '</title><link rel="stylesheet" href="' + location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'css/app.css"><style>body{background:#fff;padding:0}@page{size:A4;margin:14mm}</style></head><body>' + html + '<script>setTimeout(function(){window.print()},500)<\/script></body></html>');
  w.document.close();
}
function qrSvg(teks, px) { if (!window.qrcode) return ''; var q = window.qrcode(0, 'M'); q.addData(teks); q.make(); var n = q.getModuleCount(), s = (px || 96) / (n + 2); return q.createSvgTag({ cellSize: s, margin: s, scalable: true }); }
function qrDataUrl(teks) { if (!window.qrcode) return ''; var q = window.qrcode(0, 'M'); q.addData(teks); q.make(); return q.createDataURL(4, 8); }
function urlVerifikasi(k) { return location.href.replace(/[#?].*$/, '') + '#/verifikasi?k=' + encodeURIComponent(k); }
function muatXlsx() { return muatSkrip('vendor/xlsx.mini.min.js'); }
function eksporExcel(nama, lembar) { return muatXlsx().then(function () { var wb = XLSX.utils.book_new(); lembar.forEach(function (l) { XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(l.rows), l.nama.slice(0, 31)); }); XLSX.writeFile(wb, nama); }); }
function bacaExcel(f) {
  return muatXlsx().then(function () { return f.arrayBuffer(); }).then(function (buf) {
    var wb = XLSX.read(buf, { type: 'array', cellDates: true }), sh = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sh, { defval: '', raw: true }).map(function (r, i) { var o = { _baris: i + 2 }; Object.keys(r).forEach(function (k) { var v = r[k]; if (v instanceof Date) v = v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2); o[String(k).trim().toLowerCase().replace(/\s+/g, '_')] = v; }); return o; });
  });
}

/* ================= Grafik SVG ================= */
function donat(segs, o) {
  o = o || {}; var sz = o.ukuran || 190, r = sz / 2 - 10, C = 2 * Math.PI * r, tot = segs.reduce(function (a, s) { return a + (s.n || 0); }, 0), off = 0, gap = tot ? 1.6 : 0;
  var isi = tot ? segs.map(function (s) { var len = s.n / tot * C, seg = Math.max(len - gap, 0), h = '<circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + r + '" fill="none" stroke="' + s.w + '" stroke-width="' + (o.tebal || 12) + '" stroke-dasharray="' + seg + ' ' + (C - seg) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + sz / 2 + ' ' + sz / 2 + ')"><title>' + esc(s.l + ': ' + s.n) + '</title></circle>'; off += len; return h; }).join('')
    : '<circle cx="' + sz / 2 + '" cy="' + sz / 2 + '" r="' + r + '" fill="none" stroke="#EEF1F5" stroke-width="' + (o.tebal || 12) + '"/>';
  return '<div class="donat-wrap"><svg width="' + sz + '" height="' + sz + '" viewBox="0 0 ' + sz + ' ' + sz + '">' + isi + '</svg><div class="donat-tengah"><div><b>' + esc(o.tengah == null ? angka(tot) : o.tengah) + '</b><span>' + esc(o.label || 'Total') + '</span></div></div></div>';
}
function grafikArusKas(bulan) {
  /* Batang (masuk/keluar) memakai sumbu kiri, garis saldo memakai sumbu kanan (teal) agar keduanya terbaca. */
  var W = 760, H = 250, pl = 46, pr = 52, pb = 26, pt = 12, lb = (W - pl - pr) / bulan.length, s = '';
  var bulat = function (m) { m = Math.max(1, m); var sk = Math.pow(10, Math.floor(Math.log10(m))); return Math.ceil(m / sk) * sk; };
  var atas = bulat(Math.max.apply(null, bulan.map(function (b) { return Math.max(b.masuk, b.keluar); })));
  var sMin = Math.min.apply(null, bulan.map(function (b) { return b.saldo; })), sMax = Math.max.apply(null, bulan.map(function (b) { return b.saldo; }));
  var sBawah = sMin >= 0 ? 0 : -bulat(-sMin), sAtas = bulat(sMax <= 0 ? 1 : sMax);
  var y = function (v) { return pt + (H - pt - pb) * (1 - v / atas); }, ys = function (v) { return pt + (H - pt - pb) * (1 - (v - sBawah) / (sAtas - sBawah)); };
  var fm = function (v) { var a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 1e6 ? (a / 1e6).toFixed(a % 1e6 ? 1 : 0).replace('.', ',') + 'jt' : a >= 1e3 ? Math.round(a / 1e3) + 'rb' : a); };
  for (var i = 0; i <= 4; i++) { var v = atas * i / 4, sv = sBawah + (sAtas - sBawah) * i / 4; s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#EEF1F5"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" font-size="10" fill="#8C95A5" text-anchor="end">' + fm(v) + '</text><text x="' + (W - pr + 6) + '" y="' + (y(v) + 4) + '" font-size="10" fill="#2E8F89">' + fm(sv) + '</text>'; }
  var garis = [];
  bulan.forEach(function (b, i) {
    var x = pl + i * lb, bw = Math.min(14, lb / 3.2);
    s += '<rect x="' + (x + lb / 2 - bw - 1) + '" y="' + y(b.masuk) + '" width="' + bw + '" height="' + Math.max(0, H - pb - y(b.masuk)) + '" rx="3" fill="#2D5E5B"><title>Masuk ' + rp(b.masuk) + '</title></rect>';
    s += '<rect x="' + (x + lb / 2 + 1) + '" y="' + y(b.keluar) + '" width="' + bw + '" height="' + Math.max(0, H - pb - y(b.keluar)) + '" rx="3" fill="#FD7601"><title>Keluar ' + rp(b.keluar) + '</title></rect>';
    s += '<text x="' + (x + lb / 2) + '" y="' + (H - 8) + '" font-size="10.5" fill="#5B6474" text-anchor="middle">' + esc(b.label) + '</text>';
    garis.push([x + lb / 2, ys(b.saldo), b.saldo]);
  });
  s += '<polyline points="' + garis.map(function (g) { return g[0] + ',' + g[1]; }).join(' ') + '" fill="none" stroke="#46C5BE" stroke-width="2.5"/>' + garis.map(function (g) { return '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="3.5" fill="#fff" stroke="#46C5BE" stroke-width="2"><title>Saldo ' + rp(g[2]) + '</title></circle>'; }).join('');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto" role="img" aria-label="Grafik arus kas: batang masuk dan keluar (sumbu kiri), garis saldo (sumbu kanan)">' + s + '</svg>';
}
function barH(items, o) { o = o || {}; return '<div style="display:grid;gap:14px">' + items.map(function (it) { return '<div><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><b style="font-weight:700">' + esc(it.l) + '</b><span style="font-weight:700;color:var(--teal)">' + esc(it.label || it.v + '%') + '</span></div><div class="progres ' + (it.kelas || '') + '"><i style="width:' + Math.min(100, it.v) + '%;' + (it.w ? 'background:' + it.w : '') + '"></i></div>' + (it.sub ? '<small style="font-size:11.5px;color:var(--redup)">' + it.sub + '</small>' : '') + '</div>'; }).join('') + '</div>'; }

/* ================= Tabel & paginasi ================= */
function tabel(kolom, rows, o) {
  o = o || {};
  if (!rows.length) return o.kosong || kosong('inbox', 'Belum ada data', 'Data akan tampil di sini.');
  return '<div class="tabel-wrap"><table class="tbl kartu-hp"><thead><tr>' + kolom.map(function (k) { return '<th class="' + (k.kelas || '') + '">' + esc(k.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r, i) { return '<tr class="' + (o.kelasBaris ? o.kelasBaris(r) : '') + (o.klik ? ' klik' : '') + '"' + (o.klik ? ' data-aksi="' + o.klik + '" data-id="' + esc(r.id) + '"' : '') + '>' + kolom.map(function (k, j) { return '<td class="' + (k.kelas || '') + (j === 0 ? ' utama-hp' : '') + '" data-l="' + esc(k.l) + '">' + (k.r ? k.r(r, i) : esc(r[k.k])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
function paginasi(h, label) {
  if (!h || !h.total) return '';
  var maks = Math.ceil(h.total / h.per), a = (h.hal - 1) * h.per + 1, b = Math.min(h.total, h.hal * h.per), tb = [];
  var tombol = function (n) { tb.push('<button data-aksi="hal" data-hal="' + n + '"' + (n === h.hal ? ' class="aktif"' : '') + '>' + n + '</button>'); };
  if (maks > 1) { tombol(1); var s = Math.max(2, h.hal - 1), e = Math.min(maks - 1, h.hal + 1); if (s > 2) tb.push('<span>…</span>'); for (var i = s; i <= e; i++) tombol(i); if (e < maks - 1) tb.push('<span>…</span>'); tombol(maks); }
  return '<div class="kaki-tabel"><span>Menampilkan ' + a + '–' + b + ' dari ' + angka(h.total) + ' ' + (label || 'data') + '</span>' + (maks > 1 ? '<div class="halaman"><button data-aksi="hal" data-hal="' + (h.hal - 1) + '"' + (h.hal <= 1 ? ' disabled' : '') + '>Sebelumnya</button>' + tb.join('') + '<button data-aksi="hal" data-hal="' + (h.hal + 1) + '"' + (h.hal >= maks ? ' disabled' : '') + '>Berikutnya</button></div>' : '') + '</div>';
}

/* ================= Router ================= */
var Halaman = {}, HST = {};
var Router = {
  seq: 0, saat: null,
  daftar: function (id, def) { def.id = id; Halaman[id] = def; },
  urai: function () {
    var h = location.hash.replace(/^#\/?/, ''), bagian = h.split('?'), id = bagian[0] || '', q = {};
    (bagian[1] || '').split('&').forEach(function (p) { if (!p) return; var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return { id: id, q: q };
  },
  ke: function (id, q) { var s = Object.keys(q || {}).filter(function (k) { return q[k] !== '' && q[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); var h = '#/' + id + (s ? '?' + s : ''); if (location.hash === h) this.tampilkan(); else location.hash = h; },
  awal: function () { if (!Sesi.boot) return 'login'; return Sesi.pengurus() ? 'dashboard' : 'beranda'; },
  tampilkan: function (opsi) {
    opsi = opsi || {}; var r = this.urai(), def = Halaman[r.id];
    if (def && def.publik) { Shell.hapus(); return this._render(def, r.q, $('#layar'), opsi); }
    if (!Sesi.boot) { if (r.id !== 'login') { history.replaceState(null, '', '#/login'); } Shell.hapus(); return this._render(Halaman.login, {}, $('#layar'), opsi); }
    if (!def || r.id === 'login' || (def.izin && !Sesi.boleh(def.izin[0], def.izin[1])) || (def.cek && !def.cek())) { var a = this.awal(); history.replaceState(null, '', '#/' + a); r = { id: a, q: {} }; def = Halaman[a]; }
    Shell.pasang(); Shell.tandaiMenu(def.menu || def.id);
    document.title = (def.judul || 'SIM-ORG') + ' · SIM-ORG DPW';
    return this._render(def, r.q, $('#isi'), opsi);
  },
  _render: function (def, q, wadah, opsi) {
    var seq = ++this.seq, self = this, el = document.createElement('div'); el.className = 'isi-hal';
    var dengar = [], ctx = {
      el: el, q: q, def: def, st: HST[def.id] = HST[def.id] || {},
      basi: function () { return seq !== self.seq; },
      aksi: function (nama, fn) { dengar.push(['click', '[data-aksi="' + nama + '"]', fn]); },
      on: function (ev, sel, fn) { dengar.push([ev, sel, fn]); },
      nanti: function (fn) { ctx._nanti = (ctx._nanti || []).concat(fn); },
      muatUlang: function () { wadah.firstElementChild && wadah.firstElementChild.classList.add('memuat-ulang'); return self.tampilkan({ diam: true }); },
      ganti: function (patch) { var b = Object.assign({}, q, patch); Object.keys(b).forEach(function (k) { if (b[k] === '' || b[k] == null) delete b[k]; }); self.ke(def.id, b); }
    };
    this.saat = { def: def, q: q, seq: seq };
    var tampakSkeleton = !opsi.diam && setTimeout(function () { if (seq === self.seq && def.kerangka !== false) { wadah.innerHTML = '<div class="isi-hal">' + skeleton(def.kerangka) + '</div>'; } }, 90);
    var gulir = opsi.diam ? window.scrollY : 0;
    return Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(tampakSkeleton); if (seq !== self.seq) return;
      ['click', 'change', 'input', 'submit', 'keydown'].forEach(function (ev) {
        var daftar = dengar.filter(function (d) { return d[0] === ev; }); if (!daftar.length) return;
        el.addEventListener(ev, function (e) { daftar.forEach(function (d) { var t = e.target.closest && e.target.closest(d[1]); if (t && el.contains(t)) d[2](t, e); }); });
      });
      if (opsi.diam) el.style.animation = 'none';
      wadah.innerHTML = ''; wadah.appendChild(el); window.scrollTo(0, gulir);
      (ctx._nanti || []).forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    }).catch(function (er) {
      clearTimeout(tampakSkeleton); if (seq !== self.seq) return; console.error(er);
      wadah.innerHTML = '<div class="isi-hal">' + kosong('cloud-off', 'Gagal memuat halaman', (er && er.message) || 'Terjadi kesalahan.', '<button class="btn btn-garis" onclick="Router.tampilkan()">' + ikon('refresh-cw') + 'Coba lagi</button>') + '</div>';
    });
  },
  segarkanDiam: debounce(function (paksa) { if (!Router.saat) return; if (paksa) Data.epoch++; Router.tampilkan({ diam: true }); }, 120)
};
window.addEventListener('hashchange', function () { Menu.tutup(); $('#app') && $('#app').classList.remove('laci-buka'); Router.tampilkan(); });

/* Prefetch niat: kursor/jari mendekat ke tautan menu → ambil data halaman lebih dulu */
var _niat = {};
['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
  document.addEventListener(ev, function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
    var r = a.getAttribute('href').slice(2).split('?'), d = Halaman[r[0]]; var kunciNiat = a.getAttribute('href'); if (!d || !d.muat || Date.now() - (_niat[kunciNiat] || 0) < 30000) return;
    var q = {}; (r[1] || '').split('&').forEach(function (p) { if (p) { var kv = p.split('='); q[kv[0]] = decodeURIComponent(kv[1] || ''); } });
    _niat[kunciNiat] = Date.now(); Data.prefetch(d.muat(q), true);
  }, { passive: true });
});

/* ================= Shell (sidebar, topbar, rail, navigasi bawah) ================= */
var MENU = [
  { id: 'dashboard', l: 'Dashboard', ik: 'layout-dashboard', cek: function () { return Sesi.pengurus(); } },
  { id: 'beranda', l: 'Beranda', ik: 'house', cek: function () { return !Sesi.pengurus(); } },
  { id: 'inbox', l: 'Kotak Masuk', ik: 'inbox', badge: 'inbox' },
  { id: 'kegiatan', l: 'Kegiatan', ik: 'calendar-days', iz: 'kegiatan' },
  { g: 'Keuangan', cek: function () { return Sesi.boleh('kas') || Sesi.boleh('iuran'); } },
  { id: 'kas', l: 'Buku Kas', ik: 'wallet', iz: 'kas' },
  { id: 'iuran', l: 'Iuran & Validasi', ik: 'scan-text', iz: 'iuran', badge: 'validasi' },
  { id: 'laporan', l: 'Laporan', ik: 'chart-pie', iz: 'dashboard' },
  { id: 'iuran-saya', l: 'Iuran Saya', ik: 'receipt', cek: function () { return !Sesi.pengurus(); } },
  { g: 'Administrasi', cek: function () { return Sesi.pengurus() || Sesi.boleh('dokumen'); } },
  { id: 'surat', q: '?jalur=organisasi', l: 'Surat Organisasi', ik: 'mail', iz: 'surat_org', badge: 'surat', menu: 'surat-organisasi' },
  { id: 'surat', q: '?jalur=keuangan', l: 'Surat Keuangan', ik: 'file-text', iz: 'surat_keu', menu: 'surat-keuangan' },
  { id: 'dokumen', l: 'Dokumen Resmi', ik: 'archive', iz: 'dokumen' },
  { id: 'tugas', l: 'Tugas Saya', ik: 'clipboard-check', cek: function () { return Sesi.pengurus(); }, badge: 'tugas' },
  { g: 'Organisasi', cek: function () { return true; } },
  { id: 'anggota', l: 'Anggota & Daerah', ik: 'users', iz: 'anggota' },
  { id: 'profil', l: 'Profil & Struktur', ik: 'network', iz: 'profil' },
  { id: 'crm', l: 'CRM & Notifikasi', ik: 'message-circle', iz: 'crm' },
  { id: 'pengaturan', l: 'Pengaturan', ik: 'settings', iz: 'pengaturan' },
  { id: 'akun', l: 'Akun Saya', ik: 'circle-user', cek: function () { return !Sesi.pengurus(); } }
];
var Shell = {
  terpasang: false,
  menuTampak: function () {
    var tampak = MENU.filter(function (m) { return m.g ? true : (m.cek ? m.cek() : true) && (!m.iz || Sesi.boleh(m.iz)); });
    return tampak.filter(function (m, i) { if (!m.g) return true; if (m.cek && !m.cek()) return false; var n = tampak[i + 1]; return n && !n.g; });
  },
  /* Peringatan untuk admin bila backend Apps Script belum sama versinya dengan tampilan (berkas .gs belum diganti / belum Deploy versi baru). */
  cekVersi: function () {
    var el = $('#bilahVersi'); if (!el) return;
    var mm = function (v) { return String(v || '').split('.').slice(0, 2).join('.'); };
    var beda = !!API.versiServer && mm(API.versiServer) !== mm(VERSI) && !APLIKASI.demo && Sesi.boleh('pengaturan', 'u');
    el.hidden = !beda; if (!beda) return;
    el.innerHTML = ikon('triangle-alert') + '<span><b>Server Apps Script masih versi ' + esc(API.versiServer) + ', tampilan sudah versi ' + VERSI + '.</b> Fitur baru seperti Kop Surat dan Input Saldo belum berfungsi. ' +
      'Ganti isi semua berkas backend dengan versi ' + VERSI + ', lalu <b>Deploy → Kelola deployment → ikon pensil → Versi: Versi baru → Deploy</b>.</span>';
  },
  pasang: function () {
    if (this.terpasang && $('#app')) return; var b = Sesi.boot, br = b.branding || {}, me = b.me;
    $('#layar').innerHTML = '<div id="app"><aside class="sidebar" aria-label="Navigasi utama"><div class="merek"><img src="img/logo.png" alt="Logo SP PLN"><div><b>SIM-ORG <em>DPW</em></b><small title="' + esc(APLIKASI.judul) + '">SP PLN · DPW Bali</small></div></div><nav id="nav"></nav><div class="bantuan"><button data-panduan>' + ikon('book-open') + 'Buka panduan penggunaan</button></div></aside><div class="scrim" data-tutup-laci></div>' +
      '<div class="utama"><header class="topbar"><button class="tb-menu" data-laci aria-label="Menu">' + ikon('menu') + '</button><span class="tb-logo"><img src="img/logo.png" alt=""><b>SIM-ORG</b></span>' +
      '<button class="wilayah" id="btnWil"' + (Sesi.pengurus() ? '' : ' hidden') + '>' + ikon('map-pin') + '<span class="teks-wil"></span>' + ikon('chevron-down') + '</button>' +
      '<label class="cari">' + ikon('search') + '<input id="cariGlobal" type="search" placeholder="Cari anggota, surat, atau dokumen…" autocomplete="off"></label>' +
      '<div class="tb-kanan"><button class="btn-tambah" id="btnTambah" aria-label="Aksi cepat"' + (Sesi.pengurus() ? '' : ' hidden') + '>' + ikon('plus') + '</button><button class="btn-lonceng" id="btnLonceng" aria-label="Pemberitahuan">' + ikon('bell') + '<i hidden></i></button>' +
      '<button class="pengguna" id="btnAkun">' + avatar(me.nama, { foto: me.foto_id }) + '<span class="nm"><b>' + esc(me.nama) + '</b><small>' + esc(me.role_nama || me.role) + '</small></span></button></div></header>' +
      '<div class="bilah-versi" id="bilahVersi" role="alert" hidden></div><div class="bungkus"><main id="isi"></main><aside class="rail" id="rail"' + (Sesi.pengurus() ? '' : ' hidden') + '><button data-rail="tugas" style="--c:#447BDD;--bg:#E2EBFA"><span class="bulat">' + ikon('clipboard-check') + '</span>Tugas</button><button data-rail="catatan" style="--c:#F09D50;--bg:#FDEEDF"><span class="bulat">' + ikon('notebook-pen') + '</span>Catatan</button><button data-rail="arsip" style="--c:#2D5E5B;--bg:#E0EDEC"><span class="bulat">' + ikon('archive') + '</span>Arsip</button><button class="plus" data-rail="tambah"><span class="bulat">' + ikon('plus') + '</span></button></aside></div></div>' +
      '<nav class="nav-bawah" id="navBawah"></nav></div>';
    this.terpasang = true; this.gambarMenu(); this.gambarWilayah(); this.badge(b.badge || {}); this.cekVersi();
    var app = $('#app');
    app.addEventListener('click', function (e) {
      var t = e.target.closest('[data-laci]'); if (t) { app.classList.toggle('laci-buka'); return; }
      if (e.target.closest('[data-tutup-laci]')) app.classList.remove('laci-buka');
      if (e.target.closest('#nav a')) app.classList.remove('laci-buka');
      var r = e.target.closest('[data-rail]'); if (r) Shell.rail(r.getAttribute('data-rail'), r);
      if (e.target.closest('[data-panduan]')) Shell.panduan();
    });
    $('#btnWil').addEventListener('click', function (e) { e.stopPropagation(); Shell.menuWilayah(this); });
    $('#btnTambah').addEventListener('click', function (e) { e.stopPropagation(); Shell.menuTambah(this); });
    $('#btnLonceng').addEventListener('click', function (e) { e.stopPropagation(); Shell.menuLonceng(this); });
    $('#btnAkun').addEventListener('click', function (e) { e.stopPropagation(); Shell.menuAkun(this); });
    $('#cariGlobal').addEventListener('keydown', function (e) { if (e.key === 'Enter' && this.value.trim()) Shell.cari(this.value.trim()); });
    Polling.mulai(); Diam.mulai();
    // ambil lebih dulu menu teratas milik peran saat idle
    Data.prefetch(this.menuTampak().filter(function (m) { return m.id && Halaman[m.id] && Halaman[m.id].muat; }).slice(0, 5).reduce(function (a, m) { return a.concat(Halaman[m.id].muat(Shell.qMenu(m))); }, []));
  },
  qMenu: function (m) { var q = {}; (m.q || '').replace(/^\?/, '').split('&').forEach(function (p) { if (p) { var kv = p.split('='); q[kv[0]] = kv[1]; } }); return q; },
  hapus: function () { if (this.terpasang) { this.terpasang = false; Polling.henti(); } },
  gambarMenu: function () {
    var html = '', badge = (Sesi.boot && Sesi.boot.badge) || {};
    this.menuTampak().forEach(function (m) {
      if (m.g) { html += '<div class="grup">' + esc(m.g) + '</div>'; return; }
      var n = m.badge && badge[m.badge]; html += '<a class="nav" href="#/' + m.id + (m.q || '') + '" data-menu="' + (m.menu || m.id) + '">' + ikon(m.ik) + '<span>' + esc(m.l) + '</span>' + (n ? '<em class="jml" data-badge="' + m.badge + '">' + n + '</em>' : '<em class="jml" data-badge="' + (m.badge || '') + '" hidden></em>') + '</a>';
    });
    $('#nav').innerHTML = html;
    var bawah = Sesi.pengurus() ? [['dashboard', 'Beranda', 'house'], Sesi.boleh('iuran') ? ['iuran', 'Iuran', 'credit-card'] : ['inbox', 'Pesan', 'inbox'], ['kegiatan', 'Kegiatan', 'calendar-days'], ['dokumen', 'Dokumen', 'file-text'], ['__menu', 'Menu', 'menu']]
      : [['beranda', 'Beranda', 'house'], ['iuran-saya', 'Iuran', 'credit-card'], ['kegiatan', 'Kegiatan', 'calendar-days'], ['dokumen', 'Dokumen', 'file-text'], ['akun', 'Profil', 'circle-user']];
    $('#navBawah').innerHTML = bawah.map(function (x) { return x[0] === '__menu' ? '<a href="javascript:void 0" data-laci data-menu-b="__menu">' + ikon(x[2]) + x[1] + '</a>' : '<a href="#/' + x[0] + '" data-menu-b="' + x[0] + '">' + ikon(x[2]) + x[1] + '</a>'; }).join('');
  },
  tandaiMenu: function (id) {
    var r = Router.urai(), kunci = id === 'surat' || id === 'surat-edit' ? 'surat-' + (r.q.jalur || 'organisasi') : id;
    $$('#nav a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu') === kunci); });
    $$('#navBawah a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-menu-b') === id); });
  },
  badge: function (b) {
    if (!Sesi.boot) return; Sesi.boot.badge = Object.assign(Sesi.boot.badge || {}, b);
    $$('[data-badge]').forEach(function (x) { var k = x.getAttribute('data-badge'), n = k && Sesi.boot.badge[k]; x.hidden = !n; x.textContent = n || ''; });
    var i = $('#btnLonceng i'); if (i) i.hidden = !Sesi.boot.badge.inbox;
  },
  gambarWilayah: function () { var t = $('#btnWil .teks-wil'); if (t) t.textContent = 'Wilayah: ' + Sesi.daerahNama(Sesi.wilayah); },
  menuWilayah: function (btn) {
    if (Sesi.terkunciDaerah()) { toast('Data Anda dikunci ke ' + Sesi.daerahNama(Sesi.wilayah) + '.', 'peringatan'); return; }
    var d = [{ id: '', nama: 'Semua Daerah' }].concat(Sesi.boot.daerah || []);
    Menu.buka(btn, '<h6>Tampilkan data</h6>' + d.map(function (x) { return '<button data-pilih="' + esc(x.id) + '"' + (x.id === Sesi.wilayah ? ' class="pilih"' : '') + '>' + esc(x.nama) + '</button>'; }).join(''), { pilih: function (id) { Sesi.setWilayah(id); } });
  },
  aksiCepat: function () {
    return [Sesi.boleh('kas', 'b') && ['kas-baru', 'wallet', 'Catat transaksi kas'], Sesi.boleh('iuran', 'b') && ['tagihan-baru', 'receipt', 'Terbitkan tagihan iuran'],
      Sesi.boleh('surat_org', 'b') && ['surat-org', 'file-plus', 'Buat draf surat organisasi'], Sesi.boleh('surat_keu', 'b') && ['surat-keu', 'file-plus', 'Buat draf surat keuangan'],
      Sesi.boleh('dokumen', 'b') && ['dok-baru', 'upload', 'Unggah dokumen resmi'], Sesi.boleh('kegiatan', 'b') && ['kegiatan-baru', 'calendar-plus', 'Buat kegiatan'],
      Sesi.boleh('anggota', 'b') && ['anggota-baru', 'user-plus', 'Tambah anggota'], Sesi.boleh('inbox', 'b') && ['pesan-baru', 'send', 'Tulis pesan'], ['tugas-baru', 'clipboard-check', 'Tambah tugas']].filter(Boolean);
  },
  menuTambah: function (btn) { Menu.buka(btn, '<h6>Aksi cepat</h6>' + this.aksiCepat().map(function (a) { return '<button data-pilih="' + a[0] + '">' + ikon(a[1]) + esc(a[2]) + '</button>'; }).join(''), { kanan: true, pilih: function (k) { AksiCepat[k] && AksiCepat[k](); } }); },
  menuLonceng: function (btn) {
    var m = Menu.buka(btn, '<h6>Pemberitahuan</h6><div class="kosong" style="padding:20px">Memuat…</div>', { kanan: true, lebar: 340 });
    Q('inbox.list', { tab: 'belum' }, { ttl: 5000 }).then(function (d) {
      if (!Menu.aktif || Menu.aktif !== m) return; var rows = d.rows.slice(0, 6);
      m.innerHTML = '<h6>Pemberitahuan</h6>' + (rows.length ? rows.map(function (r) { return '<a class="notif" href="#/inbox?id=' + r.id + '"><p><b>' + esc(r.dari_nama) + '</b> · ' + esc(r.judul) + '</p><small>' + waktuLalu(r.pada) + '</small></a>'; }).join('<hr>') : '<div class="kosong" style="padding:18px"><b>Semua sudah dibaca</b></div>') + '<hr><a href="#/inbox">' + ikon('inbox') + 'Buka Kotak Masuk</a>';
    }).catch(function () { });
  },
  menuAkun: function (btn) {
    var me = Sesi.boot.me;
    Menu.buka(btn, '<div class="notif" style="cursor:default"><p><b>' + esc(me.nama) + '</b></p><small>' + esc(me.role_nama || '') + ' · ' + esc(me.daerah_nama || '') + '</small></div><hr>' +
      '<a href="#/akun">' + ikon('circle-user') + 'Akun saya & keamanan</a>' + (Sesi.pengurus() ? '<a href="#/iuran-saya">' + ikon('receipt') + 'Iuran saya</a>' : '') + '<a href="#/profil">' + ikon('network') + 'Profil DPW</a>' +
      (window.PasangPWA && PasangPWA.bisa() ? '<button data-pilih="pasang">' + ikon('download') + 'Pasang aplikasi di perangkat</button>' : '') + '<hr><button data-pilih="keluar">' + ikon('log-out') + 'Keluar</button>', { kanan: true, pilih: function (k) { if (k === 'keluar') Sesi.keluar(); if (k === 'pasang') PasangPWA.pasang(); } });
  },
  cari: function (q) {
    var tujuan = Sesi.boleh('anggota') ? ['anggota', { q: q }] : Sesi.boleh('dokumen') ? ['dokumen', { q: q }] : ['inbox', { q: q }];
    if (/^\d{3}\/|surat/i.test(q) && Sesi.boleh('surat_org')) tujuan = ['surat', { jalur: 'organisasi', q: q }];
    Router.ke(tujuan[0], tujuan[1]);
  },
  rail: function (k, btn) {
    if (k === 'tugas') Router.ke('tugas'); else if (k === 'arsip') Router.ke('dokumen'); else if (k === 'catatan') Catatan.buka(); else if (k === 'tambah') this.menuTambah(btn);
  },
  panduan: function () {
    var langkah = Sesi.pengurus() ? [['layout-dashboard', 'Dashboard', 'Ringkasan saldo kas, pertumbuhan anggota, status iuran, dan anggota per daerah. Ubah wilayah di kiri atas untuk memfilter.'],
      ['scan-text', 'Validasi iuran', 'Buka Iuran & Validasi → Antrean. AI membaca bukti transfer; periksa tabel "Hasil Baca AI vs Tagihan", lalu Setujui atau Tolak.'],
      ['wallet', 'Buku kas', 'Catat transaksi, impor dari Excel (unduh template dulu), dan tutup buku setiap akhir bulan.'],
      ['mail', 'Surat', 'Buat draf → Ajukan. Ketua meninjau lalu Setujui & Terbitkan: nomor dan QR verifikasi dibuat otomatis.'],
      ['plus', 'Aksi cepat', 'Tombol kuning + di kanan atas berisi pintasan pekerjaan yang paling sering.']]
      : [['receipt', 'Bayar iuran', 'Transfer ke rekening organisasi, lalu buka Iuran → pilih tagihan → unggah foto bukti. AI membaca bukti otomatis.'], ['calendar-days', 'Kegiatan', 'Lihat agenda dan tekan Absensi saat hadir.'], ['file-text', 'Dokumen', 'Unduh AD/ART, PKB, dan peraturan organisasi.'], ['download', 'Pasang di HP', 'Android: menu ⋮ → Instal aplikasi. iPhone: Bagikan → Tambahkan ke Layar Utama.']];
    Modal.buka({ judul: 'Panduan cepat', isi: '<div style="display:grid;gap:14px">' + langkah.map(function (l) { return '<div style="display:flex;gap:12px"><span class="kpi" style="padding:0;border:0;width:38px;height:38px;flex-shrink:0;display:grid;place-items:center;background:var(--kuning-muda);border-radius:10px;color:#8A6D00">' + ikon(l[0]) + '</span><div><b style="font-size:14px">' + esc(l[1]) + '</b><p style="font-size:13px;color:var(--teks-2);margin-top:2px">' + esc(l[2]) + '</p></div></div>'; }).join('') + '</div>', tombol: ['<button class="btn btn-primer" data-tutup>Mengerti</button>'] });
  }
};
var AksiCepat = {};   // diisi berkas halaman

/* Polling adaptif: hanya saat tab terlihat; 60 dtk saat aktif, 180 dtk saat diam */
var Polling = {
  t: null, aktifTerakhir: Date.now(),
  mulai: function () { var self = this; this.henti(); var tik = function () { var jeda = Date.now() - self.aktifTerakhir > 120000 ? 180000 : 60000; self.t = setTimeout(function () { if (!document.hidden && Sesi.boot) API.panggil('inbox.ringkas', {}, { diam: true }).then(function (b) { Shell.badge(b); }).catch(function () { }); tik(); }, jeda); }; tik(); },
  henti: function () { clearTimeout(this.t); }
};
/* Keluar otomatis bila tidak aktif (pengurus) */
var Diam = {
  t: null,
  mulai: function () {
    var menit = Number(((Sesi.boot || {}).branding || {}).SESI_DIAM_MENIT) || 0; if (!menit || !Sesi.pengurus()) return;
    var reset = function () { Polling.aktifTerakhir = Date.now(); clearTimeout(Diam.t); Diam.t = setTimeout(function () { if (Sesi.boot) Sesi.berakhir('Anda keluar otomatis karena tidak aktif ' + menit + ' menit.'); }, menit * 60000); };
    ['click', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { document.addEventListener(ev, reset, { passive: true }); }); reset();
  }
};
/* Catatan pribadi (rail kanan) */
var Catatan = {
  buka: function () {
    var m = Modal.buka({ judul: 'Catatan saya', laci: true, isi: '<form class="form" id="fCat"><textarea class="inp" name="isi" rows="3" placeholder="Tulis catatan singkat…"></textarea><button class="btn btn-primer" type="submit">' + ikon('plus') + 'Simpan catatan</button></form><div id="daftarCat" style="margin-top:16px;display:grid;gap:10px"></div>' });
    var gambar = function () { Q('catatan.list', {}, { paksa: true }).then(function (rows) { $('#daftarCat', m.el).innerHTML = rows.length ? rows.map(function (c) { return '<div class="kartu" style="padding:12px 14px"><div style="white-space:pre-wrap;font-size:13.5px">' + esc(c.isi) + '</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px"><small style="color:var(--redup)">' + waktuLalu(c.pada) + '</small><button class="btn-ikon" data-hapus="' + c.id + '" aria-label="Hapus">' + ikon('trash-2') + '</button></div></div>'; }).join('') : kosong('notebook-pen', 'Belum ada catatan', 'Catatan hanya terlihat oleh Anda.'); }); };
    $('#fCat', m.el).addEventListener('submit', function (e) { e.preventDefault(); var t = this.isi.value.trim(); if (!t) return; T('catatan.simpan', { isi: t }).then(function () { e.target.reset(); gambar(); }, galatKe); });
    m.el.addEventListener('click', function (e) { var b = e.target.closest('[data-hapus]'); if (b) T('catatan.hapus', { id: b.getAttribute('data-hapus') }).then(gambar, galatKe); });
    gambar();
  }
};

/* ================= PWA ================= */
var PasangPWA = { ev: null, bisa: function () { return !!this.ev; }, pasang: function () { if (!this.ev) return; this.ev.prompt(); this.ev.userChoice.then(function () { PasangPWA.ev = null; }); } };
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); PasangPWA.ev = e; });
if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });

/* ================= Mulai ================= */
function mulai() {
  Sesi.muatAwal(); API.hangatkan('buka');
  var r = Router.urai(), pub = Halaman[r.id] && Halaman[r.id].publik;
  if (pub || !API.token || !Sesi.me) return Router.tampilkan();
  var bootLama = Sesi.bootTersimpan();
  if (bootLama) {                                                   // F5 tanpa menunggu server
    Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Router.tampilkan();
    API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); Shell.gambarMenu(); Shell.badge(b.badge || {}); } }).catch(function () { });
    return;
  }
  Sesi.muatBoot().then(function () { Router.tampilkan(); }, function (er) { if (er.code !== 'AUTH_REQUIRED') { Sesi.hapus(); Router.tampilkan(); setTimeout(function () { galatKe(er); }, 100); } });
}
document.addEventListener('DOMContentLoaded', mulai);
