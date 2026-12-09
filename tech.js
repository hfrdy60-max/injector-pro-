// صفحه‌های تکنسین: کالیبراسیون، نقاط، مراحل، ضرایب، تنظیمات، تست‌ها و پشتیبان
import { S, cmd, req, errText, emit, loadCset, loadPts, loadSteps, loadGrid, loadTech, CS_KEYS, logout } from './device.js';
const $ = (s) => document.querySelector(s);
const toast = (t) => emit('toast', t);
let rerender = () => {};
export const setRerender = (f) => { rerender = f; };
window.S = S;
function f1(x,d=1){return (x===undefined||isNaN(x))?"--":x.toFixed(d)}
const WARN={1:"از بالا آمدی (آخرین حرکت رو به پایین)",2:"ولتاژ نسبت به شروع مرحله بیش از ۰٫۳ ولت جابه‌جا شد",4:"ولتاژ یا دما خارج از محدوده‌ی ثبت",8:"دما ناپایدار"};
const ALM={1:"دمای بالا؛ پمپ قطع شد",2:"سنسور دما قطع یا نامعتبر است",4:"بن‌بست؛ پمپ قطع شد",8:"خارج از بازه‌ی کالیبراسیون",16:"کالیبره نشده",32:"ارتباط گوشی قطع شد؛ پمپ ایمن شد"};
function alarms(){const a=S.st?S.st.al:0;let h="";for(const k in ALM)if(a&k)h+=`<div class="msg ${(k<=4||k==32)?"e":"w"}">${ALM[k]}</div>`;if(a&1)h+=`<button class="b" onclick="T.ackHot()">تأیید و پاک‌کردن آلارم دما</button>`;return h}
async function ackHot(){const r=await cmd("ACK");if(r)toast("آلارم پاک شد")}


function tStat(){const s=S.st||{};return `${alarms()}<div class="card"><h2>وضعیت زنده</h2><div class="grid">
<div class="kv"><b>${f1(s.V)}</b><span>ولتاژ (V)</span></div><div class="kv"><b>${f1(s.T)}</b><span>دما (°C)</span></div><div class="kv"><b>${f1(s.pct)}</b><span>توان پمپ (٪)</span></div><div class="kv"><b>${f1(s.Q)}</b><span>Q_total (cc/min)</span></div></div>
<div class="row" style="margin-top:8px"><span class="msg">سنسور دما: ${s.fl&1?"سالم":"مشکل"}</span><span class="msg">ولتاژ: ${s.fl&2?"سالم":"مشکل"}</span><span class="msg">جدول: ${s.fl&8?"آماده":"خالی"}</span><span class="msg">کنترل پمپ: ${s.fl&4?"فعال":"غیرفعال"}</span>${S.enMask!==undefined?`<span class="msg">انژکتور فعال: ${[1,2,3,4].filter(i=>(S.enMask>>(i-1))&1).length}</span>`:""}</div></div>
<div class="card"><h2>دستگاه</h2><div class="row"><button class="b" onclick="T.logout()">خروج از حساب</button><button class="b r" onclick="T.cmd('STOP')">توقف اضطراری (STOP)</button></div></div>`}

function warnList(c){let h="";for(const k in WARN)if(c.warn&k)h+=`<div class="msg w">${WARN[k]}</div>`;if(c.paused)h+=`<div class="msg e">پمپ ایمن شد؛ «تکرار مرحله» یا تغییر توان را بزنید</div>`;return h}
function tCal(){const c=S.cs;
  if(!c||c.mode===0){const n=S.steps.length;return `<div class="card"><h2>شروع کالیبراسیون اصلی</h2><p>مرحله‌ی بعدی: <b>${S.stepsCur+1}</b> از ${n}. پمپ و انژکتورها خودکار روی هر مرحله می‌روند؛ شما توان پمپ را تا رسیدن گیج به فشار هدف تنظیم می‌کنید.</p>
<div class="msg w">همیشه از پایین به فشار هدف نزدیک شوید. ولتاژ باید در ±۰٫۳ ولت و دما در ±۳ درجه‌ی مرجع باشد.</div>
<div class="row"><button class="b p" onclick="T.calStart(${S.stepsCur})">ادامه از مرحله ${S.stepsCur+1}</button><button class="b" onclick="T.calStart(0)">از اول</button></div></div>${alarms()}`}
  const g=c.mode===2;const ready=c.stab>=30;const okRec=ready&&!c.paused;
  return `${alarms()}<div class="card"><h2>${g?"کالیبراسیون خانه‌ی ضریب V/T — گام "+(c.gn+1)+" از ۳":"مرحله "+(c.idx+1)+" از "+c.n}${c.done&&!g?" (قبلاً ثبت شده)":""}</h2>
<div class="grid"><div class="kv"><b>${c.rpm}</b><span>rpm</span></div><div class="kv"><b>${(c.pulse/1000).toFixed(2)}</b><span>pulse (ms)</span></div><div class="kv"><b>${f1(c.Q)}</b><span>Q_total</span></div><div class="kv"><b>${f1(S.st&&S.st.V)}</b><span>V</span></div><div class="kv"><b>${f1(S.st&&S.st.T)}</b><span>°C</span></div></div>
<div class="big">${f1(c.pct)}٪ ${c.dir>0?"▲":c.dir<0?"▼":""}</div>
<div class="row"><button class="b" onclick="T.adj(-50)">−۵٪</button><button class="b" onclick="T.adj(-5)">−۰٫۵</button><button class="b" onclick="T.adj(5)">+۰٫۵</button><button class="b" onclick="T.adj(50)">+۵٪</button></div>
<div class="row"><input id="pctIn" type="number" step="0.5" min="0" max="100" placeholder="درصد دقیق"><button class="b" onclick="T.setPct()">اعمال</button></div>
<label>شمارنده‌ی پایداری: ${c.stab} ثانیه از ۳۰</label><div class="bar"><i style="width:${Math.min(100,c.stab/30*100)}%"></i></div>
${warnList(c)}
<div class="row"><button class="b p" ${okRec?"":"style='opacity:.6'"} onclick="T.rec(false)">ثبت نقطه</button></div>
<div class="row">${g?"":`<button class="b" onclick="T.cmd('CALPREV')">قبلی</button><button class="b" onclick="T.cmd('CALNEXT')">بعدی</button>`}<button class="b" onclick="T.cmd('CALREPEAT')">تکرار مرحله</button><button class="b r" onclick="T.calStop()">خروج بدون ذخیره</button></div></div>`}
async function calStart(i){const r=await cmd("CALSTART,"+i);if(r){S.cs=null;toast("کالیبراسیون شروع شد")}}
async function calStop(){await cmd("CALSTOP");S.cs=null;await loadSteps();T.rerender()}
async function adj(d){await cmd("CALADJ,"+d)}
async function setPct(){const v=parseFloat($("#pctIn").value);if(isNaN(v))return;await cmd("CALPCT,"+Math.round(v*10))}
async function rec(force){try{const r=await req(force?"CALREC,1":"CALREC");const l=r[r.length-1];if(l.startsWith("OK")){toast("ثبت شد");await loadPts();await loadSteps()}else{const p=l.split(",");if(p[2]==="7"&&!force){if(confirm("آخرین حرکت رو به پایین بود. مطمئنید که ثبت شود؟"))return rec(true)}else toast(errText(l))}}catch(e){toast(e.message)}}
function chart(){const P=S.pts,T=S.tbl;if(!P.length)return "<p style='color:var(--mut)'>هنوز نقطه‌ای نیست.</p>";const W=320,H=190,m=28;const qs=P.map(p=>p.q).concat(T.map(p=>p.q));const mx=Math.max(10,...qs)*1.05;const ps=P.map(p=>p.pct).concat(T.map(p=>p.pct));const lo=Math.max(0,Math.min(...ps)-5),hi=Math.min(100,Math.max(...ps)+5);
  const X=q=>m+q/mx*(W-m-6),Y=p=>H-m-(p-lo)/(hi-lo||1)*(H-m-8);let s=`<svg viewBox="0 0 ${W} ${H}"><line x1="${m}" y1="${H-m}" x2="${W-4}" y2="${H-m}" stroke="var(--mut)"/><line x1="${m}" y1="6" x2="${m}" y2="${H-m}" stroke="var(--mut)"/>`;
  if(T.length)s+=`<polyline fill="none" stroke="var(--pri)" stroke-width="2" points="${T.map(p=>X(p.q)+","+Y(p.pct)).join(" ")}"/>`;
  s+=P.map(p=>`<circle cx="${X(p.q)}" cy="${Y(p.pct)}" r="3.5" fill="var(--warn)"/>`).join("");
  s+=`<text x="${W/2}" y="${H-6}" font-size="11" fill="var(--mut)" text-anchor="middle">Q (cc/min)</text><text x="6" y="12" font-size="11" fill="var(--mut)">٪ پمپ</text><text x="${m}" y="${H-m+12}" font-size="10" fill="var(--mut)">0</text><text x="${W-6}" y="${H-m+12}" font-size="10" fill="var(--mut)" text-anchor="end">${mx.toFixed(0)}</text><text x="${m-3}" y="${Y(hi)+4}" font-size="10" fill="var(--mut)" text-anchor="end">${hi.toFixed(0)}</text><text x="${m-3}" y="${Y(lo)}" font-size="10" fill="var(--mut)" text-anchor="end">${lo.toFixed(0)}</text></svg>`;return s}
function tPts(){return `<div class="card"><h2>نمودار مصرف ← توان (${S.pts.length} نقطه از ۱۰۰)</h2>${chart()}<p style="color:var(--mut);font-size:12px">نقطه‌ها نارنجی؛ منحنی PCHIP آبی. بیرون بازه‌ی کالیبره، مقدار لبه نگه داشته می‌شود.</p></div>
<div class="card"><h2>نقاط</h2><table><tr><th>#</th><th>Q</th><th>توان٪</th><th>V</th><th>N</th><th></th></tr>${S.pts.map((p,i)=>`<tr><td>${i+1}</td><td><input id="pq${i}" type="number" step="0.01" value="${p.q.toFixed(2)}"></td><td><input id="pp${i}" type="number" step="0.01" value="${p.pct.toFixed(2)}"></td><td>${p.v10?(p.v10/10).toFixed(1):"-"}</td><td>${p.n||"-"}</td><td><button class="b" style="min-height:34px;padding:4px 8px" onclick="T.ptSave(${i})">✔</button><button class="b r" style="min-height:34px;padding:4px 8px" onclick="T.ptDel(${i})">✖</button></td></tr>`).join("")}</table>
<div class="row"><input id="nq" type="number" step="0.01" placeholder="Q جدید"><input id="np" type="number" step="0.01" placeholder="توان٪"><button class="b p" onclick="T.ptAdd()">افزودن</button></div></div>
<div class="card"><h2>ورود دستی (CSV: هر خط «Q,توان»)</h2><textarea id="csv" rows="6" placeholder="0,30&#10;50,36.5&#10;120,41"></textarea><div class="row"><button class="b p" onclick="T.csvImport()">ورود نقاط (جایگزین قبلی‌ها)</button><button class="b r" onclick="T.ptClr()">پاک‌کردن همه‌ی نقاط</button></div></div>`}
async function ptSave(i){const r=await cmd(`PTSET,${i},${Math.round($("#pq"+i).value*100)},${Math.round($("#pp"+i).value*100)}`);if(r){await loadPts();T.rerender()}}
async function ptDel(i){if(!confirm("حذف نقطه؟"))return;if(await cmd("PTDEL,"+i)){await loadPts();T.rerender()}}
async function ptAdd(){const q=parseFloat($("#nq").value),p=parseFloat($("#np").value);if(isNaN(q)||isNaN(p))return;if(await cmd(`PTADD,${Math.round(q*100)},${Math.round(p*100)},0`)){await loadPts();T.rerender()}}
async function ptClr(){if(!confirm("همه‌ی نقاط پاک شود؟"))return;if(await cmd("PTCLR")){await loadPts();await loadSteps();T.rerender()}}
async function csvImport(){const rows=$("#csv").value.split(/\n/).map(l=>l.trim().split(/[,\s;]+/).map(Number)).filter(r=>r.length>=2&&!isNaN(r[0])&&!isNaN(r[1]));if(!rows.length||rows.length>100)return toast("۱ تا ۱۰۰ خط معتبر لازم است");
  if(!confirm(rows.length+" نقطه جایگزین شود؟"))return;if(!await cmd("PTCLR"))return;for(const r of rows){if(!await cmd(`PTADD,${Math.round(r[0]*100)},${Math.round(r[1]*100)},0,1`))return}await cmd("CALFIN");await loadPts();await loadSteps();T.rerender();toast("نقاط وارد شد")}
function tSteps(){const n=S.steps.length,pg=Math.max(0,Math.min(S.stepPage,Math.ceil(n/8)-1)),a=pg*8,rows=S.steps.slice(a,a+8);
  return `<div class="card"><h2>مراحل (${n} از ۱۰۰) — صفحه ${pg+1}</h2><table><tr><th>#</th><th>rpm</th><th>pulse µs</th><th>ماسک</th><th></th></tr>${rows.map((s,k)=>{const i=a+k;return `<tr><td>${i+1}${s.done?" ✓":""}</td><td>${i===0?"۰ (صفر)":`<input id="sr${i}" type="number" value="${s.rpm}">`}</td><td>${i===0?"۰":`<input id="sp${i}" type="number" value="${s.pulse}">`}</td><td>${i===0?"همه":`<input id="sm${i}" type="number" value="${s.mask}">`}</td><td>${i===0?"":`<button class="b" style="min-height:34px;padding:4px 8px" onclick="T.stSave(${i})">✔</button><button class="b r" style="min-height:34px;padding:4px 8px" onclick="T.stDel(${i})">✖</button>`}<button class="b" style="min-height:34px;padding:4px 8px" onclick="T.calStart(${i})">▶</button></td></tr>`}).join("")}</table>
<div class="row"><button class="b" onclick="S.stepPage=${pg-1};T.rerender()" ${pg<=0?"disabled":""}>قبلی</button><button class="b" onclick="S.stepPage=${pg+1};T.rerender()" ${a+8>=n?"disabled":""}>بعدی</button></div>
<div class="row"><input id="jmp" type="number" min="1" max="${n}" placeholder="پرش به شماره‌ی مرحله"><button class="b" onclick="T.jumpStep()">پرش</button></div></div>
<div class="card"><h2>افزودن مرحله</h2><div class="row"><input id="ar" type="number" placeholder="rpm"><input id="ap" type="number" placeholder="pulse µs"><button class="b p" onclick="T.stAdd()">افزودن</button></div></div>
<div class="card"><h2>تولید خودکار مراحل</h2><p style="font-size:13px;color:var(--mut)">جایگزین همه‌ی مراحل می‌شود (مرحله‌ی «مصرف صفر» همیشه اول است) و نشانه‌های «ثبت‌شده» پاک می‌شود.</p>
<div class="row"><div><label>pulse کم (µs)</label><input id="g1" type="number" value="1500"></div><div><label>pulse زیاد (µs)</label><input id="g2" type="number" value="8000"></div></div><div class="row"><div><label>rpm کم</label><input id="g3" type="number" value="1000"></div><div><label>rpm زیاد</label><input id="g4" type="number" value="6000"></div><div><label>تعداد گام (۲ تا ۹۹)</label><input id="g5" type="number" value="12"></div></div><button class="b p" onclick="T.stGen()">تولید مراحل</button></div>`}
function jumpStep(){const v=parseInt($("#jmp").value);if(v>=1&&v<=S.steps.length){S.stepPage=Math.floor((v-1)/8);T.rerender()}}
async function stSave(i){if(await cmd(`STPSET,${i},${$("#sr"+i).value},${$("#sp"+i).value},${$("#sm"+i).value}`)){await loadSteps();T.rerender();toast("ذخیره شد")}}
async function stDel(i){if(!confirm("حذف مرحله؟"))return;if(await cmd("STPDEL,"+i)){await loadSteps();await loadPts();T.rerender()}}
async function stAdd(){const m=(S.cfg?(1<<S.cfg.cyl)-1:15);if(await cmd(`STPADD,${$("#ar").value},${$("#ap").value},${m}`)){await loadSteps();T.rerender()}}
async function stGen(){if(!confirm("همه‌ی مراحل جایگزین شود؟"))return;if(await cmd(`STPGEN,${$("#g1").value},${$("#g2").value},${$("#g3").value},${$("#g4").value},${$("#g5").value}`)){await loadSteps();await loadPts();T.rerender();toast("مراحل ساخته شد")}}
function tGrid(){const g=S.grid;if(!g)return "<div class='card'>در حال بارگذاری…</div>";
  return `<div class="card"><h2>جدول ضریب اصلاح (ولتاژ × دما)</h2><p style="font-size:13px;color:var(--mut)">نقاط اصلی فقط در ولتاژ و دمای مرجع گرفته می‌شوند. هر خانه با ۳ گام کوتاه (کم، متوسط، زیاد) پر می‌شود. ضریب = میانگین (درصد اندازه‌گیری‌شده ÷ درصد جدول پایه). برای هر خانه، ولتاژ و دما باید نزدیک مرکز خانه باشد (±۰٫۳ V و ±۳ °C) و دما پایدار.</p>
<div class="row"><div><label>محور ولتاژ ۱</label><input id="ga0" type="number" step="0.1" value="${g.vAx[0]}"></div><div><label>ولتاژ ۲</label><input id="ga1" type="number" step="0.1" value="${g.vAx[1]}"></div><div><label>ولتاژ ۳</label><input id="ga2" type="number" step="0.1" value="${g.vAx[2]}"></div></div>
<div class="row"><div><label>محور دما ۱</label><input id="gt0" type="number" step="0.5" value="${g.tAx[0]}"></div><div><label>دما ۲</label><input id="gt1" type="number" step="0.5" value="${g.tAx[1]}"></div><div><label>دما ۳</label><input id="gt2" type="number" step="0.5" value="${g.tAx[2]}"></div></div><button class="b" onclick="T.gridAx()">ذخیره‌ی محورها</button></div>
<div class="card"><table><tr><th>V \\ T</th>${g.tAx.map(t=>`<th>${t}°</th>`).join("")}</tr>${g.vAx.map((v,i)=>`<tr><th>${v} V</th>${g.tAx.map((t,j)=>`<td><div style="direction:ltr">${g.f[i][j].toFixed(3)} ${g.fill[i][j]?"✓":""}</div><button class="b" style="min-height:34px;padding:4px 8px" onclick="T.gridCal(${i},${j})">کالیبره</button> <button class="b" style="min-height:34px;padding:4px 8px" onclick="T.gridSet(${i},${j})">دستی</button></td>`).join("")}</tr>`).join("")}</table></div>`}
async function gridAx(){const v=[0,1,2].map(i=>Math.round($("#ga"+i).value*10)),t=[0,1,2].map(i=>Math.round($("#gt"+i).value*10));if(await cmd("GRIDAX,"+v.concat(t).join(","))){await loadGrid();T.rerender();toast("ذخیره شد")}}
async function gridCal(i,j){if(!S.st||!(S.st.fl&8))return toast("ابتدا جدول اصلی را کالیبره کنید");if(await cmd(`CALGRID,${i},${j}`)){S.tab="cal";T.rerender()}}
async function gridSet(i,j){const v=prompt("ضریب (بین 0.5 و 1.5):",S.grid.f[i][j]);if(v===null)return;if(await cmd(`GRIDSET,${i},${j},${Math.round(parseFloat(v)*1000)}`)){await loadGrid();T.rerender()}}
function tTests(){const q=S.qc;
  const leak = `<p>پیش از شروع، یک‌بار «تست مقاومت» را اجرا کنید. سپس فریمور ۴.۱ چرخه‌ی تست نشتی را به‌صورت خودکار اجرا می‌کند. اندازه‌گیری افت فشار دستیِ نسخه ۳ (فرمان‌های LEAKGO و LEAKP1/LEAKP2) در این نسخه فعال نیست.</p><button class="b p" onclick="T.cmd('START,LEAK')">شروع تست نشتی</button>`;
  const qh=!q||q.st===0?`<p>یک مرحله‌ی مشخص با توان کالیبره اجرا می‌شود؛ فشار گیج را با مقدار ذخیره‌شده مقایسه می‌کنیم.</p><button class="b p" onclick="T.cmd('QCSTART')">شروع چک سریع</button>`
  :`<div class="msg">هدف: ${(q.target/100).toFixed(2)} bar</div><label>عدد گیج (bar)</label><input id="qr" type="number" step="0.05" value="${(q.reading/100).toFixed(2)}" onchange="T.cmd('QCP,'+Math.round(this.value*100))">${q.st===3?`<div class="msg ${q.bad?"e":"g"}">اختلاف ${(q.diff/100).toFixed(2)} bar — ${q.bad?"نیاز به کالیبراسیون مجدد":"قبول"}</div>`:""}<div class="row"><button class="b p" onclick="T.cmd('QCOK')">${q.st===3?"پایان":q.st===1?"ثبت وضعیت و ورود عدد":"تأیید عدد"}</button><button class="b" onclick="T.cmd('STOP')">خروج</button></div>`;
  return `<div class="card"><h2>تست نشتی</h2>${leak}</div><div class="card"><h2>چک سریع</h2>${qh}</div>`}
const SETF=[["qs","دبی استاتیک هر انژکتور Qstatic (cc/min)",10,0.1],["d0","deadtime در ۸ ولت (µs)",1,1],["d1","deadtime در ۱۰ ولت (µs)",1,1],["d2","deadtime در ۱۲ ولت (µs)",1,1],["d3","deadtime در ۱۴ ولت (µs)",1,1],["d4","deadtime در ۱۶ ولت (µs)",1,1],["vref","ولتاژ مرجع Vref (V)",10,0.1],["tref","دمای مرجع (°C)",10,0.5],["tmax","دمای قطع پمپ (°C)",10,1],["pmax","سقف توان پمپ (٪)",10,1],["pmin","حداقل duty استارت (٪)",10,1],["dhs","حداکثر کار پمپ در مصرف صفر (ثانیه)",1,1],["ptarget","فشار هدف (bar)",100,0.05],["qctol","حد اختلاف چک سریع (bar)",100,0.05],["leak","حد قبول افت فشار در ۱۰ ثانیه (bar)",100,0.05],["qcstep","شماره‌ی مرحله‌ی چک سریع",1,1]];
function tSet(){const c=S.cset;if(!c)return "<div class='card'>در حال بارگذاری…</div>";
  return `<div class="card"><h2>مدل مصرف و حدود</h2>${SETF.map(f=>`<label>${f[1]}</label><input id="s_${f[0]}" type="number" step="${f[3]}" value="${(c[f[0]]/f[2]).toString()}">`).join("")}
<label><input type="checkbox" id="s_smooth" style="width:auto" ${c.smooth?"checked":""}> هموارسازی نقاط نویزی (برازش هموار)</label><button class="b p" onclick="T.saveCset()" style="margin-top:8px">ذخیره‌ی تنظیمات</button><p style="font-size:12px;color:var(--mut)">سقف توان و حدود مجاز در دستگاه اعمال می‌شود؛ مقدار خارج از حد به حد مجاز برمی‌گردد.</p></div>
<div class="card"><h2>تعداد سیلندر / کنترل پمپ</h2><div class="row"><select id="cyl">${[1,2,3,4].map(n=>`<option ${S.cfg&&S.cfg.cyl===n?"selected":""}>${n}</option>`).join("")}</select><button class="b" onclick="T.setCyl()">ثبت تعداد سیلندر</button></div>
<div class="row"><button class="b" onclick="T.setPumpCtl(1)">کنترل پمپ: فعال</button><button class="b" onclick="T.setPumpCtl(0)">غیرفعال (توان ثابت)</button></div><p style="font-size:12px;color:var(--mut)">انتخاب شما در حافظه‌ی دستگاه ذخیره می‌شود و با قطع برق یا تنظیمات کارخانه تغییر نمی‌کند. وضعیت فعلی: ${S.cfg?(S.cfg.pumpctl?"فعال":"غیرفعال"):"?"}</p></div>
<div class="card"><h2>وضعیت حسگرها</h2><p style="font-size:13px;color:var(--mut)">در نسخه فعلی فریمور ۴.۱ حسگر ولتاژ و دمای مایع غیرفعال است؛ کالیبراسیون ADC از اپ اجرا نمی‌شود تا زمانی که سخت‌افزار و فریمور این حسگرها فعال شوند.</p></div>
<div class="card"><h2>تغییر رمز تکنسین (حداقل ۶ رقم)</h2><div class="row"><input id="po" type="password" inputmode="numeric" placeholder="رمز فعلی" maxlength="6"><input id="pn" type="password" inputmode="numeric" placeholder="رمز جدید" maxlength="6"><button class="b" onclick="T.pinChg()">تغییر</button></div></div>
<div class="card"><h2>رمز اپراتور (۴ تا ۶ رقم)</h2><p style="font-size:13px;color:var(--mut)">اپراتور فقط شستشو و تست‌ها را اجرا می‌کند. وضعیت: ${S.opSet?"تعیین شده":"تعیین نشده"}</p><div class="row"><input id="opn" type="password" inputmode="numeric" placeholder="رمز جدید اپراتور" maxlength="6"><button class="b" onclick="T.opPin()">ذخیره</button><button class="b r" onclick="T.opPinClr()">حذف</button></div></div>
<div class="card"><h2>تنظیمات کارخانه</h2><p style="font-size:13px;color:var(--mut)">همه‌ی نقاط، مراحل و ضرایب کالیبراسیون پاک می‌شود. رمز و «کنترل پمپ» حفظ می‌شود.</p><button class="b r" onclick="T.factory()">بازنشانی کالیبراسیون</button></div>`}
async function saveCset(){const c=Object.assign({},S.cset);for(const f of SETF){const v=parseFloat($("#s_"+f[0]).value);if(isNaN(v))return toast("مقدار نامعتبر: "+f[1]);c[f[0]]=Math.round(v*f[2])}c.smooth=$("#s_smooth").checked?1:0;c.vk=S.cset.vk;
  if(await cmd("SETCS,"+CS_KEYS.map(k=>c[k]).join(","))){await loadCset();T.rerender();toast("ذخیره شد")}}
async function setCyl(){if(await cmd("SET,cyl,"+$("#cyl").value)){S.cfg.cyl=+$("#cyl").value;toast("ثبت شد")}}
async function setPumpCtl(v){if(await cmd("PUMPCTL,"+v)){S.cfg.pumpctl=v;T.rerender();toast("ذخیره شد")}}
async function opPin(){const r=await cmd("OPPIN,"+$("#opn").value);if(r){S.opSet=true;T.rerender();toast("رمز اپراتور ذخیره شد")}}
async function opPinClr(){if(!confirm("رمز اپراتور حذف شود؟ (تا تعیین دوباره، اپراتور با رمز تکنسین وارد می‌شود)"))return;if(await cmd("OPPINCLR")){S.opSet=false;T.rerender()}}
async function pinChg(){if(await cmd(`PINCHG,${$("#po").value},${$("#pn").value}`))toast("رمز تغییر کرد")}
async function factory(){if(!confirm("همه‌ی کالیبراسیون پاک شود؟"))return;if(!confirm("مطمئنید؟ این کار برگشت‌پذیر نیست."))return;if(await cmd("CALFAC")){await loadTech();T.rerender();toast("بازنشانی شد")}}
function tBak(){return `<div class="card"><h2>خروجی و ورودی کل کالیبراسیون (JSON)</h2><div class="row"><button class="b p" onclick="T.doExport()">دانلود فایل پشتیبان</button></div><label>ورود از فایل</label><input type="file" id="imp" accept=".json,application/json"><button class="b" onclick="T.doImport()" style="margin-top:8px">ورود و جایگزینی</button></div>`}
async function doExport(){await loadCset();await loadPts();await loadSteps();await loadGrid();const o={fmt:"inj-cal-v1",date:new Date().toISOString(),cset:S.cset,points:S.pts.map(p=>[p.q,p.pct,p.v10,p.step,p.w]),steps:S.steps.map(s=>[s.rpm,s.pulse,s.mask]),grid:{vAx:S.grid.vAx,tAx:S.grid.tAx,f:S.grid.f,fill:S.grid.fill}};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:"application/json"}));a.download="injector-calibration.json";a.click();toast("فایل ساخته شد")}
async function doImport(){const f=$("#imp").files[0];if(!f)return toast("فایل را انتخاب کنید");let o;try{o=JSON.parse(await f.text())}catch(e){return toast("فایل نامعتبر")}
  if(o.fmt!=="inj-cal-v1")return toast("قالب فایل ناشناخته");if(!confirm("کالیبراسیون فعلی با فایل جایگزین شود؟"))return;
  const c=o.cset;if(!await cmd("SETCS,"+CS_KEYS.map(k=>c[k]).join(",")))return;
  const st=o.steps;if(st.length>=3){if(!await cmd(`STPGEN,1000,2000,1000,2000,${st.length-1}`))return;for(let i=1;i<st.length;i++)if(!await cmd(`STPSET,${i},${st[i][0]},${st[i][1]},${st[i][2]}`))return}
  if(!await cmd("PTCLR"))return;for(const p of o.points)if(!await cmd(`PTADD,${Math.round(p[0]*100)},${Math.round(p[1]*100)},${p[2]||0},1`))return;await cmd("CALFIN");
  const g=o.grid;if(g){if(!await cmd("GRIDAX,"+g.vAx.map(x=>Math.round(x*10)).concat(g.tAx.map(x=>Math.round(x*10))).join(",")))return;for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(g.fill[i][j])await cmd(`GRIDSET,${i},${j},${Math.round(g.f[i][j]*1000)}`)}
  await loadTech();T.rerender();toast("ورود انجام شد")}

const VIEW = { stat: tStat, cal: tCal, pts: tPts, steps: tSteps, grid: tGrid, tests: tTests, set: tSet, bak: tBak };
export const T = { ackHot, adj, alarms, calStart, calStop, chart, csvImport, doExport, doImport, f1, factory, gridAx, gridCal, gridSet, jumpStep, opPin, opPinClr, pinChg, ptAdd, ptClr, ptDel, ptSave, rec, saveCset, setCyl, setPct, setPumpCtl, stAdd, stDel, stGen, stSave, tBak, tCal, tGrid, tPts, tSet, tStat, tSteps, tTests, warnList, cmd, logout, rerender: () => rerender() };
window.T = T;
export const techView = (sub) => (VIEW[sub] || tCal)();
export const TECH_TABS = [['cal', 'کالیبراسیون'], ['pts', 'نقاط'], ['steps', 'مراحل'], ['grid', 'ضرایب V/T'], ['tests', 'تست‌ها'], ['set', 'تنظیمات'], ['bak', 'پشتیبان'], ['stat', 'وضعیت']];
