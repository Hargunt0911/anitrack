/**
 * AniTrack — WhatsApp Bot Pengingat Deadline Otomatis (Jam 07:00 WIB)
 * Jalan langsung di PC Windows (tanpa Docker, gratis Rp 0, tanpa watermark)
 * Panel Web Lokal (Scan QR + Tes Kirim): http://127.0.0.1:3001
 *
 * Aturan Pengiriman Otomatis (Setiap Hari Pukul 07:00 WIB):
 *  1. H-2, H-1, dan Hari-H deadline -> kirim WA pengingat ke siswa.
 *  2. Melebihi deadline & belum lapor selesai (status bukan 'menunggu_review' / 'selesai')
 *     -> kirim WA setiap hari pukul 07:00 WIB sampai siswa melapor selesai.
 *  3. Otomatis mengikuti pengaturan Dashboard Admin AniTrack (Template Custom,
 *     {project_update}, Mode Percobaan Dummy + Nomor WA Tes, & status aktif WA).
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cron = require('node-cron');
const pino = require('pino');
const QRCode = require('qrcode');
const qrcodeTerminal = require('qrcode-terminal');

let _baileysMod = null;
async function loadBaileys() {
  if (_baileysMod) return _baileysMod;
  const mod = await import('@whiskeysockets/baileys');
  _baileysMod = {
    makeWASocket: mod.default || mod.makeWASocket,
    useMultiFileAuthState: mod.useMultiFileAuthState,
    DisconnectReason: mod.DisconnectReason,
    fetchLatestBaileysVersion: mod.fetchLatestBaileysVersion,
    fetchLatestWaWebVersion: mod.fetchLatestWaWebVersion
  };
  return _baileysMod;
}

const PORT = Number(process.env.PORT || 3001);
const WA_API_SECRET = (process.env.WA_API_SECRET || '').trim();
const APP_URL = (process.env.APP_URL || 'https://anitrack.republikanimasi.my.id').trim();
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://izgcmhsobexicceqklqm.supabase.co').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_T9eODcUv7nRBYgN-F24aRg_w-QOzKVu').trim();
const CRON_SCHEDULE = (process.env.CRON_SCHEDULE || '0 7 * * *').trim();
const ADMIN_REPORT_CRON = (process.env.ADMIN_REPORT_CRON || '0 9 * * *').trim(); // Laporan rekap Centang 2 pukul 09:00 WIB
// Mode Ekstra Aman (Anti-Ban Ketat):
// - Simulasi mengetik 2-4 detik sebelum kirim
// - Jeda acak 25-45 detik antar siswa
// - Istirahat (cooldown) 3 menit setiap 10 pesan
const TYPING_MIN_MS = Math.max(1000, Number(process.env.TYPING_MIN_MS || 2000));
const TYPING_MAX_MS = Math.max(TYPING_MIN_MS, Number(process.env.TYPING_MAX_MS || 4000));
const SEND_DELAY_MIN_MS = Math.max(5000, Number(process.env.SEND_DELAY_MIN_MS || 25000));
const SEND_DELAY_MAX_MS = Math.max(SEND_DELAY_MIN_MS, Number(process.env.SEND_DELAY_MAX_MS || 45000));
const COOLDOWN_EVERY = Math.max(1, Number(process.env.COOLDOWN_EVERY || 10));
const COOLDOWN_MS = Math.max(15000, Number(process.env.COOLDOWN_MS || 180000));
const AUTO_REPLY_ENABLED = String(process.env.AUTO_REPLY_ENABLED ?? 'true').toLowerCase() !== 'false';
const AUTO_REPLY_COOLDOWN_MS = Math.max(3000, Number(process.env.AUTO_REPLY_COOLDOWN_MS || 6000));
const ALERT_ADMIN_PHONE = normalizeWaPhone(process.env.ALERT_ADMIN_PHONE || '6281259699623');
const DELIVERY_WAIT_MS = Math.max(15000, Number(process.env.DELIVERY_WAIT_MS || 120000)); // 2 menit tandai belum centang 2
const DELIVERY_TRACK_TTL_MS = Math.max(30 * 60 * 1000, Number(process.env.DELIVERY_TRACK_TTL_MS || 8 * 60 * 60 * 1000)); // Pantau Centang 2 selama 8 jam (07:00-15:00)
const PANEL_ENABLED = String(process.env.PANEL_ENABLED ?? 'true').toLowerCase() !== 'false';
const PANEL_USER = (process.env.PANEL_USER || 'hargunt').trim();
const PANEL_PASSWORD = (process.env.PANEL_PASSWORD || 'anitrack2026').trim();
const AUTH_DIR = path.join(__dirname, 'auth_info');
const PID_FILE = path.join(__dirname, '.bot.pid');

const lastAutoReplyAt = new Map(); // senderKey -> timestamp ms

function randBetween(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

let sock = null;
let waStatus = 'starting'; // starting | qr | open | close | logged_out
let connectedPhone = null;
let latestQrDataUrl = null;
let lastRunSummary = null;
let isRunningJob = false;
let reconnectTimer = null;
const recentLogs = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function addLog(msg, level = 'info') {
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date());
  const entry = { time, level, msg: String(msg) };
  recentLogs.unshift(entry);
  if (recentLogs.length > 40) recentLogs.pop();
  if (level === 'error') console.error(`[${time}] ${msg}`);
  else console.log(`[${time}] ${msg}`);
}

function normalizeWaPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  return /^628\d{7,12}$/.test(digits) ? digits : '';
}

function formatWaLocal(wa) {
  const clean = normalizeWaPhone(wa);
  if (!clean) return '-';
  return '0' + clean.slice(2);
}

function getTodayJakartaYmd() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function parseYmdToUtcMs(ymd) {
  if (!ymd) return null;
  const parts = String(ymd).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function buildSupabaseHeaders(extra = {}) {
  const headers = { apikey: SUPABASE_ANON_KEY, ...extra };
  // Kunci format baru (sb_secret_ / sb_publishable_) bukan JWT sehingga tidak dikirim di Authorization Bearer.
  if (SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.startsWith('sb_')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

async function fetchSupabase(endpoint) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
    headers: buildSupabaseHeaders({ Accept: 'application/json' })
  });
  if (!res.ok) {
    throw new Error(`Supabase GET ${endpoint} gagal (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

let cachedWaCfg = null;
let cachedWaCfgAt = 0;

async function fetchWaGatewayConfig(forceFresh = false) {
  const now = Date.now();
  if (!forceFresh && cachedWaCfg && (now - cachedWaCfgAt) < 15000) {
    return cachedWaCfg;
  }
  try {
    const rows = await fetchSupabase('app_settings?select=value&key=eq.wa_gateway_config');
    if (rows && rows.length && rows[0].value) {
      cachedWaCfg = JSON.parse(rows[0].value) || {};
      cachedWaCfgAt = now;
      return cachedWaCfg;
    }
  } catch (err) {
    addLog(`Gagal baca wa_gateway_config: ${err.message}`, 'error');
  }
  return cachedWaCfg || {};
}

async function insertWaLog(entry) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/wa_notification_logs`, {
      method: 'POST',
      headers: buildSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      }),
      body: JSON.stringify(entry)
    });
    if (res.ok) {
      const rows = await res.json().catch(() => []);
      if (Array.isArray(rows) && rows[0]?.id) return rows[0].id;
    }
  } catch (err) {
    addLog(`Gagal mencatat log ke Supabase: ${err.message}`, 'error');
  }
  return null;
}

async function updateWaLog(logId, patchObj) {
  if (!logId || !patchObj) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/wa_notification_logs?id=eq.${encodeURIComponent(logId)}`, {
      method: 'PATCH',
      headers: buildSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      }),
      body: JSON.stringify(patchObj)
    });
  } catch (err) {
    addLog(`Gagal update status log WA: ${err.message}`, 'error');
  }
}

function getJakartaTimeStr(date = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(date) + ' WIB';
}

// ==================== PELACAK CENTANG 2 (DELIVERY ACK) & NOTIF ADMIN ====================
const deliveryTrackers = new Map(); // msgId -> tracker object

async function sendAdminDeliveryAlert(text) {
  if (!ALERT_ADMIN_PHONE || !sock || waStatus !== 'open') return;
  try {
    const jid = `${ALERT_ADMIN_PHONE}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text: String(text || '') });
    addLog(`[NOTIF ADMIN -> ${formatWaLocal(ALERT_ADMIN_PHONE)}] Laporan status kirim WA telah dikirim.`);
  } catch (err) {
    addLog(`[NOTIF ADMIN GAGAL] ${err.message}`, 'error');
  }
}

async function sendScheduledAdminDeliveryReport(source = 'cron_09_wib') {
  if (!ALERT_ADMIN_PHONE) return { ok: false, error: 'ALERT_ADMIN_PHONE belum diatur.' };
  if (!sock || waStatus !== 'open') {
    addLog(`[LAPORAN 09:00 WIB] Dilewati karena WA Bot belum terhubung (status: ${waStatus}).`, 'error');
    return { ok: false, error: `WhatsApp belum terhubung (status: ${waStatus}).` };
  }

  const todayStr = getTodayJakartaYmd();
  const trackHours = Math.round(DELIVERY_TRACK_TTL_MS / 3600000);
  try {
    const [logs, profiles, waCfg] = await Promise.all([
      fetchSupabase(`wa_notification_logs?select=id,student_id,student_name,whatsapp_number,reminder_type,status,response_detail,created_at&sent_date=eq.${encodeURIComponent(todayStr)}&order=created_at.asc`),
      fetchSupabase('profiles?select=id,class_name').catch(() => []),
      fetchWaGatewayConfig(true).catch(() => ({}))
    ]);

    const classMap = {};
    (profiles || []).forEach((p) => {
      if (p.id && p.class_name) classMap[p.id] = p.class_name;
    });

    const realLogs = (logs || []).filter((r) => {
      const rt = String(r.reminder_type || '').toLowerCase();
      const name = String(r.student_name || '');
      if (rt === 'test' || rt === 'dummy_test') return false;
      if (name === 'TES KIRIM WA LOKAL' || name.startsWith('DUMMY (')) return false;
      return true;
    });

    const delivered = [];
    const undelivered = [];
    const failed = [];

    for (const row of realLogs) {
      const st = String(row.status || '').toLowerCase();
      const item = {
        studentName: row.student_name || formatWaLocal(row.whatsapp_number),
        studentClass: row.student_id ? (classMap[row.student_id] || '') : '',
        phone: row.whatsapp_number,
        reason: String(row.response_detail || 'Gagal kirim').replace(/^❌\s*/, '')
      };

      if (st === 'delivered' || st === 'read') {
        delivered.push(item);
      } else if (st === 'failed') {
        failed.push(item);
      } else {
        // Masih 'sent' (Centang 1) atau sudah 'undelivered' pada pukul 09:00 WIB
        if (st === 'sent' && row.id) {
          await updateWaLog(row.id, {
            status: 'undelivered',
            response_detail: `⚠️ Belum centang 2 hingga laporan pukul ${getJakartaTimeStr()} — tetap dipantau hingga ${trackHours} jam`
          });
        }
        undelivered.push(item);
      }
    }

    const totalAttempt = delivered.length + undelivered.length + failed.length;
    let lines;

    if (totalAttempt === 0) {
      lines = [
        '✅ *LAPORAN PENGIRIMAN WA ANITRACK (09:00 WIB)*',
        `📅 Tanggal: *${todayStr}* (${getJakartaTimeStr()})`,
        '',
        '• Hari ini tidak ada pengiriman pengingat WA ke siswa.',
        waCfg.waDummyMode
          ? '• ℹ️ Catatan: *Mode Percobaan Dummy* saat ini masih AKTIF di Portal Admin.'
          : (waCfg.waEnabled === false
              ? '• ℹ️ Catatan: Kanal WhatsApp sedang dinonaktifkan di Portal Admin.'
              : '• Semua siswa dalam status aman (tidak ada yang jatuh tempo / terlambat hari ini).')
      ];
    } else {
      const hasProblem = undelivered.length > 0 || failed.length > 0;
      const header = hasProblem
        ? '⚠️ *LAPORAN PENGIRIMAN WA ANITRACK (09:00 WIB) — ADA PESAN BELUM TERKIRIM*'
        : '✅ *LAPORAN PENGIRIMAN WA ANITRACK (09:00 WIB) — SEMUA TERKIRIM (CENTANG 2 ✓✓)*';

      lines = [
        header,
        `📅 Tanggal: *${todayStr}* (${getJakartaTimeStr()})`,
        `• Total dikirim : *${totalAttempt} siswa*`,
        `• ✓✓ Terkirim (Centang 2) : *${delivered.length}*`,
        `• ⚠️ Belum Centang 2 (Centang 1) : *${undelivered.length}*`,
        `• ❌ Gagal / Bukan Nomor WA : *${failed.length}*`
      ];

      if (undelivered.length > 0) {
        lines.push('', '⚠️ *BELUM CENTANG 2 (HP mati / tidak ada sinyal / WA tidak aktif):*');
        undelivered.slice(0, 25).forEach((x, idx) => {
          lines.push(`${idx + 1}. *${x.studentName}*${x.studentClass ? ` (${x.studentClass})` : ''} — ${formatWaLocal(x.phone)}`);
        });
        if (undelivered.length > 25) {
          lines.push(`...dan ${undelivered.length - 25} siswa lainnya (cek tab Pengingat Pagi di Portal Admin).`);
        }
      }

      if (failed.length > 0) {
        lines.push('', '❌ *GAGAL TERKIRIM (Nomor salah / tidak terdaftar WA):*');
        failed.slice(0, 25).forEach((x, idx) => {
          lines.push(`${idx + 1}. *${x.studentName}*${x.studentClass ? ` (${x.studentClass})` : ''} — ${formatWaLocal(x.phone)} _(${x.reason})_`);
        });
        if (failed.length > 25) {
          lines.push(`...dan ${failed.length - 25} siswa lainnya (cek tab Pengingat Pagi di Portal Admin).`);
        }
      }

      lines.push(
        '',
        `🔄 Pemantauan Centang 2 tetap aktif otomatis selama *${trackHours} jam* (07:00–15:00 WIB) & langsung memperbarui status di Portal Admin → *Pengingat Pagi → Riwayat Log WA*.`
      );
    }

    await sendAdminDeliveryAlert(lines.join('\n'));
    addLog(`[LAPORAN 09:00 WIB (${source})] Rekap dikirim ke ${formatWaLocal(ALERT_ADMIN_PHONE)}: total=${totalAttempt}, centang2=${delivered.length}, belum=${undelivered.length}, gagal=${failed.length}`);
    return { ok: true, sentDate: todayStr, total: totalAttempt, delivered: delivered.length, undelivered: undelivered.length, failed: failed.length };
  } catch (err) {
    addLog(`[LAPORAN 09:00 WIB GAGAL] ${err.message}`, 'error');
    return { ok: false, error: err.message };
  }
}

function registerDeliveryTracker({ msgId, phone, studentName, studentClass = '', context = 'Pengingat WA', logId = null, deferBatchReport = false, skipAdminAlert = false }) {
  if (!msgId) return;
  const isToAdminSelf = Boolean(ALERT_ADMIN_PHONE && phone === ALERT_ADMIN_PHONE);
  const trackHours = Math.round(DELIVERY_TRACK_TTL_MS / 3600000);
  const tracker = {
    msgId,
    phone,
    studentName: studentName || formatWaLocal(phone),
    studentClass,
    context,
    logId,
    deferBatchReport,
    skipAdminAlert: skipAdminAlert || isToAdminSelf,
    status: 'sent', // sent | delivered | read | undelivered
    sentAt: Date.now(),
    timer: null,
    cleanupTimer: null
  };

  tracker.timer = setTimeout(async () => {
    if (tracker.status === 'delivered' || tracker.status === 'read') return;
    tracker.status = 'undelivered';
    const waitMin = Math.round(DELIVERY_WAIT_MS / 60000);
    const waitLabel = waitMin >= 1 ? `${waitMin} menit` : `${Math.round(DELIVERY_WAIT_MS / 1000)} detik`;
    const detail = tracker.deferBatchReport
      ? `⚠️ Belum centang 2 setelah ${waitLabel} (${getJakartaTimeStr()}) — terus dipantau ${trackHours} jam & direkap pukul 09.00 WIB`
      : `⚠️ Belum centang 2 setelah ${waitLabel} (${getJakartaTimeStr()}) — notif dikirim ke ${formatWaLocal(ALERT_ADMIN_PHONE)}`;
    addLog(`[BELUM CENTANG 2 ⚠️] ${tracker.studentName} (${formatWaLocal(tracker.phone)}) — ${tracker.context}`, 'error');

    if (tracker.logId) {
      await updateWaLog(tracker.logId, { status: 'undelivered', response_detail: detail });
    }

    if (!tracker.deferBatchReport && !tracker.skipAdminAlert) {
      const alertText = [
        '⚠️ *NOTIFIKASI WA ANITRACK — BELUM TERKIRIM (CENTANG 1)*',
        '',
        `• Penerima : *${tracker.studentName}*${tracker.studentClass ? ` (${tracker.studentClass})` : ''}`,
        `• No. WA   : ${formatWaLocal(tracker.phone)}`,
        `• Jenis    : ${tracker.context}`,
        `• Status   : Belum Centang 2 setelah ${waitLabel} (HP siswa kemungkinan mati, tidak ada sinyal/kuota, atau nomor tidak aktif).`,
        `• Waktu    : ${getJakartaTimeStr()}`
      ].join('\n');
      await sendAdminDeliveryAlert(alertText);
    }
  }, DELIVERY_WAIT_MS);

  // Pantau Centang 2 & Dibaca hingga 8 jam (07:00 - 15:00 WIB) agar HP siswa yang baru menyala otomatis update di Portal Admin
  tracker.cleanupTimer = setTimeout(() => {
    deliveryTrackers.delete(msgId);
  }, DELIVERY_TRACK_TTL_MS);

  deliveryTrackers.set(msgId, tracker);
}

async function handleDeliveryAck(msgId, ackType) {
  if (!msgId) return;
  const tracker = deliveryTrackers.get(msgId);
  if (!tracker) return;

  if (ackType === 'delivered' && (tracker.status === 'sent' || tracker.status === 'undelivered')) {
    tracker.status = 'delivered';
    if (tracker.timer) {
      clearTimeout(tracker.timer);
      tracker.timer = null;
    }
    const detail = `✓✓ Terkirim (Centang 2) pukul ${getJakartaTimeStr()}`;
    addLog(`[CENTANG 2 ✓✓] ${tracker.studentName} (${formatWaLocal(tracker.phone)}) — ${tracker.context}`);
    if (tracker.logId) {
      await updateWaLog(tracker.logId, { status: 'delivered', response_detail: detail });
    }
  } else if (ackType === 'read' && tracker.status !== 'read') {
    tracker.status = 'read';
    if (tracker.timer) {
      clearTimeout(tracker.timer);
      tracker.timer = null;
    }
    const detail = `✓✓ Dibaca (Centang 2 Biru) pukul ${getJakartaTimeStr()}`;
    addLog(`[DIBACA ✓✓] ${tracker.studentName} (${formatWaLocal(tracker.phone)}) — ${tracker.context}`);
    if (tracker.logId) {
      await updateWaLog(tracker.logId, { status: 'read', response_detail: detail });
    }
  }
}

async function sendWhatsAppMessageTracked(rawPhone, text, withTyping = true) {
  if (!sock || waStatus !== 'open') {
    throw new Error(`WhatsApp belum terhubung (status: ${waStatus}). Scan QR di http://127.0.0.1:${PORT} terlebih dahulu.`);
  }
  const phone = normalizeWaPhone(rawPhone);
  if (!phone) throw new Error(`Nomor WA tidak valid: ${rawPhone}`);
  let jid = `${phone}@s.whatsapp.net`;

  // Cek apakah nomor benar-benar terdaftar di WhatsApp sebelum mengirim
  try {
    const check = await sock.onWhatsApp(phone);
    if (Array.isArray(check)) {
      if (check.length === 0 || check[0]?.exists === false) {
        throw new Error(`Nomor ${formatWaLocal(phone)} tidak terdaftar di WhatsApp`);
      }
      if (check[0]?.jid) jid = check[0].jid;
    }
  } catch (chkErr) {
    if (chkErr && /tidak terdaftar di WhatsApp/i.test(chkErr.message || '')) {
      throw chkErr;
    }
    // Jika gagal cek karena timeout jaringan ringan, lanjut kirim normal
  }

  if (withTyping) {
    try {
      await sock.presenceSubscribe(jid).catch(() => {});
      await sock.sendPresenceUpdate('composing', jid).catch(() => {});
      await sleep(randBetween(TYPING_MIN_MS, TYPING_MAX_MS));
      await sock.sendPresenceUpdate('paused', jid).catch(() => {});
    } catch { /* ignore presence errors */ }
  }
  const sentMsg = await sock.sendMessage(jid, { text: String(text || '') });
  return { phone, jid, messageId: sentMsg?.key?.id || '' };
}

async function sendWhatsAppMessage(rawPhone, text, withTyping = true) {
  const res = await sendWhatsAppMessageTracked(rawPhone, text, withTyping);
  return res.phone;
}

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

const DEFAULT_CHECKLIST_COLS = ['Compose & Audio Video', 'Grading', 'Final Film + Credit Title'];

function normalizeChecklistStatus(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'done' || v === 'selesai' || v === 'acc') return 'done';
  if (v === 'revisi' || v === 'revision') return 'revisi';
  if (v === 'wip' || v === 'proses' || v === 'in progress' || v === 'sedang_dikerjakan') return 'wip';
  return 'none';
}

const STAGE_ORDER = { 'Pre-Production': 1, 'Production': 2, 'Post-Production': 3 };

function getChecklistColsForTaskBot(colsMap, subconc, taskId) {
  const byTask = (colsMap && colsMap.by_task && typeof colsMap.by_task === 'object') ? colsMap.by_task : {};
  if (taskId) {
    const scKey = subconc ? `${taskId}::${subconc}` : '';
    if (scKey && Array.isArray(byTask[scKey]) && byTask[scKey].length) return byTask[scKey];
    if (Array.isArray(byTask[taskId]) && byTask[taskId].length) return byTask[taskId];
  }
  if (subconc && Array.isArray(colsMap && colsMap[subconc]) && colsMap[subconc].length) return colsMap[subconc];
  return DEFAULT_CHECKLIST_COLS;
}

function formatProjectUpdateBlock(student, colsMap, rowMap, tasks = [], focusTaskIds = null) {
  if (!student) return '';
  const sc = student.sub_concentration || '';
  const rd = (rowMap && rowMap[student.id]) || { items: {}, item_notes: {}, notes: '', by_task: {} };
  const byTask = (rd.by_task && typeof rd.by_task === 'object') ? rd.by_task : {};
  const hasAnyByTask = Object.keys(byTask).length > 0;
  const legacyItems = (rd.items && typeof rd.items === 'object') ? rd.items : {};
  const legacyNotes = (rd.item_notes && typeof rd.item_notes === 'object') ? rd.item_notes : {};
  const hasLegacyContent = Object.values(legacyItems).some((v) => normalizeChecklistStatus(v) !== 'none')
    || Object.keys(legacyNotes).length > 0
    || Boolean(rd.notes && String(rd.notes).trim());

  const sortedTasks = [...(tasks || [])]
    .filter((t) => !sc || !t.sub_concentration || t.sub_concentration === sc)
    .sort((a, b) => (STAGE_ORDER[a.pipeline_stage] || 9) - (STAGE_ORDER[b.pipeline_stage] || 9));

  const labelMap = { none: 'None', wip: 'WIP', revisi: 'Revisi', done: 'Done' };
  const groups = [];

  if (sortedTasks.length) {
    sortedTasks.forEach((t, idx) => {
      const cols = getChecklistColsForTaskBot(colsMap, sc, t.id);
      const hasCustomCols = Boolean(colsMap && colsMap.by_task && ((sc && Array.isArray(colsMap.by_task[`${t.id}::${sc}`])) || Array.isArray(colsMap.by_task[t.id])));
      const useLegacy = !hasAnyByTask && hasLegacyContent && idx === 0 && !hasCustomCols;
      const entry = byTask[t.id] || (useLegacy ? rd : { items: {}, item_notes: {}, notes: '' });
      const items = (entry.items && typeof entry.items === 'object') ? entry.items : {};
      const itemNotes = (entry.item_notes && typeof entry.item_notes === 'object') ? entry.item_notes : {};
      let doneCnt = 0;
      let hasData = Boolean(entry.notes && String(entry.notes).trim()) || Object.keys(itemNotes).length > 0;
      cols.forEach((c) => {
        const st = normalizeChecklistStatus(items[c]);
        if (st === 'done') doneCnt++;
        if (st !== 'none') hasData = true;
      });
      const pct = cols.length ? Math.round((doneCnt / cols.length) * 100) : 0;
      groups.push({ taskId: t.id, title: t.title || 'Tugas Project', cols, items, itemNotes, notes: entry.notes || '', doneCnt, pct, hasData });
    });
  } else {
    const cols = getChecklistColsForTaskBot(colsMap, sc, '');
    let doneCnt = 0;
    cols.forEach((c) => { if (normalizeChecklistStatus(legacyItems[c]) === 'done') doneCnt++; });
    const pct = cols.length ? Math.round((doneCnt / cols.length) * 100) : 0;
    groups.push({ taskId: '', title: sc || 'Animasi', cols, items: legacyItems, itemNotes: legacyNotes, notes: rd.notes || '', doneCnt, pct, hasData: hasLegacyContent });
  }

  const totalStages = groups.reduce((acc, g) => acc + g.cols.length, 0);
  const totalDone = groups.reduce((acc, g) => acc + g.doneCnt, 0);
  const overallPct = totalStages ? Math.round((totalDone / totalStages) * 100) : 0;

  let groupsToShow = groups;
  if (Array.isArray(focusTaskIds) && focusTaskIds.length && groups.length > 1) {
    const focusSet = new Set(focusTaskIds);
    const focused = groups.filter((g) => focusSet.has(g.taskId) || g.hasData);
    if (focused.length) groupsToShow = focused;
  }

  const lines = [`📊 *PROJECT UPDATE (${sc || 'Animasi'} — ${totalDone}/${totalStages} Done • ${overallPct}%):*`];
  groupsToShow.forEach((grp, idx) => {
    if (groupsToShow.length > 1 || grp.taskId) {
      lines.push(`\n*${idx + 1}. ${grp.title}* (${grp.doneCnt}/${grp.cols.length} Done • ${grp.pct}%)`);
    }
    grp.cols.forEach((c) => {
      const st = normalizeChecklistStatus(grp.items[c]);
      const icon = st === 'done' ? '✅' : (st === 'revisi' ? '🔴' : (st === 'wip' ? '🟡' : '⚪'));
      const sn = grp.itemNotes[c] ? String(grp.itemNotes[c]).trim() : '';
      lines.push(`${icon} ${c}: *${labelMap[st] || 'None'}*${sn ? `\n   ↳ _Revisi: ${sn}_` : ''}`);
    });
    if (grp.notes && String(grp.notes).trim()) {
      lines.push(`📝 Notes PJ: _${String(grp.notes).trim()}_`);
    }
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function renderWaTemplateBot(template, vars) {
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
  let rendered = raw.replace(
    /\{(nama|kelas|subkonsentrasi|daftar_tugas|tugas_terlambat|tugas_mendekati|project_update|pembimbing|link_anitrack)\}/gi,
    (_, k) => map[String(k).toLowerCase()] ?? ''
  );
  const autoExtra = [];
  if (!hasTaskToken && map.daftar_tugas && map.daftar_tugas !== '-') autoExtra.push(map.daftar_tugas);
  if (!hasProjectUpdateToken && map.project_update) autoExtra.push(map.project_update);
  if (!hasMentorToken && map.pembimbing) autoExtra.push(map.pembimbing);
  if (!hasLinkToken && map.link_anitrack) autoExtra.push(map.link_anitrack);
  if (autoExtra.length) rendered = `${rendered.trim()}\n\n${autoExtra.join('\n')}`;
  return rendered.replace(/\n{3,}/g, '\n\n').trim();
}

async function runDeadlineReminderJob(source = 'cron', options = {}) {
  if (isRunningJob) {
    return { ok: false, error: 'Proses pengiriman pengingat deadline masih berjalan.' };
  }
  if (!sock || waStatus !== 'open') {
    return { ok: false, error: `WhatsApp belum terhubung (status: ${waStatus}). Scan QR dulu di http://127.0.0.1:${PORT}` };
  }

  isRunningJob = true;
  const todayStr = getTodayJakartaYmd();
  const todayMs = parseYmdToUtcMs(todayStr);
  addLog(`Memulai pengecekan deadline (${source}) — tanggal WIB: ${todayStr}`);

  let eligibleStudents = 0;
  let sentCount = 0;
  let failedCount = 0;
  let skippedNoWa = 0;
  let dummySentAlready = false;

  try {
    const [profiles, tasks, subs, waCfg, colsRows, ckRows] = await Promise.all([
      fetchSupabase('profiles?select=id,full_name,username,class_name,sub_concentration,role,mentor_id,whatsapp_number'),
      fetchSupabase('project_tasks?select=id,title,pipeline_stage,sub_concentration,due_date'),
      fetchSupabase('project_submissions?select=project_task_id,student_id,status'),
      fetchWaGatewayConfig(),
      fetchSupabase('app_settings?select=value&key=eq.proj_checklist_cols').catch(() => []),
      fetchSupabase('app_settings?select=key,value&key=like.proj_checklist_row::*').catch(() => [])
    ]);

    // Jika dijalankan oleh cron otomatis dan kanal WA dimatikan di Dashboard Admin, lewati
    if (source === 'cron_07_wib' && waCfg.waEnabled === false) {
      addLog('Kanal WhatsApp sedang dinonaktifkan di Dashboard Admin. Jadwal dilewati.');
      return { ok: true, skipped: true, message: 'Kanal WhatsApp dinonaktifkan di Dashboard Admin.' };
    }

    let checklistColsMap = {};
    if (colsRows && colsRows.length && colsRows[0].value) {
      try { checklistColsMap = JSON.parse(colsRows[0].value) || {}; } catch { /* ignore */ }
    }
    const checklistRowMap = {};
    (ckRows || []).forEach((r) => {
      try {
        const p = JSON.parse(r.value || '{}');
        const sid = p.student_id || String(r.key || '').replace('proj_checklist_row::', '');
        if (sid) checklistRowMap[sid] = p;
      } catch { /* ignore */ }
    });

    const effectiveAppUrl = (waCfg.appUrl || APP_URL || '').trim();
    const messageTemplate = (waCfg.messageTemplate || '').trim();
    const isDummyMode = options.forceReal ? false : Boolean(waCfg.waDummyMode);
    const waOverdueOnly = waCfg.waOverdueOnly !== undefined ? Boolean(waCfg.waOverdueOnly) : true;
    const dummyTargetPhone = normalizeWaPhone(options.dummyPhone || waCfg.waTestPhone || '081259699623');

    if (isDummyMode) {
      addLog(`Mode Percobaan Dummy AKTIF -> WA hanya dikirim 1 contoh ke ${formatWaLocal(dummyTargetPhone)} (tidak ke siswa asli).`);
    }
    if (waOverdueOnly) {
      addLog('Mode WA Khusus Terlambat AKTIF -> pengingat H-2 s/d Hari-H ditangani App, WA hanya dikirim ke siswa yang sudah melewati deadline.');
    }

    const mentorMap = {};
    const students = [];
    for (const p of profiles) {
      if (p.role === 'mentor' || p.role === 'superadmin') mentorMap[p.id] = p;
      else if (p.role === 'student') students.push(p);
    }

    const subMap = {};
    for (const ps of subs) {
      subMap[`${ps.project_task_id}__${ps.student_id}`] = ps;
    }

    for (const s of students) {
      const overdueList = [];
      const upcomingList = [];

      for (const t of tasks) {
        if (!t.due_date) continue;
        if (t.sub_concentration && s.sub_concentration !== t.sub_concentration) continue;

        const ps = subMap[`${t.id}__${s.id}`];
        const st = ps ? ps.status : 'belum_mulai';
        if (st === 'selesai' || st === 'menunggu_review') continue;

        const dueMs = parseYmdToUtcMs(t.due_date);
        if (dueMs === null) continue;
        const diffDays = Math.round((dueMs - todayMs) / 86400000);

        if (diffDays < 0) {
          overdueList.push({
            id: t.id,
            title: t.title,
            dueDate: String(t.due_date).slice(0, 10),
            lateDays: Math.abs(diffDays),
            status: st
          });
        } else if (!waOverdueOnly && diffDays <= 2) {
          upcomingList.push({
            id: t.id,
            title: t.title,
            dueDate: String(t.due_date).slice(0, 10),
            diffDays,
            status: st
          });
        }
      }

      if (!overdueList.length && !upcomingList.length) continue;
      eligibleStudents++;

      if (isDummyMode && dummySentAlready) continue;

      const phone = isDummyMode ? dummyTargetPhone : normalizeWaPhone(s.whatsapp_number);
      if (!phone) {
        skippedNoWa++;
        continue;
      }

      const mentor = s.mentor_id ? mentorMap[s.mentor_id] : null;
      const overdueLines = [];
      if (overdueList.length) {
        overdueLines.push('🔴 *MELEBIHI DEADLINE (Belum Lapor Selesai):*');
        overdueList.forEach((item, idx) => {
          const revTag = item.status === 'revisi' ? ' [Revisi]' : '';
          overdueLines.push(`${idx + 1}. *${item.title}*${revTag} — Terlambat *${item.lateDays} hari* (Deadline: ${item.dueDate})`);
        });
        overdueLines.push('_Notifikasi ini akan terus dikirim setiap hari pukul 07:00 WIB sampai kamu melapor selesai di AniTrack._');
      }

      const upcomingLines = [];
      if (upcomingList.length) {
        upcomingLines.push('🟡 *MENDEKATI DEADLINE:*');
        upcomingList.forEach((item, idx) => {
          const whenLabel = item.diffDays === 0 ? 'HARI INI' : (item.diffDays === 1 ? 'Besok (H-1)' : '2 Hari Lagi (H-2)');
          const revTag = item.status === 'revisi' ? ' [Revisi]' : '';
          upcomingLines.push(`${idx + 1}. *${item.title}*${revTag} — *${whenLabel}* (${item.dueDate})`);
        });
      }

      const overdueBlock = overdueLines.join('\n');
      const upcomingBlock = upcomingLines.join('\n');
      const combinedTasks = [overdueBlock, upcomingBlock].filter(Boolean).join('\n\n');
      const focusTaskIds = [...overdueList, ...upcomingList].map((item) => item.id).filter(Boolean);
      const projectUpdateBlock = formatProjectUpdateBlock(s, checklistColsMap, checklistRowMap, tasks, focusTaskIds);
      const mentorLine = mentor
        ? `👨‍🏫 Pembimbing: *${mentor.full_name}*${formatWaLocal(mentor.whatsapp_number) !== '-' ? ` (WA: ${formatWaLocal(mentor.whatsapp_number)})` : ''}`
        : '';
      const appUrlLine = effectiveAppUrl ? `🔗 Buka AniTrack: ${effectiveAppUrl}` : '';

      let messageText = renderWaTemplateBot(messageTemplate, {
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

      if (isDummyMode) {
        messageText = `🧪 *[MODE PERCOBAAN DUMMY — Contoh untuk ${s.full_name}]*\n_(Mode Dummy aktif di Admin AniTrack sehingga siswa asli belum dikirimi pesan)_\n\n${messageText}`;
      } else {
        // Variasi ringan unik per siswa agar payload tidak identik 100%
        const refCode = `${todayStr.replace(/-/g, '')}-${String(sentCount + 1).padStart(3, '0')}`;
        messageText = `${messageText}\n\n_Ref: #${refCode}_`;
      }

      const reminderType = isDummyMode
        ? 'dummy_test'
        : ((overdueList.length && upcomingList.length) ? 'mixed' : (overdueList.length ? 'overdue' : 'h_minus_2'));
      const taskSummary = [
        ...overdueList.map((x) => `[Telat ${x.lateDays}h] ${x.title}`),
        ...upcomingList.map((x) => `[H-${x.diffDays}] ${x.title}`)
      ].join('; ').slice(0, 400);

      try {
        const sentInfo = await sendWhatsAppMessageTracked(phone, messageText);
        sentCount++;
        if (isDummyMode) dummySentAlready = true;
        addLog(`[TERKIRIM ✓] ${isDummyMode ? 'DUMMY -> ' : ''}${s.full_name} (${formatWaLocal(phone)}) — menunggu centang 2...`);
        const logId = await insertWaLog({
          sent_date: todayStr,
          student_id: isDummyMode ? null : s.id,
          student_name: isDummyMode ? `DUMMY (${s.full_name})` : s.full_name,
          whatsapp_number: sentInfo.phone,
          reminder_type: reminderType,
          task_summary: taskSummary,
          provider: 'local_pc_baileys',
          status: 'sent',
          response_detail: `✓ Centang 1 (${getJakartaTimeStr()}) — menunggu centang 2...`
        });
        registerDeliveryTracker({
          msgId: sentInfo.messageId,
          phone: sentInfo.phone,
          studentName: isDummyMode ? `DUMMY (${s.full_name})` : s.full_name,
          studentClass: s.class_name || '',
          context: isDummyMode ? 'Tes Dummy Pengingat WA' : 'Pengingat Deadline WA',
          logId,
          deferBatchReport: !isDummyMode,
          skipAdminAlert: isDummyMode
        });
      } catch (err) {
        failedCount++;
        addLog(`[GAGAL ❌] ${s.full_name} (${formatWaLocal(phone)}): ${err.message}`, 'error');
        await insertWaLog({
          sent_date: todayStr,
          student_id: isDummyMode ? null : s.id,
          student_name: isDummyMode ? `DUMMY (${s.full_name})` : s.full_name,
          whatsapp_number: phone,
          reminder_type: reminderType,
          task_summary: taskSummary,
          provider: 'local_pc_baileys',
          status: 'failed',
          response_detail: `❌ ${err.message}`
        });
      }

      if (!isDummyMode) {
        // Mode Ekstra Aman: cooldown 3 menit tiap 10 pesan + jeda acak 25-45 detik antar siswa
        if (sentCount > 0 && sentCount % COOLDOWN_EVERY === 0) {
          const coolSec = Math.round(COOLDOWN_MS / 1000);
          addLog(`☕ Istirahat Anti-Ban ${Math.round(coolSec / 60)} menit (${coolSec} dtk) setelah ${sentCount} pesan terkirim...`);
          await sleep(COOLDOWN_MS);
        } else {
          const waitMs = randBetween(SEND_DELAY_MIN_MS, SEND_DELAY_MAX_MS);
          addLog(`⏳ Jeda ekstra aman ${Math.round(waitMs / 1000)} detik sebelum siswa berikutnya...`);
          await sleep(waitMs);
        }
      }
    }

    const result = {
      ok: true,
      sentDate: todayStr,
      dummyMode: isDummyMode,
      eligibleStudents,
      sentCount,
      failedCount,
      skippedNoWa
    };
    lastRunSummary = { ...result, at: new Date().toISOString(), source };
    addLog(`Selesai (${source}): ${sentCount} terkirim, ${failedCount} gagal, ${skippedNoWa} tanpa WA (dari ${eligibleStudents} siswa memenuhi syarat).`);

    // Laporan rekap Centang 2 ke Admin (081259699623) dikirim terjadwal pukul 09:00 WIB (pemantauan Centang 2 aktif 8 jam)
    if (!isDummyMode && (sentCount > 0 || failedCount > 0)) {
      const trackHours = Math.round(DELIVERY_TRACK_TTL_MS / 3600000);
      addLog(`📊 Pemantauan Centang 2 aktif ${trackHours} jam. Laporan rekap akan dikirim otomatis ke ${formatWaLocal(ALERT_ADMIN_PHONE)} pukul 09:00 WIB.`);
    }
    return result;
  } catch (err) {
    addLog(`Error job pengingat deadline: ${err.message}`, 'error');
    return { ok: false, error: err.message };
  } finally {
    isRunningJob = false;
  }
}

async function sendToJidWithTyping(jid, text, withTyping = true) {
  if (!sock || waStatus !== 'open') {
    throw new Error(`WhatsApp belum terhubung (status: ${waStatus}).`);
  }
  if (withTyping) {
    try {
      await sock.presenceSubscribe(jid).catch(() => {});
      await sock.sendPresenceUpdate('composing', jid).catch(() => {});
      await sleep(randBetween(TYPING_MIN_MS, TYPING_MAX_MS));
      await sock.sendPresenceUpdate('paused', jid).catch(() => {});
    } catch { /* ignore presence errors */ }
  }
  await sock.sendMessage(jid, { text: String(text || '') });
}

function extractIncomingText(msg) {
  const m = msg?.message;
  if (!m) return '';
  if (typeof m.conversation === 'string') return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage?.caption) return m.imageMessage.caption;
  if (m.videoMessage?.caption) return m.videoMessage.caption;
  if (m.ephemeralMessage?.message) return extractIncomingText({ message: m.ephemeralMessage.message });
  if (m.viewOnceMessage?.message) return extractIncomingText({ message: m.viewOnceMessage.message });
  return '';
}

function buildAutoReplyMenuText(waCfg = {}) {
  const baseUrl = (waCfg.appUrl || APP_URL || 'https://anitrack.republikanimasi.my.id').trim().replace(/\/+$/, '');
  const customTpl = String(waCfg.autoReplyMenuTemplate || '').trim();
  if (customTpl) {
    return customTpl
      .replace(/\{link_anitrack\}/gi, baseUrl)
      .replace(/^.*\{link_pantau\}.*(\r?\n)?/gim, '')
      .trim();
  }
  return [
    '👋 *Halo! Selamat datang di Asisten WhatsApp AniTrack*',
    '🎬 *Jurusan Animasi — SMKN 4 Malang*',
    '',
    'Ketik salah satu kata kunci berikut ya:',
    '• *CEK* — Cek progres Project Update, Daily Task hari ini, & deadline kamu',
    '• *CEK <nama>* — Cek progres siswa tertentu *(bisa untuk Orang Tua/Wali, contoh: `cek zahira`)*',
    '• *TUGAS* atau *DEADLINE* — Lihat daftar tugas & deadline terdekat',
    '• *SIAP* — Konfirmasi nomor kamu sudah tersimpan',
    '• *MENU* — Tampilkan panduan ini lagi',
    '',
    `🌐 Portal AniTrack: ${baseUrl}`,
    '_Nomor ini khusus layanan otomatis. Untuk bimbingan/izin, hubungi guru pembimbing masing-masing ya._'
  ].join('\n');
}

function isSameJakartaDay(isoStr, todayYmd) {
  if (!isoStr) return false;
  try {
    const ymd = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(isoStr));
    return ymd === todayYmd;
  } catch {
    return false;
  }
}

function formatWibTimeShort(isoStr) {
  if (!isoStr) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(isoStr)) + ' WIB';
  } catch {
    return '';
  }
}

function formatDailyStatusLabel(st) {
  const map = {
    belum_mulai: 'Belum Mulai',
    sedang_dikerjakan: 'Sedang Dikerjakan',
    menunggu_review: 'Menunggu Review',
    revisi: 'Revisi',
    selesai: 'Selesai'
  };
  return map[st] || st || '-';
}

async function buildStudentProgressReply(student, allProfiles, tasks, subs, colsMap, rowMap, mode = 'all', waCfg = {}) {
  const todayStr = getTodayJakartaYmd();
  const todayMs = parseYmdToUtcMs(todayStr);
  const mentor = student.mentor_id ? allProfiles.find((p) => p.id === student.mentor_id) : null;
  const subMap = {};
  subs.forEach((ps) => {
    if (ps.student_id === student.id) subMap[ps.project_task_id] = ps;
  });

  // Ambil Daily Task terakhir siswa dari Supabase
  let dailyRows = [];
  try {
    dailyRows = await fetchSupabase(
      `student_progress?select=status,student_notes,updated_at&student_id=eq.${encodeURIComponent(student.id)}&order=updated_at.desc&limit=5`
    );
  } catch { /* ignore */ }
  const todayDaily = (dailyRows || []).find((r) => isSameJakartaDay(r.updated_at, todayStr)) || null;
  const latestDaily = (dailyRows && dailyRows[0]) || null;

  const eligibleTasks = tasks.filter((t) => !t.sub_concentration || t.sub_concentration === student.sub_concentration);
  let accCount = 0;
  let reviewCount = 0;
  let revisiCount = 0;
  const overdueItems = [];
  const upcomingItems = [];

  eligibleTasks.forEach((t) => {
    const ps = subMap[t.id];
    const st = ps ? ps.status : 'belum_mulai';
    if (st === 'selesai') { accCount++; return; }
    if (st === 'menunggu_review') { reviewCount++; return; }
    if (st === 'revisi') revisiCount++;
    if (!t.due_date) return;
    const dueMs = parseYmdToUtcMs(t.due_date);
    if (dueMs === null) return;
    const diffDays = Math.round((dueMs - todayMs) / 86400000);
    if (diffDays < 0) {
      overdueItems.push({ title: t.title, dueDate: String(t.due_date).slice(0, 10), lateDays: Math.abs(diffDays), status: st });
    } else {
      upcomingItems.push({ title: t.title, dueDate: String(t.due_date).slice(0, 10), diffDays, status: st });
    }
  });

  overdueItems.sort((a, b) => b.lateDays - a.lateDays);
  upcomingItems.sort((a, b) => a.diffDays - b.diffDays);

  const mentorWaText = mentor ? formatWaLocal(mentor.whatsapp_number) : '-';
  const lines = [
    `📌 *UPDATE PROGRES ANITRACK*`,
    `👤 *${student.full_name}* (@${student.username})`,
    `🏫 ${student.class_name || '-'} • ${student.sub_concentration || 'Belum pilih subkon'}`,
    mentor
      ? `👨‍🏫 Pembimbing: *${mentor.full_name}*\n📞 WA Pembimbing: ${mentorWaText !== '-' ? mentorWaText : 'Belum diisi'}`
      : '👨‍🏫 Pembimbing: _Belum di-plot_',
    ''
  ];

  if (mode !== 'tasks_only') {
    lines.push(formatProjectUpdateBlock(student, colsMap, rowMap, tasks));
    lines.push('');
  }

  // Daily Task Hari Ini
  lines.push('📝 *DAILY TASK HARI INI:*');
  if (todayDaily) {
    const timeLabel = formatWibTimeShort(todayDaily.updated_at);
    lines.push(`✅ Sudah mengisi (${timeLabel}) — Status: *${formatDailyStatusLabel(todayDaily.status)}*`);
    if (todayDaily.student_notes && String(todayDaily.student_notes).trim()) {
      const noteShort = String(todayDaily.student_notes).trim().slice(0, 100);
      lines.push(`💬 Catatan: _${noteShort}${String(todayDaily.student_notes).trim().length > 100 ? '...' : ''}_`);
    }
  } else {
    lines.push('⚠️ *Belum mengisi Daily Task hari ini.*');
    if (latestDaily?.updated_at) {
      lines.push(`_Terakhir mengisi: ${String(latestDaily.updated_at).slice(0, 10)} (${formatDailyStatusLabel(latestDaily.status)})_`);
    }
  }
  lines.push('');

  lines.push(`📋 *RINGKASAN DEADLINE PROJECT:*`);
  lines.push(`• Tuntas (ACC): *${accCount}/${eligibleTasks.length}* tugas`);
  if (reviewCount) lines.push(`• Menunggu Review Guru: *${reviewCount}*`);
  if (revisiCount) lines.push(`• Perlu Revisi: *${revisiCount}*`);

  if (overdueItems.length) {
    lines.push('');
    lines.push('🔴 *MELEBIHI DEADLINE:*');
    overdueItems.slice(0, 5).forEach((item, i) => {
      const rev = item.status === 'revisi' ? ' [Revisi]' : '';
      lines.push(`${i + 1}. ${item.title}${rev} — *Telat ${item.lateDays} hari* (${item.dueDate})`);
    });
    if (overdueItems.length > 5) lines.push(`_...dan ${overdueItems.length - 5} tugas terlambat lainnya._`);
  }

  if (upcomingItems.length) {
    lines.push('');
    lines.push('🟡 *DEADLINE TERDEKAT:*');
    upcomingItems.slice(0, 4).forEach((item, i) => {
      const when = item.diffDays === 0 ? 'HARI INI' : (item.diffDays === 1 ? 'Besok' : `H-${item.diffDays}`);
      const rev = item.status === 'revisi' ? ' [Revisi]' : '';
      lines.push(`${i + 1}. ${item.title}${rev} — *${when}* (${item.dueDate})`);
    });
  }

  if (!overdueItems.length && !upcomingItems.length && eligibleTasks.length > 0 && accCount === eligibleTasks.length) {
    lines.push('');
    lines.push('🎉 *Luar biasa!* Semua tugas project sudah tuntas (ACC).');
  }

  const customFooter = String(waCfg.autoReplyCekFooter || '').trim();
  if (customFooter) {
    lines.push('');
    lines.push(customFooter);
  }

  lines.push('');
  lines.push(`🔗 Portal AniTrack: ${(waCfg.appUrl || APP_URL || '').trim()}`);
  return lines.join('\n');
}

async function handleIncomingAutoReply(msg) {
  if (!AUTO_REPLY_ENABLED) return;
  if (!msg || !msg.key || msg.key.fromMe) return;

  const remoteJid = String(msg.key.remoteJid || '');
  // HANYA balas chat pribadi (jangan pernah balas di grup @g.us atau status@broadcast)
  if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return;

  const rawText = extractIncomingText(msg).trim();
  if (!rawText || rawText.length > 120) return;

  const lower = rawText.toLowerCase().replace(/\s+/g, ' ');
  const isMenuCmd = /^(menu|bantu|help|info|halo|hallo|hai|hi|mulai|start|p|tes|test|permisi|pagi|siang|sore|malam|selamat\s+(pagi|siang|sore|malam)|as+alamu'?alaikum(\s+wr\.?\s*wb\.?)?|assalam)(\b|!|\?|\.)*$/i.test(lower);
  const isSiapCmd = /^(siap|oke|ok|hadir|tersimpan|baik|noted|terima\s*kasih|makasih)(\b|!|\.)*$/i.test(lower);
  const cekMatch = lower.match(/^(cek|progres|progress|status|pantau|tugas|deadline)(?:\s+(.+))?$/i);
  if (!isMenuCmd && !isSiapCmd && !cekMatch) return;

  // Anti-spam rate limit per pengirim
  const now = Date.now();
  const prevAt = lastAutoReplyAt.get(remoteJid) || 0;
  if (now - prevAt < AUTO_REPLY_COOLDOWN_MS) return;
  lastAutoReplyAt.set(remoteJid, now);

  // Ambil nomor pengirim dari remoteJid atau remoteJidAlt (untuk dukungan LID Baileys)
  const altJid = String(msg.key.remoteJidAlt || '');
  const phoneSource = remoteJid.endsWith('@s.whatsapp.net')
    ? remoteJid.split('@')[0]
    : (altJid.endsWith('@s.whatsapp.net') ? altJid.split('@')[0] : '');
  const senderPhone = normalizeWaPhone(phoneSource);

  try {
    const waCfg = await fetchWaGatewayConfig();
    if (waCfg.autoReplyEnabled === false) return;

    if (isMenuCmd) {
      await sendToJidWithTyping(remoteJid, buildAutoReplyMenuText(waCfg), true);
      addLog(`[AUTO-REPLY] "${rawText}" -> kirim menu sambutan ke ${senderPhone ? formatWaLocal(senderPhone) : remoteJid}`);
      return;
    }

    if (isSiapCmd) {
      const siapReply = String(waCfg.autoReplySiapTemplate || '').trim() || [
        '✅ *Siap, terima kasih!* Nomor kamu sudah terhubung dengan *AniTrack Jurusan Animasi SMKN 4 Malang* 🎬',
        '',
        'Kapan saja ingin cek progres & deadline tugas, cukup ketik di chat ini:',
        '• *CEK* — Lihat status Project Update & catatan revisi',
        '• *DEADLINE* — Lihat daftar tenggat tugas terdekat',
        '• *MENU* — Lihat panduan semua perintah',
        '',
        'Pastikan nomor WA di menu *Akun Saya* portal AniTrack sudah sama dengan nomor ini ya. Semangat berkarya! 🚀'
      ].join('\n');
      await sendToJidWithTyping(remoteJid, siapReply, true);
      addLog(`[AUTO-REPLY] "${rawText}" -> konfirmasi siap ke ${senderPhone ? formatWaLocal(senderPhone) : remoteJid}`);
      return;
    }

    const cmd = cekMatch[1].toLowerCase();
    const queryRaw = (cekMatch[2] || '').trim();
    const mode = (cmd === 'tugas' || cmd === 'deadline') ? 'tasks_only' : 'all';

    const [profiles, tasks, subs, colsRows, ckRows] = await Promise.all([
      fetchSupabase('profiles?select=id,full_name,username,class_name,sub_concentration,role,mentor_id,whatsapp_number'),
      fetchSupabase('project_tasks?select=id,title,pipeline_stage,sub_concentration,due_date'),
      fetchSupabase('project_submissions?select=project_task_id,student_id,status'),
      fetchSupabase('app_settings?select=value&key=eq.proj_checklist_cols').catch(() => []),
      fetchSupabase('app_settings?select=key,value&key=like.proj_checklist_row::*').catch(() => [])
    ]);

    const students = profiles.filter((p) => p.role === 'student');
    let colsMap = {};
    if (colsRows && colsRows.length && colsRows[0].value) {
      try { colsMap = JSON.parse(colsRows[0].value) || {}; } catch { /* ignore */ }
    }
    const rowMap = {};
    (ckRows || []).forEach((r) => {
      try {
        const p = JSON.parse(r.value || '{}');
        const sid = p.student_id || String(r.key || '').replace('proj_checklist_row::', '');
        if (sid) rowMap[sid] = p;
      } catch { /* ignore */ }
    });

    let matchedStudent = null;
    if (!queryRaw) {
      // Cari otomatis berdasarkan nomor WA pengirim
      if (senderPhone) {
        matchedStudent = students.find((s) => normalizeWaPhone(s.whatsapp_number) === senderPhone) || null;
      }
      if (!matchedStudent) {
        await sendToJidWithTyping(
          remoteJid,
          'ℹ️ Nomor WhatsApp ini belum terdaftar pada profil siswa di AniTrack.\n\nJika Anda *Orang Tua/Wali* atau menggunakan nomor lain, ketik:\n*cek <nama atau username siswa>*\nContoh: `cek zahira`',
          true
        );
        addLog(`[AUTO-REPLY] "${rawText}" -> nomor belum terdaftar (${senderPhone ? formatWaLocal(senderPhone) : remoteJid})`);
        return;
      }
    } else {
      const q = queryRaw.replace(/^@+/, '').toLowerCase();
      const exact = students.filter((s) =>
        String(s.username || '').toLowerCase() === q ||
        String(s.full_name || '').toLowerCase() === q
      );
      const matches = exact.length
        ? exact
        : students.filter((s) =>
            String(s.full_name || '').toLowerCase().includes(q) ||
            String(s.username || '').toLowerCase().includes(q)
          );

      if (!matches.length) {
        await sendToJidWithTyping(
          remoteJid,
          `❌ Siswa dengan kata kunci *"${queryRaw}"* tidak ditemukan.\nCoba ketik sebagian nama depan atau username siswa (contoh: *cek zahira*).`,
          true
        );
        addLog(`[AUTO-REPLY] "${rawText}" -> tidak ditemukan`);
        return;
      }
      if (matches.length > 1) {
        const listText = matches.slice(0, 8).map((s, i) =>
          `${i + 1}. *${s.full_name}* (${s.class_name || '-'}) → ketik: *cek ${s.username}*`
        ).join('\n');
        await sendToJidWithTyping(
          remoteJid,
          `🔎 Ditemukan ${matches.length} siswa cocok dengan *"${queryRaw}"*:\n\n${listText}\n\nSilakan ketik perintah di sebelah kanan nama yang dimaksud.`,
          true
        );
        addLog(`[AUTO-REPLY] "${rawText}" -> ${matches.length} kandidat dikirim`);
        return;
      }
      matchedStudent = matches[0];
    }

    const replyText = await buildStudentProgressReply(matchedStudent, profiles, tasks, subs, colsMap, rowMap, mode, waCfg);
    await sendToJidWithTyping(remoteJid, replyText, true);
    addLog(`[AUTO-REPLY] "${rawText}" -> kirim progres ${matchedStudent.full_name} ke ${senderPhone ? formatWaLocal(senderPhone) : remoteJid}`);
  } catch (err) {
    addLog(`[AUTO-REPLY ERROR] ${err.message}`, 'error');
  }
}

async function startWhatsAppSocket() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  waStatus = 'starting';
  latestQrDataUrl = null;
  try {
    const {
      makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestBaileysVersion,
      fetchLatestWaWebVersion
    } = await loadBaileys();
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    let version;
    try {
      let latest = (typeof fetchLatestWaWebVersion === 'function')
        ? await fetchLatestWaWebVersion({}).catch(() => null)
        : null;
      if (!latest || !Array.isArray(latest.version)) {
        latest = await fetchLatestBaileysVersion();
      }
      version = latest.version;
    } catch (netErr) {
      waStatus = 'close';
      addLog(`Internet belum siap / gagal cek versi WA (${netErr?.message || 'offline'}). Mencoba ulang dalam 10 detik...`, 'error');
      reconnectTimer = setTimeout(startWhatsAppSocket, 10000);
      return;
    }

    sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      browser: ['Ubuntu', 'Chrome', '20.0.0'],
      syncFullHistory: false,
      getMessage: async () => ({ conversation: '' })
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async (event) => {
      if (event.type !== 'notify') return;
      for (const msg of event.messages || []) {
        handleIncomingAutoReply(msg);
      }
    });

    // Pelacakan real-time Centang 2 (DELIVERY_ACK = 3) & Centang 2 Biru (READ = 4 / PLAYED = 5)
    sock.ev.on('messages.update', (updates) => {
      for (const u of updates || []) {
        const msgId = u?.key?.id;
        const st = Number(u?.update?.status || 0);
        if (!msgId || st < 3) continue;
        if (st >= 4) handleDeliveryAck(msgId, 'read').catch(() => {});
        else if (st === 3) handleDeliveryAck(msgId, 'delivered').catch(() => {});
      }
    });

    sock.ev.on('message-receipt.update', (updates) => {
      for (const u of updates || []) {
        const msgId = u?.key?.id;
        const rcpt = u?.receipt || {};
        if (!msgId) continue;
        if (rcpt.readTimestamp || rcpt.playedTimestamp) {
          handleDeliveryAck(msgId, 'read').catch(() => {});
        } else if (rcpt.receiptTimestamp) {
          handleDeliveryAck(msgId, 'delivered').catch(() => {});
        }
      }
    });

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      if (qr) {
        waStatus = 'qr';
        connectedPhone = null;
        try {
          latestQrDataUrl = await QRCode.toDataURL(qr, { width: 300, margin: 2 });
        } catch {
          latestQrDataUrl = null;
        }
        addLog(`QR Code siap! Buka http://127.0.0.1:${PORT} di browser untuk scan dengan WhatsApp.`);
        qrcodeTerminal.generate(qr, { small: true });
      }
      if (connection === 'open') {
        waStatus = 'open';
        latestQrDataUrl = null;
        connectedPhone = sock.user?.id?.split(':')[0]?.split('@')[0] || null;
        addLog(`WhatsApp Bot AniTrack TERHUBUNG! Nomor aktif: ${formatWaLocal(connectedPhone)} (+${connectedPhone})`);
        updateWaBotHeartbeat().catch(() => {});
        pollPasswordResetOtpQueue().catch(() => {});
      } else if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        waStatus = shouldReconnect ? 'close' : 'logged_out';
        connectedPhone = null;
        addLog(`Koneksi WhatsApp terputus (kode: ${statusCode || 'unknown'}). Auto-reconnect: ${shouldReconnect}`, 'error');
        if (shouldReconnect) {
          reconnectTimer = setTimeout(startWhatsAppSocket, 6000);
        } else {
          latestQrDataUrl = null;
          addLog('Sesi WhatsApp di-logout. Klik tombol "Reset Sesi & Scan QR Baru" di halaman web lokal.');
        }
      }
    });
  } catch (err) {
    waStatus = 'close';
    connectedPhone = null;
    addLog(`Gagal memulai koneksi WA (${err?.message || err}). Mencoba ulang otomatis dalam 10 detik...`, 'error');
    reconnectTimer = setTimeout(startWhatsAppSocket, 10000);
  }
}

// ==================== EXPRESS API & PANEL WEB LOKAL ====================
const app = express();
app.use(express.json({ limit: '1mb' }));

function verifySecret(req, res, next) {
  if (!WA_API_SECRET) return next();
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const bodySecret = String(req.body?.secret || '').trim();
  if (auth === WA_API_SECRET || bodySecret === WA_API_SECRET) return next();
  return res.status(401).json({ ok: false, status: false, error: 'Unauthorized: API Token tidak sesuai.' });
}

function requirePanelAuth(req, res, next) {
  if (!PANEL_ENABLED) {
    return res.status(404).send('Panel web dinonaktifkan (PANEL_ENABLED=false). Bot tetap aktif di background.');
  }
  if (!PANEL_PASSWORD) return next();
  const header = String(req.headers.authorization || '');
  if (header.startsWith('Basic ')) {
    try {
      const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
      const sepIdx = decoded.indexOf(':');
      if (sepIdx !== -1) {
        const u = decoded.slice(0, sepIdx);
        const p = decoded.slice(sepIdx + 1);
        if (u === PANEL_USER && p === PANEL_PASSWORD) return next();
      }
    } catch { /* invalid base64 */ }
  }
  res.setHeader('WWW-Authenticate', 'Basic realm="AniTrack WA Bot Admin"');
  return res.status(401).send('Akses dibatasi. Masukkan Username & Password Admin AniTrack WA Bot.');
}

function renderDashboardHtml() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AniTrack WA Bot — PC Lokal</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f3f6fb; color: #1e293b; padding: 24px 16px; }
    .wrap { max-width: 860px; margin: 0 auto; display: grid; gap: 16px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; box-shadow: 0 4px 16px rgba(15,23,42,.04); }
    .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    h1 { margin: 0; font-size: 20px; }
    h2 { margin: 0 0 10px; font-size: 15px; }
    .sub { font-size: 12.5px; color: #64748b; margin-top: 4px; }
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .ok { background: #dcfce7; color: #15803d; }
    .warn { background: #fef9c3; color: #a16207; }
    .err { background: #ffe4e6; color: #be123c; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .qr-box { text-align: center; padding: 16px; background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 14px; }
    .qr-box img { max-width: 260px; width: 100%; border-radius: 10px; background: #fff; padding: 8px; box-shadow: 0 4px 14px rgba(0,0,0,.08); }
    input { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 13px; margin-bottom: 10px; }
    .btn { border: 0; border-radius: 10px; padding: 10px 14px; font-size: 13px; font-weight: 700; cursor: pointer; transition: .15s; }
    .btn:disabled { opacity: .55; cursor: not-allowed; }
    .btn-green { background: #16a34a; color: #fff; }
    .btn-green:hover { background: #15803d; }
    .btn-blue { background: #0095ff; color: #fff; }
    .btn-blue:hover { background: #007ee0; }
    .btn-red { background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; }
    .btn-red:hover { background: #e11d48; color: #fff; }
    .msg { font-size: 12.5px; font-weight: 600; margin-top: 8px; min-height: 18px; }
    .log-box { background: #0f172a; color: #e2e8f0; border-radius: 12px; padding: 12px; font-family: Consolas, monospace; font-size: 12px; max-height: 240px; overflow-y: auto; line-height: 1.55; }
    .log-err { color: #fda4af; }
    .pill { display: inline-block; padding: 3px 8px; border-radius: 8px; background: #eff6ff; color: #1d4ed8; font-size: 11.5px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="row">
        <div>
          <h1>🤖 AniTrack WhatsApp Bot (PC Lokal — Tanpa Docker)</h1>
          <div class="sub">Gratis Rp 0 • Unlimited • Tanpa Watermark • Otomatis Setiap Hari Pukul <strong>07:00 WIB</strong></div>
        </div>
        <div id="statusBadge" class="badge warn">Memuat status...</div>
      </div>
      <div style="margin-top:12px; display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
        <span class="pill" id="phonePill">Nomor WA: -</span>
        <span class="pill" id="cronPill">Jadwal: ${CRON_SCHEDULE} WIB</span>
        <span class="pill" style="background:#ede9fe;color:#5b21b6;">📊 Laporan Admin (${formatWaLocal(ALERT_ADMIN_PHONE)}): 09:00 WIB • Pantau Centang 2: ${Math.round(DELIVERY_TRACK_TTL_MS / 3600000)} Jam</span>
        <span class="pill" style="background:#fef3c7;color:#92400e;">🛡️ Mode Ekstra Aman: ${Math.round(SEND_DELAY_MIN_MS / 1000)}–${Math.round(SEND_DELAY_MAX_MS / 1000)} dtk + Istirahat ${Math.round(COOLDOWN_MS / 60000)} mnt / ${COOLDOWN_EVERY} pesan</span>
        <span class="pill" style="background:#dcfce7;color:#15803d;">💬 Auto-Reply Kata Kunci: ${AUTO_REPLY_ENABLED ? 'AKTIF (menu, cek, cek &lt;nama&gt;, tugas)' : 'NONAKTIF'}</span>
        <span class="pill" style="background:#f1f5f9;color:#334155;">🔒 Panel Terkunci Password</span>
        <span class="pill" id="dummyPill">Mode Dummy: memuat...</span>
      </div>
    </div>

    <div class="grid2">
      <div class="card">
        <h2>1. Koneksi WhatsApp (Scan QR 1x)</h2>
        <div id="qrArea" class="qr-box">
          <div class="sub">Menghubungkan ke server WhatsApp...</div>
        </div>
        <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-red" id="logoutBtn" onclick="resetSession()">🔄 Reset Sesi / Ganti Nomor WA</button>
        </div>
      </div>

      <div class="card">
        <h2>2. Tes Kirim &amp; Jalankan Pengingat</h2>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;color:#475569;">Nomor WA Tujuan Tes</label>
        <input id="testPhone" type="tel" value="081259699623" placeholder="081259699623" />
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-green" id="btnTest" onclick="sendTestWa()">🧪 Tes Kirim 1 WA</button>
          <button class="btn btn-blue" id="btnRun" onclick="runReminderNow()">📨 Jalankan Pengingat Sekarang</button>
        </div>
        <div id="actionMsg" class="msg"></div>
        <div class="sub" style="margin-top:12px; padding-top:10px; border-top:1px solid #f1f5f9;">
          Template pesan &amp; sakelar <strong>Mode Percobaan Dummy</strong> otomatis mengikuti pengaturan yang Anda simpan di <strong>Dashboard Admin AniTrack → Drive &amp; Notifikasi WA</strong>.
        </div>
      </div>
    </div>

    <div class="card">
      <h2>3. Aktivitas Bot Terbaru</h2>
      <div id="logBox" class="log-box">Menunggu log...</div>
    </div>
  </div>

  <script>
    let phonePrefilled = false;
    async function refreshStatus() {
      try {
        const res = await fetch('/api/status');
        const d = await res.json();
        const badge = document.getElementById('statusBadge');
        const qrArea = document.getElementById('qrArea');
        document.getElementById('phonePill').textContent = 'Nomor WA: ' + (d.connectedPhoneLocal || '-');
        document.getElementById('dummyPill').textContent = d.waDummyMode
          ? 'Mode Dummy: AKTIF (kirim ke ' + (d.waTestPhone || '081259699623') + ' saja)'
          : 'Mode Dummy: NONAKTIF (kirim ke siswa asli)';

        if (!phonePrefilled && d.waTestPhone) {
          document.getElementById('testPhone').value = d.waTestPhone;
          phonePrefilled = true;
        }

        if (d.whatsappStatus === 'open') {
          badge.className = 'badge ok';
          badge.textContent = '✅ WhatsApp Terhubung';
          qrArea.innerHTML = '<div style="font-size:36px;">✅</div><div style="font-weight:800;color:#15803d;margin-top:6px;">WhatsApp Aktif &amp; Siap Kirim!</div><div class="sub">Nomor terhubung: <strong>' + (d.connectedPhoneLocal || d.connectedPhone) + '</strong><br/>Biarkan jendela bot tetap berjalan di PC ini.</div>';
        } else if (d.whatsappStatus === 'qr' && d.qrDataUrl) {
          badge.className = 'badge warn';
          badge.textContent = '📱 Menunggu Scan QR';
          qrArea.innerHTML = '<img src="' + d.qrDataUrl + '" alt="QR WhatsApp" /><div class="sub" style="margin-top:8px;">Buka WhatsApp di HP → <strong>Perangkat Tertaut → Tautkan Perangkat</strong> → Scan QR di atas.</div>';
        } else if (d.whatsappStatus === 'logged_out') {
          badge.className = 'badge err';
          badge.textContent = '❌ Sesi Terputus (Logout)';
          qrArea.innerHTML = '<div class="sub">Sesi WhatsApp di-logout. Klik <strong>Reset Sesi / Ganti Nomor WA</strong> di bawah untuk memunculkan QR baru.</div>';
        } else {
          badge.className = 'badge warn';
          badge.textContent = '⏳ Menghubungkan (' + d.whatsappStatus + ')...';
        }

        const logBox = document.getElementById('logBox');
        logBox.innerHTML = (d.logs || []).map(l =>
          '<div class="' + (l.level === 'error' ? 'log-err' : '') + '">[' + l.time + '] ' + l.msg.replace(/</g, '&lt;') + '</div>'
        ).join('') || 'Belum ada aktivitas.';
      } catch (e) {}
    }

    async function sendTestWa() {
      const btn = document.getElementById('btnTest');
      const msg = document.getElementById('actionMsg');
      const phone = document.getElementById('testPhone').value.trim();
      btn.disabled = true;
      msg.style.color = '#0095ff';
      msg.textContent = 'Mengirim pesan tes WA...';
      try {
        const res = await fetch('/api/test-send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone })
        });
        const d = await res.json();
        msg.style.color = d.ok ? '#15803d' : '#be123c';
        msg.textContent = d.ok ? '✅ Pesan tes WA berhasil terkirim ke ' + d.sentTo + '!' : '❌ Gagal: ' + (d.error || 'Unknown error');
      } catch (err) {
        msg.style.color = '#be123c';
        msg.textContent = '❌ Error: ' + err.message;
      } finally {
        btn.disabled = false;
        refreshStatus();
      }
    }

    async function runReminderNow() {
      if (!confirm('Jalankan pengecekan & pengiriman pengingat WA deadline sekarang? (Jika Mode Dummy aktif di Admin, hanya kirim 1 contoh ke nomor tes.)')) return;
      const btn = document.getElementById('btnRun');
      const msg = document.getElementById('actionMsg');
      btn.disabled = true;
      msg.style.color = '#0095ff';
      msg.textContent = 'Menjalankan pengiriman pengingat deadline...';
      try {
        const res = await fetch('/api/run-now', { method: 'POST' });
        const d = await res.json();
        msg.style.color = d.ok ? '#15803d' : '#be123c';
        msg.textContent = d.ok
          ? '✅ Selesai (' + (d.dummyMode ? 'Mode Dummy' : 'Siswa Asli') + '): ' + d.sentCount + ' terkirim, ' + d.failedCount + ' gagal (dari ' + d.eligibleStudents + ' siswa memenuhi syarat).'
          : '❌ Gagal: ' + (d.error || 'Unknown error');
      } catch (err) {
        msg.style.color = '#be123c';
        msg.textContent = '❌ Error: ' + err.message;
      } finally {
        btn.disabled = false;
        refreshStatus();
      }
    }

    async function resetSession() {
      if (!confirm('Hapus sesi WhatsApp saat ini dan buat QR Code baru?')) return;
      await fetch('/api/logout', { method: 'POST' });
      refreshStatus();
    }

    refreshStatus();
    setInterval(refreshStatus, 3000);
  </script>
</body>
</html>`;
}

app.get('/', requirePanelAuth, (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(renderDashboardHtml());
});

app.get('/api/status', requirePanelAuth, async (_req, res) => {
  const cfg = await fetchWaGatewayConfig();
  res.json({
    ok: true,
    whatsappStatus: waStatus,
    connectedPhone,
    connectedPhoneLocal: connectedPhone ? formatWaLocal(connectedPhone) : null,
    qrDataUrl: latestQrDataUrl,
    cronSchedule: CRON_SCHEDULE,
    waDummyMode: Boolean(cfg.waDummyMode),
    waTestPhone: cfg.waTestPhone || '081259699623',
    lastRunSummary,
    logs: recentLogs
  });
});

app.post('/api/test-send', requirePanelAuth, async (req, res) => {
  try {
    const cfg = await fetchWaGatewayConfig();
    const targetPhone = req.body?.phone || cfg.waTestPhone || '081259699623';
    const sampleTasks = '🟡 *MENDEKATI DEADLINE:*\n1. *Storyline, Treatment & Storyboard* — *Besok (H-1)* (Contoh Tes)';
    const sampleUpdate = '📊 *PROJECT UPDATE (3D Animator — 1/3 Done • 33%):*\n✅ Compose & Audio Video: *Done*\n🟡 Grading: *WIP*\n⚪ Final Film + Credit Title: *None*';
    const msg =
      '🔔 *[TES BOT WA LOKAL ANITRACK — TANPA WATERMARK]*\n\n' +
      renderWaTemplateBot(cfg.messageTemplate || '', {
        nama: 'Budi Santoso (Contoh)',
        kelas: 'X ANI A',
        subkonsentrasi: '3D Animator',
        daftar_tugas: sampleTasks,
        tugas_terlambat: '',
        tugas_mendekati: sampleTasks,
        project_update: sampleUpdate,
        pembimbing: '👨‍🏫 Pembimbing: *Guru Pembimbing*',
        link_anitrack: (cfg.appUrl || APP_URL) ? `🔗 Buka AniTrack: ${cfg.appUrl || APP_URL}` : ''
      });
    const sentInfo = await sendWhatsAppMessageTracked(targetPhone, msg);
    addLog(`[TES BERHASIL ✓] Pesan tes terkirim ke ${formatWaLocal(sentInfo.phone)} — menunggu centang 2...`);
    const logId = await insertWaLog({
      sent_date: getTodayJakartaYmd(),
      student_id: null,
      student_name: 'TES KIRIM WA LOKAL',
      whatsapp_number: sentInfo.phone,
      reminder_type: 'test',
      task_summary: 'Tes koneksi WA Bot PC Lokal',
      provider: 'local_pc_baileys',
      status: 'sent',
      response_detail: `✓ Centang 1 (${getJakartaTimeStr()}) — menunggu centang 2...`
    });
    registerDeliveryTracker({
      msgId: sentInfo.messageId,
      phone: sentInfo.phone,
      studentName: 'Tes Kirim WA',
      context: 'Tes Kirim WA Bot',
      logId
    });
    res.json({ ok: true, sentTo: formatWaLocal(sentInfo.phone) });
  } catch (err) {
    addLog(`[TES GAGAL] ${err.message}`, 'error');
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/run-now', requirePanelAuth, async (_req, res) => {
  const result = await runDeadlineReminderJob('local_ui_manual');
  res.status(result.ok ? 200 : 500).json(result);
});

app.post('/api/send-admin-report', requirePanelAuth, async (_req, res) => {
  const result = await sendScheduledAdminDeliveryReport('local_ui_manual');
  res.status(result.ok ? 200 : 500).json(result);
});

app.post('/api/logout', requirePanelAuth, async (_req, res) => {
  try {
    if (sock) {
      try { await sock.logout(); } catch { /* ignore */ }
      try { sock.end(); } catch { /* ignore */ }
    }
    if (fs.existsSync(AUTH_DIR)) {
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    }
    addLog('Sesi WhatsApp direset. Membuat QR Code baru...');
    setTimeout(startWhatsAppSocket, 1000);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/health', requirePanelAuth, (_req, res) => {
  res.json({
    ok: true,
    service: 'anitrack-wa-bot',
    whatsappStatus: waStatus,
    connectedPhone,
    cronSchedule: CRON_SCHEDULE,
    timezone: 'Asia/Jakarta',
    todayWib: getTodayJakartaYmd()
  });
});

app.post('/send', verifySecret, async (req, res) => {
  try {
    const phone = req.body?.target || req.body?.phone || '';
    const message = req.body?.message || '';
    const studentName = String(req.body?.studentName || req.body?.name || '').trim();
    const studentClass = String(req.body?.studentClass || '').trim();
    if (!phone || !message) {
      return res.status(400).json({ ok: false, status: false, error: 'Parameter target/phone dan message wajib diisi.' });
    }
    const sentInfo = await sendWhatsAppMessageTracked(phone, message);
    const logId = await insertWaLog({
      sent_date: getTodayJakartaYmd(),
      student_id: req.body?.studentId || null,
      student_name: studentName || formatWaLocal(sentInfo.phone),
      whatsapp_number: sentInfo.phone,
      reminder_type: String(req.body?.type || 'api_send'),
      task_summary: String(message).slice(0, 200),
      provider: 'local_pc_baileys',
      status: 'sent',
      response_detail: `✓ Centang 1 (${getJakartaTimeStr()}) — menunggu centang 2...`
    });
    registerDeliveryTracker({
      msgId: sentInfo.messageId,
      phone: sentInfo.phone,
      studentName: studentName || formatWaLocal(sentInfo.phone),
      studentClass,
      context: String(req.body?.context || 'Pesan WA AniTrack'),
      logId
    });
    return res.json({ ok: true, status: true, sentTo: sentInfo.phone, messageId: sentInfo.messageId });
  } catch (err) {
    const cleanPhone = normalizeWaPhone(req.body?.target || req.body?.phone || '');
    const nameLabel = String(req.body?.studentName || req.body?.name || formatWaLocal(cleanPhone) || 'Penerima');
    await insertWaLog({
      sent_date: getTodayJakartaYmd(),
      student_id: req.body?.studentId || null,
      student_name: nameLabel,
      whatsapp_number: cleanPhone || String(req.body?.target || req.body?.phone || '-'),
      reminder_type: String(req.body?.type || 'api_send'),
      task_summary: String(req.body?.message || '').slice(0, 200),
      provider: 'local_pc_baileys',
      status: 'failed',
      response_detail: `❌ ${err.message}`
    });
    if (cleanPhone && cleanPhone !== ALERT_ADMIN_PHONE) {
      sendAdminDeliveryAlert([
        '❌ *NOTIFIKASI WA ANITRACK — GAGAL TERKIRIM*',
        '',
        `• Penerima : *${nameLabel}*`,
        `• No. WA   : ${formatWaLocal(cleanPhone)}`,
        `• Penyebab : ${err.message}`,
        `• Waktu    : ${getJakartaTimeStr()}`
      ].join('\n')).catch(() => {});
    }
    return res.status(500).json({ ok: false, status: false, error: err.message });
  }
});

app.post('/run-deadline-check', verifySecret, async (_req, res) => {
  const result = await runDeadlineReminderJob('manual_api');
  return res.status(result.ok ? 200 : 500).json(result);
});

// ==================== CRON HARIAN JAM 07:00 WIB & LAPORAN ADMIN JAM 09:00 WIB ====================
cron.schedule(
  CRON_SCHEDULE,
  () => {
    runDeadlineReminderJob('cron_07_wib');
  },
  { timezone: 'Asia/Jakarta' }
);

cron.schedule(
  ADMIN_REPORT_CRON,
  () => {
    sendScheduledAdminDeliveryReport('cron_09_wib');
  },
  { timezone: 'Asia/Jakarta' }
);

// ==================== HEARTBEAT & OTP LUPA PASSWORD OTOMATIS ====================
let isPollingOtp = false;

async function updateWaBotHeartbeat() {
  if (waStatus !== 'open') return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/app_settings?on_conflict=key`, {
      method: 'POST',
      headers: buildSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify({
        key: 'wa_bot_last_seen',
        value: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
    });
  } catch { /* ignore heartbeat failure */ }
}

async function pollPasswordResetOtpQueue() {
  if (waStatus !== 'open' || isPollingOtp) return;
  isPollingOtp = true;
  try {
    const rows = await fetchSupabase(
      'password_reset_requests?select=id,username,full_name,whatsapp_number,otp_code,expires_at&method=eq.wa_otp&status=eq.pending&wa_sent_at=is.null&otp_code=not.is.null&order=created_at.asc&limit=5'
    );
    if (!Array.isArray(rows) || !rows.length) return;
    const nowMs = Date.now();
    for (const row of rows) {
      if (!row.id || !row.otp_code || !row.whatsapp_number) continue;
      if (row.expires_at && Date.parse(row.expires_at) <= nowMs) {
        await fetch(`${SUPABASE_URL}/rest/v1/password_reset_requests?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ status: 'expired', otp_code: null })
        }).catch(() => {});
        continue;
      }

      const otpMsg = [
        '🔐 *KODE OTP RESET PASSWORD — ANITRACK*',
        '',
        `Halo *${row.full_name || 'Pengguna'}* (\`@${row.username}\`),`,
        `Kode OTP reset password Anda adalah:`,
        '',
        `*${row.otp_code}*`,
        '',
        '⏱️ Berlaku selama *10 menit*. Jangan bagikan kode ini kepada siapa pun.',
        'Jika Anda tidak meminta reset password, abaikan pesan ini.'
      ].join('\n');

      try {
        const sentInfo = await sendWhatsAppMessageTracked(row.whatsapp_number, otpMsg);
        await fetch(`${SUPABASE_URL}/rest/v1/password_reset_requests?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'PATCH',
          headers: buildSupabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ wa_sent_at: new Date().toISOString(), otp_code: null })
        });
        const logId = await insertWaLog({
          sent_date: getTodayJakartaYmd(),
          student_id: null,
          student_name: `${row.full_name || 'Pengguna'} (@${row.username})`,
          whatsapp_number: sentInfo.phone,
          reminder_type: 'otp_reset',
          task_summary: 'Kode OTP Lupa Password',
          provider: 'local_pc_baileys',
          status: 'sent',
          response_detail: `✓ Centang 1 (${getJakartaTimeStr()}) — menunggu centang 2...`
        });
        registerDeliveryTracker({
          msgId: sentInfo.messageId,
          phone: sentInfo.phone,
          studentName: `${row.full_name || 'Pengguna'} (@${row.username})`,
          context: 'OTP Lupa Password',
          logId
        });
        addLog(`[OTP RESET ✓] Terkirim ke ${row.full_name} (@${row.username}) -> ${formatWaLocal(row.whatsapp_number)}`);
      } catch (sendErr) {
        addLog(`[OTP RESET GAGAL ❌] @${row.username}: ${sendErr.message}`, 'error');
        await insertWaLog({
          sent_date: getTodayJakartaYmd(),
          student_id: null,
          student_name: `${row.full_name || 'Pengguna'} (@${row.username})`,
          whatsapp_number: normalizeWaPhone(row.whatsapp_number) || row.whatsapp_number,
          reminder_type: 'otp_reset',
          task_summary: 'Kode OTP Lupa Password',
          provider: 'local_pc_baileys',
          status: 'failed',
          response_detail: `❌ ${sendErr.message}`
        });
        const cleanTarget = normalizeWaPhone(row.whatsapp_number);
        if (cleanTarget !== ALERT_ADMIN_PHONE) {
          sendAdminDeliveryAlert([
            '❌ *NOTIFIKASI WA ANITRACK — OTP LUPA PASSWORD GAGAL TERKIRIM*',
            '',
            `• Pengguna : *${row.full_name || 'Pengguna'}* (@${row.username})`,
            `• No. WA   : ${formatWaLocal(row.whatsapp_number)}`,
            `• Penyebab : ${sendErr.message}`,
            `• Waktu    : ${getJakartaTimeStr()}`
          ].join('\n')).catch(() => {});
        }
      }
      await sleep(1500);
    }
  } catch (err) {
    // Abaikan error sementara saat polling
  } finally {
    isPollingOtp = false;
  }
}

setInterval(() => { updateWaBotHeartbeat().catch(() => {}); }, 60000);
setInterval(() => { pollPasswordResetOtpQueue().catch(() => {}); }, 6000);

function cleanupPidFile() {
  try {
    if (fs.existsSync(PID_FILE) && String(fs.readFileSync(PID_FILE, 'utf8')).trim() === String(process.pid)) {
      fs.unlinkSync(PID_FILE);
    }
  } catch { /* ignore */ }
}
process.on('exit', cleanupPidFile);
process.on('SIGINT', () => { cleanupPidFile(); process.exit(0); });
process.on('SIGTERM', () => { cleanupPidFile(); process.exit(0); });
process.on('unhandledRejection', (reason) => {
  addLog(`[ANTI-CRASH] Unhandled rejection ditahan: ${reason?.message || reason}`, 'error');
});
process.on('uncaughtException', (err) => {
  addLog(`[ANTI-CRASH] Uncaught exception ditahan: ${err?.message || err}`, 'error');
});

app.listen(PORT, '127.0.0.1', () => {
  try { fs.writeFileSync(PID_FILE, String(process.pid), 'utf8'); } catch { /* ignore */ }
  addLog(
    PANEL_ENABLED
      ? `AniTrack WA Bot aktif di http://127.0.0.1:${PORT} (terkunci password untuk user "${PANEL_USER}")`
      : 'AniTrack WA Bot aktif dalam MODE SENYAP PENUH (panel web dinonaktifkan).'
  );
  addLog(`Jadwal otomatis aktif: Pengingat "${CRON_SCHEDULE}" & Laporan Admin "${ADMIN_REPORT_CRON}" (Asia/Jakarta / WIB) • Pantau Centang 2: ${Math.round(DELIVERY_TRACK_TTL_MS / 3600000)} jam`);
  startWhatsAppSocket();
});
