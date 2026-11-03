// لایه‌ی بومی اندروید (بلوتوث، اعلان، سرویس پس‌زمینه، اشتراک‌گذاری). در مرورگر همه‌چیز بی‌خطر خنثی می‌شود.
import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ForegroundService } from '@capawesome-team/capacitor-android-foreground-service';
export const isNative = Capacitor.isNativePlatform();
const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', RXU = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', TXU = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
const enc = new TextEncoder(), dec = new TextDecoder();
const safe = async (fn) => { try { return await fn(); } catch (e) { console.warn('native:', e && e.message); return null; } };
export async function bleOpen(onText, onDisc) {
 await BleClient.initialize({ androidNeverForLocation: true });
 const d = await BleClient.requestDevice({ services: [NUS] });
 await BleClient.connect(d.deviceId, () => onDisc());
 if (isNative) await safe(() => BleClient.createBond(d.deviceId));   // جفت‌سازی با رمز ۶ رقمی نمایش‌داده‌شده روی OLED دستگاه
 await BleClient.startNotifications(d.deviceId, NUS, TXU, (v) => onText(dec.decode(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))));
 return {
  async write(s) { const b = enc.encode(s); for (let i = 0; i < b.length; i += 20) { const c = b.slice(i, i + 20); await BleClient.write(d.deviceId, NUS, RXU, new DataView(c.buffer, c.byteOffset, c.byteLength)); } },
  close() { return BleClient.disconnect(d.deviceId); },
 };
}
// ---- حالت ظاهری / ناوبری
export async function setupChrome(dark = true) { if (!isNative) return; await safe(() => StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })); await safe(() => StatusBar.setBackgroundColor({ color: dark ? '#0a0f1d' : '#eef2fb' })); }
export function onBack(fn) { if (isNative) App.addListener('backButton', fn); }
export function exitApp() { if (isNative) safe(() => App.exitApp()); }
export function onState(fn) { if (isNative) App.addListener('appStateChange', (s) => fn(s.isActive)); else document.addEventListener('visibilitychange', () => fn(!document.hidden)); }
export const tap = (strong = false) => { if (isNative) safe(() => Haptics.impact({ style: strong ? ImpactStyle.Medium : ImpactStyle.Light })); else if (navigator.vibrate) navigator.vibrate(strong ? 25 : 10); };
// ---- پس‌زمینه و اعلان
let wl = null;
export async function keepAwake(on) { try { if (on) { if (!wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } } else if (wl) { await wl.release(); wl = null; } } catch (e) { /* */ } }
export async function startService(body) {
 if (!isNative) return;
 await safe(() => LocalNotifications.requestPermissions());
 await safe(() => ForegroundService.startForegroundService({ id: 1001, title: 'INJECTOR PRO', body, smallIcon: 'ic_stat' }));
}
export async function updateService(body) { if (isNative) await safe(() => ForegroundService.updateForegroundService({ id: 1001, title: 'INJECTOR PRO', body, smallIcon: 'ic_stat' })); }
export async function stopService() { if (isNative) await safe(() => ForegroundService.stopForegroundService()); }
export async function notify(id, title, body, afterSec = 0) {
 if (!isNative) { if (window.Notification && Notification.permission === 'granted' && afterSec === 0) new Notification(title, { body }); return; }
 await safe(() => LocalNotifications.schedule({ notifications: [{ id, title, body, schedule: afterSec > 0 ? { at: new Date(Date.now() + afterSec * 1000), allowWhileIdle: true } : undefined, smallIcon: 'ic_stat' }] }));
}
export async function cancelNotify(id) { if (isNative) await safe(() => LocalNotifications.cancel({ notifications: [{ id }] })); }
// ---- فایل و اشتراک‌گذاری
export async function shareFile(name, base64, mime, title) {
 if (isNative) {
  const w = await safe(() => Filesystem.writeFile({ path: name, data: base64, directory: Directory.Cache }));
  if (w) { await safe(() => Share.share({ title, files: [w.uri], dialogTitle: title })); return true; }
 }
 const blob = await (await fetch(`data:${mime};base64,${base64}`)).blob();
 const f = new File([blob], name, { type: mime });
 if (navigator.canShare && navigator.canShare({ files: [f] })) { await safe(() => navigator.share({ files: [f], title })); return true; }
 const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return true;
}
export async function shareText(title, text) {
 if (isNative) { await safe(() => Share.share({ title, text, dialogTitle: title })); return; }
 if (navigator.share) { await safe(() => navigator.share({ title, text })); return; }
 await safe(() => navigator.clipboard.writeText(text));
}
