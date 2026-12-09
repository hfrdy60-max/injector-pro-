// INJECTOR PRO firmware 4.1 / BLE protocol v2 simulator.
const L0 = ['PING', 'HELLO', 'AUTH', 'LOGOUT', 'STOP', 'LEAKX', 'PINSET'];
const L1 = ['STATUS', 'TEL', 'WATCH', 'GETCFG', 'SENS', 'START', 'LIVE', 'NEXT', 'DIRTY', 'PUMPOFS', 'SET', 'OK', 'BACK', 'HB', 'ACK', 'LEAKGO', 'LEAKP1', 'LEAKP2', 'LEAKOK'];
const TESTS = { FULL: 0, LEAK: 1, CLEAN: 2, MANUAL: 3, ULTRA: 4, SINGLE: 5, UMAX: 6 };
const lvlOf = (c) => (L0.includes(c) ? 0 : L1.includes(c) ? 1 : 2);
export class Sim {
 constructor(out, onDisc) {
  this.out = out; this.onDisc = onDisc; this.lvl = 0; this.tech = '123456'; this.op = '1234'; this.cyl = 4; this.pumpctl = 1;
  this.cfg = { time: 60, mrpm: 1500, mpulse: 3000, mtime: 60, sinj: 1, srpm: 1500, spulse: 3000, stime: 60, utime: 120 }; this.smask = 1;
  this.scr = 0; this.test = 0; this.ph = 0; this.total = 0; this.t0 = 0; this.pausedAt = 0; this.rpm = 0; this.pulse = 0; this.mask = 15; this.ofs = 0; this.base = 50; this.resFromWash = false; this.resMeasured = false; this.resAbort = false;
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
  if (this.busy && !['PING', 'HELLO', 'AUTH', 'LOGOUT', 'STOP', 'STATUS', 'TEL', 'WATCH', 'HB'].includes(c)) return this.emit('ERR,BUSY');
  if (need > 0 && this.lvl < need) return this.emit(this.lvl ? 'ERR,PERM' : 'ERR,AUTH');
  const num = (i) => parseInt(t[i], 10);
  const h = this['c_' + c];
  if (h) return h.call(this, t, num);
  this.emit('ERR,CMD');
 }
 c_PING() { this.emit('PONG'); }
 c_HELLO() { this.emit(`HI,4.1-dev,${this.cyl},1,${this.lvl},${this.op ? 1 : 0},2`); }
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
 c_SENS() { this.emit(`SENS,${this.T * 10},${this.V * 10},${Math.round(this.pump() * 10)},${this.ofs},${(this.pts.length ? 3 : 0) | (this.pumpctl ? 4 : 0) | 8 | 16}`); }
 c_GETCFG() { const c = this.cfg; this.emit(`CFG,${this.cyl},${c.time},${c.mrpm},${c.mpulse},${c.mtime},${c.sinj},${c.srpm},${c.spulse},${c.stime},${c.utime},${this.pumpctl}`); this.emit(`SGMASK,${this.smask}`); }
 c_SET(t, n) { const m = { cyl: 'cyl', time: 'time', mrpm: 'mrpm', mpulse: 'mpulse', mtime: 'mtime', sinj: 'sinj', srpm: 'srpm', spulse: 'spulse', stime: 'stime', utime: 'utime' }; const k = m[t[1]]; if (!k) return this.emit('ERR,KEY'); if (k === 'cyl') this.cyl = Math.max(1, Math.min(4, n(2))); else this.cfg[k] = n(2); if (k === 'sinj') this.smask = 1 << (Math.max(1, Math.min(this.cyl, n(2))) - 1); this.emit('OK'); }
 c_PUMPCTL(t) { this.pumpctl = +t[1] ? 1 : 0; this.emit('OK'); }
 c_PUMPOFS(t, n) { if (this.scr !== 5 && this.scr !== 8) return this.emit('ERR,NOTRUN'); this.ofs = Math.max(-30, Math.min(30, n(1))); this.emit('OK'); }
 c_LIVE(t, n) { if (this.scr === 5 && this.test === 3) { this.rpm = n(1); this.pulse = n(2); this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_STOP() {
  if (this.scr === 8) { this.um = null; this.scr = 7; this.emit('UM_END,0'); }
  else if (this.scr === 4) { this.resAbort = true; this.scr = 0; this.resFromWash = false; }
  else if ([5, 6, 9, 12, 13, 14].includes(this.scr)) this.scr = 7;
  this.resAbort = true; this.busy = false; this.resFromWash = false;
  if (this.cal) this.cal = null; this.lk = { st: 0 }; this.qc = { st: 0 }; this.emit('OK');
 }
 c_OK() {
  if (this.scr === 6) { this.t0 += Date.now() - this.pausedAt; this.pausedAt = 0; this.scr = 5; }
  else if (this.scr === 7) this.scr = 0;
  this.emit('OK');
 }
 c_BACK() {
  if (this.scr === 5) { this.pausedAt = Date.now(); this.scr = 6; }
  else if (this.scr === 4 && !this.busy && !this.resFromWash) this.scr = 0;
  else if (this.scr === 6) { this.scr = 7; this.resFromWash = false; }
  else if (this.scr === 7) this.scr = 0;
  this.emit('OK');
 }
 c_START(t) {
  const name = (t[1] || '').toUpperCase();
  if (this.scr !== 0) return this.emit('ERR,BUSY');
  if (name === 'RES') {
   this.resFromWash = false; this.scr = 4; this.emit('OK');
   this.runRes((1 << this.cyl) - 1, 0, () => { this.scr = 4; });
   return;
  }
  if (!(name in TESTS)) return this.emit('ERR,TEST');
  this.test = TESTS[name]; this.emit('OK');
  if (name === 'UMAX') return this.startUm();
  if (name === 'LEAK') {
   if (!this.resMeasured || !(this.en & ((1 << this.cyl) - 1))) return;
   this.startRun(); return;
  }
  this.resFromWash = true; this.scr = 4;
  this.runRes((1 << this.cyl) - 1, 0, () => {
   this.scr = 4;
   setTimeout(() => {
    if (this.scr === 4 && this.resFromWash) { this.resFromWash = false; this.startRun(); }
   }, 1000);
  });
 }
 startRun() {
  const names = { 0: 15, 1: 10, 2: this.cfg.time, 3: this.cfg.mtime, 4: this.cfg.utime, 5: this.cfg.stime };
  this.total = Math.max(1, Math.min(names[this.test] ?? 30, 60));
  this.t0 = Date.now(); this.pausedAt = 0; this.scr = 5; this.ofs = 0;
  this.rpm = this.test === 1 ? 0 : this.test === 3 ? this.cfg.mrpm : this.test === 5 ? this.cfg.srpm : 3000;
  this.pulse = this.test === 1 ? 0 : this.test === 3 ? this.cfg.mpulse : this.test === 5 ? this.cfg.spulse : this.test === 4 ? 20000 : 3000;
  this.mask = this.test === 5 ? this.smask : this.en;
 }
 runRes(mask, ph, done) {
  this.busy = true; this.resAbort = false; this.mask = mask & ((1 << this.cyl) - 1); let i = 0;
  const requested = this.mask;
  const step = () => {
   if (this.resAbort) { this.busy = false; return; }
   if (i >= this.cyl) {
    const st = this.r.map((r, k) => !(requested & (1 << k)) ? 1 : r < 90 ? 3 : r > 1000 ? 2 : r > 170 ? 1 : 0);
    let healthy = this.en;
    for (let k = 0; k < this.cyl; k++) if (requested & (1 << k)) { if (st[k] === 0) healthy |= (1 << k); else healthy &= ~(1 << k); }
    this.en = healthy; this.resMeasured = true;
    this.emit(`RES,${ph},${requested},${this.r.join(',')},${st.join(',')}`);
    this.emit(`RESEN,${this.en}`);
    this.busy = false; return done();
   }
   setTimeout(() => { i++; step(); }, 250);
  };
  step();
 }
 startUm() {
  this.um = { ph: 0, dirty: 0, kind: 'res' }; this.scr = 8;
  this.emit(`UM_START,${this.cyl},4000,5000,6`);
  this.umGo(1);
 }
 umGo(ph) {
  if (!this.um) return;
  const plan = { 1: 'res', 2: 1, 3: 5, 4: 4, 5: 6, 6: 6, 7: 'res', 8: 6, 9: 'wait', 10: 4, 11: 'ask', 12: 6, 13: 6, 14: 'res', 15: 'wait', 16: 4, 17: 'end' };
  const kind = plan[ph]; this.um.ph = ph; this.um.kind = kind; this.ph = ph; this.t0 = Date.now(); this.total = typeof kind === 'number' ? kind : 0;
  this.emit(`UM,${ph},${typeof kind === 'number' ? kind * 1000 : 0},${this.en}`);
  this.emit(`PUMPINFO,${ph},${Math.round(this.pump() * 10)},${Math.round(this.T * 10)},${Math.round(this.V * 10)},${this.ofs}`);
  if (kind === 'res') {
   const rph = ph === 1 ? 1 : ph === 7 ? 2 : 3;
   this.runRes(this.en || ((1 << this.cyl) - 1), rph, () => setTimeout(() => this.umNext(), 400));
  } else if (kind === 'end') { this.emit('UM_END,1'); this.scr = 7; this.um = null; }
 }
 umNext() {
  if (!this.um) return;
  const ph = this.um.ph;
  let next = ({ 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 10: 11, 12: 13, 13: 14, 14: 15, 15: 16, 16: 17 })[ph];
  if (ph === 11) next = this.um.dirty === 0 ? 14 : 12;
  if (next) this.umGo(next);
 }
 c_NEXT() { if (this.scr === 8 && this.um && this.um.kind === 'wait') { this.umNext(); this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_DIRTY(t, n) { if (this.scr === 8 && this.um && this.um.kind === 'ask') { this.um.dirty = n(1) & 15; this.emit('OK'); this.umNext(); } else this.emit('ERR,NOTRUN'); }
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
 c_CALSTART(t, n) { if (this.scr !== 0) return this.emit('ERR,BUSY'); this.emit('OK'); this.runRes((1 << this.cyl) - 1, 0, () => { this.scr = 9; this.cal = { mode: 1, idx: t[1] ? n(1) : this.cur, pct: 40, dir: 1, last: Date.now(), paused: false }; }); }
 c_CALGRID() { this.emit('OK'); this.scr = 9; this.cal = { mode: 2, idx: 0, pct: 40, dir: 1, last: Date.now(), paused: false, gn: 0 }; }
 c_CALSTOP() { this.cal = null; this.scr = 0; this.emit('OK'); }
 c_CALNEXT() { if (this.cal && this.cal.idx < this.steps.length - 1) { this.cal.idx++; this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALPREV() { if (this.cal && this.cal.idx > 0) { this.cal.idx--; this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALREPEAT() { if (this.cal) { this.cal.last = Date.now(); this.cal.paused = false; this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALGOTO(t, n) { if (this.cal && n(1) < this.steps.length) { this.cal.idx = n(1); this.cal.last = Date.now(); this.emit('OK'); } else this.emit('ERR,NA'); }
 c_CALPCT(t, n) { if (!this.cal) return this.emit('ERR,NOTRUN'); if (this.cal.paused) return this.emit('ERR,PAUSED'); this.cal.dir = n(1) / 10 > this.cal.pct ? 1 : -1; this.cal.pct = Math.max(0, Math.min(100, n(1) / 10)); this.cal.last = Date.now(); this.emit('OK'); }
 c_CALADJ(t, n) { if (!this.cal) return this.emit('ERR,NOTRUN'); if (this.cal.paused) return this.emit('ERR,PAUSED'); const d = n(1) / 10; this.cal.dir = d > 0 ? 1 : -1; this.cal.pct = Math.max(0, Math.min(100, this.cal.pct + d)); this.cal.last = Date.now(); this.emit('OK'); }
 c_CALREC(t) { const c = this.cal; if (!c) return this.emit('ERR,REC,13'); const stab = (Date.now() - c.last) / 1000; if (stab < 3) return this.emit('ERR,REC,1'); if (c.dir < 0 && t[1] !== '1') return this.emit('ERR,REC,7'); const s = this.steps[c.idx]; const q = this.q(s.rpm, s.pulse); this.pts = this.pts.filter((p) => p.step !== c.idx); this.pts.push({ q, pct: c.pct, v: 125, step: c.idx, n: this.activeN() }); s.done = 1; this.emit(`CALSAVED,${c.idx},${Math.round(q * 10)},${Math.round(c.pct * 10)},125`); this.emit('OK'); if (c.idx < this.steps.length - 1) { c.idx++; c.last = Date.now(); c.dir = 1; c.pct = Math.max(0, c.pct - 3); this.cur = c.idx; } else { this.cal = null; this.scr = 0; } }
 // ---- تست‌ها
 c_LEAKGO() { this.emit('ERR,DISABLED'); }
 c_LEAKP1() { this.emit('ERR,DISABLED'); }
 c_LEAKP2() { this.emit('ERR,DISABLED'); }
 c_LEAKOK() { if (this.scr === 5 && this.test === 1) this.emit('OK'); else this.emit('ERR,NOTRUN'); }
 c_LEAKX() { if (this.scr === 5 && this.test === 1) { this.scr = 7; this.emit('OK'); } else this.emit('ERR,NOTRUN'); }
 c_QCSTART() { if (!this.pts.length) return this.emit('ERR,NOCAL'); this.scr = 12; this.qc = { st: 1, reading: this.cset.ptarget, t0: Date.now() }; this.emit('OK'); }
 c_QCP(t, n) { this.qc.reading = n(1); this.emit('OK'); }
 c_QCOK() { if (this.qc.st === 1) this.qc.st = 2; else if (this.qc.st === 2) { this.qc.st = 3; this.qc.diff = this.qc.reading - this.cset.ptarget; this.qc.bad = Math.abs(this.qc.diff) > this.cset.qctol ? 1 : 0; this.emit(`QCRES,${this.qc.reading},${this.cset.ptarget},${this.qc.diff},${this.qc.bad}`); } else { this.qc = { st: 0 }; this.scr = 0; } this.emit('OK'); }
 stLine() { const flags = 16 | 64 | (this.lvl >= 2 ? 128 : 0) | (this.pumpctl ? 4 : 0) | (this.pts.length ? 8 : 0) | 1024; this.emit(`ST,${Math.round(this.V * 10)},${Math.round(this.T * 10)},${Math.round(this.pump() * 10)},${Math.round(this.q(this.rpm, this.pulse) * 10)},0,${flags},${this.scr}`); }
 tick() {
  this.n++;
  this.V = 12.5 + Math.sin(this.n / 9) * 0.15;
  this.T = 35 + Math.sin(this.n / 40) * 0.4 + (this.scr === 5 ? Math.min(6, this.elapsed() / 10) : 0);
  let rem = 0;
  if (this.scr === 5 || this.scr === 6) {
   rem = Math.max(0, Math.ceil(this.total - this.elapsed()));
   if (this.scr === 5 && rem <= 0) this.scr = 7;
  }
  if (this.scr === 8 && this.um && typeof this.um.kind === 'number') {
   rem = Math.max(0, Math.ceil(this.total - this.elapsed()));
   if (rem <= 0) this.umNext();
  }
  if (this.lvl >= 1 && this.tel) {
   const run = this.scr === 5 || (this.scr === 8 && this.um && typeof this.um.kind === 'number');
   this.emit(`T,${this.scr},${this.test},${this.ph},${run ? this.rpm : 0},${run ? this.pulse : 0},${rem},${this.en},${Math.round((run ? this.pump() : 0) * 10)},${this.ofs},${Math.round(this.T * 10)},${Math.round(this.V * 10)}`);
  }
  if (this.lvl >= 1 && this.watch && this.n % 2 === 0) {
   this.stLine();
   if (this.cal) this.calLine();
   if (this.qc.st) this.emit(`QC,${this.qc.st},${this.qc.reading},${this.cset.ptarget},${this.qc.diff || 0},${this.qc.bad || 0}`);
  }
  if (this.scr === 12 && this.qc.st && Date.now() - this.qc.t0 > 60000) { this.qc = { st: 0 }; this.scr = 0; }
 }
  calLine() { const c = this.cal, s = this.steps[c.idx]; const stab = Math.floor((Date.now() - c.last) / 1000); this.emit(`CS,${c.mode},${c.idx},${c.mode === 2 ? 3 : this.steps.length},${s.rpm},${s.pulse},${Math.round(this.q(s.rpm, s.pulse) * 10)},${Math.round(c.pct * 10)},${stab},${c.dir < 0 ? 1 : 0},${c.dir},${c.paused ? 1 : 0},${c.gn || 0},${s.done}`); }
}
export const SimDevice = { open(onText, onDisc) { const d = new Sim(onText, onDisc); window.__sim = d; return Promise.resolve({ write: (s) => { setTimeout(() => d.rx(s), 30); return Promise.resolve(); }, close: () => d.close() }); } };
