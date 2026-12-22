-- ============================================================================
-- ANITRACK — RLS PUBLIK GALERI KARYA FINAL (karya.html)
-- Jalankan 1x di Supabase Dashboard -> SQL Editor (aman dijalankan ulang / idempotent).
-- Mengizinkan pengunjung publik (industri/DUDI, orang tua, pameran, PPDB) membaca
-- HANYA key 'showcase_gallery_v1' pada tabel app_settings tanpa login.
-- Seluruh key & tabel privat lainnya (token, WA config, nilai, absensi, profil) tetap terkunci!
-- ============================================================================

DROP POLICY IF EXISTS "app_settings_public_showcase_read" ON public.app_settings;

CREATE POLICY "app_settings_public_showcase_read" ON public.app_settings
    FOR SELECT TO anon, authenticated
    USING (key = 'showcase_gallery_v1');
