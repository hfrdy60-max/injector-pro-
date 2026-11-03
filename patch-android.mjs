// بعد از «cap add android» اجرا می‌شود: مجوزها، آیکون، اسپلش، جهت صفحه و هدف SDK
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
const root = 'android/app/src/main';
const res = `${root}/res`;
const rd = (f) => fs.readFileSync(f, 'utf8');
const wr = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
// ---------- AndroidManifest ----------
let mf = rd(`${root}/AndroidManifest.xml`);
const perms = [
  '<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />',
  '<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
  '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />',
  '<uses-permission android:name="android.permission.VIBRATE" />',
  '<uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />',
];
const add = perms.filter((p) => !mf.includes(p.match(/android:name="([^"]+)"/)[1])).join('\n    ');
if (add) mf = mf.replace('<application', `${add}\n\n    <application`);
if (fs.existsSync('node_modules/@capawesome-team/capacitor-android-foreground-service') && !mf.includes('AndroidForegroundService')) {
  mf = mf.replace('</application>', `    <service android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService" android:foregroundServiceType="connectedDevice" android:exported="false" />\n        <receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" android:exported="false" />\n    </application>`);
}
if (!mf.includes('screenOrientation')) mf = mf.replace(/(<activity\s)/, '$1android:screenOrientation="portrait" ');
wr(`${root}/AndroidManifest.xml`, mf);
// ---------- هدف SDK (سازگاری با سرویس پس‌زمینه) ----------
const vg = 'android/variables.gradle';
if (fs.existsSync(vg)) wr(vg, rd(vg).replace(/targetSdkVersion\s*=\s*\d+/, 'targetSdkVersion = 33'));
// ---------- آیکون‌ها ----------
const full = (round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>${round ? '<circle cx="256" cy="256" r="256" fill="#0a0f1d"/><circle cx="256" cy="256" r="226" fill="url(#g)"/>' : '<rect width="512" height="512" rx="112" fill="#0a0f1d"/><rect x="36" y="36" width="440" height="440" rx="96" fill="url(#g)"/>'}<path d="M256 96s112 124 112 208a112 112 0 0 1-224 0c0-84 112-208 112-208z" fill="#fff"/><path d="M204 300a54 54 0 0 0 52 54" stroke="#22d3ee" stroke-width="18" fill="none" stroke-linecap="round" opacity=".9"/></svg>`;
const fgSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><circle cx="216" cy="216" r="120" fill="url(#g)"/><path d="M216 146s56 62 56 104a56 56 0 0 1-112 0c0-42 56-104 56-104z" fill="#fff"/></svg>';
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  const dir = `${res}/mipmap-${d}`; fs.mkdirSync(dir, { recursive: true });
  await sharp(Buffer.from(full(false))).resize(Math.round(48 * k)).png().toFile(`${dir}/ic_launcher.png`);
  await sharp(Buffer.from(full(true))).resize(Math.round(48 * k)).png().toFile(`${dir}/ic_launcher_round.png`);
  await sharp(Buffer.from(fgSvg)).resize(Math.round(108 * k)).png().toFile(`${dir}/ic_launcher_foreground.png`);
}
wr(`${res}/values/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A0F1D</color>\n</resources>\n');
// آیکون اعلان (سفید تک‌رنگ)
wr(`${res}/drawable/ic_stat.xml`, '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#FFFFFFFF" android:pathData="M12,3s6,6.5 6,11a6,6 0 0,1 -12,0c0,-4.5 6,-11 6,-11z"/></vector>\n');
// ---------- صفحه‌ی شروع ----------
const splash = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f1d"/><stop offset="1" stop-color="#14213f"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#b)"/><rect x="390" y="780" width="300" height="300" rx="80" fill="url(#g)"/><path d="M540 850s80 88 80 148a80 80 0 0 1-160 0c0-60 80-148 80-148z" fill="#fff"/></svg>`;
const splashBuf = await sharp(Buffer.from(splash)).png().toBuffer();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(res)) if (path.basename(f) === 'splash.png') fs.writeFileSync(f, splashBuf);
console.log('اندروید آماده شد');
