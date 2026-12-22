-- ============================================================================
-- ANITRACK — RLS GALERI KARYA FINAL (karya.html & Kurasi Guru Pembimbing)
-- Jalankan 1x di Supabase Dashboard -> SQL Editor (aman dijalankan ulang / idempotent).
-- 1. Mengizinkan pengunjung publik (DUDI/industri, orang tua, pameran, PPDB) membaca
--    HANYA key 'showcase_gallery_v1' pada tabel app_settings tanpa login.
-- 2. Mengizinkan Guru Pembimbing & Admin (anitrack_is_staff) menambah, mengedit,
--    dan mengkurasi (Publik/Draft) karya pada key 'showcase_gallery_v1'.
-- Seluruh key & tabel privat lainnya (token, WA config, nilai, absensi, profil) tetap terkunci!
-- ============================================================================

DROP POLICY IF EXISTS "app_settings_public_showcase_read" ON public.app_settings;
CREATE POLICY "app_settings_public_showcase_read" ON public.app_settings
    FOR SELECT TO anon, authenticated
    USING (key = 'showcase_gallery_v1');

DROP POLICY IF EXISTS "app_settings_staff_showcase_write" ON public.app_settings;
CREATE POLICY "app_settings_staff_showcase_write" ON public.app_settings
    FOR ALL TO anon, authenticated
    USING (public.anitrack_is_staff() AND key = 'showcase_gallery_v1')
    WITH CHECK (public.anitrack_is_staff() AND key = 'showcase_gallery_v1');
