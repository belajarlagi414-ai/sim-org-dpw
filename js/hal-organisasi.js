/* SIM-ORG DPW — halaman organisasi: Surat (daftar, editor + pratinjau A4, kop surat, cetak, persetujuan, PDF,
 * surat masuk & disposisi), Dokumen Resmi, Kegiatan (daftar, kalender, detail, foto, absensi), Profil & Struktur. */
'use strict';
var JALUR_SURAT = { organisasi: { modul: 'surat_org', label: 'Surat Organisasi', ttd2: 'Sekretaris DPW' }, keuangan: { modul: 'surat_keu', label: 'Surat Keuangan', ttd2: 'Bendahara DPW' } };
var STATUS_SURAT = ['Draf', 'Diajukan', 'Ditinjau', 'Revisi', 'Disetujui', 'Terkirim', 'Arsip'];
var BULAN_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
var TEMPLATE_SURAT = {
  'Surat Undangan': 'Dengan hormat,\n\nSehubungan dengan [maksud kegiatan], Dewan Pimpinan Wilayah mengundang Bapak/Ibu untuk hadir pada:\n\nHari/Tanggal : [hari, tanggal]\nWaktu        : [jam] WITA – selesai\nTempat       : [lokasi]\nAcara        : [acara]\n\nMengingat pentingnya acara tersebut, dimohon kehadiran Bapak/Ibu tepat waktu.\n\nAtas perhatian dan kerja samanya, kami ucapkan terima kasih.',
  'Surat Tugas': 'Yang bertanda tangan di bawah ini memberikan tugas kepada:\n\nNama    : [nama]\nNIP     : [nip]\nJabatan : [jabatan]\n\nUntuk melaksanakan [uraian tugas] pada [tanggal] di [tempat].\n\nDemikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.',
  'Surat Edaran': 'Dengan hormat,\n\nDisampaikan kepada seluruh pengurus dan anggota bahwa [isi edaran].\n\nSehubungan dengan hal tersebut, dimohon:\n1. [poin pertama]\n2. [poin kedua]\n\nDemikian edaran ini disampaikan untuk menjadi perhatian.',
  'Surat Permohonan': 'Dengan hormat,\n\nBersama surat ini kami mengajukan permohonan [maksud permohonan] dengan pertimbangan [alasan].\n\nBesar harapan kami permohonan ini dapat dipertimbangkan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.',
  'Nota Dinas': 'Dengan hormat,\n\nDisampaikan bahwa [pokok persoalan].\n\nUntuk itu kami mohon [tindak lanjut yang diminta].\n\nDemikian disampaikan, atas perhatiannya diucapkan terima kasih.',
  'Surat Keputusan': 'Menimbang :\na. [pertimbangan pertama];\nb. [pertimbangan kedua].\n\nMengingat :\n1. Anggaran Dasar dan Anggaran Rumah Tangga Serikat Pekerja;\n2. [dasar hukum lain].\n\nMEMUTUSKAN\n\nMenetapkan :\nPertama  : [isi keputusan]\nKedua    : Keputusan ini berlaku sejak tanggal ditetapkan.'
};
var _logoUrl = null;
function logoDataUrl() {
  if (_logoUrl) return Promise.resolve(_logoUrl);
  return fetch('img/logo.png').then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { _logoUrl = f.result; ok(_logoUrl); }; f.readAsDataURL(b); }); }).catch(function () { return 'img/logo.png'; });
}

/* ---------- Kop surat: diatur di menu Surat → Kop Surat (tersimpan di server, logo di Drive) ---------- */
/* Kop untuk pratinjau & cetak. Bila server belum punya fitur kop (backend lama), pakai kop dari Pengaturan agar cetak tetap jalan. */
function kopSurat() { return Q('kop.get', {}, { ttl: 300000 }).catch(function () { return kopDariBranding(); }); }
function bolehUbahKop() { return Sesi.boleh('surat_org', 'u') || Sesi.boleh('surat_keu', 'u') || Sesi.boleh('pengaturan', 'u'); }
function kopDariBranding() {
  var b = (Sesi.boot || {}).branding || {};
  return { baris1: String(b.NAMA_ORG || '').toUpperCase(), baris2: ('DEWAN PIMPINAN WILAYAH ' + String(b.NAMA_DPW || '').replace(/^DPW\s*/i, '')).toUpperCase(), baris3: [b.ALAMAT, b.TELP ? 'Telp. ' + b.TELP : '', b.EMAIL].filter(Boolean).join(' · '), baris4: '',
    ukuran1: 14, ukuran2: 13, ukuran3: 9.5, huruf: 'serif', garis: 'ganda', tinggi_logo: 62, logo_kiri: 'bawaan', logo_kanan: '' };
}
function htmlKop(k, o) {
  k = k || kopDariBranding(); o = o || {};
  var garis = { ganda: '3px double #000', tebal: '2.5px solid #000', tipis: '1px solid #000', tanpa: '0' }[k.garis] || '3px double #000';
  var huruf = k.huruf === 'sans' ? 'Arial,Helvetica,sans-serif' : '\'Times New Roman\',Times,serif', tl = Number(k.tinggi_logo) || 62;
  var logo = function (nilai, url) { var src = nilai === 'bawaan' ? (o.logo || 'img/logo.png') : nilai ? url : ''; return src ? '<img src="' + esc(src) + '" alt="" style="height:' + tl + 'px;width:auto;max-width:' + (tl * 1.6) + 'px;object-fit:contain">' : ''; };
  var kiri = logo(k.logo_kiri, k.logo_kiri_url), kanan = logo(k.logo_kanan, k.logo_kanan_url), seimbang = kiri || kanan;
  var baris = function (t, ukuran, tebal) { return t ? '<div style="font-size:' + ukuran + 'pt;line-height:1.25;' + (tebal ? 'font-weight:700;' : '') + '">' + esc(t) + '</div>' : ''; };
  return '<div class="kop" style="display:flex;align-items:center;gap:14px;border-bottom:' + garis + ';padding-bottom:10px;margin-bottom:14px;font-family:' + huruf + '">' +
    (seimbang ? '<div style="flex:0 0 ' + Math.round(tl * 1.25) + 'px;display:flex;justify-content:flex-start">' + kiri + '</div>' : '') +
    '<div style="flex:1;text-align:center">' + baris(k.baris1, k.ukuran1 || 14, true) + baris(k.baris2, k.ukuran2 || 13, true) + baris(k.baris3, k.ukuran3 || 9.5) + baris(k.baris4, k.ukuran3 || 9.5) + '</div>' +
    (seimbang ? '<div style="flex:0 0 ' + Math.round(tl * 1.25) + 'px;display:flex;justify-content:flex-end">' + kanan + '</div>' : '') + '</div>';
}

/* ---------- Rakit HTML A4 surat (dipakai pratinjau, cetak, dan PDF server) ---------- */
var STATUS_FINAL_SURAT = ['Disetujui', 'Terkirim', 'Arsip'];
function htmlSurat(s, o) {
  o = o || {}; var b = (Sesi.boot || {}).branding || {}, ttd1 = s.ttd1 || {}, ttd2 = s.ttd2 || {}, J = JALUR_SURAT[s.jalur || 'organisasi'];
  var nomor = s.nomor || '…/' + (b.KODE_DPW || 'DPW') + '/' + (s.jalur === 'keuangan' ? 'KEU' : 'ORG') + '/' + BULAN_ROMAWI[new Date().getMonth()] + '/' + new Date().getFullYear();
  var lamp = (s.lampiran || []).length, tujuan = esc(s.tujuan || '[Tujuan surat]').replace(/\n/g, '<br>');
  var gaya = o.pdf ? 'font-family:\'Times New Roman\',serif;color:#000;font-size:12pt;line-height:1.5;width:auto;min-height:0;box-shadow:none;padding:0;' : '';
  var tanda = o.draf ? '<div aria-hidden="true" style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;overflow:hidden"><span style="transform:rotate(-32deg);font:700 110px/1 Arial,sans-serif;letter-spacing:12px;color:rgba(0,0,0,.07)">DRAF</span></div>' : '';
  var kolomTtd = function (t, jabatan) { return '<div style="flex:0 1 46%">' + esc(t.jabatan || jabatan) + '<br><br><br><br><b><u>' + esc(t.nama || '(' + jabatan + ')') + '</u></b>' + (t.nip ? '<br>NIP. ' + esc(t.nip) : '') + '</div>'; };
  return '<div class="a4" style="position:relative;' + gaya + '">' + tanda + htmlKop(o.kop, o) +
    '<table class="meta" style="border-collapse:collapse">' + [['Nomor', esc(nomor)], ['Sifat', esc(s.sifat || 'Biasa')], ['Lampiran', lamp ? lamp + ' berkas' : '-'], ['Perihal', '<b>' + esc(s.perihal || '[Perihal]') + '</b>']].map(function (x) { return '<tr><td style="padding:1px 12px 1px 0;vertical-align:top">' + x[0] + '</td><td style="padding:1px 0;vertical-align:top">: ' + x[1] + '</td></tr>'; }).join('') + '</table>' +
    '<p style="margin-top:12px">' + esc(tglPanjang(s.tanggal || hariIni())) + '</p><p style="margin-top:8px">Kepada Yth.<br><b>' + tujuan + '</b><br>di Tempat</p>' +
    '<div class="isi-surat" style="white-space:pre-wrap;margin:12px 0;text-align:justify">' + esc(s.isi || '') + '</div>' +
    '<div class="ttd-blok" style="display:flex;justify-content:space-between;gap:24px;margin-top:22px;text-align:center;break-inside:avoid">' + kolomTtd(ttd1, 'Ketua DPW') + kolomTtd(ttd2, J.ttd2) + '</div>' +
    (s.tembusan ? '<p style="margin-top:16px;font-size:10.5pt">Tembusan:<br>' + esc(s.tembusan).replace(/\n/g, '<br>') + '</p>' : '') + '</div>';
}
/* Cetak surat apa pun statusnya. Surat yang belum disetujui boleh diberi tanda air DRAF. */
function cetakSurat(s) {
  var jalan = function (draf) {
    return Promise.all([kopSurat(), logoDataUrl()]).then(function (h) {
      cetakHtml('<div style="max-width:720px;margin:0 auto">' + htmlSurat(s, { kop: h[0], logo: h[1], pdf: true, draf: draf }) + '</div>', s.nomor || ('Draf - ' + (s.perihal || 'Surat')));
    }).catch(galatKe);
  };
  if (STATUS_FINAL_SURAT.indexOf(s.status) >= 0) return jalan(false);
  Modal.form({ judul: 'Cetak Draf Surat', labelSimpan: 'Cetak', ikonSimpan: 'printer',
    isi: '<p class="bantu" style="margin-bottom:10px">Surat ini berstatus <b>' + esc(s.status || 'Draf') + '</b> dan belum bernomor resmi.</p>' + medan({ n: 'draf', l: 'Beri tanda air "DRAF" pada cetakan', t: 'checkbox', v: true }),
    simpan: function (d) { jalan(!!d.draf); } });
}
/* Penyunting kop surat dengan pratinjau langsung. */
function editorKop() {
  return Q('kop.get', {}, { ttl: 300000 }).then(function (awal) {
    var k = Object.assign({}, awal), logoBaru = {};
    var pilihanLogo = function (sisi) {
      var v = k['logo_' + sisi], nama = sisi === 'kiri' ? 'Logo kiri' : 'Logo kanan';
      return '<div class="medan"><label>' + nama + '</label><div class="segmen" data-logo="' + sisi + '">' + [['bawaan', 'Logo SP PLN'], ['unggah', 'Unggah gambar'], ['', 'Tanpa logo']].map(function (x) {
        var aktif = x[0] === 'unggah' ? v && v !== 'bawaan' : v === x[0]; return '<button type="button" data-v="' + x[0] + '" class="' + (aktif ? 'aktif' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<span class="bantu" data-ket="' + sisi + '">' + (v && v !== 'bawaan' ? 'Gambar terunggah dipakai. Klik "Unggah gambar" untuk mengganti.' : 'PNG/JPG, latar transparan paling rapi.') + '</span></div>';
    };
    var opsiUkuran = function (n, v) { return medan({ n: n, l: n === 'ukuran1' ? 'Ukuran baris 1' : n === 'ukuran2' ? 'Ukuran baris 2' : 'Ukuran baris 3–4', t: 'select', kosong: false, v: String(v), opsi: (n === 'ukuran3' ? [8, 8.5, 9, 9.5, 10, 10.5, 11] : [11, 12, 13, 14, 15, 16, 18]).map(function (x) { return [String(x), x + ' pt']; }) }); };
    var m = Modal.form({ judul: 'Kop Surat', lebar: 'sangat-lebar', labelSimpan: 'Simpan Kop Surat', ikonSimpan: 'save',
      isi: '<div class="kop-editor"><div class="grid">' +
        medan({ n: 'baris1', l: 'Baris 1 (nama organisasi)', v: k.baris1, wajib: true }) + medan({ n: 'baris2', l: 'Baris 2 (tingkat / wilayah)', v: k.baris2 }) +
        medan({ n: 'baris3', l: 'Baris 3 (alamat, telepon, email)', t: 'textarea', baris: 2, v: k.baris3 }) + medan({ n: 'baris4', l: 'Baris 4 (opsional)', v: k.baris4, ph: 'Contoh: Website atau nomor SK' }) +
        '<div class="grid g3">' + opsiUkuran('ukuran1', k.ukuran1) + opsiUkuran('ukuran2', k.ukuran2) + opsiUkuran('ukuran3', k.ukuran3) + '</div>' +
        '<div class="grid g3">' + medan({ n: 'huruf', l: 'Jenis huruf', t: 'select', kosong: false, v: k.huruf, opsi: [['serif', 'Times New Roman'], ['sans', 'Arial']] }) +
        medan({ n: 'garis', l: 'Garis bawah kop', t: 'select', kosong: false, v: k.garis, opsi: [['ganda', 'Garis ganda'], ['tebal', 'Garis tebal'], ['tipis', 'Garis tipis'], ['tanpa', 'Tanpa garis']] }) +
        medan({ n: 'tinggi_logo', l: 'Tinggi logo', t: 'select', kosong: false, v: String(k.tinggi_logo), opsi: [40, 50, 56, 62, 70, 80, 90].map(function (x) { return [String(x), x + ' px']; }) }) + '</div>' +
        pilihanLogo('kiri') + pilihanLogo('kanan') +
        '<button type="button" class="tautan" data-reset style="justify-self:start">' + ikon('rotate-ccw') + ' Kembalikan ke kop bawaan</button>' +
        '</div><div><small class="label-kecil">Pratinjau</small><div class="a4-wrap kop-pratinjau" id="pratKop"></div></div></div>',
      simpan: function (d) {
        d.logo_kiri = logoBaru.kiri || (k.logo_kiri && k.logo_kiri !== 'bawaan' ? 'tetap' : k.logo_kiri);
        d.logo_kanan = logoBaru.kanan || (k.logo_kanan && k.logo_kanan !== 'bawaan' ? 'tetap' : k.logo_kanan);
        return T('kop.simpan', d).then(function () { toast('Kop surat disimpan', 'ok'); Router.segarkanDiam(true); });
      } });
    var form = $('form', m.el);
    var gambar = debounce(function () {
      var d = ambilForm(form), x = Object.assign({}, k, d, { ukuran1: +d.ukuran1, ukuran2: +d.ukuran2, ukuran3: +d.ukuran3, tinggi_logo: +d.tinggi_logo });
      logoDataUrl().then(function (logo) { pratinjauA4($('#pratKop', m.el), htmlSurat({ jalur: 'organisasi', perihal: 'Contoh perihal surat', tujuan: 'Seluruh Ketua DPU', sifat: 'Biasa', isi: 'Dengan hormat,\n\nIni contoh isi surat untuk melihat tampilan kop.\n\nDemikian disampaikan.', tanggal: hariIni() }, { kop: x, logo: logo })); });
    }, 120);
    form.addEventListener('input', gambar); form.addEventListener('change', gambar);
    m.el.addEventListener('click', function (e) {
      var tb = e.target.closest('[data-logo] button'); if (tb) {
        var sisi = tb.parentNode.getAttribute('data-logo'), v = tb.getAttribute('data-v');
        var tandai = function () { $$('button', tb.parentNode).forEach(function (x) { x.classList.toggle('aktif', x === tb); }); };
        if (v !== 'unggah') { k['logo_' + sisi] = v; delete logoBaru[sisi]; tandai(); $('[data-ket="' + sisi + '"]', m.el).textContent = v ? 'Logo bawaan SP PLN dipakai.' : 'Tanpa logo di sisi ini.'; gambar(); return; }
        pilihBerkas({ accept: 'image/png,image/jpeg,image/webp' }).then(function (fs) { if (!fs[0]) return; return bacaBerkas(fs[0], { sisi: 600, mutu: 0.9, kompres: !/png/.test(fs[0].type) }); }).then(function (f) {
          if (!f) return; if (f.ukuran > 1048576) throw new ApiError('VALIDATION', 'Ukuran logo maksimal 1 MB.');
          logoBaru[sisi] = { nama: f.nama, mime: f.mime, data: f.data }; k['logo_' + sisi] = 'unggah'; k['logo_' + sisi + '_url'] = f.url || ('data:' + f.mime + ';base64,' + f.data);
          tandai(); $('[data-ket="' + sisi + '"]', m.el).textContent = 'Gambar baru: ' + f.nama + ' (tersimpan saat Simpan)'; gambar();
        }).catch(galatKe);
      }
      if (e.target.closest('[data-reset]')) konfirmasi({ judul: 'Kembalikan kop bawaan?', pesan: 'Kop surat kembali memakai nama organisasi, alamat, telepon, dan email dari Pengaturan, dengan logo SP PLN.', label: 'Kembalikan' }).then(function (ya) {
        if (ya) T('kop.simpan', { reset: true }).then(function () { m.tutup(); toast('Kop surat dikembalikan ke bawaan', 'ok'); Router.segarkanDiam(true); }, galatKe);
      });
    });
    setTimeout(gambar, 60);
  }, function (er) {
    if (!/tidak dikenal/.test(er.message || '')) return galatKe(er);
    Modal.form({ judul: 'Kop Surat belum bisa diubah', labelSimpan: 'Mengerti', ikonSimpan: 'check',
      isi: '<div class="kotak-warn">' + ikon('triangle-alert') + '<span>Server Apps Script Anda masih versi <b>' + esc(API.versiServer || 'lama') + '</b>, sedangkan fitur Kop Surat ada di versi <b>' + VERSI + '</b>. Cetak surat tetap bisa dipakai dengan kop dari Pengaturan.</span></div>' +
        '<ol style="margin:14px 0 0 18px;display:grid;gap:6px;font-size:14px"><li>Di editor Apps Script, ganti isi <b>semua</b> berkas backend dengan versi ' + VERSI + ' (tombol <i>Salin isi</i> di halaman panduan).</li><li>Klik <b>Deploy → Kelola deployment</b> → ikon pensil → <b>Versi: Versi baru</b> → <b>Deploy</b>.</li><li>Buka URL /exec: harus tertulis <code>"versi":"' + VERSI + '"</code>. Lalu muat ulang aplikasi (Ctrl+Shift+R).</li></ol>',
      simpan: function () { } });
  }).catch(galatKe);
}

/* Pratinjau A4 dirender pada lebar kertas asli (794 px) lalu diskalakan agar pas di kolom. */
function pratinjauA4(wadah, html) {
  if (!wadah) return; wadah.innerHTML = '<div class="a4-skala">' + html + '</div>';
  var sk = wadah.firstElementChild, a4 = sk.firstElementChild, gaya = getComputedStyle(wadah), lebar = wadah.clientWidth - parseFloat(gaya.paddingLeft) - parseFloat(gaya.paddingRight), s = Math.min(1, lebar / 794);
  a4.style.transform = 'scale(' + s + ')'; sk.style.width = (794 * s) + 'px'; sk.style.height = (a4.offsetHeight * s) + 'px';
}
window.addEventListener('resize', debounce(function () { var w = document.getElementById('pratinjau'); if (w && w.querySelector('.a4') && Router.saat && Router.saat.def.id === 'surat-edit') pratinjauA4(w, w.querySelector('.a4').outerHTML.replace(/ style="transform:[^"]*"/, '')); }, 150));

/* ================= DAFTAR SURAT ================= */
function tabJalur() { return [Sesi.boleh('surat_org') && ['organisasi', 'Surat Organisasi'], Sesi.boleh('surat_keu') && ['keuangan', 'Surat Keuangan'], ['masuk', 'Surat Masuk']].filter(Boolean); }
function buatDrafSurat(jalur) { Router.ke('surat-edit', { baru: 1, jalur: jalur }); }
AksiCepat['surat-org'] = function () { buatDrafSurat('organisasi'); };
AksiCepat['surat-keu'] = function () { buatDrafSurat('keuangan'); };
Router.daftar('surat', {
  judul: 'Daftar Surat', kerangka: 'tabel', cek: function () { return Sesi.boleh('surat_org') || Sesi.boleh('surat_keu'); },
  muat: function (q) { var j = q.jalur || (Sesi.boleh('surat_org') ? 'organisasi' : 'keuangan'); return [['surat.list', { jalur: j === 'masuk' ? '' : j, arah: j === 'masuk' ? 'masuk' : 'keluar', status: q.status || '', q: q.q || '', hal: Number(q.hal) || 1 }], ['kop.get', {}]]; },
  render: function (ctx) {
    var q = ctx.q, p = this.muat(q)[0][1], jalur = q.jalur || (Sesi.boleh('surat_org') ? 'organisasi' : 'keuangan'), masuk = jalur === 'masuk';
    var modul = masuk ? (Sesi.boleh('surat_org', 'b') ? 'surat_org' : 'surat_keu') : JALUR_SURAT[jalur].modul;
    ctx.aksi('jalur', function (b) { ctx.ganti({ jalur: b.getAttribute('data-j'), status: '', q: '', hal: '' }); });
    ctx.aksi('status', function (b) { ctx.ganti({ status: b.getAttribute('data-s'), hal: '' }); });
    ctx.aksi('hal', function (b) { ctx.ganti({ hal: b.getAttribute('data-hal') }); });
    ctx.aksi('buka', function (b, e) { if (e.target.closest('[data-aksi="cetak-baris"]')) return; Router.ke('surat-edit', { id: b.getAttribute('data-id') }); });
    ctx.aksi('cetak-baris', function (b) { b.classList.add('muat'); Q('surat.get', { id: b.getAttribute('data-id') }).then(function (s) { b.classList.remove('muat'); cetakSurat(s); }, function (er) { b.classList.remove('muat'); galatKe(er); }); });
    ctx.aksi('kop', function () { editorKop(); });
    ctx.aksi('baru', function () { masuk ? formSuratMasuk(function () { Router.tampilkan({ diam: true }); }) : buatDrafSurat(jalur); });
    ctx.on('keydown', '#cariSurat', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim(), hal: '' }); });
    ctx.aksi('ekspor', function () { Q('surat.list', Object.assign({}, p, { per: 5000, hal: 1 }), { ttl: 0 }).then(function (d) { return eksporExcel('surat-' + jalur + '.xlsx', [{ nama: 'Surat', rows: d.rows.map(function (r) { return { Nomor: r.nomor, Perihal: r.perihal, Jenis: r.jenis, Tujuan: r.tujuan || r.asal, Tanggal: r.tanggal, Status: r.status, Pembuat: r.pembuat }; }) }]); }).catch(galatKe); });
    return Promise.all([Q('surat.list', p), kopSurat().catch(function () { return null; })]).then(function (h) {   // kop ikut 1 batch: editor & cetak langsung siap
      var d = h[0]; if (ctx.basi()) return;
      var urutan = masuk ? ['Diterima', 'Didisposisi', 'Arsip'] : STATUS_SURAT, al = d.alur || {};
      if (masuk) { al = { Diterima: 0, Didisposisi: 0, Arsip: 0 }; }
      var kol = [{ l: 'Nomor', r: function (r) { return '<b style="font-weight:600;white-space:nowrap">' + esc(r.nomor || (r.status === 'Draf' ? 'Belum bernomor' : '—')) + '</b>'; } },
        { l: 'Perihal', r: function (r) { return '<div style="min-width:220px"><b style="font-weight:600">' + esc(r.perihal) + '</b><small style="display:block;color:var(--redup)">' + esc(r.jenis + (r.sifat && r.sifat !== 'Biasa' ? ' · ' + r.sifat : '')) + '</small></div>'; } },
        { l: masuk ? 'Asal' : 'Tujuan', r: function (r) { return '<span style="font-size:12.5px">' + esc(masuk ? r.asal : r.tujuan) + '</span>'; } }, { l: 'Tanggal', r: function (r) { return '<span style="white-space:nowrap">' + tgl(r.tanggal) + '</span>'; } },
        { l: 'Status', r: function (r) { return lencanaStatus(r.status); } }, { l: masuk ? 'Pencatat' : 'Penanda Tangan', r: function (r) { return masuk ? esc(r.pembuat) : '<span class="tumpuk">' + (r.ttd || []).map(function (i) { return '<span class="av k" style="background:' + warnaDari(i) + '">' + esc(i) + '</span>'; }).join('') + '</span>'; } }];
      if (!masuk) kol.push({ l: 'Cetak', kelas: 'tengah', r: function (r) { return '<button class="btn-ikon" data-aksi="cetak-baris" data-id="' + esc(r.id) + '" aria-label="Cetak ' + esc(r.status === 'Draf' ? 'draf' : 'surat') + '" title="Cetak ' + esc(r.status === 'Draf' ? 'draf' : 'surat') + '">' + ikon('printer') + '</button>'; } });
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Daftar Surat</h1><p>Kelola surat organisasi, surat keuangan, dan disposisi surat masuk</p></div><div class="aksi">' + (!masuk && bolehUbahKop() ? '<button class="btn btn-garis" data-aksi="kop">' + ikon('panel-top') + 'Kop Surat</button>' : '') + '<button class="btn btn-garis" data-aksi="ekspor">' + ikon('download') + 'Ekspor</button>' + (Sesi.boleh(modul, 'b') ? '<button class="btn btn-primer" data-aksi="baru">' + ikon('plus') + (masuk ? 'Catat Surat Masuk' : 'Buat Draf Surat') + '</button>' : '') + '</div></div>' +
        '<div class="tab-garis">' + tabJalur().map(function (t) { return '<button data-aksi="jalur" data-j="' + t[0] + '" class="' + (t[0] === jalur ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        (masuk ? '' : '<section class="kartu" style="margin-bottom:16px"><div class="kartu-kepala"><h2>Alur Surat</h2><span class="kanan" style="font-size:12.5px;color:var(--teks-2)">Total <b>' + d.aktif_bulan_ini + '</b> surat aktif bulan ini</span></div><div class="kartu-isi"><div class="alur-mini" style="grid-template-columns:repeat(auto-fit,minmax(92px,1fr))">' + urutan.map(function (s) { return '<div' + (q.status === s ? ' style="border-color:var(--kuning);background:var(--kuning-muda)"' : '') + '><small>' + s + '</small><b>' + (al[s] || 0) + '</b></div>'; }).join('') + '</div></div></section>') +
        '<section class="kartu"><div class="saring"><div class="baris-chip"><button class="chip' + (!q.status ? ' aktif' : '') + '" data-aksi="status" data-s="">Semua</button>' + urutan.map(function (s) { return '<button class="chip' + (q.status === s ? ' aktif' : '') + '" data-aksi="status" data-s="' + s + '">' + s + '</button>'; }).join('') + '</div><label class="cari" style="margin-left:auto">' + ikon('search') + '<input id="cariSurat" placeholder="Cari nomor, perihal, tujuan…" value="' + esc(q.q || '') + '"></label></div>' +
        tabel(kol, d.rows, { klik: 'buka', kosong: kosong('mail', masuk ? 'Belum ada surat masuk' : 'Belum ada surat', masuk ? 'Catat surat yang diterima organisasi lalu disposisikan ke pengurus.' : 'Buat draf surat lalu ajukan untuk disetujui Ketua.', Sesi.boleh(modul, 'b') ? '<button class="btn btn-primer" data-aksi="baru">' + ikon('plus') + (masuk ? 'Catat Surat Masuk' : 'Buat Draf Surat') + '</button>' : '') }) + paginasi(d, 'surat') + '</section>';
    });
  }
});
function formSuratMasuk(selesai) {
  var berkas = null, jalur = [Sesi.boleh('surat_org', 'b') && ['organisasi', 'Organisasi (Ketua–Sekretaris)'], Sesi.boleh('surat_keu', 'b') && ['keuangan', 'Keuangan (Ketua–Bendahara)']].filter(Boolean);
  var m = Modal.form({ judul: 'Catat Surat Masuk', lebar: 'lebar', labelSimpan: 'Simpan & Teruskan ke Ketua',
    isi: '<div class="grid g2">' + medan({ n: 'jalur', l: 'Jalur', t: 'select', opsi: jalur, v: jalur[0][0], kosong: false }) + medan({ n: 'tanggal', l: 'Tanggal diterima', t: 'date', v: hariIni() }) + '</div><div class="grid g2">' + medan({ n: 'asal', l: 'Asal surat', wajib: true, ph: 'Instansi/pengirim' }) + medan({ n: 'nomor', l: 'Nomor surat', ph: 'Nomor dari pengirim' }) + '</div>' +
      medan({ n: 'perihal', l: 'Perihal', wajib: true }) + '<div class="grid g2">' + medan({ n: 'jenis', l: 'Jenis', v: 'Surat Masuk' }) + medan({ n: 'sifat', l: 'Sifat', t: 'select', opsi: ['Biasa', 'Penting', 'Segera', 'Rahasia'], v: 'Biasa', kosong: false }) + '</div>' + medan({ n: 'isi', l: 'Ringkasan isi', t: 'textarea', baris: 3 }) +
      '<div class="medan"><label>Pindaian surat (PDF/gambar)</label><div class="zona" data-zona>' + ikon('file-up') + '<b>Pilih berkas</b><span>PDF, JPG, PNG · maks. 10 MB</span></div></div>',
    simpan: function (d) { d.file = berkas; return T('surat.masuk.simpan', d).then(function () { toast('Surat masuk dicatat dan diteruskan ke penyetuju', 'ok'); if (selesai) selesai(); }); } });
  $('[data-zona]', m.el).addEventListener('click', function () { var z = this; pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0]).then(function (b) { berkas = b; z.innerHTML = ikon('file-check') + '<b>' + esc(b.nama) + '</b><span>' + Math.round(b.ukuran / 1024) + ' KB</span>'; }); }).catch(galatKe); });
}
function disposisiSurat(id, selesai) {
  var pilih = {};
  var m = Modal.form({ judul: 'Disposisi Surat', labelSimpan: 'Kirim Disposisi', ikonSimpan: 'forward',
    isi: '<div class="medan"><label>Teruskan kepada <span class="wajib">*</span></label><label class="cari" style="max-width:none">' + ikon('search') + '<input id="cariDisp" placeholder="Cari pengurus…"></label><div id="hasilDisp" style="display:grid;gap:4px;max-height:180px;overflow:auto"></div><div class="baris-chip" id="pilihDisp"></div></div>' + medan({ n: 'catatan', l: 'Instruksi / catatan disposisi', t: 'textarea', baris: 3, ph: 'Contoh: Mohon ditindaklanjuti dan laporkan hasilnya.' }),
    simpan: function (d) { var ke = Object.keys(pilih); if (!ke.length) throw new ApiError('VALIDATION', 'Pilih minimal satu penerima disposisi.'); return T('surat.disposisi', { id: id, ke: ke, catatan: d.catatan }).then(function (r) { toast('Disposisi dikirim ke ' + r.disposisi + ' pengurus', 'ok'); if (selesai) selesai(); }); } });
  var gambar = function () { $('#pilihDisp', m.el).innerHTML = Object.keys(pilih).map(function (k) { return '<span class="chip aktif">' + esc(pilih[k]) + ' <button type="button" data-x="' + k + '" style="color:#fff">×</button></span>'; }).join(''); };
  var cari = debounce(function (q) { Q('anggota.cari', { q: q, pengurus: true, n: 12 }, { ttl: 60000 }).then(function (rows) { $('#hasilDisp', m.el).innerHTML = rows.map(function (r) { return '<button type="button" class="pesan" style="padding:8px 10px;display:flex;gap:10px;align-items:center" data-p="' + r.id + '" data-n="' + esc(r.nama) + '">' + avatar(r.nama, { kelas: 'k' }) + '<span><b style="font-size:13px">' + esc(r.nama) + '</b><small style="display:block;color:var(--redup);font-size:11.5px">' + esc((r.jabatan || '') + ' · ' + r.daerah) + '</small></span></button>'; }).join(''); }).catch(function () { }); }, 250);
  $('#cariDisp', m.el).addEventListener('input', function () { cari(this.value.trim()); }); cari('');
  m.el.addEventListener('click', function (e) { var p = e.target.closest('[data-p]'); if (p) { pilih[p.getAttribute('data-p')] = p.getAttribute('data-n'); gambar(); } var x = e.target.closest('[data-x]'); if (x) { delete pilih[x.getAttribute('data-x')]; gambar(); } });
}

/* ================= EDITOR & DETAIL SURAT ================= */
Router.daftar('surat-edit', {
  judul: 'Editor Surat', kerangka: 'kartu', menu: 'surat',
  muat: function (q) { return (q.id ? [['surat.get', { id: q.id }]] : []).concat([['kop.get', {}]]); },
  render: function (ctx) {
    var q = ctx.q, st = ctx.st;
    var mulai = q.id ? Q('surat.get', { id: q.id }) : Promise.resolve({ id: '', arah: 'keluar', jalur: q.jalur || 'organisasi', status: 'Draf', jenis: 'Surat Undangan', sifat: 'Biasa', tanggal: hariIni(), isi: TEMPLATE_SURAT['Surat Undangan'], lampiran: [], riwayat: [], boleh: { ubah: true }, kop: null, ttd1: null, ttd2: null, baru: true });
    var segar = function (patch) { if (patch && patch.id && !q.id) Router.ke('surat-edit', { id: patch.id }); else Router.tampilkan({ diam: true }); };
    return Promise.all([mulai, kopSurat().catch(function () { return null; })]).then(function (h) {
      var s = h[0]; st.kop = h[1];
      if (ctx.basi()) return;
      var masuk = s.arah === 'masuk', ubah = !masuk && s.boleh && s.boleh.ubah, J = JALUR_SURAT[s.jalur || 'organisasi'], lampiranBaru = st.lampiranBaru = st.id === s.id ? st.lampiranBaru || [] : [], hapusLamp = st.id === s.id ? st.hapusLamp || {} : {}; st.id = s.id; st.hapusLamp = hapusLamp;
      if (!s.baru && s.status === 'Diajukan' && s.boleh.setujui && s.pembuat_id !== Sesi.me.id && !st.ditinjau) { st.ditinjau = true; T('surat.tinjau', { id: s.id }, { diam: true, tanpaSegar: true }).then(function () { Data.c[Data.kunci('surat.get', { id: s.id })] && (Data.c[Data.kunci('surat.get', { id: s.id })].basi = true); }).catch(function () { }); s.status = 'Ditinjau'; }
      var tombol = [];
      if (ubah) { tombol.push('<button class="btn btn-garis" data-aksi="simpan">' + ikon('save') + 'Simpan Draf</button>'); tombol.push('<button class="btn btn-primer" data-aksi="ajukan">' + ikon('send') + 'Ajukan ke Ketua</button>'); }
      if (!masuk && ['Diajukan', 'Ditinjau'].indexOf(s.status) >= 0 && s.boleh.setujui) { tombol.push('<button class="btn btn-bahaya-garis" data-aksi="revisi">' + ikon('file-pen-line') + 'Minta Revisi</button>'); tombol.push('<button class="btn btn-primer" data-aksi="setujui">' + ikon('badge-check') + 'Setujui & Terbitkan</button>'); }
      if (!masuk) tombol.push('<button class="btn btn-garis" data-aksi="cetak">' + ikon('printer') + (STATUS_FINAL_SURAT.indexOf(s.status) >= 0 ? 'Cetak' : 'Cetak Draf') + '</button>');
      if (!masuk && STATUS_FINAL_SURAT.indexOf(s.status) >= 0) tombol.push('<button class="btn btn-garis" data-aksi="pdf">' + ikon('file-down') + (s.pdf_id ? 'Unduh PDF' : 'Buat PDF') + '</button>');
      if (!masuk && s.status === 'Disetujui' && Sesi.boleh(J.modul, 'b')) tombol.push('<button class="btn btn-teal" data-aksi="kirim">' + ikon('send') + 'Tandai Terkirim</button>');
      if (masuk && s.boleh.disposisi) tombol.push('<button class="btn btn-primer" data-aksi="disposisi">' + ikon('forward') + 'Disposisi</button>');
      if (masuk && s.file_id) tombol.push('<button class="btn btn-garis" data-aksi="berkas" data-f="' + s.file_id + '">' + ikon('eye') + 'Lihat Pindaian</button>');
      if (['Disetujui', 'Terkirim', 'Diterima', 'Didisposisi'].indexOf(s.status) >= 0 && Sesi.boleh(masuk ? (s.jalur === 'keuangan' ? 'surat_keu' : 'surat_org') : J.modul, 'b')) tombol.push('<button class="btn btn-hantu" data-aksi="arsip">' + ikon('archive') + 'Arsipkan</button>');
      if (ubah && s.id && s.status === 'Draf') tombol.push('<button class="btn btn-hantu" data-aksi="hapus" style="color:var(--bahaya)">' + ikon('trash-2') + 'Hapus Draf</button>');
      var lampiran = (s.lampiran || []).filter(function (l) { return !hapusLamp[l.id]; });
      var kiri = masuk ? '<section class="kartu"><div class="kartu-kepala"><h2>Data Surat Masuk</h2></div><div class="kartu-isi">' + [['Asal', s.asal], ['Nomor', s.nomor], ['Tanggal', tglPanjang(s.tanggal)], ['Sifat', s.sifat], ['Pencatat', s.pembuat], ['Disposisi', s.disposisi_catatan || '—']].map(function (x) { return '<div class="baris-set"><div><small>' + x[0] + '</small><b>' + esc(x[1] || '—') + '</b></div></div>'; }).join('') + (s.isi ? '<p class="baca-isi" style="margin-top:12px">' + esc(s.isi) + '</p>' : '') + '</div></section>'
        : '<section class="kartu"><div class="kartu-kepala"><h2>Editor Surat</h2><span class="kanan" style="font-size:12px;color:var(--redup)" id="stSimpan">' + (ubah ? (s.id ? 'Tersimpan' : 'Belum disimpan') : 'Hanya baca') + '</span></div><div class="kartu-isi"><form class="form" id="fSurat">' +
          (ubah ? '<div class="medan"><label>Template</label><div class="baris-chip">' + Object.keys(TEMPLATE_SURAT).map(function (t) { return '<button type="button" class="chip' + (s.jenis === t ? ' aktif' : '') + '" data-tpl="' + esc(t) + '">' + esc(t.replace('Surat ', '')) + '</button>'; }).join('') + '</div></div>' : '') +
          '<div class="grid g2">' + medan({ n: 'jenis', l: 'Jenis surat', v: s.jenis, attr: ubah ? '' : 'disabled' }) + medan({ n: 'sifat', l: 'Sifat surat', t: 'select', opsi: ['Biasa', 'Penting', 'Segera', 'Rahasia'], v: s.sifat, kosong: false, attr: ubah ? '' : 'disabled' }) + '</div>' +
          medan({ n: 'tanggal', l: 'Tanggal surat', t: 'date', v: s.tanggal, attr: ubah ? '' : 'disabled', bantu: ubah ? 'Nomor & tanggal final ditetapkan saat disetujui' : '' }) + medan({ n: 'tujuan', l: 'Tujuan', t: 'textarea', baris: 2, v: s.tujuan, wajib: true, ph: 'Contoh: Seluruh Ketua DPU', attr: ubah ? '' : 'disabled' }) + medan({ n: 'perihal', l: 'Perihal', v: s.perihal, wajib: true, attr: ubah ? '' : 'disabled' }) +
          medan({ n: 'isi', l: 'Isi surat', t: 'textarea', baris: 12, v: s.isi, wajib: true, attr: ubah ? '' : 'disabled' }) + medan({ n: 'tembusan', l: 'Tembusan (satu per baris)', t: 'textarea', baris: 2, v: s.tembusan, attr: ubah ? '' : 'disabled' }) +
          '<div class="medan"><label>Lampiran ' + (ubah ? '<button type="button" class="tautan" data-aksi="lampiran" style="margin-left:8px">' + ikon('paperclip') + ' Tambah</button>' : '') + '</label>' + (lampiran.length || lampiranBaru.length ? lampiran.map(function (l) { return '<div class="lampiran"><span class="ber">' + ikon('file-text') + '</span><div style="flex:1;min-width:0"><b style="font-size:13px">' + esc(l.nama) + '</b><small style="display:block;color:var(--redup)">' + (l.ukuran ? Math.round(l.ukuran / 1024) + ' KB' : '') + '</small></div><button type="button" class="btn-ikon" data-aksi="berkas" data-f="' + esc(l.id) + '" aria-label="Unduh">' + ikon('download') + '</button>' + (ubah ? '<button type="button" class="btn-ikon" data-aksi="hapus-lamp" data-id="' + esc(l.id) + '" aria-label="Hapus">' + ikon('x') + '</button>' : '') + '</div>'; }).join('') + lampiranBaru.map(function (l, i) { return '<div class="lampiran"><span class="ber">' + ikon('file-plus') + '</span><div style="flex:1;min-width:0"><b style="font-size:13px">' + esc(l.nama) + '</b><small style="display:block;color:var(--teal)">Baru · tersimpan saat Simpan Draf</small></div><button type="button" class="btn-ikon" data-aksi="hapus-baru" data-i="' + i + '">' + ikon('x') + '</button></div>'; }).join('') : '<p class="bantu">Tidak ada lampiran.</p>') + '</div></form></div></section>';
      var riwayat = '<section class="kartu"><div class="kartu-kepala"><h2>Riwayat & Persetujuan</h2></div><div class="kartu-isi">' + (s.catatan_revisi && s.status === 'Revisi' ? '<div class="kotak-warn" style="margin-bottom:14px">' + ikon('file-pen-line') + '<span><b>Catatan revisi:</b> ' + esc(s.catatan_revisi) + '</span></div>' : '') +
        (s.riwayat && s.riwayat.length ? '<div class="linimasa">' + s.riwayat.map(function (r) { return '<div class="' + (/Revisi/.test(r.aksi) ? 'merah' : /Diajukan|Ditinjau/.test(r.aksi) ? 'kuning' : '') + '"><b>' + esc(r.aksi) + '</b><small>' + esc(r.nama + ' · ' + tgl(r.pada) + ' ' + jamDari(r.pada)) + '</small>' + (r.catatan ? '<p>' + esc(r.catatan) + '</p>' : '') + '</div>'; }).join('') + '</div>' : '<p class="bantu">Belum ada riwayat. Simpan draf untuk memulai.</p>') +
        (!masuk ? '<div style="margin-top:16px;display:grid;gap:8px"><small style="font-size:11px;font-weight:600;color:var(--redup);text-transform:uppercase;letter-spacing:.05em">Penanda tangan</small>' + [s.ttd1, s.ttd2].filter(Boolean).map(function (t) { return '<div style="display:flex;gap:10px;align-items:center">' + avatar(t.nama, { kelas: 'k' }) + '<div><b style="font-size:13px">' + esc(t.nama) + '</b><small style="display:block;color:var(--redup);font-size:11.5px">' + esc(t.jabatan || '') + '</small></div></div>'; }).join('') + '</div>' : '') +
        (!masuk && bolehUbahKop() ? '<button class="btn btn-garis kecil" style="margin-top:14px" data-aksi="kop">' + ikon('panel-top') + 'Atur Kop Surat</button>' : '') +
        (s.qr ? '<a class="btn btn-hantu kecil" style="margin-top:8px" href="' + esc(urlVerifikasi(s.qr)) + '" target="_blank" rel="noopener">' + ikon('shield-check') + 'Halaman verifikasi</a>' : '') + '</div></section>';
      ctx.el.innerHTML = '<a class="kembali" href="#/surat?jalur=' + (masuk ? 'masuk' : s.jalur) + '">' + ikon('arrow-left') + 'Kembali ke Daftar Surat</a><div class="kepala"><div><h1 style="font-size:22px">' + esc((s.nomor ? s.nomor + ' — ' : '') + (s.perihal || (s.baru ? 'Draf surat baru' : ''))) + '</h1><p>' + esc((masuk ? 'Surat masuk' : J.label) + (s.pembuat ? ' · dibuat ' + s.pembuat : '')) + ' &nbsp;' + '</p>' + lencanaStatus(s.status) + '</div><div class="aksi">' + tombol.join('') + '</div></div>' +
        '<div class="editor"><div>' + kiri + '</div><div class="a4-wrap" id="pratinjau">' + (masuk ? kosong('mail-open', 'Surat masuk', s.file_id ? 'Gunakan tombol Lihat Pindaian untuk membuka berkas aslinya.' : 'Tidak ada pindaian terlampir.') : '') + '</div><div>' + riwayat + '</div></div>';
      st.s = s;
      if (!masuk) ctx.nanti(function () { pratinjauA4($('#pratinjau', ctx.el), htmlSurat(s, { kop: st.kop, draf: STATUS_FINAL_SURAT.indexOf(s.status) < 0 })); });
    }).then(function () {
      var s = st.s; if (!s) return;
      var form = function () { return $('#fSurat', ctx.el); };
      var data = function () { var d = ambilForm(form()); d.id = s.id; d.jalur = s.jalur; d.lampiran_baru = st.lampiranBaru.map(function (l) { return { nama: l.nama, mime: l.mime, data: l.data }; }); d.lampiran_hapus = Object.keys(st.hapusLamp); return d; };
      var pratinjau = debounce(function () { var f = form(); if (!f) return; var d = ambilForm(f), x = Object.assign({}, s, d); pratinjauA4($('#pratinjau', ctx.el), htmlSurat(x, { kop: st.kop, draf: true })); var t = $('#stSimpan', ctx.el); if (t) t.textContent = 'Perubahan belum disimpan'; }, 200);
      ctx.on('input', '#fSurat', pratinjau); ctx.on('change', '#fSurat', pratinjau);
      ctx.on('click', '[data-tpl]', function (b) { var f = form(), t = b.getAttribute('data-tpl'); var isi = f.querySelector('[name=isi]'); var go = function () { isi.value = TEMPLATE_SURAT[t]; f.querySelector('[name=jenis]').value = t; $$('[data-tpl]', f).forEach(function (x) { x.classList.toggle('aktif', x === b); }); pratinjau(); }; if (isi.value.trim() && isi.value !== TEMPLATE_SURAT[s.jenis]) konfirmasi({ judul: 'Ganti isi dengan template?', pesan: 'Isi surat saat ini akan diganti dengan template ' + t + '.', label: 'Ganti' }).then(function (ya) { if (ya) go(); }); else go(); });
      var simpan = function (lanjut) {
        var f = form(); bersihGalat(f); var cek = wajibKosong(f); if (cek) { tampilGalat(f, cek); return Promise.reject(new ApiError('VALIDATION', 'Lengkapi tujuan, perihal, dan isi surat.')); }
        return T('surat.simpan', data()).then(function (r) { st.lampiranBaru = []; st.hapusLamp = {}; s.id = r.id; return lanjut ? lanjut(r) : r; });
      };
      ctx.aksi('simpan', function (b) { b.classList.add('muat'); simpan().then(function (r) { toast('Draf tersimpan', 'ok'); segar(r); }, function (er) { b.classList.remove('muat'); galatKe(er); }); });
      ctx.aksi('ajukan', function (b) { konfirmasi({ judul: 'Ajukan surat?', pesan: 'Surat dikirim ke Ketua untuk ditinjau. Selama diajukan, draf tidak bisa diubah.', label: 'Ajukan' }).then(function (ya) { if (!ya) return; b.classList.add('muat'); simpan(function (r) { return T('surat.ajukan', { id: r.id }).then(function () { return r; }); }).then(function (r) { toast('Surat diajukan ke Ketua', 'ok'); segar(r); }, function (er) { b.classList.remove('muat'); galatKe(er); }); }); });
      ctx.aksi('lampiran', function () { pilihBerkas({ accept: 'application/pdf,image/*,.doc,.docx,.xls,.xlsx', multiple: true }).then(function (fs) { return Promise.all(fs.slice(0, 5).map(function (f) { return bacaBerkas(f, { kompres: false }); })); }).then(function (bs) { st.lampiranBaru = st.lampiranBaru.concat(bs || []); Router.tampilkan({ diam: true }); }).catch(galatKe); });
      ctx.aksi('hapus-baru', function (b) { st.lampiranBaru.splice(Number(b.getAttribute('data-i')), 1); Router.tampilkan({ diam: true }); });
      ctx.aksi('hapus-lamp', function (b) { st.hapusLamp[b.getAttribute('data-id')] = 1; Router.tampilkan({ diam: true }); });
      ctx.aksi('berkas', function (b) { T('surat.berkas', { id: s.id, file_id: b.getAttribute('data-f') }, { tanpaSegar: true }).then(function (f) { bukaBase64(f, /pdf|image/.test(f.mime) ? false : true); }, galatKe); });
      ctx.aksi('revisi', function () { konfirmasi({ judul: 'Minta revisi', pesan: 'Pembuat surat akan menerima catatan ini dan dapat memperbaiki draf.', alasan: 'Catatan revisi', ph: 'Contoh: Perbaiki waktu acara menjadi 09.00 WITA.', label: 'Kirim Revisi', bahaya: true }).then(function (c) { if (c) T('surat.revisi', { id: s.id, catatan: c }).then(function () { toast('Revisi diminta', 'ok'); segar(); }, galatKe); }); });
      ctx.aksi('setujui', function (b) {
        konfirmasi({ judul: 'Setujui & terbitkan surat?', pesan: 'Nomor surat dibuat otomatis, lalu PDF final diarsipkan ke Drive.', label: 'Setujui & Terbitkan' }).then(function (ya) {
          if (!ya) return; b.classList.add('muat');
          T('surat.setujui', { id: s.id }).then(function (r) { toast('Disetujui · ' + r.nomor, 'ok'); return Q('surat.get', { id: s.id }, { paksa: true }); }).then(function (s2) { return buatPdfSurat(s2).then(function () { toast('PDF final diarsipkan ke Drive', 'ok'); }, function (er) { toast('Surat disetujui, PDF belum dibuat: ' + er.message, 'peringatan'); }); }).then(function () { segar(); }, function (er) { b.classList.remove('muat'); galatKe(er); });
        });
      });
      ctx.aksi('pdf', function (b) {
        b.classList.add('muat');
        var unduh = function (id) { return T('surat.berkas', { id: s.id, file_id: id }, { tanpaSegar: true }).then(function (f) { bukaBase64(f, true); }); };
        (s.pdf_id ? unduh(s.pdf_id) : buatPdfSurat(s).then(function (r) { return unduh(r.pdf_id); })).then(function () { b.classList.remove('muat'); if (!s.pdf_id) segar(); }, function (er) { b.classList.remove('muat'); galatKe(er); });
      });
      ctx.aksi('cetak', function () { var f = form(), x = f ? Object.assign({}, s, ambilForm(f)) : s; cetakSurat(x); });
      ctx.aksi('kop', function () { editorKop(); });
      ctx.aksi('kirim', function () { T('surat.kirim', { id: s.id }).then(function () { toast('Surat ditandai terkirim', 'ok'); segar(); }, galatKe); });
      ctx.aksi('arsip', function () { konfirmasi({ judul: 'Arsipkan surat?', pesan: 'Surat dipindahkan ke arsip.', label: 'Arsipkan' }).then(function (ya) { if (ya) T('surat.arsip', { id: s.id }).then(function () { toast('Surat diarsipkan', 'ok'); segar(); }, galatKe); }); });
      ctx.aksi('hapus', function () { konfirmasi({ judul: 'Hapus draf?', pesan: 'Draf ini dibatalkan dan dipindahkan ke arsip.', label: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('surat.hapus', { id: s.id }).then(function () { toast('Draf dibatalkan', 'ok'); Router.ke('surat', { jalur: s.jalur }); }, galatKe); }); });
      ctx.aksi('disposisi', function () { disposisiSurat(s.id, function () { segar(); }); });
    });
  }
});
function buatPdfSurat(s) {
  return Promise.all([kopSurat(), logoDataUrl()]).then(function (h) {
    var html = '<html><head><meta charset="utf-8"><style>body{font-family:"Times New Roman",serif;font-size:12pt;color:#000;margin:0}table.meta td{padding:1px 8px 1px 0;vertical-align:top}</style></head><body>' + htmlSurat(s, { kop: h[0], logo: h[1], pdf: true }) + '</body></html>';
    return T('surat.pdf', { id: s.id, html: html }, { batasMs: 90000 });
  });
}

/* ================= DOKUMEN RESMI ================= */
function formDokumen(awal, selesai) {
  awal = awal || {}; var berkas = null, kat = ['SK Pengurus', 'AD/ART & PKB', 'Peraturan Organisasi', 'Berita Acara', 'Notulen Rapat', 'SOP'];
  var m = Modal.form({ judul: awal.ganti_id ? 'Unggah Versi Baru' : awal.id ? 'Ubah Dokumen' : 'Unggah Dokumen', labelSimpan: awal.id ? 'Simpan' : 'Unggah', ikonSimpan: awal.id ? '' : 'upload',
    isi: (awal.ganti_id ? '<div class="kotak-info" style="margin-bottom:12px">' + ikon('info') + '<span>Versi lama <b>' + esc(awal.judul) + '</b> akan otomatis berstatus Arsip.</span></div>' : '') + medan({ n: 'kategori', l: 'Kategori', t: 'select', opsi: kat, v: awal.kategori, wajib: true }) + medan({ n: 'judul', l: 'Judul dokumen', v: awal.judul, wajib: true }) + '<div class="grid g2">' + medan({ n: 'nomor', l: 'Nomor dokumen', v: awal.nomor }) + medan({ n: 'terbit', l: 'Tanggal terbit', t: 'date', v: awal.terbit || hariIni() }) + '</div>' + medan({ n: 'deskripsi', l: 'Deskripsi singkat', t: 'textarea', baris: 2, v: awal.deskripsi }) +
      (awal.id ? medan({ n: 'status', l: 'Status', t: 'select', opsi: ['Berlaku', 'Arsip'], v: awal.status, kosong: false }) : '<div class="medan"><label>Berkas <span class="wajib">*</span></label><div class="zona" data-zona>' + ikon('file-up') + '<b>Pilih berkas</b><span>PDF, DOCX, XLSX, atau gambar · maks. 10 MB</span></div></div>'),
    simpan: function (d) {
      if (awal.id) { d.id = awal.id; return T('dokumen.ubah', d).then(function () { toast('Dokumen diperbarui', 'ok'); if (selesai) selesai(); }); }
      if (!berkas) throw new ApiError('VALIDATION', 'Pilih berkas dokumen.'); d.file = berkas; d.ganti_id = awal.ganti_id;
      return T('dokumen.unggah', d, { batasMs: 120000 }).then(function () { toast('Dokumen diunggah', 'ok'); if (selesai) selesai(); });
    } });
  var z = $('[data-zona]', m.el); if (z) z.addEventListener('click', function () { pilihBerkas({ accept: 'application/pdf,image/*,.doc,.docx,.xls,.xlsx' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0], { kompres: false }).then(function (b) { berkas = b; z.innerHTML = ikon('file-check') + '<b>' + esc(b.nama) + '</b><span>' + Math.round(b.ukuran / 1024) + ' KB</span>'; var j = $('[name=judul]', m.el); if (!j.value) j.value = b.nama.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '); }); }).catch(galatKe); });
}
AksiCepat['dok-baru'] = function () { formDokumen({}, function () { if (Router.saat && Router.saat.def.id === 'dokumen') Router.tampilkan({ diam: true }); }); };
Router.daftar('dokumen', {
  judul: 'Dokumen Resmi', izin: ['dokumen', 'l'], kerangka: 'kartu',
  muat: function (q) { return [['dokumen.list', { kategori: q.kategori || '', tahun: q.tahun || '', q: q.q || '', arsip: q.arsip === '1' }]]; },
  render: function (ctx) {
    var q = ctx.q, p = this.muat(q)[0][1], segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('kat', function (b) { ctx.ganti({ kategori: b.getAttribute('data-k') }); });
    ctx.on('change', '[data-f]', function (x) { var o = {}; o[x.getAttribute('data-f')] = x.type === 'checkbox' ? (x.checked ? '1' : '') : x.value; ctx.ganti(o); });
    ctx.on('keydown', '#cariDok', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim() }); });
    ctx.aksi('unggah', function () { formDokumen({}, segar); });
    ctx.aksi('lihat', function (b) { bukaDokumen(b.getAttribute('data-id')); });
    ctx.aksi('unduh', function (b) { bukaDokumen(b.getAttribute('data-id'), true); });
    ctx.aksi('menu', function (b, e) {
      e.stopPropagation(); var d = ctx.st.peta[b.getAttribute('data-id')];
      Menu.buka(b, (Sesi.boleh('dokumen', 'u') ? '<button data-pilih="ubah">' + ikon('pencil') + 'Ubah data</button>' : '') + (Sesi.boleh('dokumen', 'b') ? '<button data-pilih="versi">' + ikon('file-up') + 'Unggah versi baru</button>' : '') + (Sesi.boleh('dokumen', 'h') ? '<button data-pilih="hapus" style="color:var(--bahaya)">' + ikon('trash-2') + 'Hapus</button>' : ''), { kanan: true, pilih: function (k) {
        if (k === 'ubah') formDokumen(d, segar);
        if (k === 'versi') formDokumen({ ganti_id: d.id, kategori: d.kategori, judul: d.judul, nomor: d.nomor }, segar);
        if (k === 'hapus') konfirmasi({ judul: 'Hapus dokumen?', pesanHtml: '<b>' + esc(d.judul) + '</b> tidak akan tampil lagi. Berkas tetap tersimpan di Drive.', label: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('dokumen.hapus', { id: d.id }).then(function () { toast('Dokumen dihapus', 'ok'); segar(); }, galatKe); });
      } });
    });
    return Q('dokumen.list', p).then(function (d) {
      if (ctx.basi()) return; ctx.st.peta = {}; d.rows.forEach(function (r) { ctx.st.peta[r.id] = r; });
      var kelola = Sesi.boleh('dokumen', 'u') || Sesi.boleh('dokumen', 'b') || Sesi.boleh('dokumen', 'h');
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Dokumen Resmi</h1><p>Arsip SK, peraturan organisasi, PKB, dan dokumen legalitas DPW</p></div><div class="aksi">' + (Sesi.boleh('dokumen', 'b') ? '<button class="btn btn-primer" data-aksi="unggah">' + ikon('upload') + 'Unggah Dokumen</button>' : '') + '</div></div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px"><div class="baris-chip"><button class="chip' + (!p.kategori ? ' aktif' : '') + '" data-aksi="kat" data-k="">Semua Dokumen <span class="n">' + (d.hitung.Semua || 0) + '</span></button>' + d.kategori.map(function (k) { return '<button class="chip' + (p.kategori === k ? ' aktif' : '') + '" data-aksi="kat" data-k="' + esc(k) + '">' + esc(k) + (d.hitung[k] ? ' <span class="n">' + d.hitung[k] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:8px;margin-left:auto;flex-wrap:wrap;align-items:center"><select class="inp kecil" data-f="tahun" style="width:auto"><option value="">Semua Tahun</option>' + d.tahun.map(function (t) { return '<option' + (String(p.tahun) === String(t) ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select><label class="cari" style="background:#fff;max-width:240px">' + ikon('search') + '<input id="cariDok" placeholder="Cari judul atau nomor…" value="' + esc(p.q) + '"></label><label class="cek"><span class="sakelar"><input type="checkbox" data-f="arsip"' + (p.arsip ? ' checked' : '') + '><span></span></span>Arsip</label></div></div>' +
        (d.rows.length ? '<div class="grid g3">' + d.rows.map(function (x) { var docx = /DOC|XLS/.test(x.format); return '<article class="kartu dok"><div class="atas"><span class="ber' + (docx ? ' docx' : '') + '">' + ikon(docx ? 'file-text' : /JPG|PNG|JPEG/.test(x.format) ? 'image' : 'file-text') + '</span><div style="display:flex;gap:6px;align-items:center">' + lencanaStatus(x.status) + (kelola ? '<button class="btn-ikon" data-aksi="menu" data-id="' + x.id + '" aria-label="Aksi">' + ikon('ellipsis-vertical') + '</button>' : '') + '</div></div>' +
          '<small style="font-size:11.5px;color:var(--teal);font-weight:600">' + esc(x.kategori) + (x.versi > 1 ? ' · Versi ' + x.versi : '') + '</small><h3>' + esc(x.judul) + '</h3>' + (x.nomor ? '<span class="kecil">' + ikon('hash') + esc('No. ' + x.nomor) + '</span>' : '') + '<span class="kecil">' + ikon('calendar') + 'Terbit: ' + tgl(x.terbit) + '</span><span class="kecil">' + ikon('file') + esc(x.format + ' • ' + x.ukuran) + ' · ' + x.unduh + '× diunduh</span>' + (x.deskripsi ? '<p style="font-size:12.5px;color:var(--teks-2)">' + esc(x.deskripsi) + '</p>' : '') +
          '<div class="bawah"><button class="btn btn-garis kecil" data-aksi="lihat" data-id="' + x.id + '">' + ikon('eye') + 'Pratinjau</button><button class="btn btn-teal kecil" data-aksi="unduh" data-id="' + x.id + '">' + ikon('download') + 'Unduh</button></div></article>'; }).join('') + '</div>'
          : '<section class="kartu">' + kosong('archive', 'Belum ada dokumen', p.q || p.kategori ? 'Tidak ada dokumen yang cocok dengan filter.' : 'Unggah SK, AD/ART, PKB, dan peraturan organisasi agar mudah diakses anggota.', Sesi.boleh('dokumen', 'b') ? '<button class="btn btn-primer" data-aksi="unggah">' + ikon('upload') + 'Unggah Dokumen</button>' : '') + '</section>');
    });
  }
});

/* ================= KEGIATAN ================= */
function formKegiatan(k, selesai) {
  k = k || {}; var sampul = null, b = Sesi.boot;
  var m = Modal.form({ judul: k.id ? 'Ubah Kegiatan' : 'Buat Kegiatan', lebar: 'lebar', labelSimpan: 'Simpan',
    isi: medan({ n: 'judul', l: 'Nama kegiatan', v: k.judul, wajib: true, ph: 'Contoh: Rapat Kerja Wilayah 2026' }) + '<div class="grid g3">' + medan({ n: 'tanggal', l: 'Tanggal', t: 'date', v: k.tanggal || hariIni(), wajib: true }) + medan({ n: 'jam_mulai', l: 'Mulai', t: 'time', v: k.jam_mulai || '09:00' }) + medan({ n: 'jam_selesai', l: 'Selesai', t: 'time', v: k.jam_selesai || '12:00' }) + '</div>' +
      '<div class="grid g2">' + medan({ n: 'lokasi', l: 'Lokasi / tautan rapat', v: k.lokasi, wajib: true }) + medan({ n: 'daerah_id', l: 'Tingkat', t: 'select', opsi: [['', 'DPW (semua daerah)']].concat(b.daerah.map(function (d) { return [d.id, d.nama]; })), v: Sesi.terkunciDaerah() ? b.me.daerah_id : k.daerah_id, kosong: false, attr: Sesi.terkunciDaerah() ? 'disabled' : '' }) + '</div>' +
      medan({ n: 'pic', l: 'Penanggung jawab (PIC)', v: k.pic || (b.me.nama + (b.me.jabatan ? ' (' + b.me.jabatan + ')' : '')) }) + medan({ n: 'ringkasan', l: 'Ringkasan / agenda', t: 'textarea', baris: 4, v: k.ringkasan }) + medan({ n: 'video', l: 'Tautan video dokumentasi (satu per baris)', t: 'textarea', baris: 2, v: (k.video || []).join('\n'), ph: 'https://youtu.be/…' }) +
      '<div class="medan"><label>Foto sampul</label><div class="zona" data-zona>' + ikon('image-plus') + '<b>' + (k.sampul_id ? 'Ganti foto sampul' : 'Pilih foto sampul') + '</b><span>Opsional · dikompres otomatis</span></div></div>' + medan({ n: 'pendaftaran', l: 'Buka pendaftaran / absensi mandiri', t: 'checkbox', v: k.id ? k.pendaftaran === 'Dibuka' : true }) + (k.id ? '' : medan({ n: 'umumkan', l: 'Umumkan ke anggota (notifikasi)', t: 'checkbox', v: false })),
    simpan: function (d) { d.id = k.id; d.video = String(d.video || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); d.sampul = sampul; if (Sesi.terkunciDaerah()) d.daerah_id = Sesi.boot.me.daerah_id; return T('kegiatan.simpan', d).then(function (r) { toast('Kegiatan disimpan', 'ok'); if (selesai) selesai(r); }); } });
  $('[data-zona]', m.el).addEventListener('click', function () { var z = this; pilihBerkas({ accept: 'image/*' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0], { sisi: 1400 }).then(function (x) { sampul = x; z.innerHTML = '<img src="' + x.url + '" alt="" style="max-height:120px;border-radius:8px">'; }); }).catch(galatKe); });
}
AksiCepat['kegiatan-baru'] = function () { formKegiatan({}, function (r) { Router.ke('kegiatan', { id: r.id }); }); };
function kartuKegiatan(k) {
  var lalu = k.status === 'Selesai', t = k.tanggal;
  return '<article class="kartu kegiatan-item"><div class="tgl-ubin' + (lalu ? ' lalu' : '') + '"><b>' + (+t.slice(8)) + '</b><small>' + BLN3[+t.slice(5, 7) - 1] + '</small></div><div class="tengah"><h3>' + esc(k.judul) + ' ' + lencanaStatus(k.status) + (k.daerah ? ' ' + lencana(k.daerah, 'mute') : '') + '</h3>' +
    '<div class="meta"><span>' + ikon('clock') + esc((k.jam_mulai || '-') + (k.jam_selesai ? ' – ' + k.jam_selesai : '') + ' WITA') + '</span><span>' + ikon(/zoom|meet|daring|online/i.test(k.lokasi) ? 'video' : 'map-pin') + esc(k.lokasi) + '</span>' + (k.pic ? '<span>' + ikon('user') + 'PIC: ' + esc(k.pic) + '</span>' : '') + '</div></div>' +
    '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="tumpuk">' + k.contoh.map(function (i) { return '<span class="av k" style="background:' + warnaDari(i) + '">' + esc(i) + '</span>'; }).join('') + '</span><small style="color:var(--teks-2);font-weight:600">' + k.peserta + ' Peserta</small>' +
    '<a class="btn btn-garis kecil" href="#/kegiatan?id=' + k.id + '">Detail</a>' + (lalu && !Sesi.boleh('kegiatan', 'u') ? '' : '<button class="btn kecil ' + (k.saya_hadir ? 'btn-teal' : 'btn-primer') + '" data-aksi="absen" data-id="' + k.id + '" data-h="' + (k.saya_hadir ? 1 : 0) + '">' + ikon(k.saya_hadir ? 'circle-check' : 'user-check') + (k.saya_hadir ? 'Hadir' : 'Absensi') + '</button>') + '</div></article>';
}
Router.daftar('kegiatan', {
  judul: 'Kegiatan', izin: ['kegiatan', 'l'], kerangka: 'tabel',
  muat: function (q) { if (q.id) return [['kegiatan.get', { id: q.id }]]; return [['kegiatan.list', q.mode === 'kalender' ? { tab: 'semua', bulan: q.bulan || periodeIni(), q: '', daerah: Sesi.wilayah } : { tab: q.tab || 'semua', bulan: '', q: q.q || '', daerah: Sesi.wilayah }]]; },
  render: function (ctx) {
    var q = ctx.q, p = this.muat(q)[0], segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('absen', function (b) { var hadir = b.getAttribute('data-h') === '1'; b.classList.add('muat'); T('kegiatan.absen', { kegiatan_id: b.getAttribute('data-id'), status: hadir ? 'Batal' : 'Hadir', user_id: b.getAttribute('data-u') || undefined }).then(function (r) { toast(r.hadir ? 'Kehadiran tercatat' : 'Kehadiran dibatalkan', 'ok'); segar(); }, function (er) { b.classList.remove('muat'); galatKe(er); }); });
    if (q.id) return this.detail(ctx, p[1].id);
    ctx.aksi('mode', function (b) { ctx.ganti({ mode: b.getAttribute('data-m') === 'kalender' ? 'kalender' : '', bulan: '' }); });
    ctx.aksi('tab', function (b) { ctx.ganti({ tab: b.getAttribute('data-t') }); });
    ctx.aksi('bulan', function (b) { ctx.ganti({ bulan: tambahBulan(q.bulan || periodeIni(), Number(b.getAttribute('data-n'))) }); });
    ctx.aksi('baru', function () { formKegiatan({}, function (r) { Router.ke('kegiatan', { id: r.id }); }); });
    ctx.on('keydown', '#cariKeg', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim() }); });
    return Q(p[0], p[1]).then(function (d) {
      if (ctx.basi()) return;
      var kal = q.mode === 'kalender', tab = q.tab || 'semua';
      var kepala = '<div class="kepala"><div><h1>Kegiatan</h1><p>Jadwal rapat, konsolidasi daerah, dan agenda kerja DPW</p></div><div class="aksi"><div class="segmen"><button data-aksi="mode" data-m="daftar" class="' + (kal ? '' : 'aktif') + '">' + ikon('list') + ' Daftar</button><button data-aksi="mode" data-m="kalender" class="' + (kal ? 'aktif' : '') + '">' + ikon('calendar-days') + ' Kalender</button></div>' + (Sesi.boleh('kegiatan', 'b') ? '<button class="btn btn-primer" data-aksi="baru">' + ikon('plus') + 'Buat Kegiatan</button>' : '') + '</div></div>';
      var kpi = '<div class="grid g3 tetap3" style="margin-bottom:16px;grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><span class="lbl">Kegiatan bulan ini</span><b>' + d.kpi.bulan_ini + '</b><span class="ikon">' + ikon('calendar-days') + '</span></div><div class="kpi"><span class="lbl">Akan datang</span><b>' + d.kpi.akan + '</b><span class="ikon" style="background:#E0EDEC;color:var(--teal)">' + ikon('calendar-clock') + '</span></div><div class="kpi"><span class="lbl">Selesai</span><b>' + d.kpi.selesai + '</b><span class="ikon" style="background:var(--permukaan);color:var(--teks-2)">' + ikon('circle-check') + '</span></div></div>';
      if (kal) {
        var per = q.bulan || periodeIni(), y = +per.slice(0, 4), mo = +per.slice(5, 7) - 1, awal = new Date(y, mo, 1), geser = (awal.getDay() + 6) % 7, jml = new Date(y, mo + 1, 0).getDate(), peta = {};
        d.rows.forEach(function (k) { (peta[k.tanggal] = peta[k.tanggal] || []).push(k); });
        var sel = []; for (var i = 0; i < geser; i++) sel.push('<div class="t luar"></div>');
        for (var t = 1; t <= jml; t++) { var key = per + '-' + ('0' + t).slice(-2); sel.push('<div class="t' + (key === hariIni() ? ' hari-ini' : '') + '"><b>' + t + '</b>' + (peta[key] || []).map(function (k) { return '<a href="#/kegiatan?id=' + k.id + '" style="display:block"><span title="' + esc(k.judul) + '">' + esc((k.jam_mulai ? k.jam_mulai + ' ' : '') + k.judul) + '</span></a>'; }).join('') + '</div>'); }
        ctx.el.innerHTML = kepala + kpi + '<section class="kartu"><div class="kartu-kepala"><button class="btn-ikon" data-aksi="bulan" data-n="-1" aria-label="Bulan sebelumnya">' + ikon('chevron-left') + '</button><h2 style="min-width:150px;text-align:center">' + labelPeriode(per) + '</h2><button class="btn-ikon" data-aksi="bulan" data-n="1" aria-label="Bulan berikutnya">' + ikon('chevron-right') + '</button></div><div class="kartu-isi" style="overflow-x:auto"><div class="kalender" style="min-width:620px">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (h) { return '<div class="h">' + h + '</div>'; }).join('') + sel.join('') + '</div></div></section>';
        return;
      }
      ctx.el.innerHTML = kepala + kpi + '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div class="tab-garis" style="margin-bottom:0;flex:1">' + [['semua', 'Semua'], ['akan', 'Akan Datang'], ['berlangsung', 'Berlangsung'], ['selesai', 'Selesai']].map(function (t) { return '<button data-aksi="tab" data-t="' + t[0] + '" class="' + (t[0] === tab ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><label class="cari" style="background:#fff;max-width:260px">' + ikon('search') + '<input id="cariKeg" placeholder="Cari kegiatan…" value="' + esc(q.q || '') + '"></label></div>' +
        (d.rows.length ? '<div class="grid" style="gap:12px">' + d.rows.map(kartuKegiatan).join('') + '</div>' : '<section class="kartu">' + kosong('calendar-days', 'Belum ada kegiatan', 'Kegiatan yang dibuat pengurus akan tampil di sini.', Sesi.boleh('kegiatan', 'b') ? '<button class="btn btn-primer" data-aksi="baru">' + ikon('plus') + 'Buat Kegiatan</button>' : '') + '</section>');
    });
  },
  detail: function (ctx, id) {
    var segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('ubah', function () { formKegiatan(ctx.st.k, segar); });
    ctx.aksi('hapus', function () { konfirmasi({ judul: 'Batalkan kegiatan?', pesan: 'Kegiatan tidak akan tampil lagi di daftar.', label: 'Batalkan Kegiatan', bahaya: true }).then(function (ya) { if (ya) T('kegiatan.hapus', { id: id }).then(function () { toast('Kegiatan dibatalkan', 'ok'); Router.ke('kegiatan'); }, galatKe); }); });
    ctx.aksi('foto', function (b) { pilihBerkas({ accept: 'image/*', multiple: true }).then(function (fs) { if (!fs.length) return; b.classList.add('muat'); var i = 0, berikut = function () { if (i >= fs.length) { b.classList.remove('muat'); toast(fs.length + ' foto diunggah', 'ok'); segar(); return; } var f = fs[i++]; return bacaBerkas(f, { sisi: 1600 }).then(function (x) { return T('kegiatan.media', { kegiatan_id: id, file: { nama: x.nama, mime: x.mime, data: x.data } }, { batasMs: 90000, tanpaSegar: i < fs.length }); }).then(berikut); }; return berikut(); }).catch(function (er) { b.classList.remove('muat'); galatKe(er); }); });
    ctx.aksi('lihat-foto', function (b) { Modal.buka({ judul: 'Dokumentasi', lebar: 'sangat-lebar', isi: '<img src="' + fotoUrl(b.getAttribute('data-f'), 1600) + '" alt="" style="width:100%;border-radius:10px">', tombol: Sesi.boleh('kegiatan', 'h') ? ['<button class="btn btn-bahaya-garis" data-hapus-foto="' + b.getAttribute('data-id') + '">' + ikon('trash-2') + 'Hapus foto</button>', '<button class="btn btn-abu" data-tutup>Tutup</button>'] : ['<button class="btn btn-abu" data-tutup>Tutup</button>'], saatBuka: function (m) { var h = m.el.querySelector('[data-hapus-foto]'); if (h) h.addEventListener('click', function () { T('kegiatan.media.hapus', { id: h.getAttribute('data-hapus-foto') }).then(function () { m.tutup(); toast('Foto dihapus', 'ok'); segar(); }, galatKe); }); } }); });
    ctx.aksi('tambah-hadir', function () {
      var m = Modal.buka({ judul: 'Catat kehadiran anggota', isi: '<label class="cari" style="max-width:none">' + ikon('search') + '<input id="cariHdr" placeholder="Cari nama atau NIA…"></label><div id="hasilHdr" style="display:grid;gap:4px;margin-top:8px;max-height:300px;overflow:auto"></div>' });
      var cari = debounce(function (q) { Q('anggota.cari', { q: q, n: 15 }, { ttl: 60000 }).then(function (rows) { $('#hasilHdr', m.el).innerHTML = rows.map(function (r) { return '<button type="button" class="pesan" style="padding:8px 10px;display:flex;gap:10px;align-items:center" data-u="' + r.id + '">' + avatar(r.nama, { kelas: 'k' }) + '<span style="flex:1"><b style="font-size:13px">' + esc(r.nama) + '</b><small style="display:block;color:var(--redup);font-size:11.5px">' + esc(r.nia + ' · ' + r.daerah) + '</small></span>' + ikon('plus') + '</button>'; }).join(''); }); }, 250);
      $('#cariHdr', m.el).addEventListener('input', function () { cari(this.value.trim()); }); cari('');
      m.el.addEventListener('click', function (e) { var u = e.target.closest('[data-u]'); if (!u) return; u.disabled = true; T('kegiatan.absen', { kegiatan_id: id, user_id: u.getAttribute('data-u'), status: 'Hadir' }, { tanpaSegar: true }).then(function () { u.innerHTML += lencana('Hadir', 'ok'); Data.setelahTulis(); }, galatKe); });
      m.el.addEventListener('click', function () { }, { once: true });
      var tutupAsli = m.tutup; m.tutup = function () { tutupAsli(); segar(); };
    });
    ctx.aksi('ekspor-hadir', function () { var k = ctx.st.k; eksporExcel('absensi-' + k.tanggal + '.xlsx', [{ nama: 'Absensi', rows: k.hadir.map(function (h, i) { return { No: i + 1, Nama: h.nama, Daerah: h.daerah, Status: h.status, Waktu: h.pada }; }) }]).catch(galatKe); });
    return Q('kegiatan.get', { id: id }).then(function (k) {
      if (ctx.basi()) return; ctx.st.k = k;
      var yt = function (u) { var m = String(u).match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/); return m ? '<div style="aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#000"><iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + '" title="Video" style="width:100%;height:100%;border:0" allowfullscreen loading="lazy"></iframe></div>' : '<a class="lampiran" href="' + esc(u) + '" target="_blank" rel="noopener"><span class="ber">' + ikon('video') + '</span><b style="font-size:13px;overflow-wrap:anywhere">' + esc(u) + '</b></a>'; };
      var bolehAbsen = k.status !== 'Selesai' || Sesi.boleh('kegiatan', 'u');
      ctx.el.innerHTML = '<a class="kembali" href="#/kegiatan">' + ikon('arrow-left') + 'Kembali ke Kegiatan</a><div class="kepala"><div><h1>' + esc(k.judul) + '</h1><div class="meta" style="margin-top:8px"><span>' + ikon('calendar') + tglPanjang(k.tanggal) + '</span><span>' + ikon('clock') + esc((k.jam_mulai || '-') + (k.jam_selesai ? ' – ' + k.jam_selesai : '') + ' WITA') + '</span><span>' + ikon('map-pin') + esc(k.lokasi) + '</span></div><div style="margin-top:8px;display:flex;gap:6px">' + lencanaStatus(k.status) + lencana(k.daerah || 'Tingkat DPW', 'mute') + '</div></div>' +
        '<div class="aksi">' + (bolehAbsen ? '<button class="btn ' + (k.saya_hadir ? 'btn-teal' : 'btn-primer') + '" data-aksi="absen" data-id="' + k.id + '" data-h="' + (k.saya_hadir ? 1 : 0) + '">' + ikon(k.saya_hadir ? 'circle-check' : 'user-check') + (k.saya_hadir ? 'Anda Hadir' : 'Isi Absensi') + '</button>' : '') + (k.boleh_ubah ? '<button class="btn btn-garis" data-aksi="ubah">' + ikon('pencil') + 'Ubah</button>' : '') + (Sesi.boleh('kegiatan', 'h') ? '<button class="btn btn-hantu" data-aksi="hapus" style="color:var(--bahaya)">' + ikon('trash-2') + '</button>' : '') + '</div></div>' +
        '<div class="grid g2" style="align-items:start"><div class="grid">' + (k.sampul_id ? '<div class="kartu" style="overflow:hidden"><img src="' + fotoUrl(k.sampul_id, 1200) + '" alt="" style="width:100%;max-height:320px;object-fit:cover;display:block"></div>' : '') +
        '<section class="kartu"><div class="kartu-kepala"><h2>Ringkasan</h2></div><div class="kartu-isi"><p class="baca-isi">' + esc(k.ringkasan || 'Belum ada ringkasan.') + '</p>' + (k.pic ? '<p class="bantu" style="margin-top:10px">PIC: ' + esc(k.pic) + '</p>' : '') + '</div></section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Dokumentasi</h2>' + (Sesi.boleh('kegiatan', 'b') ? '<button class="btn btn-garis kecil kanan" data-aksi="foto">' + ikon('image-plus') + 'Unggah Foto</button>' : '') + '</div><div class="kartu-isi" style="display:grid;gap:12px">' + (k.media.length ? '<div class="galeri">' + k.media.map(function (m) { return '<button data-aksi="lihat-foto" data-f="' + esc(m.file_id) + '" data-id="' + m.id + '"><img src="' + fotoUrl(m.file_id, 400) + '" alt="' + esc(m.keterangan || 'Foto kegiatan') + '" loading="lazy"></button>'; }).join('') + '</div>' : '<p class="bantu">Belum ada foto.</p>') + k.video.map(yt).join('') + '</div></section></div>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Daftar Hadir</h2><span class="kanan">' + lencana(k.peserta + ' peserta', 'ok') + (k.hadir.length ? '<button class="btn-ikon" data-aksi="ekspor-hadir" aria-label="Ekspor">' + ikon('download') + '</button>' : '') + (k.boleh_ubah ? '<button class="btn btn-garis kecil" data-aksi="tambah-hadir">' + ikon('user-plus') + 'Catat</button>' : '') + '</span></div>' +
        tabel([{ l: 'Nama', r: function (h) { return '<div class="sel-nama">' + avatar(h.nama, { kelas: 'k' }) + '<div><b>' + esc(h.nama) + '</b><small>' + esc(h.daerah) + '</small></div></div>'; } }, { l: 'Status', r: function (h) { return lencanaStatus(h.status); } }, { l: 'Waktu', r: function (h) { return '<span style="font-size:12.5px">' + tgl(h.pada) + ' ' + jamDari(h.pada) + '</span>'; } },
          { l: '', kelas: 'kanan', r: function (h) { return k.boleh_ubah ? '<button class="btn-ikon" data-aksi="absen" data-id="' + k.id + '" data-u="' + h.user_id + '" data-h="1" aria-label="Batalkan">' + ikon('x') + '</button>' : ''; } }], k.hadir, { kosong: kosong('users', 'Belum ada yang hadir', 'Peserta menekan Isi Absensi untuk tercatat hadir.') }) + '</section></div>';
    });
  }
});

/* ================= PROFIL DPW & STRUKTUR ================= */
function formPengurus(r, daftar, selesai) {
  r = r || {}; var foto = null, pilihU = r.user_id || '';
  var m = Modal.form({ judul: r.id ? 'Ubah Pengurus' : 'Tambah Pengurus', lebar: 'lebar', labelSimpan: 'Simpan',
    isi: '<div class="medan"><label>Hubungkan ke anggota (opsional)</label><label class="cari" style="max-width:none">' + ikon('search') + '<input id="cariPgr" placeholder="Cari nama atau NIA anggota…"></label><div id="hasilPgr" style="display:grid;gap:4px;max-height:140px;overflow:auto"></div><span class="bantu" id="infoPgr">' + (r.user_id ? 'Terhubung ke akun anggota.' : 'Bila dipilih, nama, NIP, dan foto mengikuti data anggota.') + '</span></div>' +
      '<div class="grid g2">' + medan({ n: 'nama', l: 'Nama', v: r.nama }) + medan({ n: 'nip', l: 'NIP', v: r.nip }) + '</div><div class="grid g2">' + medan({ n: 'jabatan', l: 'Jabatan', v: r.jabatan, wajib: true, ph: 'Contoh: Ketua DPW' }) + medan({ n: 'bidang', l: 'Bidang', v: r.bidang, ph: 'Organisasi / Keuangan / Advokasi / Humas', attr: 'list="dlBidang"' }) + '</div><datalist id="dlBidang">' + daftar.bidang.concat(['Organisasi', 'Keuangan', 'Advokasi', 'Humas']).filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (b) { return '<option value="' + esc(b) + '">'; }).join('') + '</datalist>' +
      '<div class="grid g3">' + medan({ n: 'daerah_id', l: 'Wilayah / unit asal', t: 'select', opsi: [['', 'DPW']].concat(Sesi.boot.daerah.map(function (d) { return [d.id, d.nama]; })), v: r.daerah_id, kosong: false }) + medan({ n: 'mulai', l: 'Mulai', v: r.mulai, ph: '2025' }) + medan({ n: 'selesai', l: 'Selesai', v: r.selesai, ph: '2029' }) + '</div>' +
      '<div class="grid g2">' + medan({ n: 'urutan', l: 'Urutan tampil', t: 'number', v: r.urutan || 50, bantu: 'Angka kecil tampil lebih dulu (Ketua = 1)' }) + medan({ n: 'atasan_id', l: 'Melapor kepada', t: 'select', opsi: daftar.pengurus.filter(function (x) { return x.id !== r.id; }).map(function (x) { return [x.id, x.jabatan + ' — ' + x.nama]; }), v: r.atasan_id }) + '</div>' + medan({ n: 'kontak', l: 'Kontak', v: r.kontak }) + medan({ n: 'inti', l: 'Pengurus inti (tampil di bagan struktur)', t: 'checkbox', v: r.inti }) +
      '<div class="medan"><label>Foto</label><div class="zona" data-zona>' + ikon('camera') + '<b>Pilih foto</b><span>Opsional</span></div></div>',
    simpan: function (d) { d.id = r.id; d.user_id = pilihU; d.foto = foto; return T('pengurus.simpan', d).then(function () { toast('Data pengurus disimpan', 'ok'); if (selesai) selesai(); }); } });
  var cari = debounce(function (q) { if (!q) { $('#hasilPgr', m.el).innerHTML = ''; return; } Q('anggota.cari', { q: q, n: 8 }, { ttl: 60000 }).then(function (rows) { $('#hasilPgr', m.el).innerHTML = rows.map(function (x) { return '<button type="button" class="pesan" style="padding:7px 10px" data-u="' + x.id + '" data-n="' + esc(x.nama) + '" data-nip="' + esc(x.nip || '') + '"><b style="font-size:13px">' + esc(x.nama) + '</b> <small style="color:var(--redup)">' + esc(x.nia + ' · ' + x.daerah) + '</small></button>'; }).join(''); }); }, 250);
  $('#cariPgr', m.el).addEventListener('input', function () { cari(this.value.trim()); });
  m.el.addEventListener('click', function (e) { var u = e.target.closest('[data-u]'); if (!u) return; pilihU = u.getAttribute('data-u'); $('[name=nama]', m.el).value = u.getAttribute('data-n'); $('[name=nip]', m.el).value = u.getAttribute('data-nip'); $('#infoPgr', m.el).innerHTML = 'Terhubung ke <b>' + esc(u.getAttribute('data-n')) + '</b>'; $('#hasilPgr', m.el).innerHTML = ''; });
  $('[data-zona]', m.el).addEventListener('click', function () { var z = this; pilihBerkas({ accept: 'image/*' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0], { sisi: 600 }).then(function (x) { foto = x; z.innerHTML = '<img src="' + x.url + '" alt="" style="max-height:90px;border-radius:8px">'; }); }).catch(galatKe); });
}
Router.daftar('profil', {
  judul: 'Profil & Struktur', izin: ['profil', 'l'], kerangka: 'kartu',
  muat: function () { return [['profil.lihat', {}]]; },
  render: function (ctx) {
    var segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('bidang', function (b) { ctx.ganti({ bidang: b.getAttribute('data-b') }); });
    ctx.aksi('tambah', function () { formPengurus({}, ctx.st.d, segar); });
    ctx.aksi('ubah-pgr', function (b) { var r = ctx.st.d.pengurus.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; formPengurus(r, ctx.st.d, segar); });
    ctx.aksi('hapus-pgr', function (b) { konfirmasi({ judul: 'Hapus dari susunan pengurus?', pesan: 'Data pengurus ini dinonaktifkan. Akun anggotanya tidak terhapus.', label: 'Hapus', bahaya: true }).then(function (ya) { if (ya) T('pengurus.hapus', { id: b.getAttribute('data-id') }).then(function () { toast('Pengurus dihapus dari susunan', 'ok'); segar(); }, galatKe); }); });
    ctx.aksi('edit-profil', function () {
      var pr = ctx.st.d.profil;
      Modal.form({ judul: 'Edit Profil DPW', lebar: 'lebar', isi: '<div class="grid g2">' + medan({ n: 'NAMA_DPW', l: 'Nama DPW', v: pr.NAMA_DPW, wajib: true }) + medan({ n: 'PERIODE', l: 'Periode kepengurusan', v: pr.PERIODE }) + '</div>' + medan({ n: 'NAMA_ORG', l: 'Nama organisasi', v: pr.NAMA_ORG }) + medan({ n: 'ALAMAT', l: 'Alamat sekretariat', v: pr.ALAMAT }) + '<div class="grid g2">' + medan({ n: 'TELP', l: 'Telepon', v: pr.TELP }) + medan({ n: 'EMAIL', l: 'Email', t: 'email', v: pr.EMAIL }) + '</div>' + medan({ n: 'VISI', l: 'Visi', t: 'textarea', baris: 2, v: pr.VISI }) + medan({ n: 'MISI', l: 'Misi (pisahkan dengan titik koma)', t: 'textarea', baris: 3, v: pr.MISI }),
        simpan: function (d) { return T('profil.simpan', d).then(function () { toast('Profil DPW disimpan', 'ok'); Sesi.muatBoot().then(function () { Shell.terpasang = false; segar(); }); }); } });
    });
    return Q('profil.lihat', {}).then(function (d) {
      if (ctx.basi()) return; ctx.st.d = d;
      var pr = d.profil, inti = d.pengurus.filter(function (x) { return x.inti; }), ketua = inti[0], sisa = inti.slice(1), bidang = ctx.q.bidang || '';
      var simpul = function (x, kls) { return '<div class="simpul ' + (kls || '') + '">' + avatar(x.nama, { foto: x.foto_id }) + '<div><small class="jab">' + esc(x.jabatan) + '</small><b>' + esc(x.nama) + '</b><span>' + (x.nip ? 'NIP. ' + esc(x.nip) : esc(x.daerah)) + '</span></div></div>'; };
      var rows = d.pengurus.filter(function (x) { return !bidang || x.bidang === bidang; });
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Profil DPW & Struktur</h1><p>Informasi resmi organisasi dan susunan kepengurusan Dewan Pimpinan Wilayah</p></div><div class="aksi">' + (d.boleh_ubah ? '<button class="btn btn-garis" data-aksi="edit-profil">' + ikon('pencil') + 'Edit Profil</button><button class="btn btn-primer" data-aksi="tambah">' + ikon('plus') + 'Tambah Pengurus</button>' : '') + '</div></div>' +
        '<section class="kartu" style="margin-bottom:16px"><div class="profil-kepala"><span class="logo"><img src="img/logo.png" alt=""></span><div style="min-width:0">' + lencana('Periode ' + (pr.PERIODE || '-'), 'kuning') + '<h2 style="margin-top:6px">' + esc(pr.NAMA_DPW) + ' — ' + esc(pr.NAMA_ORG) + '</h2><div class="meta"><span>' + ikon('map-pin') + esc(pr.ALAMAT) + '</span><span>' + ikon('mail') + esc(pr.EMAIL) + '</span><span>' + ikon('phone') + esc(pr.TELP) + '</span></div></div>' +
        '<div class="statistik"><div><b>' + d.statistik.daerah + '</b><small>Daerah terdaftar</small></div><div><b>' + angka(d.statistik.anggota) + '</b><small>Anggota aktif</small></div><div><b>' + d.statistik.pengurus + '</b><small>Pengurus DPW</small></div></div></div></section>' +
        '<div class="grid g2" style="margin-bottom:16px"><section class="kartu"><div class="kartu-kepala"><h2>Visi</h2></div><div class="kartu-isi"><p style="font-size:14px;line-height:1.6">' + esc(pr.VISI) + '</p></div></section><section class="kartu"><div class="kartu-kepala"><h2>Misi</h2></div><div class="kartu-isi"><ol style="padding-left:18px;display:grid;gap:6px;font-size:14px">' + String(pr.MISI || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div></section></div>' +
        '<section class="kartu" style="margin-bottom:16px"><div class="kartu-kepala"><h2>Struktur Kepengurusan Inti</h2><span class="kanan">' + lencana(inti.length + ' jabatan inti', 'mute') + '</span><p>Pimpinan harian Dewan Pimpinan Wilayah periode berjalan</p></div>' + (ketua ? '<div class="bagan"><div class="lapis">' + simpul(ketua, 'ketua') + '</div>' + (sisa.length ? '<div class="lapis">' + sisa.map(function (x) { return simpul(x); }).join('') + '</div>' : '') + '</div>' : kosong('network', 'Belum ada pengurus inti', 'Tambahkan pengurus dan centang "Pengurus inti".')) + '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Daftar Lengkap Pengurus & Bidang</h2><p>Susunan pengurus DPW berdasarkan bidang kerja dan unit asal</p></div><div class="saring"><div class="baris-chip"><button class="chip' + (!bidang ? ' aktif' : '') + '" data-aksi="bidang" data-b="">Semua</button>' + d.bidang.map(function (b) { return '<button class="chip' + (bidang === b ? ' aktif' : '') + '" data-aksi="bidang" data-b="' + esc(b) + '">' + esc(b) + '</button>'; }).join('') + '</div></div>' +
        tabel([{ l: 'Nama & NIP', r: function (x) { return '<div class="sel-nama">' + avatar(x.nama, { foto: x.foto_id, kelas: 'k' }) + '<div><b>' + esc(x.nama) + '</b><small>' + (x.nip ? 'NIP. ' + esc(x.nip) : '') + '</small></div></div>'; } }, { l: 'Jabatan', r: function (x) { return '<b style="font-weight:600">' + esc(x.jabatan) + '</b>'; } }, { l: 'Bidang', r: function (x) { return x.bidang ? lencana(x.bidang, 'info') : '—'; } },
          { l: 'Wilayah/Unit Asal', k: 'daerah' }, { l: 'Masa Bakti', r: function (x) { return esc((x.mulai || '') + '–' + (x.selesai || '')); } }, { l: 'Status', r: function () { return lencanaStatus('Aktif'); } },
          { l: '', kelas: 'kanan', r: function (x) { return d.boleh_ubah ? '<button class="btn-ikon" data-aksi="ubah-pgr" data-id="' + x.id + '" aria-label="Ubah">' + ikon('pencil') + '</button><button class="btn-ikon" data-aksi="hapus-pgr" data-id="' + x.id + '" aria-label="Hapus">' + ikon('trash-2') + '</button>' : ''; } }], rows, { kosong: kosong('users', 'Belum ada pengurus', '') }) + '</section>';
    });
  }
});
