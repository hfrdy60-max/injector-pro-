// گزارش کار: تصویر PNG (برای واتساپ) و متن
import { customer, vehicle } from './store.js';
export const TN = { 0: 'تست کامل', 1: 'تست جاروب', 2: 'تست نشتی', 3: 'شستشوی خودکار', 4: 'تست دستی', 5: 'دلخواه ۱', 6: 'اولترا', 7: 'تست تکی', 8: 'تست زنده', 9: 'دلخواه ۲', 10: 'اولترا مکس', 99: 'اندازه‌گیری مقاومت' };
const RS = ['سالم', 'خراب', 'قطع', 'اتصال کوتاه'];
export const fmtDate = (ts) => { try { return new Date(ts).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return new Date(ts).toLocaleString(); } };
export const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function flowRows(j) {
 const rows = []; const c = j.cyl || 4;
 for (let i = 0; i < c; i++) {
  const a = j.flows && j.flows[1] ? j.flows[1][i] : null, b = j.flows && j.flows[2] ? j.flows[2][i] : null, d = j.flows && j.flows[3] ? j.flows[3][i] : null;
  if (a == null && b == null && d == null) continue;
  const last = d ?? b; const chg = (a && last) ? (((last - a) / a) * 100).toFixed(1) + '٪' : '-';
  rows.push({ i: i + 1, a, b, d, chg });
 }
 return rows;
}
export function reportText(j) {
 const c = customer(j.customerId), v = vehicle(j.vehicleId);
 let t = `گزارش ${j.testName || TN[j.test] || ''} — INJECTOR PRO\n`;
 if (c) t += `مشتری: ${c.name}${c.phone ? ' (' + c.phone + ')' : ''}\n`;
 if (v) t += `خودرو: ${v.model || ''} ${v.plate || ''}\n`;
 t += `تاریخ: ${fmtDate(j.ts)}\nمدت: ${fmtDur(j.dur || 0)}   نتیجه: ${j.ok ? 'کامل شد' : 'متوقف شد'}\n`;
 (j.res || []).forEach((r, k) => { t += `\nمقاومت (${k + 1}):\n`; for (let i = 0; i < (j.cyl || 4); i++) if ((r.mask >> i) & 1) t += `  انژکتور ${i + 1}: ${[2, 3].includes(r.s[i]) ? RS[r.s[i]] : (r.r[i] / 10).toFixed(1) + ' Ω'} — ${RS[r.s[i]]}\n`; });
 const fr = flowRows(j); if (fr.length) { t += '\nدبی (cc):\n'; fr.forEach((r) => { t += `  انژکتور ${r.i}: ${r.a ?? '-'} / ${r.b ?? '-'} / ${r.d ?? '-'}   تغییر ${r.chg}\n`; }); }
 if (j.notes) t += `\nیادداشت: ${j.notes}\n`;
 return t;
}
// تصویر گزارش (Canvas)
export function reportPng(j) {
 const W = 1080, pad = 56, rows = []; const c = customer(j.customerId), v = vehicle(j.vehicleId);
 const L = (label, val) => rows.push({ t: 'kv', label, val });
 L('نوع کار', j.testName || TN[j.test]); if (c) L('مشتری', c.name + (c.phone ? ' — ' + c.phone : '')); if (v) L('خودرو', `${v.model || ''} ${v.plate || ''}`.trim()); L('تاریخ', fmtDate(j.ts)); L('مدت', fmtDur(j.dur || 0)); L('نتیجه', j.ok ? 'کامل شد' : 'متوقف شد');
 (j.res || []).forEach((r, k) => { rows.push({ t: 'h', val: `اندازه‌گیری مقاومت (${k + 1})` }); for (let i = 0; i < (j.cyl || 4); i++) if ((r.mask >> i) & 1) rows.push({ t: 'inj', n: i + 1, val: [2, 3].includes(r.s[i]) ? '—' : (r.r[i] / 10).toFixed(1) + ' Ω', st: r.s[i] }); });
 const fr = flowRows(j); if (fr.length) { rows.push({ t: 'h', val: 'دبی انژکتورها (cc)' }); rows.push({ t: 'th' }); fr.forEach((r) => rows.push({ t: 'fl', r })); }
 if (j.notes) { rows.push({ t: 'h', val: 'یادداشت' }); rows.push({ t: 'note', val: j.notes }); }
 let H = 330; rows.forEach((r) => { H += r.t === 'h' ? 80 : r.t === 'note' ? 70 : 64; }); H += 120;
 const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.direction = 'rtl'; x.textBaseline = 'middle';
 const F = (s, w = '') => `${w} ${s}px "Vazirmatn","Noto Sans Arabic","Noto Naskh Arabic",Roboto,Tahoma,sans-serif`;
 const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0a0f1d'); g.addColorStop(1, '#14213f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
 const hg = x.createLinearGradient(0, 0, W, 0); hg.addColorStop(0, '#22d3ee'); hg.addColorStop(1, '#8b5cf6'); x.fillStyle = hg; x.fillRect(0, 0, W, 190);
 x.fillStyle = '#fff'; x.textAlign = 'right'; x.font = F(54, '800'); x.fillText('INJECTOR PRO', W - pad, 80); x.font = F(30); x.fillText('گزارش شستشو و تست انژکتور', W - pad, 135);
 let y = 250; x.textAlign = 'right';
 rows.forEach((r) => {
  if (r.t === 'h') { y += 20; x.fillStyle = '#22d3ee'; x.font = F(32, '700'); x.fillText(r.val, W - pad, y + 20); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(pad, y + 52, W - pad * 2, 2); y += 60; return; }
  x.font = F(30); const rowY = y + 24;
  if (r.t === 'kv') { x.fillStyle = '#93a0bd'; x.fillText(r.label, W - pad, rowY); x.fillStyle = '#eef2ff'; x.textAlign = 'left'; x.fillText(r.val, pad, rowY); x.textAlign = 'right'; }
  if (r.t === 'inj') { x.fillStyle = '#eef2ff'; x.fillText('انژکتور ' + r.n, W - pad, rowY); x.fillStyle = r.st === 0 ? '#34d399' : '#fb7185'; x.textAlign = 'left'; x.fillText(`${r.val}   ${RS[r.st]}`, pad, rowY); x.textAlign = 'right'; }
  if (r.t === 'th') { x.fillStyle = '#93a0bd'; x.font = F(26); x.fillText('انژکتور', W - pad, rowY); x.textAlign = 'center'; ['۱', '۲', '۳', 'تغییر'].forEach((s, k) => x.fillText(s, W - 300 - k * 150, rowY)); x.textAlign = 'right'; }
  if (r.t === 'fl') { x.fillStyle = '#eef2ff'; x.fillText(String(r.r.i), W - pad, rowY); x.textAlign = 'center'; [r.r.a, r.r.b, r.r.d, r.r.chg].forEach((s, k) => { x.fillStyle = k === 3 ? '#34d399' : '#eef2ff'; x.fillText(s == null ? '-' : String(s), W - 300 - k * 150, rowY); }); x.textAlign = 'right'; }
  if (r.t === 'note') { x.fillStyle = '#eef2ff'; x.font = F(28); x.fillText(r.val.slice(0, 60), W - pad, rowY); }
  y += r.t === 'note' ? 70 : 64;
 });
 x.fillStyle = '#93a0bd'; x.font = F(24); x.textAlign = 'center'; x.fillText('تهیه‌شده با INJECTOR PRO', W / 2, H - 50);
 return cv.toDataURL('image/png');
}
