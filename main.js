// INJECTOR PRO — برنامه‌ی اندروید (یک اپ برای اپراتور و تکنسین)
import { ic, nozzle } from './icons.js';
import * as store from './store.js';
import { S, connect, disconnect, login, logout, cmd, subscribe, loadTech, loadCfg } from './device.js';
import { TN, fmtDur, fmtDate, reportPng, reportText } from './report.js';
import * as nat from './native.js';
import { T, techView, TECH_TABS, setRerender } from './tech.js';

const $ = (s) => document.querySelector(s);
const U = { tab: 'home', pin: '', connecting: false, job: null, last: null, pendRes: [], stopReq: false, lastRem: 0, svcAt: 0, bg: false, lastKey: '' };
const D = () => store.Data();
const f1 = (x, d = 1) => (x === undefined || x === null || isNaN(x) ? '--' : Number(x).toFixed(d));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// ---------- ابزارها ----------
function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 's'; clearTimeout(toast.h); toast.h = setTimeout(() => { e.className = ''; }, 2900); }
function openModal(html, lock = false) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="box">${html}</div>`; if (!lock) m.addEventListener('click', (e) => { if (e.target === m) closeModal(); }); document.body.appendChild(m); return m; }
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function ask(title, text, yes = 'بله', no = 'خیر') {
 return new Promise((res) => {
  const m = openModal(`<h3>${title}</h3><p class="sub" style="font-size:15px;line-height:1.8">${text}</p><div class="row"><button class="b g" id="aY">${yes}</button><button class="b" id="aN">${no}</button></div>`, true);
  m.querySelector('#aY').onclick = () => { closeModal(); res(true); }; m.querySelector('#aN').onclick = () => { closeModal(); res(false); };
 });
}
const tap = (s) => { if (D().settings.vibrate) nat.tap(s); };
function confetti() { const c = document.createElement('div'); c.className = 'conf'; const cols = ['#22d3ee', '#8b5cf6', '#34d399', '#fbbf24', '#fb7185']; for (let i = 0; i < 36; i++) { const e = document.createElement('i'); e.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 5]};--dx:${(Math.random() - .5) * 200}px;--rot:${Math.random() * 900}deg;animation-delay:${Math.random() * .5}s`; c.appendChild(e); } document.body.appendChild(c); setTimeout(() => c.remove(), 3200); }
// ---------- بخش‌های صفحه ----------
function splash() {
 let drops = ''; for (let i = 0; i < 14; i++) drops += `<i style="left:${(i * 7.3 + 3) % 100}%;animation-duration:${3 + (i % 5)}s;animation-delay:${-(i % 7)}s"></i>`;
 return `<div class="splash"><div class="drops">${drops}</div><div class="mark"><i class="rad"></i><i class="rad"></i><i class="rad"></i><div class="core">${ic('drop', 42)}</div></div>
 <div class="brand">INJECTOR PRO</div><p class="sub" style="margin:0 0 14px">شستشو، تست و کالیبراسیون انژکتور</p>
 ${U.connecting ? '<div class="skel" style="width:180px"></div><p class="sub">در حال اتصال…</p>' : `<button class="b p" style="min-width:230px" data-act="connect">${ic('bt')} اتصال به دستگاه</button><button class="b" style="min-width:230px" data-act="demo">${ic('play', 18)} حالت نمایشی</button>`}
 <p class="sub" style="font-size:12px;margin-top:18px">دستگاه با نام INJ-WASH پیدا می‌شود</p></div>`;
}
function loginView() {
 let dots = ''; for (let i = 0; i < 6; i++) dots += `<i class="${i < U.pin.length ? 'f' : ''}"></i>`;
 const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
 const body = !S.pinSet ? `<div class="card" style="max-width:340px"><h2>${ic('lock')} رمز تعیین نشده</h2><p class="sub" style="line-height:1.9">تکنسین باید ابتدا روی خود دستگاه رمز را تعیین کند:<br><b>تنظیمات ← کالیبراسیون</b></p></div>`
  : `<div class="pin" id="pins">${dots}</div><div class="pad">${keys.map((k) => `<button data-act="pin" data-k="${k}">${k === 'del' ? ic('backspace', 24) : k === 'ok' ? ic('check', 26) : k}</button>`).join('')}</div><p class="sub" style="font-size:12.5px;margin-top:16px">${S.opSet ? 'رمز اپراتور یا تکنسین' : 'رمز اپراتور هنوز تعیین نشده؛ با رمز تکنسین وارد شوید'}</p>`;
 return `<div class="splash"><div class="mark" style="width:84px;height:84px"><div class="core" style="width:64px;height:64px;border-radius:20px">${ic('lock', 28)}</div></div><h1 class="title" style="margin:0">ورود</h1>${body}<button class="b sm" data-act="disc">${ic('x', 16)} قطع اتصال</button></div>`;
}
function ring(id, label, unit, color) { return `<div class="ring" data-ring="${id}" style="--c:${color}"><svg viewBox="0 0 100 100"><circle class="trk" cx="50" cy="50" r="42"/><circle class="val" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><div class="ringtxt"><b class="num" data-b="${id}">--</b><span>${unit}</span></div><em>${label}</em></div>`; }
function nozzles() { let h = ''; for (let i = 0; i < (S.cyl || 4); i++) h += nozzle(i, 'on'); return `<div class="nzs">${h}</div>`; }
function targetCard() {
 const c = store.customer(D().current.customerId), v = store.vehicle(D().current.vehicleId);
 return `<div class="card" data-act="pick" style="cursor:pointer;display:flex;align-items:center;gap:12px;padding:12px 14px"><div class="av" style="width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(135deg,var(--pri),var(--pri2));color:#fff">${ic(v ? 'car' : 'user', 22)}</div><div style="flex:1;min-width:0"><div class="sub">کار برای</div><b>${c ? c.name : 'بدون مشتری'}${v ? ' — ' + (v.model || '') + ' ' + (v.plate || '') : ''}</b></div>${ic('back', 20)}</div>`;
}
const TILES = [
 ['CLEAN', 'شستشوی خودکار', 'مقاومت، هواگیری و شستشو', 'sparkle', '#22d3ee', '#3b82f6', 1],
 ['MANUAL', 'تست دستی', 'تنظیم دور و پالس', 'manual', '#fbbf24', '#f59e0b'],
 ['ULTRA', 'تست اولترا', 'پالس بلند', 'ultra', '#f472b6', '#ec4899'],
 ['RES', 'تست مقاومت', 'بررسی سلامت انژکتورها', 'res', '#38bdf8', '#6366f1'],
 ['LEAK', 'تست نشتی', 'پس از تست مقاومت؛ بررسی ریل سوخت', 'leak', '#fb7185', '#f43f5e'],
 ['FULL', 'تست دبی', 'اندازه‌گیری دبی انژکتورها', 'full', '#34d399', '#10b981'],
 ['UMAX', 'شستشوی حرفه‌ای', 'برنامه چندمرحله‌ای و گزارش', 'umax', '#facc15', '#f97316'],
 ['SINGLE', 'تست تک انژکتور', 'اجرای تست روی انژکتور انتخابی', 'single', '#a78bfa', '#7c3aed'],
 ['COIL', 'تست کویل', 'فعلاً فقط از روی دستگاه', 'report', '#94a3b8', '#64748b']
 ];
function homeView()];
function homeView() {
 const t = S.t, other = t && [1, 2, 3, 11, 12].includes(t.scr);
 return `<div class="view"><h1 class="title">شستشو و تست</h1>${targetCard()}
 ${other ? `<div class="msg w">${ic('warn', 20)}<span>دستگاه در منوی دیگری است. برای شروع، روی دستگاه به صفحه‌ی اصلی برگردید.</span></div>` : ''}<div id="alerts">${alertsHtml()}</div>
 <div class="card"><h2>${ic('pump', 18)} وضعیت زنده</h2><div class="rings">${ring('V', 'ولتاژ', 'ولت', '#fbbf24')}${ring('T', 'دما', '°C', '#fb7185')}${ring('pump', 'پمپ', '٪', '#22d3ee')}</div>${nozzles()}</div>
 <div class="tiles">${TILES.map((x, i) => `<button class="tile ${x[6] ? 'hero' : ''}" style="--i:${i};--a:${x[4]};--b:${x[5]}" data-act="${x[0] === "COIL" ? "coilInfo" : "start"}" data-t="${x[0]}"><span class="ti">${ic(x[3], 24)}</span><span><b>${x[1]}</b><small>${x[2]}</small></span></button>`).join('')}</div></div>`;
}
function alertsHtml() {
 const a = S.st ? S.st.al : 0; const m = [];
  if (S.st && ((S.st.fl & 3) !== 3)) { const unavailable = []; if (!(S.st.fl & 2)) unavailable.push('ولتاژ'); if (!(S.st.fl & 1)) unavailable.push('دمای مایع'); m.push(['w', `اندازه‌گیری ${unavailable.join(' و ')} در این بیلد فریمور ۴.۱ غیرفعال است؛ مقدار واقعی نمایش داده نمی‌شود`]); }
 if (a & 1) m.push(['e', 'دمای بالا! همه‌چیز متوقف شد؛ تا خنک‌شدن تست جدید شروع نمی‌شود']);
 if (a & 2) m.push(['w', 'سنسور دما قطع یا نامعتبر است']); if (a & 4) m.push(['e', 'بن‌بست: پمپ بدون مصرف قطع شد']); if (a & 16) m.push(['w', 'پمپ هنوز کالیبره نشده؛ از توان پیش‌فرض استفاده می‌شود']); if (a & 8) m.push(['w', 'مصرف از بازه‌ی کالیبراسیون خارج است']);
 if (S.enMask !== null && S.enMask !== undefined) { const off = [1, 2, 3, 4].filter((i) => i <= (S.cyl || 4) && !((S.enMask >> (i - 1)) & 1)); if (off.length) m.push(['w', `انژکتور ${off.join('، ')} غیرفعال است (پالس نمی‌گیرد و مصرفش حساب نمی‌شود)`]); }
 return m.map((x) => `<div class="msg ${x[0]}">${ic('warn', 20)}<span>${x[1]}</span></div>`).join('');
}
function custView() {
 const d = D(), q = (U.search || '').trim(); const list = d.customers.filter((c) => !q || (c.name + c.phone).includes(q));
 return `<div class="view"><h1 class="title">مشتری‌ها و خودروها</h1><div style="position:relative"><input id="srch" placeholder="جستجو" value="${q}" style="padding-inline-start:44px"><span style="position:absolute;inset-inline-start:14px;top:13px;color:var(--mut)">${ic('search', 20)}</span></div><div style="height:12px"></div>
 <div class="list">${list.length ? list.map((c, i) => { const vs = d.vehicles.filter((v) => v.customerId === c.id); return `<div class="it" style="--i:${i};flex-wrap:wrap"><div class="av">${ic('user', 22)}</div><div class="tx"><b>${c.name}</b><span class="num">${c.phone || '—'}</span></div><button class="b sm" data-act="addVeh" data-id="${c.id}">${ic('plus', 16)} خودرو</button><button class="b sm" data-act="delCust" data-id="${c.id}">${ic('trash', 16)}</button>
 <div class="chips" style="width:100%;margin-top:4px">${vs.map((v) => `<span class="chip ${d.current.vehicleId === v.id ? 'on' : ''}" data-act="setCur" data-c="${c.id}" data-v="${v.id}">${ic('car', 14)} ${v.model || ''} ${v.plate || ''}</span>`).join('') || '<span class="sub">خودرویی ثبت نشده</span>'}</div></div>`; }).join('') : `<div class="empty">${ic('users')}<div>هنوز مشتری‌ای ثبت نشده</div></div>`}</div>
 <button class="fab" data-act="addCust" aria-label="افزودن">${ic('plus', 26)}</button></div>`;
}
function jobsView() {
 const js = D().jobs;
 return `<div class="view"><h1 class="title">گزارش‌ها</h1><div class="list">${js.length ? js.map((j, i) => { const c = store.customer(j.customerId), v = store.vehicle(j.vehicleId); return `<div class="it" style="--i:${i}" data-act="openJob" data-id="${j.id}"><div class="av">${ic(j.test === 6 ? 'umax' : j.test === 99 ? 'res' : 'report', 22)}</div><div class="tx"><b>${j.testName || TN[j.test]}</b><span>${c ? c.name + ' — ' : ''}${v ? (v.plate || v.model) + ' — ' : ''}${fmtDate(j.ts)}</span></div><span class="badge ${j.ok ? 'ok' : 'bad'}">${j.ok ? 'کامل' : 'متوقف'}</span></div>`; }).join('') : `<div class="empty">${ic('report')}<div>هنوز کاری ثبت نشده. بعد از هر تست، گزارش خودکار اینجا ذخیره می‌شود.</div></div>`}</div></div>`;
}
const SF = [['cyl', 'تعداد سیلندر (۱ تا ۴)', 1, 4], ['time', 'زمان شستشوی خودکار (ثانیه)', 10, 600], ['mrpm', 'تست دستی: دور', 300, 6500], ['mpulse', 'تست دستی: پالس (µs)', 500, 20000], ['mtime', 'تست دستی: زمان (ثانیه)', 10, 900], ['sinj', 'تست تکی: شماره‌ی انژکتور', 1, 4], ['srpm', 'تست تکی: دور', 300, 6500], ['spulse', 'تست تکی: پالس (µs)', 500, 20000], ['stime', 'تست تکی: زمان (ثانیه)', 10, 900], ['utime', 'اولترا: زمان (ثانیه)', 10, 1800]];
function settingsView() {
 const st = D().settings, c = S.cfg;
 const sw = (k, label) => `<div class="row" style="align-items:center;margin:6px 0"><span style="flex:3">${label}</span><button class="b sm" data-act="tog" data-k="${k}" style="flex:1">${st[k] ? 'روشن' : 'خاموش'}</button></div>`;
 return `<div class="view"><h1 class="title">تنظیمات</h1>
 <div class="card"><h2>${ic('sun', 18)} ظاهر و رفتار</h2><div class="row" style="align-items:center;margin:6px 0"><span style="flex:3">پوسته</span><button class="b sm" data-act="theme" style="flex:1">${st.theme === 'dark' ? ic('moon', 18) + ' تیره' : ic('sun', 18) + ' روشن'}</button></div>${sw('vibrate', 'لرزش هنگام لمس')}${sw('notify', 'اعلان پایان کار')}</div>
 <div class="card"><h2>${ic('gear', 18)} تنظیمات تست‌ها در دستگاه</h2>${c ? SF.map((f) => `<label>${f[1]}</label><input type="number" inputmode="numeric" data-set="${f[0]}" min="${f[2]}" max="${f[3]}" value="${c[f[0]]}">`).join('') : '<div class="skel"></div>'}</div>
 <div class="card"><h2>${ic('down', 18)} پشتیبان داده‌های برنامه</h2><p class="sub">مشتری‌ها، خودروها و گزارش‌ها</p><div class="row"><button class="b" data-act="expData">${ic('up', 18)} خروجی</button><label class="b" style="margin:0;color:var(--tx)">${ic('down', 18)} ورودی<input type="file" id="impData" accept=".json" hidden></label></div></div>
 <div class="card"><h2>${ic('info', 18)} درباره</h2><p class="sub">INJECTOR PRO — فریمور ${S.ver || '—'} — پروتکل ${S.proto || '—'}${S.demo ? ' — حالت نمایشی' : ''}<br>سطح دسترسی: ${S.level >= 2 ? 'تکنسین' : 'اپراتور'}</p><div class="row"><button class="b" data-act="logout">${ic('lock', 18)} خروج از حساب</button><button class="b r" data-act="disc">${ic('x', 18)} قطع اتصال</button></div></div></div>`;
}
function techTabView() {
 const sub = TECH_TABS.some((x) => x[0] === S.tab) ? S.tab : 'cal'; S.tab = sub;
 return `<div class="view"><h1 class="title">تکنسین</h1><div class="seg">${TECH_TABS.map((x) => `<button class="${sub === x[0] ? 'act' : ''}" data-act="sub" data-t="${x[0]}">${x[1]}</button>`).join('')}</div><div id="techBody">${techView(sub)}</div></div>`;
}
function shell(ov) {
 const items = [['home', 'خانه', 'home'], ['cust', 'مشتری‌ها', 'users'], ['jobs', 'گزارش‌ها', 'report']]; if (S.level >= 2) items.push(['tech', 'تکنسین', 'tune']); items.push(['set', 'تنظیمات', 'gear']);
 const idx = Math.max(0, items.findIndex((x) => x[0] === U.tab));
 const view = U.tab === 'home' ? homeView() : U.tab === 'cust' ? custView() : U.tab === 'jobs' ? jobsView() : U.tab === 'tech' ? techTabView() : settingsView();
 return `<div class="top"><div class="logo"><i>${ic('drop', 18)}</i>INJECTOR PRO</div><div class="pill"><i class="dot on"></i><span>${S.demo ? 'نمایشی' : 'متصل'}</span></div></div><main id="main">${view}</main>
 <nav style="--n:${items.length};--i:${idx}">${items.map((x) => `<button class="${U.tab === x[0] ? 'act' : ''}" data-act="tab" data-t="${x[0]}">${ic(x[2], 22)}<span>${x[1]}</span></button>`).join('')}</nav>`;
}
// ---------- لایه‌ی اجرا ----------
function overlayKind() {
 const t = S.t; if (!t) return null;
 if (S.um && (S.um.end !== null || t.scr === 8)) return 'um';
 switch (t.scr) { case 3: return 'confirm'; case 4: return 'res'; case 5: case 6: return 'run'; case 7: return 'done'; case 8: return 'um'; case 9: return 'cal'; case 12: return 'qc'; case 13: return 'leak'; case 14: return 'coil'; default: return null; }
}
const GRAD = '<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>';
const bigRing = (id) => `<div class="big-ring"><svg viewBox="0 0 100 100">${GRAD}<circle class="trk" cx="50" cy="50" r="45"/><circle class="spin" cx="50" cy="50" r="48.5"/><circle class="val" id="${id}" cx="50" cy="50" r="45" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><div class="mid"><b class="num" data-b="rem">0:00</b><span>زمان باقی‌مانده</span></div></div>`;
const wavesH = '<div class="waves"><svg viewBox="0 0 200 40" preserveAspectRatio="none"><path d="M0 20 Q25 0 50 20 T100 20 T150 20 T200 20 V40 H0Z"/></svg><svg viewBox="0 0 200 40" preserveAspectRatio="none"><path d="M0 22 Q25 40 50 22 T100 22 T150 22 T200 22 V40 H0Z"/></svg></div>';
function curTarget() { const c = store.customer(D().current.customerId), v = store.vehicle(D().current.vehicleId); return (c || v) ? `<span class="chip">${ic(v ? 'car' : 'user', 14)} ${v ? (v.plate || v.model) : c.name}</span>` : ''; }
function overlay(kind) {
 const t = S.t;
 if (kind === 'run') {
  const live = t.test === 3;
  return `<div class="sheet ${t.scr === 6 ? 'paused' : ''}"><div class="hd"><h2>${TN[t.test] || 'در حال کار'}</h2>${curTarget()}</div>${bigRing('rv')}
  <div class="grid"><div class="kv"><b class="num" data-b="rpm">0</b><span>دور (rpm)</span></div><div class="kv"><b class="num" data-b="pulse">0</b><span>پالس (ms)</span></div><div class="kv"><b class="num" data-b="pumpv">0</b><span>پمپ ٪</span></div></div>${nozzles()}
  <div id="alerts">${alertsHtml()}</div>
  ${live ? `<div class="row"><button class="b" data-act="lv" data-r="-50" data-p="0">دور −</button><button class="b" data-act="lv" data-r="50" data-p="0">دور +</button><button class="b" data-act="lv" data-r="0" data-p="-100">پالس −</button><button class="b" data-act="lv" data-r="0" data-p="100">پالس +</button></div>` : ''}
  <div class="steer"><button class="b" data-act="ofs" data-d="-5">${ic('minus', 26)}</button><div class="lv"><b class="num" data-b="ofs">0</b><span class="sub">تنظیم توان پمپ ٪</span></div><button class="b" data-act="ofs" data-d="5">${ic('plus', 26)}</button></div>
  <div class="row" style="margin-top:auto">${t.scr === 6 ? `<button class="b g" data-act="resume">${ic('play', 20)} ادامه</button>` : `<button class="b" data-act="pause">${ic('pause', 20)} مکث</button>`}<button class="b r" data-act="stop">${ic('stop', 20)} توقف</button></div>${wavesH}</div>`;
 }
 if (kind === 'done') {
  const ok = U.last ? U.last.ok : true, j = U.last;
  return `<div class="sheet"><div class="hd"><h2>${j ? j.testName : 'پایان'}</h2></div><div class="ok-burst ${ok ? '' : 'bad'}"><svg viewBox="0 0 100 100"><circle class="c" cx="50" cy="50" r="46"/><path class="t" d="${ok ? 'M28 52l15 15 29-32' : 'M32 32l36 36M68 32L32 68'}"/></svg></div>
  <h1 class="title" style="text-align:center;margin:0">${ok ? 'کار با موفقیت تمام شد' : 'کار متوقف شد'}</h1><p class="sub" style="text-align:center">${j ? 'مدت ' + fmtDur(j.dur) + ' — گزارش در پرونده ذخیره شد' : ''}</p>${j ? `<div class="card" style="margin-top:14px"><div class="grid"><div class="kv"><b class="num">${fmtDur(j.dur)}</b><span>مدت</span></div><div class="kv"><b class="num">${f1(j.info && j.info.V)}</b><span>ولتاژ</span></div><div class="kv"><b class="num">${f1(j.info && j.info.T)}</b><span>دما °C</span></div></div></div>` : ''}
  <div class="row" style="margin-top:auto">${j ? `<button class="b p" data-act="shareLast">${ic('share', 20)} ارسال گزارش (تصویر)</button>` : ''}<button class="b g" data-act="doneOk">${ic('check', 20)} بازگشت</button></div></div>`;
 }
 if (kind === 'confirm') return `<div class="sheet"><div class="hd"><h2>${TN[t.test] || 'آماده'}</h2></div><div class="empty" style="margin:auto">${ic('play')}<div>آماده‌ی شروع</div></div><div class="row"><button class="b g" data-act="resume">${ic('play', 20)} شروع</button><button class="b" data-act="pause">${ic('back', 20)} بازگشت</button></div></div>`;
 if (kind === 'res') return `<div class="sheet"><div class="hd"><h2>${ic('res', 22)} اندازه‌گیری مقاومت</h2></div>${resHtml(S.res)}<div class="row" style="margin-top:auto"><button class="b g" data-act="resBack">${ic('back', 20)} بازگشت</button><button class="b" data-act="stop">${ic('x', 20)} لغو</button></div></div>`;
 if (kind === 'um') return umSheet();
  if (kind === 'coil') return `<div class="sheet"><div class="hd"><h2>تست کویل</h2><button class="b sm" data-act="stop">توقف</button></div><p class="sub">این تست از منوی خود دستگاه اجرا شده است. فریمور ۴.۱ هنوز فرمان کنترل آن از طریق بلوتوث را ارائه نمی‌کند.</p><button class="b r" data-act="stop">توقف</button></div>`;
 if (S.level >= 2 && (kind === 'cal' || kind === 'qc' || kind === 'leak')) return `<div class="sheet"><div class="hd"><h2>${kind === 'cal' ? 'کالیبراسیون' : kind === 'qc' ? 'چک سریع' : 'تست افت فشار'}</h2><button class="b sm" data-act="stop">${ic('x', 16)} بستن</button></div><div id="ovBody">${kind === 'cal' ? techView('cal') : techView('tests')}</div></div>`;
 return `<div class="sheet"><div class="hd"><h2>دستگاه در حال کار تکنسین است</h2></div><div class="empty" style="margin:auto">${ic('lock')}<div>این بخش مخصوص تکنسین است</div></div><button class="b r" data-act="stop">${ic('stop', 20)} توقف</button></div>`;
}
const RSN = ['سالم', 'خراب', 'قطع', 'اتصال کوتاه'];
function resHtml(r) {
 if (!r) return `<div class="empty"><div class="mark" style="width:90px;height:90px;margin:auto"><i class="rad"></i><i class="rad"></i><div class="core" style="width:60px;height:60px;border-radius:20px">${ic('res', 28)}</div></div><p>در حال اندازه‌گیری…</p></div>`;
 const cyl = S.cyl || 4; let h = '<div class="list">';
 for (let i = 0; i < cyl; i++) { if (!((r.mask >> i) & 1)) continue; const s = r.s[i], on = S.enMask === null || S.enMask === undefined || ((S.enMask >> i) & 1); h += `<div class="it" style="--i:${i}"><div class="av" style="background:${s === 0 ? 'linear-gradient(135deg,#10b981,#34d399)' : 'linear-gradient(135deg,#f43f5e,#fb7185)'}">${i + 1}</div><div class="tx"><b class="num">${s === 2 || s === 3 ? '—' : (r.r[i] / 10).toFixed(1) + ' Ω'}</b><span>${RSN[s] || ''}${!on ? ' — غیرفعال' : ''}</span></div><span class="badge ${s === 0 ? 'ok' : 'bad'}">${on ? 'فعال' : 'غیرفعال'}</span></div>`; }
 return h + '</div>';
}
// ---- شستشوی حرفه‌ای
const PH = { 1: 'اندازه‌گیری مقاومت (۱)', 2: 'تأخیر پیش از تست نشتی', 3: 'تست نشتی', 4: 'تست دبی ۱', 5: 'شستشوی معمولی', 6: 'شستشوی A', 7: 'اندازه‌گیری مقاومت (۲)', 8: 'شستشوی B', 9: 'تعویض شیر برای تست دبی ۲', 10: 'تست دبی ۲', 11: 'تعیین انژکتورهای نیازمند شستشوی مجدد', 12: 'شستشوی مجدد A', 13: 'شستشوی مجدد B', 14: 'اندازه‌گیری مقاومت (۳)', 15: 'تعویض شیر برای تست دبی ۳', 16: 'تست دبی ۳', 17: 'پایان' };
const TIMED = [2, 3, 4, 5, 6, 8, 10, 12, 13, 16];
const WAITN = { 9: 'شیر را برای تست دبی دوم تغییر دهید، بعد ادامه دهید', 15: 'شیر را برای تست دبی سوم تغییر دهید، بعد ادامه دهید' };
function umSheet() {
 const u = S.um || { cyl: S.cyl || 4, res: {}, flow: { 1: {}, 2: {}, 3: {} }, info: {}, ph: 0, mask: 15, end: null }, t = S.t || {}, ph = u.ph || t.ph, cyl = u.cyl || 4;
 let steps = ''; for (let i = 1; i <= 17; i++) steps += `<i class="${i < ph ? 'd' : i === ph ? 'n' : ''}"></i>`;
 let b = '';
 if (u.end !== null && u.end !== undefined) return `<div class="sheet"><div class="hd"><h2>شستشوی حرفه‌ای</h2></div><div class="ok-burst ${u.end ? '' : 'bad'}"><svg viewBox="0 0 100 100"><circle class="c" cx="50" cy="50" r="46"/><path class="t" d="${u.end ? 'M28 52l15 15 29-32' : 'M32 32l36 36M68 32L32 68'}"/></svg></div>${umReport(u)}<div class="row" style="margin-top:8px">${U.last ? `<button class="b p" data-act="shareLast">${ic('share', 20)} ارسال گزارش</button>` : ''}<button class="b g" data-act="umClose">${ic('check', 20)} بستن</button></div></div>`;
 if (TIMED.includes(ph)) b = bigRing('rv') + `<div class="grid"><div class="kv"><b class="num" data-b="rpm">0</b><span>rpm</span></div><div class="kv"><b class="num" data-b="pulse">0</b><span>پالس (ms)</span></div><div class="kv"><b class="num" data-b="pumpv">0</b><span>پمپ ٪</span></div></div>${nozzles()}` + ([4, 10, 16].includes(ph) ? '<div class="msg w">تست دبی در این مرحله به‌صورت زمان‌دار اجرا می‌شود. فریمور ۴.۱ مقدار حجمیِ سی‌سی را از طریق بلوتوث نمی‌فرستد؛ بنابراین این عدد در گزارش اپ ثبت نمی‌شود.</div>' : `<div class="steer"><button class="b" data-act="ofs" data-d="-5">${ic('minus', 26)}</button><div class="lv"><b class="num" data-b="ofs">0</b><span class="sub">تنظیم توان ٪</span></div><button class="b" data-act="ofs" data-d="5">${ic('plus', 26)}</button></div>`);
  else if (ph === 11) { b = '<p class="sub">هر انژکتوری که هنوز کثیف است را علامت بزنید. اگر همه تمیزند، بدون علامت ادامه دهید.</p><div class="chips">'; for (let i = 0; i < cyl; i++) if (((u.mask || 15) >> i) & 1) b += `<label class="chip" style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dy${i}" style="width:auto">انژکتور ${i + 1}</label>`; b += `</div><div class="row"><button class="b p" data-act="sendDirty" data-c="${cyl}">ادامه</button></div>`; }
 else if (WAITN[ph]) b = `<div class="empty">${ic('info')}<div>${WAITN[ph]}</div></div><div class="row"><button class="b p" data-act="umNext">${ic('play', 20)} ادامه</button></div>`;
 else if ([1, 7, 14].includes(ph)) b = resHtml(S.res);
 else b = `<div class="empty"><div class="skel" style="width:120px;margin:auto"></div><p>لطفاً صبر کنید…</p></div>`;
 return `<div class="sheet ${t.scr === 6 ? 'paused' : ''}"><div class="hd"><h2>شستشوی حرفه‌ای</h2>${curTarget()}</div><div class="stepper">${steps}</div><div style="font-size:19px;text-align:center;margin:4px 0 8px">${PH[ph] || ''}</div>${b}<div class="row" style="margin-top:auto"><button class="b r" data-act="stop">${ic('stop', 20)} توقف کامل</button></div>${wavesH}</div>`;
}
function umReport(u) {
  const cyl = u.cyl || 4; let h = '<div class="card">';
  const R = u.res; if (R[1] || R[2] || R[3]) {
   h += '<table><tr><th>انژکتور</th><th>مقاومت ۱</th><th>مقاومت ۲</th><th>مقاومت ۳</th></tr>';
   for (let i = 0; i < cyl; i++) h += `<tr><td>${i + 1}</td>` + [1, 2, 3].map((k) => { const r = R[k]; return `<td class="num">${r && ((r.mask >> i) & 1) ? (r.s[i] === 0 ? (r.r[i] / 10).toFixed(1) : RSN[r.s[i]]) : '-'}</td>`; }).join('') + '</tr>';
   h += '</table>';
  }
  const hasFlow = [1, 2, 3].some((k) => u.flow[k] && Object.values(u.flow[k]).some((v) => v !== null && v !== undefined));
  if (hasFlow) {
   h += '<table style="margin-top:10px"><tr><th>انژکتور</th><th>دبی ۱</th><th>دبی ۲</th><th>دبی ۳</th><th>تغییر</th></tr>';
   for (let i = 0; i < cyl; i++) { const a = u.flow[1][i], b = u.flow[2][i], c = u.flow[3][i], last = c ?? b, chg = (a && last) ? (((last - a) / a) * 100).toFixed(1) + '٪' : '-'; h += `<tr><td>${i + 1}</td><td class="num">${a ?? '-'}</td><td class="num">${b ?? '-'}</td><td class="num">${c ?? '-'}</td><td class="num" style="color:var(--ok)">${chg}</td></tr>`; }
   h += '</table>';
  } else {
   h += '<p class="sub" style="margin-top:12px">فریمور ۴.۱ زمان و وضعیت مراحل تست دبی را می‌فرستد، اما حجم سی‌سیِ اندازه‌گیری‌شده را از طریق بلوتوث ارسال نمی‌کند؛ این عدد در گزارش اپ ثبت نشده است.</p>';
  }
  return h + '</div>';
}
// ---------- رندر اصلی ----------
function render(keep = true) {
 const app = $('#app'); document.documentElement.dataset.theme = D().settings.theme;
 const sc = keep && $('#main') ? $('#main').scrollTop : 0;
 if (!S.conn) { app.innerHTML = splash(); return; }
 if (S.level < 1) { app.innerHTML = loginView(); return; }
 const ov = overlayKind(); U.lastKey = keyOf();
 app.innerHTML = shell() + (ov ? overlay(ov) : '');
 const m = $('#main'); if (m) m.scrollTop = sc;
 bindNav(); liveUpdate(); nat.keepAwake(!!ov && ov !== 'done');
}
function keyOf() { const t = S.t; return [overlayKind(), t ? t.scr : '', S.um ? S.um.ph + ':' + S.um.end : '', S.level, t && t.scr === 6 ? 'p' : ''].join('|'); }
function bindNav() { /* موقعیت شاخص ناوبری با متغیرهای CSS */ }
function setRing(id, pct) { const el = document.querySelector(`[data-ring="${id}"] .val`); if (el) el.style.strokeDashoffset = String(100 - Math.max(0, Math.min(100, pct))); }
function liveUpdate() {
 const t = S.t, st = S.st; const voltageOk = !!(st && (st.fl & 2)), tempOk = !!(st && (st.fl & 1)); const V = voltageOk ? (t ? t.V : st.V) : null, Tm = tempOk ? (t ? t.temp : st.T) : null, pump = t ? t.pump : st ? st.pct : null;
 const set = (k, v) => document.querySelectorAll(`[data-b="${k}"]`).forEach((e) => { if (e.textContent !== String(v)) e.textContent = v; });
 set('V', f1(V)); set('T', f1(Tm)); set('pump', f1(pump, 0)); set('pumpv', f1(pump, 0));
 setRing('V', V ? ((V - 8) / 8) * 100 : 0); setRing('T', Tm ? ((Tm - 20) / 60) * 100 : 0); setRing('pump', pump || 0);
 if (t) { set('rpm', t.rpm || 0); set('pulse', f1((t.pulse || 0) / 1000, 2)); set('rem', mmss(t.rem || 0)); set('ofs', (t.ofs > 0 ? '+' : '') + t.ofs); const rv = $('#rv'); if (rv && S.runTotal) rv.style.strokeDashoffset = String(100 - (100 * (S.runTotal - t.rem)) / S.runTotal); }
 const sp = t && t.rpm > 0 && (t.scr === 5 || t.scr === 8) ? Math.max(.28, (120 / t.rpm) * 4) : 0;
 document.querySelectorAll('.nz').forEach((n) => { const i = +n.dataset.nz; const en = S.enMask === null || S.enMask === undefined || ((S.enMask >> i) & 1); n.classList.toggle('off', !en); n.classList.toggle('spray', !!sp && en && t && ((t.mask >> i) & 1) === 1); n.style.setProperty('--sp', sp + 's'); });
 const al = $('#alerts'); if (al) { const h = alertsHtml(); if (al.dataset.h !== h) { al.dataset.h = h; al.innerHTML = h; } }
}
function userTyping() { const a = document.activeElement; return a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && $('#app').contains(a); }
setRerender(() => render(true));
// ---------- منطق کار (ثبت خودکار گزارش، اعلان، پس‌زمینه) ----------
function beginJob(t) {
 const d = D(); U.stopReq = false;
 U.job = { id: store.uid(), ts: Date.now(), test: t.test, testName: TN[t.test] || '', cyl: S.cyl || 4, customerId: d.current.customerId, vehicleId: d.current.vehicleId, res: U.pendRes.splice(0), flows: {}, notes: '', total: t.rem };
 if (d.settings.notify && t.scr === 5) nat.notify(2, 'INJECTOR PRO', `${TN[t.test]} تمام شد`, t.rem + 1);
}
function finishJob(ok) {
 const j = U.job; if (!j) return; U.job = null; j.end = Date.now(); j.dur = Math.round((j.end - j.ts) / 1000); j.ok = ok; j.info = { V: S.st && (S.st.fl & 2) ? (S.t && S.t.V) : null, T: S.st && (S.st.fl & 1) ? (S.t && S.t.temp) : null };
 if (S.um) j.flows = S.um.flow; store.addJob(j); U.last = j; nat.cancelNotify(2);
 if (ok) { confetti(); tap(true); if (document.hidden && D().settings.notify) nat.notify(5, 'INJECTOR PRO', 'کار با موفقیت تمام شد'); } toast('گزارش در پرونده ذخیره شد');
}
function onT(prev) {
 const t = S.t; U.lastRem = t.rem;
 if ((t.scr === 5 || t.scr === 8) && !U.job) beginJob(t);
 if (t.scr === 7 && U.job && !(S.um && S.um.end === null)) finishJob(!U.stopReq && U.lastRem <= 3);
 if (t.scr === 0 && prev === 4 && U.pendRes.length && !U.job) { const j = { id: store.uid(), ts: Date.now(), test: 99, testName: 'اندازه‌گیری مقاومت', cyl: S.cyl || 4, customerId: D().current.customerId, vehicleId: D().current.vehicleId, res: U.pendRes.splice(0), flows: {}, notes: '', dur: 0, ok: true }; store.addJob(j); toast('نتیجه‌ی مقاومت در پرونده ذخیره شد'); }
 if (Date.now() - U.svcAt > 20000 && (t.scr === 5 || t.scr === 8)) { U.svcAt = Date.now(); nat.updateService(`${TN[t.test] || ''} — ${mmss(t.rem)} مانده`); }
 if (t.scr === 8 && document.hidden && S.um && [9, 11, 15].includes(S.um.ph) && U.waitNotified !== S.um.ph) { U.waitNotified = S.um.ph; nat.notify(3, 'شستشوی حرفه‌ای', 'برنامه منتظر اقدام شماست'); }
}
subscribe((k, d) => {
 if (k === 'toast') return toast(d);
 if (k === 'conn') { U.connecting = false; if (S.conn && S.level >= 1) { nat.startService('متصل به دستگاه'); store.Data().current; } else if (!S.conn) { nat.stopService(); nat.keepAwake(false); } return render(false); }
  if (k === 'res') { if (U.job) U.job.res.push({ phase: S.res.phase, r: S.res.r.slice(), s: S.res.s.slice(), mask: S.res.mask }); else U.pendRes.push({ phase: S.res.phase, r: S.res.r.slice(), s: S.res.s.slice(), mask: S.res.mask }); if (overlayKind() === 'res' || overlayKind() === 'um') render(true); return; }
 if (k === 'resen') { liveUpdate(); return; }
 if (k === 'um') { if (S.um && !U.job && S.t) beginJob(S.t.scr === 8 ? S.t : { test: 6, rem: 0, scr: 8 }); return render(true); }
 if (k === 'umend') { finishJob(d); return render(true); }
 if (k === 't') { const prev = d.prev; onT(prev); if (keyOf() !== U.lastKey && !userTyping()) return render(true); return liveUpdate(); }
 if (k === 'st') return liveUpdate();
 if (['cs', 'lk', 'qc', 'data', 'lkres'].includes(k)) { if (userTyping()) return; const o = overlayKind(); const ob = $('#ovBody'); if (ob) ob.innerHTML = techView(o === 'cal' ? 'cal' : 'tests'); const tb = $('#techBody'); if (tb && U.tab === 'tech' && !o) tb.innerHTML = techView(S.tab); }
});
// ---------- اقدام‌ها ----------
async function doConnect(demo) { U.connecting = true; render(false); await connect(demo); U.connecting = false; render(false); }
function pinKey(k) {
 tap();
 if (k === 'del') U.pin = U.pin.slice(0, -1); else if (k === 'ok') { if (U.pin.length >= 4) return submitPin(); return; } else if (U.pin.length < 6) U.pin += k;
 const p = $('#pins'); if (p) p.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < U.pin.length ? 'f' : ''}"></i>`).join('');
 if (U.pin.length === 6) submitPin();
}
async function submitPin() { const ok = await login(U.pin); U.pin = ''; if (!ok) { const p = $('#pins'); if (p) { p.classList.add('shake'); p.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>'; setTimeout(() => p && p.classList.remove('shake'), 500); } tap(true); } else { U.tab = 'home'; render(false); } }
function pickTarget() {
 const d = D(); const rows = d.customers.map((c) => `<div style="margin-bottom:10px"><b>${c.name}</b><div class="chips" style="margin-top:6px">${d.vehicles.filter((v) => v.customerId === c.id).map((v) => `<span class="chip" data-act="setCur2" data-c="${c.id}" data-v="${v.id}">${ic('car', 14)} ${v.model || ''} ${v.plate || ''}</span>`).join('') || `<span class="chip" data-act="setCur2" data-c="${c.id}" data-v="">فقط مشتری</span>`}</div></div>`).join('');
 openModal(`<h3>کار برای چه کسی است؟</h3>${rows || '<p class="sub">هنوز مشتری‌ای ثبت نشده. از تب «مشتری‌ها» اضافه کنید.</p>'}<div class="row"><button class="b" data-act="setCur2" data-c="" data-v="">بدون مشتری</button></div>`);
}
function custForm() { const m = openModal(`<h3>مشتری جدید</h3><label>نام</label><input id="cn"><label>تلفن</label><input id="cp" type="tel" inputmode="tel"><div class="row"><button class="b p" id="cs">ذخیره</button></div>`); m.querySelector('#cs').onclick = () => { const n = $('#cn').value.trim(); if (!n) return toast('نام را بنویسید'); store.addCustomer(n, $('#cp').value.trim()); closeModal(); render(); }; }
function vehForm(cid) { const m = openModal(`<h3>خودروی جدید</h3><label>مدل</label><input id="vm"><label>پلاک</label><input id="vp"><label>تعداد سیلندر</label><select id="vc">${[1, 2, 3, 4].map((n) => `<option ${n === 4 ? 'selected' : ''}>${n}</option>`).join('')}</select><div class="row"><button class="b p" id="vs">ذخیره</button></div>`); m.querySelector('#vs').onclick = () => { const v = store.addVehicle(cid, $('#vp').value.trim(), $('#vm').value.trim(), $('#vc').value); store.setCurrent(cid, v.id); closeModal(); render(); }; }
function openJob(id) {
 const j = D().jobs.find((x) => x.id === id); if (!j) return; const png = reportPng(j);
 const m = openModal(`<h3>${j.testName || TN[j.test]}</h3><img src="${png}" style="width:100%;border-radius:14px;margin-bottom:10px"><label>یادداشت</label><textarea id="jn" rows="2">${j.notes || ''}</textarea><div class="row"><button class="b p" id="jsI">${ic('share', 18)} تصویر</button><button class="b" id="jsT">${ic('share', 18)} متن</button></div><div class="row"><button class="b" id="jsv">ذخیره‌ی یادداشت</button><button class="b r" id="jdel">${ic('trash', 18)} حذف</button></div>`);
 m.querySelector('#jsI').onclick = () => nat.shareFile(`injector-${j.id}.png`, png.split(',')[1], 'image/png', 'گزارش INJECTOR PRO');
 m.querySelector('#jsT').onclick = () => nat.shareText('گزارش INJECTOR PRO', reportText(j));
 m.querySelector('#jsv').onclick = () => { j.notes = $('#jn').value; store.save(); toast('ذخیره شد'); };
 m.querySelector('#jdel').onclick = async () => { closeModal(); if (await ask('حذف گزارش', 'این گزارش حذف شود؟', 'حذف', 'نه')) { store.delJob(id); render(); } };
}
async function startTest(name) {
 if (S.t && S.t.scr !== 0) { toast('دستگاه الان مشغول است؛ ابتدا دستگاه را به صفحه اصلی برگردانید'); return; }
 if (name === 'LEAK' && (S.enMask === null || S.enMask === undefined)) { toast('برای تست نشتی، ابتدا «تست مقاومت» را اجرا کنید.'); return; }
 if (name === 'LEAK' && !(S.enMask & ((1 << (S.cyl || 4)) - 1))) { toast('هیچ انژکتور سالمی برای تست نشتی فعال نیست.'); return; }
 if (name === 'UMAX' && !(await ask('شستشوی حرفه‌ای', 'این برنامه چند مرحله دارد؛ در دو مرحله باید وضعیت شیر را تغییر دهید و در یک مرحله انژکتورهای باقی‌مانده را مشخص کنید. شروع شود؟', 'شروع', 'بعداً'))) return;
 S.res = null; S.um = null; U.pendRes = []; U.job = null; const r = await cmd('START,' + name); if (r) { tap(true); toast('شروع شد'); }
}
const A = {
 connect: () => doConnect(false), demo: () => doConnect(true), disc: () => { disconnect(); }, logout: async () => { await logout(); U.pin = ''; }, coilInfo: () => toast('تست کویل در فریمور ۴.۱ از طریق بلوتوث ارائه نشده است؛ این تست را از منوی خود دستگاه اجرا کنید.'), resBack: () => cmd('STOP'),
 pin: (el) => pinKey(el.dataset.k), tab: (el) => { U.tab = el.dataset.t; tap(); if (U.tab === 'tech') { S.tab = 'cal'; loadTech().then(() => render(true)); } render(false); },
 sub: (el) => { S.tab = el.dataset.t; tap(); render(true); }, start: (el) => startTest(el.dataset.t), pick: pickTarget,
 addCust: custForm, addVeh: (el) => vehForm(el.dataset.id), delCust: async (el) => { if (await ask('حذف مشتری', 'مشتری و خودروهایش حذف شود؟ (گزارش‌ها می‌مانند)', 'حذف', 'نه')) { store.delCustomer(el.dataset.id); render(); } },
 setCur: (el) => { store.setCurrent(el.dataset.c, el.dataset.v); tap(); render(); toast('خودروی کار انتخاب شد'); }, setCur2: (el) => { store.setCurrent(el.dataset.c || null, el.dataset.v || null); closeModal(); render(); },
 openJob: (el) => openJob(el.dataset.id), shareLast: () => { if (U.last) nat.shareFile(`injector-${U.last.id}.png`, reportPng(U.last).split(',')[1], 'image/png', 'گزارش INJECTOR PRO'); },
 pause: () => cmd('BACK'), resume: () => cmd('OK'), stop: async () => { if (await ask('توقف', 'کار متوقف شود؟', 'توقف', 'ادامه')) { U.stopReq = true; await cmd('STOP'); } },
 doneOk: async () => { await cmd('OK'); }, ofs: (el) => { const t = S.t; if (t) cmd('PUMPOFS,' + Math.max(-30, Math.min(30, t.ofs + +el.dataset.d))); tap(); },
 lv: (el) => { const t = S.t; if (t) cmd(`LIVE,${Math.max(300, Math.min(6500, t.rpm + +el.dataset.r))},${Math.max(500, Math.min(20000, t.pulse + +el.dataset.p))}`); tap(); },
 umNext: () => cmd('NEXT'), umClose: async () => { S.um = null; if (S.t && S.t.scr === 7) await cmd('OK'); render(true); },
 
 sendDirty: async (el) => { let m = 0; for (let i = 0; i < +el.dataset.c; i++) { const e = $('#dy' + i); if (e && e.checked) m |= 1 << i; } await cmd('DIRTY,' + m); },
 theme: () => { const s = D().settings; s.theme = s.theme === 'dark' ? 'light' : 'dark'; store.save(); nat.setupChrome(s.theme === 'dark'); render(); },
 tog: (el) => { const s = D().settings; s[el.dataset.k] = !s[el.dataset.k]; store.save(); render(); },
 expData: () => nat.shareFile('injector-data.json', btoa(unescape(encodeURIComponent(store.exportAll()))), 'application/json', 'پشتیبان INJECTOR PRO'),
};
document.addEventListener('click', (e) => {
 const el = e.target.closest('[data-act]'); const b = e.target.closest('.b,.tile,.fab');
 if (b) { const r = b.getBoundingClientRect(), s = document.createElement('i'), d = Math.max(r.width, r.height); s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`; b.appendChild(s); setTimeout(() => s.remove(), 600); }
 if (!el) return; const f = A[el.dataset.act]; if (f) { tap(); f(el); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'srch') { U.search = e.target.value; const pos = e.target.selectionStart; render(true); const i = $('#srch'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } });
document.addEventListener('change', async (e) => {
 const k = e.target.dataset && e.target.dataset.set;
 if (k) { const f = SF.find((x) => x[0] === k); let v = Math.round(parseFloat(e.target.value)); if (isNaN(v)) return; v = Math.max(f[2], Math.min(f[3], v)); e.target.value = v; if (await cmd(`SET,${k},${v}`)) { S.cfg[k] = v; if (k === 'cyl') S.cyl = v; toast('ذخیره شد'); } }
 if (e.target.id === 'impData') { const f = e.target.files[0]; if (!f) return; try { store.importAll(await f.text()); toast('پشتیبان وارد شد'); render(); } catch (er) { toast(er.message); } }
});
// ---------- شروع ----------
nat.setupChrome(D().settings.theme === 'dark');
nat.onBack(() => { if ($('#modal')) closeModal(); else if (overlayKind()) toast('برای توقف از دکمه‌ی توقف استفاده کنید'); else if (U.tab !== 'home') { U.tab = 'home'; render(false); } else if (Date.now() - (U.backAt || 0) < 2000) nat.exitApp(); else { U.backAt = Date.now(); toast('برای خروج دوباره بزنید'); } });
nat.onState((active) => { document.documentElement.dataset.active = active ? '1' : '0'; if (active && S.conn) render(true); });
render(false);
if (new URLSearchParams(location.search).get('demo') === '1') doConnect(true);
