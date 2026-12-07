# 📘 BUKU PANDUAN RESMI ANITRACK
**Sistem Monitoring Produksi, Daily Task, Project Tracker & KPI Siswa**  
**Jurusan Animasi — SMKN 4 Malang**

---

## 🌐 Tautan Resmi AniTrack
- **Portal Web & iPhone (PWA)**: https://anitrack.republikanimasi.my.id
- **Aplikasi Android Resmi — Google Drive (Utama)**: https://drive.google.com/file/d/1DH8TkrS8kEx1S2Fr4P-ztARc_dSyn2ic/view?usp=sharing
- **Aplikasi Android Resmi — GitHub (Alternatif)**: https://github.com/Hargunt0911/anitrack/releases/latest/download/AniTrack-Android.apk
- **Versi Cetak / PDF Interaktif**: https://anitrack.republikanimasi.my.id/panduan.html *(buka lalu klik tombol **Cetak / Simpan PDF**)*

---

## 📑 Daftar Isi
1. [Pengenalan AniTrack & Peran Pengguna](#1-pengenalan-anitrack--peran-pengguna)
2. [Cara Instalasi Aplikasi & Login (Android, iPhone, PC)](#2-cara-instalasi-aplikasi--login)
3. [Panduan Lengkap Siswa](#3-panduan-lengkap-siswa)
4. [Panduan Guru Pembimbing & PJ Sub-Konsentrasi](#4-panduan-guru-pembimbing--pj-sub-konsentrasi)
5. [Panduan Superadmin & Admin Operasional](#5-panduan-superadmin--admin-operasional)
6. [Panduan Orang Tua / Wali (Cek Progres via WhatsApp)](#6-panduan-orang-tua--wali-cek-progres-via-whatsapp)
7. [Panduan Operasional WA Bot PC Kantor (Operator Lab)](#7-panduan-operasional-wa-bot-pc-kantor)
8. [Tanya Jawab & Solusi Cepat (FAQ)](#8-tanya-jawab--solusi-cepat-faq)

---

## 1. Pengenalan AniTrack & Peran Pengguna

**AniTrack** adalah platform pemantauan pembelajaran & produksi karya animasi SMKN 4 Malang yang menyatukan **Daily Task harian, Materi Ajar, Project Tracker, Project Update per tahapan produksi, KPI Siswa otomatis, Rapor PDF, notifikasi push HP instan (Firebase FCM), dan WhatsApp Bot** dalam satu sistem terpadu.

### Pembagian Peran Pengguna
| Peran | Halaman Portal | Hak Akses Utama |
|---|---|---|
| **Siswa** | `siswa.html` | Isi Daily Task harian, pelajari Materi Ajar, lapor tugas Project Tracker, pantau Project Update & revisi, cetak Rapor PDF & Sertifikat mandiri. |
| **Guru Pembimbing / PJ Sub-Konsentrasi** | `pembimbing.html` | Pantau siswa bimbingan (dan kelas binaan jika Wali Kelas), kelola Materi, review Project Tracker (+ coretan gambar), edit Project Update khusus sub-konsentrasi yang diampu, lihat KPI siswa bimbingan, cetak Rapor PDF. |
| **Admin Operasional** | `admin.html` | Akses lintas seluruh siswa & kelas: Materi, Daily Task, Project Tracker, Project Update (sesuai PJ Subkon), KPI Siswa + atur bobot KPI, Plotting, Drive & Backup Excel, Pengingat Pagi WA, & Balas Otomatis WA. |
| **Superadmin** | `admin.html` | Seluruh akses Admin Operasional **ditambah** Manajemen Akun (tambah/edit/hapus akun, reset password, atur Admin Operasional), Pengaturan URL Google Apps Script Drive, dan edit Project Update semua sub-konsentrasi. |
| **Orang Tua / Wali** | WhatsApp Bot | Cek progres tugas, deadline, dan Project Update anak kapan saja langsung dari WhatsApp (ketik `cek <nama anak>`) tanpa perlu instal aplikasi atau login. |

---

## 2. Cara Instalasi Aplikasi & Login

### A. Pengguna HP Android (Disarankan Memakai APK Resmi)
1. Unduh file APK resmi melalui tautan:  
   `https://github.com/Hargunt0911/anitrack/releases/latest/download/AniTrack-Android.apk`
2. Ketuk file `AniTrack-Android.apk` yang selesai diunduh.
3. Jika Android menampilkan peringatan *"Untuk keamanan, ponsel Anda tidak diizinkan menginstal aplikasi yang tidak dikenal"*, ketuk **Setelan** → aktifkan **Izinkan dari sumber ini** → kembali → ketuk **Instal**.
4. Buka aplikasi **AniTrack**. Saat muncul permintaan izin **Notifikasi**, wajib pilih **Izinkan / Allow** agar notifikasi pengumuman, revisi, dan deadline masuk ke HP walau aplikasi ditutup.
5. **Login cukup 1x saja** — akun akan tersimpan otomatis tanpa perlu login ulang setiap hari.

#### Sistem Update Otomatis di HP Android
- **Pembaruan Fitur & Tampilan Web**: **100% otomatis (Silent Auto-Refresh)** tanpa perlu instal ulang APK. Cukup buka aplikasi kembali, versi terbaru otomatis termuat.
- **Pembaruan Mesin Aplikasi (`.apk`)**: Jika suatu saat ada pembaruan mesin Android, kartu biru **`⬆️ Pembaruan AniTrack v1.0.x Tersedia`** otomatis muncul di bagian bawah layar → cukup ketuk **Perbarui** → pilih **Perbarui / Update** *(tanpa uninstall & tidak perlu login ulang)*.

### B. Pengguna iPhone / iPad (PWA Resmi Safari)
1. Buka **Safari** (bukan Chrome) dan kunjungi `https://anitrack.republikanimasi.my.id`.
2. Ketuk ikon **Share** *(kotak dengan panah ke atas di bagian bawah layar)*.
3. Geser ke bawah dan pilih **Tambahkan ke Layar Utama (Add to Home Screen)** → ketuk **Tambah (Add)**.
4. Ikon **AniTrack** akan muncul di layar utama iPhone dan terbuka layar penuh seperti aplikasi asli.

### C. Pengguna Laptop / PC
- Cukup buka `https://anitrack.republikanimasi.my.id` menggunakan Google Chrome / Edge / Firefox.

### D. Pengaturan Akun Saya & Mode Gelap
- Masuk ke menu **Akun Saya** (atau klik foto profil di pojok kanan atas) untuk:
  - Mengganti **Foto Profil** (otomatis dipotong kotak rapi).
  - Mengubah **Username**, **Password**, dan **Nomor WhatsApp**.
  - Mengetes notifikasi HP lewat tombol **🔔 Tes Notifikasi HP** (khusus APK Android).
- Klik ikon **🌙 / ☀️** di pojok kanan atas untuk berpindah antara **Mode Gelap (Dark Mode)** dan **Mode Terang (Light Mode)**.

---

## 3. Panduan Lengkap Siswa

### 3.1. Alur Wajib Harian: Daily Task (Jurnal Harian)
Setiap hari sekolah, portal siswa menerapkan **Daily Task Gate**:
1. Saat pertama kali membuka AniTrack di hari tersebut, Anda akan diarahkan ke tab **Daily Task**.
2. Pilih/isi progres pekerjaan hari ini, tulis catatan singkat apa yang dikerjakan, dan (opsional) sertakan tautan bukti progres.
3. Klik **Simpan / Kirim Daily Task** → akses ke seluruh menu (Dashboard, Materi, Project Tracker, Project Update) langsung terbuka penuh!
4. **Penting**: Keaktifan mengisi Daily Task otomatis dihitung dalam indikator **Disiplin Daily Task** pada **KPI Siswa**.

### 3.2. Materi Ajar
1. Buka tab **Materi Ajar** untuk melihat modul PDF, video tutorial YouTube, dan tautan aset Google Drive sesuai **Sub-Konsentrasi** Anda (`2D Animator`, `2D Motion Graphic`, `3D Animator`, `3D Modeller`, `3D Motion Graphic`).
2. Klik materi untuk membuka pemutar video/PDF langsung di dalam aplikasi.
3. Setelah selesai mempelajari materi, klik tombol **Tandai Selesai** agar progres belajar Anda tercatat di **KPI Siswa**.

### 3.3. Project Tracker & Pengumpulan Tugas (Google Drive)
#### Langkah 1 — Tempel Link Folder Google Drive Project (Cukup 1x Saja)
1. Buat 1 folder khusus proyek Anda di Google Drive pribadi/sekolah.
2. Klik kanan folder → **Bagikan (Share)** → ubah Akses Umum menjadi **Siapa saja yang memiliki link (Anyone with the link)** dengan peran **Pelihat (Viewer)** → Salin Link.
3. Buka tab **Project Tracker** di AniTrack → tempel link tersebut pada kolom **Link Folder Google Drive Project** di bagian atas → klik **Simpan Link Drive**.

#### Langkah 2 — Kumpulkan Tugas & Kejar 🌟 Lencana Emas
1. Cek setiap tugas project, **Tahap Pipeline** (`Pre-Production`, `Production`, `Post-Production`), **Deadline**, dan **Daftar File Wajib + Contoh Penamaan File** (bisa langsung disalin 1-klik).
2. Unggah file karya Anda ke Folder Google Drive Project sesuai contoh penamaan.
3. Kembali ke AniTrack → tulis catatan singkat (jika perlu) → klik **Laporkan Tugas Selesai**.
4. Status otomatis berubah menjadi **Menunggu Review** dan **notifikasi instan langsung masuk ke HP Guru Pembimbing**.
5. **🌟 Tips Lencana Emas**: Kumpulkan dan tuntaskan tugas **minimal 1 hari sebelum deadline (H-1 atau lebih awal)** untuk memperoleh **Lencana Emas** yang tercatat di Rapor PDF & menambah skor KPI Ketepatan Deadline!

#### Langkah 3 — Jika Diminta Revisi
- Jika guru memberi status **Revisi**, HP Anda langsung berbunyi menerima notifikasi instan berisi catatan guru.
- Buka tugas tersebut di **Project Tracker** untuk melihat catatan revisi dan **gambar anotasi coretan guru** (klik gambar untuk memperbesar).
- Perbaiki karya Anda, unggah revisinya ke Drive, lalu klik **Laporkan Tugas Selesai** kembali.

### 3.4. Project Update (Progres Tahapan Produksi)
- Buka tab **Project Update** untuk memantau status detail setiap tahapan produksi (misalnya *Sketsa*, *Lineart*, *Coloring*, *Rigging*, *Blocking*, *Render*) yang dikelompokkan **per Tugas Project**.
- Arti warna status:
  - **None** (Abu-abu): Belum mulai.
  - **WIP** (Kuning): Sedang dikerjakan (*Work In Progress*).
  - **Revisi** (Merah): Perlu perbaikan — baca **Catatan Revisi Khusus Tahapan** tepat di bawah badge tahapan tersebut!
  - **Done** (Hijau): Tahapan sudah tuntas/di-ACC Guru PJ.

### 3.5. Sistem Notifikasi Push HP Otomatis
Selama aplikasi Android terpasang dan izin notifikasi aktif, HP siswa otomatis menerima push instan (walau aplikasi ditutup & layar terkunci):
- **Instan (< 2 detik)**: Pengumuman Global, Revisi/ACC Project Tracker, dan pembaruan/catatan revisi Project Update.
- **Pengingat Daily Task Harian Otomatis (`08:00 WIB`, Senin–Jumat)**: Khusus siswa yang **belum mengisi Daily Task** pada hari sekolah tersebut (dengan 7 variasi pesan personal acak; tidak dikirim bila siswa sudah mengisi sebelum 08:00 WIB dan libur di Sabtu–Minggu).
- **Pengingat Deadline Harian Otomatis**:
  - **H-2 & H-1**: 1x sehari (`06:30 WIB`) — mengingatkan persiapan & peluang Lencana Emas.
  - **Hari-H & Telat 1–7 Hari**: 2x sehari (`06:30` & `15:00 WIB`).
  - **Telat > 7 Hari (> 1 Minggu)**: **Mode Pengingat Ketat 4x sehari** (`06:30`, `11:30`, `15:00`, `19:30 WIB`) dengan kalimat personal bervariasi tiap hari (7 variasi per waktu). **Berhenti otomatis seketika** begitu tugas dilaporkan selesai!

### 3.6. AniBot AI — Asisten Mentor Animasi *(Opsional sesuai Saklar Admin)*
- Jika **Admin Jurusan mengaktifkan akses AniBot untuk Siswa**, tombol bulat **`✨ AniBot AI`** otomatis muncul di pojok kanan bawah portal siswa *(secara default nonaktif agar layar siswa tetap fokus & kuota AI diprioritaskan untuk Guru/Admin)*.
- **Tanya Jawab Pipeline & Software**: Tanyakan cara memperbaiki rigging, timing/spacing 2D/3D, Blender, After Effects, Adobe Animate, Toon Boom, hingga penjelasan catatan revisi guru. AniBot otomatis mengenali sub-konsentrasi dan daftar tugas/revisi aktif Anda.
- **Review Gambar / Screenshot Karya (`📷`)**: Ketuk ikon kamera **`📷`** untuk mengunggah foto/screenshot storyboard, frame animasi, model 3D, atau error software agar AniBot langsung memberi masukan teknis langkah demi langkah.
- **Kuota Harian**: Saat diaktifkan, siswa mendapat kuota **15 pertanyaan/hari** (Guru/Admin **60/hari**), otomatis reset setiap pukul `00:00 WIB`.

### 3.7. Cetak Rapor PDF & Sertifikat
- Di portal siswa, Anda dapat mengunduh/mencetak **Rapor Jurnal & Progres Project (PDF)** lengkap dengan rincian tugas, Project Update, histori revisi, dan **Skor KPI**, serta **Sertifikat Penyelesaian** jika proyek telah tuntas.

---

## 4. Panduan Guru Pembimbing & PJ Sub-Konsentrasi

### 4.1. Dashboard & Pengaturan Cakupan Siswa
- Pada Dashboard Guru, tampil ringkasan siswa bimbingan yang sudah/belum mengisi Daily Task hari ini, daftar tugas **Menunggu Review**, serta siswa berstatus **Revisi / Terlambat**.
- Jika Guru juga merangkap sebagai **Wali Kelas**, tersedia tombol pengalih tampilan antara **Siswa Bimbingan** dan **Kelas Binaan**.

### 4.2. Kelola Materi Ajar
1. Buka tab **Materi Ajar** → klik **+ Tambah Materi**.
2. Isi judul, pilih **Tahap Pipeline**, **Sub-Konsentrasi** (atau *Umum*), **Tipe Materi** (*Modul PDF*, *Video YouTube*, *PDF + Video*, *Aset Drive*), tempel tautannya, lalu klik **Simpan Materi**.

### 4.3. Project Tracker & Review Setoran Siswa
1. **Membuat Tugas Baru**: Buka tab **Project Tracker** → klik **+ Tambah Tugas Project**, atau gunakan **Download Template (.xlsx)** & **Import Excel** untuk menambahkan banyak tugas sekaligus.
2. **Meninjau Setoran Siswa**:
   - Buka tugas yang memiliki badge **Menunggu Review**.
   - Klik **Buka Folder Drive Siswa** untuk mengecek karya siswa.
   - Ubah status menjadi **Selesai (ACC)** atau **Revisi**, tulis catatan feedback — atau tulis poin singkat saja (misal: *"gerakan tangan kaku, lighting gelap"*) lalu klik tombol **`✨ Rapikan dengan AI`** agar AI langsung menyusunnya menjadi catatan revisi yang sopan, terstruktur, dan jelas langkah perbaikannya sebelum klik **Simpan**.
   - **Anotasi Gambar Bukti**: Jika siswa melampirkan bukti gambar, klik tombol **Coret / Anotasi** untuk menggambar panah/lingkaran/teks revisi langsung di atas gambar karya siswa.
   - Begitu disimpan, **notifikasi push instan (< 2 detik) langsung terkirim ke HP siswa**.

### 4.4. Project Update (Khusus PJ Sub-Konsentrasi)
Setiap **PJ Sub-Konsentrasi** memiliki hak penuh mengatur papan tahapan produksi **khusus untuk Sub-Konsentrasi yang diampunya** (terkunci aman agar antar-PJ tidak saling menimpa):
1. Buka tab **Project Update**, pilih **Sub-Konsentrasi** dan **Tugas Project** aktif di bagian atas.
2. **Mengatur Daftar Tahapan per Tugas**: Klik **Atur Tahapan** untuk menambah/mengubah urutan tahapan produksi khusus untuk Tugas Project tersebut.
3. **Mengubah Status & Catatan Revisi**:
   - **Di HP (Mode Kartu 1-Ketuk)**: ketuk langsung tombol status tahapan (`None / WIP / Revisi / Done`). Saat memilih **Revisi**, kolom **Catatan Revisi Khusus Tahapan** otomatis muncul tepat di bawahnya.
   - **Di Laptop/PC (Mode Tabel)**: ubah dropdown status di sel tahapan; jika memilih **Revisi**, jendela catatan revisi langsung terbuka untuk menuliskan detail perbaikan.
   - Simpan **Notes PJ Subkon** untuk catatan umum siswa pada tugas tersebut.
4. Setiap perubahan ke **Revisi / Done** atau penyimpanan catatan revisi otomatis mengirim **notifikasi push instan ke HP siswa**.

### 4.5. Menu KPI Siswa & Cetak Rapor PDF
1. Buka menu **KPI Siswa** dari sidebar kiri (atau tombol menu ☰ di HP).
2. Lihat **4 Kartu Ringkasan**: *Rata-rata KPI*, *Capai Target (≥ KKM)*, *Perlu Pembinaan (< KKM)* (klik untuk langsung memfilter siswa yang perlu didampingi), dan *Top Performer*.
3. Gunakan filter **Sub-Konsentrasi**, **Kelas**, **Predikat (`A/B/C/D`)**, **Urutan Skor**, atau pencarian nama.
4. Klik **Detail** pada baris siswa untuk melihat rincian grafik 5 indikator KPI — tersedia juga tombol **`✨ Analisis AI`** untuk menyusun otomatis **Narasi Evaluasi Rapor & 3 Saran Pembinaan Konkret** (lengkap dengan tombol **📋 Salin Teks** siap tempel ke rapor/WA orang tua):
   - **Ketuntasan Project** (default 35%)
   - **Ketepatan Deadline** (default 25%)
   - **Disiplin Daily Task** (default 15%)
   - **Kualitas / Minim Revisi** (default 15%)
   - **Progres Materi Ajar** (default 10%)
   *(Indikator yang belum ada datanya tidak menggelembungkan skor — bobot dinormalisasi otomatis pada indikator yang aktif.)*
5. Klik **📥 Export Excel** untuk mengunduh rekap KPI `.xlsx` sesuai filter aktif, atau klik **🖨️ Cetak PDF** untuk mencetak **Rapor Jurnal + Skor KPI Siswa** (satuan maupun massal per kelas) siap tanda tangan Orang Tua & Guru Pembimbing.

---

## 5. Panduan Superadmin & Admin Operasional

### 5.1. Perbedaan Hak Akses
- **Superadmin**: akses penuh seluruh fitur termasuk **Manajemen Akun** (tambah/edit/hapus akun, ubah role Admin Operasional, reset password), **URL Google Apps Script**, dan edit Project Update semua sub-konsentrasi.
- **Admin Operasional**: dapat mengakses seluruh data siswa, **KPI Siswa** (termasuk atur bobot KPI), **Plotting Pembimbing**, **Drive & Backup Excel**, **Pengingat Pagi WA**, dan **Balas Otomatis WA** — tanpa akses manajemen akun/GAS URL, serta hak edit Project Update tetap mengikuti PJ Sub-Konsentrasi masing-masing.

### 5.2. Kelola Akun & Plotting (Tab `Plotting`)
1. **Tambah / Edit Akun (Superadmin)**: Pilih role (*Superadmin*, *Admin Operasional*, *Pembimbing*, *Siswa*), isi nama, username, password (otomatis terenkripsi Bcrypt), kelas, sub-konsentrasi, dan nomor WA.
2. **Plotting Pembimbing & Sub-Konsentrasi**:
   - Ubah langsung per siswa di tabel, **atau**
   - Klik **📥 Download Format (.xlsx)** → edit di Excel → **Import Excel** untuk memetakan puluhan/ratusan siswa sekaligus.
3. **Atur PJ Sub-Konsentrasi & Wali Kelas**: Tetapkan guru PJ untuk tiap sub-konsentrasi dan Wali Kelas untuk setiap kelas langsung pada panel di tab *Plotting*.

### 5.3. Pengaturan Bobot & Target KPI (Tab `KPI Siswa`)
1. Klik tombol **⚙️ Atur Bobot & Target** di kanan atas tab **KPI Siswa**.
2. Sesuaikan persentase 5 indikator (pastikan indikator **Total Bobot: 100%** berwarna hijau), atur **Target Minimal KPI (KKM)** (default `75`), **Target Hari Daily Task** (default `10 hari`), **Periode Hitung** (default `30 hari terakhir`), dan **Penalti per 1x Revisi** (default `15 poin`).
3. Klik **✓ Simpan Pengaturan KPI** — perubahan langsung berlaku seragam di Portal Admin, Portal Pembimbing, Export Excel, dan Rapor PDF!

### 5.4. Pengumuman Global (Broadcast ke Semua HP)
1. Klik tombol **📢 Pengumuman** di header atas.
2. Tulis pesan pengumuman → klik **Simpan & Tayangkan**.
3. Pengumuman langsung muncul sebagai banner di bagian atas portal seluruh pengguna **sekaligus mengirim notifikasi push instan ke seluruh HP Android yang terdaftar**.
4. Kosongkan teks & simpan jika ingin menonaktifkan banner pengumuman.

### 5.5. Drive & Backup Excel (Tab `Drive & Backup`)
- **Export Full Backup (`.xlsx`)**: 1 klik mengunduh 1 file Excel lengkap berisi 7 sheet: *Ringkasan*, *KPI Siswa*, *Rekap Daily Task*, *Project Tracker*, *Project Update*, *Daftar Materi Ajar*, dan *Siswa & Mentor*.
- **Sinkronisasi Google Drive**: Superadmin dapat memasang URL Web App Google Apps Script untuk backup otomatis dan penyimpanan gambar bukti/revisi ke folder Drive jurusan.

### 5.6. Pengingat Pagi WA, Balas Otomatis WA & Saklar AniBot AI Siswa
- **Tab `Pengingat Pagi`**: Atur jam pengiriman WA otomatis (default `07:00 WIB`), aktifkan/nonaktifkan mode **Khusus Siswa Terlambat (`waOverdueOnly`)** agar WA hemat & anti-spam (karena H-2 s/d Hari-H sudah ditangani Notifikasi HP FCM), serta edit template pesan WA dengan placeholder `{nama}`, `{daftar_tugas}`, `{project_update}`, `{pembimbing}`.
- **Tab `Balas Otomatis`**: Kelola pesan balasan otomatis WA Bot dan uji coba langsung lewat kotak **Simulasi Live** (misal ketik `cek zahira` atau `assalamualaikum`) sebelum disebarkan ke siswa/orang tua.
- **Saklar Akses AniBot AI Siswa**: Klik tombol bulat **`✨ AniBot AI`** di pojok kanan bawah Portal Admin — di bagian atas jendela tersedia tombol **Aktifkan / Matikan di Siswa**. Secara default berstatus **OFF (Khusus Guru & Admin)** agar layar siswa bersih dan kuota AI terjamin untuk guru.

---

## 6. Panduan Orang Tua / Wali (Cek Progres via WhatsApp)

Orang Tua/Wali **tidak perlu menginstal aplikasi atau membuat akun** untuk memantau perkembangan tugas putra-putrinya di SMKN 4 Malang. Cukup kirim pesan WhatsApp ke **Nomor Resmi WA Bot AniTrack Jurusan Animasi**:

### Daftar Perintah WhatsApp Bot
| Pesan yang Diketik | Fungsi |
|---|---|
| `cek <nama anak>` *(contoh: `cek zahira`)* | Menampilkan laporan lengkap anak: status tugas Project Tracker, deadline yang mendekati/terlambat, serta progres **Project Update per tahapan** & catatan revisi. |
| `cek` *(dari nomor WA siswa sendiri)* | Menampilkan progres milik siswa pemilik nomor tersebut secara otomatis. |
| `tugas` / `deadline` | Menampilkan daftar tugas & batas waktu terdekat. |
| `menu` / `bantuan` | Menampilkan panduan singkat semua perintah WA Bot. |
| `assalamualaikum` / `halo` / `permisi` / `selamat pagi` | Bot otomatis membalas salam ramah disertai panduan perintah `cek <nama>`. |

---

## 7. Panduan Operasional WA Bot PC Kantor (Operator Lab)

WA Bot dijalankan di PC Kantor/Lab Jurusan (folder `wa-bot/`) menggunakan WhatsApp Web (Baileys, gratis tanpa biaya langganan):

1. **Menjalankan Bot (Mode Normal dengan Jendela Terminal)**:  
   Klik ganda file **`wa-bot\jalankan-wa-bot.bat`**.
2. **Menjalankan Bot Tanpa Jendela (Mode Senyap di Latar Belakang)**:  
   Klik ganda **`wa-bot\jalankan-senyap.vbs`**.
3. **Menyalakan Otomatis Saat PC Dihidupkan (Autostart Windows)**:  
   Jalankan 1x **`wa-bot\pasang-autostart-windows.bat`**.
4. **Scan QR WhatsApp (1x Saja saat Awal)**:  
   Buka browser PC → kunjungi `http://127.0.0.1:3001` → pindai kode QR menggunakan menu *Perangkat Tertaut* di HP WhatsApp Bot.
5. **Menghentikan Bot**:  
   Klik ganda **`wa-bot\hentikan-wa-bot.bat`**.
6. **Aturan Keamanan Anti-Ban WhatsApp**:
   - Gunakan kartu SIM yang sudah melewati masa **warm-up 5–7 hari** (dipakai chat manual wajar) sebelum broadcast massal.
   - Bot sudah dilengkapi **Mode Ekstra Aman**: simulasi mengetik 2–4 detik, jeda acak 25–45 detik antar pesan, dan cooldown otomatis 3 menit setiap 10 pesan.

---

## 8. Tanya Jawab & Solusi Cepat (FAQ)

- **T: Siswa/Guru lupa password login, bagaimana solusinya?**  
  **J:** Klik tombol **Lupa password?** di halaman Login (`index.html`). Tersedia 2 jalur: **(1) OTP WhatsApp Otomatis** (masukkan username & nomor WA terdaftar → terima kode OTP 6 digit di WA saat WA Bot aktif → langsung ganti password sendiri), atau **(2) Minta Reset ke Admin (24/7)** (ajukan password baru → notifikasi push instan langsung masuk ke HP Superadmin → Superadmin cukup 1 klik **Setujui** di Portal Admin).
- **T: Notifikasi HP Android tidak berbunyi saat aplikasi ditutup?**  
  **J:** Pastikan (1) siswa sudah menginstal APK Android resmi versi terbaru, (2) izin Notifikasi AniTrack di Setelan HP sudah **Aktif**, dan (3) sudah login 1x lalu klik **🔔 Tes Notifikasi HP** di menu *Akun Saya* untuk memastikan status *"Push FCM terkirim"*.
- **T: Apakah siswa harus instal ulang APK tiap kali ada fitur baru?**  
  **J:** **Tidak perlu.** Seluruh pembaruan fitur & tampilan web otomatis tampil di HP berkat *Silent Auto-Refresh*. Kalaupun ada pembaruan mesin Android, cukup 1 ketuk tombol **Perbarui** di dalam aplikasi tanpa uninstall dan tetap login.
- **T: Guru tidak bisa membuka Link Google Drive tugas siswa (Minta Akses / Access Denied)?**  
  **J:** Minta siswa membuka folder Google Drive Project-nya → klik **Bagikan (Share)** → ubah Akses Umum dari *Dibatasi* menjadi **Siapa saja yang memiliki link (Pelihat / Viewer)**.
- **T: Kenapa skor KPI siswa masih 0 di awal semester?**  
  **J:** Skor KPI dihitung jujur dari aktivitas nyata (setoran Daily Task, Materi selesai, dan tugas Project yang sudah dibuat). Indikator yang belum ada tugas/materinya ditandai `—` agar tidak menggelembungkan nilai, dan skor otomatis terisi begitu aktivitas pembelajaran berjalan.
- **T: Guru PJ Sub-Konsentrasi tidak bisa mengedit kolom siswa dari sub-konsentrasi lain?**  
  **J:** Itu fitur keamanan resmi AniTrack: tiap Guru PJ hanya dapat mengedit Project Update sesuai Sub-Konsentrasi yang diampunya (Superadmin memiliki akses lintas semua sub-konsentrasi).

---

*Disusun untuk Jurusan Animasi — SMKN 4 Malang • Sistem Monitoring AniTrack*
