import fs from 'node:fs';
import path from 'node:path';

const androidAppDir = path.join(process.cwd(), 'android', 'app');
const resDir = path.join(androidAppDir, 'src', 'main', 'res');
const manifestPath = path.join(androidAppDir, 'src', 'main', 'AndroidManifest.xml');
const buildGradlePath = path.join(androidAppDir, 'build.gradle');
const javaPkgDir = path.join(androidAppDir, 'src', 'main', 'java', 'id', 'sch', 'smkn4malang', 'anitrack');
const splashCenterSrc = path.join(process.cwd(), 'assets', 'splash-logo-center.png');
const notifLargeSrc = path.join(process.cwd(), 'assets', 'notif-large-icon.png');
const transparentIconsDir = path.join(process.cwd(), 'assets', 'transparent-icons');

// ==================== 0. IKON APLIKASI PNG TRANSPARAN MURNI (HAPUS ADAPTIVE ICON BOX) ====================
const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
if (fs.existsSync(anydpiDir)) {
    fs.rmSync(anydpiDir, { recursive: true, force: true });
    console.log('Removed adaptive icon XML dir (mipmap-anydpi-v26) untuk ikon PNG transparan murni');
}
for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    const srcPng = path.join(transparentIconsDir, `${density}.png`);
    const targetDir = path.join(resDir, `mipmap-${density}`);
    if (fs.existsSync(srcPng)) {
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(srcPng, path.join(targetDir, 'ic_launcher.png'));
        fs.copyFileSync(srcPng, path.join(targetDir, 'ic_launcher_round.png'));
        for (const extra of ['ic_launcher_foreground.png', 'ic_launcher_background.png']) {
            const extraPath = path.join(targetDir, extra);
            if (fs.existsSync(extraPath)) fs.unlinkSync(extraPath);
        }
    }
}
console.log('OK: Ikon aplikasi PNG transparan murni terpasang di semua mipmap-*');

// ==================== 1. FIX SPLASH SCREEN ANTI-GEPENG (ANDROID <12 & ANDROID 12–15) ====================
if (fs.existsSync(resDir)) {
    for (const entry of fs.readdirSync(resDir)) {
        if (entry.startsWith('drawable')) {
            const candidate = path.join(resDir, entry, 'splash.png');
            if (fs.existsSync(candidate)) {
                fs.unlinkSync(candidate);
                console.log('Removed stretched raster splash:', candidate);
            }
        }
    }
}

const drawableNodpiDir = path.join(resDir, 'drawable-nodpi');
fs.mkdirSync(drawableNodpiDir, { recursive: true });
if (fs.existsSync(splashCenterSrc)) {
    fs.copyFileSync(splashCenterSrc, path.join(drawableNodpiDir, 'anitrack_splash_logo.png'));
}
if (fs.existsSync(notifLargeSrc)) {
    fs.copyFileSync(notifLargeSrc, path.join(drawableNodpiDir, 'anitrack_notif_large.png'));
}
const oldSmallPng = path.join(drawableNodpiDir, 'ic_stat_anitrack.png');
if (fs.existsSync(oldSmallPng)) fs.unlinkSync(oldSmallPng);

const valuesDir = path.join(resDir, 'values');
const valuesNightDir = path.join(resDir, 'values-night');
const valuesV31Dir = path.join(resDir, 'values-v31');
const drawableDir = path.join(resDir, 'drawable');

fs.mkdirSync(valuesDir, { recursive: true });
fs.mkdirSync(valuesNightDir, { recursive: true });
fs.mkdirSync(valuesV31Dir, { recursive: true });
fs.mkdirSync(drawableDir, { recursive: true });

fs.writeFileSync(
    path.join(valuesDir, 'anitrack_colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="anitrack_splash_bg">#F3F6FB</color>
    <color name="anitrack_notif_accent">#DC2626</color>
</resources>
`,
    'utf8'
);

fs.writeFileSync(
    path.join(valuesNightDir, 'anitrack_colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="anitrack_splash_bg">#0B1120</color>
    <color name="anitrack_notif_accent">#DC2626</color>
</resources>
`,
    'utf8'
);

// Ikon status bar vektor bolong (outline putih tajam gaya WhatsApp: siluet kepala kucing + huruf A)
fs.writeFileSync(
    path.join(drawableDir, 'ic_stat_anitrack.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <!-- Garis luar siluet kepala kucing AniTrack (bolong transparan di dalam seperti ikon WhatsApp) -->
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="2.1"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M8.4,6.2 Q12,5.2 15.6,6.2 L18.8,3.2 L19.6,9.6 C21.2,13.8 18.5,20.5 12,20.5 C5.5,20.5 2.8,13.8 4.4,9.6 L5.2,3.2 Z" />
    <!-- Huruf A tegas di tengah -->
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="2.1"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M8.8,16.8 L12,9.4 L15.2,16.8 M9.9,14.5 L14.1,14.5" />
</vector>
`,
    'utf8'
);

fs.writeFileSync(
    path.join(drawableDir, 'splash.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/anitrack_splash_bg" />
    <item android:width="248dp" android:height="248dp" android:gravity="center">
        <bitmap
            android:gravity="fill"
            android:src="@drawable/anitrack_splash_logo" />
    </item>
</layer-list>
`,
    'utf8'
);

fs.writeFileSync(
    path.join(valuesDir, 'styles.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools">
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:forceDarkAllowed" tools:targetApi="q">false</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/anitrack_splash_bg</item>
        <item name="android:forceDarkAllowed" tools:targetApi="q">false</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`,
    'utf8'
);

fs.writeFileSync(
    path.join(valuesV31Dir, 'styles.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@null</item>
        <item name="windowSplashScreenBackground">@color/anitrack_splash_bg</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/anitrack_splash_logo</item>
        <item name="android:windowSplashScreenBackground">@color/anitrack_splash_bg</item>
        <item name="android:windowSplashScreenAnimatedIcon">@drawable/anitrack_splash_logo</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`,
    'utf8'
);
console.log('OK: Splash XML 1:1 & Android 12+ styles.xml terpasang');

// ==================== 2. PATCH AndroidManifest.xml (POST_NOTIFICATIONS + REQUEST_INSTALL_PACKAGES + FCM Service) & file_paths.xml ====================
if (fs.existsSync(manifestPath)) {
    let manifest = fs.readFileSync(manifestPath, 'utf8');
    if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
        manifest = manifest.replace(
            '<application',
            '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n\n    <application'
        );
    }
    if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
        manifest = manifest.replace(
            '<application',
            '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application'
        );
    }
    if (!manifest.includes('AniTrackFirebaseService')) {
        const fcmBlock = `
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_channel_id"
            android:value="anitrack_updates" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_icon"
            android:resource="@drawable/ic_stat_anitrack" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_color"
            android:resource="@color/anitrack_notif_accent" />
        <service
            android:name=".AniTrackFirebaseService"
            android:exported="false">
            <intent-filter>
                <action android:name="com.google.firebase.MESSAGING_EVENT" />
            </intent-filter>
        </service>
    </application>`;
        manifest = manifest.replace('</application>', fcmBlock);
    }
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('OK: POST_NOTIFICATIONS, REQUEST_INSTALL_PACKAGES & AniTrackFirebaseService terpasang di AndroidManifest.xml');
}

const xmlResDir = path.join(resDir, 'xml');
const filePathsXml = path.join(xmlResDir, 'file_paths.xml');
fs.mkdirSync(xmlResDir, { recursive: true });
if (fs.existsSync(filePathsXml)) {
    let fpContent = fs.readFileSync(filePathsXml, 'utf8');
    if (!fpContent.includes('anitrack_cache')) {
        fpContent = fpContent.replace('</paths>', '    <cache-path name="anitrack_cache" path="." />\n</paths>');
        fs.writeFileSync(filePathsXml, fpContent, 'utf8');
    }
} else {
    fs.writeFileSync(
        filePathsXml,
        `<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <external-path name="my_images" path="." />\n    <cache-path name="anitrack_cache" path="." />\n</paths>\n`,
        'utf8'
    );
}
console.log('OK: file_paths.xml mendukung cache-path untuk In-App APK Updater');

// ==================== 3. PATCH build.gradle (WorkManager + Firebase Cloud Messaging + Auto versionCode/versionName) ====================
const rootBuildGradlePath = path.join(process.cwd(), 'android', 'build.gradle');
if (fs.existsSync(rootBuildGradlePath)) {
    let rootGradle = fs.readFileSync(rootBuildGradlePath, 'utf8');
    if (!rootGradle.includes('com.google.gms:google-services')) {
        rootGradle = rootGradle.replace(
            'dependencies {',
            "dependencies {\n        classpath 'com.google.gms:google-services:4.4.2'"
        );
        fs.writeFileSync(rootBuildGradlePath, rootGradle, 'utf8');
        console.log('OK: classpath com.google.gms:google-services:4.4.2 ditambahkan ke android/build.gradle');
    }
}
if (fs.existsSync(buildGradlePath)) {
    let gradle = fs.readFileSync(buildGradlePath, 'utf8');
    if (!gradle.includes('androidx.work:work-runtime')) {
        gradle = gradle.replace(
            'dependencies {',
            'dependencies {\n    implementation "androidx.work:work-runtime:2.9.0"'
        );
        console.log('OK: androidx.work:work-runtime:2.9.0 ditambahkan ke build.gradle');
    }
    if (!gradle.includes('com.google.firebase:firebase-messaging')) {
        gradle = gradle.replace(
            'dependencies {',
            'dependencies {\n    implementation "com.google.firebase:firebase-messaging:24.1.0"'
        );
        console.log('OK: com.google.firebase:firebase-messaging:24.1.0 ditambahkan ke build.gradle');
    }
    const runNum = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER || 1));
    const nextVersionCode = 100 + runNum;
    const nextVersionName = `1.0.${runNum}`;
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${nextVersionCode}`);
    gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${nextVersionName}"`);
    fs.writeFileSync(buildGradlePath, gradle, 'utf8');
    console.log(`OK: Versi APK diset otomatis -> versionCode ${nextVersionCode} (v${nextVersionName})`);
}

// ==================== 4. CREATE AniTrackNotifWorker.java (CEK PERUBAHAN OTOMATIS DI BACKGROUND) ====================
fs.mkdirSync(javaPkgDir, { recursive: true });
const workerJava = `package id.sch.smkn4malang.anitrack;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public class AniTrackNotifWorker extends Worker {
    public static final String PREFS_NAME = "anitrack_app_prefs";
    public static final String CHANNEL_ID = "anitrack_updates";
    private static final String SUPABASE_URL = "https://izgcmhsobexicceqklqm.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_T9eODcUv7nRBYgN-F24aRg_w-QOzKVu";

    public AniTrackNotifWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void ensureNotificationChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Notifikasi AniTrack",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("Notifikasi pengumuman, revisi Project Update, dan setoran tugas AniTrack SMKN 4 Malang.");
            ch.enableVibration(true);
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    public static void showLocalNotification(Context ctx, int notifId, String title, String body) {
        try {
            ensureNotificationChannel(ctx);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return;
                }
            }
            Intent intent = new Intent(ctx, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(ctx, notifId, intent, flags);

            Bitmap largeLogo = BitmapFactory.decodeResource(ctx.getResources(), R.drawable.anitrack_notif_large);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_anitrack)
                .setLargeIcon(largeLogo)
                .setColor(Color.parseColor("#DC2626"))
                .setContentTitle(title != null && !title.isEmpty() ? title : "AniTrack SMKN 4 Malang")
                .setContentText(body != null ? body : "")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi);

            NotificationManagerCompat.from(ctx).notify(notifId, builder.build());
        } catch (Exception ignored) {
        }
    }

    private String fetchJson(String restPath, String sessionToken) throws Exception {
        URL url = new URL(SUPABASE_URL + "/rest/v1/" + restPath);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(10000);
        conn.setRequestProperty("apikey", SUPABASE_KEY);
        if (!SUPABASE_KEY.startsWith("sb_")) {
            conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
        }
        if (sessionToken != null && !sessionToken.isEmpty()) {
            conn.setRequestProperty("x-anitrack-session", sessionToken);
        }
        conn.setRequestProperty("Accept", "application/json");
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) {
            conn.disconnect();
            return null;
        }
        BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) sb.append(line);
        br.close();
        conn.disconnect();
        return sb.toString();
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String userId = prefs.getString("user_id", "");
        String role = prefs.getString("user_role", "");
        boolean isAdmin = prefs.getBoolean("is_admin", false);
        String sessionToken = prefs.getString("session_token", "");
        if (userId == null || userId.isEmpty()) {
            return Result.success();
        }
        // Jika FCM push instan sudah aktif di perangkat ini, hindari notifikasi duplikat dari WorkManager
        if (!prefs.getString("fcm_token", "").isEmpty()) {
            return Result.success();
        }

        try {
            // 1. Cek Pengumuman Global terbaru (semua role)
            String annRaw = fetchJson("app_settings?select=value,updated_at&key=eq.global_announcement&limit=1", sessionToken);
            if (annRaw != null) {
                JSONArray arr = new JSONArray(annRaw);
                if (arr.length() > 0) {
                    JSONObject row = arr.getJSONObject(0);
                    String upd = row.optString("updated_at", "");
                    String prevAnn = prefs.getString("last_ann_ts", "");
                    if (!upd.isEmpty() && !upd.equals(prevAnn)) {
                        prefs.edit().putString("last_ann_ts", upd).apply();
                        if (!prevAnn.isEmpty()) {
                            String valStr = row.optString("value", "");
                            String msgText = valStr;
                            try {
                                JSONObject parsed = new JSONObject(valStr);
                                if (!parsed.optBoolean("active", true)) msgText = "";
                                else msgText = parsed.optString("message", parsed.optString("text", ""));
                            } catch (Exception ignored) {
                            }
                            if (msgText != null && !msgText.trim().isEmpty()) {
                                showLocalNotification(ctx, 2001, "📢 Pengumuman Baru — AniTrack", msgText.trim());
                            }
                        }
                    }
                }
            }

            if ("student".equals(role)) {
                String userSubconc = prefs.getString("user_subconc", "");
                // 2A. Khusus Siswa: Cek perubahan Project Update & Catatan Revisi per tahapan (dukung by_task & legacy)
                String ckKey = URLEncoder.encode("proj_checklist_row::" + userId, "UTF-8");
                String ckRaw = fetchJson("app_settings?select=value,updated_at&key=eq." + ckKey + "&limit=1", sessionToken);
                if (ckRaw != null) {
                    JSONArray arr = new JSONArray(ckRaw);
                    if (arr.length() > 0) {
                        JSONObject row = arr.getJSONObject(0);
                        String upd = row.optString("updated_at", "");
                        String prevCk = prefs.getString("last_ck_ts", "");
                        if (!upd.isEmpty() && !upd.equals(prevCk)) {
                            prefs.edit().putString("last_ck_ts", upd).apply();
                            if (!prevCk.isEmpty()) {
                                String title = "📊 Project Update Diperbarui";
                                String body = "Status tahapan produksi kamu baru saja diperbarui oleh Guru PJ.";
                                try {
                                    JSONObject val = new JSONObject(row.optString("value", "{}"));
                                    JSONObject targetEntry = val;
                                    JSONObject byTask = val.optJSONObject("by_task");
                                    if (byTask != null && byTask.length() > 0) {
                                        String newestEntryTs = "";
                                        Iterator<String> tKeys = byTask.keys();
                                        while (tKeys.hasNext()) {
                                            String tk = tKeys.next();
                                            JSONObject ent = byTask.optJSONObject(tk);
                                            if (ent == null) continue;
                                            String entTs = ent.optString("updated_at", "");
                                            if (newestEntryTs.isEmpty() || entTs.compareTo(newestEntryTs) >= 0) {
                                                newestEntryTs = entTs;
                                                targetEntry = ent;
                                            }
                                        }
                                    }
                                    JSONObject items = targetEntry.optJSONObject("items");
                                    JSONObject itemNotes = targetEntry.optJSONObject("item_notes");
                                    String revStage = "";
                                    String revDetail = "";
                                    if (items != null) {
                                        Iterator<String> keys = items.keys();
                                        while (keys.hasNext()) {
                                            String k = keys.next();
                                            if ("revisi".equalsIgnoreCase(items.optString(k, ""))) {
                                                revStage = k;
                                                if (itemNotes != null && itemNotes.has(k)) {
                                                    revDetail = itemNotes.optString(k, "").trim();
                                                }
                                                break;
                                            }
                                        }
                                    }
                                    if (!revStage.isEmpty()) {
                                        title = "🔴 Revisi Project Update: " + revStage;
                                        body = !revDetail.isEmpty() ? revDetail : ("Tahapan " + revStage + " memerlukan revisi. Cek detail di AniTrack.");
                                    } else if (!targetEntry.optString("notes", "").trim().isEmpty()) {
                                        body = targetEntry.optString("notes", "").trim();
                                    }
                                } catch (Exception ignored) {
                                }
                                showLocalNotification(ctx, 2002, title, body);
                            }
                        }
                    }
                }

                // 2B. Khusus Siswa: Cek perubahan status / feedback Project Tracker
                String subRaw = fetchJson("project_submissions?select=id,status,mentor_feedback,updated_at&student_id=eq." + URLEncoder.encode(userId, "UTF-8") + "&order=updated_at.desc&limit=1", sessionToken);
                if (subRaw != null) {
                    JSONArray arr = new JSONArray(subRaw);
                    if (arr.length() > 0) {
                        JSONObject row = arr.getJSONObject(0);
                        String upd = row.optString("updated_at", "");
                        String prevSub = prefs.getString("last_stu_sub_ts", "");
                        if (!upd.isEmpty() && !upd.equals(prevSub)) {
                            prefs.edit().putString("last_stu_sub_ts", upd).apply();
                            if (!prevSub.isEmpty()) {
                                String st = row.optString("status", "");
                                String fb = row.optString("mentor_feedback", "").trim();
                                if ("revisi".equals(st)) {
                                    showLocalNotification(ctx, 2003, "🔴 Tugas Project Perlu Revisi", !fb.isEmpty() ? fb : "Guru pembimbing memberikan catatan revisi baru.");
                                } else if ("selesai".equals(st)) {
                                    showLocalNotification(ctx, 2003, "✅ Tugas Project Di-ACC!", !fb.isEmpty() ? fb : "Selamat, tugas project kamu sudah dinyatakan tuntas.");
                                }
                            }
                        }
                    }
                }

                // 2C. Khusus Siswa: Pengingat Deadline H-2, H-1, Hari-H & Terlambat (maks 1x per hari, mulai 06:00 WIB)
                try {
                    TimeZone wibTz = TimeZone.getTimeZone("Asia/Jakarta");
                    Calendar calNow = Calendar.getInstance(wibTz);
                    int hourWib = calNow.get(Calendar.HOUR_OF_DAY);
                    SimpleDateFormat ymdFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                    ymdFmt.setTimeZone(wibTz);
                    String todayYmd = ymdFmt.format(calNow.getTime());
                    String lastDlYmd = prefs.getString("last_deadline_notif_ymd", "");

                    if (hourWib >= 6 && !todayYmd.equals(lastDlYmd)) {
                        String tasksRaw = fetchJson("project_tasks?select=id,title,sub_concentration,due_date&order=due_date.asc", sessionToken);
                        String allSubsRaw = fetchJson("project_submissions?select=project_task_id,status&student_id=eq." + URLEncoder.encode(userId, "UTF-8"), sessionToken);
                        if (tasksRaw != null) {
                            Map<String, String> subStatusMap = new HashMap<>();
                            if (allSubsRaw != null) {
                                JSONArray sArr = new JSONArray(allSubsRaw);
                                for (int i = 0; i < sArr.length(); i++) {
                                    JSONObject so = sArr.getJSONObject(i);
                                    subStatusMap.put(so.optString("project_task_id", ""), so.optString("status", "belum_mulai"));
                                }
                            }

                            SimpleDateFormat utcFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
                            utcFmt.setTimeZone(TimeZone.getTimeZone("UTC"));
                            Date todayUtc = utcFmt.parse(todayYmd);
                            long todayMs = todayUtc != null ? todayUtc.getTime() : 0L;

                            List<String> lines = new ArrayList<>();
                            int dueTodayCnt = 0;
                            int dueTomorrowCnt = 0;
                            int dueH2Cnt = 0;
                            int overdueCnt = 0;

                            JSONArray tArr = new JSONArray(tasksRaw);
                            for (int i = 0; i < tArr.length(); i++) {
                                JSONObject t = tArr.getJSONObject(i);
                                String dueStr = t.optString("due_date", "");
                                if (dueStr == null || dueStr.length() < 10) continue;
                                String taskSc = t.optString("sub_concentration", "");
                                if (!taskSc.isEmpty() && !"null".equalsIgnoreCase(taskSc) && !userSubconc.isEmpty() && !taskSc.equals(userSubconc)) {
                                    continue;
                                }
                                String tid = t.optString("id", "");
                                String st = subStatusMap.containsKey(tid) ? subStatusMap.get(tid) : "belum_mulai";
                                if ("selesai".equals(st) || "menunggu_review".equals(st)) continue;

                                Date dueDateObj = utcFmt.parse(dueStr.substring(0, 10));
                                if (dueDateObj == null || todayMs == 0L) continue;
                                long diffDays = Math.round((dueDateObj.getTime() - todayMs) / 86400000.0);
                                if (diffDays > 2) continue;

                                String tTitle = t.optString("title", "Tugas Project");
                                String tag;
                                if (diffDays < 0) {
                                    overdueCnt++;
                                    tag = "Telat " + Math.abs(diffDays) + "h";
                                } else if (diffDays == 0) {
                                    dueTodayCnt++;
                                    tag = "HARI INI";
                                } else if (diffDays == 1) {
                                    dueTomorrowCnt++;
                                    tag = "Besok (H-1)";
                                } else {
                                    dueH2Cnt++;
                                    tag = "H-2";
                                }
                                if (lines.size() < 3) {
                                    lines.add("• " + tTitle + " (" + tag + ")");
                                }
                            }

                            int totalUrgent = overdueCnt + dueTodayCnt + dueTomorrowCnt + dueH2Cnt;
                            if (totalUrgent > 0) {
                                String dlTitle;
                                if (dueTodayCnt > 0) dlTitle = "⏰ Deadline HARI INI — AniTrack";
                                else if (overdueCnt > 0) dlTitle = "🔴 Ada Tugas Melewati Deadline!";
                                else if (dueTomorrowCnt > 0) dlTitle = "⏳ Deadline Besok (H-1) — AniTrack";
                                else dlTitle = "📅 Pengingat Deadline (H-2) — AniTrack";

                                StringBuilder bodySb = new StringBuilder();
                                for (int i = 0; i < lines.size(); i++) {
                                    if (i > 0) bodySb.append("\\n");
                                    bodySb.append(lines.get(i));
                                }
                                if (totalUrgent > lines.size()) {
                                    bodySb.append("\\n...dan ").append(totalUrgent - lines.size()).append(" tugas lainnya.");
                                }
                                showLocalNotification(ctx, 2005, dlTitle, bodySb.toString());
                                prefs.edit().putString("last_deadline_notif_ymd", todayYmd).apply();
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            } else {
                // 3. Khusus Pembimbing & Admin: Cek siswa yang baru setor tugas (menunggu_review)
                Set<String> allowedStudentIds = null;
                if (!isAdmin) {
                    allowedStudentIds = new HashSet<>();
                    String stuRaw = fetchJson("profiles?select=id&role=eq.student&mentor_id=eq." + URLEncoder.encode(userId, "UTF-8"), sessionToken);
                    if (stuRaw != null) {
                        JSONArray sArr = new JSONArray(stuRaw);
                        for (int i = 0; i < sArr.length(); i++) {
                            allowedStudentIds.add(sArr.getJSONObject(i).optString("id", ""));
                        }
                    }
                }
                String revRaw = fetchJson("project_submissions?select=id,student_id,updated_at&status=eq.menunggu_review&order=updated_at.desc&limit=25", sessionToken);
                if (revRaw != null) {
                    JSONArray arr = new JSONArray(revRaw);
                    int pendingCnt = 0;
                    String newestUpd = "";
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject row = arr.getJSONObject(i);
                        String sid = row.optString("student_id", "");
                        if (allowedStudentIds != null && !allowedStudentIds.contains(sid)) continue;
                        pendingCnt++;
                        if (newestUpd.isEmpty()) newestUpd = row.optString("updated_at", "");
                    }
                    String prevRev = prefs.getString("last_staff_rev_ts", "");
                    if (!newestUpd.isEmpty() && !newestUpd.equals(prevRev)) {
                        prefs.edit().putString("last_staff_rev_ts", newestUpd).apply();
                        if (!prevRev.isEmpty() && pendingCnt > 0) {
                            showLocalNotification(
                                ctx,
                                2004,
                                "📥 Setoran Tugas Baru Menunggu Review",
                                "Ada " + pendingCnt + " tugas siswa menunggu review di portal AniTrack."
                            );
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }

        return Result.success();
    }
}
`;
fs.writeFileSync(path.join(javaPkgDir, 'AniTrackNotifWorker.java'), workerJava, 'utf8');
console.log('OK: AniTrackNotifWorker.java dibuat untuk pengecekan notifikasi latar belakang');

// ==================== 4B. CREATE AniTrackFirebaseService.java (FCM PUSH INSTAN SAAT APP DITUTUP) ====================
const fcmServiceJava = `package id.sch.smkn4malang.anitrack;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

public class AniTrackFirebaseService extends FirebaseMessagingService {
    private static final String SUPABASE_URL = "https://izgcmhsobexicceqklqm.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_T9eODcUv7nRBYgN-F24aRg_w-QOzKVu";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        SharedPreferences sp = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
        sp.edit().putString("fcm_token", token).apply();
        String sessTok = sp.getString("session_token", "");
        if (!sessTok.isEmpty()) {
            registerTokenWithSupabaseAsync(token, sessTok);
        }
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        String title = "AniTrack SMKN 4 Malang";
        String body = "Ada pembaruan baru di AniTrack.";
        if (remoteMessage.getNotification() != null) {
            if (remoteMessage.getNotification().getTitle() != null && !remoteMessage.getNotification().getTitle().isEmpty()) {
                title = remoteMessage.getNotification().getTitle();
            }
            if (remoteMessage.getNotification().getBody() != null && !remoteMessage.getNotification().getBody().isEmpty()) {
                body = remoteMessage.getNotification().getBody();
            }
        }
        if (remoteMessage.getData() != null && !remoteMessage.getData().isEmpty()) {
            String dTitle = remoteMessage.getData().get("title");
            String dBody = remoteMessage.getData().get("body");
            if (dTitle != null && !dTitle.isEmpty()) title = dTitle;
            if (dBody != null && !dBody.isEmpty()) body = dBody;
        }
        int notifId = (int) (System.currentTimeMillis() & 0x7fffffff);
        AniTrackNotifWorker.showLocalNotification(getApplicationContext(), notifId, title, body);
    }

    public static void registerTokenWithSupabaseAsync(final String fcmToken, final String sessionToken) {
        if (fcmToken == null || fcmToken.trim().isEmpty() || sessionToken == null || sessionToken.trim().isEmpty()) {
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(SUPABASE_URL + "/rest/v1/rpc/anitrack_register_push_token");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setDoOutput(true);
                conn.setRequestProperty("apikey", SUPABASE_KEY);
                conn.setRequestProperty("x-anitrack-session", sessionToken.trim());
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Accept", "application/json");

                JSONObject payload = new JSONObject();
                payload.put("p_token", fcmToken.trim());
                payload.put("p_platform", "android");
                byte[] outBytes = payload.toString().getBytes("UTF-8");
                OutputStream os = conn.getOutputStream();
                os.write(outBytes);
                os.flush();
                os.close();
                conn.getResponseCode();
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    public static void unregisterTokenWithSupabaseAsync(final String fcmToken, final String sessionToken) {
        if (fcmToken == null || fcmToken.trim().isEmpty() || sessionToken == null || sessionToken.trim().isEmpty()) {
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(SUPABASE_URL + "/rest/v1/rpc/anitrack_unregister_push_token");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setDoOutput(true);
                conn.setRequestProperty("apikey", SUPABASE_KEY);
                conn.setRequestProperty("x-anitrack-session", sessionToken.trim());
                conn.setRequestProperty("Content-Type", "application/json");

                JSONObject payload = new JSONObject();
                payload.put("p_token", fcmToken.trim());
                byte[] outBytes = payload.toString().getBytes("UTF-8");
                OutputStream os = conn.getOutputStream();
                os.write(outBytes);
                os.flush();
                os.close();
                conn.getResponseCode();
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }
}
`;
fs.writeFileSync(path.join(javaPkgDir, 'AniTrackFirebaseService.java'), fcmServiceJava, 'utf8');
console.log('OK: AniTrackFirebaseService.java dibuat untuk push notifikasi instan FCM');

// ==================== 5. PATCH MainActivity.java ====================
const mainActivityPath = path.join(javaPkgDir, 'MainActivity.java');
const customMainActivity = `package id.sch.smkn4malang.anitrack;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.BridgeActivity;
import com.google.firebase.messaging.FirebaseMessaging;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String WORK_NAME = "anitrack_bg_notif_sync";
    private static final int REQ_POST_NOTIF = 4091;
    private static final String VERSION_JSON_URL = "https://github.com/Hargunt0911/anitrack/releases/latest/download/android-version.json";
    private static final String DEFAULT_APK_URL = "https://github.com/Hargunt0911/anitrack/releases/latest/download/AniTrack-Android.apk";
    private volatile boolean isDownloadingUpdate = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, true);
        applyNativeSystemBars(false);

        AniTrackNotifWorker.ensureNotificationChannel(this);
        requestNotificationPermissionIfNeeded();

        SharedPreferences prefs = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getString("user_id", "").isEmpty()) {
            scheduleBackgroundNotifWorker();
            syncFcmTokenAsync();
        }

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                settings.setAlgorithmicDarkeningAllowed(false);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                settings.setForceDark(WebSettings.FORCE_DARK_OFF);
            }
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setTheme(final boolean isDark) {
                    runOnUiThread(() -> applyNativeSystemBars(isDark));
                }

                @JavascriptInterface
                public void setSession(final String jsonStr) {
                    try {
                        JSONObject obj = new JSONObject(jsonStr);
                        String uid = obj.optString("id", "");
                        if (uid.isEmpty()) return;
                        SharedPreferences sp = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
                        String prevUid = sp.getString("user_id", "");
                        SharedPreferences.Editor ed = sp.edit();
                        if (!uid.equals(prevUid)) {
                            ed.remove("last_ann_ts");
                            ed.remove("last_ck_ts");
                            ed.remove("last_stu_sub_ts");
                            ed.remove("last_staff_rev_ts");
                            ed.remove("last_deadline_notif_ymd");
                        }
                        ed.putString("user_id", uid);
                        ed.putString("user_role", obj.optString("role", "student"));
                        ed.putString("user_subconc", obj.optString("sub_concentration", ""));
                        ed.putBoolean("is_admin", obj.optBoolean("isAdmin", false));
                        ed.putString("session_token", obj.optString("sessionToken", ""));
                        ed.apply();
                        scheduleBackgroundNotifWorker();
                        syncFcmTokenAsync();
                    } catch (Exception ignored) {
                    }
                }

                @JavascriptInterface
                public void clearSession() {
                    SharedPreferences sp = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
                    String prevFcm = sp.getString("fcm_token", "");
                    String prevSess = sp.getString("session_token", "");
                    if (!prevFcm.isEmpty() && !prevSess.isEmpty()) {
                        AniTrackFirebaseService.unregisterTokenWithSupabaseAsync(prevFcm, prevSess);
                    }
                    sp.edit().clear().apply();
                    WorkManager.getInstance(getApplicationContext()).cancelUniqueWork(WORK_NAME);
                }

                @JavascriptInterface
                public String getFcmToken() {
                    SharedPreferences sp = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
                    return sp.getString("fcm_token", "");
                }

                @JavascriptInterface
                public void showNotification(final String title, final String body) {
                    int id = (int) (System.currentTimeMillis() & 0x7fffffff);
                    AniTrackNotifWorker.showLocalNotification(getApplicationContext(), id, title, body);
                }

                @JavascriptInterface
                public void testNotification() {
                    runOnUiThread(() -> {
                        requestNotificationPermissionIfNeeded();
                        AniTrackNotifWorker.showLocalNotification(
                            getApplicationContext(),
                            9901,
                            "✅ Notifikasi AniTrack Aktif!",
                            "Kamu akan otomatis menerima notifikasi HP saat ada pengumuman, deadline H-2 s/d Hari-H, revisi Project Update, atau setoran tugas baru."
                        );
                    });
                }

                @JavascriptInterface
                public long getAppVersionCode() {
                    return getInstalledVersionCode();
                }

                @JavascriptInterface
                public String getAppVersionName() {
                    return getInstalledVersionName();
                }

                @JavascriptInterface
                public void checkAppUpdate() {
                    new Thread(() -> {
                        HttpURLConnection conn = null;
                        try {
                            long localCode = getInstalledVersionCode();
                            String localName = getInstalledVersionName();
                            conn = openUrlWithRedirects(VERSION_JSON_URL, 10000);
                            int code = conn.getResponseCode();
                            if (code < 200 || code >= 300) return;

                            BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
                            StringBuilder sb = new StringBuilder();
                            String line;
                            while ((line = br.readLine()) != null) sb.append(line);
                            br.close();

                            JSONObject remote = new JSONObject(sb.toString());
                            long remoteCode = remote.optLong("versionCode", 0L);
                            String remoteName = remote.optString("versionName", "");
                            String apkUrl = remote.optString("apkUrl", DEFAULT_APK_URL);
                            if (apkUrl == null || apkUrl.trim().isEmpty()) apkUrl = DEFAULT_APK_URL;

                            JSONObject res = new JSONObject();
                            res.put("hasUpdate", remoteCode > localCode);
                            res.put("localVersionCode", localCode);
                            res.put("localVersionName", localName);
                            res.put("remoteVersionCode", remoteCode);
                            res.put("remoteVersionName", remoteName);
                            res.put("apkUrl", apkUrl);

                            notifyJs("window.__onAniTrackUpdateCheck && window.__onAniTrackUpdateCheck(" + JSONObject.quote(res.toString()) + ");");
                        } catch (Exception ignored) {
                        } finally {
                            if (conn != null) conn.disconnect();
                        }
                    }).start();
                }

                @JavascriptInterface
                public void downloadAndInstallUpdate(final String rawUrl) {
                    if (isDownloadingUpdate) return;
                    isDownloadingUpdate = true;
                    String candidate = (rawUrl != null && !rawUrl.trim().isEmpty()) ? rawUrl.trim() : DEFAULT_APK_URL;
                    final String targetUrl = (candidate.startsWith("https://github.com/Hargunt0911/anitrack/")
                        || candidate.startsWith("https://objects.githubusercontent.com/"))
                        ? candidate
                        : DEFAULT_APK_URL;

                    new Thread(() -> {
                        HttpURLConnection conn = null;
                        InputStream in = null;
                        FileOutputStream out = null;
                        try {
                            notifyJs("window.__onAniTrackUpdateProgress && window.__onAniTrackUpdateProgress(0);");
                            conn = openUrlWithRedirects(targetUrl, 25000);
                            int code = conn.getResponseCode();
                            if (code < 200 || code >= 300) {
                                throw new Exception("HTTP " + code);
                            }

                            long total = conn.getContentLengthLong();
                            File partFile = new File(getCacheDir(), "anitrack-update.apk.part");
                            File apkFile = new File(getCacheDir(), "anitrack-update.apk");
                            if (partFile.exists()) partFile.delete();

                            in = conn.getInputStream();
                            out = new FileOutputStream(partFile);
                            byte[] buf = new byte[16384];
                            long downloaded = 0L;
                            int lastPct = 0;
                            long lastNotifyMs = 0L;
                            int read;
                            while ((read = in.read(buf)) != -1) {
                                out.write(buf, 0, read);
                                downloaded += read;
                                long nowMs = System.currentTimeMillis();
                                if (total > 0) {
                                    int pct = (int) Math.min(99L, (downloaded * 100L) / total);
                                    if (pct >= lastPct + 3 || nowMs - lastNotifyMs >= 300L) {
                                        lastPct = pct;
                                        lastNotifyMs = nowMs;
                                        notifyJs("window.__onAniTrackUpdateProgress && window.__onAniTrackUpdateProgress(" + pct + ");");
                                    }
                                } else if (nowMs - lastNotifyMs >= 450L) {
                                    lastPct = Math.min(95, lastPct + 5);
                                    lastNotifyMs = nowMs;
                                    notifyJs("window.__onAniTrackUpdateProgress && window.__onAniTrackUpdateProgress(" + lastPct + ");");
                                }
                            }
                            out.flush();
                            out.close();
                            out = null;
                            in.close();
                            in = null;

                            if (apkFile.exists()) apkFile.delete();
                            if (!partFile.renameTo(apkFile)) {
                                throw new Exception("Rename failed");
                            }

                            notifyJs("window.__onAniTrackUpdateProgress && window.__onAniTrackUpdateProgress(100);");
                            isDownloadingUpdate = false;
                            launchApkInstaller(apkFile, targetUrl);
                        } catch (Exception e) {
                            isDownloadingUpdate = false;
                            notifyJs("window.__onAniTrackUpdateProgress && window.__onAniTrackUpdateProgress(-1);");
                            openUrlInBrowser(targetUrl);
                        } finally {
                            try { if (out != null) out.close(); } catch (Exception ignored) {}
                            try { if (in != null) in.close(); } catch (Exception ignored) {}
                            if (conn != null) conn.disconnect();
                        }
                    }).start();
                }
            }, "AniTrackNative");
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null && wv.canGoBack()) {
                    wv.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
    }

    private long getInstalledVersionCode() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return pi.getLongVersionCode();
            }
            return pi.versionCode;
        } catch (Exception e) {
            return 1L;
        }
    }

    private String getInstalledVersionName() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName != null ? pi.versionName : "1.0.0";
        } catch (Exception e) {
            return "1.0.0";
        }
    }

    private HttpURLConnection openUrlWithRedirects(String urlStr, int timeoutMs) throws Exception {
        String current = urlStr;
        for (int i = 0; i < 6; i++) {
            URL u = new URL(current);
            HttpURLConnection conn = (HttpURLConnection) u.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(timeoutMs);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestProperty("User-Agent", "AniTrack-Android");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) break;
                current = new URL(u, loc).toString();
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }

    private void notifyJs(final String script) {
        runOnUiThread(() -> {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                wv.evaluateJavascript(script, null);
            }
        });
    }

    private void openUrlInBrowser(final String url) {
        runOnUiThread(() -> {
            try {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(browserIntent);
            } catch (Exception ignored) {
            }
        });
    }

    private void launchApkInstaller(final File apkFile, final String fallbackUrl) {
        runOnUiThread(() -> {
            try {
                Uri apkUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception e) {
                openUrlInBrowser(fallbackUrl);
            }
        });
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_POST_NOTIF);
            }
        }
    }

    private void syncFcmTokenAsync() {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (!task.isSuccessful()) return;
                String token = task.getResult();
                if (token == null || token.trim().isEmpty()) return;
                SharedPreferences sp = getSharedPreferences(AniTrackNotifWorker.PREFS_NAME, Context.MODE_PRIVATE);
                sp.edit().putString("fcm_token", token.trim()).apply();
                String sessTok = sp.getString("session_token", "");
                if (!sessTok.isEmpty()) {
                    AniTrackFirebaseService.registerTokenWithSupabaseAsync(token.trim(), sessTok);
                }
                notifyJs("window.__onAniTrackFcmToken && window.__onAniTrackFcmToken(" + JSONObject.quote(token.trim()) + ");");
            });
        } catch (Exception ignored) {
        }
    }

    private void scheduleBackgroundNotifWorker() {
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(AniTrackNotifWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build();
        WorkManager.getInstance(getApplicationContext()).enqueueUniquePeriodicWork(
            WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            req
        );
    }

    private void applyNativeSystemBars(boolean isDark) {
        Window window = getWindow();
        int barColor = isDark ? Color.parseColor("#111827") : Color.parseColor("#FFFFFF");
        window.setStatusBarColor(barColor);
        window.setNavigationBarColor(barColor);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }
}
`;
fs.writeFileSync(mainActivityPath, customMainActivity, 'utf8');
console.log('OK: MainActivity.java patched (persistent session + native notifications + WorkManager + Back)');
