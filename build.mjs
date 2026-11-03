// بسته‌بندی فایل‌های وب به پوشه‌ی www (esbuild)
import { build } from 'esbuild';
import fs from 'node:fs';
const fg = '@capawesome-team/capacitor-android-foreground-service';
const haveFg = fs.existsSync(`node_modules/${fg}`);
if (!haveFg) console.warn('هشدار: افزونه‌ی سرویس پس‌زمینه نصب نشده؛ بدون آن ساخته می‌شود.');
fs.rmSync('www', { recursive: true, force: true });
fs.mkdirSync('www');
await build({
  entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', target: ['chrome90'], outfile: 'www/app.js',
  alias: haveFg ? {} : { [fg]: './stub-fg.js' }, logLevel: 'info',
});
fs.copyFileSync('index.html', 'www/index.html');
fs.copyFileSync('app.css', 'www/app.css');
console.log('www آماده است');
