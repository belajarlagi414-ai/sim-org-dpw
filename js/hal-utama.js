/* SIM-ORG DPW — halaman utama: masuk/aktivasi, verifikasi publik, dashboard pengurus,
 * beranda anggota, kotak masuk, tugas saya, akun & keamanan. */
'use strict';
var SESUDAH_LOGIN = function () { return [['auth.boot', {}], ['dash.data', { daerah: '', mode: 'bulan' }], ['dash.anggota', {}]]; };
function salam() { var j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; }

/* ---------------- Halaman depan (landing) + akun demo ---------------- */
var FITUR_DEPAN = [
  ['users', 'Anggota & Kedudukan', 'Data anggota per DPU, impor Excel, dan kedudukan Ketua, Sekretaris, Bendahara DPW maupun DPU dengan jabatan otomatis.'],
  ['scan-text', 'Iuran & Validasi Bukti', 'Tagihan bulanan terbit sekali klik. Bukti transfer dibaca AI lalu dicocokkan dengan nominal, rekening, dan tanggal.'],
  ['wallet', 'Buku Kas & Laporan', 'Kas masuk/keluar per akun, tutup buku bulanan, arus kas, dan rekap iuran per DPU siap ekspor.'],
  ['mail', 'Surat & Kop Surat', 'Draf surat dengan template, persetujuan Ketua, nomor otomatis, kop surat yang bisa diatur, dan cetak draf maupun final.'],
  ['calendar-days', 'Kegiatan & Absensi', 'Agenda kegiatan, dokumentasi foto, dan daftar hadir anggota di setiap DPU.'],
  ['bell-ring', 'Notifikasi WA & Email', 'Pengingat tagihan dan kabar persetujuan lewat WhatsApp dan email, lengkap dengan CRM kontak.']
];
var ALUR_DEPAN = [
  ['receipt', 'Tagihan terbit', 'Bendahara menerbitkan iuran beberapa bulan sekaligus untuk semua anggota aktif.'],
  ['upload', 'Anggota unggah bukti', 'Satu bukti transfer bisa melunasi beberapa bulan tagihan.'],
  ['sparkles', 'AI membaca bukti', 'Nominal, rekening tujuan, tanggal, dan nomor referensi dicocokkan otomatis.'],
  ['badge-check', 'Disetujui, kwitansi terbit', 'Bendahara menyetujui satu klik; kwitansi bernomor langsung bisa diunduh anggota.']
];
var KEDUDUKAN_DEPAN = [
  ['Pengurus DPW', 'landmark', ['Ketua DPW', 'Sekretaris DPW', 'Bendahara DPW'], 'Melihat seluruh DPU, menyetujui surat, dan mengelola keuangan wilayah.'],
  ['Pengurus DPU', 'building-2', ['Ketua DPU', 'Sekretaris DPU', 'Bendahara DPU', 'Pengurus'], 'Pilihan kedudukan menyesuaikan DPU asal; data terbatas pada DPU masing-masing.'],
  ['Anggota', 'user-round', ['Anggota Biasa'], 'Melihat tagihan sendiri, mengunggah bukti transfer, dan mengunduh kwitansi.']
];
function mockDepan() {
  var batang = [46, 62, 55, 74, 68, 88].map(function (h, i) { return '<i style="height:' + h + '%"' + (i === 5 ? ' class="kini"' : '') + '></i>'; }).join('');
  return '<div class="d-mock" aria-hidden="true"><div class="d-mock-bar"><i></i><i></i><i></i><span>Dashboard · DPW Bali</span></div><div class="d-mock-isi">' +
    '<div class="d-mock-kpi"><div><small>Anggota aktif</small><b>1.248</b></div><div><small>Iuran bulan ini</small><b>Rp 37,4 jt</b></div><div class="k"><small>Bukti menunggu</small><b>12</b></div></div>' +
    '<div class="d-mock-grafik"><small>Iuran masuk · 6 bulan</small><div class="d-batang">' + batang + '</div></div>' +
    '<div class="d-mock-daftar">' + [['Bukti iuran · UP3 Bali Selatan', 'Cocok', 'ok'], ['Surat Undangan Rapat Kerja', 'Ditinjau', 'warn'], ['Kas keluar · Konsumsi rapat', 'Tercatat', 'mute']].map(function (x) { return '<div><span>' + x[0] + '</span><em class="' + x[2] + '">' + x[1] + '</em></div>'; }).join('') + '</div>' +
    '</div><small class="d-mock-ket">Contoh tampilan</small></div>';
}
Router.daftar('mulai', {
  publik: true, kerangka: false, judul: 'Beranda',
  render: function (ctx) {
    var demo = !!(window.Demo && Demo.tersedia()), adaSesi = !!(API.token && Sesi.me), grup = {};
    if (demo) Demo.AKUN.forEach(function (a) { (grup[a.grup] = grup[a.grup] || []).push(a); });
    document.title = 'SIM-ORG DPW · ' + APLIKASI.ringkas;
    var tombolMasuk = adaSesi ? '<a class="btn btn-primer" href="#/">' + ikon('layout-dashboard') + 'Buka Aplikasi</a>' : '<a class="btn btn-primer" href="#/login">' + ikon('log-in') + 'Masuk</a>';
    ctx.el.innerHTML = '<div class="depan">' +
      '<header class="d-nav"><div class="d-wrap"><a class="d-merek" href="#/mulai"><img src="img/logo.png" alt="Logo Serikat Pekerja PT PLN (Persero)"><span><b>SIM-ORG <em>DPW</em></b><small>SP PLN · DPW Bali</small></span></a>' +
        '<nav class="d-tautan"><button data-gulir="fitur">Fitur</button><button data-gulir="alur">Alur Iuran</button><button data-gulir="kedudukan">Kedudukan</button>' + (demo ? '<button data-gulir="demo">Akun Demo</button>' : '') + '</nav>' + tombolMasuk + '</div></header>' +
      '<section class="d-hero"><div class="d-wrap d-hero-grid"><div class="d-hero-teks"><span class="portal"><i></i>Portal internal resmi</span>' +
        '<h1>Sistem Informasi Manajemen <em>Organisasi</em></h1><p class="d-judul-lengkap">' + esc(APLIKASI.organisasi) + '<br>' + esc(APLIKASI.wilayah) + '</p>' +
        '<p class="d-lead">Satu aplikasi untuk data anggota, iuran, buku kas, surat, dan kegiatan DPW beserta seluruh DPU. Bisa dibuka di laptop dan dipasang di HP.</p>' +
        '<div class="d-cta">' + (adaSesi ? '<a class="btn btn-primer besar" href="#/">' + ikon('layout-dashboard') + 'Buka Aplikasi</a>' : '<a class="btn btn-primer besar" href="#/login">' + ikon('log-in') + 'Masuk ke Aplikasi</a>') + (demo ? '<button class="btn d-garis besar" data-gulir="demo">' + ikon('play') + 'Coba Akun Demo</button>' : '') + '</div>' +
        '<ul class="d-fakta"><li>' + ikon('smartphone') + 'Bisa dipasang di HP</li><li>' + ikon('sparkles') + 'Bukti transfer dibaca AI</li><li>' + ikon('shield-check') + 'Data di Google Workspace organisasi</li></ul></div>' + mockDepan() + '</div></section>' +
      '<section class="d-bagian" id="d-fitur"><div class="d-wrap"><div class="d-kepala"><small>Fitur</small><h2>Semua urusan organisasi di satu tempat</h2><p>Dirancang untuk alur kerja pengurus DPW dan DPU: dari pencatatan anggota sampai laporan keuangan.</p></div><div class="d-fitur">' +
        FITUR_DEPAN.map(function (f) { return '<article><span class="d-ikon">' + ikon(f[0]) + '</span><h3>' + esc(f[1]) + '</h3><p>' + esc(f[2]) + '</p></article>'; }).join('') + '</div></div></section>' +
      '<section class="d-bagian d-abu" id="d-alur"><div class="d-wrap"><div class="d-kepala"><small>Alur iuran</small><h2>Dari tagihan sampai kwitansi, tanpa rekap manual</h2></div><ol class="d-alur">' +
        ALUR_DEPAN.map(function (a, i) { return '<li><span class="d-nomor">' + (i + 1) + '</span><span class="d-ikon">' + ikon(a[0]) + '</span><h3>' + esc(a[1]) + '</h3><p>' + esc(a[2]) + '</p></li>'; }).join('') + '</ol></div></section>' +
      '<section class="d-bagian" id="d-kedudukan"><div class="d-wrap"><div class="d-kepala"><small>Kedudukan & hak akses</small><h2>Akses mengikuti kedudukan di organisasi</h2><p>Kedudukan dipilih saat menambah anggota. Jabatan terisi otomatis dan setiap kedudukan inti hanya bisa dipegang satu orang per DPW/DPU.</p></div><div class="d-tingkat">' +
        KEDUDUKAN_DEPAN.map(function (k) { return '<article><span class="d-ikon">' + ikon(k[1]) + '</span><h3>' + esc(k[0]) + '</h3><div class="baris-chip">' + k[2].map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('') + '</div><p>' + esc(k[3]) + '</p></article>'; }).join('') + '</div></div></section>' +
      (demo ? '<section class="d-bagian d-gelap" id="d-demo"><div class="d-wrap"><div class="d-kepala"><small>Akun demo</small><h2>Coba langsung dengan data contoh</h2>' +
        '<p>Pilih kedudukan, lalu klik <b>Masuk</b>. Demo berjalan sepenuhnya di browser Anda, tidak terhubung ke data asli organisasi, dan hilang saat tab ditutup. Kata sandi semua akun: <code>' + Demo.SANDI + '</code></p></div>' +
        Object.keys(grup).map(function (g) { return '<div class="d-grup"><h3>' + esc(g) + '</h3><div class="d-akun">' + grup[g].map(function (a) {
          return '<article><div class="d-akun-atas">' + avatar(a.nama) + '<div><b>' + esc(a.nama) + '</b><span>' + esc(a.peran) + '</span></div></div><p>' + esc(a.coba) + '</p>' +
            '<div class="d-akun-bawah"><code>' + esc(a.nia) + '</code><button class="btn btn-primer kecil" data-aksi="demo" data-nia="' + esc(a.nia) + '">Masuk ' + ikon('arrow-right') + '</button></div></article>'; }).join('') + '</div></div>'; }).join('') +
        (window.Demo && Demo.aktif() ? '<p class="d-demo-aktif">' + ikon('info') + 'Mode demo sedang aktif di tab ini. <button class="tautan" data-aksi="keluar-demo">Keluar dari demo</button></p>' : '') + '</div></section>' : '') +
      '<footer class="d-kaki"><div class="d-wrap"><span>© ' + new Date().getFullYear() + ' ' + esc(APLIKASI.ringkas) + '</span><span>SIM-ORG DPW · Versi ' + VERSI + '</span></div></footer></div>';
    var gulir = function (id) { var el = $('#d-' + id, ctx.el); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    ctx.on('click', '[data-gulir]', function (b) { gulir(b.getAttribute('data-gulir')); });
    ctx.aksi('demo', function (b) {
      var semua = $$('[data-aksi="demo"]', ctx.el); semua.forEach(function (x) { x.disabled = true; }); b.classList.add('muat');
      Demo.masuk(b.getAttribute('data-nia')).catch(function (er) { semua.forEach(function (x) { x.disabled = false; }); b.classList.remove('muat'); galatKe(er); });
    });
    ctx.aksi('keluar-demo', function () { Demo.keluar(); });
    if (ctx.q.ke) ctx.nanti(function () { setTimeout(function () { gulir(ctx.q.ke); }, 60); });
    if (!(window.Demo && Demo.aktif())) API.hangatkan('depan');
  }
});

/* ---------------- Masuk & aktivasi ---------------- */
Router.daftar('login', {
  judul: 'Masuk', kerangka: false,
  render: function (ctx) {
    var tab = ctx.st.tab || 'masuk', isi = ctx.st.isi || {};
    var kekuatanHtml = '<div class="kekuatan"><i style="width:0"></i></div><div class="daftar-cek"><span data-c="p">• Minimal 8 karakter</span><span data-c="h">• Mengandung huruf</span><span data-c="a">• Mengandung angka</span></div>';
    ctx.el.innerHTML = '<div class="login"><section class="login-kiri"><div><span class="portal"><i></i>Portal internal resmi</span></div><div class="tengah"><div class="login-logo"><img src="img/logo.png" alt="Logo Serikat Pekerja PT PLN (Persero)"></div><h1>SIM-ORG <em>DPW</em></h1><p>Sistem Informasi Manajemen Organisasi</p><p class="judul-org">' + esc(APLIKASI.organisasi) + '<br>' + esc(APLIKASI.wilayah) + '</p>' + (APLIKASI.demo ? '' : '<a class="login-beranda" href="#/">' + ikon('arrow-left') + ' Beranda &amp; akun demo</a>') + '</div><div class="login-kaki"><span>© ' + new Date().getFullYear() + ' ' + esc(APLIKASI.ringkas) + '</span><span>Versi ' + VERSI + '</span></div></section>' +
      '<section class="login-kanan"><div class="login-kotak"><div class="segmen login-tab" role="tablist"><button data-aksi="tab" data-tab="masuk" class="' + (tab === 'masuk' ? 'aktif' : '') + '">Masuk</button><button data-aksi="tab" data-tab="aktivasi" class="' + (tab === 'aktivasi' ? 'aktif' : '') + '">Buat Sandi Baru (Login Pertama)</button></div>' +
      (API.siap() ? '' : '<div class="kotak-warn" style="margin-top:16px">' + ikon('triangle-alert') + '<span><b>Konfigurasi belum lengkap.</b> Isi alamat server (URL /exec) di <code>js/config.js</code>, lalu muat ulang halaman.</span></div>') +
      (tab === 'masuk' ? '<h2>Masuk</h2><p>Gunakan NIA atau email yang terdaftar</p><form class="form" id="fMasuk" novalidate><div class="kotak-galat" id="galatMasuk" hidden></div>' +
        medan({ n: 'login', l: 'NIA atau Email', ph: 'Contoh: PLN-DPW-0142 atau nama@pln.co.id', wajib: true, v: isi.login, attr: 'autocomplete="username"' }) + medan({ n: 'sandi', l: 'Kata Sandi', t: 'sandi', ph: 'Masukkan kata sandi Anda', wajib: true }) +
        medan({ n: 'ingat', l: 'Tetap masuk di perangkat ini', t: 'checkbox', v: Sesi.ingat() }) + '<button class="btn btn-primer penuh" type="submit" style="height:44px">Masuk</button><p style="text-align:center;font-size:13px;color:var(--teks-2)">Lupa sandi? <b style="color:var(--teal)">Hubungi Superadmin</b> untuk reset.</p></form>'
      : '<h2>Buat Sandi Baru</h2><p>Untuk login pertama atau setelah sandi direset. Gunakan sandi awal dari pengurus.</p><form class="form" id="fAktif" novalidate><div class="kotak-galat" id="galatAktif" hidden></div>' + (isi.pesan ? '<div class="kotak-info">' + ikon('info') + '<span>' + esc(isi.pesan) + '</span></div>' : '') +
        medan({ n: 'login', l: 'NIA atau Email', wajib: true, v: isi.login, attr: 'autocomplete="username"' }) + medan({ n: 'sandi_lama', l: 'Sandi awal / sementara', t: 'sandi', wajib: true }) +
        medan({ n: 'sandi_baru', l: 'Kata sandi baru', t: 'sandi', wajib: true, auto: 'new-password', ph: 'Minimal 8 karakter' }) + kekuatanHtml + medan({ n: 'ulang', l: 'Ulangi kata sandi baru', t: 'sandi', wajib: true, auto: 'new-password' }) +
        medan({ n: 'ingat', l: 'Tetap masuk di perangkat ini', t: 'checkbox', v: Sesi.ingat() }) + '<button class="btn btn-primer penuh" type="submit" style="height:44px">Simpan & Masuk</button></form>') + '</div></section></div>';
    if (isi.sandi_lama) ctx.nanti(function () { var x = $('[name=sandi_lama]', ctx.el); if (x) x.value = isi.sandi_lama; isi.sandi_lama = ''; var b = $('[name=sandi_baru]', ctx.el); if (b) b.focus(); });
    ctx.aksi('tab', function (b) { ctx.st.tab = b.getAttribute('data-tab'); Router.tampilkan({ diam: true }); });
    ctx.on('input', '[name=sandi_baru]', function (x) {
      var v = x.value, c = { p: v.length >= 8, h: /[A-Za-z]/.test(v), a: /\d/.test(v) }, n = (c.p ? 1 : 0) + (c.h ? 1 : 0) + (c.a ? 1 : 0) + (v.length >= 12 ? 1 : 0);
      var bar = $('.kekuatan i', ctx.el); bar.style.width = n * 25 + '%'; bar.style.background = n <= 1 ? '#DC2626' : n === 2 ? '#F59E0B' : '#2D5E5B';
      Object.keys(c).forEach(function (k) { var s = $('[data-c="' + k + '"]', ctx.el); s.classList.toggle('ya', c[k]); s.textContent = (c[k] ? '✓ ' : '• ') + s.textContent.slice(2); });
    });
    var berhasil = function (res, ingat) {
      Sesi.simpan(res.data.token, res.data.me, ingat); var boot = res.sesudah && res.sesudah[0];
      var lanjut = function () { ctx.st.tab = 'masuk'; ctx.st.isi = {}; Router.ke(Router.awal()); toast(salam() + ', ' + Sesi.boot.me.nama.split(' ')[0] + '!', 'ok'); };
      if (boot && boot.ok) { Sesi.terapkanBoot(boot.data); lanjut(); } else Sesi.muatBoot().then(lanjut, galatKe);
    };
    ctx.on('submit', '#fMasuk', function (f, e) {
      e.preventDefault(); var d = ambilForm(f), g = $('#galatMasuk', ctx.el), btn = $('button[type=submit]', f); g.hidden = true; bersihGalat(f);
      var cek = wajibKosong(f); if (cek) { tampilGalat(f, cek); return; }
      btn.classList.add('muat'); btn.disabled = true; Data.hapusSemua();
      T('auth.login', { login: d.login, sandi: d.sandi }, { lengkap: true, sesudah: SESUDAH_LOGIN() }).then(function (res) {
        btn.classList.remove('muat'); btn.disabled = false;
        if (res.data.wajib_ganti) { ctx.st.tab = 'aktivasi'; ctx.st.isi = { login: d.login, sandi_lama: d.sandi, pesan: 'Halo ' + (res.data.nama || '') + ', ini login pertama Anda (atau sandi baru saja direset). Buat kata sandi baru untuk melanjutkan.' }; Router.tampilkan({ diam: true }); return; }
        berhasil(res, d.ingat);
      }, function (er) { btn.classList.remove('muat'); btn.disabled = false; g.innerHTML = ikon('circle-alert') + '<span>' + esc(er.message) + '</span>'; g.hidden = false; });
    });
    ctx.on('submit', '#fAktif', function (f, e) {
      e.preventDefault(); var d = ambilForm(f), g = $('#galatAktif', ctx.el), btn = $('button[type=submit]', f); g.hidden = true; bersihGalat(f);
      var cek = wajibKosong(f); if (cek) { tampilGalat(f, cek); return; }
      if (d.sandi_baru !== d.ulang) { tampilGalat(f, { ulang: 'Tidak sama dengan sandi baru' }); return; }
      btn.classList.add('muat'); btn.disabled = true; Data.hapusSemua();
      T('auth.aktivasi', { login: d.login, sandi_lama: d.sandi_lama, sandi_baru: d.sandi_baru }, { lengkap: true, sesudah: SESUDAH_LOGIN() }).then(function (res) { btn.classList.remove('muat'); berhasil(res, d.ingat); },
        function (er) { btn.classList.remove('muat'); btn.disabled = false; if (er.fields) tampilGalat(f, { sandi_baru: er.fields.baru }); g.innerHTML = ikon('circle-alert') + '<span>' + esc(er.message) + '</span>'; g.hidden = false; });
    });
    API.hangatkan('login');
  }
});

/* ---------------- Verifikasi publik (QR surat & kwitansi) ---------------- */
Router.daftar('verifikasi', {
  publik: true, judul: 'Verifikasi Keaslian Dokumen', kerangka: false,
  render: function (ctx) {
    var kepala = '<div style="padding:22px 22px 10px"><div style="display:flex;align-items:center;gap:10px;justify-content:center"><img src="img/logo.png" alt="" width="40" height="40"><div style="text-align:left"><b style="font-size:16px">SIM-ORG DPW</b><small style="display:block;color:var(--redup);font-size:11.5px">Serikat Pekerja PT PLN (Persero)</small></div></div><h1 style="font-size:22px;font-weight:600;margin-top:16px">Verifikasi Keaslian Dokumen</h1></div>';
    var kaki = '<p style="font-size:12px;color:var(--redup);padding:14px 22px;border-top:1px solid var(--garis-dalam)">' + ikon('qr-code') + ' Verifikasi dihasilkan otomatis melalui pemindaian kode QR resmi dokumen elektronik SIM-ORG DPW.</p>';
    if (!ctx.q.k) { ctx.el.innerHTML = '<div class="verif"><div class="kartu">' + kepala + kosong('qr-code', 'Pindai kode QR', 'Buka halaman ini dengan memindai kode QR pada surat atau kwitansi.') + '</div></div>'; return; }
    return API.panggil('verif.cek', { k: ctx.q.k }).then(function (d) {
      var isi = d.valid ? '<div class="perisai">' + ikon('shield-check') + '</div>' + lencana(d.jenis === 'surat' ? 'Dokumen Asli' : 'Kwitansi Asli', 'ok') + '<p style="font-size:13px;color:var(--teks-2);margin:10px 22px 16px">' + (d.jenis === 'surat' ? 'Surat ini terdaftar resmi dan tervalidasi dalam sistem administrasi ' : 'Kwitansi ini diterbitkan resmi oleh ') + esc(d.dpw || 'DPW') + '.</p><dl>' +
        (d.jenis === 'surat' ? [['Nomor', d.nomor], ['Perihal', d.perihal], ['Tanggal', d.tanggal], ['Penanda tangan', d.penanda_tangan], ['Status', d.status]] : [['Nomor kwitansi', d.nomor], ['Atas nama', d.nama], ['Jumlah', d.total], ['Tanggal validasi', d.tanggal]]).map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>'
        : '<div class="perisai bad">' + ikon('shield-x') + '</div>' + lencana('Dokumen Tidak Dikenal', 'bad') + '<p style="font-size:13px;color:var(--teks-2);margin:12px 22px 20px">Kode verifikasi tidak cocok dengan data resmi. Dokumen mungkin dipalsukan atau kodenya rusak. Hubungi sekretariat DPW untuk konfirmasi.</p>';
      ctx.el.innerHTML = '<div class="verif"><div class="kartu">' + kepala + isi + kaki + '</div></div>';
    });
  }
});

/* ---------------- Dashboard pengurus ---------------- */
var WARNA_STATUS_IURAN = [['belum', 'Belum Bayar', 'var(--s-belum)'], ['cek', 'Perlu Cek', 'var(--s-cek)'], ['ditolak', 'Ditolak', 'var(--s-tolak)'], ['siap', 'Siap Setujui', 'var(--s-siap)'], ['lunas', 'Lunas', 'var(--s-lunas)']];
var WARNA_SEG = { belum: '#8999B3', cek: '#FFD32C', ditolak: '#EF9534', siap: '#A5CE76', lunas: '#2E5E57' };
Router.daftar('dashboard', {
  judul: 'Dashboard', cek: function () { return Sesi.pengurus(); },
  muat: function (q) { return [['dash.data', { daerah: Sesi.wilayah, mode: q.mode || 'bulan' }]]; },
  render: function (ctx) {
    var mode = ctx.q.mode || 'bulan';
    return Q('dash.data', { daerah: Sesi.wilayah, mode: mode }).then(function (d) {
      if (ctx.basi()) return;
      var a = d.anggota, sr = a.seri, maks = Math.max(1, Math.max.apply(null, sr.map(function (s) { return s.baru; })));
      var jam = String(d.server || '').slice(11, 16);
      var saldo = (d.saldo || []).map(function (s, i) { return '<div class="saldo"><small><i style="background:' + (i ? 'var(--kuning)' : 'var(--teal)') + '"></i>Saldo ' + esc(s.nama) + '</small><b>' + rp(s.saldo) + '</b></div>'; }).join('');
      var bln = labelPeriode((d.iuran || {}).periode || periodeIni());
      var info = '<section class="kartu"><div class="kartu-kepala"><h2>Info Anggota per Bulan / Tahun</h2>' + (a.yoy != null ? lencana((a.yoy >= 0 ? '+' : '') + String(a.yoy).replace('.', ',') + '% YoY', 'ok') : '') +
        '<div class="kanan"><div class="segmen"><button data-aksi="mode" data-m="bulan" class="' + (mode === 'bulan' ? 'aktif' : '') + '">Per Bulan</button><button data-aksi="mode" data-m="tahun" class="' + (mode === 'tahun' ? 'aktif' : '') + '">Per Tahun</button></div></div></div>' +
        '<div class="kartu-isi"><div class="grid g3 tetap3" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="mini-kpi"><small>Total anggota aktif</small><b>' + angka(a.total) + '</b><span>' + a.daerah + ' daerah terdaftar</span></div>' +
        '<div class="mini-kpi"><small>Anggota baru (' + esc(sr[sr.length - 1].label) + ')</small><b>+' + a.baru + '</b><span style="color:var(--teks-2)">' + (a.naik_persen == null ? 'Periode berjalan' : (a.naik_persen >= 0 ? 'Naik ' : 'Turun ') + Math.abs(a.naik_persen) + '% dari ' + esc(sr[sr.length - 2].label)) + '</span></div>' +
        '<div class="mini-kpi"><small>Rata-rata pertumbuhan</small><b>+' + String(a.rata).replace('.', ',') + '</b><span style="color:var(--teks-2)">Anggota / bulan (' + new Date().getFullYear() + ')</span></div></div>' +
        '<div style="display:flex;justify-content:space-between;margin:18px 0 4px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--redup);font-weight:600"><span>Rekapitulasi ' + (mode === 'bulan' ? '6 bulan' : '5 tahun') + ' terakhir</span><span style="text-transform:none;letter-spacing:0;font-size:12px;color:var(--teks-2)">Total & penambahan</span></div>' +
        '<div class="batang">' + sr.map(function (s, i) { return '<div class="kol' + (i === sr.length - 1 ? ' akhir' : '') + '"><em>+' + s.baru + '</em><div class="bar" style="height:' + Math.max(8, s.baru / maks * 100) + '%" title="' + esc(s.label + ': +' + s.baru + ' (total ' + s.total + ')') + '"></div><span class="lbl">' + esc(s.label) + '</span><span class="tot">' + angka(s.total) + '</span></div>'; }).join('') + '</div></div></section>';
      var iuran = d.iuran ? '<section class="kartu"><div class="kartu-kepala"><h2>Ringkasan Iuran</h2><span class="kanan">' + lencana(bln.split(' ')[0].slice(0, 3) + ' ' + bln.split(' ')[1], 'mute') + '</span></div>' +
        donat(WARNA_STATUS_IURAN.map(function (w) { return { l: w[1], n: d.iuran[w[0]] || 0, w: WARNA_SEG[w[0]] }; }), { tengah: angka(d.iuran.total), label: 'Total Tagihan' }) +
        '<div class="legenda">' + [['lunas', 'Lunas'], ['siap', 'Siap Setujui'], ['cek', 'Perlu Cek'], ['ditolak', 'Ditolak'], ['belum', 'Belum Bayar']].map(function (w) { return '<div><i style="background:' + WARNA_SEG[w[0]] + '"></i><span><b>' + angka(d.iuran[w[0]] || 0) + '</b>' + w[1] + '</span></div>'; }).join('') + '</div>' +
        (Sesi.boleh('iuran', 'h') && (d.iuran.siap || d.iuran.cek) ? '<div style="padding:0 18px 16px"><a class="btn btn-garis penuh" href="#/iuran">' + ikon('scan-text') + 'Buka antrean validasi</a></div>' : '') + '</section>' : '';
      var perDaerah = '<section class="kartu"><div class="kartu-kepala"><h2>Anggota per Daerah</h2><a class="tautan kanan" href="#/anggota?tab=daerah">Lihat Semua</a></div><div class="kartu-isi" style="display:grid;gap:10px">' +
        d.per_daerah.map(function (x) { var lebih = x.total - x.contoh.length; return '<button class="daerah-baris' + (Sesi.wilayah === x.id ? ' pilih' : '') + '" data-aksi="daerah" data-id="' + esc(x.id) + '"><div style="flex:1;min-width:0"><b>' + esc(x.nama) + '</b><small>Total anggota ' + angka(x.total) + '</small></div><span class="tumpuk">' + x.contoh.map(function (ini, i) { return '<span class="av" style="background:' + WARNA_AV[(i + x.urutan) % WARNA_AV.length] + '">' + esc(ini) + '</span>'; }).join('') + (lebih > 0 ? '<span class="av lebih">+' + lebih + '</span>' : '') + '</span></button>'; }).join('') + '</div></section>';
      var surat = d.surat ? '<section class="kartu"><div class="kartu-kepala"><h2>Alur Surat</h2><a class="tautan kanan" href="#/surat?jalur=' + (Sesi.boleh('surat_org') ? 'organisasi' : 'keuangan') + '">Lihat Semua Surat</a></div><div class="kartu-isi"><div class="alur-mini" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + ['Draf', 'Diajukan', 'Ditinjau', 'Revisi', 'Disetujui', 'Terkirim'].map(function (s) { return '<div><small>' + s + '</small><b>' + (d.surat[s] || 0) + '</b></div>'; }).join('') + '</div></div></section>' : '';
      var keg = d.kegiatan ? '<section class="kartu"><div class="kartu-kepala"><h2>Kegiatan Mendatang</h2><a class="tautan kanan" href="#/kegiatan">Lihat Semua</a></div>' + (d.kegiatan.length ? d.kegiatan.map(function (k) { return '<a class="kegiatan-item" href="#/kegiatan?id=' + k.id + '" style="padding:12px 18px;border-bottom:1px solid var(--garis-dalam);color:inherit"><div class="tgl-ubin"><b>' + (+k.tanggal.slice(8)) + '</b><small>' + BLN3[+k.tanggal.slice(5, 7) - 1] + '</small></div><div class="tengah" style="min-width:0"><h3 style="font-size:14px">' + esc(k.judul) + '</h3><div class="meta"><span>' + ikon('clock') + esc(k.jam || '-') + '</span><span>' + ikon('map-pin') + esc(k.lokasi) + '</span></div></div></a>'; }).join('') : kosong('calendar-days', 'Belum ada agenda', 'Kegiatan yang dijadwalkan akan tampil di sini.')) + '</section>' : '';
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Dashboard</h1><div class="saldo-baris">' + saldo + '<span style="font-size:12.5px;color:var(--redup)">· diperbarui hari ini, ' + jam + ' WITA</span></div><button class="btn btn-garis" style="margin-top:12px" data-panduan>' + ikon('play') + 'Panduan Cepat</button></div>' +
        '<div class="aksi"><button class="wilayah" data-aksi="wil">' + ikon('map-pin') + esc(Sesi.daerahNama(Sesi.wilayah)) + ikon('chevron-down') + '</button></div></div>' +
        '<div class="grid g-dash"><div class="grid">' + info + perDaerah + '</div><div class="grid" style="align-content:start">' + iuran + surat + keg + '</div></div>';
    });
  },
  _: 0
});
Halaman.dashboard.render = (function (r) { return function (ctx) { ctx.aksi('mode', function (b) { ctx.ganti({ mode: b.getAttribute('data-m') }); }); ctx.aksi('daerah', function (b) { var id = b.getAttribute('data-id'); Sesi.setWilayah(Sesi.wilayah === id ? '' : id); }); ctx.aksi('wil', function (b) { Shell.menuWilayah(b); }); return r(ctx); }; })(Halaman.dashboard.render);

/* ---------------- Beranda anggota ---------------- */
Router.daftar('beranda', {
  judul: 'Beranda', cek: function () { return !Sesi.pengurus(); },
  muat: function () { return [['dash.anggota', {}]]; },
  render: function (ctx) {
    ctx.aksi('salin', function (b) { salinTeks(b.getAttribute('data-teks')); });
    ctx.aksi('dok', function (b) { bukaDokumen(b.getAttribute('data-id')); });
    return Q('dash.anggota', {}).then(function (d) {
      if (ctx.basi()) return;
      var t = d.tagihan, rek = (d.rekening || [])[0];
      var hero = t.length ? '<div class="hero-tagihan"><small>' + (t.length > 1 ? t.length + ' tagihan belum dibayar' : 'Tagihan ' + esc(t[0].periode_label)) + '</small><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b class="n">' + rp(d.total_terbuka) + '</b>' + lencanaStatus(t.some(function (x) { return x.status === 'Terlambat'; }) ? 'Terlambat' : 'Belum Bayar') + '</div>' +
        '<a class="btn btn-primer penuh" href="#/iuran-saya?langkah=1" style="height:44px">' + ikon('upload') + 'Unggah Bukti Transfer</a>' +
        (rek ? '<div class="rekening">' + ikon('landmark') + '<span>' + esc(rek.bank + ' · ' + rek.no + ' · a.n. ' + rek.an) + '</span><button class="btn kecil" data-aksi="salin" data-teks="' + esc(String(rek.no).replace(/\D/g, '')) + '">Salin</button></div>' : '') + '</div>'
        : '<div class="hero-tagihan"><small>Status iuran</small><b class="n" style="font-size:22px">Tidak ada tunggakan</b><span style="color:#B5BBC6;font-size:13px">Terima kasih sudah tertib iuran!</span></div>';
      var riwayat = d.riwayat.length ? d.riwayat.map(function (r) { return '<div class="baris-cek"><span><b style="color:var(--teks)">' + esc(r.periode_label) + '</b><small style="display:block;color:var(--redup)">' + esc(r.nama) + '</small></span><span style="text-align:right"><b style="justify-content:flex-end">' + rp(r.jumlah) + '</b>' + lencanaStatus(r.status) + '</span></div>'; }).join('') : '<p class="bantu" style="padding:8px 0">Belum ada riwayat pembayaran.</p>';
      var keg = d.kegiatan.length ? '<div style="display:flex;gap:12px;overflow-x:auto;padding-bottom:6px">' + d.kegiatan.map(function (k) { return '<a href="#/kegiatan?id=' + k.id + '" class="kartu" style="min-width:200px;max-width:220px;overflow:hidden;color:inherit"><div style="aspect-ratio:16/10;background:' + (k.sampul_id ? 'url(' + fotoUrl(k.sampul_id, 480) + ') center/cover' : 'linear-gradient(135deg,#2D5E5B,#46C5BE)') + ';position:relative"><span class="lencana kuning" style="position:absolute;left:8px;top:8px">' + tgl(k.tanggal) + '</span></div><div style="padding:10px 12px;font-size:13.5px;font-weight:600">' + esc(k.judul) + '</div></a>'; }).join('') + '</div>' : '<p class="bantu">Belum ada kegiatan.</p>';
      var dok = d.dokumen.length ? d.dokumen.map(function (x) { return '<button class="baris-cek" style="width:100%;text-align:left" data-aksi="dok" data-id="' + x.id + '"><span style="display:flex;gap:10px;align-items:center"><span class="ber" style="width:36px;height:36px;border-radius:8px;background:#FEE2E2;color:#DC2626;display:grid;place-items:center">' + ikon('file-text') + '</span><span><b style="color:var(--teks);font-weight:600">' + esc(x.judul) + '</b><small style="display:block;color:var(--redup)">' + esc(x.format + ' · ' + x.ukuran) + '</small></span></span>' + ikon('download') + '</button>'; }).join('') : '<p class="bantu">Belum ada dokumen.</p>';
      ctx.el.innerHTML = '<div style="max-width:760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px"><div><p style="color:var(--teks-2);font-size:13px">' + salam() + ',</p><h1 style="font-size:24px;font-weight:600">' + esc(d.nama) + '</h1>' + lencana(d.daerah, 'mute') + '</div>' + hero +
        '<section class="kartu"><div class="kartu-kepala"><h2>Riwayat Iuran</h2><a class="tautan kanan" href="#/iuran-saya">Lihat semua</a></div><div class="kartu-isi" style="padding-top:4px;padding-bottom:4px">' + riwayat + '</div></section>' +
        '<section><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h2 style="font-size:16px;font-weight:600">Kegiatan Terbaru</h2><a class="tautan" href="#/kegiatan">Lihat semua</a></div>' + keg + '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Dokumen Terbaru</h2><a class="tautan kanan" href="#/dokumen">Lihat semua</a></div><div class="kartu-isi" style="padding-top:4px;padding-bottom:4px">' + dok + '</div></section></div>';
    });
  }
});
function bukaDokumen(id, unduh) { T('dokumen.unduh', { id: id }, { tanpaSegar: true }).then(function (d) { window.open(unduh ? d.unduh : d.lihat, '_blank', 'noopener'); }, galatKe); }

/* ---------------- Kotak masuk ---------------- */
var TAB_INBOX = [['semua', 'Semua'], ['belum', 'Belum Dibaca'], ['surat', 'Surat Masuk'], ['disposisi', 'Disposisi'], ['sistem', 'Sistem & Iuran'], ['arsip', 'Arsip']];
function tautanModul(m) { if (!m.modul || !m.ref_id) return ''; if (m.modul === 'surat') return '#/surat-edit?id=' + m.ref_id; if (m.modul === 'iuran') return Sesi.boleh('iuran', 'h') && m.kategori !== 'Iuran' ? '#/iuran' : '#/iuran-saya'; return ''; }
Router.daftar('inbox', {
  judul: 'Kotak Masuk', kerangka: 'tabel',
  muat: function (q) { return [['inbox.list', { tab: q.tab || 'semua', q: q.q || '' }]]; },
  render: function (ctx) {
    var tab = ctx.q.tab || 'semua';
    ctx.aksi('tab', function (b) { ctx.ganti({ tab: b.getAttribute('data-tab'), id: '' }); });
    ctx.aksi('buka', function (b) { ctx.ganti({ id: b.getAttribute('data-id') }); });
    ctx.aksi('semua-dibaca', function () { T('inbox.bacaSemua', {}).then(function (r) { toast(r.dibaca + ' pesan ditandai dibaca', 'ok'); Shell.badge({ inbox: 0 }); ctx.muatUlang(); }, galatKe); });
    ctx.aksi('tulis', function () { AksiCepat['pesan-baru'](); });
    ctx.aksi('balas', function (b) { tulisPesan({ balas_id: b.getAttribute('data-id'), judul: 'Re: ' + b.getAttribute('data-judul') }); });
    ctx.aksi('arsip', function (b) { T('inbox.arsip', { id: b.getAttribute('data-id'), batal: tab === 'arsip' }).then(function () { toast(tab === 'arsip' ? 'Dikembalikan ke kotak masuk' : 'Pesan diarsipkan', 'ok'); ctx.ganti({ id: '' }); }, galatKe); });
    ctx.aksi('lampiran', function (b) { T('inbox.berkas', { id: b.getAttribute('data-id'), file_id: b.getAttribute('data-f') }, { tanpaSegar: true }).then(function (f) { bukaBase64(f, b.hasAttribute('data-unduh')); }, galatKe); });
    ctx.aksi('disposisi', function (b) { disposisiSurat(b.getAttribute('data-ref'), function () { ctx.muatUlang(); }); });
    ctx.on('keydown', '#cariInbox', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim(), id: '' }); });
    return Q('inbox.list', { tab: tab, q: ctx.q.q || '' }).then(function (d) {
      if (ctx.basi()) return;
      var pilih = d.rows.filter(function (m) { return m.id === ctx.q.id; })[0] || (window.innerWidth > 1024 ? d.rows[0] : null);
      if (pilih && !pilih.dibaca) { pilih.dibaca = true; T('inbox.baca', { id: pilih.id }, { diam: true, tanpaSegar: true }).then(function () { Shell.badge({ inbox: Math.max(0, ((Sesi.boot.badge || {}).inbox || 1) - 1) }); Data.epoch++; Object.keys(Data.c).forEach(function (k) { if (k.indexOf('inbox.') === 0) Data.c[k].basi = true; }); }).catch(function () { }); }
      var daftar = d.rows.length ? d.rows.map(function (m) { return '<button class="pesan' + (pilih && m.id === pilih.id ? ' pilih' : '') + (m.dibaca ? '' : ' belum') + '" data-aksi="buka" data-id="' + m.id + '"><div class="atas"><b>' + esc(m.dari_nama) + '</b><time>' + waktuLalu(m.pada) + '</time></div>' + '<div style="margin-top:4px">' + lencana(m.kategori, m.penting ? 'bad' : m.kategori === 'Surat Masuk' ? 'ok' : m.kategori === 'Disposisi' ? 'info' : m.kategori === 'Iuran' ? 'warn' : 'mute') + '</div><h4>' + esc(m.judul) + '</h4><p>' + esc(String(m.isi).slice(0, 90)) + '</p></button>'; }).join('') : kosong('inbox', 'Tidak ada pesan', tab === 'belum' ? 'Semua pesan sudah dibaca.' : 'Pemberitahuan, surat masuk, dan disposisi akan tampil di sini.');
      var detail = pilih ? '<section class="kartu"><div class="kartu-isi" style="display:grid;gap:16px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center">' + lencana(pilih.kategori, pilih.penting ? 'bad' : 'ok') + '<small style="color:var(--redup)">' + esc(tgl(pilih.pada) + ' ' + jamDari(pilih.pada)) + '</small></div><h2 style="font-size:19px;font-weight:600">' + esc(pilih.judul) + '</h2>' +
        '<div style="display:flex;gap:10px;align-items:center">' + avatar(pilih.dari_nama) + '<div><b style="font-size:13.5px">' + esc(pilih.dari_nama) + '</b><small style="display:block;color:var(--redup);font-size:12px">' + (pilih.dari_id === 'sistem' ? 'Pemberitahuan otomatis' : 'Pengirim') + '</small></div></div><div class="baca-isi">' + esc(pilih.isi) + '</div>' +
        pilih.lampiran.map(function (l) { return '<div class="lampiran"><span class="ber">' + ikon('file-text') + '</span><div style="flex:1;min-width:0"><b style="font-size:13px">' + esc(l.nama || 'Lampiran') + '</b><small style="display:block;color:var(--redup)">' + (l.ukuran ? Math.round(l.ukuran / 1024) + ' KB' : 'Berkas') + '</small></div><button class="btn btn-garis kecil" data-aksi="lampiran" data-id="' + pilih.id + '" data-f="' + esc(l.id) + '">' + ikon('eye') + 'Pratinjau</button><button class="btn btn-teal kecil" data-aksi="lampiran" data-unduh data-id="' + pilih.id + '" data-f="' + esc(l.id) + '">' + ikon('download') + 'Unduh</button></div>'; }).join('') +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--garis-dalam);padding-top:14px">' + (pilih.dari_id !== 'sistem' && Sesi.boleh('inbox', 'b') ? '<button class="btn btn-primer" data-aksi="balas" data-id="' + pilih.id + '" data-judul="' + esc(pilih.judul) + '">' + ikon('reply') + 'Balas</button>' : '') +
        (pilih.kategori === 'Surat Masuk' && (Sesi.boleh('surat_org', 'h') || Sesi.boleh('surat_keu', 'h')) ? '<button class="btn btn-garis" data-aksi="disposisi" data-ref="' + esc(pilih.ref_id) + '">' + ikon('forward') + 'Disposisi / Teruskan</button>' : '') +
        (tautanModul(pilih) ? '<a class="btn btn-abu" href="' + tautanModul(pilih) + '">' + ikon('external-link') + 'Buka di modul</a>' : '') + '<button class="btn btn-hantu" style="margin-left:auto" data-aksi="arsip" data-id="' + pilih.id + '">' + ikon('archive') + (tab === 'arsip' ? 'Kembalikan' : 'Arsipkan') + '</button></div></div></section>'
        : '<section class="kartu" style="display:grid;place-items:center;min-height:300px">' + kosong('mail-open', 'Pilih pesan', 'Klik pesan di sebelah kiri untuk membaca.') + '</section>';
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Kotak Masuk</h1><p>Pusat notifikasi, surat masuk, dan pesan disposisi internal DPW</p></div><div class="aksi"><button class="btn btn-garis" data-aksi="semua-dibaca">' + ikon('check-check') + 'Tandai Semua Dibaca</button>' + (Sesi.boleh('inbox', 'b') ? '<button class="btn btn-primer" data-aksi="tulis">' + ikon('square-pen') + 'Tulis Pesan</button>' : '') + '</div></div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px"><div class="baris-chip">' + TAB_INBOX.map(function (t) { return '<button class="chip' + (t[0] === tab ? ' aktif' : '') + '" data-aksi="tab" data-tab="' + t[0] + '">' + t[1] + (d.hitung[t[0]] && t[0] !== 'semua' && t[0] !== 'arsip' ? ' <span class="n">' + d.hitung[t[0]] + '</span>' : t[0] === 'semua' ? ' <span class="n">' + d.hitung.semua + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<label class="cari" style="margin-left:auto;max-width:300px;background:#fff">' + ikon('search') + '<input id="cariInbox" placeholder="Cari pengirim, perihal…" value="' + esc(ctx.q.q || '') + '"></label></div>' +
        '<div class="inbox"><section class="kartu inbox-daftar"' + (pilih && window.innerWidth <= 1024 && ctx.q.id ? ' hidden' : '') + '>' + daftar + '</section>' + (pilih || window.innerWidth > 1024 ? '<div>' + (window.innerWidth <= 1024 && pilih ? '<a class="kembali" href="#/inbox?tab=' + tab + '">' + ikon('arrow-left') + 'Kembali ke daftar</a>' : '') + detail + '</div>' : '') + '</div>';
    });
  }
});
function tulisPesan(awal) {
  awal = awal || {}; var dipilih = {};
  var m = Modal.form({ judul: awal.balas_id ? 'Balas Pesan' : 'Tulis Pesan', lebar: 'lebar', labelSimpan: 'Kirim', ikonSimpan: 'send',
    isi: (awal.balas_id ? '' : '<div class="medan"><label>Penerima <span class="wajib">*</span></label><div class="baris-chip" id="grupPen"><button type="button" class="chip" data-grup="KETUA,SEKRETARIS,BENDAHARA">Pengurus inti DPW</button><button type="button" class="chip" data-grup="PENGURUS">Semua pengurus DPU</button></div><label class="cari" style="max-width:none;margin-top:8px">' + ikon('search') + '<input id="cariPen" placeholder="Cari nama atau NIA…"></label><div id="hasilPen" style="display:grid;gap:4px;max-height:180px;overflow:auto"></div><div class="baris-chip" id="terpilih"></div><span class="galat" hidden></span><input type="hidden" name="ke"></div>') +
      medan({ n: 'judul', l: 'Perihal', wajib: true, v: awal.judul }) + medan({ n: 'isi', l: 'Isi pesan', t: 'textarea', wajib: true, baris: 6 }) + medan({ n: 'penting', l: 'Tandai penting', t: 'checkbox' }),
    simpan: function (d) {
      var ke = Object.keys(dipilih).filter(function (k) { return k.indexOf('peran:') !== 0; }), peran = Object.keys(dipilih).filter(function (k) { return k.indexOf('peran:') === 0; }).map(function (k) { return k.slice(6).split(','); }).reduce(function (a, b) { return a.concat(b); }, []);
      if (!awal.balas_id && !ke.length && !peran.length) throw new ApiError('VALIDATION', 'Pilih minimal satu penerima.', { ke: 'Pilih penerima' });
      return T('inbox.kirim', { ke: ke, ke_peran: peran, balas_id: awal.balas_id, judul: d.judul, isi: d.isi, penting: d.penting }).then(function (r) { toast('Pesan terkirim ke ' + r.terkirim + ' penerima', 'ok'); });
    } });
  if (awal.balas_id) return;
  var gambar = function () { $('#terpilih', m.el).innerHTML = Object.keys(dipilih).map(function (k) { return '<span class="chip aktif">' + esc(dipilih[k]) + ' <button type="button" data-hapus="' + esc(k) + '" style="color:#fff">×</button></span>'; }).join(''); };
  m.el.addEventListener('click', function (e) {
    var g = e.target.closest('[data-grup]'); if (g) { dipilih['peran:' + g.getAttribute('data-grup')] = g.textContent; gambar(); }
    var p = e.target.closest('[data-pen]'); if (p) { dipilih[p.getAttribute('data-pen')] = p.getAttribute('data-nama'); gambar(); }
    var h = e.target.closest('[data-hapus]'); if (h) { delete dipilih[h.getAttribute('data-hapus')]; gambar(); }
  });
  var cari = debounce(function (q) { Q('anggota.cari', { q: q, pengurus: !q, n: 12 }, { ttl: 60000 }).then(function (rows) { $('#hasilPen', m.el).innerHTML = rows.map(function (r) { return '<button type="button" class="pesan" style="padding:8px 10px;display:flex;gap:10px;align-items:center" data-pen="' + r.id + '" data-nama="' + esc(r.nama) + '">' + avatar(r.nama, { kelas: 'k' }) + '<span><b style="font-size:13px">' + esc(r.nama) + '</b><small style="display:block;color:var(--redup);font-size:11.5px">' + esc((r.jabatan || '') + ' · ' + r.daerah) + '</small></span></button>'; }).join(''); }).catch(function () { }); }, 250);
  $('#cariPen', m.el).addEventListener('input', function () { cari(this.value.trim()); }); cari('');
}
AksiCepat['pesan-baru'] = function () { tulisPesan(); };

/* ---------------- Tugas saya ---------------- */
function formTugas(t) {
  t = t || {};
  Modal.form({ judul: t.id ? 'Ubah Tugas' : 'Tambah Tugas', labelSimpan: 'Simpan', isi: '<div class="grid g3">' + medan({ n: 'tanggal', l: 'Tanggal', t: 'date', v: t.tanggal || hariIni() }) + medan({ n: 'mulai', l: 'Mulai', t: 'time', v: t.mulai || '09:00' }) + medan({ n: 'selesai', l: 'Selesai', t: 'time', v: t.selesai || '10:00' }) + '</div>' + medan({ n: 'teks', l: 'Keterangan tugas', wajib: true, v: t.teks, ph: 'Mis. Tinjau laporan kas Daerah Barat' }),
    simpan: function (d) { d.id = t.id; return T('tugas.simpan', d).then(function () { toast('Tugas disimpan', 'ok'); if (Router.saat && Router.saat.def.id === 'tugas') Router.tampilkan({ diam: true }); }); } });
}
AksiCepat['tugas-baru'] = function () { formTugas(); };
Router.daftar('tugas', {
  judul: 'Tugas Saya', kerangka: 'tabel', cek: function () { return Sesi.pengurus(); },
  muat: function () { return [['tugas.list', {}]]; },
  render: function (ctx) {
    var tab = ctx.q.tab || 'hari';
    ctx.aksi('tab', function (b) { ctx.ganti({ tab: b.getAttribute('data-tab') }); });
    ctx.aksi('tambah', function () { formTugas(); });
    ctx.aksi('cent', function (b) { var beres = !b.closest('.tugas').classList.contains('beres'); T('tugas.status', { id: b.getAttribute('data-id'), beres: beres }).then(function () { toast(beres ? 'Tugas ditandai selesai' : 'Tugas dibuka lagi', 'ok'); ctx.muatUlang(); }, galatKe); });
    ctx.aksi('hapus', function (b) { konfirmasi({ judul: 'Hapus tugas?', pesan: 'Tugas ini akan dihapus dari daftar Anda.', label: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('tugas.hapus', { id: b.getAttribute('data-id') }).then(function () { ctx.muatUlang(); }, galatKe); }); });
    return Q('tugas.list', {}).then(function (d) {
      if (ctx.basi()) return;
      var daftar = tab === 'hari' ? d.hari_ini : d.selesai;
      var baris = function (t) { return '<div class="tugas' + (t.beres ? ' beres' : '') + '" style="--c:' + esc(t.warna || '#EF7E2B') + '"><div class="jam">' + ikon('clock') + (t.mulai ? esc(t.mulai + (t.selesai ? ' – ' + t.selesai : '')) : 'Sepanjang hari') + '</div><div class="teks">' + esc(t.teks) + (t.terlambat && !t.beres ? ' ' + lencana(tgl(t.tanggal), 'bad') : t.tanggal !== hariIni() ? ' ' + lencana(tgl(t.tanggal), 'mute') : '') + '</div><button class="btn-ikon" data-aksi="hapus" data-id="' + t.id + '" aria-label="Hapus">' + ikon('trash-2') + '</button><button class="cent" data-aksi="cent" data-id="' + t.id + '" aria-label="Tandai selesai">' + ikon('check') + '</button></div>'; };
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Tugas Saya</h1><p>Agenda kerja harian Anda dan pekerjaan yang menunggu dari antrean sistem</p></div><div class="aksi"><button class="btn btn-primer" data-aksi="tambah">' + ikon('plus') + 'Tambah Tugas</button></div></div>' +
        (d.otomatis.length ? '<section class="kartu" style="margin-bottom:16px"><div class="kartu-kepala"><h2>Menunggu tindakan Anda</h2><span class="kanan">' + lencana('Otomatis', 'kuning') + '</span></div><div class="kartu-isi" style="display:grid;gap:10px">' + d.otomatis.map(function (t) { return '<a class="tugas otomatis" href="' + t.tautan + '" style="--c:' + t.warna + ';color:inherit"><div class="jam">' + ikon('zap') + 'Sistem</div><div class="teks">' + esc(t.teks) + '</div><span class="btn btn-garis kecil" style="margin-right:10px">Buka</span></a>'; }).join('') + '</div></section>' : '') +
        '<section class="kartu"><div class="kartu-kepala"><h2>Daftar Tugas</h2><div class="segmen"><button data-aksi="tab" data-tab="hari" class="' + (tab === 'hari' ? 'aktif' : '') + '">Hari Ini (' + d.hari_ini.length + ')</button><button data-aksi="tab" data-tab="selesai" class="' + (tab === 'selesai' ? 'aktif' : '') + '">Selesai</button></div></div><div class="kartu-isi" style="display:grid;gap:10px">' +
        (daftar.length ? daftar.map(baris).join('') : kosong('circle-check', tab === 'hari' ? 'Semua tugas hari ini sudah selesai' : 'Belum ada tugas selesai', tab === 'hari' ? 'Tambahkan tugas baru dengan tombol di kanan atas.' : '')) + '</div></section>';
    });
  }
});

/* ---------------- Akun & keamanan ---------------- */
Router.daftar('akun', {
  judul: 'Akun Saya', kerangka: 'tabel',
  muat: function () { return [['auth.riwayat', {}]]; },
  render: function (ctx) {
    var me = Sesi.boot.me;
    ctx.aksi('foto', function () { pilihBerkas({ accept: 'image/*' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0], { sisi: 600 }).then(function (b) { return T('akun.simpan', { foto: b }); }).then(function (me2) { Sesi.boot.me = me2; Sesi.terapkanBoot(Sesi.boot); toast('Foto profil diperbarui', 'ok'); Shell.terpasang = false; Router.tampilkan({ diam: true }); }); }).catch(galatKe); });
    ctx.aksi('keluar-semua', function () { konfirmasi({ judul: 'Keluar dari semua perangkat lain?', pesan: 'Semua sesi di perangkat lain akan berakhir. Perangkat ini tetap masuk.', label: 'Keluarkan' }).then(function (ya) { if (ya) T('auth.keluarSemua', {}).then(function (r) { Sesi.simpanToken(r.token); toast('Perangkat lain telah dikeluarkan', 'ok'); }, galatKe); }); });
    ctx.aksi('pasang', function () { PasangPWA.pasang(); });
    ctx.aksi('keluar', function () { Sesi.keluar(); });
    ctx.on('submit', '#fProfil', function (f, e) { e.preventDefault(); var d = ambilForm(f), b = $('button[type=submit]', f); b.classList.add('muat'); T('akun.simpan', d).then(function (me2) { b.classList.remove('muat'); Sesi.boot.me = me2; Sesi.terapkanBoot(Sesi.boot); toast('Profil disimpan', 'ok'); }, function (er) { b.classList.remove('muat'); if (er.fields) tampilGalat(f, er.fields); galatKe(er); }); });
    ctx.on('submit', '#fSandi', function (f, e) {
      e.preventDefault(); var d = ambilForm(f), b = $('button[type=submit]', f); bersihGalat(f); if (d.baru !== d.ulang) { tampilGalat(f, { ulang: 'Tidak sama dengan sandi baru' }); return; }
      b.classList.add('muat'); T('auth.gantiSandi', { lama: d.lama, baru: d.baru }).then(function (r) { b.classList.remove('muat'); Sesi.simpanToken(r.token); f.reset(); toast(r.pesan, 'ok'); }, function (er) { b.classList.remove('muat'); if (er.fields) tampilGalat(f, er.fields); galatKe(er); });
    });
    return Q('auth.riwayat', {}).then(function (riw) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Akun Saya</h1><p>Profil, kata sandi, dan keamanan akun Anda</p></div><div class="aksi">' + (PasangPWA.bisa() ? '<button class="btn btn-garis" data-aksi="pasang">' + ikon('download') + 'Pasang Aplikasi</button>' : '') + '<button class="btn btn-abu" data-aksi="keluar">' + ikon('log-out') + 'Keluar</button></div></div>' +
        '<div class="grid g2"><section class="kartu"><div class="kartu-kepala"><h2>Profil</h2></div><div class="kartu-isi"><div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">' + avatar(me.nama, { foto: me.foto_id, kelas: 'b' }) + '<div><b style="font-size:16px">' + esc(me.nama) + '</b><small style="display:block;color:var(--redup)">' + esc((me.role_nama || '') + ' · ' + (me.daerah_nama || '')) + '</small>' + (me.darurat ? '' : '<button class="tautan" data-aksi="foto" style="margin-top:4px">' + ikon('camera') + ' Ganti foto</button>') + '</div></div>' +
        (me.darurat ? '<div class="kotak-warn">' + ikon('triangle-alert') + '<span>Anda masuk dengan <b>akses darurat</b>. Buat akun Superadmin pribadi di menu Anggota & Daerah, lalu gunakan akun itu.</span></div>' :
          '<form class="form" id="fProfil"><div class="grid g2">' + medan({ n: 'nia_x', l: 'NIA', v: me.nia, attr: 'disabled' }) + medan({ n: 'nip_x', l: 'NIP', v: me.nip, attr: 'disabled' }) + '</div>' + medan({ n: 'email', l: 'Email', t: 'email', v: me.email }) + medan({ n: 'no_wa', l: 'Nomor WhatsApp', t: 'tel', v: me.no_wa, ph: '08…', bantu: 'Dipakai untuk notifikasi tagihan dan status pembayaran.' }) + '<button class="btn btn-primer" type="submit">Simpan Profil</button></form>') + '</div></section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Ubah Kata Sandi</h2><p>Perbarui kata sandi secara berkala untuk menjaga keamanan akses.</p></div><div class="kartu-isi"><form class="form" id="fSandi">' + medan({ n: 'lama', l: 'Kata sandi saat ini', t: 'sandi', wajib: true }) + '<div class="grid g2">' + medan({ n: 'baru', l: 'Kata sandi baru', t: 'sandi', wajib: true, auto: 'new-password', ph: 'Minimal 8 karakter' }) + medan({ n: 'ulang', l: 'Konfirmasi sandi baru', t: 'sandi', wajib: true, auto: 'new-password' }) + '</div><button class="btn btn-primer" type="submit" style="justify-self:end">Perbarui Kata Sandi</button></form></div></section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Sesi Aktif & Perangkat</h2></div><div class="kartu-isi"><div class="baris-set"><div><b>' + esc(perangkat()) + ' (sesi saat ini)</b><small>Masuk dengan ' + esc(me.nia || me.nama) + '</small></div>' + lencana('Aktif Sekarang', 'ok') + '</div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-garis" data-aksi="keluar-semua">' + ikon('log-out') + 'Keluar dari Semua Perangkat Lain</button></div></div></section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Riwayat Aktivitas Masuk</h2><p>Catatan percobaan masuk akun Anda.</p></div><div class="kartu-isi">' + (riw.length ? riw.map(function (r) { var ok = r.status === 'Berhasil'; return '<div class="baris-set"><div style="display:flex;gap:12px;align-items:center"><span class="kpi" style="padding:0;width:36px;height:36px;border:0;display:grid;place-items:center;border-radius:10px;background:' + (ok ? 'var(--ok-bg)' : 'var(--bad-bg)') + ';color:' + (ok ? 'var(--teal)' : 'var(--bahaya)') + '">' + ikon(ok ? 'circle-check' : 'shield-alert') + '</span><div><b>' + (ok ? 'Berhasil masuk' : 'Percobaan gagal') + ' — ' + esc(r.perangkat || 'Perangkat tidak dikenal') + '</b><small>' + esc(tgl(r.pada) + ', ' + jamDari(r.pada) + (r.alasan ? ' · ' + r.alasan : '')) + '</small></div></div>' + lencana(ok ? 'Berhasil' : 'Ditolak', ok ? 'ok' : 'bad') + '</div>'; }).join('') : '<p class="bantu">Belum ada catatan.</p>') + '</div></section></div>';
    });
  }
});
