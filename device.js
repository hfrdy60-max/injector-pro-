// INJECTOR PRO firmware 4.1 BLE protocol v2.
import { bleOpen } from './native.js';
import { SimDevice } from './sim.js';
export const S = {
 conn: false, demo: false, compat: false, level: 0, pinSet: false, opSet: false, ver: '', proto: 0,
 st: null, t: null, cs: null, lk: null, qc: null, res: null, enMask: null, cfg: null, cset: null,
 pts: [], tbl: [], steps: [], stepsCur: 0, grid: null, um: null, stepPage: 0, runTotal: 0, lastScr: -1, tab: 'stat', csAt: 0,
};
let tr = null, rbuf = '', pend = null, chain = Promise.resolve(), hb = null;
const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const emit = (k, d) => subs.forEach((f) => { try { f(k, d); } catch (e) { console.error(e); } });
const dec = (s) => s;
export async function connect(demo = false) {
 try {
  S.demo = demo; S.enMask = null; S.res = null; S.um = null; S.lastScr = -1; S.runTotal = 0;
  tr = demo ? await SimDevice.open(onText, onDisc) : await bleOpen(onText, onDisc);
  S.conn = true; S.level = 0; S.compat = false; emit('conn');
  const h = await req('HELLO', 'HI'); hello(h[0]);
  if (S.proto !== 2 || !/^4\.1(?:[-.]|$)/.test(S.ver)) {
   const found = S.ver || 'نامشخص';
   const old = tr; tr = null;
   try { if (old) await old.close(); } catch (e) { /* */ }
   S.conn = false; S.level = 0; S.compat = false;
   emit('conn');
   emit('toast', `این نسخه از اپ برای فریمور ۴.۱ و پروتکل ۲ است؛ نسخه‌ی دستگاه شناسایی‌شده: ${found} (پروتکل ${S.proto}).`);
   return;
  }
  S.compat = true;
  if (S.level >= 1) await afterLogin();
  emit('conn');
 } catch (e) {
  S.conn = false; S.compat = false; emit('conn');
  emit('toast', 'اتصال ناموفق: ' + (e && e.message ? e.message : e));
 }
}
function hello(l) { const p = (l || '').split(','); S.ver = p[1] || ''; S.cyl = +p[2] || 4; S.pinSet = p[3] === '1'; S.level = +p[4] || 0; S.opSet = p[5] === '1'; S.proto = +p[6] || 1; }
export function disconnect() { try { tr && tr.close(); } catch (e) { /* */ } onDisc(); }
function onDisc() { clearInterval(hb); S.conn = false; S.compat = false; S.level = 0; S.t = null; S.cs = null; S.st = null; S.res = null; S.enMask = null; S.um = null; S.lastScr = -1; S.runTotal = 0; tr = null; emit('conn'); emit('toast', 'ارتباط با دستگاه قطع شد'); }
function onText(t) { rbuf += t; let i; while ((i = rbuf.indexOf('\n')) >= 0) { const l = rbuf.slice(0, i).trim(); rbuf = rbuf.slice(i + 1); if (l) line(l); } }
function line(l) {
 const p = l.split(','), tag = p[0], v = p.slice(1).map(Number);
 const EV = ['T', 'ST', 'CS', 'LK', 'QC', 'CALSAVED', 'GRIDSAVED', 'LKRES', 'QCRES', 'RESEN', 'RES', 'UM_START', 'UM', 'PUMPINFO', 'UM_END', 'UM_PUMPOFF'];
 if (EV.includes(tag)) { event(tag, v); return; }
 if (pend) { pend.lines.push(l); if (pend.end(l)) { const x = pend; pend = null; clearTimeout(x.to); x.res(x.lines); } }
}
function event(tag, v) {
 switch (tag) {
  case 'T': {
   const n = { scr: v[0], test: v[1], ph: v[2], rpm: v[3], pulse: v[4], rem: v[5], mask: v[6], pump: v[7] / 10, ofs: v[8], temp: v[9] / 10, V: v[10] / 10 };
   const prev = S.lastScr;
   if (n.scr !== prev) { if (n.scr === 5) S.runTotal = 0; S.lastScr = n.scr; }
    if ((n.scr === 5 || n.scr === 8) && n.rem > S.runTotal) S.runTotal = n.rem;
   S.t = n; emit('t', { prev }); break;
  }
  case 'ST': S.st = { V: v[0] / 10, T: v[1] / 10, pct: v[2] / 10, Q: v[3] / 10, al: v[4], fl: v[5], scr: v[6] };
   S.pinSet = !!(v[5] & 64);
   if (S.level >= 2 && !(v[5] & 128)) { S.level = S.level > 1 && (v[5] & 16) ? 1 : 0; emit('conn'); emit('toast', 'نشست تکنسین منقضی شد'); }
   else if (S.level >= 1 && !(v[5] & 16)) { S.level = 0; emit('conn'); emit('toast', 'ورود منقضی شد؛ دوباره رمز بزنید'); }
   emit('st'); break;
  case 'CS': S.cs = { mode: v[0], idx: v[1], n: v[2], rpm: v[3], pulse: v[4], Q: v[5] / 10, pct: v[6] / 10, stab: v[7], warn: v[8], dir: v[9], paused: v[10], gn: v[11], done: v[12] }; S.csAt = Date.now(); emit('cs'); break;
  case 'LK': S.lk = { st: v[0], rem: v[1], p1: v[2], p2: v[3], pass: v[4] }; emit('lk'); break;
  case 'QC': S.qc = { st: v[0], reading: v[1], target: v[2], diff: v[3], bad: v[4] }; emit('qc'); break;
  case 'CALSAVED': emit('toast', `نقطه ثبت شد: مرحله ${v[0] + 1} ← توان ${v[2] / 10}٪`); loadSteps().then(() => emit('data')); break;
  case 'GRIDSAVED': emit('toast', 'ضریب خانه ذخیره شد: ' + (v[2] / 1000).toFixed(3)); loadGrid().then(() => emit('data')); break;
  case 'LKRES': emit('toast', `افت فشار ${(v[2] / 100).toFixed(2)} bar — ${v[4] ? 'قبول' : 'رد'}`); emit('lkres', v); break;
  case 'QCRES': emit('toast', `اختلاف ${(v[2] / 100).toFixed(2)} bar — ${v[4] ? 'نیاز به کالیبراسیون مجدد' : 'قبول'}`); break;
  case 'RESEN': S.enMask = v[0]; emit('resen', v[0]); break;
  case 'RES': S.res = { phase: v[0], mask: v[1], r: v.slice(2, 6), s: v.slice(6, 10) }; if (S.um) S.um.res[v[0]] = S.res; emit('res', S.res); break;
  case 'UM_START': S.um = { cyl: v[0], flowRpm: v[1], flowPulse: v[2], duration: v[3], res: {}, flow: { 1: {}, 2: {}, 3: {} }, info: {}, ph: 0, dur: 0, mask: (1 << (v[0] || 4)) - 1, end: null }; emit('um'); break;
  case 'UM': if (!S.um) S.um = { cyl: S.cyl || 4, res: {}, flow: { 1: {}, 2: {}, 3: {} }, info: {}, end: null }; S.um.ph = v[0]; S.um.dur = v[1]; S.um.mask = v[2]; S.runTotal = 0; emit('um'); break;
  case 'PUMPINFO': if (S.um) S.um.info[v[0]] = { pump: v[1] / 10, temp: v[2] / 10, V: v[3] / 10, ofs: v[4] }; break;
  case 'UM_END': if (S.um) S.um.end = !!v[0]; emit('um'); emit('umend', !!v[0]); break;
  case 'UM_PUMPOFF': emit('toast', 'پمپ برای ایمنی خاموش شد'); break;
  default: break;
 }
}
async function raw(s) { if (!tr) return; await tr.write(s + '\n'); }
export { raw };
export function req(c, endP) {
 const end = endP ? ((l) => l.startsWith(endP)) : ((l) => l.startsWith('OK') || l.startsWith('ERR'));
 const job = () => new Promise(async (res, rej) => {
  pend = { lines: [], end, res, to: setTimeout(() => { pend = null; rej(new Error('پاسخی از دستگاه نیامد')); }, 6000) };
  try { await raw(c); } catch (e) { clearTimeout(pend.to); pend = null; rej(e); }
 });
 const p = chain.then(job, job); chain = p.catch(() => {}); return p;
}
const REC = { 1: 'هنوز تثبیت نشده', 2: 'ولتاژ یا دما از محدوده‌ی ثبت خارج است', 3: 'دما ناپایدار است', 4: 'سنسور دما قطع/نامعتبر است', 5: 'ولتاژ نامعتبر', 6: 'دمای بالا؛ پمپ قطع شده', 7: 'آخرین حرکت رو به پایین بود', 8: 'بن‌بست؛ پمپ قطع شده', 9: 'جدول نقاط پر است', 10: 'پمپ ایمن شده؛ «تکرار مرحله» را بزنید', 11: 'درصد پمپ صفر است', 12: 'ابتدا جدول اصلی را کالیبره کنید', 13: 'کالیبراسیون فعال نیست' };
export function errText(l) {
 const p = l.split(',');
 if (p[1] === 'REC') return REC[p[2]] || 'ثبت نشد';
 const m = { DISABLED: 'این فرمان در فریمور ۴.۱ غیرفعال است', TXDROP: 'بخشی از داده‌های بلوتوث ارسال نشد؛ اتصال را بررسی کنید', SENSOR: 'حسگر مربوط به این عملیات در این نسخه فعال نیست', UNSTABLE: 'مقدار حسگر هنوز پایدار نشده است', NVS: 'ذخیره‌سازی در حافظه دستگاه ناموفق بود', AUTH: 'ابتدا رمز را وارد کنید', PERM: 'این کار مخصوص تکنسین است', PIN: 'رمز اشتباه است', LOCK: 'قفل موقت؛ ' + (p[2] || '') + ' ثانیه صبر کنید', BUSY: 'دستگاه مشغول است (روی دستگاه به صفحه‌ی اصلی برگردید)', RANGE: 'مقدار مجاز نیست', FULL: 'ظرفیت پر است', NA: 'اکنون ممکن نیست', NOTRUN: 'این کار الان ممکن نیست', FMT: 'طول رمز مجاز نیست (تکنسین ≥ ۶ رقم، اپراتور ۴ تا ۶)', HOT: 'دمای دستگاه بالاست؛ تا خنک‌شدن ممکن نیست', NOCAL: 'کالیبره نیست', CMD: 'دستور نامعتبر', ARG: 'مقدار نامعتبر', SCREEN: 'در این صفحه‌ی دستگاه ممکن نیست', PAUSED: 'پمپ ایمن شده؛ «تکرار مرحله» را بزنید', LOCAL: 'رمز تکنسین فقط روی دستگاه تعیین می‌شود', NOPIN: 'رمز تکنسین هنوز تعیین نشده', LONG: 'فرمان طولانی', QFULL: 'دستگاه مشغول است؛ دوباره تلاش کنید', KEY: 'تنظیم نامعتبر', TEST: 'تست پشتیبانی نمی‌شود' };
 return m[p[1]] || l;
}
export async function cmd(c, endP) {
 try {
  const r = await req(c, endP); const last = r[r.length - 1] || '';
  if (last.startsWith('ERR')) { const p = last.split(','); if (p[1] === 'AUTH') { S.level = 0; emit('conn'); } emit('toast', errText(last)); return null; }
  return r;
 } catch (e) { emit('toast', e.message); return null; }
}
export async function login(pin) {
 const r = await cmd('AUTH,' + pin);
 if (!r) return false;
 S.level = +((r[r.length - 1].split(',')[2]) || 1);
 await afterLogin(); emit('conn'); return true;
}
export async function logout() { await cmd('LOGOUT'); S.level = 0; emit('conn'); }
export async function afterLogin() {
 await raw('TEL,1'); await raw('WATCH,1');
 clearInterval(hb); hb = setInterval(() => { if (S.conn && S.level >= 2 && S.cs && S.cs.mode > 0 && Date.now() - S.csAt < 3000) raw('HB'); }, 1500);
 await loadCfg();
}
export async function loadCfg() { const r = await cmd('GETCFG', 'SGMASK'); if (!r) return; const cl = r.find((l) => l.startsWith('CFG,')); const ml = r.find((l) => l.startsWith('SGMASK,')); if (!cl || !ml) { emit('toast', 'قالب تنظیمات فریمور ۴.۱ ناقص است'); return; } const v = cl.split(',').slice(1).map(Number); S.cfg = { cyl: v[0], time: v[1], mrpm: v[2], mpulse: v[3], mtime: v[4], sinj: v[5], srpm: v[6], spulse: v[7], stime: v[8], utime: v[9], pumpctl: v[10], smask: +(ml.split(',')[1] || 0) }; S.cyl = S.cfg.cyl || 4; }
export const CS_KEYS = ['qs', 'd0', 'd1', 'd2', 'd3', 'd4', 'vref', 'tref', 'vk', 'tmax', 'pmax', 'pmin', 'dhs', 'ptarget', 'qctol', 'leak', 'smooth', 'qcstep'];
export async function loadCset() { const r = await cmd('GETCS', 'CSET'); if (!r) return; const v = r[r.length - 1].split(',').slice(1).map(Number); S.cset = {}; CS_KEYS.forEach((k, i) => { S.cset[k] = v[i]; }); }
export async function loadPts() {
 const r = await cmd('PTS', 'PTS_END'); if (!r) return;
 S.pts = r.filter((l) => l.startsWith('PT,')).map((l) => { const v = l.split(',').slice(1).map(Number); return { q: v[1] / 100, pct: v[2] / 100, v10: v[3], step: v[4], w: v[5], n: v[6] || 0 }; });
 const t = await cmd('TBLGET', 'TBL_END'); S.tbl = t ? t.filter((l) => l.startsWith('TB,')).map((l) => { const v = l.split(',').slice(1).map(Number); return { q: v[1] / 100, pct: v[2] / 100 }; }) : [];
}
export async function loadSteps() { const r = await cmd('STP', 'STP_END'); if (!r) return; S.steps = r.filter((l) => l.startsWith('SP,')).map((l) => { const v = l.split(',').slice(1).map(Number); return { rpm: v[1], pulse: v[2], mask: v[3], done: v[4] }; }); const e = r[r.length - 1].split(','); S.stepsCur = +e[2] || 0; }
export async function loadGrid() {
 const r = await cmd('GRID', 'GRID_END'); if (!r) return;
 const g = { vAx: [], tAx: [], f: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], fill: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] };
 for (const l of r) { const p = l.split(','); if (p[0] === 'GA') { const v = p.slice(1).map(Number); g.vAx = v.slice(0, 3).map((x) => x / 10); g.tAx = v.slice(3, 6).map((x) => x / 10); } else if (p[0] === 'GF') { const v = p.slice(1).map(Number); g.f[v[0]][v[1]] = v[2] / 1000; g.fill[v[0]][v[1]] = v[3]; } }
 S.grid = g;
}
export async function loadTech() { await loadCset(); await loadSteps(); await loadPts(); await loadGrid(); }
