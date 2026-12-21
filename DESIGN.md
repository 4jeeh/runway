# Desain Runway

## Keputusan

Arah yang dipilih memadukan 60% Modern Financial Simulator dan 40% Swiss Financial Instrument. Pengguna dapat mengubah asumsi dan membaca pengaruhnya tanpa menutup lembar kerja. Angka utama menjawab berapa bulan dana akan bertahan. Grafik memperlihatkan kapan saldo mencapai nol. Rincian keputusan tersedia di bawahnya.

| Arah yang ditinjau | Kekuatan | Batas untuk Runway |
| --- | --- | --- |
| Swiss Financial Instrument | Grid presisi dan angka tabular memudahkan perbandingan nominal | Tabel saja menyulitkan pembacaan perubahan dari bulan ke bulan |
| Modern Financial Simulator | Mengubah asumsi sambil melihat garis saldo bergerak | Input dan hasil simulasi harus memiliki label berbeda |
| Professional Finance Workspace | Cocok untuk analisis banyak skenario | Kepadatan dan banyak panel menambah beban navigasi di ponsel |

## Tata letak dan interaksi

- Di desktop, data awal dan perubahan simulasi menempati satu kolom di sebelah kiri. Sisi kanan menampilkan durasi, grafik, lalu arus kas dan daya tahan tanpa pemasukan.
- Pada layar hingga 960 px, hasil tampil pertama. Tautan ke pengaturan dan ringkasan yang tetap terlihat di panel kontrol memperpendek perjalanan kembali ke hasil.
- Grafik garis memakai skala linier, sumbu nol yang tetap terlihat, dan dua pola garis. Saat skenario sama, cukup satu garis. Penanda habis mengikuti pecahan bulan, sedangkan penelusuran memberi saldo akhir setiap bulan.
- Angka mengikuti perataan tabular. Simbol dan pemisah ribuan mengikuti mata uang. Persen dan durasi mengikuti format Indonesia.
- Rincian kategori diurutkan dari nominal terbesar. Batang menunjukkan porsi total. Pada alokasi, garis tipis menandai sasaran pada skala yang sama di tiga kelompok.

## Identitas

Gunakan IBM Plex Sans untuk teks dan angka. Latar putih dan bidang abu terang memisahkan masukan dari hasil. Garis batas tipis menggantikan tumpukan panel. Warna biru menunjukkan simulasi serta tindakan interaktif. Hijau untuk arus kas positif, merah untuk defisit dan kesalahan. Tanda nominal, kata, dan pola garis tetap membawa informasi jika warna tidak terlihat.

Token warna, jarak, lebar kolom, dan radius berada di `src/styles/ledger.css`. Hasil dan rincian memiliki berkas CSS masing-masing. Grafik digambar sebagai SVG dari data laporan. Font dan logo disajikan lokal.

## Aksesibilitas

Gunakan elemen input asli, dialog dengan nama yang jelas, fokus yang terlihat, serta teks kesalahan di dekat bidang terkait. Gunakan Tab dan panah untuk menelusuri grafik, Escape untuk menutup tooltip atau dialog. Sediakan tabel alternatif dan hormati preferensi pengurangan gerak. Jalankan smoke test setelah perubahan tata letak dan periksa hasil tangkapan layar desktop serta ponsel.
