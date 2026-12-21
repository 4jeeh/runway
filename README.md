<div align="center">

<img src="public/mark.svg" width="56" alt="Logo Runway" />

<h1>Runway</h1>

<p>
  Simulator arus kas, daya tahan saldo kas, dan alokasi anggaran 50/30/20 dengan perhitungan presisi <code>BigInt</code> dalam USD, EUR, dan IDR.
</p>

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/Versi-2.0.0-111827?style=flat-square" alt="Versi 2.0.0" /></a>
  <a href="src/core/currency.js"><img src="https://img.shields.io/badge/Mata_Uang-USD_%7C_EUR_%7C_IDR-2451E6?style=flat-square" alt="USD EUR IDR" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6.4-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.4" /></a>
  <a href="#pemeriksaan"><img src="https://img.shields.io/badge/Tes-22_unit_%2B_8_smoke-16A34A?style=flat-square" alt="22 unit test dan 8 smoke lulus" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lisensi-MIT-15803D?style=flat-square" alt="Lisensi MIT" /></a>
</p>

<p>
  <a href="#menjalankan-aplikasi">Instalasi</a> &middot;
  <a href="#mencoba-simulasi">Simulasi</a> &middot;
  <a href="#rumus-dan-asumsi">Rumus</a> &middot;
  <a href="#cli">CLI</a> &middot;
  <a href="#pemeriksaan">Pemeriksaan</a> &middot;
  <a href="#struktur">Struktur</a> &middot;
  <a href="LICENSE">Lisensi</a>
</p>

</div>

![Pratinjau desktop Runway dengan simulasi proyeksi saldo 6 bulan ke 12 bulan](docs/preview-desktop.jpg)

[Layar HP](docs/preview-mobile.jpg)

Runway memperkirakan berapa lama saldo kas akan bertahan. Ubah pemasukan atau pengeluaran untuk membandingkan kondisi awal dengan satu simulasi. Aplikasi web dan CLI memakai mesin perhitungan yang sama.

## Menjalankan aplikasi

Gunakan Node.js 24 atau 26, npm, dan Chrome untuk tes browser. Dari direktori proyek di PowerShell jalankan

```powershell
npm.cmd ci
npm.cmd run dev
```

Buka alamat lokal yang ditampilkan Vite. Di Linux atau macOS gunakan `npm` sebagai pengganti `npm.cmd`. Untuk hosting statis, jalankan `npm.cmd run build`, lalu layani direktori `dist/` lewat HTTP. Untuk meninjau hasil di komputer sendiri, gunakan `npm.cmd run preview`.

## Mencoba simulasi

1. Layar pertama memakai contoh defisit dalam USD dengan penghematan 10%. Saldo $4.800, pemasukan $3.200, dan pengeluaran $4.000 menghasilkan defisit $800 per bulan. Jika pengeluaran turun menjadi $3.600, defisit menjadi $400. Dana diperkirakan bertahan 12 bulan, naik dari 6 bulan.
2. Pilih **Mulai dari nol** untuk mengisi data sendiri dengan mata uang yang sedang aktif. Masukkan saldo yang dapat digunakan hari ini dan pemasukan bersih setelah potongan. Untuk USD gunakan titik desimal, misalnya `1250.50`. Untuk EUR dan IDR gunakan koma, misalnya `1250,50`.
3. Buka **Rincian** untuk menambah, mengubah, atau menghapus kategori. Pengeluaran bulanan selalu berasal dari jumlah kategori. Nama yang sama setelah spasi dan kapitalisasi diseragamkan akan ditolak.
4. Geser pengatur pemasukan atau penghematan. **Tanpa pemasukan** menyetel perubahan pemasukan ke −100%. Mematikannya mengembalikan perubahan ke 0%. Penghematan mengurangi setiap kategori secara proporsional, termasuk transfer tabungan.
5. Bandingkan proyeksi untuk 6, 12, 24, atau 36 bulan. Ketuk grafik atau gunakan tombol panah saat grafik mendapat fokus. **Saldo bulanan** menyajikan data yang sama dalam tabel, termasuk kekurangan setelah saldo habis.
6. Di **Anggaran**, ubah acuan persentase untuk kondisi awal. **Ekspor laporan** mengunduh TXT dengan rincian kondisi awal dan simulasi bila ada perubahan.
7. **Atur ulang** di panel simulasi menetralkan kedua pengatur. Tombol pulihkan di samping **Data keuangan** memuat ulang data awal. **Urungkan** mengembalikan sampai 50 perubahan selama halaman terbuka.

Semua perhitungan berjalan di perangkat. Aplikasi tidak mengirim atau menyimpan nominal ke server, cookie, atau penyimpanan lokal. Memuat ulang halaman menghapus perubahan. Ekspor untuk menyimpan salinan laporan.

## Rumus dan asumsi

Gunakan saldo cair saat ini `R`, pemasukan bersih bulanan `I`, total arus keluar `G`, serta transfer ke tabungan atau investasi di luar saldo yang sedang diproyeksikan `T`. Angka pemasukan dan pengeluaran dianggap tetap, dengan arus yang merata sepanjang bulan. Satu bulan setara 30 hari. Proyeksi mengabaikan bunga, inflasi, fluktuasi kurs, dan tanggal jatuh tempo.

| Besaran | Perhitungan |
| --- | --- |
| Pengeluaran bulanan atau gross burn | `G = jumlah semua kategori`, termasuk `T` |
| Arus kas bersih | `C = I − G` |
| Penggunaan cadangan atau net burn | `B = maks(0, −C)` |
| Daya tahan saat ini | `R / B` bulan jika defisit. Jika seimbang atau surplus, tidak ada tanggal habis |
| Daya tahan tanpa pemasukan | `R / G` bulan bila ada pengeluaran. Pemasukan diasumsikan berhenti hari ini |
| Saldo bulan ke-t | `maks(0, R + t × C)` dengan bulan ke-0 sebagai titik awal |
| Kekurangan kumulatif | `maks(0, −(R + t × C))` |
| Porsi pengeluaran kategori | `nominal kategori / G × 100%` |
| Porsi alokasi tabungan | `(T + maks(0, C)) / I × 100%` |
| Tingkat tabungan bersih | `(T + C) / I × 100%`, termasuk pengurangan cadangan saat defisit |

Jika penyebut persentase nol, laporan menampilkan tanda “—”. Saldo awal nol saat defisit berarti dana habis sejak awal. Saat pengeluaran nol, saldo tidak terkuras. Grafik berhenti pada titik habis yang tepat, termasuk di tengah bulan. Kekurangan di tabel menunjukkan pendanaan tambahan yang diperlukan bila rencana diteruskan.

**Perubahan dari versi sebelumnya.** Perhitungan tanpa pemasukan kini memakai saldo yang sudah tersedia. Misalnya, $18.000 dibagi $3.600 memberi 5 bulan. Surplus $1.400 hanya masuk ke proyeksi akhir bulan pertama jika pemasukan berlanjut.

### Anggaran

Acuan awal membagi pemasukan bersih menjadi 50% kebutuhan, 30% keinginan, dan 20% tabungan. Persentase bisa disesuaikan dengan bilangan bulat yang totalnya 100%. Dua kelompok pertama memakai acuan sebagai batas atas dan tabungan sebagai sasaran minimum. Alokasi bisa melebihi 100% bila sebagian pengeluaran memakai cadangan. Transfer tabungan dihitung sekali sebagai kas keluar dari rekening ini. Hanya pindah dana antarrekening yang dikeluarkan dari cakupan saldo yang perlu dicatat sebagai transfer.

### Mata uang dan pembulatan

- Kurs simulasi tetap sebesar 1 USD = 0,92 EUR = 15.850 IDR. Runway tidak mengambil kurs pasar.
- Setiap nominal menyimpan mata uang asalnya. Mengganti mata uang hanya mengubah penyajian. Mengedit satu nominal menggunakan mata uang saat ini tanpa mengonversi ulang nominal lain.
- Ketiga mata uang menerima hingga dua angka desimal di UI. Domain membulatkan nilai masukan positif ke satuan 0,01 terdekat dengan setengah dibulatkan ke atas. Penghematan juga dibulatkan per kategori dalam mata uang asal.
- Perhitungan menggunakan bilangan bulat `BigInt` dalam satuan bersama, 36.455.000 unit per USD. Nilai ini habis dibagi 100, 92, dan 1.585.000. Jika kurs diubah, periksa kembali penyebut bersama. Total, proyeksi, dan rasio dihitung sebelum pembulatan tampilan. Jumlah nominal terkonversi yang terlihat bisa berbeda beberapa sen dari totalnya.
- Batas satu nominal adalah 10 triliun, termasuk setelah pengaturan simulasi. Proyeksi dengan satuan 0,01 di luar rentang bilangan bulat aman JavaScript ditolak. Durasi dan persen ditampilkan dengan maksimal dua desimal. Hari dibulatkan dari nilai bulan sebelum pembulatan. Hasil tetap merupakan estimasi.

Konsep saldo dibagi net burn mengikuti [panduan runway Stripe](https://stripe.com/resources/more/how-to-calculate-startup-runway). Acuan anggaran merujuk pada [materi CFPB](https://files.consumerfinance.gov/f/documents/cfpb_building_block_activities_analyzing-budgets_guide.pdf). Definisi tabungan bersih mengadaptasi [penjelasan BEA mengenai pendapatan dan pengeluaran](https://www.bea.gov/news/pio-release-additional-information) untuk satu saldo kas dan transfer tabungan yang dilacak pengguna.

## CLI

Tanpa argumen, CLI menampilkan empat laporan awal. Argumen opsional berurutan berupa nama contoh, persentase perubahan pemasukan dari −100 hingga 100, lalu persentase penghematan dari 0 hingga 100.

```powershell
npm.cmd run simulate
npm.cmd run simulate -- DEFICIT_USD 0 10
npm.cmd run simulate -- ACADEMIC_IDR -100 0
```

Contoh yang tersedia adalah `SURPLUS_USD`, `DEFICIT_USD`, `ACADEMIC_IDR`, dan `CONTINENTAL_EUR`. Untuk mereproduksi tampilan pertama gunakan perintah kedua.

## Pemeriksaan

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run smoke
```

Tes browser menjalankan build terakhir melalui server pratinjau lokal, sehingga build harus diperbarui lebih dahulu. Chrome harus terpasang. Untuk memakai Edge, setel `$env:RUNWAY_BROWSER = 'msedge'` sebelum menjalankan smoke test. Tes meliputi lima lebar layar, aksesibilitas otomatis dengan axe, konsol, sentuhan, papan ketik, formulir, pergantian kurs, dan perbandingan berkas unduhan dengan mesin. Pemeriksaan otomatis tidak menggantikan pengujian manual pembaca layar.

## Struktur

- `src/core/runwayEngine.js` menghitung arus kas, alokasi, durasi, dan seri bulanan. `currency.js` menangani satuan dan format.
- `src/core/scenarios.js` memuat contoh. `simulator.js` mengelola transisi data dan perbandingan. `exporter.js` menyusun laporan yang juga dipakai `src/cli.js`.
- `src/ui/` memisahkan controller, tampilan, grafik SVG, input, dan unduhan. `src/styles/` memisahkan tata letak, hasil, dan rincian.
- `tests/` memuat pengujian mesin, integrasi, dan browser.

Lisensi proyek [MIT](LICENSE). Font IBM Plex Sans Latin disertakan secara lokal dengan [SIL Open Font License 1.1](public/fonts/OFL.txt).
