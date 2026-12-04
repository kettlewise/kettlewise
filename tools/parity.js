#!/usr/bin/env node
// Checks that the web app's JavaScript engine builds exactly the sessions the Android (Kotlin) engine builds.
// Usage: node tools/parity.js <plans.json from the Android ParityExportTest> [app/index.html]
// Exit code 1 and a list of differences when they drift apart.
const fs = require('fs'), vm = require('vm'), path = require('path');
const casesFile = process.argv[2];
const html = fs.readFileSync(process.argv[3] || path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const ctx = { console, Math, JSON, Date, setTimeout, clearTimeout };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
for (const m of html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)) {
  const src = m[1];
  if (/window\.KW_DATA\s*=|Kettlewise training engine/.test(src.slice(0, 600))) vm.runInContext(src, ctx);
}
for (const f of ['data.js']) { const p = path.join(path.dirname(process.argv[3] || path.join(__dirname, '..', 'app', 'index.html')), f); if (!ctx.KW_DATA && fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx); }
const KW = ctx.KW; if (!KW) { console.error('engine not found'); process.exit(2); }
KW.init(ctx.KW_DATA);

const shape = (plan) => plan.blocks.map((b) => ({ format: b.format, segs: b.segments.map((s) => ({ kind: s.kind, sec: s.seconds, items: s.items.map((i) => [i.exId, i.reps ?? null, i.seconds ?? null, i.kg == null ? null : Math.round(i.kg * 100) / 100]) })) }));
const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
let bad = 0;
cases.forEach((c, n) => {
  const opt = { minutes: c.opt.minutes, seed: c.opt.seed, format: c.opt.format };
  let got;
  try { got = KW.Gen.generate(JSON.parse(JSON.stringify(c.state)), opt, c.today); } catch (e) { bad++; console.log(`#${n}: web engine threw ${e.message}`); return; }
  const a = JSON.stringify(shape(c.plan)), b = JSON.stringify(shape(got));
  if (a !== b || c.plan.title !== got.title) {
    bad++;
    if (bad <= 15) {
      const pa = shape(c.plan), pb = shape(got);
      let where = 'title ' + c.plan.title + ' vs ' + got.title;
      outer: for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if (JSON.stringify(pa[i]) !== JSON.stringify(pb[i])) { where = `block ${i} (${pa[i] && pa[i].format}/${pb[i] && pb[i].format})`;
          const sa = (pa[i] || {}).segs || [], sb = (pb[i] || {}).segs || [];
          for (let j = 0; j < Math.max(sa.length, sb.length); j++) if (JSON.stringify(sa[j]) !== JSON.stringify(sb[j])) { where += ` seg ${j}: android ${JSON.stringify(sa[j])} web ${JSON.stringify(sb[j])}`; break outer; }
          break; }
      }
      console.log(`#${n} ${c.state.profile.experience}/${c.state.profile.primaryGoal} ${c.opt.format || (c.state.enrollment && c.state.enrollment.programId) || 'auto'}: ${where}`);
    }
  }
});
console.log(`${cases.length - bad}/${cases.length} plans identical`);
process.exit(bad ? 1 : 0);
