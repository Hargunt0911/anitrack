(function (global) {
    'use strict';

    const SUPABASE_URL = 'https://izgcmhsobexicceqklqm.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_T9eODcUv7nRBYgN-F24aRg_w-QOzKVu';
    const GOOGLE_DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/1XSLl2xb6-WxrtHNS3SEUrgC2rpLeWdBT?usp=sharing';

    const ROLE_PAGES = {
        student: './siswa.html',
        mentor: './pembimbing.html',
        superadmin: './admin.html'
    };

    const SUBCONCS = [
        '2D Animator',
        '2D Motion Graphic',
        '3D Animator',
        '3D Modeller',
        '3D Motion Graphic'
    ];

    const STATUS_OPTIONS = [
        { value: 'belum_mulai', label: 'Belum Mulai', badge: 'bg-slate-100 text-slate-600 border-slate-200', dot: '#94A3B8' },
        { value: 'sedang_dikerjakan', label: 'Sedang Dikerjakan', badge: 'bg-[#EAF4FF] text-[#0082E6] border-[#CBE5FF]', dot: '#0095FF' },
        { value: 'menunggu_review', label: 'Menunggu Review', badge: 'bg-[#FFF6D6] text-[#C99200] border-[#FDE68A]', dot: '#F7C200' },
        { value: 'revisi', label: 'Revisi', badge: 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]', dot: '#F13B6E' },
        { value: 'selesai', label: 'Selesai', badge: 'bg-[#E3F6F3] text-[#2F8F81] border-[#BBE9E2]', dot: '#4CB6A7' }
    ];

    const TYPE_LABELS = {
        modul_pdf: 'Modul PDF',
        video_youtube: 'Video',
        pdf_dan_video: 'PDF + Video',
        aset_drive: 'Aset Drive',
        tautan_lain: 'Tautan Lain'
    };

    const COURSE_PALETTE = [
        { box: 'bg-[#F7C200] text-white', pill: 'bg-[#FFF6D6] text-[#D19B00] hover:bg-[#F7C200] hover:text-white' },
        { box: 'bg-[#F13B6E] text-white', pill: 'bg-[#FFE7EE] text-[#E62E63] hover:bg-[#F13B6E] hover:text-white' },
        { box: 'bg-[#4CB6A7] text-white', pill: 'bg-[#E2F5F2] text-[#329889] hover:bg-[#4CB6A7] hover:text-white' },
        { box: 'bg-[#1392FF] text-white', pill: 'bg-[#E4F2FF] text-[#0A84F0] hover:bg-[#1392FF] hover:text-white' }
    ];

    const AVATAR_PALETTE = [
        'bg-[#EAF4FF] text-[#0095FF]',
        'bg-[#FFE8EF] text-[#F13B6E]',
        'bg-[#FFF6D6] text-[#D49B00]',
        'bg-[#E3F6F3] text-[#359B8C]'
    ];

    const STAGE_ORDER = { 'Pre-Production': 1, 'Production': 2, 'Post-Production': 3 };

    const SESSION_TOKEN_KEY = 'anitrack_session_token';

    function getSessionToken() {
        try { return localStorage.getItem(SESSION_TOKEN_KEY) || ''; } catch { return ''; }
    }

    function setSessionToken(token) {
        try {
            if (token) localStorage.setItem(SESSION_TOKEN_KEY, String(token));
            else localStorage.removeItem(SESSION_TOKEN_KEY);
        } catch { /* ignore */ }
    }

    function clearSessionToken() {
        try { localStorage.removeItem(SESSION_TOKEN_KEY); } catch { /* ignore */ }
    }

    const anitrackFetch = (url, options = {}) => {
        const tok = getSessionToken();
        if (tok) {
            const headers = new Headers(options.headers || {});
            headers.set('x-anitrack-session', tok);
            options = { ...options, headers };
        }
        return fetch(url, options);
    };

    const supabase = global.supabase
        ? global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            global: { fetch: anitrackFetch }
        })
        : null;

    let toastTimer = null;

    // ==================== AUTH & SESSION (LOGIN SEKALI SAJA — PERSISTENT LOCALSTORAGE + SERVER TOKEN + ANDROID BRIDGE) ====================
    async function sendAniTrackPush(payload = {}) {
        try {
            const tok = getSessionToken();
            if (!tok) return { ok: false, error: 'Belum login' };
            const res = await fetch(`${SUPABASE_URL}/functions/v1/send-fcm-push`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    apikey: SUPABASE_ANON_KEY,
                    'x-anitrack-session': tok
                },
                body: JSON.stringify(payload || {})
            });
            return await res.json().catch(() => ({ ok: res.ok }));
        } catch (err) {
            return { ok: false, error: err?.message || 'Network error' };
        }
    }

    async function registerNativeFcmToken(tokenStr) {
        try {
            const clean = String(tokenStr || '').trim();
            if (!supabase || !clean || clean.length < 20 || !getSessionToken()) return;
            await supabase.rpc('anitrack_register_push_token', { p_token: clean, p_platform: 'android' });
        } catch { /* silent */ }
    }
    global.__onAniTrackFcmToken = registerNativeFcmToken;

    function syncNativeAndroidSession(user) {
        try {
            if (!global.AniTrackNative) return;
            if (user && user.id) {
                if (typeof global.AniTrackNative.setSession === 'function') {
                    global.AniTrackNative.setSession(JSON.stringify({
                        id: user.id,
                        role: user.role || 'student',
                        isAdmin: isAnyAdmin(user),
                        sessionToken: getSessionToken(),
                        full_name: user.full_name || '',
                        class_name: user.class_name || '',
                        sub_concentration: user.sub_concentration || ''
                    }));
                }
                if (typeof global.AniTrackNative.getFcmToken === 'function') {
                    const tok = global.AniTrackNative.getFcmToken();
                    if (tok) registerNativeFcmToken(tok);
                }
            } else if (typeof global.AniTrackNative.clearSession === 'function') {
                global.AniTrackNative.clearSession();
            }
        } catch { /* ignore */ }
    }

    function getUser() {
        try {
            let raw = localStorage.getItem('anitrack_user');
            if (!raw) {
                raw = sessionStorage.getItem('anitrack_user');
                if (raw) {
                    localStorage.setItem('anitrack_user', raw);
                    sessionStorage.removeItem('anitrack_user');
                }
            }
            return JSON.parse(raw || 'null');
        } catch {
            try { return JSON.parse(sessionStorage.getItem('anitrack_user') || 'null'); } catch { return null; }
        }
    }

    function setUser(user) {
        if (user) {
            const str = JSON.stringify(user);
            try { localStorage.setItem('anitrack_user', str); } catch { /* ignore */ }
            try { sessionStorage.removeItem('anitrack_user'); } catch { /* ignore */ }
            syncNativeAndroidSession(user);
        } else {
            clearUser();
        }
    }

    function clearUser() {
        try { localStorage.removeItem('anitrack_user'); } catch { /* ignore */ }
        try {
            sessionStorage.removeItem('anitrack_user');
            sessionStorage.removeItem('anitrack_active_tab_superadmin');
            sessionStorage.removeItem('anitrack_active_tab_mentor');
            sessionStorage.removeItem('anitrack_active_tab_student');
        } catch { /* ignore */ }
        clearSessionToken();
        syncNativeAndroidSession(null);
    }

    const ADMIN_ROLE_IDS_KEY = 'admin_role_ids';

    async function loadAdminRoleIds() {
        if (!supabase) return [];
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', ADMIN_ROLE_IDS_KEY).maybeSingle();
            if (data?.value) {
                const parsed = JSON.parse(data.value);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch { /* silent */ }
        return [];
    }

    async function saveAdminRoleIds(ids = []) {
        if (!supabase) return { error: null };
        const unique = [...new Set((ids || []).filter(Boolean))];
        return supabase.from('app_settings').upsert({
            key: ADMIN_ROLE_IDS_KEY,
            value: JSON.stringify(unique),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    function isTrueSuperadmin(user) {
        return Boolean(user && user.role === 'superadmin');
    }

    function isOperationalAdmin(user) {
        return Boolean(user && user.role !== 'superadmin' && user.is_operational_admin);
    }

    function isAnyAdmin(user) {
        return isTrueSuperadmin(user) || isOperationalAdmin(user);
    }

    function getRolePage(roleOrUser) {
        if (roleOrUser && typeof roleOrUser === 'object') {
            if (roleOrUser.role === 'superadmin' || roleOrUser.is_operational_admin) return './admin.html';
            return ROLE_PAGES[roleOrUser.role] || './index.html';
        }
        if (roleOrUser === 'admin') return './admin.html';
        return ROLE_PAGES[roleOrUser] || './index.html';
    }

    function redirectToRole(roleOrUser) {
        global.location.replace(getRolePage(roleOrUser));
    }

    function requireRole(expectedRole) {
        const user = getUser();
        if (!user || !user.id) {
            global.location.replace('./index.html');
            return null;
        }
        if (expectedRole === 'superadmin') {
            if (user.role !== 'superadmin' && !user.is_operational_admin) {
                global.location.replace(getRolePage(user));
                return null;
            }
            return user;
        }
        if (expectedRole === 'mentor') {
            if (user.role !== 'mentor' || user.is_operational_admin) {
                global.location.replace(getRolePage(user));
                return null;
            }
            return user;
        }
        if (expectedRole && user.role !== expectedRole) {
            global.location.replace(getRolePage(user));
            return null;
        }
        return user;
    }

    function logout() {
        try {
            if (supabase && getSessionToken()) {
                supabase.rpc('anitrack_logout').then(() => {}).catch(() => {});
            }
        } catch { /* ignore */ }
        clearUser();
        global.location.replace('./index.html');
    }

    function confirmLogout() {
        const existing = document.getElementById('logoutConfirmModal');
        if (existing) {
            existing.querySelector('#logoutConfirmCancelBtn')?.focus();
            return;
        }
        const prevOpener = document.activeElement;
        const user = getUser();
        const userName = user?.full_name || user?.username || '';
        const userRole = user ? roleLabel(user) : '';

        const overlay = document.createElement('div');
        overlay.id = 'logoutConfirmModal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'logoutConfirmTitle');
        overlay.className = 'fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4';

        const close = (restoreFocus = true) => {
            if (overlay._cleanup) overlay._cleanup();
            overlay.remove();
            if (restoreFocus && prevOpener && typeof prevOpener.focus === 'function' && document.contains(prevOpener)) {
                try { prevOpener.focus(); } catch { /* ignore */ }
            }
        };

        const onKeyDown = (ev) => {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                close(true);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        overlay._cleanup = () => document.removeEventListener('keydown', onKeyDown);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close(true);
        });

        overlay.innerHTML = `
            <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
                <div class="px-5 pt-6 pb-4 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-[#FFF1F5] text-[#F13B6E] flex items-center justify-center mx-auto mb-3.5">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                    </div>
                    <h3 id="logoutConfirmTitle" class="text-base font-extrabold text-[#1E293B]">Keluar dari AniTrack?</h3>
                    <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        ${userName
                            ? `Anda sedang masuk sebagai <span class="font-bold text-[#1E293B]">${esc(userName)}</span>${userRole ? ` (${esc(userRole)})` : ''}. `
                            : ''}Apakah Anda yakin ingin keluar dari akun ini?
                    </p>
                </div>
                <div class="grid grid-cols-2 gap-2.5 px-5 pb-5 pt-1">
                    <button id="logoutConfirmCancelBtn" type="button"
                        class="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer">
                        Batal
                    </button>
                    <button id="logoutConfirmOkBtn" type="button"
                        class="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F13B6E] hover:bg-[#DC2658] text-white text-xs font-bold shadow-sm transition cursor-pointer">
                        Ya, Keluar
                    </button>
                </div>
            </div>`;

        overlay.querySelector('#logoutConfirmCancelBtn')?.addEventListener('click', () => close(true));
        overlay.querySelector('#logoutConfirmOkBtn')?.addEventListener('click', () => {
            close(false);
            logout();
        });

        document.body.appendChild(overlay);
        requestAnimationFrame(() => {
            overlay.querySelector('#logoutConfirmCancelBtn')?.focus();
        });
    }

    async function syncFreshProfile(userId, onFresh) {
        if (!supabase || !userId) return null;
        // 1. Verifikasi sesi server asli (jika supabase-security-hardening.sql sudah aktif)
        try {
            const { data: verifyRes, error: verifyErr } = await supabase.rpc('anitrack_verify_session');
            if (!verifyErr && verifyRes && typeof verifyRes === 'object') {
                if (verifyRes.ok && verifyRes.user && verifyRes.user.id) {
                    const verified = verifyRes.user;
                    setUser(verified);
                    // Pastikan halaman saat ini sesuai role asli dari server (anti-manipulasi localStorage)
                    const path = (global.location?.pathname || '').toLowerCase();
                    const expectedPage = getRolePage(verified).replace('./', '');
                    if ((path.endsWith('admin.html') && expectedPage !== 'admin.html')
                        || (path.endsWith('pembimbing.html') && expectedPage !== 'pembimbing.html')
                        || (path.endsWith('siswa.html') && expectedPage !== 'siswa.html')) {
                        redirectToRole(verified);
                        return verified;
                    }
                    if (typeof onFresh === 'function') onFresh(verified);
                    return verified;
                }
                // Sesi server tidak valid / belum punya token (sesi lama sebelum upgrade keamanan) -> minta login ulang 1x
                clearUser();
                global.location.replace('./index.html');
                return null;
            }
        } catch { /* fallback jika RPC belum dipasang di Supabase */ }

        // 2. Fallback kompatibilitas sebelum SQL hardening dijalankan
        const [{ data: fresh }, adminIds] = await Promise.all([
            supabase
                .from('profiles')
                .select('id, full_name, username, class_name, sub_concentration, role, mentor_id, avatar_url, whatsapp_number, project_drive_url')
                .eq('id', userId)
                .maybeSingle(),
            loadAdminRoleIds()
        ]);
        if (fresh) {
            fresh.is_operational_admin = fresh.role !== 'superadmin' && adminIds.includes(fresh.id);
            setUser(fresh);
            if (typeof onFresh === 'function') onFresh(fresh);
        }
        return fresh;
    }

    // ==================== FORMAT & UI HELPERS ====================
    function esc(v = '') {
        return String(v)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');
    }

    function initials(name = '') {
        const parts = String(name).trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return 'A2';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }

    function roleLabel(roleOrUser = '') {
        if (roleOrUser && typeof roleOrUser === 'object') {
            if (roleOrUser.role === 'superadmin') return 'SUPERADMIN';
            if (roleOrUser.is_operational_admin) return 'ADMIN';
            if (roleOrUser.role === 'mentor') return 'PEMBIMBING';
            return 'SISWA';
        }
        if (roleOrUser === 'superadmin') return 'SUPERADMIN';
        if (roleOrUser === 'admin') return 'ADMIN';
        if (roleOrUser === 'mentor') return 'PEMBIMBING';
        return 'SISWA';
    }

    function getStartOfTodayIso() {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    }

    function isTodayIso(isoStr) {
        if (!isoStr) return false;
        const d = new Date(isoStr);
        const now = new Date();
        return d.getFullYear() === now.getFullYear() &&
            d.getMonth() === now.getMonth() &&
            d.getDate() === now.getDate();
    }

    function formatDateTime(isoStr) {
        if (!isoStr) return '-';
        try {
            return new Intl.DateTimeFormat('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }).format(new Date(isoStr));
        } catch {
            return isoStr;
        }
    }

    function showToast(msg) {
        const el = document.getElementById('appToast');
        const txt = document.getElementById('appToastText');
        if (!el || !txt) return;
        txt.textContent = msg;
        el.classList.remove('hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
    }

    // ==================== WHATSAPP & PROJECT FILE NAMING HELPERS ====================
    function normalizeWhatsapp(raw) {
        let digits = String(raw || '').replace(/\D/g, '');
        if (!digits) return null;
        if (digits.startsWith('0')) digits = '62' + digits.slice(1);
        else if (digits.startsWith('8')) digits = '62' + digits;
        if (!/^628\d{7,12}$/.test(digits)) return null;
        return digits;
    }

    function formatWhatsappDisplay(wa) {
        const clean = normalizeWhatsapp(wa);
        if (!clean) return '';
        const local = '0' + clean.slice(2);
        return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
    }

    function getWhatsappUrl(wa, text = '') {
        const clean = normalizeWhatsapp(wa);
        if (!clean) return '';
        return `https://wa.me/${clean}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    }

    function renderWhatsappLink(wa, compact = false, prefillText = '') {
        const url = getWhatsappUrl(wa, prefillText);
        if (!url) {
            return compact
                ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-400">WA -</span>`
                : `<span class="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-400">WA belum diisi</span>`;
        }
        const label = compact ? '💬 WA' : `💬 ${formatWhatsappDisplay(wa)}`;
        return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="Chat WhatsApp: ${esc(formatWhatsappDisplay(wa))}"
            class="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#E7F9EE] hover:bg-[#16A34A] text-[#15803D] hover:text-white transition shrink-0">${esc(label)}</a>`;
    }

    function toSlugPascal(str, maxWords = 5, maxLen = 34) {
        const words = String(str || '')
            .replace(/[^a-zA-Z0-9\s]/g, ' ')
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, maxWords);
        if (!words.length) return 'TugasProject';
        const joined = words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
        return joined.slice(0, maxLen);
    }

    function detectSuggestedFileExt(task) {
        const blob = `${task?.title || ''} ${task?.description || ''} ${task?.sub_concentration || ''}`.toLowerCase();
        if (/\b(mp4|mov|video|animasi|animatic|playblast|walk\s*cycle|lipsync|motion|render|compositing|editing|reel)\b/.test(blob)) return '.mp4';
        if (/\b(wav|mp3|audio|sound|dubbing|sfx|musik|scoring|voice\s*over|vo)\b/.test(blob)) return '.wav';
        if (/\b(mp4|mov|video|animasi|animation|blocking|splining|playblast|render|compositing|grading|film|motion|turntable)\b/.test(blob)) return '.mp4';
        if (/\b(aep|after\s*effects)\b/.test(blob)) return '.aep';
        if (/\b(psd|photoshop)\b/.test(blob)) return '.psd';
        if (/\b(zip|rar|texture|asset|aset|pack)\b/.test(blob)) return '.zip';
        if (/\b(blend|fbx|obj|maya|rigging|rig|3d\s*model|modelling|modeling|sculpt|retopo|uv|texturing)\b/.test(blob)) return '.blend';
        if (/\b(pdf|storyboard|script|naskah|treatment|sinopsis|storyline|dokumen|laporan|proposal|concept\s*doc)\b/.test(blob)) return '.pdf';
        if (/\b(png|jpg|jpeg|turnaround|model\s*sheet|character|poster|desain|ilustrasi|background|color\s*script|key\s*art|sheet)\b/.test(blob)) return '.png';
        return '.pdf';
    }

    const PROJECT_FILES_PREFIX = 'proj_task_files::';

    function parseFileSpecsInput(rawInput) {
        if (!rawInput) return [];
        const list = Array.isArray(rawInput)
            ? rawInput
            : String(rawInput).split(/[,;\n]+/);
        const out = [];
        list.forEach((entry) => {
            if (!entry) return;
            if (typeof entry === 'object' && entry.label) {
                const lbl = String(entry.label).trim();
                let ext = String(entry.ext || '').trim().toLowerCase();
                if (ext && !ext.startsWith('.')) ext = `.${ext}`;
                if (lbl) out.push({ label: lbl, ext });
                return;
            }
            const raw = String(entry).trim();
            if (!raw) return;
            const extMatch = raw.match(/(\.[a-z0-9]{2,6})$/i);
            const ext = extMatch ? extMatch[1].toLowerCase() : '';
            const label = (extMatch ? raw.slice(0, -extMatch[1].length) : raw).replace(/[_\-\s]+$/g, '').trim();
            if (label) out.push({ label, ext });
        });
        return out;
    }

    const PROJECT_SCHEDULE_MAP_KEY = `${PROJECT_FILES_PREFIX}schedule_map`;

    function parseTaskFilesMap(rows) {
        const map = {};
        (rows || []).forEach((r) => {
            if (!r?.key || !r.key.startsWith(PROJECT_FILES_PREFIX)) return;
            if (r.key === PROJECT_SCHEDULE_MAP_KEY) return;
            const taskId = r.key.slice(PROJECT_FILES_PREFIX.length);
            if (!taskId) return;
            try {
                const parsed = JSON.parse(r.value || '[]');
                const normalized = parseFileSpecsInput(parsed);
                if (normalized.length) map[taskId] = normalized;
            } catch { /* ignore */ }
        });
        return map;
    }

    function parseTaskScheduleMap(rows) {
        const row = (rows || []).find((r) => r?.key === PROJECT_SCHEDULE_MAP_KEY);
        if (!row?.value) return {};
        try {
            const parsed = JSON.parse(row.value || '{}');
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch {
            return {};
        }
    }

    async function loadTaskScheduleMap() {
        try {
            const { data } = await supabase
                .from('app_settings')
                .select('value')
                .eq('key', PROJECT_SCHEDULE_MAP_KEY)
                .maybeSingle();
            if (!data?.value) return {};
            const parsed = JSON.parse(data.value || '{}');
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch {
            return {};
        }
    }

    async function saveTaskStartDate(taskId, startYmd) {
        if (!taskId) return { ok: false };
        const curMap = await loadTaskScheduleMap();
        const clean = String(startYmd || '').trim().slice(0, 10);
        if (clean) curMap[taskId] = clean;
        else delete curMap[taskId];
        const { error } = await supabase.from('app_settings').upsert({
            key: PROJECT_SCHEDULE_MAP_KEY,
            value: JSON.stringify(curMap),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
        if (error) return { ok: false, error: error.message };
        return { ok: true, map: curMap };
    }

    function autoSplitMultiFileSpecs(task) {
        const rawTitle = String(task?.title || '').trim();
        if (!rawTitle) return [];
        const parts = rawTitle
            .split(/\s*(?:,|&|\+|\/|\bdan\b)\s*/i)
            .map((p) => p.replace(/^[\d.)\s-]+/, '').trim())
            .filter((p) => p.replace(/[^a-zA-Z0-9]/g, '').length >= 3);
        if (parts.length >= 2 && parts.length <= 6) {
            return parts.map((p) => ({ label: p, ext: '' }));
        }
        return [];
    }

    function buildProjectFileNaming(task, student = null, customFiles = null) {
        const stageShortMap = {
            'Pre-Production': 'PreProd',
            'Production': 'Prod',
            'Post-Production': 'PostProd'
        };
        const stageTag = stageShortMap[task?.pipeline_stage] || 'Project';
        const classTag = student?.class_name
            ? String(student.class_name).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
            : 'XANIA';
        const studentTag = student?.full_name
            ? toSlugPascal(student.full_name, 2, 22)
            : 'NamaSiswa';

        const customSpecs = parseFileSpecsInput(customFiles);
        const isCustom = customSpecs.length > 0;
        const autoSpecs = isCustom ? [] : autoSplitMultiFileSpecs(task);
        const specs = isCustom
            ? customSpecs
            : (autoSpecs.length ? autoSpecs : [{ label: task?.title || 'Tugas', ext: '' }]);

        const files = specs.map((sp) => {
            const slug = toSlugPascal(sp.label || 'File', 4, 30);
            const ext = sp.ext || detectSuggestedFileExt({
                title: sp.label,
                pipeline_stage: task?.pipeline_stage,
                description: isCustom || autoSpecs.length ? sp.label : (task?.description || '')
            });
            const pattern = `[Kelas]_[NamaSiswa]_${stageTag}_${slug}${ext}`;
            const exampleBase = `${classTag}_${studentTag}_${stageTag}_${slug}`;
            const exampleFull = `${exampleBase}${ext}`;
            return { label: sp.label, slug, ext, pattern, exampleBase, exampleFull };
        });

        const primary = files[0];
        const multiHintExamples = [
            `${primary.exampleBase}_01${primary.ext}`,
            `${primary.exampleBase}_02${primary.ext}`
        ];
        return {
            stageTag,
            taskTag: primary.slug,
            ext: primary.ext,
            pattern: primary.pattern,
            exampleBase: primary.exampleBase,
            exampleFull: primary.exampleFull,
            isCustom,
            isMulti: files.length > 1,
            files,
            multiHintExamples
        };
    }

    async function copyTextToClipboard(text, successMsg) {
        if (!text) return;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showToast(successMsg || `Disalin: ${text}`);
        } catch {
            showToast(`Salin manual: ${text}`);
        }
    }
    global.copyProjectFileName = function (name) {
        copyTextToClipboard(name, `Contoh nama file disalin: ${name}`);
    };

    const DEFAULT_WA_TEMPLATE = [
        'Selamat pagi *{nama}* ({kelas}) 👋',
        'Berikut pengingat progres Project *AniTrack — Jurusan Animasi SMKN 4 Malang*:',
        '',
        '{daftar_tugas}',
        '{project_update}',
        '📌 Segera unggah progres terbaru kamu ke Folder Google Drive Project (sesuai contoh penamaan), lalu klik *Laporkan Tugas Selesai* di portal AniTrack. Semangat berkarya! 🚀',
        '{pembimbing}',
        '{link_anitrack}'
    ].join('\n');

    function renderWaReminderMessage(template, vars = {}) {
        const raw = (template && String(template).trim()) ? String(template) : DEFAULT_WA_TEMPLATE;
        const map = {
            nama: vars.nama || 'Siswa',
            kelas: vars.kelas || 'Siswa Animasi',
            subkonsentrasi: vars.subkonsentrasi || 'Animasi',
            daftar_tugas: vars.daftar_tugas || '-',
            tugas_terlambat: vars.tugas_terlambat || '',
            tugas_mendekati: vars.tugas_mendekati || '',
            project_update: vars.project_update || '',
            pembimbing: vars.pembimbing || '',
            link_anitrack: vars.link_anitrack || ''
        };
        const hasTaskToken = /\{(daftar_tugas|tugas_terlambat|tugas_mendekati)\}/i.test(raw);
        const hasProjectUpdateToken = /\{project_update\}/i.test(raw);
        const hasMentorToken = /\{pembimbing\}/i.test(raw);
        const hasLinkToken = /\{link_anitrack\}/i.test(raw);
        let rendered = raw.replace(/\{(nama|kelas|subkonsentrasi|daftar_tugas|tugas_terlambat|tugas_mendekati|project_update|pembimbing|link_anitrack)\}/gi, (_, k) => {
            return map[String(k).toLowerCase()] ?? '';
        });
        // Jika admin hanya menulis kalimat pembuka/salam tanpa placeholder tugas/project_update, sistem otomatis melampirkan rinciannya
        const autoExtra = [];
        if (!hasTaskToken && map.daftar_tugas && map.daftar_tugas !== '-') autoExtra.push(map.daftar_tugas);
        if (!hasProjectUpdateToken && map.project_update) autoExtra.push(map.project_update);
        if (!hasMentorToken && map.pembimbing) autoExtra.push(map.pembimbing);
        if (!hasLinkToken && map.link_anitrack) autoExtra.push(map.link_anitrack);
        if (autoExtra.length) rendered = `${rendered.trim()}\n\n${autoExtra.join('\n')}`;
        return rendered.replace(/\n{3,}/g, '\n\n').trim();
    }

    // ==================== WEEKLY PROJECT UPDATE HELPERS ====================
    const PROJECT_WEEKLY_PREFIX = 'proj_weekly::';

    function getWeekKey(dateInput = new Date()) {
        const d = dateInput instanceof Date ? new Date(dateInput.getTime()) : new Date(dateInput);
        const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        const dayNum = target.getUTCDay() || 7;
        target.setUTCDate(target.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
        const weekNum = Math.ceil((((target - yearStart) / 86400000) + 1) / 7);
        return `${target.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
    }

    function getWeekRangeInfo(weekKey) {
        const m = String(weekKey || '').match(/^(\d{4})-W(\d{2})$/);
        if (!m) return getWeekRangeInfo(getWeekKey());
        const year = Number(m[1]);
        const weekNum = Number(m[2]);
        const jan4 = new Date(Date.UTC(year, 0, 4));
        const jan4Day = jan4.getUTCDay() || 7;
        const monday = new Date(jan4.getTime() + ((weekNum - 1) * 7 - (jan4Day - 1)) * 86400000);
        const sunday = new Date(monday.getTime() + 6 * 86400000);
        const fmtShort = (dt) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(dt);
        const startYmd = monday.toISOString().slice(0, 10);
        const endYmd = sunday.toISOString().slice(0, 10);
        const isCurrent = getWeekKey() === `${year}-W${String(weekNum).padStart(2, '0')}`;
        const label = `Minggu ${weekNum} (${fmtShort(monday)} – ${fmtShort(sunday)} ${sunday.getUTCFullYear()})${isCurrent ? ' • Minggu Ini' : ''}`;
        return { weekKey: `${year}-W${String(weekNum).padStart(2, '0')}`, weekNum, year, startDate: startYmd, endDate: endYmd, isCurrent, label };
    }

    function getRecentWeekKeys(count = 8, extraKeys = []) {
        const set = new Set();
        const now = new Date();
        for (let i = 0; i < count; i++) {
            const dt = new Date(now.getTime() - i * 7 * 86400000);
            set.add(getWeekKey(dt));
        }
        (extraKeys || []).forEach((k) => {
            if (/^\d{4}-W\d{2}$/.test(String(k || ''))) set.add(String(k));
        });
        return [...set].sort((a, b) => b.localeCompare(a));
    }

    function makeWeeklyUpdateKey(weekKey, projectTaskId, studentId) {
        return `${PROJECT_WEEKLY_PREFIX}${weekKey}::${projectTaskId}::${studentId}`;
    }

    function parseWeeklyUpdateRows(rows = []) {
        const list = [];
        (rows || []).forEach((r) => {
            if (!r?.key || !String(r.key).startsWith(PROJECT_WEEKLY_PREFIX)) return;
            try {
                const parsed = JSON.parse(r.value || '{}');
                const parts = String(r.key).split('::');
                list.push({
                    key: r.key,
                    week_key: parsed.week_key || parts[1] || '',
                    project_task_id: parsed.project_task_id || parts[2] || '',
                    student_id: parsed.student_id || parts[3] || '',
                    progress_percent: Math.min(100, Math.max(0, Number(parsed.progress_percent || 0))),
                    summary: parsed.summary || '',
                    blockers: parsed.blockers || '',
                    proof_image: parsed.proof_image || '',
                    proof_url: parsed.proof_url || '',
                    mentor_note: parsed.mentor_note || '',
                    checked_by: parsed.checked_by || null,
                    checked_by_name: parsed.checked_by_name || '',
                    checked_at: parsed.checked_at || null,
                    updated_at: parsed.updated_at || r.updated_at || null
                });
            } catch { /* ignore malformed entry */ }
        });
        list.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
        return list;
    }

    // ==================== LENCANA EMAS, KETEPATAN, RIWAYAT CATATAN, WALI KELAS & ARSIP ====================
    const PROJECT_FB_LOG_PREFIX = 'proj_fb_log::';
    const PROJECT_ARCHIVE_PREFIX = 'proj_archive::';
    const HOMEROOM_MAP_KEY = 'homeroom_teachers_map';
    const SUBCONC_PJ_MAP_KEY = 'subconc_pj_map';
    const CHECKLIST_COLS_KEY = 'proj_checklist_cols';
    const CHECKLIST_ROW_PREFIX = 'proj_checklist_row::';
    const GLOBAL_ANNOUNCEMENT_KEY = 'global_announcement';

    const DEFAULT_CHECKLIST_COLS = ['Compose & Audio Video', 'Grading', 'Final Film + Credit Title'];
    const CHECKLIST_STATUS_OPTIONS = [
        { value: 'none', label: 'None', short: 'None', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
        { value: 'wip', label: 'WIP', short: 'WIP', cls: 'bg-[#FFF6D6] text-[#B45309] border-[#FDE68A]' },
        { value: 'revisi', label: 'Revisi', short: 'Revisi', cls: 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]' },
        { value: 'done', label: 'Done', short: 'Done', cls: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' }
    ];

    function normalizeChecklistStatus(raw) {
        const v = String(raw || '').trim().toLowerCase();
        if (v === 'done' || v === 'selesai' || v === 'acc') return 'done';
        if (v === 'revisi' || v === 'revision') return 'revisi';
        if (v === 'wip' || v === 'proses' || v === 'in progress' || v === 'sedang_dikerjakan') return 'wip';
        return 'none';
    }

    function getJakartaYmd(dateInput = new Date()) {
        try {
            const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
            if (isNaN(dt.getTime())) return '';
            return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(dt);
        } catch {
            return '';
        }
    }

    function parseYmdUtcMs(ymd) {
        if (!ymd) return null;
        const parts = String(ymd).slice(0, 10).split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return null;
        return Date.UTC(parts[0], parts[1] - 1, parts[2]);
    }

    function evaluateSubmissionTimeliness(dueDate, updatedAt, status) {
        const dueMs = parseYmdUtcMs(dueDate);
        if (status === 'selesai') {
            if (dueMs === null) {
                return { tier: 'ontime', label: 'Tuntas ✓', shortLabel: 'Tuntas', icon: '✓', badgeClass: 'bg-[#E3F6F3] text-[#1D5E55] border-[#BBE9E2]', lateDays: 0, earlyDays: 0 };
            }
            const refYmd = getJakartaYmd(updatedAt || new Date());
            const refMs = parseYmdUtcMs(refYmd);
            if (refMs === null) {
                return { tier: 'ontime', label: 'Tuntas ✓', shortLabel: 'Tuntas', icon: '✓', badgeClass: 'bg-[#E3F6F3] text-[#1D5E55] border-[#BBE9E2]', lateDays: 0, earlyDays: 0 };
            }
            const diffDays = Math.round((dueMs - refMs) / 86400000);
            if (diffDays >= 1) {
                return {
                    tier: 'gold',
                    label: `Tuntas (🌟 Lencana Emas • H-${diffDays})`,
                    shortLabel: '🌟 Lencana Emas',
                    icon: '🌟',
                    badgeClass: 'bg-[#FFF6D6] text-[#9A6F00] border-[#F7C200]',
                    lateDays: 0,
                    earlyDays: diffDays
                };
            }
            if (diffDays === 0) {
                return { tier: 'ontime', label: 'Tuntas Tepat Waktu ✓', shortLabel: 'Tuntas', icon: '✓', badgeClass: 'bg-[#E3F6F3] text-[#1D5E55] border-[#BBE9E2]', lateDays: 0, earlyDays: 0 };
            }
            const lateDays = Math.abs(diffDays);
            return {
                tier: 'late',
                label: `Tuntas (Terlambat ${lateDays}h)`,
                shortLabel: 'Terlambat',
                icon: '⏱',
                badgeClass: 'bg-[#FFF1EB] text-[#C2410C] border-[#FDBA74]',
                lateDays,
                earlyDays: 0
            };
        }
        if (dueMs !== null) {
            const todayMs = parseYmdUtcMs(getJakartaYmd(new Date()));
            if (todayMs !== null && todayMs > dueMs) {
                const lateDays = Math.round((todayMs - dueMs) / 86400000);
                return {
                    tier: 'overdue',
                    label: `Terlambat ${lateDays} hari`,
                    shortLabel: `Telat ${lateDays}h`,
                    icon: '!',
                    badgeClass: 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]',
                    lateDays,
                    earlyDays: 0
                };
            }
        }
        return { tier: 'normal', label: '', shortLabel: '', icon: '', badgeClass: '', lateDays: 0, earlyDays: 0 };
    }

    function computeStudentIssueStats(student, tasks = [], subMap = {}) {
        let eligibleCount = 0;
        let accCount = 0;
        let goldCount = 0;
        let lateAccCount = 0;
        let overdueCount = 0;
        let totalRevisions = 0;

        (tasks || []).forEach((t) => {
            if (t.sub_concentration && student.sub_concentration !== t.sub_concentration) return;
            eligibleCount++;
            const ps = subMap[`${t.id}__${student.id}`] || {};
            const st = ps.status || 'belum_mulai';
            const revNum = Number(ps.revision_count || 0);
            totalRevisions += revNum;
            const tm = evaluateSubmissionTimeliness(t.due_date, ps.updated_at, st);
            if (st === 'selesai') {
                accCount++;
                if (tm.tier === 'gold') goldCount++;
                else if (tm.tier === 'late') lateAccCount++;
            } else if (tm.tier === 'overdue') {
                overdueCount++;
            }
        });

        const totalIssues = overdueCount + lateAccCount + totalRevisions;
        const detailText = `${totalIssues} masalah (${overdueCount} lewat deadline, ${lateAccCount} tuntas terlambat, ${totalRevisions} revisi)`;
        return { eligibleCount, accCount, goldCount, lateAccCount, overdueCount, totalRevisions, totalIssues, detailText };
    }

    // ==================== KPI SISWA ENGINE ====================
    const KPI_CONFIG_KEY = 'kpi_config_v1';
    const DEFAULT_KPI_CONFIG = {
        weights: {
            project: 35,
            deadline: 25,
            dailyTask: 15,
            revision: 15,
            material: 10
        },
        targetScore: 75,
        dailyTargetDays: 10,
        dailyWindowDays: 30,
        revisionPenalty: 15
    };

    function normalizeKpiConfig(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const rw = src.weights && typeof src.weights === 'object' ? src.weights : {};
        const clamp = (v, min, max, fb) => {
            const n = Number(v);
            if (!Number.isFinite(n)) return fb;
            return Math.min(max, Math.max(min, Math.round(n)));
        };
        return {
            weights: {
                project: clamp(rw.project, 0, 100, DEFAULT_KPI_CONFIG.weights.project),
                deadline: clamp(rw.deadline, 0, 100, DEFAULT_KPI_CONFIG.weights.deadline),
                dailyTask: clamp(rw.dailyTask, 0, 100, DEFAULT_KPI_CONFIG.weights.dailyTask),
                revision: clamp(rw.revision, 0, 100, DEFAULT_KPI_CONFIG.weights.revision),
                material: clamp(rw.material, 0, 100, DEFAULT_KPI_CONFIG.weights.material)
            },
            targetScore: clamp(src.targetScore, 40, 95, DEFAULT_KPI_CONFIG.targetScore),
            dailyTargetDays: clamp(src.dailyTargetDays, 1, 60, DEFAULT_KPI_CONFIG.dailyTargetDays),
            dailyWindowDays: clamp(src.dailyWindowDays, 0, 365, DEFAULT_KPI_CONFIG.dailyWindowDays),
            revisionPenalty: clamp(src.revisionPenalty, 0, 50, DEFAULT_KPI_CONFIG.revisionPenalty)
        };
    }

    async function loadKpiConfig() {
        if (!supabase) return normalizeKpiConfig(DEFAULT_KPI_CONFIG);
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', KPI_CONFIG_KEY).maybeSingle();
            if (data?.value) {
                return normalizeKpiConfig(JSON.parse(data.value));
            }
        } catch { /* fallback default */ }
        return normalizeKpiConfig(DEFAULT_KPI_CONFIG);
    }

    async function saveKpiConfig(cfg) {
        if (!supabase) return { error: null };
        const clean = normalizeKpiConfig(cfg);
        return supabase.from('app_settings').upsert({
            key: KPI_CONFIG_KEY,
            value: JSON.stringify(clean),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    function getKpiGradeMeta(score, targetScore = 75) {
        const s = Number(score || 0);
        const tgt = Number(targetScore || 75);
        if (s >= 90) {
            return {
                grade: 'A',
                label: 'Sangat Baik',
                badgeClass: 'bg-[#E3F6F3] text-[#157363] border-[#BBE9E2]',
                barColor: '#10B981',
                meetsTarget: s >= tgt
            };
        }
        if (s >= tgt) {
            return {
                grade: 'B',
                label: 'Baik',
                badgeClass: 'bg-[#EAF4FF] text-[#0077D4] border-[#CBE5FF]',
                barColor: '#0095FF',
                meetsTarget: true
            };
        }
        if (s >= 60) {
            return {
                grade: 'C',
                label: 'Perlu Pantauan',
                badgeClass: 'bg-[#FFF6D6] text-[#B47A00] border-[#FDE68A]',
                barColor: '#F59E0B',
                meetsTarget: false
            };
        }
        return {
            grade: 'D',
            label: 'Perlu Pembinaan',
            badgeClass: 'bg-[#FFF0F4] text-[#D91C4A] border-[#FECDD6]',
            barColor: '#F13B6E',
            meetsTarget: false
        };
    }

    function computeStudentKpi(student, dataCtx = {}, rawCfg = null) {
        const cfg = normalizeKpiConfig(rawCfg);
        const {
            tasks = [],
            subMap = {},
            dailyDaysByStudent = null,
            dailyProgressList = [],
            materialsList = [],
            matDoneByStudent = null,
            matProgressList = []
        } = dataCtx || {};

        const eligibleTasks = (tasks || []).filter((t) => !t.sub_concentration || student.sub_concentration === t.sub_concentration);
        const stats = computeStudentIssueStats(student, tasks, subMap);

        // Catatan: indikator tanpa data (null) TIDAK dihitung & bobotnya dinormalisasi ulang agar skor tidak digelembungkan.
        // 1. Ketuntasan Project (0-100)
        let projectScore = null;
        if (eligibleTasks.length > 0) {
            let sumProgress = 0;
            eligibleTasks.forEach((t) => {
                const ps = subMap[`${t.id}__${student.id}`] || {};
                const st = ps.status || 'belum_mulai';
                if (st === 'selesai') sumProgress += 1.0;
                else if (st === 'menunggu_review') sumProgress += 0.7;
                else if (st === 'sedang_dikerjakan' || st === 'revisi') sumProgress += 0.3;
            });
            projectScore = Math.round((sumProgress / eligibleTasks.length) * 100);
        }
        const projectDetail = eligibleTasks.length > 0
            ? `${stats.accCount}/${eligibleTasks.length} tuntas`
            : 'Belum ada tugas';

        // 2. Ketepatan Deadline (0-100)
        let deadlineSum = 0;
        let deadlineEvaluated = 0;
        let onTimeOrGoldCount = 0;
        eligibleTasks.forEach((t) => {
            if (!t.due_date) return;
            const ps = subMap[`${t.id}__${student.id}`] || {};
            const st = ps.status || 'belum_mulai';
            const tm = evaluateSubmissionTimeliness(t.due_date, ps.updated_at, st);
            if (tm.tier === 'gold' || tm.tier === 'ontime') {
                deadlineSum += 100;
                deadlineEvaluated++;
                onTimeOrGoldCount++;
            } else if (tm.tier === 'late') {
                deadlineSum += Math.max(40, 80 - (Number(tm.lateDays || 0) * 5));
                deadlineEvaluated++;
            } else if (tm.tier === 'overdue') {
                deadlineSum += 0;
                deadlineEvaluated++;
            } else if (st === 'menunggu_review') {
                deadlineSum += 90;
                deadlineEvaluated++;
                onTimeOrGoldCount++;
            }
        });
        const deadlineScore = deadlineEvaluated > 0 ? Math.round(deadlineSum / deadlineEvaluated) : null;
        const deadlineDetail = deadlineEvaluated > 0
            ? `${onTimeOrGoldCount}/${deadlineEvaluated} tepat waktu${stats.overdueCount ? ` • ${stats.overdueCount} telat` : ''}`
            : 'Belum jatuh tempo';

        // 3. Disiplin Daily Task (0-100)
        let uniqueDailyDays = 0;
        if (dailyDaysByStudent && dailyDaysByStudent[student.id] instanceof Set) {
            uniqueDailyDays = dailyDaysByStudent[student.id].size;
        } else {
            const winDays = cfg.dailyWindowDays;
            const cutoffMs = winDays > 0 ? (Date.now() - winDays * 86400000) : 0;
            const daySet = new Set();
            (dailyProgressList || []).forEach((r) => {
                if (r.student_id !== student.id) return;
                if (cutoffMs > 0 && r.updated_at) {
                    const ms = new Date(r.updated_at).getTime();
                    if (Number.isFinite(ms) && ms < cutoffMs) return;
                }
                const ymd = getJakartaYmd(r.updated_at || new Date());
                if (ymd) daySet.add(ymd);
            });
            uniqueDailyDays = daySet.size;
        }
        const dailyScore = Math.min(100, Math.round((uniqueDailyDays / Math.max(1, cfg.dailyTargetDays)) * 100));
        const dailyDetail = `${uniqueDailyDays}/${cfg.dailyTargetDays} hari${cfg.dailyWindowDays > 0 ? ` (${cfg.dailyWindowDays}h)` : ''}`;

        // 4. Kualitas / Minim Revisi (0-100)
        let startedCount = 0;
        eligibleTasks.forEach((t) => {
            const stR = (subMap[`${t.id}__${student.id}`] || {}).status || 'belum_mulai';
            if (stR !== 'belum_mulai') startedCount++;
        });
        const revisionScore = startedCount > 0
            ? Math.max(0, Math.round(100 - (stats.totalRevisions * cfg.revisionPenalty)))
            : null;
        const revisionDetail = startedCount > 0 ? `${stats.totalRevisions}x revisi` : 'Belum ada setoran';

        // 5. Progres Materi Ajar (0-100)
        const eligibleMaterials = (materialsList || []).filter((m) =>
            !m.sub_concentration || !student.sub_concentration || m.sub_concentration === student.sub_concentration
        );
        let completedMatCount = 0;
        if (eligibleMaterials.length > 0) {
            let doneSet = null;
            if (matDoneByStudent && matDoneByStudent[student.id] instanceof Set) {
                doneSet = matDoneByStudent[student.id];
            } else {
                doneSet = new Set(
                    (matProgressList || [])
                        .filter((mp) => mp.student_id === student.id && mp.is_completed)
                        .map((mp) => mp.material_id)
                );
            }
            eligibleMaterials.forEach((m) => { if (doneSet.has(m.id)) completedMatCount++; });
        }
        const materialScore = eligibleMaterials.length > 0
            ? Math.round((completedMatCount / eligibleMaterials.length) * 100)
            : null;
        const materialDetail = eligibleMaterials.length > 0
            ? `${completedMatCount}/${eligibleMaterials.length} materi`
            : 'Belum ada materi';

        // Skor Akhir Terbobot
        const w = cfg.weights;
        let sumW = 0;
        let sumS = 0;
        [
            [projectScore, w.project],
            [deadlineScore, w.deadline],
            [dailyScore, w.dailyTask],
            [revisionScore, w.revision],
            [materialScore, w.material]
        ].forEach(([sc, wt]) => {
            if (sc === null || sc === undefined || wt <= 0) return;
            sumW += wt;
            sumS += sc * wt;
        });
        const finalScore = sumW > 0 ? Math.max(0, Math.min(100, Math.round(sumS / sumW))) : 0;
        const gradeMeta = getKpiGradeMeta(finalScore, cfg.targetScore);

        return {
            student,
            finalScore,
            grade: gradeMeta.grade,
            gradeLabel: gradeMeta.label,
            badgeClass: gradeMeta.badgeClass,
            barColor: gradeMeta.barColor,
            meetsTarget: gradeMeta.meetsTarget,
            targetScore: cfg.targetScore,
            scores: {
                project: projectScore,
                deadline: deadlineScore,
                dailyTask: dailyScore,
                revision: revisionScore,
                material: materialScore
            },
            details: {
                project: projectDetail,
                deadline: deadlineDetail,
                dailyTask: dailyDetail,
                revision: revisionDetail,
                material: materialDetail
            },
            stats
        };
    }

    function buildKpiDailyIndex(dailyProgressList = [], windowDays = 30) {
        const map = {};
        const cutoffMs = windowDays > 0 ? (Date.now() - windowDays * 86400000) : 0;
        (dailyProgressList || []).forEach((r) => {
            if (!r?.student_id) return;
            if (cutoffMs > 0 && r.updated_at) {
                const ms = new Date(r.updated_at).getTime();
                if (Number.isFinite(ms) && ms < cutoffMs) return;
            }
            const ymd = getJakartaYmd(r.updated_at || new Date());
            if (!ymd) return;
            if (!map[r.student_id]) map[r.student_id] = new Set();
            map[r.student_id].add(ymd);
        });
        return map;
    }

    function buildKpiMaterialIndex(matProgressList = []) {
        const map = {};
        (matProgressList || []).forEach((r) => {
            if (!r?.student_id || !r?.is_completed) return;
            if (!map[r.student_id]) map[r.student_id] = new Set();
            map[r.student_id].add(r.material_id);
        });
        return map;
    }

    function buildKpiExcelSheetRows(kpiItems = [], mentorMap = {}) {
        return (kpiItems || []).map((item, idx) => {
            const s = item.student || {};
            const mentor = s.mentor_id ? mentorMap[s.mentor_id] : null;
            return {
                Ranking: idx + 1,
                'Nama Siswa': s.full_name || '-',
                Username: s.username ? `@${s.username}` : '-',
                Kelas: s.class_name || '-',
                'Sub-Konsentrasi': s.sub_concentration || '-',
                Pembimbing: mentor?.full_name || '-',
                'Skor KPI Akhir': item.finalScore,
                Predikat: `${item.grade} (${item.gradeLabel})`,
                'Status Target': item.meetsTarget ? `Capai Target (>=${item.targetScore})` : `Perlu Pembinaan (<${item.targetScore})`,
                'Ketuntasan Project': item.scores.project ?? '-',
                'Detail Project': item.details.project,
                'Ketepatan Deadline': item.scores.deadline ?? '-',
                'Detail Deadline': item.details.deadline,
                'Disiplin Daily Task': item.scores.dailyTask ?? '-',
                'Detail Daily Task': item.details.dailyTask,
                'Minim Revisi': item.scores.revision ?? '-',
                'Detail Revisi': item.details.revision,
                'Progres Materi': item.scores.material ?? '-',
                'Detail Materi': item.details.material,
                'Lencana Emas': item.stats?.goldCount || 0
            };
        });
    }

    function parseFeedbackLogMap(rows = []) {
        const map = {};
        (rows || []).forEach((r) => {
            if (!r?.key || !String(r.key).startsWith(PROJECT_FB_LOG_PREFIX)) return;
            const studentId = String(r.key).slice(PROJECT_FB_LOG_PREFIX.length);
            try {
                const arr = JSON.parse(r.value || '[]');
                if (Array.isArray(arr)) map[studentId] = arr;
            } catch { /* ignore */ }
        });
        return map;
    }

    async function appendFeedbackLogEntry(studentId, entry) {
        if (!supabase || !studentId || !entry) return;
        const key = `${PROJECT_FB_LOG_PREFIX}${studentId}`;
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', key).maybeSingle();
            let arr = [];
            if (data?.value) {
                try {
                    const parsed = JSON.parse(data.value);
                    if (Array.isArray(parsed)) arr = parsed;
                } catch { /* ignore */ }
            }
            arr.unshift({
                at: entry.at || new Date().toISOString(),
                task_id: entry.task_id || '',
                task_title: entry.task_title || 'Tugas Project',
                status: entry.status || '',
                revision_no: Number(entry.revision_no || 0),
                feedback: String(entry.feedback || '').trim(),
                reviewer_name: entry.reviewer_name || 'Guru'
            });
            await supabase.from('app_settings').upsert({
                key,
                value: JSON.stringify(arr.slice(0, 80)),
                updated_at: new Date().toISOString()
            }, { onConflict: 'key' });
        } catch { /* silent */ }
    }

    async function loadHomeroomMap() {
        if (!supabase) return {};
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', HOMEROOM_MAP_KEY).maybeSingle();
            if (data?.value) {
                const parsed = JSON.parse(data.value);
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch { /* silent */ }
        return {};
    }

    async function saveHomeroomMap(mapObj) {
        if (!supabase) return { error: null };
        return supabase.from('app_settings').upsert({
            key: HOMEROOM_MAP_KEY,
            value: JSON.stringify(mapObj || {}),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    async function loadSubconcPjMap() {
        if (!supabase) return {};
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', SUBCONC_PJ_MAP_KEY).maybeSingle();
            if (data?.value) {
                const parsed = JSON.parse(data.value);
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch { /* silent */ }
        return {};
    }

    async function saveSubconcPjMap(mapObj) {
        if (!supabase) return { error: null };
        return supabase.from('app_settings').upsert({
            key: SUBCONC_PJ_MAP_KEY,
            value: JSON.stringify(mapObj || {}),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    async function loadChecklistColsMap() {
        const base = { by_task: {} };
        SUBCONCS.forEach((sc) => { base[sc] = [...DEFAULT_CHECKLIST_COLS]; });
        if (!supabase) return base;
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', CHECKLIST_COLS_KEY).maybeSingle();
            if (data?.value) {
                const parsed = JSON.parse(data.value);
                if (parsed && typeof parsed === 'object') {
                    SUBCONCS.forEach((sc) => {
                        if (Array.isArray(parsed[sc]) && parsed[sc].length) base[sc] = parsed[sc];
                    });
                    if (parsed.by_task && typeof parsed.by_task === 'object') {
                        Object.keys(parsed.by_task).forEach((k) => {
                            if (Array.isArray(parsed.by_task[k]) && parsed.by_task[k].length) {
                                base.by_task[k] = parsed.by_task[k].map((c) => String(c || '').trim()).filter(Boolean);
                            }
                        });
                    }
                }
            }
        } catch { /* silent */ }
        return base;
    }

    async function saveChecklistColsMap(colsMap) {
        if (!supabase) return { error: null };
        return supabase.from('app_settings').upsert({
            key: CHECKLIST_COLS_KEY,
            value: JSON.stringify(colsMap || {}),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    function normalizeChecklistRowEntry(raw = {}) {
        const rawItems = (raw?.items && typeof raw.items === 'object') ? raw.items : {};
        const normItems = {};
        Object.keys(rawItems).forEach((k) => { normItems[k] = normalizeChecklistStatus(rawItems[k]); });
        const rawItemNotes = (raw?.item_notes && typeof raw.item_notes === 'object') ? raw.item_notes : {};
        const cleanItemNotes = {};
        Object.keys(rawItemNotes).forEach((k) => {
            const txt = String(rawItemNotes[k] || '').trim();
            if (txt) cleanItemNotes[k] = txt;
        });
        return {
            items: normItems,
            item_notes: cleanItemNotes,
            notes: raw?.notes ? String(raw.notes) : '',
            updated_by: raw?.updated_by || '',
            updated_at: raw?.updated_at || null
        };
    }

    function parseChecklistRowMap(rows = []) {
        const map = {};
        (rows || []).forEach((r) => {
            if (!r?.key || !String(r.key).startsWith(CHECKLIST_ROW_PREFIX)) return;
            const sid = String(r.key).slice(CHECKLIST_ROW_PREFIX.length);
            try {
                const parsed = JSON.parse(r.value || '{}');
                const topEntry = normalizeChecklistRowEntry(parsed);
                const byTask = {};
                if (parsed.by_task && typeof parsed.by_task === 'object') {
                    Object.keys(parsed.by_task).forEach((tid) => {
                        if (parsed.by_task[tid] && typeof parsed.by_task[tid] === 'object') {
                            byTask[tid] = normalizeChecklistRowEntry(parsed.by_task[tid]);
                        }
                    });
                }
                map[sid] = {
                    student_id: sid,
                    items: topEntry.items,
                    item_notes: topEntry.item_notes,
                    notes: topEntry.notes,
                    by_task: byTask,
                    updated_by: topEntry.updated_by,
                    updated_at: topEntry.updated_at || r.updated_at || null
                };
            } catch { /* ignore */ }
        });
        return map;
    }

    function getChecklistColsForTask(colsMap = {}, subconc = '', taskId = '') {
        const byTask = (colsMap && colsMap.by_task && typeof colsMap.by_task === 'object') ? colsMap.by_task : {};
        if (taskId) {
            const scKey = subconc ? `${taskId}::${subconc}` : '';
            if (scKey && Array.isArray(byTask[scKey]) && byTask[scKey].length) return byTask[scKey];
            if (Array.isArray(byTask[taskId]) && byTask[taskId].length) return byTask[taskId];
        }
        if (subconc && Array.isArray(colsMap?.[subconc]) && colsMap[subconc].length) return colsMap[subconc];
        return DEFAULT_CHECKLIST_COLS;
    }

    function hasCustomChecklistColsForTask(colsMap = {}, subconc = '', taskId = '') {
        if (!taskId) return false;
        const byTask = (colsMap && colsMap.by_task && typeof colsMap.by_task === 'object') ? colsMap.by_task : {};
        const scKey = subconc ? `${taskId}::${subconc}` : '';
        return Boolean((scKey && Array.isArray(byTask[scKey]) && byTask[scKey].length) || (Array.isArray(byTask[taskId]) && byTask[taskId].length));
    }

    function setChecklistColsForTask(colsMap = {}, subconc = '', taskId = '', nextCols = []) {
        const cleanCols = (nextCols || []).map((c) => String(c || '').trim()).filter(Boolean);
        const cloned = { ...(colsMap || {}), by_task: { ...((colsMap && colsMap.by_task) || {}) } };
        if (taskId && subconc) {
            cloned.by_task[`${taskId}::${subconc}`] = cleanCols;
        } else if (taskId) {
            cloned.by_task[taskId] = cleanCols;
        } else if (subconc) {
            cloned[subconc] = cleanCols;
        }
        return cloned;
    }

    function getChecklistEntryForTask(rowData = null, taskId = '', allowLegacyFallback = false) {
        const rd = rowData && typeof rowData === 'object' ? rowData : {};
        const byTask = (rd.by_task && typeof rd.by_task === 'object') ? rd.by_task : {};
        if (taskId && byTask[taskId]) {
            return normalizeChecklistRowEntry(byTask[taskId]);
        }
        if (!taskId || (allowLegacyFallback && Object.keys(byTask).length === 0)) {
            return normalizeChecklistRowEntry(rd);
        }
        return { items: {}, item_notes: {}, notes: '', updated_by: '', updated_at: null };
    }

    function mergeChecklistEntryForTask(existingRow, studentId, taskId, entryPatch, updaterName, nowIso) {
        const base = existingRow && typeof existingRow === 'object'
            ? existingRow
            : { student_id: studentId, items: {}, item_notes: {}, notes: '', by_task: {} };
        const baseTop = normalizeChecklistRowEntry(base);
        const nextByTask = { ...((base.by_task && typeof base.by_task === 'object') ? base.by_task : {}) };
        const stamp = nowIso || new Date().toISOString();
        const who = updaterName || 'PJ Subkon';

        if (taskId) {
            const prevEntry = getChecklistEntryForTask(base, taskId, false);
            nextByTask[taskId] = {
                items: entryPatch.items !== undefined ? entryPatch.items : prevEntry.items,
                item_notes: entryPatch.item_notes !== undefined ? entryPatch.item_notes : prevEntry.item_notes,
                notes: entryPatch.notes !== undefined ? entryPatch.notes : prevEntry.notes,
                updated_by: who,
                updated_at: stamp
            };
            return {
                student_id: studentId,
                items: baseTop.items,
                item_notes: baseTop.item_notes,
                notes: baseTop.notes,
                by_task: nextByTask,
                updated_by: who,
                updated_at: stamp
            };
        }
        return {
            student_id: studentId,
            items: entryPatch.items !== undefined ? entryPatch.items : baseTop.items,
            item_notes: entryPatch.item_notes !== undefined ? entryPatch.item_notes : baseTop.item_notes,
            notes: entryPatch.notes !== undefined ? entryPatch.notes : baseTop.notes,
            by_task: nextByTask,
            updated_by: who,
            updated_at: stamp
        };
    }

    function getStudentProjectUpdateGroups(student, tasks = [], colsMap = {}, rowData = null) {
        const sc = student?.sub_concentration || '';
        const rd = rowData && typeof rowData === 'object' ? rowData : {};
        const sortedTasks = sortMaterialsByPipeline(tasks || []);
        const eligibleTasks = sortedTasks.filter((t) => !sc || !t.sub_concentration || t.sub_concentration === sc);
        const byTask = (rd.by_task && typeof rd.by_task === 'object') ? rd.by_task : {};
        const hasAnyByTask = Object.keys(byTask).length > 0;
        const legacyEntry = normalizeChecklistRowEntry(rd);
        const hasLegacyContent = Object.values(legacyEntry.items).some((v) => v !== 'none')
            || Object.keys(legacyEntry.item_notes).length > 0
            || Boolean(legacyEntry.notes.trim());

        const groups = [];
        if (eligibleTasks.length) {
            eligibleTasks.forEach((t, idx) => {
                const cols = getChecklistColsForTask(colsMap, sc, t.id);
                const useLegacy = !hasAnyByTask && hasLegacyContent && idx === 0 && !hasCustomChecklistColsForTask(colsMap, sc, t.id);
                const entry = getChecklistEntryForTask(rd, t.id, useLegacy);
                const doneCount = cols.filter((c) => normalizeChecklistStatus(entry.items?.[c]) === 'done').length;
                const wipCount = cols.filter((c) => normalizeChecklistStatus(entry.items?.[c]) === 'wip').length;
                const revCount = cols.filter((c) => normalizeChecklistStatus(entry.items?.[c]) === 'revisi').length;
                const noneCount = Math.max(0, cols.length - doneCount - wipCount - revCount);
                const pct = cols.length ? Math.round((doneCount / cols.length) * 100) : 0;
                const hasData = doneCount > 0 || wipCount > 0 || revCount > 0 || Object.keys(entry.item_notes || {}).length > 0 || Boolean((entry.notes || '').trim());
                groups.push({
                    task: t,
                    taskId: t.id,
                    title: t.title || 'Tugas Project',
                    pipeline_stage: t.pipeline_stage || '',
                    due_date: t.due_date || null,
                    cols,
                    entry,
                    doneCount,
                    wipCount,
                    revCount,
                    noneCount,
                    pct,
                    hasCustomCols: hasCustomChecklistColsForTask(colsMap, sc, t.id),
                    hasData
                });
            });
        } else {
            const cols = getChecklistColsForTask(colsMap, sc, '');
            const doneCount = cols.filter((c) => normalizeChecklistStatus(legacyEntry.items?.[c]) === 'done').length;
            const wipCount = cols.filter((c) => normalizeChecklistStatus(legacyEntry.items?.[c]) === 'wip').length;
            const revCount = cols.filter((c) => normalizeChecklistStatus(legacyEntry.items?.[c]) === 'revisi').length;
            const noneCount = Math.max(0, cols.length - doneCount - wipCount - revCount);
            const pct = cols.length ? Math.round((doneCount / cols.length) * 100) : 0;
            groups.push({
                task: null,
                taskId: '',
                title: sc || 'Project Update',
                pipeline_stage: '',
                due_date: null,
                cols,
                entry: legacyEntry,
                doneCount,
                wipCount,
                revCount,
                noneCount,
                pct,
                hasCustomCols: false,
                hasData: hasLegacyContent
            });
        }

        const totalStages = groups.reduce((acc, g) => acc + g.cols.length, 0);
        const totalDone = groups.reduce((acc, g) => acc + g.doneCount, 0);
        const totalWip = groups.reduce((acc, g) => acc + g.wipCount, 0);
        const totalRevisi = groups.reduce((acc, g) => acc + g.revCount, 0);
        const totalNone = groups.reduce((acc, g) => acc + g.noneCount, 0);
        const overallPct = totalStages ? Math.round((totalDone / totalStages) * 100) : 0;
        let latestUpdatedAt = rd.updated_at || null;
        let latestUpdatedBy = rd.updated_by || '';
        groups.forEach((g) => {
            if (g.entry.updated_at && (!latestUpdatedAt || Date.parse(g.entry.updated_at) > Date.parse(latestUpdatedAt))) {
                latestUpdatedAt = g.entry.updated_at;
                latestUpdatedBy = g.entry.updated_by || latestUpdatedBy;
            }
        });

        return { groups, totalStages, totalDone, totalWip, totalRevisi, totalNone, overallPct, latestUpdatedAt, latestUpdatedBy };
    }

    function openFeedbackHistoryModal(studentName, entries = []) {
        let modal = document.getElementById('anitrackFbHistoryModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackFbHistoryModal';
            modal.className = 'fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                    <div class="px-5 py-3.5 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-3">
                        <div>
                            <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0082E6]">Audit Log Revisi &amp; Evaluasi</div>
                            <div id="fbHistModalTitle" class="text-sm font-extrabold text-[#1E293B]">Riwayat Catatan Guru</div>
                        </div>
                        <button type="button" onclick="document.getElementById('anitrackFbHistoryModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer">✕</button>
                    </div>
                    <div id="fbHistModalBody" class="p-4 max-h-[72vh] overflow-y-auto space-y-2.5 text-xs"></div>
                </div>`;
            document.body.appendChild(modal);
        }
        document.getElementById('fbHistModalTitle').textContent = `Riwayat Catatan Guru — ${studentName || 'Siswa'}`;
        const body = document.getElementById('fbHistModalBody');
        if (!entries.length) {
            body.innerHTML = `<div class="p-8 text-center text-slate-400">Belum ada riwayat catatan / revisi guru untuk siswa ini.</div>`;
        } else {
            body.innerHTML = entries.map((e) => {
                const isRev = e.status === 'revisi';
                const isAcc = e.status === 'selesai';
                const tag = isRev
                    ? `<span class="px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48] font-bold">Revisi ke-${e.revision_no || 1}</span>`
                    : isAcc
                        ? `<span class="px-2 py-0.5 rounded bg-[#E3F6F3] text-[#1D5E55] font-bold">✓ ACC Selesai</span>`
                        : `<span class="px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6] font-bold">${esc(e.status || 'Catatan')}</span>`;
                return `
                    <div class="rounded-xl border ${isRev ? 'border-[#FECDD6] bg-[#FFF8FA]' : 'border-[#EDF1F7] bg-[#FAFBFD]'} p-3.5 space-y-1.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-1.5">
                                ${tag}
                                <span class="font-extrabold text-[#1E293B]">${esc(e.task_title || 'Tugas Project')}</span>
                            </div>
                            <span class="font-mono text-[10.5px] text-slate-400">${esc(formatDateTime(e.at))}</span>
                        </div>
                        <div class="text-slate-700 leading-relaxed space-y-2">${formatFeedbackWithImages(e.feedback || '(Tanpa catatan tambahan)')}</div>
                        <div class="text-[10.5px] text-slate-400">Oleh: <strong class="text-slate-600">${esc(e.reviewer_name || 'Guru')}</strong></div>
                    </div>`;
            }).join('');
        }
        modal.classList.remove('hidden');
    }

    // ==================== GAMBAR CATATAN REVISI, PENGUMUMAN GLOBAL, FLOWCHART & CETAK PDF RAPOR ====================
    function formatFeedbackWithImages(rawText, forPrint = false) {
        if (!rawText) return '';
        const imgTokens = [];
        const withPlaceholders = String(rawText).replace(/\[IMG:([^\]]+)\]/g, (_m, rawUrl) => {
            const url = String(rawUrl || '').trim();
            if (!url) return '';
            const idx = imgTokens.length;
            imgTokens.push(url);
            return `@@ANITRACK_IMG_${idx}@@`;
        });
        let html = esc(withPlaceholders).replace(/\r?\n/g, '<br>');
        imgTokens.forEach((url, idx) => {
            const safeUrl = esc(url);
            const imgMarkup = forPrint
                ? `<div style="margin-top:6px;"><img src="${safeUrl}" alt="Lampiran Revisi" style="max-width:240px;max-height:160px;border:1px solid #cbd5e1;border-radius:6px;display:block;" /></div>`
                : `<div class="mt-2"><img src="${safeUrl}" alt="Lampiran Coretan Revisi" onclick="openProofLightbox(this.src, 'Lampiran Gambar Revisi Guru')" class="max-w-xs max-h-48 rounded-xl border border-[#CBD5E1] shadow-sm cursor-zoom-in hover:opacity-90 transition object-contain bg-white" title="Klik untuk perbesar gambar revisi" /></div>`;
            html = html.replace(`@@ANITRACK_IMG_${idx}@@`, imgMarkup);
        });
        return html;
    }

    function stripFeedbackImageTags(rawText) {
        return String(rawText || '').replace(/\[IMG:[^\]]+\]/g, '[Gambar Revisi]').replace(/\s+/g, ' ').trim();
    }

    function renderGlobalAnnouncementBanner(text) {
        const clean = String(text || '').trim();
        const inp = document.getElementById('globalAnnouncementInput');
        if (inp && document.activeElement !== inp) inp.value = clean;
        const dot = document.getElementById('broadcastActiveDot');
        if (dot) dot.classList.toggle('hidden', !clean);

        let bar = document.getElementById('anitrackGlobalAnnouncementBar');
        if (!clean) {
            if (bar) bar.classList.add('hidden');
            return;
        }
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'anitrackGlobalAnnouncementBar';
            bar.className = 'bg-gradient-to-r from-[#0082E6] via-[#2563EB] to-[#4F46E5] text-white text-xs sm:text-[13px] font-semibold py-2 px-4 shadow-sm border-b border-white/15';
            bar.innerHTML = `
                <div class="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
                        <span class="px-2 py-0.5 rounded-md bg-[#F7C200] text-[#1E293B] text-[10px] font-extrabold uppercase tracking-wider shrink-0">📢 Info</span>
                        <div id="anitrackGlobalAnnouncementText" class="truncate sm:whitespace-normal leading-snug"></div>
                    </div>
                    <button type="button" onclick="document.getElementById('anitrackGlobalAnnouncementBar').classList.add('hidden')" title="Tutup sementara"
                        class="text-white/80 hover:text-white font-bold px-1.5 py-0.5 rounded cursor-pointer shrink-0">✕</button>
                </div>`;
            const header = document.querySelector('header');
            if (header && header.parentNode) {
                header.parentNode.insertBefore(bar, header.nextSibling);
            } else {
                document.body.prepend(bar);
            }
        }
        const txtEl = document.getElementById('anitrackGlobalAnnouncementText');
        if (txtEl) txtEl.textContent = clean;
        bar.classList.remove('hidden');
    }

    async function loadGlobalAnnouncement() {
        if (!supabase) return '';
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', GLOBAL_ANNOUNCEMENT_KEY).maybeSingle();
            const txt = data?.value ? String(data.value) : '';
            renderGlobalAnnouncementBanner(txt);
            return txt;
        } catch {
            return '';
        }
    }

    async function saveGlobalAnnouncement(text) {
        if (!supabase) return { error: new Error('Supabase tidak siap') };
        const clean = String(text || '').trim();
        const res = await supabase.from('app_settings').upsert({
            key: GLOBAL_ANNOUNCEMENT_KEY,
            value: clean,
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
        if (!res.error) {
            renderGlobalAnnouncementBanner(clean);
            if (clean) {
                sendAniTrackPush({
                    mode: 'announcement',
                    title: '📢 Pengumuman Baru — AniTrack',
                    body: clean
                });
            }
        }
        return res;
    }

    function openStudentFlowchartModal(student, tasks = [], subMap = {}, mentorObj = null, fbLogs = []) {
        if (!student) return;
        let modal = document.getElementById('anitrackFlowchartModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackFlowchartModal';
            modal.className = 'fixed inset-0 z-[82] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                    <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-start justify-between gap-3">
                        <div class="min-w-0">
                            <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0082E6]">🗺️ Timeline Flowchart Progres Siswa</div>
                            <div id="flowModalTitle" class="text-base font-extrabold text-[#1E293B] truncate mt-0.5"></div>
                            <div id="flowModalMeta" class="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs"></div>
                        </div>
                        <button type="button" onclick="document.getElementById('anitrackFlowchartModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer shrink-0">✕</button>
                    </div>
                    <div id="flowModalBody" class="p-5 max-h-[72vh] overflow-y-auto bg-[#FAFBFD]"></div>
                </div>`;
            document.body.appendChild(modal);
        }

        const eligible = (tasks || []).filter((t) => !t.sub_concentration || student.sub_concentration === t.sub_concentration);
        const doneCount = eligible.filter((t) => subMap[`${t.id}__${student.id}`]?.status === 'selesai').length;
        const pct = eligible.length ? Math.round((doneCount / eligible.length) * 100) : 0;

        document.getElementById('flowModalTitle').textContent = `${student.full_name} (${student.class_name || '-'})`;
        document.getElementById('flowModalMeta').innerHTML = `
            <span class="px-2 py-0.5 rounded-md bg-[#EAF4FF] text-[#0082E6] font-bold">${esc(student.sub_concentration || 'Belum ada subkon')}</span>
            <span class="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] font-bold">${doneCount}/${eligible.length} Tuntas (${pct}%)</span>
            ${mentorObj ? `<span class="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-slate-600 font-semibold">👨‍🏫 ${esc(mentorObj.full_name)}</span>` : ''}
            ${renderWhatsappLink(student.whatsapp_number, true)}
            ${student.project_drive_url ? `<a href="${esc(student.project_drive_url)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded-md bg-white border border-[#CBE5FF] text-[#0082E6] hover:bg-[#0095FF] hover:text-white font-bold transition">📁 Drive ↗</a>` : ''}
            <button type="button" onclick="printStudentReportPdf('${student.id}')" class="px-2 py-0.5 rounded-md bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white font-bold transition cursor-pointer">🖨️ Cetak PDF</button>
        `;

        const body = document.getElementById('flowModalBody');
        if (!eligible.length) {
            body.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Belum ada tugas project untuk sub-konsentrasi siswa ini.</div>`;
        } else {
            body.innerHTML = `
                <div class="relative pl-6 space-y-3.5 before:content-[''] before:absolute before:left-[9px] before:top-3 before:bottom-3 before:w-0.5 before:bg-[#CBD5E1]">
                    ${eligible.map((t, idx) => {
                        const ps = subMap[`${t.id}__${student.id}`] || {};
                        const stVal = ps.status || 'belum_mulai';
                        const isDone = stVal === 'selesai';
                        const isOrange = stVal === 'revisi' || stVal === 'menunggu_review' || stVal === 'sedang_dikerjakan';
                        const dotCls = isDone ? 'bg-[#22C55E] ring-[#DCFCE7]' : (isOrange ? 'bg-[#F97316] ring-[#FFEDD5]' : 'bg-[#CBD5E1] ring-slate-100');
                        const cardCls = isDone ? 'bg-[#F0FDF4] border-[#BBF7D0]' : (stVal === 'revisi' ? 'bg-[#FFF5F7] border-[#FECDD6]' : (isOrange ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E2E8F0]'));
                        const stObj = STATUS_OPTIONS.find((x) => x.value === stVal) || STATUS_OPTIONS[0];
                        const tm = evaluateSubmissionTimeliness(t.due_date, ps.updated_at, stVal);
                        const revNum = Number(ps.revision_count || 0);
                        return `
                            <div class="relative">
                                <span class="absolute -left-6 top-3.5 w-4 h-4 rounded-full border-2 border-white ring-4 ${dotCls}"></span>
                                <div class="rounded-xl border p-3.5 shadow-xs space-y-1.5 ${cardCls}">
                                    <div class="flex flex-wrap items-start justify-between gap-2">
                                        <div class="min-w-0">
                                            <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">${idx + 1}. ${esc(t.pipeline_stage)} ${t.due_date ? `• Deadline ${esc(formatDateOnly(t.due_date))}` : ''}</div>
                                            <div class="text-xs sm:text-sm font-extrabold text-[#1E293B] mt-0.5">${esc(t.title)}</div>
                                        </div>
                                        <span class="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${isDone ? tm.badgeClass : stObj.badge}">
                                            ${isDone ? esc(tm.label) : esc(stObj.label)}
                                        </span>
                                    </div>
                                    <div class="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                                        ${ps.updated_at ? `<span>⏱ Update: ${esc(formatDateTime(ps.updated_at))}</span>` : `<span>Belum dikumpulkan</span>`}
                                        ${revNum > 0 ? `<span class="px-1.5 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48] font-bold">Revisi ke-${revNum}</span>` : ''}
                                        ${ps.proof_image ? `<button type="button" onclick="openProofLightbox('${esc(ps.proof_image)}', '${esc(t.title)} — ${esc(student.full_name)}')" class="font-bold text-[#0082E6] hover:underline cursor-pointer">📷 Lihat Bukti Siswa</button>` : ''}
                                    </div>
                                    ${ps.mentor_feedback ? `
                                        <div class="mt-2 p-2.5 rounded-lg bg-white/90 border border-[#E2E8F0] text-xs text-slate-700">
                                            <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">Catatan Pembimbing:</div>
                                            ${formatFeedbackWithImages(ps.mentor_feedback)}
                                        </div>` : ''}
                                </div>
                            </div>`;
                    }).join('')}
                </div>`;
        }
        modal.classList.remove('hidden');
    }

    function buildStudentReportPrintHtml(student, ctx = {}) {
        const { tasks = [], subMap = {}, mentorMap = {}, fbLogMap = {}, checklistColsMap = {}, checklistRowMap = {}, kpiConfig = null } = ctx;
        const eligible = tasks.filter((t) => !t.sub_concentration || student.sub_concentration === t.sub_concentration);
        const stats = computeStudentIssueStats(student, tasks, subMap);
        const kpi = computeStudentKpi(student, ctx, kpiConfig);
        const kpiCfg = normalizeKpiConfig(kpiConfig);
        const pct = stats.eligibleCount ? Math.round((stats.accCount / stats.eligibleCount) * 100) : 0;
        const mentor = student.mentor_id ? mentorMap[student.mentor_id] : null;
        const logs = fbLogMap[student.id] || [];
        const ckRow = checklistRowMap[student.id] || { items: {}, notes: '', by_task: {} };
        const ckSummary = getStudentProjectUpdateGroups(student, tasks, checklistColsMap, ckRow);
        const ckDone = ckSummary.totalDone;
        const ckTotal = ckSummary.totalStages;
        const ckPct = ckSummary.overallPct;
        const statusTextMap = Object.fromEntries(CHECKLIST_STATUS_OPTIONS.map((o) => [o.value, o.label]));
        const todayId = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
        const kpiBg = kpi.grade === 'A' ? '#dcfce7' : (kpi.grade === 'B' ? '#e0f2fe' : (kpi.grade === 'C' ? '#fef3c7' : '#ffe4e6'));
        const kpiFg = kpi.grade === 'A' ? '#15803d' : (kpi.grade === 'B' ? '#0369a1' : (kpi.grade === 'C' ? '#a16207' : '#be123c'));

        const taskRowsHtml = eligible.length ? eligible.map((t, i) => {
            const ps = subMap[`${t.id}__${student.id}`] || {};
            const stVal = ps.status || 'belum_mulai';
            const stObj = STATUS_OPTIONS.find((x) => x.value === stVal) || STATUS_OPTIONS[0];
            const tm = evaluateSubmissionTimeliness(t.due_date, ps.updated_at, stVal);
            const taskLogs = logs.filter((l) => l.task_id === t.id || (l.task_title && l.task_title === t.title));
            const statusDisplay = stVal === 'selesai' ? tm.label : stObj.label;
            const timeLine = ps.updated_at ? `<div style="font-size:9px;color:#475569;margin-top:2px;">(${esc(formatDateTime(ps.updated_at))})</div>` : '';
            const histHtml = taskLogs.length
                ? taskLogs.slice(0, 4).map((l) => `<div style="margin-bottom:4px;border-bottom:1px dashed #e2e8f0;padding-bottom:3px;"><strong>[${esc(formatDateTime(l.at))}]</strong> ${formatFeedbackWithImages(l.feedback, true)}</div>`).join('')
                : (ps.mentor_feedback ? formatFeedbackWithImages(ps.mentor_feedback, true) : '-');
            return `
                <tr>
                    <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${i + 1}</td>
                    <td style="border:1px solid #94a3b8;padding:6px;">
                        <div style="font-weight:700;">${esc(t.title)}</div>
                        <div style="font-size:9px;color:#64748b;">${esc(t.pipeline_stage)}${t.due_date ? ` • Deadline: ${esc(formatDateOnly(t.due_date))}` : ''}</div>
                    </td>
                    <td style="border:1px solid #94a3b8;padding:6px;text-align:center;font-weight:700;">${esc(statusDisplay)}${timeLine}</td>
                    <td style="border:1px solid #94a3b8;padding:6px;font-size:10px;line-height:1.4;">${histHtml}</td>
                </tr>`;
        }).join('') : `<tr><td colspan="4" style="border:1px solid #94a3b8;padding:10px;text-align:center;color:#64748b;">Belum ada tugas project untuk sub-konsentrasi ini.</td></tr>`;

        const ckGroupsHtml = ckSummary.groups.map((grp, gi) => {
            const badges = grp.cols.map((c) => {
                const st = statusTextMap[normalizeChecklistStatus(grp.entry.items?.[c])] || 'None';
                const bg = st === 'Done' ? '#dcfce7' : (st === 'Revisi' ? '#ffe4e6' : (st === 'WIP' ? '#fef3c7' : '#f1f5f9'));
                const sn = String(grp.entry.item_notes?.[c] || '').trim();
                return `<span style="display:inline-block;padding:3px 8px;border-radius:6px;background:${bg};border:1px solid #cbd5e1;font-size:10px;font-weight:700;margin:2px 4px 2px 0;">${esc(c)}: ${esc(st)}${sn ? ` — <em style="font-weight:500;">${esc(sn)}</em>` : ''}</span>`;
            }).join('');
            return `
                <div style="${gi > 0 ? 'margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;' : ''}">
                    <div style="font-size:10.5px;font-weight:800;color:#0f172a;margin-bottom:4px;">
                        ${gi + 1}. ${esc(grp.title)} <span style="font-weight:600;color:#475569;">(${grp.doneCount}/${grp.cols.length} Done • ${grp.pct}%)</span>
                    </div>
                    <div>${badges}</div>
                    ${grp.entry.notes ? `<div style="font-size:10px;margin-top:4px;color:#334155;"><strong>Notes PJ:</strong> ${esc(grp.entry.notes)}</div>` : ''}
                </div>`;
        }).join('');

        let logoJatimUrl = './logo-jatim.webp?v=20261202d';
        let logoSmkn4Url = './logo-smkn4.webp?v=20261202d';
        try {
            logoJatimUrl = new URL('./logo-jatim.webp?v=20261202d', global.location.href).href;
            logoSmkn4Url = new URL('./logo-smkn4.webp?v=20261202d', global.location.href).href;
        } catch { /* ignore */ }

        return `
            <div class="report-page">
                <!-- KOP SURAT RESMI SMKN 4 MALANG -->
                <div class="kop-wrap">
                    <table class="kop-table" style="width:100%;border-collapse:collapse;">
                        <tr>
                            <td style="width:78px;text-align:center;vertical-align:middle;padding:0 6px 0 0;">
                                <img src="${esc(logoJatimUrl)}" alt="Logo Pemprov Jawa Timur" style="height:76px;width:auto;max-width:72px;object-fit:contain;display:block;margin:0 auto;" />
                            </td>
                            <td style="text-align:center;vertical-align:middle;font-family:'Times New Roman',Georgia,serif;color:#000000;line-height:1.22;">
                                <div style="font-size:11.5pt;font-weight:700;letter-spacing:0.4px;">PEMERINTAH PROVINSI JAWA TIMUR</div>
                                <div style="font-size:12pt;font-weight:700;letter-spacing:0.6px;">DINAS PENDIDIKAN</div>
                                <div style="font-size:15pt;font-weight:900;letter-spacing:0.8px;margin:1px 0;">SMK NEGERI 4 MALANG</div>
                                <div style="font-size:10pt;font-weight:700;letter-spacing:0.5px;color:#1e293b;">PROGRAM KEAHLIAN ANIMASI</div>
                                <div style="font-size:8.5pt;font-weight:400;margin-top:2px;">Jl. Tanimbar No. 22, Kasin, Kec. Klojen, Kota Malang, Jawa Timur 65117</div>
                                <div style="font-size:8pt;font-weight:400;">Telp. (0341) 353798 &bull; Website: www.smkn4malang.sch.id &bull; Email: mail@smkn4malang.sch.id</div>
                            </td>
                            <td style="width:78px;text-align:center;vertical-align:middle;padding:0 0 0 6px;">
                                <img src="${esc(logoSmkn4Url)}" alt="Logo SMK Negeri 4 Malang" style="height:76px;width:auto;max-width:72px;object-fit:contain;display:block;margin:0 auto;" />
                            </td>
                        </tr>
                    </table>
                    <div style="border-bottom:3px solid #000000;margin-top:7px;"></div>
                    <div style="border-bottom:1px solid #000000;margin-top:2px;"></div>
                </div>

                <!-- JUDUL DOKUMEN -->
                <div style="text-align:center;margin:12px 0 13px;">
                    <div style="font-size:12.5pt;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;text-decoration:underline;text-underline-offset:3px;color:#0f172a;">LAPORAN PROGRES PROJECT &amp; KPI SISWA</div>
                    <div style="font-size:9.5px;color:#475569;margin-top:3px;">Sistem Monitoring Produksi &amp; Pembelajaran AniTrack &bull; Tanggal Cetak: ${esc(todayId)}</div>
                </div>

                <!-- IDENTITAS SISWA & RINGKASAN CAPAIAN -->
                <div style="display:flex;justify-content:space-between;align-items:stretch;gap:14px;margin-bottom:12px;font-size:10.5px;">
                    <table style="flex:1;border-collapse:collapse;line-height:1.55;">
                        <tr><td style="width:118px;font-weight:700;padding:1.5px 0;vertical-align:top;">Nama Siswa</td><td style="width:10px;vertical-align:top;">:</td><td style="font-weight:700;color:#0f172a;">${esc(student.full_name)}</td></tr>
                        <tr><td style="font-weight:700;padding:1.5px 0;vertical-align:top;">Kelas / Akun</td><td style="vertical-align:top;">:</td><td>${esc(student.class_name || '-')} / @${esc(student.username || '-')}</td></tr>
                        <tr><td style="font-weight:700;padding:1.5px 0;vertical-align:top;">Sub-Konsentrasi</td><td style="vertical-align:top;">:</td><td>${esc(student.sub_concentration || 'Belum diatur')}</td></tr>
                        <tr><td style="font-weight:700;padding:1.5px 0;vertical-align:top;">No. WhatsApp</td><td style="vertical-align:top;">:</td><td>${esc(formatWhatsappDisplay(student.whatsapp_number) || '-')}</td></tr>
                        <tr><td style="font-weight:700;padding:1.5px 0;vertical-align:top;">Guru Pembimbing</td><td style="vertical-align:top;">:</td><td>${esc(mentor?.full_name || 'Belum di-plot')}</td></tr>
                    </table>
                    <div style="border:1px solid #94a3b8;border-radius:8px;padding:8px 12px;background:#f8fafc;min-width:205px;line-height:1.65;">
                        <div style="font-weight:800;color:${kpiFg};background:${kpiBg};padding:3px 8px;border-radius:6px;margin-bottom:4px;border:1px solid #cbd5e1;text-align:center;">Skor KPI: ${kpi.finalScore}/100 (Predikat ${kpi.grade})</div>
                        <div style="font-weight:700;color:#15803d;">Tugas Tuntas: ${stats.accCount}/${stats.eligibleCount} (${pct}%)</div>
                        <div style="font-weight:700;color:#a16207;">Lencana Emas: ${stats.goldCount}</div>
                        <div style="font-weight:700;color:#be123c;">Poin Masalah: ${stats.totalIssues}</div>
                        <div style="font-weight:700;color:#0369a1;">Project Update: ${ckDone}/${ckTotal} Done (${ckPct}%)</div>
                    </div>
                </div>

                <div style="margin-bottom:12px;padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;background:#f8fafc;">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;font-weight:800;margin-bottom:6px;">
                        <span>Rincian Indikator KPI Siswa (Target KKM &ge; ${kpiCfg.targetScore})</span>
                        <span style="color:${kpiFg};">${kpi.meetsTarget ? '&#10003; Capai Target' : '&#9888; Perlu Pembinaan'} &bull; ${esc(kpi.gradeLabel)}</span>
                    </div>
                    <table style="width:100%;border-collapse:collapse;font-size:9.5px;text-align:center;">
                        <thead>
                            <tr style="background:#e2e8f0;">
                                <th style="border:1px solid #cbd5e1;padding:4px;">Project (${kpiCfg.weights.project}%)</th>
                                <th style="border:1px solid #cbd5e1;padding:4px;">Deadline (${kpiCfg.weights.deadline}%)</th>
                                <th style="border:1px solid #cbd5e1;padding:4px;">Daily Task (${kpiCfg.weights.dailyTask}%)</th>
                                <th style="border:1px solid #cbd5e1;padding:4px;">Minim Revisi (${kpiCfg.weights.revision}%)</th>
                                <th style="border:1px solid #cbd5e1;padding:4px;">Materi (${kpiCfg.weights.material}%)</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="background:#ffffff;">
                                <td style="border:1px solid #cbd5e1;padding:5px;"><strong>${kpi.scores.project ?? '—'}</strong><div style="font-size:8.5px;color:#64748b;">${esc(kpi.details.project)}</div></td>
                                <td style="border:1px solid #cbd5e1;padding:5px;"><strong>${kpi.scores.deadline ?? '—'}</strong><div style="font-size:8.5px;color:#64748b;">${esc(kpi.details.deadline)}</div></td>
                                <td style="border:1px solid #cbd5e1;padding:5px;"><strong>${kpi.scores.dailyTask ?? '—'}</strong><div style="font-size:8.5px;color:#64748b;">${esc(kpi.details.dailyTask)}</div></td>
                                <td style="border:1px solid #cbd5e1;padding:5px;"><strong>${kpi.scores.revision ?? '—'}</strong><div style="font-size:8.5px;color:#64748b;">${esc(kpi.details.revision)}</div></td>
                                <td style="border:1px solid #cbd5e1;padding:5px;"><strong>${kpi.scores.material ?? '—'}</strong><div style="font-size:8.5px;color:#64748b;">${esc(kpi.details.material)}</div></td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div style="margin-bottom:12px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fafbfd;">
                    <div style="font-size:11px;font-weight:800;margin-bottom:5px;">Status Project Update per Tugas Project (${esc(student.sub_concentration || 'Sub-Konsentrasi')}):</div>
                    ${ckGroupsHtml}
                </div>

                <div style="font-size:11.5px;font-weight:800;margin-bottom:6px;">Rincian Tugas Project &amp; Histori Revisi:</div>
                <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:20px;">
                    <thead>
                        <tr style="background:#e2e8f0;">
                            <th style="border:1px solid #94a3b8;padding:6px;width:28px;">No</th>
                            <th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Nama Tugas &amp; Deadline</th>
                            <th style="border:1px solid #94a3b8;padding:6px;width:128px;">Status</th>
                            <th style="border:1px solid #94a3b8;padding:6px;text-align:left;width:230px;">Catatan / Histori Revisi</th>
                        </tr>
                    </thead>
                    <tbody>${taskRowsHtml}</tbody>
                </table>

                <div class="sig-block" style="display:flex;justify-content:space-between;margin-top:22px;padding:0 26px;font-size:10.5px;text-align:center;page-break-inside:avoid;break-inside:avoid;">
                    <div>
                        <div>Mengetahui,</div>
                        <div>Orang Tua / Wali Siswa</div>
                        <div style="height:56px;"></div>
                        <div style="border-bottom:1px solid #0f172a;width:170px;margin:0 auto;"></div>
                    </div>
                    <div>
                        <div>Malang, ${esc(todayId)}</div>
                        <div>Guru Pembimbing</div>
                        <div style="height:56px;"></div>
                        <div style="font-weight:700;text-decoration:underline;">${esc(mentor?.full_name || '________________________')}</div>
                    </div>
                </div>

                <div style="margin-top:18px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;">
                    <span>Dokumen Resmi Program Keahlian Animasi &mdash; SMK Negeri 4 Malang</span>
                    <span>Dicetak melalui Sistem Monitoring AniTrack</span>
                </div>
            </div>`;
    }

    function printStudentsReportPdf(studentsArray = [], ctx = {}, titleLabel = 'Laporan Rapor Jurnal Siswa — SMKN 4 Malang') {
        if (!studentsArray || !studentsArray.length) {
            showToast('Tidak ada data siswa untuk dicetak.');
            return;
        }
        const pagesHtml = studentsArray.map((s) => buildStudentReportPrintHtml(s, ctx)).join('');
        const fullDoc = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${esc(titleLabel)}</title>
            <style>
                @page { size: A4 portrait; margin: 12mm 14mm; }
                body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 14px; background: #fff; }
                .report-page { page-break-after: always; padding: 4px 2px; }
                .report-page:last-child { page-break-after: auto; }
                .kop-wrap { page-break-inside: avoid; break-inside: avoid; }
                @media print {
                    body { padding: 0; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
            </style>
        </head><body>${pagesHtml}<script>
            (function(){
                var printed = false;
                function goPrint(){ if (printed) return; printed = true; window.print(); }
                window.onload = function(){
                    var imgs = Array.prototype.slice.call(document.images || []);
                    if (!imgs.length) { setTimeout(goPrint, 250); return; }
                    var left = imgs.length;
                    function done(){ left -= 1; if (left <= 0) setTimeout(goPrint, 200); }
                    imgs.forEach(function(im){
                        if (im.complete) { done(); }
                        else { im.addEventListener('load', done); im.addEventListener('error', done); }
                    });
                    setTimeout(goPrint, 1800);
                };
            })();
        <\/script></body></html>`;

        const win = window.open('', '_blank');
        if (!win) {
            showToast('Popup cetak diblokir browser. Izinkan popup untuk situs ini lalu klik Cetak PDF lagi.');
            return;
        }
        win.document.open();
        win.document.write(fullDoc);
        win.document.close();
    }

    // ==================== 1. MODE GELAP (DARK MODE ENGINE) ====================
    const DARK_THEME_STORAGE_KEY = 'anitrack_theme';

    function injectDarkModeStyles() {
        let st = document.getElementById('anitrackDarkStyle');
        if (st) {
            // Pastikan stylesheet dark mode selalu berada di paling bawah <head> (di bawah style Tailwind CDN)
            document.head.appendChild(st);
            return;
        }
        st = document.createElement('style');
        st.id = 'anitrackDarkStyle';
        st.textContent = `
            :root { color-scheme: light; }
            html.dark { color-scheme: dark; }
            .anitrack-xscroll { scrollbar-width: thin; scrollbar-color: #94A3B8 #EEF2F7; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; }
            .anitrack-xscroll::-webkit-scrollbar { height: 11px; width: 11px; }
            .anitrack-xscroll::-webkit-scrollbar-track { background: #EEF2F7; border-radius: 999px; }
            .anitrack-xscroll::-webkit-scrollbar-thumb { background: #94A3B8; border-radius: 999px; border: 2px solid #EEF2F7; }
            .anitrack-xscroll::-webkit-scrollbar-thumb:hover { background: #0095FF; }
            html.dark .anitrack-xscroll { scrollbar-color: #475569 #1E293B; }
            html.dark .anitrack-xscroll::-webkit-scrollbar-track { background: #1E293B; }
            html.dark .anitrack-xscroll::-webkit-scrollbar-thumb { background: #475569; border-color: #1E293B; }
            html.dark .anitrack-xscroll::-webkit-scrollbar-thumb:hover { background: #38BDF8; }
            #checklistTableScroll.is-scrolled .ck-sticky-col { box-shadow: 6px 0 12px -4px rgba(15, 23, 42, 0.14); }
            html.dark #checklistTableScroll.is-scrolled .ck-sticky-col { box-shadow: 6px 0 14px -4px rgba(0, 0, 0, 0.55); }
            html.dark, html.dark body { background-color: #0B1120 !important; color: #E2E8F0 !important; }
            html.dark section.bg-\\[\\#F3F6FB\\], html.dark div.bg-\\[\\#F3F6FB\\], html.dark .bg-\\[\\#F3F6FB\\] { background-color: #0B1120 !important; }
            html.dark aside#sidebar, html.dark header, html.dark nav.fixed, html.dark .bg-white { background-color: #111827 !important; }
            html.dark header.bg-white\\/95, html.dark nav.bg-white\\/95 { background-color: rgba(17, 24, 39, 0.94) !important; }
            html.dark .bg-\\[\\#FAFBFD\\], html.dark .bg-\\[\\#F7F9FC\\], html.dark .bg-\\[\\#F7FAFF\\], html.dark .bg-\\[\\#F8FBFF\\], html.dark .bg-\\[\\#F4F8FF\\], html.dark .bg-slate-50 { background-color: #1A2438 !important; }
            html.dark .bg-\\[\\#F1F5F9\\], html.dark .bg-slate-100, html.dark .bg-slate-100\\/80 { background-color: #1E293B !important; }
            html.dark .bg-\\[\\#EAF4FF\\], html.dark .bg-\\[\\#F0F9FF\\], html.dark .bg-\\[\\#E0F2FE\\] { background-color: rgba(0, 149, 255, 0.16) !important; }
            html.dark .bg-\\[\\#E3F6F3\\], html.dark .bg-\\[\\#E2F5F2\\], html.dark .bg-\\[\\#F2FBF9\\], html.dark .bg-\\[\\#F0FDF4\\], html.dark .bg-\\[\\#F5FBF7\\], html.dark .bg-\\[\\#E7F9EE\\], html.dark .bg-\\[\\#DCFCE7\\] { background-color: rgba(16, 185, 129, 0.16) !important; }
            html.dark .bg-\\[\\#FFF0F4\\], html.dark .bg-\\[\\#FFF1F5\\], html.dark .bg-\\[\\#FFF5F7\\], html.dark .bg-\\[\\#FFF8FA\\], html.dark .bg-\\[\\#FFE4EC\\] { background-color: rgba(244, 63, 94, 0.16) !important; }
            html.dark .bg-\\[\\#FFF6D6\\], html.dark .bg-\\[\\#FFFDF5\\], html.dark .bg-\\[\\#FFFBEB\\] { background-color: rgba(245, 158, 11, 0.16) !important; }
            html.dark .bg-\\[\\#EEF2FF\\] { background-color: rgba(99, 102, 241, 0.2) !important; }
            html.dark .border-\\[\\#EDF1F7\\], html.dark .border-\\[\\#E2E8F0\\], html.dark .border-\\[\\#E8EEF6\\], html.dark .border-\\[\\#F1F5F9\\], html.dark .border-\\[\\#DCEBFF\\], html.dark .border-\\[\\#CBE5FF\\], html.dark .border-\\[\\#DCE5F2\\], html.dark .border-\\[\\#DCEEEB\\], html.dark .border-\\[\\#BBE9E2\\], html.dark .border-\\[\\#BAE6FD\\], html.dark .border-slate-200 { border-color: #253349 !important; }
            html.dark .border-\\[\\#86EFAC\\], html.dark .border-\\[\\#BBF7D0\\] { border-color: rgba(16, 185, 129, 0.4) !important; }
            html.dark .border-\\[\\#FDE68A\\] { border-color: rgba(245, 158, 11, 0.4) !important; }
            html.dark .border-\\[\\#FECDD6\\] { border-color: rgba(244, 63, 94, 0.4) !important; }
            html.dark .divide-\\[\\#EDF1F7\\] > :not([hidden]) ~ :not([hidden]), html.dark .divide-\\[\\#F1F5F9\\] > :not([hidden]) ~ :not([hidden]) { border-color: #253349 !important; }
            html.dark .text-\\[\\#1E293B\\], html.dark .text-slate-800, html.dark .text-slate-700 { color: #F1F5F9 !important; }
            html.dark .text-slate-600, html.dark .text-slate-500 { color: #94A3B8 !important; }
            html.dark .text-slate-400 { color: #64748B !important; }
            html.dark .text-\\[\\#1D5E55\\], html.dark .text-\\[\\#15803D\\], html.dark .text-\\[\\#166534\\] { color: #6EE7B7 !important; }
            html.dark .text-\\[\\#78350F\\], html.dark .text-\\[\\#92400E\\], html.dark .text-\\[\\#B45309\\], html.dark .text-\\[\\#9A6F00\\] { color: #FCD34D !important; }
            html.dark .text-\\[\\#0369A1\\], html.dark .text-\\[\\#0082E6\\] { color: #38BDF8 !important; }
            html.dark .text-\\[\\#BE123C\\], html.dark .text-\\[\\#9F1239\\] { color: #FDA4AF !important; }
            html.dark #checklistMainTable thead th { background-color: #162033 !important; }
            html.dark #checklistMainTable thead tr:nth-child(2) th { background-color: #132A2E !important; color: #6EE7B7 !important; }
            html.dark input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), html.dark select, html.dark textarea { background-color: #0F172A !important; color: #F1F5F9 !important; border-color: #334155 !important; }
            html.dark input::placeholder, html.dark textarea::placeholder { color: #64748B !important; }
            html.dark .hover\\:bg-\\[\\#F8FBFF\\]:hover, html.dark .hover\\:bg-\\[\\#F7F9FC\\]:hover, html.dark .hover\\:bg-\\[\\#F4F8FF\\]:hover, html.dark .hover\\:bg-slate-50:hover { background-color: #1E293B !important; }
            html.dark tr:hover > td.sticky { background-color: #1E293B !important; }
            html.dark td.sticky, html.dark th.sticky { background-color: #111827 !important; }
            html.dark .shadow-card { box-shadow: 0 2px 14px rgba(0, 0, 0, 0.35) !important; }
            html.dark #anitrackNotifPopover { background-color: #111827 !important; border-color: #253349 !important; }

            /* ==================== MOBILE ANDROID, IPHONE & PWA POLISH ==================== */
            html, body { overscroll-behavior-y: contain; -webkit-text-size-adjust: 100%; }
            button, a, [role="button"], label { touch-action: manipulation; }
            #appToast { top: calc(1rem + env(safe-area-inset-top)) !important; }
            header.sticky { padding-top: env(safe-area-inset-top); }
            .mob-link { min-height: 52px; transition: background-color 150ms ease, color 150ms ease, transform 120ms ease; }
            .mob-link:active { transform: scale(0.95); }
            .mob-link.text-\\[\\#0095FF\\] { background-color: rgba(0, 149, 255, 0.12); }
            html.dark .mob-link.text-\\[\\#0095FF\\] { background-color: rgba(56, 189, 248, 0.18); }

            @media (max-width: 1023px) {
                #sidebar {
                    height: 100dvh !important;
                    max-height: 100dvh;
                    width: min(84vw, 286px) !important;
                    overflow-y: auto;
                    overscroll-behavior: contain;
                    -webkit-overflow-scrolling: touch;
                    padding-top: max(1rem, env(safe-area-inset-top)) !important;
                    padding-bottom: max(1.25rem, env(safe-area-inset-bottom)) !important;
                }
                #sidebar .sidebar-label {
                    max-width: 190px !important;
                    opacity: 1 !important;
                    margin-left: 12px !important;
                    transform: translateX(0) !important;
                    pointer-events: auto !important;
                    font-size: 0.9375rem !important;
                    font-weight: 700 !important;
                }
                #sidebar .nav-item {
                    min-height: 48px !important;
                    padding-top: 0.65rem !important;
                    padding-bottom: 0.65rem !important;
                    padding-right: 14px !important;
                }
                #sidebar .nav-tooltip { display: none !important; }
            }

            @media (max-width: 639px) {
                /* 1. Tipografi nyaman dibaca di layar HP (tidak ada font mikro 9–11px yang menyiksa mata) */
                .text-\\[9px\\], .text-\\[9\\.5px\\], .text-\\[10px\\], .text-\\[10\\.5px\\] {
                    font-size: 0.75rem !important;
                    line-height: 1.35 !important;
                }
                .text-\\[11px\\] {
                    font-size: 0.8125rem !important;
                    line-height: 1.4 !important;
                }
                p.text-xs, div.text-xs, span.text-xs, label.text-xs, li.text-xs, td.text-xs, th.text-xs {
                    font-size: 0.84rem !important;
                    line-height: 1.45 !important;
                }
                /* Label bottom nav tetap pas untuk 5 tab tanpa patah baris */
                nav.fixed .mob-link span {
                    font-size: 11px !important;
                    line-height: 1.15 !important;
                    font-weight: 700 !important;
                }
                nav.fixed .mob-link svg {
                    width: 22px !important;
                    height: 22px !important;
                }

                /* 2. Ukuran sentuh tombol nyaman untuk jari (standar Android Material & Apple HIG) */
                main button:not(.mob-link):not(.nav-item):not([data-compact-btn]),
                main a.rounded-xl,
                main a.rounded-lg,
                main label[for].rounded-xl,
                section button:not(.mob-link):not(.nav-item):not([data-compact-btn]),
                [id$="Modal"] button:not([data-compact-btn]),
                #anitrackPwaModal button {
                    min-height: 40px;
                    font-size: 0.84rem !important;
                    line-height: 1.25 !important;
                }
                main button.bg-\\[\\#0095FF\\],
                main button.bg-\\[\\#16A34A\\],
                main button.bg-\\[\\#15803D\\],
                main button.bg-\\[\\#4CB6A7\\],
                main button.bg-gradient-to-r,
                section button[type="submit"],
                [id$="Modal"] button.bg-\\[\\#0095FF\\],
                #anitrackPwaModal button.bg-\\[\\#0095FF\\] {
                    min-height: 44px !important;
                    font-size: 0.875rem !important;
                    padding-top: 0.625rem !important;
                    padding-bottom: 0.625rem !important;
                }
                /* Tombol aksi di dalam tabel (misal: Ortu, PDF, Hapus, Edit) tetap lega disentuh tanpa merusak tabel */
                td button, td a.rounded-lg, td a.rounded-xl {
                    min-height: 36px !important;
                    padding: 0.375rem 0.65rem !important;
                    font-size: 0.8rem !important;
                }
                /* Header topbar HP tetap ringkas agar judul AniTrack & nama menu tampil penuh tanpa terpotong */
                header button.w-9.h-9 {
                    width: 36px !important;
                    height: 36px !important;
                }
                header > div {
                    padding-left: 0.75rem !important;
                    padding-right: 0.75rem !important;
                    gap: 0.5rem !important;
                }

                /* 3. Input, Select, Textarea & Checkbox anti auto-zoom iOS Safari dan nyaman disentuh */
                input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
                select, textarea {
                    font-size: 16px !important;
                }
                input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
                select {
                    min-height: 44px;
                }
                td select {
                    min-height: 38px !important;
                    font-size: 14px !important;
                }
                input[type="checkbox"], input[type="radio"] {
                    width: 20px !important;
                    height: 20px !important;
                    flex-shrink: 0;
                }

                /* 4. Ruang bawah konten agar tidak pernah tertutup bottom nav bar */
                main {
                    padding-bottom: calc(5.75rem + env(safe-area-inset-bottom)) !important;
                }

                /* 5. Kolom sticky Project Update & Popover Notifikasi rapi di layar HP */
                .ck-sticky-col {
                    min-width: 136px !important;
                    max-width: 158px !important;
                    padding-left: 0.65rem !important;
                    padding-right: 0.65rem !important;
                }
                #anitrackNotifPopover {
                    top: calc(68px + env(safe-area-inset-top)) !important;
                    left: 0.75rem !important;
                    right: 0.75rem !important;
                    width: auto !important;
                    max-width: none !important;
                }
                #anitrackNotifPopover button {
                    min-height: 36px !important;
                    min-width: 36px !important;
                }
                /* Pastikan modal tetap bisa di-scroll nyaman di HP layar kecil */
                [id$="Modal"] > div, #anitrackPwaModal > div {
                    max-height: calc(100dvh - 2rem);
                    overflow-y: auto;
                    -webkit-overflow-scrolling: touch;
                }
            }

            @media (display-mode: standalone) {
                header, nav, aside { -webkit-user-select: none; user-select: none; }
            }
        `;
        document.head.appendChild(st);
    }

    function updateThemeColorMeta(isDark) {
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'theme-color';
            document.head.appendChild(meta);
        }
        meta.content = isDark ? '#111827' : '#FFFFFF';

        let cs = document.querySelector('meta[name="color-scheme"]');
        if (!cs) {
            cs = document.createElement('meta');
            cs.name = 'color-scheme';
            document.head.appendChild(cs);
        }
        cs.content = isDark ? 'dark' : 'light';
    }

    function updateDarkModeButtons(isDark) {
        document.querySelectorAll('[data-dark-toggle]').forEach((btn) => {
            btn.title = isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap';
            btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
            const icon = btn.querySelector('[data-dark-icon]');
            if (icon) icon.textContent = isDark ? '☀️' : '🌙';
        });
    }

    function applyDarkMode(isDark) {
        const dark = Boolean(isDark);
        injectDarkModeStyles();
        document.documentElement.classList.toggle('dark', dark);
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
        document.documentElement.style.backgroundColor = dark ? '#0B1120' : '#F3F6FB';
        if (document.body) {
            document.body.classList.toggle('dark', dark);
            document.body.style.backgroundColor = dark ? '#0B1120' : '#F3F6FB';
            document.body.style.color = dark ? '#E2E8F0' : '#1E293B';
        }
        updateThemeColorMeta(dark);
        try { localStorage.setItem(DARK_THEME_STORAGE_KEY, dark ? 'dark' : 'light'); } catch { /* ignore */ }
        updateDarkModeButtons(dark);
        try {
            if (global.AniTrackNative && typeof global.AniTrackNative.setTheme === 'function') {
                global.AniTrackNative.setTheme(dark);
            }
        } catch { /* ignore */ }
    }

    function initDarkMode() {
        let saved = 'light';
        try { saved = localStorage.getItem(DARK_THEME_STORAGE_KEY) || 'light'; } catch { /* ignore */ }
        applyDarkMode(saved === 'dark');
    }

    function toggleDarkMode() {
        const next = !document.documentElement.classList.contains('dark');
        applyDarkMode(next);
        showToast(next ? 'Mode Gelap aktif 🌙' : 'Mode Terang aktif ☀️');
    }
    global.toggleDarkMode = toggleDarkMode;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDarkMode);
    } else {
        initDarkMode();
    }

    // ==================== 1B. PWA & SMARTPHONE APP INSTALLER (ANDROID & IPHONE) ====================
    let deferredPwaPrompt = null;

    function isPwaStandalone() {
        try {
            return Boolean(
                global.Capacitor
                || (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches)
                || global.navigator.standalone === true
            );
        } catch {
            return false;
        }
    }

    function detectMobileOs() {
        const ua = (global.navigator?.userAgent || '').toLowerCase();
        const isIos = /iphone|ipad|ipod/.test(ua)
            || (global.navigator?.platform === 'MacIntel' && (global.navigator?.maxTouchPoints || 0) > 1);
        const isAndroid = /android/.test(ua);
        return { isIos, isAndroid };
    }

    function updatePwaInstallButtons() {
        const standalone = isPwaStandalone();
        const isNativeApk = Boolean(global.AniTrackNative);
        const { isIos, isAndroid } = detectMobileOs();
        document.querySelectorAll('[data-pwa-install-wrap]').forEach((wrap) => {
            wrap.classList.toggle('hidden', standalone);
        });
        document.querySelectorAll('[data-native-notif-wrap]').forEach((wrap) => {
            wrap.classList.toggle('hidden', !isNativeApk);
        });
        document.querySelectorAll('[data-pwa-install-label]').forEach((el) => {
            if (deferredPwaPrompt) {
                el.textContent = 'Install Aplikasi AniTrack (Android)';
            } else if (isIos) {
                el.textContent = 'Pasang AniTrack di iPhone / iPad';
            } else if (isAndroid) {
                el.textContent = 'Pasang AniTrack di HP Android';
            } else {
                el.textContent = 'Pasang Aplikasi di HP / Desktop';
            }
        });
    }

    global.testNativeNotification = async function () {
        try {
            if (global.AniTrackNative && typeof global.AniTrackNative.getFcmToken === 'function') {
                const tok = global.AniTrackNative.getFcmToken();
                if (tok) await registerNativeFcmToken(tok);
            }
            showToast('Mengirim push notifikasi FCM ke HP Anda...');
            const res = await sendAniTrackPush({ mode: 'test_self' });
            if (res && res.ok && Number(res.sent || 0) > 0) {
                showToast('✅ Push FCM terkirim! Notifikasi aktif walau aplikasi ditutup total 🔔');
                return;
            }
            if (global.AniTrackNative && typeof global.AniTrackNative.testNotification === 'function') {
                global.AniTrackNative.testNotification();
                showToast('Notifikasi lokal terkirim 🔔 (Perbarui APK terbaru untuk Push FCM saat app ditutup)');
                return;
            }
            showToast(res?.error || 'Belum ada HP Android yang terdaftar untuk akun ini.');
        } catch {
            if (global.AniTrackNative && typeof global.AniTrackNative.testNotification === 'function') {
                global.AniTrackNative.testNotification();
                showToast('Notifikasi tes dikirim ke bar atas HP Android 🔔');
            }
        }
    };

    function openPwaGuideModal() {
        const { isIos, isAndroid } = detectMobileOs();
        let modal = document.getElementById('anitrackPwaModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackPwaModal';
            modal.className = 'fixed inset-0 z-[95] hidden bg-slate-900/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            document.body.appendChild(modal);
        }

        const title = isIos
            ? 'Pasang AniTrack di iPhone / iPad'
            : (isAndroid ? 'Pasang AniTrack di HP Android' : 'Pasang Aplikasi AniTrack');

        const stepsHtml = isIos
            ? `
                <div class="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] p-3 text-xs text-[#0369A1] font-medium">
                    Pastikan membuka link ini menggunakan browser <strong>Safari</strong> di iPhone/iPad.
                </div>
                <ol class="space-y-2.5 text-xs sm:text-sm text-slate-600">
                    <li class="flex items-start gap-2.5">
                        <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                        <span>Ketuk tombol <strong>Bagikan (Share)</strong> ikon kotak berpanah ke atas <strong>⬆️</strong> di bar bawah Safari.</span>
                    </li>
                    <li class="flex items-start gap-2.5">
                        <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                        <span>Geser ke bawah, lalu ketuk <strong>"Tambahkan ke Layar Utama"</strong> (<em>Add to Home Screen</em>).</span>
                    </li>
                    <li class="flex items-start gap-2.5">
                        <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                        <span>Ketuk <strong>"Tambah"</strong> di pojok kanan atas. Ikon <strong>AniTrack</strong> siap dibuka layar penuh seperti aplikasi!</span>
                    </li>
                </ol>
            `
            : (isAndroid
                ? `
                    <ol class="space-y-2.5 text-xs sm:text-sm text-slate-600">
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                            <span>Buka halaman ini di <strong>Google Chrome</strong> Android, lalu ketuk ikon <strong>titik tiga (⋮)</strong> di pojok kanan atas.</span>
                        </li>
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                            <span>Pilih menu <strong>"Tambahkan ke layar utama"</strong> atau <strong>"Instal aplikasi"</strong> (<em>Install app</em>).</span>
                        </li>
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                            <span>Ketuk <strong>"Instal"</strong> — aplikasi <strong>AniTrack</strong> akan tampil layar penuh tanpa address bar browser!</span>
                        </li>
                    </ol>
                `
                : `
                    <ol class="space-y-2.5 text-xs sm:text-sm text-slate-600">
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                            <span>Untuk <strong>Android</strong>: buka di Chrome → ketuk menu <strong>⋮</strong> → pilih <strong>"Instal aplikasi"</strong>.</span>
                        </li>
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                            <span>Untuk <strong>iPhone</strong>: buka di Safari → ketuk tombol <strong>Share (⬆️)</strong> → pilih <strong>"Tambahkan ke Layar Utama"</strong>.</span>
                        </li>
                        <li class="flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                            <span>Untuk <strong>PC/Laptop</strong>: klik ikon <strong>Install (⊕)</strong> di ujung kanan address bar Chrome/Edge.</span>
                        </li>
                    </ol>
                `);

        const apkDownloadBox = !isIos
            ? `
                <div class="space-y-2">
                    <a href="https://drive.google.com/file/d/1DH8TkrS8kEx1S2Fr4P-ztARc_dSyn2ic/view?usp=sharing" target="_blank" rel="noopener noreferrer"
                        class="w-full py-2.5 px-4 rounded-xl bg-[#E7F9EE] hover:bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-sm font-bold inline-flex items-center justify-center gap-2 transition">
                        <span>🤖</span>
                        <span>Download APK Android (Google Drive)</span>
                    </a>
                    <a href="https://github.com/Hargunt0911/anitrack/releases/latest/download/AniTrack-Android.apk" target="_blank" rel="noopener noreferrer"
                        class="w-full py-2 px-4 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-slate-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition">
                        <span>⬇️</span>
                        <span>Link Alternatif APK (GitHub Releases)</span>
                    </a>
                </div>
            `
            : '';

        modal.innerHTML = `
            <div class="w-full max-w-md bg-white border border-[#EDF1F7] rounded-2xl shadow-2xl overflow-hidden">
                <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                        <img src="./logo-anitrack.png" alt="AniTrack" class="w-10 h-10 rounded-xl object-contain shrink-0 bg-white p-1 border border-[#E8EEF6]" />
                        <div class="min-w-0">
                            <div class="text-sm font-extrabold text-[#1E293B] truncate">${title}</div>
                            <div class="text-[11px] text-slate-500">Buka cepat dari Layar Utama HP (tanpa Play Store)</div>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('anitrackPwaModal').classList.add('hidden')"
                        class="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] text-slate-500 hover:text-slate-800 text-sm font-bold flex items-center justify-center shrink-0 cursor-pointer">✕</button>
                </div>
                <div class="p-5 space-y-4">
                    ${apkDownloadBox}
                    ${stepsHtml}
                    <button type="button" onclick="document.getElementById('anitrackPwaModal').classList.add('hidden')"
                        class="w-full py-2.5 px-4 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-sm font-bold shadow-blueGlow transition cursor-pointer">
                        Mengerti
                    </button>
                </div>
            </div>
        `;
        modal.classList.remove('hidden');
    }

    async function promptPwaInstall() {
        if (isPwaStandalone()) {
            showToast('AniTrack sudah terpasang & berjalan dalam mode aplikasi ✅');
            return;
        }
        if (deferredPwaPrompt) {
            try {
                deferredPwaPrompt.prompt();
                const choice = await deferredPwaPrompt.userChoice;
                deferredPwaPrompt = null;
                updatePwaInstallButtons();
                if (choice?.outcome === 'accepted') {
                    showToast('AniTrack sedang dipasang ke Layar Utama HP... 📲');
                }
                return;
            } catch {
                deferredPwaPrompt = null;
            }
        }
        openPwaGuideModal();
    }

    let androidApkUpdateInfo = null;
    let androidApkUpdating = false;

    function renderAndroidApkUpdateCard(info) {
        if (!info || !info.hasUpdate) return;
        const verLabel = info.remoteVersionName ? `v${info.remoteVersionName}` : `#${info.remoteVersionCode || ''}`;
        const localLabel = info.localVersionName ? `v${info.localVersionName}` : '';
        let card = document.getElementById('anitrackAppUpdateBar');
        if (!card) {
            card = document.createElement('div');
            card.id = 'anitrackAppUpdateBar';
            card.setAttribute('role', 'status');
            card.style.cssText = 'position:fixed;left:12px;right:12px;bottom:max(14px,env(safe-area-inset-bottom));max-width:520px;margin:0 auto;z-index:9990;background:linear-gradient(135deg,#0082E6 0%,#1D4ED8 100%);color:#FFFFFF;border-radius:16px;box-shadow:0 16px 38px rgba(15,23,42,0.34);overflow:hidden;border:1px solid rgba(255,255,255,0.22);font-family:inherit;';
            document.body.appendChild(card);
        }
        card.innerHTML = `
            <div style="display:flex;align-items:center;gap:12px;padding:12px 14px;">
                <div style="width:36px;height:36px;border-radius:11px;background:rgba(255,255,255,0.18);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">⬆️</div>
                <div style="min-width:0;flex:1;">
                    <div style="font-size:13px;font-weight:800;line-height:1.25;">Pembaruan AniTrack ${esc(verLabel)} Tersedia</div>
                    <div id="anitrackApkUpdateSub" style="font-size:11px;opacity:0.9;margin-top:2px;line-height:1.3;">${localLabel ? `Versi terpasang ${esc(localLabel)} • ` : ''}Update langsung tanpa instal ulang &amp; tetap login.</div>
                </div>
                <button id="anitrackApkUpdateBtn" type="button" onclick="startAniTrackApkUpdate()" style="background:#FFFFFF;color:#1D4ED8;font-size:12px;font-weight:800;padding:8px 13px;border-radius:10px;border:none;cursor:pointer;white-space:nowrap;flex-shrink:0;box-shadow:0 2px 6px rgba(15,23,42,0.16);">Perbarui</button>
                <button id="anitrackApkUpdateClose" type="button" onclick="dismissAniTrackApkUpdate()" aria-label="Tutup" style="background:rgba(255,255,255,0.16);color:#FFFFFF;width:28px;height:28px;border-radius:8px;border:none;cursor:pointer;font-size:13px;font-weight:700;flex-shrink:0;display:flex;align-items:center;justify-content:center;">✕</button>
            </div>
            <div style="height:3px;width:100%;background:rgba(255,255,255,0.18);">
                <div id="anitrackApkUpdateBarFill" style="height:100%;width:0%;background:#A5F3FC;transition:width 0.2s ease;"></div>
            </div>
        `;
    }

    function initAndroidInAppUpdater() {
        if (!global.AniTrackNative || typeof global.AniTrackNative.checkAppUpdate !== 'function') return;

        global.__onAniTrackUpdateCheck = function (rawPayload) {
            try {
                const info = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
                if (!info || !info.hasUpdate) {
                    document.getElementById('anitrackAppUpdateBar')?.remove();
                    return;
                }
                let dismissedCode = '';
                try { dismissedCode = sessionStorage.getItem('anitrack_dismiss_apk_update') || ''; } catch { /* ignore */ }
                if (dismissedCode && dismissedCode === String(info.remoteVersionCode || '')) return;
                androidApkUpdateInfo = info;
                renderAndroidApkUpdateCard(info);
            } catch { /* ignore */ }
        };

        global.__onAniTrackUpdateProgress = function (pctRaw) {
            const pct = Number(pctRaw);
            const btn = document.getElementById('anitrackApkUpdateBtn');
            const fill = document.getElementById('anitrackApkUpdateBarFill');
            const sub = document.getElementById('anitrackApkUpdateSub');
            const closeBtn = document.getElementById('anitrackApkUpdateClose');
            if (pct < 0) {
                androidApkUpdating = false;
                if (btn) { btn.disabled = false; btn.textContent = 'Coba Lagi'; }
                if (fill) fill.style.width = '0%';
                if (closeBtn) closeBtn.style.display = 'flex';
                if (sub) sub.textContent = 'Mengalihkan unduhan ke browser HP...';
                showToast('Mengalihkan unduhan pembaruan ke browser...');
                return;
            }
            if (pct >= 100) {
                androidApkUpdating = false;
                if (btn) { btn.disabled = false; btn.textContent = 'Pasang'; }
                if (fill) fill.style.width = '100%';
                if (closeBtn) closeBtn.style.display = 'flex';
                if (sub) sub.textContent = 'Selesai diunduh — ketuk "Perbarui / Update" di layar Android.';
                showToast('Pembaruan siap dipasang — pilih "Perbarui / Update" ✓');
                return;
            }
            if (btn) { btn.disabled = true; btn.textContent = `${Math.max(0, Math.min(99, Math.round(pct)))}%`; }
            if (fill) fill.style.width = `${Math.max(3, Math.min(99, Math.round(pct)))}%`;
            if (sub) sub.textContent = `Mengunduh pembaruan aplikasi (${Math.round(pct)}%)...`;
        };

        global.startAniTrackApkUpdate = function () {
            if (!androidApkUpdateInfo || androidApkUpdating) return;
            if (!global.AniTrackNative || typeof global.AniTrackNative.downloadAndInstallUpdate !== 'function') return;
            androidApkUpdating = true;
            const btn = document.getElementById('anitrackApkUpdateBtn');
            const closeBtn = document.getElementById('anitrackApkUpdateClose');
            if (btn) { btn.disabled = true; btn.textContent = '0%'; }
            if (closeBtn) closeBtn.style.display = 'none';
            try {
                global.AniTrackNative.downloadAndInstallUpdate(androidApkUpdateInfo.apkUrl || '');
            } catch {
                androidApkUpdating = false;
                if (btn) { btn.disabled = false; btn.textContent = 'Perbarui'; }
                if (closeBtn) closeBtn.style.display = 'flex';
            }
        };

        global.dismissAniTrackApkUpdate = function () {
            if (androidApkUpdating) return;
            try {
                if (androidApkUpdateInfo?.remoteVersionCode) {
                    sessionStorage.setItem('anitrack_dismiss_apk_update', String(androidApkUpdateInfo.remoteVersionCode));
                }
            } catch { /* ignore */ }
            document.getElementById('anitrackAppUpdateBar')?.remove();
        };

        setTimeout(() => {
            try { global.AniTrackNative.checkAppUpdate(); } catch { /* ignore */ }
        }, 1800);
    }

    // ==================== ANIBOT AI (GEMINI MENTOR & ASISTEN GURU) ====================
    // Master saklar AniBot AI — ubah ke true jika ingin mengaktifkan kembali widget & tombol AI
    const ANIBOT_FEATURE_ENABLED = false;

    async function callAniTrackAi(payload = {}) {
        if (!ANIBOT_FEATURE_ENABLED) {
            return { ok: false, error: 'Fitur AniBot AI sedang dinonaktifkan sementara.' };
        }
        try {
            const tok = getSessionToken();
            if (!tok) return { ok: false, error: 'Silakan login ulang untuk menggunakan AniBot AI.' };
            const res = await fetch(`${SUPABASE_URL}/functions/v1/anitrack-ai`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    apikey: SUPABASE_ANON_KEY,
                    'x-anitrack-session': tok
                },
                body: JSON.stringify(payload || {})
            });
            return await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
        } catch (err) {
            return { ok: false, error: err?.message || 'Gagal menghubungi server AI. Cek koneksi internet.' };
        }
    }

    function formatAiMarkdownLite(rawText) {
        let html = esc(String(rawText || '').trim());
        html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-200/70 font-mono text-[11px]">$1</code>');
        html = html.replace(/\r?\n/g, '<br>');
        return html;
    }

    async function initAniBotWidget() {
        if (!ANIBOT_FEATURE_ENABLED) return;
        const curU = getUser();
        if (!curU || !curU.id || !getSessionToken()) return;
        const pName = String(global.location?.pathname || '').toLowerCase();
        if (pName.endsWith('/index.html') || pName === '/' || pName.endsWith('/panduan.html')) return;
        if (document.getElementById('anibotFabBtn')) return;

        const isStudent = curU.role === 'student';
        if (isStudent) {
            try {
                const { data: cfgRow } = await supabase
                    .from('app_settings')
                    .select('value')
                    .eq('key', 'anibot_student_enabled')
                    .maybeSingle();
                if (String(cfgRow?.value || '').trim().toLowerCase() !== 'true') return;
            } catch {
                return;
            }
            if (document.getElementById('anibotFabBtn')) return;
        }

        const ANIBOT_ICON_SRC = './anibot-icon.png?v=20261202c';

        if (!document.getElementById('anibotStyle')) {
            const st = document.createElement('style');
            st.id = 'anibotStyle';
            st.textContent = `
                #anibotFabBtn {
                    position: fixed;
                    right: 16px;
                    bottom: 84px;
                    z-index: 89;
                    width: 54px;
                    height: 54px;
                    padding: 0;
                    border-radius: 999px;
                    background: linear-gradient(135deg, #0095FF 0%, #6366F1 100%);
                    color: #FFFFFF;
                    border: 2.5px solid #FFFFFF;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    box-shadow: 0 10px 28px rgba(37, 99, 235, 0.38), 0 2px 8px rgba(15, 23, 42, 0.14);
                    cursor: pointer;
                    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;
                }
                #anibotFabBtn:hover {
                    transform: translateY(-3px) scale(1.04);
                    box-shadow: 0 14px 34px rgba(37, 99, 235, 0.48), 0 4px 12px rgba(15, 23, 42, 0.16);
                }
                #anibotFabBtn .anibot-fab-avatar {
                    width: 100%;
                    height: 100%;
                    border-radius: 999px;
                    object-fit: cover;
                    display: block;
                }
                #anibotFabBtn .anibot-fab-close {
                    display: none;
                    font-size: 20px;
                    font-weight: 800;
                    line-height: 1;
                }
                #anibotFabBtn.is-open .anibot-fab-avatar,
                #anibotFabBtn.is-open .anibot-fab-dot { display: none; }
                #anibotFabBtn.is-open .anibot-fab-close { display: inline-flex; }
                #anibotFabBtn .anibot-fab-dot {
                    position: absolute;
                    right: 0;
                    bottom: 0;
                    width: 13px;
                    height: 13px;
                    border-radius: 999px;
                    background: #10B981;
                    border: 2px solid #FFFFFF;
                    box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.25);
                }
                #anibotFabBtn .anibot-fab-tip {
                    position: absolute;
                    right: 66px;
                    top: 50%;
                    transform: translateY(-50%) translateX(6px);
                    background: #0F172A;
                    color: #FFFFFF;
                    font-size: 11.5px;
                    font-weight: 700;
                    padding: 6px 11px;
                    border-radius: 10px;
                    white-space: nowrap;
                    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.22);
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.16s ease, transform 0.16s ease;
                }
                #anibotFabBtn:hover .anibot-fab-tip { opacity: 1; transform: translateY(-50%) translateX(0); }
                #anibotFabBtn.is-open .anibot-fab-tip { display: none; }
                #anibotDrawer {
                    position: fixed;
                    left: 10px;
                    right: 10px;
                    bottom: 82px;
                    height: min(74vh, 560px);
                    z-index: 90;
                    display: flex;
                    flex-direction: column;
                    background: #FFFFFF;
                    border: 1px solid #E2E8F0;
                    border-radius: 22px;
                    box-shadow: 0 22px 56px rgba(15, 23, 42, 0.24), 0 4px 16px rgba(15, 23, 42, 0.08);
                    overflow: hidden;
                    transform-origin: bottom right;
                    transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
                }
                #anibotDrawer.anibot-hidden {
                    opacity: 0;
                    transform: translateY(16px) scale(0.96);
                    pointer-events: none;
                    visibility: hidden;
                }
                @media (max-width: 639px) {
                    #anibotFabBtn.is-open { opacity: 0; pointer-events: none; }
                    #anibotFabBtn .anibot-fab-tip { display: none; }
                    #anibotDockBtn { display: none !important; }
                }
                @media (min-width: 640px) {
                    #anibotFabBtn { width: 58px; height: 58px; right: 22px; bottom: 22px; }
                    #anibotDrawer {
                        left: auto;
                        right: 22px;
                        bottom: 92px;
                        width: 392px;
                        max-width: calc(100vw - 36px);
                        height: min(585px, calc(100vh - 116px));
                    }
                    #anibotDrawer.is-docked {
                        top: 14px;
                        bottom: 92px;
                        right: 18px;
                        width: 430px;
                        height: auto;
                    }
                }
                html.dark #anibotFabBtn { border-color: #1E293B; }
                html.dark #anibotFabBtn .anibot-fab-dot { border-color: #1E293B; }
                html.dark #anibotDrawer { background-color: #111827 !important; border-color: #253349 !important; box-shadow: 0 22px 56px rgba(0, 0, 0, 0.55); }
                html.dark #anibotAdminBar { background-color: #172033 !important; border-color: #253349 !important; }
                html.dark #anibotMessages { background-color: #0B1120 !important; }
                html.dark .anibot-msg-ai { background-color: #1E293B !important; border-color: #334155 !important; color: #E2E8F0 !important; }
                html.dark .anibot-chip { background-color: #1E293B !important; border-color: #334155 !important; color: #CBD5E1 !important; }
                html.dark #anibotFooter { background-color: #111827 !important; border-color: #253349 !important; }
                html.dark #anibotInput { background-color: #1A2438 !important; border-color: #334155 !important; color: #F1F5F9 !important; }
            `;
            document.head.appendChild(st);
        }

        const canManageStudentAi = isAnyAdmin(curU) || pName.endsWith('/admin.html');
        const firstName = String(curU.full_name || '').trim().split(/\s+/)[0] || 'Sobat';
        const state = {
            open: false,
            docked: false,
            sending: false,
            studentEnabled: false,
            togglingStudent: false,
            quotaText: isStudent ? 'Kuota: 15/hari' : 'Kuota: 60/hari',
            pendingImgDataUrl: '',
            pendingImgMime: 'image/jpeg',
            messages: [
                {
                    role: 'model',
                    text: isStudent
                        ? `Halo **${firstName}**! Saya **AniBot**, asisten mentor Animasi SMKN 4 Malang 🎬\n\nTanyakan apa saja soal **Blender, After Effects, Krita, Animate, 12 Prinsip Animasi**, minta penjelasan catatan revisi guru, atau **unggah gambar screenshot karya/error** (ikon 📷) untuk saya bantu analisis!`
                        : `Halo **${firstName}**! Saya **AniBot AI** untuk Guru & Admin AniTrack 🎬\n\nBapak/Ibu bisa tanya ide rubrik penilaian, solusi teknis software animasi, atau gunakan tombol **✨ Rapikan dengan AI** di modal Revisi dan **✨ Analisis AI** di Detail KPI Siswa!`
                }
            ]
        };

        const quickChips = isStudent
            ? [
                '🎨 Tips bikin gerakan animasi tidak kaku',
                '🛠️ Cara atasi error render di Blender',
                '📝 Bantu pahami catatan revisi tugas saya',
                '⏰ Tips bagi waktu biar kejar Lencana Emas'
            ]
            : [
                '📋 Buatkan rubrik penilaian animasi 2D/3D',
                '🤝 Cara memotivasi siswa yang sering telat setor',
                '💡 Ide proyek animasi singkat untuk SMK'
            ];

        const fab = document.createElement('button');
        fab.id = 'anibotFabBtn';
        fab.type = 'button';
        fab.setAttribute('aria-label', 'Buka atau tutup chat AniBot AI');
        fab.setAttribute('aria-expanded', 'false');
        fab.innerHTML = `
            <img src="${ANIBOT_ICON_SRC}" alt="AniBot AI" class="anibot-fab-avatar" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" />
            <span style="display:none;font-size:22px;">🤖</span>
            <span class="anibot-fab-close" aria-hidden="true">✕</span>
            <span class="anibot-fab-dot" aria-hidden="true"></span>
            <span class="anibot-fab-tip">Tanya AniBot AI ✨</span>`;
        fab.onclick = () => toggleAniBotDrawer();
        document.body.appendChild(fab);

        function renderAniBotMessages() {
            const box = document.getElementById('anibotMessages');
            const qEl = document.getElementById('anibotQuotaBadge');
            if (qEl) qEl.textContent = state.quotaText;
            if (!box) return;
            box.innerHTML = state.messages.map((m) => {
                if (m.role === 'user') {
                    return `
                        <div class="flex justify-end">
                            <div class="max-w-[84%] rounded-2xl rounded-br-sm px-3.5 py-2.5 bg-[#0082E6] text-white text-xs leading-relaxed shadow-sm space-y-2">
                                ${m.imgUrl ? `<img src="${m.imgUrl}" alt="Lampiran gambar" class="max-h-40 rounded-lg border border-white/25 object-contain" />` : ''}
                                ${m.text ? `<div>${formatAiMarkdownLite(m.text)}</div>` : ''}
                            </div>
                        </div>`;
                }
                return `
                    <div class="flex items-end gap-2 justify-start">
                        <img src="${ANIBOT_ICON_SRC}" alt="AniBot" class="w-6 h-6 rounded-full object-cover border border-[#E2E8F0] shrink-0 shadow-xs" onerror="this.style.display='none'" />
                        <div class="anibot-msg-ai max-w-[85%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white border border-[#E2E8F0] text-[#1E293B] text-xs leading-relaxed shadow-xs">
                            ${formatAiMarkdownLite(m.text)}
                        </div>
                    </div>`;
            }).join('') + (state.sending ? `
                <div class="flex items-end gap-2 justify-start">
                    <img src="${ANIBOT_ICON_SRC}" alt="AniBot" class="w-6 h-6 rounded-full object-cover border border-[#E2E8F0] shrink-0" onerror="this.style.display='none'" />
                    <div class="anibot-msg-ai rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-white border border-[#E2E8F0] text-slate-400 text-xs font-semibold animate-pulse">
                        ✨ AniBot sedang mengetik...
                    </div>
                </div>` : '');
            box.scrollTop = box.scrollHeight;
        }

        function renderPendingImg() {
            const wrap = document.getElementById('anibotImgPreview');
            if (!wrap) return;
            if (!state.pendingImgDataUrl) {
                wrap.classList.add('hidden');
                wrap.innerHTML = '';
                return;
            }
            wrap.classList.remove('hidden');
            wrap.innerHTML = `
                <div class="inline-flex items-center gap-2 bg-[#EAF4FF] border border-[#BAE6FD] rounded-xl px-2.5 py-1.5">
                    <img src="${state.pendingImgDataUrl}" alt="Preview" class="w-9 h-9 rounded-lg object-cover border border-white" />
                    <span class="text-[11px] font-bold text-[#0082E6]">Gambar siap dianalisis</span>
                    <button type="button" onclick="clearAniBotPendingImage()" aria-label="Hapus gambar" class="text-xs font-bold text-rose-600 px-1 cursor-pointer">✕</button>
                </div>`;
        }

        global.clearAniBotPendingImage = function () {
            state.pendingImgDataUrl = '';
            const inp = document.getElementById('anibotImgInput');
            if (inp) inp.value = '';
            renderPendingImg();
        };

        global.handleAniBotImagePick = async function (inp) {
            const file = inp?.files?.[0];
            if (!file) return;
            try {
                const compressed = await compressProofImage(file, 1024, 0.78);
                state.pendingImgDataUrl = compressed;
                state.pendingImgMime = 'image/jpeg';
                renderPendingImg();
            } catch {
                showToast('Gagal membaca gambar. Coba pilih file JPG/PNG lain.');
            }
        };

        global.sendAniBotPrompt = async function (prefillText) {
            if (state.sending) return;
            const inp = document.getElementById('anibotInput');
            const text = (typeof prefillText === 'string' ? prefillText : (inp?.value || '')).trim();
            const imgDataUrl = state.pendingImgDataUrl || '';
            if (!text && !imgDataUrl) return;

            const history = state.messages
                .slice(1)
                .slice(-6)
                .map((m) => ({ role: m.role, text: m.text }));

            state.messages.push({ role: 'user', text: text || 'Tolong review gambar ini.', imgUrl: imgDataUrl });
            if (inp && typeof prefillText !== 'string') inp.value = '';
            state.pendingImgDataUrl = '';
            renderPendingImg();
            state.sending = true;
            renderAniBotMessages();

            const sendBtn = document.getElementById('anibotSendBtn');
            if (sendBtn) sendBtn.disabled = true;

            const base64Only = imgDataUrl.includes(',') ? imgDataUrl.split(',')[1] : '';
            const res = await callAniTrackAi({
                mode: 'chat',
                message: text,
                image_base64: base64Only || undefined,
                image_mime: state.pendingImgMime,
                history
            });

            state.sending = false;
            if (sendBtn) sendBtn.disabled = false;

            if (res && res.ok && res.reply) {
                state.messages.push({ role: 'model', text: res.reply });
                if (typeof res.remainingQuota === 'number' && typeof res.dailyLimit === 'number') {
                    state.quotaText = `Sisa kuota: ${res.remainingQuota}/${res.dailyLimit}`;
                }
            } else {
                state.messages.push({
                    role: 'model',
                    text: `⚠️ ${res?.error || 'Maaf, AniBot sedang sibuk. Coba kirim ulang beberapa detik lagi.'}`
                });
            }
            renderAniBotMessages();
        };

        global.resetAniBotChat = function () {
            state.messages = [state.messages[0]];
            state.pendingImgDataUrl = '';
            renderPendingImg();
            renderAniBotMessages();
        };

        global.closeAniBotModal = function () {
            state.open = false;
            const drawer = document.getElementById('anibotDrawer');
            if (drawer) drawer.classList.add('anibot-hidden');
            fab.classList.remove('is-open');
            fab.setAttribute('aria-expanded', 'false');
        };

        global.toggleAniBotDock = function () {
            state.docked = !state.docked;
            const drawer = document.getElementById('anibotDrawer');
            const dockBtn = document.getElementById('anibotDockBtn');
            if (drawer) drawer.classList.toggle('is-docked', state.docked);
            if (dockBtn) {
                dockBtn.title = state.docked ? 'Perkecil ke mode pop-up pojok' : 'Perluas ke panel samping penuh';
                dockBtn.textContent = state.docked ? '⤡' : '⤢';
            }
        };

        function toggleAniBotDrawer() {
            if (state.open) {
                global.closeAniBotModal();
                return;
            }
            openAniBotDrawer();
        }

        function renderAniBotAdminBar() {
            const bar = document.getElementById('anibotAdminBar');
            if (!bar || !canManageStudentAi) return;
            const on = Boolean(state.studentEnabled);
            bar.innerHTML = `
                <div class="min-w-0">
                    <div class="text-[11px] font-extrabold ${on ? 'text-emerald-700' : 'text-slate-700'}">
                        ${on ? '🎓 AniBot di Portal Siswa: AKTIF (15x/hari)' : '🔒 Mode Khusus Guru & Admin (Siswa: OFF)'}
                    </div>
                    <div class="text-[10px] text-slate-500">
                        ${on ? 'Ikon AniBot tampil di HP/web siswa.' : 'Layar siswa tetap bersih & kuota AI fokus untuk guru.'}
                    </div>
                </div>
                <button type="button" onclick="toggleStudentAniBotAccess()" ${state.togglingStudent ? 'disabled' : ''}
                    class="px-2.5 py-1.5 rounded-lg text-[10.5px] font-extrabold shrink-0 transition cursor-pointer ${on
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3730A3] border border-[#C7D2FE]'}">
                    ${state.togglingStudent ? 'Menyimpan...' : (on ? 'Matikan di Siswa' : 'Aktifkan di Siswa')}
                </button>`;
        }

        global.toggleStudentAniBotAccess = async function () {
            if (!canManageStudentAi || state.togglingStudent) return;
            const nextVal = !state.studentEnabled;
            state.togglingStudent = true;
            renderAniBotAdminBar();
            const res = await callAniTrackAi({ mode: 'toggle_student', enabled: nextVal });
            state.togglingStudent = false;
            if (res && res.ok) {
                state.studentEnabled = Boolean(res.studentEnabled);
                showToast(state.studentEnabled
                    ? 'AniBot AI untuk Siswa DIAKTIFKAN ✓ (kuota 15x/hari/siswa)'
                    : 'AniBot AI untuk Siswa DINONAKTIFKAN ✓ (khusus Guru & Admin)');
            } else {
                showToast(res?.error || 'Gagal mengubah akses AniBot siswa.');
            }
            renderAniBotAdminBar();
        };

        function openAniBotDrawer() {
            state.open = true;
            fab.classList.add('is-open');
            fab.setAttribute('aria-expanded', 'true');
            let drawer = document.getElementById('anibotDrawer');
            if (!drawer) {
                drawer = document.createElement('aside');
                drawer.id = 'anibotDrawer';
                drawer.setAttribute('role', 'dialog');
                drawer.setAttribute('aria-label', 'Chat AniBot AI');
                drawer.className = 'anibot-hidden';
                drawer.innerHTML = `
                    <div class="px-3.5 py-3 text-white flex items-center justify-between gap-2 shrink-0" style="background:linear-gradient(135deg,#0082E6 0%,#6366F1 100%);">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="relative shrink-0">
                                <img src="${ANIBOT_ICON_SRC}" alt="AniBot" class="w-9 h-9 rounded-full object-cover border-2 border-white/60 shadow-sm" onerror="this.style.display='none'" />
                                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0082E6] absolute -right-0.5 -bottom-0.5"></span>
                            </div>
                            <div class="min-w-0">
                                <div id="anibotModalTitle" class="text-sm font-extrabold leading-tight truncate">AniBot AI</div>
                                <div class="text-[10.5px] opacity-90 flex items-center gap-1.5 mt-0.5 truncate">
                                    <span>Gemini</span>
                                    <span>•</span>
                                    <span id="anibotQuotaBadge" class="font-mono font-bold">${esc(state.quotaText)}</span>
                                </div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button id="anibotDockBtn" type="button" onclick="toggleAniBotDock()" title="Perluas ke panel samping penuh" aria-label="Ubah ukuran panel samping"
                                class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center cursor-pointer">⤢</button>
                            <button type="button" onclick="resetAniBotChat()" title="Mulai percakapan baru" aria-label="Reset percakapan"
                                class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center cursor-pointer">↺</button>
                            <button type="button" onclick="closeAniBotModal()" title="Tutup chat" aria-label="Tutup AniBot"
                                class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold flex items-center justify-center cursor-pointer">✕</button>
                        </div>
                    </div>

                    ${canManageStudentAi ? '<div id="anibotAdminBar" class="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2.5 shrink-0"></div>' : ''}

                    <div id="anibotMessages" class="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F3F6FB]"></div>

                    <div id="anibotFooter" class="p-3 bg-white border-t border-[#EDF1F7] space-y-2 shrink-0">
                        <div class="flex flex-wrap gap-1.5">
                            ${quickChips.map((ch) => `
                                <button type="button" onclick="sendAniBotPrompt('${esc(ch)}')"
                                    class="anibot-chip px-2.5 py-1 rounded-full bg-[#F8FAFC] hover:bg-[#EAF4FF] border border-[#E2E8F0] hover:border-[#0095FF] text-[10.5px] font-semibold text-slate-600 transition cursor-pointer">${esc(ch)}</button>
                            `).join('')}
                        </div>
                        <div id="anibotImgPreview" class="hidden"></div>
                        <form onsubmit="event.preventDefault(); sendAniBotPrompt();" class="flex items-center gap-2">
                            <label title="Unggah screenshot karya / error untuk dianalisis AI"
                                class="w-10 h-10 rounded-xl bg-[#F1F5F9] hover:bg-[#EAF4FF] border border-[#E2E8F0] text-slate-600 hover:text-[#0082E6] flex items-center justify-center shrink-0 cursor-pointer transition">
                                <span class="text-base">📷</span>
                                <input id="anibotImgInput" type="file" accept="image/*" class="hidden" onchange="handleAniBotImagePick(this)" />
                            </label>
                            <input id="anibotInput" name="anibotInput" type="text" autocomplete="off" aria-label="Tulis pertanyaan untuk AniBot AI"
                                placeholder="Tulis pesan untuk AniBot..."
                                class="flex-1 min-w-0 px-3.5 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            <button id="anibotSendBtn" type="submit"
                                class="h-10 px-3.5 rounded-xl bg-[#0082E6] hover:bg-[#006EC4] text-white text-xs font-extrabold shrink-0 cursor-pointer transition">Kirim</button>
                        </form>
                    </div>`;
                document.body.appendChild(drawer);
                document.addEventListener('keydown', (ev) => {
                    if (ev.key === 'Escape' && state.open) global.closeAniBotModal();
                });
            }
            requestAnimationFrame(() => drawer.classList.remove('anibot-hidden'));
            renderAniBotAdminBar();
            renderAniBotMessages();
            renderPendingImg();
            callAniTrackAi({ mode: 'status' }).then((q) => {
                if (q && q.ok) {
                    if (typeof q.studentEnabled === 'boolean') {
                        state.studentEnabled = q.studentEnabled;
                        renderAniBotAdminBar();
                    }
                    if (typeof q.remainingQuota === 'number') {
                        state.quotaText = `Sisa kuota: ${q.remainingQuota}/${q.dailyLimit}`;
                        const qEl = document.getElementById('anibotQuotaBadge');
                        if (qEl) qEl.textContent = state.quotaText;
                    }
                }
            }).catch(() => {});
            setTimeout(() => { try { document.getElementById('anibotInput')?.focus(); } catch { /* ignore */ } }, 120);
        }
    }

    function initPwaSupport() {
        updatePwaInstallButtons();
        // Sinkronkan sesi login tersimpan ke Android APK agar notifikasi latar belakang tetap aktif
        const curU = getUser();
        if (curU && curU.id) syncNativeAndroidSession(curU);
        initAndroidInAppUpdater();
        initAniBotWidget();
        global.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPwaPrompt = e;
            updatePwaInstallButtons();
        });
        global.addEventListener('appinstalled', () => {
            deferredPwaPrompt = null;
            updatePwaInstallButtons();
            showToast('Aplikasi AniTrack berhasil dipasang di HP! 🎉');
        });
        if ('serviceWorker' in global.navigator) {
            const proto = global.location?.protocol || '';
            const host = global.location?.hostname || '';
            if (proto === 'https:' || host === 'localhost' || host === '127.0.0.1') {
                const sw = global.navigator.serviceWorker;
                const hadController = Boolean(sw.controller);
                let swReg = null;
                let reloadingForUpdate = false;
                let pendingSilentReload = false;
                let lastUpdateCheckMs = 0;

                const isUserBusyEditing = () => {
                    const ae = document.activeElement;
                    if (ae && (['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) || ae.isContentEditable)) {
                        return true;
                    }
                    if (document.querySelector('[role="dialog"], [id$="Modal"]:not(.hidden)')) {
                        return true;
                    }
                    return false;
                };

                const triggerSilentReload = () => {
                    if (reloadingForUpdate) return;
                    try {
                        const lastReload = Number(sessionStorage.getItem('anitrack_sw_reloaded_at') || 0);
                        if (Date.now() - lastReload < 15000) return;
                    } catch { /* ignore */ }
                    if (isUserBusyEditing()) {
                        pendingSilentReload = true;
                        showToast('Pembaruan terbaru siap — akan aktif otomatis saat kembali ke aplikasi ✓');
                        return;
                    }
                    reloadingForUpdate = true;
                    pendingSilentReload = false;
                    try { sessionStorage.setItem('anitrack_sw_reloaded_at', String(Date.now())); } catch { /* ignore */ }
                    global.location.reload();
                };

                const checkWebUpdate = () => {
                    if (pendingSilentReload && !isUserBusyEditing()) {
                        triggerSilentReload();
                        return;
                    }
                    if (!swReg) return;
                    const now = Date.now();
                    if (now - lastUpdateCheckMs < 30000) return;
                    lastUpdateCheckMs = now;
                    swReg.update().catch(() => {});
                };

                sw.addEventListener('controllerchange', () => {
                    if (!hadController) return;
                    triggerSilentReload();
                });

                sw.register('./sw.js', { updateViaCache: 'none' })
                    .then((reg) => {
                        swReg = reg;
                        lastUpdateCheckMs = Date.now();
                        reg.update().catch(() => {});
                    })
                    .catch(() => {});

                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') checkWebUpdate();
                });
                global.addEventListener('online', checkWebUpdate);
                setInterval(checkWebUpdate, 15 * 60 * 1000);
            }
        }
    }

    global.promptPwaInstall = promptPwaInstall;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPwaSupport);
    } else {
        initPwaSupport();
    }

    // ==================== 1C. LIVE DATA AUTO-SYNC (OTOMATIS SEGAR TANPA TUTUP/BUKA APLIKASI) ====================
    let liveSyncInFlight = false;
    let lastLiveSyncAt = Date.now();

    function hasUnsavedDraftOnPage() {
        const ae = document.activeElement;
        if (ae && (['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) || ae.isContentEditable)) {
            return true;
        }
        if (document.querySelector('[role="dialog"]:not(.hidden), [id$="Modal"]:not(.hidden), #anitrackProofLightbox:not(.hidden), #anitrackNotifPopover:not(.hidden), #anitrackKpiDetailModal')) {
            return true;
        }
        // Jangan timpa form yang sedang diisi siswa/guru
        const draftIds = ['selfTaskTitle', 'selfTaskNotes', 'newMaterialTitle', 'newProjectTitle', 'newChecklistColInput'];
        for (const id of draftIds) {
            const el = document.getElementById(id);
            if (el && String(el.value || '').trim().length > 0) return true;
        }
        // Jika ada kartu mobile Project Update yang sedang dibuka, jangan ganggu user saat sedang mengedit
        const mobOpen = document.querySelector('#checklistMobileCards textarea');
        if (mobOpen) return true;
        return false;
    }

    async function triggerLiveDataSync(minGapMs = 15000) {
        if (liveSyncInFlight) return;
        if (typeof global.refreshAllData !== 'function') return;
        if (document.visibilityState === 'hidden') return;
        if (global.navigator && global.navigator.onLine === false) return;
        const now = Date.now();
        if (now - lastLiveSyncAt < minGapMs) return;
        if (hasUnsavedDraftOnPage()) return;

        liveSyncInFlight = true;
        lastLiveSyncAt = now;
        const sy = global.scrollY || 0;
        try {
            await global.refreshAllData({ silent: true });
            global.requestAnimationFrame?.(() => {
                if (Math.abs((global.scrollY || 0) - sy) > 20) {
                    global.scrollTo(0, sy);
                }
            });
        } catch { /* silent */ } finally {
            liveSyncInFlight = false;
            lastLiveSyncAt = Date.now();
        }
    }

    function initLiveDataAutoSync() {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                setTimeout(() => triggerLiveDataSync(4000), 250);
            }
        });
        global.addEventListener('focus', () => {
            setTimeout(() => triggerLiveDataSync(5000), 250);
        });
        global.addEventListener('online', () => {
            setTimeout(() => triggerLiveDataSync(2000), 300);
        });
        // Auto-sync berkala tiap 20 detik selama aplikasi terbuka di layar & tidak sedang mengetik
        setInterval(() => {
            triggerLiveDataSync(18000);
        }, 20000);
    }

    global.triggerLiveDataSync = triggerLiveDataSync;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLiveDataAutoSync);
    } else {
        initLiveDataAutoSync();
    }

    // ==================== 2. IN-APP DRAW-OVER IMAGE ANNOTATOR ====================
    let annotatorCtxState = {
        baseImg: null,
        shapes: [],
        tool: 'pen',
        color: '#EF4444',
        width: 4,
        drawing: false,
        currentShape: null,
        onSave: null
    };

    function redrawAnnotatorCanvas() {
        const canvas = document.getElementById('anitrackAnnotatorCanvas');
        if (!canvas || !annotatorCtxState.baseImg) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(annotatorCtxState.baseImg, 0, 0, canvas.width, canvas.height);

        const drawShape = (sh) => {
            if (!sh) return;
            ctx.save();
            ctx.strokeStyle = sh.color || '#EF4444';
            ctx.fillStyle = sh.color || '#EF4444';
            ctx.lineWidth = sh.width || 4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (sh.tool === 'pen' && sh.points?.length) {
                ctx.beginPath();
                ctx.moveTo(sh.points[0].x, sh.points[0].y);
                for (let i = 1; i < sh.points.length; i++) ctx.lineTo(sh.points[i].x, sh.points[i].y);
                ctx.stroke();
            } else if (sh.tool === 'arrow') {
                const dx = sh.x2 - sh.x1;
                const dy = sh.y2 - sh.y1;
                const angle = Math.atan2(dy, dx);
                const headLen = Math.max(14, (sh.width || 4) * 3.5);
                ctx.beginPath();
                ctx.moveTo(sh.x1, sh.y1);
                ctx.lineTo(sh.x2, sh.y2);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(sh.x2, sh.y2);
                ctx.lineTo(sh.x2 - headLen * Math.cos(angle - Math.PI / 6), sh.y2 - headLen * Math.sin(angle - Math.PI / 6));
                ctx.lineTo(sh.x2 - headLen * Math.cos(angle + Math.PI / 6), sh.y2 - headLen * Math.sin(angle + Math.PI / 6));
                ctx.closePath();
                ctx.fill();
            } else if (sh.tool === 'circle') {
                const cx = (sh.x1 + sh.x2) / 2;
                const cy = (sh.y1 + sh.y2) / 2;
                const rx = Math.abs(sh.x2 - sh.x1) / 2;
                const ry = Math.abs(sh.y2 - sh.y1) / 2;
                ctx.beginPath();
                ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (sh.tool === 'text' && sh.text) {
                const fontSize = Math.max(18, (sh.width || 4) * 5);
                ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
                const metrics = ctx.measureText(sh.text);
                const padX = 8;
                const padY = 5;
                ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
                ctx.fillRect(sh.x1 - padX, sh.y1 - fontSize - padY + 4, metrics.width + padX * 2, fontSize + padY * 2);
                ctx.fillStyle = sh.color || '#EF4444';
                ctx.fillText(sh.text, sh.x1, sh.y1);
            }
            ctx.restore();
        };

        annotatorCtxState.shapes.forEach(drawShape);
        if (annotatorCtxState.currentShape) drawShape(annotatorCtxState.currentShape);
    }

    function openImageAnnotatorModal(imgSrc, title = 'Coret Bukti Siswa', onSaveCallback = null) {
        if (!imgSrc) { showToast('Belum ada gambar bukti untuk dicoret.'); return; }
        let modal = document.getElementById('anitrackAnnotatorModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackAnnotatorModal';
            modal.className = 'fixed inset-0 z-[85] bg-slate-900/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';
            modal.innerHTML = `
                <div class="relative max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7] flex flex-col max-h-[94vh]">
                    <div class="px-4 py-3 border-b border-[#EDF1F7] bg-[#F7FAFF] flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#E11D48]">✏️ Coret Langsung Bukti Siswa (In-App Annotator)</div>
                            <div id="annotatorModalTitle" class="text-sm font-extrabold text-[#1E293B] truncate"></div>
                        </div>
                        <button type="button" onclick="document.getElementById('anitrackAnnotatorModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer shrink-0">✕</button>
                    </div>
                    <div class="px-4 py-2.5 border-b border-[#EDF1F7] bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" data-ann-tool="pen" onclick="setAnnotatorTool('pen')" class="px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer bg-[#1E293B] text-white border-[#1E293B]">✏️ Pena</button>
                            <button type="button" data-ann-tool="arrow" onclick="setAnnotatorTool('arrow')" class="px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer bg-white text-slate-600 border-[#E2E8F0]">➡️ Panah</button>
                            <button type="button" data-ann-tool="circle" onclick="setAnnotatorTool('circle')" class="px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer bg-white text-slate-600 border-[#E2E8F0]">⭕ Lingkaran</button>
                            <button type="button" data-ann-tool="text" onclick="setAnnotatorTool('text')" class="px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer bg-white text-slate-600 border-[#E2E8F0]">🔤 Teks</button>
                            <span class="mx-1 text-slate-300">|</span>
                            ${['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#FFFFFF'].map((c) => `
                                <button type="button" data-ann-color="${c}" onclick="setAnnotatorColor('${c}')"
                                    class="w-6 h-6 rounded-full border-2 ${c === '#EF4444' ? 'border-[#1E293B] scale-110' : 'border-slate-300'} cursor-pointer transition" style="background:${c};"></button>`).join('')}
                            <span class="mx-1 text-slate-300">|</span>
                            <select id="annotatorWidthSel" onchange="setAnnotatorWidth(this.value)" class="px-2 py-1 rounded-lg border border-[#E2E8F0] text-xs font-bold">
                                <option value="3">Tipis</option>
                                <option value="5" selected>Sedang</option>
                                <option value="9">Tebal</option>
                            </select>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="undoAnnotatorShape()" class="px-2.5 py-1.5 rounded-lg bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-700 font-bold cursor-pointer">↩️ Undo</button>
                            <button type="button" onclick="clearAnnotatorShapes()" class="px-2.5 py-1.5 rounded-lg bg-[#FFF0F4] hover:bg-[#F13B6E] text-[#E11D48] hover:text-white font-bold cursor-pointer">🗑️ Reset</button>
                            <button type="button" onclick="saveAnnotatorResult()" class="px-3.5 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white font-extrabold shadow-sm cursor-pointer">💾 Pakai ke Catatan Revisi</button>
                        </div>
                    </div>
                    <div class="flex-1 bg-slate-900 overflow-auto p-3 flex items-center justify-center min-h-[300px]">
                        <canvas id="anitrackAnnotatorCanvas" class="max-w-full max-h-[68vh] rounded-lg shadow-xl cursor-crosshair bg-white" style="touch-action:none;"></canvas>
                    </div>
                </div>`;
            document.body.appendChild(modal);

            const canvas = modal.querySelector('#anitrackAnnotatorCanvas');
            const getPos = (e) => {
                const rect = canvas.getBoundingClientRect();
                const scaleX = canvas.width / rect.width;
                const scaleY = canvas.height / rect.height;
                return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
            };
            canvas.addEventListener('pointerdown', (e) => {
                const pos = getPos(e);
                if (annotatorCtxState.tool === 'text') {
                    const txt = prompt('Tulis catatan singkat pada titik ini:');
                    if (txt && txt.trim()) {
                        annotatorCtxState.shapes.push({ tool: 'text', x1: pos.x, y1: pos.y, text: txt.trim(), color: annotatorCtxState.color, width: annotatorCtxState.width });
                        redrawAnnotatorCanvas();
                    }
                    return;
                }
                canvas.setPointerCapture?.(e.pointerId);
                annotatorCtxState.drawing = true;
                if (annotatorCtxState.tool === 'pen') {
                    annotatorCtxState.currentShape = { tool: 'pen', points: [pos], color: annotatorCtxState.color, width: annotatorCtxState.width };
                } else {
                    annotatorCtxState.currentShape = { tool: annotatorCtxState.tool, x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y, color: annotatorCtxState.color, width: annotatorCtxState.width };
                }
                redrawAnnotatorCanvas();
            });
            canvas.addEventListener('pointermove', (e) => {
                if (!annotatorCtxState.drawing || !annotatorCtxState.currentShape) return;
                const pos = getPos(e);
                if (annotatorCtxState.currentShape.tool === 'pen') {
                    annotatorCtxState.currentShape.points.push(pos);
                } else {
                    annotatorCtxState.currentShape.x2 = pos.x;
                    annotatorCtxState.currentShape.y2 = pos.y;
                }
                redrawAnnotatorCanvas();
            });
            const endDraw = () => {
                if (!annotatorCtxState.drawing) return;
                annotatorCtxState.drawing = false;
                if (annotatorCtxState.currentShape) {
                    annotatorCtxState.shapes.push(annotatorCtxState.currentShape);
                    annotatorCtxState.currentShape = null;
                    redrawAnnotatorCanvas();
                }
            };
            canvas.addEventListener('pointerup', endDraw);
            canvas.addEventListener('pointercancel', endDraw);
        }

        annotatorCtxState.shapes = [];
        annotatorCtxState.currentShape = null;
        annotatorCtxState.drawing = false;
        annotatorCtxState.onSave = onSaveCallback;
        document.getElementById('annotatorModalTitle').textContent = title || 'Coret Bukti Siswa';

        const img = new Image();
        if (!/^data:/i.test(imgSrc)) img.crossOrigin = 'anonymous';
        img.onload = () => {
            const maxDim = 1200;
            let w = img.naturalWidth || img.width || 800;
            let h = img.naturalHeight || img.height || 600;
            if (w > maxDim || h > maxDim) {
                if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                else { w = Math.round((w * maxDim) / h); h = maxDim; }
            }
            const canvas = document.getElementById('anitrackAnnotatorCanvas');
            canvas.width = w;
            canvas.height = h;
            annotatorCtxState.baseImg = img;
            redrawAnnotatorCanvas();
            modal.classList.remove('hidden');
        };
        img.onerror = () => showToast('Gagal memuat gambar ke kanvas coretan.');
        img.src = imgSrc;
    }

    global.setAnnotatorTool = function (tool) {
        annotatorCtxState.tool = tool || 'pen';
        document.querySelectorAll('[data-ann-tool]').forEach((b) => {
            const active = b.dataset.annTool === annotatorCtxState.tool;
            b.className = `px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer ${active ? 'bg-[#1E293B] text-white border-[#1E293B]' : 'bg-white text-slate-600 border-[#E2E8F0]'}`;
        });
    };
    global.setAnnotatorColor = function (c) {
        annotatorCtxState.color = c || '#EF4444';
        document.querySelectorAll('[data-ann-color]').forEach((b) => {
            const active = b.dataset.annColor === annotatorCtxState.color;
            b.className = `w-6 h-6 rounded-full border-2 ${active ? 'border-[#1E293B] scale-110' : 'border-slate-300'} cursor-pointer transition`;
        });
    };
    global.setAnnotatorWidth = function (w) { annotatorCtxState.width = Number(w || 5); };
    global.undoAnnotatorShape = function () { annotatorCtxState.shapes.pop(); redrawAnnotatorCanvas(); };
    global.clearAnnotatorShapes = function () { annotatorCtxState.shapes = []; redrawAnnotatorCanvas(); };
    global.saveAnnotatorResult = function () {
        const canvas = document.getElementById('anitrackAnnotatorCanvas');
        if (!canvas) return;
        try {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
            document.getElementById('anitrackAnnotatorModal')?.classList.add('hidden');
            if (typeof annotatorCtxState.onSave === 'function') annotatorCtxState.onSave(dataUrl);
        } catch {
            showToast('Gambar tidak dapat diekspor dari kanvas (CORS). Gunakan screenshot Ctrl+V di modal revisi.');
        }
    };

    // ==================== 3. PUSAT NOTIFIKASI AKTIVITAS (BELL DROPDOWN) ====================
    let notifCenterState = { roleKey: 'staff', items: [] };

    function getNotifSeenTime(roleKey) {
        try { return Number(localStorage.getItem(`anitrack_notif_seen_${roleKey}`) || 0); } catch { return 0; }
    }
    function setNotifSeenTime(roleKey, ts) {
        try { localStorage.setItem(`anitrack_notif_seen_${roleKey}`, String(ts)); } catch { /* ignore */ }
    }

    function updateNotificationCenter(items = [], roleKey = 'staff') {
        notifCenterState = { roleKey, items: (items || []).slice(0, 25) };
        const seenAt = getNotifSeenTime(roleKey);
        const unread = notifCenterState.items.filter((it) => (it.ts || 0) > seenAt || it.urgent).length;
        const dot = document.getElementById('notifDot');
        if (dot) dot.classList.toggle('hidden', unread === 0);
        const pop = document.getElementById('anitrackNotifPopover');
        if (pop && !pop.classList.contains('hidden')) renderNotificationPopoverBody();

        // Jika berjalan di APK Android, munculkan notifikasi HP otomatis saat ada item baru masuk
        try {
            if (global.AniTrackNative && typeof global.AniTrackNative.showNotification === 'function') {
                const storeKey = `anitrack_native_pushed_${roleKey}`;
                const prevPushed = Number(localStorage.getItem(storeKey) || 0);
                const maxTs = notifCenterState.items.reduce((m, it) => Math.max(m, Number(it.ts || 0)), 0);
                if (!prevPushed) {
                    localStorage.setItem(storeKey, String(Math.max(Date.now(), maxTs)));
                } else {
                    const freshItems = notifCenterState.items.filter((it) => Number(it.ts || 0) > prevPushed);
                    if (freshItems.length) {
                        const top = freshItems[0];
                        const title = freshItems.length > 1 ? `${top.title} (+${freshItems.length - 1} lainnya)` : top.title;
                        global.AniTrackNative.showNotification(String(title || 'Update AniTrack'), String(top.desc || 'Ada pembaruan baru di AniTrack.'));
                        localStorage.setItem(storeKey, String(Math.max(prevPushed, maxTs)));
                    }
                }
            }
        } catch { /* ignore */ }
    }

    function renderNotificationPopoverBody() {
        const body = document.getElementById('anitrackNotifBody');
        const cntEl = document.getElementById('anitrackNotifCount');
        if (!body) return;
        const items = notifCenterState.items || [];
        if (cntEl) cntEl.textContent = `${items.length} aktivitas`;
        if (!items.length) {
            body.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Belum ada notifikasi aktivitas terbaru.</div>`;
            return;
        }
        body.innerHTML = items.map((it, idx) => `
            <button type="button" onclick="handleNotifItemClick(${idx})"
                class="w-full text-left px-4 py-3 hover:bg-[#F7FAFF] border-b border-[#EDF1F7] last:border-b-0 flex items-start gap-3 transition cursor-pointer">
                <span class="w-8 h-8 rounded-xl ${esc(it.iconBg || 'bg-[#EAF4FF] text-[#0082E6]')} flex items-center justify-center text-sm shrink-0">${it.icon || '🔔'}</span>
                <div class="min-w-0 flex-1 space-y-0.5">
                    <div class="text-xs font-extrabold text-[#1E293B] leading-snug">${esc(it.title)}</div>
                    ${it.desc ? `<div class="text-[11px] text-slate-500 leading-snug line-clamp-2">${esc(it.desc)}</div>` : ''}
                    ${it.timeLabel ? `<div class="text-[10px] font-mono text-slate-400">${esc(it.timeLabel)}</div>` : ''}
                </div>
            </button>`).join('');
    }

    global.handleNotifItemClick = function (idx) {
        const it = (notifCenterState.items || [])[idx];
        document.getElementById('anitrackNotifPopover')?.classList.add('hidden');
        if (it && typeof it.onClick === 'function') it.onClick();
    };

    global.markAllNotifsRead = function () {
        setNotifSeenTime(notifCenterState.roleKey, Date.now());
        notifCenterState.items = notifCenterState.items.map((it) => ({ ...it, urgent: false }));
        document.getElementById('notifDot')?.classList.add('hidden');
        showToast('Semua notifikasi ditandai sudah dibaca ✓');
    };

    global.toggleNotificationCenter = function () {
        let pop = document.getElementById('anitrackNotifPopover');
        if (!pop) {
            pop = document.createElement('div');
            pop.id = 'anitrackNotifPopover';
            pop.className = 'fixed top-[68px] right-4 z-[76] hidden w-[360px] max-w-[92vw] bg-white rounded-2xl shadow-2xl border border-[#EDF1F7] overflow-hidden';
            pop.innerHTML = `
                <div class="px-4 py-3 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-2">
                    <div>
                        <div class="text-xs font-extrabold text-[#1E293B]">🔔 Pusat Notifikasi Aktivitas</div>
                        <div id="anitrackNotifCount" class="text-[10.5px] text-slate-500">0 aktivitas</div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="markAllNotifsRead()" class="text-[10.5px] font-bold text-[#0082E6] hover:underline cursor-pointer">Tandai dibaca</button>
                        <button type="button" onclick="document.getElementById('anitrackNotifPopover').classList.add('hidden')" class="w-6 h-6 rounded-md bg-white border border-[#E2E8F0] text-slate-500 font-bold text-xs cursor-pointer">✕</button>
                    </div>
                </div>
                <div id="anitrackNotifBody" class="max-h-[65vh] overflow-y-auto"></div>`;
            document.body.appendChild(pop);
            document.addEventListener('click', (e) => {
                if (pop.classList.contains('hidden')) return;
                if (pop.contains(e.target) || e.target.closest('[data-notif-trigger]')) return;
                pop.classList.add('hidden');
            });
        }
        const willOpen = pop.classList.contains('hidden');
        if (willOpen) {
            renderNotificationPopoverBody();
            pop.classList.remove('hidden');
            setNotifSeenTime(notifCenterState.roleKey, Date.now());
            document.getElementById('notifDot')?.classList.add('hidden');
        } else {
            pop.classList.add('hidden');
        }
    };

    // ==================== 5. LEADERBOARD APRESIASI & SERTIFIKAT DIGITAL ====================
    function printStudentCertificatePdf(student, stats = {}) {
        if (!student) return;
        const todayId = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
        const html = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Sertifikat Apresiasi — ${esc(student.full_name)}</title>
            <style>
                @page { size: A4 landscape; margin: 12mm; }
                body { font-family: 'Segoe UI', Georgia, serif; margin: 0; background: #fff; color: #0f172a; }
                .cert { border: 10px double #0f172a; padding: 36px 48px; text-align: center; min-height: 170mm; box-sizing: border-box; position: relative; background: linear-gradient(135deg, #fffdf5 0%, #ffffff 55%, #f0f9ff 100%); }
                .badge { display: inline-block; padding: 6px 18px; border-radius: 999px; background: #fef3c7; border: 1px solid #f59e0b; color: #92400e; font-size: 12px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
                h1 { font-size: 34px; letter-spacing: 2px; margin: 16px 0 6px; color: #0f172a; }
                .name { font-size: 30px; font-weight: 800; color: #0369a1; margin: 18px 0 6px; border-bottom: 2px solid #cbd5e1; display: inline-block; padding: 0 28px 6px; }
                .meta { font-size: 14px; color: #475569; margin-bottom: 18px; }
                .desc { font-size: 14px; line-height: 1.7; max-width: 680px; margin: 0 auto 28px; color: #334155; }
                .signs { display: flex; justify-content: space-between; padding: 0 56px; margin-top: 32px; font-size: 13px; }
                @media print { * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
            </style></head><body>
            <div class="cert">
                <div class="badge">🌟 Sertifikat Apresiasi Prestasi Project Animasi</div>
                <h1>PIAGAM PENGHARGAAN</h1>
                <div style="font-size:13px;color:#64748b;letter-spacing:1px;">JURUSAN ANIMASI • SMKN 4 MALANG • ANITRACK</div>
                <div style="margin-top:24px;font-size:14px;">Diberikan dengan bangga kepada:</div>
                <div class="name">${esc(student.full_name)}</div>
                <div class="meta">Kelas ${esc(student.class_name || '-')} • Sub-Konsentrasi ${esc(student.sub_concentration || 'Animasi')}</div>
                <div class="desc">
                    Atas dedikasi, kedisiplinan, dan pencapaian luar biasa dalam menyelesaikan proyek produksi animasi dengan capaian
                    <strong>${stats.accCount || 0}/${stats.eligibleCount || 0} Tugas Tuntas (${stats.pct || 0}%)</strong> serta meraih
                    <strong>${stats.goldCount || 0} Lencana Emas</strong> ketepatan waktu di sistem monitoring AniTrack.
                </div>
                <div class="signs">
                    <div><div>Mengetahui,</div><div>Ketua Kompetensi Keahlian Animasi</div><div style="height:56px;"></div><div style="border-bottom:1px solid #0f172a;width:180px;margin:0 auto;"></div></div>
                    <div><div>Malang, ${esc(todayId)}</div><div>Guru Pembimbing Project</div><div style="height:56px;"></div><div style="border-bottom:1px solid #0f172a;width:180px;margin:0 auto;"></div></div>
                </div>
            </div>
            <script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script></body></html>`;
        const win = window.open('', '_blank');
        if (!win) { showToast('Popup cetak diblokir browser. Izinkan popup terlebih dahulu.'); return; }
        win.document.open();
        win.document.write(html);
        win.document.close();
    }

    let leaderboardCacheRows = [];
    global.printCertFromLeaderboard = function (idx) {
        const row = leaderboardCacheRows[idx];
        if (row) printStudentCertificatePdf(row.s, row);
    };

    function openLeaderboardModal(students = [], tasks = [], subMap = {}) {
        const rows = (students || []).map((s) => {
            const st = computeStudentIssueStats(s, tasks, subMap);
            const pct = st.eligibleCount ? Math.round((st.accCount / st.eligibleCount) * 100) : 0;
            const score = (st.goldCount * 30) + (pct * 1) + (st.accCount * 5) - (st.totalIssues * 10);
            return { s, ...st, pct, score };
        }).sort((a, b) => (b.goldCount - a.goldCount) || (b.pct - a.pct) || (b.accCount - a.accCount) || (a.totalIssues - b.totalIssues));
        leaderboardCacheRows = rows;

        const clsMap = {};
        rows.forEach((r) => {
            const c = r.s.class_name || 'Tanpa Kelas';
            if (!clsMap[c]) clsMap[c] = { cls: c, count: 0, sumPct: 0, gold: 0 };
            clsMap[c].count++;
            clsMap[c].sumPct += r.pct;
            clsMap[c].gold += r.goldCount;
        });
        const topClasses = Object.values(clsMap)
            .map((c) => ({ ...c, avgPct: c.count ? Math.round(c.sumPct / c.count) : 0 }))
            .sort((a, b) => (b.avgPct - a.avgPct) || (b.gold - a.gold));

        let modal = document.getElementById('anitrackLeaderboardModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackLeaderboardModal';
            modal.className = 'fixed inset-0 z-[82] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                    <div class="px-5 py-4 border-b border-[#EDF1F7] bg-gradient-to-r from-[#FFF6D6] via-[#FFFDF5] to-[#EAF4FF] flex items-center justify-between gap-3">
                        <div>
                            <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#B88600]">🏆 Papan Peringkat &amp; Apresiasi Siswa</div>
                            <div class="text-base font-extrabold text-[#1E293B]">Leaderboard Lencana Emas &amp; Ketuntasan Project</div>
                        </div>
                        <button type="button" onclick="document.getElementById('anitrackLeaderboardModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer">✕</button>
                    </div>
                    <div id="leaderboardModalBody" class="p-5 max-h-[75vh] overflow-y-auto space-y-5 text-xs bg-[#FAFBFD]"></div>
                </div>`;
            document.body.appendChild(modal);
        }

        const top3 = rows.slice(0, 3);
        const podiumStyles = [
            { medal: '🥇 #1', cls: 'bg-[#FFFBEB] border-[#F7C200]' },
            { medal: '🥈 #2', cls: 'bg-slate-50 border-slate-300' },
            { medal: '🥉 #3', cls: 'bg-[#FFF7ED] border-[#FDBA74]' }
        ];
        document.getElementById('leaderboardModalBody').innerHTML = `
            ${top3.length ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                ${top3.map((r, i) => `
                    <div class="rounded-2xl border-2 ${podiumStyles[i].cls} p-4 text-center space-y-1.5 shadow-xs">
                        <div class="text-sm font-extrabold">${podiumStyles[i].medal}</div>
                        <div class="w-12 h-12 mx-auto rounded-full bg-[#EAF4FF] text-[#0095FF] font-extrabold text-sm flex items-center justify-center overflow-hidden border-2 border-white shadow">
                            ${renderAvatarMarkup(r.s.avatar_url, r.s.full_name)}
                        </div>
                        <div class="font-extrabold text-[#1E293B] truncate">${esc(r.s.full_name)}</div>
                        <div class="text-[11px] text-slate-500">${esc(r.s.class_name || '-')} • ${esc(r.s.sub_concentration || 'Umum')}</div>
                        <div class="flex items-center justify-center gap-1.5 pt-1">
                            <span class="px-2 py-0.5 rounded-full bg-[#FFF6D6] text-[#9A6F00] font-extrabold">🌟 ${r.goldCount} Emas</span>
                            <span class="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-extrabold">${r.pct}% ACC</span>
                        </div>
                        ${(r.pct === 100 || r.goldCount > 0) ? `
                        <button type="button" onclick="printCertFromLeaderboard(${i})"
                            class="mt-1 px-3 py-1 rounded-lg bg-[#1E293B] hover:bg-[#0095FF] text-white text-[10.5px] font-bold transition cursor-pointer">
                            🏅 Cetak Sertifikat
                        </button>` : ''}
                    </div>`).join('')}
            </div>` : ''}

            ${topClasses.length ? `
            <div class="bg-white border border-[#EDF1F7] rounded-xl p-4 space-y-2.5">
                <div class="text-xs font-extrabold text-[#1E293B]">🏫 Peringkat Ketuntasan Kelas</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    ${topClasses.map((c, idx) => `
                        <div class="rounded-xl border border-[#EDF1F7] bg-[#FAFBFD] px-3 py-2 space-y-1">
                            <div class="flex items-center justify-between text-[11px] font-bold">
                                <span>#${idx + 1} ${esc(c.cls)} (${c.count} siswa)</span>
                                <span class="text-[#15803D]">${c.avgPct}% • 🌟 ${c.gold}</span>
                            </div>
                            <div class="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                                <div class="h-full rounded-full" style="width:${c.avgPct}%;background:#4CAF50;"></div>
                            </div>
                        </div>`).join('')}
                </div>
            </div>` : ''}

            <div class="bg-white border border-[#EDF1F7] rounded-xl overflow-hidden">
                <div class="px-4 py-2.5 bg-[#F7FAFF] border-b border-[#EDF1F7] font-extrabold text-[#1E293B]">Top 15 Siswa Terbaik</div>
                <div class="divide-y divide-[#F1F5F9]">
                    ${rows.slice(0, 15).map((r, i) => `
                        <div class="px-4 py-2.5 flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="w-6 text-center font-mono font-extrabold text-slate-400">#${i + 1}</span>
                                <div class="min-w-0">
                                    <div class="font-bold text-[#1E293B] truncate">${esc(r.s.full_name)}</div>
                                    <div class="text-[10.5px] text-slate-400">${esc(r.s.class_name || '-')} • ${esc(r.s.sub_concentration || 'Umum')}</div>
                                </div>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="px-2 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00] font-extrabold">🌟 ${r.goldCount}</span>
                                <span class="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] font-extrabold">${r.accCount}/${r.eligibleCount} (${r.pct}%)</span>
                                ${(r.pct === 100 || r.goldCount > 0) ? `
                                <button type="button" onclick="printCertFromLeaderboard(${i})" class="px-2 py-0.5 rounded bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white font-bold cursor-pointer">🏅</button>` : ''}
                            </div>
                        </div>`).join('') || `<div class="p-6 text-center text-slate-400">Belum ada data progres siswa.</div>`}
                </div>
            </div>`;
        modal.classList.remove('hidden');
    }

    // ==================== 6. GALERI KARYA FINAL (SHOWCASE) ====================
    const SHOWCASE_GALLERY_KEY = 'showcase_gallery_v1';
    let showcaseCache = [];
    let showcaseFilterSubconc = '';
    let showcaseCoverDraft = '';
    let showcaseEditingId = null;

    async function loadShowcaseItems() {
        if (!supabase) return [];
        try {
            const { data } = await supabase.from('app_settings').select('value').eq('key', SHOWCASE_GALLERY_KEY).maybeSingle();
            if (data?.value) {
                const parsed = JSON.parse(data.value);
                if (Array.isArray(parsed)) { showcaseCache = parsed; return parsed; }
            }
        } catch { /* ignore */ }
        showcaseCache = [];
        return [];
    }

    async function saveShowcaseItems(items = []) {
        if (!supabase) return { error: new Error('Supabase tidak siap') };
        showcaseCache = items;
        return supabase.from('app_settings').upsert({
            key: SHOWCASE_GALLERY_KEY,
            value: JSON.stringify(items),
            updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    function resetShowcaseFormUI() {
        showcaseEditingId = null;
        showcaseCoverDraft = '';
        const form = document.getElementById('showcaseAddForm');
        if (form) form.reset();
        const titleEl = document.getElementById('showcaseFormTitle');
        if (titleEl) titleEl.textContent = 'Tambahkan Karya Final ke Galeri Showcase';
        const btnEl = document.getElementById('scSubmitBtn');
        if (btnEl) btnEl.textContent = '💾 Publikasikan';
        const hintEl = document.getElementById('scCoverHint');
        if (hintEl) hintEl.textContent = 'Otomatis pakai thumbnail YouTube jika kosong.';
        const pubEl = document.getElementById('scPublished');
        if (pubEl) pubEl.checked = true;
    }

    function renderShowcaseGrid(currentUserObj) {
        const grid = document.getElementById('showcaseGalleryGrid');
        if (!grid) return;
        const isStaff = isAnyAdmin(currentUserObj) || currentUserObj?.role === 'mentor';
        const visibleBase = isStaff ? showcaseCache : showcaseCache.filter((it) => it && it.is_published !== false);
        const filtered = visibleBase.filter((it) => {
            if (!showcaseFilterSubconc) return true;
            if (showcaseFilterSubconc === '2D') return (it.sub_concentration || '').startsWith('2D');
            if (showcaseFilterSubconc === '3D') return (it.sub_concentration || '').startsWith('3D');
            return it.sub_concentration === showcaseFilterSubconc;
        });
        if (!filtered.length) {
            grid.innerHTML = `<div class="col-span-full p-10 text-center text-xs text-slate-400">${isStaff
                ? 'Belum ada karya final di galeri untuk filter ini. Klik <strong>+ Tambah Karya</strong> untuk mulai mengkurasi karya terbaik!'
                : 'Belum ada karya final yang dipublikasikan untuk filter ini.'}</div>`;
            return;
        }
        grid.innerHTML = filtered.map((it) => {
            const thumb = it.cover_image || getYoutubeThumbUrl(it.work_url) || '';
            const isPub = it.is_published !== false;
            return `
                <div class="bg-white border ${isPub ? 'border-[#EDF1F7]' : 'border-[#FDE68A]'} rounded-2xl overflow-hidden shadow-card flex flex-col">
                    <div class="relative h-40 bg-slate-900 overflow-hidden">
                        ${thumb
                            ? `<img src="${esc(thumb)}" alt="${esc(it.title)}" onclick="openProofLightbox(this.src, '${esc(it.title)} — ${esc(it.student_name)}')" class="w-full h-full object-cover cursor-zoom-in hover:scale-105 transition duration-300" />`
                            : `<div class="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0082E6] to-[#4F46E5] text-white text-3xl">🎬</div>`}
                        <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold">${esc(it.sub_concentration || 'Animasi')}</span>
                        ${isStaff ? `<span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${isPub ? 'bg-[#16A34A]/90 text-white' : 'bg-[#F59E0B]/95 text-white'}">${isPub ? '🌐 Publik' : '📝 Draft'}</span>` : ''}
                    </div>
                    <div class="p-3.5 flex-1 flex flex-col justify-between space-y-2.5 text-xs">
                        <div class="space-y-1">
                            <div class="font-extrabold text-[#1E293B] text-sm leading-snug">${esc(it.title)}</div>
                            <div class="text-[11px] font-semibold text-[#0082E6]">${esc(it.student_name)} • ${esc(it.class_name || '-')}</div>
                            ${it.description ? `<p class="text-[11px] text-slate-500 line-clamp-2">${esc(it.description)}</p>` : ''}
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#F1F5F9]">
                            ${it.work_url
                                ? `<a href="${esc(it.work_url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-[#0095FF] hover:bg-[#0082E6] text-white text-[11px] font-bold transition">▶ Buka ↗</a>`
                                : `<span class="text-[10.5px] text-slate-400">${esc(formatDateOnly(it.created_at))}</span>`}
                            ${isStaff ? `
                            <div class="flex items-center gap-1">
                                <button type="button" onclick="toggleShowcasePublish('${esc(it.id)}')" title="${isPub ? 'Pindahkan ke Draft (sembunyikan dari karya.html)' : 'Terbitkan ke galeri publik karya.html'}"
                                    class="px-2 py-1 rounded-lg ${isPub ? 'bg-[#FFFBEB] hover:bg-[#F59E0B] text-[#B45309]' : 'bg-[#E7F9EE] hover:bg-[#16A34A] text-[#15803D]'} hover:text-white text-[10.5px] font-bold cursor-pointer transition">${isPub ? 'Draft' : 'Terbitkan'}</button>
                                <button type="button" onclick="editShowcaseItem('${esc(it.id)}')"
                                    class="px-2 py-1 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-[10.5px] font-bold cursor-pointer transition">✎ Edit</button>
                                <button type="button" onclick="deleteShowcaseItem('${esc(it.id)}')"
                                    class="px-2 py-1 rounded-lg bg-[#FFF0F4] hover:bg-[#F13B6E] text-[#E11D48] hover:text-white text-[10.5px] font-bold cursor-pointer transition">Hapus</button>
                            </div>` : ''}
                        </div>
                    </div>
                </div>`;
        }).join('');
    }

    async function openShowcaseGalleryModal(currentUserObj = null) {
        const user = currentUserObj || getUser() || {};
        const isStaff = isAnyAdmin(user) || user?.role === 'mentor';
        await loadShowcaseItems();
        showcaseCoverDraft = '';
        showcaseEditingId = null;

        let modal = document.getElementById('anitrackShowcaseModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackShowcaseModal';
            modal.className = 'fixed inset-0 z-[82] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7] flex flex-col max-h-[90vh]">
                    <div class="px-5 py-4 border-b border-[#EDF1F7] bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div class="text-[10px] font-extrabold uppercase tracking-wider text-[#F7C200]">🎬 Showcase Karya Final SMKN 4 Malang</div>
                            <div class="text-base font-extrabold">Galeri Portofolio &amp; Film Animasi Siswa</div>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <a href="./karya.html" target="_blank" rel="noopener noreferrer"
                                class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition">🌐 Galeri Publik ↗</a>
                            <button type="button" onclick="AniTrack.copyTextToClipboard(window.location.origin + window.location.pathname.replace(/[^/]*$/, '') + 'karya.html', 'Link Galeri Karya Publik disalin ✓')"
                                class="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition" title="Salin link publik untuk industri / orang tua">🔗 Salin Link</button>
                            <button id="showcaseAddToggleBtn" type="button" onclick="toggleShowcaseAddForm()"
                                class="px-3.5 py-1.5 rounded-xl bg-[#F7C200] hover:bg-[#E6AE00] text-[#1E293B] text-xs font-extrabold cursor-pointer">+ Tambah Karya</button>
                            <button type="button" onclick="document.getElementById('anitrackShowcaseModal').classList.add('hidden')"
                                class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-sm cursor-pointer">✕</button>
                        </div>
                    </div>
                    <div class="p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#FAFBFD] flex-1">
                        <form id="showcaseAddForm" class="hidden bg-white border border-[#DCEBFF] rounded-2xl p-4 space-y-3 text-xs">
                            <div class="flex items-center justify-between gap-2">
                                <div id="showcaseFormTitle" class="font-extrabold text-[#1E293B]">Tambahkan Karya Final ke Galeri Showcase</div>
                                <button type="button" onclick="cancelShowcaseEdit()" class="text-[11px] font-bold text-slate-400 hover:text-slate-600 cursor-pointer">✕ Batal</button>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <input id="scTitle" type="text" required placeholder="Judul Karya / Film *" class="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]" />
                                <input id="scStudent" type="text" required placeholder="Nama Siswa / Tim *" class="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]" />
                                <input id="scClass" type="text" placeholder="Kelas (mis: XII ANI A)" class="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]" />
                                <select id="scSubconc" class="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]">
                                    ${SUBCONCS.map((sc) => `<option value="${esc(sc)}">${esc(sc)}</option>`).join('')}
                                </select>
                                <input id="scUrl" type="url" placeholder="Link YouTube / Google Drive Karya" class="sm:col-span-2 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]" />
                            </div>
                            <textarea id="scDesc" rows="2" placeholder="Sinopsis singkat / software yang digunakan (Blender, After Effects, dll)..." class="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F7F9FC]"></textarea>
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="flex flex-wrap items-center gap-3">
                                    <label class="px-3 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white font-bold cursor-pointer transition">
                                        🖼️ Upload Poster / Thumbnail (Opsional)
                                        <input id="scCoverFile" type="file" accept="image/*" class="hidden" onchange="handleShowcaseCoverPick(this)" />
                                    </label>
                                    <label class="inline-flex items-center gap-1.5 font-bold text-slate-600 cursor-pointer select-none">
                                        <input id="scPublished" type="checkbox" checked class="w-4 h-4 accent-[#16A34A] rounded" />
                                        <span>🌐 Tampilkan di Galeri Publik (<code>karya.html</code>)</span>
                                    </label>
                                </div>
                                <span id="scCoverHint" class="text-[11px] text-slate-400">Otomatis pakai thumbnail YouTube jika kosong.</span>
                                <button id="scSubmitBtn" type="submit" class="px-4 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white font-bold cursor-pointer">💾 Publikasikan</button>
                            </div>
                        </form>

                        <div class="flex flex-wrap items-center gap-1.5 text-xs">
                            ${[{ v: '', l: 'Semua Karya' }, { v: '2D', l: 'Grup 2D' }, { v: '3D', l: 'Grup 3D' }, ...SUBCONCS.map((sc) => ({ v: sc, l: sc }))].map((f) => `
                                <button type="button" data-sc-filter="${esc(f.v)}" onclick="setShowcaseFilter('${esc(f.v)}')"
                                    class="px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${f.v === '' ? 'bg-[#0095FF] text-white border-[#0095FF]' : 'bg-white text-slate-600 border-[#E2E8F0]'}">${esc(f.l)}</button>`).join('')}
                        </div>
                        <div id="showcaseGalleryGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
                    </div>
                </div>`;
            document.body.appendChild(modal);

            modal.querySelector('#showcaseAddForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const u = getUser() || {};
                const canCurate = isAnyAdmin(u) || u?.role === 'mentor';
                if (!canCurate) {
                    showToast('Hanya Guru Pembimbing & Admin yang dapat mengkurasi Galeri Showcase.');
                    return;
                }
                const isPublished = document.getElementById('scPublished')?.checked !== false;
                let next;
                if (showcaseEditingId) {
                    const existing = showcaseCache.find((x) => x.id === showcaseEditingId);
                    const updated = {
                        ...(existing || {}),
                        id: showcaseEditingId,
                        title: document.getElementById('scTitle').value.trim(),
                        student_name: document.getElementById('scStudent').value.trim(),
                        class_name: document.getElementById('scClass').value.trim(),
                        sub_concentration: document.getElementById('scSubconc').value,
                        work_url: document.getElementById('scUrl').value.trim(),
                        description: document.getElementById('scDesc').value.trim(),
                        cover_image: showcaseCoverDraft || existing?.cover_image || '',
                        is_published: isPublished,
                        updated_at: new Date().toISOString()
                    };
                    next = showcaseCache.map((x) => (x.id === showcaseEditingId ? updated : x));
                } else {
                    const item = {
                        id: `sc_${Date.now()}`,
                        title: document.getElementById('scTitle').value.trim(),
                        student_name: document.getElementById('scStudent').value.trim(),
                        class_name: document.getElementById('scClass').value.trim(),
                        sub_concentration: document.getElementById('scSubconc').value,
                        work_url: document.getElementById('scUrl').value.trim(),
                        description: document.getElementById('scDesc').value.trim(),
                        cover_image: showcaseCoverDraft || '',
                        is_published: isPublished,
                        created_by_id: u.id || '',
                        created_at: new Date().toISOString()
                    };
                    next = [item, ...showcaseCache];
                }
                const wasEdit = Boolean(showcaseEditingId);
                const { error } = await saveShowcaseItems(next);
                if (error) { showToast(`Gagal menyimpan karya: ${error.message}`); return; }
                resetShowcaseFormUI();
                e.target.classList.add('hidden');
                showToast(wasEdit
                    ? 'Perubahan karya Showcase disimpan ✓'
                    : (isPublished ? 'Karya berhasil dipublikasikan ke Galeri Showcase 🎬' : 'Karya disimpan sebagai Draft 📝'));
                renderShowcaseGrid(u);
            });
        }

        const addBtn = document.getElementById('showcaseAddToggleBtn');
        const addForm = document.getElementById('showcaseAddForm');
        if (addBtn) addBtn.classList.toggle('hidden', !isStaff);
        if (addForm) {
            resetShowcaseFormUI();
            addForm.classList.add('hidden');
        }
        renderShowcaseGrid(user);
        modal.classList.remove('hidden');
    }

    global.toggleShowcaseAddForm = function () {
        const form = document.getElementById('showcaseAddForm');
        if (!form) return;
        const willOpen = form.classList.contains('hidden');
        resetShowcaseFormUI();
        form.classList.toggle('hidden', !willOpen);
        if (willOpen) document.getElementById('scTitle')?.focus();
    };
    global.cancelShowcaseEdit = function () {
        resetShowcaseFormUI();
        document.getElementById('showcaseAddForm')?.classList.add('hidden');
    };
    global.editShowcaseItem = function (id) {
        const it = showcaseCache.find((x) => x.id === id);
        const form = document.getElementById('showcaseAddForm');
        if (!it || !form) return;
        showcaseEditingId = it.id;
        showcaseCoverDraft = '';
        document.getElementById('scTitle').value = it.title || '';
        document.getElementById('scStudent').value = it.student_name || '';
        document.getElementById('scClass').value = it.class_name || '';
        document.getElementById('scSubconc').value = it.sub_concentration || SUBCONCS[0];
        document.getElementById('scUrl').value = it.work_url || '';
        document.getElementById('scDesc').value = it.description || '';
        const pubEl = document.getElementById('scPublished');
        if (pubEl) pubEl.checked = it.is_published !== false;
        const titleEl = document.getElementById('showcaseFormTitle');
        if (titleEl) titleEl.textContent = `✎ Edit Karya: ${it.title || ''}`;
        const btnEl = document.getElementById('scSubmitBtn');
        if (btnEl) btnEl.textContent = '💾 Simpan Perubahan';
        const hintEl = document.getElementById('scCoverHint');
        if (hintEl) hintEl.textContent = it.cover_image ? 'Poster lama dipertahankan (upload baru jika ingin mengganti).' : 'Otomatis pakai thumbnail YouTube jika kosong.';
        form.classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    global.toggleShowcasePublish = async function (id) {
        const u = getUser() || {};
        if (!(isAnyAdmin(u) || u?.role === 'mentor')) return;
        const target = showcaseCache.find((x) => x.id === id);
        if (!target) return;
        const nextPub = target.is_published === false;
        const next = showcaseCache.map((x) => (x.id === id ? { ...x, is_published: nextPub, updated_at: new Date().toISOString() } : x));
        const { error } = await saveShowcaseItems(next);
        if (error) { showToast(`Gagal mengubah status: ${error.message}`); return; }
        showToast(nextPub ? 'Karya diterbitkan ke Galeri Publik (karya.html) 🌐' : 'Karya dipindahkan ke Draft 📝');
        renderShowcaseGrid(u);
    };
    global.handleShowcaseCoverPick = async function (inp) {
        const f = inp.files?.[0];
        if (!f) return;
        try {
            showcaseCoverDraft = await compressProofImage(f, 800, 0.78);
            const h = document.getElementById('scCoverHint');
            if (h) h.textContent = `Poster "${f.name}" siap diunggah ✓`;
        } catch (err) { showToast(err.message); }
    };
    global.setShowcaseFilter = function (v) {
        showcaseFilterSubconc = v || '';
        document.querySelectorAll('[data-sc-filter]').forEach((b) => {
            const active = b.dataset.scFilter === showcaseFilterSubconc;
            b.className = `px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${active ? 'bg-[#0095FF] text-white border-[#0095FF]' : 'bg-white text-slate-600 border-[#E2E8F0]'}`;
        });
        renderShowcaseGrid(getUser() || {});
    };
    global.deleteShowcaseItem = async function (id) {
        const u = getUser() || {};
        if (!(isAnyAdmin(u) || u?.role === 'mentor')) return;
        if (!confirm('Hapus karya ini dari Galeri Showcase?')) return;
        const next = showcaseCache.filter((x) => x.id !== id);
        const { error } = await saveShowcaseItems(next);
        if (error) { showToast(`Gagal menghapus: ${error.message}`); return; }
        if (showcaseEditingId === id) {
            resetShowcaseFormUI();
            document.getElementById('showcaseAddForm')?.classList.add('hidden');
        }
        showToast('Karya dihapus dari Galeri.');
        renderShowcaseGrid(u);
    };

    // ==================== 7. KALENDER DEADLINE & TIMELINE GANTT PRODUKSI ====================
    function buildDashboardCalendarWidgetHtml(tasks = [], state = {}, opts = {}) {
        const now = new Date();
        const year = typeof state.year === 'number' ? state.year : now.getFullYear();
        const month = typeof state.month === 'number' ? state.month : now.getMonth();
        const selectedDate = state.selectedDate || '';
        const {
            title = 'Kalender & Deadline Produksi',
            prevFn = 'shiftDashCalendarMonth(-1)',
            todayFn = 'resetDashCalendarMonth()',
            nextFn = 'shiftDashCalendarMonth(1)',
            selectDateFn = 'selectDashCalendarDate',
            fullCalFn = 'openFullProjectCalendar()',
            fullCalLabel = '📋 Kelola Tugas →',
            onTaskClickAttrFn = null,
            getTaskMetaFn = null
        } = opts;

        const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const dayNames = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
        const firstDay = new Date(year, month, 1);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startOffset = (firstDay.getDay() + 6) % 7;
        const todayYmd = getJakartaYmd(now);
        const todayMs = Date.parse(`${todayYmd}T00:00:00Z`);

        const stageColorDot = (st) => st === 'Pre-Production' ? '#F59E0B' : (st === 'Production' ? '#0095FF' : '#F13B6E');
        const stageAccentCls = (st) => st === 'Pre-Production' ? 'bg-[#F59E0B]' : (st === 'Production' ? 'bg-[#0095FF]' : 'bg-[#F13B6E]');
        const stagePillCls = (st) => st === 'Pre-Production'
            ? 'bg-[#FFF6D6] text-[#9A6F00]'
            : (st === 'Production' ? 'bg-[#EAF4FF] text-[#0082E6]' : 'bg-[#FFF0F4] text-[#E11D48]');

        const tasksByDate = {};
        const datedTasks = [];
        (tasks || []).forEach((t) => {
            if (!t?.due_date) return;
            const ymd = String(t.due_date).slice(0, 10);
            if (!tasksByDate[ymd]) tasksByDate[ymd] = [];
            tasksByDate[ymd].push(t);
            datedTasks.push({ ...t, _ymd: ymd });
        });
        datedTasks.sort((a, b) => a._ymd.localeCompare(b._ymd));

        const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
        const monthTaskCount = datedTasks.filter((t) => t._ymd.startsWith(monthPrefix)).length;

        const dayCells = [];
        for (let i = 0; i < startOffset; i++) {
            dayCells.push(`<div class="h-10"></div>`);
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const colIdx = (startOffset + d - 1) % 7;
            const isWeekend = colIdx >= 5;
            const isToday = ymd === todayYmd;
            const isSelected = ymd === selectedDate;
            const dayTasks = tasksByDate[ymd] || [];
            const hasTasks = dayTasks.length > 0;

            let btnCls = 'text-slate-600 hover:bg-[#F3F6FB]';
            if (isSelected) btnCls = 'bg-[#1E293B] text-white font-extrabold shadow-sm';
            else if (isToday) btnCls = 'bg-[#0095FF] text-white font-extrabold shadow-xs';
            else if (hasTasks) btnCls = 'bg-[#F4F8FF] hover:bg-[#EAF4FF] text-[#1E293B] font-extrabold ring-1 ring-inset ring-[#DCEBFF]';
            else if (isWeekend) btnCls = 'text-slate-400 hover:bg-[#F3F6FB]';

            const uniqueStages = [...new Set(dayTasks.map((t) => t.pipeline_stage))].slice(0, 3);
            const dotsHtml = hasTasks
                ? `<span class="flex items-center justify-center gap-0.5 mt-0.5">${uniqueStages.map((st) =>
                    `<span class="w-1.5 h-1.5 rounded-full" style="background:${(isSelected || isToday) ? '#FFFFFF' : stageColorDot(st)}"></span>`
                ).join('')}</span>`
                : `<span class="h-1.5 mt-0.5"></span>`;

            dayCells.push(`
                <button type="button" onclick="${selectDateFn}('${ymd}')" title="${hasTasks ? `${dayTasks.length} deadline pada ${formatDateOnly(ymd)}` : formatDateOnly(ymd)}"
                    class="h-10 w-full rounded-xl flex flex-col items-center justify-center leading-none transition cursor-pointer ${btnCls}">
                    <span class="text-xs">${d}</span>
                    ${dotsHtml}
                </button>`);
        }

        const formatCountdown = (ymd, allDone) => {
            if (allDone) return { label: 'Tuntas', cls: 'bg-[#E7F9EE] text-[#15803D]' };
            const dueMs = Date.parse(`${ymd}T00:00:00Z`);
            const diffDays = Math.round((dueMs - todayMs) / 86400000);
            if (diffDays < 0) return { label: `Lewat ${Math.abs(diffDays)} hr`, cls: 'bg-[#FFF0F4] text-[#E11D48]' };
            if (diffDays === 0) return { label: 'Hari Ini', cls: 'bg-[#FFF6D6] text-[#B45309]' };
            if (diffDays === 1) return { label: 'Besok', cls: 'bg-[#FFF6D6] text-[#B45309]' };
            if (diffDays <= 5) return { label: `H-${diffDays}`, cls: 'bg-[#EAF4FF] text-[#0082E6]' };
            return { label: formatDateOnly(ymd), cls: 'bg-[#F3F6FB] text-slate-600' };
        };

        const agendaTasks = selectedDate
            ? (tasksByDate[selectedDate] || []).map((t) => ({ ...t, _ymd: selectedDate }))
            : (() => {
                const upcoming = datedTasks.filter((t) => {
                    const meta = getTaskMetaFn ? getTaskMetaFn(t) : null;
                    if (meta?.allDone && t._ymd < todayYmd) return false;
                    return true;
                });
                return (upcoming.length ? upcoming : datedTasks).slice(0, 5);
            })();

        const selectedDatePretty = selectedDate
            ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${selectedDate}T00:00:00`))
            : '';

        const agendaHtml = agendaTasks.length
            ? `<div class="space-y-2">${agendaTasks.map((t) => {
                const meta = getTaskMetaFn ? getTaskMetaFn(t) : { badge: '', allDone: false };
                const cd = formatCountdown(t._ymd, Boolean(meta?.allDone));
                const clickAttr = onTaskClickAttrFn ? onTaskClickAttrFn(t) : '';
                return `
                    <button type="button" ${clickAttr}
                        class="w-full text-left rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#EDF1F7] hover:border-[#BAE6FD] px-3.5 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer group">
                        <div class="flex items-stretch gap-3 min-w-0">
                            <span class="w-1 rounded-full shrink-0 ${stageAccentCls(t.pipeline_stage)}"></span>
                            <div class="min-w-0 space-y-0.5">
                                <div class="text-xs sm:text-[13px] font-bold text-[#1E293B] group-hover:text-[#0082E6] truncate transition">${esc(t.title)}</div>
                                <div class="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
                                    <span class="px-1.5 py-0.5 rounded font-bold text-[10px] ${stagePillCls(t.pipeline_stage)}">${esc(t.pipeline_stage)}</span>
                                    <span>${esc(t.sub_concentration || 'Semua Subkon')}</span>
                                    <span class="text-slate-300">•</span>
                                    <span class="font-mono">${esc(formatDateOnly(t._ymd))}</span>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-col items-end gap-1 shrink-0 num-tabular">
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${cd.cls}">${esc(cd.label)}</span>
                            ${meta?.badge ? `<span class="text-[10.5px] font-semibold text-slate-500">${esc(meta.badge)}</span>` : ''}
                        </div>
                    </button>`;
            }).join('')}</div>`
            : `<div class="rounded-xl bg-white border border-dashed border-[#DCE5F2] px-4 py-7 text-center space-y-1.5">
                <div class="text-xl">🗓️</div>
                <div class="text-xs font-bold text-[#1E293B]">${selectedDate ? 'Tidak ada deadline pada tanggal ini' : 'Belum ada deadline tugas project'}</div>
                <p class="text-[11px] text-slate-400">${selectedDate ? 'Klik tanggal yang memiliki titik warna untuk melihat tugasnya.' : 'Deadline yang ditambahkan di Project Tracker otomatis tampil di sini.'}</p>
                ${selectedDate ? `<button type="button" onclick="${selectDateFn}('')" class="mt-1 px-3 py-1 rounded-lg bg-[#EAF4FF] text-[#0082E6] text-[11px] font-bold hover:bg-[#0095FF] hover:text-white transition cursor-pointer">Lihat Deadline Terdekat</button>` : ''}
            </div>`;

        return `
            <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                <div class="px-5 py-3.5 border-b border-[#EDF1F7] flex flex-wrap items-center justify-between gap-2.5">
                    <div class="flex flex-wrap items-center gap-3">
                        <h2 class="text-[15px] font-extrabold text-[#1E293B]">📅 ${esc(title)}</h2>
                        <div class="hidden sm:flex items-center gap-2.5 text-[10.5px] font-semibold text-slate-500">
                            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-[#F59E0B]"></span>Pre-Prod</span>
                            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-[#0095FF]"></span>Production</span>
                            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-[#F13B6E]"></span>Post-Prod</span>
                        </div>
                    </div>
                    <button type="button" onclick="${fullCalFn}"
                        class="px-3 py-1.5 rounded-xl bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-600 hover:text-[#0095FF] text-xs font-bold transition cursor-pointer">
                        ${esc(fullCalLabel)}
                    </button>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-12">
                    <div class="lg:col-span-5 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-[#EDF1F7] space-y-3 num-tabular">
                        <div class="flex items-center justify-between gap-2">
                            <div>
                                <div class="text-sm font-extrabold text-[#1E293B]">${monthNames[month]} ${year}</div>
                                <div class="text-[10.5px] text-slate-400">${monthTaskCount} deadline bulan ini</div>
                            </div>
                            <div class="flex items-center gap-1">
                                <button type="button" onclick="${prevFn}" title="Bulan sebelumnya"
                                    class="w-7 h-7 rounded-lg bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-600 hover:text-[#0095FF] font-bold text-xs flex items-center justify-center transition cursor-pointer">◀</button>
                                <button type="button" onclick="${todayFn}"
                                    class="px-2.5 h-7 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white font-bold text-[11px] transition cursor-pointer">Hari Ini</button>
                                <button type="button" onclick="${nextFn}" title="Bulan berikutnya"
                                    class="w-7 h-7 rounded-lg bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-600 hover:text-[#0095FF] font-bold text-xs flex items-center justify-center transition cursor-pointer">▶</button>
                            </div>
                        </div>
                        <div class="grid grid-cols-7 gap-1 text-center text-[10.5px] font-extrabold">
                            ${dayNames.map((dn, idx) => `<div class="py-1 ${idx >= 5 ? 'text-rose-400/80' : 'text-slate-400'}">${dn}</div>`).join('')}
                        </div>
                        <div class="grid grid-cols-7 gap-1">${dayCells.join('')}</div>
                    </div>
                    <div class="lg:col-span-7 p-4 sm:p-5 bg-[#FAFBFD]/60 flex flex-col justify-between gap-3">
                        <div class="space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="text-xs font-extrabold text-[#1E293B]">
                                    ${selectedDate ? `📌 Agenda • ${esc(selectedDatePretty)}` : `📌 Deadline Terdekat`}
                                </div>
                                ${selectedDate
                                    ? `<button type="button" onclick="${selectDateFn}('')" class="text-[11px] font-bold text-[#0095FF] hover:underline cursor-pointer">✕ Semua Mendatang</button>`
                                    : `<span class="text-[11px] font-semibold text-slate-400 num-tabular">${datedTasks.length} tugas terjadwal</span>`}
                            </div>
                            ${agendaHtml}
                        </div>
                        ${!selectedDate && datedTasks.length > agendaTasks.length ? `
                        <div class="pt-2 border-t border-[#EDF1F7] flex items-center justify-between text-[11px]">
                            <span class="text-slate-400">Menampilkan ${agendaTasks.length} dari ${datedTasks.length} tugas terjadwal</span>
                            <button type="button" onclick="${fullCalFn}" class="font-bold text-[#0095FF] hover:underline cursor-pointer">${esc(fullCalLabel)}</button>
                        </div>` : ''}
                    </div>
                </div>
            </div>`;
    }

    function buildCalendarAndGanttHtml(tasks = [], year, month, opts = {}) {
        const { getProgressFn = null, onTaskClickAttrFn = null, prevFn = 'shiftProjectCalendarMonth(-1)', todayFn = 'resetProjectCalendarMonth()', nextFn = 'shiftProjectCalendarMonth(1)' } = opts;
        const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
        const firstDay = new Date(year, month, 1);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const startOffset = (firstDay.getDay() + 6) % 7; // Senin = 0
        const todayYmd = getJakartaYmd(new Date());

        const tasksByDate = {};
        (tasks || []).forEach((t) => {
            if (!t.due_date) return;
            const ymd = String(t.due_date).slice(0, 10);
            if (!tasksByDate[ymd]) tasksByDate[ymd] = [];
            tasksByDate[ymd].push(t);
        });

        const stageBadge = (stage) => stage === 'Pre-Production'
            ? 'bg-[#FFF6D6] text-[#9A6F00] border-[#FDE68A]'
            : (stage === 'Production' ? 'bg-[#EAF4FF] text-[#0082E6] border-[#CBE5FF]' : 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]');
        const stageBarColor = (stage) => stage === 'Pre-Production' ? '#F59E0B' : (stage === 'Production' ? '#0095FF' : '#F13B6E');

        const cells = [];
        for (let i = 0; i < startOffset; i++) cells.push(`<div class="min-h-[86px] bg-[#FAFBFD]/70 border-r border-b border-[#EDF1F7]"></div>`);
        for (let d = 1; d <= daysInMonth; d++) {
            const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const colIdx = (startOffset + d - 1) % 7;
            const isWeekend = colIdx >= 5;
            const isToday = ymd === todayYmd;
            const dayTasks = tasksByDate[ymd] || [];
            cells.push(`
                <div class="min-h-[86px] p-1.5 border-r border-b border-[#EDF1F7] ${isToday ? 'bg-[#EFF6FF]/90 ring-1 ring-inset ring-[#0095FF]' : (isWeekend ? 'bg-[#FAFBFD]/60' : 'bg-white')} space-y-1 transition hover:bg-[#F8FBFF]">
                    <div class="flex items-center justify-between">
                        <span class="text-[11px] font-extrabold ${isToday ? 'w-6 h-6 rounded-full bg-[#0095FF] text-white inline-flex items-center justify-center shadow-xs' : (isWeekend ? 'text-rose-400/90 pl-1' : 'text-slate-600 pl-1')}">${d}</span>
                        ${dayTasks.length ? `<span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#F3F6FB] text-slate-500">${dayTasks.length} DL</span>` : ''}
                    </div>
                    <div class="space-y-1">
                        ${dayTasks.map((t) => {
                            const clickAttr = onTaskClickAttrFn ? onTaskClickAttrFn(t) : '';
                            return `<button type="button" ${clickAttr} title="${esc(t.title)} (${esc(t.pipeline_stage)})"
                                class="w-full text-left px-2 py-0.5 rounded-md border ${stageBadge(t.pipeline_stage)} text-[10px] font-bold truncate block cursor-pointer hover:shadow-xs transition">
                                ${esc(t.title)}
                            </button>`;
                        }).join('')}
                    </div>
                </div>`);
        }

        // Mini Gantt Timeline Produksi
        const datedTasks = (tasks || []).filter((t) => t.due_date).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
        let ganttHtml = `<div class="p-6 text-center text-xs text-slate-400">Belum ada tugas yang memiliki tanggal deadline untuk ditampilkan di Timeline Gantt.</div>`;
        if (datedTasks.length) {
            const toMs = (s) => Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`);
            const allMs = datedTasks.map((t) => toMs(t.due_date)).filter((n) => !isNaN(n));
            const todayMs = toMs(todayYmd);
            const minMs = Math.min(...allMs, todayMs) - (5 * 86400000);
            const maxMs = Math.max(...allMs, todayMs) + (5 * 86400000);
            const spanMs = Math.max(86400000 * 14, maxMs - minMs);
            const todayLeftPct = Math.max(0, Math.min(100, ((todayMs - minMs) / spanMs) * 100));

            ganttHtml = `
                <div class="relative space-y-2.5 pt-2">
                    <div class="flex items-center justify-between text-[10.5px] font-mono text-slate-400 px-1">
                        <span>${formatDateOnly(new Date(minMs).toISOString().slice(0, 10))}</span>
                        <span class="font-bold text-[#E11D48]">▲ Hari Ini (${formatDateOnly(todayYmd)})</span>
                        <span>${formatDateOnly(new Date(maxMs).toISOString().slice(0, 10))}</span>
                    </div>
                    <div class="relative border border-[#EDF1F7] rounded-xl bg-[#FAFBFD] p-3 space-y-2.5 overflow-hidden">
                        <div class="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#E11D48]/60 z-10" style="left:calc(28% + ${(todayLeftPct * 0.72).toFixed(1)}%);"></div>
                        ${datedTasks.map((t) => {
                            const dueMs = toMs(t.due_date);
                            const startMs = Math.max(minMs, (t.created_at ? toMs(t.created_at) : dueMs - (10 * 86400000)));
                            const safeStart = Math.min(startMs, dueMs - (3 * 86400000));
                            const leftPct = Math.max(0, ((safeStart - minMs) / spanMs) * 100);
                            const rightPct = Math.min(100, ((dueMs - minMs) / spanMs) * 100);
                            const widthPct = Math.max(6, rightPct - leftPct);
                            const prog = getProgressFn ? getProgressFn(t) : { pct: 0, label: formatDateOnly(t.due_date) };
                            const clickAttr = onTaskClickAttrFn ? onTaskClickAttrFn(t) : '';
                            return `
                                <div class="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                                    <button type="button" ${clickAttr} class="sm:w-[28%] text-left min-w-0 pr-2 cursor-pointer hover:text-[#0082E6]">
                                        <div class="font-bold text-[#1E293B] truncate">${esc(t.title)}</div>
                                        <div class="text-[10px] text-slate-400">${esc(t.pipeline_stage)} • DL ${esc(formatDateOnly(t.due_date))}</div>
                                    </button>
                                    <div class="sm:w-[72%] relative h-7 rounded-lg bg-white border border-[#EDF1F7] overflow-hidden">
                                        <div class="absolute top-1 bottom-1 rounded-md flex items-center px-2 text-[10px] font-extrabold text-white shadow-xs overflow-hidden"
                                            style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;background:${stageBarColor(t.pipeline_stage)};">
                                            <span class="truncate">${esc(prog.label || `${prog.pct}%`)}</span>
                                        </div>
                                    </div>
                                </div>`;
                        }).join('')}
                    </div>
                </div>`;
        }

        return `
            <div class="space-y-4">
                <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                    <div class="px-4 py-3 border-b border-[#EDF1F7] bg-[#F7FAFF] flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="text-sm font-extrabold text-[#1E293B]">📅 Kalender Deadline — ${monthNames[month]} ${year}</div>
                            <div class="text-[11px] text-slate-500">Klik nama tugas pada tanggal untuk langsung membuka detail / review.</div>
                        </div>
                        <div class="flex items-center gap-1.5 text-xs">
                            <button type="button" onclick="${prevFn}" class="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] font-bold cursor-pointer">◀</button>
                            <button type="button" onclick="${todayFn}" class="px-3 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white font-bold cursor-pointer">Bulan Ini</button>
                            <button type="button" onclick="${nextFn}" class="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] font-bold cursor-pointer">▶</button>
                        </div>
                    </div>
                    <div class="grid grid-cols-7 bg-[#FAFBFD] border-b border-[#EDF1F7] text-center text-[11px] font-extrabold text-slate-500">
                        ${dayNames.map((d) => `<div class="py-2 border-r border-[#EDF1F7] last:border-r-0">${d}</div>`).join('')}
                    </div>
                    <div class="grid grid-cols-7">${cells.join('')}</div>
                </div>
                <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-4 sm:p-5 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="text-sm font-extrabold text-[#1E293B]">📊 Timeline Gantt Produksi Animasi</div>
                            <div class="text-[11px] text-slate-500">Visualisasi rentang waktu seluruh tugas lintas Pre-Production, Production, &amp; Post-Production.</div>
                        </div>
                        <div class="flex items-center gap-2 text-[10.5px] font-bold">
                            <span class="px-2 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00]">● Pre-Production</span>
                            <span class="px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6]">● Production</span>
                            <span class="px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">● Post-Production</span>
                        </div>
                    </div>
                    ${ganttHtml}
                </div>
            </div>`;
    }

    function openStudentCalendarModal(tasks = [], subMap = {}) {
        const now = new Date();
        global._stuCalYear = global._stuCalYear || now.getFullYear();
        global._stuCalMonth = typeof global._stuCalMonth === 'number' ? global._stuCalMonth : now.getMonth();
        global._stuCalData = { tasks, subMap };

        let modal = document.getElementById('anitrackStudentCalendarModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackStudentCalendarModal';
            modal.className = 'fixed inset-0 z-[82] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7] flex flex-col max-h-[90vh]">
                    <div class="px-5 py-3.5 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-3">
                        <div class="text-sm sm:text-base font-extrabold text-[#1E293B]">📅 Kalender Deadline &amp; Timeline Gantt Saya</div>
                        <button type="button" onclick="document.getElementById('anitrackStudentCalendarModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer">✕</button>
                    </div>
                    <div id="studentCalendarModalBody" class="p-4 overflow-y-auto bg-[#FAFBFD] flex-1"></div>
                </div>`;
            document.body.appendChild(modal);
        }
        const render = () => {
            const { tasks: tList, subMap: sMap } = global._stuCalData;
            document.getElementById('studentCalendarModalBody').innerHTML = buildCalendarAndGanttHtml(tList, global._stuCalYear, global._stuCalMonth, {
                prevFn: 'shiftStudentCalMonth(-1)',
                todayFn: 'resetStudentCalMonth()',
                nextFn: 'shiftStudentCalMonth(1)',
                getProgressFn: (t) => {
                    const st = sMap[t.id]?.status || 'belum_mulai';
                    const opt = STATUS_OPTIONS.find((o) => o.value === st) || STATUS_OPTIONS[0];
                    return { pct: st === 'selesai' ? 100 : 50, label: opt.label };
                }
            });
        };
        global.shiftStudentCalMonth = (delta) => {
            const dt = new Date(global._stuCalYear, global._stuCalMonth + delta, 1);
            global._stuCalYear = dt.getFullYear();
            global._stuCalMonth = dt.getMonth();
            render();
        };
        global.resetStudentCalMonth = () => {
            const n = new Date();
            global._stuCalYear = n.getFullYear();
            global._stuCalMonth = n.getMonth();
            render();
        };
        render();
        modal.classList.remove('hidden');
    }

    // ==================== 7B. SCHEDULE TIMELINE TUGAS PROJECT (TERINTEGRASI PROJECT TRACKER + STYLED EXCELJS) ====================
    const TIMELINE_STAGE_META = {
        'Pre-Production': { barBg: '#F59E0B', pillCls: 'bg-[#FFF6D6] text-[#9A6F00] border-[#FDE68A]', dot: '#F59E0B', short: 'Pre-Prod', xlBg: 'FFFEF3C7', xlFg: 'FF92400E' },
        'Production': { barBg: '#0095FF', pillCls: 'bg-[#EAF4FF] text-[#0082E6] border-[#CBE5FF]', dot: '#0095FF', short: 'Production', xlBg: 'FFE0F2FE', xlFg: 'FF0369A1' },
        'Post-Production': { barBg: '#8B5CF6', pillCls: 'bg-[#EEF2FF] text-[#5B21B6] border-[#DDD6FE]', dot: '#8B5CF6', short: 'Post-Prod', xlBg: 'FFEDE9FE', xlFg: 'FF5B21B6' }
    };

    function addDaysToYmd(ymd, deltaDays) {
        const ms = parseYmdUtcMs(ymd);
        if (ms === null) return getJakartaYmd(new Date());
        return new Date(ms + (Number(deltaDays || 0) * 86400000)).toISOString().slice(0, 10);
    }

    function diffDaysYmd(ymdA, ymdB) {
        const a = parseYmdUtcMs(ymdA);
        const b = parseYmdUtcMs(ymdB);
        if (a === null || b === null) return 0;
        return Math.round((b - a) / 86400000);
    }

    function formatShortDayMonth(ymd) {
        if (!ymd) return '-';
        const parts = String(ymd).slice(0, 10).split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return String(ymd);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return `${String(parts[2]).padStart(2, '0')} ${months[parts[1] - 1] || ''}`;
    }

    function filterRelevantTasksForStudent(tasks = [], student = null) {
        const sub = String(student?.sub_concentration || '').trim().toLowerCase();
        return (tasks || []).filter((t) => {
            const ts = String(t?.sub_concentration || '').trim().toLowerCase();
            return !ts || ts === 'semua' || ts === 'umum' || (sub && ts === sub);
        }).sort((a, b) => {
            const da = a.due_date ? String(a.due_date).slice(0, 10) : '9999-99-99';
            const db = b.due_date ? String(b.due_date).slice(0, 10) : '9999-99-99';
            if (da !== db) return da.localeCompare(db);
            return (STAGE_ORDER[a.pipeline_stage] ?? 9) - (STAGE_ORDER[b.pipeline_stage] ?? 9);
        });
    }

    // Status Schedule Timeline mengikuti laporan selesai siswa (menunggu_review / selesai), bukan menunggu ACC guru!
    function computeProjectScheduleRows(tasks = [], subMap = {}, todayYmd = getJakartaYmd(new Date()), opts = {}) {
        const scheduleMap = (opts && opts.scheduleMap && typeof opts.scheduleMap === 'object') ? opts.scheduleMap : {};
        const projUpdateByTaskId = {};
        if (opts && opts.student && opts.checklistColsMap) {
            try {
                const summary = getStudentProjectUpdateGroups(opts.student, tasks || [], opts.checklistColsMap, opts.checklistRowData || {});
                (summary.groups || []).forEach((g) => {
                    if (!g.taskId) return;
                    const cols = g.cols || [];
                    let wipCount = 0;
                    let revCount = 0;
                    cols.forEach((c) => {
                        const st = normalizeChecklistStatus(g.entry?.items?.[c]);
                        if (st === 'wip') wipCount++;
                        else if (st === 'revisi') revCount++;
                    });
                    projUpdateByTaskId[g.taskId] = {
                        total: cols.length,
                        done: Number(g.doneCount || 0),
                        wip: wipCount,
                        revisi: revCount,
                        pct: Number(g.pct || 0),
                        hasData: Boolean(g.hasData)
                    };
                });
            } catch { /* ignore */ }
        }

        let prevDueYmd = '';
        return (tasks || []).map((t) => {
            const dueYmd = t.due_date ? String(t.due_date).slice(0, 10) : '';
            const endYmd = dueYmd || todayYmd;
            const customStart = String(scheduleMap[t.id] || '').trim().slice(0, 10);
            const hasCustomStart = Boolean(customStart && parseYmdUtcMs(customStart) !== null && customStart <= endYmd);
            let startYmd = '';
            if (hasCustomStart) {
                startYmd = customStart;
                if (dueYmd) prevDueYmd = dueYmd;
            } else if (dueYmd) {
                if (prevDueYmd && prevDueYmd < dueYmd && diffDaysYmd(prevDueYmd, dueYmd) <= 18) {
                    startYmd = addDaysToYmd(prevDueYmd, 1);
                } else if (t.created_at) {
                    const createdYmd = String(t.created_at).slice(0, 10);
                    const gap = diffDaysYmd(createdYmd, dueYmd);
                    if (gap >= 2 && gap <= 14) startYmd = createdYmd;
                    else startYmd = addDaysToYmd(dueYmd, -7);
                } else {
                    startYmd = addDaysToYmd(dueYmd, -7);
                }
                if (startYmd > dueYmd) startYmd = addDaysToYmd(dueYmd, -3);
                prevDueYmd = dueYmd;
            } else {
                startYmd = addDaysToYmd(endYmd, -5);
            }

            const sub = subMap[t.id] || null;
            const subStatus = sub?.status || 'belum_mulai';
            const isAcc = subStatus === 'selesai';
            const isReportedDone = subStatus === 'menunggu_review' || subStatus === 'selesai';
            const isRevisi = subStatus === 'revisi';
            const isLate = !isReportedDone && Boolean(dueYmd) && dueYmd < todayYmd;
            const stageM = TIMELINE_STAGE_META[t.pipeline_stage] || TIMELINE_STAGE_META.Production;

            let stateKey = 'belum';
            let stateLabel = 'Belum Lapor';
            let stateShort = isLate ? 'Telat' : 'Belum';
            let reviewLabel = 'Belum Dikumpulkan';
            let barColor = isLate ? '#E11D48' : stageM.barBg;
            let fillColor = isLate ? '#BE123C' : '#94A3B8';
            let barPct = isLate ? 100 : 18;

            if (isAcc) {
                stateKey = 'acc';
                stateLabel = 'Selesai (ACC Guru)';
                stateShort = '✅ Selesai (ACC)';
                reviewLabel = 'Sudah ACC Guru';
                barColor = '#16A34A';
                fillColor = '#15803D';
                barPct = 100;
            } else if (isReportedDone) {
                stateKey = 'reported';
                stateLabel = 'Sudah Lapor Selesai';
                stateShort = '✅ Lapor Selesai';
                reviewLabel = 'Menunggu Review Guru';
                barColor = '#10B981';
                fillColor = '#059669';
                barPct = 100;
            } else if (isRevisi) {
                stateKey = 'revisi';
                stateLabel = `Perlu Revisi (ke-${Number(sub?.revision_count || 1)})`;
                stateShort = '🔴 Revisi';
                reviewLabel = `Revisi ke-${Number(sub?.revision_count || 1)}`;
                barColor = '#E11D48';
                fillColor = '#BE123C';
                barPct = 55;
            } else if (subStatus === 'sedang_dikerjakan') {
                stateKey = 'wip';
                stateLabel = 'Sedang Dikerjakan';
                stateShort = '🔵 Proses';
                reviewLabel = 'Sedang Dikerjakan';
                barColor = '#0095FF';
                fillColor = '#0082E6';
                barPct = 45;
            }

            return {
                task: t,
                sub,
                subStatus,
                isAcc,
                isReportedDone,
                isRevisi,
                isLate,
                dueYmd,
                startYmd,
                endYmd,
                hasCustomStart,
                projUpdate: projUpdateByTaskId[t.id] || null,
                stateKey,
                stateLabel,
                stateShort,
                reviewLabel,
                barColor,
                fillColor,
                barPct
            };
        });
    }

    function computeTimelineMetrics(rows = []) {
        const total = rows.length;
        let reportedCount = 0;
        let accCount = 0;
        let waitingReviewCount = 0;
        let revisiCount = 0;
        let lateCount = 0;
        rows.forEach((r) => {
            if (r.isReportedDone) reportedCount++;
            if (r.isAcc) accCount++;
            if (r.subStatus === 'menunggu_review') waitingReviewCount++;
            if (r.isRevisi) revisiCount++;
            if (r.isLate) lateCount++;
        });
        const pct = total ? Math.round((reportedCount / total) * 100) : 0;
        const accPct = total ? Math.round((accCount / total) * 100) : 0;
        return { total, reportedCount, accCount, waitingReviewCount, revisiCount, lateCount, pct, accPct };
    }

    function openTimelineTaskDetailModal(row, { prefix = 'stuTl', isStaff = false, onJumpToList = null } = {}) {
        if (!row?.task) return;
        const t = row.task;
        const stageM = TIMELINE_STAGE_META[t.pipeline_stage] || TIMELINE_STAGE_META.Production;
        const cleanFb = stripFeedbackImageTags(row.sub?.mentor_feedback || '');
        const pu = row.projUpdate;
        const durDays = row.dueYmd ? Math.max(1, diffDaysYmd(row.startYmd, row.dueYmd) + 1) : 0;

        let modal = document.getElementById('anitrackTimelineDetailModal');
        if (modal) modal.remove();
        modal = document.createElement('div');
        modal.id = 'anitrackTimelineDetailModal';
        modal.setAttribute('role', 'dialog');
        modal.className = 'fixed inset-0 z-[85] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

        const statusPillCls = row.isAcc
            ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
            : (row.isReportedDone
                ? 'bg-[#E2F5F2] text-[#0F766E] border-[#99F6E4]'
                : (row.isRevisi || row.isLate
                    ? 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]'
                    : 'bg-slate-100 text-slate-600 border-slate-200'));

        modal.innerHTML = `
            <div class="relative max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                <div class="px-5 py-3.5 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-start justify-between gap-3">
                    <div class="min-w-0 space-y-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${stageM.pillCls}">${esc(t.pipeline_stage || 'Production')}</span>
                            <span class="text-[11px] font-mono font-bold ${row.isLate ? 'text-[#E11D48]' : 'text-slate-500'}">
                                ${row.hasCustomStart ? `${formatShortDayMonth(row.startYmd)} → ${formatDateOnly(row.dueYmd)} (${durDays} hr)` : `DL: ${row.dueYmd ? formatDateOnly(row.dueYmd) : '—'}`}
                            </span>
                        </div>
                        <h3 class="text-sm font-extrabold text-[#1E293B] leading-snug">${esc(t.title)}</h3>
                    </div>
                    <button type="button" onclick="document.getElementById('anitrackTimelineDetailModal')?.remove()"
                        class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] text-slate-500 hover:text-[#E11D48] font-bold text-sm cursor-pointer shrink-0">✕</button>
                </div>
                <div class="p-5 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="px-2.5 py-1 rounded-full border text-xs font-extrabold ${statusPillCls}">${esc(row.stateLabel)}</span>
                        ${row.sub?.updated_at ? `<span class="text-[10.5px] text-slate-400">Update: ${esc(formatDateTime(row.sub.updated_at))}</span>` : ''}
                    </div>
                    ${t.description ? `<p class="text-xs text-slate-600 leading-relaxed">${esc(t.description)}</p>` : ''}
                    ${(pu && pu.total > 0) ? `
                        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold ${pu.revisi > 0 ? 'bg-[#FFF5F7] border-[#FECDD6] text-[#BE123C]' : (pu.done === pu.total ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#FAFBFD] border-[#EDF1F7] text-slate-600')}">
                            <span>📊 Project Update Subkon: ${pu.done}/${pu.total} Done (${pu.pct}%)${pu.revisi > 0 ? ` • ${pu.revisi} Revisi` : ''}</span>
                            <button type="button" onclick="document.getElementById('anitrackTimelineDetailModal')?.remove(); switchTab('project-update')" class="underline text-[#0082E6] cursor-pointer">Buka</button>
                        </div>` : ''}
                    ${row.sub?.student_notes ? `
                        <div class="px-3 py-2 rounded-xl bg-[#F7FAFF] border border-[#CBE5FF] text-xs text-[#1E293B]">
                            <strong>💬 Catatan Siswa:</strong> ${esc(row.sub.student_notes)}
                        </div>` : ''}
                    ${cleanFb ? `
                        <div class="px-3 py-2 rounded-xl ${row.isRevisi ? 'bg-[#FFF5F7] border-[#FECDD6] text-[#BE123C]' : 'bg-[#FAFBFD] border-[#EDF1F7] text-slate-600'} border text-xs">
                            <strong>🧑‍🏫 Catatan Guru:</strong> ${esc(cleanFb)}
                        </div>` : ''}
                    <div class="pt-2.5 border-t border-[#EDF1F7] flex items-center justify-between gap-2">
                        <span class="text-[11px] text-slate-400">${isStaff ? 'Kelola ACC / Revisi di tab Daftar & Pengumpulan.' : 'Lapor selesai atau revisi dilakukan di Daftar & Pengumpulan.'}</span>
                        <button type="button" id="tlDetailJumpBtn"
                            class="px-3.5 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-extrabold shrink-0 cursor-pointer">
                            ${isStaff ? 'Buka Review →' : (row.isReportedDone ? 'Lihat Laporan →' : 'Lapor Tugas →')}
                        </button>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(modal);
        modal.querySelector('#tlDetailJumpBtn')?.addEventListener('click', () => {
            modal.remove();
            if (typeof onJumpToList === 'function') onJumpToList(t.id);
        });
    }

    function buildAccScheduleGanttHtml(rows = [], opts = {}) {
        const { scale = 'weekly', stageFilter = '', prefix = 'stuTl', isStaff = false } = opts;
        const todayYmd = getJakartaYmd(new Date());
        const todayMs = parseYmdUtcMs(todayYmd);
        const filtered = (rows || []).filter((r) => !stageFilter || r.task.pipeline_stage === stageFilter);

        if (!filtered.length) {
            return `
                <div class="bg-white border border-dashed border-[#CBD5E1] rounded-2xl p-10 text-center space-y-1.5">
                    <div class="text-sm font-extrabold text-[#1E293B]">Belum Ada Tugas Project</div>
                    <p class="text-xs text-slate-400">Tugas &amp; deadline yang dibuat guru di Project Tracker akan otomatis tampil di Schedule Timeline ini.</p>
                </div>`;
        }

        const allDatesMs = [todayMs];
        filtered.forEach((r) => {
            const s = parseYmdUtcMs(r.startYmd);
            const e = parseYmdUtcMs(r.endYmd);
            if (s !== null) allDatesMs.push(s);
            if (e !== null) allDatesMs.push(e);
        });

        let minMs = Math.min(...allDatesMs) - (3 * 86400000);
        let maxMs = Math.max(...allDatesMs) + (5 * 86400000);

        const columns = [];
        const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        if (scale === 'monthly') {
            const dMin = new Date(minMs);
            minMs = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth(), 1);
            const dMax = new Date(maxMs);
            maxMs = Date.UTC(dMax.getUTCFullYear(), dMax.getUTCMonth() + 1, 1);
            if ((maxMs - minMs) < 55 * 86400000) {
                const dm = new Date(minMs);
                maxMs = Date.UTC(dm.getUTCFullYear(), dm.getUTCMonth() + 2, 1);
            }
            let cur = new Date(minMs);
            let guard = 0;
            while (cur.getTime() < maxMs && guard < 36) {
                guard++;
                const y = cur.getUTCFullYear();
                const m = cur.getUTCMonth();
                const startC = Date.UTC(y, m, 1);
                const endC = Date.UTC(y, m + 1, 1);
                columns.push({ label: `${monthShort[m]} ${y}`, sub: '', startMs: startC, endMs: endC, minPx: 112 });
                cur = new Date(endC);
            }
        } else {
            const dMin = new Date(minMs);
            const dow = (dMin.getUTCDay() + 6) % 7;
            minMs = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth(), dMin.getUTCDate() - dow);
            const spanDaysRaw = Math.max(28, Math.ceil((maxMs - minMs) / 86400000));
            const weekCount = Math.min(52, Math.max(4, Math.ceil(spanDaysRaw / 7)));
            maxMs = minMs + (weekCount * 7 * 86400000);
            for (let w = 0; w < weekCount; w++) {
                const startC = minMs + (w * 7 * 86400000);
                const endC = startC + (7 * 86400000);
                const startLbl = new Date(startC).toISOString().slice(0, 10);
                const endLbl = new Date(endC - 86400000).toISOString().slice(0, 10);
                columns.push({
                    label: `W${w + 1}`,
                    sub: `${formatShortDayMonth(startLbl)}–${formatShortDayMonth(endLbl)}`,
                    startMs: startC,
                    endMs: endC,
                    minPx: 92
                });
            }
        }

        const totalSpanMs = Math.max(86400000, maxMs - minMs);
        const totalTrackMinPx = columns.reduce((acc, c) => acc + c.minPx, 0);
        const pctAt = (ms) => Math.max(0, Math.min(100, ((ms - minMs) / totalSpanMs) * 100));
        const todayPct = pctAt(todayMs);

        const colHeadersHtml = columns.map((c) => {
            const wPct = ((c.endMs - c.startMs) / totalSpanMs) * 100;
            const isCurrentCol = todayMs >= c.startMs && todayMs < c.endMs;
            return `
                <div style="width:${wPct.toFixed(4)}%;" class="shrink-0 border-r border-[#EDF1F7] last:border-r-0 px-1.5 py-2 text-center ${isCurrentCol ? 'bg-[#EFF6FF]' : 'bg-[#FAFBFD]'}">
                    <div class="text-[11px] font-extrabold ${isCurrentCol ? 'text-[#0082E6]' : 'text-[#1E293B]'} leading-tight">${esc(c.label)}</div>
                    ${c.sub ? `<div class="text-[9.5px] font-mono text-slate-400 leading-tight mt-0.5 truncate">${esc(c.sub)}</div>` : ''}
                </div>`;
        }).join('');

        const gridLinesHtml = columns.map((c) => {
            const wPct = ((c.endMs - c.startMs) / totalSpanMs) * 100;
            const isCurrentCol = todayMs >= c.startMs && todayMs < c.endMs;
            return `<div style="width:${wPct.toFixed(4)}%;" class="h-full shrink-0 border-r border-[#F1F5F9] last:border-r-0 ${isCurrentCol ? 'bg-[#EFF6FF]/40' : ''}"></div>`;
        }).join('');

        const rowsHtml = filtered.map((r) => {
            const t = r.task;
            const stageM = TIMELINE_STAGE_META[t.pipeline_stage] || TIMELINE_STAGE_META.Production;
            const sMs = parseYmdUtcMs(r.startYmd) ?? todayMs;
            const eMs = (parseYmdUtcMs(r.endYmd) ?? sMs) + 86400000;
            const leftPct = pctAt(sMs);
            const rightPct = pctAt(eMs);
            const widthPct = Math.max(4, rightPct - leftPct);
            const pu = r.projUpdate;
            const detailClick = `onclick="${prefix}_openDetail('${esc(t.id)}')"`;

            const statusBadgeHtml = r.isAcc
                ? `<span class="px-2 py-1 rounded-lg bg-[#DCFCE7] text-[#15803D] text-[10.5px] font-extrabold whitespace-nowrap">✅ Selesai (ACC)</span>`
                : (r.isReportedDone
                    ? `<span class="px-2 py-1 rounded-lg bg-[#E2F5F2] text-[#0F766E] text-[10.5px] font-extrabold whitespace-nowrap">✅ Lapor Selesai</span>`
                    : (r.isRevisi
                        ? `<button type="button" onclick="event.stopPropagation(); ${prefix}_jumpToTask('${esc(t.id)}')" class="px-2.5 py-1 rounded-lg bg-[#FFF0F4] hover:bg-[#E11D48] text-[#E11D48] hover:text-white border border-[#FECDD6] text-[10.5px] font-extrabold transition cursor-pointer whitespace-nowrap">🔴 Revisi →</button>`
                        : `<button type="button" onclick="event.stopPropagation(); ${prefix}_jumpToTask('${esc(t.id)}')" class="px-2.5 py-1 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-[10.5px] font-extrabold transition cursor-pointer whitespace-nowrap">${isStaff ? 'Review →' : 'Lapor →'}</button>`));

            return `
                <div class="flex border-b border-[#F1F5F9] last:border-b-0 hover:bg-[#F8FBFF]/60 transition">
                    <div ${detailClick} class="w-[215px] sm:w-[255px] shrink-0 px-3.5 py-2.5 border-r border-[#EDF1F7] sticky left-0 z-20 bg-white cursor-pointer hover:bg-[#F4F8FF]">
                        <div class="flex items-start gap-2 min-w-0">
                            <span class="w-2 h-2 rounded-full mt-1.5 shrink-0" style="background:${stageM.dot};"></span>
                            <div class="min-w-0 flex-1">
                                <div class="text-xs font-extrabold text-[#1E293B] truncate" title="${esc(t.title)}">${esc(t.title)}</div>
                                <div class="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                                    <span class="font-mono font-semibold ${r.isLate ? 'text-[#E11D48]' : ''}">${r.hasCustomStart ? `${formatShortDayMonth(r.startYmd)}–${formatShortDayMonth(r.dueYmd)}` : `DL ${r.dueYmd ? formatShortDayMonth(r.dueYmd) : '—'}`}</span>
                                    ${r.isLate ? '<span class="text-[#E11D48] font-extrabold">• Telat</span>' : ''}
                                    ${(pu && pu.total > 0 && pu.hasData) ? `<span class="font-semibold ${pu.revisi > 0 ? 'text-[#E11D48]' : 'text-slate-400'}">• ${pu.done}/${pu.total}</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div ${detailClick} class="relative flex-1 min-h-[52px] flex items-center cursor-pointer" style="min-width:${totalTrackMinPx}px;">
                        <div class="absolute inset-0 flex pointer-events-none">${gridLinesHtml}</div>
                        <div class="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#E11D48]/70 z-10" style="left:${todayPct.toFixed(2)}%;"></div>
                        <div title="${esc(t.title)} • ${esc(r.stateLabel)} (klik untuk detail)"
                            class="absolute z-[12] h-6 rounded-md overflow-hidden border border-black/10 transition hover:brightness-105"
                            style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%;background:${r.barColor}2B;">
                            <div class="absolute inset-y-0 left-0" style="width:${r.barPct}%;background:${r.fillColor};"></div>
                            <div class="relative z-10 h-full px-2 flex items-center text-[10px] font-extrabold ${r.barPct >= 35 ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]' : 'text-[#1E293B]'}">
                                <span class="truncate">${esc(r.stateShort)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="w-[132px] sm:w-[144px] shrink-0 px-2.5 py-2 border-l border-[#EDF1F7] sticky right-0 z-20 bg-white flex items-center justify-end">
                        ${statusBadgeHtml}
                    </div>
                </div>`;
        }).join('');

        return `
            <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                <div class="overflow-x-auto anitrack-xscroll">
                    <div class="min-w-full inline-block align-middle">
                        <div class="flex border-b border-[#EDF1F7] bg-[#FAFBFD]">
                            <div class="w-[215px] sm:w-[255px] shrink-0 px-3.5 py-2.5 border-r border-[#EDF1F7] text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 sticky left-0 z-20 bg-[#FAFBFD] flex items-center">
                                Tugas Project
                            </div>
                            <div class="relative flex flex-1" style="min-width:${totalTrackMinPx}px;">
                                ${colHeadersHtml}
                                <div class="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#E11D48] z-10" style="left:${todayPct.toFixed(2)}%;"></div>
                            </div>
                            <div class="w-[132px] sm:w-[144px] shrink-0 px-3 py-2.5 border-l border-[#EDF1F7] text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 sticky right-0 z-20 bg-[#FAFBFD] flex items-center justify-end">
                                Status
                            </div>
                        </div>
                        ${rowsHtml}
                    </div>
                </div>
                <div class="px-4 py-2 border-t border-[#F1F5F9] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-400">
                    <div class="flex flex-wrap items-center gap-3 font-semibold">
                        <span class="text-[#15803D]">● Lapor Selesai / ACC</span>
                        <span class="text-[#E11D48]">● Revisi / Telat</span>
                        <span class="text-slate-500">● Belum Lapor</span>
                        <span class="text-[#E11D48]">│ Hari Ini (${formatShortDayMonth(todayYmd)})</span>
                    </div>
                    <span>Status otomatis terisi saat siswa klik <strong>Laporkan Tugas Selesai</strong></span>
                </div>
            </div>`;
    }

    // Export Excel (.xlsx) TERFORMAT CANTIK dengan ExcelJS (Warna Gantt, Border, KOP SMKN 4 Malang, Auto-Width)
    async function exportAccTimelineXlsx(student, rows = []) {
        const list = rows || [];
        if (!list.length) {
            showToast('Belum ada tugas project di Schedule Timeline untuk diekspor.');
            return;
        }
        const safeName = String(student?.full_name || 'Siswa').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Siswa';
        const stamp = getJakartaYmd(new Date()) || 'export';
        const fileName = `Schedule-Timeline_${safeName}_${stamp}.xlsx`;
        const m = computeTimelineMetrics(list);

        // Hitung rentang minggu W1..Wn untuk blok Gantt berwarna langsung di Excel
        const todayMs = parseYmdUtcMs(getJakartaYmd(new Date()));
        const allMs = [];
        list.forEach((r) => {
            const s = parseYmdUtcMs(r.startYmd);
            const e = parseYmdUtcMs(r.endYmd);
            if (s !== null) allMs.push(s);
            if (e !== null) allMs.push(e);
        });
        const minRaw = allMs.length ? Math.min(...allMs) : todayMs;
        const maxRaw = allMs.length ? Math.max(...allMs) : (todayMs + 28 * 86400000);
        const dMin = new Date(minRaw);
        const dow = (dMin.getUTCDay() + 6) % 7;
        const week0Ms = Date.UTC(dMin.getUTCFullYear(), dMin.getUTCMonth(), dMin.getUTCDate() - dow);
        const weekCount = Math.min(20, Math.max(4, Math.ceil((maxRaw - week0Ms + 86400000) / (7 * 86400000))));
        const weeks = [];
        for (let w = 0; w < weekCount; w++) {
            const ws = week0Ms + w * 7 * 86400000;
            const we = ws + 7 * 86400000;
            const sLbl = formatShortDayMonth(new Date(ws).toISOString().slice(0, 10));
            weeks.push({ label: `W${w + 1}`, sub: sLbl, startMs: ws, endMs: we });
        }

        // Lazy-load ExcelJS (hanya diunduh saat tombol Export diklik agar halaman & APK ringan)
        await ensureExcelJsLoaded();

        // Jalur utama: ExcelJS (styled .xlsx dengan warna, border, KOP, & batang Gantt berwarna!)
        if (global.ExcelJS && global.ExcelJS.Workbook) {
            try {
                const wb = new global.ExcelJS.Workbook();
                wb.creator = 'AniTrack SMKN 4 Malang';
                wb.created = new Date();

                const ws = wb.addWorksheet('Schedule Timeline', {
                    views: [{ state: 'frozen', xSplit: 3, ySplit: 6 }],
                    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
                });

                const fixedCols = 7; // No, Tahap, Tugas Project, Mulai, Deadline, Durasi, Status
                const totalCols = fixedCols + weeks.length;
                const thinBorder = {
                    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
                };

                // Row 1: Banner Judul Utama
                ws.mergeCells(1, 1, 1, totalCols);
                const r1 = ws.getCell(1, 1);
                r1.value = 'SCHEDULE TIMELINE PRODUKSI ANIMASI — SMKN 4 MALANG';
                r1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
                r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                r1.alignment = { vertical: 'middle', horizontal: 'center' };
                ws.getRow(1).height = 30;

                // Row 2: Subjudul
                ws.mergeCells(2, 1, 2, totalCols);
                const r2 = ws.getCell(2, 1);
                r2.value = `AniTrack • Kompetensi Keahlian Animasi • Dicetak/Diekspor: ${formatDateTime(new Date().toISOString())}`;
                r2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
                r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
                r2.alignment = { vertical: 'middle', horizontal: 'center' };
                ws.getRow(2).height = 20;

                // Row 3-4: Identitas Siswa & Progres
                ws.mergeCells(3, 1, 3, 4);
                ws.getCell(3, 1).value = `Nama Siswa: ${student?.full_name || '-'}  (${student?.class_name || '-'})`;
                ws.getCell(3, 1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
                ws.mergeCells(3, 5, 3, totalCols);
                ws.getCell(3, 5).value = `Progres Lapor Selesai: ${m.reportedCount}/${m.total} Tugas (${m.pct}%)  •  Sudah ACC Guru: ${m.accCount}/${m.total}`;
                ws.getCell(3, 5).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF15803D' } };
                ws.getCell(3, 5).alignment = { horizontal: 'right', vertical: 'middle' };

                ws.mergeCells(4, 1, 4, 4);
                ws.getCell(4, 1).value = `Sub-Konsentrasi: ${student?.sub_concentration || 'Animasi Umum'}`;
                ws.getCell(4, 1).font = { name: 'Calibri', size: 10.5, color: { argb: 'FF475569' } };
                ws.mergeCells(4, 5, 4, totalCols);
                ws.getCell(4, 5).value = `Revisi: ${m.revisiCount}  •  Terlambat: ${m.lateCount}`;
                ws.getCell(4, 5).font = { name: 'Calibri', size: 10.5, bold: (m.revisiCount + m.lateCount) > 0, color: { argb: (m.revisiCount + m.lateCount) > 0 ? 'FFE11D48' : 'FF475569' } };
                ws.getCell(4, 5).alignment = { horizontal: 'right', vertical: 'middle' };
                for (let rr = 3; rr <= 4; rr++) {
                    ws.getRow(rr).height = 20;
                    for (let cc = 1; cc <= totalCols; cc++) {
                        ws.getCell(rr, cc).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                    }
                }
                ws.getRow(5).height = 8;

                // Row 6: Header Tabel + Kolom Mingguan
                const headerRow = ws.getRow(6);
                headerRow.height = 30;
                const baseHeaders = ['No', 'Tahap', 'Tugas Project', 'Mulai', 'Deadline', 'Durasi', 'Status'];
                baseHeaders.forEach((h, i) => {
                    const cell = headerRow.getCell(i + 1);
                    cell.value = h;
                    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0082E6' } };
                    cell.alignment = { vertical: 'middle', horizontal: i === 2 ? 'left' : 'center', wrapText: true };
                    cell.border = thinBorder;
                });
                weeks.forEach((wk, i) => {
                    const cell = headerRow.getCell(fixedCols + 1 + i);
                    cell.value = `${wk.label}\n${wk.sub}`;
                    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0369A1' } };
                    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                    cell.border = thinBorder;
                });

                // Data Rows + Sel Gantt Berwarna!
                list.forEach((r, idx) => {
                    const rowNum = 7 + idx;
                    const row = ws.getRow(rowNum);
                    row.height = 24;
                    const stM = TIMELINE_STAGE_META[r.task.pipeline_stage] || TIMELINE_STAGE_META.Production;
                    const dur = r.dueYmd ? `${Math.max(1, diffDaysYmd(r.startYmd, r.dueYmd) + 1)} hr` : '-';
                    const zebra = idx % 2 === 1 ? 'FFFAFBFD' : 'FFFFFFFF';

                    const vals = [
                        idx + 1,
                        r.task.pipeline_stage || '-',
                        r.task.title || '-',
                        r.startYmd ? formatShortDayMonth(r.startYmd) : '-',
                        r.dueYmd ? formatDateOnly(r.dueYmd) : '-',
                        dur,
                        r.stateLabel
                    ];
                    vals.forEach((v, ci) => {
                        const c = row.getCell(ci + 1);
                        c.value = v;
                        c.border = thinBorder;
                        c.font = { name: 'Calibri', size: 10, bold: ci === 2 || ci === 6, color: { argb: 'FF1E293B' } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                        c.alignment = { vertical: 'middle', horizontal: ci === 2 ? 'left' : 'center', wrapText: ci === 2 };
                    });

                    // Warna khusus kolom Tahap
                    const stageCell = row.getCell(2);
                    stageCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stM.xlBg } };
                    stageCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: stM.xlFg } };

                    // Warna khusus kolom Status
                    const stCell = row.getCell(7);
                    if (r.isAcc) {
                        stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
                        stCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF15803D' } };
                    } else if (r.isReportedDone) {
                        stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } };
                        stCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FF0F766E' } };
                    } else if (r.isRevisi || r.isLate) {
                        stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
                        stCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: 'FFBE123C' } };
                    }

                    // Blok Gantt Berwarna pada kolom W1..Wn
                    const sMs = parseYmdUtcMs(r.startYmd) ?? todayMs;
                    const eMs = (parseYmdUtcMs(r.endYmd) ?? sMs) + 86400000;
                    const ganttBg = r.isAcc
                        ? 'FF16A34A'
                        : (r.isReportedDone ? 'FF10B981' : (r.isRevisi || r.isLate ? 'FFE11D48' : (r.task.pipeline_stage === 'Pre-Production' ? 'FFF59E0B' : (r.task.pipeline_stage === 'Post-Production' ? 'FF8B5CF6' : 'FF38BDF8'))));
                    const ganttSym = r.isReportedDone ? '✓' : (r.isRevisi || r.isLate ? '!' : '■');

                    weeks.forEach((wk, wi) => {
                        const cell = row.getCell(fixedCols + 1 + wi);
                        cell.border = thinBorder;
                        const overlaps = sMs < wk.endMs && eMs > wk.startMs;
                        if (overlaps) {
                            cell.value = ganttSym;
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ganttBg } };
                            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                            cell.alignment = { vertical: 'middle', horizontal: 'center' };
                        } else {
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                        }
                    });
                });

                // Legenda Warna di bawah tabel
                const legRowIdx = 7 + list.length + 1;
                ws.mergeCells(legRowIdx, 1, legRowIdx, totalCols);
                const legCell = ws.getCell(legRowIdx, 1);
                legCell.value = 'Keterangan Blok Gantt:   [ ✓ ] Hijau = Sudah Lapor Selesai / ACC Guru   |   [ ! ] Merah = Revisi / Lewat Deadline   |   [ ■ ] Kuning/Biru/Ungu = Rencana Jadwal (Belum Lapor)';
                legCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF475569' } };
                legCell.alignment = { vertical: 'middle', horizontal: 'left' };

                // Lebar kolom rapi
                ws.getColumn(1).width = 5;
                ws.getColumn(2).width = 16;
                ws.getColumn(3).width = 34;
                ws.getColumn(4).width = 11;
                ws.getColumn(5).width = 14;
                ws.getColumn(6).width = 9;
                ws.getColumn(7).width = 21;
                weeks.forEach((_, wi) => { ws.getColumn(fixedCols + 1 + wi).width = 9.5; });

                // Sheet 2: Detail & Catatan
                const ws2 = wb.addWorksheet('Detail & Catatan', {
                    views: [{ state: 'frozen', ySplit: 2 }]
                });
                ws2.mergeCells('A1:H1');
                const t2 = ws2.getCell('A1');
                t2.value = `DETAIL LAPORAN & CATATAN TUGAS — ${student?.full_name || 'Siswa'} (${student?.class_name || '-'})`;
                t2.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
                t2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                t2.alignment = { vertical: 'middle', horizontal: 'center' };
                ws2.getRow(1).height = 26;

                const h2 = ['No', 'Tahap', 'Tugas Project', 'Deadline', 'Status Lapor', 'Waktu Update', 'Catatan Siswa', 'Catatan Guru'];
                const hr2 = ws2.getRow(2);
                hr2.height = 24;
                h2.forEach((h, i) => {
                    const c = hr2.getCell(i + 1);
                    c.value = h;
                    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0082E6' } };
                    c.alignment = { vertical: 'middle', horizontal: 'center' };
                    c.border = thinBorder;
                });
                list.forEach((r, idx) => {
                    const row = ws2.getRow(3 + idx);
                    row.height = 24;
                    const vals = [
                        idx + 1,
                        r.task.pipeline_stage || '-',
                        r.task.title || '-',
                        r.dueYmd ? formatDateOnly(r.dueYmd) : '-',
                        r.stateLabel,
                        r.sub?.updated_at ? formatDateTime(r.sub.updated_at) : '-',
                        r.sub?.student_notes || '-',
                        stripFeedbackImageTags(r.sub?.mentor_feedback || '') || '-'
                    ];
                    vals.forEach((v, i) => {
                        const c = row.getCell(i + 1);
                        c.value = v;
                        c.font = { name: 'Calibri', size: 10, color: { argb: 'FF1E293B' } };
                        c.alignment = { vertical: 'middle', horizontal: i <= 1 || i === 3 ? 'center' : 'left', wrapText: true };
                        c.border = thinBorder;
                    });
                });
                [5, 16, 30, 14, 22, 18, 30, 32].forEach((w, i) => { ws2.getColumn(i + 1).width = w; });

                const buf = await wb.xlsx.writeBuffer();
                const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
                showToast('📊 Schedule Timeline berhasil diekspor ke Excel (.xlsx) dengan format berwarna ✓');
                return;
            } catch (err) {
                console.warn('ExcelJS export fallback to XLSX:', err);
            }
        }

        // Fallback tetap .xlsx (SheetJS) — bukan CSV!
        try { await ensureSheetJsLoaded(); } catch { /* handled below */ }
        if (global.XLSX) {
            const wb = global.XLSX.utils.book_new();
            const sheetRows = list.map((r, idx) => {
                const sMs = parseYmdUtcMs(r.startYmd) ?? todayMs;
                const eMs = (parseYmdUtcMs(r.endYmd) ?? sMs) + 86400000;
                const rec = {
                    No: idx + 1,
                    Tahap: r.task.pipeline_stage || '-',
                    'Tugas Project': r.task.title || '-',
                    Mulai: r.startYmd || '-',
                    Deadline: r.dueYmd || '-',
                    Status: r.stateLabel
                };
                weeks.forEach((wk) => {
                    rec[`${wk.label} (${wk.sub})`] = (sMs < wk.endMs && eMs > wk.startMs) ? (r.isReportedDone ? '✓' : '■') : '';
                });
                return rec;
            });
            const ws = global.XLSX.utils.json_to_sheet(sheetRows);
            ws['!cols'] = [{ wch: 5 }, { wch: 16 }, { wch: 32 }, { wch: 12 }, { wch: 12 }, { wch: 22 }, ...weeks.map(() => ({ wch: 11 }))];
            global.XLSX.utils.book_append_sheet(wb, ws, 'Schedule Timeline');
            global.XLSX.writeFile(wb, fileName);
            showToast('📊 Schedule Timeline berhasil diekspor ke Excel (.xlsx) ✓');
            return;
        }
        showToast('Library Excel belum termuat. Periksa koneksi internet lalu coba lagi.');
    }

    // Export Rekap Schedule Timeline Kelas (.xlsx) TERFORMAT CANTIK dengan ExcelJS (Matriks Siswa x Tugas + Ringkasan Per Tugas)
    async function exportClassTimelineRecapXlsx(students = [], allTasks = [], opts = {}) {
        const stuList = [...(students || [])].sort((a, b) => {
            const ca = String(a?.class_name || '').localeCompare(String(b?.class_name || ''));
            return ca !== 0 ? ca : String(a?.full_name || '').localeCompare(String(b?.full_name || ''));
        });
        if (!stuList.length) {
            showToast('Tidak ada siswa untuk diekspor.');
            return;
        }
        const subMap = (opts && opts.subMap && typeof opts.subMap === 'object') ? opts.subMap : {};
        const scheduleMap = (opts && opts.scheduleMap && typeof opts.scheduleMap === 'object') ? opts.scheduleMap : {};
        const scopeLabel = String(opts?.scopeLabel || 'Semua Kelas').trim();
        const todayYmd = getJakartaYmd(new Date());

        const isTaskForStudent = (t, stu) => {
            const ts = String(t?.sub_concentration || '').trim().toLowerCase();
            const ss = String(stu?.sub_concentration || '').trim().toLowerCase();
            return !ts || ts === 'semua' || ts === 'umum' || (ss && ts === ss);
        };

        const sortedAll = [...(allTasks || [])].sort((a, b) => {
            const da = a.due_date ? String(a.due_date).slice(0, 10) : '9999-99-99';
            const db = b.due_date ? String(b.due_date).slice(0, 10) : '9999-99-99';
            return da !== db ? da.localeCompare(db) : (STAGE_ORDER[a.pipeline_stage] ?? 9) - (STAGE_ORDER[b.pipeline_stage] ?? 9);
        });
        const relevantTasks = sortedAll.filter((t) => stuList.some((s) => isTaskForStudent(t, s)));
        const tasks = relevantTasks.length ? relevantTasks : sortedAll;
        if (!tasks.length) {
            showToast('Belum ada tugas project untuk direkap.');
            return;
        }

        const evalCell = (stu, t) => {
            if (!isTaskForStudent(t, stu)) return { key: 'na', text: '—' };
            const sub = subMap[`${t.id}__${stu.id}`] || null;
            const st = sub?.status || 'belum_mulai';
            const dueYmd = t.due_date ? String(t.due_date).slice(0, 10) : '';
            if (st === 'selesai') return { key: 'acc', text: '✓ ACC' };
            if (st === 'menunggu_review') return { key: 'lapor', text: '✓ Lapor' };
            if (st === 'revisi') return { key: 'revisi', text: 'Revisi' };
            if (dueYmd && dueYmd < todayYmd) return { key: 'late', text: 'TELAT' };
            return { key: 'pending', text: '-' };
        };

        const matrixRows = stuList.map((stu) => {
            let applicable = 0;
            let reported = 0;
            let acc = 0;
            let revisi = 0;
            let late = 0;
            const cells = tasks.map((t) => {
                const c = evalCell(stu, t);
                if (c.key !== 'na') {
                    applicable++;
                    if (c.key === 'acc') { reported++; acc++; }
                    else if (c.key === 'lapor') { reported++; }
                    else if (c.key === 'revisi') { revisi++; }
                    else if (c.key === 'late') { late++; }
                }
                return c;
            });
            const pct = applicable > 0 ? Math.round((reported / applicable) * 100) : 0;
            return { student: stu, cells, applicable, reported, acc, revisi, late, pct };
        });

        const taskSummaries = tasks.map((t, ti) => {
            let mandatory = 0;
            let reported = 0;
            let acc = 0;
            let revisi = 0;
            let late = 0;
            matrixRows.forEach((mr) => {
                const c = mr.cells[ti];
                if (c.key === 'na') return;
                mandatory++;
                if (c.key === 'acc') { reported++; acc++; }
                else if (c.key === 'lapor') { reported++; }
                else if (c.key === 'revisi') { revisi++; }
                else if (c.key === 'late') { late++; }
            });
            const pct = mandatory > 0 ? Math.round((reported / mandatory) * 100) : 0;
            return { task: t, mandatory, reported, acc, revisi, late, pct };
        });

        const avgPct = matrixRows.length ? Math.round(matrixRows.reduce((s, r) => s + r.pct, 0) / matrixRows.length) : 0;
        const totalLateAll = matrixRows.reduce((s, r) => s + r.late, 0);
        const totalRevAll = matrixRows.reduce((s, r) => s + r.revisi, 0);
        const safeScope = scopeLabel.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Kelas';
        const stamp = todayYmd || 'export';
        const fileName = `Rekap-Timeline_${safeScope}_${stamp}.xlsx`;

        await ensureExcelJsLoaded();

        if (global.ExcelJS && global.ExcelJS.Workbook) {
            try {
                const wb = new global.ExcelJS.Workbook();
                wb.creator = 'AniTrack SMKN 4 Malang';
                wb.created = new Date();

                const thinBorder = {
                    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                    right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
                };

                // ===== SHEET 1: MATRIKS REKAP KELAS =====
                const ws = wb.addWorksheet('Matriks Rekap Kelas', {
                    views: [{ state: 'frozen', xSplit: 4, ySplit: 6 }],
                    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
                });
                const leftCols = 4; // No, Nama Siswa, Kelas, Sub-Konsentrasi
                const rightCols = 4; // Lapor Selesai, % Lapor, ACC Guru, Telat
                const totalCols = leftCols + tasks.length + rightCols;

                // Row 1: KOP Banner
                ws.mergeCells(1, 1, 1, totalCols);
                const r1 = ws.getCell(1, 1);
                r1.value = 'REKAP SCHEDULE TIMELINE KELAS — SMKN 4 MALANG';
                r1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
                r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                r1.alignment = { vertical: 'middle', horizontal: 'center' };
                ws.getRow(1).height = 30;

                // Row 2: Subjudul
                ws.mergeCells(2, 1, 2, totalCols);
                const r2 = ws.getCell(2, 1);
                r2.value = `AniTrack • Kompetensi Keahlian Animasi • Cakupan: ${scopeLabel} • Diekspor: ${formatDateTime(new Date().toISOString())}`;
                r2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
                r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
                r2.alignment = { vertical: 'middle', horizontal: 'center' };
                ws.getRow(2).height = 20;

                // Row 3: Ringkasan Angka
                ws.mergeCells(3, 1, 3, totalCols);
                const r3 = ws.getCell(3, 1);
                r3.value = `Jumlah Siswa: ${stuList.length}   •   Jumlah Tugas: ${tasks.length}   •   Rata-rata Lapor Selesai: ${avgPct}%   •   Total Revisi: ${totalRevAll}   •   Total Terlambat: ${totalLateAll}`;
                r3.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF0F172A' } };
                r3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                r3.alignment = { vertical: 'middle', horizontal: 'left' };
                ws.getRow(3).height = 22;

                // Row 4: Legenda Kode Warna
                ws.mergeCells(4, 1, 4, totalCols);
                const r4 = ws.getCell(4, 1);
                r4.value = 'Legenda:  [ ✓ ACC ] Hijau = ACC Guru  |  [ ✓ Lapor ] Toska = Sudah Lapor (Menunggu Review)  |  [ Revisi ] Kuning = Revisi  |  [ TELAT ] Merah = Lewat Deadline  |  [ - ] Belum Lapor  |  [ — ] Bukan Sub-Konsentrasi';
                r4.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: 'FF475569' } };
                r4.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
                r4.alignment = { vertical: 'middle', horizontal: 'left' };
                ws.getRow(4).height = 19;
                ws.getRow(5).height = 8;

                // Row 6: Header Matriks
                const hr = ws.getRow(6);
                hr.height = 36;
                ['No', 'Nama Siswa', 'Kelas', 'Sub-Konsentrasi'].forEach((h, i) => {
                    const c = hr.getCell(i + 1);
                    c.value = h;
                    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0082E6' } };
                    c.alignment = { vertical: 'middle', horizontal: i === 1 ? 'left' : 'center', wrapText: true };
                    c.border = thinBorder;
                });
                tasks.forEach((t, ti) => {
                    const c = hr.getCell(leftCols + 1 + ti);
                    const dl = t.due_date ? formatShortDayMonth(String(t.due_date).slice(0, 10)) : 'No DL';
                    const shortTitle = String(t.title || '-').length > 26 ? `${String(t.title).slice(0, 24)}…` : String(t.title || '-');
                    const hdrBg = t.pipeline_stage === 'Pre-Production' ? 'FFD97706' : (t.pipeline_stage === 'Post-Production' ? 'FF7C3AED' : 'FF0369A1');
                    c.value = `${shortTitle}\n(${dl})`;
                    c.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hdrBg } };
                    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                    c.border = thinBorder;
                });
                ['Lapor Selesai', '% Lapor', 'ACC Guru', 'Telat'].forEach((h, i) => {
                    const c = hr.getCell(leftCols + tasks.length + 1 + i);
                    c.value = h;
                    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
                    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
                    c.border = thinBorder;
                });

                const cellStyleByKey = {
                    acc: { bg: 'FFDCFCE7', fg: 'FF15803D', bold: true },
                    lapor: { bg: 'FFCCFBF1', fg: 'FF0F766E', bold: true },
                    revisi: { bg: 'FFFEF3C7', fg: 'FFB45309', bold: true },
                    late: { bg: 'FFFFE4E6', fg: 'FFBE123C', bold: true },
                    na: { bg: 'FFF1F5F9', fg: 'FF94A3B8', bold: false },
                    pending: { bg: '', fg: 'FF64748B', bold: false }
                };

                matrixRows.forEach((mr, idx) => {
                    const row = ws.getRow(7 + idx);
                    row.height = 22;
                    const zebra = idx % 2 === 1 ? 'FFFAFBFD' : 'FFFFFFFF';
                    const idVals = [idx + 1, mr.student.full_name || '-', mr.student.class_name || '-', mr.student.sub_concentration || 'Umum'];
                    idVals.forEach((v, ci) => {
                        const c = row.getCell(ci + 1);
                        c.value = v;
                        c.font = { name: 'Calibri', size: 10, bold: ci === 1, color: { argb: 'FF1E293B' } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                        c.alignment = { vertical: 'middle', horizontal: ci === 1 ? 'left' : 'center' };
                        c.border = thinBorder;
                    });
                    mr.cells.forEach((cellData, ti) => {
                        const c = row.getCell(leftCols + 1 + ti);
                        const st = cellStyleByKey[cellData.key] || cellStyleByKey.pending;
                        c.value = cellData.text;
                        c.font = { name: 'Calibri', size: 9.5, bold: st.bold, color: { argb: st.fg } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg || zebra } };
                        c.alignment = { vertical: 'middle', horizontal: 'center' };
                        c.border = thinBorder;
                    });

                    const sumBase = leftCols + tasks.length;
                    const cLapor = row.getCell(sumBase + 1);
                    cLapor.value = `${mr.reported}/${mr.applicable}`;
                    cLapor.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
                    cLapor.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                    cLapor.alignment = { vertical: 'middle', horizontal: 'center' };
                    cLapor.border = thinBorder;

                    const cPct = row.getCell(sumBase + 2);
                    cPct.value = `${mr.pct}%`;
                    cPct.font = { name: 'Calibri', size: 10, bold: true, color: { argb: mr.pct === 100 && mr.applicable > 0 ? 'FF15803D' : (mr.late > 0 ? 'FFBE123C' : 'FF0369A1') } };
                    cPct.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: mr.pct === 100 && mr.applicable > 0 ? 'FFDCFCE7' : (mr.late > 0 ? 'FFFFE4E6' : zebra) } };
                    cPct.alignment = { vertical: 'middle', horizontal: 'center' };
                    cPct.border = thinBorder;

                    const cAcc = row.getCell(sumBase + 3);
                    cAcc.value = `${mr.acc}/${mr.applicable}`;
                    cAcc.font = { name: 'Calibri', size: 10, bold: mr.acc > 0, color: { argb: 'FF15803D' } };
                    cAcc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                    cAcc.alignment = { vertical: 'middle', horizontal: 'center' };
                    cAcc.border = thinBorder;

                    const cLate = row.getCell(sumBase + 4);
                    cLate.value = mr.late;
                    cLate.font = { name: 'Calibri', size: 10, bold: mr.late > 0, color: { argb: mr.late > 0 ? 'FFBE123C' : 'FF64748B' } };
                    cLate.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: mr.late > 0 ? 'FFFFE4E6' : zebra } };
                    cLate.alignment = { vertical: 'middle', horizontal: 'center' };
                    cLate.border = thinBorder;
                });

                // Baris Total / Persentase Per Tugas di bagian bawah matriks
                const footIdx = 7 + matrixRows.length;
                const fRow = ws.getRow(footIdx);
                fRow.height = 24;
                ws.mergeCells(footIdx, 1, footIdx, 4);
                const fLbl = ws.getCell(footIdx, 1);
                fLbl.value = `TOTAL / RATA-RATA (${stuList.length} Siswa)`;
                fLbl.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
                fLbl.alignment = { vertical: 'middle', horizontal: 'right' };
                for (let cc = 1; cc <= 4; cc++) {
                    ws.getCell(footIdx, cc).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
                    ws.getCell(footIdx, cc).border = thinBorder;
                }
                taskSummaries.forEach((ts, ti) => {
                    const c = fRow.getCell(leftCols + 1 + ti);
                    c.value = ts.mandatory > 0 ? `${ts.reported}/${ts.mandatory} (${ts.pct}%)` : '—';
                    c.font = { name: 'Calibri', size: 9, bold: true, color: { argb: 'FF0F172A' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
                    c.alignment = { vertical: 'middle', horizontal: 'center' };
                    c.border = thinBorder;
                });
                const sumBase = leftCols + tasks.length;
                const totalApp = matrixRows.reduce((s, r) => s + r.applicable, 0);
                const totalRep = matrixRows.reduce((s, r) => s + r.reported, 0);
                const totalAcc = matrixRows.reduce((s, r) => s + r.acc, 0);
                [`${totalRep}/${totalApp}`, `${avgPct}%`, `${totalAcc}/${totalApp}`, totalLateAll].forEach((val, i) => {
                    const c = fRow.getCell(sumBase + 1 + i);
                    c.value = val;
                    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: i === 3 && totalLateAll > 0 ? 'FFBE123C' : 'FF0F172A' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
                    c.alignment = { vertical: 'middle', horizontal: 'center' };
                    c.border = thinBorder;
                });

                // Lebar kolom Sheet 1
                ws.getColumn(1).width = 5;
                ws.getColumn(2).width = 28;
                ws.getColumn(3).width = 13;
                ws.getColumn(4).width = 20;
                tasks.forEach((_, ti) => { ws.getColumn(leftCols + 1 + ti).width = 15; });
                [13, 10, 12, 9].forEach((w, i) => { ws.getColumn(sumBase + 1 + i).width = w; });

                // ===== SHEET 2: RINGKASAN PER TUGAS =====
                const ws2 = wb.addWorksheet('Ringkasan Per Tugas', {
                    views: [{ state: 'frozen', ySplit: 2 }],
                    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
                });
                ws2.mergeCells('A1:L1');
                const t2 = ws2.getCell('A1');
                t2.value = `RINGKASAN PROGRES PER TUGAS PROJECT — ${scopeLabel} (SMKN 4 MALANG)`;
                t2.font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FFFFFFFF' } };
                t2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
                t2.alignment = { vertical: 'middle', horizontal: 'center' };
                ws2.getRow(1).height = 26;

                const h2 = ['No', 'Tahap', 'Tugas Project', 'Sub-Konsentrasi', 'Tanggal Mulai', 'Deadline', 'Wajib (Siswa)', 'Lapor Selesai', '% Lapor', 'ACC Guru', 'Revisi', 'Telat'];
                const hr2 = ws2.getRow(2);
                hr2.height = 24;
                h2.forEach((h, i) => {
                    const c = hr2.getCell(i + 1);
                    c.value = h;
                    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0082E6' } };
                    c.alignment = { vertical: 'middle', horizontal: i === 2 ? 'left' : 'center', wrapText: true };
                    c.border = thinBorder;
                });

                taskSummaries.forEach((ts, idx) => {
                    const row = ws2.getRow(3 + idx);
                    row.height = 23;
                    const zebra = idx % 2 === 1 ? 'FFFAFBFD' : 'FFFFFFFF';
                    const stM = TIMELINE_STAGE_META[ts.task.pipeline_stage] || TIMELINE_STAGE_META.Production;
                    const startYmd = String(scheduleMap[ts.task.id] || '').trim().slice(0, 10);
                    const dueYmd = ts.task.due_date ? String(ts.task.due_date).slice(0, 10) : '';
                    const vals = [
                        idx + 1,
                        ts.task.pipeline_stage || '-',
                        ts.task.title || '-',
                        ts.task.sub_concentration || 'Semua',
                        startYmd ? formatDateOnly(startYmd) : '-',
                        dueYmd ? formatDateOnly(dueYmd) : '-',
                        ts.mandatory,
                        ts.reported,
                        `${ts.pct}%`,
                        ts.acc,
                        ts.revisi,
                        ts.late
                    ];
                    vals.forEach((v, ci) => {
                        const c = row.getCell(ci + 1);
                        c.value = v;
                        c.font = { name: 'Calibri', size: 10, bold: ci === 2 || ci === 8, color: { argb: 'FF1E293B' } };
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
                        c.alignment = { vertical: 'middle', horizontal: ci === 2 ? 'left' : 'center', wrapText: ci === 2 };
                        c.border = thinBorder;
                    });
                    const stageCell = row.getCell(2);
                    stageCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stM.xlBg } };
                    stageCell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: stM.xlFg } };

                    const pctCell = row.getCell(9);
                    pctCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ts.pct === 100 && ts.mandatory > 0 ? 'FFDCFCE7' : (ts.late > 0 ? 'FFFFE4E6' : zebra) } };
                    pctCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: ts.pct === 100 && ts.mandatory > 0 ? 'FF15803D' : (ts.late > 0 ? 'FFBE123C' : 'FF0369A1') } };

                    if (ts.late > 0) {
                        const lateCell = row.getCell(12);
                        lateCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } };
                        lateCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFBE123C' } };
                    }
                });
                [5, 16, 34, 18, 14, 14, 13, 13, 10, 11, 9, 9].forEach((w, i) => { ws2.getColumn(i + 1).width = w; });

                const buf = await wb.xlsx.writeBuffer();
                const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
                showToast(`📊 Rekap Timeline Kelas (${stuList.length} siswa) berhasil diekspor ke Excel (.xlsx) ✓`);
                return;
            } catch (err) {
                console.warn('ExcelJS class recap fallback to XLSX:', err);
            }
        }

        // Fallback tetap .xlsx (SheetJS) — bukan CSV!
        try { await ensureSheetJsLoaded(); } catch { /* handled below */ }
        if (global.XLSX) {
            const wb = global.XLSX.utils.book_new();
            const sheet1Rows = matrixRows.map((mr, idx) => {
                const rec = {
                    No: idx + 1,
                    'Nama Siswa': mr.student.full_name || '-',
                    Kelas: mr.student.class_name || '-',
                    'Sub-Konsentrasi': mr.student.sub_concentration || 'Umum'
                };
                tasks.forEach((t, ti) => {
                    const dl = t.due_date ? formatShortDayMonth(String(t.due_date).slice(0, 10)) : 'No DL';
                    rec[`${t.title} (${dl})`] = mr.cells[ti].text;
                });
                rec['Lapor Selesai'] = `${mr.reported}/${mr.applicable}`;
                rec['% Lapor'] = `${mr.pct}%`;
                rec['ACC Guru'] = `${mr.acc}/${mr.applicable}`;
                rec.Telat = mr.late;
                return rec;
            });
            const sheet2Rows = taskSummaries.map((ts, idx) => ({
                No: idx + 1,
                Tahap: ts.task.pipeline_stage || '-',
                'Tugas Project': ts.task.title || '-',
                'Sub-Konsentrasi': ts.task.sub_concentration || 'Semua',
                'Tanggal Mulai': String(scheduleMap[ts.task.id] || '-').slice(0, 10) || '-',
                Deadline: ts.task.due_date ? String(ts.task.due_date).slice(0, 10) : '-',
                'Wajib (Siswa)': ts.mandatory,
                'Lapor Selesai': ts.reported,
                '% Lapor': `${ts.pct}%`,
                'ACC Guru': ts.acc,
                Revisi: ts.revisi,
                Telat: ts.late
            }));
            const ws1 = global.XLSX.utils.json_to_sheet(sheet1Rows);
            ws1['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 13 }, { wch: 20 }, ...tasks.map(() => ({ wch: 16 })), { wch: 13 }, { wch: 10 }, { wch: 12 }, { wch: 9 }];
            const ws2 = global.XLSX.utils.json_to_sheet(sheet2Rows);
            ws2['!cols'] = [{ wch: 5 }, { wch: 16 }, { wch: 34 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 10 }, { wch: 11 }, { wch: 9 }, { wch: 9 }];
            global.XLSX.utils.book_append_sheet(wb, ws1, 'Matriks Rekap Kelas');
            global.XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan Per Tugas');
            global.XLSX.writeFile(wb, fileName);
            showToast(`📊 Rekap Timeline Kelas (${stuList.length} siswa) berhasil diekspor ke Excel (.xlsx) ✓`);
            return;
        }
        showToast('Library Excel belum termuat. Periksa koneksi internet lalu coba lagi.');
    }

    function printAccTimelinePdf(student, rows = []) {
        const m = computeTimelineMetrics(rows);
        const win = global.open('', '_blank', 'width=1024,height=760');
        if (!win) { showToast('Izinkan pop-up browser untuk mencetak Schedule Timeline.'); return; }
        const allMs = [];
        (rows || []).forEach((r) => {
            const s = parseYmdUtcMs(r.startYmd);
            const e = parseYmdUtcMs(r.endYmd);
            if (s !== null) allMs.push(s);
            if (e !== null) allMs.push(e);
        });
        const minMs = allMs.length ? Math.min(...allMs) : Date.now();
        const maxMs = allMs.length ? Math.max(...allMs) + 86400000 : (minMs + 14 * 86400000);
        const spanMs = Math.max(86400000, maxMs - minMs);

        const trHtml = (rows || []).map((r, idx) => {
            const sMs = parseYmdUtcMs(r.startYmd) ?? minMs;
            const eMs = (parseYmdUtcMs(r.endYmd) ?? sMs) + 86400000;
            const leftPct = Math.max(0, Math.min(96, ((sMs - minMs) / spanMs) * 100));
            const widthPct = Math.max(5, Math.min(100 - leftPct, ((eMs - sMs) / spanMs) * 100));
            return `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td><strong>${esc(r.task.pipeline_stage || '-')}</strong></td>
                <td>
                    <strong>${esc(r.task.title)}</strong>
                    ${r.sub?.student_notes ? `<div style="font-size:10px;color:#0369A1;">Catatan Siswa: ${esc(r.sub.student_notes)}</div>` : ''}
                    ${r.sub?.mentor_feedback ? `<div style="font-size:10px;color:#BE123C;">Catatan Guru: ${esc(stripFeedbackImageTags(r.sub.mentor_feedback))}</div>` : ''}
                </td>
                <td style="text-align:center;white-space:nowrap;">${r.startYmd ? formatShortDayMonth(r.startYmd) : '—'} – <strong>${r.dueYmd ? formatDateOnly(r.dueYmd) : '—'}</strong></td>
                <td style="width:170px;">
                    <div style="position:relative;height:14px;background:#F1F5F9;border-radius:4px;overflow:hidden;">
                        <div style="position:absolute;top:0;bottom:0;left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;background:${r.fillColor};border-radius:4px;"></div>
                    </div>
                </td>
                <td style="text-align:center;font-weight:700;">${esc(r.stateLabel)}</td>
            </tr>`;
        }).join('');

        win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Schedule Timeline — ${esc(student?.full_name || 'Siswa')}</title>
            <style>
                body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 24px; font-size: 11.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                h1 { font-size: 18px; margin: 0 0 4px; }
                .meta { color: #475569; margin-bottom: 14px; font-size: 11px; }
                .box { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
                table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                th, td { border: 1px solid #CBD5E1; padding: 6px 8px; vertical-align: middle; }
                th { background: #EFF6FF; text-align: left; font-size: 10.5px; text-transform: uppercase; }
                @media print { body { margin: 10px; } .no-print { display: none; } }
            </style></head><body>
            <div class="no-print" style="margin-bottom:12px;text-align:right;">
                <button onclick="window.print()" style="padding:8px 16px;background:#0095FF;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Cetak / Simpan PDF</button>
            </div>
            <h1>SCHEDULE TIMELINE PRODUKSI ANIMASI</h1>
            <div class="meta">SMKN 4 Malang — Jurusan Animasi • Dicetak: ${esc(formatDateTime(new Date().toISOString()))}</div>
            <div class="box">
                <div>
                    <div><strong>Nama Siswa:</strong> ${esc(student?.full_name || '-')} (${esc(student?.class_name || '-')})</div>
                    <div><strong>Sub-Konsentrasi:</strong> ${esc(student?.sub_concentration || 'Animasi Umum')}</div>
                </div>
                <div>
                    <div><strong>Lapor Selesai:</strong> ${m.reportedCount}/${m.total} (${m.pct}%)</div>
                    <div><strong>Sudah ACC Guru:</strong> ${m.accCount}/${m.total} • <strong>Revisi:</strong> ${m.revisiCount}</div>
                </div>
            </div>
            <table>
                <thead><tr>
                    <th style="width:28px;text-align:center;">No</th>
                    <th style="width:100px;">Tahap</th>
                    <th>Tugas Project</th>
                    <th style="width:140px;text-align:center;">Jadwal (Mulai – DL)</th>
                    <th style="width:170px;text-align:center;">Visual Gantt</th>
                    <th style="width:130px;text-align:center;">Status</th>
                </tr></thead>
                <tbody>${trHtml || '<tr><td colspan="6" style="text-align:center;color:#64748B;">Belum ada tugas project.</td></tr>'}</tbody>
            </table>
        </body></html>`);
        win.document.close();
    }

    function renderAccTimelineWorkspaceHtml({ prefix, student, rows = [], uiState = {}, isStaff = false }) {
        const m = computeTimelineMetrics(rows);
        const scale = uiState.scale || 'weekly';
        const stageFilter = uiState.stageFilter || '';

        return `
            <div class="space-y-3.5">
                <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div class="min-w-0 space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <h2 class="text-base sm:text-lg font-extrabold text-[#1E293B] truncate">
                                ${isStaff ? `Schedule Timeline — ${esc(student?.full_name || 'Siswa')}` : 'Schedule Timeline Saya'}
                            </h2>
                            <span class="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-extrabold font-mono">${m.reportedCount}/${m.total} Lapor Selesai (${m.pct}%)</span>
                            ${m.accCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#F3F6FB] text-slate-600 text-[11px] font-bold font-mono">${m.accCount} ACC</span>` : ''}
                            ${m.revisiCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF6D6] text-[#B45309] text-[11px] font-bold">📝 ${m.revisiCount} Revisi</span>` : ''}
                            ${m.lateCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF0F4] text-[#E11D48] text-[11px] font-bold">🔴 ${m.lateCount} Telat</span>` : ''}
                        </div>
                        <div class="text-[11px] text-slate-400">
                            Deadline sesuai tugas guru • Progres otomatis terisi saat siswa klik <strong>Laporkan Tugas Selesai</strong> di Daftar &amp; Pengumpulan.
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <div class="inline-flex rounded-xl bg-[#F3F6FB] p-0.5 text-[11px] font-bold">
                            <button type="button" onclick="${prefix}_setScale('weekly')" class="px-2.5 py-1.5 rounded-lg cursor-pointer ${scale === 'weekly' ? 'bg-white text-[#0082E6] shadow-2xs' : 'text-slate-500'}">Mingguan</button>
                            <button type="button" onclick="${prefix}_setScale('monthly')" class="px-2.5 py-1.5 rounded-lg cursor-pointer ${scale === 'monthly' ? 'bg-white text-[#0082E6] shadow-2xs' : 'text-slate-500'}">Bulanan</button>
                        </div>
                        <select onchange="${prefix}_setStageFilter(this.value)"
                            class="px-2.5 py-1.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-[11.5px] font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-[#0095FF]">
                            <option value="" ${!stageFilter ? 'selected' : ''}>Semua Tahap</option>
                            <option value="Pre-Production" ${stageFilter === 'Pre-Production' ? 'selected' : ''}>Pre-Prod</option>
                            <option value="Production" ${stageFilter === 'Production' ? 'selected' : ''}>Production</option>
                            <option value="Post-Production" ${stageFilter === 'Post-Production' ? 'selected' : ''}>Post-Prod</option>
                        </select>
                        <button type="button" onclick="${prefix}_exportXlsx()" title="Export Schedule Timeline ke Excel (.xlsx) berwarna"
                            class="hidden md:flex px-3 h-8 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-extrabold items-center gap-1 shadow-xs transition cursor-pointer">
                            📊 Export Excel
                        </button>
                        <button type="button" onclick="${prefix}_printPdf()" title="Cetak / Simpan PDF"
                            class="px-2.5 h-8 rounded-xl bg-[#F3F6FB] hover:bg-[#0095FF] text-slate-600 hover:text-white text-[11px] font-extrabold flex items-center gap-1 transition cursor-pointer">
                            🖨️ PDF
                        </button>
                    </div>
                </div>

                ${buildAccScheduleGanttHtml(rows, { scale, stageFilter, prefix, isStaff })}
            </div>`;
    }

    function initStudentTimelineController({ containerId = 'studentTimelineContainer', getStudent, getProjectTasks, getSubMap, getScheduleMap = null, getChecklistColsMap = null, getMyChecklistData = null, onJumpToTask = null }) {
        const uiState = { scale: 'weekly', stageFilter: '' };

        const getRows = () => {
            const stu = getStudent();
            const tasks = filterRelevantTasksForStudent(getProjectTasks(), stu);
            const sMap = (typeof getSubMap === 'function' ? getSubMap() : {}) || {};
            const schedMap = (typeof getScheduleMap === 'function' ? getScheduleMap() : {}) || {};
            const ckCols = (typeof getChecklistColsMap === 'function' ? getChecklistColsMap() : null);
            const ckRow = (typeof getMyChecklistData === 'function' ? getMyChecklistData() : null);
            return computeProjectScheduleRows(tasks, sMap, getJakartaYmd(new Date()), {
                scheduleMap: schedMap,
                student: stu,
                checklistColsMap: ckCols,
                checklistRowData: ckRow
            });
        };

        const render = () => {
            const box = document.getElementById(containerId);
            if (!box) return;
            box.innerHTML = renderAccTimelineWorkspaceHtml({
                prefix: 'stuTl',
                student: getStudent(),
                rows: getRows(),
                uiState,
                isStaff: false
            });
        };

        global.stuTl_setScale = (sc) => { uiState.scale = sc; render(); };
        global.stuTl_setStageFilter = (st) => { uiState.stageFilter = st; render(); };
        global.stuTl_printPdf = () => { printAccTimelinePdf(getStudent(), getRows()); };
        global.stuTl_exportXlsx = () => { exportAccTimelineXlsx(getStudent(), getRows()); };
        global.stuTl_jumpToTask = (taskId) => { if (typeof onJumpToTask === 'function') onJumpToTask(taskId); };
        global.stuTl_openDetail = (taskId) => {
            const row = getRows().find((r) => r.task.id === taskId);
            if (row) openTimelineTaskDetailModal(row, { prefix: 'stuTl', isStaff: false, onJumpToList: onJumpToTask });
        };

        return { render, getRows };
    }

    function formatStudentProjectUpdateText(student, checklistColsMap = {}, checklistRowMap = {}, tasks = [], focusTaskIds = null) {
        if (!student) return '';
        const sc = student.sub_concentration || '';
        const rd = checklistRowMap[student.id] || { items: {}, notes: '', by_task: {} };
        const summary = getStudentProjectUpdateGroups(student, tasks || [], checklistColsMap, rd);
        const statusLabelMap = Object.fromEntries(CHECKLIST_STATUS_OPTIONS.map((o) => [o.value, o.label]));
        let groupsToShow = summary.groups;
        if (Array.isArray(focusTaskIds) && focusTaskIds.length && groupsToShow.length > 1) {
            const focusSet = new Set(focusTaskIds);
            const focused = groupsToShow.filter((g) => focusSet.has(g.taskId) || g.hasData);
            if (focused.length) groupsToShow = focused;
        }
        const lines = [`📊 *PROJECT UPDATE (${sc || 'Animasi'} — ${summary.totalDone}/${summary.totalStages} Done • ${summary.overallPct}%):*`];
        groupsToShow.forEach((grp, idx) => {
            if (groupsToShow.length > 1 || grp.taskId) {
                lines.push(`\n*${idx + 1}. ${grp.title}* (${grp.doneCount}/${grp.cols.length} Done • ${grp.pct}%)`);
            }
            grp.cols.forEach((c) => {
                const stVal = normalizeChecklistStatus(grp.entry.items?.[c]);
                const lbl = statusLabelMap[stVal] || 'None';
                const icon = stVal === 'done' ? '✅' : (stVal === 'revisi' ? '🔴' : (stVal === 'wip' ? '🟡' : '⚪'));
                const sn = String(grp.entry.item_notes?.[c] || '').trim();
                lines.push(`${icon} ${c}: *${lbl}*${sn ? `\n   ↳ _Revisi: ${sn}_` : ''}`);
            });
            if (grp.entry.notes && String(grp.entry.notes).trim()) {
                lines.push(`📝 Notes PJ: _${String(grp.entry.notes).trim()}_`);
            }
        });
        return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    function computeDeadlineReminderQueue(students, mentors, tasks, submissions, waConfig = {}, checklistCtx = null) {
        const now = new Date();
        const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        const mentorMap = Object.fromEntries((mentors || []).map((m) => [m.id, m]));
        const subMap = {};
        (submissions || []).forEach((ps) => {
            subMap[`${ps.project_task_id}__${ps.student_id}`] = ps;
        });

        const template = waConfig?.messageTemplate || '';
        const appUrl = (waConfig?.appUrl || '').trim();
        const waOverdueOnly = waConfig?.waOverdueOnly !== undefined ? Boolean(waConfig.waOverdueOnly) : true;
        const queue = [];
        (students || []).forEach((s) => {
            const overdue = [];
            const upcoming = [];
            (tasks || []).forEach((t) => {
                if (!t.due_date) return;
                if (t.sub_concentration && s.sub_concentration !== t.sub_concentration) return;
                const ps = subMap[`${t.id}__${s.id}`];
                const st = ps?.status || 'belum_mulai';
                // Berhenti mengingatkan jika siswa sudah lapor selesai (Menunggu Review / ACC)
                if (st === 'selesai' || st === 'menunggu_review') return;

                const parts = String(t.due_date).slice(0, 10).split('-').map(Number);
                if (parts.length !== 3 || parts.some(isNaN)) return;
                const dueMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
                const diffDays = Math.round((dueMs - todayMs) / 86400000);

                if (diffDays < 0) {
                    overdue.push({ task: t, status: st, lateDays: Math.abs(diffDays) });
                } else if (!waOverdueOnly && diffDays <= 2) {
                    upcoming.push({ task: t, status: st, diffDays });
                }
            });

            if (!overdue.length && !upcoming.length) return;
            const mentor = s.mentor_id ? mentorMap[s.mentor_id] : null;
            const overdueLines = [];
            if (overdue.length) {
                overdueLines.push('🔴 *MELEBIHI DEADLINE (Belum Lapor Selesai):*');
                overdue.forEach((item, idx) => {
                    const revTag = item.status === 'revisi' ? ' [Revisi]' : '';
                    overdueLines.push(`${idx + 1}. *${item.task.title}*${revTag} — Terlambat *${item.lateDays} hari* (${String(item.task.due_date).slice(0, 10)})`);
                });
            }
            const upcomingLines = [];
            if (upcoming.length) {
                upcomingLines.push('🟡 *MENDEKATI DEADLINE:*');
                upcoming.forEach((item, idx) => {
                    const label = item.diffDays === 0 ? 'HARI INI' : (item.diffDays === 1 ? 'Besok (H-1)' : '2 Hari Lagi (H-2)');
                    const revTag = item.status === 'revisi' ? ' [Revisi]' : '';
                    upcomingLines.push(`${idx + 1}. *${item.task.title}*${revTag} — *${label}* (${String(item.task.due_date).slice(0, 10)})`);
                });
            }
            const overdueBlock = overdueLines.join('\n');
            const upcomingBlock = upcomingLines.join('\n');
            const combinedTasks = [overdueBlock, upcomingBlock].filter(Boolean).join('\n\n');
            const mentorLine = mentor
                ? `👨‍🏫 Pembimbing: *${mentor.full_name}*${formatWhatsappDisplay(mentor.whatsapp_number) ? ` (WA: ${formatWhatsappDisplay(mentor.whatsapp_number)})` : ''}`
                : '';
            const appUrlLine = appUrl ? `🔗 Buka AniTrack: ${appUrl}` : '';

            const focusTaskIds = [...overdue, ...upcoming].map((item) => item.task?.id).filter(Boolean);
            const projectUpdateBlock = checklistCtx
                ? formatStudentProjectUpdateText(s, checklistCtx.checklistColsMap || {}, checklistCtx.checklistRowMap || {}, tasks || [], focusTaskIds)
                : '';

            const message = renderWaReminderMessage(template, {
                nama: s.full_name || 'Siswa',
                kelas: s.class_name || 'Siswa Animasi',
                subkonsentrasi: s.sub_concentration || 'Animasi',
                daftar_tugas: combinedTasks,
                tugas_terlambat: overdueBlock,
                tugas_mendekati: upcomingBlock,
                project_update: projectUpdateBlock,
                pembimbing: mentorLine,
                link_anitrack: appUrlLine
            });

            queue.push({
                student: s,
                mentor,
                overdue,
                upcoming,
                type: (overdue.length && upcoming.length) ? 'mixed' : (overdue.length ? 'overdue' : 'h_minus_2'),
                hasWa: Boolean(normalizeWhatsapp(s.whatsapp_number)),
                message
            });
        });

        queue.sort((a, b) => (b.overdue.length - a.overdue.length) || (a.student.class_name || '').localeCompare(b.student.class_name || '') || (a.student.full_name || '').localeCompare(b.student.full_name || ''));
        return queue;
    }

    function renderAvatarMarkup(avatarUrl, fullName) {
        if (avatarUrl) {
            return `<img src="${esc(avatarUrl)}" alt="${esc(fullName || 'Avatar')}" class="w-full h-full object-cover bg-transparent" />`;
        }
        return esc(initials(fullName));
    }

    function setAvatarEl(elId, avatarUrl, fullName) {
        const el = document.getElementById(elId);
        if (!el) return;
        el.classList.add('overflow-hidden');
        el.classList.toggle('bg-transparent', Boolean(avatarUrl));
        el.classList.toggle('bg-[#EAF4FF]', !avatarUrl);
        el.innerHTML = renderAvatarMarkup(avatarUrl, fullName);
    }

    function formatDateOnly(dateStr) {
        if (!dateStr) return 'Tanpa deadline';
        try {
            const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
            return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
        } catch {
            return dateStr;
        }
    }

    function getDeadlineMeta(dueDate, isCompleted = false) {
        if (!dueDate) {
            return { label: 'Tanpa deadline', badgeClass: 'bg-slate-100 text-slate-500 border-slate-200', overdue: false, soon: false };
        }
        const due = new Date(`${String(dueDate).slice(0, 10)}T23:59:59`);
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate());
        const diffDays = Math.round((dueStart - todayStart) / 86400000);
        const dateTxt = formatDateOnly(dueDate);

        if (isCompleted) {
            return { label: `Deadline ${dateTxt} • Tuntas ✓`, badgeClass: 'bg-[#E3F6F3] text-[#2F8F81] border-[#BBE9E2]', overdue: false, soon: false };
        }
        if (diffDays < 0) {
            return { label: `Terlambat ${Math.abs(diffDays)} hari (${dateTxt})`, badgeClass: 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]', overdue: true, soon: false };
        }
        if (diffDays === 0) {
            return { label: `Deadline Hari Ini (${dateTxt})`, badgeClass: 'bg-[#FFF6D6] text-[#B88600] border-[#FDE68A]', overdue: false, soon: true };
        }
        if (diffDays <= 2) {
            return { label: `H-${diffDays} • ${dateTxt}`, badgeClass: 'bg-[#FFF6D6] text-[#B88600] border-[#FDE68A]', overdue: false, soon: true };
        }
        return { label: `Deadline ${dateTxt} (${diffDays} hari lagi)`, badgeClass: 'bg-[#EAF4FF] text-[#0082E6] border-[#CBE5FF]', overdue: false, soon: false };
    }

    function compressProofImage(file, maxDim = 960, quality = 0.76) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type.startsWith('image/')) {
                reject(new Error('File bukti harus berupa gambar (JPG, PNG, atau WebP).'));
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    let w = img.width;
                    let h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                        else { w = Math.round((w * maxDim) / h); h = maxDim; }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = () => reject(new Error('Gagal membaca file gambar bukti.'));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error('Gagal memuat file bukti.'));
            reader.readAsDataURL(file);
        });
    }

    function openImageLightbox(src, title = 'Bukti Penyelesaian') {
        if (!src) return;
        let modal = document.getElementById('anitrackProofLightbox');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'anitrackProofLightbox';
            modal.className = 'fixed inset-0 z-[80] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4';
            modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
            modal.innerHTML = `
                <div class="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
                    <div class="px-4 py-3 border-b border-[#EDF1F7] flex items-center justify-between gap-3">
                        <div id="lightboxTitle" class="text-xs sm:text-sm font-bold text-[#1E293B] truncate"></div>
                        <button type="button" onclick="document.getElementById('anitrackProofLightbox').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-[#F3F6FB] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer">✕</button>
                    </div>
                    <div class="p-3 bg-slate-900 flex items-center justify-center max-h-[82vh] overflow-auto">
                        <img id="lightboxImg" src="" alt="Bukti" class="max-w-full max-h-[76vh] object-contain rounded-lg" />
                    </div>
                </div>`;
            document.body.appendChild(modal);
        }
        document.getElementById('lightboxTitle').textContent = title || 'Bukti Penyelesaian';
        document.getElementById('lightboxImg').src = src;
        modal.classList.remove('hidden');
    }
    global.openProofLightbox = openImageLightbox;

    // ==================== MATERIAL MEDIA HELPERS ====================
    function getMaterialMedia(m) {
        let pdfUrl = m.pdf_url || '';
        let videoUrl = m.video_url || '';
        if (!pdfUrl && !videoUrl && m.resource_url) {
            if (m.resource_type === 'modul_pdf') pdfUrl = m.resource_url;
            else if (m.resource_type === 'video_youtube') videoUrl = m.resource_url;
        }
        const genericUrl = (!pdfUrl && !videoUrl) ? (m.resource_url || '') : '';
        return { pdfUrl, videoUrl, genericUrl };
    }

    function renderMediaBadges(m) {
        const { pdfUrl, videoUrl } = getMaterialMedia(m);
        const badges = [];
        if (pdfUrl) badges.push('<span class="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#FFF6D6] text-[#C99200]">📄 PDF</span>');
        if (videoUrl) badges.push('<span class="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#FFE7EE] text-[#E62E63]">▶ Video</span>');
        if (!badges.length) badges.push(`<span class="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">${esc(TYPE_LABELS[m.resource_type] || 'Tautan')}</span>`);
        return badges.join('');
    }

    function toEmbedVideoUrl(url = '') {
        if (!url) return '';
        const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
        if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
        const gdMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
        if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
        return '';
    }

    function toEmbedPdfUrl(url = '') {
        if (!url) return '';
        const gdMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
        if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
        return url;
    }

    function getYoutubeThumbUrl(url = '') {
        if (!url) return '';
        const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
        return ytMatch ? `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg` : '';
    }

    function sortMaterialsByPipeline(list = []) {
        return [...list].sort((a, b) => {
            const sa = STAGE_ORDER[a.pipeline_stage] || 99;
            const sb = STAGE_ORDER[b.pipeline_stage] || 99;
            if (sa !== sb) return sa - sb;
            return String(a.title || '').localeCompare(String(b.title || ''));
        });
    }

    function renderMaterialCoverHtml(m, isDone = false) {
        const { pdfUrl, videoUrl } = getMaterialMedia(m);
        const ytThumb = getYoutubeThumbUrl(videoUrl);
        const stageBg = m.pipeline_stage === 'Pre-Production'
            ? 'from-[#FFF4CC] via-[#FFE9A6] to-[#FFD86B] text-[#9A6F00]'
            : m.pipeline_stage === 'Production'
                ? 'from-[#DFF1FF] via-[#C3E4FF] to-[#98D2FF] text-[#0066B8]'
                : 'from-[#FFE4EC] via-[#FFC9DA] to-[#FFA3C0] text-[#B8164D]';

        const stageTag = `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/75 backdrop-blur-xs text-white text-[10px] font-bold tracking-wide">${esc(m.pipeline_stage)}</span>`;
        const doneTag = isDone
            ? `<span class="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#10B981] text-white text-[10px] font-extrabold shadow-sm">✓ Selesai</span>`
            : '';

        if (ytThumb) {
            return `
                <div class="relative h-40 w-full bg-slate-900 overflow-hidden">
                    <img src="${esc(ytThumb)}" alt="${esc(m.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-slate-900/15 to-transparent flex items-center justify-center">
                        <span class="w-11 h-11 rounded-full bg-white/90 text-[#F13B6E] shadow-lg flex items-center justify-center text-sm font-black group-hover:scale-110 transition">▶</span>
                    </div>
                    ${stageTag}
                    ${doneTag}
                </div>`;
        }

        const iconSvg = videoUrl
            ? `<svg class="w-10 h-10 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`
            : `<svg class="w-10 h-10 opacity-85" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /><path stroke-linecap="round" stroke-linejoin="round" d="M9 13h6m-6 4h4" /></svg>`;

        return `
            <div class="relative h-40 w-full bg-gradient-to-br ${stageBg} flex flex-col items-center justify-center gap-1.5 overflow-hidden">
                <div class="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/30"></div>
                <div class="pointer-events-none absolute -left-4 -top-6 w-20 h-20 rounded-full bg-white/25"></div>
                <div class="relative z-10 w-14 h-14 rounded-2xl bg-white/75 backdrop-blur-xs shadow-sm flex items-center justify-center group-hover:scale-105 transition">
                    ${iconSvg}
                </div>
                <span class="relative z-10 text-[11px] font-extrabold tracking-wide opacity-80">
                    ${pdfUrl && videoUrl ? 'MODUL PDF + VIDEO' : (pdfUrl ? 'MODUL PDF' : (videoUrl ? 'VIDEO PEMBELAJARAN' : 'REFERENSI MATERI'))}
                </span>
                ${stageTag}
                ${doneTag}
            </div>`;
    }

    // ==================== DASHBOARD CHARTS & WIDGETS ====================
    function buildSplineChart(values, labels = SUBCONCS) {
        const linePath = document.getElementById('chartLinePath');
        const areaPath = document.getElementById('chartAreaPath');
        const pointsEl = document.getElementById('chartPoints');
        if (!linePath || !areaPath || !pointsEl) return;

        const xs = [44, 104, 168, 232, 296];
        const pts = values.map((v, i) => {
            const clamped = Math.min(100, Math.max(0, Number(v) || 0));
            return { x: xs[i], y: 112 - (clamped / 100) * 95, val: clamped, label: labels[i] || '' };
        });
        if (!pts.length) return;

        let lineD = `M ${pts[0].x} ${pts[0].y}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const cx = (pts[i].x + pts[i + 1].x) / 2;
            lineD += ` C ${cx} ${pts[i].y}, ${cx} ${pts[i + 1].y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
        }

        const areaD = `${lineD} L ${pts[pts.length - 1].x} 112 L ${pts[0].x} 112 Z`;
        linePath.setAttribute('d', lineD);
        areaPath.setAttribute('d', areaD);
        pointsEl.innerHTML = pts.map((p) => `
            <circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#FFFFFF" stroke="#0095FF" stroke-width="2.2">
                <title>${esc(p.label)}: ${p.val}%</title>
            </circle>
        `).join('');
    }

    function renderDashboardMentors(mentors, studentCountByMentor, actionCallbackName = 'handleMentorsAction') {
        const wrap = document.getElementById('dashboardMentorsList');
        if (!wrap) return;
        const items = (mentors || []).slice(0, 4);

        if (!items.length) {
            wrap.innerHTML = `<div class="bg-white rounded-xl p-6 text-center text-xs text-slate-400 border border-[#EDF1F7] shadow-card">Belum ada data pembimbing.</div>`;
            return;
        }

        wrap.innerHTML = items.map((m, idx) => {
            const avClass = AVATAR_PALETTE[idx % AVATAR_PALETTE.length];
            const cnt = studentCountByMentor[m.id] || 0;
            const waUrl = getWhatsappUrl(m.whatsapp_number);
            return `
                <div class="bg-[#FAFBFD] hover:bg-white rounded-xl p-2.5 border border-[#EDF1F7] transition flex items-center justify-between gap-2.5">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-9 h-9 rounded-full ${avClass} font-bold text-[11px] flex items-center justify-center shrink-0 border border-white shadow-xs overflow-hidden">
                            ${renderAvatarMarkup(m.avatar_url, m.full_name)}
                        </div>
                        <div class="min-w-0">
                            <div class="font-bold text-xs text-[#1E293B] truncate">${esc(m.full_name)}</div>
                            <div class="text-[10.5px] text-slate-400 truncate">
                                @${esc(m.username || 'mentor')} • ${cnt} Siswa
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        ${waUrl ? `<a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" title="Chat WA ${esc(m.full_name)}" class="px-2 py-1 rounded-lg text-[10.5px] font-bold bg-[#E7F9EE] hover:bg-[#16A34A] text-[#15803D] hover:text-white transition">💬 WA</a>` : ''}
                        <button onclick="${actionCallbackName}()"
                            class="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold bg-white border border-[#E2E8F0] hover:border-[#0095FF] text-slate-600 hover:text-[#0095FF] transition cursor-pointer">
                            Detail
                        </button>
                    </div>
                </div>`;
        }).join('');
    }

    function renderBottomAnalytics(students, progressRows, materials) {
        const progByStudent = {};
        (progressRows || []).forEach((r) => {
            if (!progByStudent[r.student_id]) progByStudent[r.student_id] = [];
            progByStudent[r.student_id].push(r.status === 'selesai' ? 100 : 0);
        });

        const subStats = SUBCONCS.map((sc) => {
            const matchedStudents = (students || []).filter((s) => s.sub_concentration === sc);
            const scores = matchedStudents.flatMap((s) => progByStudent[s.id] || []);
            const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
            return { name: sc, students: matchedStudents.length, avg };
        });

        const hasAny = subStats.some((s) => s.avg > 0);
        const overallAvg = progressRows?.length
            ? Math.round((progressRows.filter((r) => r.status === 'selesai').length / progressRows.length) * 100)
            : 0;
        buildSplineChart(hasAny ? subStats.map((s) => s.avg) : [0, 0, overallAvg, overallAvg, overallAvg]);

        const subPerfEl = document.getElementById('subconcPerfList');
        if (subPerfEl) {
            const barColors = ['bg-[#F7C200]', 'bg-[#F13B6E]', 'bg-[#4CB6A7]', 'bg-[#0095FF]', 'bg-[#6366F1]'];
            subPerfEl.innerHTML = subStats.map((item, i) => `
                <div class="space-y-1">
                    <div class="flex items-center justify-between text-xs gap-2">
                        <span class="font-semibold text-[#1E293B] truncate">${esc(item.name)}</span>
                        <span class="text-slate-400 font-medium shrink-0">${item.students} siswa • <strong class="text-[#1E293B]">${item.avg}%</strong></span>
                    </div>
                    <div class="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div class="h-full ${barColors[i % barColors.length]} rounded-full transition-all duration-500" style="width: ${item.avg}%"></div>
                    </div>
                </div>
            `).join('');
        }

        const totalProg = progressRows?.length || 0;
        const counts = {};
        STATUS_OPTIONS.forEach((s) => { counts[s.value] = 0; });
        (progressRows || []).forEach((r) => {
            const st = r.status || 'belum_mulai';
            counts[st] = (counts[st] || 0) + 1;
        });

        const completedCount = counts.selesai || 0;
        const passPct = totalProg ? Math.round((completedCount / totalProg) * 100) : 0;
        const circ = 238.76;
        const donutArc = document.getElementById('donutArc');
        if (donutArc) donutArc.setAttribute('stroke-dashoffset', String(circ - (circ * passPct) / 100));
        const passLabel = document.getElementById('passPctLabel');
        if (passLabel) passLabel.textContent = `${passPct}%`;
        const completedEl = document.getElementById('metricCompleted');
        if (completedEl) completedEl.textContent = completedCount;

        const attentionCount = (counts.menunggu_review || 0) + (counts.revisi || 0);
        document.getElementById('notifDot')?.classList.toggle('hidden', attentionCount === 0);

        const statusBreakdown = document.getElementById('statusBreakdownList');
        if (statusBreakdown) {
            statusBreakdown.innerHTML = STATUS_OPTIONS.map((st) => `
                <button type="button" onclick="if(window.openDashboardDailyByStatus){openDashboardDailyByStatus('${st.value}');}"
                    class="w-full flex items-center justify-between gap-2 px-2 py-1 -mx-2 rounded-lg hover:bg-[#F7FAFF] transition cursor-pointer text-left">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${st.dot}"></span>
                        <span class="text-slate-600 truncate">${st.label}</span>
                    </div>
                    <span class="font-bold text-[#1E293B]">${counts[st.value] || 0}</span>
                </button>
            `).join('');
        }

        const contentUsageEl = document.getElementById('contentUsageList');
        if (contentUsageEl) {
            const typeKeys = [
                { key: 'pdf_dan_video', label: 'PDF + Video', color: 'bg-[#0095FF]' },
                { key: 'modul_pdf', label: 'Modul PDF', color: 'bg-[#F7C200]' },
                { key: 'video_youtube', label: 'Video', color: 'bg-[#F13B6E]' },
                { key: 'aset_drive', label: 'Aset Drive', color: 'bg-[#4CB6A7]' }
            ];
            const totalMat = materials?.length || 0;
            contentUsageEl.innerHTML = typeKeys.map((t) => {
                const c = (materials || []).filter((m) => m.resource_type === t.key).length;
                const pct = totalMat ? Math.round((c / totalMat) * 100) : 0;
                return `
                    <div class="space-y-1">
                        <div class="flex items-center justify-between text-xs">
                            <span class="font-semibold text-slate-600">${t.label}</span>
                            <span class="font-bold text-[#1E293B]">${c}</span>
                        </div>
                        <div class="w-full h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                            <div class="h-full ${t.color} rounded-full transition-all duration-500" style="width: ${pct}%"></div>
                        </div>
                    </div>`;
            }).join('');
        }
    }

    // ==================== SIDEBAR & TOPBAR CONTROLLER ====================
    function initLayoutControls() {
        let sidebarExpanded = false;

        function applyDesktopSidebarState() {
            const sb = document.getElementById('sidebar');
            if (!sb) return;
            sb.style.width = '';
            sb.classList.add('-translate-x-full');
            sb.classList.toggle('sidebar-expanded', sidebarExpanded);
        }

        global.toggleMobileSidebar = function (open) {
            const sb = document.getElementById('sidebar');
            const bd = document.getElementById('sidebarBackdrop');
            if (!sb || !bd) return;
            sb.style.width = '';
            if (open) {
                sb.classList.add('sidebar-expanded');
                sb.classList.remove('-translate-x-full');
                bd.classList.remove('hidden');
                if (global.innerWidth < 1024) document.body.style.overflow = 'hidden';
            } else {
                sb.classList.add('-translate-x-full');
                bd.classList.add('hidden');
                document.body.style.overflow = '';
                if (global.innerWidth >= 1024) applyDesktopSidebarState();
            }
        };

        global.handleSidebarToggle = function () {
            if (global.innerWidth < 1024) {
                const sb = document.getElementById('sidebar');
                global.toggleMobileSidebar(sb?.classList.contains('-translate-x-full'));
            } else {
                sidebarExpanded = !sidebarExpanded;
                applyDesktopSidebarState();
            }
        };

        global.toggleMobileSearch = function () {
            const row = document.getElementById('mobileSearchRow');
            if (!row) return;
            const isHidden = row.classList.toggle('hidden');
            if (!isHidden) setTimeout(() => document.getElementById('globalSearchMobile')?.focus(), 50);
        };

        global.toggleFullscreen = function () {
            if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
            else document.exitFullscreen?.().catch(() => {});
        };

        global.logoutUser = confirmLogout;

        global.addEventListener('resize', () => {
            if (global.innerWidth >= 1024) {
                document.getElementById('sidebarBackdrop')?.classList.add('hidden');
                applyDesktopSidebarState();
            }
        });
    }

    // ==================== PROFILE & AVATAR CONTROLLER ====================
    function initProfileController(getCurrentUser, setCurrentUser, onAfterSave) {
        let pendingAvatarDataUrl = undefined;

        function paintProfile() {
            const user = getCurrentUser();
            if (!user) return;
            const effectiveAvatar = pendingAvatarDataUrl !== undefined ? pendingAvatarDataUrl : (user.avatar_url || null);

            const rolePill = document.getElementById('rolePill');
            if (rolePill) rolePill.textContent = roleLabel(user);
            const topName = document.getElementById('topUserName');
            if (topName) topName.textContent = user.full_name || '-';
            setAvatarEl('topUserAvatar', user.avatar_url || null, user.full_name);
            setAvatarEl('profileAvatarBig', effectiveAvatar, user.full_name);
            document.getElementById('removeAvatarBtn')?.classList.toggle('hidden', !effectiveAvatar);

            const pName = document.getElementById('profileName');
            if (pName) pName.textContent = user.full_name || '-';
            const pBadge = document.getElementById('profileBadge');
            if (pBadge) pBadge.textContent = roleLabel(user);
            const pMeta = document.getElementById('profileMeta');
            if (pMeta) {
                pMeta.textContent =
                    `@${user.username}` +
                    (user.class_name ? ` • ${user.class_name}` : '') +
                    (user.sub_concentration ? ` • ${user.sub_concentration}` : '');
            }
            const uInp = document.getElementById('newUsernameInput');
            if (uInp) uInp.value = user.username || '';
            const waInp = document.getElementById('newWhatsappInput');
            if (waInp) waInp.value = user.whatsapp_number ? formatWhatsappDisplay(user.whatsapp_number).replaceAll('-', '') : '';
            const drvInp = document.getElementById('newProjectDriveInput');
            if (drvInp) drvInp.value = user.project_drive_url || '';
        }

        global.toggleNewPasswordVis = function () {
            const inp = document.getElementById('newPasswordInput');
            if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
        };

        global.handleAvatarFilePick = function (inp) {
            const file = inp.files?.[0];
            if (!file) return;
            const hint = document.getElementById('avatarHint');
            if (!file.type.startsWith('image/')) {
                if (hint) hint.textContent = 'Harap pilih file gambar (JPG, PNG, atau WebP).';
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const size = 200;
                    const canvas = document.createElement('canvas');
                    canvas.width = size;
                    canvas.height = size;
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, size, size);
                    const minDim = Math.min(img.width, img.height);
                    ctx.drawImage(img, (img.width - minDim) / 2, (img.height - minDim) / 2, minDim, minDim, 0, 0, size, size);
                    const webpUrl = canvas.toDataURL('image/webp', 0.86);
                    pendingAvatarDataUrl = webpUrl.startsWith('data:image/webp') ? webpUrl : canvas.toDataURL('image/png');
                    setAvatarEl('profileAvatarBig', pendingAvatarDataUrl, getCurrentUser()?.full_name);
                    document.getElementById('removeAvatarBtn')?.classList.remove('hidden');
                    if (hint) hint.textContent = 'Foto siap disimpan — klik "Simpan Perubahan".';
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        };

        global.removeAvatarDraft = function () {
            pendingAvatarDataUrl = null;
            setAvatarEl('profileAvatarBig', null, getCurrentUser()?.full_name);
            document.getElementById('removeAvatarBtn')?.classList.add('hidden');
            const fileInp = document.getElementById('avatarFileInput');
            if (fileInp) fileInp.value = '';
            const hint = document.getElementById('avatarHint');
            if (hint) hint.textContent = 'Foto profil akan dihapus saat Anda klik "Simpan Perubahan".';
        };

        global.saveAccountChanges = async function () {
            const user = getCurrentUser();
            if (!user) return;
            const fb = document.getElementById('accountFeedback');
            const btn = document.getElementById('saveAccountBtn');
            const cleanUsername = document.getElementById('newUsernameInput').value.trim().toLowerCase();
            const newPass = document.getElementById('newPasswordInput').value;
            const waEl = document.getElementById('newWhatsappInput');
            const drvEl = document.getElementById('newProjectDriveInput');

            if (!/^[a-z0-9._]{3,24}$/.test(cleanUsername)) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Username harus 3–24 karakter (huruf kecil, angka, titik, atau underscore).';
                return;
            }

            let normalizedWa = undefined;
            if (waEl) {
                const rawWa = waEl.value.trim();
                if (user.role === 'student' && !rawWa) {
                    fb.className = 'text-xs font-semibold text-[#E11D48]';
                    fb.textContent = 'Nomor WhatsApp aktif wajib diisi oleh setiap siswa.';
                    waEl.focus();
                    return;
                }
                if (rawWa) {
                    const cleanWa = normalizeWhatsapp(rawWa);
                    if (!cleanWa) {
                        fb.className = 'text-xs font-semibold text-[#E11D48]';
                        fb.textContent = 'Format Nomor WhatsApp tidak valid. Gunakan awalan 08 atau 628 (10–15 digit).';
                        waEl.focus();
                        return;
                    }
                    normalizedWa = cleanWa;
                } else {
                    normalizedWa = null;
                }
            }

            let cleanDriveUrl = undefined;
            if (drvEl) {
                const rawDrv = drvEl.value.trim();
                if (rawDrv && !/^https?:\/\//i.test(rawDrv)) {
                    fb.className = 'text-xs font-semibold text-[#E11D48]';
                    fb.textContent = 'Link folder Google Drive harus diawali https://';
                    drvEl.focus();
                    return;
                }
                cleanDriveUrl = rawDrv || null;
            }

            btn.disabled = true;
            btn.textContent = 'Menyimpan...';

            const { data: dup } = await supabase
                .from('profiles')
                .select('id')
                .eq('username', cleanUsername)
                .neq('id', user.id)
                .maybeSingle();

            if (dup) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Username sudah dipakai pengguna lain.';
                btn.disabled = false;
                btn.textContent = 'Simpan Perubahan';
                return;
            }

            const payload = { username: cleanUsername };
            if (newPass.length > 0) payload.pin_or_password = newPass;
            if (normalizedWa !== undefined) payload.whatsapp_number = normalizedWa;
            if (cleanDriveUrl !== undefined) payload.project_drive_url = cleanDriveUrl;

            let savedAvatarToDrive = false;
            if (pendingAvatarDataUrl !== undefined) {
                await loadSharedGasUrl();
                if (pendingAvatarDataUrl && String(pendingAvatarDataUrl).startsWith('data:image/') && getGasUrl()) {
                    btn.textContent = 'Mengunggah foto ke Drive...';
                    try {
                        const mimeMatch = pendingAvatarDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
                        const mimeType = mimeMatch ? mimeMatch[1] : 'image/webp';
                        const base64Data = pendingAvatarDataUrl.split(',')[1] || '';
                        const upRes = await postToGas({
                            action: 'upload_avatar',
                            username: cleanUsername,
                            role: user.role || 'user',
                            mimeType,
                            base64Data,
                            previousFileUrl: user.avatar_url || ''
                        });
                        if (upRes?.ok && upRes.imageUrl) {
                            payload.avatar_url = upRes.imageUrl;
                            savedAvatarToDrive = true;
                        } else {
                            payload.avatar_url = pendingAvatarDataUrl;
                        }
                    } catch {
                        payload.avatar_url = pendingAvatarDataUrl;
                    }
                    btn.textContent = 'Menyimpan...';
                } else if (pendingAvatarDataUrl === null) {
                    if (getGasUrl()) {
                        try {
                            await postToGas({
                                action: 'delete_avatar',
                                username: user.username || cleanUsername,
                                previousFileUrl: user.avatar_url || ''
                            });
                        } catch { /* silent */ }
                    }
                    payload.avatar_url = null;
                } else {
                    payload.avatar_url = pendingAvatarDataUrl;
                }
            }

            const { data: updated, error } = await supabase
                .from('profiles')
                .update(payload)
                .eq('id', user.id)
                .select('id, full_name, username, class_name, sub_concentration, role, mentor_id, avatar_url, whatsapp_number, project_drive_url')
                .single();

            btn.disabled = false;
            btn.textContent = 'Simpan Perubahan';

            if (error) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = error.message;
                return;
            }

            pendingAvatarDataUrl = undefined;
            setCurrentUser(updated);
            setUser(updated);
            document.getElementById('newPasswordInput').value = '';
            const fileInp = document.getElementById('avatarFileInput');
            if (fileInp) fileInp.value = '';
            const hint = document.getElementById('avatarHint');
            if (hint) hint.textContent = 'JPG/PNG/WebP, otomatis dipotong kotak rapi.';

            paintProfile();
            if (typeof onAfterSave === 'function') onAfterSave(updated);
            fb.className = 'text-xs font-semibold text-[#3FA496]';
            fb.textContent = savedAvatarToDrive
                ? `Profil diperbarui & foto tersimpan di Google Drive (@${updated.username}) ✓`
                : `Profil berhasil diperbarui (@${updated.username}) ✓`;
            showToast(savedAvatarToDrive ? 'Foto profil tersimpan di Google Drive & database!' : 'Perubahan profil tersimpan!');
        };

        loadSharedGasUrl();
        return { paintProfile };
    }

    // ==================== GOOGLE DRIVE SYNC & .XLSX EXPORT ====================
    function getGasUrl() {
        return localStorage.getItem('anitrack_gas_url') || '';
    }

    function setGasUrl(url) {
        if (url) localStorage.setItem('anitrack_gas_url', url);
        else localStorage.removeItem('anitrack_gas_url');
    }

    async function loadSharedGasUrl() {
        if (!supabase) return getGasUrl();
        try {
            const { data } = await supabase
                .from('app_settings')
                .select('value')
                .eq('key', 'gas_web_app_url')
                .maybeSingle();
            if (data?.value) {
                setGasUrl(data.value);
                updateDriveConnUI();
                return data.value;
            }
            // Jika localStorage sudah punya tapi DB belum, sinkronkan ke DB
            const local = getGasUrl();
            if (local) {
                await supabase.from('app_settings').upsert({
                    key: 'gas_web_app_url',
                    value: local,
                    updated_at: new Date().toISOString()
                });
            }
        } catch { /* silent */ }
        return getGasUrl();
    }

    function readFileAsBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async function postToGas(payload) {
        const url = getGasUrl();
        if (!url) return { ok: false, error: 'URL Apps Script belum diatur.' };
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });
        return await res.json();
    }

    async function syncDailyTaskToDrive(record) {
        if (!getGasUrl()) return;
        try {
            await postToGas({ action: 'sync_daily_task', ...record });
        } catch { /* silent background sync */ }
    }

    function updateDriveConnUI() {
        const gasUrl = getGasUrl();
        const connected = Boolean(gasUrl);
        const inp = document.getElementById('gasUrlInput');
        if (inp) inp.value = gasUrl;

        const dot = document.getElementById('driveSyncDot');
        if (dot) {
            dot.classList.toggle('bg-emerald-400', connected);
            dot.classList.toggle('bg-slate-300', !connected);
        }

        const badge = document.getElementById('storageConnBadge');
        if (badge) {
            badge.textContent = connected ? 'Auto-Sync Drive Aktif ✓' : 'Mode Manual / Export';
        }

        const hint = document.getElementById('matFileHint');
        if (hint) {
            hint.textContent = connected
                ? 'Terhubung ke Google Drive! File yang dipilih akan otomatis diunggah ke folder pusat & menghasilkan link.'
                : 'Opsional: unggah file otomatis aktif bila koneksi Apps Script sudah diatur oleh Superadmin, atau tempel link manual.';
        }
    }

    const SHEETJS_CDN_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
    const EXCELJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    const externalScriptPromises = {};

    function loadExternalScriptOnce(url, checkFn) {
        if (typeof checkFn === 'function' && checkFn()) return Promise.resolve(true);
        if (externalScriptPromises[url]) return externalScriptPromises[url];
        externalScriptPromises[url] = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.async = true;
            s.onload = () => {
                if (!checkFn || checkFn()) resolve(true);
                else {
                    delete externalScriptPromises[url];
                    reject(new Error('Library Excel gagal diinisialisasi.'));
                }
            };
            s.onerror = () => {
                delete externalScriptPromises[url];
                reject(new Error('Gagal memuat library Excel (.xlsx). Periksa koneksi internet lalu coba lagi.'));
            };
            (document.head || document.documentElement).appendChild(s);
        });
        return externalScriptPromises[url];
    }

    async function ensureSheetJsLoaded() {
        if (global.XLSX) return global.XLSX;
        showToast('Memuat modul Excel (.xlsx)...');
        await loadExternalScriptOnce(SHEETJS_CDN_URL, () => Boolean(global.XLSX));
        return global.XLSX;
    }

    async function ensureExcelJsLoaded() {
        if (global.ExcelJS && global.ExcelJS.Workbook) return global.ExcelJS;
        showToast('Memuat modul Excel berwarna (.xlsx)...');
        try {
            await loadExternalScriptOnce(EXCELJS_CDN_URL, () => Boolean(global.ExcelJS && global.ExcelJS.Workbook));
            return global.ExcelJS;
        } catch {
            return null;
        }
    }

    function makeWorksheet(rows, colWidths) {
        const ws = global.XLSX.utils.json_to_sheet(rows.length ? rows : [{ Info: 'Belum ada data' }]);
        if (colWidths?.length) ws['!cols'] = colWidths.map((wch) => ({ wch }));
        return ws;
    }

    async function buildExportWorkbooks() {
        await ensureSheetJsLoaded();
        if (typeof global.XLSX === 'undefined') throw new Error('Library Excel (.xlsx) belum termuat.');

        const [{ data: profiles }, { data: materials }, { data: tasks }, { data: progress }, { data: projTasks }, { data: projSubs }, checklistColsMap, { data: checklistRowsRaw }, { data: fbLogRaw }, { data: matProgRaw }, kpiCfgExport] = await Promise.all([
            supabase.from('profiles').select('id, full_name, username, class_name, sub_concentration, role, mentor_id, whatsapp_number, project_drive_url').order('role').order('full_name'),
            supabase.from('learning_materials').select('*').order('id', { ascending: false }),
            supabase.from('daily_tasks').select('*').order('id', { ascending: false }),
            supabase.from('student_progress').select('*').order('updated_at', { ascending: false }),
            supabase.from('project_tasks').select('*').order('due_date', { ascending: true }),
            supabase.from('project_submissions').select('*').order('updated_at', { ascending: false }),
            loadChecklistColsMap(),
            supabase.from('app_settings').select('key, value, updated_at').like('key', `${CHECKLIST_ROW_PREFIX}%`),
            supabase.from('app_settings').select('key, value, updated_at').like('key', `${PROJECT_FB_LOG_PREFIX}%`),
            supabase.from('student_material_progress').select('student_id, material_id, is_completed').eq('is_completed', true),
            loadKpiConfig()
        ]);

        const pList = profiles || [];
        const mList = materials || [];
        const tList = tasks || [];
        const prList = progress || [];
        const pMap = Object.fromEntries(pList.map((p) => [p.id, p]));
        const tMap = Object.fromEntries(tList.map((t) => [t.id, t]));
        const statusLabels = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.value, s.label]));

        const taskRows = prList.map((r, i) => {
            const s = pMap[r.student_id] || {};
            const t = tMap[r.task_id] || {};
            const mentor = s.mentor_id ? pMap[s.mentor_id] : null;
            return {
                No: i + 1,
                Waktu: formatDateTime(r.updated_at),
                'Nama Siswa': s.full_name || '-',
                Username: s.username ? `@${s.username}` : '-',
                Kelas: s.class_name || '-',
                'Sub-Konsentrasi': s.sub_concentration || '-',
                Pembimbing: mentor?.full_name || '-',
                'Judul Daily Task': t.title || '-',
                Status: statusLabels[r.status] || r.status || '-',
                'Catatan Siswa': r.student_notes || '-',
                'Feedback Pembimbing': r.mentor_feedback || '-',
                Tautan: r.submission_url || '-'
            };
        });

        const materialRows = mList.map((m, i) => {
            const { pdfUrl, videoUrl, genericUrl } = getMaterialMedia(m);
            return {
                No: i + 1,
                'Judul Materi': m.title || '-',
                'Tahap Pipeline': m.pipeline_stage || '-',
                'Sub-Konsentrasi': m.sub_concentration || 'Umum',
                'Tipe Materi': TYPE_LABELS[m.resource_type] || m.resource_type || '-',
                Deskripsi: m.description || '-',
                'Link PDF': pdfUrl || '-',
                'Link Video': videoUrl || '-',
                'Tautan Lainnya': genericUrl || '-',
                'Dibuat Oleh': (m.created_by && pMap[m.created_by]?.full_name) || '-'
            };
        });

        const ptList = projTasks || [];
        const psList = projSubs || [];
        const fbLogMap = parseFeedbackLogMap(fbLogRaw || []);
        const subMapExport = {};
        psList.forEach((ps) => { subMapExport[`${ps.project_task_id}__${ps.student_id}`] = ps; });

        const profileRows = pList.map((p, i) => {
            const stStats = p.role === 'student' ? computeStudentIssueStats(p, ptList, subMapExport) : null;
            const histLogs = (fbLogMap[p.id] || []).map((l) => `[${formatDateTime(l.at)}] ${l.task_title} | ${l.status === 'revisi' ? `Revisi ke-${l.revision_no || 1}` : l.status}: ${l.feedback}`).join('\n');
            return {
                No: i + 1,
                'Nama Lengkap': p.full_name || '-',
                Username: `@${p.username || '-'}`,
                Peran: roleLabel(p.role),
                Kelas: p.class_name || '-',
                'Sub-Konsentrasi': p.sub_concentration || '-',
                Pembimbing: (p.mentor_id && pMap[p.mentor_id]?.full_name) || '-',
                'Nomor WA': formatWhatsappDisplay(p.whatsapp_number) || '-',
                'Folder Drive Project': p.project_drive_url || '-',
                'Lencana Emas': stStats ? stStats.goldCount : '-',
                'Total Masalah': stStats ? stStats.totalIssues : '-',
                'Riwayat Catatan Guru': histLogs || '-'
            };
        });

        const completedTasksCount = prList.filter((r) => r.status === 'selesai').length;
        const summaryRows = [
            { Keterangan: 'Tanggal Export', Nilai: formatDateTime(new Date().toISOString()) },
            { Keterangan: 'Folder Google Drive Pusat', Nilai: GOOGLE_DRIVE_FOLDER_URL },
            { Keterangan: 'Total Siswa', Nilai: pList.filter((p) => p.role === 'student').length },
            { Keterangan: 'Total Pembimbing', Nilai: pList.filter((p) => p.role === 'mentor' || p.role === 'superadmin').length },
            { Keterangan: 'Total Materi Ajar', Nilai: mList.length },
            { Keterangan: 'Total Entri Daily Task', Nilai: prList.length },
            { Keterangan: 'Daily Task Selesai', Nilai: completedTasksCount }
        ];

        const ptMap = Object.fromEntries(ptList.map((pt) => [pt.id, pt]));
        const projectRows = psList.map((ps, i) => {
            const s = pMap[ps.student_id] || {};
            const pt = ptMap[ps.project_task_id] || {};
            const tm = evaluateSubmissionTimeliness(pt.due_date, ps.updated_at, ps.status);
            return {
                No: i + 1,
                'Tugas Project': pt.title || '-',
                'Tahap Pipeline': pt.pipeline_stage || '-',
                Deadline: formatDateOnly(pt.due_date),
                'Nama Siswa': s.full_name || '-',
                Kelas: s.class_name || '-',
                'Sub-Konsentrasi': s.sub_concentration || '-',
                Status: ps.status === 'selesai' ? tm.label : (statusLabels[ps.status] || ps.status || '-'),
                'Jumlah Revisi': Number(ps.revision_count || 0),
                'Bukti Foto': ps.proof_image ? 'Ada Bukti Foto' : '-',
                'Folder Drive Project': s.project_drive_url || ps.proof_url || '-',
                'Catatan Siswa': ps.student_notes || '-',
                'Catatan Revisi / Feedback Guru': ps.mentor_feedback || '-',
                'Diperbarui': formatDateTime(ps.updated_at)
            };
        });

        const checklistRowMap = parseChecklistRowMap(checklistRowsRaw || []);
        const ckStatusText = Object.fromEntries(CHECKLIST_STATUS_OPTIONS.map((o) => [o.value, o.label]));
        const projectUpdateRows = [];
        let puRowNo = 1;
        pList.filter((p) => p.role === 'student').forEach((s) => {
            const rd = checklistRowMap[s.id] || { items: {}, notes: '', by_task: {} };
            const summary = getStudentProjectUpdateGroups(s, projTasks || [], checklistColsMap, rd);
            const mentor = s.mentor_id ? pMap[s.mentor_id] : null;
            summary.groups.forEach((grp) => {
                const stageSummary = grp.cols.map((c) => {
                    const stLbl = ckStatusText[normalizeChecklistStatus(grp.entry.items?.[c])] || 'None';
                    const sn = String(grp.entry.item_notes?.[c] || '').trim();
                    return `${c}: ${stLbl}${sn ? ` (${sn})` : ''}`;
                }).join(' | ');
                projectUpdateRows.push({
                    No: puRowNo++,
                    'Nama Siswa': s.full_name || '-',
                    Kelas: s.class_name || '-',
                    'Sub-Konsentrasi': s.sub_concentration || '-',
                    'Tugas Project': grp.title || '-',
                    Pembimbing: mentor?.full_name || '-',
                    'Progress (%)': `${grp.pct}%`,
                    'Selesai (Done)': `${grp.doneCount}/${grp.cols.length}`,
                    'Status Tahapan': stageSummary,
                    'Notes PJ Subkon': grp.entry.notes || '-',
                    'Diperbarui': grp.entry.updated_at ? formatDateTime(grp.entry.updated_at) : '-'
                });
            });
        });

        const kpiDailyIdx = buildKpiDailyIndex(prList, kpiCfgExport.dailyWindowDays);
        const kpiMatIdx = buildKpiMaterialIndex(matProgRaw || []);
        const kpiExportCtx = {
            tasks: ptList,
            subMap: subMapExport,
            dailyDaysByStudent: kpiDailyIdx,
            materialsList: mList,
            matDoneByStudent: kpiMatIdx
        };
        const kpiExportItems = pList
            .filter((p) => p.role === 'student')
            .map((s) => computeStudentKpi(s, kpiExportCtx, kpiCfgExport))
            .sort((a, b) => (b.finalScore - a.finalScore) || String(a.student.full_name || '').localeCompare(String(b.student.full_name || '')));
        const kpiExportRows = buildKpiExcelSheetRows(kpiExportItems, pMap);

        const taskCols = [5, 18, 24, 16, 10, 20, 22, 30, 18, 34, 34, 32];
        const matCols = [5, 32, 16, 20, 16, 40, 38, 38, 30, 22];
        const profCols = [5, 26, 18, 12, 10, 20, 24, 18, 38];
        const projCols = [5, 30, 16, 16, 24, 10, 20, 18, 12, 16, 30, 32, 34, 18];
        const projUpdCols = [5, 26, 10, 20, 28, 22, 12, 14, 52, 34, 18];
        const kpiCols = [9, 26, 18, 10, 20, 24, 14, 18, 24, 16, 18, 16, 22, 16, 18, 13, 14, 14, 16, 13];
        const sumCols = [28, 48];

        const tasksWb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(tasksWb, makeWorksheet(taskRows, taskCols), 'Rekap Daily Task');

        const materialsWb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(materialsWb, makeWorksheet(materialRows, matCols), 'Daftar Materi Ajar');

        const fullWb = global.XLSX.utils.book_new();
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(summaryRows, sumCols), 'Ringkasan');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(kpiExportRows, kpiCols), 'KPI Siswa');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(taskRows, taskCols), 'Rekap Daily Task');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(projectRows, projCols), 'Project Tracker');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(projectUpdateRows, projUpdCols), 'Project Update');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(materialRows, matCols), 'Daftar Materi Ajar');
        global.XLSX.utils.book_append_sheet(fullWb, makeWorksheet(profileRows, profCols), 'Siswa & Mentor');

        return { tasksWb, materialsWb, fullWb };
    }

    function bindDriveAndExportGlobals() {
        updateDriveConnUI();
        loadSharedGasUrl();

        global.saveAndTestGasUrl = async function () {
            if (!isTrueSuperadmin(getUser())) {
                showToast('Pengaturan Google Apps Script hanya dapat diubah oleh Superadmin.');
                return;
            }
            const fb = document.getElementById('gasStatusFeedback');
            const val = document.getElementById('gasUrlInput').value.trim();
            if (!val) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Masukkan URL Web App Google Apps Script terlebih dahulu.';
                return;
            }
            fb.className = 'text-xs font-semibold text-[#0095FF]';
            fb.textContent = 'Menguji koneksi ke Google Drive...';
            try {
                const res = await fetch(val);
                const json = await res.json();
                if (!json?.ok) throw new Error(json?.error || 'Respon tidak valid');
                setGasUrl(val);
                await supabase.from('app_settings').upsert({
                    key: 'gas_web_app_url',
                    value: val,
                    updated_at: new Date().toISOString()
                });
                updateDriveConnUI();
                fb.className = 'text-xs font-semibold text-[#3FA496]';
                fb.textContent = `Terhubung ke folder "${json.folderName || 'Google Drive'}" ✓ (sinkron untuk semua perangkat)`;
                showToast('Koneksi Google Drive aktif!');
            } catch (err) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = `Gagal terhubung: ${err.message}. Pastikan Deploy Web App menggunakan akses "Anyone".`;
            }
        };

        global.clearGasUrl = async function () {
            if (!isTrueSuperadmin(getUser())) {
                showToast('Pengaturan Google Apps Script hanya dapat direset oleh Superadmin.');
                return;
            }
            setGasUrl('');
            await supabase.from('app_settings').delete().eq('key', 'gas_web_app_url');
            updateDriveConnUI();
            const fb = document.getElementById('gasStatusFeedback');
            fb.className = 'text-xs font-semibold text-slate-400';
            fb.textContent = 'URL Apps Script dihapus. Kembali ke mode manual / export lokal.';
        };

        global.syncAllDataToDrive = async function () {
            if (!isAnyAdmin(getUser())) {
                showToast('Menu Drive & Backup hanya tersedia untuk Admin dan Superadmin.');
                return;
            }
            const fb = document.getElementById('syncNowFeedback');
            const btn = document.getElementById('syncDriveNowBtn');
            if (!getGasUrl()) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Isi & simpan URL Web App Google Apps Script di atas terlebih dahulu agar bisa sync otomatis.';
                return;
            }
            btn.disabled = true;
            btn.textContent = 'Menyinkronkan .xlsx ke Drive...';
            fb.className = 'text-xs font-semibold text-[#0095FF]';
            fb.textContent = 'Menyusun file Excel (.xlsx) & mengirim ke Google Drive...';
            try {
                const { tasksWb, materialsWb, fullWb } = await buildExportWorkbooks();
                const res = await postToGas({
                    action: 'backup_all',
                    fullXlsxBase64: global.XLSX.write(fullWb, { bookType: 'xlsx', type: 'base64' }),
                    tasksXlsxBase64: global.XLSX.write(tasksWb, { bookType: 'xlsx', type: 'base64' }),
                    materialsXlsxBase64: global.XLSX.write(materialsWb, { bookType: 'xlsx', type: 'base64' })
                });
                if (!res?.ok) throw new Error(res?.error || 'Gagal menyimpan backup.');
                fb.className = 'text-xs font-semibold text-[#3FA496]';
                fb.innerHTML = `File Excel (.xlsx) berhasil tersimpan di Google Drive ✓ <a href="${esc(res.folderUrl || GOOGLE_DRIVE_FOLDER_URL)}" target="_blank" rel="noopener noreferrer" class="underline text-[#0095FF] ml-1">Buka Folder Backup ↗</a>`;
                showToast('Backup Excel (.xlsx) berhasil tersimpan di Google Drive!');
            } catch (err) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = `Gagal sync: ${err.message}`;
            } finally {
                btn.disabled = false;
                btn.textContent = 'Sync Semua Data (.xlsx) ke Google Drive';
            }
        };

        global.exportLocal = async function (kind) {
            if (!isAnyAdmin(getUser())) {
                showToast('Menu Drive & Export hanya tersedia untuk Admin dan Superadmin.');
                return;
            }
            try {
                const { tasksWb, materialsWb, fullWb } = await buildExportWorkbooks();
                const stamp = getJakartaYmd(new Date());
                if (kind === 'tasks') global.XLSX.writeFile(tasksWb, `Rekap-DailyTask_AniTrack_${stamp}.xlsx`);
                else if (kind === 'materials') global.XLSX.writeFile(materialsWb, `Daftar-MateriAjar_AniTrack_${stamp}.xlsx`);
                else global.XLSX.writeFile(fullWb, `Full-Backup_AniTrack_${stamp}.xlsx`);
                showToast('File Excel (.xlsx) berhasil diunduh ✓');
            } catch (err) {
                showToast(`Gagal export: ${err.message}`);
            }
        };
    }

    // ==================== SHARED STAFF CONTROLLER (PEMBIMBING & ADMIN) ====================
    function initStaffPortal(options) {
        const expectedRole = options.role; // 'mentor' | 'superadmin'
        const tabTitles = options.tabTitles;
        const onTabChange = options.onTabChange || (() => {});
        const extraRefresh = options.extraRefresh || (() => Promise.resolve());
        const onSearchExtra = options.onSearchExtra || (() => {});

        let currentUser = requireRole(expectedRole);
        if (!currentUser) return null;

        const TAB_STORAGE_KEY = `anitrack_active_tab_${expectedRole}`;
        const PROJ_VIEW_STORAGE_KEY = `anitrack_proj_view_${expectedRole}`;
        const PROJ_STU_STORAGE_KEY = `anitrack_proj_stu_${expectedRole}`;
        let activeTab = 'overview';
        let initialProjViewMode = 'list';
        let initialTimelineStuId = '';
        try {
            const rawHash = (global.location?.hash || '').replace(/^#/, '').trim();
            const hashParts = rawHash ? rawHash.split('/').filter(Boolean) : [];
            const hashTab = hashParts[0] || '';
            const savedTab = sessionStorage.getItem(TAB_STORAGE_KEY) || localStorage.getItem(TAB_STORAGE_KEY) || '';
            const candidate = hashTab || savedTab;
            if (candidate && document.getElementById(`tab-${candidate}`)) {
                activeTab = candidate;
            }
            if (hashTab === 'projects' && hashParts[1] === 'timeline') {
                initialProjViewMode = 'timeline';
                if (hashParts[2]) initialTimelineStuId = decodeURIComponent(hashParts[2]);
            } else if (activeTab === 'projects') {
                const savedView = sessionStorage.getItem(PROJ_VIEW_STORAGE_KEY) || localStorage.getItem(PROJ_VIEW_STORAGE_KEY) || '';
                if (savedView === 'timeline') {
                    initialProjViewMode = 'timeline';
                    initialTimelineStuId = sessionStorage.getItem(PROJ_STU_STORAGE_KEY) || localStorage.getItem(PROJ_STU_STORAGE_KEY) || '';
                }
            }
        } catch { /* ignore */ }
        let globalSearchTerm = '';
        let allMaterialsCache = [];
        let materialsById = {};
        let currentPlayerMaterialId = null;
        let currentPlayerPlaylist = [];

        initLayoutControls();
        bindDriveAndExportGlobals();

        function updateMentorWaBanner() {
            const banner = document.getElementById('mentorWaRequiredBanner');
            if (!banner) return;
            banner.classList.add('hidden');
        }

        global.saveQuickMentorWhatsapp = async function () {
            const inp = document.getElementById('quickMentorWaInput');
            const btn = document.getElementById('quickMentorWaSaveBtn');
            const fb = document.getElementById('quickMentorWaFeedback');
            const cleanWa = normalizeWhatsapp(inp?.value || '');
            if (!cleanWa) {
                if (fb) {
                    fb.className = 'text-xs font-semibold text-[#E11D48]';
                    fb.textContent = 'Format Nomor WA tidak valid. Gunakan awalan 08 atau 628 (10–15 digit).';
                }
                inp?.focus();
                return;
            }
            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
            const { data: updated, error } = await supabase
                .from('profiles')
                .update({ whatsapp_number: cleanWa })
                .eq('id', currentUser.id)
                .select('id, full_name, username, class_name, sub_concentration, role, mentor_id, avatar_url, whatsapp_number, project_drive_url')
                .single();
            if (btn) { btn.disabled = false; btn.textContent = 'Simpan Nomor WA'; }
            if (error || !updated) {
                if (fb) {
                    fb.className = 'text-xs font-semibold text-[#E11D48]';
                    fb.textContent = error?.message || 'Gagal menyimpan Nomor WA.';
                }
                return;
            }
            currentUser = updated;
            setUser(updated);
            paintProfile();
            updateMentorWaBanner();
            if (fb) fb.textContent = '';
            showToast(`Nomor WA Pembimbing (${formatWhatsappDisplay(cleanWa)}) tersimpan ✓`);
            refreshMetrics();
        };

        const { paintProfile } = initProfileController(
            () => currentUser,
            (u) => { currentUser = u; updateMentorWaBanner(); },
            () => { loadDailyTaskFeed(); refreshMetrics(); }
        );

        function paintTabs() {
            const mobLabel = document.getElementById('mobileTabLabel');
            if (mobLabel) mobLabel.textContent = tabTitles[activeTab] || 'Dashboard';

            document.querySelectorAll('.tab-link').forEach((btn) => {
                const isActive = btn.dataset.tab === activeTab;
                btn.classList.toggle('bg-[#EAF4FF]', isActive);
                btn.classList.toggle('text-[#0095FF]', isActive);
                btn.classList.toggle('text-slate-400', !isActive);
                btn.classList.toggle('hover:bg-[#F4F8FF]', !isActive);
                btn.classList.toggle('hover:text-[#0095FF]', !isActive);
            });

            document.querySelectorAll('.mob-link').forEach((btn) => {
                const isActive = btn.dataset.tab === activeTab;
                btn.classList.toggle('text-[#0095FF]', isActive);
                btn.classList.toggle('text-slate-400', !isActive);
            });

            document.querySelectorAll('[id^="tab-"]').forEach((sec) => sec.classList.add('hidden'));
            document.getElementById(`tab-${activeTab}`)?.classList.remove('hidden');
            if (activeTab === 'project-update') {
                requestAnimationFrame(() => initChecklistScrollSync());
            }
            if (activeTab === 'kpi' && typeof loadKpiDashboard === 'function') {
                if (kpiDataCache.loaded) renderKpiDashboard();
                else loadKpiDashboard();
            }
            onTabChange(activeTab);
        }

        function persistStaffNavigationState() {
            try {
                sessionStorage.setItem(TAB_STORAGE_KEY, activeTab);
                localStorage.setItem(TAB_STORAGE_KEY, activeTab);
                const curMode = typeof staffProjectViewMode !== 'undefined' ? staffProjectViewMode : initialProjViewMode;
                const curStu = typeof staffTimelineState !== 'undefined' ? (staffTimelineState.selectedStudentId || '') : initialTimelineStuId;
                sessionStorage.setItem(PROJ_VIEW_STORAGE_KEY, curMode);
                localStorage.setItem(PROJ_VIEW_STORAGE_KEY, curMode);
                sessionStorage.setItem(PROJ_STU_STORAGE_KEY, curStu);
                localStorage.setItem(PROJ_STU_STORAGE_KEY, curStu);
                let nextHash = `#${activeTab}`;
                if (activeTab === 'projects' && curMode === 'timeline') {
                    nextHash = curStu ? `#projects/timeline/${encodeURIComponent(curStu)}` : '#projects/timeline';
                }
                if (global.history?.replaceState && global.location?.hash !== nextHash) {
                    global.history.replaceState(null, '', nextHash);
                }
            } catch { /* ignore */ }
        }

        global.switchTab = function (tab) {
            if (tab !== 'materials' && currentPlayerMaterialId) {
                closeMaterialPlayer(false);
            }
            activeTab = tab;
            persistStaffNavigationState();
            paintTabs();
            if (global.innerWidth < 1024) global.toggleMobileSidebar(false);
            global.scrollTo({ top: 0, behavior: 'smooth' });
            triggerLiveDataSync(8000);
        };

        global.toggleMaterialForm = function (forceOpen) {
            const form = document.getElementById('addMaterialForm');
            const btn = document.getElementById('toggleMaterialFormBtn');
            if (!form) return;
            const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : form.classList.contains('hidden');
            form.classList.toggle('hidden', !shouldOpen);
            if (btn) btn.textContent = shouldOpen ? '✕ Tutup Form Materi' : '+ Tambah Materi';
            if (shouldOpen) setTimeout(() => document.getElementById('matTitle')?.focus(), 60);
        };

        global.toggleProjectTaskForm = function (forceOpen) {
            const form = document.getElementById('addProjectTaskForm');
            const btn = document.getElementById('toggleProjectFormBtn');
            if (!form) return;
            const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : form.classList.contains('hidden');
            form.classList.toggle('hidden', !shouldOpen);
            if (btn) btn.textContent = shouldOpen ? '✕ Tutup Form Tugas' : '+ Tambah Tugas Project';
            if (shouldOpen) setTimeout(() => document.getElementById('projTitle')?.focus(), 60);
        };

        global.handleHeroCta = function () {
            global.switchTab('materials');
            global.toggleMaterialForm(true);
        };

        global.openQuickAddProjectTask = function () {
            global.switchTab('projects');
            global.toggleProjectTaskForm(true);
        };

        global.handleMentorsAction = function () {
            global.switchTab(expectedRole === 'superadmin' ? 'plotting' : 'tasks');
        };

        global.toggleMissingStudentsBox = function () {
            document.getElementById('missingStudentsBox')?.classList.toggle('hidden');
        };

        let dashboardQueueTab = 'daily';
        let dashboardQueueTabManual = false;
        let dashboardDailyCache = { filledCount: 0, scopeTotal: 0, missingStudents: [], todayEntries: 0 };
        let dashboardProjectCache = { reviewItems: [], revisionCount: 0, overdueCount: 0, earlyWarningCount: 0 };
        let dashCalState = { year: new Date().getFullYear(), month: new Date().getMonth(), selectedDate: '' };

        global.shiftDashCalendarMonth = function (delta) {
            const dt = new Date(dashCalState.year, dashCalState.month + delta, 1);
            dashCalState.year = dt.getFullYear();
            dashCalState.month = dt.getMonth();
            renderDashboardCalendarWidget();
        };

        global.resetDashCalendarMonth = function () {
            const n = new Date();
            dashCalState.year = n.getFullYear();
            dashCalState.month = n.getMonth();
            dashCalState.selectedDate = '';
            renderDashboardCalendarWidget();
        };

        global.selectDashCalendarDate = function (ymd) {
            dashCalState.selectedDate = dashCalState.selectedDate === ymd ? '' : (ymd || '');
            renderDashboardCalendarWidget();
        };

        global.openFullProjectCalendar = function () {
            projectViewMode = 'tasks';
            global.switchTab('projects');
            renderProjectTrackerBody();
        };

        global.openDashCalendarTask = function (taskId) {
            global.switchTab('projects');
            if (typeof global.jumpToCalendarTask === 'function') global.jumpToCalendarTask(taskId);
        };

        function renderDashboardCalendarWidget() {
            const el = document.getElementById('dashCalendarCard');
            if (!el) return;
            const { allTasks = [], subMap = {}, studentList = [] } = projectDataCache;
            el.innerHTML = buildDashboardCalendarWidgetHtml(allTasks, dashCalState, {
                title: 'Kalender & Deadline Produksi',
                prevFn: 'shiftDashCalendarMonth(-1)',
                todayFn: 'resetDashCalendarMonth()',
                nextFn: 'shiftDashCalendarMonth(1)',
                selectDateFn: 'selectDashCalendarDate',
                fullCalFn: 'openFullProjectCalendar()',
                fullCalLabel: '📋 Kelola Tugas →',
                onTaskClickAttrFn: (t) => `onclick="openDashCalendarTask('${esc(t.id)}')"`,
                getTaskMetaFn: (t) => {
                    const elig = studentList.filter((s) => !t.sub_concentration || s.sub_concentration === t.sub_concentration);
                    const done = elig.filter((s) => subMap[`${t.id}__${s.id}`]?.status === 'selesai').length;
                    return {
                        badge: elig.length ? `${done}/${elig.length} ACC` : '',
                        allDone: elig.length > 0 && done === elig.length
                    };
                }
            });
        }

        global.setDashboardQueueTab = function (tab) {
            dashboardQueueTab = tab === 'review' ? 'review' : 'daily';
            dashboardQueueTabManual = true;
            renderDashboardActionQueue();
        };

        global.openDashboardDailyMissing = function () {
            global.switchTab('tasks');
            const box = document.getElementById('missingStudentsBox');
            if (box) box.classList.remove('hidden');
        };

        global.openDashboardDailyByStatus = function (statusVal) {
            global.switchTab('tasks');
            const sel = document.getElementById('filterTaskStatus');
            if (sel) sel.value = statusVal || '';
            loadDailyTaskFeed();
        };

        global.openProjectUpdateForSubconc = function (sc) {
            if (sc) projectChecklistState.subconc = sc;
            global.switchTab('project-update');
            renderProjectUpdateView();
        };

        function renderDashboardActionQueue() {
            const body = document.getElementById('dashActionQueueBody');
            if (!body) return;

            const q = (globalSearchTerm || '').trim().toLowerCase();

            // Bagian 1: Antrean Review & Revisi Project (Langsung Tampil Tanpa Klik Tab)
            const allReviews = dashboardProjectCache.reviewItems || [];
            const filteredReviews = !q ? allReviews : allReviews.filter((it) =>
                (it.student?.full_name || '').toLowerCase().includes(q) ||
                (it.student?.class_name || '').toLowerCase().includes(q) ||
                (it.task?.title || '').toLowerCase().includes(q)
            );
            const reviewSectionHtml = !allReviews.length
                ? `<div class="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span class="font-bold text-[#15803D]">✓ Tidak ada pengajuan review project yang menunggu</span>
                        <button type="button" onclick="switchTab('projects')" class="text-[11px] font-bold text-[#15803D] hover:underline shrink-0 cursor-pointer">Project Tracker →</button>
                   </div>`
                : `<div class="space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-extrabold text-[#1E293B]">📩 Antrean Review &amp; Revisi Project (${filteredReviews.length})</span>
                            ${filteredReviews.length > 4 ? `<button type="button" onclick="switchTab('projects')" class="text-[11px] font-bold text-[#0095FF] hover:underline cursor-pointer">Semua →</button>` : ''}
                        </div>
                        <div class="divide-y divide-[#F1F5F9] rounded-xl border border-[#EDF1F7] bg-[#FAFBFD]/60 px-3">
                            ${filteredReviews.slice(0, 4).map((it) => {
                                const isRev = it.status === 'revisi';
                                const badgeCls = isRev ? 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]' : 'bg-[#FFF6D6] text-[#B88600] border-[#FDE68A]';
                                const badgeLabel = isRev ? 'Revisi' : 'Review';
                                return `
                                    <div class="py-2.5 flex items-center justify-between gap-3">
                                        <div class="min-w-0 space-y-0.5">
                                            <div class="flex flex-wrap items-center gap-1.5">
                                                <span class="text-xs font-bold text-[#1E293B] truncate">${esc(it.student?.full_name || '-')}</span>
                                                <span class="text-[10px] font-mono text-slate-400">${esc(it.student?.class_name || '-')}</span>
                                                <span class="px-1.5 py-0.5 rounded-full border text-[9.5px] font-bold ${badgeCls}">${badgeLabel}</span>
                                            </div>
                                            <div class="text-[11px] text-slate-500 truncate">📋 ${esc(it.task?.title || 'Tugas Project')}</div>
                                        </div>
                                        <button type="button" onclick="switchTab('projects'); jumpToStudentProjectReview('${esc(it.task?.id || '')}', '${esc(it.student?.username || it.student?.full_name || '')}')"
                                            class="px-3 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-[11px] font-bold transition cursor-pointer shrink-0">
                                            Review →
                                        </button>
                                    </div>`;
                            }).join('')}
                        </div>
                   </div>`;

            // Bagian 2: Belum Daily Task Hari Ini (Langsung Tampil Tanpa Klik Tab)
            const allMissing = dashboardDailyCache.missingStudents || [];
            const filteredMissing = !q ? allMissing : allMissing.filter((s) =>
                (s.full_name || '').toLowerCase().includes(q) ||
                (s.class_name || '').toLowerCase().includes(q) ||
                (s.sub_concentration || '').toLowerCase().includes(q)
            );
            const maxDailyShow = filteredReviews.length > 0 ? 10 : 14;
            const dailySectionHtml = !allMissing.length
                ? `<div class="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-5 text-center space-y-1">
                        <div class="text-xl">🎉</div>
                        <div class="text-xs sm:text-sm font-extrabold text-[#15803D]">Semua siswa sudah mengisi Daily Task hari ini!</div>
                   </div>`
                : (!filteredMissing.length
                    ? `<div class="py-6 text-center text-xs text-slate-400">Tidak ada siswa belum Daily Task yang cocok dengan "${esc(q)}".</div>`
                    : `<div class="space-y-2.5">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-extrabold text-[#1E293B]">⏰ Belum Daily Task Hari Ini (${filteredMissing.length})</span>
                                ${filteredMissing.length > maxDailyShow ? `<button type="button" onclick="openDashboardDailyMissing()" class="text-[11px] font-bold text-[#0095FF] hover:underline cursor-pointer">Lihat semua (${filteredMissing.length}) →</button>` : ''}
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                ${filteredMissing.slice(0, maxDailyShow).map((s, idx) => {
                                    const avCls = AVATAR_PALETTE[idx % AVATAR_PALETTE.length];
                                    return `
                                        <div class="px-2.5 py-2 rounded-xl bg-[#FAFBFD] border border-[#EDF1F7] flex items-center gap-2.5 min-w-0">
                                            <div class="w-7 h-7 rounded-full ${avCls} font-bold text-[10.5px] flex items-center justify-center shrink-0 overflow-hidden">
                                                ${renderAvatarMarkup(s.avatar_url, s.full_name)}
                                            </div>
                                            <div class="min-w-0 flex-1">
                                                <div class="text-xs font-bold text-[#1E293B] truncate" title="${esc(s.full_name)}">${esc(s.full_name)}</div>
                                                <div class="text-[10.5px] text-slate-400 truncate">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Belum pilih subkon')}</div>
                                            </div>
                                        </div>`;
                                }).join('')}
                            </div>
                       </div>`);

            body.innerHTML = `${reviewSectionHtml}${dailySectionHtml}`;
        }

        function renderDashboardCommandCenter() {
            const todayEl = document.getElementById('dashTodayBadge');
            if (todayEl) {
                todayEl.textContent = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
            }

            const titleEl = document.getElementById('dashGreetingTitle');
            if (titleEl && currentUser?.full_name) {
                const firstName = String(currentUser.full_name).trim();
                titleEl.textContent = expectedRole === 'superadmin'
                    ? `Pusat Kendali Animasi • ${firstName}`
                    : `Selamat bekerja, ${firstName}`;
            }

            const pillsEl = document.getElementById('dashContextPills');
            if (pillsEl) {
                const pills = [];
                if (expectedRole === 'superadmin') {
                    const scopeBtns = [
                        { id: 'all', label: '🌐 Semua Siswa' },
                        { id: 'mentees', label: '👥 Bimbingan Saya' },
                        ...(myHomeroomClass ? [{ id: 'homeroom', label: `🏫 ${myHomeroomClass}` }] : [])
                    ];
                    pills.push(`<div class="inline-flex flex-wrap p-0.5 rounded-full bg-[#F3F6FB] border border-[#E2E8F0] gap-0.5">${scopeBtns.map((b) => `<button type="button" onclick="setStaffScopeMode('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition cursor-pointer ${staffScopeMode === b.id ? 'bg-[#0095FF] text-white shadow-2xs' : 'text-slate-500 hover:text-[#1E293B]'}">${esc(b.label)}</button>`).join('')}</div>`);
                } else {
                    if (myHomeroomClass) {
                        const scopeBtns = [
                            { id: 'mentees', label: '👥 Bimbingan Saya' },
                            { id: 'homeroom', label: `🏫 Wali Kelas ${myHomeroomClass}` }
                        ];
                        pills.push(`<div class="inline-flex flex-wrap p-0.5 rounded-full bg-[#F3F6FB] border border-[#E2E8F0] gap-0.5">${scopeBtns.map((b) => `<button type="button" onclick="setStaffScopeMode('${b.id}')" class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition cursor-pointer ${staffScopeMode === b.id ? 'bg-[#0095FF] text-white shadow-2xs' : 'text-slate-500 hover:text-[#1E293B]'}">${esc(b.label)}</button>`).join('')}</div>`);
                    }
                }
                if (myPjSubconcs.length) {
                    pills.push(`<span class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF6D6] text-[#9A6F00] text-[10.5px] font-extrabold">⭐ PJ ${esc(myPjSubconcs.join(', '))}</span>`);
                }
                pillsEl.innerHTML = pills.join('');
            }

            // 1. Daily Task Today KPI
            const { filledCount, scopeTotal, missingStudents } = dashboardDailyCache;
            const dailyPct = scopeTotal ? Math.round((filledCount / scopeTotal) * 100) : 0;
            const elFilled = document.getElementById('dashDailyFilledToday');
            if (elFilled) elFilled.textContent = filledCount;
            const elTotal = document.getElementById('dashDailyScopeTotal');
            if (elTotal) elTotal.textContent = scopeTotal;
            const elAvgBar = document.getElementById('metricAvgBar');
            if (elAvgBar) elAvgBar.style.width = `${Math.min(100, Math.max(0, dailyPct))}%`;
            const elMissingNote = document.getElementById('dashDailyMissingNote');
            if (elMissingNote) {
                elMissingNote.textContent = missingStudents.length === 0 && scopeTotal > 0
                    ? '✓ Semua siswa sudah setor'
                    : `${missingStudents.length} belum isi hari ini`;
                elMissingNote.className = missingStudents.length === 0 && scopeTotal > 0
                    ? 'font-semibold text-[#15803D] truncate'
                    : 'font-semibold text-amber-600 truncate';
            }
            const elTabMissing = document.getElementById('dashTabMissingCnt');
            if (elTabMissing) elTabMissing.textContent = missingStudents.length;

            // 2. Review & Revisi Project KPI
            const { reviewItems, revisionCount, overdueCount, earlyWarningCount } = dashboardProjectCache;
            const waitingOnly = reviewItems.filter((x) => x.status === 'menunggu_review').length;
            const elRevCount = document.getElementById('dashReviewQueueCount');
            if (elRevCount) elRevCount.textContent = waitingOnly;
            const elRevNote = document.getElementById('dashRevisionQueueNote');
            if (elRevNote) elRevNote.textContent = `${revisionCount} sedang revisi • ${overdueCount} lewat deadline`;
            const elTabReview = document.getElementById('dashTabReviewCnt');
            if (elTabReview) elTabReview.textContent = reviewItems.length;

            // Auto-pilih tab Review bila semua Daily Task sudah beres dan ada review masuk
            if (!dashboardQueueTabManual && missingStudents.length === 0 && reviewItems.length > 0) {
                dashboardQueueTab = 'review';
            }

            // Early Warning Banner on Dashboard
            const ewEl = document.getElementById('dashEarlyWarningSlot');
            if (ewEl) {
                if (earlyWarningCount > 0) {
                    ewEl.classList.remove('hidden');
                    ewEl.innerHTML = `
                        <div onclick="switchTab('projects'); openProjectKpiModal('early_warning')"
                            class="rounded-2xl bg-[#FFF0F4] hover:bg-[#FFE4EC] border border-[#FECDD6] border-l-4 border-l-[#E11D48] px-4 py-3.5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition">
                            <div class="flex items-center gap-3 min-w-0">
                                <span class="w-9 h-9 rounded-xl bg-[#E11D48] text-white text-base flex items-center justify-center shrink-0">🚨</span>
                                <div class="min-w-0">
                                    <div class="text-xs sm:text-sm font-extrabold text-[#9F1239]">Peringatan Dini: ${earlyWarningCount} siswa butuh pembinaan segera</div>
                                    <p class="text-[11px] text-[#BE123C]">Memiliki ≥ 2 poin masalah (keterlambatan atau revisi berulang) di Project Tracker.</p>
                                </div>
                            </div>
                            <span class="self-start sm:self-center px-3 py-1.5 rounded-xl bg-[#E11D48] text-white text-[11px] font-bold shrink-0">Cek Daftar →</span>
                        </div>`;
                } else {
                    ewEl.classList.add('hidden');
                    ewEl.innerHTML = '';
                }
            }

            // 3. Project Update Summary by Sub-Konsentrasi (akumulasi seluruh Tugas Project per siswa)
            const { allStudentsList = [], studentList = [], allTasks = [], checklistColsMap = {}, checklistRowMap = {} } = projectDataCache;
            const isAdminStaff = isAnyAdmin(currentUser);
            const puPool = (expectedRole === 'superadmin' || isAdminStaff)
                ? (staffScopeMode === 'all' ? allStudentsList : studentList)
                : studentList;

            let totalPctSum = 0;
            let totalStuWithSc = 0;
            let totalAllDone = 0;
            let totalHasWip = 0;
            let totalHasRev = 0;
            let pct2dSum = 0, cnt2d = 0, pct3dSum = 0, cnt3d = 0;

            const subconcCards = SUBCONCS.map((sc, idx) => {
                const scPool = (expectedRole === 'mentor' && myPjSubconcs.includes(sc))
                    ? allStudentsList.filter((s) => s.sub_concentration === sc)
                    : puPool.filter((s) => s.sub_concentration === sc);

                let sumPct = 0;
                let doneAll = 0;
                let wipCnt = 0;
                let revCnt = 0;
                scPool.forEach((s) => {
                    const rd = checklistRowMap[s.id] || { items: {}, by_task: {} };
                    const summary = getStudentProjectUpdateGroups(s, allTasks, checklistColsMap, rd);
                    sumPct += summary.overallPct;
                    if (summary.totalStages > 0 && summary.totalDone === summary.totalStages) doneAll++;
                    if (summary.totalWip > 0) wipCnt++;
                    if (summary.totalRevisi > 0) revCnt++;
                });
                const avg = scPool.length ? Math.round(sumPct / scPool.length) : 0;
                totalPctSum += sumPct;
                totalStuWithSc += scPool.length;
                totalAllDone += doneAll;
                totalHasWip += wipCnt;
                totalHasRev += revCnt;
                if (sc.startsWith('2D')) { pct2dSum += sumPct; cnt2d += scPool.length; }
                else if (sc.startsWith('3D')) { pct3dSum += sumPct; cnt3d += scPool.length; }

                const barColors = ['bg-[#0095FF]', 'bg-[#4CB6A7]', 'bg-[#6366F1]', 'bg-[#F59E0B]', 'bg-[#EC4899]'];
                const isPj = myPjSubconcs.includes(sc);
                return `
                    <button type="button" onclick="openProjectUpdateForSubconc('${esc(sc)}')"
                        class="w-full text-left rounded-xl p-3 bg-[#FAFBFD] hover:bg-[#F4F8FF] border border-[#EDF1F7] hover:border-[#BAE6FD] transition cursor-pointer space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="text-xs font-extrabold text-[#1E293B] truncate">${esc(sc)}</span>
                                ${isPj ? `<span class="px-1.5 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00] text-[9.5px] font-extrabold shrink-0">★ PJ</span>` : ''}
                            </div>
                            <span class="text-xs font-extrabold text-[#1E293B] shrink-0">${avg}%</span>
                        </div>
                        <div class="w-full h-1.5 bg-[#E2E8F0]/70 rounded-full overflow-hidden">
                            <div class="h-full ${barColors[idx % barColors.length]} rounded-full transition-all duration-500" style="width:${avg}%"></div>
                        </div>
                        <div class="flex items-center justify-between text-[10.5px] text-slate-500 gap-2">
                            <span>${scPool.length} siswa</span>
                            <div class="flex items-center gap-2 font-semibold">
                                <span class="text-[#15803D]">✓ ${doneAll}</span>
                                <span class="text-[#B45309]">⏳ ${wipCnt}</span>
                                <span class="${revCnt > 0 ? 'text-[#E11D48] font-bold' : 'text-slate-400'}">! ${revCnt}</span>
                            </div>
                        </div>
                    </button>`;
            }).join('');

            const overallPuAvg = totalStuWithSc ? Math.round(totalPctSum / totalStuWithSc) : 0;
            const elPuAvg = document.getElementById('dashProjectUpdateAvg');
            if (elPuAvg) elPuAvg.textContent = `${overallPuAvg}%`;
            const elPuBar = document.getElementById('dashProjectUpdateBar');
            if (elPuBar) elPuBar.style.width = `${overallPuAvg}%`;
            const elPuMeta = document.getElementById('dashProjectUpdateMeta');
            if (elPuMeta) elPuMeta.textContent = `${totalAllDone} semua Done • ${totalHasWip} WIP • ${totalHasRev} Revisi`;
            const elSubList = document.getElementById('dashSubconcUpdateList');
            if (elSubList) elSubList.innerHTML = subconcCards;

            const elSubFooter = document.getElementById('dashSubconcGroupFooter');
            if (elSubFooter) {
                const avg2d = cnt2d ? Math.round(pct2dSum / cnt2d) : 0;
                const avg3d = cnt3d ? Math.round(pct3dSum / cnt3d) : 0;
                elSubFooter.innerHTML = `
                    <span>Rata-rata Kelompok</span>
                    <div class="flex items-center gap-3 font-bold">
                        <span class="text-[#0082E6]">2D: ${avg2d}% (${cnt2d})</span>
                        <span class="text-[#1D5E55]">3D: ${avg3d}% (${cnt3d})</span>
                    </div>`;
            }

            // 4. Admin Data Health Radar (khusus admin.html)
            const healthListEl = document.getElementById('dashAdminHealthList');
            const healthBadgeEl = document.getElementById('dashAdminHealthBadge');
            if (healthListEl || healthBadgeEl) {
                const poolAll = allStudentsList.length ? allStudentsList : studentList;
                const noMentor = poolAll.filter((s) => !s.mentor_id).length;
                const noSubconc = poolAll.filter((s) => !s.sub_concentration).length;
                const noDrive = poolAll.filter((s) => !(s.project_drive_url || '').trim()).length;
                const noWa = poolAll.filter((s) => !normalizeWhatsapp(s.whatsapp_number)).length;
                const totalIssues = noMentor + noSubconc + noDrive;

                if (healthBadgeEl) {
                    const matTxt = document.getElementById('metricMaterials')?.textContent || '0';
                    const taskTxt = document.getElementById('metricTasks')?.textContent || '0';
                    healthBadgeEl.innerHTML = totalIssues === 0
                        ? `<span class="text-[#15803D]">✓ Profil lengkap</span> • <span id="metricMaterials">${esc(matTxt)}</span> materi • <span id="metricTasks">${esc(taskTxt)}</span> task`
                        : `<span class="text-amber-600">${noMentor} belum plot • ${noDrive} tanpa Drive</span><span id="metricMaterials" class="hidden">${esc(matTxt)}</span><span id="metricTasks" class="hidden">${esc(taskTxt)}</span>`;
                }
                if (healthListEl) {
                    const rows = [
                        { label: 'Belum di-plot Pembimbing', count: noMentor, tab: 'plotting', warn: 'rose' },
                        { label: 'Belum pilih Sub-Konsentrasi', count: noSubconc, tab: 'plotting', warn: 'amber' },
                        { label: 'Belum isi Link Google Drive', count: noDrive, tab: 'project-update', warn: 'amber' },
                        { label: 'Belum isi Nomor WhatsApp', count: noWa, tab: 'plotting', warn: 'slate' }
                    ];
                    healthListEl.innerHTML = rows.map((r) => {
                        const badge = r.count === 0
                            ? `<span class="px-2 py-0.5 rounded-full bg-[#E7F9EE] text-[#15803D] font-bold text-[10.5px]">✓ Lengkap</span>`
                            : (r.warn === 'rose'
                                ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF0F4] text-[#E11D48] font-extrabold text-[10.5px]">${r.count} siswa</span>`
                                : (r.warn === 'amber'
                                    ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF6D6] text-[#B45309] font-extrabold text-[10.5px]">${r.count} siswa</span>`
                                    : `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10.5px]">${r.count} siswa</span>`));
                        return `
                            <button type="button" onclick="switchTab('${r.tab}')"
                                class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAFBFD] hover:bg-[#F4F8FF] border border-[#EDF1F7] transition cursor-pointer text-left">
                                <span class="font-semibold text-slate-600 truncate">${r.label}</span>
                                ${badge}
                            </button>`;
                    }).join('');
                }
            }

            renderDashboardActionQueue();
            renderDashboardCalendarWidget();
        }

        global.handlePdfFilePick = function (inp) {
            const file = inp.files?.[0];
            if (!file) return;
            const titleInp = document.getElementById('matTitle');
            if (titleInp && !titleInp.value.trim()) titleInp.value = file.name.replace(/\.[^.]+$/, '');
            document.getElementById('matPdfFileLabel').textContent = `Dipilih: ${file.name} (siap unggah ke Drive)`;
        };

        global.handleVideoFilePick = function (inp) {
            const file = inp.files?.[0];
            if (!file) return;
            const titleInp = document.getElementById('matTitle');
            if (titleInp && !titleInp.value.trim()) titleInp.value = file.name.replace(/\.[^.]+$/, '');
            document.getElementById('matVideoFileLabel').textContent = `Dipilih: ${file.name} (siap unggah ke Drive)`;
        };

        global.handleGlobalSearch = function (val) {
            globalSearchTerm = (val || '').trim().toLowerCase();
            const dInp = document.getElementById('globalSearch');
            const mInp = document.getElementById('globalSearchMobile');
            if (dInp && dInp.value !== val) dInp.value = val;
            if (mInp && mInp.value !== val) mInp.value = val;

            if (activeTab === 'tasks') loadDailyTaskFeed();
            else if (activeTab === 'projects') loadProjectTracker();
            else if (activeTab === 'project-update') {
                projectChecklistState.search = val || '';
                renderProjectUpdateView();
            } else if (activeTab === 'kpi') {
                kpiFilterState.search = val || '';
                renderKpiDashboard();
            } else if (activeTab === 'materials') {
                if (currentPlayerMaterialId) closeMaterialPlayer(false);
                renderMaterialsView();
            } else if (activeTab === 'overview') {
                renderDashboardPopularMaterials(allMaterialsCache);
                renderDashboardActionQueue();
            } else {
                onSearchExtra(val, activeTab);
            }
        };

        function renderDashboardPopularMaterials(materials) {
            const wrap = document.getElementById('dashboardMaterialsList');
            if (!wrap) return;
            const filtered = sortMaterialsByPipeline(materials || []).filter((m) =>
                !globalSearchTerm ||
                (m.title || '').toLowerCase().includes(globalSearchTerm) ||
                (m.sub_concentration || '').toLowerCase().includes(globalSearchTerm) ||
                (m.pipeline_stage || '').toLowerCase().includes(globalSearchTerm)
            );
            const items = filtered.slice(0, 4);
            if (!items.length) {
                wrap.innerHTML = `<div class="bg-white rounded-xl p-6 text-center text-xs text-slate-400 border border-[#EDF1F7] shadow-card">Belum ada materi ajar tersedia.</div>`;
                return;
            }
            wrap.innerHTML = items.map((m, idx) => {
                const pal = COURSE_PALETTE[idx % COURSE_PALETTE.length];
                const letter = (m.sub_concentration || m.title || 'M').trim().charAt(0).toUpperCase();
                return `
                    <div onclick="openMaterialDetail('${m.id}')" class="bg-white rounded-xl p-3.5 border border-[#EDF1F7] shadow-card hover:shadow-cardHover transition flex items-center justify-between gap-3 cursor-pointer">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-11 h-11 rounded-xl ${pal.box} font-bold text-base flex items-center justify-center shrink-0">
                                ${esc(letter)}
                            </div>
                            <div class="min-w-0">
                                <div class="font-bold text-[13.5px] text-[#1E293B] truncate">${esc(m.title)}</div>
                                <div class="text-[11px] text-slate-400 truncate mt-0.5">
                                    ${esc(m.pipeline_stage)} • ${esc(TYPE_LABELS[m.resource_type] || m.sub_concentration || 'Umum')}
                                </div>
                            </div>
                        </div>
                        <span class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold ${pal.pill} transition">
                            Buka
                        </span>
                    </div>`;
            }).join('');
        }

        async function refreshMetrics() {
            let sq = supabase.from('profiles').select('id, sub_concentration, mentor_id').eq('role', 'student');
            if (expectedRole === 'mentor') sq = sq.eq('mentor_id', currentUser.id);

            const [
                { count: matCount, data: matRows },
                { data: students },
                { data: prog },
                { data: mentors }
            ] = await Promise.all([
                supabase.from('learning_materials').select('*', { count: 'exact' }).order('id', { ascending: false }),
                sq,
                supabase.from('student_progress').select('student_id, status, updated_at'),
                supabase.from('profiles').select('id, full_name, username, avatar_url, whatsapp_number').in('role', ['mentor', 'superadmin']).order('full_name')
            ]);

            allMaterialsCache = matRows || [];
            allMaterialsCache.forEach((m) => { if (m?.id) materialsById[m.id] = m; });

            const studentList = students || [];
            const studentIds = new Set(studentList.map((s) => s.id));
            const scopedProg = expectedRole === 'mentor'
                ? (prog || []).filter((r) => studentIds.has(r.student_id))
                : (prog || []);

            const todayCount = scopedProg.filter((r) => isTodayIso(r.updated_at)).length;
            const donePct = scopedProg.length
                ? Math.round((scopedProg.filter((r) => r.status === 'selesai').length / scopedProg.length) * 100)
                : 0;

            const elMat = document.getElementById('metricMaterials');
            if (elMat) elMat.textContent = matCount ?? 0;
            const elTasks = document.getElementById('metricTasks');
            if (elTasks) elTasks.textContent = scopedProg.length;
            const elStu = document.getElementById('metricStudents');
            if (elStu) elStu.textContent = studentList.length;
            const elMen = document.getElementById('metricMentors');
            if (elMen) elMen.textContent = mentors?.length ?? 0;
            const elAvg = document.getElementById('metricAvg');
            if (elAvg) elAvg.textContent = todayCount;
            const elBar = document.getElementById('metricAvgBar');
            if (elBar && !dashboardDailyCache.scopeTotal) elBar.style.width = `${Math.min(100, Math.max(0, donePct))}%`;

            const countByMentor = {};
            studentList.forEach((s) => {
                if (s.mentor_id) countByMentor[s.mentor_id] = (countByMentor[s.mentor_id] || 0) + 1;
            });

            renderDashboardPopularMaterials(allMaterialsCache);
            renderDashboardMentors(mentors || [], countByMentor);
            renderBottomAnalytics(studentList, scopedProg, allMaterialsCache);
            renderDashboardCommandCenter();
        }

        function renderMaterialsView() {
            const stage = document.getElementById('filterStage')?.value || '';
            const subconc = document.getElementById('filterMaterialSubconc')?.value || '';
            const list = document.getElementById('materialsList');
            const filtered = sortMaterialsByPipeline(allMaterialsCache).filter((m) => {
                if (stage && m.pipeline_stage !== stage) return false;
                if (subconc && m.sub_concentration !== subconc) return false;
                if (!globalSearchTerm) return true;
                return (m.title || '').toLowerCase().includes(globalSearchTerm) ||
                    (m.description || '').toLowerCase().includes(globalSearchTerm) ||
                    (m.sub_concentration || '').toLowerCase().includes(globalSearchTerm) ||
                    (m.pipeline_stage || '').toLowerCase().includes(globalSearchTerm);
            });

            if (!filtered.length) {
                list.innerHTML = `<div class="col-span-full bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-10 text-center text-sm text-slate-400">Belum ada materi ajar untuk filter yang dipilih.</div>`;
                return;
            }

            list.innerHTML = filtered.map((m, idx) => {
                const pal = COURSE_PALETTE[idx % COURSE_PALETTE.length];
                const descSnippet = m.description
                    ? `<p class="text-xs text-slate-500 line-clamp-2 leading-relaxed">${esc(m.description)}</p>`
                    : `<p class="text-xs text-slate-400 italic">Buka ruang materi untuk pratinjau lengkap.</p>`;
                return `
                    <article onclick="openMaterialDetail('${m.id}')"
                        class="group bg-white border border-[#EDF1F7] shadow-card hover:shadow-cardHover rounded-2xl overflow-hidden flex flex-col justify-between transition cursor-pointer">
                        <div>
                            ${renderMaterialCoverHtml(m, false)}
                            <div class="p-4 sm:p-5 space-y-2.5">
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <span class="font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F5F9] text-slate-600">${esc(m.sub_concentration || 'Umum')}</span>
                                    ${renderMediaBadges(m)}
                                </div>
                                <h3 class="font-extrabold text-sm sm:text-[15px] text-[#1E293B] leading-snug line-clamp-2 group-hover:text-[#0095FF] transition">${esc(m.title)}</h3>
                                ${descSnippet}
                            </div>
                        </div>
                        <div class="px-4 sm:px-5 py-3.5 border-t border-[#F1F5F9] bg-[#FAFBFD] flex items-center justify-between gap-2">
                            <span class="text-[11px] font-semibold text-slate-400">${esc(m.sub_concentration || 'Semua Konsentrasi')}</span>
                            <button type="button" onclick="event.stopPropagation(); openMaterialDetail('${m.id}')"
                                class="px-3.5 py-1.5 rounded-xl ${pal.pill} text-xs font-bold transition cursor-pointer">
                                Buka Materi →
                            </button>
                        </div>
                    </article>`;
            }).join('');
        }

        function renderPlayerCurriculumSidebar() {
            const listEl = document.getElementById('playerCurriculumList');
            document.getElementById('playerSidebarProgress').textContent = `${currentPlayerPlaylist.length} modul`;
            let lastStage = '';
            listEl.innerHTML = currentPlayerPlaylist.map((m, idx) => {
                const isActive = m.id === currentPlayerMaterialId;
                const { pdfUrl, videoUrl } = getMaterialMedia(m);
                const mediaIcons = `${videoUrl ? '▶' : ''}${videoUrl && pdfUrl ? ' ' : ''}${pdfUrl ? '📄' : ''}` || '🔗';
                const stageHeader = m.pipeline_stage !== lastStage
                    ? `<div class="px-4 py-2 bg-[#F7F9FC] text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-[#EDF1F7]">${esc(m.pipeline_stage)}</div>`
                    : '';
                lastStage = m.pipeline_stage;
                return `
                    ${stageHeader}
                    <button type="button" onclick="openMaterialDetail('${m.id}')"
                        class="w-full text-left px-4 py-3 flex items-start gap-3 transition cursor-pointer ${isActive
                            ? 'bg-[#EAF4FF] border-l-4 border-[#0095FF]'
                            : 'hover:bg-[#F7FAFF] border-l-4 border-transparent'}">
                        <span class="w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${isActive ? 'bg-[#0095FF] text-white' : 'bg-[#F1F5F9] text-slate-500'}">
                            ${idx + 1}
                        </span>
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-bold leading-snug ${isActive ? 'text-[#0082E6]' : 'text-[#1E293B]'} line-clamp-2">${esc(m.title)}</div>
                            <div class="text-[10.5px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                                <span>${mediaIcons}</span>
                                <span>•</span>
                                <span class="truncate">${esc(m.sub_concentration || 'Umum')}</span>
                            </div>
                        </div>
                    </button>`;
            }).join('');
        }

        global.openMaterialDetail = function (id) {
            const m = materialsById[id] || allMaterialsCache.find((x) => x.id === id);
            if (!m) { showToast('Materi tidak ditemukan.'); return; }
            if (activeTab !== 'materials') { activeTab = 'materials'; paintTabs(); }

            currentPlayerMaterialId = m.id;
            currentPlayerPlaylist = sortMaterialsByPipeline(allMaterialsCache);
            const currentIdx = currentPlayerPlaylist.findIndex((x) => x.id === m.id);

            document.getElementById('playerBreadcrumb').textContent =
                `${m.pipeline_stage} • Materi ${currentIdx + 1} dari ${currentPlayerPlaylist.length}`;
            const { pdfUrl, videoUrl, genericUrl } = getMaterialMedia(m);
            document.getElementById('playerBadges').innerHTML = `
                <span class="font-mono text-[10.5px] font-bold px-2.5 py-1 rounded-md bg-[#EAF4FF] text-[#0082E6]">${esc(m.pipeline_stage)}</span>
                <span class="font-mono text-[10.5px] font-semibold px-2.5 py-1 rounded-md bg-[#F1F5F9] text-slate-600">${esc(m.sub_concentration || 'Semua Sub-Konsentrasi')}</span>
                ${renderMediaBadges(m)}
            `;
            document.getElementById('playerTitle').textContent = m.title || 'Detail Materi';
            document.getElementById('playerDesc').textContent =
                (m.description && m.description.trim()) ? m.description.trim() : 'Belum ada penjelasan detail tambahan untuk materi ini.';

            const tabsEl = document.getElementById('playerMediaTabs');
            const videoPane = document.getElementById('playerVideoPane');
            const pdfPane = document.getElementById('playerPdfPane');
            const genericPane = document.getElementById('playerGenericPane');
            const videoEmbed = document.getElementById('playerVideoEmbed');
            const pdfEmbed = document.getElementById('playerPdfEmbed');

            tabsEl.classList.add('hidden');
            videoPane.classList.add('hidden');
            pdfPane.classList.add('hidden');
            genericPane.classList.add('hidden');
            videoEmbed.innerHTML = '';
            pdfEmbed.innerHTML = '';

            if (videoUrl) {
                document.getElementById('playerVideoOpenLink').href = videoUrl;
                const embedUrl = toEmbedVideoUrl(videoUrl);
                if (embedUrl) {
                    videoEmbed.innerHTML = `<iframe src="${esc(embedUrl)}" title="Video Pembelajaran" class="w-full h-full border-0" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>`;
                } else if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(videoUrl)) {
                    videoEmbed.innerHTML = `<video src="${esc(videoUrl)}" controls class="w-full h-full bg-black"></video>`;
                } else {
                    videoEmbed.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white/90 space-y-2"><div class="text-sm font-bold">Pratinjau langsung tidak didukung untuk tautan video ini</div><p class="text-xs text-slate-300">Klik tombol "Buka Video di Tab Baru" di bawah untuk menonton.</p></div>`;
                }
            }
            if (pdfUrl) {
                document.getElementById('playerPdfOpenLink').href = pdfUrl;
                pdfEmbed.innerHTML = `<iframe src="${esc(toEmbedPdfUrl(pdfUrl))}" title="Modul PDF" class="w-full h-full border-0 bg-white" loading="lazy"></iframe>`;
            }

            if (videoUrl && pdfUrl) {
                tabsEl.classList.remove('hidden');
                global.switchPlayerMediaTab('video');
            } else if (videoUrl) {
                videoPane.classList.remove('hidden');
            } else if (pdfUrl) {
                pdfPane.classList.remove('hidden');
            } else if (genericUrl) {
                document.getElementById('playerGenericOpenLink').href = genericUrl;
                genericPane.classList.remove('hidden');
            }

            document.getElementById('playerPrevBtn').disabled = currentIdx <= 0;
            document.getElementById('playerNextBtn').disabled = currentIdx < 0 || currentIdx >= currentPlayerPlaylist.length - 1;
            renderPlayerCurriculumSidebar();

            document.getElementById('materialsCatalogView').classList.add('hidden');
            document.getElementById('materialPlayerView').classList.remove('hidden');
            global.scrollTo({ top: 0, behavior: 'smooth' });
        };

        global.switchPlayerMediaTab = function (tab) {
            const showVideo = tab === 'video';
            document.getElementById('playerVideoPane').classList.toggle('hidden', !showVideo);
            document.getElementById('playerPdfPane').classList.toggle('hidden', showVideo);
            document.getElementById('playerTabVideoBtn').className = showVideo
                ? 'flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-[#F13B6E] text-white transition cursor-pointer'
                : 'flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-white border border-[#E2E8F0] text-slate-600 hover:bg-[#FFE7EE] hover:text-[#E62E63] transition cursor-pointer';
            document.getElementById('playerTabPdfBtn').className = !showVideo
                ? 'flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-[#F7C200] text-white transition cursor-pointer'
                : 'flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold bg-white border border-[#E2E8F0] text-slate-600 hover:bg-[#FFF6D6] hover:text-[#C99200] transition cursor-pointer';
        };

        function closeMaterialPlayer(shouldScroll = true) {
            document.getElementById('materialPlayerView')?.classList.add('hidden');
            document.getElementById('materialsCatalogView')?.classList.remove('hidden');
            const vEl = document.getElementById('playerVideoEmbed');
            const pEl = document.getElementById('playerPdfEmbed');
            if (vEl) vEl.innerHTML = '';
            if (pEl) pEl.innerHTML = '';
            currentPlayerMaterialId = null;
            if (shouldScroll) {
                renderMaterialsView();
                global.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }
        global.closeMaterialPlayer = closeMaterialPlayer;

        global.navigatePlayerMaterial = function (delta) {
            if (!currentPlayerMaterialId || !currentPlayerPlaylist.length) return;
            const idx = currentPlayerPlaylist.findIndex((m) => m.id === currentPlayerMaterialId);
            const nextIdx = idx + delta;
            if (nextIdx >= 0 && nextIdx < currentPlayerPlaylist.length) {
                global.openMaterialDetail(currentPlayerPlaylist[nextIdx].id);
            }
        };

        global.deleteCurrentMaterial = async function () {
            if (!currentPlayerMaterialId) return;
            const mat = materialsById[currentPlayerMaterialId] || allMaterialsCache.find((x) => x.id === currentPlayerMaterialId);
            const allUrls = [...new Set([mat?.pdf_url, mat?.video_url, mat?.resource_url].filter(Boolean))];
            const driveUrls = allUrls.filter((u) => /drive\.google\.com/i.test(u));

            const confirmMsg = driveUrls.length
                ? 'Hapus materi ini secara permanen beserta file terkait di Google Drive?'
                : 'Hapus materi ini secara permanen?';
            if (!confirm(confirmMsg)) return;

            const btn = document.getElementById('playerDeleteBtn');
            btn.disabled = true;

            let driveDeletedCount = 0;
            let driveWarning = '';

            if (driveUrls.length) {
                if (getGasUrl()) {
                    btn.textContent = 'Menghapus file Drive...';
                    try {
                        const driveRes = await postToGas({
                            action: 'delete_material_files',
                            fileUrls: driveUrls
                        });
                        if (driveRes?.ok) {
                            driveDeletedCount = Number(driveRes.deletedCount || 0);
                        } else {
                            driveWarning = driveRes?.error || 'Apps Script belum diperbarui.';
                        }
                    } catch (err) {
                        driveWarning = err.message;
                    }
                } else {
                    driveWarning = 'URL Apps Script belum diatur';
                }
            }

            btn.textContent = 'Menghapus materi...';
            const { error } = await supabase.from('learning_materials').delete().eq('id', currentPlayerMaterialId);
            btn.disabled = false;
            btn.textContent = 'Hapus Materi';

            if (error) { showToast(`Gagal menghapus materi: ${error.message}`); return; }
            delete materialsById[currentPlayerMaterialId];
            closeMaterialPlayer(false);

            if (driveDeletedCount > 0) {
                showToast(`Materi & ${driveDeletedCount} file Google Drive berhasil dihapus ✓`);
            } else if (driveWarning) {
                showToast(`Materi dihapus. Catatan Drive: ${driveWarning}`);
            } else {
                showToast('Materi berhasil dihapus.');
            }
            await Promise.all([loadMaterials(), refreshMetrics()]);
        };

        async function loadMaterials() {
            const { data, error } = await supabase.from('learning_materials').select('*').order('id', { ascending: false });
            if (error) { renderMaterialsView(); return; }
            allMaterialsCache = data || [];
            allMaterialsCache.forEach((m) => { if (m?.id) materialsById[m.id] = m; });
            renderMaterialsView();
            if (currentPlayerMaterialId) {
                if (materialsById[currentPlayerMaterialId]) {
                    currentPlayerPlaylist = sortMaterialsByPipeline(allMaterialsCache);
                    renderPlayerCurriculumSidebar();
                } else {
                    closeMaterialPlayer(false);
                }
            }
        }
        global.loadMaterials = loadMaterials;

        document.getElementById('addMaterialForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fb = document.getElementById('materialFeedback');
            const btn = document.getElementById('saveMaterialBtn');
            const title = document.getElementById('matTitle').value.trim();
            const stage = document.getElementById('matStage').value;
            const subconc = document.getElementById('matSubconc').value || null;
            const desc = document.getElementById('matDesc').value.trim();
            const pdfFile = document.getElementById('matPdfFile')?.files?.[0] || null;
            const videoFile = document.getElementById('matVideoFile')?.files?.[0] || null;
            let pdfUrl = document.getElementById('matPdfUrl').value.trim();
            let videoUrl = document.getElementById('matVideoUrl').value.trim();

            if (!title) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Judul materi wajib diisi.';
                return;
            }
            if ((pdfFile || videoFile) && !getGasUrl()) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Upload file otomatis ke Google Drive belum diaktifkan oleh Superadmin — silakan tempel link manual.';
                return;
            }

            btn.disabled = true;
            try {
                if (pdfFile) {
                    btn.textContent = 'Mengunggah PDF ke Drive...';
                    const base64Data = await readFileAsBase64(pdfFile);
                    const uploadRes = await postToGas({ action: 'upload_material', fileName: pdfFile.name, mimeType: pdfFile.type || 'application/pdf', stage, base64Data });
                    if (!uploadRes?.ok || !uploadRes.fileUrl) throw new Error(uploadRes?.error || 'Gagal mengunggah PDF.');
                    pdfUrl = uploadRes.fileUrl;
                    document.getElementById('matPdfUrl').value = pdfUrl;
                }
                if (videoFile) {
                    btn.textContent = 'Mengunggah Video ke Drive...';
                    const base64Data = await readFileAsBase64(videoFile);
                    const uploadRes = await postToGas({ action: 'upload_material', fileName: videoFile.name, mimeType: videoFile.type || 'video/mp4', stage, base64Data });
                    if (!uploadRes?.ok || !uploadRes.fileUrl) throw new Error(uploadRes?.error || 'Gagal mengunggah Video.');
                    videoUrl = uploadRes.fileUrl;
                    document.getElementById('matVideoUrl').value = videoUrl;
                }
            } catch (err) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = `Upload Drive gagal: ${err.message}`;
                btn.disabled = false;
                btn.textContent = '+ Simpan Materi';
                return;
            }

            if (!pdfUrl && !videoUrl) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Isi minimal salah satu: Modul PDF atau Video Pembelajaran (atau keduanya).';
                btn.disabled = false;
                btn.textContent = '+ Simpan Materi';
                return;
            }

            const resourceType = (pdfUrl && videoUrl) ? 'pdf_dan_video' : (pdfUrl ? 'modul_pdf' : 'video_youtube');
            btn.textContent = 'Menyimpan...';
            const { error } = await supabase.from('learning_materials').insert({
                title, pipeline_stage: stage, sub_concentration: subconc,
                description: desc || null, pdf_url: pdfUrl || null, video_url: videoUrl || null,
                resource_type: resourceType, resource_url: pdfUrl || videoUrl, created_by: currentUser.id
            });

            btn.disabled = false;
            btn.textContent = '+ Simpan Materi';
            if (!error) {
                e.target.reset();
                document.getElementById('matPdfFileLabel').textContent = 'Bisa isi PDF saja, Video saja, atau keduanya.';
                document.getElementById('matVideoFileLabel').textContent = 'Link YouTube & Google Drive Video otomatis tampil di player.';
                fb.className = 'text-xs font-semibold text-[#3FA496]';
                fb.textContent = (pdfFile || videoFile) ? 'Terunggah ke Drive & tersimpan ✓' : 'Materi tersimpan ✓';
                showToast('Materi baru berhasil ditambahkan!');
                setTimeout(() => { fb.textContent = ''; }, 2400);
                global.toggleMaterialForm(false);
                loadMaterials();
                refreshMetrics();
            } else {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = error.message;
            }
        });

        async function loadDailyTaskFeed() {
            const container = document.getElementById('taskProgressContainer');
            let sq = supabase
                .from('profiles')
                .select('id, full_name, username, class_name, sub_concentration, mentor_id, avatar_url, whatsapp_number, project_drive_url')
                .eq('role', 'student')
                .order('class_name')
                .order('full_name');
            if (expectedRole === 'mentor') {
                if (staffScopeMode === 'homeroom' && myHomeroomClass) sq = sq.eq('class_name', myHomeroomClass);
                else sq = sq.eq('mentor_id', currentUser.id);
            } else if (expectedRole === 'superadmin') {
                if (staffScopeMode === 'mentees') sq = sq.eq('mentor_id', currentUser.id);
                else if (staffScopeMode === 'homeroom' && myHomeroomClass) sq = sq.eq('class_name', myHomeroomClass);
            }

            const [{ data: students }, { data: progressRows }, { data: tasks }] = await Promise.all([
                sq,
                supabase.from('student_progress').select('*').order('updated_at', { ascending: false }),
                supabase.from('daily_tasks').select('*')
            ]);

            const studentList = students || [];
            scopedStudentsCache = studentList;
            populateResetStudentSelect(studentList);
            const studentMap = Object.fromEntries(studentList.map((s) => [s.id, s]));
            const taskMap = Object.fromEntries((tasks || []).map((t) => [t.id, t]));
            let scopedRows = (progressRows || []).filter((r) => Boolean(studentMap[r.student_id]));

            const filledTodayIds = new Set(scopedRows.filter((r) => isTodayIso(r.updated_at)).map((r) => r.student_id));
            const missingStudents = studentList.filter((s) => !filledTodayIds.has(s.id));
            dashboardDailyCache = {
                filledCount: filledTodayIds.size,
                scopeTotal: studentList.length,
                missingStudents,
                todayEntries: scopedRows.filter((r) => isTodayIso(r.updated_at)).length
            };
            renderDashboardCommandCenter();
            document.getElementById('staffComplianceSummary').textContent =
                `${filledTodayIds.size} dari ${studentList.length} siswa sudah mengisi Daily Task hari ini.`;
            document.getElementById('missingCountBadge').textContent = missingStudents.length;
            document.getElementById('missingStudentsList').innerHTML = missingStudents.length
                ? missingStudents.map((s) => `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF6D6] text-[#9A7000] font-semibold">${esc(s.full_name)} <span class="font-mono text-[10px] opacity-75">(${esc(s.class_name || '-')})</span></span>`).join('')
                : `<span class="text-[#3FA496] font-semibold">Semua siswa sudah mengisi Daily Task hari ini!</span>`;

            const period = document.getElementById('filterTaskPeriod')?.value || 'all';
            const statusF = document.getElementById('filterTaskStatus')?.value || '';
            const classF = document.getElementById('filterTaskClass')?.value || '';
            if (period === 'today') scopedRows = scopedRows.filter((r) => isTodayIso(r.updated_at));
            if (statusF) scopedRows = scopedRows.filter((r) => r.status === statusF);
            if (classF) scopedRows = scopedRows.filter((r) => (studentMap[r.student_id]?.class_name || '') === classF);

            if (globalSearchTerm) {
                scopedRows = scopedRows.filter((r) => {
                    const s = studentMap[r.student_id] || {};
                    const t = taskMap[r.task_id] || {};
                    return (s.full_name || '').toLowerCase().includes(globalSearchTerm) ||
                        (s.username || '').toLowerCase().includes(globalSearchTerm) ||
                        (t.title || '').toLowerCase().includes(globalSearchTerm) ||
                        (r.student_notes || '').toLowerCase().includes(globalSearchTerm);
                });
            }

            document.getElementById('dailyTaskFeedCount').textContent = `${scopedRows.length} entri`;
            if (!scopedRows.length) {
                container.innerHTML = `<div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-10 text-center text-sm text-slate-400">Belum ada laporan Daily Task untuk filter yang dipilih.</div>`;
                return;
            }

            container.innerHTML = scopedRows.map((p, idx) => {
                const s = studentMap[p.student_id] || {};
                const t = taskMap[p.task_id] || { title: 'Daily Task' };
                const stVal = p.status || 'belum_mulai';
                const stObj = STATUS_OPTIONS.find((x) => x.value === stVal) || STATUS_OPTIONS[0];
                const avClass = AVATAR_PALETTE[idx % AVATAR_PALETTE.length];
                const todayTag = isTodayIso(p.updated_at) ? `<span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E3F6F3] text-[#2F8F81]">Hari Ini</span>` : '';
                return `
                    <div data-student-id="${p.student_id}" class="bg-white border border-[#EDF1F7] shadow-card rounded-2xl p-4 sm:p-5 space-y-4">
                        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 pb-3.5 border-b border-[#F1F5F9]">
                            <div class="flex items-start gap-3 min-w-0">
                                <div class="w-10 h-10 rounded-full ${avClass} font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 overflow-hidden">
                                    ${renderAvatarMarkup(s.avatar_url, s.full_name)}
                                </div>
                                <div class="min-w-0 space-y-1">
                                    <div class="flex flex-wrap items-center gap-2">
                                        <h3 class="font-bold text-sm sm:text-[15px] text-[#1E293B] leading-snug">${esc(t.title)}</h3>
                                        ${todayTag}
                                    </div>
                                    <div class="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span class="font-semibold text-slate-600">${esc(s.full_name || '-')}</span>
                                        <span class="font-mono">@${esc(s.username || '-')}</span>
                                        <span>• ${esc(s.class_name || '-')}</span>
                                        <span>• ${esc(s.sub_concentration || 'Umum')}</span>
                                        <span>• ${formatDateTime(p.updated_at)}</span>
                                        ${renderWhatsappLink(s.whatsapp_number, false)}
                                    </div>
                                </div>
                            </div>
                            <div class="flex items-center gap-2 self-start shrink-0">
                                <span class="text-xs font-semibold px-3 py-1 rounded-full border ${stObj.badge}">${stObj.label}</span>
                            </div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            <div class="md:col-span-4">
                                <label class="block text-[11px] font-semibold text-slate-500 mb-1">Status</label>
                                <select class="prog-status w-full px-3 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-sm sm:text-xs font-semibold focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                    ${STATUS_OPTIONS.map((o) => `<option value="${o.value}" ${stVal === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                                </select>
                            </div>
                            <div class="md:col-span-5">
                                <label class="block text-[11px] font-semibold text-slate-500 mb-1">Tautan Portofolio / Preview</label>
                                <div class="flex items-center gap-2">
                                    <input type="url" value="${esc(p.submission_url || '')}" placeholder="https://... (opsional)" class="prog-url flex-1 px-3 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-base sm:text-xs font-mono focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                                    ${p.submission_url ? `<a href="${esc(p.submission_url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-[#0095FF] hover:underline shrink-0">Buka ↗</a>` : ''}
                                </div>
                            </div>
                            <div class="md:col-span-3 flex items-center gap-2">
                                <button onclick="saveProgressRow('${p.task_id}', '${p.student_id}', this)" class="flex-1 py-2.5 px-3 bg-[#0095FF] hover:bg-[#0082E6] text-white text-sm sm:text-xs font-semibold rounded-xl shadow-blueGlow transition cursor-pointer">Simpan</button>
                                <button type="button" onclick="deleteDailyTaskEntry('${p.task_id}', '${p.student_id}', this)" title="Hapus / batalkan Daily Task ini"
                                    class="py-2.5 px-3 bg-[#FFF1F5] hover:bg-[#F13B6E] text-[#F13B6E] hover:text-white text-sm sm:text-xs font-bold rounded-xl transition cursor-pointer shrink-0">
                                    Hapus
                                </button>
                            </div>
                            <div class="md:col-span-6">
                                <label class="block text-[11px] font-semibold text-slate-500 mb-1">Catatan Siswa</label>
                                <input type="text" value="${esc(p.student_notes || '')}" placeholder="Catatan siswa..." class="prog-notes w-full px-3 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-base sm:text-xs focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            </div>
                            <div class="md:col-span-6">
                                <label class="block text-[11px] font-semibold text-slate-500 mb-1">Feedback Pembimbing</label>
                                <input type="text" value="${esc(p.mentor_feedback || '')}" placeholder="Tuliskan arahan atau revisi..." class="prog-fb w-full px-3 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-base sm:text-xs focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            </div>
                            ${(stVal === 'selesai' && p.proof_image) ? `
                            <div class="md:col-span-12 pt-1 flex items-center gap-3 bg-[#F7FAFF] border border-[#DCEBFF] rounded-xl p-2.5">
                                <img src="${esc(p.proof_image)}" alt="Bukti Daily Task" onclick="openProofLightbox(this.src, '${esc(t.title)} — ${esc(s.full_name || '')}')"
                                    class="w-16 h-12 rounded-lg object-cover border border-[#CBD5E1] cursor-pointer hover:opacity-90 shrink-0" />
                                <div class="min-w-0">
                                    <div class="text-xs font-bold text-[#0082E6]">Bukti Penyelesaian Terlampir ✓</div>
                                    <button type="button" onclick="openProofLightbox(this.closest('div').previousElementSibling.src, '${esc(t.title)} — ${esc(s.full_name || '')}')"
                                        class="text-[11px] font-semibold text-slate-500 hover:text-[#0095FF] underline cursor-pointer">Klik untuk perbesar gambar</button>
                                </div>
                            </div>` : ''}
                        </div>
                    </div>`;
            }).join('');
        }
        global.loadDailyTaskFeed = loadDailyTaskFeed;

        global.saveProgressRow = async function (taskId, studentId, btn) {
            const card = btn.closest('[data-student-id]');
            const stVal = card.querySelector('.prog-status').value;
            const { error } = await supabase.from('student_progress').upsert({
                task_id: taskId,
                student_id: studentId,
                status: stVal,
                progress_percent: stVal === 'selesai' ? 100 : 0,
                submission_url: card.querySelector('.prog-url').value.trim() || null,
                student_notes: card.querySelector('.prog-notes').value.trim() || null,
                mentor_feedback: card.querySelector('.prog-fb').value.trim() || null,
                reviewed_by: currentUser.id,
                updated_at: new Date().toISOString()
            }, { onConflict: 'task_id,student_id' });

            const prevText = btn.textContent;
            btn.textContent = error ? 'Gagal' : 'Tersimpan ✓';
            refreshMetrics();
            loadDailyTaskFeed();
            setTimeout(() => { btn.textContent = prevText; }, 1400);
        };

        global.deleteDailyTaskEntry = async function (taskId, studentId, btn) {
            if (!confirm('Hapus / batalkan entri Daily Task siswa ini secara permanen?')) return;
            if (btn) { btn.disabled = true; btn.textContent = '...'; }

            const { error } = await supabase
                .from('student_progress')
                .delete()
                .eq('task_id', taskId)
                .eq('student_id', studentId);

            if (error) {
                if (btn) { btn.disabled = false; btn.textContent = 'Hapus'; }
                showToast(`Gagal menghapus Daily Task: ${error.message}`);
                return;
            }

            // Hapus daily_tasks yang dibuat siswa bila sudah tidak punya progres lain
            const { count } = await supabase
                .from('student_progress')
                .select('id', { count: 'exact', head: true })
                .eq('task_id', taskId);
            if ((count || 0) === 0) {
                await supabase.from('daily_tasks').delete().eq('id', taskId).eq('created_by', studentId);
            }

            showToast('Entri Daily Task siswa berhasil dihapus ✓');
            await Promise.all([loadDailyTaskFeed(), refreshMetrics()]);
        };

        // ==================== HAPUS / BATALKAN SEMUA INPUT SISWA (BULK RESET) ====================
        let scopedStudentsCache = [];

        function populateResetStudentSelect(studentList) {
            const sel = document.getElementById('resetTargetStudentSelect');
            if (!sel) return;
            const prev = sel.value;
            const scopeLabel = expectedRole === 'mentor'
                ? `Semua Siswa Bimbingan (${studentList.length} siswa)`
                : `Semua Siswa (${studentList.length} siswa)`;
            sel.innerHTML = `<option value="ALL">${scopeLabel}</option>` +
                studentList.map((s) => `<option value="${s.id}">${esc(s.full_name)} (@${esc(s.username)}) — ${esc(s.class_name || '-')}</option>`).join('');
            if (prev && (prev === 'ALL' || studentList.some((s) => s.id === prev))) sel.value = prev;
        }

        global.toggleResetInputsBox = function () {
            if (!isAnyAdmin(currentUser)) {
                showToast('Fitur reset input siswa hanya dapat diakses oleh Admin / Superadmin.');
                return;
            }
            document.getElementById('resetInputsBox')?.classList.toggle('hidden');
        };

        global.executeResetStudentInputs = async function () {
            if (!isAnyAdmin(currentUser)) {
                showToast('Fitur reset input siswa hanya dapat diakses oleh Admin / Superadmin.');
                return;
            }
            const sel = document.getElementById('resetTargetStudentSelect');
            const fb = document.getElementById('resetInputsFeedback');
            const btn = document.getElementById('executeResetInputsBtn');
            const delDaily = document.getElementById('resetOptDaily')?.checked;
            const delProject = document.getElementById('resetOptProject')?.checked;
            const delMaterial = document.getElementById('resetOptMaterial')?.checked;

            if (!delDaily && !delProject && !delMaterial) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Centang minimal satu jenis input siswa yang ingin dihapus.';
                return;
            }

            const targetVal = sel?.value || 'ALL';
            const targetIds = targetVal === 'ALL'
                ? scopedStudentsCache.map((s) => s.id)
                : [targetVal];

            if (!targetIds.length) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Tidak ada siswa dalam cakupan untuk dibersihkan.';
                return;
            }

            const targetLabel = targetVal === 'ALL'
                ? `SEMUA SISWA (${targetIds.length} siswa)`
                : (scopedStudentsCache.find((s) => s.id === targetVal)?.full_name || 'siswa terpilih');
            const chosenTypes = [
                delDaily ? 'Daily Task & Bukti Harian' : '',
                delProject ? 'Pengumpulan & Bukti Project Tracker' : '',
                delMaterial ? 'Tanda Selesai Materi Ajar' : ''
            ].filter(Boolean).join(', ');

            if (!confirm(`PERINGATAN!\n\nHapus / batalkan:\n• ${chosenTypes}\n\nUntuk: ${targetLabel}\n\nData yang dihapus tidak bisa dikembalikan. Lanjutkan?`)) {
                return;
            }

            btn.disabled = true;
            btn.textContent = 'Menghapus data...';
            fb.className = 'text-xs font-semibold text-[#0095FF]';
            fb.textContent = 'Membersihkan input siswa di database...';

            const errors = [];
            if (delDaily) {
                const { error: e1 } = await supabase.from('student_progress').delete().in('student_id', targetIds);
                if (e1) errors.push(`Daily Task progress: ${e1.message}`);
                const { error: e2 } = await supabase.from('daily_tasks').delete().in('created_by', targetIds);
                if (e2) errors.push(`Daily Tasks: ${e2.message}`);
            }
            if (delProject) {
                const { error: e3 } = await supabase.from('project_submissions').delete().in('student_id', targetIds);
                if (e3) errors.push(`Project submissions: ${e3.message}`);
                await Promise.all(
                    targetIds.flatMap((sid) => [
                        supabase.from('app_settings').delete().like('key', `${PROJECT_WEEKLY_PREFIX}%::${sid}`),
                        supabase.from('app_settings').delete().eq('key', `${PROJECT_FB_LOG_PREFIX}${sid}`)
                    ])
                );
            }
            if (delMaterial) {
                const { error: e4 } = await supabase.from('student_material_progress').delete().in('student_id', targetIds);
                if (e4) errors.push(`Progres materi: ${e4.message}`);
            }

            btn.disabled = false;
            btn.textContent = 'Hapus / Batalkan Input Terpilih';

            if (errors.length) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = `Sebagian gagal: ${errors.join(' | ')}`;
            } else {
                fb.className = 'text-xs font-semibold text-[#3FA496]';
                fb.textContent = `Input terpilih untuk ${targetLabel} berhasil dihapus & direset ✓`;
                showToast(`Input siswa (${targetLabel}) berhasil dibersihkan ✓`);
            }

            await Promise.all([refreshMetrics(), loadDailyTaskFeed(), loadProjectTracker()]);
        };

        // ==================== STAFF PROJECT TRACKER (RINGKAS, CHECKLIST PJ SUBKON, MATRIX, UPDATE MINGGUAN & ARSIP) ====================
        let expandedProjectIds = new Set();
        let projectViewMode = 'tasks'; // 'tasks' | 'checklist' | 'weekly' | 'matrix'
        let projectDataCache = { allTasks: [], subMap: {}, studentList: [], allStudentsList: [], weeklyUpdates: [], mentorsList: [], fbLogMap: {}, archives: [], homeroomMap: {}, pjMap: {}, checklistColsMap: {}, checklistRowMap: {} };
        let projectReviewState = { status: 'active', className: '', search: '', page: 1 };
        let projectMatrixState = { className: '', search: '', onlyIssues: false, page: 1 };
        let projectWeeklyState = { weekKey: getWeekKey(), status: 'all', className: '', taskId: '', mentorId: '', search: '', page: 1 };
        let projectChecklistState = { subconc: null, taskId: null, className: '', statusFilter: 'all', search: '', compactCols: true, openMobileStudentId: null, mobileViewMode: 'cards', mobileColsOpen: false };
        let projectChecklistScrollPos = { left: 0, top: 0 };
        let projectClassesState = { search: '', mentorId: '', openClasses: new Set() };
        let projectCalendarState = { year: new Date().getFullYear(), month: new Date().getMonth() };
        let myHomeroomClass = '';
        let myPjSubconcs = [];
        let staffScopeMode = expectedRole === 'superadmin' ? 'all' : 'mentees'; // 'all' | 'mentees' | 'homeroom'

        global.setStaffScopeMode = function (mode) {
            if (mode === 'homeroom' && myHomeroomClass) staffScopeMode = 'homeroom';
            else if (mode === 'mentees') staffScopeMode = 'mentees';
            else if (mode === 'all' && expectedRole === 'superadmin') staffScopeMode = 'all';
            else staffScopeMode = expectedRole === 'superadmin' ? 'all' : 'mentees';
            loadProjectTracker();
            loadDailyTaskFeed();
        };

        function renderProjectTrackerBody() {
            const container = document.getElementById('projectTasksContainer');
            if (!container) return;

            const { allTasks, subMap, studentList, mentorsList = [] } = projectDataCache;
            const stageF = document.getElementById('filterProjectStage')?.value || '';
            const subF = document.getElementById('filterProjectSubconc')?.value || '';
            const filteredTasks = allTasks.filter((t) => {
                if (stageF && t.pipeline_stage !== stageF) return false;
                if (subF && t.sub_concentration !== subF) return false;
                if (!globalSearchTerm) return true;
                return (t.title || '').toLowerCase().includes(globalSearchTerm) ||
                    (t.description || '').toLowerCase().includes(globalSearchTerm) ||
                    (t.pipeline_stage || '').toLowerCase().includes(globalSearchTerm);
            });

            const classes = [...new Set(studentList.map((s) => s.class_name).filter(Boolean))].sort();
            const modeSwitcherHtml = '';
            if (projectViewMode !== 'tasks') projectViewMode = 'tasks';

            // ==================== MODE 5: REKAP AKORDION PER KELAS + FLOWCHART + CETAK PDF RAPOR ====================
            if (projectViewMode === 'classes') {
                const mentorMap = Object.fromEntries(mentorsList.map((m) => [m.id, m]));
                const cSearch = (projectClassesState.search || '').trim().toLowerCase();
                const cMentor = projectClassesState.mentorId || '';

                const scopedForClasses = studentList.filter((s) => {
                    if (subF && s.sub_concentration !== subF) return false;
                    if (expectedRole === 'superadmin' && cMentor && s.mentor_id !== cMentor) return false;
                    if (!cSearch) return true;
                    return (s.full_name || '').toLowerCase().includes(cSearch) ||
                        (s.username || '').toLowerCase().includes(cSearch) ||
                        (s.class_name || '').toLowerCase().includes(cSearch) ||
                        (s.sub_concentration || '').toLowerCase().includes(cSearch);
                });

                const grouped = {};
                scopedForClasses.forEach((s) => {
                    const clsName = s.class_name || 'Tanpa Kelas';
                    if (!grouped[clsName]) grouped[clsName] = [];
                    grouped[clsName].push(s);
                });
                const sortedClassNames = Object.keys(grouped).sort();
                if (!projectClassesState.openClasses.size && sortedClassNames.length) {
                    projectClassesState.openClasses.add(sortedClassNames[0]);
                }

                container.innerHTML = `
                    ${modeSwitcherHtml}
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-4 sm:p-5 space-y-4">
                        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div>
                                <h3 class="text-base font-extrabold text-[#1E293B]">🏫 Rekap Akordion Per Kelas &amp; Cetak PDF Rapor</h3>
                                <p class="text-xs text-slate-500 mt-0.5">Klik nama kelas untuk membuka daftar siswa, melihat <strong>Timeline Flowchart</strong>, atau <strong>Cetak PDF Rapor</strong> siap tanda tangan orang tua &amp; guru.</p>
                            </div>
                            <div class="flex flex-wrap items-center gap-2 shrink-0">
                                ${expectedRole === 'superadmin' ? `
                                <select onchange="setProjectClassesMentor(this.value)" class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                    <option value="">Semua Pembimbing</option>
                                    ${mentorsList.map((m) => `<option value="${esc(m.id)}" ${cMentor === m.id ? 'selected' : ''}>${esc(m.full_name)}</option>`).join('')}
                                </select>` : ''}
                                <input id="projClassesSearchInp" type="text" value="${esc(projectClassesState.search)}" oninput="setProjectClassesSearch(this.value)"
                                    placeholder="Cari siswa / kelas / subkon..."
                                    class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs w-52 focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                                <button type="button" onclick="printAllStudentsReportPdf('')"
                                    class="px-3.5 py-2 rounded-xl bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-xs font-bold transition cursor-pointer">
                                    🖨️ Cetak PDF Semua (${scopedForClasses.length})
                                </button>
                            </div>
                        </div>

                        <div class="space-y-3">
                            ${sortedClassNames.length ? sortedClassNames.map((clsName) => {
                                const list = grouped[clsName];
                                const isOpen = projectClassesState.openClasses.has(clsName);
                                let sumPct = 0;
                                let clsGold = 0;
                                let clsIssues = 0;
                                const enriched = list.map((s) => {
                                    const st = computeStudentIssueStats(s, allTasks, subMap);
                                    const pct = st.eligibleCount ? Math.round((st.accCount / st.eligibleCount) * 100) : 0;
                                    const waitCnt = allTasks.filter((t) => (!t.sub_concentration || s.sub_concentration === t.sub_concentration) && subMap[`${t.id}__${s.id}`]?.status === 'menunggu_review').length;
                                    const revCnt = allTasks.filter((t) => (!t.sub_concentration || s.sub_concentration === t.sub_concentration) && subMap[`${t.id}__${s.id}`]?.status === 'revisi').length;
                                    sumPct += pct;
                                    clsGold += st.goldCount;
                                    clsIssues += st.totalIssues;
                                    return { s, st, pct, waitCnt, revCnt };
                                });
                                const avgClsPct = list.length ? Math.round(sumPct / list.length) : 0;
                                const avgBarColor = avgClsPct === 100 ? 'bg-[#4CAF50]' : (avgClsPct >= 50 ? 'bg-[#38BDF8]' : 'bg-[#F87171]');

                                return `
                                    <div class="rounded-2xl border border-[#DCE5F2] overflow-hidden shadow-xs">
                                        <div class="bg-[#1E293B] hover:bg-[#29374E] text-white px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition"
                                            onclick="toggleClassAccordion('${encodeURIComponent(clsName)}')">
                                            <div class="flex flex-wrap items-center gap-2.5">
                                                <span class="text-sm sm:text-base font-extrabold tracking-wide">🏫 ${esc(clsName)}</span>
                                                <span class="px-2 py-0.5 rounded-full bg-white/15 text-[10.5px] font-bold num-tabular">${list.length} Siswa</span>
                                                ${clsGold > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#F7C200]/25 text-[#FFF6D6] text-[10.5px] font-bold">🌟 ${clsGold}</span>` : ''}
                                                ${clsIssues > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#F13B6E]/30 text-[#FFE4EC] text-[10.5px] font-bold">⚠️ ${clsIssues}</span>` : ''}
                                                <span class="text-xs text-slate-300 transition-transform ${isOpen ? 'rotate-180' : ''}">▼</span>
                                            </div>
                                            <div class="flex items-center gap-3 w-full sm:w-auto">
                                                <div class="flex items-center gap-2 flex-1 sm:flex-none num-tabular">
                                                    <span class="text-[11px] text-slate-300 whitespace-nowrap">Ketuntasan:</span>
                                                    <div class="w-full sm:w-32 h-2.5 rounded-full bg-white/20 overflow-hidden">
                                                        <div class="${avgBarColor} h-full rounded-full transition-all duration-500" style="width:${avgClsPct}%"></div>
                                                    </div>
                                                    <span class="text-xs font-extrabold w-9 text-right">${avgClsPct}%</span>
                                                </div>
                                                <button type="button" onclick="event.stopPropagation(); printAllStudentsReportPdf('${encodeURIComponent(clsName)}')"
                                                    class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white text-white hover:text-[#1E293B] text-[11px] font-bold transition cursor-pointer shrink-0">
                                                    🖨️ PDF Kelas
                                                </button>
                                            </div>
                                        </div>

                                        <div class="${isOpen ? '' : 'hidden'} bg-white divide-y divide-[#F1F5F9]">
                                            ${enriched.map(({ s, st, pct, waitCnt, revCnt }) => {
                                                const mObj = s.mentor_id ? mentorMap[s.mentor_id] : null;
                                                const logsCnt = (projectDataCache.fbLogMap?.[s.id] || []).length;
                                                const barCls = pct === 100 ? 'bg-[#4CAF50]' : (pct >= 50 ? 'bg-[#0095FF]' : 'bg-[#F13B6E]');
                                                return `
                                                    <div class="p-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F8FBFF] transition">
                                                        <div class="flex items-start gap-3 min-w-0 flex-1">
                                                            <div class="w-9 h-9 rounded-full bg-[#EAF4FF] text-[#0095FF] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden mt-0.5">
                                                                ${renderAvatarMarkup(s.avatar_url, s.full_name)}
                                                            </div>
                                                            <div class="min-w-0 space-y-1 flex-1">
                                                                <div class="flex flex-wrap items-center gap-1.5">
                                                                    <span class="font-extrabold text-xs sm:text-sm text-[#1E293B]">${esc(s.full_name)}</span>
                                                                    <span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6]">${esc(s.sub_concentration || 'Belum ada subkon')}</span>
                                                                    ${st.goldCount > 0 ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00]">🌟 ${st.goldCount} Emas</span>` : ''}
                                                                    ${st.totalIssues > 0 ? `<span title="${esc(st.detailText)}" class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">⚠️ ${st.totalIssues} Masalah</span>` : ''}
                                                                    ${waitCnt > 0 ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFFBEB] text-[#B45309]">🔔 ${waitCnt} Review</span>` : ''}
                                                                    ${revCnt > 0 ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">✏️ ${revCnt} Revisi</span>` : ''}
                                                                </div>
                                                                <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                                                    <span class="font-mono">@${esc(s.username)}</span>
                                                                    <span>• Pembimbing: <strong class="text-slate-600">${esc(mObj?.full_name || 'Belum di-plot')}</strong></span>
                                                                    ${renderWhatsappLink(s.whatsapp_number, true)}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div class="flex flex-wrap items-center gap-2 shrink-0">
                                                            <div class="w-28 num-tabular mr-1">
                                                                <div class="flex items-center justify-between text-[10px] font-bold mb-0.5">
                                                                    <span class="text-slate-500">${st.accCount}/${st.eligibleCount} ACC</span>
                                                                    <span class="${pct === 100 ? 'text-[#15803D]' : 'text-slate-600'}">${pct}%</span>
                                                                </div>
                                                                <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                                                    <div class="${barCls} h-full rounded-full" style="width:${pct}%"></div>
                                                                </div>
                                                            </div>
                                                            ${s.project_drive_url
                                                                ? `<a href="${esc(s.project_drive_url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-[#F0FDF4] hover:bg-[#16A34A] text-[#15803D] hover:text-white border border-[#BBF7D0] text-[11px] font-bold transition">📁 Drive</a>`
                                                                : `<span class="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-semibold">No Drive</span>`}
                                                            <button type="button" onclick="openStudentFlowchart('${s.id}')"
                                                                class="px-2.5 py-1.5 rounded-lg bg-[#EEF2FF] hover:bg-[#4F46E5] text-[#4F46E5] hover:text-white border border-[#C7D2FE] text-[11px] font-bold transition cursor-pointer">
                                                                🗺️ Flowchart
                                                            </button>
                                                            <button type="button" onclick="openStudentFeedbackHistory('${s.id}')"
                                                                class="px-2.5 py-1.5 rounded-lg bg-[#F7FAFF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white border border-[#DCEBFF] text-[11px] font-bold transition cursor-pointer">
                                                                📜 Log${logsCnt ? ` (${logsCnt})` : ''}
                                                            </button>
                                                            <button type="button" onclick="printStudentReportPdf('${s.id}')"
                                                                class="px-2.5 py-1.5 rounded-lg bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white border border-[#BBE9E2] text-[11px] font-bold transition cursor-pointer">
                                                                🖨️ PDF
                                                            </button>
                                                        </div>
                                                    </div>`;
                                            }).join('')}
                                        </div>
                                    </div>`;
                            }).join('') : `<div class="p-8 text-center text-xs text-slate-400">Tidak ada siswa yang sesuai pencarian.</div>`}
                        </div>
                    </div>`;
                return;
            }

            if (!filteredTasks.length) {
                container.innerHTML = `${modeSwitcherHtml}<div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-10 text-center text-sm text-slate-400">Belum ada tugas project untuk filter ini. Tambahkan tugas project &amp; deadline di form atas atau Import Excel (.xlsx).</div>`;
                return;
            }

            // ==================== MODE 2: MATRIX SISWA × TUGAS ====================
            if (projectViewMode === 'matrix') {
                const mCls = projectMatrixState.className;
                const mSearch = (projectMatrixState.search || '').trim().toLowerCase();
                const mOnlyIssues = Boolean(projectMatrixState.onlyIssues);
                const fbLogMap = projectDataCache.fbLogMap || {};
                const studentStatsMap = {};
                studentList.forEach((s) => {
                    studentStatsMap[s.id] = computeStudentIssueStats(s, allTasks, subMap);
                });

                const filteredStudents = studentList.filter((s) => {
                    if (mCls && s.class_name !== mCls) return false;
                    if (subF && s.sub_concentration !== subF) return false;
                    if (mOnlyIssues && (studentStatsMap[s.id]?.totalIssues || 0) === 0) return false;
                    if (!mSearch) return true;
                    return (s.full_name || '').toLowerCase().includes(mSearch) ||
                        (s.username || '').toLowerCase().includes(mSearch) ||
                        (s.sub_concentration || '').toLowerCase().includes(mSearch);
                });
                if (mOnlyIssues) {
                    filteredStudents.sort((a, b) => (studentStatsMap[b.id]?.totalIssues || 0) - (studentStatsMap[a.id]?.totalIssues || 0));
                }

                const perPage = 20;
                const totalPages = Math.max(1, Math.ceil(filteredStudents.length / perPage));
                if (projectMatrixState.page > totalPages) projectMatrixState.page = totalPages;
                const startIdx = (projectMatrixState.page - 1) * perPage;
                const pageStudents = filteredStudents.slice(startIdx, startIdx + perPage);

                const statusPillMap = {
                    gold: { icon: '🌟', cls: 'bg-[#FFF6D6] text-[#9A6F00] border-[#F7C200]', title: 'Tuntas (Lencana Emas — Lebih Cepat dari Deadline)' },
                    selesai: { icon: '✓', cls: 'bg-[#E3F6F3] text-[#228B7D] border-[#BBE9E2]', title: 'Tuntas Tepat Waktu (ACC)' },
                    selesai_late: { icon: '⏱', cls: 'bg-[#FFF1EB] text-[#C2410C] border-[#FDBA74]', title: 'Tuntas (Terlambat)' },
                    menunggu_review: { icon: '●', cls: 'bg-[#FFF6D6] text-[#B88600] border-[#FDE68A]', title: 'Menunggu Review' },
                    revisi: { icon: '!', cls: 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6]', title: 'Revisi' },
                    sedang_dikerjakan: { icon: '⋯', cls: 'bg-[#EAF4FF] text-[#0082E6] border-[#CBE5FF]', title: 'Sedang Dikerjakan' },
                    belum_mulai: { icon: '–', cls: 'bg-slate-50 text-slate-300 border-slate-200', title: 'Belum Mulai' }
                };

                container.innerHTML = `
                    ${modeSwitcherHtml}
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                        <div class="p-4 border-b border-[#EDF1F7] bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div class="flex flex-wrap items-center gap-2">
                                <select onchange="setProjectMatrixClass(this.value)" class="px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0095FF]">
                                    <option value="">Semua Kelas</option>
                                    ${classes.map((c) => `<option value="${esc(c)}" ${mCls === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                                </select>
                                <input type="text" value="${esc(projectMatrixState.search)}" oninput="setProjectMatrixSearch(this.value)"
                                    placeholder="Cari nama / username siswa..."
                                    class="px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs w-52 focus:outline-none focus:border-[#0095FF]" />
                                <button type="button" onclick="toggleProjectMatrixOnlyIssues()"
                                    class="px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${mOnlyIssues ? 'bg-[#F13B6E] text-white border-[#F13B6E]' : 'bg-white text-[#E11D48] border-[#FECDD6] hover:bg-[#FFF0F4]'}">
                                    ⚠️ ${mOnlyIssues ? 'Tampilkan Semua' : 'Bermasalah Saja'}
                                </button>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                                <span class="px-2 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00]">🌟 Emas</span>
                                <span class="px-2 py-0.5 rounded bg-[#E3F6F3] text-[#228B7D]">✓ Tuntas</span>
                                <span class="px-2 py-0.5 rounded bg-[#FFF1EB] text-[#C2410C]">⏱ Telat</span>
                                <span class="px-2 py-0.5 rounded bg-[#FFF6D6] text-[#B88600]">● Review</span>
                                <span class="px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">! Revisi</span>
                                <span class="px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6]">⋯ Proses</span>
                            </div>
                        </div>

                        <div class="overflow-x-auto">
                            <table class="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr class="border-b border-[#EDF1F7] bg-[#F7FAFF] text-[10.5px] font-bold text-slate-500">
                                        <th class="py-3 px-4 sticky left-0 bg-[#F7FAFF] z-10 min-w-[220px] border-r border-[#EDF1F7]">Siswa</th>
                                        <th class="py-3 px-2.5 text-center w-16">Tuntas</th>
                                        <th class="py-3 px-2 text-center w-14" title="Jumlah Lencana Emas (kumpul sebelum tenggat)">🌟</th>
                                        <th class="py-3 px-2 text-center w-16" title="Total Masalah (terlambat + revisi)">Masalah</th>
                                        ${filteredTasks.map((t, idx) => `
                                            <th class="py-2.5 px-2.5 text-center min-w-[110px] max-w-[140px]" title="${esc(t.title)} (${esc(t.pipeline_stage)})">
                                                <div class="truncate text-[#1E293B]">${idx + 1}. ${esc(t.title)}</div>
                                                <div class="text-[9.5px] font-mono text-slate-400 mt-0.5">${t.due_date ? formatDateOnly(t.due_date) : t.pipeline_stage}</div>
                                            </th>`).join('')}
                                        <th class="py-3 px-3 text-center min-w-[100px]">Catatan Guru</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-[#F1F5F9]">
                                    ${pageStudents.length ? pageStudents.map((s) => {
                                        let eligibleCount = 0;
                                        let doneCount = 0;
                                        const stInfo = studentStatsMap[s.id] || { totalIssues: 0, goldCount: 0, detailText: '' };
                                        const logsCnt = (fbLogMap[s.id] || []).length;
                                        const cells = filteredTasks.map((t) => {
                                            const isEligible = !t.sub_concentration || s.sub_concentration === t.sub_concentration;
                                            if (!isEligible) return `<td class="py-2 px-2 text-center text-slate-200">·</td>`;
                                            eligibleCount++;
                                            const ps = subMap[`${t.id}__${s.id}`];
                                            const stVal = ps?.status || 'belum_mulai';
                                            if (stVal === 'selesai') doneCount++;
                                            const tm = evaluateSubmissionTimeliness(t.due_date, ps?.updated_at, stVal);
                                            const pillKey = stVal === 'selesai'
                                                ? (tm.tier === 'gold' ? 'gold' : (tm.tier === 'late' ? 'selesai_late' : 'selesai'))
                                                : stVal;
                                            const pill = statusPillMap[pillKey] || statusPillMap.belum_mulai;
                                            const tip = `${s.full_name} — ${t.title}: ${stVal === 'selesai' ? tm.label : pill.title}${ps?.updated_at ? ` (${formatDateTime(ps.updated_at)})` : ''}`;
                                            return `
                                                <td class="py-2 px-2 text-center">
                                                    <button type="button" onclick="jumpToStudentProjectReview('${t.id}', '${esc(s.username || s.full_name)}')"
                                                        title="${esc(tip)}"
                                                        class="w-7 h-7 rounded-lg border ${pill.cls} font-extrabold text-xs inline-flex items-center justify-center hover:scale-110 transition cursor-pointer">
                                                        ${pill.icon}
                                                    </button>
                                                </td>`;
                                        }).join('');
                                        return `
                                            <tr class="hover:bg-[#F8FBFF]">
                                                <td class="py-2.5 px-4 sticky left-0 bg-white z-10 border-r border-[#EDF1F7]">
                                                    <div class="font-bold text-[#1E293B] truncate max-w-[200px]">${esc(s.full_name)}</div>
                                                    <div class="text-[10.5px] text-slate-400 truncate">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Umum')}</div>
                                                    <div class="flex flex-wrap items-center gap-1 mt-1">
                                                        ${renderWhatsappLink(s.whatsapp_number, true)}
                                                        ${s.project_drive_url ? `<a href="${esc(s.project_drive_url)}" target="_blank" rel="noopener noreferrer" title="Buka Folder Google Drive Project Siswa" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white transition">📁 Drive ↗</a>` : `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-400">Drive -</span>`}
                                                    </div>
                                                </td>
                                                <td class="py-2.5 px-2.5 text-center font-mono font-bold text-[#0082E6] num-tabular">${doneCount}/${eligibleCount}</td>
                                                <td class="py-2.5 px-2 text-center font-mono font-extrabold num-tabular ${stInfo.goldCount > 0 ? 'text-[#B88600]' : 'text-slate-300'}">${stInfo.goldCount}</td>
                                                <td class="py-2.5 px-2 text-center num-tabular" title="${esc(stInfo.detailText)}">
                                                    ${stInfo.totalIssues > 0
                                                        ? `<span class="inline-block px-2 py-0.5 rounded-md bg-[#FFF0F4] text-[#E11D48] font-mono font-extrabold">${stInfo.totalIssues}</span>`
                                                        : `<span class="text-slate-300 font-mono">0</span>`}
                                                </td>
                                                ${cells}
                                                <td class="py-2.5 px-3 text-center">
                                                    ${logsCnt > 0
                                                        ? `<button type="button" onclick="openStudentFeedbackHistory('${s.id}')" class="px-2.5 py-1 rounded-lg bg-[#F7FAFF] hover:bg-[#EAF4FF] border border-[#DCEBFF] text-[#0082E6] text-[10.5px] font-bold cursor-pointer">📜 ${logsCnt} Log</button>`
                                                        : `<span class="text-slate-300">-</span>`}
                                                </td>
                                            </tr>`;
                                    }).join('') : `<tr><td colspan="${filteredTasks.length + 5}" class="p-8 text-center text-slate-400">Tidak ada siswa ditemukan.</td></tr>`}
                                </tbody>
                            </table>
                        </div>

                        <div class="px-4 py-3 bg-[#FAFBFD] border-t border-[#EDF1F7] flex items-center justify-between gap-2 text-xs">
                            <span class="text-slate-500 num-tabular">Menampilkan ${filteredStudents.length ? startIdx + 1 : 0}–${Math.min(startIdx + perPage, filteredStudents.length)} dari ${filteredStudents.length} siswa</span>
                            <div class="flex items-center gap-1.5">
                                <button type="button" onclick="setProjectMatrixPage(${projectMatrixState.page - 1})" ${projectMatrixState.page <= 1 ? 'disabled' : ''}
                                    class="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] disabled:opacity-40 font-semibold cursor-pointer">← Prev</button>
                                <span class="px-2 font-bold text-[#1E293B] num-tabular">${projectMatrixState.page} / ${totalPages}</span>
                                <button type="button" onclick="setProjectMatrixPage(${projectMatrixState.page + 1})" ${projectMatrixState.page >= totalPages ? 'disabled' : ''}
                                    class="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] disabled:opacity-40 font-semibold cursor-pointer">Next →</button>
                            </div>
                        </div>
                    </div>`;
                return;
            }

            // ==================== MODE 1: DAFTAR TUGAS RINGKAS + PANEL REVIEW TERFOKUS ====================
            container.innerHTML = modeSwitcherHtml + filteredTasks.map((t) => {
                const eligible = studentList.filter((s) => !t.sub_concentration || s.sub_concentration === t.sub_concentration);
                const accCount = eligible.filter((s) => subMap[`${t.id}__${s.id}`]?.status === 'selesai').length;
                const waitCount = eligible.filter((s) => subMap[`${t.id}__${s.id}`]?.status === 'menunggu_review').length;
                const revCount = eligible.filter((s) => subMap[`${t.id}__${s.id}`]?.status === 'revisi').length;
                const activeCount = eligible.filter((s) => (subMap[`${t.id}__${s.id}`]?.status || 'belum_mulai') !== 'belum_mulai').length;
                const belumCount = eligible.length - activeCount;
                const pct = eligible.length ? Math.round((accCount / eligible.length) * 100) : 0;
                const allAcc = eligible.length > 0 && accCount === eligible.length;
                const dl = getDeadlineMeta(t.due_date, allAcc);
                const isOpen = expandedProjectIds.has(t.id);

                let reviewPanelHtml = '';
                if (isOpen) {
                    const stFilter = projectReviewState.status;
                    const clsFilter = projectReviewState.className;
                    const searchQ = (projectReviewState.search || '').trim().toLowerCase();

                    const filteredRows = eligible.filter((s) => {
                        const st = subMap[`${t.id}__${s.id}`]?.status || 'belum_mulai';
                        if (stFilter === 'active' && st === 'belum_mulai') return false;
                        if (stFilter !== 'all' && stFilter !== 'active' && st !== stFilter) return false;
                        if (clsFilter && s.class_name !== clsFilter) return false;
                        if (searchQ && !((s.full_name || '').toLowerCase().includes(searchQ) || (s.username || '').toLowerCase().includes(searchQ))) return false;
                        return true;
                    });

                    const perPage = 15;
                    const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
                    if (projectReviewState.page > totalPages) projectReviewState.page = totalPages;
                    const startIdx = (projectReviewState.page - 1) * perPage;
                    const pageRows = filteredRows.slice(startIdx, startIdx + perPage);

                    const statusTabs = [
                        { key: 'active', label: `Sudah Kumpul / Aktif (${activeCount})` },
                        { key: 'menunggu_review', label: `Perlu Review (${waitCount})` },
                        { key: 'revisi', label: `Revisi (${revCount})` },
                        { key: 'selesai', label: `ACC (${accCount})` },
                        { key: 'belum_mulai', label: `Belum Mulai (${belumCount})` },
                        { key: 'all', label: `Semua (${eligible.length})` }
                    ];

                    reviewPanelHtml = `
                        <div class="border-t border-[#EDF1F7] bg-white">
                            <!-- Toolbar Filter Cepat di Dalam Tugas -->
                            <div class="p-3.5 sm:px-5 bg-[#F7FAFF] border-b border-[#EDF1F7] space-y-2.5">
                                <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                    ${statusTabs.map((tab) => `
                                        <button type="button" onclick="setProjectReviewStatus('${tab.key}')"
                                            class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${stFilter === tab.key
                                                ? 'bg-[#0095FF] text-white shadow-sm'
                                                : 'bg-white border border-[#E2E8F0] text-slate-600 hover:border-[#0095FF]'}">
                                            ${tab.label}
                                        </button>`).join('')}
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <select onchange="setProjectReviewClass(this.value)" class="px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0095FF]">
                                        <option value="">Semua Kelas</option>
                                        ${classes.map((c) => `<option value="${esc(c)}" ${clsFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                                    </select>
                                    <input id="projReviewSearchInp" type="text" value="${esc(projectReviewState.search)}" oninput="setProjectReviewSearch(this.value)"
                                        placeholder="Cari nama / username siswa..."
                                        class="flex-1 min-w-[180px] max-w-xs px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-xs focus:outline-none focus:border-[#0095FF]" />
                                    <span class="ml-auto text-[11px] font-semibold text-slate-400 num-tabular">
                                        ${filteredRows.length} siswa ditemukan
                                    </span>
                                </div>
                            </div>

                            <!-- Tabel Padat 1 Baris per Siswa -->
                            <div class="overflow-x-auto">
                                ${pageRows.length ? `
                                <table class="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr class="border-b border-[#EDF1F7] bg-[#FAFBFD] text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                                            <th class="py-2.5 px-4 min-w-[190px]">Siswa</th>
                                            <th class="py-2.5 px-3 min-w-[170px]">Bukti &amp; Catatan</th>
                                            <th class="py-2.5 px-3 min-w-[150px]">Keputusan Review</th>
                                            <th class="py-2.5 px-3 min-w-[200px]">Catatan Revisi / Feedback</th>
                                            <th class="py-2.5 px-4 text-right w-36">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-[#F1F5F9]">
                                        ${pageRows.map((s) => {
                                            const ps = subMap[`${t.id}__${s.id}`] || {};
                                            const stVal = ps.status || 'belum_mulai';
                                            const stObj = STATUS_OPTIONS.find((x) => x.value === stVal) || STATUS_OPTIONS[0];
                                            const revNum = Number(ps.revision_count || 0);
                                            return `
                                                <tr data-proj-task="${t.id}" data-proj-student="${s.id}" data-rev-count="${revNum}" class="hover:bg-[#F8FBFF] align-middle">
                                                    <td class="py-2.5 px-4">
                                                        <div class="flex items-center gap-2.5 min-w-0">
                                                            <div class="w-8 h-8 rounded-full bg-[#EAF4FF] text-[#0095FF] font-bold text-[10.5px] flex items-center justify-center shrink-0 overflow-hidden">
                                                                ${renderAvatarMarkup(s.avatar_url, s.full_name)}
                                                            </div>
                                                            <div class="min-w-0">
                                                                <div class="font-bold text-[#1E293B] truncate max-w-[170px]">${esc(s.full_name)}</div>
                                                                <div class="text-[10.5px] text-slate-400 truncate">
                                                                    ${esc(s.class_name || '-')} • <span class="font-mono">@${esc(s.username)}</span>
                                                                </div>
                                                                <div class="flex flex-wrap items-center gap-1 mt-1">
                                                                    ${renderWhatsappLink(s.whatsapp_number, true, `Halo ${s.full_name}, terkait tugas project "${t.title}" di AniTrack...`)}
                                                                    ${(s.project_drive_url || ps.proof_url) ? `<a href="${esc(s.project_drive_url || ps.proof_url)}" target="_blank" rel="noopener noreferrer" title="Buka Folder Google Drive Project Siswa" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white transition">📁 Drive ↗</a>` : `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-400">Drive -</span>`}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td class="py-2.5 px-3">
                                                        ${(ps.proof_image || ps.proof_url || ps.student_notes) ? `
                                                            <div class="flex items-center gap-2">
                                                                ${ps.proof_image ? `
                                                                    <img src="${esc(ps.proof_image)}" alt="Bukti" onclick="openProofLightbox(this.src, '${esc(t.title)} — ${esc(s.full_name)}')"
                                                                        class="w-11 h-8 rounded-md object-cover border border-[#CBD5E1] cursor-pointer hover:opacity-85 shrink-0" title="Klik untuk perbesar bukti" />
                                                                ` : ''}
                                                                <div class="min-w-0 space-y-0.5">
                                                                    ${ps.student_notes ? `<div class="text-[11px] text-slate-600 truncate max-w-[180px]" title="${esc(ps.student_notes)}">${esc(ps.student_notes)}</div>` : ''}
                                                                    <div class="flex flex-wrap items-center gap-1.5">
                                                                        ${ps.proof_image ? `<button type="button" onclick="openProofLightbox('${esc(ps.proof_image)}', '${esc(t.title)} — ${esc(s.full_name)}')" class="text-[10.5px] font-bold text-[#0082E6] hover:underline cursor-pointer">Lihat</button>` : ''}
                                                                        ${ps.proof_image ? `<button type="button" onclick="openProofAnnotator('${t.id}', '${s.id}')" title="Coret langsung di atas bukti foto siswa lalu kirim sebagai revisi" class="px-1.5 py-0.5 rounded bg-[#FFF0F4] hover:bg-[#E11D48] text-[#E11D48] hover:text-white text-[10px] font-bold transition cursor-pointer">✏️ Coret</button>` : ''}
                                                                        ${ps.proof_url ? `<a href="${esc(ps.proof_url)}" target="_blank" rel="noopener noreferrer" class="text-[10.5px] font-bold text-[#329889] hover:underline">Link ↗</a>` : ''}
                                                                    </div>
                                                                </div>
                                                            </div>` : `<span class="text-[11px] text-slate-400 italic">Belum ada bukti</span>`}
                                                    </td>
                                                    <td class="py-2.5 px-3">
                                                        <div class="space-y-1">
                                                            <select class="proj-status w-full px-2.5 py-1.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg text-[11px] font-semibold focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                                                ${STATUS_OPTIONS.map((o) => `<option value="${o.value}" ${stVal === o.value ? 'selected' : ''}>${o.value === 'selesai' ? 'Selesai (ACC)' : o.label}</option>`).join('')}
                                                            </select>
                                                            <div class="flex flex-wrap items-center gap-1">
                                                                ${(() => {
                                                                    const tm = evaluateSubmissionTimeliness(t.due_date, ps.updated_at, stVal);
                                                                    if (stVal === 'selesai' && (tm.tier === 'gold' || tm.tier === 'late')) {
                                                                        return `<span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${tm.badgeClass}">${esc(tm.shortLabel)}</span>`;
                                                                    }
                                                                    return '';
                                                                })()}
                                                                ${revNum > 0 ? `<span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">Revisi ke-${revNum}</span>` : ''}
                                                                ${(projectDataCache.fbLogMap?.[s.id] || []).length > 0 ? `<button type="button" onclick="openStudentFeedbackHistory('${s.id}')" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F7FAFF] border border-[#DCEBFF] text-[#0082E6] hover:bg-[#EAF4FF] cursor-pointer">📜 Log (${(projectDataCache.fbLogMap[s.id] || []).length})</button>` : ''}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td class="py-2.5 px-3">
                                                        <div class="space-y-1.5">
                                                            <div class="flex items-center gap-1.5">
                                                                <input type="text" value="${esc(stripFeedbackImageTags(ps.mentor_feedback || ''))}" placeholder="Catatan revisi / ACC..."
                                                                    class="proj-fb flex-1 px-2.5 py-1.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-lg text-xs focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                                                                <button type="button" onclick="openRevisionComposerModal('${t.id}', '${s.id}')" title="Kirim Revisi dengan Gambar Coretan (Ctrl+V / Drag & Drop)"
                                                                    class="px-2 py-1.5 rounded-lg bg-[#FFF6D6] hover:bg-[#F7C200] text-[#9A6F00] hover:text-white text-[11px] font-bold transition cursor-pointer shrink-0">
                                                                    🖼️
                                                                </button>
                                                            </div>
                                                            ${(ps.mentor_feedback && /\[IMG:/.test(ps.mentor_feedback)) ? `<div class="text-[10px] font-bold text-[#0082E6]">📎 Catatan ini memiliki gambar revisi — klik 🖼️ untuk lihat/edit</div>` : ''}
                                                        </div>
                                                    </td>
                                                    <td class="py-2.5 px-4 text-right">
                                                        <div class="inline-flex items-center gap-1.5">
                                                            <button type="button" onclick="saveProjectReview('${t.id}', '${s.id}', this)"
                                                                class="px-3 py-1.5 bg-[#0095FF] hover:bg-[#0082E6] text-white text-[11px] font-bold rounded-lg transition cursor-pointer">
                                                                Simpan
                                                            </button>
                                                            ${ps.id ? `
                                                            <button type="button" onclick="resetProjectSubmission('${t.id}', '${s.id}', this)" title="Batalkan & reset pengumpulan siswa ini"
                                                                class="px-2 py-1.5 bg-[#FFF1F5] hover:bg-[#F13B6E] text-[#F13B6E] hover:text-white text-[11px] font-bold rounded-lg transition cursor-pointer">
                                                                Reset
                                                            </button>` : ''}
                                                        </div>
                                                    </td>
                                                </tr>`;
                                        }).join('')}
                                    </tbody>
                                </table>` : `
                                <div class="p-8 text-center text-xs text-slate-400 space-y-2">
                                    <div>${stFilter === 'active' ? 'Belum ada siswa yang mengumpulkan bukti / mulai mengerjakan pada filter ini.' : 'Tidak ada siswa yang sesuai filter.'}</div>
                                    ${stFilter === 'active' && eligible.length ? `<button type="button" onclick="setProjectReviewStatus('all')" class="px-3 py-1.5 rounded-lg bg-[#EAF4FF] text-[#0082E6] font-bold cursor-pointer">Tampilkan Semua (${eligible.length} siswa)</button>` : ''}
                                </div>`}
                            </div>

                            <!-- Pagination -->
                            ${filteredRows.length > perPage ? `
                            <div class="px-4 py-2.5 bg-[#FAFBFD] border-t border-[#EDF1F7] flex items-center justify-between gap-2 text-xs">
                                <span class="text-slate-500 num-tabular">Menampilkan ${startIdx + 1}–${Math.min(startIdx + perPage, filteredRows.length)} dari ${filteredRows.length} siswa</span>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="setProjectReviewPage(${projectReviewState.page - 1})" ${projectReviewState.page <= 1 ? 'disabled' : ''}
                                        class="px-3 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] disabled:opacity-40 font-semibold cursor-pointer">← Prev</button>
                                    <span class="px-2 font-bold text-[#1E293B] num-tabular">${projectReviewState.page} / ${totalPages}</span>
                                    <button type="button" onclick="setProjectReviewPage(${projectReviewState.page + 1})" ${projectReviewState.page >= totalPages ? 'disabled' : ''}
                                        class="px-3 py-1 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0095FF] disabled:opacity-40 font-semibold cursor-pointer">Next →</button>
                                </div>
                            </div>` : ''}
                        </div>`;
                }

                return `
                    <div class="bg-white border ${isOpen ? 'border-[#0095FF] ring-2 ring-[#EAF4FF]' : 'border-[#EDF1F7]'} rounded-2xl shadow-card overflow-hidden transition">
                        <div class="p-4 sm:p-5 bg-[#FAFBFD] space-y-3">
                            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div class="space-y-1.5 min-w-0 flex-1">
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        <span class="font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-md bg-[#EAF4FF] text-[#0082E6]">${esc(t.pipeline_stage)}</span>
                                        <span class="font-mono text-[10.5px] font-semibold px-2.5 py-0.5 rounded-md bg-[#F1F5F9] text-slate-600">${esc(t.sub_concentration || 'Semua Sub-Konsentrasi')}</span>
                                        <span class="text-[10.5px] font-bold px-2.5 py-0.5 rounded-md border ${dl.badgeClass}">📅 ${esc(dl.label)}</span>
                                    </div>
                                    <h3 class="text-base font-extrabold text-[#1E293B]">${esc(t.title)}</h3>
                                    ${t.description ? `<p class="text-xs text-slate-500 leading-relaxed">${esc(t.description)}</p>` : ''}
                                    ${(() => {
                                        const customFiles = projectDataCache.taskFilesMap?.[t.id] || null;
                                        const naming = buildProjectFileNaming(t, null, customFiles);
                                        return `
                                    <div class="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F4F8FF] border border-[#DCEBFF] text-[11px] text-slate-600">
                                        <span class="font-bold text-[#0082E6]">📝 Format File${naming.files.length > 1 ? ` (${naming.files.length} file)` : ''}:</span>
                                        ${naming.files.map((f, fi) => `<code class="font-mono text-[10.5px] font-semibold text-[#1E293B] bg-white border border-[#DCEBFF] px-1.5 py-0.5 rounded-md">${naming.files.length > 1 ? `${fi + 1}. ` : ''}${esc(f.pattern)}</code>`).join('')}
                                        <button type="button" onclick="openTaskFilesEditor('${t.id}')"
                                            class="ml-auto px-2 py-0.5 rounded-md bg-white hover:bg-[#0095FF] border border-[#CBE5FF] text-[#0082E6] hover:text-white text-[10.5px] font-bold transition cursor-pointer shrink-0">
                                            ✎ Atur File
                                        </button>
                                    </div>`;
                                    })()}
                                    <!-- Ringkasan Status & Mini Progress Bar -->
                                    <div class="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold num-tabular">
                                        <div class="w-28 h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                                            <div class="h-full bg-[#4CB6A7] rounded-full" style="width:${pct}%"></div>
                                        </div>
                                        <span class="text-[#228B7D]">${accCount}/${eligible.length} ACC (${pct}%)</span>
                                        ${waitCount > 0 ? `<span class="px-2 py-0.5 rounded-md bg-[#FFF6D6] text-[#B88600]">🔔 ${waitCount} Review</span>` : ''}
                                        ${revCount > 0 ? `<span class="px-2 py-0.5 rounded-md bg-[#FFF0F4] text-[#E11D48]">⚠️ ${revCount} Revisi</span>` : ''}
                                        <span class="text-slate-400 font-medium">${belumCount} belum</span>
                                    </div>
                                </div>

                                <div class="flex flex-wrap items-center gap-2 shrink-0">
                                    <div class="flex items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5" title="Tanggal mulai tugas untuk grafik Schedule Timeline (opsional)">
                                        <label class="text-[10.5px] font-bold text-slate-400">Mulai:</label>
                                        <input type="date" value="${esc(projectDataCache.taskScheduleMap?.[t.id] || '')}" onchange="updateProjectStartDate('${t.id}', this.value)"
                                            class="text-xs font-mono font-semibold text-[#1E293B] focus:outline-none cursor-pointer" />
                                    </div>
                                    <div class="flex items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                                        <label class="text-[10.5px] font-bold text-slate-400">Deadline:</label>
                                        <input type="date" value="${esc(t.due_date || '')}" onchange="updateProjectDeadline('${t.id}', this.value)"
                                            class="text-xs font-mono font-semibold text-[#1E293B] focus:outline-none cursor-pointer" />
                                    </div>
                                    <button type="button" onclick="toggleProjectSubmissions('${t.id}')"
                                        class="px-3.5 py-2 rounded-xl ${isOpen ? 'bg-[#1E293B] text-white' : 'bg-[#0095FF] hover:bg-[#0082E6] text-white shadow-blueGlow'} text-xs font-bold transition cursor-pointer">
                                        ${isOpen ? 'Tutup Panel' : (waitCount > 0 ? `Review (${waitCount})` : 'Review Siswa')}
                                    </button>
                                    ${isAnyAdmin(currentUser) ? `
                                    <button type="button" onclick="deleteProjectTask('${t.id}')"
                                        class="px-3 py-2 rounded-xl bg-[#FFF1F5] hover:bg-[#F13B6E] text-[#F13B6E] hover:text-white text-xs font-bold transition cursor-pointer">
                                        Hapus
                                    </button>` : ''}
                                </div>
                            </div>
                        </div>
                        ${reviewPanelHtml}
                    </div>`;
            }).join('');
        }

        async function loadProjectTracker() {
            const container = document.getElementById('projectTasksContainer');
            if (!container) return;

            const [homeroomMap, pjMap, checklistColsMap] = await Promise.all([
                loadHomeroomMap(),
                loadSubconcPjMap(),
                loadChecklistColsMap()
            ]);
            myHomeroomClass = homeroomMap[currentUser.id] ? String(homeroomMap[currentUser.id]) : '';
            myPjSubconcs = Array.isArray(pjMap[currentUser.id]) ? pjMap[currentUser.id] : [];
            if (!myHomeroomClass && staffScopeMode === 'homeroom') {
                staffScopeMode = expectedRole === 'superadmin' ? 'all' : 'mentees';
            }

            const [{ data: projTasks }, { data: projSubs }, { data: allStudents }, { data: mentors }, { data: fbLogRaw }, { data: archivesRaw }, { data: checklistRowsRaw }, { data: taskFilesRaw }] = await Promise.all([
                supabase.from('project_tasks').select('*').order('due_date', { ascending: true }),
                supabase.from('project_submissions').select('*'),
                supabase.from('profiles').select('id, full_name, username, class_name, sub_concentration, mentor_id, avatar_url, whatsapp_number, project_drive_url').eq('role', 'student').order('class_name').order('full_name'),
                supabase.from('profiles').select('id, full_name, username, whatsapp_number').in('role', ['mentor', 'superadmin']).order('full_name'),
                supabase.from('app_settings').select('key, value, updated_at').like('key', `${PROJECT_FB_LOG_PREFIX}%`),
                supabase.from('app_settings').select('key, value, updated_at').like('key', `${PROJECT_ARCHIVE_PREFIX}%`),
                supabase.from('app_settings').select('key, value, updated_at').like('key', `${CHECKLIST_ROW_PREFIX}%`),
                supabase.from('app_settings').select('key, value').like('key', `${PROJECT_FILES_PREFIX}%`)
            ]);

            const allStudentsList = allStudents || [];
            const studentList = allStudentsList.filter((s) => {
                if (expectedRole === 'mentor') {
                    if (staffScopeMode === 'homeroom' && myHomeroomClass) return s.class_name === myHomeroomClass;
                    return s.mentor_id === currentUser.id;
                }
                if (expectedRole === 'superadmin') {
                    if (staffScopeMode === 'mentees') return s.mentor_id === currentUser.id;
                    if (staffScopeMode === 'homeroom' && myHomeroomClass) return s.class_name === myHomeroomClass;
                }
                return true;
            });
            const studentIds = new Set(studentList.map((s) => s.id));
            const allTasks = sortMaterialsByPipeline(projTasks || []);
            const subMap = {};
            (projSubs || []).forEach((ps) => {
                if (!studentIds.has(ps.student_id)) return;
                subMap[`${ps.project_task_id}__${ps.student_id}`] = ps;
            });
            const fbLogMap = parseFeedbackLogMap(fbLogRaw || []);
            const checklistRowMap = parseChecklistRowMap(checklistRowsRaw || []);
            const taskFilesMap = parseTaskFilesMap(taskFilesRaw || []);
            const taskScheduleMap = parseTaskScheduleMap(taskFilesRaw || []);
            const archives = (archivesRaw || []).map((r) => {
                try {
                    const parsed = JSON.parse(r.value || '{}');
                    return { key: r.key, updated_at: r.updated_at, ...parsed };
                } catch {
                    return null;
                }
            }).filter(Boolean).sort((a, b) => String(b.created_at || b.updated_at || '').localeCompare(String(a.created_at || a.updated_at || '')));

            projectDataCache = { allTasks, subMap, studentList, allStudentsList, mentorsList: mentors || [], fbLogMap, archives, homeroomMap, pjMap, checklistColsMap, checklistRowMap, taskFilesMap, taskScheduleMap };

            // Overall Project Progress Summary + Lencana Emas & Total Masalah
            let totalAssignments = 0;
            let doneAssignments = 0;
            let goldAssignments = 0;
            let reviewAssignments = 0;
            let revisionAssignments = 0;
            let overdueTasksCount = 0;
            let problemStudentsCount = 0;
            let earlyWarningCount = 0;

            studentList.forEach((s) => {
                const st = computeStudentIssueStats(s, allTasks, subMap);
                if (st.totalIssues > 0) problemStudentsCount++;
                if (st.totalIssues >= 2) earlyWarningCount++;
            });

            const stageStats = ['Pre-Production', 'Production', 'Post-Production'].map((st) => {
                let sTotal = 0;
                let sDone = 0;
                allTasks.filter((t) => t.pipeline_stage === st).forEach((t) => {
                    const eligible = studentList.filter((s) => !t.sub_concentration || s.sub_concentration === t.sub_concentration);
                    let anyIncomplete = false;
                    eligible.forEach((s) => {
                        sTotal++;
                        totalAssignments++;
                        const ps = subMap[`${t.id}__${s.id}`];
                        const status = ps?.status || 'belum_mulai';
                        if (status === 'selesai') {
                            sDone++;
                            doneAssignments++;
                            if (evaluateSubmissionTimeliness(t.due_date, ps?.updated_at, status).tier === 'gold') goldAssignments++;
                        } else {
                            anyIncomplete = true;
                            if (status === 'menunggu_review') reviewAssignments++;
                            if (status === 'revisi') revisionAssignments++;
                        }
                    });
                    if (t.due_date && anyIncomplete && getDeadlineMeta(t.due_date, false).overdue) {
                        overdueTasksCount++;
                    }
                });
                return { stage: st, total: sTotal, done: sDone, pct: sTotal ? Math.round((sDone / sTotal) * 100) : 0 };
            });

            const overallPct = totalAssignments ? Math.round((doneAssignments / totalAssignments) * 100) : 0;
            const summaryEl = document.getElementById('staffProjectSummary');
            if (summaryEl) {
                const showScopeSwitcher = expectedRole === 'superadmin' || Boolean(myHomeroomClass);
                const homeroomSwitcherHtml = showScopeSwitcher ? `
                    <div class="inline-flex flex-wrap p-0.5 rounded-xl bg-[#F3F6FB] border border-[#E2E8F0] gap-0.5">
                        ${expectedRole === 'superadmin' ? `
                        <button type="button" onclick="setStaffScopeMode('all')"
                            class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${staffScopeMode === 'all' ? 'bg-[#0095FF] text-white shadow-2xs' : 'text-slate-500 hover:text-[#1E293B]'}">
                            🌐 Semua Siswa
                        </button>` : ''}
                        <button type="button" onclick="setStaffScopeMode('mentees')"
                            class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${staffScopeMode === 'mentees' ? 'bg-[#0095FF] text-white shadow-2xs' : 'text-slate-500 hover:text-[#1E293B]'}">
                            👥 Bimbingan Saya
                        </button>
                        ${myHomeroomClass ? `
                        <button type="button" onclick="setStaffScopeMode('homeroom')"
                            class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${staffScopeMode === 'homeroom' ? 'bg-[#0095FF] text-white shadow-2xs' : 'text-slate-500 hover:text-[#1E293B]'}">
                            🏫 ${esc(myHomeroomClass)}
                        </button>` : ''}
                    </div>` : '';

                summaryEl.innerHTML = `
                    <div class="rounded-2xl bg-white border border-[#EDF1F7] p-4 sm:p-5 shadow-card space-y-3.5">
                        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div class="space-y-1.5 min-w-0">
                                <div class="flex flex-wrap items-center gap-2">
                                    <h2 class="text-lg font-extrabold text-[#1E293B]">Project Tracker &amp; Review Siswa</h2>
                                    ${homeroomSwitcherHtml}
                                </div>
                                <p class="text-xs text-slate-500">Klik <strong>Review Siswa</strong> pada tugas di bawah untuk langsung memeriksa hasil, ACC, atau memberi catatan revisi.</p>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button type="button" onclick="printAllStudentsReportPdf('')"
                                    class="px-3 py-1.5 rounded-xl bg-[#E3F6F3] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-xs font-bold transition cursor-pointer">
                                    🖨️ PDF Rapor
                                </button>
                                <button type="button" onclick="openStaffLeaderboard()"
                                    class="px-3 py-1.5 rounded-xl bg-[#FFF6D6] hover:bg-[#F7C200] text-[#9A6F00] hover:text-white text-xs font-bold transition cursor-pointer">
                                    🏆 Leaderboard
                                </button>
                                <button type="button" onclick="openShowcaseGallery()"
                                    class="px-3 py-1.5 rounded-xl bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-600 hover:text-[#0095FF] text-xs font-bold transition cursor-pointer">
                                    🎬 Galeri
                                </button>
                                <button type="button" onclick="saveProjectArchiveSnapshot(this)"
                                    class="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0095FF] text-slate-600 hover:text-[#0095FF] text-xs font-bold transition cursor-pointer">
                                    📦 Arsip
                                </button>
                                ${archives.length > 0 ? `
                                <button type="button" onclick="openProjectArchivesModal()"
                                    class="px-2.5 py-1.5 rounded-xl bg-[#F3F6FB] hover:bg-[#EAF4FF] text-slate-600 text-xs font-bold transition cursor-pointer">
                                    🗂️ (${archives.length})
                                </button>` : ''}
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-[#F1F5F9] text-xs num-tabular">
                            <span class="px-2.5 py-1 rounded-lg bg-[#E3F6F3] text-[#1D5E55] font-extrabold">✓ ${overallPct}% ACC (${doneAssignments}/${totalAssignments})</span>
                            <span class="px-2.5 py-1 rounded-lg bg-[#F3F6FB] text-slate-600 font-bold">📋 ${allTasks.length} Tugas</span>
                            <span class="px-2.5 py-1 rounded-lg bg-[#FFF6D6] text-[#B45309] font-bold">📩 ${reviewAssignments} Menunggu Review</span>
                            <span class="px-2.5 py-1 rounded-lg ${revisionAssignments > 0 ? 'bg-[#FFF0F4] text-[#E11D48]' : 'bg-[#F3F6FB] text-slate-500'} font-bold">! ${revisionAssignments} Revisi</span>
                            ${overdueTasksCount > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-[#FFF0F4] text-[#E11D48] font-bold">⏱ ${overdueTasksCount} Lewat DL</span>` : ''}
                            <button type="button" onclick="openProjectKpiModal('gold')"
                                class="px-2.5 py-1 rounded-lg bg-[#FFFDF5] hover:bg-[#FFF6D6] border border-[#FDE68A] text-[#9A6F00] font-bold transition cursor-pointer">
                                🌟 ${goldAssignments} Emas ↗
                            </button>
                            ${problemStudentsCount > 0 ? `
                            <button type="button" onclick="openProjectKpiModal('issues')"
                                class="px-2.5 py-1 rounded-lg bg-[#FFF0F4] hover:bg-[#FFE4EC] border border-[#FECDD6] text-[#E11D48] font-bold transition cursor-pointer">
                                ⚠️ ${problemStudentsCount} Bermasalah ↗
                            </button>` : ''}
                        </div>
                    </div>
                    ${earlyWarningCount > 0 ? `
                    <div onclick="openProjectKpiModal('early_warning')"
                        class="mt-3 rounded-2xl bg-[#FFF0F4] hover:bg-[#FFE4EC] border-l-4 border-[#E11D48] border border-[#FECDD6] px-4 py-3 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition">
                        <div class="flex items-center gap-3">
                            <span class="w-9 h-9 rounded-xl bg-[#E11D48] text-white text-base flex items-center justify-center shrink-0">🚨</span>
                            <div>
                                <div class="text-xs sm:text-sm font-extrabold text-[#9F1239]">Peringatan Dini: ${earlyWarningCount} siswa butuh pembinaan</div>
                                <p class="text-[11px] text-[#BE123C]">Akumulasi ≥ 2 poin masalah (keterlambatan / revisi berulang).</p>
                            </div>
                        </div>
                        <span class="self-start sm:self-center px-3 py-1.5 rounded-xl bg-[#E11D48] text-white text-xs font-bold shrink-0">Cek Detail →</span>
                    </div>` : ''}`;
            }

            // Isi Pusat Notifikasi Aktivitas (Ikon Lonceng Header)
            const staffNotifs = [];
            if (earlyWarningCount > 0) {
                staffNotifs.push({
                    icon: '🚨',
                    iconBg: 'bg-[#FFF0F4] text-[#E11D48]',
                    title: `Peringatan Dini: ${earlyWarningCount} siswa butuh pembinaan`,
                    desc: 'Klik untuk melihat daftar siswa dengan ≥ 2 poin masalah.',
                    timeLabel: 'Prioritas Tinggi',
                    ts: Date.now(),
                    urgent: true,
                    onClick: () => { switchTab('projects'); global.openProjectKpiModal('early_warning'); }
                });
            }
            const taskById = Object.fromEntries(allTasks.map((t) => [t.id, t]));
            const stuById = Object.fromEntries(studentList.map((s) => [s.id, s]));
            Object.values(subMap)
                .filter((ps) => ps.status === 'menunggu_review')
                .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
                .slice(0, 10)
                .forEach((ps) => {
                    const s = stuById[ps.student_id];
                    const t = taskById[ps.project_task_id];
                    if (!s || !t) return;
                    staffNotifs.push({
                        icon: '📩',
                        iconBg: 'bg-[#FFF6D6] text-[#B88600]',
                        title: `${s.full_name} mengajukan review`,
                        desc: `Tugas: ${t.title} (${s.class_name || '-'})`,
                        timeLabel: ps.updated_at ? formatDateTime(ps.updated_at) : '',
                        ts: ps.updated_at ? Date.parse(ps.updated_at) || 0 : 0,
                        onClick: () => { switchTab('projects'); global.jumpToStudentProjectReview(t.id, s.username || s.full_name); }
                    });
                });
            updateNotificationCenter(staffNotifs, `staff_${currentUser.id}`);

            const dashReviewItems = Object.values(subMap)
                .filter((ps) => ps.status === 'menunggu_review' || ps.status === 'revisi')
                .map((ps) => ({
                    status: ps.status,
                    updatedAt: ps.updated_at || '',
                    student: stuById[ps.student_id],
                    task: taskById[ps.project_task_id]
                }))
                .filter((it) => it.student && it.task)
                .sort((a, b) => {
                    if (a.status !== b.status) return a.status === 'menunggu_review' ? -1 : 1;
                    return String(b.updatedAt).localeCompare(String(a.updatedAt));
                });
            dashboardProjectCache = {
                reviewItems: dashReviewItems,
                revisionCount: revisionAssignments,
                overdueCount: overdueTasksCount,
                earlyWarningCount
            };

            renderProjectTrackerBody();
            if (staffProjectViewMode === 'timeline') renderStaffTimelines();
            renderProjectUpdateView();
            renderDashboardCommandCenter();
        }
        global.loadProjectTracker = loadProjectTracker;

        // ==================== HALAMAN MENU TERSENDIRI: PROJECT UPDATE (PJ SUB-KONSENTRASI PER TUGAS PROJECT) ====================
        function getEligibleTasksForChecklistTab(allTasks = [], tabVal = '') {
            const sorted = sortMaterialsByPipeline(allTasks || []);
            if (!tabVal || tabVal === '__unassigned') return sorted;
            if (tabVal === '__group_2d') return sorted.filter((t) => !t.sub_concentration || t.sub_concentration.startsWith('2D'));
            if (tabVal === '__group_3d') return sorted.filter((t) => !t.sub_concentration || t.sub_concentration.startsWith('3D'));
            return sorted.filter((t) => !t.sub_concentration || t.sub_concentration === tabVal);
        }

        function resolveActiveChecklistTask(allTasks = [], tabVal = '') {
            const eligible = getEligibleTasksForChecklistTab(allTasks, tabVal);
            let activeTaskId = projectChecklistState.taskId || '';
            if (eligible.length) {
                if (!activeTaskId || !eligible.some((t) => t.id === activeTaskId)) {
                    activeTaskId = eligible[0].id;
                    projectChecklistState.taskId = activeTaskId;
                }
            } else {
                activeTaskId = '';
                projectChecklistState.taskId = '';
            }
            const activeTask = eligible.find((t) => t.id === activeTaskId) || null;
            return { eligible, activeTaskId, activeTask };
        }

        function canEditChecklistSubconc(sc) {
            if (!sc || !SUBCONCS.includes(sc)) return false;
            return isTrueSuperadmin(currentUser) || myPjSubconcs.includes(sc);
        }

        function renderProjectUpdateView() {
            const container = document.getElementById('projectUpdateContainer');
            if (!container) return;

            const { allStudentsList = [], studentList = [], mentorsList = [], allTasks = [], checklistColsMap = {}, checklistRowMap = {}, pjMap = {} } = projectDataCache;
            const mentorMap = Object.fromEntries(mentorsList.map((m) => [m.id, m]));
            const isSuperStaff = isTrueSuperadmin(currentUser);
            const isAdminStaff = isAnyAdmin(currentUser);
            const poolStudents = (expectedRole === 'superadmin' || isAdminStaff) ? allStudentsList : studentList;

            // Tentukan default tab aktif hanya pada pemuatan awal (agar klik "Semua Bimbingan" = '' tidak tertimpa)
            let activeSc = projectChecklistState.subconc;
            if (activeSc === null || activeSc === undefined) {
                activeSc = (myPjSubconcs.length > 0 || expectedRole === 'superadmin')
                    ? (myPjSubconcs[0] || SUBCONCS[0])
                    : '';
                projectChecklistState.subconc = activeSc;
            }

            const isSpecificSc = SUBCONCS.includes(activeSc);
            const isGroup2D = activeSc === '__group_2d';
            const isGroup3D = activeSc === '__group_3d';
            const isUnassignedTab = activeSc === '__unassigned';
            const canEditActiveSc = isSpecificSc && canEditChecklistSubconc(activeSc);
            const isOwnPjActiveSc = isSpecificSc && myPjSubconcs.includes(activeSc);
            const canEditAnyInTab = isSpecificSc
                ? canEditActiveSc
                : (isSuperStaff || (isGroup2D ? myPjSubconcs.some((sc) => sc.startsWith('2D')) : (isGroup3D ? myPjSubconcs.some((sc) => sc.startsWith('3D')) : myPjSubconcs.length > 0)));

            const { eligible: eligibleTasksForTab, activeTaskId, activeTask } = resolveActiveChecklistTask(allTasks, activeSc);
            const activeTaskIdx = eligibleTasksForTab.findIndex((t) => t.id === activeTaskId);
            const activeTaskTitle = activeTask ? activeTask.title : 'Umum (Belum Ada Tugas Project)';

            const pjNamesForActiveSc = isSpecificSc
                ? mentorsList.filter((m) => Array.isArray(pjMap[m.id]) && pjMap[m.id].includes(activeSc)).map((m) => m.full_name)
                : [];

            // Helper cek siswa masuk tab yang dipilih (otomatis dari sub_concentration masing-masing siswa)
            const matchSubconcTab = (s, tabVal) => {
                const sc = s.sub_concentration || '';
                if (!tabVal) return true;
                if (tabVal === '__group_2d') return sc.startsWith('2D');
                if (tabVal === '__group_3d') return sc.startsWith('3D');
                if (tabVal === '__unassigned') return !sc;
                return sc === tabVal;
            };

            // Sumber siswa: PJ Subkon / Admin melihat seluruh siswa di subkon yang dipegangnya; pembimbing biasa melihat siswa bimbingan/kelasnya
            const studentSourceForTab = (tabVal) => {
                if (expectedRole === 'superadmin' || isAdminStaff) return allStudentsList;
                if (SUBCONCS.includes(tabVal) && myPjSubconcs.includes(tabVal)) return allStudentsList;
                return studentList;
            };

            // Jika tugas project dikhususkan untuk 1 sub-konsentrasi tertentu, filter siswa agar hanya siswa yang relevan dengan tugas itu
            const baseStudents = studentSourceForTab(activeSc).filter((s) => {
                if (!matchSubconcTab(s, activeSc)) return false;
                if (activeTask?.sub_concentration && !isSpecificSc && !isUnassignedTab) {
                    return s.sub_concentration === activeTask.sub_concentration;
                }
                return true;
            });

            const ckCls = projectChecklistState.className || '';
            const ckStFilter = projectChecklistState.statusFilter || 'all';
            const ckSearch = (projectChecklistState.search || '').trim().toLowerCase();
            const ckClasses = [...new Set(baseStudents.map((s) => s.class_name).filter(Boolean))].sort();

            const activeCols = isSpecificSc
                ? getChecklistColsForTask(checklistColsMap, activeSc, activeTaskId)
                : (isGroup2D
                    ? [...new Set(SUBCONCS.filter((sc) => sc.startsWith('2D')).flatMap((sc) => getChecklistColsForTask(checklistColsMap, sc, activeTaskId)))]
                    : (isGroup3D
                        ? [...new Set(SUBCONCS.filter((sc) => sc.startsWith('3D')).flatMap((sc) => getChecklistColsForTask(checklistColsMap, sc, activeTaskId)))]
                        : [...new Set(SUBCONCS.flatMap((sc) => getChecklistColsForTask(checklistColsMap, sc, activeTaskId)))]));

            const getStuCols = (s) => getChecklistColsForTask(checklistColsMap, s.sub_concentration || (isSpecificSc ? activeSc : ''), activeTaskId);
            const getStuEntry = (s) => {
                const rawRow = checklistRowMap[s.id];
                const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(checklistColsMap, s.sub_concentration || '', activeTaskId));
                return getChecklistEntryForTask(rawRow, activeTaskId, allowLegacy);
            };

            const filteredRows = baseStudents.filter((s) => {
                if (ckCls && s.class_name !== ckCls) return false;
                if (ckSearch) {
                    const hit = (s.full_name || '').toLowerCase().includes(ckSearch) ||
                        (s.username || '').toLowerCase().includes(ckSearch) ||
                        (s.class_name || '').toLowerCase().includes(ckSearch) ||
                        (s.sub_concentration || '').toLowerCase().includes(ckSearch);
                    if (!hit) return false;
                }
                const rowData = getStuEntry(s);
                const colsForStu = getStuCols(s);
                const doneCnt = colsForStu.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'done').length;
                const wipCnt = colsForStu.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'wip').length;
                const revCnt = colsForStu.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'revisi').length;
                if (ckStFilter === 'all_done') return colsForStu.length > 0 && doneCnt === colsForStu.length;
                if (ckStFilter === 'wip') return wipCnt > 0;
                if (ckStFilter === 'not_done') return doneCnt < colsForStu.length;
                if (ckStFilter === 'revisi') return revCnt > 0;
                return true;
            });

            let sumProgressPct = 0;
            const totalDoneAll = baseStudents.filter((s) => {
                const cols = getStuCols(s);
                const rowData = getStuEntry(s);
                const d = cols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'done').length;
                sumProgressPct += cols.length ? Math.round((d / cols.length) * 100) : 0;
                return cols.length > 0 && d === cols.length;
            }).length;
            const avgProgressPct = baseStudents.length ? Math.round(sumProgressPct / baseStudents.length) : 0;
            const totalWipAll = baseStudents.filter((s) => {
                const cols = getStuCols(s);
                const rowData = getStuEntry(s);
                return cols.some((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'wip');
            }).length;
            const totalRevisiAll = baseStudents.filter((s) => {
                const cols = getStuCols(s);
                const rowData = getStuEntry(s);
                return cols.some((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'revisi');
            }).length;
            const totalNotDoneAll = baseStudents.length - totalDoneAll;

            const unassignedCount = poolStudents.filter((s) => !s.sub_concentration).length;
            const count2D = poolStudents.filter((s) => (s.sub_concentration || '').startsWith('2D')).length;
            const count3D = poolStudents.filter((s) => (s.sub_concentration || '').startsWith('3D')).length;

            const subconcTabs = [
                ...(expectedRole === 'mentor' ? [{ val: '', label: `Semua ${staffScopeMode === 'homeroom' && myHomeroomClass ? myHomeroomClass : 'Bimbingan'}`, count: studentList.length, group: 'scope' }] : []),
                ...SUBCONCS.map((sc) => ({
                    val: sc,
                    label: `${sc}${myPjSubconcs.includes(sc) ? ' ★PJ' : ''}`,
                    count: studentSourceForTab(sc).filter((s) => s.sub_concentration === sc).length,
                    group: 'subconc'
                })),
                { val: '__group_2d', label: 'Semua 2D', count: count2D, group: 'combo' },
                { val: '__group_3d', label: 'Semua 3D', count: count3D, group: 'combo' },
                ...(unassignedCount > 0 ? [{ val: '__unassigned', label: '⚠️ Belum Ada Subkon', count: unassignedCount, group: 'warn' }] : [])
            ];

            container.innerHTML = `
                <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-x-clip">
                    <div class="p-4 sm:p-5 border-b border-[#EDF1F7] bg-[#F7FAFF] rounded-t-2xl space-y-4">
                        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div class="space-y-1">
                                <div class="flex flex-wrap items-center gap-2">
                                    <span class="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${canEditActiveSc ? 'bg-[#DCFCE7] text-[#15803D]' : (canEditAnyInTab ? 'bg-[#EAF4FF] text-[#0082E6]' : 'bg-slate-100 text-slate-600')}">
                                        ${isOwnPjActiveSc
                                            ? `✏️ Mode Edit PJ ${esc(activeSc)}`
                                            : (canEditActiveSc
                                                ? '✏️ Mode Edit Superadmin'
                                                : (isSpecificSc
                                                    ? `🔒 Hanya Baca (Khusus PJ ${esc(activeSc)})`
                                                    : (canEditAnyInTab
                                                        ? `✏️ Edit Khusus Subkon PJ Anda (${esc(myPjSubconcs.join(', ') || 'Superadmin')})`
                                                        : '👁️ Mode Pantau (Hanya Bisa Diedit oleh PJ Subkon)')))}
                                    </span>
                                    <span class="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-[#DCEBFF] text-[#0082E6]">Terpisah per Tugas Project</span>
                                    ${isSpecificSc ? `<span class="text-[11px] font-bold text-slate-500">PJ ${esc(activeSc)}: <strong class="text-[#1E293B]">${pjNamesForActiveSc.length ? esc(pjNamesForActiveSc.join(', ')) : 'Belum ditetapkan (atur di Akun & Plotting)'}</strong></span>` : ''}
                                </div>
                                <h3 class="text-base sm:text-lg font-extrabold text-[#1E293B]">📊 Project Update — ${esc(isSpecificSc ? activeSc : (isGroup2D ? 'Semua Subkon 2D' : (isGroup3D ? 'Semua Subkon 3D' : (isUnassignedTab ? 'Siswa Belum Ada Sub-Konsentrasi' : 'Semua Siswa'))))}</h3>
                                <p class="text-xs text-slate-500">
                                    Setiap <strong>Tugas Project</strong> memiliki tahapan Project Update, status (<strong>None / WIP / Revisi / Done</strong>), dan catatan revisinya sendiri secara real-time.
                                </p>
                            </div>
                            <div class="hidden md:flex flex-wrap items-center gap-2 shrink-0">
                                ${canEditAnyInTab ? `
                                <button type="button" onclick="downloadChecklistTemplateXlsx()"
                                    class="px-3.5 py-2 rounded-xl bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-xs font-bold transition cursor-pointer">
                                    📄 Download Format (.xlsx)
                                </button>
                                <label for="importChecklistXlsxInput"
                                    class="px-3.5 py-2 rounded-xl bg-[#FFF6D6] hover:bg-[#F7C200] text-[#9A6F00] hover:text-white text-xs font-bold transition cursor-pointer">
                                    📤 Import Spreadsheet (.xlsx)
                                </label>
                                <input id="importChecklistXlsxInput" type="file" accept=".xlsx,.xls,.csv" class="hidden" onchange="handleChecklistImportFile(this)" />` : ''}
                                <button type="button" onclick="exportChecklistXlsx()"
                                    class="px-3.5 py-2 rounded-xl bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-xs font-bold transition cursor-pointer">
                                    📥 Export Project Update (.xlsx)
                                </button>
                            </div>
                        </div>

                        <!-- Opsi Excel Ringkas khusus Layar HP (Tanpa Export di Mobile) -->
                        ${canEditAnyInTab ? `
                        <details class="md:hidden rounded-xl bg-white border border-[#DCEBFF] px-3.5 py-2.5">
                            <summary class="text-xs font-extrabold text-[#0082E6] cursor-pointer select-none flex items-center justify-between">
                                <span>📂 Opsi Excel (Format / Import)</span>
                                <span class="text-slate-400 text-[11px]">Ketuk ▾</span>
                            </summary>
                            <div class="pt-3 flex flex-col gap-2">
                                <button type="button" onclick="downloadChecklistTemplateXlsx()"
                                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#EAF4FF] text-[#0082E6] text-xs font-bold transition cursor-pointer text-center">
                                    📄 Download Format (.xlsx)
                                </button>
                                <label for="importChecklistXlsxInput"
                                    class="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF6D6] text-[#9A6F00] text-xs font-bold transition cursor-pointer text-center block">
                                    📤 Import Spreadsheet (.xlsx)
                                </label>
                            </div>
                        </details>` : ''}

                        ${canEditAnyInTab ? `
                        <div class="hidden md:flex rounded-xl bg-white/90 border border-[#DCEBFF] px-3.5 py-2.5 flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="font-extrabold text-[#0082E6]">📋 Format Kolom Excel:</span>
                                <code class="px-1.5 py-0.5 rounded bg-[#F3F6FB] font-mono text-[10.5px]">Nama Siswa</code>
                                <code class="px-1.5 py-0.5 rounded bg-[#F3F6FB] font-mono text-[10.5px]">Username</code>
                                <code class="px-1.5 py-0.5 rounded bg-[#F3F6FB] font-mono text-[10.5px]">Kelas</code>
                                <code class="px-1.5 py-0.5 rounded bg-[#F3F6FB] font-mono text-[10.5px]">Link Google Drive</code>
                                <code class="px-1.5 py-0.5 rounded bg-[#E7F9EE] text-[#15803D] font-mono text-[10.5px]">[Tahapan: None / WIP / Revisi / Done]</code>
                                <code class="px-1.5 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00] font-mono text-[10.5px]">Notes</code>
                            </div>
                            <span class="text-[10.5px] text-slate-400">Template &amp; impor otomatis mengikuti <strong>Tugas Project yang sedang dipilih</strong>.</span>
                        </div>` : ''}

                        <!-- Tab Otomatis per Sub-Konsentrasi + Grup 2D / 3D (Swipe Horizontal Mulus di HP) -->
                        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0 anitrack-xscroll">
                            ${subconcTabs.map((tab) => {
                                const active = activeSc === tab.val;
                                const pillCls = active
                                    ? 'bg-[#0095FF] text-white border-[#0095FF] shadow-sm'
                                    : (tab.group === 'warn'
                                        ? 'bg-[#FFF0F4] text-[#E11D48] border-[#FECDD6] hover:bg-[#FFE4E6]'
                                        : (tab.group === 'combo'
                                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0] hover:border-[#4CAF50]'
                                            : 'bg-white text-slate-600 border-[#E2E8F0] hover:border-[#0095FF]'));
                                return `
                                    <button type="button" onclick="setChecklistSubconc('${esc(tab.val)}')"
                                        class="px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${pillCls}">
                                        <span>${esc(tab.label)}</span>
                                        <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold num-tabular ${active ? 'bg-white/20 text-white' : 'bg-black/5'}">${tab.count}</span>
                                    </button>`;
                            }).join('')}
                        </div>

                        <!-- Pemilih Tugas Project (Setiap Tugas Project Punya Tahapan Project Update Tersendiri) -->
                        <div class="rounded-xl bg-white border border-[#D8E7E4] p-3 sm:p-3.5 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="flex flex-wrap items-center gap-2 min-w-0">
                                    <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#1D5E55]">📂 Pilih Tugas Project</span>
                                    <span class="text-[11px] font-semibold text-slate-400">(${eligibleTasksForTab.length} tugas tersedia)</span>
                                    ${activeTask?.due_date ? `<span class="text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#FFF6D6] text-[#9A6F00]">📅 Deadline: ${esc(formatDateOnly(activeTask.due_date))}</span>` : ''}
                                </div>
                                <button type="button" onclick="switchTab('projects')"
                                    class="px-2.5 py-1 rounded-lg bg-[#F0FDF9] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white border border-[#BBE9E2] text-[11px] font-bold transition cursor-pointer shrink-0">
                                    + Kelola / Buat Tugas Project
                                </button>
                            </div>
                            ${eligibleTasksForTab.length ? `
                            <div class="flex items-center gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0 anitrack-xscroll">
                                ${eligibleTasksForTab.map((t, ti) => {
                                    const isSel = t.id === activeTaskId;
                                    const stageShort = t.pipeline_stage === 'Pre-Production' ? 'Pre' : (t.pipeline_stage === 'Post-Production' ? 'Post' : 'Prod');
                                    const colCnt = isSpecificSc ? getChecklistColsForTask(checklistColsMap, activeSc, t.id).length : null;
                                    return `
                                        <button type="button" onclick="setChecklistTask('${esc(t.id)}')"
                                            class="px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${isSel ? 'bg-[#1D5E55] text-white border-[#1D5E55] shadow-sm' : 'bg-[#F8FAFC] text-slate-700 border-[#E2E8F0] hover:border-[#4CB6A7] hover:bg-[#F0FDF9]'}">
                                            <span class="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase ${isSel ? 'bg-white/20 text-white' : 'bg-[#E2F5F2] text-[#1D5E55]'}">${stageShort}</span>
                                            <span>${ti + 1}. ${esc(t.title)}</span>
                                            ${colCnt !== null ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold num-tabular ${isSel ? 'bg-white/20 text-white' : 'bg-black/5 text-slate-500'}">${colCnt} thp</span>` : ''}
                                        </button>`;
                                }).join('')}
                            </div>` : `
                            <div class="text-xs text-slate-500 bg-[#FAFBFD] rounded-lg px-3 py-2 border border-dashed border-[#CBD5E1]">
                                Belum ada Tugas Project untuk filter ini. Buat Tugas Project baru di menu <strong>Project Tracker</strong> agar setiap tugas memiliki tahapan Project Update-nya masing-masing.
                            </div>`}
                        </div>

                        <!-- Kelola Kolom Tahapan (Khusus PJ Subkon aktif / Admin, Terpisah per Tugas Project) -->
                        ${canEditActiveSc && isSpecificSc ? `
                        <div class="rounded-xl bg-white border border-[#DCEBFF] p-3.5 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <button type="button" onclick="toggleChecklistMobileCols()" class="md:hidden w-full flex items-center justify-between text-left cursor-pointer">
                                    <span class="text-xs font-extrabold text-[#0082E6]">⚙️ Kelola Tahapan: ${esc(activeTaskTitle)} (${activeCols.length} kolom)</span>
                                    <span class="text-xs font-bold text-slate-500">${projectChecklistState.mobileColsOpen ? 'Tutup ▲' : 'Atur ▾'}</span>
                                </button>
                                <div class="hidden md:block min-w-0">
                                    <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#0082E6]">✏️ Kelola Kolom Tahapan — ${esc(activeTaskTitle)} (${esc(activeSc)})</span>
                                    <p class="text-[10.5px] text-slate-400">Kolom tahapan ini khusus untuk tugas <strong>${esc(activeTaskTitle)}</strong>. Tambah, ubah nama (✎), urutkan (◀/▶), atau hapus sesuai rincian tugas ini.</p>
                                </div>
                                ${eligibleTasksForTab.length > 1 && activeTaskId ? `
                                <button type="button" onclick="copyChecklistColsFromAnotherTask('${esc(activeSc)}', '${esc(activeTaskId)}')"
                                    class="${projectChecklistState.mobileColsOpen ? 'inline-flex' : 'hidden md:inline-flex'} px-2.5 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-[11px] font-bold transition cursor-pointer shrink-0">
                                    📋 Salin Tahapan dari Tugas Lain
                                </button>` : ''}
                            </div>
                            <div class="${projectChecklistState.mobileColsOpen ? 'block' : 'hidden md:block'} space-y-2.5">
                                <div class="flex flex-wrap items-center gap-1.5">
                                    ${activeCols.map((col, ci) => `
                                        <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F7FAFF] border border-[#DCEBFF] text-xs font-bold text-[#1E293B]">
                                            ${ci > 0 ? `<button type="button" data-compact-btn onclick="moveChecklistColumn('${esc(activeSc)}', ${ci}, -1)" title="Geser ke kiri" class="text-slate-500 hover:text-[#0082E6] text-xs px-1 py-0.5 cursor-pointer">◀</button>` : ''}
                                            <span>${ci + 1}. ${esc(col)}</span>
                                            <button type="button" data-compact-btn onclick="renameChecklistColumn('${esc(activeSc)}', ${ci})" title="Ubah nama tahapan ini" class="text-slate-500 hover:text-[#0082E6] text-xs px-1 py-0.5 cursor-pointer">✎</button>
                                            ${ci < activeCols.length - 1 ? `<button type="button" data-compact-btn onclick="moveChecklistColumn('${esc(activeSc)}', ${ci}, 1)" title="Geser ke kanan" class="text-slate-500 hover:text-[#0082E6] text-xs px-1 py-0.5 cursor-pointer">▶</button>` : ''}
                                            ${activeCols.length > 1 ? `<button type="button" data-compact-btn onclick="removeChecklistColumn('${esc(activeSc)}', ${ci})" title="Hapus kolom tahapan ini" class="text-slate-500 hover:text-[#E11D48] font-extrabold px-1 py-0.5 cursor-pointer">✕</button>` : ''}
                                        </span>`).join('')}
                                </div>
                                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <input id="newChecklistColInput" type="text" placeholder="Tambah tahapan baru untuk ${esc(activeTaskTitle)}... (mis: Sketsa, Clean Lineart, Coloring, Render)"
                                        onkeydown="if(event.key==='Enter'){event.preventDefault();addChecklistColumn('${esc(activeSc)}');}"
                                        class="flex-1 px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                                    <button type="button" onclick="addChecklistColumn('${esc(activeSc)}')"
                                        class="px-4 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-bold transition cursor-pointer shrink-0">
                                        + Tambah Tahapan
                                    </button>
                                </div>
                            </div>
                        </div>` : ''}

                        <!-- 4 KPI Ringkasan -->
                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 num-tabular">
                            <div class="bg-white border border-[#DCEBFF] rounded-xl px-3.5 py-2.5 space-y-1">
                                <div class="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                    <span>Rata-rata Progres</span>
                                    <strong class="text-[#15803D]">${avgProgressPct}%</strong>
                                </div>
                                <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                    <div class="h-full bg-[#4CAF50] rounded-full transition-all duration-300" style="width:${avgProgressPct}%"></div>
                                </div>
                            </div>
                            <div class="bg-[#DCFCE7] border border-[#86EFAC] rounded-xl px-3.5 py-2">
                                <div class="text-[11px] font-semibold text-[#15803D]">✓ Semua Done</div>
                                <div class="text-lg font-extrabold text-[#15803D]">${totalDoneAll} / ${baseStudents.length}</div>
                            </div>
                            <div class="bg-[#FFF6D6] border border-[#FDE68A] rounded-xl px-3.5 py-2">
                                <div class="text-[11px] font-semibold text-[#B45309]">⏳ Sedang WIP</div>
                                <div class="text-lg font-extrabold text-[#B45309]">${totalWipAll} siswa</div>
                            </div>
                            <div class="bg-[#FFF0F4] border border-[#FECDD6] rounded-xl px-3.5 py-2">
                                <div class="text-[11px] font-semibold text-[#E11D48]">! Ada Revisi</div>
                                <div class="text-lg font-extrabold text-[#E11D48]">${totalRevisiAll} siswa</div>
                            </div>
                        </div>

                        <!-- Toolbar Filter (Rapi 2-Kolom + Full-Width Search di HP) -->
                        <div class="grid grid-cols-2 md:flex md:flex-wrap items-center gap-2">
                            <select onchange="setChecklistClass(this.value)" class="w-full md:w-auto px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0095FF]">
                                <option value="">Semua Kelas</option>
                                ${ckClasses.map((c) => `<option value="${esc(c)}" ${ckCls === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                            </select>
                            <select onchange="setChecklistStatusFilter(this.value)" class="w-full md:w-auto px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0095FF]">
                                <option value="all" ${ckStFilter === 'all' ? 'selected' : ''}>Semua (${baseStudents.length})</option>
                                <option value="not_done" ${ckStFilter === 'not_done' ? 'selected' : ''}>Belum Tuntas (${totalNotDoneAll})</option>
                                <option value="wip" ${ckStFilter === 'wip' ? 'selected' : ''}>WIP (${totalWipAll})</option>
                                <option value="revisi" ${ckStFilter === 'revisi' ? 'selected' : ''}>Revisi (${totalRevisiAll})</option>
                                <option value="all_done" ${ckStFilter === 'all_done' ? 'selected' : ''}>Done (${totalDoneAll})</option>
                            </select>
                            <input id="checklistSearchInp" type="text" value="${esc(projectChecklistState.search)}" oninput="setChecklistSearch(this.value)"
                                placeholder="🔍 Cari nama siswa / kelas / subkon..."
                                class="col-span-2 md:flex-1 md:min-w-[180px] md:max-w-xs w-full px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs focus:outline-none focus:border-[#0095FF]" />
                            <button type="button" onclick="toggleChecklistCompactCols()"
                                class="hidden md:inline-flex px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${projectChecklistState.compactCols ? 'bg-[#EAF4FF] border-[#CBE5FF] text-[#0082E6] hover:bg-[#0095FF] hover:text-white' : 'bg-white border-[#E2E8F0] text-slate-600 hover:border-[#0095FF]'}">
                                ${projectChecklistState.compactCols ? '📊 Tampilkan Kolom Detail (WA/Drive/Pembimbing)' : '⚡ Mode Ringkas (Fokus STATUS)'}
                            </button>
                            <div class="col-span-2 md:hidden flex items-center justify-between gap-2 pt-0.5">
                                <span class="text-xs font-semibold text-slate-500 num-tabular">${filteredRows.length} siswa • ketuk kartu untuk edit</span>
                                <button type="button" onclick="toggleChecklistMobileViewMode()"
                                    class="px-3 py-1.5 rounded-xl bg-white border border-[#DCEBFF] text-[#0082E6] text-xs font-bold cursor-pointer shrink-0">
                                    ${projectChecklistState.mobileViewMode === 'table' ? '📱 Mode Kartu' : '📊 Mode Tabel'}
                                </button>
                            </div>
                            <span class="hidden md:inline ml-auto text-[11px] font-semibold text-slate-400 num-tabular">${filteredRows.length} siswa ditampilkan</span>
                        </div>
                    </div>

                    ${(() => {
                        const orderedGroups = [];
                        if (!isSpecificSc && !isUnassignedTab) {
                            const bySc = {};
                            filteredRows.forEach((s) => {
                                const k = s.sub_concentration || 'Belum Ada Sub-Konsentrasi';
                                if (!bySc[k]) bySc[k] = [];
                                bySc[k].push(s);
                            });
                            const scOrder = [...SUBCONCS, ...Object.keys(bySc).filter((k) => !SUBCONCS.includes(k))];
                            scOrder.forEach((k) => {
                                if (bySc[k]?.length) orderedGroups.push({ label: k, rows: bySc[k] });
                            });
                        } else if (filteredRows.length) {
                            orderedGroups.push({ label: '', rows: filteredRows });
                        }

                        const renderMobileStudentCard = (s) => {
                            const rowData = getStuEntry(s);
                            const stuSubconc = s.sub_concentration || '';
                            const stuCanEdit = canEditChecklistSubconc(stuSubconc);
                            const stuCols = getStuCols(s);
                            const doneCount = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'done').length;
                            const wipCount = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'wip').length;
                            const revCount = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'revisi').length;
                            const progPct = stuCols.length ? Math.round((doneCount / stuCols.length) * 100) : 0;
                            const mentorObj = s.mentor_id ? mentorMap[s.mentor_id] : null;
                            const notDoneList = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) !== 'done');
                            const waTaskLabel = activeTask ? `"${activeTask.title}" (${stuSubconc || 'Animasi'})` : `(${stuSubconc || 'Animasi'})`;
                            const waText = notDoneList.length
                                ? `Halo ${s.full_name}, update Project Update ${waTaskLabel} — tahapan yang belum Done: ${notDoneList.join(', ')}.${rowData.notes ? ` Notes: ${rowData.notes}` : ''} Mohon segera dilengkapi di Folder Google Drive ya.`
                                : `Halo ${s.full_name}, selamat! Semua tahapan Project Update ${waTaskLabel} kamu sudah Done (100%) ✓`;
                            const isOpen = projectChecklistState.openMobileStudentId === s.id;

                            const activePillMap = {
                                none: 'bg-slate-600 text-white border-slate-600 shadow-xs',
                                wip: 'bg-[#F59E0B] text-white border-[#F59E0B] shadow-xs',
                                revisi: 'bg-[#E11D48] text-white border-[#E11D48] shadow-xs',
                                done: 'bg-[#16A34A] text-white border-[#16A34A] shadow-xs'
                            };

                            return `
                                <div class="rounded-2xl bg-white border ${isOpen ? 'border-[#0095FF] ring-2 ring-[#0095FF]/15 shadow-md' : 'border-[#E8EEF6] shadow-xs'} overflow-hidden transition">
                                    <!-- Header Kartu Siswa (Ketuk untuk Buka/Tutup Editor 1-Tap) -->
                                    <button type="button" onclick="toggleMobileChecklistStudent('${s.id}')"
                                        class="w-full text-left p-3.5 space-y-2.5 cursor-pointer bg-white">
                                        <div class="flex items-start justify-between gap-2.5">
                                            <div class="min-w-0 flex-1">
                                                <div class="font-extrabold text-[15px] text-[#1E293B] leading-snug">${esc(s.full_name)}</div>
                                                <div class="flex flex-wrap items-center gap-1.5 mt-1">
                                                    <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#F1F5F9] text-slate-600">${esc(s.class_name || '-')}</span>
                                                    <span class="text-xs font-bold ${stuSubconc ? 'text-[#0082E6]' : 'text-[#E11D48]'}">${esc(stuSubconc || 'Belum ada subkon')}</span>
                                                    ${revCount > 0 ? `<span class="px-2 py-0.5 rounded-md bg-[#FFF0F4] text-[#E11D48] text-xs font-extrabold">! ${revCount} Revisi</span>` : ''}
                                                    ${wipCount > 0 ? `<span class="px-2 py-0.5 rounded-md bg-[#FFF6D6] text-[#B45309] text-xs font-extrabold">⏳ ${wipCount} WIP</span>` : ''}
                                                </div>
                                            </div>
                                            <span class="px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 ${isOpen ? 'bg-[#1E293B] text-white' : (stuCanEdit ? 'bg-[#EAF4FF] text-[#0082E6]' : 'bg-[#F1F5F9] text-slate-600')}">
                                                ${isOpen ? 'Tutup ▲' : (stuCanEdit ? '✏️ Edit' : 'Detail ▾')}
                                            </span>
                                        </div>

                                        <div class="space-y-1 num-tabular">
                                            <div class="flex items-center justify-between text-xs font-bold">
                                                <span class="${progPct === 100 ? 'text-[#15803D]' : 'text-slate-600'}">${doneCount}/${stuCols.length} tahapan Done</span>
                                                <span class="font-mono ${progPct === 100 ? 'text-[#15803D]' : 'text-slate-600'}">${progPct}%</span>
                                            </div>
                                            <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                                <div class="h-full rounded-full transition-all duration-300" style="width:${progPct}%;background:#4CAF50;"></div>
                                            </div>
                                        </div>

                                        ${!isOpen && rowData.notes ? `<div class="text-xs text-slate-500 truncate bg-[#FAFBFD] rounded-lg px-2.5 py-1.5 border border-[#EDF1F7]">📝 ${esc(rowData.notes)}</div>` : ''}
                                    </button>

                                    ${isOpen ? `
                                    <!-- Panel Editor 1-Tap khusus Smartphone -->
                                    <div class="px-3.5 pb-4 pt-3 border-t border-[#EDF1F7] bg-[#FAFBFD] space-y-3.5">
                                        <!-- Info Pembimbing & Tombol Cepat -->
                                        <div class="space-y-2">
                                            ${mentorObj ? `<div class="text-xs text-slate-500">Pembimbing: <strong class="text-[#1E293B]">${esc(mentorObj.full_name)}</strong></div>` : ''}
                                            <div class="flex flex-wrap items-center gap-2">
                                                ${s.project_drive_url
                                                    ? `<a href="${esc(s.project_drive_url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#EAF4FF] text-[#0082E6] text-xs font-bold">📁 Drive ↗</a>`
                                                    : ''}
                                                ${stuCanEdit ? `<button type="button" onclick="editStudentDriveQuick('${s.id}', '${esc(s.full_name)}')" class="px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-slate-600 text-xs font-bold cursor-pointer">✎ ${s.project_drive_url ? 'Ubah Drive' : 'Isi Link Drive'}</button>` : ''}
                                                ${renderWhatsappLink(s.whatsapp_number, true, waText)}
                                                <button type="button" onclick="printStudentReportPdf('${s.id}')" class="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#E2F5F2] text-[#1D5E55] text-xs font-bold cursor-pointer">🖨️ PDF</button>
                                            </div>
                                        </div>

                                        <!-- Daftar Tahapan: Cukup 1 Ketuk Tombol Status (Tanpa Scroll Samping!) -->
                                        <div class="space-y-2.5">
                                            <div class="flex items-center justify-between gap-2">
                                                <span class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Status Tahapan (Ketuk 1x)</span>
                                                ${stuCanEdit && doneCount < stuCols.length ? `
                                                <button type="button" onclick="markAllChecklistDone('${s.id}')"
                                                    class="px-2.5 py-1.5 rounded-xl bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] text-xs font-extrabold cursor-pointer">
                                                    ✅ Semua Done
                                                </button>` : ''}
                                            </div>

                                            ${stuCols.map((col, idx) => {
                                                const stVal = normalizeChecklistStatus(rowData.items?.[col]);
                                                const stOpt = CHECKLIST_STATUS_OPTIONS.find((o) => o.value === stVal) || CHECKLIST_STATUS_OPTIONS[0];
                                                const stageNote = String(rowData.item_notes?.[col] || '').trim();
                                                const showStageNoteBox = stVal === 'revisi' || Boolean(stageNote);
                                                return `
                                                    <div class="rounded-xl bg-white border ${stVal === 'revisi' ? 'border-[#FECDD6] ring-1 ring-[#FFF0F4]' : 'border-[#E8EEF6]'} p-3 space-y-2.5">
                                                        <div class="flex items-center justify-between gap-2">
                                                            <div class="font-bold text-sm text-[#1E293B] leading-snug">${idx + 1}. ${esc(col)}</div>
                                                            <span class="px-2 py-0.5 rounded-lg border text-xs font-extrabold shrink-0 ${stOpt.cls}">${stOpt.label}</span>
                                                        </div>
                                                        ${stuCanEdit ? `
                                                        <div class="grid grid-cols-4 gap-1.5">
                                                            ${CHECKLIST_STATUS_OPTIONS.map((o) => {
                                                                const activeBtn = stVal === o.value;
                                                                return `
                                                                    <button type="button" onclick="updateChecklistCell('${s.id}', '${encodeURIComponent(col)}', '${o.value}')"
                                                                        class="py-2 px-1 rounded-xl border text-xs font-extrabold text-center transition cursor-pointer ${activeBtn ? activePillMap[o.value] : 'bg-[#F8FAFC] text-slate-600 border-[#E2E8F0] hover:border-[#0095FF]'}">
                                                                        ${o.label}
                                                                    </button>`;
                                                            }).join('')}
                                                        </div>` : ''}
                                                        ${showStageNoteBox ? `
                                                        <div class="rounded-xl bg-[#FFF5F7] border border-[#FECDD6] p-2.5 space-y-2">
                                                            <label for="ckStageNoteMob_${s.id}_${idx}" class="block text-xs font-extrabold text-[#BE123C]">
                                                                🔴 Catatan Revisi — ${esc(col)}
                                                            </label>
                                                            ${stuCanEdit ? `
                                                                <textarea id="ckStageNoteMob_${s.id}_${idx}" rows="2"
                                                                    placeholder="Tulis bagian yang perlu direvisi pada tahapan ${esc(col)}..."
                                                                    class="w-full px-3 py-2 bg-white border border-[#FECDD6] rounded-xl text-sm text-[#1E293B] focus:outline-none focus:border-[#E11D48]">${esc(stageNote)}</textarea>
                                                                <button type="button" onclick="saveChecklistStageNote('${s.id}', '${encodeURIComponent(col)}', 'ckStageNoteMob_${s.id}_${idx}', this)"
                                                                    class="w-full py-2 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold transition cursor-pointer">
                                                                    💾 Simpan Catatan Revisi
                                                                </button>` : `
                                                                <div class="text-xs font-semibold text-[#9F1239] leading-relaxed">${esc(stageNote || 'Perlu revisi (belum ada detail catatan)')}</div>`}
                                                        </div>` : ''}
                                                    </div>`;
                                            }).join('')}
                                        </div>

                                        <!-- Notes / Catatan PJ -->
                                        <div class="rounded-xl bg-white border border-[#E8EEF6] p-3 space-y-2">
                                            <label for="ckNoteMob_${s.id}" class="block text-xs font-extrabold text-slate-600">📝 Notes / Catatan PJ Subkon</label>
                                            ${stuCanEdit ? `
                                                <textarea id="ckNoteMob_${s.id}" rows="2" placeholder="Tulis catatan revisi atau progres untuk siswa..."
                                                    class="w-full px-3 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-sm focus:bg-white focus:outline-none focus:border-[#0095FF]">${esc(rowData.notes || '')}</textarea>
                                                <button type="button" onclick="saveChecklistNote('${s.id}', this, 'ckNoteMob_${s.id}')"
                                                    class="w-full py-2.5 px-4 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-sm font-bold shadow-blueGlow transition cursor-pointer">
                                                    💾 Simpan Catatan
                                                </button>` : `
                                                <div class="text-sm leading-relaxed ${rowData.notes ? 'text-slate-700' : 'text-slate-400 italic'}">${esc(rowData.notes || 'Belum ada catatan')}</div>`}
                                            ${rowData.updated_at ? `<div class="text-xs text-slate-400">Terakhir diubah: ${esc(rowData.updated_by || 'PJ')} • ${esc(formatDateTime(rowData.updated_at))}</div>` : ''}
                                        </div>
                                    </div>` : ''}
                                </div>`;
                        };

                        const showMobileCards = projectChecklistState.mobileViewMode !== 'table';
                        const mobileCardsHtml = `
                            <div id="checklistMobileCards" class="${showMobileCards ? 'md:hidden' : 'hidden'} p-3 space-y-3 bg-[#F3F6FB]/70">
                                ${orderedGroups.length ? orderedGroups.map((grp) => `
                                    ${grp.label ? `
                                    <div class="flex items-center justify-between gap-2 px-1 pt-1">
                                        <span class="text-xs font-extrabold text-[#0082E6]">📌 ${esc(grp.label)} (${grp.rows.length})</span>
                                        ${SUBCONCS.includes(grp.label) ? `<button type="button" onclick="setChecklistSubconc('${esc(grp.label)}')" class="text-xs font-bold text-[#0082E6] underline cursor-pointer">Buka Tab →</button>` : ''}
                                    </div>` : ''}
                                    ${grp.rows.map(renderMobileStudentCard).join('')}
                                `).join('') : `<div class="p-8 text-center text-sm text-slate-400 bg-white rounded-2xl border border-[#EDF1F7]">${isUnassignedTab ? 'Semua siswa sudah memiliki Sub-Konsentrasi ✓' : 'Belum ada siswa pada filter ini.'}</div>`}
                            </div>`;

                        const desktopTableWrapClass = showMobileCards ? 'hidden md:block' : 'block';

                        return `
                    ${mobileCardsHtml}

                    <!-- Info Singkat Geser Kanan/Kiri (Khusus Desktop / Mode Tabel) -->
                    <div id="checklistNavBar" class="${desktopTableWrapClass} sticky top-[64px] sm:top-[68px] z-20 px-4 py-2 bg-[#FAFBFD]/95 backdrop-blur border-b border-[#EDF1F7]">
                        <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span class="inline-flex items-center gap-1.5 font-medium">
                                <span class="text-[#0082E6] font-extrabold">↔</span>
                                <span class="hidden md:inline">Geser kanan/kiri: tahan <kbd class="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[10.5px] font-bold text-[#1E293B] shadow-2xs">Shift</kbd> + <strong>Scroll mouse</strong>, seret tabel, atau geser scrollbar di bawah</span>
                                <span class="md:hidden">Geser tabel ke kiri/kanan, atau beralih ke <strong>📱 Mode Kartu</strong> di atas agar lebih mudah diedit di HP.</span>
                            </span>
                        </div>
                    </div>

                    <!-- Tabel Project Update 2-Tingkat (Teks & Cell Lega, Header & Kolom Siswa Terkunci, Mulus Slide Kiri-Kanan) -->
                    <div id="checklistTableScroll" class="${desktopTableWrapClass} anitrack-xscroll overflow-auto max-h-[75vh] relative cursor-grab">
                        ${(() => {
                            const compact = projectChecklistState.compactCols !== false;
                            const totalColSpan = activeCols.length + (compact ? 3 : 7);
                            const baseFixedPx = 265 + 132 + (compact ? 0 : (92 + 140 + 135 + 150));
                            const stageColPx = 156;
                            const notesMinPx = 380;
                            const tableMinPx = baseFixedPx + (activeCols.length * stageColPx) + notesMinPx;

                            let globalRowIdx = 0;
                            const renderStudentRow = (s) => {
                                globalRowIdx++;
                                const rowData = getStuEntry(s);
                                const stuSubconc = s.sub_concentration || '';
                                const stuCanEdit = canEditChecklistSubconc(stuSubconc);
                                const stuCols = getStuCols(s);
                                const stuColsSet = new Set(stuCols);
                                const doneCount = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) === 'done').length;
                                const progPct = stuCols.length ? Math.round((doneCount / stuCols.length) * 100) : 0;
                                const mentorObj = s.mentor_id ? mentorMap[s.mentor_id] : null;
                                const notDoneList = stuCols.filter((c) => normalizeChecklistStatus(rowData.items?.[c]) !== 'done');
                                const waTaskLabel = activeTask ? `"${activeTask.title}" (${stuSubconc || 'Animasi'})` : `(${stuSubconc || 'Animasi'})`;
                                const waText = notDoneList.length
                                    ? `Halo ${s.full_name}, update Project Update ${waTaskLabel} — tahapan yang belum Done: ${notDoneList.join(', ')}.${rowData.notes ? ` Notes: ${rowData.notes}` : ''} Mohon segera dilengkapi di Folder Google Drive ya.`
                                    : `Halo ${s.full_name}, selamat! Semua tahapan Project Update ${waTaskLabel} kamu sudah Done (100%) ✓`;

                                return `
                                    <tr class="hover:bg-[#F8FBFF] align-middle">
                                        <td class="ck-sticky-col py-3 px-3.5 sticky left-0 bg-white z-10 border-r border-[#EDF1F7]">
                                            <div class="min-w-0">
                                                <div class="font-bold text-[13.5px] text-[#1E293B] truncate leading-snug" title="${esc(s.full_name)}">${esc(s.full_name)}</div>
                                                <div class="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                                                    <span class="font-mono font-bold px-2 py-0.5 rounded-md bg-[#F1F5F9] text-slate-600 leading-tight">${esc(s.class_name || '-')}</span>
                                                    ${!isSpecificSc ? `<span class="font-semibold truncate max-w-[115px] ${stuSubconc ? 'text-[#0082E6]' : 'text-[#E11D48]'}">${esc(stuSubconc || 'Tanpa subkon')}</span>` : ''}
                                                    ${compact ? `
                                                    ${s.project_drive_url
                                                        ? `<a href="${esc(s.project_drive_url)}" target="_blank" rel="noopener noreferrer" title="Buka Folder Google Drive" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white font-bold leading-tight transition">📁 Drive</a>`
                                                        : ''}
                                                    ${stuCanEdit ? `<button type="button" onclick="editStudentDriveQuick('${s.id}', '${esc(s.full_name)}')" title="Ubah / Isi Link Drive" class="px-1.5 py-0.5 rounded-md bg-[#F3F6FB] hover:bg-[#E2E8F0] text-slate-500 font-bold leading-tight cursor-pointer">✎</button>` : ''}
                                                    ${renderWhatsappLink(s.whatsapp_number, true, waText)}` : ''}
                                                    <button type="button" onclick="printStudentReportPdf('${s.id}')" title="Cetak PDF Rapor Siswa"
                                                        class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white font-bold leading-tight transition cursor-pointer">🖨️ PDF</button>
                                                </div>
                                            </div>
                                        </td>
                                        ${compact ? '' : `
                                        <td class="py-3 px-2.5 text-center border-r border-[#F1F5F9]">
                                            <span class="font-mono text-xs font-bold px-2 py-1 rounded-md bg-[#F1F5F9] text-slate-600 whitespace-nowrap">${esc(s.class_name || '-')}</span>
                                        </td>`}
                                        <td class="py-3 px-3 border-r border-[#F1F5F9] num-tabular">
                                            <div class="flex items-center justify-between text-xs font-bold mb-1">
                                                <span class="${progPct === 100 ? 'text-[#15803D]' : 'text-slate-600'}">${doneCount}/${stuCols.length}</span>
                                                <span class="font-mono ${progPct === 100 ? 'text-[#15803D]' : 'text-slate-500'}">${progPct}%</span>
                                            </div>
                                            <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
                                                <div class="h-full rounded-full transition-all duration-300" style="width:${progPct}%;background:#4CAF50;"></div>
                                            </div>
                                        </td>
                                        ${compact ? '' : `
                                        <td class="py-3 px-2.5 border-r border-[#F1F5F9] truncate text-xs">
                                            ${renderWhatsappLink(s.whatsapp_number, false, waText)}
                                        </td>
                                        <td class="py-3 px-2.5 border-r border-[#F1F5F9]">
                                            <div class="flex items-center gap-1.5">
                                                ${s.project_drive_url
                                                    ? `<a href="${esc(s.project_drive_url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.project_drive_url)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-xs font-bold transition whitespace-nowrap">📁 Drive ↗</a>`
                                                    : `<span class="text-xs text-slate-400 italic">Belum</span>`}
                                                ${stuCanEdit ? `<button type="button" onclick="editStudentDriveQuick('${s.id}', '${esc(s.full_name)}')" title="Ubah / isi Link Google Drive siswa" class="px-2 py-1 rounded-md bg-[#F3F6FB] hover:bg-[#E2E8F0] text-slate-500 text-xs font-bold cursor-pointer">✎</button>` : ''}
                                            </div>
                                        </td>
                                        <td class="py-3 px-2.5 text-xs text-slate-600 border-r border-[#F1F5F9] truncate">
                                            ${mentorObj ? `<span class="font-semibold">${esc(mentorObj.full_name)}</span>` : `<span class="text-slate-300">-</span>`}
                                        </td>`}
                                        ${activeCols.map((col) => {
                                            if (!stuColsSet.has(col)) return `<td class="py-3 px-2 text-center text-slate-300 text-sm border-r border-[#F1F5F9]">·</td>`;
                                            const stVal = normalizeChecklistStatus(rowData.items?.[col]);
                                            const stOpt = CHECKLIST_STATUS_OPTIONS.find((o) => o.value === stVal) || CHECKLIST_STATUS_OPTIONS[0];
                                            const stageNote = String(rowData.item_notes?.[col] || '').trim();
                                            const shortNote = stageNote.length > 24 ? `${stageNote.slice(0, 24)}…` : stageNote;
                                            if (stuCanEdit) {
                                                return `
                                                    <td class="py-2.5 px-2.5 text-center border-r border-[#F1F5F9] space-y-1">
                                                        <select onchange="updateChecklistCell('${s.id}', '${encodeURIComponent(col)}', this.value, this)"
                                                            class="w-full max-w-[126px] mx-auto block px-2.5 py-2 rounded-xl border text-xs font-extrabold text-center cursor-pointer focus:outline-none ${stOpt.cls}">
                                                            ${CHECKLIST_STATUS_OPTIONS.map((o) => `<option value="${o.value}" ${stVal === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                                                        </select>
                                                        ${(stVal === 'revisi' || stageNote) ? `
                                                        <button type="button" onclick="openChecklistStageNoteModal('${s.id}', '${encodeURIComponent(col)}')"
                                                            title="${esc(stageNote || 'Klik untuk tulis catatan revisi tahapan ini')}"
                                                            class="max-w-[132px] mx-auto block truncate px-2 py-0.5 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${stageNote ? 'bg-[#FFF0F4] border-[#FECDD6] text-[#BE123C] hover:bg-[#FFE4EC]' : 'bg-white border-dashed border-[#FDA4AF] text-[#E11D48] hover:bg-[#FFF5F7]'}">
                                                            ${stageNote ? `📝 ${esc(shortNote)}` : '+ Catatan Revisi'}
                                                        </button>` : ''}
                                                    </td>`;
                                            }
                                            return `
                                                <td class="py-2.5 px-2.5 text-center border-r border-[#F1F5F9] space-y-1">
                                                    <span class="inline-block min-w-[82px] px-3 py-1.5 rounded-xl border text-xs font-extrabold ${stOpt.cls}">${stOpt.label}</span>
                                                    ${stageNote ? `<div title="${esc(stageNote)}" class="max-w-[132px] mx-auto truncate text-[10.5px] font-semibold text-[#BE123C] bg-[#FFF5F7] rounded-md px-1.5 py-0.5">📝 ${esc(shortNote)}</div>` : ''}
                                                </td>`;
                                        }).join('')}
                                        <td class="py-3 px-3.5">
                                            ${stuCanEdit ? `
                                                <div class="flex items-center gap-2">
                                                    <input id="ckNote_${s.id}" type="text" value="${esc(rowData.notes || '')}" placeholder="Tulis catatan PJ Subkon..."
                                                        onkeydown="if(event.key==='Enter'){saveChecklistNote('${s.id}');}"
                                                        class="flex-1 min-w-0 px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-[13px] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                                                    <button type="button" onclick="saveChecklistNote('${s.id}', this)"
                                                        class="px-3.5 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-bold transition cursor-pointer shrink-0">
                                                        Simpan
                                                    </button>
                                                </div>` : `
                                                <div class="text-[13px] leading-relaxed ${rowData.notes ? 'text-slate-700' : 'text-slate-300 italic'}">${esc(rowData.notes || 'Belum ada catatan')}</div>`}
                                            ${rowData.updated_at ? `<div class="text-[11px] text-slate-400 mt-1">Update: ${esc(rowData.updated_by || 'PJ')} • ${esc(formatDateTime(rowData.updated_at))}</div>` : ''}
                                        </td>
                                    </tr>`;
                            };

                            return `
                        <table id="checklistMainTable" class="table-fixed text-left border-collapse text-sm" style="width: max(100%, ${tableMinPx}px);">
                            <colgroup>
                                <col style="width: 265px;" />
                                ${compact ? '' : '<col style="width: 92px;" />'}
                                <col style="width: 132px;" />
                                ${compact ? '' : '<col style="width: 140px;" /><col style="width: 135px;" /><col style="width: 150px;" />'}
                                ${activeCols.map(() => `<col style="width: ${stageColPx}px;" />`).join('')}
                                <col />
                            </colgroup>
                            <thead class="sticky top-0 z-20 shadow-[0_1px_0_#E2E8F0]">
                                <tr class="border-b border-[#E2E8F0] bg-[#F7FAFF] text-xs font-extrabold uppercase tracking-wider text-slate-500 text-center">
                                    <th rowspan="2" class="ck-sticky-col py-3 px-3.5 sticky left-0 bg-[#F7FAFF] z-30 border-r border-[#DCE5F2] text-center align-middle">Siswa</th>
                                    ${compact ? '' : '<th rowspan="2" class="py-3 px-2.5 text-center align-middle bg-[#F7FAFF] border-r border-[#EDF1F7]">Kelas</th>'}
                                    <th rowspan="2" class="py-3 px-3 text-center align-middle bg-[#F7FAFF] border-r border-[#EDF1F7]">Progress</th>
                                    ${compact ? '' : `
                                    <th rowspan="2" class="py-3 px-2.5 text-center align-middle bg-[#F7FAFF] border-r border-[#EDF1F7]">No. HP / WA</th>
                                    <th rowspan="2" class="py-3 px-2.5 text-center align-middle bg-[#F7FAFF] border-r border-[#EDF1F7]">Link Drive</th>
                                    <th rowspan="2" class="py-3 px-2.5 text-center align-middle bg-[#F7FAFF] border-r border-[#EDF1F7]">Pembimbing</th>`}
                                    <th id="checklistStatusGroupTh" colspan="${activeCols.length}" class="py-2 px-3 text-center align-middle bg-[#E3F6F3] text-[#1D5E55] border-b border-r border-[#BBE9E2]">STATUS${activeTask ? ` — ${esc(activeTask.title)}` : ''}</th>
                                    <th rowspan="2" class="py-3 px-3.5 text-center align-middle bg-[#F7FAFF]">Notes / Catatan PJ</th>
                                </tr>
                                <tr class="border-b border-[#E2E8F0] bg-[#F2FBF9] text-xs font-bold text-[#1D5E55]">
                                    ${activeCols.map((col, ci) => `
                                        <th class="py-2.5 px-2.5 text-center bg-[#F2FBF9] border-r border-[#DCEEEB] leading-snug">
                                            <div class="inline-flex items-center justify-center gap-1 max-w-full">
                                                <span class="line-clamp-2" title="${esc(col)}">${esc(col)}</span>
                                                ${canEditActiveSc && isSpecificSc ? `<button type="button" onclick="renameChecklistColumn('${esc(activeSc)}', ${ci})" title="Ubah nama tahapan ini" class="text-[#1D5E55]/60 hover:text-[#0082E6] text-xs cursor-pointer shrink-0">✎</button>` : ''}
                                            </div>
                                        </th>`).join('')}
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-[#F1F5F9]">
                                ${orderedGroups.length ? orderedGroups.map((grp) => `
                                    ${grp.label ? `
                                    <tr class="bg-[#F0F7FF] border-t border-b border-[#DCEBFF]">
                                        <td class="ck-sticky-col sticky left-0 z-10 bg-[#F0F7FF] py-2.5 px-3.5 font-extrabold text-xs text-[#0082E6] border-r border-[#DCEBFF]">
                                            📌 ${esc(grp.label)} (${grp.rows.length})
                                        </td>
                                        <td colspan="${totalColSpan - 1}" class="py-2.5 px-3.5 text-xs text-slate-500">
                                            ${SUBCONCS.includes(grp.label) ? `<button type="button" onclick="setChecklistSubconc('${esc(grp.label)}')" class="font-bold text-[#0082E6] hover:underline cursor-pointer">Buka tab khusus ${esc(grp.label)} →</button>` : ''}
                                        </td>
                                    </tr>` : ''}
                                    ${grp.rows.map(renderStudentRow).join('')}
                                `).join('') : `<tr><td colspan="${totalColSpan}" class="p-8 text-center text-sm text-slate-400">${isUnassignedTab ? 'Semua siswa sudah memiliki Sub-Konsentrasi ✓' : 'Belum ada siswa pada Sub-Konsentrasi ini. Begitu siswa memiliki Sub-Konsentrasi di menu Plotting, barisnya akan muncul otomatis di sini.'}</td></tr>`}
                            </tbody>
                        </table>`;
                        })()}
                    </div>`;
                    })()}
                </div>`;
            initChecklistScrollSync();
        }
        global.renderProjectUpdateView = renderProjectUpdateView;

        global.setProjectViewMode = function (mode) {
            if (mode === 'checklist') {
                global.switchTab('project-update');
                return;
            }
            if (mode === 'weekly') mode = 'tasks';
            projectViewMode = mode;
            renderProjectTrackerBody();
        };

        global.setProjectReviewStatus = function (st) {
            projectReviewState.status = st;
            projectReviewState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectReviewClass = function (cls) {
            projectReviewState.className = cls;
            projectReviewState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectReviewSearch = function (q) {
            projectReviewState.search = q;
            projectReviewState.page = 1;
            renderProjectTrackerBody();
            const inp = document.getElementById('projReviewSearchInp');
            if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
        };

        global.setProjectReviewPage = function (p) {
            projectReviewState.page = Math.max(1, p);
            renderProjectTrackerBody();
        };

        global.setProjectMatrixClass = function (cls) {
            projectMatrixState.className = cls;
            projectMatrixState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectMatrixSearch = function (q) {
            projectMatrixState.search = q;
            projectMatrixState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectMatrixPage = function (p) {
            projectMatrixState.page = Math.max(1, p);
            renderProjectTrackerBody();
        };

        global.toggleProjectMatrixOnlyIssues = function () {
            projectMatrixState.onlyIssues = !projectMatrixState.onlyIssues;
            projectMatrixState.page = 1;
            renderProjectTrackerBody();
        };

        global.toggleClassAccordion = function (encodedCls) {
            const cls = decodeURIComponent(encodedCls || '');
            if (!cls) return;
            if (projectClassesState.openClasses.has(cls)) projectClassesState.openClasses.delete(cls);
            else projectClassesState.openClasses.add(cls);
            renderProjectTrackerBody();
        };

        global.setProjectClassesSearch = function (q) {
            projectClassesState.search = q || '';
            renderProjectTrackerBody();
            const inp = document.getElementById('projClassesSearchInp');
            if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
        };

        global.setProjectClassesMentor = function (mId) {
            projectClassesState.mentorId = mId || '';
            renderProjectTrackerBody();
        };

        global.shiftProjectCalendarMonth = function (delta) {
            const dt = new Date(projectCalendarState.year, projectCalendarState.month + delta, 1);
            projectCalendarState.year = dt.getFullYear();
            projectCalendarState.month = dt.getMonth();
            renderProjectTrackerBody();
        };

        global.resetProjectCalendarMonth = function () {
            const n = new Date();
            projectCalendarState.year = n.getFullYear();
            projectCalendarState.month = n.getMonth();
            renderProjectTrackerBody();
        };

        global.jumpToCalendarTask = function (taskId) {
            projectViewMode = 'tasks';
            expandedProjectIds.clear();
            expandedProjectIds.add(taskId);
            projectReviewState.status = 'all';
            projectReviewState.page = 1;
            renderProjectTrackerBody();
        };

        global.openProofAnnotator = function (taskId, studentId) {
            const { allTasks = [], subMap = {}, studentList = [], allStudentsList = [] } = projectDataCache;
            const ps = subMap[`${taskId}__${studentId}`];
            if (!ps?.proof_image) { showToast('Siswa belum melampirkan gambar bukti pada tugas ini.'); return; }
            const t = allTasks.find((x) => x.id === taskId);
            const s = studentList.find((x) => x.id === studentId) || allStudentsList.find((x) => x.id === studentId);
            openImageAnnotatorModal(ps.proof_image, `${t?.title || 'Bukti Tugas'} — ${s?.full_name || 'Siswa'}`, (annotatedDataUrl) => {
                global.openRevisionComposerModal(taskId, studentId, annotatedDataUrl);
            });
        };

        global.openStaffLeaderboard = function () {
            openLeaderboardModal(projectDataCache.studentList || [], projectDataCache.allTasks || [], projectDataCache.subMap || {});
        };

        global.openShowcaseGallery = function () {
            openShowcaseGalleryModal(currentUser);
        };

        global.openStudentFlowchart = function (studentId) {
            const { allTasks = [], subMap = {}, studentList = [], allStudentsList = [], mentorsList = [], fbLogMap = {} } = projectDataCache;
            const stu = studentList.find((s) => s.id === studentId) || allStudentsList.find((s) => s.id === studentId);
            if (!stu) { showToast('Data siswa tidak ditemukan.'); return; }
            const mentorObj = stu.mentor_id ? mentorsList.find((m) => m.id === stu.mentor_id) : null;
            openStudentFlowchartModal(stu, allTasks, subMap, mentorObj, fbLogMap[stu.id] || []);
        };

        function buildStaffReportCtx() {
            const { allTasks = [], subMap = {}, mentorsList = [], fbLogMap = {}, checklistColsMap = {}, checklistRowMap = {} } = projectDataCache;
            return {
                tasks: allTasks,
                subMap,
                mentorMap: Object.fromEntries(mentorsList.map((m) => [m.id, m])),
                fbLogMap,
                checklistColsMap,
                checklistRowMap,
                kpiConfig: kpiConfigCache,
                dailyDaysByStudent: kpiDataCache.dailyDaysByStudent || null,
                dailyProgressList: kpiDataCache.dailyProgressList || [],
                materialsList: kpiDataCache.materialsList || allMaterialsCache || [],
                matDoneByStudent: kpiDataCache.matDoneByStudent || null,
                matProgressList: kpiDataCache.matProgressList || []
            };
        }

        global.printStudentReportPdf = function (studentId) {
            const { studentList = [], allStudentsList = [] } = projectDataCache;
            const stu = studentList.find((s) => s.id === studentId) || allStudentsList.find((s) => s.id === studentId);
            if (!stu) { showToast('Data siswa tidak ditemukan.'); return; }
            printStudentsReportPdf([stu], buildStaffReportCtx(), `Rapor Jurnal — ${stu.full_name} (${stu.class_name || '-'})`);
        };

        global.printAllStudentsReportPdf = function (encodedCls) {
            const clsName = decodeURIComponent(encodedCls || '').trim();
            const pool = (projectDataCache.studentList || []).filter((s) => {
                if (!clsName) return true;
                return (s.class_name || 'Tanpa Kelas') === clsName;
            });
            if (!pool.length) { showToast('Tidak ada siswa untuk dicetak.'); return; }
            if (pool.length > 25 && !confirm(`Cetak PDF Rapor sekaligus untuk ${pool.length} siswa${clsName ? ` (Kelas ${clsName})` : ''}?`)) return;
            const title = clsName ? `Rapor Jurnal Kelas ${clsName} — AniTrack` : `Rapor Jurnal Semua Siswa (${pool.length}) — AniTrack`;
            printStudentsReportPdf(pool, buildStaffReportCtx(), title);
        };

        global.openProjectKpiModal = function (type) {
            const { allTasks = [], subMap = {}, studentList = [], mentorsList = [], fbLogMap = {} } = projectDataCache;
            const mentorMap = Object.fromEntries(mentorsList.map((m) => [m.id, m]));
            const enriched = studentList.map((s) => ({
                s,
                st: computeStudentIssueStats(s, allTasks, subMap),
                mentor: s.mentor_id ? mentorMap[s.mentor_id] : null
            }));

            let title = 'Detail Siswa';
            let subtitle = '';
            let accentCls = 'text-[#0082E6]';
            let list = [];

            if (type === 'gold') {
                title = '🌟 Daftar Peraih Lencana Emas';
                subtitle = 'Siswa yang menuntaskan tugas project lebih cepat dari tenggat deadline.';
                accentCls = 'text-[#B88600]';
                list = enriched.filter((x) => x.st.goldCount > 0).sort((a, b) => b.st.goldCount - a.st.goldCount);
            } else if (type === 'early_warning') {
                title = '🚨 Peringatan Dini — Siswa Butuh Pembinaan Segera';
                subtitle = 'Siswa dengan akumulasi ≥ 2 poin masalah (terlambat deadline / revisi berulang).';
                accentCls = 'text-[#E11D48]';
                list = enriched.filter((x) => x.st.totalIssues >= 2).sort((a, b) => b.st.totalIssues - a.st.totalIssues);
            } else {
                title = '⚠️ Daftar Siswa Bermasalah';
                subtitle = 'Siswa yang memiliki catatan keterlambatan deadline atau revisi tugas project.';
                accentCls = 'text-[#E11D48]';
                list = enriched.filter((x) => x.st.totalIssues > 0).sort((a, b) => b.st.totalIssues - a.st.totalIssues);
            }

            let modal = document.getElementById('anitrackKpiDetailModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'anitrackKpiDetailModal';
                modal.className = 'fixed inset-0 z-[81] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4';
                modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
                modal.innerHTML = `
                    <div class="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                        <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-start justify-between gap-3">
                            <div class="min-w-0">
                                <div id="kpiModalTitle" class="text-base font-extrabold"></div>
                                <div id="kpiModalSub" class="text-xs text-slate-500 mt-0.5"></div>
                            </div>
                            <button type="button" onclick="document.getElementById('anitrackKpiDetailModal').classList.add('hidden')"
                                class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer shrink-0">✕</button>
                        </div>
                        <div id="kpiModalBody" class="p-4 max-h-[70vh] overflow-y-auto space-y-2.5 text-xs bg-[#FAFBFD]"></div>
                    </div>`;
                document.body.appendChild(modal);
            }

            const titleEl = document.getElementById('kpiModalTitle');
            titleEl.className = `text-base font-extrabold ${accentCls}`;
            titleEl.textContent = `${title} (${list.length} Siswa)`;
            document.getElementById('kpiModalSub').textContent = subtitle;

            const body = document.getElementById('kpiModalBody');
            if (!list.length) {
                body.innerHTML = `<div class="p-8 text-center text-slate-400">Tidak ada siswa pada kategori ini.</div>`;
            } else {
                body.innerHTML = list.map(({ s, st, mentor }) => {
                    const pct = st.eligibleCount ? Math.round((st.accCount / st.eligibleCount) * 100) : 0;
                    const logsCnt = (fbLogMap[s.id] || []).length;
                    const waMsg = type === 'gold'
                        ? `Selamat ${s.full_name}! Kamu meraih ${st.goldCount} Lencana Emas di AniTrack. Pertahankan prestasimu!`
                        : `Halo ${s.full_name}, terpantau di AniTrack ada ${st.totalIssues} catatan masalah (${st.detailText}). Yuk segera koordinasi dan selesaikan tugas project-mu ya.`;
                    return `
                        <div class="rounded-xl bg-white border ${type === 'gold' ? 'border-[#FDE68A]' : 'border-[#FECDD6]'} p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div class="space-y-1 min-w-0">
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <span class="font-extrabold text-[#1E293B] text-xs sm:text-sm">${esc(s.full_name)}</span>
                                    <span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#F1F5F9] text-slate-600">${esc(s.class_name || '-')}</span>
                                    <span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6]">${esc(s.sub_concentration || 'Umum')}</span>
                                    ${type === 'gold'
                                        ? `<span class="text-[10.5px] font-extrabold px-2 py-0.5 rounded bg-[#FFF6D6] text-[#9A6F00]">🌟 ${st.goldCount} Lencana Emas</span>`
                                        : `<span class="text-[10.5px] font-extrabold px-2 py-0.5 rounded bg-[#FFF0F4] text-[#E11D48]">⚠️ ${st.totalIssues} Poin Masalah</span>`}
                                </div>
                                <div class="text-[11px] text-slate-500">
                                    Ketuntasan: <strong>${st.accCount}/${st.eligibleCount} (${pct}%)</strong>
                                    ${mentor ? ` • Pembimbing: <strong>${esc(mentor.full_name)}</strong>` : ''}
                                    ${type !== 'gold' && st.detailText ? `<div class="text-[#BE123C] mt-0.5">${esc(st.detailText)}</div>` : ''}
                                </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                                ${renderWhatsappLink(s.whatsapp_number, true, waMsg)}
                                <button type="button" onclick="openStudentFlowchart('${s.id}')"
                                    class="px-2.5 py-1.5 rounded-lg bg-[#EEF2FF] hover:bg-[#4F46E5] text-[#4F46E5] hover:text-white text-[11px] font-bold transition cursor-pointer">🗺️ Flowchart</button>
                                ${logsCnt ? `<button type="button" onclick="openStudentFeedbackHistory('${s.id}')" class="px-2.5 py-1.5 rounded-lg bg-[#F7FAFF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white border border-[#DCEBFF] text-[11px] font-bold transition cursor-pointer">📜 (${logsCnt})</button>` : ''}
                                <button type="button" onclick="printStudentReportPdf('${s.id}')"
                                    class="px-2.5 py-1.5 rounded-lg bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-[11px] font-bold transition cursor-pointer">🖨️ PDF</button>
                            </div>
                        </div>`;
                }).join('');
            }
            modal.classList.remove('hidden');
        };

        // ==================== MODAL CATATAN REVISI BERGAMBAR (CTRL+V / DRAG & DROP / PICK) ====================
        let revComposerState = { taskId: null, studentId: null, prevRev: 0, images: [] };

        function renderRevisionComposerPreviews() {
            const box = document.getElementById('revComposerPreviews');
            if (!box) return;
            if (!revComposerState.images.length) {
                box.innerHTML = `<div class="text-[11px] text-slate-400 italic">Belum ada gambar coretan dilampirkan.</div>`;
                return;
            }
            box.innerHTML = revComposerState.images.map((img, idx) => `
                <div class="relative group w-24 h-20 rounded-xl overflow-hidden border border-[#CBD5E1] bg-white shadow-xs shrink-0">
                    <img src="${esc(img.previewSrc)}" alt="Coretan ${idx + 1}" onclick="openProofLightbox(this.src, 'Lampiran Revisi #${idx + 1}')"
                        class="w-full h-full object-cover cursor-zoom-in" />
                    <button type="button" onclick="removeRevisionComposerImage(${idx})" title="Hapus gambar ini"
                        class="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#E11D48] text-white text-[10px] font-extrabold flex items-center justify-center shadow cursor-pointer">✕</button>
                </div>`).join('');
        }

        async function addRevisionComposerFiles(fileList) {
            const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith('image/'));
            if (!files.length) return;
            const hint = document.getElementById('revComposerStatusHint');
            if (hint) hint.textContent = `Memproses ${files.length} gambar...`;
            for (const f of files) {
                if (revComposerState.images.length >= 4) {
                    showToast('Maksimal 4 lampiran gambar per catatan revisi.');
                    break;
                }
                try {
                    const dataUrl = await compressProofImage(f, 1100, 0.78);
                    revComposerState.images.push({
                        previewSrc: dataUrl,
                        dataUrl,
                        existingUrl: null,
                        name: f.name || `revisi_${Date.now()}.jpg`
                    });
                } catch (err) {
                    showToast(err.message || 'Gagal membaca gambar.');
                }
            }
            if (hint) hint.textContent = revComposerState.images.length ? `${revComposerState.images.length} gambar siap dilampirkan (Ctrl+V untuk tambah lagi).` : '';
            renderRevisionComposerPreviews();
        }

        global.removeRevisionComposerImage = function (idx) {
            revComposerState.images.splice(idx, 1);
            renderRevisionComposerPreviews();
        };

        global.handleRevisionComposerFiles = function (inputEl) {
            addRevisionComposerFiles(inputEl?.files);
            if (inputEl) inputEl.value = '';
        };

        global.openRevisionComposerModal = function (taskId, studentId, preAttachedDataUrl = null) {
            const { allTasks = [], subMap = {}, studentList = [], allStudentsList = [] } = projectDataCache;
            const taskObj = allTasks.find((t) => t.id === taskId);
            const stuObj = studentList.find((s) => s.id === studentId) || allStudentsList.find((s) => s.id === studentId);
            const ps = subMap[`${taskId}__${studentId}`] || {};
            const rawFb = String(ps.mentor_feedback || '');

            const existingImgs = [];
            const cleanText = rawFb.replace(/\[IMG:([^\]]+)\]/g, (_, url) => {
                const u = String(url || '').trim();
                if (u) existingImgs.push({ previewSrc: u, dataUrl: null, existingUrl: u, name: 'existing' });
                return '';
            }).trim();
            if (preAttachedDataUrl) {
                existingImgs.push({
                    previewSrc: preAttachedDataUrl,
                    dataUrl: preAttachedDataUrl,
                    existingUrl: null,
                    name: `coretan_${Date.now()}.jpg`
                });
            }

            revComposerState = {
                taskId,
                studentId,
                prevRev: Number(ps.revision_count || 0),
                images: existingImgs
            };

            let modal = document.getElementById('anitrackRevisionComposerModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'anitrackRevisionComposerModal';
                modal.className = 'fixed inset-0 z-[83] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4';
                modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
                modal.innerHTML = `
                    <div class="relative max-w-xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                        <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#FFF5F7] flex items-start justify-between gap-3">
                            <div class="min-w-0">
                                <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#E11D48]">🖼️ Catatan Revisi &amp; Lampiran Gambar Coretan</div>
                                <div id="revComposerTitle" class="text-sm sm:text-base font-extrabold text-[#1E293B] truncate mt-0.5"></div>
                                <div id="revComposerSub" class="text-xs text-slate-500 truncate"></div>
                            </div>
                            <button type="button" onclick="document.getElementById('anitrackRevisionComposerModal').classList.add('hidden')"
                                class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer shrink-0">✕</button>
                        </div>
                        <div class="p-5 space-y-4 text-xs">
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label class="block text-[11px] font-bold text-slate-600 mb-1">Status Tugas</label>
                                    <select id="revComposerStatus" class="w-full px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-bold focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                        <option value="revisi">Perlu Revisi (Kirim Coretan)</option>
                                        <option value="selesai">Selesai (ACC Guru)</option>
                                        <option value="menunggu_review">Menunggu Review</option>
                                        <option value="sedang_dikerjakan">Sedang Dikerjakan</option>
                                    </select>
                                </div>
                                <div class="flex items-end">
                                    <div id="revComposerRevInfo" class="w-full px-3 py-2 rounded-xl bg-[#FAFBFD] border border-[#EDF1F7] text-[11px] text-slate-500"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                                    <label for="revComposerText" class="text-[11px] font-bold text-slate-600">Catatan Revisi / Feedback Guru <span class="text-slate-400 font-normal">(Bisa tekan Ctrl+V screenshot!)</span></label>
                                    ${ANIBOT_FEATURE_ENABLED ? `<button id="revComposerAiBtn" type="button" onclick="polishRevisionWithAi(this)"
                                        class="px-2.5 py-1 rounded-lg bg-[#EEF2FF] hover:bg-[#6366F1] text-[#4338CA] hover:text-white border border-[#C7D2FE] text-[10.5px] font-extrabold transition cursor-pointer">
                                        ✨ Rapikan dengan AI
                                    </button>` : ''}
                                </div>
                                <textarea id="revComposerText" rows="4"
                                    placeholder="${ANIBOT_FEATURE_ENABLED ? 'Tulis poin singkat perbaikan (misal: tangan kaku, lighting terlalu gelap) lalu klik ✨ Rapikan dengan AI, atau tekan Ctrl+V untuk menempel screenshot...' : 'Tulis catatan perbaikan / arahan untuk siswa, atau tekan Ctrl+V untuk menempel screenshot...'}"
                                    class="w-full px-3.5 py-2.5 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]"></textarea>
                            </div>

                            <div id="revComposerDropZone"
                                class="rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#0095FF] bg-[#F8FBFF] p-4 text-center space-y-2 transition">
                                <div class="text-xs font-bold text-[#1E293B]">📋 Tempel (<kbd class="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[10px]">Ctrl+V</kbd>), Tarik &amp; Lepas Gambar, atau Pilih File</div>
                                <div class="flex flex-wrap items-center justify-center gap-2">
                                    <label class="px-3 py-1.5 rounded-lg bg-[#0095FF] hover:bg-[#0082E6] text-white text-[11px] font-bold cursor-pointer transition">
                                        📷 Pilih Gambar Coretan
                                        <input type="file" accept="image/*" multiple class="hidden" onchange="handleRevisionComposerFiles(this)" />
                                    </label>
                                    <span id="revComposerStatusHint" class="text-[11px] text-slate-500"></span>
                                </div>
                                <div id="revComposerPreviews" class="flex flex-wrap items-center justify-center gap-2.5 pt-2"></div>
                            </div>

                            <div class="flex items-center justify-end gap-2 pt-2 border-t border-[#EDF1F7]">
                                <button type="button" onclick="document.getElementById('anitrackRevisionComposerModal').classList.add('hidden')"
                                    class="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-slate-600 text-xs font-bold cursor-pointer">Batal</button>
                                <button type="button" id="revComposerSaveBtn" onclick="submitRevisionComposer(this)"
                                    class="px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-extrabold shadow-sm transition cursor-pointer">
                                    💾 Simpan Catatan &amp; Lampiran
                                </button>
                            </div>
                        </div>
                    </div>`;
                document.body.appendChild(modal);

                modal.addEventListener('paste', (e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    const imgs = [];
                    for (const it of items) {
                        if (it.kind === 'file' && it.type.startsWith('image/')) {
                            const f = it.getAsFile();
                            if (f) imgs.push(f);
                        }
                    }
                    if (imgs.length) {
                        e.preventDefault();
                        addRevisionComposerFiles(imgs);
                    }
                });

                const dz = modal.querySelector('#revComposerDropZone');
                dz.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    dz.classList.add('border-[#0095FF]', 'bg-[#EAF4FF]');
                });
                dz.addEventListener('dragleave', () => {
                    dz.classList.remove('border-[#0095FF]', 'bg-[#EAF4FF]');
                });
                dz.addEventListener('drop', (e) => {
                    e.preventDefault();
                    dz.classList.remove('border-[#0095FF]', 'bg-[#EAF4FF]');
                    addRevisionComposerFiles(e.dataTransfer?.files);
                });
            }

            document.getElementById('revComposerTitle').textContent = taskObj?.title || 'Tugas Project';
            document.getElementById('revComposerSub').textContent = stuObj ? `${stuObj.full_name} • ${stuObj.class_name || '-'} • ${stuObj.sub_concentration || 'Umum'}` : '';
            document.getElementById('revComposerStatus').value = ps.status === 'selesai' ? 'selesai' : 'revisi';
            document.getElementById('revComposerText').value = cleanText;
            document.getElementById('revComposerRevInfo').textContent = revComposerState.prevRev > 0
                ? `Riwayat revisi sebelumnya: ${revComposerState.prevRev}×`
                : 'Belum ada revisi sebelumnya';
            document.getElementById('revComposerStatusHint').textContent = existingImgs.length
                ? `${existingImgs.length} gambar tersimpan sebelumnya.`
                : 'Otomatis masuk Google Drive (jika terhubung) atau tersimpan aman di database.';
            renderRevisionComposerPreviews();
            modal.classList.remove('hidden');
            setTimeout(() => document.getElementById('revComposerText')?.focus(), 80);
        };

        global.polishRevisionWithAi = async function (btn) {
            const ta = document.getElementById('revComposerText');
            const rough = (ta?.value || '').trim();
            if (!rough) {
                showToast('Tulis poin singkat dulu (misal: "gerakan kaku, lighting gelap") lalu klik ✨ Rapikan dengan AI.');
                ta?.focus();
                return;
            }
            const { taskId, studentId } = revComposerState;
            const taskObj = (projectDataCache.allTasks || []).find((t) => t.id === taskId);
            const stuObj = (projectDataCache.studentList || []).find((s) => s.id === studentId)
                || (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            const stVal = document.getElementById('revComposerStatus')?.value || 'revisi';
            const prevTxt = btn ? btn.textContent : '✨ Rapikan dengan AI';
            if (btn) { btn.disabled = true; btn.textContent = '✨ Menyusun...'; }
            const res = await callAniTrackAi({
                mode: 'draft_revision',
                student_name: stuObj?.full_name || 'Siswa',
                sub_concentration: stuObj?.sub_concentration || 'Animasi',
                task_title: taskObj?.title || 'Tugas Project',
                status: stVal,
                rough_notes: rough
            });
            if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
            if (res && res.ok && res.reply) {
                if (ta) ta.value = res.reply;
                showToast('Catatan feedback berhasil dirapikan oleh AI ✨ Silakan cek lalu simpan.');
            } else {
                showToast(res?.error || 'Gagal menyusun catatan AI.');
            }
        };

        global.submitRevisionComposer = async function (btn) {
            const { taskId, studentId, prevRev, images } = revComposerState;
            if (!taskId || !studentId) return;
            const stVal = document.getElementById('revComposerStatus')?.value || 'revisi';
            const textVal = (document.getElementById('revComposerText')?.value || '').trim();
            const nextRev = stVal === 'revisi' ? prevRev + 1 : prevRev;
            const nowIso = new Date().toISOString();

            if (btn) { btn.disabled = true; btn.textContent = 'Mengunggah & menyimpan...'; }

            const finalUrls = [];
            const hasGas = Boolean(getGasUrl());
            const taskObj = (projectDataCache.allTasks || []).find((t) => t.id === taskId);
            const stuObj = (projectDataCache.studentList || []).find((s) => s.id === studentId) || (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);

            for (let i = 0; i < images.length; i++) {
                const img = images[i];
                if (img.existingUrl) {
                    finalUrls.push(img.existingUrl);
                    continue;
                }
                let savedUrl = img.dataUrl;
                if (hasGas && img.dataUrl && img.dataUrl.includes(',')) {
                    try {
                        const base64Data = img.dataUrl.split(',')[1];
                        const safeName = `Revisi_${(stuObj?.full_name || 'Siswa').replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}_${i + 1}.jpg`;
                        const res = await postToGas({
                            action: 'upload_revisi_image',
                            base64Data,
                            mimeType: 'image/jpeg',
                            fileName: safeName
                        });
                        if (res && res.ok && res.imageUrl) savedUrl = res.imageUrl;
                    } catch {
                        // Fallback otomatis ke Data URL terkompresi jika Drive belum di-redeploy
                    }
                }
                if (savedUrl) finalUrls.push(savedUrl);
            }

            const imgTags = finalUrls.map((u) => `[IMG:${u}]`).join('\n');
            const combinedFb = [textVal, imgTags].filter(Boolean).join('\n').trim();

            const { error } = await supabase.from('project_submissions').upsert({
                project_task_id: taskId,
                student_id: studentId,
                status: stVal,
                mentor_feedback: combinedFb || null,
                revision_count: nextRev,
                reviewed_by: currentUser.id,
                updated_at: nowIso
            }, { onConflict: 'project_task_id,student_id' });

            if (!error && (combinedFb || stVal === 'revisi' || stVal === 'selesai')) {
                await appendFeedbackLogEntry(studentId, {
                    at: nowIso,
                    task_id: taskId,
                    task_title: taskObj?.title || 'Tugas Project',
                    status: stVal,
                    revision_no: nextRev,
                    feedback: combinedFb || (stVal === 'selesai' ? 'Tugas disetujui (ACC Selesai).' : 'Diminta revisi oleh pembimbing.'),
                    reviewer_name: currentUser.full_name || currentUser.username || 'Guru'
                });
            }

            if (btn) { btn.disabled = false; btn.textContent = '💾 Simpan Catatan & Lampiran'; }
            if (error) {
                showToast(`Gagal menyimpan catatan revisi: ${error.message}`);
                return;
            }
            document.getElementById('anitrackRevisionComposerModal')?.classList.add('hidden');
            showToast(`Catatan revisi${finalUrls.length ? ` + ${finalUrls.length} gambar` : ''} tersimpan ✓`);
            if (stVal === 'revisi' || stVal === 'selesai') {
                const taskTitle = taskObj?.title || 'Tugas Project';
                sendAniTrackPush({
                    mode: 'submission_review',
                    student_id: studentId,
                    title: stVal === 'revisi' ? `🔴 Revisi: ${taskTitle}` : `✅ Di-ACC: ${taskTitle}`,
                    body: textVal || (stVal === 'revisi' ? 'Guru pembimbing memberikan catatan revisi baru.' : 'Selamat, tugas project kamu sudah dinyatakan tuntas.')
                });
            }
            loadProjectTracker();
            if (staffProjectViewMode === 'timeline') renderStaffTimelines();
        };

        // ==================== PAPAN PENGUMUMAN GLOBAL (ADMIN BROADCAST) ====================
        global.openGlobalAnnouncementModal = function () {
            const modal = document.getElementById('adminBroadcastModal');
            if (!modal) return;
            modal.classList.remove('hidden');
            setTimeout(() => document.getElementById('globalAnnouncementInput')?.focus(), 60);
        };

        global.saveGlobalAnnouncementUi = async function (btn) {
            if (!isAnyAdmin(currentUser)) {
                showToast('Hanya Admin / Superadmin yang dapat mengatur pengumuman global.');
                return;
            }
            const inp = document.getElementById('globalAnnouncementInput');
            const fb = document.getElementById('globalAnnouncementFeedback');
            const text = (inp?.value || '').trim();
            if (btn) { btn.disabled = true; btn.textContent = 'Menyebarkan...'; }
            const { error } = await saveGlobalAnnouncement(text);
            if (btn) { btn.disabled = false; btn.textContent = '📢 Sebarkan'; }
            if (error) {
                showToast(`Gagal menyimpan pengumuman: ${error.message}`);
                return;
            }
            if (fb) {
                fb.textContent = text ? 'Pengumuman aktif disebarkan ✓' : 'Banner pengumuman dimatikan.';
                setTimeout(() => { if (fb) fb.textContent = ''; }, 3000);
            }
            document.getElementById('adminBroadcastModal')?.classList.add('hidden');
            showToast(text ? 'Pengumuman global aktif di semua portal ✓' : 'Banner pengumuman global dihapus.');
        };

        global.clearGlobalAnnouncementUi = async function (btn) {
            if (!isAnyAdmin(currentUser)) {
                showToast('Hanya Admin / Superadmin yang dapat menghapus pengumuman global.');
                return;
            }
            const inp = document.getElementById('globalAnnouncementInput');
            if (inp) inp.value = '';
            if (btn) btn.disabled = true;
            const { error } = await saveGlobalAnnouncement('');
            if (btn) btn.disabled = false;
            if (error) { showToast(`Gagal menghapus pengumuman: ${error.message}`); return; }
            document.getElementById('adminBroadcastModal')?.classList.add('hidden');
            showToast('Banner pengumuman global dihapus ✓');
        };

        global.openStudentFeedbackHistory = function (studentId) {
            const stu = (projectDataCache.studentList || []).find((s) => s.id === studentId);
            const logs = (projectDataCache.fbLogMap || {})[studentId] || [];
            openFeedbackHistoryModal(stu ? `${stu.full_name} (${stu.class_name || '-'})` : 'Siswa', logs);
        };

        global.saveProjectArchiveSnapshot = async function (btn) {
            const { allTasks, subMap, studentList, fbLogMap } = projectDataCache;
            if (!studentList.length) { showToast('Belum ada data siswa untuk diarsipkan.'); return; }
            const todayYmd = getJakartaYmd(new Date());
            const stampLabel = formatDateTime(new Date().toISOString());
            if (!confirm(`Simpan Arsip Snapshot Project Tracker saat ini (${stampLabel})?\n\nKondisi seluruh siswa (${studentList.length} siswa × ${allTasks.length} tugas) akan disimpan permanen dan dapat dibuka / diunduh ke Excel kapan saja.`)) return;

            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan arsip...'; }
            const rows = studentList.map((s) => {
                const st = computeStudentIssueStats(s, allTasks, subMap);
                const statuses = {};
                allTasks.forEach((t) => {
                    if (t.sub_concentration && s.sub_concentration !== t.sub_concentration) return;
                    const ps = subMap[`${t.id}__${s.id}`];
                    const stVal = ps?.status || 'belum_mulai';
                    const tm = evaluateSubmissionTimeliness(t.due_date, ps?.updated_at, stVal);
                    statuses[t.id] = stVal === 'selesai' ? tm.label : (STATUS_OPTIONS.find((o) => o.value === stVal)?.label || stVal);
                });
                return {
                    id: s.id,
                    name: s.full_name,
                    class_name: s.class_name || '-',
                    sub_concentration: s.sub_concentration || 'Umum',
                    acc: st.accCount,
                    eligible: st.eligibleCount,
                    gold: st.goldCount,
                    issues: st.totalIssues,
                    logsCount: (fbLogMap[s.id] || []).length,
                    statuses
                };
            });

            const archiveObj = {
                title: `Arsip_${todayYmd.split('-').reverse().join('-')}`,
                created_at: new Date().toISOString(),
                created_by: currentUser.full_name || currentUser.username || 'Staff',
                scope: staffScopeMode === 'homeroom' && myHomeroomClass ? `Wali Kelas ${myHomeroomClass}` : (expectedRole === 'superadmin' ? 'Semua Siswa' : 'Siswa Bimbingan'),
                totalStudents: rows.length,
                totalTasks: allTasks.length,
                totalGold: rows.reduce((a, r) => a + r.gold, 0),
                totalProblemStudents: rows.filter((r) => r.issues > 0).length,
                tasks: allTasks.map((t) => ({ id: t.id, title: t.title, due_date: t.due_date || '' })),
                rows
            };
            const archiveKey = `${PROJECT_ARCHIVE_PREFIX}${todayYmd}_${Date.now().toString().slice(-4)}`;
            const { error } = await supabase
                .from('app_settings')
                .upsert({ key: archiveKey, value: JSON.stringify(archiveObj), updated_at: new Date().toISOString() }, { onConflict: 'key' });
            if (btn) { btn.disabled = false; btn.textContent = '📦 Simpan Arsip Snapshot'; }
            if (error) { showToast(`Gagal menyimpan arsip: ${error.message}`); return; }
            showToast(`Arsip "${archiveObj.title}" berhasil disimpan ✓`);
            loadProjectTracker();
        };

        global.exportArchiveSnapshotXlsx = async function (encodedKey) {
            const key = decodeURIComponent(encodedKey || '');
            const arc = (projectDataCache.archives || []).find((a) => a.key === key);
            if (!arc) { showToast('Arsip tidak ditemukan.'); return; }
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); return; }
            const excelRows = (arc.rows || []).map((r, idx) => {
                const obj = {
                    No: idx + 1,
                    'Nama Siswa': r.name,
                    Kelas: r.class_name,
                    'Sub-Konsentrasi': r.sub_concentration,
                    Tuntas: `${r.acc}/${r.eligible}`,
                    'Lencana Emas': r.gold,
                    'Total Masalah': r.issues
                };
                (arc.tasks || []).forEach((t, ti) => {
                    obj[`T${ti + 1}. ${t.title}`] = r.statuses?.[t.id] || '-';
                });
                return obj;
            });
            const wb = global.XLSX.utils.book_new();
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(excelRows), (arc.title || 'Arsip').slice(0, 31));
            global.XLSX.writeFile(wb, `${arc.title || 'Arsip-AniTrack'}.xlsx`);
            showToast(`Arsip ${arc.title}.xlsx diunduh ✓`);
        };

        global.deleteProjectArchive = async function (encodedKey) {
            if (!isAnyAdmin(currentUser)) {
                showToast('Hanya Admin / Superadmin yang dapat menghapus arsip snapshot.');
                return;
            }
            const key = decodeURIComponent(encodedKey || '');
            if (!confirm('Hapus arsip snapshot ini secara permanen?')) return;
            await supabase.from('app_settings').delete().eq('key', key);
            showToast('Arsip snapshot dihapus.');
            await loadProjectTracker();
            global.openProjectArchivesModal();
        };

        global.openProjectArchivesModal = function () {
            const archives = projectDataCache.archives || [];
            let modal = document.getElementById('anitrackArchivesModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'anitrackArchivesModal';
                modal.className = 'fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4';
                modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
                modal.innerHTML = `
                    <div class="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7]">
                        <div class="px-5 py-3.5 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-3">
                            <div>
                                <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0082E6]">Snapshot Mingguan Permanen</div>
                                <div class="text-sm font-extrabold text-[#1E293B]">🗂️ Daftar Arsip Project Tracker</div>
                            </div>
                            <button type="button" onclick="document.getElementById('anitrackArchivesModal').classList.add('hidden')"
                                class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer">✕</button>
                        </div>
                        <div id="archivesModalBody" class="p-4 max-h-[72vh] overflow-y-auto space-y-2.5 text-xs"></div>
                    </div>`;
                document.body.appendChild(modal);
            }
            const body = document.getElementById('archivesModalBody');
            if (!archives.length) {
                body.innerHTML = `<div class="p-8 text-center text-slate-400">Belum ada Arsip Snapshot tersimpan. Klik <strong>📦 Simpan Arsip Snapshot</strong> untuk merekam kondisi progres mingguan saat ini.</div>`;
            } else {
                body.innerHTML = archives.map((a) => `
                    <div class="rounded-xl border border-[#EDF1F7] bg-[#FAFBFD] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="space-y-1 min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="font-extrabold text-[#1E293B]">${esc(a.title || 'Arsip')}</span>
                                <span class="px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6] font-bold text-[10.5px]">${esc(a.scope || 'Semua')}</span>
                            </div>
                            <div class="text-[11px] text-slate-500">
                                Disimpan ${esc(formatDateTime(a.created_at))} oleh <strong>${esc(a.created_by || 'Staff')}</strong>
                            </div>
                            <div class="flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
                                <span class="text-slate-600">${a.totalStudents || 0} siswa • ${a.totalTasks || 0} tugas</span>
                                <span class="text-[#B88600]">🌟 ${a.totalGold || 0} Emas</span>
                                <span class="text-[#E11D48]">⚠️ ${a.totalProblemStudents || 0} siswa bermasalah</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" onclick="exportArchiveSnapshotXlsx('${encodeURIComponent(a.key)}')"
                                class="hidden md:inline-flex px-3 py-1.5 rounded-lg bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-[11px] font-bold transition cursor-pointer">
                                📥 Export .xlsx
                            </button>
                            ${isAnyAdmin(currentUser) ? `
                            <button type="button" onclick="deleteProjectArchive('${encodeURIComponent(a.key)}')"
                                class="px-2.5 py-1.5 rounded-lg bg-[#FFF1F5] hover:bg-[#F13B6E] text-[#F13B6E] hover:text-white text-[11px] font-bold transition cursor-pointer">
                                Hapus
                            </button>` : ''}
                        </div>
                    </div>`).join('');
            }
            modal.classList.remove('hidden');
        };

        global.setProjectWeeklyWeek = function (wk) {
            projectWeeklyState.weekKey = wk || getWeekKey();
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectWeeklyStatus = function (st) {
            projectWeeklyState.status = st || 'all';
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectWeeklyClass = function (cls) {
            projectWeeklyState.className = cls || '';
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectWeeklyTask = function (taskId) {
            projectWeeklyState.taskId = taskId || '';
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectWeeklyMentor = function (mentorId) {
            projectWeeklyState.mentorId = mentorId || '';
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
        };

        global.setProjectWeeklySearch = function (q) {
            projectWeeklyState.search = q || '';
            projectWeeklyState.page = 1;
            renderProjectTrackerBody();
            const inp = document.getElementById('projWeeklySearchInp');
            if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
        };

        global.setProjectWeeklyPage = function (p) {
            projectWeeklyState.page = Math.max(1, p);
            renderProjectTrackerBody();
        };

        // ==================== CHECKLIST PJ SUB-KONSENTRASI HANDLERS (PER TUGAS PROJECT) ====================
        global.setChecklistSubconc = function (sc) {
            projectChecklistState.subconc = sc === null || sc === undefined ? '' : String(sc);
            projectChecklistState.className = '';
            projectChecklistScrollPos.left = 0;
            renderProjectUpdateView();
        };

        global.setChecklistTask = function (taskId) {
            projectChecklistState.taskId = taskId ? String(taskId) : '';
            projectChecklistState.openMobileStudentId = null;
            projectChecklistScrollPos.left = 0;
            renderProjectUpdateView();
        };

        global.setChecklistClass = function (cls) {
            projectChecklistState.className = cls || '';
            renderProjectUpdateView();
        };

        global.setChecklistStatusFilter = function (st) {
            projectChecklistState.statusFilter = st || 'all';
            renderProjectUpdateView();
        };

        global.setChecklistSearch = function (q) {
            projectChecklistState.search = q || '';
            renderProjectUpdateView();
            const inp = document.getElementById('checklistSearchInp');
            if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
        };

        global.toggleChecklistCompactCols = function () {
            projectChecklistState.compactCols = !projectChecklistState.compactCols;
            projectChecklistScrollPos.left = 0;
            renderProjectUpdateView();
        };

        global.toggleMobileChecklistStudent = function (studentId) {
            const sy = global.scrollY || 0;
            projectChecklistState.openMobileStudentId = (projectChecklistState.openMobileStudentId === studentId) ? null : studentId;
            renderProjectUpdateView();
            global.requestAnimationFrame?.(() => global.scrollTo(0, sy));
        };

        global.toggleChecklistMobileViewMode = function () {
            projectChecklistState.mobileViewMode = (projectChecklistState.mobileViewMode === 'table') ? 'cards' : 'table';
            renderProjectUpdateView();
        };

        global.toggleChecklistMobileCols = function () {
            projectChecklistState.mobileColsOpen = !projectChecklistState.mobileColsOpen;
            renderProjectUpdateView();
        };

        function initChecklistScrollSync() {
            const navBar = document.getElementById('checklistNavBar');
            const mainSc = document.getElementById('checklistTableScroll');
            const tbl = document.getElementById('checklistMainTable');
            if (!mainSc || !tbl) return;

            const syncDimensions = () => {
                const mainScrollW = Math.max(mainSc.scrollWidth, tbl.scrollWidth);
                const needScroll = mainScrollW > mainSc.clientWidth + 4;
                if (navBar) navBar.classList.toggle('hidden', !needScroll);
                mainSc.classList.toggle('is-scrolled', mainSc.scrollLeft > 4);
                mainSc.classList.toggle('cursor-grab', needScroll);
            };

            syncDimensions();
            requestAnimationFrame(() => {
                syncDimensions();
                if (projectChecklistScrollPos.left) mainSc.scrollLeft = projectChecklistScrollPos.left;
                if (projectChecklistScrollPos.top) mainSc.scrollTop = projectChecklistScrollPos.top;
                mainSc.classList.toggle('is-scrolled', mainSc.scrollLeft > 4);
            });

            // Jangan pasang listener ganda jika sudah terpasang pada elemen DOM yang sama
            if (mainSc.dataset.scrollBound === '1') return;
            mainSc.dataset.scrollBound = '1';

            mainSc.addEventListener('scroll', () => {
                projectChecklistScrollPos.left = mainSc.scrollLeft;
                projectChecklistScrollPos.top = mainSc.scrollTop;
                mainSc.classList.toggle('is-scrolled', mainSc.scrollLeft > 4);
            }, { passive: true });

            if (typeof ResizeObserver !== 'undefined') {
                const ro = new ResizeObserver(() => syncDimensions());
                ro.observe(mainSc);
                ro.observe(tbl);
            }

            // Shift + Mouse Wheel untuk geser kanan/kiri mulus
            mainSc.addEventListener('wheel', (e) => {
                if (e.shiftKey && Math.abs(e.deltaY) > 0) {
                    e.preventDefault();
                    mainSc.scrollLeft += e.deltaY;
                }
            }, { passive: false });

            // Drag-to-pan yang tidak nyangkut (mouseup terikat ke window)
            let dragActive = false;
            let dragStartX = 0;
            let dragStartScroll = 0;
            const onMove = (e) => {
                if (!dragActive) return;
                mainSc.scrollLeft = dragStartScroll - (e.clientX - dragStartX);
            };
            const endDrag = () => {
                if (!dragActive) return;
                dragActive = false;
                mainSc.classList.remove('cursor-grabbing', 'select-none');
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', endDrag);
            };
            mainSc.addEventListener('mousedown', (e) => {
                if (e.button !== 0 || e.target.closest('select, input, button, a, label')) return;
                if (tbl.scrollWidth <= mainSc.clientWidth + 4) return;
                dragActive = true;
                dragStartX = e.clientX;
                dragStartScroll = mainSc.scrollLeft;
                mainSc.classList.add('cursor-grabbing', 'select-none');
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', endDrag);
            });
        }

        global.scrollChecklistTable = function (target) {
            const mainSc = document.getElementById('checklistTableScroll');
            if (!mainSc) return;
            if (target === 'start') {
                mainSc.scrollTo({ left: 0, behavior: 'smooth' });
            } else if (target === 'end') {
                mainSc.scrollTo({ left: mainSc.scrollWidth, behavior: 'smooth' });
            } else if (target === 'status') {
                const stTh = document.getElementById('checklistStatusGroupTh');
                const dest = stTh ? Math.max(0, stTh.offsetLeft - 240) : 360;
                mainSc.scrollTo({ left: dest, behavior: 'smooth' });
            } else if (typeof target === 'number') {
                mainSc.scrollBy({ left: target, behavior: 'smooth' });
            }
        };

        function requireCanEditChecklistSubconc(subconc, actionLabel = 'mengubah Project Update') {
            if (canEditChecklistSubconc(subconc)) return true;
            showToast(`Akses ditolak: hanya PJ ${subconc || 'Sub-Konsentrasi terkait'} yang dapat ${actionLabel}.`);
            return false;
        }

        global.renameChecklistColumn = async function (subconc, idx) {
            if (!requireCanEditChecklistSubconc(subconc, 'mengubah nama tahapan')) return;
            const { activeTaskId, activeTask } = resolveActiveChecklistTask(projectDataCache.allTasks || [], subconc || projectChecklistState.subconc || '');
            const cur = [...getChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId)];
            const oldName = cur[idx];
            if (!oldName) return;
            const taskLabel = activeTask ? ` — ${activeTask.title}` : '';
            const nextRaw = prompt(`Ubah nama tahapan "${oldName}" (${subconc}${taskLabel}):`, oldName);
            if (nextRaw === null) return;
            const newName = nextRaw.trim();
            if (!newName || newName === oldName) return;
            if (cur.some((c, i) => i !== idx && c.toLowerCase() === newName.toLowerCase())) {
                showToast(`Tahapan "${newName}" sudah ada di tugas ini.`);
                return;
            }
            cur[idx] = newName;
            const colsMap = setChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId, cur);
            const { error } = await saveChecklistColsMap(colsMap);
            if (error) { showToast(`Gagal mengubah nama tahapan: ${error.message}`); return; }

            // Pindahkan status & catatan revisi siswa dari nama kolom lama ke nama baru agar progres tidak hilang
            const rowMap = projectDataCache.checklistRowMap || {};
            const nowIso = new Date().toISOString();
            const updaterName = currentUser.full_name || currentUser.username || 'PJ Subkon';
            const affectedStudents = (projectDataCache.allStudentsList || []).filter((s) => {
                if (s.sub_concentration !== subconc) return false;
                const entry = getChecklistEntryForTask(rowMap[s.id], activeTaskId, !activeTaskId);
                return entry.items?.[oldName] !== undefined || entry.item_notes?.[oldName] !== undefined;
            });
            for (const s of affectedStudents) {
                const existing = rowMap[s.id];
                const entry = getChecklistEntryForTask(existing, activeTaskId, !activeTaskId);
                const nextItems = { ...(entry.items || {}) };
                if (nextItems[oldName] !== undefined) {
                    nextItems[newName] = nextItems[oldName];
                    delete nextItems[oldName];
                }
                const nextItemNotes = { ...(entry.item_notes || {}) };
                if (nextItemNotes[oldName] !== undefined) {
                    nextItemNotes[newName] = nextItemNotes[oldName];
                    delete nextItemNotes[oldName];
                }
                const nextRow = mergeChecklistEntryForTask(existing, s.id, activeTaskId, {
                    items: nextItems,
                    item_notes: nextItemNotes,
                    notes: entry.notes || ''
                }, updaterName, nowIso);
                rowMap[s.id] = nextRow;
                await supabase.from('app_settings').upsert({
                    key: `${CHECKLIST_ROW_PREFIX}${s.id}`,
                    value: JSON.stringify(nextRow),
                    updated_at: nowIso
                }, { onConflict: 'key' });
            }

            projectDataCache.checklistColsMap = colsMap;
            showToast(`Tahapan diubah: "${oldName}" → "${newName}" ✓`);
            renderProjectUpdateView();
        };

        global.moveChecklistColumn = async function (subconc, idx, delta) {
            if (!requireCanEditChecklistSubconc(subconc, 'mengurutkan tahapan')) return;
            const { activeTaskId } = resolveActiveChecklistTask(projectDataCache.allTasks || [], subconc || projectChecklistState.subconc || '');
            const cur = [...getChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId)];
            const targetIdx = idx + delta;
            if (targetIdx < 0 || targetIdx >= cur.length) return;
            const [item] = cur.splice(idx, 1);
            cur.splice(targetIdx, 0, item);
            const colsMap = setChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId, cur);
            const { error } = await saveChecklistColsMap(colsMap);
            if (error) { showToast(`Gagal mengurutkan kolom: ${error.message}`); return; }
            projectDataCache.checklistColsMap = colsMap;
            renderProjectUpdateView();
        };

        global.addChecklistColumn = async function (subconc) {
            if (!requireCanEditChecklistSubconc(subconc, 'menambah tahapan')) return;
            const inp = document.getElementById('newChecklistColInput');
            const name = (inp?.value || '').trim();
            if (!name || !subconc) { showToast('Tuliskan nama tahapan terlebih dahulu.'); return; }
            const { activeTaskId, activeTask } = resolveActiveChecklistTask(projectDataCache.allTasks || [], subconc || projectChecklistState.subconc || '');
            const cur = [...getChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId)];
            if (cur.some((c) => c.toLowerCase() === name.toLowerCase())) {
                showToast(`Tahapan "${name}" sudah ada pada tugas ini.`);
                return;
            }
            cur.push(name);
            const colsMap = setChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId, cur);
            const { error } = await saveChecklistColsMap(colsMap);
            if (error) { showToast(`Gagal menambah tahapan: ${error.message}`); return; }
            projectDataCache.checklistColsMap = colsMap;
            showToast(`Tahapan "${name}" ditambahkan ke ${activeTask ? activeTask.title : subconc} ✓`);
            renderProjectUpdateView();
        };

        global.removeChecklistColumn = async function (subconc, idx) {
            if (!requireCanEditChecklistSubconc(subconc, 'menghapus tahapan')) return;
            const { activeTaskId, activeTask } = resolveActiveChecklistTask(projectDataCache.allTasks || [], subconc || projectChecklistState.subconc || '');
            const cur = [...getChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId)];
            const colName = cur[idx];
            if (!colName || cur.length <= 1) return;
            if (!confirm(`Hapus kolom tahapan "${colName}" dari ${activeTask ? `"${activeTask.title}"` : subconc}?`)) return;
            cur.splice(idx, 1);
            const colsMap = setChecklistColsForTask(projectDataCache.checklistColsMap || {}, subconc, activeTaskId, cur);
            const { error } = await saveChecklistColsMap(colsMap);
            if (error) { showToast(`Gagal menghapus kolom: ${error.message}`); return; }
            projectDataCache.checklistColsMap = colsMap;
            showToast(`Tahapan "${colName}" dihapus.`);
            renderProjectUpdateView();
        };

        global.copyChecklistColsFromAnotherTask = async function (subconc, targetTaskId) {
            if (!subconc || !targetTaskId) return;
            if (!requireCanEditChecklistSubconc(subconc, 'menyalin tahapan')) return;
            const eligible = getEligibleTasksForChecklistTab(projectDataCache.allTasks || [], subconc).filter((t) => t.id !== targetTaskId);
            if (!eligible.length) {
                showToast('Belum ada tugas project lain untuk disalin tahapannya.');
                return;
            }
            const colsMapCur = projectDataCache.checklistColsMap || {};
            const menuLines = eligible.map((t, i) => {
                const cols = getChecklistColsForTask(colsMapCur, subconc, t.id);
                return `${i + 1}. ${t.title} (${cols.length} tahapan: ${cols.slice(0, 3).join(', ')}${cols.length > 3 ? '...' : ''})`;
            }).join('\n');
            const pickRaw = prompt(`Salin daftar kolom tahapan ke tugas aktif (${subconc}).\nMasukkan nomor tugas sumber:\n\n${menuLines}`, '1');
            if (pickRaw === null) return;
            const pickIdx = Number(pickRaw.trim()) - 1;
            const srcTask = eligible[pickIdx];
            if (!srcTask) {
                showToast('Nomor tugas tidak valid.');
                return;
            }
            const srcCols = [...getChecklistColsForTask(colsMapCur, subconc, srcTask.id)];
            if (!srcCols.length) return;
            const colsMap = setChecklistColsForTask(colsMapCur, subconc, targetTaskId, srcCols);
            const { error } = await saveChecklistColsMap(colsMap);
            if (error) { showToast(`Gagal menyalin tahapan: ${error.message}`); return; }
            projectDataCache.checklistColsMap = colsMap;
            showToast(`${srcCols.length} tahapan disalin dari "${srcTask.title}" ✓`);
            renderProjectUpdateView();
        };

        global.syncChecklistColsFromTasks = global.copyChecklistColsFromAnotherTask;

        global.updateChecklistCell = async function (studentId, encodedCol, newVal, selectEl) {
            const colName = decodeURIComponent(encodedCol || '');
            if (!studentId || !colName) return;
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'mengubah status tahapan')) return;
            const { eligible, activeTaskId } = resolveActiveChecklistTask(projectDataCache.allTasks || [], projectChecklistState.subconc || '');
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
            const normVal = normalizeChecklistStatus(newVal);
            const stOpt = CHECKLIST_STATUS_OPTIONS.find((o) => o.value === normVal) || CHECKLIST_STATUS_OPTIONS[0];
            const rowMap = projectDataCache.checklistRowMap || {};
            const existing = rowMap[studentId] || { student_id: studentId, items: {}, item_notes: {}, notes: '', by_task: {} };
            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId));
            const curEntry = getChecklistEntryForTask(existing, activeTaskId, allowLegacy);
            const nextItems = { ...(curEntry.items || {}), [colName]: normVal };
            const nowIso = new Date().toISOString();
            const nextRow = mergeChecklistEntryForTask(existing, studentId, activeTaskId, {
                items: nextItems,
                item_notes: { ...(curEntry.item_notes || {}) },
                notes: curEntry.notes || ''
            }, currentUser.full_name || currentUser.username || 'PJ Subkon', nowIso);

            if (selectEl) {
                selectEl.className = `w-full max-w-[126px] mx-auto block px-2.5 py-2 rounded-xl border text-xs font-extrabold text-center cursor-pointer focus:outline-none ${stOpt.cls}`;
            }

            const { error } = await supabase.from('app_settings').upsert({
                key: `${CHECKLIST_ROW_PREFIX}${studentId}`,
                value: JSON.stringify(nextRow),
                updated_at: nowIso
            }, { onConflict: 'key' });

            if (error) {
                showToast(`Gagal menyimpan status: ${error.message}`);
                return;
            }
            const sy = global.scrollY || 0;
            rowMap[studentId] = nextRow;
            projectDataCache.checklistRowMap = rowMap;
            showToast(normVal === 'revisi'
                ? `Status "${colName}" → Revisi. Silakan tulis detail revisinya ↓`
                : `Project Update "${colName}" → ${stOpt.label} ✓`);
            if (normVal === 'revisi' || normVal === 'done') {
                sendAniTrackPush({
                    mode: 'project_update',
                    student_id: studentId,
                    title: normVal === 'revisi' ? `🔴 Revisi Project Update: ${colName}` : `✅ Tahapan Selesai: ${colName}`,
                    body: normVal === 'revisi'
                        ? `Tahapan "${colName}" perlu revisi. Buka AniTrack untuk melihat catatan guru.`
                        : `Tahapan "${colName}" kamu sudah ditandai Done oleh Guru PJ.`
                });
            }
            renderProjectUpdateView();
            global.requestAnimationFrame?.(() => {
                global.scrollTo(0, sy);
                if (normVal === 'revisi') {
                    const isMobileCards = global.innerWidth < 768 && projectChecklistState.mobileViewMode !== 'table';
                    if (isMobileCards) {
                        const stuCols = getChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId);
                        const colIdx = stuCols.indexOf(colName);
                        const ta = colIdx >= 0 ? document.getElementById(`ckStageNoteMob_${studentId}_${colIdx}`) : null;
                        if (ta) {
                            ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            ta.focus();
                        }
                    } else if (selectEl) {
                        global.openChecklistStageNoteModal(studentId, encodedCol);
                    }
                }
            });
        };

        global.saveChecklistStageNote = async function (studentId, encodedCol, inputId, btn) {
            const colName = decodeURIComponent(encodedCol || '');
            const inp = document.getElementById(inputId);
            if (!studentId || !colName || !inp) return;
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'menyimpan catatan revisi')) return;
            const { eligible, activeTaskId } = resolveActiveChecklistTask(projectDataCache.allTasks || [], projectChecklistState.subconc || '');
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
            const noteText = inp.value.trim();
            const rowMap = projectDataCache.checklistRowMap || {};
            const existing = rowMap[studentId] || { student_id: studentId, items: {}, item_notes: {}, notes: '', by_task: {} };
            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId));
            const curEntry = getChecklistEntryForTask(existing, activeTaskId, allowLegacy);
            const nextItemNotes = { ...(curEntry.item_notes || {}) };
            if (noteText) nextItemNotes[colName] = noteText;
            else delete nextItemNotes[colName];

            const nowIso = new Date().toISOString();
            const nextRow = mergeChecklistEntryForTask(existing, studentId, activeTaskId, {
                items: { ...(curEntry.items || {}) },
                item_notes: nextItemNotes,
                notes: curEntry.notes || ''
            }, currentUser.full_name || currentUser.username || 'PJ Subkon', nowIso);

            const prevLabel = btn ? btn.textContent : '';
            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
            const { error } = await supabase.from('app_settings').upsert({
                key: `${CHECKLIST_ROW_PREFIX}${studentId}`,
                value: JSON.stringify(nextRow),
                updated_at: nowIso
            }, { onConflict: 'key' });
            if (btn) { btn.disabled = false; btn.textContent = prevLabel; }
            if (error) { showToast(`Gagal menyimpan catatan revisi: ${error.message}`); return; }

            const sy = global.scrollY || 0;
            rowMap[studentId] = nextRow;
            projectDataCache.checklistRowMap = rowMap;
            document.getElementById('anitrackStageNoteModal')?.classList.add('hidden');
            showToast(noteText ? `Catatan revisi "${colName}" tersimpan ✓` : `Catatan revisi "${colName}" dihapus.`);
            if (noteText) {
                sendAniTrackPush({
                    mode: 'project_update',
                    student_id: studentId,
                    title: `🔴 Catatan Revisi: ${colName}`,
                    body: noteText
                });
            }
            renderProjectUpdateView();
            global.requestAnimationFrame?.(() => global.scrollTo(0, sy));
        };

        global.openChecklistStageNoteModal = function (studentId, encodedCol) {
            const colName = decodeURIComponent(encodedCol || '');
            if (!studentId || !colName) return;
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'mengisi catatan revisi')) return;
            const { eligible, activeTaskId, activeTask } = resolveActiveChecklistTask(projectDataCache.allTasks || [], projectChecklistState.subconc || '');
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId));
            const rowData = getChecklistEntryForTask((projectDataCache.checklistRowMap || {})[studentId], activeTaskId, allowLegacy);
            const curNote = String(rowData.item_notes?.[colName] || '').trim();

            let modal = document.getElementById('anitrackStageNoteModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'anitrackStageNoteModal';
                modal.className = 'fixed inset-0 z-[86] hidden bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4';
                modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
                document.body.appendChild(modal);
            }
            modal.innerHTML = `
                <div class="w-full max-w-md bg-white border border-[#EDF1F7] rounded-2xl shadow-2xl overflow-hidden">
                    <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#FFF5F7] flex items-start justify-between gap-3">
                        <div class="min-w-0">
                            <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#BE123C]">🔴 Catatan Revisi Khusus Tahapan</div>
                            <div class="text-sm font-extrabold text-[#1E293B] truncate mt-0.5">${esc(colName)}</div>
                            ${activeTask ? `<div class="text-[11px] font-bold text-[#1D5E55] truncate">📂 ${esc(activeTask.title)}</div>` : ''}
                            <div class="text-xs text-slate-500 truncate">${esc(stu?.full_name || 'Siswa')} ${stu?.class_name ? `(${esc(stu.class_name)})` : ''}</div>
                        </div>
                        <button type="button" onclick="document.getElementById('anitrackStageNoteModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-xl bg-white border border-[#E2E8F0] text-slate-500 hover:text-slate-800 font-bold text-sm cursor-pointer shrink-0">✕</button>
                    </div>
                    <div class="p-5 space-y-3.5">
                        <div>
                            <label for="desktopStageNoteTextarea" class="block text-xs font-bold text-slate-600 mb-1.5">Detail yang perlu diperbaiki siswa:</label>
                            <textarea id="desktopStageNoteTextarea" rows="4"
                                placeholder="Contoh: Perbaiki timing gerakan tangan di detik 0:08 dan tambahkan audio ambience..."
                                class="w-full px-3.5 py-2.5 bg-[#FAFBFD] focus:bg-white border border-[#FECDD6] rounded-xl text-sm text-[#1E293B] focus:outline-none focus:border-[#E11D48]">${esc(curNote)}</textarea>
                            <p class="text-[11px] text-slate-400 mt-1">Catatan ini akan muncul tepat di bawah tahapan <strong>${esc(colName)}</strong> di HP siswa, PDF Rapor, &amp; pesan WhatsApp.</p>
                        </div>
                        <div class="flex items-center justify-end gap-2">
                            <button type="button" onclick="document.getElementById('anitrackStageNoteModal').classList.add('hidden')"
                                class="px-3.5 py-2 rounded-xl bg-[#F3F6FB] hover:bg-[#E2E8F0] text-slate-600 text-xs font-bold cursor-pointer">
                                Tutup
                            </button>
                            <button type="button" onclick="saveChecklistStageNote('${studentId}', '${encodeURIComponent(colName)}', 'desktopStageNoteTextarea', this)"
                                class="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold shadow-sm transition cursor-pointer">
                                💾 Simpan Catatan Revisi
                            </button>
                        </div>
                    </div>
                </div>
            `;
            modal.classList.remove('hidden');
            setTimeout(() => document.getElementById('desktopStageNoteTextarea')?.focus(), 50);
        };

        global.markAllChecklistDone = async function (studentId) {
            if (!studentId) return;
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'menandai semua tahapan Done')) return;
            const { eligible, activeTaskId, activeTask } = resolveActiveChecklistTask(projectDataCache.allTasks || [], projectChecklistState.subconc || '');
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
            const stuCols = getChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId);
            const taskLabel = activeTask ? ` pada tugas "${activeTask.title}"` : '';
            if (!confirm(`Tandai semua ${stuCols.length} tahapan milik ${stu?.full_name || 'siswa ini'}${taskLabel} menjadi DONE?`)) return;

            const rowMap = projectDataCache.checklistRowMap || {};
            const existing = rowMap[studentId] || { student_id: studentId, items: {}, item_notes: {}, notes: '', by_task: {} };
            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId));
            const curEntry = getChecklistEntryForTask(existing, activeTaskId, allowLegacy);
            const nextItems = { ...(curEntry.items || {}) };
            stuCols.forEach((c) => { nextItems[c] = 'done'; });
            const nowIso = new Date().toISOString();
            const nextRow = mergeChecklistEntryForTask(existing, studentId, activeTaskId, {
                items: nextItems,
                item_notes: { ...(curEntry.item_notes || {}) },
                notes: curEntry.notes || ''
            }, currentUser.full_name || currentUser.username || 'PJ Subkon', nowIso);

            const { error } = await supabase.from('app_settings').upsert({
                key: `${CHECKLIST_ROW_PREFIX}${studentId}`,
                value: JSON.stringify(nextRow),
                updated_at: nowIso
            }, { onConflict: 'key' });

            if (error) { showToast(`Gagal menyimpan: ${error.message}`); return; }
            const sy = global.scrollY || 0;
            rowMap[studentId] = nextRow;
            projectDataCache.checklistRowMap = rowMap;
            showToast(`Semua tahapan ${stu?.full_name || 'siswa'} ditandai DONE ✓`);
            renderProjectUpdateView();
            global.requestAnimationFrame?.(() => global.scrollTo(0, sy));
        };

        global.saveChecklistNote = async function (studentId, btn, customInputId) {
            const inp = document.getElementById(customInputId || `ckNote_${studentId}`);
            if (!inp) return;
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'menyimpan Notes PJ Subkon')) return;
            const { eligible, activeTaskId } = resolveActiveChecklistTask(projectDataCache.allTasks || [], projectChecklistState.subconc || '');
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
            const noteText = inp.value.trim();
            const rowMap = projectDataCache.checklistRowMap || {};
            const existing = rowMap[studentId] || { student_id: studentId, items: {}, item_notes: {}, notes: '', by_task: {} };
            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(projectDataCache.checklistColsMap || {}, stu?.sub_concentration || '', activeTaskId));
            const curEntry = getChecklistEntryForTask(existing, activeTaskId, allowLegacy);
            const nowIso = new Date().toISOString();
            const nextRow = mergeChecklistEntryForTask(existing, studentId, activeTaskId, {
                items: { ...(curEntry.items || {}) },
                item_notes: { ...(curEntry.item_notes || {}) },
                notes: noteText
            }, currentUser.full_name || currentUser.username || 'PJ Subkon', nowIso);
            const prevLabel = btn ? btn.textContent : 'Simpan';
            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
            const { error } = await supabase.from('app_settings').upsert({
                key: `${CHECKLIST_ROW_PREFIX}${studentId}`,
                value: JSON.stringify(nextRow),
                updated_at: nowIso
            }, { onConflict: 'key' });
            if (btn) { btn.disabled = false; btn.textContent = prevLabel; }
            if (error) { showToast(`Gagal menyimpan Notes: ${error.message}`); return; }
            const sy = global.scrollY || 0;
            rowMap[studentId] = nextRow;
            projectDataCache.checklistRowMap = rowMap;
            showToast('Catatan PJ Subkon tersimpan ✓');
            renderProjectUpdateView();
            global.requestAnimationFrame?.(() => global.scrollTo(0, sy));
        };

        global.editStudentDriveQuick = async function (studentId, studentName) {
            const stu = (projectDataCache.allStudentsList || []).find((s) => s.id === studentId);
            if (!requireCanEditChecklistSubconc(stu?.sub_concentration || '', 'mengubah Link Drive siswa')) return;
            const cur = stu?.project_drive_url || '';
            const next = prompt(`Masukkan Link Folder Google Drive Project untuk ${studentName}:`, cur);
            if (next === null) return;
            const trimmed = next.trim();
            if (trimmed && !/^https?:\/\//i.test(trimmed)) {
                showToast('Link Google Drive harus diawali https://');
                return;
            }
            const { error } = await supabase.from('profiles').update({ project_drive_url: trimmed || null }).eq('id', studentId);
            if (error) { showToast(`Gagal menyimpan Link Drive: ${error.message}`); return; }
            if (stu) stu.project_drive_url = trimmed || null;
            const stuScoped = (projectDataCache.studentList || []).find((s) => s.id === studentId);
            if (stuScoped) stuScoped.project_drive_url = trimmed || null;
            showToast(`Link Google Drive ${studentName} diperbarui ✓`);
            renderProjectUpdateView();
            renderProjectTrackerBody();
        };

        function buildChecklistExportMeta() {
            const { allStudentsList = [], studentList = [], allTasks = [] } = projectDataCache;
            const isAdminStaff = isAnyAdmin(currentUser);
            const curTab = projectChecklistState.subconc || '';
            const clsFilter = projectChecklistState.className || '';
            const cleanSlug = (str) => String(str || '').trim().replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            const mentorShort = cleanSlug((currentUser.full_name || currentUser.username || 'Guru').split(/\s+/).slice(0, 2).join(' '));
            const { eligible, activeTaskId, activeTask } = resolveActiveChecklistTask(allTasks, curTab);
            const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);

            const subconcsToBuild = SUBCONCS.includes(curTab)
                ? [curTab]
                : (curTab === '__group_2d'
                    ? SUBCONCS.filter((sc) => sc.startsWith('2D'))
                    : (curTab === '__group_3d'
                        ? SUBCONCS.filter((sc) => sc.startsWith('3D'))
                        : SUBCONCS));

            const getSourceStudentsForSubconc = (sc) => {
                if (activeTask?.sub_concentration && activeTask.sub_concentration !== sc) return [];
                const useAll = expectedRole === 'superadmin' || isAdminStaff || myPjSubconcs.includes(sc);
                const pool = useAll ? allStudentsList : studentList;
                return pool.filter((s) => s.sub_concentration === sc && (!clsFilter || s.class_name === clsFilter));
            };

            const parts = [];
            if (activeTask?.title) parts.push(cleanSlug(activeTask.title).slice(0, 28));
            if (SUBCONCS.includes(curTab)) {
                parts.push(cleanSlug(curTab));
                if (!isAdminStaff && expectedRole === 'mentor' && !myPjSubconcs.includes(curTab)) {
                    parts.push(staffScopeMode === 'homeroom' && myHomeroomClass ? `WaliKelas-${cleanSlug(myHomeroomClass)}` : `Bimbingan-${mentorShort}`);
                }
            } else if (curTab === '__group_2d') {
                parts.push('Semua-2D');
                if (!isAdminStaff && expectedRole === 'mentor') {
                    parts.push(staffScopeMode === 'homeroom' && myHomeroomClass ? `WaliKelas-${cleanSlug(myHomeroomClass)}` : `Bimbingan-${mentorShort}`);
                }
            } else if (curTab === '__group_3d') {
                parts.push('Semua-3D');
                if (!isAdminStaff && expectedRole === 'mentor') {
                    parts.push(staffScopeMode === 'homeroom' && myHomeroomClass ? `WaliKelas-${cleanSlug(myHomeroomClass)}` : `Bimbingan-${mentorShort}`);
                }
            } else if (expectedRole === 'mentor' || staffScopeMode === 'mentees' || (staffScopeMode === 'homeroom' && myHomeroomClass)) {
                parts.push(staffScopeMode === 'homeroom' && myHomeroomClass ? `WaliKelas-${cleanSlug(myHomeroomClass)}` : `Bimbingan-${mentorShort}`);
            } else {
                parts.push('Semua-Subkon');
            }

            if (clsFilter && !parts.some((p) => p.toLowerCase().includes(cleanSlug(clsFilter).toLowerCase()))) {
                parts.push(`Kelas-${cleanSlug(clsFilter)}`);
            }

            return {
                subconcsToBuild,
                getSourceStudentsForSubconc,
                activeTaskId,
                activeTask,
                activeTaskIdx,
                scopeSlug: parts.filter(Boolean).join('_') || 'Semua-Subkon'
            };
        }

        global.downloadChecklistTemplateXlsx = async function () {
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); return; }
            const { checklistColsMap = {}, checklistRowMap = {} } = projectDataCache;
            const statusText = Object.fromEntries(CHECKLIST_STATUS_OPTIONS.map((o) => [o.value, o.label]));
            const wb = global.XLSX.utils.book_new();
            const { subconcsToBuild, getSourceStudentsForSubconc, activeTaskId, activeTask, activeTaskIdx, scopeSlug } = buildChecklistExportMeta();
            const editableSubconcs = subconcsToBuild.filter((sc) => canEditChecklistSubconc(sc));
            if (!editableSubconcs.length) {
                showToast('Anda hanya dapat mengunduh template edit untuk Sub-Konsentrasi yang Anda pegang sebagai PJ.');
                return;
            }

            editableSubconcs.forEach((sc) => {
                const cols = getChecklistColsForTask(checklistColsMap, sc, activeTaskId);
                const scStudents = getSourceStudentsForSubconc(sc);
                let rows = [];
                if (scStudents.length) {
                    rows = scStudents.map((s, i) => {
                        const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(checklistColsMap, sc, activeTaskId));
                        const rd = getChecklistEntryForTask(checklistRowMap[s.id], activeTaskId, allowLegacy);
                        const obj = {
                            No: i + 1,
                            'Nama Siswa': s.full_name,
                            Username: s.username || '',
                            Kelas: s.class_name || '',
                            'Link Google Drive': s.project_drive_url || ''
                        };
                        cols.forEach((c) => {
                            obj[c] = statusText[normalizeChecklistStatus(rd.items?.[c])] || 'None';
                        });
                        obj.Notes = rd.notes || '';
                        return obj;
                    });
                } else {
                    const sample = {
                        No: 1,
                        'Nama Siswa': 'CONTOH NAMA SISWA (Sesuaikan dengan database)',
                        Username: 'siswa_contoh',
                        Kelas: 'X ANI A',
                        'Link Google Drive': 'https://drive.google.com/drive/folders/...'
                    };
                    cols.forEach((c, idx) => {
                        sample[c] = idx === 0 ? 'Done' : (idx === 1 ? 'WIP' : 'None');
                    });
                    sample.Notes = 'Catatan singkat PJ Sub-Konsentrasi (opsional)';
                    rows = [sample];
                }
                global.XLSX.utils.book_append_sheet(wb, makeWorksheet(rows), sc.slice(0, 31));
            });

            const guideRows = [
                { Kolom: 'Tugas Project Aktif', Wajib: 'Info', Keterangan: activeTask ? `${activeTask.title} (${activeTask.pipeline_stage || '-'})` : 'Umum' },
                { Kolom: 'Nama Siswa / Username', Wajib: 'YA', Keterangan: 'Dipakai sistem untuk mencocokkan akun siswa otomatis (jangan ubah Username).' },
                { Kolom: 'Kelas', Wajib: 'Info', Keterangan: 'Informasi kelas siswa (otomatis terisi).' },
                { Kolom: 'Link Google Drive', Wajib: 'Opsional', Keterangan: 'Jika diisi link https://..., otomatis memperbarui Link Folder Google Drive Project siswa.' },
                { Kolom: 'Kolom Tahapan', Wajib: 'YA', Keterangan: 'Isi status dengan salah satu: None, WIP, Revisi, atau Done.' },
                { Kolom: 'Notes', Wajib: 'Opsional', Keterangan: 'Catatan / masukan dari PJ Sub-Konsentrasi untuk siswa tersebut pada tugas ini.' }
            ];
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(guideRows, [38, 12, 72]), 'Panduan Pengisian');

            const stamp = getJakartaYmd(new Date());
            const fileName = `Format-ProjectUpdate_${scopeSlug}_${stamp}.xlsx`;
            global.XLSX.writeFile(wb, fileName);
            showToast(`Template diunduh: ${fileName} ✓`);
        };

        global.handleChecklistImportFile = async function (inp) {
            const file = inp?.files?.[0];
            if (!file) return;
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); inp.value = ''; return; }
            try {
                const buf = await file.arrayBuffer();
                const wb = global.XLSX.read(buf, { type: 'array' });
                const { allStudentsList = [], allTasks = [], checklistColsMap = {}, checklistRowMap = {} } = projectDataCache;
                const { eligible, activeTaskId, activeTask } = resolveActiveChecklistTask(allTasks, projectChecklistState.subconc || '');
                const activeTaskIdx = eligible.findIndex((t) => t.id === activeTaskId);
                const byName = Object.fromEntries(allStudentsList.map((s) => [(s.full_name || '').trim().toLowerCase(), s]));
                const byUser = Object.fromEntries(allStudentsList.map((s) => [(s.username || '').trim().toLowerCase(), s]));

                const normKey = (k) => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                const updatesMap = new Map();

                wb.SheetNames.forEach((shName) => {
                    if (/panduan|guide/i.test(shName)) return;
                    const ws = wb.Sheets[shName];
                    const aoa = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                    if (!aoa.length) return;

                    let headerRowIdx = 0;
                    for (let r = 0; r < Math.min(5, aoa.length); r++) {
                        const rowStr = (aoa[r] || []).map(normKey);
                        if (rowStr.some((c) => c === 'namasiswa' || c === 'nama')) { headerRowIdx = r; break; }
                    }
                    const h1 = aoa[headerRowIdx] || [];
                    const h2 = aoa[headerRowIdx + 1] || [];
                    const h1NameIdx = h1.findIndex((c) => ['namasiswa', 'nama', 'siswa'].includes(normKey(c)));
                    const h2NameBlank = h1NameIdx >= 0 ? !String(h2[h1NameIdx] || '').trim() : true;
                    const isTwoRowHeader = h2NameBlank && h1.some((c) => /^status$/i.test(String(c || '').trim())) && h2.some((c) => String(c || '').trim().length > 0 && !/^\d+(\.0)?$/.test(String(c || '').trim()));
                    const dataStart = isTwoRowHeader ? headerRowIdx + 2 : headerRowIdx + 1;
                    const maxCols = Math.max(h1.length, isTwoRowHeader ? h2.length : 0);
                    const headers = [];
                    for (let c = 0; c < maxCols; c++) {
                        const top = String(h1[c] || '').trim();
                        const sub = isTwoRowHeader ? String(h2[c] || '').trim() : '';
                        headers.push(sub || top);
                    }

                    const nameIdx = headers.findIndex((h) => ['namasiswa', 'nama', 'siswa'].includes(normKey(h)));
                    const userIdx = headers.findIndex((h) => ['username', 'user'].includes(normKey(h)));
                    const driveIdx = headers.findIndex((h) => normKey(h).includes('drive') || normKey(h).includes('linkgoogle'));
                    const notesIdx = headers.findIndex((h) => normKey(h).startsWith('note') || normKey(h).includes('catatan'));

                    if (nameIdx < 0 && userIdx < 0) return;

                    const isAdminStaff = isAnyAdmin(currentUser);
                    const ignoredCols = new Set([nameIdx, userIdx, driveIdx, notesIdx]);
                    const statusCols = [];
                    headers.forEach((h, idx) => {
                        if (ignoredCols.has(idx) || !h) return;
                        const nk = normKey(h);
                        if (['no', 'nis', 'nisn', 'kelas', 'nohp', 'nowa', 'hp', 'wa', 'whatsapp', 'progress', 'progres', 'pembimbing', 'subkonsentrasi', 'diupdateoleh', 'tugasproject'].includes(nk)) return;
                        statusCols.push({ idx, name: h });
                    });

                    for (let r = dataStart; r < aoa.length; r++) {
                        const row = aoa[r] || [];
                        const rawName = nameIdx >= 0 ? String(row[nameIdx] || '').trim() : '';
                        const rawUser = userIdx >= 0 ? String(row[userIdx] || '').replace(/^@/, '').trim().toLowerCase() : '';
                        if (!rawName && !rawUser) continue;
                        const stu = (rawUser && byUser[rawUser]) || (rawName && byName[rawName.toLowerCase()]);
                        if (!stu) continue;
                        if (!canEditChecklistSubconc(stu.sub_concentration || '')) continue;

                        const driveVal = driveIdx >= 0 ? String(row[driveIdx] || '').trim() : '';
                        const noteVal = notesIdx >= 0 ? String(row[notesIdx] || '').trim() : '';
                        const stuCols = getChecklistColsForTask(checklistColsMap, stu.sub_concentration || '', activeTaskId);
                        const colLookup = Object.fromEntries(stuCols.map((c) => [normKey(c), c]));

                        const items = {};
                        statusCols.forEach((sc) => {
                            const rawSt = String(row[sc.idx] || '').trim();
                            if (!rawSt) return;
                            const targetCol = colLookup[normKey(sc.name)] || sc.name;
                            items[targetCol] = normalizeChecklistStatus(rawSt);
                        });

                        const prev = updatesMap.get(stu.id) || { stu, driveUrl: '', items: {}, note: '' };
                        if (driveVal && /^https?:\/\//i.test(driveVal)) prev.driveUrl = driveVal;
                        if (noteVal) prev.note = noteVal;
                        Object.assign(prev.items, items);
                        updatesMap.set(stu.id, prev);
                    }
                });

                const matched = [...updatesMap.values()].filter((u) => u.driveUrl || u.note || Object.keys(u.items).length > 0);
                if (!matched.length) {
                    showToast('Tidak ada data siswa yang cocok dengan database pada file tersebut.');
                    inp.value = '';
                    return;
                }

                const driveCnt = matched.filter((m) => m.driveUrl).length;
                const statusCnt = matched.filter((m) => Object.keys(m.items).length > 0 || m.note).length;
                const taskPromptLabel = activeTask ? `\n📂 Tugas Project Tujuan: "${activeTask.title}"` : '';
                if (!confirm(`Ditemukan ${matched.length} siswa cocok dari "${file.name}":${taskPromptLabel}\n• ${driveCnt} Link Google Drive\n• ${statusCnt} data status / Notes\n\nImpor dan simpan ke Project Update sekarang?`)) {
                    inp.value = '';
                    return;
                }

                const nowIso = new Date().toISOString();
                const updaterName = currentUser.full_name || currentUser.username || 'Admin';
                showToast(`Mengimpor ${matched.length} data siswa...`);

                for (let i = 0; i < matched.length; i += 10) {
                    const chunk = matched.slice(i, i + 10);
                    await Promise.all(chunk.map(async (entry) => {
                        if (entry.driveUrl && entry.driveUrl !== entry.stu.project_drive_url) {
                            await supabase.from('profiles').update({ project_drive_url: entry.driveUrl }).eq('id', entry.stu.id);
                        }
                        if (Object.keys(entry.items).length > 0 || entry.note) {
                            const existing = checklistRowMap[entry.stu.id] || { student_id: entry.stu.id, items: {}, item_notes: {}, notes: '', by_task: {} };
                            const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(checklistColsMap, entry.stu.sub_concentration || '', activeTaskId));
                            const curEntry = getChecklistEntryForTask(existing, activeTaskId, allowLegacy);
                            const nextRow = mergeChecklistEntryForTask(existing, entry.stu.id, activeTaskId, {
                                items: { ...(curEntry.items || {}), ...entry.items },
                                item_notes: { ...(curEntry.item_notes || {}) },
                                notes: entry.note || curEntry.notes || ''
                            }, updaterName, nowIso);
                            await supabase.from('app_settings').upsert({
                                key: `${CHECKLIST_ROW_PREFIX}${entry.stu.id}`,
                                value: JSON.stringify(nextRow),
                                updated_at: nowIso
                            }, { onConflict: 'key' });
                        }
                    }));
                }

                showToast(`${matched.length} data siswa berhasil diimpor ke Project Update ✓`);
                await loadProjectTracker();
            } catch (err) {
                showToast(`Gagal mengimpor spreadsheet: ${err.message || err}`);
            } finally {
                inp.value = '';
            }
        };

        global.exportChecklistXlsx = async function () {
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); return; }
            const { checklistColsMap = {}, checklistRowMap = {}, mentorsList = [] } = projectDataCache;
            const mentorMap = Object.fromEntries(mentorsList.map((m) => [m.id, m.full_name]));
            const statusText = Object.fromEntries(CHECKLIST_STATUS_OPTIONS.map((o) => [o.value, o.label]));
            const wb = global.XLSX.utils.book_new();
            const { subconcsToBuild, getSourceStudentsForSubconc, activeTaskId, activeTask, activeTaskIdx, scopeSlug } = buildChecklistExportMeta();

            let sheetAdded = 0;
            subconcsToBuild.forEach((sc) => {
                const cols = getChecklistColsForTask(checklistColsMap, sc, activeTaskId);
                const scStudents = getSourceStudentsForSubconc(sc);
                if (!scStudents.length && subconcsToBuild.length > 1) return;
                const rows = scStudents.map((s, i) => {
                    const allowLegacy = !activeTaskId || (activeTaskIdx === 0 && !hasCustomChecklistColsForTask(checklistColsMap, sc, activeTaskId));
                    const rd = getChecklistEntryForTask(checklistRowMap[s.id], activeTaskId, allowLegacy);
                    const doneCnt = cols.filter((c) => normalizeChecklistStatus(rd.items?.[c]) === 'done').length;
                    const pct = cols.length ? Math.round((doneCnt / cols.length) * 100) : 0;
                    const obj = {
                        No: i + 1,
                        'Nama Siswa': s.full_name,
                        Username: `@${s.username}`,
                        Kelas: s.class_name || '-',
                        'Sub-Konsentrasi': sc,
                        'Tugas Project': activeTask?.title || '-',
                        Progress: `${doneCnt}/${cols.length} (${pct}%)`,
                        'No. HP': formatWhatsappDisplay(s.whatsapp_number) || '-',
                        'Link Google Drive': s.project_drive_url || '-',
                        Pembimbing: (s.mentor_id && mentorMap[s.mentor_id]) || '-'
                    };
                    cols.forEach((c) => {
                        const stLbl = statusText[normalizeChecklistStatus(rd.items?.[c])] || 'None';
                        const sn = String(rd.item_notes?.[c] || '').trim();
                        obj[c] = sn ? `${stLbl} (${sn})` : stLbl;
                    });
                    obj.Notes = rd.notes || '';
                    obj['Diupdate Oleh'] = rd.updated_by || '';
                    return obj;
                });
                global.XLSX.utils.book_append_sheet(wb, makeWorksheet(rows), sc.slice(0, 31));
                sheetAdded++;
            });

            if (!sheetAdded) {
                showToast('Tidak ada data siswa pada filter saat ini untuk diekspor.');
                return;
            }

            const stamp = getJakartaYmd(new Date());
            const fileName = `Project-Update_${scopeSlug}_${stamp}.xlsx`;
            global.XLSX.writeFile(wb, fileName);
            showToast(`Excel diunduh: ${fileName} ✓`);
        };

        global.jumpToStudentProjectReview = function (taskId, studentQuery) {
            projectViewMode = 'tasks';
            expandedProjectIds.clear();
            expandedProjectIds.add(taskId);
            projectReviewState = { status: 'all', className: '', search: studentQuery || '', page: 1 };
            renderProjectTrackerBody();
        };

        global.toggleProjectSubmissions = function (taskId) {
            if (expandedProjectIds.has(taskId)) {
                expandedProjectIds.delete(taskId);
            } else {
                expandedProjectIds.clear();
                expandedProjectIds.add(taskId);
                const { subMap, studentList, allTasks } = projectDataCache;
                const task = allTasks.find((t) => t.id === taskId);
                const eligible = studentList.filter((s) => !task?.sub_concentration || s.sub_concentration === task.sub_concentration);
                const hasActive = eligible.some((s) => (subMap[`${taskId}__${s.id}`]?.status || 'belum_mulai') !== 'belum_mulai');
                projectReviewState = { status: hasActive ? 'active' : 'all', className: '', search: '', page: 1 };
            }
            renderProjectTrackerBody();
        };

        global.updateProjectDeadline = async function (taskId, newDate) {
            const { error } = await supabase
                .from('project_tasks')
                .update({ due_date: newDate || null })
                .eq('id', taskId);
            if (error) { showToast(`Gagal ubah deadline: ${error.message}`); return; }
            showToast('Deadline tugas project diperbarui ✓');
            loadProjectTracker();
            if (staffProjectViewMode === 'timeline') renderStaffTimelines();
        };

        global.updateProjectStartDate = async function (taskId, newStartDate) {
            const taskObj = (projectDataCache.allTasks || []).find((x) => x.id === taskId);
            if (newStartDate && taskObj?.due_date && newStartDate > String(taskObj.due_date).slice(0, 10)) {
                showToast('Tanggal mulai tidak boleh melewati deadline tugas.');
                renderProjectTrackerBody();
                return;
            }
            const res = await saveTaskStartDate(taskId, newStartDate);
            if (!res.ok) { showToast(`Gagal ubah tanggal mulai: ${res.error || ''}`); return; }
            if (projectDataCache) projectDataCache.taskScheduleMap = res.map || {};
            showToast(newStartDate ? 'Tanggal mulai tugas tersimpan ke Schedule Timeline ✓' : 'Tanggal mulai dikembalikan ke otomatis ✓');
            if (staffProjectViewMode === 'timeline') renderStaffTimelines();
        };

        global.deleteProjectTask = async function (taskId) {
            if (!isAnyAdmin(currentUser)) {
                showToast('Hanya Admin / Superadmin yang dapat menghapus tugas project.');
                return;
            }
            if (!confirm('Hapus tugas project ini beserta seluruh data pengumpulannya?')) return;
            const { error } = await supabase.from('project_tasks').delete().eq('id', taskId);
            if (error) { showToast(`Gagal menghapus tugas: ${error.message}`); return; }
            await supabase.from('app_settings').delete().eq('key', `${PROJECT_FILES_PREFIX}${taskId}`);
            expandedProjectIds.delete(taskId);
            showToast('Tugas project dihapus.');
            loadProjectTracker();
        };

        // ==================== EDITOR MULTI-FILE PENAMAAN TUGAS PROJECT ====================
        const TASK_FILE_EXT_OPTIONS = ['.pdf', '.mp4', '.mov', '.png', '.jpg', '.blend', '.fbx', '.obj', '.aep', '.psd', '.ai', '.zip', '.wav', '.mp3', '.docx', '.pptx'];

        function renderTaskFilesEditorRows(task, items) {
            const rowsEl = document.getElementById('taskFilesEditorRows');
            if (!rowsEl) return;
            const stageTag = ({ 'Pre-Production': 'PreProd', 'Production': 'Prod', 'Post-Production': 'PostProd' })[task?.pipeline_stage] || 'Project';
            rowsEl.innerHTML = items.map((it, idx) => {
                const curExt = it.ext || '.pdf';
                const hasPreset = TASK_FILE_EXT_OPTIONS.includes(curExt);
                const slug = toSlugPascal(it.label || 'File', 4, 30);
                return `
                    <div class="tfe-row rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3 space-y-2">
                        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <span class="hidden sm:inline-flex w-6 h-6 rounded-md bg-[#EAF4FF] text-[#0082E6] font-mono text-[11px] font-extrabold items-center justify-center shrink-0">${idx + 1}</span>
                            <input type="text" value="${esc(it.label || '')}" placeholder="Nama / jenis file (mis: Storyline, Model3D, RenderScene01)"
                                oninput="updateTaskFilesEditorPreview()"
                                class="tfe-label flex-1 px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs font-semibold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                            <select onchange="updateTaskFilesEditorPreview()"
                                class="tfe-ext px-2.5 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]">
                                ${TASK_FILE_EXT_OPTIONS.map((ex) => `<option value="${ex}" ${curExt === ex ? 'selected' : ''}>${ex}</option>`).join('')}
                                ${!hasPreset ? `<option value="${esc(curExt)}" selected>${esc(curExt)}</option>` : ''}
                            </select>
                            <button type="button" onclick="removeTaskFilesEditorRow(this)" title="Hapus file ini"
                                class="px-2.5 py-2 rounded-lg bg-[#FFF0F4] hover:bg-[#F13B6E] text-[#E11D48] hover:text-white text-xs font-bold transition cursor-pointer shrink-0">✕</button>
                        </div>
                        <div class="text-[10.5px] font-mono text-slate-500 pl-0 sm:pl-8 truncate">
                            Preview: <strong class="tfe-preview text-[#0082E6]">[Kelas]_[NamaSiswa]_${stageTag}_${esc(slug)}${esc(curExt)}</strong>
                        </div>
                    </div>`;
            }).join('');
        }

        let activeTaskFilesEditorTask = null;

        global.updateTaskFilesEditorPreview = function () {
            if (!activeTaskFilesEditorTask) return;
            const stageTag = ({ 'Pre-Production': 'PreProd', 'Production': 'Prod', 'Post-Production': 'PostProd' })[activeTaskFilesEditorTask?.pipeline_stage] || 'Project';
            document.querySelectorAll('#taskFilesEditorRows .tfe-row').forEach((row) => {
                const lbl = row.querySelector('.tfe-label')?.value.trim() || 'File';
                const ext = row.querySelector('.tfe-ext')?.value || '.pdf';
                const prev = row.querySelector('.tfe-preview');
                if (prev) prev.textContent = `[Kelas]_[NamaSiswa]_${stageTag}_${toSlugPascal(lbl, 4, 30)}${ext}`;
            });
        };

        global.addTaskFilesEditorRow = function () {
            if (!activeTaskFilesEditorTask) return;
            const cur = Array.from(document.querySelectorAll('#taskFilesEditorRows .tfe-row')).map((row) => ({
                label: row.querySelector('.tfe-label')?.value || '',
                ext: row.querySelector('.tfe-ext')?.value || '.pdf'
            }));
            cur.push({ label: '', ext: detectSuggestedFileExt(activeTaskFilesEditorTask) });
            renderTaskFilesEditorRows(activeTaskFilesEditorTask, cur);
            const inputs = document.querySelectorAll('#taskFilesEditorRows .tfe-label');
            inputs[inputs.length - 1]?.focus();
        };

        global.removeTaskFilesEditorRow = function (btn) {
            const rows = document.querySelectorAll('#taskFilesEditorRows .tfe-row');
            if (rows.length <= 1) {
                showToast('Minimal harus ada 1 format file.');
                return;
            }
            btn.closest('.tfe-row')?.remove();
            const cur = Array.from(document.querySelectorAll('#taskFilesEditorRows .tfe-row')).map((row) => ({
                label: row.querySelector('.tfe-label')?.value || '',
                ext: row.querySelector('.tfe-ext')?.value || '.pdf'
            }));
            renderTaskFilesEditorRows(activeTaskFilesEditorTask, cur);
        };

        global.openTaskFilesEditor = function (taskId) {
            const task = (projectDataCache.allTasks || []).find((t) => t.id === taskId);
            if (!task) return;
            activeTaskFilesEditorTask = task;

            let modal = document.getElementById('taskFilesEditorModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'taskFilesEditorModal';
                modal.className = 'fixed inset-0 z-[82] hidden bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4';
                modal.onclick = (ev) => { if (ev.target === modal) modal.classList.add('hidden'); };
                document.body.appendChild(modal);
            }

            const existingCustom = projectDataCache.taskFilesMap?.[taskId] || null;
            const naming = buildProjectFileNaming(task, null, existingCustom);
            const initialItems = naming.files.map((f) => ({ label: f.label, ext: f.ext }));

            modal.innerHTML = `
                <div class="max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#EDF1F7] flex flex-col max-h-[88vh]">
                    <div class="px-5 py-4 border-b border-[#EDF1F7] bg-[#F7FAFF] flex items-center justify-between gap-3">
                        <div class="min-w-0">
                            <div class="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0082E6]">📝 Pengaturan Multi-File Penamaan Tugas</div>
                            <h3 class="text-sm sm:text-base font-extrabold text-[#1E293B] truncate">${esc(task.title)}</h3>
                            <p class="text-[11px] text-slate-500">Tambahkan semua file yang wajib dikumpulkan siswa untuk tugas ini (bisa 1, 2, 3, atau lebih).</p>
                        </div>
                        <button type="button" onclick="document.getElementById('taskFilesEditorModal').classList.add('hidden')"
                            class="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F5] text-slate-600 hover:text-[#F13B6E] font-bold text-sm cursor-pointer shrink-0">✕</button>
                    </div>
                    <div class="p-5 overflow-y-auto space-y-3 flex-1">
                        <div id="taskFilesEditorRows" class="space-y-2.5"></div>
                        <button type="button" onclick="addTaskFilesEditorRow()"
                            class="w-full py-2.5 rounded-xl border-2 border-dashed border-[#CBE5FF] hover:border-[#0095FF] bg-[#F7FAFF] hover:bg-[#EAF4FF] text-[#0082E6] text-xs font-extrabold transition cursor-pointer">
                            + Tambah File Lain untuk Tugas Ini
                        </button>
                    </div>
                    <div class="px-5 py-3.5 border-t border-[#EDF1F7] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
                        <button type="button" onclick="resetTaskFilesSpec('${task.id}')"
                            class="px-3 py-2 rounded-xl bg-white hover:bg-[#FFF0F4] border border-[#E2E8F0] text-slate-500 hover:text-[#E11D48] text-xs font-bold transition cursor-pointer">
                            ↻ Reset ke Otomatis
                        </button>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="document.getElementById('taskFilesEditorModal').classList.add('hidden')"
                                class="px-3.5 py-2 rounded-xl bg-[#F3F6FB] hover:bg-[#E2E8F0] text-slate-600 text-xs font-bold transition cursor-pointer">Batal</button>
                            <button type="button" onclick="saveTaskFilesEditor('${task.id}', this)"
                                class="px-4 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-bold shadow-blueGlow transition cursor-pointer">
                                💾 Simpan Format File
                            </button>
                        </div>
                    </div>
                </div>`;

            renderTaskFilesEditorRows(task, initialItems);
            modal.classList.remove('hidden');
        };

        global.saveTaskFilesEditor = async function (taskId, btn) {
            const items = Array.from(document.querySelectorAll('#taskFilesEditorRows .tfe-row')).map((row) => ({
                label: (row.querySelector('.tfe-label')?.value || '').trim(),
                ext: (row.querySelector('.tfe-ext')?.value || '.pdf').trim()
            })).filter((it) => it.label);

            if (!items.length) {
                showToast('Isi minimal 1 nama file terlebih dahulu.');
                return;
            }
            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
            const nowIso = new Date().toISOString();
            const { error } = await supabase.from('app_settings').upsert({
                key: `${PROJECT_FILES_PREFIX}${taskId}`,
                value: JSON.stringify(items),
                updated_at: nowIso
            }, { onConflict: 'key' });
            if (btn) { btn.disabled = false; btn.textContent = '💾 Simpan Format File'; }
            if (error) { showToast(`Gagal menyimpan format file: ${error.message}`); return; }

            if (!projectDataCache.taskFilesMap) projectDataCache.taskFilesMap = {};
            projectDataCache.taskFilesMap[taskId] = items;
            document.getElementById('taskFilesEditorModal')?.classList.add('hidden');
            showToast(`Format penamaan (${items.length} file) berhasil disimpan ✓`);
            renderProjectTrackerBody();
        };

        global.resetTaskFilesSpec = async function (taskId) {
            const { error } = await supabase.from('app_settings').delete().eq('key', `${PROJECT_FILES_PREFIX}${taskId}`);
            if (error) { showToast(`Gagal mereset format file: ${error.message}`); return; }
            if (projectDataCache.taskFilesMap) delete projectDataCache.taskFilesMap[taskId];
            document.getElementById('taskFilesEditorModal')?.classList.add('hidden');
            showToast('Format penamaan dikembalikan ke otomatis ✓');
            renderProjectTrackerBody();
        };

        global.resetProjectSubmission = async function (projectTaskId, studentId, btn) {
            if (!confirm('Batalkan / hapus pengumpulan, bukti foto, dan status revisi siswa pada tugas project ini?')) return;
            if (btn) { btn.disabled = true; btn.textContent = '...'; }
            const { error } = await supabase
                .from('project_submissions')
                .delete()
                .eq('project_task_id', projectTaskId)
                .eq('student_id', studentId);
            if (error) {
                if (btn) { btn.disabled = false; btn.textContent = 'Reset'; }
                showToast(`Gagal mereset pengumpulan: ${error.message}`);
                return;
            }
            showToast('Pengumpulan project siswa berhasil dibatalkan & direset ✓');
            loadProjectTracker();
        };

        global.saveProjectReview = async function (taskId, studentId, btn) {
            const row = btn.closest('[data-proj-task]');
            const stVal = row.querySelector('.proj-status').value;
            const rawInlineVal = row.querySelector('.proj-fb').value.trim();
            const existingRawFb = String(projectDataCache.subMap?.[`${taskId}__${studentId}`]?.mentor_feedback || '');
            const existingImgTags = existingRawFb.match(/\[IMG:[^\]]+\]/g) || [];
            const cleanInlineText = rawInlineVal.replace(/\[Gambar Revisi\]/g, '').trim();
            const fbVal = (existingImgTags.length && !rawInlineVal.includes('[IMG:'))
                ? [cleanInlineText, ...existingImgTags].filter(Boolean).join('\n').trim()
                : rawInlineVal;
            const prevRev = Number(row.dataset.revCount || 0);
            const nextRev = stVal === 'revisi' ? prevRev + 1 : prevRev;
            const nowIso = new Date().toISOString();

            btn.disabled = true;
            btn.textContent = 'Menyimpan...';
            const { error } = await supabase.from('project_submissions').upsert({
                project_task_id: taskId,
                student_id: studentId,
                status: stVal,
                mentor_feedback: fbVal || null,
                revision_count: nextRev,
                reviewed_by: currentUser.id,
                updated_at: nowIso
            }, { onConflict: 'project_task_id,student_id' });

            if (!error && (fbVal || stVal === 'revisi' || stVal === 'selesai')) {
                const taskObj = (projectDataCache.allTasks || []).find((t) => t.id === taskId);
                await appendFeedbackLogEntry(studentId, {
                    at: nowIso,
                    task_id: taskId,
                    task_title: taskObj?.title || 'Tugas Project',
                    status: stVal,
                    revision_no: nextRev,
                    feedback: fbVal || (stVal === 'selesai' ? 'Tugas disetujui (ACC Selesai).' : 'Diminta revisi oleh pembimbing.'),
                    reviewer_name: currentUser.full_name || currentUser.username || 'Guru'
                });
            }

            btn.disabled = false;
            btn.textContent = error ? 'Gagal' : 'Tersimpan ✓';
            if (!error) {
                showToast(stVal === 'revisi' ? `Status Revisi ke-${nextRev} dicatat di Riwayat & dikirim ke siswa.` : 'Review project & log catatan tersimpan ✓');
                if (stVal === 'revisi' || stVal === 'selesai') {
                    const taskObj = (projectDataCache.allTasks || []).find((t) => t.id === taskId);
                    const taskTitle = taskObj?.title || 'Tugas Project';
                    sendAniTrackPush({
                        mode: 'submission_review',
                        student_id: studentId,
                        title: stVal === 'revisi' ? `🔴 Revisi: ${taskTitle}` : `✅ Di-ACC: ${taskTitle}`,
                        body: cleanInlineText || (stVal === 'revisi' ? 'Guru pembimbing memberikan catatan revisi baru.' : 'Selamat, tugas project kamu sudah dinyatakan tuntas.')
                    });
                }
                loadProjectTracker();
            } else {
                showToast(`Gagal menyimpan review: ${error.message}`);
            }
        };

        document.getElementById('addProjectTaskForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fb = document.getElementById('projectTaskFeedback');
            const btn = document.getElementById('saveProjectTaskBtn');
            const title = document.getElementById('projTitle').value.trim();
            const stage = document.getElementById('projStage').value;
            const subconc = document.getElementById('projSubconc').value || null;
            const startDate = (document.getElementById('projStartDate')?.value || '').trim() || null;
            const dueDate = document.getElementById('projDueDate').value || null;
            const desc = document.getElementById('projDesc').value.trim();
            const fileListRaw = (document.getElementById('projFileList')?.value || '').trim();

            if (!title) return;
            if (startDate && dueDate && startDate > dueDate) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = 'Tanggal mulai tidak boleh lebih lambat dari tanggal deadline.';
                return;
            }
            btn.disabled = true;
            btn.textContent = 'Menyimpan...';

            const { data: created, error } = await supabase.from('project_tasks').insert({
                title, pipeline_stage: stage, sub_concentration: subconc,
                due_date: dueDate, description: desc || null, created_by: currentUser.id
            }).select().single();

            if (!error && created?.id && startDate) {
                await saveTaskStartDate(created.id, startDate);
            }

            if (!error && created?.id && fileListRaw) {
                const parsedFiles = parseFileSpecsInput(fileListRaw);
                if (parsedFiles.length) {
                    await supabase.from('app_settings').upsert({
                        key: `${PROJECT_FILES_PREFIX}${created.id}`,
                        value: JSON.stringify(parsedFiles),
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'key' });
                }
            }

            btn.disabled = false;
            btn.textContent = '+ Tambah Tugas Project';

            if (error) {
                fb.className = 'text-xs font-semibold text-[#E11D48]';
                fb.textContent = error.message;
                return;
            }
            e.target.reset();
            if (created?.id) expandedProjectIds.add(created.id);
            fb.className = 'text-xs font-semibold text-[#3FA496]';
            fb.textContent = 'Tugas project & deadline tersimpan ✓';
            showToast('Tugas project baru berhasil ditambahkan!');
            setTimeout(() => { fb.textContent = ''; }, 2400);
            global.toggleProjectTaskForm(false);
            loadProjectTracker();
        });

        // ==================== IMPORT & DOWNLOAD FORMAT EXCEL PROJECT TRACKER ====================
        let pendingImportProjectRows = [];

        function normalizePipelineStage(raw) {
            const v = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
            if (!v) return 'Pre-Production';
            if (v.includes('pre') || v.includes('pra')) return 'Pre-Production';
            if (v.includes('post') || v.includes('pasca')) return 'Post-Production';
            if (v.includes('prod')) return 'Production';
            return 'Pre-Production';
        }

        function normalizeSubConcentration(raw) {
            const v = String(raw || '').trim();
            if (!v) return null;
            const low = v.toLowerCase();
            if (low === 'semua' || low === 'semua sub-konsentrasi' || low === 'umum' || low === 'all' || low === '-') return null;
            const exact = SUBCONCS.find((sc) => sc.toLowerCase() === low);
            if (exact) return exact;
            const partial = SUBCONCS.find((sc) => sc.toLowerCase().includes(low) || low.includes(sc.toLowerCase()));
            return partial || null;
        }

        function normalizeExcelDate(val) {
            if (val === null || val === undefined || val === '') return null;
            if (val instanceof Date && !isNaN(val.getTime())) {
                const y = val.getFullYear();
                const m = String(val.getMonth() + 1).padStart(2, '0');
                const d = String(val.getDate()).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }
            if (typeof val === 'number' && val > 20000 && val < 90000) {
                const utcDays = Math.floor(val - 25569);
                const dt = new Date(utcDays * 86400 * 1000);
                if (!isNaN(dt.getTime())) {
                    return dt.toISOString().slice(0, 10);
                }
            }
            const str = String(val).trim();
            const isoM = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
            if (isoM) return `${isoM[1]}-${isoM[2].padStart(2, '0')}-${isoM[3].padStart(2, '0')}`;
            const dmyM = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
            if (dmyM) return `${dmyM[3]}-${dmyM[2].padStart(2, '0')}-${dmyM[1].padStart(2, '0')}`;
            return null;
        }

        function pickRowField(row, keys) {
            const entries = Object.entries(row || {});
            for (const wanted of keys) {
                const found = entries.find(([k]) => k.trim().toLowerCase() === wanted);
                if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
                    return found[1];
                }
            }
            for (const wanted of keys) {
                const found = entries.find(([k]) => k.trim().toLowerCase().includes(wanted));
                if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
                    return found[1];
                }
            }
            return '';
        }

        global.downloadProjectTemplateXlsx = async function () {
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); return; }
            const sampleRows = [
                {
                    'Judul Tugas': 'Storyline, Treatment & Storyboard',
                    'Tahap Pipeline': 'Pre-Production',
                    'Sub-Konsentrasi': 'Semua',
                    'Tanggal Mulai (YYYY-MM-DD)': '2026-11-20',
                    'Deadline (YYYY-MM-DD)': '2026-11-28',
                    'Daftar File (pisahkan koma)': 'Storyline.pdf, Treatment.pdf, Storyboard.pdf',
                    Deskripsi: 'Kumpulkan file PDF storyline, treatment, dan storyboard lengkap dengan durasi tiap scene.'
                },
                {
                    'Judul Tugas': 'Character Turnaround & Model Sheet',
                    'Tahap Pipeline': 'Pre-Production',
                    'Sub-Konsentrasi': '3D Modeller',
                    'Tanggal Mulai (YYYY-MM-DD)': '2026-11-27',
                    'Deadline (YYYY-MM-DD)': '2026-12-03',
                    'Daftar File (pisahkan koma)': 'ModelSheet.png, Turnaround.png',
                    Deskripsi: 'Tampak depan, samping, belakang karakter utama (PNG/JPG).'
                },
                {
                    'Judul Tugas': 'Blocking & Splining Animasi Scene 01-03',
                    'Tahap Pipeline': 'Production',
                    'Sub-Konsentrasi': '3D Animator',
                    'Tanggal Mulai (YYYY-MM-DD)': '2026-12-04',
                    'Deadline (YYYY-MM-DD)': '2026-12-12',
                    'Daftar File (pisahkan koma)': 'Scene01.mp4, Scene02.mp4, Scene03.mp4, ProjectFile.blend',
                    Deskripsi: 'Upload seluruh file playblast video dan file project animasi ke Drive.'
                },
                {
                    'Judul Tugas': 'Final Compositing, Sound & Render Master',
                    'Tahap Pipeline': 'Post-Production',
                    'Sub-Konsentrasi': 'Semua',
                    'Tanggal Mulai (YYYY-MM-DD)': '2026-12-13',
                    'Deadline (YYYY-MM-DD)': '2026-12-20',
                    'Daftar File (pisahkan koma)': 'FinalFilm.mp4, AudioMaster.wav, ProjectComp.aep',
                    Deskripsi: 'Pastikan color grading dan audio sinkron.'
                }
            ];

            const guideRows = [
                { Kolom: 'Judul Tugas', Wajib: 'YA', Keterangan: 'Nama tugas/milestone project yang harus dikerjakan siswa.' },
                { Kolom: 'Tahap Pipeline', Wajib: 'YA', Keterangan: 'Isi salah satu: Pre-Production, Production, atau Post-Production.' },
                { Kolom: 'Sub-Konsentrasi', Wajib: 'Opsional', Keterangan: 'Kosongkan atau isi "Semua" untuk seluruh siswa; atau pilih: 2D Animator, 2D Motion Graphic, 3D Animator, 3D Modeller, 3D Motion Graphic.' },
                { Kolom: 'Tanggal Mulai (YYYY-MM-DD)', Wajib: 'Opsional', Keterangan: 'Tanggal mulai pengerjaan tugas untuk mengatur panjang batang Gantt Schedule Timeline (format YYYY-MM-DD / DD/MM/YYYY / Tanggal Excel).' },
                { Kolom: 'Deadline (YYYY-MM-DD)', Wajib: 'Opsional', Keterangan: 'Format tanggal YYYY-MM-DD (misal 2026-12-15) atau DD/MM/YYYY, bisa juga langsung format Tanggal Excel.' },
                { Kolom: 'Daftar File (pisahkan koma)', Wajib: 'Opsional', Keterangan: 'Daftar nama & ekstensi file yang harus dikumpulkan (bisa lebih dari 1, pisahkan koma — misal: Storyline.pdf, Treatment.pdf, Storyboard.pdf).' },
                { Kolom: 'Deskripsi', Wajib: 'Opsional', Keterangan: 'Instruksi pengerjaan atau kriteria ACC.' }
            ];

            const wb = global.XLSX.utils.book_new();
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(sampleRows, [36, 18, 22, 24, 22, 42, 48]), 'Tugas Project');
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(guideRows, [26, 12, 76]), 'Panduan Pengisian');
            global.XLSX.writeFile(wb, 'Template-ProjectTracker-AniTrack.xlsx');
            showToast('Template Excel (.xlsx) dengan kolom Tanggal Mulai berhasil diunduh ✓');
        };

        global.handleProjectImportFile = async function (inp) {
            const file = inp.files?.[0];
            if (!file) return;
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); inp.value = ''; return; }
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const data = new Uint8Array(ev.target.result);
                    const wb = global.XLSX.read(data, { type: 'array', cellDates: true });
                    const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('tugas') || n.toLowerCase().includes('project')) || wb.SheetNames[0];
                    const rawRows = global.XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });

                    const parsed = [];
                    let skippedCount = 0;

                    rawRows.forEach((row) => {
                        const title = String(pickRowField(row, ['judul tugas', 'judul', 'title', 'nama tugas', 'tugas project']) || '').trim();
                        if (!title) { skippedCount++; return; }
                        const stageRaw = pickRowField(row, ['tahap pipeline', 'tahap', 'stage', 'pipeline']);
                        const subRaw = pickRowField(row, ['sub-konsentrasi', 'sub konsentrasi', 'konsentrasi', 'subconc']);
                        const startRaw = pickRowField(row, ['tanggal mulai (yyyy-mm-dd)', 'tanggal mulai', 'mulai', 'start date', 'start_date', 'tgl mulai']);
                        const dueRaw = pickRowField(row, ['deadline (yyyy-mm-dd)', 'deadline', 'due date', 'due_date', 'tanggal selesai', 'tanggal']);
                        const filesRaw = pickRowField(row, ['daftar file (pisahkan koma)', 'daftar file', 'format file', 'files', 'nama file']);
                        const descRaw = pickRowField(row, ['deskripsi', 'instruksi', 'keterangan', 'description', 'catatan']);
                        const normStart = normalizeExcelDate(startRaw);
                        const normDue = normalizeExcelDate(dueRaw);

                        parsed.push({
                            title,
                            pipeline_stage: normalizePipelineStage(stageRaw),
                            sub_concentration: normalizeSubConcentration(subRaw),
                            due_date: normDue,
                            description: String(descRaw || '').trim() || null,
                            created_by: currentUser.id,
                            _startDate: (normStart && (!normDue || normStart <= normDue)) ? normStart : null,
                            _fileSpecs: parseFileSpecsInput(filesRaw)
                        });
                    });

                    if (!parsed.length) {
                        showToast('Tidak ada baris tugas valid ditemukan. Pastikan kolom "Judul Tugas" terisi.');
                        inp.value = '';
                        return;
                    }

                    pendingImportProjectRows = parsed;
                    const box = document.getElementById('projectImportPreviewBox');
                    const meta = document.getElementById('projectImportMeta');
                    const tbody = document.getElementById('projectImportTableBody');
                    const confirmBtn = document.getElementById('confirmProjectImportBtn');

                    meta.textContent = `File "${file.name}" • ${parsed.length} tugas siap diimpor` +
                        (skippedCount ? ` (${skippedCount} baris kosong dilewati)` : '');
                    confirmBtn.textContent = `✓ Import ${parsed.length} Tugas ke Project Tracker`;
                    tbody.innerHTML = parsed.map((r, i) => `
                        <tr class="border-t border-[#EDF1F7]">
                            <td class="py-2 px-3 text-slate-400 font-mono">${i + 1}</td>
                            <td class="py-2 px-3 font-bold text-[#1E293B]">${esc(r.title)}</td>
                            <td class="py-2 px-3"><span class="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#0082E6]">${esc(r.pipeline_stage)}</span></td>
                            <td class="py-2 px-3 text-slate-600">${esc(r.sub_concentration || 'Semua')}</td>
                            <td class="py-2 px-3 font-mono text-slate-600">${r._startDate ? `${esc(r._startDate)} → ` : ''}${esc(r.due_date || '-')}</td>
                            <td class="py-2 px-3 text-slate-500 max-w-[220px] truncate">${esc(r.description || '-')}</td>
                        </tr>`).join('');

                    box.classList.remove('hidden');
                    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                } catch (err) {
                    showToast(`Gagal membaca file Excel: ${err.message}`);
                } finally {
                    inp.value = '';
                }
            };
            reader.readAsArrayBuffer(file);
        };

        global.cancelProjectImport = function () {
            pendingImportProjectRows = [];
            document.getElementById('projectImportPreviewBox')?.classList.add('hidden');
            const inp = document.getElementById('importProjectFile');
            if (inp) inp.value = '';
        };

        global.confirmProjectImport = async function () {
            if (!pendingImportProjectRows.length) return;
            const btn = document.getElementById('confirmProjectImportBtn');
            btn.disabled = true;
            btn.textContent = 'Mengimpor ke database...';

            const insertPayload = pendingImportProjectRows.map(({ _fileSpecs, _startDate, ...dbRow }) => dbRow);
            const { data: inserted, error } = await supabase
                .from('project_tasks')
                .insert(insertPayload)
                .select('id');

            if (!error && Array.isArray(inserted)) {
                const nowIso = new Date().toISOString();
                const fileUpserts = [];
                const startDatesToAdd = {};
                inserted.forEach((row, idx) => {
                    const specs = pendingImportProjectRows[idx]?._fileSpecs;
                    const sDate = pendingImportProjectRows[idx]?._startDate;
                    if (row?.id && Array.isArray(specs) && specs.length) {
                        fileUpserts.push({
                            key: `${PROJECT_FILES_PREFIX}${row.id}`,
                            value: JSON.stringify(specs),
                            updated_at: nowIso
                        });
                    }
                    if (row?.id && sDate) {
                        startDatesToAdd[row.id] = sDate;
                    }
                });
                if (Object.keys(startDatesToAdd).length) {
                    const curSched = await loadTaskScheduleMap();
                    fileUpserts.push({
                        key: PROJECT_SCHEDULE_MAP_KEY,
                        value: JSON.stringify({ ...curSched, ...startDatesToAdd }),
                        updated_at: nowIso
                    });
                }
                if (fileUpserts.length) {
                    await supabase.from('app_settings').upsert(fileUpserts, { onConflict: 'key' });
                }
            }

            btn.disabled = false;
            if (error) {
                btn.textContent = `✓ Import ${pendingImportProjectRows.length} Tugas ke Project Tracker`;
                showToast(`Gagal import: ${error.message}`);
                return;
            }

            const count = inserted?.length || pendingImportProjectRows.length;
            (inserted || []).slice(0, 1).forEach((row) => expandedProjectIds.add(row.id));
            global.cancelProjectImport();
            showToast(`${count} tugas project berhasil diimpor ✓`);
            loadProjectTracker();
        };

        // ==================== TAB KPI SISWA (OTOMATIS + BOBOT & TARGET) ====================
        let kpiConfigCache = normalizeKpiConfig(DEFAULT_KPI_CONFIG);
        let kpiDataCache = {
            loaded: false,
            loading: false,
            dailyProgressList: [],
            dailyDaysByStudent: {},
            materialsList: [],
            matProgressList: [],
            matDoneByStudent: {},
            items: []
        };
        let kpiFilterState = {
            subconc: '',
            className: '',
            grade: 'all',
            sortBy: 'score_desc',
            search: '',
            showSettings: false,
            limit: 25
        };

        function kpiScoreTextClass(score) {
            if (score === null || score === undefined) return 'text-slate-400';
            if (score >= 85) return 'text-[#15803D]';
            if (score >= kpiConfigCache.targetScore) return 'text-[#0077D4]';
            if (score >= 60) return 'text-[#B47A00]';
            return 'text-[#D91C4A]';
        }

        function injectKpiExtraStyles() {
            if (document.getElementById('anitrackKpiStyle')) return;
            const st = document.createElement('style');
            st.id = 'anitrackKpiStyle';
            st.textContent = `
                .kpi-track { background-color: #E2E8F0; }
                html.dark .kpi-track { background-color: #243247 !important; }
                html.dark #tab-kpi .text-slate-400, html.dark #kpiDetailModal .text-slate-400 { color: #A3B2C7 !important; }
                html.dark #tab-kpi .text-slate-500, html.dark #kpiDetailModal .text-slate-500 { color: #B6C3D6 !important; }
                html.dark #tab-kpi .kpi-ok-text { color: #6EE7B7 !important; }
                html.dark #tab-kpi .kpi-bad-text { color: #FDA4AF !important; }
                html.dark #kpiWeightTotalBadge.kpi-badge-ok { background-color: rgba(16,185,129,0.2) !important; color: #6EE7B7 !important; border-color: rgba(16,185,129,0.4) !important; }
                html.dark #kpiWeightTotalBadge.kpi-badge-bad { background-color: rgba(244,63,94,0.2) !important; color: #FDA4AF !important; border-color: rgba(244,63,94,0.4) !important; }
                html.dark #kpiDetailModal > div { background-color: #111827 !important; border-color: #253349 !important; }
            `;
            document.head.appendChild(st);
        }

        function recomputeKpiItems() {
            const { studentList = [], allTasks = [], subMap = {} } = projectDataCache;
            const dailyDaysByStudent = buildKpiDailyIndex(kpiDataCache.dailyProgressList || [], kpiConfigCache.dailyWindowDays);
            const matDoneByStudent = buildKpiMaterialIndex(kpiDataCache.matProgressList || []);
            kpiDataCache.dailyDaysByStudent = dailyDaysByStudent;
            kpiDataCache.matDoneByStudent = matDoneByStudent;
            const ctx = {
                tasks: allTasks,
                subMap,
                dailyDaysByStudent,
                materialsList: kpiDataCache.materialsList || allMaterialsCache || [],
                matDoneByStudent
            };
            kpiDataCache.items = (studentList || [])
                .map((s) => computeStudentKpi(s, ctx, kpiConfigCache))
                .sort((a, b) => (b.finalScore - a.finalScore) || String(a.student.full_name || '').localeCompare(String(b.student.full_name || '')));
        }

        function getFilteredKpiItems() {
            const q = String(kpiFilterState.search || '').trim().toLowerCase();
            const list = (kpiDataCache.items || []).filter((item) => {
                const s = item.student || {};
                if (kpiFilterState.subconc && (s.sub_concentration || '') !== kpiFilterState.subconc) return false;
                if (kpiFilterState.className && (s.class_name || '') !== kpiFilterState.className) return false;
                if (kpiFilterState.grade === 'target' && !item.meetsTarget) return false;
                if (kpiFilterState.grade === 'below' && item.meetsTarget) return false;
                if (['A', 'B', 'C', 'D'].includes(kpiFilterState.grade) && item.grade !== kpiFilterState.grade) return false;
                if (q) {
                    const hay = `${s.full_name || ''} ${s.username || ''} ${s.class_name || ''} ${s.sub_concentration || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            if (kpiFilterState.sortBy === 'score_asc') {
                return [...list].sort((a, b) => (a.finalScore - b.finalScore) || String(a.student.full_name || '').localeCompare(String(b.student.full_name || '')));
            }
            if (kpiFilterState.sortBy === 'name_asc') {
                return [...list].sort((a, b) => String(a.student.full_name || '').localeCompare(String(b.student.full_name || '')));
            }
            return list;
        }

        async function loadKpiDashboard() {
            const container = document.getElementById('kpiDashboardContainer');
            if (kpiDataCache.loading) return;
            kpiDataCache.loading = true;
            if (container && !kpiDataCache.loaded) {
                container.innerHTML = `<div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-8 text-center text-xs text-slate-400">Menghitung KPI Siswa dari data Project, Deadline, Daily Task, Revisi &amp; Materi...</div>`;
            }
            try {
                if (!projectDataCache.studentList?.length && !projectDataCache.allStudentsList?.length) {
                    await loadProjectTracker();
                }
                const [cfg, { data: dailyRows }, { data: matRows }, { data: matProgRows }] = await Promise.all([
                    loadKpiConfig(),
                    supabase.from('student_progress').select('student_id, status, updated_at'),
                    supabase.from('learning_materials').select('id, sub_concentration'),
                    supabase.from('student_material_progress').select('student_id, material_id, is_completed').eq('is_completed', true)
                ]);
                kpiConfigCache = normalizeKpiConfig(cfg);
                kpiDataCache.dailyProgressList = dailyRows || [];
                kpiDataCache.materialsList = matRows || allMaterialsCache || [];
                kpiDataCache.matProgressList = matProgRows || [];
                kpiDataCache.loaded = true;
                recomputeKpiItems();
                renderKpiDashboard();
            } catch (err) {
                if (container) {
                    container.innerHTML = `<div class="bg-[#FFF0F4] border border-[#FECDD6] rounded-2xl p-5 text-xs font-semibold text-[#E11D48]">Gagal memuat KPI Siswa: ${esc(err?.message || 'Coba refresh halaman.')}</div>`;
                }
            } finally {
                kpiDataCache.loading = false;
            }
        }

        function renderKpiDashboard() {
            const container = document.getElementById('kpiDashboardContainer');
            if (!container) return;

            recomputeKpiItems();
            const allItems = kpiDataCache.items || [];
            const filtered = getFilteredKpiItems();
            const cfg = kpiConfigCache;
            const w = cfg.weights;
            const totalW = w.project + w.deadline + w.dailyTask + w.revision + w.material;
            const canEditCfg = isAnyAdmin(currentUser);
            const mentorMap = Object.fromEntries((projectDataCache.mentorsList || []).map((m) => [m.id, m]));

            const totalStu = allItems.length;
            const avgScore = totalStu ? Math.round(allItems.reduce((acc, x) => acc + x.finalScore, 0) / totalStu) : 0;
            const avgGrade = getKpiGradeMeta(avgScore, cfg.targetScore);
            const targetCount = allItems.filter((x) => x.meetsTarget).length;
            const belowCount = totalStu - targetCount;
            const targetPct = totalStu ? Math.round((targetCount / totalStu) * 100) : 0;
            const topCandidate = allItems[0] || null;
            const hasSpread = allItems.length > 1 && allItems.some((x) => x.finalScore !== (topCandidate?.finalScore));
            const topItem = (topCandidate && topCandidate.finalScore > 0 && hasSpread) ? topCandidate : null;
            injectKpiExtraStyles();

            const classList = [...new Set(allItems.map((x) => x.student?.class_name).filter(Boolean))].sort();

            const subconcSummaryHtml = SUBCONCS.map((sc, scIdx) => {
                const subItems = allItems.filter((x) => x.student?.sub_concentration === sc);
                const cnt = subItems.length;
                const scAvg = cnt ? Math.round(subItems.reduce((acc, x) => acc + x.finalScore, 0) / cnt) : 0;
                const scMeta = getKpiGradeMeta(scAvg, cfg.targetScore);
                const isSelected = kpiFilterState.subconc === sc;
                return `
                    <button type="button" onclick="setKpiFilter('subconc', '${esc(isSelected ? '' : sc)}')" aria-pressed="${isSelected}"
                        class="text-left p-3 rounded-xl border transition cursor-pointer ${scIdx === SUBCONCS.length - 1 && SUBCONCS.length % 2 === 1 ? 'col-span-2 sm:col-span-1' : ''} ${isSelected ? 'bg-[#EAF4FF] border-[#0095FF] ring-2 ring-[#0095FF]/20' : 'bg-[#FAFBFD] border-[#EDF1F7] hover:border-[#CBE5FF]'}">
                        <div class="flex items-start justify-between gap-2">
                            <span class="text-[11px] font-extrabold text-[#1E293B] leading-tight break-words min-w-0">${esc(sc)}</span>
                            <span class="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded-md border shrink-0 ${scMeta.badgeClass}">${cnt ? scAvg : '-'}</span>
                        </div>
                        <div class="kpi-track h-1.5 rounded-full overflow-hidden mt-2">
                            <div class="h-full rounded-full transition-all" style="width:${cnt ? scAvg : 0}%;background:${scMeta.barColor};"></div>
                        </div>
                        <div class="text-[10px] text-slate-400 mt-1.5 font-mono">${cnt} siswa${cnt ? ` • ${subItems.filter((x) => x.meetsTarget).length} capai target` : ''}</div>
                    </button>`;
            }).join('');

            const settingsPanelHtml = kpiFilterState.showSettings ? `
                <div class="bg-white border border-[#CBE5FF] rounded-2xl shadow-card p-5 space-y-4">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EDF1F7]">
                        <div>
                            <h3 class="text-sm font-extrabold text-[#1E293B]">⚙️ Pengaturan Bobot &amp; Target KPI Siswa</h3>
                            <p class="text-[11px] text-slate-500 mt-0.5">${canEditCfg ? 'Atur persentase bobot tiap indikator (total ideal 100%) dan target minimal (KKM). Berlaku seragam untuk seluruh portal & rapor PDF.' : 'Berikut bobot & target KPI aktif yang ditetapkan Admin Jurusan.'}</p>
                        </div>
                        <span id="kpiWeightTotalBadge" class="font-mono text-xs font-extrabold px-3 py-1 rounded-full border ${totalW === 100 ? 'kpi-badge-ok bg-[#E3F6F3] text-[#157363] border-[#BBE9E2]' : 'kpi-badge-bad bg-[#FFF0F4] text-[#D91C4A] border-[#FECDD6]'} self-start sm:self-center">
                            Total Bobot: ${totalW}%
                        </span>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <label class="block bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                            <span class="block text-[11px] font-bold text-[#1E293B]">Ketuntasan Project</span>
                            <span class="block text-[10px] text-slate-400 mb-1.5">Progress tugas ACC</span>
                            <div class="flex items-center gap-1">
                                <input id="kpiWProject" name="kpiWProject" type="number" min="0" max="100" value="${w.project}" oninput="updateKpiWeightTotalBadge()" ${canEditCfg ? '' : 'disabled'}
                                    class="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-sm font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                                <span class="text-xs font-mono font-bold text-slate-400">%</span>
                            </div>
                        </label>
                        <label class="block bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                            <span class="block text-[11px] font-bold text-[#1E293B]">Ketepatan Deadline</span>
                            <span class="block text-[10px] text-slate-400 mb-1.5">Tepat waktu / Emas</span>
                            <div class="flex items-center gap-1">
                                <input id="kpiWDeadline" name="kpiWDeadline" type="number" min="0" max="100" value="${w.deadline}" oninput="updateKpiWeightTotalBadge()" ${canEditCfg ? '' : 'disabled'}
                                    class="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-sm font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                                <span class="text-xs font-mono font-bold text-slate-400">%</span>
                            </div>
                        </label>
                        <label class="block bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                            <span class="block text-[11px] font-bold text-[#1E293B]">Disiplin Daily Task</span>
                            <span class="block text-[10px] text-slate-400 mb-1.5">Keaktifan jurnal</span>
                            <div class="flex items-center gap-1">
                                <input id="kpiWDaily" name="kpiWDaily" type="number" min="0" max="100" value="${w.dailyTask}" oninput="updateKpiWeightTotalBadge()" ${canEditCfg ? '' : 'disabled'}
                                    class="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-sm font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                                <span class="text-xs font-mono font-bold text-slate-400">%</span>
                            </div>
                        </label>
                        <label class="block bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                            <span class="block text-[11px] font-bold text-[#1E293B]">Minim Revisi</span>
                            <span class="block text-[10px] text-slate-400 mb-1.5">Kualitas setoran</span>
                            <div class="flex items-center gap-1">
                                <input id="kpiWRevision" name="kpiWRevision" type="number" min="0" max="100" value="${w.revision}" oninput="updateKpiWeightTotalBadge()" ${canEditCfg ? '' : 'disabled'}
                                    class="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-sm font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                                <span class="text-xs font-mono font-bold text-slate-400">%</span>
                            </div>
                        </label>
                        <label class="block col-span-2 sm:col-span-1 bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                            <span class="block text-[11px] font-bold text-[#1E293B]">Progres Materi</span>
                            <span class="block text-[10px] text-slate-400 mb-1.5">Materi selesai</span>
                            <div class="flex items-center gap-1">
                                <input id="kpiWMaterial" name="kpiWMaterial" type="number" min="0" max="100" value="${w.material}" oninput="updateKpiWeightTotalBadge()" ${canEditCfg ? '' : 'disabled'}
                                    class="w-full px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-lg text-sm font-mono font-bold text-[#1E293B] focus:outline-none focus:border-[#0095FF]" />
                                <span class="text-xs font-mono font-bold text-slate-400">%</span>
                            </div>
                        </label>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
                        <label class="block">
                            <span class="block text-[11px] font-semibold text-slate-600 mb-1">Target Minimal KPI (KKM)</span>
                            <input id="kpiTargetScore" name="kpiTargetScore" type="number" min="40" max="95" value="${cfg.targetScore}" ${canEditCfg ? '' : 'disabled'}
                                class="w-full px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-mono font-bold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            <span class="block text-[10px] text-slate-400 mt-1">Batas skor minimal "Capai Target".</span>
                        </label>
                        <label class="block">
                            <span class="block text-[11px] font-semibold text-slate-600 mb-1">Target Hari Daily Task</span>
                            <input id="kpiDailyTargetDays" name="kpiDailyTargetDays" type="number" min="1" max="60" value="${cfg.dailyTargetDays}" ${canEditCfg ? '' : 'disabled'}
                                class="w-full px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-mono font-bold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            <span class="block text-[10px] text-slate-400 mt-1">Jumlah hari isi jurnal untuk skor 100.</span>
                        </label>
                        <label class="block">
                            <span class="block text-[11px] font-semibold text-slate-600 mb-1">Periode Hitung Daily Task</span>
                            <select id="kpiDailyWindowDays" name="kpiDailyWindowDays" ${canEditCfg ? '' : 'disabled'}
                                class="w-full px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                <option value="14" ${cfg.dailyWindowDays === 14 ? 'selected' : ''}>14 Hari Terakhir</option>
                                <option value="30" ${cfg.dailyWindowDays === 30 ? 'selected' : ''}>30 Hari Terakhir</option>
                                <option value="60" ${cfg.dailyWindowDays === 60 ? 'selected' : ''}>60 Hari Terakhir</option>
                                <option value="90" ${cfg.dailyWindowDays === 90 ? 'selected' : ''}>90 Hari Terakhir</option>
                                <option value="0" ${cfg.dailyWindowDays === 0 ? 'selected' : ''}>Semua Waktu</option>
                            </select>
                            <span class="block text-[10px] text-slate-400 mt-1">Rentang hari ke belakang yang dihitung.</span>
                        </label>
                        <label class="block">
                            <span class="block text-[11px] font-semibold text-slate-600 mb-1">Penalti per 1x Revisi</span>
                            <input id="kpiRevPenalty" name="kpiRevPenalty" type="number" min="0" max="50" value="${cfg.revisionPenalty}" ${canEditCfg ? '' : 'disabled'}
                                class="w-full px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-mono font-bold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            <span class="block text-[10px] text-slate-400 mt-1">Pengurangan poin dari 100 tiap revisi.</span>
                        </label>
                    </div>

                    ${canEditCfg ? `
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDF1F7]">
                        <button type="button" onclick="resetKpiSettingsDefault()"
                            class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition cursor-pointer">
                            ↺ Reset Bobot Default
                        </button>
                        <div class="flex items-center gap-2">
                            <button type="button" onclick="toggleKpiSettingsPanel()"
                                class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition cursor-pointer">Tutup</button>
                            <button id="saveKpiConfigBtn" type="button" onclick="saveKpiSettingsForm()"
                                class="px-4 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-bold shadow-blueGlow transition cursor-pointer">
                                ✓ Simpan Pengaturan KPI
                            </button>
                        </div>
                    </div>` : ''}
                </div>` : '';

            const renderMiniMetric = (score, subText) => {
                const isNa = score === null || score === undefined;
                return `
                    <div class="font-mono text-xs font-extrabold ${kpiScoreTextClass(score)}">${isNa ? '—' : score}</div>
                    <div class="text-[10px] text-slate-400 leading-tight truncate max-w-[110px]" title="${esc(subText)}">${esc(subText)}</div>`;
            };

            const visibleItems = filtered.slice(0, kpiFilterState.limit);
            const remainingCount = filtered.length - visibleItems.length;

            const desktopRowsHtml = visibleItems.length ? visibleItems.map((item, idx) => {
                const s = item.student || {};
                const mentor = s.mentor_id ? mentorMap[s.mentor_id] : null;
                return `
                    <tr class="border-t border-[#EDF1F7] hover:bg-[#F8FBFF] transition">
                        <td class="py-3 px-3 text-center font-mono text-xs font-bold text-slate-400">${idx + 1}</td>
                        <td class="py-3 px-3">
                            <div class="font-bold text-xs text-[#1E293B]">${esc(s.full_name || '-')}</div>
                            <div class="text-[10.5px] text-slate-400 mt-0.5">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Belum diatur')}${mentor ? ` • ${esc(mentor.full_name)}` : ''}</div>
                        </td>
                        <td class="py-3 px-2.5">${renderMiniMetric(item.scores.project, item.details.project)}</td>
                        <td class="py-3 px-2.5">${renderMiniMetric(item.scores.deadline, item.details.deadline)}</td>
                        <td class="py-3 px-2.5">${renderMiniMetric(item.scores.dailyTask, item.details.dailyTask)}</td>
                        <td class="py-3 px-2.5">${renderMiniMetric(item.scores.revision, item.details.revision)}</td>
                        <td class="py-3 px-2.5">${renderMiniMetric(item.scores.material, item.details.material)}</td>
                        <td class="py-3 px-3 text-center">
                            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-mono text-xs font-extrabold ${item.badgeClass}">
                                <span>${item.finalScore}</span>
                                <span class="text-[10px] opacity-80">(${item.grade})</span>
                            </div>
                            <div class="text-[10px] font-semibold mt-1 ${item.meetsTarget ? 'kpi-ok-text text-[#15803D]' : 'kpi-bad-text text-[#D91C4A]'}">${item.meetsTarget ? '✓ Capai Target' : '⚠ Pembinaan'}</div>
                        </td>
                        <td class="py-3 px-3 text-right whitespace-nowrap">
                            <div class="inline-flex items-center gap-1.5">
                                <button type="button" onclick="openKpiDetailModal('${esc(s.id)}')"
                                    class="px-2.5 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-[11px] font-bold transition cursor-pointer">Detail</button>
                                <button type="button" onclick="printStudentReportPdf('${esc(s.id)}')" aria-label="Cetak Rapor PDF ${esc(s.full_name || '')}"
                                    class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold transition cursor-pointer" title="Cetak Rapor PDF">🖨️</button>
                            </div>
                        </td>
                    </tr>`;
            }).join('') : `<tr><td colspan="9" class="py-10 text-center text-xs text-slate-400">Tidak ada siswa sesuai filter KPI saat ini.</td></tr>`;

            const mobileTile = (label, score) => `
                <div class="bg-[#FAFBFD] border border-[#EDF1F7] rounded-lg py-1.5 px-1">
                    <div class="text-[9px] text-slate-400 font-semibold">${label}</div>
                    <div class="font-mono text-xs font-extrabold ${kpiScoreTextClass(score)}">${score === null || score === undefined ? '—' : score}</div>
                </div>`;

            const mobileCardsHtml = visibleItems.length ? visibleItems.map((item, idx) => {
                const s = item.student || {};
                const mentor = s.mentor_id ? mentorMap[s.mentor_id] : null;
                const d = item.details;
                return `
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-card space-y-3">
                        <div class="flex items-start justify-between gap-3">
                            <div class="min-w-0">
                                <div class="flex items-start gap-1.5">
                                    <span class="font-mono text-[10px] font-bold text-slate-400 mt-0.5">#${idx + 1}</span>
                                    <span class="font-bold text-sm text-[#1E293B] leading-tight break-words">${esc(s.full_name || '-')}</span>
                                </div>
                                <div class="text-[11px] text-slate-400 mt-0.5">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Belum diatur')}${mentor ? ` • ${esc(mentor.full_name)}` : ''}</div>
                            </div>
                            <div class="text-right shrink-0">
                                <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border font-mono text-sm font-extrabold ${item.badgeClass}">${item.finalScore} <span class="text-[11px]">${item.grade}</span></span>
                                <div class="text-[10px] font-bold mt-1 ${item.meetsTarget ? 'kpi-ok-text text-[#15803D]' : 'kpi-bad-text text-[#D91C4A]'}">${item.meetsTarget ? '✓ Capai Target' : '⚠ Pembinaan'}</div>
                            </div>
                        </div>
                        <div class="grid grid-cols-5 gap-1.5 text-center">
                            ${mobileTile('Project', item.scores.project)}
                            ${mobileTile('Deadline', item.scores.deadline)}
                            ${mobileTile('Daily', item.scores.dailyTask)}
                            ${mobileTile('Revisi', item.scores.revision)}
                            ${mobileTile('Materi', item.scores.material)}
                        </div>
                        <div class="text-[10.5px] text-slate-500 leading-relaxed">${esc(d.project)} • ${esc(d.deadline)} • ${esc(d.dailyTask)} • ${esc(d.revision)} • ${esc(d.material)}</div>
                        <div class="grid grid-cols-[1fr_auto] gap-2">
                            <button type="button" onclick="openKpiDetailModal('${esc(s.id)}')"
                                class="min-h-[44px] py-2.5 rounded-xl bg-[#EAF4FF] text-[#0082E6] text-xs font-bold cursor-pointer">📊 Detail Indikator</button>
                            <button type="button" onclick="printStudentReportPdf('${esc(s.id)}')"
                                class="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">🖨️ PDF</button>
                        </div>
                    </div>`;
            }).join('') : `<div class="bg-white border border-[#EDF1F7] rounded-2xl p-8 text-center text-xs text-slate-400">Tidak ada siswa sesuai filter KPI saat ini.</div>`;

            const pagerHtml = filtered.length ? `
                <div class="flex flex-col items-center gap-2 py-1">
                    <div class="text-[11px] text-slate-400" aria-live="polite">Menampilkan ${visibleItems.length} dari ${filtered.length} siswa${filtered.length !== allItems.length ? ` (hasil filter dari ${allItems.length} siswa)` : ''}</div>
                    ${remainingCount > 0 ? `
                    <div class="flex flex-wrap items-center justify-center gap-2">
                        <button type="button" onclick="showMoreKpiRows(false)" class="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0095FF] text-[#1E293B] text-xs font-bold transition cursor-pointer">Tampilkan ${Math.min(25, remainingCount)} lagi</button>
                        <button type="button" onclick="showMoreKpiRows(true)" class="min-h-[40px] px-4 py-2 rounded-xl bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-xs font-bold transition cursor-pointer">Tampilkan semua (${filtered.length})</button>
                    </div>` : ''}
                </div>` : '';

            container.innerHTML = `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <h2 class="text-xl font-extrabold tracking-tight text-[#1E293B]">KPI Siswa</h2>
                            <span class="font-mono text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-[#EAF4FF] text-[#0082E6] border border-[#CBE5FF]">Target KKM ≥ ${cfg.targetScore}</span>
                        </div>
                        <p class="text-xs text-slate-500 mt-0.5">Skor otomatis terbobot: Project ${w.project}% • Deadline ${w.deadline}% • Daily Task ${w.dailyTask}% • Minim Revisi ${w.revision}% • Materi ${w.material}%</p>
                    </div>
                    <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                        <button type="button" onclick="toggleKpiSettingsPanel()" aria-expanded="${kpiFilterState.showSettings}"
                            class="min-h-[40px] px-3.5 py-2 rounded-xl ${kpiFilterState.showSettings ? 'bg-[#0095FF] text-white' : 'bg-white border border-[#E2E8F0] hover:border-[#0095FF] text-[#1E293B]'} text-xs font-bold transition cursor-pointer">
                            ⚙️ ${canEditCfg ? 'Atur Bobot &amp; Target' : 'Lihat Bobot'}
                        </button>
                        <button type="button" onclick="exportKpiExcel()"
                            class="hidden md:inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E2F5F2] hover:bg-[#4CB6A7] text-[#1D5E55] hover:text-white text-xs font-bold transition cursor-pointer">
                            📥 Export Excel
                        </button>
                        <button type="button" onclick="printFilteredKpiReportsPdf()"
                            class="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EAF4FF] hover:bg-[#0095FF] text-[#0082E6] hover:text-white text-xs font-bold transition cursor-pointer">
                            🖨️ Cetak PDF (${filtered.length})
                        </button>
                    </div>
                </div>

                ${settingsPanelHtml}

                <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-card">
                        <div class="text-[11px] font-semibold text-slate-400">Rata-rata KPI</div>
                        <div class="flex items-baseline gap-2 mt-1.5">
                            <span class="text-2xl font-extrabold font-mono text-[#1E293B]">${avgScore}</span>
                            <span class="text-[11px] font-bold px-2 py-0.5 rounded-md border ${avgGrade.badgeClass}">Grade ${avgGrade.grade}</span>
                        </div>
                        <div class="text-[11px] text-slate-400 mt-1">Dari ${totalStu} siswa terpantau</div>
                    </div>
                    <button type="button" onclick="setKpiFilter('grade', '${kpiFilterState.grade === 'target' ? 'all' : 'target'}')"
                        class="text-left bg-white border ${kpiFilterState.grade === 'target' ? 'border-[#10B981] ring-2 ring-[#10B981]/20' : 'border-[#EDF1F7] hover:border-[#BBE9E2]'} rounded-2xl p-4 shadow-card transition cursor-pointer">
                        <div class="text-[11px] font-semibold text-slate-400">Capai Target (≥ ${cfg.targetScore})</div>
                        <div class="flex items-baseline gap-2 mt-1.5">
                            <span class="text-2xl font-extrabold font-mono text-[#15803D]">${targetCount}</span>
                            <span class="text-xs font-mono font-bold text-[#15803D]">${targetPct}%</span>
                        </div>
                        <div class="text-[11px] text-slate-400 mt-1">Klik untuk filter siswa tuntas</div>
                    </button>
                    <button type="button" onclick="setKpiFilter('grade', '${kpiFilterState.grade === 'below' ? 'all' : 'below'}')"
                        class="text-left bg-white border ${kpiFilterState.grade === 'below' ? 'border-[#F13B6E] ring-2 ring-[#F13B6E]/20' : 'border-[#EDF1F7] hover:border-[#FECDD6]'} rounded-2xl p-4 shadow-card transition cursor-pointer">
                        <div class="text-[11px] font-semibold text-slate-400">Perlu Pembinaan (&lt;&nbsp;${cfg.targetScore})</div>
                        <div class="flex items-baseline gap-2 mt-1.5">
                            <span class="text-2xl font-extrabold font-mono text-[#E11D48]">${belowCount}</span>
                            <span class="text-xs font-mono font-bold text-slate-400">siswa</span>
                        </div>
                        <div class="text-[11px] text-slate-400 mt-1">Klik untuk fokus pendampingan</div>
                    </button>
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-card">
                        <div class="text-[11px] font-semibold text-slate-400">🏆 Top Performer</div>
                        <div class="text-sm font-extrabold text-[#1E293B] leading-tight break-words mt-1.5">${esc(topItem?.student?.full_name || '—')}</div>
                        <div class="text-[11px] font-mono text-[#0082E6] font-bold mt-1">${topItem ? `Skor ${topItem.finalScore} (Grade ${topItem.grade}) • ${esc(topItem.student?.class_name || '-')}` : 'Belum ada data pembeda'}</div>
                    </div>
                </div>

                <div class="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-card space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-extrabold text-[#1E293B]">Rata-Rata KPI per Sub-Konsentrasi</span>
                        ${kpiFilterState.subconc ? `<button type="button" onclick="setKpiFilter('subconc','')" class="text-[11px] font-bold text-[#0095FF] hover:underline cursor-pointer">Tampilkan Semua</button>` : `<span class="text-[10.5px] text-slate-400">Klik kartu untuk memfilter</span>`}
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">${subconcSummaryHtml}</div>
                </div>

                <div class="bg-white border border-[#EDF1F7] rounded-2xl p-4 shadow-card">
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                        <input id="kpiSearchInput" name="kpiSearch" type="search" aria-label="Cari siswa KPI" value="${esc(kpiFilterState.search)}" oninput="setKpiFilter('search', this.value)"
                            placeholder="Cari nama / username siswa..."
                            class="px-3.5 py-2 min-h-[40px] bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                        <select id="kpiFilterSubconc" name="kpiSubconc" aria-label="Filter Sub-Konsentrasi" onchange="setKpiFilter('subconc', this.value)" class="px-3 py-2 min-h-[40px] bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]">
                            <option value="">Semua Sub-Konsentrasi</option>
                            ${SUBCONCS.map((sc) => `<option value="${esc(sc)}" ${kpiFilterState.subconc === sc ? 'selected' : ''}>${esc(sc)}</option>`).join('')}
                        </select>
                        <select id="kpiFilterClass" name="kpiClass" aria-label="Filter Kelas" onchange="setKpiFilter('className', this.value)" class="px-3 py-2 min-h-[40px] bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]">
                            <option value="">Semua Kelas</option>
                            ${classList.map((c) => `<option value="${esc(c)}" ${kpiFilterState.className === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                        </select>
                        <select id="kpiFilterGrade" name="kpiGrade" aria-label="Filter Status dan Predikat" onchange="setKpiFilter('grade', this.value)" class="px-3 py-2 min-h-[40px] bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]">
                            <option value="all" ${kpiFilterState.grade === 'all' ? 'selected' : ''}>Semua Status &amp; Predikat</option>
                            <option value="target" ${kpiFilterState.grade === 'target' ? 'selected' : ''}>✓ Capai Target (≥ ${cfg.targetScore})</option>
                            <option value="below" ${kpiFilterState.grade === 'below' ? 'selected' : ''}>⚠ Perlu Pembinaan (&lt; ${cfg.targetScore})</option>
                            <option value="A" ${kpiFilterState.grade === 'A' ? 'selected' : ''}>Predikat A (90–100)</option>
                            <option value="B" ${kpiFilterState.grade === 'B' ? 'selected' : ''}>Predikat B (${cfg.targetScore}–89)</option>
                            <option value="C" ${kpiFilterState.grade === 'C' ? 'selected' : ''}>Predikat C (60–${Math.max(60, cfg.targetScore - 1)})</option>
                            <option value="D" ${kpiFilterState.grade === 'D' ? 'selected' : ''}>Predikat D (&lt; 60)</option>
                        </select>
                        <select id="kpiFilterSort" name="kpiSort" aria-label="Urutkan KPI" onchange="setKpiFilter('sortBy', this.value)" class="px-3 py-2 min-h-[40px] bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]">
                            <option value="score_desc" ${kpiFilterState.sortBy === 'score_desc' ? 'selected' : ''}>Urutkan: Skor Tertinggi</option>
                            <option value="score_asc" ${kpiFilterState.sortBy === 'score_asc' ? 'selected' : ''}>Urutkan: Skor Terendah</option>
                            <option value="name_asc" ${kpiFilterState.sortBy === 'name_asc' ? 'selected' : ''}>Urutkan: Nama A–Z</option>
                        </select>
                    </div>
                </div>

                <div class="hidden md:block bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                    <div class="overflow-x-auto anitrack-xscroll">
                        <table class="w-full text-left border-collapse">
                            <thead>
                                <tr class="bg-[#FAFBFD] text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                                    <th class="py-3 px-3 text-center w-12">#</th>
                                    <th class="py-3 px-3">Siswa</th>
                                    <th class="py-3 px-2.5">Project (${w.project}%)</th>
                                    <th class="py-3 px-2.5">Deadline (${w.deadline}%)</th>
                                    <th class="py-3 px-2.5">Daily (${w.dailyTask}%)</th>
                                    <th class="py-3 px-2.5">Revisi (${w.revision}%)</th>
                                    <th class="py-3 px-2.5">Materi (${w.material}%)</th>
                                    <th class="py-3 px-3 text-center">Skor KPI</th>
                                    <th class="py-3 px-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>${desktopRowsHtml}</tbody>
                        </table>
                    </div>
                </div>

                <div class="md:hidden space-y-3">${mobileCardsHtml}</div>

                ${pagerHtml}
                <div class="h-20 md:hidden" aria-hidden="true"></div>
            `;
        }

        global.showMoreKpiRows = function (all) {
            kpiFilterState.limit = all ? 100000 : (kpiFilterState.limit + 25);
            renderKpiDashboard();
        };

        global.toggleKpiSettingsPanel = function () {
            kpiFilterState.showSettings = !kpiFilterState.showSettings;
            renderKpiDashboard();
        };

        global.updateKpiWeightTotalBadge = function () {
            const sum = ['kpiWProject', 'kpiWDeadline', 'kpiWDaily', 'kpiWRevision', 'kpiWMaterial']
                .reduce((acc, id) => acc + (Number(document.getElementById(id)?.value) || 0), 0);
            const badge = document.getElementById('kpiWeightTotalBadge');
            if (!badge) return;
            badge.textContent = `Total Bobot: ${sum}%`;
            badge.className = `font-mono text-xs font-extrabold px-3 py-1 rounded-full border self-start sm:self-center ${
                sum === 100
                    ? 'kpi-badge-ok bg-[#E3F6F3] text-[#157363] border-[#BBE9E2]'
                    : 'kpi-badge-bad bg-[#FFF0F4] text-[#D91C4A] border-[#FECDD6]'
            }`;
        };

        global.saveKpiSettingsForm = async function () {
            if (!isAnyAdmin(currentUser)) {
                showToast('Pengaturan bobot KPI hanya dapat diubah oleh Admin / Superadmin.');
                return;
            }
            const nextCfg = normalizeKpiConfig({
                weights: {
                    project: Number(document.getElementById('kpiWProject')?.value),
                    deadline: Number(document.getElementById('kpiWDeadline')?.value),
                    dailyTask: Number(document.getElementById('kpiWDaily')?.value),
                    revision: Number(document.getElementById('kpiWRevision')?.value),
                    material: Number(document.getElementById('kpiWMaterial')?.value)
                },
                targetScore: Number(document.getElementById('kpiTargetScore')?.value),
                dailyTargetDays: Number(document.getElementById('kpiDailyTargetDays')?.value),
                dailyWindowDays: Number(document.getElementById('kpiDailyWindowDays')?.value),
                revisionPenalty: Number(document.getElementById('kpiRevPenalty')?.value)
            });
            const sumW = nextCfg.weights.project + nextCfg.weights.deadline + nextCfg.weights.dailyTask + nextCfg.weights.revision + nextCfg.weights.material;
            if (sumW !== 100) {
                showToast(`Total bobot harus tepat 100% (saat ini ${sumW}%).`);
                return;
            }
            const btn = document.getElementById('saveKpiConfigBtn');
            if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }
            const { error } = await saveKpiConfig(nextCfg);
            if (btn) { btn.disabled = false; btn.textContent = '✓ Simpan Pengaturan KPI'; }
            if (error) {
                showToast(`Gagal menyimpan pengaturan KPI: ${error.message}`);
                return;
            }
            kpiConfigCache = nextCfg;
            kpiFilterState.showSettings = false;
            showToast('Pengaturan bobot & target KPI berhasil disimpan ✓');
            renderKpiDashboard();
        };

        global.resetKpiSettingsDefault = async function () {
            if (!isAnyAdmin(currentUser)) return;
            if (!confirm('Kembalikan bobot & target KPI ke pengaturan default (Project 35%, Deadline 25%, Daily Task 15%, Revisi 15%, Materi 10%, Target 75)?')) return;
            const def = normalizeKpiConfig(DEFAULT_KPI_CONFIG);
            const { error } = await saveKpiConfig(def);
            if (error) {
                showToast(`Gagal mereset KPI: ${error.message}`);
                return;
            }
            kpiConfigCache = def;
            showToast('Bobot & target KPI dikembalikan ke default ✓');
            renderKpiDashboard();
        };

        global.setKpiFilter = function (key, val) {
            kpiFilterState[key] = val;
            kpiFilterState.limit = 25;
            renderKpiDashboard();
            if (key === 'search') {
                const inp = document.getElementById('kpiSearchInput');
                if (inp) {
                    inp.focus();
                    const len = String(val || '').length;
                    try { inp.setSelectionRange(len, len); } catch { /* ignore */ }
                }
            }
        };

        global.exportKpiExcel = async function () {
            try { await ensureSheetJsLoaded(); } catch (err) { showToast(err.message); return; }
            const filtered = getFilteredKpiItems();
            if (!filtered.length) {
                showToast('Tidak ada data KPI siswa untuk diekspor.');
                return;
            }
            const mentorMap = Object.fromEntries((projectDataCache.mentorsList || []).map((m) => [m.id, m]));
            const kpiRows = buildKpiExcelSheetRows(filtered, mentorMap);
            const cfg = kpiConfigCache;
            const cfgRows = [
                { Parameter: 'Tanggal Export', Nilai: formatDateTime(new Date().toISOString()) },
                { Parameter: 'Bobot Ketuntasan Project', Nilai: `${cfg.weights.project}%` },
                { Parameter: 'Bobot Ketepatan Deadline', Nilai: `${cfg.weights.deadline}%` },
                { Parameter: 'Bobot Disiplin Daily Task', Nilai: `${cfg.weights.dailyTask}%` },
                { Parameter: 'Bobot Minim Revisi', Nilai: `${cfg.weights.revision}%` },
                { Parameter: 'Bobot Progres Materi', Nilai: `${cfg.weights.material}%` },
                { Parameter: 'Target Minimal KPI (KKM)', Nilai: cfg.targetScore },
                { Parameter: 'Target Hari Daily Task', Nilai: `${cfg.dailyTargetDays} hari${cfg.dailyWindowDays > 0 ? ` dalam ${cfg.dailyWindowDays} hari terakhir` : ' (semua waktu)'}` },
                { Parameter: 'Penalti per 1x Revisi', Nilai: `-${cfg.revisionPenalty} poin` }
            ];
            const wb = global.XLSX.utils.book_new();
            const kpiCols = [9, 26, 18, 10, 20, 24, 14, 18, 24, 16, 18, 16, 22, 16, 18, 13, 14, 14, 16, 13];
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(kpiRows, kpiCols), 'Rekap KPI Siswa');
            global.XLSX.utils.book_append_sheet(wb, makeWorksheet(cfgRows, [28, 42]), 'Bobot & Target KPI');
            const ymd = getJakartaYmd(new Date());
            global.XLSX.writeFile(wb, `KPI-Siswa-AniTrack-${ymd}.xlsx`);
            showToast(`Export Excel KPI (${filtered.length} siswa) berhasil diunduh ✓`);
        };

        global.printFilteredKpiReportsPdf = function () {
            const filtered = getFilteredKpiItems();
            if (!filtered.length) {
                showToast('Tidak ada siswa sesuai filter untuk dicetak.');
                return;
            }
            if (filtered.length > 25 && !confirm(`Cetak PDF Rapor + KPI sekaligus untuk ${filtered.length} siswa?`)) return;
            const labelParts = ['Rapor KPI & Jurnal Siswa'];
            if (kpiFilterState.className) labelParts.push(`Kelas ${kpiFilterState.className}`);
            if (kpiFilterState.subconc) labelParts.push(kpiFilterState.subconc);
            printStudentsReportPdf(filtered.map((x) => x.student), buildStaffReportCtx(), `${labelParts.join(' — ')} (${filtered.length} Siswa)`);
        };

        global.closeKpiDetailModal = function () {
            const modal = document.getElementById('kpiDetailModal');
            if (!modal) return;
            if (typeof modal._cleanup === 'function') modal._cleanup();
            const opener = modal._opener;
            modal.remove();
            if (opener && typeof opener.focus === 'function') {
                try { opener.focus(); } catch { /* ignore */ }
            }
        };

        global.openKpiDetailModal = function (studentId) {
            const item = (kpiDataCache.items || []).find((x) => x.student?.id === studentId);
            if (!item) { showToast('Data KPI siswa tidak ditemukan.'); return; }
            const s = item.student;
            const cfg = kpiConfigCache;
            const w = cfg.weights;
            const mentor = s.mentor_id ? (projectDataCache.mentorsList || []).find((m) => m.id === s.mentor_id) : null;
            const bars = [
                { name: 'Ketuntasan Project', weight: w.project, score: item.scores.project, detail: item.details.project },
                { name: 'Ketepatan Deadline', weight: w.deadline, score: item.scores.deadline, detail: item.details.deadline },
                { name: 'Disiplin Daily Task', weight: w.dailyTask, score: item.scores.dailyTask, detail: item.details.dailyTask },
                { name: 'Kualitas / Minim Revisi', weight: w.revision, score: item.scores.revision, detail: item.details.revision },
                { name: 'Progres Materi Ajar', weight: w.material, score: item.scores.material, detail: item.details.material }
            ];

            injectKpiExtraStyles();
            const prevOpener = document.activeElement;
            global.closeKpiDetailModal();

            const overlay = document.createElement('div');
            overlay.id = 'kpiDetailModal';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'kpiDetailModalTitle');
            overlay.className = 'fixed inset-0 z-[95] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4';
            overlay._opener = prevOpener;
            const onKeyDown = (ev) => {
                if (ev.key === 'Escape') global.closeKpiDetailModal();
            };
            document.addEventListener('keydown', onKeyDown);
            overlay._cleanup = () => document.removeEventListener('keydown', onKeyDown);
            overlay.onclick = (e) => { if (e.target === overlay) global.closeKpiDetailModal(); };

            overlay.innerHTML = `
                <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden">
                    <div class="flex items-start justify-between gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-[#EDF1F7] shrink-0">
                        <div class="min-w-0">
                            <div id="kpiDetailModalTitle" class="text-base font-extrabold text-[#1E293B] leading-tight break-words">${esc(s.full_name || '-')}</div>
                            <div class="text-xs text-slate-400 mt-0.5">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Belum diatur')}${mentor ? ` • Pembimbing: ${esc(mentor.full_name)}` : ''}</div>
                        </div>
                        <button id="kpiDetailCloseBtn" type="button" onclick="closeKpiDetailModal()" aria-label="Tutup detail KPI"
                            class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center shrink-0 cursor-pointer">✕</button>
                    </div>

                    <div class="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-4 rounded-2xl border ${item.badgeClass}">
                            <div class="shrink-0">
                                <div class="text-[11px] font-bold uppercase tracking-wide opacity-80 whitespace-nowrap">Skor KPI Akhir</div>
                                <div class="text-3xl font-extrabold font-mono mt-0.5 whitespace-nowrap">${item.finalScore}<span class="text-sm font-bold opacity-75"> / 100</span></div>
                            </div>
                            <div class="sm:text-right">
                                <div class="text-base sm:text-lg font-extrabold whitespace-nowrap">Predikat ${item.grade} • ${esc(item.gradeLabel)}</div>
                                <div class="text-xs font-semibold mt-0.5">${item.meetsTarget ? `✓ Capai Target (≥&nbsp;${cfg.targetScore})` : `⚠ Di bawah Target (${cfg.targetScore})`}</div>
                            </div>
                        </div>

                        <div class="space-y-2.5">
                            ${bars.map((b) => {
                                const isNa = b.score === null || b.score === undefined;
                                const m = isNa ? { barColor: '#94A3B8' } : getKpiGradeMeta(b.score, cfg.targetScore);
                                return `
                                    <div class="bg-[#FAFBFD] border border-[#EDF1F7] rounded-xl p-3">
                                        <div class="flex items-center justify-between gap-2 text-xs">
                                            <span class="font-bold text-[#1E293B]">${esc(b.name)} <span class="font-mono text-[10.5px] text-slate-400">(${b.weight}%)</span></span>
                                            <span class="font-mono font-extrabold whitespace-nowrap ${kpiScoreTextClass(b.score)}">${isNa ? '—' : `${b.score}/100`}</span>
                                        </div>
                                        <div class="kpi-track h-2 rounded-full overflow-hidden mt-1.5">
                                            <div class="h-full rounded-full transition-all" style="width:${isNa ? 0 : b.score}%;background:${m.barColor};"></div>
                                        </div>
                                        <div class="text-[11px] text-slate-500 mt-1">${esc(b.detail)}${isNa ? ' • Tidak mengurangi skor (bobot dinormalisasi)' : ''}</div>
                                    </div>`;
                            }).join('')}
                        </div>

                        ${ANIBOT_FEATURE_ENABLED ? `<div class="bg-[#EEF2FF]/60 border border-[#C7D2FE] rounded-xl p-3.5 space-y-2.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-extrabold text-[#3730A3]">✨ Asisten AI — Narasi Rapor &amp; Saran Pembinaan</span>
                                <button id="kpiAiSummaryBtn" type="button" onclick="generateStudentKpiAiSummary('${esc(s.id)}', this)"
                                    class="px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[11px] font-extrabold transition cursor-pointer">
                                    ✨ Analisis AI
                                </button>
                            </div>
                            <div id="kpiAiSummaryBox" class="text-xs text-slate-600 leading-relaxed">
                                Klik <strong>✨ Analisis AI</strong> untuk membuat narasi evaluasi rapor &amp; 3 saran pembinaan khusus untuk ${esc(s.full_name || 'siswa ini')}.
                            </div>
                        </div>` : ''}
                    </div>

                    <div class="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 px-4 sm:px-5 py-3 border-t border-[#EDF1F7] bg-white shrink-0">
                        <button type="button" onclick="closeKpiDetailModal(); openStudentFlowchart('${esc(s.id)}')"
                            class="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">📊 Flowchart</button>
                        <button type="button" onclick="closeKpiDetailModal(); printStudentReportPdf('${esc(s.id)}')"
                            class="min-h-[42px] px-4 py-2 rounded-xl bg-[#0095FF] hover:bg-[#0082E6] text-white text-xs font-bold shadow-blueGlow cursor-pointer">🖨️ Cetak PDF</button>
                    </div>
                </div>`;
            document.body.appendChild(overlay);
            requestAnimationFrame(() => {
                try { document.getElementById('kpiDetailCloseBtn')?.focus(); } catch { /* ignore */ }
            });
        };

        let lastKpiAiSummaryText = '';
        global.generateStudentKpiAiSummary = async function (studentId, btn) {
            const item = (kpiDataCache.items || []).find((x) => x.student?.id === studentId);
            if (!item) { showToast('Data KPI siswa tidak ditemukan.'); return; }
            const s = item.student;
            const cfg = kpiConfigCache;
            const box = document.getElementById('kpiAiSummaryBox');
            const prevTxt = btn ? btn.textContent : '✨ Analisis AI';
            if (btn) { btn.disabled = true; btn.textContent = '✨ Menganalisis...'; }
            if (box) {
                box.innerHTML = '<div class="text-xs text-[#4338CA] font-semibold animate-pulse">AniBot AI sedang menganalisis 5 indikator KPI & menyusun saran pembinaan...</div>';
            }
            const res = await callAniTrackAi({
                mode: 'kpi_summary',
                student_name: s.full_name || 'Siswa',
                class_name: s.class_name || '-',
                sub_concentration: s.sub_concentration || 'Animasi',
                kpi: {
                    finalScore: item.finalScore,
                    grade: item.grade,
                    targetScore: cfg.targetScore,
                    scores: item.scores,
                    details: item.details
                }
            });
            if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
            if (res && res.ok && res.reply) {
                lastKpiAiSummaryText = res.reply;
                if (box) {
                    box.innerHTML = `
                        <div class="bg-white border border-[#C7D2FE] rounded-xl p-3 text-xs text-slate-700 leading-relaxed space-y-2">
                            <div>${formatAiMarkdownLite(res.reply)}</div>
                            <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                <span class="text-[10.5px] text-slate-400">Siap ditempel ke Rapor / WA Orang Tua</span>
                                <button type="button" onclick="copyKpiAiSummary()"
                                    class="px-2.5 py-1 rounded-lg bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#3730A3] text-[11px] font-bold transition cursor-pointer">
                                    📋 Salin Teks
                                </button>
                            </div>
                        </div>`;
                }
            } else {
                const errMsg = res?.error || 'Gagal membuat analisis AI.';
                if (box) {
                    box.innerHTML = `<div class="text-xs text-rose-600 font-semibold">⚠️ ${esc(errMsg)}</div>`;
                }
                showToast(errMsg);
            }
        };

        global.copyKpiAiSummary = function () {
            if (!lastKpiAiSummaryText) return;
            copyTextToClipboard(lastKpiAiSummaryText, 'Ringkasan evaluasi AI disalin ✓');
        };

        // ==================== PANEL PERSETUJUAN RESET PASSWORD (KHUSUS SUPERADMIN) ====================
        let pendingPwdResetsCache = [];
        let lastApprovedPwdUser = null;

        async function callPasswordResetAdmin(body) {
            try {
                const tok = getSessionToken();
                if (!tok) return { ok: false, error: 'Sesi login tidak ditemukan.' };
                const res = await fetch(`${SUPABASE_URL}/functions/v1/password-reset`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        apikey: SUPABASE_ANON_KEY,
                        'x-anitrack-session': tok
                    },
                    body: JSON.stringify(body || {})
                });
                return await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
            } catch (err) {
                return { ok: false, error: err?.message || 'Gagal terhubung ke server.' };
            }
        }

        function renderPendingPasswordResetsBanner() {
            const existing = document.getElementById('adminPasswordResetBanner');
            if (!isTrueSuperadmin(currentUser)) {
                if (existing) existing.remove();
                return;
            }
            const items = pendingPwdResetsCache || [];
            if (!items.length && !lastApprovedPwdUser) {
                if (existing) existing.remove();
                return;
            }
            let wrap = existing;
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.id = 'adminPasswordResetBanner';
                wrap.className = 'mb-4 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5 sm:p-4 shadow-xs space-y-2.5';
                const mainEl = document.querySelector('main');
                if (mainEl) mainEl.prepend(wrap);
                else return;
            }

            const approvedHtml = lastApprovedPwdUser ? (() => {
                const u = lastApprovedPwdUser;
                const msg = `Halo ${u.full_name}, permintaan reset password akun AniTrack (@${u.username}) Anda sudah disetujui Admin ✅. Silakan login kembali dengan password baru Anda di https://anitrack.republikanimasi.my.id`;
                const waUrl = u.whatsapp_number ? getWhatsappUrl(u.whatsapp_number, msg) : '';
                return `
                    <div class="rounded-xl bg-[#F0FDF4] border border-[#86EFAC] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="text-[#166534] font-bold">✅ Password <strong>${esc(u.full_name)}</strong> (@${esc(u.username)}) sudah aktif!</span>
                        <div class="flex items-center gap-1.5">
                            ${waUrl ? `<a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-extrabold">💬 Kabari via WA</a>` : ''}
                            <button type="button" onclick="dismissLastApprovedPwdNotice()" class="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-500 text-[11px] font-bold cursor-pointer">Tutup</button>
                        </div>
                    </div>`;
            })() : '';

            wrap.innerHTML = `
                ${approvedHtml}
                ${items.length ? `
                    <div class="flex items-center justify-between gap-2">
                        <div class="text-xs sm:text-sm font-extrabold text-[#92400E] flex items-center gap-1.5">
                            <span>🔑</span>
                            <span>Permintaan Reset Password (${items.length} menunggu persetujuan)</span>
                        </div>
                        <button type="button" onclick="loadPendingPasswordResets()" class="text-[11px] font-bold text-[#B45309] hover:underline cursor-pointer">↻ Muat Ulang</button>
                    </div>
                    <div class="space-y-2">
                        ${items.map((it) => {
                            const roleTxt = it.role === 'student' ? 'Siswa' : (it.role === 'mentor' ? 'Guru' : 'Admin');
                            return `
                                <div class="rounded-xl bg-white border border-[#FDE68A] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <div class="min-w-0 text-xs space-y-0.5">
                                        <div class="font-extrabold text-[#1E293B]">
                                            ${esc(it.full_name)} <span class="font-mono text-[#0082E6]">@${esc(it.username)}</span>
                                            <span class="ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">${esc(roleTxt)}</span>
                                        </div>
                                        <div class="text-[11px] text-slate-500">
                                            Diajukan: ${esc(formatDateTime(it.created_at))}${it.whatsapp_number ? ` • WA: ${esc(formatWhatsappDisplay(it.whatsapp_number))}` : ' • WA belum terdaftar'}
                                        </div>
                                        ${it.requester_note ? `<div class="text-[11px] text-slate-600 italic">"${esc(it.requester_note)}"</div>` : ''}
                                    </div>
                                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                                        <button type="button" onclick="resolvePasswordResetReq('${esc(it.id)}', 'approve', this)"
                                            class="px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-extrabold transition cursor-pointer">
                                            ✅ Setujui Password Baru
                                        </button>
                                        <button type="button" onclick="resolvePasswordResetReq('${esc(it.id)}', 'approve_manual', this)"
                                            class="px-2.5 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#DCEBFF] text-[#0082E6] text-[11px] font-bold transition cursor-pointer">
                                            ✏️ Set Manual
                                        </button>
                                        <button type="button" onclick="resolvePasswordResetReq('${esc(it.id)}', 'reject', this)"
                                            class="px-2.5 py-1.5 rounded-lg bg-[#FFF1F5] hover:bg-[#FFE4EC] text-[#BE123C] text-[11px] font-bold transition cursor-pointer">
                                            ✕ Tolak
                                        </button>
                                    </div>
                                </div>`;
                        }).join('')}
                    </div>` : ''}`;
        }

        global.dismissLastApprovedPwdNotice = function () {
            lastApprovedPwdUser = null;
            renderPendingPasswordResetsBanner();
        };

        async function loadPendingPasswordResets() {
            if (!isTrueSuperadmin(currentUser)) return;
            const res = await callPasswordResetAdmin({ action: 'list_pending' });
            if (res && res.ok) {
                pendingPwdResetsCache = Array.isArray(res.items) ? res.items : [];
                renderPendingPasswordResetsBanner();
            }
        }
        global.loadPendingPasswordResets = loadPendingPasswordResets;

        global.resolvePasswordResetReq = async function (reqId, mode, btn) {
            if (!isTrueSuperadmin(currentUser)) return;
            let decision = mode === 'reject' ? 'reject' : 'approve';
            let overridePwd = '';
            if (mode === 'approve_manual') {
                const typed = prompt('Masukkan password baru manual (minimal 4 karakter):');
                if (typed === null) return;
                overridePwd = String(typed).trim();
                if (overridePwd.length < 4) {
                    showToast('Password minimal 4 karakter.');
                    return;
                }
            } else if (mode === 'reject') {
                if (!confirm('Tolak permintaan reset password ini?')) return;
            }

            const prevTxt = btn ? btn.textContent : '';
            if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }
            const res = await callPasswordResetAdmin({
                action: 'resolve_admin',
                request_id: reqId,
                decision,
                override_password: overridePwd || undefined
            });
            if (btn) { btn.disabled = false; btn.textContent = prevTxt; }
            if (!res || !res.ok) {
                showToast(res?.error || 'Gagal memproses permintaan reset password.');
                return;
            }
            if (decision === 'approve' && res.user) {
                lastApprovedPwdUser = res.user;
                showToast(`Password @${res.user.username} berhasil direset ✓`);
            } else {
                showToast('Permintaan reset password ditolak.');
            }
            await loadPendingPasswordResets();
        };

        // ==================== SUB-TAB SCHEDULE TIMELINE DI DALAM PROJECT TRACKER (GURU/ADMIN) ====================
        let staffProjectViewMode = initialProjViewMode; // 'list' | 'timeline'
        const staffTimelineState = {
            selectedStudentId: initialTimelineStuId,
            classFilter: '',
            subconcFilter: '',
            statusFilter: '',
            search: '',
            uiState: { scale: 'weekly', stageFilter: '' }
        };

        function getStaffTimelineRows(stu) {
            if (!stu) return [];
            const allTasks = projectDataCache.allTasks || [];
            const tasks = filterRelevantTasksForStudent(allTasks, stu);
            const sMap = {};
            tasks.forEach((t) => {
                const sub = projectDataCache.subMap?.[`${t.id}__${stu.id}`];
                if (sub) sMap[t.id] = sub;
            });
            return computeProjectScheduleRows(tasks, sMap, getJakartaYmd(new Date()), {
                scheduleMap: projectDataCache.taskScheduleMap || {},
                student: stu,
                checklistColsMap: projectDataCache.checklistColsMap || null,
                checklistRowData: projectDataCache.checklistRowMap?.[stu.id] || {}
            });
        }

        global.setStaffProjectViewMode = function (mode) {
            staffProjectViewMode = mode === 'timeline' ? 'timeline' : 'list';
            const listWrap = document.getElementById('staffProjectsListPanel');
            const tlWrap = document.getElementById('staffProjectsTimelinePanel');
            const btnList = document.getElementById('staffProjViewListBtn');
            const btnTl = document.getElementById('staffProjViewTimelineBtn');
            listWrap?.classList.toggle('hidden', staffProjectViewMode !== 'list');
            tlWrap?.classList.toggle('hidden', staffProjectViewMode !== 'timeline');
            if (btnList) {
                btnList.className = `px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${staffProjectViewMode === 'list' ? 'bg-[#0095FF] text-white shadow-blueGlow' : 'bg-[#F3F6FB] text-slate-600 hover:bg-[#EAF4FF]'}`;
            }
            if (btnTl) {
                btnTl.className = `px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${staffProjectViewMode === 'timeline' ? 'bg-[#0095FF] text-white shadow-blueGlow' : 'bg-[#F3F6FB] text-slate-600 hover:bg-[#EAF4FF]'}`;
            }
            persistStaffNavigationState();
            if (staffProjectViewMode === 'timeline') renderStaffTimelines();
        };

        global.staffTl_setScale = (sc) => { staffTimelineState.uiState.scale = sc; renderStaffTimelines(); };
        global.staffTl_setStageFilter = (st) => { staffTimelineState.uiState.stageFilter = st; renderStaffTimelines(); };
        global.staffTl_printPdf = () => {
            const stu = (projectDataCache.studentList || []).find((s) => s.id === staffTimelineState.selectedStudentId);
            if (stu) printAccTimelinePdf(stu, getStaffTimelineRows(stu));
        };
        global.staffTl_exportXlsx = () => {
            const stu = (projectDataCache.studentList || []).find((s) => s.id === staffTimelineState.selectedStudentId);
            if (stu) exportAccTimelineXlsx(stu, getStaffTimelineRows(stu));
        };
        global.staffTl_jumpToTask = (taskId) => {
            global.setStaffProjectViewMode('list');
            if (taskId) {
                expandedProjectIds.clear();
                expandedProjectIds.add(taskId);
                renderProjectTrackerBody();
            }
        };
        global.staffTl_openDetail = (taskId) => {
            const stu = (projectDataCache.studentList || []).find((s) => s.id === staffTimelineState.selectedStudentId);
            if (!stu) return;
            const row = getStaffTimelineRows(stu).find((r) => r.task.id === taskId);
            if (row) openTimelineTaskDetailModal(row, { prefix: 'staffTl', isStaff: true, onJumpToList: global.staffTl_jumpToTask });
        };

        global.staffTl_exportClassXlsx = async () => {
            const stuList = projectDataCache.studentList || [];
            const allTasks = [...(projectDataCache.allTasks || [])].sort((a, b) => {
                const da = a.due_date ? String(a.due_date).slice(0, 10) : '9999-99-99';
                const db = b.due_date ? String(b.due_date).slice(0, 10) : '9999-99-99';
                return da !== db ? da.localeCompare(db) : (STAGE_ORDER[a.pipeline_stage] ?? 9) - (STAGE_ORDER[b.pipeline_stage] ?? 9);
            });
            const q = String(staffTimelineState.search || '').trim().toLowerCase();
            const targetStudents = stuList.filter((s) => {
                if (staffTimelineState.classFilter && s.class_name !== staffTimelineState.classFilter) return false;
                if (staffTimelineState.subconcFilter && s.sub_concentration !== staffTimelineState.subconcFilter) return false;
                if (staffTimelineState.statusFilter) {
                    const m = computeTimelineMetrics(getStaffTimelineRows(s));
                    if (staffTimelineState.statusFilter === 'late' && m.lateCount === 0) return false;
                    if (staffTimelineState.statusFilter === 'revisi' && m.revisiCount === 0) return false;
                    if (staffTimelineState.statusFilter === 'done' && !(m.total > 0 && m.reportedCount === m.total)) return false;
                }
                if (q) {
                    const hay = `${s.full_name || ''} ${s.username || ''} ${s.class_name || ''} ${s.sub_concentration || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
            if (!targetStudents.length) {
                showToast('Tidak ada siswa pada filter saat ini untuk diekspor.');
                return;
            }
            const labelParts = [];
            if (staffTimelineState.classFilter) labelParts.push(`Kelas ${staffTimelineState.classFilter}`);
            if (staffTimelineState.subconcFilter) labelParts.push(staffTimelineState.subconcFilter);
            if (staffTimelineState.statusFilter === 'late') labelParts.push('Terlambat');
            else if (staffTimelineState.statusFilter === 'revisi') labelParts.push('Revisi');
            else if (staffTimelineState.statusFilter === 'done') labelParts.push('Sudah Lapor Semua');
            const scopeLabel = labelParts.length ? labelParts.join(' • ') : (expectedRole === 'mentor' ? 'Siswa Bimbingan' : 'Semua Kelas');
            await exportClassTimelineRecapXlsx(targetStudents, allTasks, {
                subMap: projectDataCache.subMap || {},
                scheduleMap: projectDataCache.taskScheduleMap || {},
                scopeLabel
            });
        };

        function renderStaffTimelines() {
            const box = document.getElementById('staffTimelineContainer');
            if (!box) return;
            const stuList = projectDataCache.studentList || [];

            if (staffTimelineState.selectedStudentId) {
                if (!stuList.length) {
                    box.innerHTML = `<div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-10 text-center text-sm text-slate-400">Memuat Schedule Timeline siswa...</div>`;
                    return;
                }
                const stu = stuList.find((s) => s.id === staffTimelineState.selectedStudentId);
                if (stu) {
                    const rows = getStaffTimelineRows(stu);
                    box.innerHTML = `
                        <div class="space-y-3.5">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <button type="button" onclick="selectStaffTimelineStudent('')"
                                    class="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#0095FF] text-xs font-extrabold text-[#1E293B] hover:text-[#0082E6] transition cursor-pointer">
                                    ← Daftar Siswa
                                </button>
                                <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                    <span>${esc(stu.class_name || '-')} • ${esc(stu.sub_concentration || 'Umum')}</span>
                                    ${stu.project_drive_url ? `<a href="${esc(stu.project_drive_url)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-[#EAF4FF] text-[#0082E6] font-bold hover:underline">📁 Drive Siswa</a>` : ''}
                                </div>
                            </div>
                            ${renderAccTimelineWorkspaceHtml({
                                prefix: 'staffTl',
                                student: stu,
                                rows,
                                uiState: staffTimelineState.uiState,
                                isStaff: true
                            })}
                        </div>`;
                    return;
                }
                staffTimelineState.selectedStudentId = '';
            }

            const enriched = stuList.map((s) => {
                const rows = getStaffTimelineRows(s);
                const m = computeTimelineMetrics(rows);
                return { student: s, rows, m };
            });

            const classList = [...new Set(stuList.map((s) => s.class_name).filter(Boolean))].sort();
            const q = String(staffTimelineState.search || '').trim().toLowerCase();
            const filtered = enriched.filter((x) => {
                if (staffTimelineState.classFilter && x.student.class_name !== staffTimelineState.classFilter) return false;
                if (staffTimelineState.subconcFilter && x.student.sub_concentration !== staffTimelineState.subconcFilter) return false;
                if (staffTimelineState.statusFilter === 'late' && x.m.lateCount === 0) return false;
                if (staffTimelineState.statusFilter === 'revisi' && x.m.revisiCount === 0) return false;
                if (staffTimelineState.statusFilter === 'done' && !(x.m.total > 0 && x.m.reportedCount === x.m.total)) return false;
                if (q) {
                    const hay = `${x.student.full_name || ''} ${x.student.username || ''} ${x.student.class_name || ''} ${x.student.sub_concentration || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            }).sort((a, b) => {
                if ((a.m.lateCount > 0) !== (b.m.lateCount > 0)) return b.m.lateCount - a.m.lateCount;
                return String(a.student.full_name || '').localeCompare(String(b.student.full_name || ''));
            });

            box.innerHTML = `
                <div class="space-y-3">
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card p-3.5 space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-xs font-extrabold text-[#1E293B]">📅 Daftar Schedule Timeline Siswa (${filtered.length})</span>
                            <button type="button" onclick="staffTl_exportClassXlsx()"
                                class="hidden md:inline-flex items-center px-3.5 py-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold shadow-xs transition cursor-pointer">
                                📊 Export Rekap Kelas (.xlsx)
                            </button>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            <input type="text" value="${esc(staffTimelineState.search)}" oninput="setStaffTimelineFilter('search', this.value)"
                                placeholder="Cari nama siswa..."
                                class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs text-[#1E293B] focus:bg-white focus:outline-none focus:border-[#0095FF]" />
                            <select onchange="setStaffTimelineFilter('classFilter', this.value)" class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                <option value="">Semua Kelas</option>
                                ${classList.map((c) => `<option value="${esc(c)}" ${staffTimelineState.classFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                            </select>
                            <select onchange="setStaffTimelineFilter('subconcFilter', this.value)" class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                <option value="">Semua Subkon</option>
                                ${SUBCONCS.map((sc) => `<option value="${esc(sc)}" ${staffTimelineState.subconcFilter === sc ? 'selected' : ''}>${esc(sc)}</option>`).join('')}
                            </select>
                            <select onchange="setStaffTimelineFilter('statusFilter', this.value)" class="px-3 py-2 bg-[#F7F9FC] border border-[#E2E8F0] rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-[#0095FF]">
                                <option value="">Semua Status</option>
                                <option value="late" ${staffTimelineState.statusFilter === 'late' ? 'selected' : ''}>🔴 Ada Terlambat</option>
                                <option value="revisi" ${staffTimelineState.statusFilter === 'revisi' ? 'selected' : ''}>📝 Ada Revisi</option>
                                <option value="done" ${staffTimelineState.statusFilter === 'done' ? 'selected' : ''}>✅ Semua Sudah Lapor</option>
                            </select>
                        </div>
                    </div>

                    ${filtered.length ? `
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl shadow-card overflow-hidden">
                        <div class="hidden md:grid grid-cols-12 gap-3 px-4 py-2.5 bg-[#FAFBFD] border-b border-[#EDF1F7] text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                            <div class="col-span-4">Siswa</div>
                            <div class="col-span-4">Progres Lapor Selesai</div>
                            <div class="col-span-2">Status</div>
                            <div class="col-span-2 text-right">Timeline</div>
                        </div>
                        <div class="divide-y divide-[#F1F5F9]">
                            ${filtered.map(({ student: s, m }, idx) => `
                                <div onclick="selectStaffTimelineStudent('${esc(s.id)}')"
                                    class="grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-3 items-center px-4 py-2.5 hover:bg-[#F8FBFF] cursor-pointer transition">
                                    <div class="md:col-span-4 flex items-center gap-2.5 min-w-0">
                                        <div class="w-8 h-8 rounded-full ${AVATAR_PALETTE[idx % AVATAR_PALETTE.length]} font-bold text-[11px] flex items-center justify-center shrink-0 overflow-hidden">
                                            ${renderAvatarMarkup(s.avatar_url, s.full_name)}
                                        </div>
                                        <div class="min-w-0">
                                            <div class="text-xs sm:text-[13px] font-extrabold text-[#1E293B] truncate">${esc(s.full_name)}</div>
                                            <div class="text-[11px] text-slate-400 truncate">${esc(s.class_name || '-')} • ${esc(s.sub_concentration || 'Umum')}</div>
                                        </div>
                                    </div>
                                    <div class="md:col-span-4 flex items-center gap-2.5">
                                        <div class="flex-1 max-w-[120px] h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                            <div class="h-full rounded-full" style="width:${m.pct}%;background:${m.lateCount > 0 ? '#E11D48' : (m.pct === 100 ? '#16A34A' : '#10B981')};"></div>
                                        </div>
                                        <span class="text-[11px] font-mono font-bold text-slate-600 whitespace-nowrap">${m.reportedCount}/${m.total} Lapor (${m.accCount} ACC)</span>
                                    </div>
                                    <div class="md:col-span-2 flex flex-wrap items-center gap-1 text-[10.5px]">
                                        ${m.lateCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF0F4] text-[#E11D48] font-extrabold">🔴 ${m.lateCount} Telat</span>` : ''}
                                        ${m.revisiCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-[#FFF6D6] text-[#B45309] font-bold">📝 ${m.revisiCount} Rev</span>` : ''}
                                        ${!m.lateCount && !m.revisiCount ? `<span class="text-slate-400">${m.reportedCount === m.total && m.total > 0 ? '✅ Tuntas' : 'Aman'}</span>` : ''}
                                    </div>
                                    <div class="md:col-span-2 flex md:justify-end">
                                        <span class="px-3 py-1 rounded-lg bg-[#EAF4FF] text-[#0082E6] text-[11px] font-extrabold">Lihat Gantt →</span>
                                    </div>
                                </div>`).join('')}
                        </div>
                    </div>` : `
                    <div class="bg-white border border-[#EDF1F7] rounded-2xl p-8 text-center text-xs text-slate-400">
                        Tidak ada siswa yang sesuai dengan filter.
                    </div>`}
                </div>`;
        }

        global.selectStaffTimelineStudent = (studentId) => {
            staffTimelineState.selectedStudentId = studentId || '';
            persistStaffNavigationState();
            renderStaffTimelines();
            global.scrollTo({ top: 0, behavior: 'smooth' });
        };

        global.setStaffTimelineFilter = (key, value) => {
            staffTimelineState[key] = value;
            renderStaffTimelines();
        };

        global.refreshAllData = async function (opts = {}) {
            const silent = Boolean(opts && opts.silent);
            const icon = document.getElementById('refreshIcon');
            if (!silent) icon?.classList.add('animate-spin');
            await Promise.all([loadGlobalAnnouncement(), refreshMetrics(), loadMaterials(), loadDailyTaskFeed(), loadProjectTracker(), loadPendingPasswordResets(), extraRefresh()]);
            if (kpiDataCache.loaded || activeTab === 'kpi') await loadKpiDashboard();
            if (!silent) setTimeout(() => icon?.classList.remove('animate-spin'), 400);
        };

        function applyRoleRestrictionsUI() {
            const isSuper = isTrueSuperadmin(currentUser);
            document.querySelectorAll('[data-superadmin-only]').forEach((el) => {
                el.classList.toggle('hidden', !isSuper);
            });
            document.querySelectorAll('[data-non-superadmin-notice]').forEach((el) => {
                el.classList.toggle('hidden', isSuper);
            });
            const sbRoleLabel = document.getElementById('sidebarRoleSubLabel');
            if (sbRoleLabel) {
                sbRoleLabel.textContent = isSuper ? 'Superadmin' : (currentUser?.is_operational_admin ? 'Admin' : 'Pembimbing');
            }
        }

        // Boot
        paintProfile();
        applyRoleRestrictionsUI();
        updateMentorWaBanner();
        paintTabs();
        if (staffProjectViewMode === 'timeline') {
            global.setStaffProjectViewMode('timeline');
        } else {
            persistStaffNavigationState();
        }
        syncFreshProfile(currentUser.id, (fresh) => {
            currentUser = fresh;
            paintProfile();
            applyRoleRestrictionsUI();
            updateMentorWaBanner();
        });
        Promise.all([loadGlobalAnnouncement(), refreshMetrics(), loadMaterials(), loadDailyTaskFeed(), loadProjectTracker(), loadPendingPasswordResets(), extraRefresh()])
            .then(() => loadKpiDashboard())
            .catch(() => {});

        return { refreshMetrics, loadMaterials, loadDailyTaskFeed, loadProjectTracker, loadKpiDashboard, renderStaffTimelines };
    }

    global.AniTrack = {
        SUPABASE_URL,
        SUPABASE_ANON_KEY,
        GOOGLE_DRIVE_FOLDER_URL,
        ROLE_PAGES,
        SUBCONCS,
        STATUS_OPTIONS,
        TYPE_LABELS,
        COURSE_PALETTE,
        AVATAR_PALETTE,
        STAGE_ORDER,
        supabase,
        getUser,
        setUser,
        clearUser,
        getSessionToken,
        setSessionToken,
        clearSessionToken,
        sendAniTrackPush,
        callAniTrackAi,
        ADMIN_ROLE_IDS_KEY,
        loadAdminRoleIds,
        saveAdminRoleIds,
        isTrueSuperadmin,
        isOperationalAdmin,
        isAnyAdmin,
        getRolePage,
        redirectToRole,
        requireRole,
        logout,
        confirmLogout,
        syncFreshProfile,
        esc,
        initials,
        roleLabel,
        getStartOfTodayIso,
        isTodayIso,
        formatDateTime,
        showToast,
        normalizeWhatsapp,
        formatWhatsappDisplay,
        getWhatsappUrl,
        renderWhatsappLink,
        PROJECT_FILES_PREFIX,
        parseFileSpecsInput,
        parseTaskFilesMap,
        buildProjectFileNaming,
        copyTextToClipboard,
        DEFAULT_WA_TEMPLATE,
        renderWaReminderMessage,
        PROJECT_WEEKLY_PREFIX,
        PROJECT_FB_LOG_PREFIX,
        PROJECT_ARCHIVE_PREFIX,
        HOMEROOM_MAP_KEY,
        SUBCONC_PJ_MAP_KEY,
        CHECKLIST_COLS_KEY,
        CHECKLIST_ROW_PREFIX,
        DEFAULT_CHECKLIST_COLS,
        CHECKLIST_STATUS_OPTIONS,
        getJakartaYmd,
        evaluateSubmissionTimeliness,
        computeStudentIssueStats,
        KPI_CONFIG_KEY,
        DEFAULT_KPI_CONFIG,
        normalizeKpiConfig,
        loadKpiConfig,
        saveKpiConfig,
        getKpiGradeMeta,
        computeStudentKpi,
        buildKpiDailyIndex,
        buildKpiMaterialIndex,
        buildKpiExcelSheetRows,
        parseFeedbackLogMap,
        appendFeedbackLogEntry,
        loadHomeroomMap,
        saveHomeroomMap,
        loadSubconcPjMap,
        saveSubconcPjMap,
        loadChecklistColsMap,
        saveChecklistColsMap,
        parseChecklistRowMap,
        normalizeChecklistStatus,
        getChecklistColsForTask,
        hasCustomChecklistColsForTask,
        setChecklistColsForTask,
        getChecklistEntryForTask,
        mergeChecklistEntryForTask,
        getStudentProjectUpdateGroups,
        formatStudentProjectUpdateText,
        formatFeedbackWithImages,
        stripFeedbackImageTags,
        loadGlobalAnnouncement,
        saveGlobalAnnouncement,
        renderGlobalAnnouncementBanner,
        openStudentFlowchartModal,
        printStudentsReportPdf,
        initDarkMode,
        toggleDarkMode,
        isPwaStandalone,
        promptPwaInstall,
        triggerLiveDataSync,
        openImageAnnotatorModal,
        updateNotificationCenter,
        openLeaderboardModal,
        printStudentCertificatePdf,
        openShowcaseGalleryModal,
        buildDashboardCalendarWidgetHtml,
        buildCalendarAndGanttHtml,
        openStudentCalendarModal,
        PROJECT_SCHEDULE_MAP_KEY,
        parseTaskScheduleMap,
        loadTaskScheduleMap,
        saveTaskStartDate,
        computeProjectScheduleRows,
        computeTimelineMetrics,
        buildAccScheduleGanttHtml,
        exportAccTimelineXlsx,
        exportClassTimelineRecapXlsx,
        printAccTimelinePdf,
        initStudentTimelineController,
        openFeedbackHistoryModal,
        getWeekKey,
        getWeekRangeInfo,
        getRecentWeekKeys,
        makeWeeklyUpdateKey,
        parseWeeklyUpdateRows,
        computeDeadlineReminderQueue,
        renderAvatarMarkup,
        setAvatarEl,
        formatDateOnly,
        getDeadlineMeta,
        compressProofImage,
        openImageLightbox,
        getMaterialMedia,
        renderMediaBadges,
        toEmbedVideoUrl,
        toEmbedPdfUrl,
        getYoutubeThumbUrl,
        sortMaterialsByPipeline,
        renderMaterialCoverHtml,
        buildSplineChart,
        renderDashboardMentors,
        renderBottomAnalytics,
        initLayoutControls,
        initProfileController,
        getGasUrl,
        setGasUrl,
        loadSharedGasUrl,
        readFileAsBase64,
        postToGas,
        syncDailyTaskToDrive,
        updateDriveConnUI,
        ensureSheetJsLoaded,
        ensureExcelJsLoaded,
        buildExportWorkbooks,
        bindDriveAndExportGlobals,
        initStaffPortal
    };
})(window);
