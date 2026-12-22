# AniTrack — Project Memory & Konteks Lintas PC

Dokumen ini menjadi ringkasan konteks proyek **AniTrack (SMKN 4 Malang — Jurusan Animasi)** agar saat berpindah komputer (PC Rumah ↔ PC Sekolah), Antigravity langsung memahami seluruh arsitektur, keputusan desain, dan status fitur tanpa perlu penjelasan ulang.

---

## 1. Informasi Utama Proyek
- **Repositori GitHub**: `https://github.com/Hargunt0911/anitrack` (branch `main`, deploy otomatis ke GitHub Pages).
- **Domain Live**: `https://anitrack.republikanimasi.my.id`
- **APK Android (Download Langsung)**: `https://github.com/Hargunt0911/anitrack/releases/latest/download/AniTrack-Android.apk`
- **Backend Database**: Supabase (`https://izgcmhsobexicceqklqm.supabase.co`).
- **Identitas Git Commit**:
  - `user.name`: `Hargunt0911`
  - `user.email`: `119555620+Hargunt0911@users.noreply.github.com`

---

## 2. Struktur File Utama
- **Portal Web (5 Halaman)**:
  - `index.html` — Halaman Login (persistent 1x login via `localStorage` + RPC `anitrack_login` + tombol *Pasang Aplikasi* + tautan cepat *Galeri Karya* & *Buku Panduan*).
  - `karya.html` — **Galeri Portofolio Karya Publik (Tanpa Login)** untuk DUDI/industri, orang tua, pameran, & PPDB, memuat karya terkurasi dari `app_settings.showcase_gallery_v1` lengkap dengan pencarian, filter 2D/3D/subkon, lightbox embed YouTube, dan deep-link `?karya=<id>`.
  - `admin.html` — Portal **Superadmin & Admin Operasional** (menu terpisah: *KPI Siswa*, *Pengingat Pagi WA*, *Balas Otomatis WA + Simulasi Live `cek zahira`*, *Drive & Export*, *Plotting Akun*, dll.).
  - `pembimbing.html` — Portal **Guru Pembimbing / PJ Sub-Konsentrasi** (termasuk *KPI Siswa* bimbingan & rapor PDF).
  - `siswa.html` — Portal **Siswa** (Daily Task gate, Materi, Project Tracker, Project Update per Tugas Project + Catatan Revisi per tahapan, Akun Saya).
  - *(Pemantauan Orang Tua/Wali dilakukan langsung via **WhatsApp Bot** dengan perintah `cek <nama/username>`, halaman `pantau.html` dihapus agar tidak duplikat.)*
- **Core & PWA**:
  - `anitrack-core.js` — Engine bersama: autentikasi token sesi `x-anitrack-session`, Dark/Light mode (`color-scheme` + native status bar sync), Mobile UI responsive polish, Mobile Card 1-Tap Editor untuk *Project Update* per Tugas Project + *Catatan Revisi per tahapan*, PDF rapor, PWA installer.
  - `manifest.json` & `sw.js` — Dukungan PWA untuk **iPhone (Safari → Share → Tambahkan ke Layar Utama)** dan Android Chrome/APK WebView (Network-First + `cache: 'no-cache'` untuk HTML/JS + **Silent Foreground Auto-Refresh** saat `sw.js` diperbarui tanpa mengganggu saat mengetik).
- **Aplikasi Android (`.apk`)**:
  - `mobile-app/capacitor.config.json` — Membungkus langsung `https://anitrack.republikanimasi.my.id` (update web otomatis tampil di APK tanpa instal ulang; link WA/Drive membuka aplikasi bawaan HP).
  - `mobile-app/scripts/prepare-assets.mjs` — Membuat ikon aplikasi PNG transparan murni (full-scale 100%, tanpa frame putih/hitam), splash logo 1:1 anti-gepeng, serta ikon notifikasi full-color + siluet status bar dari `logo-anitrack.png`.
  - `mobile-app/scripts/patch-android.mjs` — Memasang splash XML 1:1 + Android 12+ SplashScreen API, mematikan Force Dark WebView, menambahkan `AniTrackNative` JS bridge (`setTheme`, `setSession`, `clearSession`, `showNotification`, `testNotification`, `getAppVersionCode`, `getAppVersionName`, `checkAppUpdate`, `downloadAndInstallUpdate`), izin `REQUEST_INSTALL_PACKAGES` + `FileProvider` `cache-path` untuk **In-App 1-Tap APK Auto-Updater**, tombol Back Android, serta `AniTrackNotifWorker.java` (`WorkManager` 15 menit di background dengan header `x-anitrack-session` untuk pengumuman, revisi Project Update `by_task`, ACC/revisi tugas, dan pengingat **Deadline H-2, H-1, Hari-H** 1x/hari).
  - `.github/workflows/build-android-apk.yml` — Auto-build `AniTrack-Android.apk` + metadata `android-version.json` di GitHub Actions & otomatis publish ke GitHub Releases (`android-latest`, mendukung Release Keystore permanen 25 tahun + auto-increment `versionCode`) serta **otomatis unggah/perbarui `AniTrack-Android.apk` ke Google Drive** (subfolder `Aplikasi Android (APK)` via Google Apps Script `sync_apk_release` + GitHub Secret `GDRIVE_GAS_URL`, memakai in-place PATCH agar link file tetap sama).
- **WhatsApp Bot Lokal PC Kantor (Tanpa Docker)**:
  - `wa-bot/index.js` — Baileys WA Bot dengan Web Panel QR lokal (`http://127.0.0.1:3001`), Mode Ekstra Aman Anti-Ban (typing 2–4 dtk, delay acak 25–45 dtk, cooldown 3 mnt / 10 pesan), pengingat pagi 07:00 WIB (**default: khusus siswa TERLAMBAT melewati deadline**), **pelacak Centang 2 (`DELIVERY_ACK`) & Dibaca (`READ`) real-time** ke `wa_notification_logs` + **notifikasi laporan otomatis ke WA Admin `081259699623`** bila gagal / belum Centang 2 setelah 2 menit, pengirim OTP Lupa Password otomatis (6 detik), anti-crash & auto-retry internet 10 detik, serta balas otomatis chat pribadi (`assalamualaikum`, `permisi`, `selamat pagi`, `halo`, `menu`, `siap`, `cek`, `cek <nama>`, `tugas`, `deadline`). Mendukung `SUPABASE_SERVICE_ROLE_KEY` di file lokal `wa-bot/.env` (gitignored).
  - Helper Windows: `wa-bot/jalankan-wa-bot.bat`, `wa-bot/jalankan-senyap.vbs`, `wa-bot/hentikan-wa-bot.bat`, `wa-bot/pasang-autostart-windows.bat`.
- **Keamanan Database**:
  - `supabase-security-hardening.sql` — Auto-hash password Bcrypt (`pgcrypto`), pencabutan izin baca kolom `pin_or_password`, tabel sesi server `app_sessions`, RPC (`anitrack_login`, `anitrack_verify_session`, `anitrack_logout`, `anitrack_parent_watch`), dan Row Level Security (RLS) ketat di semua tabel.
  - `SECURITY-SETUP.md` — Panduan 3 langkah aktivasi keamanan Supabase, `service_role` untuk WA Bot, dan Release Keystore APK.

---

## 3. Keputusan Desain & Preferensi Pengguna (Wajib Dipertahankan)
1. **Tanpa Telegram**: Seluruh pengingat & berbagi link **khusus WhatsApp saja** (jangan tambahkan kembali opsi Telegram).
2. **Bebas Duplikasi Informasi**: Setiap role memiliki tampilan bersih tanpa kartu/KPI dobel.
3. **Pembagian Role Ketat**:
   - **Superadmin**: akses penuh termasuk *Manajemen Akun* & *URL Google Apps Script*.
   - **Admin Operasional** (`app_settings.admin_role_ids`): bisa akses *Drive & Export*, *Pengingat Pagi*, *Balas Otomatis*, *Plotting*, tetapi tidak bisa mengelola akun/GAS URL.
   - **Pembimbing**: fokus bimbingan, *Project Tracker*, dan *Project Update* (edit sesuai PJ Subkon).
4. **Prioritas Mobile Smartphone (Android APK & iPhone PWA)**:
   - Login cukup **1x saja** (tersimpan di `localStorage` + `SharedPreferences` Android).
   - **Project Update Terpisah per Tugas Project**: Setiap **Tugas Project** dari *Project Tracker* memiliki papan tahapan Project Update, status (`None | WIP | Revisi | Done`), catatan revisi per tahapan, dan Notes PJ Subkon sendiri (disimpan di `proj_checklist_cols.by_task["<taskId>::<subconc>"]` & `proj_checklist_row::<studentId>.by_task["<taskId>"]` dengan fallback data lama). Di HP memakai **Mode Kartu 1-Ketuk**, serta tampil terkelompok per Tugas Project di Portal Siswa, PDF Rapor, Export Excel, dan WA Bot (termasuk cek oleh Orang Tua via WA `cek <nama>`).
   - **Ikon Aplikasi Android**: PNG transparan murni penuh 100% (tanpa bingkai putih/kotak adaptive), splash screen rasio 1:1 (anti-gepeng), notifikasi memakai logo AniTrack full-color.
   - **iPhone**: memakai jalur resmi gratis **PWA Safari (Share → Tambahkan ke Layar Utama)**.

---

## 4. Checklist Status Saat Pindah ke PC Sekolah
- [x] Website responsif Android/iPhone + PWA (`manifest.json`, `sw.js`).
- [x] APK Android auto-build di GitHub Actions (ikon transparan penuh, splash 1:1, Dark/Light mode native, login 1x, notifikasi HP background `WorkManager` + logo AniTrack).
- [x] Project Update Mode Kartu 1-Ketuk + Catatan Revisi khusus per tahapan di semua role.
- [x] Penghapusan penuh opsi Telegram (hanya WhatsApp).
- [x] Skrip keamanan `supabase-security-hardening.sql` & dukungan sesi token di Web + APK + WA Bot.
- [x] **Aktivasi 1x di Supabase**: Terverifikasi aktif di database live (`112/112` password sudah Bcrypt, kolom `pin_or_password` dicabut dari `anon`, tabel `app_sessions`, RPC `anitrack_*`, dan RLS ketat aktif).
- [x] **Patch kecil 1x di Supabase SQL Editor**: Policy lama `Allow all on student_material_progress` ditutup, `EXECUTE` trigger `anitrack_hash_password_trigger()` dicabut dari publik, dan hak `service_role` di semua tabel `public` dipastikan aktif.
- [x] **Setup WA Bot di PC Sekolah**: Dependensi (`wa-bot/node_modules`) & `wa-bot/.env` (`SUPABASE_SERVICE_ROLE_KEY`) sudah terverifikasi tembus HTTP 200 ke semua 7 tabel Supabase — tinggal jalankan `wa-bot/jalankan-wa-bot.bat` setelah SIM selesai warm-up 5–7 hari.
- [x] **Release Keystore APK Android**: 4 GitHub Secrets Release Keystore (25 tahun, file cadangan lokal di luar repo `E:\Project\anitrack-release.jks`) + auto-increment `versionCode` sudah terpasang dan **build Release APK hijau** di GitHub Actions — update APK ke depan tinggal menimpa (**Update**) tanpa Uninstall & tanpa login ulang.
- [x] **Firebase Cloud Messaging (FCM) Push Instan**: Project Firebase `anitrack-smkn4`, tabel `user_push_tokens` + RPC + 5 job `pg_cron` (4 slot deadline `06:30`, `11:30`, `15:00`, `19:30 WIB` dengan 7 variasi personal/minggu & Mode Teror 4x/hari untuk telat > 7 hari + 1 slot **Daily Task `08:00 WIB` Senin–Jumat** dengan 7 variasi acak khusus siswa yang belum mengisi hari itu), Supabase Edge Function `send-fcm-push` v11, dan `AniTrackFirebaseService.java` di APK Android — notifikasi langsung masuk < 2 detik walau aplikasi ditutup total & layar HP terkunci.
- [x] **AniBot AI & AI Asisten Guru (Google Gemini + Cadangan Groq)**: Tabel `ai_usage_logs` (kuota 60/hari guru/admin, 15/hari siswa + jeda 5 detik), Supabase Edge Function `anitrack-ai` v7 (`gemini-3.5-flash-lite` + fallback + kunci server-side `app_settings.anibot_student_enabled` default `false`), widget side-chatbot mengambang dengan ikon maskot `anibot-icon.png` + saklar ON/OFF akses siswa di panel Admin, tombol `✨ Rapikan dengan AI` di modal revisi guru, dan tombol `✨ Analisis AI` di detail KPI siswa. *(Saat ini dinonaktifkan sementara via saklar master `ANIBOT_FEATURE_ENABLED = false` di `anitrack-core.js` sesuai permintaan pengguna.)*
- [x] **Lupa Password Hybrid (OTP WA Bot + Persetujuan Admin 24/7)**: Tabel `password_reset_requests` (RLS terkunci `service_role`, Bcrypt via `anitrack_bcrypt_hash`), Edge Function `password-reset` (`bot_status`, `request_otp`, `verify_otp`, `request_admin`, `list_pending`, `resolve_admin` + push notif FCM instan ke HP Superadmin & user), poller OTP 6 detik + heartbeat di `wa-bot/index.js`, modal Lupa Password 2-tab di `index.html`, dan banner persetujuan 1-klik + tombol WA di Portal Superadmin (`anitrack-core.js`).
- [x] **Schedule Timeline Terintegrasi Project Tracker + Export Excel Berwarna (`ExcelJS`)**: Menyatu sebagai sub-tab **`📅 Schedule Timeline`** di dalam menu `Project Tracker` (`siswa.html`, `pembimbing.html`, `admin.html`) agar bebas duplikasi menu/tombol. Daftar tugas & deadline otomatis mengikuti `project_tasks` (+ dukungan opsional **`Tanggal Mulai (YYYY-MM-DD)`** di form tambah/edit tugas, **`📥 Format Excel`**, dan **`📤 Import Excel`** yang tersimpan di `proj_task_files::schedule_map`), dan status penyelesaian di Timeline otomatis mengikuti saat siswa klik **`Laporkan Tugas Selesai`** (`menunggu_review` / `selesai`) tanpa perlu menunggu ACC guru (serta tetap menampilkan status ACC/Revisi guru dan progres Tahapan Subkon pada detail pop-up). Siswa & Pembimbing dapat langsung **Export Excel (`.xlsx`) terformat berwarna** via `ExcelJS` (individu: KOP SMKN 4 Malang + blok warna Gantt mingguan `W1..Wn` + Detail & Catatan; guru/admin: **`📊 Export Rekap Kelas (.xlsx)`** berisi Sheet 1 Matriks Siswa × Tugas berwarna + Sheet 2 Ringkasan Per Tugas) maupun **Cetak PDF** bergrafik mini-Gantt.
- [x] **Persistensi Halaman Saat Refresh (URL Hash + Session/Local Storage)**: Refresh di tab mana pun (`#projects`, `#projects/timeline`, `#projects/timeline/<studentId>`, `#checklist`, `#kpi`, dll.) tetap mempertahankan posisi tab, sub-tab Schedule Timeline, dan siswa yang sedang dilihat.
- [x] **Galeri Portofolio Karya Publik (`karya.html`) + Kurasi Pembimbing/Admin (`supabase-public-showcase-rls.sql`)**: Halaman publik tanpa login yang menampilkan karya berstatus **Publik** dari `app_settings.showcase_gallery_v1` lengkap dengan filter 2D/3D/subkon, pencarian, lightbox video YouTube, dan tombol bagikan (`?karya=<id>`), tertaut dari `index.html` dan modal Showcase. Di modal Showcase, hanya **Guru Pembimbing & Admin** yang bisa Tambah, **Edit**, dan toggle **Publik / Draft** (siswa hanya melihat karya terbit). *(Perlu menjalankan 1x `supabase-public-showcase-rls.sql` di Supabase SQL Editor untuk membuka baca publik & hak tulis Pembimbing pada `showcase_gallery_v1`.)*
- [x] **Performa Mobile & UI Bersih**: Library berat `ExcelJS` & `SheetJS` diubah menjadi **lazy-load on-demand** (`ensureExcelJsLoaded` / `ensureSheetJsLoaded`) sehingga menghemat ~1,2 MB saat membuka portal/APK; seluruh tombol **Export Excel** disembunyikan pada layar mobile (`hidden md:...`); tombol manual `💬 Ingatkan WA` di Dashboard & Daily Task dihapus sehingga daftar siswa tampil dalam grid 2 kolom yang lebih lega; [panduan.html](panduan.html) telah disinkronkan dengan seluruh fitur terbaru.
