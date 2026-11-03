// شبیه‌ساز دستگاه (حالت نمایشی و تست): همان پروتکل فریمور 3.0، با زمان‌های کوتاه
const L0 = ['PING', 'HELLO', 'AUTH', 'LOGOUT', 'STOP', 'LEAKX', 'PINSET'];
const L1 = ['STATUS', 'TEL', 'WATCH', 'GETCFG', 'SENS', 'START', 'LIVE', 'NEXT', 'DIRTY', 'PUMPOFS', 'SET', 'OK', 'BACK', 'HB', 'ACK', 'LEAKGO', 'LEAKP1', 'LEAKP2', 'LEAKOK', 'RESYES', 'RESNO'];
const TESTS = { FULL: 0, SWEEP: 1, LEAK: 2, CLEAN: 3, MANUAL: 4, CUSTOM1: 5, ULTRA: 6, SINGLE: 7, LIVE: 8, CUSTOM2: 9, UMAX: 10 };
const lvlOf = (c) => (L0.includes(c) ? 0 : L1.includes(c) ? 1 : 2);
export class Sim {
 constructor(out, onDisc) {
  this.out = out; this.onDisc = onDisc; this.lvl = 0; this.tech = '123456'; this.op = '1234'; this.cyl = 4; this.pumpctl = 1;
  this.cfg = { time: 40, mrpm: 3000, mpulse: 3000, mtime: 40, sinj: 1, srpm: 3000, spulse: 3000, stime: 40, lrpm: 3000, lpulse: 3000, lsec: 60, utime: 60 };
  this.scr = 0; this.test = 0; this.ph = 0; this.total = 0; this.t0 = 0; this.pausedAt = 0; this.rpm = 0; this.pulse = 0; this.mask = 15; this.ofs = 0; this.base = 62;
  this.V = 12.5; this.T = 35; this.en = 15; this.r = [128, 131, 192, 129]; this.tel = true; this.watch = false; this.busy = false; this.ans = 0; this.fails = 0;
  this.cset = { qs: 2000, d0: 1900, d1: 1400, d2: 1000, d3: 750, d4: 600, vref: 125, tref: 350, vk: 1000, tmax: 600, pmax: 1000, pmin: 150, dhs: 180, ptarget: 300, qctol: 20, leak: 30, smooth: 0, qcstep: 6 };
  this.steps = []; this.genSteps(1500, 8000, 1000, 6000, 12);
  this.pts = []; this.grid = { v: [110, 125, 140], t: [200, 350, 500], f: [[1000, 1000, 1000], [1000, 1000, 1000], [1000, 1000, 1000]], fl: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] };
  this.cal = null; this.lk = { st: 0 }; this.qc = { st: 0 }; this.um = null; this.timer = setInterval(() => this.tick(), 300); this.n = 0;
 }
 emit(s) { this.out(s + '\n'); }
 close() { clearInterval(this.timer); this.onDisc(); }
 genSteps(pmin, pmax, rmin, rmax, n) { this.steps = [{ rpm: 0, pulse: 0, mask: 15, done: 0 }]; for (let k = 0; k < n; k++) { const t = k / (n - 1); this.steps.push({ rpm: Math.round(rmin + (rmax - rmin) * t), pulse: Math.round(pmin + (pmax - pmin) * t), mask: 15, done: 0 }); } this.cur = 0; }
 q(rpm, pulse) { if (rpm < 100) return 0; const per = 120000000 / rpm; const eff = Math.max(0, Math.min(pulse, per * 0.8) - 1000); return this.activeN() * (this.cset.qs / 10) * eff / per; }
 activeN() { let n = 0; for (let i = 0; i < this.cyl; i++) if ((this.en >> i) & 1) n++; return n; }
 elapsed() { return ((this.pausedAt || Date.now()) - this.t0) / 1000; }
 pump() { return Math.max(0, Math.min(100, this.base * (0.6 + 0.1 * this.activeN()) / 1.0 + this.ofs)); }
 rx(s) {
  const t = s.trim().split(','); const c = t[0].toUpperCase(); if (!t[0]) return;
  const need = lvlOf(c);
  if (this.busy && !['PING', 'HELLO', 'AUTH', 'LOGOUT', 'STOP', 'RESYES', 'RESNO', 'STATUS', 'TEL', 'WATCH', 'HB'].includes(c)) return this.emit('ERR,BUSY');
  if (need > 0 && this.lvl < need) return this.emit(this.lvl ? 'ERR,PERM' : 'ERR,AUTH');
  const num = (i) => parseInt(t[i], 10);
  const h = this['c_' + c];
  if (h) return h.call(this, t, num);
  this.emit('ERR,CMD');
 }
 c_PING() { this.emit('PONG'); }
 c_HELLO() { this.emit(`HI,3.0,${this.cyl},1,${this.lvl},${this.op ? 1 : 0},2`); }
 c_AUTH(t) { if (t[1] === this.tech) { this.lvl = 2; this.emit('OK,AUTH,2'); } else if (this.op && t[1] === this.op) { this.lvl = 1; this.emit('OK,AUTH,1'); } else { this.fails++; this.emit(this.fails >= 5 ? 'ERR,LOCK,120' : 'ERR,PIN'); } }
 c_PINSET() { this.emit('ERR,LOCAL'); }
 c_LOGOUT() { this.lvl = 0; this.emit('OK'); }
 c_OPPIN(t) { if (/^\d{4,6}$/.test(t[1] || '')) { this.op = t[1]; this.emit('OK'); } else this.emit('ERR,FMT'); }
 c_OPPINCLR() { this.op = ''; this.emit('OK'); }
 c_PINCHG(t) { if (t[1] !== this.tech) return this.emit('ERR,PIN'); if (/^\d{6}$/.test(t[2] || '')) { this.tech = t[2]; this.emit('OK'); } else this.emit('ERR,FMT'); }
 c_TEL(t) { this.tel = t[1] !== '0'; this.emit('OK'); }
 c_WATCH(t) { this.watch = t[1] !== '0'; this.emit('OK'); }
 c_STATUS() { this.stLine(); }
 c_HB() {}
 c_ACK() { this.emit('OK'); }
 c_SENS() { this.emit(`SENS,${this.T * 10},${this.V * 10},${Math.round(this.pump() * 10)},${this.ofs},7`); }
 c_GETCFG() { const c = this.cfg; this.emit(`CFG,${this.cyl},${c.time},${c.mrpm},${c.mpulse},${c.mtime},${c.sinj},${c.srpm},${c.spulse},${c.stime},${c.lrpm},${c.lpulse},${c.lsec},${c.utime},${this.pumpctl}`); }
 c_SET(t, n) { const m = { cyl: 'cyl', time: 'time', mrpm: 'mrpm', mpulse: 'mpulse', mtime: 'mtime', sinj: 'sinj', srpm: 'srpm', spulse: 'spulse', stime: 'stime', lrpm: 'lrpm', lpulse: 'lpulse', lsec: 'lsec', utime: 'utime' }; const k = m[t[1]]; if (!k) return this.emit('ERR,KEY'); if (k === 'cyl') this.cyl = Math.max(1, Math.min(4, n(2))); else this.cfg[k] = n(2); this.emit('OK'); }
 c_PUMPCTL(t) { this.pumpctl = +t[1] ? 1 : 0; this.emit('OK'); }
 c_PUMPOFS(t, n) { if (this.scr !== 6 && this.scr !== 9) return this.emit('ERR,NOTRUN'); this.ofs = Math.max(-30, Math.min(30, n(1))); this.emit('OK'); }
 c_LIVE(t, n) { if (this.scr === 6 && (this.test === 8 || this.test === 4)) { this.rpm = n(1); this.pulse = n(2); this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_STOP() { this.ans = 2; if (this.scr === 6 || this.scr === 7) { this.scr = 8; this.pausedAt = 0; } else if (this.scr === 9) { this.um = null; this.scr = 8; this.emit('UM_END,0'); } else if (this.scr === 5) this.scr = 0; if (this.cal) this.cal = null; this.lk = { st: 0 }; this.qc = { st: 0 }; this.emit('OK'); }
 c_OK() { if (this.scr === 7) { this.t0 += Date.now() - this.pausedAt; this.pausedAt = 0; this.scr = 6; } else if (this.scr === 8) this.scr = 0; else if (this.scr === 5) this.startRun(); this.emit('OK'); }
 c_BACK() { if (this.scr === 6) { this.pausedAt = Date.now(); this.scr = 7; } else if (this.scr === 7) this.scr = 8; else if (this.scr === 8) this.scr = 0; this.emit('OK'); }
 c_RESYES() { if (this.busy) { this.ans = 1; this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_RESNO() { if (this.busy) { this.ans = 2; this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_START(t) {
  const name = (t[1] || '').toUpperCase();
  if (name === 'RES') { this.emit('OK'); return this.runRes(15, 0, () => { this.scr = 5; }); }
  if (!(name in TESTS)) return this.emit('ERR,TEST');
  if (this.scr !== 0) return this.emit('ERR,BUSY');
  this.test = TESTS[name]; this.emit('OK');
  if (name === 'UMAX') return this.startUm();
  if (name === 'CLEAN') return this.runRes(15, 0, () => { this.scr = 5; this.resAt = Date.now(); this.autoRun = true; });
  this.startRun();
 }
 startRun() { const names = { 0: 30, 1: 30, 2: 20, 3: this.cfg.time, 4: this.cfg.mtime, 5: 30, 6: this.cfg.utime, 7: this.cfg.stime, 8: this.cfg.lsec, 9: 30 }; this.total = Math.min(names[this.test] || 30, 60); this.t0 = Date.now(); this.pausedAt = 0; this.scr = 6; this.ofs = 0; this.autoRun = false; this.rpm = this.test === 2 ? 0 : 3000; this.pulse = this.test === 2 ? 0 : 3000; this.mask = this.en; }
 runRes(mask, ph, done) {
  this.busy = true; this.mask = mask; let i = 0; this.ans = 0; this.scr = 5; this.res = { s: [0, 0, 0, 0] };
  const step = () => {
   if (i >= this.cyl) { const st = this.r.map((r, k) => ((this.en >> k) & 1 ? (r < 100 ? 3 : r > 1000 ? 2 : 0) : 1)); this.emit(`RES,${ph},${(1 << this.cyl) - 1},${this.r.join(',')},${st.join(',')}`); this.emit(`RESEN,${this.en}`); this.busy = false; return done(); }
   const k = i; setTimeout(() => {
    if (this.r[k] > 170 && this.r[k] <= 1000 && ((this.en >> k) & 1)) {
     this.ans = 0; this.emit(`RESASK,${k},${this.r[k]}`); const w = setInterval(() => { if (this.ans) { clearInterval(w); if (this.ans === 2) this.en &= ~(1 << k); i++; step(); } }, 150);
    } else { i++; step(); }
   }, 650);
  };
  step();
 }
 startUm() {
  this.um = { i: 0, dirty: -1 }; this.scr = 9; this.emit(`UM_START,${this.cyl},4000,5000,${this.cfg.utime}`);
  this.seq = [[1, 'res'], [2, 'wait'], [3, 5], [4, 'wait'], [5, 6], [6, 6], [7, 'res'], [8, 6], [9, 'wait'], [10, 5], [11, 'wait'], [12, 'ask'], [13, 5], [14, 4], [15, 5], [16, 'res'], [17, 'wait'], [18, 5], [19, 'wait'], [20, 'end']];
  this.umGo(0);
 }
 umGo(i) {
  const [ph, kind] = this.seq[i]; this.um.i = i; this.um.ph = ph; this.ph = ph; this.um.kind = kind; this.t0 = Date.now(); this.total = typeof kind === 'number' ? kind : 0;
  this.emit(`UM,${ph},${typeof kind === 'number' ? kind * 1000 : 0},${this.en}`); this.emit(`PUMPINFO,${ph},${Math.round(this.pump() * 10)},${this.T * 10},${this.V * 10},${this.ofs}`);
  if (kind === 'res') this.runRes(15, [1, 7, 16].indexOf(ph) + 1, () => { this.scr = 9; setTimeout(() => this.umNext(), 900); });
  if (kind === 'end') { this.emit('UM_END,1'); this.scr = 8; this.um = null; }
 }
 umNext() { if (!this.um) return; let i = this.um.i + 1; if (this.seq[this.um.i][0] === 12 && this.um.dirty === 0) i = this.seq.findIndex((x) => x[0] === 20); this.umGo(i); }
 c_NEXT() { if (this.scr === 9 && this.um && ['wait'].includes(this.um.kind)) { this.umNext(); this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_DIRTY(t, n) { if (this.scr === 9 && this.um && this.um.kind === 'ask') { this.um.dirty = n(1) & 15; this.emit('OK'); this.umNext(); } else this.emit('ERR,NOTRUN'); }
 c_GETCS() { const c = this.cset; this.emit('CSET,' + ['qs', 'd0', 'd1', 'd2', 'd3', 'd4', 'vref', 'tref', 'vk', 'tmax', 'pmax', 'pmin', 'dhs', 'ptarget', 'qctol', 'leak', 'smooth', 'qcstep'].map((k) => c[k]).join(',')); }
 c_SETCS(t, n) { ['qs', 'd0', 'd1', 'd2', 'd3', 'd4', 'vref', 'tref', 'vk', 'tmax', 'pmax', 'pmin', 'dhs', 'ptarget', 'qctol', 'leak', 'smooth', 'qcstep'].forEach((k, i) => { this.cset[k] = n(i + 1); }); this.emit('OK'); this.c_GETCS(); }
 c_VCAL() { this.emit('OK,1000'); }
 c_CALFAC() { this.pts = []; this.genSteps(1500, 8000, 1000, 6000, 12); this.emit('OK'); }
 c_CALFIN() { this.emit('OK'); }
 c_PTS() { this.pts.sort((a, b) => a.q - b.q); this.pts.forEach((p, i) => this.emit(`PT,${i},${Math.round(p.q * 100)},${Math.round(p.pct * 100)},${p.v},${p.step},1,${p.n || 0}`)); this.emit('PTS_END,' + this.pts.length); }
 c_TBLGET() { const P = this.pts; if (!P.length) return this.emit('TBL_END,0,0'); const q0 = P[0].q, q1 = P[P.length - 1].q; for (let i = 0; i < 64; i++) { const q = q0 + (q1 - q0) * i / 63; let k = 0; while (k < P.length - 2 && q > P[k + 1].q) k++; const a = P[k], b = P[Math.min(k + 1, P.length - 1)]; const f = b.q === a.q ? 0 : (q - a.q) / (b.q - a.q); this.emit(`TB,${i},${Math.round(q * 100)},${Math.round((a.pct + (b.pct - a.pct) * f) * 100)}`); } this.emit('TBL_END,64,1'); }
 c_PTADD(t, n) { this.pts.push({ q: n(1) / 100, pct: n(2) / 100, v: n(3) || 125, step: 255, n: this.activeN() }); this.emit('OK'); }
 c_PTSET(t, n) { const p = this.pts[n(1)]; if (!p) return this.emit('ERR,RANGE'); p.q = n(2) / 100; p.pct = n(3) / 100; this.emit('OK'); }
 c_PTDEL(t, n) { this.pts.splice(n(1), 1); this.emit('OK'); }
 c_PTCLR() { this.pts = []; this.emit('OK'); }
 c_STP() { this.steps.forEach((s, i) => this.emit(`SP,${i},${s.rpm},${s.pulse},${s.mask},${s.done}`)); this.emit(`STP_END,${this.steps.length},${this.cur}`); }
 c_STPSET(t, n) { const s = this.steps[n(1)]; if (!s || !n(1)) return this.emit('ERR,RANGE'); s.rpm = n(2); s.pulse = n(3); this.emit('OK'); }
 c_STPADD(t, n) { if (this.steps.length >= 100) return this.emit('ERR,FULL'); this.steps.push({ rpm: n(1), pulse: n(2), mask: 15, done: 0 }); this.emit('OK'); }
 c_STPDEL(t, n) { if (!n(1) || n(1) >= this.steps.length) return this.emit('ERR,RANGE'); this.steps.splice(n(1), 1); this.emit('OK'); }
 c_STPGEN(t, n) { this.genSteps(n(1), n(2), n(3), n(4), n(5)); this.emit('OK,' + this.steps.length); }
 c_GRID() { const g = this.grid; this.emit(`GA,${g.v.join(',')},${g.t.join(',')}`); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.emit(`GF,${i},${j},${g.f[i][j]},${g.fl[i][j]}`); this.emit('GRID_END'); }
 c_GRIDSET(t, n) { this.grid.f[n(1)][n(2)] = n(3); this.grid.fl[n(1)][n(2)] = 1; this.emit('OK'); }
 c_GRIDAX(t, n) { this.grid.v = [n(1), n(2), n(3)]; this.grid.t = [n(4), n(5), n(6)]; this.emit('OK'); }
 // ---- کالیبراسیون
 c_CALSTART(t, n) { if (this.scr !== 0) return this.emit('ERR,BUSY'); this.emit('OK'); this.runRes(15, 0, () => { this.scr = 10; this.cal = { mode: 1, idx: t[1] ? n(1) : this.cur, pct: 40, dir: 1, last: Date.now(), paused: false }; }); }
 c_CALGRID() { this.emit('OK'); this.scr = 10; this.cal = { mode: 2, idx: 0, pct: 40, dir: 1, last: Date.now(), paused: false, gn: 0 }; }
 c_CALSTOP() { this.cal = null; this.scr = 0; this.emit('OK'); }
 c_CALNEXT() { if (this.cal && this.cal.idx < this.steps.length - 1) { this.cal.idx++; this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALPREV() { if (this.cal && this.cal.idx > 0) { this.cal.idx--; this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALREPEAT() { if (this.cal) { this.cal.last = Date.now(); this.cal.paused = false; this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALGOTO(t, n) { if (this.cal && n(1) < this.steps.length) { this.cal.idx = n(1); this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALPCT(t, n) { if (!this.cal) return this.emit('ERR,NOTRUN'); if (this.cal.paused) return this.emit('ERR,PAUSED'); this.cal.dir = n(1) / 10 > this.cal.pct ? 1 : -1; this.cal.pct = Math.max(0, Math.min(100, n(1) / 10)); this.cal.last = Date.now(); this.emit('OK'); }
 c_CALADJ(t, n) { if (!this.cal) return this.emit('ERR,NOTRUN'); if (this.cal.paused) return this.emit('ERR,PAUSED'); const d = n(1) / 10; this.cal.dir = d > 0 ? 1 : -1; this.cal.pct = Math.max(0, Math.min(100, this.cal.pct + d)); this.cal.last = Date.now(); this.emit('OK'); }
 c_CALREC(t) { const c = this.cal; if (!c) return this.emit('ERR,REC,13'); const stab = (Date.now() - c.last) / 1000; if (stab < 3) return this.emit('ERR,REC,1'); if (c.dir < 0 && t[1] !== '1') return this.emit('ERR,REC,7'); const s = this.steps[c.idx]; const q = this.q(s.rpm, s.pulse); this.pts = this.pts.filter((p) => p.step !== c.idx); this.pts.push({ q, pct: c.pct, v: 125, step: c.idx, n: this.activeN() }); s.done = 1; this.emit(`CALSAVED,${c.idx},${Math.round(q * 10)},${Math.round(c.pct * 10)},125`); this.emit('OK'); if (c.idx < this.steps.length - 1) { c.idx++; c.last = Date.now(); c.dir = 1; c.pct = Math.max(0, c.pct - 3); this.cur = c.idx; } else { this.cal = null; this.scr = 0; } }
 // ---- تست‌ها
 c_LEAKGO() { if (this.scr === 6 && this.test === 2) { this.scr = 14; this.lk = { st: 1, t0: Date.now(), p1: this.cset.ptarget, p2: this.cset.ptarget }; this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_LEAKP1(t, n) { this.lk.p1 = n(1); this.emit('OK'); }
 c_LEAKP2(t, n) { this.lk.p2 = n(1); this.emit('OK'); }
 c_LEAKOK() { if (this.lk.st === 2) { this.lk.st = 3; const d = Math.max(0, this.lk.p1 - this.lk.p2); this.lk.pass = d <= this.cset.leak ? 1 : 0; this.emit(`LKRES,${this.lk.p1},${this.lk.p2},${d},${this.lk.pass}`); } else if (this.lk.st === 3) { this.lk = { st: 0 }; this.scr = 0; } this.emit('OK'); }
 c_LEAKX() { this.lk = { st: 0 }; this.scr = 0; this.emit('OK'); }
 c_QCSTART() { if (!this.pts.length) return this.emit('ERR,NOCAL'); this.scr = 13; this.qc = { st: 1, reading: this.cset.ptarget, t0: Date.now() }; this.emit('OK'); }
 c_QCP(t, n) { this.qc.reading = n(1); this.emit('OK'); }
 c_QCOK() { if (this.qc.st === 1) this.qc.st = 2; else if (this.qc.st === 2) { this.qc.st = 3; this.qc.diff = this.qc.reading - this.cset.ptarget; this.qc.bad = Math.abs(this.qc.diff) > this.cset.qctol ? 1 : 0; this.emit(`QCRES,${this.qc.reading},${this.cset.ptarget},${this.qc.diff},${this.qc.bad}`); } else { this.qc = { st: 0 }; this.scr = 0; } this.emit('OK'); }
 stLine() { this.emit(`ST,${Math.round(this.V * 10)},${Math.round(this.T * 10)},${Math.round(this.pump() * 10)},${Math.round(this.q(this.rpm, this.pulse) * 10)},0,${1 | 2 | 8 | 16 | (this.lvl >= 2 ? 128 : 0) | 64 | (this.pumpctl ? 4 : 0)},${this.scr}`); }
 tick() {
  this.n++;
  this.V = 12.5 + Math.sin(this.n / 9) * 0.15; this.T = 35 + Math.sin(this.n / 40) * 0.4 + (this.scr === 6 ? Math.min(6, this.elapsed() / 10) : 0);
  if (this.scr === 5 && this.autoRun && Date.now() - this.resAt > 2500) this.startRun();
  let rem = 0;
  if (this.scr === 6 || this.scr === 7) { rem = Math.max(0, Math.ceil(this.total - this.elapsed())); if (this.scr === 6 && rem <= 0) { this.scr = 8; } }
  if (this.scr === 9 && this.um && typeof this.um.kind === 'number') { rem = Math.max(0, Math.ceil(this.total - this.elapsed())); if (rem <= 0) this.umNext(); }
  if (this.scr === 14 && this.lk.st === 1) { const e = (Date.now() - this.lk.t0) / 1000; this.lk.rem = Math.max(0, Math.ceil(10 - e)); if (e >= 10) this.lk.st = 2; }
  if (this.lvl >= 1 && this.tel) { const run = (this.scr === 6 || (this.scr === 9 && this.um && typeof this.um.kind === 'number')); this.emit(`T,${this.scr},${this.test},${this.ph},${run ? this.rpm : 0},${run ? this.pulse : 0},${rem},${this.en},${Math.round((run ? this.pump() : 0) * 10)},${this.ofs},${Math.round(this.T * 10)},${Math.round(this.V * 10)}`); }
  if (this.lvl >= 1 && this.watch && this.n % 2 === 0) { this.stLine(); if (this.cal) this.calLine(); if (this.lk.st) this.emit(`LK,${this.lk.st},${this.lk.rem || 0},${this.lk.p1},${this.lk.p2},${this.lk.pass || 0}`); if (this.qc.st) this.emit(`QC,${this.qc.st},${this.qc.reading},${this.cset.ptarget},${this.qc.diff || 0},${this.qc.bad || 0}`); }
  if (this.scr === 13 && this.qc.st && Date.now() - this.qc.t0 > 60000) { this.qc = { st: 0 }; this.scr = 0; }
 }
 calLine() { const c = this.cal, s = this.steps[c.idx]; const stab = Math.floor((Date.now() - c.last) / 1000); this.emit(`CS,${c.mode},${c.idx},${c.mode === 2 ? 3 : this.steps.length},${s.rpm},${s.pulse},${Math.round(this.q(s.rpm, s.pulse) * 10)},${Math.round(c.pct * 10)},${stab},${c.dir < 0 ? 1 : 0},${c.dir},${c.paused ? 1 : 0},${c.gn || 0},${s.done}`); }
}
export const SimDevice = { open(onText, onDisc) { const d = new Sim(onText, onDisc); window.__sim = d; return Promise.resolve({ write: (s) => { setTimeout(() => d.rx(s), 30); return Promise.resolve(); }, close: () => d.close() }); } };
