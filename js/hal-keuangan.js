/* SIM-ORG DPW — halaman keuangan: Buku Kas (catat, hapus, impor Excel, tutup buku), Iuran & Validasi
 * (antrean OCR AI, tagihan, rekap tunggakan, input saldo manual, jenis iuran), Iuran Saya (unggah bukti 4 langkah, kwitansi), Laporan. */
'use strict';
function opsiDaerah(denganDpw) { var b = Sesi.boot || {}, nm = String(((b.branding || {}).NAMA_DPW) || 'DPW').toUpperCase(); return (denganDpw ? [['DPW', nm]] : []).concat((b.daerah || []).map(function (d) { return [d.id, d.nama]; })); }
function namaAkun(id) { var a = ((Sesi.boot || {}).akun_kas || []).filter(function (x) { return x.id === id; })[0]; return a ? a.nama : id; }
function lencanaSumber(s) { return lencana(s === 'iuran' ? 'Iuran' : s === 'impor' ? 'Impor' : 'Manual', s === 'iuran' ? 'ok' : s === 'impor' ? 'info' : 'mute'); }

/* ================= BUKU KAS ================= */
function formKas(awal, selesai) {
  awal = awal || {}; var b = Sesi.boot, jenis = awal.jenis || 'masuk', lampiran = null;
  var opsiKat = function (j) { return b.kategori_kas.filter(function (k) { return k.jenis === j; }).map(function (k) { return [k.id, k.nama]; }); };
  var m = Modal.form({ judul: awal.id ? 'Ubah Transaksi' : 'Catat Transaksi', laci: true, labelSimpan: 'Simpan',
    isi: '<div class="medan"><label>Jenis Transaksi</label><div class="segmen teal" style="display:flex"><button type="button" style="flex:1" data-j="masuk" class="' + (jenis === 'masuk' ? 'aktif' : '') + '">Masuk</button><button type="button" style="flex:1" data-j="keluar" class="' + (jenis === 'keluar' ? 'aktif' : '') + '">Keluar</button></div><input type="hidden" name="jenis" value="' + jenis + '"></div>' +
      medan({ n: 'tanggal', l: 'Tanggal', t: 'date', v: awal.tanggal || hariIni(), wajib: true }) + medan({ n: 'akun_id', l: 'Akun Kas', t: 'select', opsi: b.akun_kas.map(function (a) { return [a.id, a.nama]; }), v: awal.akun_id || (b.akun_kas[0] || {}).id, wajib: true }) +
      medan({ n: 'kategori_id', l: 'Kategori', t: 'select', opsi: opsiKat(jenis), v: awal.kategori_id, wajib: true }) + medan({ n: 'uraian', l: 'Uraian', t: 'textarea', baris: 3, v: awal.uraian, ph: 'Contoh: Setoran iuran anggota atau biaya rapat…', wajib: true }) +
      medan({ n: 'nominal', l: 'Nominal', t: 'uang', v: awal.nominal, wajib: true }) + medan({ n: 'daerah_id', l: 'Daerah', t: 'select', opsi: opsiDaerah(true), v: awal.daerah_id || 'DPW', kosong: false }) +
      '<div class="medan"><label>Lampiran Bukti (Opsional)</label><div class="zona" data-zona>' + ikon('file-up') + '<b>Seret berkas atau klik untuk unggah</b><span>JPG, PNG, atau PDF · Maks. 10 MB</span></div></div>',
    simpan: function (d) { d.id = awal.id; d.lampiran = lampiran; return T('kas.simpan', d).then(function () { toast(awal.id ? 'Transaksi diperbarui' : 'Transaksi dicatat', 'ok'); if (selesai) selesai(); }); } });
  m.el.addEventListener('click', function (e) {
    var j = e.target.closest('[data-j]'); if (j) { jenis = j.getAttribute('data-j'); $$('[data-j]', m.el).forEach(function (x) { x.classList.toggle('aktif', x === j); }); $('[name=jenis]', m.el).value = jenis; $('[name=kategori_id]', m.el).innerHTML = '<option value="">Pilih…</option>' + opsiKat(jenis).map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join(''); }
    if (e.target.closest('[data-zona]')) pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0]).then(function (x) { lampiran = x; $('[data-zona]', m.el).innerHTML = ikon('file-check') + '<b>' + esc(x.nama) + '</b><span>' + Math.round(x.ukuran / 1024) + ' KB · klik untuk mengganti</span>'; }); }).catch(galatKe);
  });
}
AksiCepat['kas-baru'] = function () { formKas({}, function () { if (Router.saat && Router.saat.def.id === 'kas') Router.tampilkan({ diam: true }); }); };

function imporKas(selesai) {
  var b = Sesi.boot, kat = {}, akun = {}, dae = { '': 1, 'dpw': 1 };
  b.kategori_kas.forEach(function (k) { kat[k.id.toLowerCase()] = 1; kat[k.nama.toLowerCase()] = 1; }); b.akun_kas.forEach(function (a) { akun[a.id.toLowerCase()] = 1; akun[a.nama.toLowerCase()] = 1; });
  b.daerah.forEach(function (d) { dae[d.id.toLowerCase()] = 1; dae[d.kode.toLowerCase()] = 1; dae[d.nama.toLowerCase()] = 1; });
  var rows = [], namaFile = '', langkah = 1;
  var m = Modal.buka({ judul: 'Impor Excel Kas', lebar: 'sangat-lebar', tetap: true, isi: '<div id="impIsi"></div>' });
  var cek = function (r) {
    var e = []; if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.tanggal))) e.push('Tanggal tidak valid (YYYY-MM-DD)');
    if (['masuk', 'keluar'].indexOf(String(r.jenis).toLowerCase().trim()) < 0) e.push('Jenis harus masuk/keluar');
    if (!kat[String(r.kategori).toLowerCase().trim()]) e.push('Kategori tidak terdaftar'); if (!(Number(String(r.nominal).replace(/[^\d.-]/g, '')) > 0)) e.push('Nominal harus angka');
    if (!String(r.uraian || '').trim()) e.push('Uraian kosong'); if (r.daerah && !dae[String(r.daerah).toLowerCase().trim()] && !/^dpw/i.test(r.daerah)) e.push('Daerah tidak dikenal');
    if (r.akun && !akun[String(r.akun).toLowerCase().trim()]) e.push('Akun kas tidak dikenal'); return e;
  };
  var stepper = function () { return '<div class="langkah" style="grid-template-columns:repeat(3,1fr)">' + ['Unggah Berkas', 'Periksa Data', 'Selesai'].map(function (s, i) { return '<span class="' + (i + 1 === langkah ? 'aktif' : i + 1 < langkah ? 'lewat' : '') + '">' + (i + 1 < langkah ? '✓ ' : (i + 1) + '. ') + s + '</span>'; }).join('') + '</div>'; };
  var gambar = function (hasil) {
    var el = $('#impIsi', m.el);
    if (langkah === 1) el.innerHTML = stepper() + '<div style="display:grid;gap:14px"><div class="kotak-info">' + ikon('info') + '<span>Gunakan template agar kolom sesuai: <b>tanggal, jenis, kategori, uraian, nominal, daerah, akun</b>. Tanggal format YYYY-MM-DD, jenis masuk/keluar, kategori sesuai daftar kategori kas.</span></div><button class="btn btn-garis" data-x="template" style="justify-self:start">' + ikon('download') + 'Unduh Template .xlsx</button><div class="zona" data-x="pilih" style="padding:36px">' + ikon('file-spreadsheet') + '<b>Pilih berkas .xlsx atau .csv</b><span>Data dibaca di browser Anda, lalu diperiksa sebelum dikirim</span></div></div>';
    else if (langkah === 2) {
      var buruk = rows.filter(function (r) { return r._e.length; }).length, lewat = $('#lewati', m.el) ? $('#lewati', m.el).checked : true;
      el.innerHTML = stepper() + '<div class="baris-chip" style="margin-bottom:12px">' + lencana(rows.length + ' baris', 'mute') + lencana(rows.length - buruk + ' valid', 'ok') + (buruk ? lencana(buruk + ' bermasalah', 'bad') : '') + '<span style="margin-left:auto;font-size:12.5px;color:var(--redup)">' + esc(namaFile) + '</span></div>' +
        '<div class="kartu" style="max-height:46vh;overflow:auto"><table class="tbl"><thead><tr><th>Baris</th><th>Tanggal</th><th>Jenis</th><th>Kategori</th><th>Uraian</th><th class="kanan">Nominal</th><th>Daerah</th><th>Masalah</th></tr></thead><tbody>' +
        rows.slice(0, 600).map(function (r) { return '<tr style="' + (r._e.length ? 'background:#FEF2F2' : '') + '"><td>' + r._baris + '</td><td>' + esc(r.tanggal) + '</td><td>' + esc(r.jenis) + '</td><td>' + esc(r.kategori) + '</td><td>' + esc(r.uraian) + '</td><td class="uang">' + esc(angka(String(r.nominal).replace(/[^\d]/g, ''))) + '</td><td>' + esc(r.daerah || 'DPW') + '</td><td class="galat">' + esc(r._e.join('; ')) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div style="display:flex;gap:10px;align-items:center;margin-top:14px;flex-wrap:wrap"><label class="cek"><input type="checkbox" id="lewati"' + (lewat ? ' checked' : '') + '> Lewati baris bermasalah</label><div id="progImp" style="flex:1;min-width:160px"></div><button class="btn btn-abu" data-x="ulang">Pilih berkas lain</button><button class="btn btn-primer" data-x="kirim">' + ikon('upload') + 'Impor ' + (rows.length - buruk) + ' Baris</button></div>';
    } else el.innerHTML = stepper() + '<div class="kosong"><div class="lingkar" style="background:var(--ok-bg)">' + ikon('circle-check') + '</div><b>Impor selesai</b><p>' + hasil.berhasil + ' transaksi masuk · ' + hasil.lewati + ' dilewati (ganda) · ' + hasil.gagal.length + ' ditolak server.</p>' +
      (hasil.gagal.length ? '<div class="kartu" style="text-align:left;max-height:180px;overflow:auto;padding:10px 14px;margin:0 auto 14px;max-width:520px">' + hasil.gagal.map(function (g) { return '<div style="font-size:12.5px">Baris ' + g.baris + ': <span class="galat">' + esc(g.alasan) + '</span></div>'; }).join('') + '</div>' : '') + '<button class="btn btn-primer" data-tutup>Selesai</button></div>';
  };
  m.el.addEventListener('click', function (e) {
    var x = e.target.closest('[data-x]'); if (!x) return; var k = x.getAttribute('data-x');
    if (k === 'template') eksporExcel('template-impor-kas.xlsx', [{ nama: 'Kas', rows: [{ tanggal: hariIni(), jenis: 'masuk', kategori: 'Donasi & Hibah', uraian: 'Contoh donasi kegiatan', nominal: 500000, daerah: 'DPW', akun: b.akun_kas[0].nama }, { tanggal: hariIni(), jenis: 'keluar', kategori: 'Kegiatan & Rapat', uraian: 'Contoh konsumsi rapat', nominal: 250000, daerah: (b.daerah[0] || {}).nama || '', akun: b.akun_kas[0].nama }] }, { nama: 'Daftar Kategori', rows: b.kategori_kas.map(function (k) { return { kategori: k.nama, jenis: k.jenis }; }) }]).catch(galatKe);
    if (k === 'pilih' || k === 'ulang') pilihBerkas({ accept: '.xlsx,.xls,.csv' }).then(function (f) { if (!f[0]) return; namaFile = f[0].name; return bacaExcel(f[0]).then(function (r) { rows = r.map(function (x) { x._e = cek(x); return x; }); if (!rows.length) throw new ApiError('VALIDATION', 'Berkas kosong.'); langkah = 2; gambar(); }); }).catch(galatKe);
    if (k === 'kirim') {
      var lewat = $('#lewati', m.el).checked, kirim = rows.filter(function (r) { return !r._e.length; });
      if (!lewat && kirim.length < rows.length) { toast('Perbaiki baris bermasalah atau centang "Lewati baris bermasalah".', 'peringatan'); return; }
      if (!kirim.length) { toast('Tidak ada baris valid.', 'peringatan'); return; }
      x.disabled = true; x.classList.add('muat'); var total = { berhasil: 0, lewati: 0, gagal: [] }, i = 0;
      var berikut = function () {
        if (i >= kirim.length) { langkah = 3; gambar(total); if (selesai) selesai(); return; }
        var paket = kirim.slice(i, i + 500).map(function (r) { return { _baris: r._baris, tanggal: r.tanggal, jenis: String(r.jenis).toLowerCase().trim(), kategori: r.kategori, uraian: r.uraian, nominal: Number(String(r.nominal).replace(/[^\d.-]/g, '')), daerah: r.daerah, akun: r.akun }; });
        $('#progImp', m.el).innerHTML = '<div class="progres"><i style="width:' + Math.round(i / kirim.length * 100) + '%"></i></div>';
        T('kas.impor', { rows: paket, nama_file: namaFile }).then(function (h) { total.berhasil += h.berhasil; total.lewati += h.lewati; total.gagal = total.gagal.concat(h.gagal); i += 500; berikut(); }, function (er) { x.disabled = false; x.classList.remove('muat'); galatKe(er); });
      }; berikut();
    }
  });
  gambar();
}

function periodeKas() {
  var m = Modal.buka({ judul: 'Rekonsiliasi & Tutup Buku', lebar: 'lebar', isi: '<div id="perIsi">' + skeleton('tabel').replace(/<div style="margin-bottom:20px">.*?<\/div><\/div>/, '') + '</div>' });
  var gambar = function () {
    Q('kas.periode', {}, { paksa: true }).then(function (rows) {
      var ini = periodeIni(), sa = Sesi.boot.me.role === 'SUPERADMIN';
      $('#perIsi', m.el).innerHTML = '<form class="form" id="fPer" style="margin-bottom:16px"><div class="grid g3">' + medan({ n: 'periode', l: 'Periode', t: 'month', v: ini, wajib: true }) + medan({ n: 'saldo_bank', l: 'Saldo rekening bank aktual', t: 'uang', bantu: 'Dari mutasi/rekening koran akhir bulan' }) + medan({ n: 'catatan', l: 'Catatan' }) + '</div><div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn btn-garis" type="button" data-p="rekon">Simpan Rekonsiliasi</button><button class="btn btn-primer" type="button" data-p="tutup">' + ikon('lock') + 'Tutup Buku Periode Ini</button></div></form>' +
        tabel([{ l: 'Periode', r: function (r) { return '<b>' + esc(r.label) + '</b>'; } }, { l: 'Masuk', kelas: 'uang masuk', r: function (r) { return rp(r.masuk); } }, { l: 'Keluar', kelas: 'uang keluar', r: function (r) { return rp(r.keluar); } }, { l: 'Saldo sistem', kelas: 'uang', r: function (r) { return rp(r.saldo); } },
          { l: 'Saldo bank', kelas: 'uang', r: function (r) { return r.saldo_bank == null ? '—' : rp(r.saldo_bank); } }, { l: 'Selisih', kelas: 'uang', r: function (r) { return r.selisih == null ? '—' : '<span style="color:' + (r.selisih ? 'var(--bahaya)' : 'var(--teal)') + '">' + rp(r.selisih) + '</span>'; } },
          { l: 'Status', r: function (r) { return lencanaStatus(r.status) + (r.status === 'Ditutup' && sa ? ' <button class="tautan" data-buka="' + r.id + '">Buka</button>' : ''); } }], rows, { kosong: kosong('calendar', 'Belum ada transaksi', '') });
    }).catch(galatKe);
  };
  m.el.addEventListener('click', function (e) {
    var p = e.target.closest('[data-p]'), bk = e.target.closest('[data-buka]');
    if (bk) return T('kas.periode.simpan', { periode: bk.getAttribute('data-buka'), tutup: false }).then(function () { toast('Periode dibuka kembali', 'ok'); gambar(); }, galatKe);
    if (!p) return; var d = ambilForm($('#fPer', m.el)), tutup = p.getAttribute('data-p') === 'tutup';
    var jalan = function () { p.classList.add('muat'); T('kas.periode.simpan', { periode: d.periode, saldo_bank: d.saldo_bank || '', catatan: d.catatan, tutup: tutup }).then(function (r) { p.classList.remove('muat'); toast(tutup ? 'Periode ' + labelPeriode(d.periode) + ' ditutup' : 'Rekonsiliasi disimpan · selisih ' + rp(r.selisih || 0), 'ok'); gambar(); Router.segarkanDiam(true); }, function (er) { p.classList.remove('muat'); galatKe(er); }); };
    if (tutup) konfirmasi({ judul: 'Tutup buku ' + labelPeriode(d.periode) + '?', pesan: 'Transaksi pada periode ini tidak bisa diubah atau dihapus lagi, kecuali dibuka kembali oleh Superadmin.', label: 'Tutup Buku' }).then(function (ya) { if (ya) jalan(); }); else jalan();
  });
  gambar();
}

Router.daftar('kas', {
  judul: 'Buku Kas', izin: ['kas', 'l'], kerangka: 'tabel',
  muat: function (q) { var awal = periodeIni(); return [['kas.list', { dari: q.dari || awal + '-01', sampai: q.sampai || '', jenis: q.jenis || '', akun: q.akun || '', kategori: q.kategori || '', q: q.q || '', terhapus: q.terhapus === '1', hal: Number(q.hal) || 1, daerah: Sesi.wilayah }]]; },
  render: function (ctx) {
    var q = ctx.q, p = this.muat(q)[0][1], segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('catat', function () { formKas({}, segar); });
    ctx.aksi('impor', function () { imporKas(segar); });
    ctx.aksi('periode', function () { periodeKas(); });
    ctx.aksi('jenis', function (b) { ctx.ganti({ jenis: b.getAttribute('data-j'), hal: '' }); });
    ctx.aksi('hal', function (b) { ctx.ganti({ hal: b.getAttribute('data-hal') }); });
    ctx.on('change', '[data-f]', function (x) { var o = {}; o[x.getAttribute('data-f')] = x.type === 'checkbox' ? (x.checked ? '1' : '') : x.value; o.hal = ''; ctx.ganti(o); });
    ctx.on('keydown', '#cariKas', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim(), hal: '' }); });
    ctx.aksi('menu', function (b, e) {
      e.stopPropagation(); var id = b.getAttribute('data-id'), r = ctx.st.peta[id];
      var html = r.dihapus ? (Sesi.boot.me.role === 'SUPERADMIN' ? '<button data-pilih="pulihkan">' + ikon('rotate-ccw') + 'Pulihkan</button>' : '<div class="notif"><small>Dihapus: ' + esc(r.alasan_hapus || '-') + '</small></div>')
        : (r.sumber === 'iuran' ? '<div class="notif"><small>Transaksi otomatis dari validasi iuran (' + esc(r.ref_id || '') + ')</small></div>' : (Sesi.boleh('kas', 'u') ? '<button data-pilih="ubah">' + ikon('pencil') + 'Ubah</button>' : '') + (Sesi.boleh('kas', 'h') ? '<button data-pilih="hapus" style="color:var(--bahaya)">' + ikon('trash-2') + 'Hapus</button>' : ''));
      Menu.buka(b, html, { kanan: true, lebar: 180, pilih: function (k) {
        if (k === 'ubah') formKas(r, segar);
        if (k === 'pulihkan') T('kas.pulihkan', { id: id }).then(function () { toast('Transaksi dipulihkan', 'ok'); segar(); }, galatKe);
        if (k === 'hapus') konfirmasi({ judul: 'Hapus Transaksi', pesanHtml: 'Hapus <b>' + esc(r.uraian) + '</b> sebesar <b>' + rp(r.nominal) + '</b>?', alasan: 'Alasan penghapusan', ph: 'Contoh: transaksi tercatat ganda', catatan: 'Data tidak dihapus permanen dan tercatat di log audit.', label: 'Hapus', bahaya: true })
          .then(function (alasan) { if (alasan) T('kas.hapus', { id: id, alasan: alasan }).then(function () { toast('Transaksi dihapus', 'ok'); segar(); }, galatKe); });
      } });
    });
    ctx.aksi('ekspor', function (b) { b.classList.add('muat'); Q('kas.list', Object.assign({}, p, { per: 5000, hal: 1 }), { ttl: 0 }).then(function (d) { b.classList.remove('muat'); return eksporExcel('buku-kas-' + (p.dari || '') + '.xlsx', [{ nama: 'Buku Kas', rows: d.rows.map(function (r) { return { Tanggal: r.tanggal, Jenis: r.jenis, Akun: r.akun, Kategori: r.kategori, Uraian: r.uraian, Daerah: r.daerah, Sumber: r.sumber, Masuk: r.jenis === 'masuk' ? r.nominal : '', Keluar: r.jenis === 'keluar' ? r.nominal : '', Saldo: r.saldo, Status: r.dihapus ? 'Dihapus: ' + r.alasan_hapus : '' }; }) }]); }).catch(function (er) { b.classList.remove('muat'); galatKe(er); }); });
    return Q('kas.list', p).then(function (d) {
      if (ctx.basi()) return;
      ctx.st.peta = {}; d.rows.forEach(function (r) { ctx.st.peta[r.id] = r; });
      var tutup = (d.ditutup || []).sort().slice(-1)[0], b = Sesi.boot;
      var kpi = d.ringkas.akun.map(function (a, i) { return '<div class="kpi"><span class="lbl">Saldo ' + esc(a.nama) + '</span><b>' + rp(a.saldo) + '</b><small>Posisi kas aktif per hari ini</small><span class="ikon" style="' + (i ? 'background:#E0EDEC;color:var(--teal)' : '') + '">' + ikon('wallet') + '</span></div>'; }).join('') +
        '<div class="kpi"><span class="lbl">Pemasukan periode</span><b style="color:#15803D">' + rp(d.ringkas.masuk) + '</b><small>Sesuai filter tanggal</small><span class="ikon" style="background:#DCFCE7;color:#15803D">' + ikon('trending-up') + '</span></div>' +
        '<div class="kpi"><span class="lbl">Pengeluaran periode</span><b style="color:#C2410C">' + rp(d.ringkas.keluar) + '</b><small>Sesuai filter tanggal</small><span class="ikon" style="background:#FFEDD5;color:#C2410C">' + ikon('trending-down') + '</span></div>';
      var kol = [{ l: 'Tanggal', r: function (r) { return '<span style="white-space:nowrap">' + tgl(r.tanggal) + '</span>'; } },
        { l: 'Uraian', r: function (r) { return '<div style="min-width:200px"><b style="font-weight:600">' + esc(r.uraian) + '</b><div style="margin-top:3px">' + lencana(r.kategori, 'mute') + (r.dihapus ? ' ' + lencana('Dihapus', 'bad') : '') + '</div></div>'; } },
        { l: 'Daerah', r: function (r) { return '<span style="font-size:12.5px">' + esc(r.daerah) + '</span>'; } }, { l: 'Sumber', r: function (r) { return lencanaSumber(r.sumber); } },
        { l: 'Masuk', kelas: 'uang masuk', r: function (r) { return r.jenis === 'masuk' ? rp(r.nominal) : ''; } }, { l: 'Keluar', kelas: 'uang keluar', r: function (r) { return r.jenis === 'keluar' ? rp(r.nominal) : ''; } },
        { l: 'Saldo', kelas: 'uang', r: function (r) { return r.dihapus ? '—' : rp(r.saldo); } }, { l: '', kelas: 'kanan', r: function (r) { return '<button class="btn-ikon" data-aksi="menu" data-id="' + r.id + '" aria-label="Aksi">' + ikon('ellipsis-vertical') + '</button>'; } }];
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Buku Kas</h1><p>Catatan transaksi kas masuk dan keluar ' + esc(b.branding.NAMA_DPW || 'DPW') + ' ' + esc(b.branding.NAMA_ORG || '') + '</p></div><div class="aksi">' +
        (Sesi.boleh('kas', 'b') ? '<button class="btn btn-garis" data-aksi="impor">' + ikon('file-up') + 'Impor Excel</button>' : '') + '<button class="btn btn-garis" data-aksi="ekspor">' + ikon('download') + 'Ekspor</button>' + (Sesi.boleh('kas', 'u') ? '<button class="btn btn-garis" data-aksi="periode">' + ikon('lock') + 'Tutup Buku</button>' : '') + (Sesi.boleh('kas', 'b') ? '<button class="btn btn-primer" data-aksi="catat">' + ikon('plus') + 'Catat Transaksi</button>' : '') + '</div></div>' +
        (tutup ? '<div class="kotak-warn" style="margin-bottom:16px">' + ikon('lock') + '<span>Periode <b>' + labelPeriode(tutup) + '</b> sudah tutup buku. Transaksi pada periode tertutup tidak bisa diubah.</span></div>' : '') +
        '<div class="grid g4 tetap2" style="margin-bottom:16px">' + kpi + '</div>' +
        '<section class="kartu"><div class="saring"><input class="inp kecil" type="date" data-f="dari" value="' + esc(p.dari) + '" style="width:150px" aria-label="Dari tanggal"><span style="color:var(--redup)">–</span><input class="inp kecil" type="date" data-f="sampai" value="' + esc(p.sampai) + '" style="width:150px" aria-label="Sampai tanggal">' +
        '<div class="segmen">' + [['', 'Semua'], ['masuk', 'Masuk'], ['keluar', 'Keluar']].map(function (j) { return '<button data-aksi="jenis" data-j="' + j[0] + '" class="' + (p.jenis === j[0] ? 'aktif' : '') + '">' + j[1] + '</button>'; }).join('') + '</div>' +
        '<select class="inp kecil" data-f="akun" style="width:auto"><option value="">Semua akun</option>' + b.akun_kas.map(function (a) { return '<option value="' + a.id + '"' + (p.akun === a.id ? ' selected' : '') + '>' + esc(a.nama) + '</option>'; }).join('') + '</select>' +
        '<select class="inp kecil" data-f="kategori" style="width:auto"><option value="">Semua kategori</option>' + b.kategori_kas.map(function (k) { return '<option value="' + k.id + '"' + (p.kategori === k.id ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select>' +
        '<label class="cari">' + ikon('search') + '<input id="cariKas" placeholder="Cari uraian…" value="' + esc(p.q) + '"></label><label class="cek" style="margin-left:auto"><span class="sakelar"><input type="checkbox" data-f="terhapus"' + (p.terhapus ? ' checked' : '') + '><span></span></span>Tampilkan terhapus</label></div>' +
        tabel(kol, d.rows, { kelasBaris: function (r) { return r.dihapus ? 'terhapus' : ''; }, kosong: kosong('wallet', 'Belum ada transaksi pada periode ini', 'Catat transaksi baru atau ubah rentang tanggal.', Sesi.boleh('kas', 'b') ? '<button class="btn btn-primer" data-aksi="catat">' + ikon('plus') + 'Catat Transaksi</button>' : '') }) + paginasi(d, 'transaksi') + '</section>';
    });
  }
});

/* ================= IURAN & VALIDASI (pengurus) ================= */
function opsiPeriode(maju, mundur) { var a = [], p = periodeIni(); for (var i = maju; i >= -mundur; i--) a.push(tambahBulan(p, i)); return a; }
function formTerbit(selesai) {
  var b = Sesi.boot, jenis = b.jenis_iuran, sasaran = 'semua', pilihPer = {}, pilihD = {}, pilihU = {};
  pilihPer[periodeIni()] = 1;
  var m = Modal.form({ judul: 'Terbitkan Tagihan', lebar: 'lebar', labelSimpan: 'Terbitkan', ikonSimpan: 'send',
    isi: medan({ n: 'jenis_id', l: 'Jenis iuran', t: 'select', opsi: jenis.map(function (j) { return [j.id, j.nama + ' · ' + rp(j.nominal) + ' (' + j.tipe + ')']; }), v: (jenis[0] || {}).id, wajib: true }) +
      '<div class="medan" data-blok="bulanan"><label>Periode (centang beberapa bulan sekaligus — tiap bulan jadi tagihan terpisah)</label><div class="baris-chip" id="chipPer">' + opsiPeriode(3, 2).reverse().map(function (x) { return '<button type="button" class="chip' + (pilihPer[x] ? ' aktif' : '') + '" data-per="' + x + '">' + labelPeriode(x) + '</button>'; }).join('') + '</div></div>' +
      '<div class="grid g2" data-blok="sekali" hidden>' + medan({ n: 'kode', l: 'Kode tagihan', ph: 'Contoh: INS-RAKERWIL-2026', bantu: 'Kode unik agar tidak terbit ganda' }) + medan({ n: 'nama', l: 'Nama tagihan', ph: 'Contoh: Iuran Insidentil Rakerwil' }) + '</div>' +
      '<div class="medan"><label>Sasaran</label><div class="segmen" style="display:flex">' + [['semua', 'Semua anggota aktif'], ['daerah', 'Per daerah'], ['pilih', 'Pilih anggota']].map(function (s) { return '<button type="button" style="flex:1" data-sas="' + s[0] + '" class="' + (s[0] === sasaran ? 'aktif' : '') + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<div class="baris-chip" id="chipD" hidden style="margin-top:8px">' + b.daerah.map(function (d) { return '<button type="button" class="chip" data-d="' + d.id + '">' + esc(d.nama) + '</button>'; }).join('') + '</div><div id="pilihAng" hidden style="margin-top:8px"><label class="cari" style="max-width:none">' + ikon('search') + '<input id="cariAng" placeholder="Cari nama atau NIA…"></label><div id="hasilAng" style="display:grid;gap:4px;max-height:150px;overflow:auto;margin-top:6px"></div><div class="baris-chip" id="chipU" style="margin-top:6px"></div></div></div>' +
      '<div class="grid g2">' + medan({ n: 'nominal', l: 'Nominal per tagihan', t: 'uang', v: (jenis[0] || {}).nominal }) + medan({ n: 'jatuh_tempo', l: 'Jatuh tempo (opsional)', t: 'date', bantu: 'Kosongkan: tanggal ' + 10 + ' bulan tagihan' }) + '</div>' +
      '<div class="kartu" id="ringkasTerbit" style="background:var(--permukaan);padding:12px 14px;font-size:13.5px">Klik <b>Hitung</b> untuk melihat jumlah tagihan yang akan dibuat. <button type="button" class="btn btn-garis kecil" data-hitung style="margin-left:8px">Hitung</button></div>',
    simpan: function (d) { var p = payload(d); if (p.periode && !p.periode.length) throw new ApiError('VALIDATION', 'Pilih minimal satu periode.'); return T('iuran.terbit', p).then(function (r) { toast(r.dibuat + ' tagihan diterbitkan (' + rp(r.total) + ')' + (r.dilewati ? ' · ' + r.dilewati + ' sudah ada dilewati' : ''), 'ok'); if (selesai) selesai(); }); } });
  var jSaat = function () { var id = $('[name=jenis_id]', m.el).value; return jenis.filter(function (j) { return j.id === id; })[0] || {}; };
  var payload = function (d) { var j = jSaat(); return { jenis_id: d.jenis_id, periode: j.tipe === 'Bulanan' ? Object.keys(pilihPer).sort() : undefined, kode: d.kode, nama: d.nama, sasaran: sasaran, daerah_ids: Object.keys(pilihD), user_ids: Object.keys(pilihU), nominal: d.nominal, jatuh_tempo: d.jatuh_tempo }; };
  var blok = function () { var j = jSaat(); $('[data-blok=bulanan]', m.el).hidden = j.tipe !== 'Bulanan'; $('[data-blok=sekali]', m.el).hidden = j.tipe === 'Bulanan'; $('[name=nominal]', m.el).value = angka(j.nominal); };
  $('[name=jenis_id]', m.el).addEventListener('change', blok); blok();
  var cari = debounce(function (q) { Q('anggota.cari', { q: q, n: 10 }, { ttl: 60000 }).then(function (rows) { $('#hasilAng', m.el).innerHTML = rows.map(function (r) { return '<button type="button" class="pesan" style="padding:7px 10px" data-u="' + r.id + '" data-nama="' + esc(r.nama) + '"><b style="font-size:13px">' + esc(r.nama) + '</b> <small style="color:var(--redup)">' + esc(r.nia + ' · ' + r.daerah) + '</small></button>'; }).join(''); }).catch(function () { }); }, 250);
  $('#cariAng', m.el).addEventListener('input', function () { cari(this.value.trim()); });
  m.el.addEventListener('click', function (e) {
    var t = e.target.closest('[data-per]'); if (t) { var k = t.getAttribute('data-per'); if (pilihPer[k]) delete pilihPer[k]; else pilihPer[k] = 1; t.classList.toggle('aktif'); }
    var s = e.target.closest('[data-sas]'); if (s) { sasaran = s.getAttribute('data-sas'); $$('[data-sas]', m.el).forEach(function (x) { x.classList.toggle('aktif', x === s); }); $('#chipD', m.el).hidden = sasaran !== 'daerah'; $('#pilihAng', m.el).hidden = sasaran !== 'pilih'; if (sasaran === 'pilih') cari(''); }
    var dd = e.target.closest('[data-d]'); if (dd) { var id = dd.getAttribute('data-d'); if (pilihD[id]) delete pilihD[id]; else pilihD[id] = 1; dd.classList.toggle('aktif'); }
    var u = e.target.closest('[data-u]'); if (u) { pilihU[u.getAttribute('data-u')] = u.getAttribute('data-nama'); $('#chipU', m.el).innerHTML = Object.keys(pilihU).map(function (k) { return '<span class="chip aktif">' + esc(pilihU[k]) + '</span>'; }).join(''); }
    if (e.target.closest('[data-hitung]')) { var p = payload(ambilForm($('form', m.el))); p.dry = true; var box = $('#ringkasTerbit', m.el); box.innerHTML = 'Menghitung…'; T('iuran.terbit', p, { tanpaSegar: true }).then(function (r) { box.innerHTML = '<b>' + angka(r.akan_dibuat) + ' tagihan</b> akan dibuat untuk ' + angka(r.anggota) + ' anggota · total <b>' + rp(r.total) + '</b>' + (r.dilewati ? ' · ' + r.dilewati + ' sudah ada (dilewati)' : '') + ' <button type="button" class="btn btn-garis kecil" data-hitung style="margin-left:8px">Hitung ulang</button>'; }, function (er) { box.innerHTML = '<span class="galat">' + esc(er.message) + '</span> <button type="button" class="btn btn-garis kecil" data-hitung>Hitung</button>'; }); }
  });
}
AksiCepat['tagihan-baru'] = function () { formTerbit(function () { if (Router.saat && Router.saat.def.id === 'iuran') Router.tampilkan({ diam: true }); }); };

function ikonCek(st) { return st === 'ok' ? '<span class="status-ok">' + ikon('circle-check') + '</span>' : st === 'bad' ? '<span class="status-bad">' + ikon('circle-x') + '</span>' : '<span class="status-warn">' + ikon('triangle-alert') + '</span>'; }
function tabelCek(cek) { return '<table class="tbl"><thead><tr><th>Data</th><th>Terbaca AI</th><th>Seharusnya</th><th class="tengah">Status</th></tr></thead><tbody>' + cek.map(function (c) { return '<tr' + (c.status === 'warn' ? ' style="background:#FFFBEB"' : c.status === 'bad' ? ' style="background:#FEF2F2"' : '') + '><td><b style="font-weight:600">' + esc(c.label) + '</b>' + (c.catatan ? '<small style="display:block;color:' + (c.status === 'bad' ? 'var(--bahaya)' : '#92400E') + ';font-size:11.5px">' + esc(c.catatan) + '</small>' : '') + '</td><td>' + esc(c.terbaca) + '</td><td style="color:var(--teks-2)">' + esc(c.seharusnya) + '</td><td class="tengah">' + ikonCek(c.status) + '</td></tr>'; }).join('') + '</tbody></table>'; }

var TAB_IURAN = [['antrean', 'Antrean Validasi'], ['tagihan', 'Tagihan'], ['rekap', 'Rekap Tunggakan'], ['saldo', 'Input Saldo'], ['atur', 'Jenis Iuran']];
/* Tab yang tampil sesuai izin: Input Saldo menulis ke Buku Kas, jadi perlu izin tambah kas. */
function tabIuranBoleh(t) { return t === 'atur' ? Sesi.boleh('iuran', 'u') : t === 'saldo' ? Sesi.boleh('kas', 'b') : true; }
Router.daftar('iuran', {
  judul: 'Iuran & Validasi', izin: ['iuran', 'l'], kerangka: 'tabel',
  muat: function (q) {
    var tab = q.tab || 'antrean', dz = Sesi.wilayah;
    if (tab === 'tagihan') return [['iuran.tagihan', { periode: q.periode || periodeIni(), status: q.status || '', jenis: q.jenis || '', q: q.q || '', hal: Number(q.hal) || 1, daerah: dz }]];
    if (tab === 'rekap') return [['iuran.rekap', { periode: q.periode || periodeIni(), daerah: dz }]];
    if (tab === 'atur') return [['iuran.jenis', {}]];
    if (tab === 'saldo') return [['iuran.saldo.info', { daerah: dz }]];
    return [['iuran.antrean', { status: q.status || 'Menunggu', hasil: q.hasil || '', q: q.q || '', daerah: dz }]];
  },
  render: function (ctx) {
    var q = ctx.q, tab = q.tab || 'antrean', muat = this.muat(q), segar = function () { Router.tampilkan({ diam: true }); };
    ctx.aksi('tab', function (b) { ctx.ganti({ tab: b.getAttribute('data-tab'), id: '', hasil: '', status: '', q: '', hal: '' }); });
    ctx.aksi('terbit', function () { formTerbit(segar); });
    ctx.aksi('hal', function (b) { ctx.ganti({ hal: b.getAttribute('data-hal') }); });
    ctx.on('change', '[data-f]', function (x) { var o = { hal: '' }; o[x.getAttribute('data-f')] = x.value; ctx.ganti(o); });
    ctx.on('keydown', '#cariIur', function (x, e) { if (e.key === 'Enter') ctx.ganti({ q: x.value.trim(), hal: '' }); });
    var kepala = function (aksi) { return '<div class="kepala"><div><h1>Iuran & Validasi</h1><p>Kelola tagihan iuran anggota, validasi bukti transfer, dan pantau tunggakan daerah.</p></div><div class="aksi">' + (aksi || '') + (Sesi.boleh('iuran', 'b') ? '<button class="btn btn-primer" data-aksi="terbit">' + ikon('plus') + 'Terbitkan Tagihan</button>' : '') + '</div></div>' +
      '<div class="tab-garis">' + TAB_IURAN.filter(function (t) { return tabIuranBoleh(t[0]); }).map(function (t) { var n = t[0] === 'antrean' ? (Sesi.boot.badge || {}).validasi : 0; return '<button data-aksi="tab" data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'aktif' : '') + '">' + t[1] + (n ? ' (' + n + ')' : '') + '</button>'; }).join('') + '</div>'; };

    if (tab === 'antrean') {
      ctx.aksi('hasil', function (b) { ctx.ganti({ hasil: b.getAttribute('data-h'), id: '' }); });
      ctx.aksi('pilih', function (b) { ctx.ganti({ id: b.getAttribute('data-id') }); });
      ctx.aksi('setujui-cocok', function (b) { konfirmasi({ judul: 'Setujui semua yang Cocok?', pesan: 'Semua bukti berstatus Cocok di antrean (sesuai filter wilayah) akan disetujui dan kwitansinya terbit.', label: 'Setujui Semua' }).then(function (ya) { if (!ya) return; b.classList.add('muat'); T('iuran.setujuiCocok', { daerah: Sesi.wilayah }).then(function (r) { toast(r.disetujui + ' bukti disetujui · ' + rp(r.total), 'ok'); Shell.badge({ validasi: Math.max(0, ((Sesi.boot.badge || {}).validasi || 0) - r.disetujui) }); segar(); }, function (er) { b.classList.remove('muat'); galatKe(er); }); }); });
      ctx.aksi('zoom', function (b) { var img = $('#gbBukti', ctx.el); if (!img) return; ctx.st.z = Math.max(0.5, Math.min(3, (ctx.st.z || 1) + Number(b.getAttribute('data-z')))); ctx.st.rot = (ctx.st.rot || 0) + Number(b.getAttribute('data-r') || 0); img.style.transform = 'scale(' + ctx.st.z + ') rotate(' + ctx.st.rot + 'deg)'; });
      ctx.aksi('koreksi', function (b) {
        var id = b.getAttribute('data-id'), o = ctx.st.detail.ocr || {};
        Modal.form({ judul: 'Koreksi hasil baca', isi: '<p class="bantu">Perbaiki nilai yang salah dibaca AI. Koreksi tercatat di log audit, lalu bukti langsung disetujui.</p>' + medan({ n: 'nominal', l: 'Nominal', t: 'uang', v: o.nominal || '' }) + medan({ n: 'tanggal', l: 'Tanggal transfer', t: 'date', v: o.tanggal || '' }) + medan({ n: 'ref', l: 'No. referensi', v: o.no_referensi || '' }),
          labelSimpan: 'Simpan & Setujui', simpan: function (d) { return T('iuran.validasi', { id: id, aksi: 'setujui', koreksi: d }).then(function (r) { toast('Disetujui · ' + r.no_kwitansi, 'ok'); ctx.ganti({ id: '' }); }); } });
      });
      var sesudahValidasi = function () { return Halaman.iuran.muat(ctx.q).concat(ctx.st.berikut ? [['iuran.bukti', { id: ctx.st.berikut }]] : []); };
      ctx.aksi('setujui', function (b) { b.classList.add('muat'); T('iuran.validasi', { id: b.getAttribute('data-id'), aksi: 'setujui' }, { sesudah: sesudahValidasi() }).then(function (r) { toast('Bukti disetujui · kwitansi ' + r.no_kwitansi, 'ok'); Shell.badge({ validasi: Math.max(0, ((Sesi.boot.badge || {}).validasi || 1) - 1) }); ctx.ganti({ id: ctx.st.berikut || '' }); }, function (er) { b.classList.remove('muat'); galatKe(er); }); });
      ctx.aksi('tolak', function (b) { konfirmasi({ judul: 'Tolak bukti pembayaran', pesan: 'Anggota akan menerima alasan penolakan dan dapat mengunggah ulang.', alasan: 'Alasan penolakan', ph: 'Contoh: nominal transfer kurang Rp 25.000', label: 'Tolak', bahaya: true }).then(function (alasan) { if (!alasan) return; T('iuran.validasi', { id: b.getAttribute('data-id'), aksi: 'tolak', alasan: alasan }, { sesudah: sesudahValidasi() }).then(function () { toast('Bukti ditolak, anggota diberi tahu', 'ok'); Shell.badge({ validasi: Math.max(0, ((Sesi.boot.badge || {}).validasi || 1) - 1) }); ctx.ganti({ id: ctx.st.berikut || '' }); }, galatKe); }); });
      ctx.aksi('kwitansi', function (b) { cetakKwitansi(b.getAttribute('data-id')); });
      return Q(muat[0][0], muat[0][1]).then(function (d) {
        if (ctx.basi()) return;
        var rows = d.rows, idx = rows.map(function (r) { return r.id; }).indexOf(q.id), pilih = rows[idx >= 0 ? idx : (window.innerWidth > 1024 ? 0 : -1)];
        ctx.st.berikut = pilih ? (rows[rows.indexOf(pilih) + 1] || {}).id || '' : '';
        var daftar = rows.length ? rows.map(function (r) { return '<button class="bukti-item' + (pilih && r.id === pilih.id ? ' pilih' : '') + '" data-aksi="pilih" data-id="' + r.id + '">' + avatar(r.nama) + '<div class="tengah"><b>' + esc(r.nama) + '</b><small>' + esc(r.daerah + ' · ' + r.nia) + '</small><small>' + waktuLalu(r.diunggah_pada) + (r.jumlah_tagihan > 1 ? ' · ' + r.jumlah_tagihan + ' tagihan' : '') + '</small></div><div class="kanan"><b>' + rp(r.total) + '</b>' + lencanaStatus(r.status === 'Menunggu' ? r.hasil : r.status) + '</div></button>'; }).join('')
          : kosong('inbox', 'Antrean kosong', 'Semua bukti sudah divalidasi.');
        var cocok = d.hitung.Cocok || 0;
        ctx.el.innerHTML = kepala(Sesi.boleh('iuran', 'h') && cocok ? '<button class="btn btn-garis" data-aksi="setujui-cocok">' + ikon('check-check') + 'Setujui Semua yang Cocok (' + cocok + ')</button>' : '') +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;align-items:center"><div class="baris-chip">' + [['', 'Semua'], ['Cocok', 'Cocok'], ['Perlu Cek Ulang', 'Perlu Cek Ulang'], ['Tidak Valid', 'Tidak Valid']].map(function (h) { return '<button class="chip' + ((q.hasil || '') === h[0] ? ' aktif' : '') + '" data-aksi="hasil" data-h="' + h[0] + '">' + h[1] + (h[0] ? ' <span class="n">' + (d.hitung[h[0]] || 0) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
          '<select class="inp kecil" data-f="status" style="width:auto;margin-left:auto">' + ['Menunggu', 'Disetujui', 'Ditolak', 'Semua'].map(function (s) { return '<option' + ((q.status || 'Menunggu') === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><label class="cari" style="background:#fff;max-width:240px">' + ikon('search') + '<input id="cariIur" placeholder="Cari nama atau NIA…" value="' + esc(q.q || '') + '"></label></div>' +
          '<div class="validasi"><section class="kartu" style="max-height:calc(100vh - 230px);overflow:auto"' + (q.id && window.innerWidth <= 1024 ? ' hidden' : '') + '>' + daftar + '</section><div id="detailBukti">' + (pilih ? '<section class="kartu" style="min-height:400px;display:grid;place-items:center">' + kosong('loader', 'Memuat bukti…', '') + '</section>' : '') + '</div></div>';
        if (pilih) ctx.nanti(function () { muatDetailBukti(ctx, pilih.id); });
      });
    }
    if (tab === 'tagihan') {
      ctx.aksi('ekspor', function (b) { b.classList.add('muat'); Q('iuran.tagihan', Object.assign({}, muat[0][1], { per: 5000, hal: 1 }), { ttl: 0 }).then(function (d) { b.classList.remove('muat'); return eksporExcel('tagihan-' + muat[0][1].periode + '.xlsx', [{ nama: 'Tagihan', rows: d.rows.map(function (r) { return { Anggota: r.nama_anggota, NIA: r.nia, Daerah: r.daerah, Tagihan: r.nama, Periode: r.periode_label, Nominal: r.jumlah, 'Jatuh Tempo': r.jatuh_tempo, Status: r.status }; }) }]); }).catch(function (er) { b.classList.remove('muat'); galatKe(er); }); });
      ctx.aksi('menu', function (b, e) {
        e.stopPropagation(); var r = ctx.st.peta[b.getAttribute('data-id')], buka = ['Belum Bayar', 'Terlambat'].indexOf(r.status) >= 0;
        Menu.buka(b, (buka && Sesi.boleh('iuran', 'h') ? '<button data-pilih="tunai">' + ikon('banknote') + 'Catat bayar tunai</button><button data-pilih="batal" style="color:var(--bahaya)">' + ikon('circle-x') + 'Batalkan tagihan</button>' : '') + (r.bukti_id ? '<button data-pilih="bukti">' + ikon('scan-text') + 'Lihat bukti</button>' : '') + (r.status === 'Lunas' && r.bukti_id ? '<button data-pilih="kwitansi">' + ikon('printer') + 'Cetak kwitansi</button>' : '') || '<div class="notif"><small>Tidak ada aksi</small></div>', { kanan: true, pilih: function (k) {
          if (k === 'bukti') Router.ke('iuran', { tab: 'antrean', status: 'Semua', id: r.bukti_id });
          if (k === 'kwitansi') cetakKwitansi(r.bukti_id);
          if (k === 'tunai') konfirmasi({ judul: 'Catat pembayaran tunai', pesanHtml: 'Tandai <b>' + esc(r.nama) + '</b> milik <b>' + esc(r.nama_anggota) + '</b> (' + rp(r.jumlah) + ') lunas dibayar tunai? Kas masuk dan kwitansi dibuat otomatis.', label: 'Catat Lunas' }).then(function (ya) { if (ya) T('iuran.tunai', { user_id: r.user_id, tagihan_ids: [r.id] }).then(function (x) { toast('Lunas · ' + x.no_kwitansi, 'ok'); segar(); }, galatKe); });
          if (k === 'batal') konfirmasi({ judul: 'Batalkan tagihan?', pesanHtml: 'Tagihan <b>' + esc(r.nama) + '</b> untuk <b>' + esc(r.nama_anggota) + '</b> dibatalkan.', alasan: 'Alasan pembatalan', label: 'Batalkan', bahaya: true }).then(function (al) { if (al) T('iuran.batal', { ids: [r.id], alasan: al }).then(function (x) { toast(x.batal ? 'Tagihan dibatalkan' : 'Tagihan tidak bisa dibatalkan', x.batal ? 'ok' : 'peringatan'); segar(); }, galatKe); });
        } });
      });
      return Q(muat[0][0], muat[0][1]).then(function (d) {
        if (ctx.basi()) return; var p = muat[0][1]; ctx.st.peta = {}; d.rows.forEach(function (r) { ctx.st.peta[r.id] = r; });
        ctx.el.innerHTML = kepala('<button class="btn btn-garis" data-aksi="ekspor">' + ikon('download') + 'Ekspor Excel</button>') +
          '<section class="kartu" style="margin-bottom:16px"><div class="kartu-kepala"><h2>Kepatuhan Iuran per Daerah</h2><p>Persentase pelunasan iuran bulanan periode ' + esc(labelPeriode(p.periode)) + '</p><span class="kanan">' + (d.ringkas.belum || d.ringkas.tunggakan_2 ? lencana(d.ringkas.belum + ' Belum Bayar · ' + d.ringkas.tunggakan_2 + ' Tunggakan > 2 bulan', 'bad') : lencana('Semua tertib', 'ok')) + '</span></div><div class="kartu-isi"><div class="grid g4">' +
          d.kepatuhan.map(function (k) { return '<div><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><b>' + esc(k.nama) + '</b><b style="color:var(--teal)">' + k.persen + '%</b></div><div class="progres"><i style="width:' + k.persen + '%"></i></div><small style="font-size:11.5px;color:var(--redup)">' + k.lunas + '/' + k.total + ' lunas · ' + k.menunggu + ' menunggu</small></div>'; }).join('') + '</div></div></section>' +
          '<section class="kartu"><div class="kartu-kepala"><h2>Daftar Tagihan ' + esc(labelPeriode(p.periode)) + '</h2><div class="kanan" style="flex-wrap:wrap"><select class="inp kecil" data-f="periode" style="width:auto">' + opsiPeriode(3, 12).map(function (x) { return '<option value="' + x + '"' + (x === p.periode ? ' selected' : '') + '>' + labelPeriode(x) + '</option>'; }).join('') + '</select>' +
          '<select class="inp kecil" data-f="jenis" style="width:auto"><option value="">Semua jenis</option>' + Sesi.boot.jenis_iuran.map(function (j) { return '<option value="' + j.id + '"' + (p.jenis === j.id ? ' selected' : '') + '>' + esc(j.nama) + '</option>'; }).join('') + '</select>' +
          '<select class="inp kecil" data-f="status" style="width:auto"><option value="">Semua status</option>' + ['Belum Bayar', 'Terlambat', 'Menunggu', 'Lunas', 'Gratis'].map(function (s) { return '<option' + (p.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><label class="cari" style="max-width:200px">' + ikon('search') + '<input id="cariIur" placeholder="Nama/NIA…" value="' + esc(p.q) + '"></label></div></div>' +
          tabel([{ l: 'Anggota', r: function (r) { return '<b style="font-weight:600">' + esc(r.nama_anggota) + '</b>'; } }, { l: 'NIA', k: 'nia' }, { l: 'Daerah', r: function (r) { return '<span style="font-size:12.5px">' + esc(r.daerah) + '</span>'; } }, { l: 'Tagihan', r: function (r) { return esc(r.periode_label); } },
            { l: 'Nominal', kelas: 'uang', r: function (r) { return rp(r.jumlah); } }, { l: 'Jatuh Tempo', r: function (r) { return tgl(r.jatuh_tempo); } }, { l: 'Status', r: function (r) { return r.status === 'Terlambat' && r.tunggakan_bulan > 1 ? lencana('Tunggakan ' + r.tunggakan_bulan + ' bulan', 'bad') : lencanaStatus(r.status); } },
            { l: '', kelas: 'kanan', r: function (r) { return '<button class="btn-ikon" data-aksi="menu" data-id="' + r.id + '">' + ikon('ellipsis-vertical') + '</button>'; } }], d.rows, { kosong: kosong('receipt', 'Belum ada tagihan', 'Terbitkan tagihan untuk periode ini.', Sesi.boleh('iuran', 'b') ? '<button class="btn btn-primer" data-aksi="terbit">' + ikon('plus') + 'Terbitkan Tagihan</button>' : '') }) + paginasi(d, 'tagihan') + '</section>';
      });
    }
    if (tab === 'rekap') {
      ctx.aksi('ingatkan', function (b) {
        var dz = b.getAttribute('data-d'), uid = b.getAttribute('data-u');
        konfirmasi({ judul: 'Kirim pengingat tunggakan?', pesan: uid ? 'Pengingat dikirim ke anggota ini lewat WhatsApp/Email (sesuai pengaturan notifikasi) dan Kotak Masuk.' : 'Semua anggota yang menunggak' + (dz ? ' di daerah ini' : '') + ' akan menerima pengingat lewat WhatsApp/Email dan Kotak Masuk. Satu anggota maksimal satu pengingat per hari.', label: 'Kirim Pengingat' })
          .then(function (ya) { if (!ya) return; b.classList.add('muat'); T('iuran.ingatkan', { daerah: dz || Sesi.wilayah, user_ids: uid ? [uid] : undefined }).then(function (r) { b.classList.remove('muat'); toast(r.anggota + ' anggota diingatkan' + (!r.wa_aktif && !r.email_aktif ? ' (WA & email nonaktif: hanya Kotak Masuk)' : ''), 'ok'); }, function (er) { b.classList.remove('muat'); galatKe(er); }); });
      });
      ctx.aksi('ekspor', function () { Q(muat[0][0], muat[0][1]).then(function (d) { eksporExcel('rekap-tunggakan.xlsx', [{ nama: 'Tunggakan', rows: d.daftar.map(function (r) { return { Nama: r.nama, NIA: r.nia, Daerah: r.daerah, 'Jumlah Tagihan': r.jumlah, 'Bulan Terlambat': r.bulan, Total: r.nominal, WhatsApp: r.no_wa }; }) }, { nama: 'Per Daerah', rows: d.daerah.map(function (x) { return { Daerah: x.nama, Tagihan: x.total, Lunas: x.lunas, Menunggu: x.menunggu, Menunggak: x.anggota_tunggak, 'Total Tunggakan': x.tunggakan_total, 'Kepatuhan %': x.persen }; }) }]); }).catch(galatKe); });
      return Q(muat[0][0], muat[0][1]).then(function (d) {
        if (ctx.basi()) return;
        ctx.el.innerHTML = kepala('<button class="btn btn-garis" data-aksi="ekspor">' + ikon('download') + 'Ekspor Excel</button>') +
          '<div class="grid g3" style="margin-bottom:16px"><div class="kpi"><span class="lbl">Total tagihan ' + esc(labelPeriode(d.periode)) + '</span><b>' + rp(d.total.nominal) + '</b><small>' + angka(d.total.anggota_aktif) + ' anggota aktif</small><span class="ikon">' + ikon('receipt') + '</span></div><div class="kpi bahaya"><span class="lbl">Total tunggakan</span><b>' + rp(d.total.tunggakan) + '</b><small>' + angka(d.total.anggota_tunggak) + ' anggota menunggak</small><span class="ikon" style="background:#FFDAD6;color:var(--bahaya)">' + ikon('triangle-alert') + '</span></div>' +
          '<div class="kpi"><span class="lbl">Kirim pengingat massal</span><small>WhatsApp/Email + Kotak Masuk, maks 1×/hari per anggota</small>' + (Sesi.boleh('iuran', 'b') ? '<button class="btn btn-primer kecil" data-aksi="ingatkan" style="margin-top:6px;justify-self:start">' + ikon('send') + 'Ingatkan Semua</button>' : '') + '</div></div>' +
          '<h2 style="font-size:16px;font-weight:600;margin:4px 0 10px">Rekap per Daerah <small style="color:var(--redup);font-weight:400">· ' + d.daerah.length + ' daerah</small></h2><div class="grid g3" style="margin-bottom:18px">' +
          d.daerah.map(function (x) { var lunas = x.persen >= 100 || !x.anggota_tunggak; return '<div class="kartu kartu-isi" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div><b style="font-size:14px">' + esc(x.nama) + '</b><small style="display:block;color:var(--redup)">' + x.lunas + ' / ' + x.total + ' lunas' + (x.anggota_tunggak ? ' · <span style="color:var(--bahaya)">' + x.anggota_tunggak + ' menunggak</span>' : '') + '</small></div>' + lencana(lunas ? 'Lunas' : 'Menunggak', lunas ? 'ok' : 'bad') + '</div><div><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px"><span>Progres koleksi</span><b>' + x.persen + '%</b></div><div class="progres ' + (x.persen < 90 ? 'kuning' : '') + '"><i style="width:' + x.persen + '%"></i></div></div>' +
            (x.tunggakan_total ? '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><small style="color:var(--bahaya);font-weight:600">Tunggakan: ' + rp(x.tunggakan_total) + '</small>' + (Sesi.boleh('iuran', 'b') ? '<button class="btn btn-primer kecil" data-aksi="ingatkan" data-d="' + x.id + '">' + ikon('send') + 'Kirim Pengingat</button>' : '') + '</div>' : '') + '</div>'; }).join('') + '</div>' +
          '<section class="kartu"><div class="kartu-kepala"><h2>Anggota Menunggak</h2><span class="kanan" style="font-size:12.5px;color:var(--redup)">Diurutkan dari tunggakan terlama</span></div>' +
          tabel([{ l: 'Anggota', r: function (r) { return '<div class="sel-nama">' + avatar(r.nama, { kelas: 'k' }) + '<div><b>' + esc(r.nama) + '</b><small>' + esc(r.nia) + '</small></div></div>'; } }, { l: 'Daerah', k: 'daerah' }, { l: 'Tagihan', kelas: 'tengah', k: 'jumlah' },
            { l: 'Terlambat', r: function (r) { return r.bulan ? lencana(r.bulan + ' bulan', r.bulan > 2 ? 'bad' : 'warn') : lencana('Belum jatuh tempo', 'mute'); } }, { l: 'Total', kelas: 'uang', r: function (r) { return '<span style="color:var(--bahaya)">' + rp(r.nominal) + '</span>'; } },
            { l: '', kelas: 'kanan', r: function (r) { return Sesi.boleh('iuran', 'b') ? '<button class="btn btn-garis kecil" data-aksi="ingatkan" data-u="' + r.user_id + '">' + ikon('bell') + 'Ingatkan</button>' : ''; } }], d.daftar.slice(0, 200), { kosong: kosong('circle-check', 'Tidak ada tunggakan', 'Semua anggota tertib membayar iuran.') }) + '</section>';
      });
    }
    if (tab === 'saldo') return renderSaldoManual(ctx, kepala, muat, segar);
    // tab atur: jenis iuran
    ctx.aksi('jenis', function (b) { var j = (ctx.st.jenis || []).filter(function (x) { return x.id === b.getAttribute('data-id'); })[0] || { tipe: 'Bulanan', akun_id: 'KAS', aktif: true };
      Modal.form({ judul: j.id ? 'Ubah Jenis Iuran' : 'Tambah Jenis Iuran', isi: medan({ n: 'nama', l: 'Nama', v: j.nama, wajib: true }) + '<div class="grid g2">' + medan({ n: 'tipe', l: 'Tipe', t: 'select', opsi: [['Bulanan', 'Bulanan (per periode)'], ['Sekali', 'Sekali bayar']], v: j.tipe, kosong: false }) + medan({ n: 'nominal', l: 'Nominal default', t: 'uang', v: j.nominal, wajib: true }) + '</div><div class="grid g2">' + medan({ n: 'akun_id', l: 'Masuk ke akun kas', t: 'select', opsi: Sesi.boot.akun_kas.map(function (a) { return [a.id, a.nama]; }), v: j.akun_id, kosong: false }) + medan({ n: 'kategori_id', l: 'Kategori kas', t: 'select', opsi: Sesi.boot.kategori_kas.filter(function (k) { return k.jenis === 'masuk'; }).map(function (k) { return [k.id, k.nama]; }), v: j.kategori_id || 'IURAN', kosong: false }) + '</div>' + medan({ n: 'keterangan', l: 'Keterangan', v: j.keterangan }) + medan({ n: 'aktif', l: 'Aktif', t: 'checkbox', v: j.aktif !== false }),
        simpan: function (d) { d.id = j.id; return T('iuran.jenis.simpan', d).then(function () { toast('Jenis iuran disimpan', 'ok'); Sesi.muatBoot(); segar(); }); } }); });
    return Promise.all(muat.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
      if (ctx.basi()) return; ctx.st.jenis = h[0];
      ctx.el.innerHTML = kepala() + '<section class="kartu"><div class="kartu-kepala"><h2>Jenis Iuran</h2><button class="btn btn-garis kecil kanan" data-aksi="jenis">' + ikon('plus') + 'Tambah</button></div>' +
        tabel([{ l: 'Nama', r: function (r) { return '<b style="font-weight:600">' + esc(r.nama) + '</b><small style="display:block;color:var(--redup)">' + esc(r.akun) + '</small>'; } }, { l: 'Tipe', k: 'tipe' }, { l: 'Nominal', kelas: 'uang', r: function (r) { return rp(r.nominal); } }, { l: 'Status', r: function (r) { return lencanaStatus(r.aktif ? 'Aktif' : 'Nonaktif'); } }, { l: '', kelas: 'kanan', r: function (r) { return '<button class="btn-ikon" data-aksi="jenis" data-id="' + r.id + '">' + ikon('pencil') + '</button>'; } }], h[0]) + '</section>';
    });
  }
});
/* ---------- Iuran & Validasi → Input Saldo: isi besaran saldo sebenarnya per akun kas ---------- */
function renderSaldoManual(ctx, kepala, muat, segar) {
  var kunciDz = Sesi.terkunciDaerah(), b = Sesi.boot;
  var opsiDz = kunciDz ? [[b.me.daerah_id, Sesi.daerahNama(b.me.daerah_id)]] : [['DPW', 'Seluruh DPW (semua DPU)']].concat(b.daerah.map(function (d) { return [d.id, d.nama]; }));
  var awalDz = kunciDz ? b.me.daerah_id : (Sesi.wilayah || 'DPW');
  var pratinjau = function () {
    var f = $('#fSaldo', ctx.el); if (!f) return;
    var akunId = f.akun_id.value, dz = f.daerah_id.value === 'DPW' ? '' : f.daerah_id.value, isi = String(f.saldo.value).replace(/\D/g, ''), kotak = $('#pratSaldo', ctx.el);
    Q('iuran.saldo.info', { daerah: dz }).then(function (d) {
      var a = d.akun.filter(function (x) { return x.id === akunId; })[0] || { saldo: 0, nama: '' };
      if (!document.body.contains(kotak)) return;
      if (isi === '') { kotak.innerHTML = 'Saldo ' + esc(a.nama) + ' tercatat saat ini: <b>' + rp(a.saldo) + '</b>. Isi besaran saldo sebenarnya di atas.'; return; }
      var baru = Number(isi), sel = baru - a.saldo;
      kotak.innerHTML = 'Saldo ' + esc(a.nama) + ' tercatat: <b>' + rp(a.saldo) + '</b> → menjadi <b>' + rp(baru) + '</b>.<br>' + (sel === 0 ? 'Tidak ada perubahan.' :
        'Selisih <b style="color:' + (sel > 0 ? '#15803D' : '#C2410C') + '">' + (sel > 0 ? '+' : '−') + rp(Math.abs(sel)) + '</b> dicatat di Buku Kas sebagai <i>Penyesuaian Saldo (' + (sel > 0 ? 'Masuk' : 'Keluar') + ')</i>.') +
        (f.tanggal.value && f.tanggal.value < hariIni() ? '<br><small>Untuk tanggal lampau, selisih dihitung ulang terhadap saldo per tanggal itu saat disimpan.</small>' : '');
    }).catch(function () { });
  };
  var segarPrat = debounce(pratinjau, 200);
  ctx.on('input', '#fSaldo', segarPrat); ctx.on('change', '#fSaldo', segarPrat);
  ctx.on('submit', '#fSaldo', function (f, e) {
    e.preventDefault(); bersihGalat(f);
    var d = ambilForm(f), tombol = $('button[type=submit]', f), isi = String(f.saldo.value).replace(/\D/g, '');
    if (isi === '') { tampilGalat(f, { saldo: 'Isi besaran saldo' }); return; }
    d.saldo = Number(isi); if (kunciDz) d.daerah_id = b.me.daerah_id;
    tombol.classList.add('muat'); tombol.disabled = true;
    T('iuran.saldo.atur', d).then(function (r) {
      toast('Saldo ' + r.akun + ' kini ' + rp(r.sesudah) + ' · selisih ' + (r.selisih > 0 ? '+' : '−') + rp(Math.abs(r.selisih)) + ' dicatat di Buku Kas', 'ok'); segar();
    }, function (er) { tombol.classList.remove('muat'); tombol.disabled = false; if (er.fields) tampilGalat(f, er.fields); galatKe(er); });
  });
  return Promise.all(muat.map(function (x) { return Q(x[0], x[1]); })).then(function (h) {
    if (ctx.basi()) return; var d = h[0];
    var kartuSaldo = d.akun.map(function (a, i) { return '<div class="kpi"><span class="lbl">Saldo ' + esc(a.nama) + '</span><b>' + rp(a.saldo) + '</b><small>' + (d.daerah ? esc(Sesi.daerahNama(d.daerah)) : 'Seluruh DPW') + ' · per hari ini</small><span class="ikon"' + (i ? ' style="background:var(--kuning-muda);color:#7A5C00"' : '') + '>' + ikon('wallet') + '</span></div>'; }).join('');
    ctx.el.innerHTML = kepala() +
      '<div class="grid g4" style="margin-bottom:16px">' + kartuSaldo + '</div>' +
      '<div class="saldo-manual">' +
      '<section class="kartu"><div class="kartu-kepala"><h2>Input Saldo Manual</h2><p>Isi besaran saldo sebenarnya, misalnya sesuai buku bank atau pembukuan lama. Selisihnya dicatat otomatis di Buku Kas sebagai Penyesuaian Saldo.</p></div>' +
        '<form class="kartu-isi form" id="fSaldo" novalidate>' +
        '<div class="grid g2">' + medan({ n: 'akun_id', l: 'Akun kas', t: 'select', opsi: d.akun.map(function (a) { return [a.id, a.nama]; }), v: (d.akun[0] || {}).id, kosong: false, wajib: true }) +
          medan({ n: 'daerah_id', l: 'Cakupan saldo', t: 'select', opsi: opsiDz, v: awalDz, kosong: false, attr: kunciDz ? 'disabled' : '' }) + '</div>' +
        '<div class="grid g2">' + medan({ n: 'saldo', l: 'Besaran saldo sebenarnya', t: 'uang', wajib: true, ph: '0' }) + medan({ n: 'tanggal', l: 'Saldo per tanggal', t: 'date', v: hariIni(), wajib: true, attr: 'max="' + hariIni() + '"' }) + '</div>' +
        medan({ n: 'keterangan', l: 'Keterangan', ph: 'Contoh: Saldo awal dari pembukuan lama / sesuai rekening koran' }) +
        '<div class="kotak-info" id="pratSaldo" style="display:block;line-height:1.6"></div>' +
        '<div style="display:flex;justify-content:flex-end"><button class="btn btn-primer" type="submit">' + ikon('save') + 'Simpan Saldo</button></div></form></section>' +
      '<section class="kartu"><div class="kartu-kepala"><h2>Riwayat Input Saldo</h2><p>50 input terakhir. Untuk membatalkan, hapus barisnya di menu Buku Kas.</p></div>' +
        tabel([{ l: 'Tanggal', r: function (r) { return tgl(r.tanggal); } }, { l: 'Akun', r: function (r) { return '<b style="font-weight:600">' + esc(r.akun) + '</b><small style="display:block;color:var(--redup)">' + esc(r.daerah) + '</small>'; } },
          { l: 'Perubahan', kelas: 'uang', r: function (r) { return '<b style="color:' + (r.perubahan > 0 ? '#15803D' : '#C2410C') + '">' + (r.perubahan > 0 ? '+' : '−') + rp(Math.abs(r.perubahan)) + '</b>'; } },
          { l: 'Oleh', r: function (r) { return esc(r.oleh); } }], d.riwayat, { kosong: kosong('wallet', 'Belum ada input saldo', 'Saldo yang diisi manual akan tercatat di sini.') }) + '</section></div>';
    ctx.nanti(pratinjau);
  });
}
function muatDetailBukti(ctx, id) {
  ctx.st.z = 1; ctx.st.rot = 0;
  Q('iuran.bukti', { id: id }, { ttl: 60000 }).then(function (d) {
    if (ctx.basi()) return; ctx.st.detail = d; var wadah = $('#detailBukti', ctx.el); if (!wadah) return;
    if (ctx.st.berikut) Data.prefetch([['iuran.bukti', { id: ctx.st.berikut }]]);
    var gambar = d.berkas ? (/^image\//.test(d.berkas.mime) ? '<img id="gbBukti" src="data:' + d.berkas.mime + ';base64,' + d.berkas.data + '" alt="Bukti transfer">' : '<object data="data:application/pdf;base64,' + d.berkas.data + '" type="application/pdf" style="width:100%;height:480px"><a href="#">Buka PDF</a></object>') : kosong('image-off', d.metode === 'Tunai' ? 'Pembayaran tunai' : 'Gambar tidak tersedia', d.berkas_galat || (d.metode === 'Tunai' ? 'Dicatat langsung oleh pengurus.' : 'Data contoh tanpa berkas.'));
    var yakin = d.ocr.keyakinan, bisa = Sesi.boleh('iuran', 'h') && d.status === 'Menunggu';
    wadah.innerHTML = (window.innerWidth <= 1024 ? '<a class="kembali" href="#/iuran">' + ikon('arrow-left') + 'Kembali ke antrean</a>' : '') + '<section class="kartu"><div class="kartu-kepala"><div style="display:flex;gap:12px;align-items:center">' + avatar(d.nama) + '<div><h2 style="font-size:16px">' + esc(d.nama) + '</h2><small style="color:var(--redup);font-size:12.5px">' + esc(d.daerah + ' · NIA ' + d.nia) + ' · ' + esc(d.tagihan.map(function (t) { return t.periode_label; }).join(', ')) + '</small></div></div><span class="kanan">' + lencanaStatus(d.status === 'Menunggu' ? d.hasil : d.status) + '</span></div>' +
      '<div class="kartu-isi" style="display:grid;gap:16px"><div><div style="font-size:12px;font-weight:600;color:var(--redup);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Bukti transfer bank' + (d.ocr.penyedia ? ' · dibaca ' + esc(d.ocr.penyedia) : '') + '</div><div class="penampil">' + gambar + (d.berkas && /^image\//.test(d.berkas.mime) ? '<div class="alat"><button data-aksi="zoom" data-z="0.25" aria-label="Perbesar">' + ikon('zoom-in') + '</button><button data-aksi="zoom" data-z="-0.25" aria-label="Perkecil">' + ikon('zoom-out') + '</button><button data-aksi="zoom" data-z="0" data-r="90" aria-label="Putar">' + ikon('rotate-cw') + '</button></div>' : '') + '</div></div>' +
      (d.cek.length ? '<div><div style="font-size:12px;font-weight:600;color:var(--redup);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Hasil baca AI vs tagihan</div><div class="kartu" style="overflow-x:auto">' + tabelCek(d.cek) + '</div></div>' : '') +
      (yakin != null ? '<div class="keyakinan"><span>Tingkat keyakinan pembacaan</span><div class="progres"><i style="width:' + Math.round(yakin * 100) + '%"></i></div><b>' + String(yakin).replace('.', ',') + '</b></div>' : '') +
      (d.alasan ? '<div class="kotak-warn">' + ikon('info') + '<span>' + esc(d.alasan) + '</span></div>' : '') + (d.status !== 'Menunggu' ? '<div class="kotak-info">' + ikon('info') + '<span>' + esc(d.status + ' oleh ' + d.divalidasi_oleh + ' · ' + tgl(d.divalidasi_pada)) + (d.catatan ? ' — ' + esc(d.catatan) : '') + (d.no_kwitansi ? ' · ' + esc(d.no_kwitansi) : '') + '</span></div>' : '') + '</div>' +
      (bisa ? '<div class="aksi-lengket"><button class="btn btn-hantu" data-aksi="koreksi" data-id="' + d.id + '" style="margin-right:auto">' + ikon('pencil') + 'Koreksi & Setujui</button><button class="btn btn-bahaya-garis" data-aksi="tolak" data-id="' + d.id + '">' + ikon('x') + 'Tolak</button><button class="btn btn-primer" data-aksi="setujui" data-id="' + d.id + '">' + ikon('check') + 'Setujui</button></div>'
        : d.no_kwitansi ? '<div class="aksi-lengket"><button class="btn btn-garis" data-aksi="kwitansi" data-id="' + d.id + '">' + ikon('printer') + 'Cetak Kwitansi</button></div>' : '') + '</section>';
  }).catch(function (er) { var w = $('#detailBukti', ctx.el); if (w) w.innerHTML = '<section class="kartu">' + kosong('circle-alert', 'Gagal memuat bukti', er.message) + '</section>'; });
}

/* ================= KWITANSI (cetak di browser + QR HMAC) ================= */
function cetakKwitansi(buktiId) {
  Promise.all([Q('iuran.kwitansi', { bukti_id: buktiId }), muatSkrip('vendor/qrcode.js')]).then(function (h) {
    var k = h[0], url = urlVerifikasi(k.no + '.' + k.sig);
    cetakHtml('<div style="max-width:720px;margin:0 auto;font-family:Outfit,Arial,sans-serif;color:#1E2433;padding:10px"><div style="display:flex;align-items:center;gap:14px;border-bottom:3px solid #181C25;padding-bottom:12px"><img src="img/logo.png" width="64" height="64"><div style="flex:1"><b style="font-size:18px">' + esc(k.org) + '</b><div style="font-size:13px">' + esc(k.dpw) + ' · ' + esc(k.alamat) + '</div></div><div style="text-align:right"><b style="font-size:22px;letter-spacing:.06em">KWITANSI</b><div style="font-size:13px">' + esc(k.no) + '</div></div></div>' +
      '<table style="width:100%;margin:18px 0;font-size:14px;border-collapse:collapse"><tr><td style="width:170px;padding:4px 0;color:#5B6474">Telah diterima dari</td><td><b>' + esc(k.nama) + '</b> (NIA ' + esc(k.nia) + ')</td></tr><tr><td style="padding:4px 0;color:#5B6474">Daerah</td><td>' + esc(k.daerah) + '</td></tr><tr><td style="padding:4px 0;color:#5B6474">Metode</td><td>' + esc(k.metode) + '</td></tr><tr><td style="padding:4px 0;color:#5B6474">Tanggal validasi</td><td>' + tglPanjang(k.tanggal) + '</td></tr></table>' +
      '<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="background:#F1F4F9"><th style="text-align:left;padding:8px">Pembayaran</th><th style="text-align:right;padding:8px">Jumlah</th></tr></thead><tbody>' + k.items.map(function (i) { return '<tr><td style="padding:8px;border-bottom:1px solid #EEF1F5">' + esc(i.nama) + '</td><td style="padding:8px;text-align:right;border-bottom:1px solid #EEF1F5">' + rp(i.jumlah) + '</td></tr>'; }).join('') + '<tr><td style="padding:10px 8px;font-weight:700">TOTAL</td><td style="padding:10px 8px;text-align:right;font-weight:700;font-size:16px">' + rp(k.total) + '</td></tr></tbody></table>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:28px"><div style="font-size:12px;color:#5B6474;max-width:360px">Kwitansi elektronik sah tanpa tanda tangan basah. Pindai QR untuk memeriksa keasliannya.<div style="margin-top:6px;width:110px">' + qrSvg(url, 110) + '</div></div><div style="text-align:center;font-size:13px">Divalidasi oleh,<br><br><br><b>' + esc(k.validator) + '</b><br>Bendahara</div></div></div>', 'Kwitansi ' + k.no);
  }).catch(galatKe);
}

/* ================= IURAN SAYA (anggota) — unggah bukti 4 langkah ================= */
Router.daftar('iuran-saya', {
  judul: 'Iuran Saya', kerangka: 'tabel',
  muat: function () { return [['iuran.saya', {}]]; },
  render: function (ctx) {
    var st = ctx.st, langkah = Number(ctx.q.langkah) || 0;
    if (!langkah) { st.pilih = null; st.berkas = null; st.hasil = null; }
    ctx.aksi('mulai', function () { ctx.ganti({ langkah: 1 }); });
    ctx.aksi('batal', function () { ctx.ganti({ langkah: '' }); });
    ctx.aksi('salin', function (b) { salinTeks(b.getAttribute('data-teks')); });
    ctx.aksi('kwitansi', function (b) { cetakKwitansi(b.getAttribute('data-id')); });
    ctx.on('change', '[data-tg]', function () { st.pilih = $$('[data-tg]:checked', ctx.el).map(function (x) { return x.value; }); var tot = $$('[data-tg]:checked', ctx.el).reduce(function (a, x) { return a + Number(x.getAttribute('data-n')); }, 0); $('#totPilih', ctx.el).textContent = rp(tot); $('#btnLanjut', ctx.el).disabled = !st.pilih.length; });
    ctx.aksi('lanjut', function () { if (!(st.pilih || []).length) return; ctx.ganti({ langkah: 2 }); });
    ctx.aksi('pilih-berkas', function () { pilihBerkas({ accept: 'image/*,application/pdf' }).then(function (f) { if (!f[0]) return; return bacaBerkas(f[0], { sisi: 1800, mutu: 0.85 }).then(function (b) { st.berkas = b; Router.tampilkan({ diam: true }); }); }).catch(galatKe); });
    ctx.aksi('kirim', function () {
      if (!st.berkas) return; ctx.ganti({ langkah: 3 });
      T('iuran.unggah', { tagihan_ids: st.pilih, file: { nama: st.berkas.nama, mime: st.berkas.mime, data: st.berkas.data } }, { batasMs: 90000 }).then(function (r) { st.hasil = r; ctx.ganti({ langkah: 4 }); }, function (er) { st.galat = er.message; ctx.ganti({ langkah: 2 }); });
    });
    return Q('iuran.saya', {}).then(function (d) {
      if (ctx.basi()) return;
      var rek = d.rekening || [], kepala = '<div class="kepala"><div><h1>' + (langkah ? 'Unggah Bukti Iuran' : 'Iuran Saya') + '</h1><p>' + (langkah ? 'Validasi otomatis pembayaran iuran anggota' : 'Tagihan, pembayaran, dan kwitansi iuran Anda') + '</p></div>' + (langkah ? '<div class="aksi"><button class="btn btn-abu" data-aksi="batal">Batal</button></div>' : '') + '</div>';
      var bungkus = function (isi) { return '<div style="max-width:640px;margin:0 auto">' + isi + '</div>'; };
      var stepper = '<div class="langkah">' + ['1. Pilih Tagihan', '2. Unggah', '3. AI Membaca', '4. Hasil'].map(function (s, i) { return '<span class="' + (i + 1 === langkah ? 'aktif' : i + 1 < langkah ? 'lewat' : '') + '">' + s + '</span>'; }).join('') + '</div>';
      var kartuRek = rek.map(function (r) { return '<div class="kartu kartu-isi" style="display:flex;align-items:center;gap:12px;background:var(--permukaan)"><div style="flex:1;min-width:0"><small style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--redup);font-weight:600">Rekening tujuan</small><div style="font-weight:600">' + esc(r.bank + ' · ' + r.no) + '</div><small style="color:var(--teks-2)">a.n. ' + esc(r.an) + '</small></div><button class="btn btn-garis kecil" data-aksi="salin" data-teks="' + esc(String(r.no).replace(/\D/g, '')) + '">Salin</button></div>'; }).join('');
      if (langkah === 1) {
        if (!d.terbuka.length) { ctx.el.innerHTML = bungkus(kepala + kosong('circle-check', 'Tidak ada tagihan terbuka', 'Terima kasih sudah tertib iuran!', '<button class="btn btn-garis" data-aksi="batal">Kembali</button>')); return; }
        st.pilih = st.pilih || d.terbuka.map(function (t) { return t.id; }).slice(0, 1); var tot = d.terbuka.filter(function (t) { return st.pilih.indexOf(t.id) >= 0; }).reduce(function (a, t) { return a + t.jumlah; }, 0);
        ctx.el.innerHTML = bungkus(kepala + stepper + '<div style="display:grid;gap:10px">' + d.terbuka.map(function (t) { return '<label class="kartu kartu-isi" style="display:flex;gap:12px;align-items:center;cursor:pointer"><input type="checkbox" data-tg value="' + t.id + '" data-n="' + t.jumlah + '"' + (st.pilih.indexOf(t.id) >= 0 ? ' checked' : '') + ' style="width:20px;height:20px;accent-color:var(--teal)"><div style="flex:1"><b>' + esc(t.periode_label) + '</b><small style="display:block;color:var(--redup)">' + esc(t.nama) + ' · jatuh tempo ' + tgl(t.jatuh_tempo) + '</small></div><div style="text-align:right"><b>' + rp(t.jumlah) + '</b><div>' + lencanaStatus(t.status) + '</div></div></label>'; }).join('') + kartuRek +
          '<div class="kartu kartu-isi" style="display:flex;align-items:center;gap:12px;position:sticky;bottom:76px"><div style="flex:1"><small style="color:var(--redup)">Total dipilih</small><div style="font-size:20px;font-weight:700" id="totPilih">' + rp(tot) + '</div></div><button class="btn btn-primer" id="btnLanjut" data-aksi="lanjut"' + (st.pilih.length ? '' : ' disabled') + '>Lanjut ' + ikon('arrow-right') + '</button></div></div>');
        return;
      }
      if (langkah === 2) {
        if (!(st.pilih || []).length) { ctx.ganti({ langkah: 1 }); return; }
        ctx.el.innerHTML = bungkus(kepala + stepper + (st.galat ? '<div class="kotak-galat" style="margin-bottom:12px">' + ikon('circle-alert') + '<span>' + esc(st.galat) + '</span></div>' : '') + '<div class="kartu kartu-isi" style="display:grid;gap:14px">' +
          (st.berkas ? (/^image\//.test(st.berkas.mime) ? '<img src="' + st.berkas.url + '" alt="Pratinjau bukti" style="max-height:340px;object-fit:contain;border-radius:10px;background:var(--permukaan)">' : '<div class="lampiran"><span class="ber">' + ikon('file-text') + '</span><b>' + esc(st.berkas.nama) + '</b></div>') + '<button class="btn btn-abu" data-aksi="pilih-berkas">' + ikon('refresh-cw') + 'Ganti</button>'
            : '<div class="zona" data-aksi="pilih-berkas" style="padding:44px 20px">' + ikon('camera') + '<b>Ambil foto atau pilih gambar</b><span>JPG, PNG, atau PDF · gambar dikompres otomatis</span></div>') +
          '<button class="btn btn-primer penuh" data-aksi="kirim" style="height:44px"' + (st.berkas ? '' : ' disabled') + '>' + ikon('send') + 'Kirim Bukti</button></div>'); st.galat = '';
        return;
      }
      if (langkah === 3) { ctx.el.innerHTML = bungkus(kepala + stepper + '<div class="kartu kartu-isi" style="display:grid;gap:14px"><div class="pindai">' + (st.berkas && /^image\//.test(st.berkas.mime) ? '<img src="' + st.berkas.url + '" alt="">' : '<div style="height:200px"></div>') + '</div><div style="display:flex;gap:10px;align-items:center;font-weight:600">' + ikon('sparkles') + 'AI sedang membaca bukti transfer…</div><p class="bantu">Ekstraksi otomatis nominal, tanggal, rekening tujuan, dan nomor referensi. Biasanya kurang dari 15 detik.</p>' + [0, 1, 2, 3].map(function () { return '<div class="sk" style="height:14px;width:' + (60 + Math.random() * 35) + '%"></div>'; }).join('') + '</div>'); return; }
      if (langkah === 4 && st.hasil) {
        var h = st.hasil, v = h.hasil === 'Cocok' ? 'ok' : h.hasil === 'Tidak Valid' ? 'bad' : 'warn';
        ctx.el.innerHTML = bungkus(kepala + stepper + '<div class="kartu"><div class="kartu-kepala"><h2 style="font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--teks-2)">Hasil pembacaan AI</h2><span class="kanan">' + lencanaStatus(h.status === 'Disetujui' ? 'Disetujui' : h.hasil) + '</span></div><div class="kartu-isi">' +
          h.cek.map(function (c) { return '<div class="baris-cek"><span>' + esc(c.label) + '</span><b>' + esc(c.terbaca) + ' ' + ikonCek(c.status) + '</b></div>' + (c.status !== 'ok' && c.catatan ? '<div class="catatan-warn">' + esc(c.catatan) + '</div>' : ''); }).join('') + '</div></div>' +
          '<div class="' + (v === 'bad' ? 'kotak-galat' : 'kotak-info') + '" style="margin:14px 0">' + ikon(v === 'bad' ? 'circle-alert' : 'info') + '<span>' + (h.status === 'Disetujui' ? 'Pembayaran langsung disetujui otomatis. Kwitansi tersedia di riwayat.' : v === 'bad' ? 'AI menemukan ketidaksesuaian. Bendahara akan memeriksa; bila ditolak Anda bisa mengunggah ulang.' : 'Bukti sudah dikirim ke Bendahara untuk divalidasi.') + '</span></div><a class="btn btn-garis penuh" href="#/' + Router.awal() + '">Kembali ke Beranda</a>');
        return;
      }
      if (langkah) { ctx.ganti({ langkah: '' }); return; }
      ctx.el.innerHTML = kepala + '<div class="grid g2"><section class="kartu"><div class="kartu-kepala"><h2>Tagihan Belum Dibayar</h2>' + (d.terbuka.length ? '<button class="btn btn-primer kecil kanan" data-aksi="mulai">' + ikon('upload') + 'Unggah Bukti</button>' : '') + '</div><div class="kartu-isi">' +
        (d.terbuka.length ? d.terbuka.map(function (t) { return '<div class="baris-cek"><span><b style="color:var(--teks)">' + esc(t.periode_label) + '</b><small style="display:block;color:var(--redup)">Jatuh tempo ' + tgl(t.jatuh_tempo) + '</small></span><span style="text-align:right"><b style="justify-content:flex-end">' + rp(t.jumlah) + '</b>' + lencanaStatus(t.status) + '</span></div>'; }).join('') : kosong('circle-check', 'Tidak ada tunggakan', 'Terima kasih sudah tertib iuran!')) + '</div>' + (d.terbuka.length ? '<div style="padding:0 18px 16px;display:grid;gap:10px">' + kartuRek + '</div>' : '') + '</section>' +
        '<section class="kartu"><div class="kartu-kepala"><h2>Bukti & Kwitansi</h2></div><div class="kartu-isi">' + (d.bukti.length ? d.bukti.map(function (b) { return '<div class="baris-cek"><span><b style="color:var(--teks)">' + rp(b.total) + '</b><small style="display:block;color:var(--redup)">' + esc(tgl(b.diunggah_pada) + ' · ' + b.metode) + (b.status === 'Ditolak' && b.catatan ? ' · ' + esc(b.catatan) : '') + '</small></span><span style="display:flex;gap:6px;align-items:center">' + lencanaStatus(b.status === 'Menunggu' ? 'Menunggu' : b.status) + (b.no_kwitansi ? '<button class="btn btn-garis kecil" data-aksi="kwitansi" data-id="' + b.id + '">' + ikon('printer') + 'Kwitansi</button>' : '') + '</span></div>'; }).join('') : '<p class="bantu">Belum ada bukti yang diunggah.</p>') + '</div></section>' +
        '<section class="kartu" style="grid-column:1/-1"><div class="kartu-kepala"><h2>Riwayat Tagihan</h2></div>' + tabel([{ l: 'Periode', r: function (r) { return '<b style="font-weight:600">' + esc(r.periode_label) + '</b>'; } }, { l: 'Tagihan', k: 'nama' }, { l: 'Nominal', kelas: 'uang', r: function (r) { return rp(r.jumlah); } }, { l: 'Jatuh tempo', r: function (r) { return tgl(r.jatuh_tempo); } }, { l: 'Status', r: function (r) { return lencanaStatus(r.status); } }], d.riwayat, { kosong: kosong('receipt', 'Belum ada tagihan', '') }) + '</section></div>';
    });
  }
});

/* ================= LAPORAN ================= */
Router.daftar('laporan', {
  judul: 'Laporan', izin: ['dashboard', 'l'],
  muat: function (q) { return [['lap.data', { tahun: q.tahun || String(new Date().getFullYear()), daerah: Sesi.wilayah }]]; },
  render: function (ctx) {
    var p = this.muat(ctx.q)[0][1];
    ctx.on('change', '[data-f]', function (x) { ctx.ganti({ tahun: x.value }); });
    ctx.aksi('pdf', function () { window.print(); });
    ctx.aksi('excel', function () { Q('lap.data', p).then(function (d) { var l = []; if (d.kas) { l.push({ nama: 'Arus Kas', rows: d.kas.bulan.map(function (b) { return { Bulan: b.label + ' ' + d.tahun, Masuk: b.masuk, Keluar: b.keluar, Saldo: b.saldo }; }) }); l.push({ nama: 'Komposisi Pengeluaran', rows: d.kas.komposisi.map(function (k) { return { Kategori: k.nama, Nominal: k.nominal, Persen: k.persen }; }) }); } if (d.kepatuhan) l.push({ nama: 'Kepatuhan Iuran', rows: d.kepatuhan.daerah.map(function (k) { return { Daerah: k.nama, Tagihan: k.total, Lunas: k.lunas, Persen: k.persen }; }) }); if (d.surat) l.push({ nama: 'Rekap Surat', rows: d.surat }); return eksporExcel('laporan-' + d.tahun + '.xlsx', l); }).catch(galatKe); });
    return Q('lap.data', p).then(function (d) {
      if (ctx.basi()) return;
      var warnaK = ['#2D5E5B', '#FD7601', '#B55CC0', '#46C5BE', '#779996', '#FDB574', '#94B679'];
      ctx.el.innerHTML = '<div class="kepala"><div><h1>Laporan</h1><p>Ringkasan arus kas, kepatuhan iuran, dan administrasi surat · ' + esc(Sesi.daerahNama(Sesi.wilayah)) + '</p></div><div class="aksi"><select class="inp kecil" data-f="tahun" style="width:auto">' + d.tahun_list.map(function (t) { return '<option' + (t === d.tahun ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select><button class="btn btn-garis" data-aksi="excel">' + ikon('file-spreadsheet') + 'Unduh Excel</button><button class="btn btn-garis" data-aksi="pdf">' + ikon('printer') + 'Unduh PDF</button></div></div>' +
        (d.kas ? '<section class="kartu" style="margin-bottom:16px"><div class="kartu-kepala"><h2>Arus Kas Bulanan</h2><p>Perbandingan pemasukan, pengeluaran, dan tren saldo ' + d.tahun + '</p><div class="kanan" style="gap:14px;font-size:12px;color:var(--teks-2)"><span>■ <b style="color:#2D5E5B">Masuk</b></span><span>■ <b style="color:#FD7601">Keluar</b></span><span>● <b style="color:#46C5BE">Saldo</b> (sumbu kanan)</span></div></div><div class="kartu-isi">' + grafikArusKas(d.kas.bulan) +
          '<div class="grid g3" style="margin-top:12px"><div class="mini-kpi"><small>Total masuk</small><b style="color:#15803D;font-size:20px">' + rp(d.kas.total_masuk) + '</b></div><div class="mini-kpi"><small>Total keluar</small><b style="color:#C2410C;font-size:20px">' + rp(d.kas.total_keluar) + '</b></div><div class="mini-kpi"><small>Saldo akhir</small><b style="font-size:20px">' + rp(d.kas.bulan[11].saldo) + '</b></div></div></div></section>' : '') +
        '<div class="grid g2">' + (d.kas ? '<section class="kartu"><div class="kartu-kepala"><h2>Komposisi Pengeluaran</h2><p>Distribusi 6 kategori utama dan lainnya</p></div><div class="kartu-isi" style="display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center">' + donat(d.kas.komposisi.map(function (k, i) { return { l: k.nama, n: k.nominal, w: warnaK[i % warnaK.length] }; }), { ukuran: 170, tengah: rpJt(d.kas.total_keluar), label: 'Total' }) +
          '<div style="display:grid;gap:8px">' + (d.kas.komposisi.length ? d.kas.komposisi.map(function (k, i) { return '<div style="display:flex;align-items:center;gap:8px;font-size:13px"><i style="width:10px;height:10px;border-radius:3px;background:' + warnaK[i % warnaK.length] + '"></i><span style="flex:1">' + esc(k.nama) + '</span><b>' + k.persen + '%</b></div>'; }).join('') : '<p class="bantu">Belum ada pengeluaran.</p>') + '</div></div></section>' : '') +
        (d.kepatuhan ? '<section class="kartu"><div class="kartu-kepala"><h2>Kepatuhan Iuran per Daerah</h2><span class="kanan">' + lencana('Rata-rata ' + String(d.kepatuhan.rata).replace('.', ',') + '%', 'ok') + '</span><p>Persentase iuran bulanan ' + d.tahun + ' yang telah lunas</p></div><div class="kartu-isi">' + barH(d.kepatuhan.daerah.map(function (k) { return { l: k.nama, v: k.persen, sub: k.lunas + ' dari ' + k.total + ' tagihan' }; })) + '</div></section>' : '') +
        (d.surat ? '<section class="kartu" style="grid-column:1/-1"><div class="kartu-kepala"><h2>Rekap Surat</h2><p>Jumlah surat ' + d.tahun + ' berdasarkan jalur dan status</p></div>' + tabel([{ l: 'Jalur surat', r: function (r) { return '<b style="font-weight:600">' + esc(r.jalur) + '</b>'; } }, { l: 'Draf', kelas: 'tengah', k: 'Draf' }, { l: 'Ditinjau', kelas: 'tengah', k: 'Ditinjau' }, { l: 'Disetujui', kelas: 'tengah', k: 'Disetujui' }, { l: 'Terkirim/Arsip', kelas: 'tengah', k: 'Terkirim' }], d.surat) + '</section>' : '') + '</div>';
    });
  }
});
