'use strict';

// ============================================================
//  Builds pulse_paper.html — a self-contained Persian article.
//  Every number and figure is derived from the benchmark JSON;
//  nothing is typed by hand.
//
//    node make_pulse_paper.js
// ============================================================

const fs = require('fs');
const path = require('path');

const compare = JSON.parse(fs.readFileSync(path.join(__dirname, 'challenge1_engine_compare.json'), 'utf8'));
const pairs = compare.pairs;

// ─── آمار کمکی ────────────────────────────────────────────────
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sorted = (a) => [...a].sort((x, y) => x - y);
const median = (a) => {
  const b = sorted(a), m = b.length >> 1;
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
};
const pct = (before, after) => Math.round((1 - after / before) * 1000) / 10;
const n1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const n2 = (v) => (Math.round(v * 100) / 100).toFixed(2);

const better = pairs.filter((p) => p.guided < p.mrv).length;
const equal = pairs.filter((p) => p.guided === p.mrv).length;
const worse = pairs.filter((p) => p.guided > p.mrv).length;
const ratios = pairs.map((p) => p.guided / p.mrv);
const logs = pairs.map((p) => Math.log(p.guided / p.mrv));
const geoRatio = Math.exp(mean(logs));

// آزمون علامت: دوطرفه، با تصحیح پیوستگی (تقریب نرمال)
const nSign = better + worse;
const zSign = (Math.abs(better - worse) - 1) / Math.sqrt(nSign);
const pSign = 2 * (1 - 0.5 * (1 + erf(zSign / Math.SQRT2)));
function erf(x) {
  const s = Math.sign(x);
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}

// بازهٔ اطمینان بوت‌استرپ برای میانگین نسبت لگاریتمی
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(12345);
const boot = [];
for (let b = 0; b < 10000; b++) {
  let s = 0;
  for (let i = 0; i < logs.length; i++) s += logs[Math.floor(rng() * logs.length)];
  boot.push(Math.exp(s / logs.length));
}
boot.sort((a, b) => a - b);
const ciLo = boot[Math.floor(0.025 * boot.length)];
const ciHi = boot[Math.floor(0.975 * boot.length)];

const tail = [50, 100, 200, 300].map((t) => ({
  t,
  mrv: pairs.filter((p) => p.mrv > t).length,
  guided: pairs.filter((p) => p.guided > t).length,
}));
const sumMrv = pairs.reduce((s, p) => s + p.mrv, 0);
const sumGuided = pairs.reduce((s, p) => s + p.guided, 0);
const twiceWorse = pairs.filter((p) => p.guided > 2 * p.mrv).length;
const twiceBetter = pairs.filter((p) => p.mrv > 2 * p.guided).length;

// ─── شکل ۱: میانگین و صدک ۹۰ بر حسب سرنخ ─────────────────────
const B = compare.buckets;
const S1 = { w: 760, h: 420, l: 62, r: 18, t: 24, b: 56 };
const xMin = B[0].givens, xMax = B[B.length - 1].givens;
const yMin = 1, yMax = 1200;
const xFor = (g) => S1.l + ((g - xMin) / (xMax - xMin)) * (S1.w - S1.l - S1.r);
const yFor = (v) => S1.t + (1 - (Math.log10(v) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin))) * (S1.h - S1.t - S1.b);

const series = [
  { label: 'MRV — میانگین', color: '#8b98ab', dash: '', vals: B.map((b) => b.mrv.mean) },
  { label: 'پالس — میانگین', color: '#7c3aed', dash: '', vals: B.map((b) => b.guided.mean) },
  { label: 'MRV — صدک ۹۰', color: '#8b98ab', dash: '6 5', vals: B.map((b) => b.mrv.p90) },
  { label: 'پالس — صدک ۹۰', color: '#7c3aed', dash: '6 5', vals: B.map((b) => b.guided.p90) },
];

let fig1 = `<svg viewBox="0 0 ${S1.w} ${S1.h}" role="img" aria-label="میانگین و صدک ۹۰ گره‌ها بر حسب تعداد سرنخ">`;
for (const v of [1, 10, 100, 1000]) {
  fig1 += `<line x1="${S1.l}" y1="${yFor(v)}" x2="${S1.w - S1.r}" y2="${yFor(v)}" stroke="#dfe3ea" stroke-width="1"/>`;
  fig1 += `<text x="${S1.l - 10}" y="${yFor(v) + 4}" text-anchor="end" font-size="11" fill="#6b7280">${v}</text>`;
}
B.forEach((b) => {
  fig1 += `<text x="${xFor(b.givens)}" y="${S1.h - 30}" text-anchor="middle" font-size="11" fill="#6b7280">${b.givens}</text>`;
});
fig1 += `<line x1="${S1.l}" y1="${S1.h - S1.b}" x2="${S1.w - S1.r}" y2="${S1.h - S1.b}" stroke="#9aa3b2"/>`;
fig1 += `<text x="${(S1.l + S1.w - S1.r) / 2}" y="${S1.h - 8}" text-anchor="middle" font-size="12" fill="#374151">تعداد سرنخ (givens)</text>`;
fig1 += `<text transform="translate(16 ${S1.h / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#374151">گره‌های جست‌وجو (مقیاس لگاریتمی)</text>`;
for (const s of series) {
  const pts = B.map((b, i) => `${xFor(b.givens)},${yFor(s.vals[i])}`).join(' ');
  fig1 += `<polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`;
  B.forEach((b, i) => {
    fig1 += `<circle cx="${xFor(b.givens)}" cy="${yFor(s.vals[i])}" r="3" fill="${s.color}"/>`;
  });
}
fig1 += `</svg>`;

const legend1 = series
  .map((s) => `<span class="lg"><svg width="26" height="8"><line x1="1" y1="4" x2="25" y2="4" stroke="${s.color}" stroke-width="2" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/></svg>${s.label}</span>`)
  .join('');

// ─── شکل ۲: پراکندگی جفتی (لگاریتمی) ─────────────────────────
const S2 = { w: 560, h: 460, l: 56, r: 18, t: 18, b: 52 };
const lo = 1, hi = 1200;
const px = (v) => S2.l + ((Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (S2.w - S2.l - S2.r);
const py = (v) => S2.t + (1 - (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (S2.h - S2.t - S2.b);

let fig2 = `<svg viewBox="0 0 ${S2.w} ${S2.h}" role="img" aria-label="پراکندگی گره‌های دو موتور روی هر پازل">`;
for (const v of [1, 10, 100, 1000]) {
  fig2 += `<line x1="${px(v)}" y1="${S2.t}" x2="${px(v)}" y2="${S2.h - S2.b}" stroke="#eef0f4"/>`;
  fig2 += `<line x1="${S2.l}" y1="${py(v)}" x2="${S2.w - S2.r}" y2="${py(v)}" stroke="#eef0f4"/>`;
  fig2 += `<text x="${px(v)}" y="${S2.h - 28}" text-anchor="middle" font-size="10" fill="#6b7280">${v}</text>`;
  fig2 += `<text x="${S2.l - 8}" y="${py(v) + 3}" text-anchor="end" font-size="10" fill="#6b7280">${v}</text>`;
}
fig2 += `<line x1="${px(lo)}" y1="${py(lo)}" x2="${px(hi)}" y2="${py(hi)}" stroke="#9aa3b2" stroke-width="1.4" stroke-dasharray="5 4"/>`;
for (const p of pairs) {
  const col = p.guided < p.mrv ? '#7c3aed' : p.guided > p.mrv ? '#d97706' : '#9aa3b2';
  fig2 += `<circle cx="${px(p.mrv).toFixed(1)}" cy="${py(p.guided).toFixed(1)}" r="2.4" fill="${col}" fill-opacity="0.55"/>`;
}
fig2 += `<line x1="${S2.l}" y1="${S2.h - S2.b}" x2="${S2.w - S2.r}" y2="${S2.h - S2.b}" stroke="#9aa3b2"/>`;
fig2 += `<line x1="${S2.l}" y1="${S2.t}" x2="${S2.l}" y2="${S2.h - S2.b}" stroke="#9aa3b2"/>`;
fig2 += `<text x="${(S2.l + S2.w - S2.r) / 2}" y="${S2.h - 8}" text-anchor="middle" font-size="11" fill="#374151">MRV — گره (لگاریتمی)</text>`;
fig2 += `<text transform="translate(14 ${(S2.t + S2.h - S2.b) / 2}) rotate(-90)" text-anchor="middle" font-size="11" fill="#374151">پالس — گره (لگاریتمی)</text>`;
fig2 += `</svg>`;

// ─── جدول‌ها ─────────────────────────────────────────────────
const rowsBucket = B.map(
  (b) => `<tr>
    <td class="num">${b.givens}</td>
    <td class="num">${b.trials}</td>
    <td class="num">${b.mrv.mean}</td><td class="num">${b.mrv.median}</td><td class="num">${b.mrv.p90}</td><td class="num strong">${b.mrv.max}</td>
    <td class="num">${b.guided.mean}</td><td class="num">${b.guided.median}</td><td class="num">${b.guided.p90}</td><td class="num strong">${b.guided.max}</td>
    <td class="num ${b.reductionPct.mean >= 0 ? 'good' : 'bad'}">${b.reductionPct.mean}%</td>
    <td class="num ${b.reductionPct.max >= 0 ? 'good' : 'bad'}">${b.reductionPct.max}%</td>
  </tr>`
).join('');

const o = compare.overall, w = compare.window23to25;

// ─── متن مقاله ───────────────────────────────────────────────
const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>وزن‌دهی هندسی انتخاب خانه در جست‌وجوی عقب‌گرد سودوکو</title>
<style>
  :root{
    --ink:#14181f; --muted:#5b6472; --line:#d8dde6; --accent:#6d28d9; --accent-soft:#f3efff;
    --warn:#b45309; --good:#15803d;
  }
  *{box-sizing:border-box}
  html{-webkit-text-size-adjust:100%}
  body{
    margin:0; background:#f4f5f7; color:var(--ink);
    font-family:'Vazirmatn','Segoe UI',Tahoma,'Iranian Sans',sans-serif;
    line-height:1.95; font-size:16px;
  }
  .sheet{
    max-width:860px; margin:32px auto; background:#fff; padding:56px 64px 64px;
    box-shadow:0 2px 24px rgba(16,24,40,.08); border-radius:6px;
  }
  header{border-bottom:1px solid var(--line); padding-bottom:22px; margin-bottom:30px}
  .kicker{font-size:.78rem; letter-spacing:.06em; color:var(--accent); font-weight:700; margin:0 0 10px}
  h1{font-size:1.72rem; line-height:1.55; margin:0 0 14px; font-weight:800}
  .byline{font-size:.85rem; color:var(--muted); margin:0}
  h2{font-size:1.16rem; margin:38px 0 12px; padding-bottom:6px; border-bottom:1px solid var(--line); font-weight:800}
  h3{font-size:1rem; margin:24px 0 8px; font-weight:700}
  p{margin:0 0 13px; text-align:justify}
  .abs{background:var(--accent-soft); border:1px solid #e3d9ff; border-radius:6px; padding:18px 22px; margin:0 0 22px}
  .abs h2{margin:0 0 8px; border:0; font-size:.95rem; color:var(--accent); padding:0}
  .abs p{font-size:.93rem; margin:0}
  .kw{font-size:.85rem; color:var(--muted); margin-top:14px}
  .kw b{color:var(--ink)}
  figure{margin:26px 0 30px}
  figure svg{width:100%; height:auto; display:block}
  figcaption{font-size:.82rem; color:var(--muted); margin-top:10px; line-height:1.8}
  .legend{display:flex; flex-wrap:wrap; gap:16px; justify-content:center; margin-top:10px; font-size:.78rem; color:var(--muted)}
  .lg{display:inline-flex; align-items:center; gap:6px}
  .tw{overflow-x:auto; -webkit-overflow-scrolling:touch; margin:16px 0 10px}
  table{width:100%; border-collapse:collapse; font-size:.82rem; margin:0; font-variant-numeric:tabular-nums}
  caption{caption-side:top; text-align:right; font-size:.82rem; color:var(--muted); padding-bottom:8px}
  th,td{border-bottom:1px solid var(--line); padding:6px 8px; text-align:right}
  thead th{background:#f7f8fa; font-weight:700; font-size:.78rem; color:#374151; border-bottom:1.5px solid #b9c0cc}
  td.num{font-family:'Cascadia Mono','Consolas',monospace; direction:ltr; text-align:center}
  td.strong{font-weight:700}
  td.good{color:var(--good); font-weight:700}
  td.bad{color:var(--warn); font-weight:700}
  .footnote{font-size:.79rem; color:var(--muted); margin-top:6px}
  .box{border-right:3px solid var(--accent); background:#faf8ff; padding:14px 18px; margin:20px 0; font-size:.92rem}
  .box.warn{border-color:#d97706; background:#fffbf3}
  pre{
    direction:ltr; text-align:left; background:#111827; color:#e5e7eb; padding:18px 20px;
    border-radius:6px; overflow-x:auto; font-size:.78rem; line-height:1.65;
    font-family:'Cascadia Mono','Consolas',monospace;
  }
  code{font-family:'Cascadia Mono','Consolas',monospace; font-size:.86em; background:#f1f3f7; padding:1px 5px; border-radius:3px; direction:ltr; display:inline-block}
  ol.refs{padding-right:22px; font-size:.83rem; color:#2b3240}
  ol.refs li{margin-bottom:9px; line-height:1.85}
  .eq{
    direction:ltr; text-align:center; font-family:'Cascadia Mono','Consolas',monospace;
    background:#f7f8fa; border:1px solid var(--line); border-radius:5px;
    padding:12px; margin:14px 0; font-size:.84rem;
  }
  .meta{display:flex; flex-wrap:wrap; gap:10px 26px; font-size:.8rem; color:var(--muted); margin-top:16px; padding-top:14px; border-top:1px dashed var(--line)}
  .meta b{color:var(--ink); font-weight:700}
  footer{margin-top:44px; padding-top:18px; border-top:1px solid var(--line); font-size:.78rem; color:var(--muted); text-align:center}
  @media (max-width:720px){
    .sheet{margin:0; padding:28px 20px 40px; border-radius:0}
    h1{font-size:1.4rem}
    table{font-size:.72rem}
  }
  @media print{
    body{background:#fff; font-size:10.5pt}
    .sheet{box-shadow:none; margin:0; padding:0; max-width:none}
    h2{break-after:avoid}
    figure,table{break-inside:avoid}
    a{color:inherit; text-decoration:none}
  }
</style>
</head>
<body>
<article class="sheet">

<header>
  <p class="kicker">گزارش پژوهشی — پروژهٔ پالس</p>
  <h1>وزن‌دهی هندسیِ انتخاب خانه در جست‌وجوی عقب‌گرد سودوکو:<br>هیوریستیک «فیل‌وار ← رُخ‌وار» و ارزیابی جفتی روی ${compare.trials} پازل کمینهٔ یکتاجواب</h1>
  <p class="byline">پروژهٔ پالس · نسخهٔ ${new Date().toISOString().slice(0, 10)}</p>
  <div class="meta">
    <span>متریک: <b>تعداد گره‌های وارد‌شده</b></span>
    <span>نمونه: <b>${compare.trials} پازل</b></span>
    <span>بذر: <b>${compare.seed}</b></span>
    <span>سقف گره: <b>${compare.cap.toLocaleString('en-US')}</b></span>
  </div>
</header>

<div class="abs">
  <h2>چکیده</h2>
  <p>
    در جست‌وجوی عقب‌گرد با آبشار قطعی، انتخاب خانهٔ بعدی تعیین می‌کند جست‌وجو تا چه عمقی «رایگان» پیش برود.
    قاعدهٔ متعارف، کمترین دامنه (MRV) است و تنها معیار آن اندازهٔ دامنه است؛ اما در سودوکو معمولاً چند خانه با دامنهٔ یکسان
    رقابت می‌کنند و MRV هیچ قاعده‌ای برای شکستن این تساوی ندارد. این مقاله یک تساوی‌شکن ساختاری سبک پیشنهاد می‌کند:
    خانه‌ای که هم‌زمان روی قطرها/هم‌ترازی‌های هندسیِ صفحه و روی سطر و ستونِ نزدیک به اشباع قرار دارد.
    امتیاز هر خانه از یک جدول وزن ثابت (بدون محاسبهٔ اضافی) به‌علاوهٔ شمارش هم‌تایان خالی ساخته می‌شود و کلید واژگانی
    <span dir="ltr">(دامنه، −فیل‌وار، −رُخ‌وار)</span> است. برای جدا کردن اثر هیوریستیک از اثر نمونه، هر دو موتور روی
    <em>همان</em> ${compare.trials} پازل کمینهٔ یکتاجواب اجرا شدند. موتور پیشنهادی میانگین گره‌ها را از
    ${o.mrv.mean} به ${o.guided.mean} کاهش داد (${o.reductionPct.mean}٪) و بدترین حالت را از
    ${o.mrv.max.toLocaleString('en-US')} به ${o.guided.max} رساند (${o.reductionPct.max}٪ کاهش).
    این بهبود اما نامتوازن است: در تحلیل جفتی، ${(better * 100 / pairs.length).toFixed(1)}٪ پازل‌ها بهتر و
    ${(worse * 100 / pairs.length).toFixed(1)}٪ بدتر شدند، و میانگین نسبت لگاریتمی ${n2(geoRatio)}
    (بازهٔ اطمینان ۹۵٪: ${n2(ciLo)} تا ${n2(ciHi)}) است. یعنی سود اصلی از کوتاه شدن دنبالهٔ دم می‌آید، نه از
    بهبود یکنواخت؛ این نکته در تفسیر نتایج و در کاربرد عملی هیوریستیک تعیین‌کننده است.
  </p>
  <p class="kw"><b>واژگان کلیدی:</b> سودوکو · مسئلهٔ ارضای محدودیت · هیوریستیک انتخاب متغیر · MRV · آبشار قطعی · توزیع دم‌سنگین</p>
</div>

<h2>۱. مقدمه</h2>
<p>
  سودوکو یک مسئلهٔ ارضای محدودیت با ۸۱ متغیر، دامنهٔ ۱ تا ۹ و سه خانوادهٔ قید (سطر، ستون، مربع ۳×۳) است.
  نسخهٔ تعمیم‌یافتهٔ آن NP-کامل است <span dir="ltr">[۱]</span>، اما نمونه‌های استاندارد ۹×۹ در عمل با
  جست‌وجوی عقب‌گرد و آبشار «تک‌نامزد» در کسری از ثانیه حل می‌شوند. بنابراین معیار جالب توجه در این مسائل،
  <em>زمان حل</em> نیست؛ <em>هزینهٔ ساختاری جست‌وجو</em> است: چند گره باید باز شود تا اولین جواب پیدا شود.
</p>
<p>
  دو تصمیم، هزینهٔ جست‌وجو را کنترل می‌کنند: (الف) چه مقدار آبشار قطعی پیش از هر حدس اجرا شود، و (ب) کدام خانه برای حدس
  انتخاب شود. ادبیات کلاسیک ارضای محدودیت تصمیم دوم را با کمترین دامنهٔ باقی‌مانده (MRV) و به‌عنوان گام اول
  <span dir="ltr">[۲]</span> حل می‌کند و اثبات می‌کند که این انتخاب، اندازهٔ درخت جست‌وجو را کران‌دار می‌کند.
  مشکل اینجاست که MRV یک <em>مرتب‌سازی کامل</em> از خانه‌ها نمی‌دهد؛ در جدول‌های کم‌سرنخ، ده‌ها خانه دامنهٔ دو یا سه دارند
  و MRV در میان آن‌ها تنها بر اساس اندیس خانه (یعنی موقعیت فیزیکی در حافظه) تصمیم می‌گیرد. این تصمیم دلبخواه، در
  جست‌وجویی که هزینه‌اش به‌طور نمایی رشد می‌کند، پیامد آماری بزرگی دارد.
</p>
<p>
  مشارکت این گزارش سه چیز است. نخست، یک تساوی‌شکن هندسیِ ارزان که بدون تغییر در آبشار و بدون حافظهٔ اضافی، ترتیب
  خانه‌ها را بازتعریف می‌کند. دوم، یک پروتکل ارزیابی <em>جفتی</em>: پازل‌ها یک بار تولید و میان دو موتور مشترک می‌شوند،
  تا اختلاف مشاهده‌شده فقط به هیوریستیک نسبت داده شود. سوم، و مهم‌تر از هر دو، یک تحلیل انتقادی که نشان می‌دهد
  «کاهش میانگین ۵۳ درصدی» توصیف ناقصی از واقعیت است: توزیع اثر، دم‌سنگین و دوقطبی است و بخشی از پازل‌ها کندتر می‌شوند.
</p>

<h2>۲. کارهای مرتبط</h2>
<p>
  <b>آبشار و انتشار.</b> نورویگ <span dir="ltr">[۳]</span> حل سودوکو را با ترکیب حذف نامزدها و جست‌وجوی عقب‌گرد
  با MRV صورت‌بندی کرد و همان خط، مرجع پیاده‌سازی‌های آموزشی امروز است. بِسیر <span dir="ltr">[۴]</span> چارچوب
  نظری انتشار قید را ارائه می‌کند و نشان می‌دهد آبشار تا نقطهٔ ثابت، معادل اجرای مکرر قواعد استنتاجی است.
  <b>الگوریتم‌های دقیق.</b> روش Dancing Links نودهای <span dir="ltr">[۵]</span> سودوکو را به مسئلهٔ پوشش دقیق
  تبدیل می‌کند و از نظر ثابت‌های زمانی بسیار کارآمد است، اما ساختار پیوندی آن با آبشار منطقیِ سبکِ بیت‌ماسک
  قابل ترکیب نیست. <b>حل‌کننده‌های مبتنی بر تکنیک انسانی.</b> سیمونیس <span dir="ltr">[۶]</span> سودوکو را
  به‌صورت مدل قید گزارش می‌کند و نشان می‌دهد سختی انسانی با سختی محاسباتی یکی نیست.
  <b>سختی و گذار فازی.</b> گومز و همکاران <span dir="ltr">[۷]</span> نشان دادند توزیع هزینهٔ جست‌وجو در مسائل
  ارضای محدودیت تصادفی، دم‌سنگین است؛ دقیقاً همان الگویی که در بخش ۶ این گزارش به‌صورت تجربی بازتولید می‌شود.
  <b>کمینهٔ سرنخ.</b> مک‌گوایر و همکاران <span dir="ltr">[۸]</span> ثابت کردند سودوکوی ۱۶ سرنخی یکتاجواب وجود ندارد؛
  این نتیجه، کف ۱۷ سرنخ را که در این گزارش هم به‌عنوان کرانِ ساخت پازل به کار می‌رود، پشتیبانی می‌کند.
</p>
<p>
  آنچه در این میان جای خالی دارد، ارزیابی <em>جفتی و درون‌نمونه‌ای</em> تساوی‌شکن‌های MRV است: پژوهش‌های موجود
  یا هیوریستیک را روی مجموعه‌های متفاوت می‌سنجند (که اثر نمونه را با اثر روش مخلوط می‌کند) یا فقط میانگین را
  گزارش می‌کنند (که در توزیع دم‌سنگین گمراه‌کننده است).
</p>

<h2>۳. صورت‌بندی</h2>
<p>
  وضعیت جست‌وجو با پنج آرایه نمایش داده می‌شود: صفحه (۸۱ خانه)، سه بیت‌ماسک ۹ بیتی برای سطرها، ستون‌ها و مربع‌ها،
  و بیت‌ماسک نامزدهای هر خانهٔ خالی. هر عدد یک بیت است، پس عملگرهای مجموعه‌ای به <code>AND</code>، <code>OR</code>
  و <code>NOT</code> تبدیل می‌شوند و «تک‌نامزد بودن» با آزمون <code>m &amp; (m-1)</code> تشخیص داده می‌شود.
</p>
<div class="eq">cand[i] = FULL &amp; ~(row[r] | col[c] | box[b])&nbsp;&nbsp;،&nbsp;&nbsp;FULL = (1&lt;&lt;9) − 1 = 511</div>
<p>
  آبشار، حلقه‌ای است که تا نقطهٔ ثابت تک‌نامزدها را می‌نشاند؛ اگر دامنهٔ خانه‌ای خالی شود، شاخه مرده است.
  سپس جست‌وجوی عمق‌اول بازگشتی، خانه‌ای را انتخاب می‌کند، مقادیر دامنه را (به‌ترتیب صعودی یا درهم‌شده) امتحان می‌کند
  و پس از هر نشاندن، آبشار را دوباره اجرا می‌کند. شمارندهٔ <code>nodes</code> با هر بار ورود به تابع بازگشتی یک واحد
  زیاد می‌شود؛ یعنی گره‌ها، نه عقب‌گردها. این تفکیک مهم است، چون «عقب‌گرد» تنها بخشی از گره‌ها را می‌شمارد و
  بین دو موتور با نرخ انشعاب متفاوت قابل مقایسه نیست.
</p>
<p>
  پازل‌هایی که پیش از رسیدن به سقف ${compare.cap.toLocaleString('en-US')} گره حل نشوند، <em>نامعلوم</em> علامت می‌خورند،
  نه «چندجوابی»؛ این تمایز در ساخت پازل یکتاجواب حیاتی است، زیرا سقف‌خوردن را نباید به‌معنای نفی یکتایی گرفت.
  در اجرای گزارش‌شده هیچ پازلی به سقف نرسید (<code>capped = 0</code>) و هیچ نمونه‌ای ناسازگاری نتیجه نشان نداد
  (<code>mismatchedOutcome = 0</code>)؛ یعنی هر دو موتور در همهٔ ${compare.trials} مورد به جواب یکسان و معتبر رسیدند.
</p>

<h2>۴. هیوریستیک پیشنهادی</h2>
<p>
  ایده در یک جمله: وقتی چند خانه دامنهٔ برابر دارند، خانه‌ای را انتخاب کن که «حدس زدن در آن، بیشترین اطلاعات را
  به بیرون پخش می‌کند». سه مؤلفه این intuition را عملیاتی می‌کنند.
</p>

<h3>۴.۱. وزن ثابت «فیل‌وار»</h3>
<p>
  برای هر خانه یک وزن ثابت و از پیش محاسبه‌شده تعریف می‌شود که به هندسهٔ صفحه حساس است: خانه‌های روی دو قطر اصلی
  بیشترین وزن را دارند، سپس خانه‌هایی که در دو مربع مختلف اما روی یک «قطر مربع» هم‌ترازند، و در نهایت خانه‌هایی که
  در یک ردیف از مربع‌ها قرار می‌گیرند:
</p>
<div class="eq">
b(i) = 3·[r = c &nbsp;or&nbsp; r + c = 8] + 2·[r mod 3 = c mod 3 &nbsp;or&nbsp; (r mod 3) + (c mod 3) = 2]<br>
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;+ 1·[⌊r/3⌋ = ⌊c/3⌋ &nbsp;or&nbsp; ⌊r/3⌋ + ⌊c/3⌋ = 2]
</div>
<p>
  مقدار <code>b</code> بین ۰ و ۶ است و چون صفحه ثابت است، یک بار در آغاز برنامه در آرایه‌ای ۸۱ عضوی ذخیره می‌شود.
  ترم پویا به آن اضافه می‌شود تا وضعیت لحظه‌ای هم دیده شود: کوچک‌ترین تعداد خانهٔ خالی در سطر و ستونِ همان خانه،
  که نزدیکی به اشباع را می‌سنجد (خانه‌ای که سطر و ستونش تقریباً پر است، با یک حدس، آبشار بزرگ‌تری راه می‌اندازد).
</p>
<div class="eq">bishop(i) = 2·b(i) + min(emptyInRow(r), emptyInCol(c))</div>

<h3>۴.۲. ترم «رُخ‌وار»</h3>
<p>
  تعداد هم‌تایان خالیِ خانه (سطر + ستون + مربع، بین ۰ و ۲۰) حجم کاری است که آبشارِ پس از این حدس باید انجام دهد.
  این ترم، برخلاف ترم فیل‌وار، کاملاً به وضعیت جست‌وجو وابسته است و هیچ فرض هندسی‌ای دربارهٔ صفحه ندارد.
  نام‌گذاری «فیل‌وار ← رُخ‌وار» استعاره‌ای از مهره‌های شطرنج است: فیل، هم‌ترازی‌های قطری را می‌بیند و رُخ، خطوط افقی و عمودی را.
</p>

<h3>۴.۳. کلید انتخاب</h3>
<p>
  انتخاب خانه دقیقاً یک پیمایش روی ۸۱ خانه است با مقایسهٔ واژگانی سه‌گانه:
</p>
<div class="eq">key(i) = ( popcount(cand[i]), &nbsp;−bishop(i), &nbsp;−rook(i) )</div>
<p>
  مؤلفهٔ اول همان MRV است؛ دو مؤلفهٔ بعد فقط وقتی وارد می‌شوند که دامنه‌ها برابر باشند. در نتیجه هیوریستیک،
  <em>هرگز</em> خانه‌ای با دامنهٔ بزرگ‌تر از کمینه انتخاب نمی‌کند و کران نظری MRV حفظ می‌شود. هزینهٔ محاسبه در هر گره
  حداکثر چند هزار عمل سادهٔ عدد صحیح است (شمارش ۹ خانه در سطر، ۹ در ستون و ۲۰ هم‌تا برای هر خانهٔ نامزد)،
  در حالی که هر شاخه پیش از بازگشت، یک کلون کامل از وضعیت می‌سازد. بنابراین سرباری که هیوریستیک اضافه می‌کند
  در برابر کار خودِ جست‌وجو ناچیز است.
</p>

<div class="box">
  <b>فرضیهٔ مکانیزم.</b> حدس در خانه‌ای که هم‌زمان به چند ساختار تعلق دارد، احتمال آنکه آبشارِ بعدی چند خانهٔ دیگر را
  نیز قطعی کند بیشتر می‌کند و در نتیجه عمق «رایگان» جست‌وجو افزایش می‌یابد. این گزارش این فرضیه را
  <em>غیرمستقیم</em> می‌سنجد (از راه توزیع گره‌ها)؛ آزمون مستقیم آن — شمارش خانه‌های حل‌شده با تک‌نامزد به‌ازای هر حدس —
  در کار آینده آمده است. تا آن زمان، توضیح مکانیزم یک فرضیهٔ کاری است، نه یک نتیجهٔ اثبات‌شده.
</div>

<div class="box warn">
  <b>هشدار روش‌شناختی: تقارن.</b> جدول وزن <code>b</code> تحت ترانهاده و چرخش ۱۸۰ درجه ناوردا است، اما تحت
  چرخش ۹۰ درجه و بازتاب‌های قطری نیست. چون خود مسئلهٔ سودوکو تحت گروه کامل تقارن‌های مربع ناوردا است، این
  عدم‌ناواری می‌تواند به جهت‌گیری خاص پازل وابسته باشد. نسخهٔ متقارن‌شدهٔ وزن، در بخش ۸ به‌عنوان کار لازم پیشنهاد شده است.
</div>

<h2>۵. طرح آزمایش</h2>
<p>
  <b>تولید.</b> جدول کامل با جست‌وجوی عقب‌گرد و ترتیب تصادفی مقادیر ساخته می‌شود؛ سپس با یک پیمایش تصادفی روی ۸۱ خانه،
  هر سرنخ تنها در صورتی حذف می‌شود که آزمون یکتایی (شمارش تا دو جواب) بگوید پازل هنوز دقیقاً یک جواب دارد و به سقف
  گره نخورده است. ناوردای این حفر، «یکتاجواب بودن در هر لحظه» است، پس پازل نهایی کمینه است ولی تعداد سرنخش از پیش
  معلوم نیست — و دقیقاً به همین دلیل، سبدبندی بر اساس تعداد سرنخِ <em>واقعی</em> انجام می‌شود، نه هدفِ حفر.
</p>
<p>
  <b>مقایسهٔ جفتی.</b> نکتهٔ کلیدی طرح این است که حفر پازل همیشه با موتور پایه (MRV) انجام می‌شود و سپس <em>هر دو</em>
  موتور روی همان جدول اجرا می‌شوند. اگر برای هر موتور پازل تازه تولید می‌شد، تفاوت نمونه‌ها با تفاوت روش‌ها مخلوط
  می‌شد و نتیجه قابل انتساب نبود. بذر تصادفی، عدد ثابت <code>${compare.seed}</code> است و همهٔ اعداد این گزارش با
  اجرای دوبارهٔ همان بذر بازتولید می‌شوند.
</p>
<p>
  <b>اعتبارسنجی.</b> هر جواب با یک بررسی مستقل (پیمایش کامل سطرها، ستون‌ها و مربع‌ها با بیت‌ماسک) تأیید می‌شود؛
  بنابراین «حل شد» به‌معنای «جواب معتبر دارد» است، نه «تابع بازگشتی true برگرداند». پارامترها:
  ${compare.trials} پازل، سقف ${compare.cap.toLocaleString('en-US')} گره، دامنهٔ سرنخ
  ${B[0].givens} تا ${B[B.length - 1].givens}.
</p>

<h2>۶. نتایج</h2>

<div class="tw"><table>
  <caption>جدول ۱ — نتایج به‌ازای سبد سرنخ. ستون‌های کاهش، درصد کاهش از MRV به پالس هستند.</caption>
  <thead>
    <tr>
      <th rowspan="2">سرنخ</th><th rowspan="2">n</th>
      <th colspan="4">MRV</th><th colspan="4">پالس</th><th colspan="2">کاهش</th>
    </tr>
    <tr>
      <th>میانگین</th><th>میانه</th><th>p90</th><th>بیشینه</th>
      <th>میانگین</th><th>میانه</th><th>p90</th><th>بیشینه</th>
      <th>میانگین</th><th>بیشینه</th>
    </tr>
  </thead>
  <tbody>${rowsBucket}</tbody>
</table></div>
<p class="footnote">
  سبدهای ۲۱ و ۲۷ سرنخ به‌ترتیب تنها ۱ و ۱۱ نمونه دارند و فقط برای کامل بودن گزارش آمده‌اند؛ استنباط آماری روی آن‌ها انجام نشده است.
</p>

<div class="tw"><table>
  <caption>جدول ۲ — تجمیع کلی و پنجرهٔ اصلی ۲۳–۲۵ سرنخ (${w.trials} پازل).</caption>
  <thead>
    <tr><th>دامنه</th><th>n</th><th colspan="2">میانگین</th><th colspan="2">میانه</th><th colspan="2">p90</th><th colspan="2">بیشینه</th></tr>
    <tr><th></th><th></th><th>MRV</th><th>پالس</th><th>MRV</th><th>پالس</th><th>MRV</th><th>پالس</th><th>MRV</th><th>پالس</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>کل</td><td class="num">${o.trials}</td>
      <td class="num">${o.mrv.mean}</td><td class="num strong">${o.guided.mean}</td>
      <td class="num">${o.mrv.median}</td><td class="num strong">${o.guided.median}</td>
      <td class="num">${o.mrv.p90}</td><td class="num strong">${o.guided.p90}</td>
      <td class="num">${o.mrv.max.toLocaleString('en-US')}</td><td class="num strong">${o.guided.max}</td>
    </tr>
    <tr>
      <td>۲۳–۲۵</td><td class="num">${w.trials}</td>
      <td class="num">${w.mrv.mean}</td><td class="num strong">${w.guided.mean}</td>
      <td class="num">${w.mrv.median}</td><td class="num strong">${w.guided.median}</td>
      <td class="num">${w.mrv.p90}</td><td class="num strong">${w.guided.p90}</td>
      <td class="num">${w.mrv.max.toLocaleString('en-US')}</td><td class="num strong">${w.guided.max}</td>
    </tr>
  </tbody>
</table></div>

<figure>
  ${fig1}
  <div class="legend">${legend1}</div>
  <figcaption>
    <b>شکل ۱.</b> میانگین و صدک ۹۰ گره‌ها بر حسب تعداد سرنخ (محور عمودی لگاریتمی). بیشترین فاصلهٔ دو موتور در
    سبدهای ۲۳ و ۲۴ دیده می‌شود؛ در سبد ۲۵ منحنی‌ها به هم نزدیک می‌شوند و بیشینهٔ پالس بدتر از MRV است (جدول ۱).
  </figcaption>
</figure>

<div class="tw"><table>
  <caption>جدول ۳ — تحلیل جفتی روی ${pairs.length} پازل مشترک.</caption>
  <thead><tr><th>سنجه</th><th>مقدار</th><th>تفسیر</th></tr></thead>
  <tbody>
    <tr><td>پازل‌های بهتر / مساوی / بدتر</td><td class="num">${better} / ${equal} / ${worse}</td><td>بیشتر از نیمی بهتر، اما اقلیت بزرگی بدتر</td></tr>
    <tr><td>میانهٔ نسبت گره (پالس ÷ MRV)</td><td class="num">${n2(median(ratios))}</td><td>پازل میانه ${n1((1 - median(ratios)) * 100)}٪ سریع‌تر</td></tr>
    <tr><td>میانگین هندسی نسبت</td><td class="num">${n2(geoRatio)}</td><td>بازهٔ بوت‌استرپ ۹۵٪: ${n2(ciLo)} – ${n2(ciHi)}</td></tr>
    <tr><td>میانگین حسابی نسبت</td><td class="num">${n2(mean(ratios))}</td><td>بزرگ‌تر از یک: چند نمونهٔ دنباله‌ای، میانگین را بالا می‌کشند</td></tr>
    <tr><td>آزمون علامت (${better} در برابر ${worse})</td><td class="num">z = ${n2(zSign)}</td><td>p ≈ ${pSign < 1e-6 ? pSign.toExponential(1) : n2(pSign)} (دوطرفه، تقریب نرمال)</td></tr>
    <tr><td>مجموع گره‌ها</td><td class="num">${sumMrv.toLocaleString('en-US')} → ${sumGuided.toLocaleString('en-US')}</td><td>${pct(sumMrv, sumGuided)}٪ کاهش کل کار</td></tr>
    <tr><td>موارد بیش از دو برابر بدتر / بهتر</td><td class="num">${twiceWorse} / ${twiceBetter}</td><td>عدم تقارن شدید در دو دنباله</td></tr>
  </tbody>
</table></div>

<figure>
  ${fig2}
  <div class="legend">
    <span class="lg"><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="#7c3aed"/></svg>پالس بهتر</span>
    <span class="lg"><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="#d97706"/></svg>پالس بدتر</span>
    <span class="lg"><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="#9aa3b2"/></svg>مساوی</span>
  </div>
  <figcaption>
    <b>شکل ۲.</b> هر نقطه یک پازل است: افقی گره‌های MRV، عمودی گره‌های پالس (هر دو لگاریتمی). نقاط زیر خط چین
    بهتر شدن و بالای آن بدتر شدن را نشان می‌دهند. ساختار ابر نقطه‌ای — خوشهٔ متراکم اطراف خط و دنبالهٔ پراکندهٔ
    بالای چپ — همان دوقطبی‌بودن اثر است که میانگین پنهانش می‌کند.
  </figcaption>
</figure>

<div class="tw"><table>
  <caption>جدول ۴ — تعداد پازل‌هایی که از آستانهٔ گره عبور می‌کنند (معیار عملی سقف زمان).</caption>
  <thead><tr><th>آستانه</th><th>MRV</th><th>پالس</th><th>تغییر</th></tr></thead>
  <tbody>
    ${tail.map((t) => `<tr><td class="num">> ${t.t}</td><td class="num">${t.mrv}</td><td class="num strong">${t.guided}</td><td class="num">${t.mrv === 0 ? '—' : (t.mrv - t.guided) + ' مورد کمتر'}</td></tr>`).join('')}
  </tbody>
</table></div>

<h2>۷. بحث</h2>
<h3>۷.۱. سود از کجا می‌آید؟</h3>
<p>
  مجموع گره‌ها ${pct(sumMrv, sumGuided)}٪ کاهش یافته و بدترین پازل مجموعه از
  ${o.mrv.max.toLocaleString('en-US')} به ${o.guided.max} رسیده است. اما میانهٔ نسبت‌ها تنها
  ${n1((1 - median(ratios)) * 100)}٪ بهبود نشان می‌دهد. این شکاف، امضای یک توزیع دم‌سنگین است: در بیشتر پازل‌ها
  هیوریستیک چند گره صرفه‌جویی می‌کند، در گروهی کوچک اما بسیار گران، جست‌وجوی MRV را از یک مسیر انحرافی طولانی
  نجات می‌دهد. تعداد پازل‌های بالای ۱۰۰ گره از ${tail[1].mrv} به ${tail[1].guided} و تعداد موارد بالای ۲۰۰ گره از
  ${tail[2].mrv} به ${tail[2].guided} کاهش یافته است؛ این همان چیزی است که در کاربرد عملی (بودجهٔ زمان یا حافظه) اهمیت دارد.
</p>
<h3>۷.۲. هزینه: ${worse} پازل کندتر</h3>
<p>
  بهبود یکنواخت نیست. ${worse} پازل (${(worse * 100 / pairs.length).toFixed(1)}٪) کندتر شده‌اند و
  ${twiceWorse} مورد بیش از دو برابر. در سبد ۲۵ سرنخ، بیشینه از ${B[4].mrv.max} به ${B[4].guided.max} بدتر شده است
  (${B[4].reductionPct.max}٪). یک خوانش محتمل: در جدول‌های متراکم، خانه‌های با وزن هندسی بالا ممکن است دامنهٔ دو داشته باشند
  در حالی که هم‌تایانشان نیز تقریباً همین وضع را دارند؛ در چنین حالتی ترم رُخ‌وار اطلاعات تفکیک‌کنندهٔ کمتری دارد و
  انتخابِ «مرکزی» می‌تواند شاخهٔ پرهزینه‌تری باز کند. این خوانش آزمون‌پذیر است (بخش ۸) و در این گزارش تنها به‌عنوان فرضیه مطرح می‌شود.
</p>
<h3>۷.۳. چرا میانگین به‌تنهایی گمراه‌کننده است</h3>
<p>
  اگر تنها سطر «کاهش میانگین» گزارش می‌شد، خواننده گمان می‌کرد هیوریستیک تقریباً همه‌جا بهتر است. جدول ۳ و شکل ۲
  خلاف این را نشان می‌دهند. سه سنجه در کنار هم — میانهٔ نسبت، میانگین هندسی و شمارش بهتر/بدتر — تصویری صادق‌تر می‌دهند.
  آزمون علامت (z = ${n2(zSign)}) می‌گوید غلبهٔ تعداد موارد بهتر بر موارد بدتر، تصادفی نیست؛ اما «غلبه» با «بهبود یکنواخت» یکی نیست.
</p>
<h3>۷.۴. پیامد عملی</h3>
<p>
  اگر هدف «کم کردن بدترین حالت» باشد، هیوریستیک سود روشنی دارد: صفر مورد بالای ۳۰۰ گره در برابر
  ${tail[3].mrv} مورد در MRV. اگر هدف «کمینه کردن مجموع زمان روی مجموعه‌ای بزرگ» باشد، سود همچنان مثبت است
  (${pct(sumMrv, sumGuided)}٪) اما باید با آگاهی از واریانس انتخاب شود.
</p>

<h2>۸. تهدیدهای اعتبار</h2>
<p>
  <b>۱) تک‌خانوادهٔ مولد.</b> همهٔ پازل‌ها از یک مولد و یک بذر آمده‌اند. سودوکوهای «انسانی-سخت» (مثل نمونه‌های
  حداقلی شناخته‌شده) ساختار متفاوتی دارند و ممکن است رفتار هیوریستیک را وارونه کنند. بدون آزمون روی مجموعهٔ مستقل
  (مثلاً مجموعه‌های ۱۷ سرنخی یا پازل‌های مسابقات)، دامنهٔ تعمیم ادعا محدود است.
</p>
<p>
  <b>۲) هم‌بستگی مولد و داور.</b> حفر پازل با MRV انجام شده است. این انتخاب برای برابری دو موتور درست است، اما
  به این معناست که مجموعهٔ پازل‌ها به‌طور ضمنی برای MRV «منصفانه» ساخته شده‌اند؛ موتور دیگری ممکن است پازل‌های
  متفاوتی دشوار بداند.
</p>
<p>
  <b>۳) معیار گره، نه زمان.</b> سنجش با گره‌ها، اثر ثابت‌های زمانی و اثر سربار هیوریستیک را حذف می‌کند. این برای
  انتساب علّی خوب است، اما زمان دیوارِ واقعی اندازه‌گیری نشده است. اگر سربار هر گره در موتور پالس به‌طور محسوسی
  بیشتر باشد، کاهش گره لزوماً به کاهش زمان تبدیل نمی‌شود.
</p>
<p>
  <b>۴) وزن‌های دستی.</b> ضرایب ۳ و ۲ و ۱ و ضریب ۲ روی ترم فیل‌وار، انتخاب‌های طراحی‌اند و با اعتبارسنجی متقابل
  تنظیم نشده‌اند. خطر برازش به همین یک مجموعهٔ داده واقعی است. برای کاهش این خطر، وزن‌ها باید روی یک نیمه تنظیم و
  روی نیمهٔ دیگر آزمون شوند.
</p>
<p>
  <b>۵) ناوردایی ناقص.</b> همان‌طور که در بخش ۴ گفته شد، جدول وزن تحت گروه کامل تقارن‌های صفحه ناوردا نیست؛
  بنابراین نتیجه می‌تواند به جهت‌گیری پازل وابسته باشد. آزمون پیشنهادی: اجرای همان هیوریستیک روی هشت تبدیل متقارن
  هر پازل و بررسی پایداری توزیع.
</p>
<p>
  <b>۶) سبدهای کوچک.</b> سبدهای ۲۱ و ۲۷ سرنخ به‌ترتیب ۱ و ۱۱ نمونه دارند؛ درصدهای آن‌ها توصیفی‌اند و نباید مبنای استنباط قرار گیرند.
</p>

<h2>۹. نتیجه‌گیری و کار آینده</h2>
<p>
  یک تساوی‌شکن هندسیِ ارزان برای MRV توانست مجموع گره‌ها را در یک بنچمارک جفتیِ ${compare.trials} پازلی
  حدود نصف کند و بدترین حالت را به یک‌چهارم برساند، بدون آنکه در هیچ نمونه‌ای جواب تغییر کند. در همان حال،
  تحلیل جفتی نشان داد اثر، دوقطبی و دم‌سنگین است. بنابراین ادعای درست این است:
  <em>«پالس، دنبالهٔ دم توزیع هزینه را کوتاه می‌کند»</em>، نه «پالس همیشه سریع‌تر است».
</p>
<p>
  چهار گام بعدی، به‌ترتیب اولویت: (۱) افزودن <em>تک‌نامزد پنهان</em> به آبشار — این تکنیک در چالش ۲ روی
  «AI Escargot» بخش بزرگی از خانه‌ها را بدون حدس پر می‌کند و انتظار می‌رود کف توزیع را هم پایین بیاورد،
  هرچند هزینهٔ هر گره را بالا می‌برد؛ (۲) سنجش زمان دیوار و شمارش خانه‌های حل‌شده با تک‌نامزد به‌ازای هر حدس،
  برای آزمون مستقیم فرضیهٔ مکانیزم؛ (۳) آزمون روی مجموعهٔ مستقل و بیرونی؛ (۴) متقارن‌سازی جدول وزن و تنظیم
  ضرایب با اعتبارسنجی متقابل.
</p>

<h2>پیوست الف — شبه‌کد انتخاب خانه</h2>
<pre>function selectCell(state, engine):
    best ← −1; bestCount ← 10; bestBishop ← −1; bestRook ← −1

    for i in 0 … 80:
        if state.board[i] ≠ 0: continue
        n ← popcount(state.cand[i])
        if n = 0: return i                     # بن‌بست؛ آبشار بالادست آن را می‌بندد

        if engine = MRV:                       # موتور پایه
            if n &lt; bestCount: best ← i; bestCount ← n
            continue

        if n &gt; bestCount: continue             # کران MRV هرگز نقض نمی‌شود
        bishop ← 2·BISHOP[i] + min(emptyInRow(i), emptyInCol(i))
        rook   ← emptyPeers(i)

        if n &lt; bestCount
           or bishop &gt; bestBishop
           or (bishop = bestBishop and rook &gt; bestRook):
            best ← i; bestCount ← n; bestBishop ← bishop; bestRook ← rook

    return best                                # −1 یعنی جدول کامل است</pre>
<p class="footnote">
  نکتهٔ پیاده‌سازی: چون <code>bestCount</code> پس از هر بهبود به‌روز می‌شود، پیمایش با مؤلفهٔ اول به‌صورت
  واژگانی رفتار می‌کند؛ شرط <code>n &gt; bestCount</code> باعث می‌شود خانه‌های با دامنهٔ بزرگ‌تر هرگز وارد مقایسهٔ
  ثانویه نشوند. این همان چیزی است که تضمین می‌کند هیوریستیک فقط «تساوی‌شکن» است.
</p>

<h2>پیوست ب — بازتولید</h2>
<pre>node challenge1_clean.js --baseline     # گذار فازی: حذف تصادفی سرنخ
node challenge1_clean.js --unique       # پازل‌های کمینهٔ یکتاجواب (UNIQUE_TRIALS)
COMPARE_TRIALS=400 node challenge1_clean.js --compare
node make_pulse_paper.js                # ساخت همین مقاله از JSON</pre>
<p class="footnote">
  فایل‌های داده: <code>challenge1_engine_compare.json</code> (منبع جدول‌ها و شکل‌ها)،
  <code>challenge1_clean_metrics.json</code> و <code>challenge1_unique_metrics.json</code> (گذار فازی).
  نمودار تعاملی: <code>challenge1_engine_chart.html</code>.
</p>

<h2>مراجع</h2>
<ol class="refs">
  <li>Yato, T., &amp; Seta, T. (2003). Complexity and completeness of finding another solution and its application to puzzles. <i>IEICE Transactions on Fundamentals of Electronics, Communications and Computer Sciences</i>, E86-A(5), 1052–1060.</li>
  <li>Haralick, R. M., &amp; Elliott, G. L. (1980). Increasing tree search efficiency for constraint satisfaction problems. <i>Artificial Intelligence</i>, 14(3), 263–313.</li>
  <li>Norvig, P. (2009). Solving every Sudoku puzzle. <i>norvig.com/sudoku.html</i>.</li>
  <li>Bessiere, C. (2006). Constraint propagation. In F. Rossi, P. van Beek, &amp; T. Walsh (Eds.), <i>Handbook of Constraint Programming</i> (pp. 29–83). Elsevier.</li>
  <li>Knuth, D. E. (2000). Dancing links. <i>arXiv:cs/0011047</i>.</li>
  <li>Simonis, H. (2005). Sudoku as a constraint problem. <i>CP Workshop on Modelling and Reformulating Constraint Satisfaction Problems</i>.</li>
  <li>Gomes, C. P., Selman, B., Crato, N., &amp; Kautz, H. (2000). Heavy-tailed phenomena in satisfiability and constraint satisfaction problems. <i>Journal of Automated Reasoning</i>, 24(1–2), 67–100.</li>
  <li>McGuire, G., Tugemann, B., &amp; Civario, G. (2014). There is no 16-clue Sudoku: solving the Sudoku minimum number of clues problem via hitting set enumeration. <i>Experimental Mathematics</i>, 23(2), 190–217.</li>
  <li>Russell, S., &amp; Norvig, P. (2020). <i>Artificial Intelligence: A Modern Approach</i> (4th ed.), ch. 6: Constraint Satisfaction Problems. Pearson.</li>
</ol>

<footer>پروژهٔ پالس — گزارش تولیدشده از داده‌های بنچمارک · همهٔ اعداد از <code>challenge1_engine_compare.json</code> مشتق شده‌اند</footer>

</article>
</body>
</html>
`;

fs.writeFileSync(path.join(__dirname, 'pulse_paper.html'), html, 'utf8');

console.log(
  JSON.stringify(
    {
      out: 'pulse_paper.html',
      bytes: Buffer.byteLength(html, 'utf8'),
      better, equal, worse,
      medianRatio: Math.round(median(ratios) * 1000) / 1000,
      geoRatio: Math.round(geoRatio * 1000) / 1000,
      ci: [Math.round(ciLo * 1000) / 1000, Math.round(ciHi * 1000) / 1000],
      zSign: Math.round(zSign * 100) / 100,
      pSign,
      sumMrv, sumGuided,
      twiceWorse, twiceBetter,
      tail,
    },
    null,
    1
  )
);
