# Duit Pelajar 💰

**Catat • Rancang • Simpan**

Aplikasi web kewangan peribadi berbahasa Melayu untuk **pelajar sekolah menengah**. Rekod duit masuk dan keluar, tetapkan bajet harian/bulanan, kumpul simpanan, rancang senarai hajat dan lihat laporan — semuanya di dalam pelayar telefon, tanpa akaun dan tanpa pelayan.

---

## Ciri-ciri

| Bahagian | Fungsi |
|---|---|
| **Utama** | Sapaan nama, baki keseluruhan, jumlah masuk & keluar bulan ini, baki boleh belanja hari ini, matlamat simpanan utama, 5 transaksi terkini |
| **Transaksi** | Tambah, sunting dan padam; jenis Masuk/Keluar, jumlah, kategori, tarikh, nota; carian serta tapisan jenis, bulan dan kategori |
| **Bajet** | Had bulanan keseluruhan + had per kategori; bar kemajuan dan amaran 80% / 100%; had belanja harian dikira automatik daripada baki bulanan; paparan “baki boleh belanja hari ini” |
| **Simpanan** | Matlamat dengan sasaran RM dan tarikh sasaran; tambah/keluar simpanan; bar kemajuan, status tercapai/lewat |
| **Senarai Hajat** | Barang yang ingin dibeli, harga anggaran, keutamaan Tinggi/Sederhana/Rendah, tanda sudah dibeli, jumlah kos belum dibeli |
| **Laporan** | Carta donat perbelanjaan bulan ini mengikut kategori + carta bar 6 bulan (masuk vs keluar), SVG asli tanpa pustaka |
| **Tetapan** | Nama panggilan, tema gelap/cerah, tambah/sunting/padam kategori (ikon & warna), eksport/import JSON, padam semua data (dua pengesahan) |
| **PWA** | Boleh dipasang sebagai aplikasi dan dibuka luar talian selepas lawatan pertama |

Semua jumlah wang disimpan sebagai **integer sen** (RM 12.34 → `1234`) supaya pengiraan tepat. Data disimpan di `localStorage` peranti dengan kunci `duit_pelajar_v1`.

---

## Mula pantas

Tiada `npm install` dan tiada langkah build. Fail statik biasa.

1. **Buka terus:** klik dua kali `index.html`. Semua ciri teras berfungsi (data disimpan dalam `localStorage`). Untuk PWA, guna `http://localhost` atau `https://`.
2. **Pelayan tempatan (disyorkan):**

   ```bash
   cd duit-pelajar
   python3 -m http.server 8080
   ```

   Kemudian buka `http://localhost:8080`.

3. **GitHub Pages:** hantar folder ini ke repositori GitHub, kemudian buka **Settings → Pages**, pilih sumber **Deploy from a branch** → cawangan `main` → folder `/ (root)`. Aplikasi akan tersedia di `https://nama-anda.github.io/nama-repo/`. Semua laluan adalah relatif, jadi ia berfungsi di sublaluan.

### Pasang sebagai aplikasi (PWA)

- **Android (Chrome/Edge):** menu pelayar → **Add to Home screen / Install app**.
- **iPhone (Safari):** **Share → Add to Home Screen**.
- Selepas lawatan pertama, aset tempatan dicache oleh `sw.js` dan aplikasi boleh dibuka tanpa internet.

---

## Cara guna ringkas

1. Pergi ke **Tetapan**, isi nama panggilan dan pilih tema (pilihan).
2. Tekan butang bulat **+** untuk catat duit masuk (contoh: Elaun) atau duit keluar (contoh: Makanan).
3. Buka **Lagi → Bajet** untuk tetapkan had bulanan. Aplikasi akan mengira had harian secara automatik.
4. Buka **Lagi → Simpanan** untuk cipta matlamat dan tambah wang yang disimpan.
5. Buka **Lagi → Senarai Hajat** untuk merancang pembelian.
6. Semak **Laporan** untuk melihat corak perbelanjaan.
7. Buat backup di **Tetapan → Eksport JSON** dari semasa ke semasa.

> **Penting:** Data hanya ada dalam pelayar peranti ini. Jika anda mengosongkan data pelayar, menukar telefon atau membuka dalam pelayar lain, data tidak akan dibawa secara automatik — guna Eksport/Import JSON. Jangan simpan fail backup di tempat awam kerana ia mengandungi rekod kewangan anda.

---

## Privasi

- Tiada akaun, tiada iklan, tiada analitik dan tiada panggilan rangkaian luaran.
- Semua data kekal di dalam peranti anda (`localStorage`).
- Aplikasi hanya meminta kebenaran pelayar yang standard (storan setempat dan service worker untuk mod luar talian).

---

## Fail dalam projek

| Fail | Tujuan |
|---|---|
| `index.html` | Kerangka halaman (topbar, paparan, navigasi bawah, butang +, bekas sheet & toast) |
| `style.css` | Semua gaya; tema gelap/cerah, komponen, responsif 360px–480px |
| `app.js` | Keseluruhan logik: data, pengiraan, halaman, borang, eksport/import, PWA |
| `manifest.json` | Metadata PWA dan ikon |
| `sw.js` | Service worker — cache aset tempatan sahaja |
| `icons/` | Ikon SVG dan PNG (192, 512, maskable) |
| `tests/logic.test.js` | Ujian fungsi tulen (parse wang, normalisasi data, bajet, laporan) |
| `tests/dom.smoke.js` | Ujian asap DOM dengan jsdom (pilihan) |
| `docs/superpowers/` | Dokumen reka bentuk dan pelan pembangunan |
| `.nojekyll` | Memastikan GitHub Pages menerbitkan fail statik tanpa pemprosesan Jekyll |

---

## Ujian

Ujian logik menggunakan Node.js 18+ sahaja (tiada pakej tambahan):

```bash
node tests/logic.test.js
```

Ujian meliputi: penguraian wang, pemformatan RM, tarikh, normalisasi data rosak/kategori yatim, jumlah keseluruhan & bulanan, status bajet (80%/100%, had harian), pecahan kategori, laporan 6 bulan dan jumlah simpanan.

Ujian asap DOM (pilihan, perlu `jsdom` — tidak diperlukan untuk menjalankan aplikasi):

```bash
npm install --no-save jsdom@24
node tests/dom.smoke.js
```

Ujian DOM menyemak aliran sebenar: tambah/sunting/padam transaksi, carian & tapisan, bajet, simpanan, senarai hajat, laporan SVG, tetapan & kategori, eksport/import JSON dan tema.

---

## Had yang diketahui

- Tiada sync antara peranti atau sandaran automatik di awan — gunakan Eksport/Import JSON.
- Jika storan pelayar dibersihkan, data akan hilang.
- Service worker memerlukan `https://` atau `localhost`; membuka `index.html` terus (`file://`) hanya menyokong ciri teras tanpa PWA.
- Tiada pengurusan hutang/pinjaman atau resit OCR — fokus kepada keperluan pelajar sekolah menengah.

---

Dibina dengan HTML, CSS dan JavaScript asli. Selamat merancang kewangan! 🎓
