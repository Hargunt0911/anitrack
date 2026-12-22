-- ============================================================================
-- ANITRACK — AKTIVASI RLS SCHEDULE TIMELINE SISWA (1x RUN DI SUPABASE SQL EDITOR)
-- Aman dijalankan ulang (idempotent).
-- Memungkinkan:
--   1. Siswa membaca & menyimpan Schedule Timeline miliknya sendiri
--      (key = 'student_timeline::<user_id>') tanpa bisa mengubah milik siswa lain.
--   2. Guru Pembimbing & Admin memantau, memberi review/ACC, dan membantu edit
--      Schedule Timeline seluruh siswa.
-- ============================================================================

DROP POLICY IF EXISTS "app_settings_select_scoped" ON public.app_settings;
CREATE POLICY "app_settings_select_scoped" ON public.app_settings
    FOR SELECT TO anon, authenticated
    USING (
        public.anitrack_is_admin()
        OR (
            public.anitrack_is_staff()
            AND key <> 'wa_gateway_config'
        )
        OR (
            public.anitrack_current_user_id() IS NOT NULL
            AND key NOT IN ('wa_gateway_config')
            AND key NOT LIKE 'parent_token::%'
            AND key NOT LIKE 'parent_watch::%'
            AND (
                key NOT LIKE 'proj_checklist_row::%'
                OR key = 'proj_checklist_row::' || public.anitrack_current_user_id()::text
            )
            AND (
                key NOT LIKE 'student_timeline::%'
                OR key = 'student_timeline::' || public.anitrack_current_user_id()::text
            )
        )
    );

DROP POLICY IF EXISTS "app_settings_write_student_timeline" ON public.app_settings;
CREATE POLICY "app_settings_write_student_timeline" ON public.app_settings
    FOR ALL TO anon, authenticated
    USING (
        public.anitrack_current_user_id() IS NOT NULL
        AND key = 'student_timeline::' || public.anitrack_current_user_id()::text
    )
    WITH CHECK (
        public.anitrack_current_user_id() IS NOT NULL
        AND key = 'student_timeline::' || public.anitrack_current_user_id()::text
    );

DROP POLICY IF EXISTS "app_settings_write_mentor" ON public.app_settings;
CREATE POLICY "app_settings_write_mentor" ON public.app_settings
    FOR ALL TO anon, authenticated
    USING (
        public.anitrack_is_staff()
        AND (
            key = 'proj_checklist_cols'
            OR key LIKE 'proj_checklist_row::%'
            OR key LIKE 'proj_fb_log::%'
            OR key LIKE 'proj_task_files::%'
            OR key LIKE 'parent_watch::%'
            OR key LIKE 'parent_token::%'
            OR key LIKE 'proj_archive::%'
            OR key LIKE 'student_timeline::%'
        )
    )
    WITH CHECK (
        public.anitrack_is_staff()
        AND (
            key = 'proj_checklist_cols'
            OR key LIKE 'proj_checklist_row::%'
            OR key LIKE 'proj_fb_log::%'
            OR key LIKE 'proj_task_files::%'
            OR key LIKE 'parent_watch::%'
            OR key LIKE 'parent_token::%'
            OR key LIKE 'proj_archive::%'
            OR key LIKE 'student_timeline::%'
        )
    );
