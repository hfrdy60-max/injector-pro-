// ذخیره‌ی داده‌های برنامه (مشتری، خودرو، کارها، تنظیمات) به‌صورت محلی و آفلاین
const KEY = 'injpro.v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let D = { customers: [], vehicles: [], jobs: [], settings: { theme: 'dark', vibrate: true, notify: true }, current: { customerId: null, vehicleId: null } };
try { const s = localStorage.getItem(KEY); if (s) D = Object.assign(D, JSON.parse(s)); } catch (e) { /* */ }
export const Data = () => D;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { console.warn(e); } }
export const customer = (id) => D.customers.find((c) => c.id === id);
export const vehicle = (id) => D.vehicles.find((v) => v.id === id);
export function addCustomer(name, phone, note) { const c = { id: uid(), name, phone, note }; D.customers.unshift(c); save(); return c; }
export function addVehicle(customerId, plate, model, cyl) { const v = { id: uid(), customerId, plate, model, cyl: +cyl || 4 }; D.vehicles.unshift(v); save(); return v; }
export function delCustomer(id) { D.customers = D.customers.filter((c) => c.id !== id); D.vehicles = D.vehicles.filter((v) => v.customerId !== id); if (D.current.customerId === id) D.current = { customerId: null, vehicleId: null }; save(); }
export function delVehicle(id) { D.vehicles = D.vehicles.filter((v) => v.id !== id); if (D.current.vehicleId === id) D.current.vehicleId = null; save(); }
export function setCurrent(customerId, vehicleId) { D.current = { customerId, vehicleId }; save(); }
export function addJob(j) { D.jobs.unshift(j); if (D.jobs.length > 500) D.jobs.length = 500; save(); return j; }
export function delJob(id) { D.jobs = D.jobs.filter((j) => j.id !== id); save(); }
export function exportAll() { return JSON.stringify({ fmt: 'injpro-data-v1', date: new Date().toISOString(), customers: D.customers, vehicles: D.vehicles, jobs: D.jobs }, null, 1); }
export function importAll(txt) { const o = JSON.parse(txt); if (o.fmt !== 'injpro-data-v1') throw new Error('قالب فایل ناشناخته'); D.customers = o.customers || []; D.vehicles = o.vehicles || []; D.jobs = o.jobs || []; save(); }
