/* SIM-ORG DPW — mode demo.
 * Kode backend asli berjalan di Web Worker (demo/worker.js) dengan data contoh yang dibuat di browser ini.
 * Saat demo aktif, semua panggilan API dialihkan ke worker, bukan ke server Google Apps Script.
 * Status demo hanya tersimpan di sessionStorage tab ini dan hilang saat tab ditutup. */
'use strict';
var Demo = {
  KUNCI: 'simorg_demo', SNAP: 'simorg_demo_snap', SANDI: 'demo1234',
  AKUN: [
    { nia: 'PLN-DPW-0101', nama: 'Surya Atmaja', peran: 'Ketua DPW', grup: 'Pengurus DPW', coba: 'Pantau dashboard seluruh DPU, setujui surat, lihat laporan keuangan.' },
    { nia: 'PLN-DPW-0108', nama: 'Rina Kusuma', peran: 'Sekretaris DPW', grup: 'Pengurus DPW', coba: 'Buat & cetak surat (draf maupun final), atur kop surat, kelola kegiatan.' },
    { nia: 'PLN-DPW-0115', nama: 'Hendra Wijaya', peran: 'Bendahara DPW', grup: 'Pengurus DPW', coba: 'Validasi bukti transfer, terbitkan tagihan, input saldo manual, buku kas & tutup buku.' },
    { nia: 'PLN-DPW-0122', nama: 'Ketut Suardika', peran: 'Ketua DPU', grup: 'Pengurus DPU UP3 Bali Timur', coba: 'Lihat data anggota, kas, dan iuran khusus DPU sendiri.' },
    { nia: 'PLN-DPW-0143', nama: 'Luh Wulandari', peran: 'Sekretaris DPU', grup: 'Pengurus DPU UP3 Bali Timur', coba: 'Tambah & ubah anggota DPU, kelola kegiatan dan absensi.' },
    { nia: 'PLN-DPW-0150', nama: 'Gede Mahendra', peran: 'Bendahara DPU', grup: 'Pengurus DPU UP3 Bali Timur', coba: 'Validasi bukti iuran anggota DPU sendiri, catat pembayaran tunai.' },
    { nia: 'PLN-DPW-0129', nama: 'Ni Made Arsana', peran: 'Anggota', grup: 'Anggota & Sistem', coba: 'Lihat tagihan, unggah bukti transfer (dibaca AI), unduh kwitansi.' },
    { nia: 'PLN-DPW-0136', nama: 'Made Prasetya', peran: 'Superadmin', grup: 'Anggota & Sistem', coba: 'Pengaturan, peran & hak akses, beri kedudukan Ketua/Sekretaris/Bendahara.' }
  ],
  w: null, janji: null, n: 0, tunggu: {}, berkas: {},
  aktif: function () { try { return sessionStorage.getItem(this.KUNCI) === '1'; } catch (e) { return false; } },
  tersedia: function () { return APLIKASI.demoTersedia !== false && typeof Worker !== 'undefined'; },
  siap: function () {
    if (this.janji) return this.janji;
    var self = this;
    this.janji = new Promise(function (ok, gagal) {
      try { self.w = new Worker('demo/worker.js?v=' + VERSI); } catch (e) { gagal(new ApiError('DEMO', 'Browser ini tidak mendukung mode demo.')); return; }
      var snap = null; try { snap = sessionStorage.getItem(self.SNAP); } catch (e) { }
      self.w.onmessage = function (e) {
        var m = e.data || {};
        if (m.berkas) m.berkas.forEach(function (b) { if (self.berkas[b.id]) URL.revokeObjectURL(self.berkas[b.id]); self.berkas[b.id] = URL.createObjectURL(new Blob([b.buf], { type: b.mime })); });
        if (m.t === 'siap') ok(m);
        else if (m.t === 'galat') gagal(new ApiError('DEMO', 'Demo gagal disiapkan: ' + m.pesan));
        else if (m.t === 'res' && self.tunggu[m.id]) { self.tunggu[m.id](m.body); delete self.tunggu[m.id]; }
        else if (m.t === 'snap') { try { sessionStorage.setItem(self.SNAP, m.snap); } catch (er) { } }
      };
      self.w.onerror = function (e) { gagal(new ApiError('DEMO', 'Berkas demo tidak dapat dimuat (' + (e.message || 'demo/worker.js') + ').')); };
      self.w.postMessage({ t: 'mulai', snap: snap });
    });
    this.janji.catch(function () { self.janji = null; });
    return this.janji;
  },
  kirim: function (req) {
    var self = this;
    return this.siap().then(function () {
      return new Promise(function (ok) { var id = ++self.n; self.tunggu[id] = ok; self.w.postMessage({ t: 'req', id: id, body: JSON.stringify(req) }); });
    }).then(function (body) { return jeda(70 + Math.random() * 70).then(function () { return JSON.parse(body); }); });   // latensi kecil agar terasa seperti server
  },
  url: function (id) { return this.berkas[id] || 'img/logo.png'; },
  /* Masuk sebagai salah satu akun demo (sesi asli di tab ini dilepas, tanpa menyentuh login tersimpan). */
  masuk: function (nia) {
    var self = this;
    if (Sesi.me) Sesi.hapus();
    try { sessionStorage.setItem(this.KUNCI, '1'); } catch (e) { }
    APLIKASI.demo = true;
    return this.siap().then(function () {
      Data.hapusSemua();
      return T('auth.login', { login: nia, sandi: self.SANDI }, { lengkap: true, sesudah: SESUDAH_LOGIN() });
    }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me, false);
      var boot = res.sesudah && res.sesudah[0];
      if (boot && boot.ok) { Sesi.terapkanBoot(boot.data); return boot.data; }
      return Sesi.muatBoot();
    }).then(function () { Router.ke(Router.awal()); toast('Mode demo · masuk sebagai ' + Sesi.boot.me.nama, 'ok'); });
  },
  /* Pilihan akun demo (dibuka dari tombol "Coba akun demo" di halaman login). */
  pilih: function () {
    var grup = {}; this.AKUN.forEach(function (a) { (grup[a.grup] = grup[a.grup] || []).push(a); });
    var m = Modal.form({ judul: 'Coba Akun Demo', lebar: 'lebar', labelSimpan: 'Tutup', ikonSimpan: 'x',
      isi: '<div class="kotak-info" style="margin-bottom:14px">' + ikon('info') + '<span>Demo berjalan di browser ini saja dengan data contoh, tidak terhubung ke data asli organisasi, dan hilang saat tab ditutup. Kata sandi semua akun: <code>' + Demo.SANDI + '</code></span></div>' +
        Object.keys(grup).map(function (g) { return '<div class="demo-grup"><h3>' + esc(g) + '</h3>' + grup[g].map(function (a) {
          return '<div class="demo-akun">' + avatar(a.nama) + '<div><b>' + esc(a.nama) + '</b><span>' + esc(a.peran) + ' · <code>' + esc(a.nia) + '</code></span><small>' + esc(a.coba) + '</small></div><button type="button" class="btn btn-primer kecil" data-demo-nia="' + esc(a.nia) + '">Masuk</button></div>'; }).join('') + '</div>'; }).join('') +
        (Demo.aktif() ? '<button type="button" class="tautan" data-demo-keluar style="margin-top:6px">Keluar dari mode demo</button>' : ''),
      simpan: function () { } });
    m.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-demo-nia]');
      if (b) { $$('[data-demo-nia]', m.el).forEach(function (x) { x.disabled = true; }); b.classList.add('muat');
        Demo.masuk(b.getAttribute('data-demo-nia')).then(function () { m.tutup(); }, function (er) { $$('[data-demo-nia]', m.el).forEach(function (x) { x.disabled = false; }); b.classList.remove('muat'); galatKe(er); }); }
      if (e.target.closest('[data-demo-keluar]')) { m.tutup(); Demo.keluar(); }
    });
  },
  gantiAkun: function () { Sesi.hapus(); Shell.hapus(); location.hash = '#/login?demo=1'; },
  ulang: function () {
    konfirmasi({ judul: 'Atur ulang data demo?', pesan: 'Semua perubahan selama demo dihapus dan data contoh dibuat ulang.', label: 'Atur Ulang' }).then(function (ya) {
      if (!ya) return; try { sessionStorage.removeItem(Demo.SNAP); } catch (e) { }
      if (Demo.w) Demo.w.terminate(); Demo.w = null; Demo.janji = null; Sesi.hapus(); Shell.hapus(); location.hash = '#/login?demo=1'; Router.tampilkan(); toast('Data demo dibuat ulang', 'ok');
    });
  },
  keluar: function () {
    if (this.w) this.w.terminate(); this.w = null; this.janji = null;
    Sesi.hapus(); try { sessionStorage.removeItem(this.KUNCI); sessionStorage.removeItem(this.SNAP); } catch (e) { }
    APLIKASI.demo = false; Shell.hapus(); location.hash = '#/login'; Router.tampilkan(); toast('Anda keluar dari mode demo', 'ok');
  },
  menu: function (tombol) {
    Menu.buka(tombol, '<div class="demo-menu-kepala"><b>Mode Demo</b><small>Data contoh, hanya di browser ini</small></div><hr>' +
      '<button data-pilih="ganti">' + ikon('users') + 'Ganti akun demo</button><button data-pilih="ulang">' + ikon('rotate-ccw') + 'Atur ulang data demo</button><hr><button data-pilih="keluar">' + ikon('log-out') + 'Keluar dari demo</button>',
    { kanan: true, lebar: 230, pilih: function (k) { if (k === 'ganti') Demo.gantiAkun(); else if (k === 'ulang') Demo.ulang(); else Demo.keluar(); } });
  }
};

/* ---------- Sambungkan ke klien API & sesi (hanya berpengaruh saat demo aktif) ---------- */
(function () {
  var asli = { siap: API.siap, kirim: API._kirim, hangat: API.hangatkan, ingat: Sesi.ingat, muatAwal: Sesi.muatAwal, hapus: Sesi.hapus, simpan: Sesi.simpan, foto: window.fotoUrl, pasang: Shell.pasang };
  API.siap = function () { return Demo.aktif() || asli.siap.call(API); };
  API._kirim = function (req, o, coba) { return Demo.aktif() ? Demo.kirim(req) : asli.kirim.call(API, req, o, coba); };
  API.hangatkan = function (l) { if (!Demo.aktif()) asli.hangat.call(API, l); };
  Sesi.ingat = function () { return Demo.aktif() ? false : asli.ingat.call(Sesi); };
  Sesi.muatAwal = function () {
    if (!Demo.aktif()) return asli.muatAwal.call(Sesi);
    try { var t = sessionStorage.getItem('tok'), me = JSON.parse(sessionStorage.getItem('me') || 'null'); if (t && me) { API.token = t; Sesi.me = me; } } catch (e) { }
  };
  Sesi.simpan = function (token, me, ingat) {
    if (!Demo.aktif()) return asli.simpan.call(Sesi, token, me, ingat);
    Sesi.me = me; API.token = token; try { sessionStorage.setItem('tok', token); sessionStorage.setItem('me', JSON.stringify(me)); } catch (e) { }
  };
  Sesi.simpanToken = (function (f) { return function (t) { if (!Demo.aktif()) return f.call(Sesi, t); API.token = t; try { sessionStorage.setItem('tok', t); } catch (e) { } }; })(Sesi.simpanToken);
  Sesi.hapus = function () {
    if (!Demo.aktif()) return asli.hapus.call(Sesi);
    var snap = null; try { snap = sessionStorage.getItem(Demo.SNAP); } catch (e) { }
    Data.hapusSemua(); API.token = ''; Sesi.boot = null; Sesi.me = null;
    try { sessionStorage.clear(); sessionStorage.setItem(Demo.KUNCI, '1'); if (snap) sessionStorage.setItem(Demo.SNAP, snap); } catch (e) { }
  };
  window.fotoUrl = function (id, sz) { return Demo.aktif() ? Demo.url(id) : asli.foto(id, sz); };
  Shell.pasang = function () {
    var r = asli.pasang.apply(Shell, arguments), kanan = $('.tb-kanan');
    if (Demo.aktif() && kanan && !$('#demoChip')) { kanan.insertAdjacentHTML('afterbegin', '<button class="demo-chip" id="demoChip" aria-label="Menu mode demo"><i></i>Demo</button>'); $('#demoChip').addEventListener('click', function () { Demo.menu(this); }); }
    return r;
  };
  if (/[?&#]demo\b/.test(location.search + location.hash) && !Demo.aktif() && Demo.tersedia()) { try { history.replaceState(null, '', location.pathname + '#/login?demo=1'); } catch (e) { } }
  if (Demo.aktif()) { APLIKASI.demo = true; Demo.siap().catch(function (er) { toast(er.message, 'galat'); }); }
})();
