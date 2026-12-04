
/*
 * Kettlewise training engine, ported line by line from the Android app's Kotlin domain (Generator, WeightEngine, Safety,
 * Coach, Insights, Programs, Recipes, Effort). It is checked against the Kotlin original by a differential test: the
 * same states and seeds must give identical plans, loads and summaries. Kotlin's seeded Random (XorWow) is reproduced
 * exactly, so a seed means the same session on both.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ Kotlin Random (XorWow)
  function XorWow(seedBig) {
    // Random(seed: Long) = XorWowRandom(seed.toInt(), (seed shr 32).toInt())
    const s = BigInt.asIntN(64, BigInt(seedBig));
    const seed1 = Number(BigInt.asIntN(32, s));
    const seed2 = Number(BigInt.asIntN(32, s >> 32n));
    this.x = seed1 | 0; this.y = seed2 | 0; this.z = 0; this.w = 0; this.v = ~seed1;
    this.addend = ((seed1 << 10) ^ (seed2 >>> 4)) | 0;
    for (let i = 0; i < 64; i++) this.nextInt();
  }
  XorWow.prototype.nextInt = function () {
    let t = this.x;
    t = t ^ (t >>> 2);
    this.x = this.y; this.y = this.z; this.z = this.w;
    const v0 = this.v;
    this.w = v0;
    t = (t ^ (t << 1)) ^ v0 ^ (v0 << 4);
    this.v = t | 0;
    this.addend = (this.addend + 362437) | 0;
    return (t + this.addend) | 0;
  };
  XorWow.prototype.nextBits = function (bc) { return (this.nextInt() >>> (32 - bc)) & ((-bc) >> 31); };
  XorWow.prototype.nextDouble = function () {
    const hi = this.nextBits(26), lo = this.nextBits(27);
    return (hi * 134217728 + lo) / 9007199254740992;
  };
  XorWow.prototype.nextFloat = function () { return this.nextBits(24) / 16777216; };
  XorWow.prototype.nextIntUntil = function (n) {
    if (n <= 0) throw new Error('bound must be positive');
    if ((n & -n) === n) return this.nextBits(31 - Math.clz32(n));
    let bits, v;
    do { bits = this.nextInt() >>> 1; v = bits % n; } while (((bits - v + (n - 1)) | 0) < 0);
    return v;
  };
  const rnd = {
    random(list, rng) { if (!list.length) throw new Error('empty'); return list[rng.nextIntUntil(list.length)]; },
    randomOrNull(list, rng) { return list.length ? list[rng.nextIntUntil(list.length)] : null; },
    shuffled(list, rng) { const a = list.slice(); for (let i = a.length - 1; i >= 1; i--) { const j = rng.nextIntUntil(i + 1); const t = a[j]; a[j] = a[i]; a[i] = t; } return a; },
  };

  // ------------------------------------------------------------------ helpers mirroring Kotlin collections
  const f32 = Math.fround;
  const roundToInt = (x) => Math.round(x);
  const coerce = (x, a, b) => Math.max(a, Math.min(b, x));
  const trunc = Math.trunc;
  function maxBy(list, sel) { if (!list.length) return null; if (list.length === 1) return list[0]; let best = list[0], bv = sel(best); for (let i = 1; i < list.length; i++) { const v = sel(list[i]); if (bv < v) { best = list[i]; bv = v; } } return best; }
  function minBy(list, sel) { if (!list.length) return null; if (list.length === 1) return list[0]; let best = list[0], bv = sel(best); for (let i = 1; i < list.length; i++) { const v = sel(list[i]); if (bv > v) { best = list[i]; bv = v; } } return best; }
  const sum = (list, sel) => { let s = 0; for (const x of list) s += sel(x); return s; };
  const avg = (list) => list.length ? sum(list, (x) => x) / list.length : NaN;
  const distinct = (list) => { const seen = new Set(); return list.filter((x) => (seen.has(x) ? false : (seen.add(x), true))); };
  const has = (arr, x) => !!arr && arr.indexOf(x) >= 0;

  // ------------------------------------------------------------------ data
  let D = null, LIB = [], BYID = {};
  function init(data) {
    D = data; LIB = data.library; BYID = {};
    for (const e of LIB) BYID[e.id] = e;
  }
  const find = (id) => (id == null ? null : BYID[id] || null);
  const get = (id) => { const e = BYID[id]; if (!e) throw new Error('Unknown exercise ' + id); return e; };
  const needsBells = (ex) => (ex.implement === 'NONE' ? 0 : ex.implement === 'ONE_BELL' ? 1 : 2);
  const isDouble = (ex) => ex.implement === 'TWO_BELLS';
  const fraction = (lc) => D.loadFractions[lc];
  const ALL_SKILLS = ['SWING', 'CLEAN', 'SNATCH', 'GETUP', 'SQUAT'];

  // ------------------------------------------------------------------ model
  const LB_PER_KG = 2.20462;
  const STANDARD_KG = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48];
  const STANDARD_LB = [10, 15, 20, 25, 30, 35, 40, 45, 50, 53, 55, 60, 62, 70, 80, 88, 97, 106];
  function fmtNum(r) { return Number.isInteger(r) ? String(r) : String(r); }
  const UnitFmt = {
    toKg: (v, u) => (u === 'KG' ? v : v / LB_PER_KG),
    fromKg: (kg, u) => (u === 'KG' ? kg : kg * LB_PER_KG),
    weight(kg, u) {
      if (kg == null || kg <= 0) return 'Bodyweight';
      if (u === 'KG') { const r = roundToInt(kg * 2) / 2; return (r % 1 === 0 ? String(trunc(r)) : fmtNum(r)) + ' kg'; }
      return roundToInt(kg * LB_PER_KG) + ' lb';
    },
    short(kg, u) { return UnitFmt.weight(kg, u).replace(' ', ''); },
  };

  const Profile = {
    redFlag: (p) => (p.parqYes || []).length > 0 || has(p.limitations, 'RECENT_SURGERY'),
    lowRiskOnly: (p) => Profile.redFlag(p) && !p.medicalClearance,
    bmi: (p) => p.weightKg / ((p.heightCm / 100) * (p.heightCm / 100)),
  };

  const Equip = {
    count(eq, kg) {
      const fixed = eq.bells.filter((b) => Math.abs(b - kg) < 0.01).length;
      const adj = eq.adjustable && eq.adjustableSteps.some((s) => Math.abs(s - kg) < 0.01) ? eq.adjustableCount : 0;
      return fixed + adj;
    },
    loads(eq, needed = 1) {
      const all = eq.bells.concat(eq.adjustable ? eq.adjustableSteps : []).map((x) => roundToInt(x * 100) / 100);
      return distinct(all).filter((x) => Equip.count(eq, x) >= needed).sort((a, b) => a - b);
    },
    hasAnyBell: (eq) => eq.bells.length > 0 || (eq.adjustable && eq.adjustableSteps.length > 0),
  };

  // ------------------------------------------------------------------ Safety
  // Skills never block an exercise (same as the Android app since 1.14.2). Instead: technical lifts ask, the first time,
  // whether they have been learned, and newcomers' swing sets stop at 10 reps for their first six swing sessions.
  const TECHNICAL = ['SNATCH', 'CLEAN', 'GETUP'];
  const EARLY_SWING_REPS = 10, EARLY_SWING_SESSIONS = 6;
  const EARLY_SWING_NOTE = 'Your first weeks of swings: sets stop at 10 reps, and in timed blocks stop when the hips stop snapping and rest out the time.';
  const GRIND = ['HEAVY_HINGE', 'SQUAT', 'LUNGE', 'PRESS', 'HEAVY_PRESS', 'ROW', 'CARRY', 'RACK_CARRY'];
  const Safety = {
    levelCap(p, done) {
      switch (p.experience) { case 'NEW': return done >= 8 ? 3 : 2; case 'MONTHS': return 3; case 'COMFORTABLE': return 4; default: return 5; }
    },
    /** Difficulty cap for one exercise: kettlebell experience, plus level-3 grinds for lifters who already train for strength. */
    capFor(ex, p, done) {
      const base = Safety.levelCap(p, done);
      const grind = !ex.ballistic && ex.skill == null && GRIND.includes(ex.loadClass);
      const bonus = grind && !Profile.lowRiskOnly(p) && (p.strength === 'REGULAR' || p.strength === 'STRONG') ? 3 : 0;
      return Math.max(base, bonus);
    },
    autoLearned(e) { return e === 'COMFORTABLE' ? ['SWING', 'CLEAN', 'SQUAT'] : e === 'ADVANCED' ? ALL_SKILLS.slice() : []; },
    allowed(ex, p, learned) {
      const lim = p.limitations || [];
      if (ex.contraindications.some((c) => has(lim, c))) return false;
      if (ex.overhead && (has(lim, 'SHOULDERS') || has(lim, 'NECK'))) return false;
      if (ex.ballistic && (has(lim, 'LOWER_BACK') || has(lim, 'PREGNANCY'))) return false;
      if (has(lim, 'PREGNANCY') && (ex.supine || ex.pattern === 'ROTATION')) return false;
      if (has(lim, 'KNEES') && ex.pattern === 'LUNGE') return false;
      if (has(lim, 'WRISTS') && ['pushup', 'renegade_row', 'plank_pull_through', 'inchworm'].includes(ex.id)) return false;
      if (has(lim, 'HIGH_BP') && (ex.loadClass === 'CARRY' || ex.loadClass === 'OVERHEAD_CARRY')) return false;
      if (Profile.lowRiskOnly(p) && (ex.ballistic || ex.overhead || ex.difficulty > 2 || ex.loadClass === 'HEAVY_HINGE')) return false;
      return true;
    },
    earlySwing(state) {
      const e = state.profile.experience; if (e !== 'NEW' && e !== 'MONTHS') return false;
      return state.sessions.filter((s) => (s.results || []).some((r) => !r.skipped && (find(r.exId) || {}).skill === 'SWING')).length < EARLY_SWING_SESSIONS;
    },
    TECHNICAL, EARLY_SWING_REPS, EARLY_SWING_NOTE,
    equipmentOk(ex, eq) {
      const nb = needsBells(ex);
      if (nb === 2 && Equip.loads(eq, 2).length === 0) return false;
      if (nb === 1 && !Equip.hasAnyBell(eq)) return false;
      if (has(ex.extras, 'BENCH') && !has(eq.extras, 'BENCH')) return false;
      if (ex.needsSpace && eq.space === 'TIGHT') return false;
      return true;
    },
  };

  // ------------------------------------------------------------------ WeightEngine
  const HEAVY = ['HEAVY_HINGE', 'SWING', 'SQUAT', 'CARRY', 'ROW', 'HEAVY_PRESS', 'PRESS', 'ONE_ARM_BALLISTIC', 'LUNGE'];
  const HINGE_FAM = ['HEAVY_HINGE', 'SWING', 'ONE_ARM_BALLISTIC', 'SNATCH', 'ROW', 'CARRY', 'RACK_CARRY'];
  const SQUAT_FAM = ['SQUAT', 'LUNGE'];
  const MAX_STEP_RATIO = 1.34;
  const WE = {
    effectiveBodyweight(p) { const h = p.heightCm / 100; const b25 = 25 * h * h; return Profile.bmi(p) > 30 ? b25 + 0.4 * (p.weightKg - b25) : p.weightKg; },
    sexFactor: (s) => (s === 'MALE' ? 1.0 : s === 'FEMALE' ? 0.62 : 0.8),
    expFactor: (e) => ({ NEW: 0.7, MONTHS: 0.85, COMFORTABLE: 1.0, ADVANCED: 1.2 }[e]),
    strengthFactor: (s) => ({ NONE: 0.7, SOME: 0.85, REGULAR: 1.0, STRONG: 1.15 }[s || 'NONE']),
    levelFactor(lc, p) { return GRIND.includes(lc) ? Math.max(WE.expFactor(p.experience), WE.strengthFactor(p.strength)) : WE.expFactor(p.experience); },
    ageFactor: (a) => (a >= 65 ? 0.75 : a >= 55 ? 0.85 : a >= 45 ? 0.93 : a < 18 ? 0.8 : 1.0),
    rpeFactor: (rpe) => coerce(1.0 + 0.12 * (7 - coerce(rpe, 1, 10)), 0.6, 1.7),
    baselineRaw(lc, p) { return WE.effectiveBodyweight(p) * fraction(lc) * WE.sexFactor(p.sex) * WE.levelFactor(lc, p) * WE.ageFactor(p.age); },
    calibrationRatio(lc, p, cal) {
      if (!cal) return 1.0;
      const hb = WE.baselineRaw(cal.hingeExercise === 'deadlift' ? 'HEAVY_HINGE' : 'SWING', p);
      const sb = WE.baselineRaw('SQUAT', p);
      const h = hb > 0 ? coerce(cal.bellKg * WE.rpeFactor(cal.hingeRpe) / hb, 0.6, 1.6) : 1.0;
      const s = sb > 0 ? coerce(cal.bellKg * WE.rpeFactor(cal.squatRpe) / sb, 0.6, 1.6) : 1.0;
      if (HINGE_FAM.includes(lc)) return h;
      if (SQUAT_FAM.includes(lc)) return s;
      return 1.0 + 0.6 * (Math.sqrt(h * s) - 1.0);
    },
    baselineKg(ex, p, cal) {
      if (ex.loadClass === 'BODYWEIGHT') return 0;
      let kg = WE.baselineRaw(ex.loadClass, p) * WE.calibrationRatio(ex.loadClass, p, cal);
      if (isDouble(ex)) kg *= 0.85;
      if (Profile.lowRiskOnly(p)) kg *= 0.8;
      return kg;
    },
    snap(target, loads) {
      if (!loads.length) return null;
      const under = loads.filter((x) => x <= target * 1.10 + 1e-6);
      if (under.length) return Math.max(...under);
      const lightest = Math.min(...loads);
      return lightest <= target * 1.35 + 1e-6 ? lightest : null;
    },
    stepUp(kg, loads) { const u = loads.filter((x) => x > kg + 0.01); return u.length ? Math.min(...u) : null; },
    stepDown(kg, loads) { const d = loads.filter((x) => x < kg - 0.01); return d.length ? Math.max(...d) : null; },
    formatFactor: (f) => ({ STRENGTH: 1.0, LADDER: 1.0, EMOM: 0.95, COMPLEX: 0.9, AMRAP: 0.85, INTERVALS: 0.85, CHIPPER: 0.85, TABATA: 0.75, WARMUP: 0.5, COOLDOWN: 0.5 }[f]),
    recommend(ex, state, format = 'STRENGTH', deload = false) {
      if (ex.loadClass === 'BODYWEIGHT' || ex.implement === 'NONE') return { kg: null, feasible: true, reason: 'Bodyweight movement.' };
      const loads = Equip.loads(state.equipment, needsBells(ex));
      if (!loads.length) return { kg: null, feasible: false, reason: isDouble(ex) ? 'Needs a matching pair of bells.' : 'Needs a kettlebell.' };
      const units = state.settings.units;
      const prog = state.progress[ex.id] || null;
      const base = (prog && prog.workingKg != null) ? prog.workingKg : WE.baselineKg(ex, state.profile, state.calibration);
      const target = base * WE.formatFactor(format);
      let kg = WE.snap(target, loads);
      if (kg == null) kg = WE.snap(base, loads);
      if (kg == null) return { kg: null, feasible: false, reason: 'Your lightest bell is too heavy for this one right now.' };
      let reason;
      if (prog && prog.lastChange != null) reason = prog.lastChange;
      else if (prog && prog.workingKg != null) reason = 'Same as last time: ' + UnitFmt.weight(prog.workingKg, units) + ' felt right.';
      else if (state.calibration != null) reason = 'Starting point from your bodyweight, experience and calibration test.';
      else if (GRIND.includes(ex.loadClass) && WE.strengthFactor(state.profile.strength) > WE.expFactor(state.profile.experience)) reason = 'Starting point from your bodyweight and the strength training you already do.';
      else reason = 'Starting point estimated from your bodyweight and experience.';
      if (format !== 'STRENGTH' && prog && prog.workingKg != null && kg < prog.workingKg - 0.01) {
        reason = 'Lighter than your strength bell (' + UnitFmt.weight(prog.workingKg, units) + ') because this block is about pace and reps.';
      }
      if (deload && HEAVY.includes(ex.loadClass)) {
        const d = WE.stepDown(kg, loads);
        if (d != null) { kg = d; reason = 'Deload week: one bell lighter so your body can absorb the training.'; }
      }
      return { kg, feasible: true, reason };
    },
    capacity(kg, reps, rpe) { const rir = coerce(10 - (rpe == null ? 8 : rpe), 0, 5); return kg * (1.0 + (reps + rir) / 30.0); },
    newProgress(id) { return { exId: id, workingKg: null, repLevel: 0, easyStreak: 0, hardStreak: 0, skips: 0, lastEpochDay: -1, capacityKg: null, bestKg: null, history: [], lastChange: null, capped: false, ladder: 0, variedUntil: -1 }; },
    applyFeedback(prev, ex, r, loads, today, units) {
      let p = Object.assign({}, prev || WE.newProgress(ex.id));
      const history = p.history.concat([{ epochDay: today, kg: r.kg, reps: r.doneReps, rpe: r.rpe, completion: r.completion }]).slice(-40);
      if (r.skipped) return Object.assign({}, p, { skips: p.skips + 1, history, lastChange: 'Skipped last time, so we\'ll keep it the same.' });
      const kg = r.kg != null ? r.kg : p.workingKg;
      p = Object.assign({}, p, { workingKg: kg, lastEpochDay: today, history, skips: Math.max(0, p.skips - 1) });
      if (kg != null && r.doneReps > 0) {
        const best = r.bestSet > 0 ? r.bestSet : trunc(r.doneReps / Math.max(1, ex.dose.sets));
        const cap = WE.capacity(kg, Math.max(1, best), r.rpe);
        p.capacityKg = Math.max(cap, p.capacityKg == null ? 0 : p.capacityKg);
        p.bestKg = Math.max(kg, p.bestKg == null ? 0 : p.bestKg);
      }
      const set = (o) => Object.assign({}, p, o);
      if (ex.loadClass === 'BODYWEIGHT' || kg == null) {
        const rpe = r.rpe == null ? 7 : r.rpe;
        if (r.tooHard || r.completion < f32(0.75)) return set({ repLevel: Math.max(0, p.repLevel - 1), lastChange: 'We\'ll ease the reps after last time.' });
        if (rpe <= 6 && r.completion >= f32(0.999)) return set({ repLevel: Math.min(4, p.repLevel + 1), lastChange: 'Adding a few reps after an easy session.' });
        return set({ lastChange: 'Same reps as last time.' });
      }
      const w = UnitFmt.weight(kg, units);
      const rpe = r.rpe == null ? 7 : r.rpe;
      const failed = r.tooHard || r.completion < f32(0.75) || rpe >= 10;
      const hard = rpe >= 9 || r.completion < f32(0.999);
      const easy = rpe <= 7 && r.completion >= f32(0.999);
      const before = p;
      const lad = (x) => x >= 1 && x <= 2;
      let out;
      if (failed) {
        if (p.repLevel > 0) out = set({ repLevel: p.repLevel - 1, hardStreak: 0, easyStreak: 0, lastChange: 'That was a battle at ' + w + ', so we\'re trimming the reps.' });
        else if (lad(p.ladder)) out = set({ ladder: p.ladder - 1, hardStreak: 0, easyStreak: 0, lastChange: 'That was a battle at ' + w + ', so the tempo goes back to normal.' });
        else {
          const down = WE.stepDown(kg, loads);
          if (down != null) out = set({ workingKg: down, hardStreak: 0, easyStreak: 0, capped: false, ladder: 0, lastChange: 'Last time ' + w + ' was too heavy, so today we drop to ' + UnitFmt.weight(down, units) + ' and rebuild.' });
          else out = set({ hardStreak: 0, easyStreak: 0, lastChange: 'Tough last time at ' + w + '. Same bell, fewer reps, focus on form.' });
        }
      } else if (hard) {
        const hs = p.hardStreak + 1;
        if (hs >= 2) {
          const down = p.repLevel === 0 && !lad(p.ladder) ? WE.stepDown(kg, loads) : null;
          if (p.repLevel > 0) out = set({ repLevel: p.repLevel - 1, hardStreak: 0, easyStreak: 0, lastChange: 'Two hard sessions at ' + w + ', so reps come down a notch.' });
          else if (lad(p.ladder)) out = set({ ladder: p.ladder - 1, hardStreak: 0, easyStreak: 0, lastChange: 'Two hard sessions at ' + w + ', so the tempo goes back to normal.' });
          else if (down != null) out = set({ workingKg: down, hardStreak: 0, easyStreak: 0, ladder: 0, lastChange: 'Two hard sessions in a row at ' + w + ', so we step back to ' + UnitFmt.weight(down, units) + '.' });
          else out = set({ hardStreak: 0, easyStreak: 0, lastChange: 'Holding at ' + w + ' until it feels smoother.' });
        } else out = set({ hardStreak: hs, easyStreak: 0, lastChange: 'Last time ' + w + ' was hard work, so we hold here.' });
      } else if (easy) {
        const es = p.easyStreak + 1;
        if (es >= 2 || rpe <= 5) {
          if (p.repLevel < 3) out = set({ repLevel: p.repLevel + 1, easyStreak: 0, hardStreak: 0, lastChange: 'Comfortable at ' + w + ', so we\'re adding reps.' });
          else {
            const up = WE.stepUp(kg, loads);
            if (up != null && up / kg <= MAX_STEP_RATIO) out = set({ workingKg: up, repLevel: 0, easyStreak: 0, capped: false, ladder: 0, lastChange: 'Your last sessions were comfortable at ' + w + ', so today we go to ' + UnitFmt.weight(up, units) + '.' });
            else out = Ladder.climb(p, ex, kg, up, units);
          }
        } else out = set({ easyStreak: es, hardStreak: 0, lastChange: 'Felt good at ' + w + '. One more like that and we progress.' });
      } else out = set({ easyStreak: 0, hardStreak: 0, lastChange: 'Right on target at ' + w + '. Same again.' });
      return Ladder.vary(before, out, today, units);
    },
  };

  /**
   * Progress without a heavier bell: reps first, then a 3-second lowering, then a pause in the hardest position, then
   * the harder variation; only then a big jump to the next bell. Also stalls: a lift that stops moving rotates out.
   */
  const Ladder = {
    TEMPO: 1, PAUSE: 2, VARIATION: 3, MAX_LADDER_JUMP: 1.5, VARY_DAYS: 14,
    climb(p, ex, kg, up, units) {
      const w = UnitFmt.weight(kg, units);
      const next = ex.ballistic ? Ladder.VARIATION : p.ladder + 1;
      const set = (o) => Object.assign({}, p, o);
      if (p.ladder >= Ladder.VARIATION && up != null && up / kg <= Ladder.MAX_LADDER_JUMP) return set({ workingKg: up, repLevel: 0, easyStreak: 0, capped: false, ladder: 0, lastChange: 'You have done everything ' + w + ' can teach you, so today you take the jump to ' + UnitFmt.weight(up, units) + '. Reps start low.' });
      if (p.ladder >= Ladder.VARIATION) return set({ easyStreak: 0, capped: true, lastChange: 'You\'ve outgrown ' + w + ' for this one. A heavier bell would help; see the next-bell advice.' });
      if (next === Ladder.TEMPO) return set({ ladder: Ladder.TEMPO, repLevel: 0, easyStreak: 0, capped: true, lastChange: 'No sensible heavier bell after ' + w + ', so the reps get harder instead: lower each one for 3 seconds.' });
      if (next === Ladder.PAUSE) return set({ ladder: Ladder.PAUSE, repLevel: 0, easyStreak: 0, capped: true, lastChange: 'Slow reps at ' + w + ' are comfortable now, so add a 2-second pause in the hardest position.' });
      return set({ ladder: Ladder.VARIATION, easyStreak: 0, capped: true, lastChange: ex.progression != null ? 'You\'ve got all you can from ' + w + ' here, so the harder version of this lift comes in.' : 'You\'ve outgrown ' + w + ' for this one. A heavier bell would help; see the next-bell advice.' });
    },
    note(p) { return p && p.ladder === 1 ? 'Lower each rep for 3 seconds.' : p && p.ladder === 2 ? 'Lower for 3 seconds and pause 2 seconds in the hardest position.' : null; },
    repCut(p) { return p && p.ladder === 1 ? 2 : p && p.ladder === 2 ? 3 : 0; },
    stalled(p) {
      const h = p.history.filter((x) => x.kg != null && x.reps > 0).slice(-3);
      if (h.length < 3) return false;
      if (h[h.length - 1].epochDay - h[0].epochDay > 35) return false;
      if (h.some((x) => Math.abs(x.kg - h[0].kg) > 0.01)) return false;
      if (h.some((x) => (x.rpe == null ? 8 : x.rpe) <= 7 && x.completion >= f32(0.999))) return false;
      return h[h.length - 1].reps <= h[0].reps;
    },
    vary(before, after, today, units) {
      const changed = after.workingKg !== before.workingKg || after.repLevel !== before.repLevel || after.ladder !== before.ladder;
      if (changed || after.variedUntil >= today || !Ladder.stalled(after)) return after;
      const w = UnitFmt.weight(after.workingKg, units);
      return Object.assign({}, after, { variedUntil: today + Ladder.VARY_DAYS, hardStreak: 0, easyStreak: 0, lastChange: 'Three sessions at ' + w + ' without moving, so a variation of this lift takes over for two weeks where one fits. You come back to it fresh.' });
    },
    varied: (p, today) => p != null && p.variedUntil >= today,
  };

  // ------------------------------------------------------------------ Coach (dose)
  const Coach = {
    restAdjust(state) {
      const base = { NEW: 15, MONTHS: 5, COMFORTABLE: 0, ADVANCED: -5 }[state.profile.experience];
      const last = state.sessions.length ? state.sessions[state.sessions.length - 1] : null;
      const lastRpe = last && last.sessionRpe != null ? last.sessionRpe : 0;
      const age = state.profile.age >= 60 ? 10 : state.profile.age >= 50 ? 5 : 0;
      return base + (lastRpe >= 9 ? 10 : 0) + age;
    },
    intervalPair(state, intensity) {
      const novice = state.profile.experience === 'NEW' || Profile.lowRiskOnly(state.profile);
      if (intensity === 'EASY') return [30, 30];
      if (intensity === 'HARD') return novice ? [40, 20] : [45, 15];
      return novice ? [30, 30] : [40, 20];
    },
  };

  // ------------------------------------------------------------------ Effort
  const LEVELS = [['VERY_EASY', 4, 'Very easy'], ['EASY', 6, 'Easy'], ['GOOD', 7, 'Good'], ['HARD', 9, 'Hard'], ['MAX', 10, 'Max']];
  const Effort = {
    levels: LEVELS.map(([id, rpe, label]) => ({ id, rpe, label })),
    combine(efforts) {
      if (!efforts.length) return null;
      let ws = 0, w = 0;
      efforts.forEach((e, i) => { const k = i + 1; ws += e * k; w += k; });
      return coerce(Math.max(roundToInt(ws / w), Math.max(...efforts) - 1), 1, 10);
    },
    adjust(efforts, setsLeft) {
      if (setsLeft <= 0 || !efforts.length) return null;
      const last = efforts[efforts.length - 1];
      if (last >= 10) return 'DOWN';
      if (efforts.length >= 2 && efforts.slice(-2).every((e) => e >= 9)) return 'DOWN';
      if (efforts.length === 1 && last <= 4) return 'SUGGEST_UP';
      return null;
    },
  };

  // ------------------------------------------------------------------ Insights
  function segmentsOf(plan) { const out = []; for (const b of plan.blocks) for (const s of b.segments) out.push(s); return out; }
  function blockSeconds(b) { return sum(b.segments, (s) => s.seconds); }
  function blockExIds(b) { const ids = []; for (const s of b.segments) for (const it of s.items) ids.push(it.exId); return distinct(ids); }
  function planTotal(p) { return sum(p.blocks, blockSeconds); }
  function mainIds(p) { return distinct([].concat(...p.blocks.filter((b) => b.format !== 'WARMUP' && b.format !== 'COOLDOWN').map(blockExIds))); }
  function allIds(p) { return distinct([].concat(...p.blocks.map(blockExIds))); }

  const MET_BASE = { WARMUP: 3.5, COOLDOWN: 2.3, STRENGTH: 6.0, EMOM: 8.0, INTERVALS: 8.5, LADDER: 7.5, TABATA: 11.0, AMRAP: 9.5, CHIPPER: 9.5, COMPLEX: 9.5 };
  const Insights = {
    fatigued(state) {
      const recent = state.sessions.slice(-3);
      if (recent.length < 3) return false;
      const rpes = recent.map((s) => s.sessionRpe).filter((x) => x != null);
      if (rpes.length === 3 && avg(rpes) >= 8.5) return true;
      const fails = sum(state.sessions.slice(-2), (s) => s.results.filter((r) => r.tooHard || (!r.skipped && r.completion < f32(0.75))).length);
      return fails >= 3;
    },
    met(f, k, i, swings) {
      let base = k === 'REST' ? 2.5 : k === 'TRANSITION' ? 2.0 : MET_BASE[f];
      // kettlebell swings have their own value (9.8) in the 2024 Compendium of Physical Activities
      if (swings && k !== 'REST' && k !== 'TRANSITION' && f !== 'WARMUP' && f !== 'COOLDOWN') base = Math.max(base, 9.8);
      return Math.min(11.0, base * (i === 'EASY' ? 0.85 : i === 'HARD' ? 1.1 : 1.0));
    },
    /** segDone: completed fraction of each segment; maps keyed by segment index (number or string). */
    summarize(plan, segDone, rpe, kgOverride, tooHard, circuitRounds, bodyweightKg, setRpe, counted) {
      rpe = rpe || {}; kgOverride = kgOverride || {}; tooHard = tooHard || []; circuitRounds = circuitRounds || {}; setRpe = setRpe || {}; counted = counted || {};
      const acc = new Map();
      let kcal = 0, resting = 0, idx = 0;
      for (const b of plan.blocks) {
        const main = b.format !== 'WARMUP' && b.format !== 'COOLDOWN';
        for (const s of b.segments) {
          const f = idx < segDone.length ? segDone[idx] : 0;
          const swings = s.items.length > 0 && s.items.every((it) => (find(it.exId) || {}).skill === 'SWING');
          kcal += Insights.met(b.format, s.kind, plan.intensity, swings) * bodyweightKg * s.seconds / 3600.0 * f;
          resting += bodyweightKg * s.seconds / 3600.0 * f;
          if (main && (s.kind === 'WORK' || s.kind === 'CIRCUIT')) {
            const rounds = circuitRounds[idx] != null ? circuitRounds[idx] : null;
            for (const it of s.items) {
              const ex = find(it.exId); if (!ex) continue;
              const sideMult = it.perSide ? 2 : 1;
              let perUnit;
              if (s.kind === 'CIRCUIT' && it.reps == null && it.seconds == null) perUnit = 6.0;
              else if (it.reps != null) perUnit = it.reps * sideMult;
              else if (it.seconds != null && ex.dose.reps != null) perUnit = it.seconds / ex.repSeconds * 0.85;
              else perUnit = 0.0;
              const units = s.kind === 'CIRCUIT' ? (rounds != null ? rounds : (f > 0 ? 1 : 0)) : 1.0;
              let a = acc.get(it.exId);
              if (!a) { a = { kg: kgOverride[it.exId] != null ? kgOverride[it.exId] : it.kg, pres: 0, done: 0, best: 0, bells: isDouble(ex) ? 2 : 1, efforts: [], counted: null, speeds: [] }; acc.set(it.exId, a); }
              if (f > 0 && kgOverride[it.exId] == null && it.kg != null) a.kg = it.kg; // a mid-workout weight change: record the bell of the last set done
              const pres = perUnit * Math.max(units, s.kind === 'CIRCUIT' ? 0.0 : 1.0);
              a.pres += s.kind === 'CIRCUIT' ? pres : perUnit;
              const c = (s.kind === 'WORK' && s.items.length === 1) ? (counted[idx] || null) : null;
              if (c != null && f > 0) a.done += Math.min(c.reps, perUnit * 1.5 + 2);
              else if (s.kind === 'CIRCUIT') a.done += pres * (f > 0 ? 1.0 : 0.0);
              else a.done += perUnit * f;
              if (c != null) { a.counted = (a.counted || 0) + c.reps; for (const v of c.speeds) if (v > 0) a.speeds.push(v); }
              if (s.items.length === 1 && setRpe[idx] != null) a.efforts.push(setRpe[idx]);
              if (f >= 0.999) a.best = Math.max(a.best, roundToInt(perUnit / sideMult));
            }
          }
          idx++;
        }
      }
      const results = [];
      for (const [id, a] of acc) {
        const pres = roundToInt(a.pres), done = roundToInt(a.done);
        const completion = a.pres <= 0 ? (a.done > 0 || pres === 0 ? 1 : 0) : coerce(f32(a.done / a.pres), 0, 1);
        results.push({
          exId: id, kg: a.kg, prescribedReps: pres, doneReps: done, rpe: rpe[id] != null ? rpe[id] : Effort.combine(a.efforts), completion,
          skipped: a.done <= 0 && a.pres > 0, tooHard: has(tooHard, id), bestSet: a.best, setEfforts: a.efforts.slice(), countedReps: a.counted,
          peakSpeed: a.speeds.length ? avg(a.speeds) : null,
        });
      }
      let volume = 0;
      for (const a of acc.values()) volume += (a.kg == null ? 0 : a.kg) * a.done * a.bells;
      return { results, volumeKg: volume, calories: roundToInt(kcal), activeCalories: roundToInt(Math.max(0, kcal - resting)) };
    },
    prs(state, results, units) {
      const out = [];
      for (const r of results) {
        if (r.kg == null || r.skipped || r.completion < f32(0.75)) continue;
        const p = state.progress[r.exId]; const prev = p ? p.bestKg : null;
        if (prev != null && r.kg > prev + 0.01) out.push('Heaviest ' + get(r.exId).name + ': ' + UnitFmt.weight(r.kg, units));
      }
      return out;
    },
    allowedGap(dpw) { return Math.max(1, Math.ceil(7.0 / coerce(dpw, 1, 7))); },
    streak(state, today) {
      const gap = Insights.allowedGap(state.profile.daysPerWeek);
      const days = distinct(state.sessions.map((s) => s.epochDay)).sort((a, b) => a - b);
      if (!days.length) return { current: 0, best: 0, tokens: 1, allowedGapDays: gap, atRisk: false };
      let tokens = 1, cur = 0, best = 0, sinceToken = 0, prev = -1;
      for (const d of days) {
        if (prev < 0 || d - prev <= gap) cur++;
        else if (d - prev <= gap * 2 && tokens > 0) { tokens--; cur++; }
        else cur = 1;
        sinceToken++;
        if (sinceToken >= 6) { sinceToken = 0; tokens = Math.min(3, tokens + 1); }
        best = Math.max(best, cur); prev = d;
      }
      const since = today - prev;
      const alive = since <= gap || (since <= gap * 2 && tokens > 0);
      return { current: alive ? cur : 0, best, tokens, allowedGapDays: gap, atRisk: alive && since >= gap };
    },
    badges: [
      ['first', 'First Forge', 'Finished your first session.', (st) => st.sessions.length > 0],
      ['ten', 'Ten Down', 'Completed ten sessions.', (st) => st.sessions.filter((s) => s.completed).length >= 10],
      ['fifty', 'Half Century', 'Completed fifty sessions.', (st) => st.sessions.filter((s) => s.completed).length >= 50],
      ['swing100', 'Swing 100', '100 swings in a single session.', (st) => st.sessions.some((s) => sum(s.results.filter((r) => SWINGS.includes(r.exId)), (r) => r.doneReps) >= 100)],
      ['swing1000', 'Thousand Swings', '1,000 lifetime swings.', (st) => sum(st.sessions, (s) => sum(s.results.filter((r) => SWINGS.includes(r.exId)), (r) => r.doneReps)) >= 1000],
      ['half_bw_dl', 'Half-Bodyweight Deadlift', 'Deadlifted half your bodyweight.', (st) => st.sessions.some((s) => s.results.some((r) => ['deadlift', 'sumo_deadlift'].includes(r.exId) && (r.kg || 0) >= st.profile.weightKg / 2 && r.completion >= f32(0.99)))],
      ['bw_dl', 'Bodyweight Deadlift', 'Deadlifted your bodyweight.', (st) => st.sessions.some((s) => s.results.some((r) => ['deadlift', 'sumo_deadlift'].includes(r.exId) && (r.kg || 0) >= st.profile.weightKg && r.completion >= f32(0.99)))],
      ['getup', 'Rise Up', 'Completed your first full Turkish get-up.', (st) => st.sessions.some((s) => s.results.some((r) => r.exId === 'turkish_getup' && r.doneReps > 0))],
      ['double', 'Double Trouble', 'Completed a double-bell exercise.', (st) => st.sessions.some((s) => s.results.some((r) => { const e = find(r.exId); return e && isDouble(e) && r.doneReps > 0; }))],
      ['snatch', 'Snatch Club', 'Completed your first snatches.', (st) => st.sessions.some((s) => s.results.some((r) => r.exId === 'snatch' && r.doneReps > 0))],
      ['tonnes10', 'Ten Tonnes', 'Moved 10,000 kg in total.', (st) => sum(st.sessions, (s) => s.volumeKg) >= 10000],
      ['streak12', 'Locked In', 'A 12-session streak on schedule.', (st) => Insights.streak(st, st.sessions.length ? st.sessions[st.sessions.length - 1].epochDay : 0).best >= 12],
      ['program', 'Finisher', 'Completed every week of a program.', (st) => { const e = st.enrollment; if (!e) return false; const p = Programs.find(e.programId); return !!p && e.sessionsDone >= p.weeks * p.daysPerWeek; }],
    ].map(([id, title, description, earned]) => ({ id, title, description, earned })),
    newBadges(state) { return Insights.badges.filter((b) => !(b.id in (state.badges || {})) && b.earned(state)); },
    nextBell(state) {
      const eq = state.equipment, loads = Equip.loads(eq, 1), u = state.settings.units;
      if (!loads.length) {
        const start = WE.baselineKg(get('goblet_squat'), state.profile, state.calibration);
        const fit = STANDARD_KG.filter((k) => k <= start + 1); const kg = fit.length ? fit[fit.length - 1] : 8;
        return { kg, pair: false, why: 'Start with one ' + UnitFmt.weight(kg, u) + ' bell: it suits squats, swings, deadlifts and rows for your size and experience.' };
      }
      const heaviest = Math.max(...loads);
      const progs = Object.values(state.progress);
      const capped = progs.filter((p) => p.capped || (p.workingKg != null && p.workingKg >= heaviest - 0.01 && p.repLevel >= 3));
      if (capped.length) {
        const target = STANDARD_KG.find((k) => k > heaviest + 0.01 && k <= heaviest * MAX_STEP_RATIO) || STANDARD_KG.find((k) => k > heaviest + 0.01) || heaviest + 4;
        const names = capped.map((p) => find(p.exId)).filter(Boolean).map((e) => e.name).slice(0, 2).join(' and ');
        return { kg: target, pair: false, why: 'You\'ve maxed out your ' + UnitFmt.weight(heaviest, u) + ' on ' + names + '. A ' + UnitFmt.weight(target, u) + ' bell is the next sensible step.' };
      }
      const press = get('press');
      if (WE.recommend(press, state).kg == null && Safety.allowed(press, state.profile, Gen.learnedAll(state))) {
        const target = WE.baselineKg(press, state.profile, state.calibration);
        const fit = STANDARD_KG.filter((k) => k <= target + 1); const kg = fit.length ? fit[fit.length - 1] : 4;
        return { kg, pair: false, why: 'Your lightest bell is too heavy for pressing and get-ups. A ' + UnitFmt.weight(kg, u) + ' bell opens up the whole upper-body library.' };
      }
      if (!Equip.loads(eq, 2).length && ['STRENGTH', 'MUSCLE', 'SPORT'].includes(state.profile.primaryGoal)) {
        const counts = new Map();
        for (const p of progs) if (p.workingKg != null) counts.set(p.workingKg, (counts.get(p.workingKg) || 0) + 1);
        let most = null, mc = -1; for (const [k, c] of counts) if (c > mc) { most = k; mc = c; }
        if (most == null) most = loads[trunc(loads.length / 2)];
        return { kg: most, pair: true, why: 'A second ' + UnitFmt.weight(most, u) + ' bell unlocks double-bell work (double front squats, presses and cleans), the fastest route to strength.' };
      }
      for (let i = 0; i + 1 < loads.length; i++) {
        const a = loads[i], b = loads[i + 1];
        if (b / a > MAX_STEP_RATIO) {
          const mid = STANDARD_KG.find((k) => k > a + 0.01 && k < b - 0.01);
          if (mid == null) return null;
          return { kg: mid, pair: false, why: 'The jump from ' + UnitFmt.weight(a, u) + ' to ' + UnitFmt.weight(b, u) + ' is big. A ' + UnitFmt.weight(mid, u) + ' bell makes progress smoother.' };
        }
      }
      return null;
    },
    weeklyReview(state, today) {
      const units = state.settings.units;
      const week = state.sessions.filter((s) => s.epochDay > today - 7);
      const prevWeek = state.sessions.filter((s) => s.epochDay >= today - 13 && s.epochDay <= today - 7);
      if (!week.length) return 'No sessions logged in the last seven days, and that\'s fine. Your next workout picks up exactly where you left off, with the same bells.';
      const volume = sum(week, (s) => s.volumeKg);
      let best = null;
      for (const id of Object.keys(state.progress)) {
        const p = state.progress[id];
        const hist = p.history.filter((h) => h.kg != null);
        const bef = hist.filter((h) => h.epochDay <= today - 7); if (!bef.length) continue;
        const before = bef[bef.length - 1].kg; const now = p.workingKg; if (now == null) continue;
        if (now > before + 0.01 && (best == null || now - before > best[2] - best[1])) best = [id, before, now];
      }
      let first = 'You trained ' + week.length + ' time' + (week.length === 1 ? '' : 's') + ' this week';
      if (prevWeek.length) first += ' (' + prevWeek.length + ' the week before)';
      first += ' and moved ' + UnitFmt.weight(volume, units).replace(' kg', '').replace(' lb', '') + ' ' + (units === 'KG' ? 'kg' : 'lb') + ' in total';
      if (best) first += ', and your ' + get(best[0]).name + ' went from ' + UnitFmt.weight(best[1], units) + ' to ' + UnitFmt.weight(best[2], units);
      first += '.';
      const wp = Programs.weekPlan(state.enrollment, today + 7); const program = wp ? wp[1] : null;
      const climbing = Object.values(state.progress).filter((p) => p.easyStreak >= 1).map((p) => find(p.exId)).filter(Boolean).map((e) => e.name).slice(0, 2);
      let second;
      if (state.deloadUntilDay > today || (program && program.deload)) second = 'Next week is a deload: one bell lighter and a little less volume so you come back stronger.';
      else if (Insights.fatigued(state)) second = 'Recent sessions have been very hard, so next week eases off for a few days before building again.';
      else if (climbing.length) second = 'Next week, ' + climbing.join(' and ') + ' ' + (climbing.length === 1 ? 'is' : 'are') + ' lined up to progress if they feel comfortable again.';
      else second = 'Next week holds your loads steady while the reps get smoother, then we push.';
      return first + ' ' + second;
    },
  };
  const SWINGS = ['two_hand_swing', 'one_hand_swing', 'hand_to_hand_swing', 'american_swing', 'double_swing'];

  // ------------------------------------------------------------------ Programs
  const Programs = {
    get all() { return D.programs; },
    get presets() { return D.presets; },
    find(id) { return id == null ? null : (D.programs.find((p) => p.id === id) || null); },
    weekNumber(e, today) {
      const p = Programs.find(e.programId); if (!p) return 1;
      const byCal = trunc((today - e.startEpochDay) / 7) + 1;
      const bySessions = trunc(e.sessionsDone / p.daysPerWeek) + 1;
      return Math.min(p.weeks, Math.max(1, Math.min(byCal, bySessions + 1) + (e.weekAdjust || 0)));
    },
    dayFor(e, week, sessions = [], today = Number.MAX_SAFE_INTEGER) {
      if (!week.days.length) return null;
      const n = week.days.length;
      const recent = sessions.filter((s) => s.programId === e.programId && s.programDay != null && s.programDay >= 1 && s.programDay <= n && s.epochDay > today - 14);
      if (!recent.length) { const i = e.sessionsDone % n; return [i, week.days[i]]; }
      const lastDone = {};
      for (const s of recent) { const k = s.programDay - 1; lastDone[k] = lastDone[k] == null ? s.epochDay : Math.max(lastDone[k], s.epochDay); }
      const idxs = []; for (let i = 0; i < n; i++) idxs.push(i);
      const i = minBy(idxs, (k) => (lastDone[k] == null ? -Infinity : lastDone[k]));
      return [i == null ? 0 : i, week.days[i == null ? 0 : i]];
    },
    weekPlan(e, today) {
      if (!e) return null;
      const p = Programs.find(e.programId); if (!p) return null;
      const wk = Programs.weekNumber(e, today);
      return [p, p.weekPlans[coerce(wk - 1, 0, p.weekPlans.length - 1)]];
    },
  };

  // ------------------------------------------------------------------ Planner and programme ranking
  const R = (why, n = 0) => ({ why, n });
  const FLAGSHIP = { STRENGTH: 'strength_12', FAT_LOSS: 'fat_loss_8', CONDITIONING: 'conditioning_8', MOBILITY: 'mobility_4', SPORT: 'athletic_power_6', MUSCLE: 'upper_builder_6' };
  const SPECIALISTS = ['core_abs_4', 'glute_builder_6', 'arm_sculptor_4', 'shoulder_builder_6', 'back_posture_4', 'getup_mastery_6'];
  const RELATED = [['STRENGTH', 'MUSCLE'], ['FAT_LOSS', 'CONDITIONING'], ['SPORT', 'CONDITIONING'], ['STRENGTH', 'SPORT'], ['MOBILITY', 'STRENGTH']];
  const related = (a, b) => RELATED.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
  const LOW_RISK_PROGRAMS = ['mobility_4', 'foundations_4', 'back_posture_4'];
  const RECOVERY = ['mobility_4', 'back_posture_4'];
  const COMPLEMENTS_GYM = ['conditioning_8', 'skills_6', 'getup_mastery_6', 'athletic_power_6', 'mobility_4', 'full_body_express_4', 'foundations_4'];
  const DUPLICATES_GYM = ['upper_builder_6', 'arm_sculptor_4', 'shoulder_builder_6'];
  const headline = (p) => [].concat(...p.weekPlans.map((w) => [].concat(...w.days.map((d) => [].concat(...d.blocks.map((b) => b.moves.map((m) => m[0])))))));


  // Add-on finishers (mirrors Finishers.kt): Move Better or Core & Abs as five minutes at the end of every session of
  // another program, rotating through that program's days. On top of the session; not on Express days.
  const Finishers = {
    SECONDS: 300, MOVES: 3,
    source: (f) => (f === 'MOBILITY' ? 'mobility_4' : 'core_abs_4'),
    format: (f) => (f === 'MOBILITY' ? 'INTERVALS' : 'EMOM'),
    offered: (f, programId) => programId != null && programId !== Finishers.source(f),
    title: (f) => (f === 'MOBILITY' ? 'Finisher: Move Better' : 'Finisher: Core & Abs'),
    description: (f) => (f === 'MOBILITY' ? 'Five minutes from Move Better: slow reps into the end ranges of your hips, shoulders and spine. Breathe and pause where it feels tight.'
      : 'Five minutes from Core & Abs: trunk work on the minute. Ribs down, belly braced, clean reps.'),
    days(f) {
      const p = Programs.find(Finishers.source(f)); if (!p) return [];
      const seen = new Set(); const out = [];
      for (const w of p.weekPlans) if (!w.deload) for (const d of w.days) if (!seen.has(d.name)) { seen.add(d.name); out.push(d); }
      return out;
    },
    moves(f, state, used, rotation, learned) {
      const ds = Finishers.days(f); if (!ds.length) return [];
      const fmt = Finishers.format(f); const out = [];
      for (let k = 0; k < ds.length && out.length < Finishers.MOVES; k++) {
        const d = ds[(rotation + k) % ds.length];
        for (const b of d.blocks) for (const alts of b.moves) {
          if (out.length >= Finishers.MOVES) break;
          const ex = alts.map(find).filter(Boolean).find((e) => !used.has(e.id) && !out.some((o) => o.id === e.id) && Gen.formatOk(fmt, e) && Gen.eligible(e, state, learned));
          if (ex) out.push(ex);
        }
      }
      return out;
    },
  };

  // Keeping what earlier programs built (mirrors Keep.kt): once a week a programmed session ends with two hard sets of a
  // move for each area an earlier program trained in the last six months and the current one leaves out.
  const Keep = {
    AREAS: [['PUSH', ['SHOULDERS', 'CHEST', 'TRICEPS']], ['PULL', ['UPPER_BACK', 'LATS', 'BICEPS']], ['LEGS', ['QUADS', 'GLUTES', 'HAMSTRINGS', 'ADDUCTORS']], ['CORE', ['CORE', 'OBLIQUES']]],
    SETS: 2, SWITCH_REST: 20, ROUND_REST: 60, LOOKBACK_DAYS: 182, BUILT_SETS: 12, COVERED_MOVES: 2, MAX_AREAS: 2,
    DESCRIPTION: 'Top-up: two hard sets for what an earlier program built and this one leaves out. Once a week is enough to keep it.',
    hits(i, ex) { return ex.pattern !== 'MOBILITY' && ex.primary.some((m) => Keep.AREAS[i][1].includes(m)); },
    hard(r) { return !r.skipped && (r.completion == null ? 1 : r.completion) >= 0.5 && (r.doneReps > 0 || !r.prescribedReps); },
    note(name) { return 'Top-up from ' + name + ': a couple of hard sets a week with the same bell keep the strength and size you built there.'; },
    coverage(p) {
      const ex = headline(p).map(find).filter(Boolean);
      return Keep.AREAS.map((_, i) => (ex.length ? ex.filter((e) => Keep.hits(i, e)).length / ex.length : 0.0));
    },
    due(state, programId, week, today) {
      const earlier = state.sessions.filter((s) => s.programId != null && s.programId !== programId && s.epochDay >= today - Keep.LOOKBACK_DAYS && s.epochDay < today);
      if (!earlier.length) return [];
      const thisWeek = [].concat(...week.days.map((d) => [].concat(...d.blocks.map((b) => b.moves.map((m) => m[0]))))).map(find).filter(Boolean);
      const recent = [].concat(...state.sessions.filter((s) => s.epochDay > today - 7 && s.epochDay <= today).map((s) => s.results.filter(Keep.hard).map((r) => find(r.exId)).filter(Boolean)));
      const found = [];
      Keep.AREAS.forEach((_, i) => {
        if (thisWeek.filter((e) => Keep.hits(i, e)).length >= Keep.COVERED_MOVES) return;
        if (recent.some((e) => Keep.hits(i, e))) return;
        const done = [];
        for (const s of earlier) for (const r of s.results) { if (!Keep.hard(r)) continue; const e = find(r.exId); if (e && Keep.hits(i, e)) done.push([s.programId, e.id]); }
        if (done.length < Keep.BUILT_SETS) return;
        const count = (k) => { const m = new Map(); for (const d of done) m.set(d[k], (m.get(d[k]) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
        found.push({ area: i, n: done.length, from: count(0)[0][0], moves: count(1).map((x) => x[0]) });
      });
      return found.sort((a, b) => b.n - a.n).slice(0, Keep.MAX_AREAS);
    },
  };
  const FIT_ORDER = ['BEST', 'GOOD', 'STRETCH', 'NOT_SUITED'];
  const planned = (p) => p.weeks * p.daysPerWeek;
  const r1 = (x) => roundToInt(x * 10) / 10.0;

  /** Skill tracks for the six fundamentals: pass criteria measured from the log (and from camera-verified sets, when present). */
  const SkillTracks = {
    get tracks() { return D.trackInfo; },
    byId: (id) => D.trackInfo.find((t) => t.id === id) || null,
    lessonSteps: (id) => { const t = SkillTracks.byId(id); return t ? t.practice.map((x) => x[0]) : []; },
    needed: (t, state) => (has(state.testOut, t.id) ? 1 : t.criteria.sessions),
    passedIds(state) {
      const out = (state.passedTracks || []).slice();
      for (const t of D.trackInfo) if (t.skill != null && has(state.learned, t.skill) && !has(out, t.id)) out.push(t.id);
      return out;
    },
    minKg(t, state) {
      if (t.criteria.loadFraction <= 0.0) return null;
      const ex = find(t.testExercise); if (!ex) return null;
      const rec = WE.recommend(ex, state).kg; if (rec == null) return null;
      return rec * t.criteria.loadFraction;
    },
    qualifies(t, r, minKg) {
      if (r.exId !== t.testExercise || r.skipped || r.tooHard) return false;
      if (r.completion < f32(0.9)) return false;
      const se = r.setEfforts && r.setEfforts.length ? Math.max(...r.setEfforts) : null;
      const effort = r.rpe != null ? r.rpe : se != null ? se : 7;
      if (effort > t.criteria.maxRpe) return false;
      const best = Math.max(r.bestSet || 0, r.countedReps || 0, r.prescribedReps > 0 && r.completion >= f32(0.999) ? r.prescribedReps : 0);
      if (best < t.criteria.reps) return false;
      if (minKg != null && (r.kg || 0.0) + 1e-6 < minKg) return false;
      return true;
    },
    /** {days, filmed}: days that meet the bar, and those backed by a clean filmed set. */
    qualifyingDays(t, state, minKg) {
      const logged = distinct(state.sessions.filter((x) => x.results.some((r) => SkillTracks.qualifies(t, r, minKg))).map((x) => x.epochDay));
      const films = new Map();
      for (const v of (state.verified || [])) if (v.exId === t.testExercise) { if (!films.has(v.epochDay)) films.set(v.epochDay, []); films.get(v.epochDay).push(v); }
      const filmOk = (day) => { const v = films.get(day); if (!v) return null; const reps = sum(v, (x) => x.reps), clean = sum(v, (x) => x.clean); return reps > 0 && clean >= 0.8 * reps; };
      const fromLogs = logged.filter((d) => filmOk(d) !== false);
      const filmOnly = minKg == null ? [...films.keys()].filter((d) => filmOk(d) === true && films.get(d).some((x) => x.clean >= t.criteria.reps)) : [];
      const days = distinct(fromLogs.concat(filmOnly));
      return { days, filmed: days.filter((d) => filmOk(d) === true) };
    },
    progress(state) {
      const passed = SkillTracks.passedIds(state);
      return D.trackInfo.map((t) => {
        const mk = SkillTracks.minKg(t, state);
        const q = SkillTracks.qualifyingDays(t, state, mk);
        const need = SkillTracks.needed(t, state);
        const bests = [].concat(...state.sessions.map((x) => x.results)).filter((r) => r.exId === t.testExercise).map((r) => Math.max(r.bestSet || 0, r.countedReps || 0));
        return { track: t, qualifying: Math.min(q.days.length, need), passed: has(passed, t.id), unlocked: (t.requires || []).every((x) => has(passed, x)),
          bestReps: bests.length ? Math.max(...bests) : 0, minKg: mk, filmed: Math.min(q.filmed.length, need), needed: need, testingOut: has(state.testOut, t.id) };
      });
    },
    newlyPassed(state) {
      const out = []; let have = SkillTracks.passedIds(state);
      for (const t of D.trackInfo) {
        if (has(have, t.id) || !(t.requires || []).every((x) => has(have, x))) continue;
        if (SkillTracks.qualifyingDays(t, state, SkillTracks.minKg(t, state)).days.length >= SkillTracks.needed(t, state)) { out.push(t); have = have.concat([t.id]); }
      }
      return out;
    },
    failedTestOuts(state, session) {
      const passedNow = SkillTracks.newlyPassed(state).map((t) => t.id).concat(SkillTracks.passedIds(state));
      return D.trackInfo.filter((t) => {
        if (!has(state.testOut, t.id) || has(passedNow, t.id)) return false;
        const mk = SkillTracks.minKg(t, state);
        const film = (state.verified || []).filter((v) => v.exId === t.testExercise && v.epochDay === session.epochDay);
        const filmFaulty = film.length > 0 && sum(film, (v) => v.clean) < 0.8 * sum(film, (v) => v.reps);
        return session.results.some((r) => r.exId === t.testExercise && !r.skipped && (r.tooHard || (r.rpe == null ? 0 : r.rpe) > t.criteria.maxRpe || filmFaulty ||
          (r.prescribedReps >= t.criteria.reps && (mk == null || (r.kg || 0.0) + 1e-6 >= mk) && !SkillTracks.qualifies(t, r, mk))));
      });
    },
    next(state) {
      const p = SkillTracks.progress(state).findIndex((x) => x.unlocked && !x.passed);
      return p < 0 ? null : { track: D.trackInfo[p], index: p };
    },
  };

  const Planner = {
    readiness(state, today) {
      const rd = state.ready && state.ready.epochDay === today ? coerce(state.ready.sleep, 0, 2) + coerce(state.ready.energy, 0, 2) : null;
      return {
        score: rd, eased: rd != null && rd <= 1, repShift: 0,
        cap(i) { if (rd == null || rd >= 3) return i; if (rd <= 1) return 'EASY'; return i === 'HARD' ? 'NORMAL' : i; },
      };
    },
    freeWeek(state, today) {
      const normal = { intensity: 'NORMAL', repShift: 0, deload: false };
      if (state.enrollment || Profile.lowRiskOnly(state.profile)) return normal;
      const free = state.sessions.filter((x) => x.programId == null);
      if (!free.length) return normal;
      const progd = state.sessions.filter((x) => x.programId != null).map((x) => x.epochDay);
      const lastProgrammed = progd.length ? Math.max(...progd) : -Infinity;
      const after = free.filter((x) => x.epochDay > lastProgrammed).map((x) => x.epochDay);
      if (!after.length) return normal;
      const anchor = Math.min(...after);
      const novice = state.profile.experience === 'NEW' && (state.profile.strength || 'NONE') === 'NONE' && state.sessions.length < 12;
      const w = trunc(trunc((today - anchor) / 7) % 4);
      if (w === 0) return normal;
      if (w === 1) return { intensity: 'NORMAL', repShift: 1, deload: false };
      if (w === 2) return novice ? { intensity: 'NORMAL', repShift: 1, deload: false } : { intensity: 'HARD', repShift: 1, deload: false };
      const trained = state.sessions.filter((x) => x.epochDay >= today - 21 && x.epochDay <= today).length;
      return trained >= Math.max(4, state.profile.daysPerWeek * 2) ? { intensity: 'EASY', repShift: 0, deload: true } : normal;
    },
    favour(block, emphasis) {
      if (!emphasis) return block;
      const first = [], rest = [];
      for (const alts of block.moves) { const e = find(alts[0]); (e && e.pattern === emphasis ? first : rest).push(alts); }
      return first.length === 0 || rest.length === 0 ? block : Object.assign({}, block, { moves: first.concat(rest) });
    },
    blockDone(state, today) {
      const e = state.enrollment; if (!e) return false;
      const p = Programs.find(e.programId); if (!p) return false;
      if (state.active != null) return false;
      if (e.sessionsDone >= planned(p)) return true;
      const calendarWeek = trunc((today - e.startEpochDay) / 7) + 1;
      return calendarWeek > p.weeks + 1 && e.sessionsDone * 4 >= planned(p) * 3;
    },
    estimate(ex, perf) {
      if (perf.reps <= 0 || perf.completion <= 0) return null;
      const perSet = Math.max(perf.reps / Math.max(ex.dose.sets, 1), 1.0);
      const kg = perf.kg;
      return kg == null || kg <= 0 ? perf.reps : WE.capacity(kg, roundToInt(perSet), perf.rpe);
    },
    measure(state, programId, from, to) {
      const p = Programs.find(programId);
      const logs = state.sessions.filter((x) => x.epochDay >= from && x.epochDay <= to && (x.programId === programId || x.customId != null));
      const rpes = logs.map((x) => x.sessionRpe).filter((x) => x != null);
      const gains = new Map(); let bellsUp = 0; const stalled = [];
      for (const prog of Object.values(state.progress)) {
        const ex = find(prog.exId); if (!ex) continue;
        if (!has(ex.roles, 'MAIN') && !has(ex.roles, 'FINISHER')) continue;
        const h = prog.history.filter((x) => x.epochDay >= from && x.epochDay <= to && x.reps > 0);
        if (h.length < 2) continue;
        const nFirst = Math.max(1, Math.min(2, trunc(h.length / 2)));
        const firstPerfs = h.slice(0, nFirst), lastPerfs = h.slice(h.length - nFirst);
        const ea = firstPerfs.map((x) => Planner.estimate(ex, x)).filter((x) => x != null); if (!ea.length) continue;
        const eb = lastPerfs.map((x) => Planner.estimate(ex, x)).filter((x) => x != null); if (!eb.length) continue;
        const a = avg(ea), b = avg(eb);
        if (a <= 0) continue;
        const pct = coerce((b / a - 1.0) * 100.0, -50.0, 100.0);
        if (!gains.has(ex.pattern)) gains.set(ex.pattern, []);
        gains.get(ex.pattern).push(pct);
        const k0 = h[0].kg, k1 = h[h.length - 1].kg;
        if (k0 != null && k1 != null && k1 > k0 + 0.01) bellsUp++;
        if (h.length >= 3 && pct <= 0.5) stalled.push([ex.id, pct]);
      }
      const g = {}; for (const [k, v] of gains) g[k] = r1(avg(v));
      const passed = SkillTracks.passedIds(state);
      const tracks = D.trackInfo.filter((t) => {
        if (!has(passed, t.id)) return false;
        const days = SkillTracks.qualifyingDays(t, state, SkillTracks.minKg(t, state)).days;
        const latest = days.length ? Math.max(...days) : -Infinity;
        return latest >= from && latest <= to;
      }).map((t) => t.id);
      const tests = distinct((state.tests || []).filter((x) => x.passed && x.epochDay >= from && x.epochDay <= to).map((x) => x.testId));
      return {
        programId, startEpochDay: from, endEpochDay: to, sessions: logs.length, planned: p ? planned(p) : logs.length,
        avgRpe: rpes.length ? r1(avg(rpes)) : null, gains: g, bellsUp, tracksPassed: tracks, testsPassed: tests,
        stalled: stalled.map((x, i) => [x, i]).sort((x, y) => x[0][1] - y[0][1] || x[1] - y[1]).slice(0, 3).map((x) => x[0][0]),
      };
    },
    report(state, today) { const e = state.enrollment; return e ? Planner.measure(state, e.programId, e.startEpochDay, today) : null; },
    close(state, today) {
      const e = state.enrollment; if (!e) return state;
      const p = Programs.find(e.programId);
      const keep = p != null && e.sessionsDone >= p.daysPerWeek * 2;
      const blocks = keep ? (state.blocks || []).concat([Planner.measure(state, e.programId, e.startEpochDay, today)]).slice(-24) : (state.blocks || []);
      return Object.assign({}, state, { enrollment: null, blocks });
    },
    start(state, programId, emphasis, today) {
      // A chosen finisher carries over to the next program, unless that program is where the finisher comes from.
      const fin = state.enrollment && state.enrollment.finisher && Finishers.offered(state.enrollment.finisher, programId) ? state.enrollment.finisher : null;
      return Object.assign({}, Planner.close(state, today), { enrollment: { programId, startEpochDay: today, sessionsDone: 0, weekAdjust: 0, lastReviewDay: -1, sessionsAtReview: 0, emphasis: emphasis || null, finisher: fin } });
    },
    basis(state, today) { return (Planner.blockDone(state, today) ? Planner.report(state, today) : null) || (state.blocks && state.blocks.length ? state.blocks[state.blocks.length - 1] : null); },
    weakest(r) {
      if (!r) return null;
      const g = Object.entries(r.gains || {}).filter(([k]) => k !== 'MOBILITY' && k !== 'FULL_BODY');
      if (g.length < 2) return null;
      g.sort((x, y) => PATTERN_ORD.indexOf(x[0]) - PATTERN_ORD.indexOf(y[0]));
      const low = minBy(g, (x) => x[1]);
      return low[1] <= avg(g.map((x) => x[1])) - 3.0 ? low[0] : null;
    },
    share(p, pattern) {
      const ex = headline(p).map(find).filter(Boolean);
      return ex.length ? ex.filter((e) => e.pattern === pattern).length / ex.length : 0.0;
    },
    adjust(p, state, today) {
      let score = 0; const r = []; const prof = state.profile; const od = prof.otherDays || 0;
      if (od >= 2) {
        if (COMPLEMENTS_GYM.includes(p.id)) { score += 8; r.push(R('COMPLEMENTS_GYM', od)); }
        if (od >= 3 && DUPLICATES_GYM.includes(p.id)) score -= 6;
        if (p.daysPerWeek + od > 6) score -= 8;
      }
      const last = Planner.basis(state, today); if (!last) return [score, r];
      if ((last.avgRpe == null ? 0.0 : last.avgRpe) >= 8.5) {
        if (RECOVERY.includes(p.id)) { score += 15; r.unshift(R('RECOVERY')); }
        else if (p.weekPlans.filter((w) => w.intensity === 'HARD').length * 2 > p.weekPlans.length) score -= 8;
      }
      const w = Planner.weakest(last);
      if (w) {
        const sh = Planner.share(p, w);
        if (sh >= 0.25) { score += 10; r.unshift(R('WEAK_AREA', PATTERN_ORD.indexOf(w))); } else if (sh >= 0.15) score += 4;
      }
      const tp = SkillTracks.next(state);
      if (tp) {
        const ids = new Set([].concat(...p.weekPlans.map((w) => [].concat(...w.days.map((d) => [].concat(...d.blocks.map((b) => [].concat(...b.moves)))))))); 
        if (ids.has(tp.track.testExercise) && p.id !== last.programId) { score += 6; r.push(R('SKILL_NEXT', tp.index)); }
      }
      const prev = Programs.find(last.programId);
      if (prev && p.id !== prev.id && p.goal === prev.goal && last.sessions * 4 >= last.planned * 3) { score += 5; r.push(R('BUILDS_ON')); }
      // Balance across blocks: favour a programme that trains what the last one left out, and do not stack a second
      // block focused on the same area straight after the first.
      if (prev && p.id !== prev.id) {
        const before = Keep.coverage(prev), now = Keep.coverage(p);
        const gap = before.findIndex((v, i) => v < 0.12 && now[i] >= 0.2);
        if (gap >= 0) { score += 6; r.unshift(R('BALANCES', gap)); }
        const ai = before.indexOf(Math.max(...before)), bi = now.indexOf(Math.max(...now));
        if (ai === bi && before[ai] >= 0.45 && now[bi] >= 0.45) score -= 4;
      }
      return [score, r];
    },
    next(state, today, n = 3) {
      const weak = Planner.weakest(Planner.basis(state, today));
      return Coach.rank(state, today).filter((f) => f.fit === 'BEST' || f.fit === 'GOOD').slice(0, n)
        .map((f) => ({ fit: f, emphasis: weak && Planner.share(f.program, weak) > 0.0 ? weak : null }));
    },
  };
  const PATTERN_ORD = ['HINGE', 'SQUAT', 'LUNGE', 'PUSH', 'PULL', 'CARRY', 'ROTATION', 'CORE', 'FULL_BODY', 'MOBILITY'];

  Object.assign(Coach, {
    swaps(p, state) {
      const ids = distinct(headline(p)).map(find).filter(Boolean);
      if (!ids.length) return { level: 0, equipment: 0, limitation: 0, locked: 0 };
      const prof = state.profile; const learned = Gen.learnedAll(state);
      let level = 0, equip = 0, lim = 0, locked = 0;
      for (const ex of ids) {
        if (!Safety.allowed(ex, prof, ALL_SKILLS)) lim++;
        else if (!Safety.equipmentOk(ex, state.equipment) || !WE.recommend(ex, state).feasible || Coach.tooLight(ex, state)) equip++;
        else if (!Safety.allowed(ex, prof, learned)) locked++;
        else if (ex.difficulty > Safety.capFor(ex, prof, state.sessions.length)) level++;
      }
      const pct = (n) => roundToInt(n * 100.0 / ids.length);
      return { level: pct(level), equipment: pct(equip), limitation: pct(lim), locked: pct(locked) };
    },
    tooLight(ex, state) {
      if (ex.loadClass === 'BODYWEIGHT' || ex.implement === 'NONE') return false;
      const loads = Equip.loads(state.equipment, needsBells(ex)); if (!loads.length) return false;
      const heaviest = Math.max(...loads);
      const pr = state.progress[ex.id];
      const want = pr && pr.workingKg != null ? pr.workingKg : WE.baselineKg(ex, state.profile, state.calibration);
      return want > 0 && heaviest < want * 0.6;
    },
    finished(state, id) {
      const p = Programs.find(id); if (!p) return null;
      const logs = state.sessions.filter((x) => x.programId === id);
      return logs.length >= trunc(p.weeks * p.daysPerWeek * 3 / 4) && logs.length ? Math.max(...logs.map((x) => x.epochDay)) : null;
    },
    rank(state, today) {
      const prof = state.profile; const sessions = state.sessions.length;
      const foundationsDone = Coach.finished(state, 'foundations_4') != null;
      const fits = D.programs.map((p) => {
        let score = 50; const r = [];
        if (p.goal === prof.primaryGoal) { score += 30; r.push(R('GOAL_MATCH')); }
        else if (p.goal === prof.secondaryGoal) { score += 15; r.push(R('SECONDARY_GOAL')); }
        else if (related(p.goal, prof.primaryGoal)) { score += 8; r.push(R('RELATED_GOAL')); }
        else { score -= 10; r.push(R('OTHER_GOAL')); }
        const beginner = prof.experience === 'NEW' || (prof.experience === 'MONTHS' && sessions < 6);
        if (p.id === 'foundations_4' && beginner && !foundationsDone) { score += 50; r.unshift(R('START_HERE')); }
        if (p.id === 'foundations_4' && !beginner) score -= 25;
        if (foundationsDone && p.id !== 'foundations_4' && beginner) { score += 5; r.push(R('NEXT_STEP')); }
        if (FLAGSHIP[prof.primaryGoal] === p.id) score += 6;
        if (SPECIALISTS.includes(p.id) && p.goal !== prof.secondaryGoal) score -= 4;
        const sw = Coach.swaps(p, state);
        if (sw.level >= 40) { score -= 15; r.push(R('TOO_ADVANCED', sw.level)); } else if (sw.level >= 20) score -= 5;
        if (sw.locked >= 30) { score -= 10; r.push(R('MANY_LOCKED', sw.locked)); }
        if (sw.equipment >= 30) { score -= 15; r.push(R('MANY_EQUIPMENT_SWAPS', sw.equipment)); }
        if (sw.limitation >= 30) { score -= 15; r.push(R('MANY_LIMITATION_SWAPS', sw.limitation)); }
        if (p.daysPerWeek === prof.daysPerWeek) { score += 8; r.push(R('DAYS_MATCH', p.daysPerWeek)); }
        else if (p.daysPerWeek > prof.daysPerWeek) { score -= 12; r.push(R('MORE_DAYS', p.daysPerWeek)); }
        else { score -= 3; r.push(R('FEWER_DAYS', p.daysPerWeek)); }
        const fd = Coach.finished(state, p.id);
        if (fd != null && today - fd < 60) { score -= 20; r.push(R('JUST_FINISHED')); }
        const [d, why] = Planner.adjust(p, state, today); score += d;
        for (const w of why) { if (w.why === 'RECOVERY' || w.why === 'WEAK_AREA') r.unshift(w); else r.push(w); }
        const low = Profile.lowRiskOnly(prof);
        const blocked = low && !LOW_RISK_PROGRAMS.includes(p.id);
        if (low && !blocked) { score += 20; r.unshift(R('LOW_RISK')); }
        if (blocked) r.unshift(R('NEEDS_CLEARANCE'));
        const sc = coerce(score, 0, 100);
        let fit;
        if (blocked) fit = 'NOT_SUITED';
        else if (low) fit = sc >= 75 ? 'BEST' : 'GOOD';
        else if (sw.level >= 60 || sw.limitation >= 50 || sw.equipment >= 50) fit = 'STRETCH';
        else if (sc >= 75) fit = 'BEST'; else if (sc >= 55) fit = 'GOOD'; else fit = 'STRETCH';
        return { program: p, score: sc, fit, reasons: r };
      });
      const sorted = fits.map((f, i) => [f, i]).sort((a, b) => FIT_ORDER.indexOf(a[0].fit) - FIT_ORDER.indexOf(b[0].fit) || b[0].score - a[0].score || a[1] - b[1]).map((x) => x[0]);
      return sorted.map((f, i) => (f.fit === 'BEST' && i > 0 ? Object.assign({}, f, { fit: 'GOOD' }) : f));
    },
    top(state, today) { return Coach.rank(state, today).find((f) => f.fit === 'BEST' || f.fit === 'GOOD') || null; },
  });

  // ------------------------------------------------------------------ Generator
  const COOLDOWN = 120, WARMUP = 180;
  /** Session length = minutes of main work (15 = Express: the original 20 minutes in total). */
  const SessionLength = {
    EXPRESS: 15, options: [15, 20, 25],
    normalize: (m) => (m <= 15 ? 15 : m >= 25 ? 25 : 20),
    totalMinutes(m) { const [w, mm, c] = Gen.budget(m); return Math.trunc((w + mm + c) / 60); },
    defaultFor: (goal) => (goal === 'MUSCLE' || goal === 'CONDITIONING' || goal === 'FAT_LOSS' ? 25 : 20),
  };
  const SLOT_PATTERNS = {
    HINGE: (e) => e.pattern === 'HINGE',
    SQUAT: (e) => e.pattern === 'SQUAT' || e.pattern === 'LUNGE',
    LOWER: (e) => ['HINGE', 'SQUAT', 'LUNGE'].includes(e.pattern),
    PUSH: (e) => e.pattern === 'PUSH',
    PULL: (e) => e.pattern === 'PULL',
    UPPER: (e) => e.pattern === 'PUSH' || e.pattern === 'PULL',
    CORE: (e) => e.pattern === 'CORE' || e.pattern === 'ROTATION',
    CARRY: (e) => e.pattern === 'CARRY',
    BALLISTIC: (e) => e.ballistic || e.pattern === 'FULL_BODY',
    MOBILITY: (e) => ['MOBILITY', 'ROTATION', 'CORE'].includes(e.pattern) || e.id.startsWith('tgu_'),
  };
  const FORMAT_NAME = { WARMUP: 'Warm-up', COOLDOWN: 'Cool-down', STRENGTH: 'Strength', EMOM: 'EMOM', AMRAP: 'AMRAP', INTERVALS: 'Intervals', LADDER: 'Ladder', COMPLEX: 'Complex', TABATA: 'Tabata', CHIPPER: 'Chipper' };

  const Gen = {
    COOLDOWN, WARMUP,
    formatName: (f) => FORMAT_NAME[f],
    budget(m) {
      const n = SessionLength.normalize(m);
      return n === 15 ? [WARMUP, 20 * 60 - WARMUP - COOLDOWN, COOLDOWN] : n === 20 ? [WARMUP, 20 * 60, COOLDOWN] : [WARMUP, 25 * 60, COOLDOWN];
    },
    rampable(ex, state) {
      return needsBells(ex) > 0 && ex.loadClass !== 'BODYWEIGHT' && ex.skill !== 'GETUP' && ex.id !== 'turkish_getup' && WE.recommend(ex, state, 'WARMUP').kg != null;
    },
    learnedAll(state) {
      const out = (state.learned || []).concat(Safety.autoLearned(state.profile.experience));
      for (const id of (state.practiceTracks || []).concat(state.testOut || [])) {
        const t = D.tracks.find((x) => x.id === id); if (t && t.skill) out.push(t.skill);
      }
      return distinct(out);
    },
    eligible(ex, state, learned) {
      const cap = Safety.capFor(ex, state.profile, state.sessions.length);
      return ex.difficulty <= cap && Safety.allowed(ex, state.profile, learned || Gen.learnedAll(state)) && Safety.equipmentOk(ex, state.equipment) && WE.recommend(ex, state).feasible;
    },
    slotMatches: (slot, ex) => SLOT_PATTERNS[slot](ex),
    formatOk(fmt, ex) {
      if (fmt === 'COMPLEX') return ex.implement === 'ONE_BELL';
      if (fmt === 'TABATA') return !ex.dose.perSide && ex.dose.reps != null && ex.difficulty <= 3;
      return true;
    },
    slotFor(ex) {
      return { HINGE: 'HINGE', SQUAT: 'SQUAT', LUNGE: 'SQUAT', PUSH: 'PUSH', PULL: 'PULL', CORE: 'CORE', ROTATION: 'CORE', CARRY: 'CARRY', FULL_BODY: 'BALLISTIC', MOBILITY: 'MOBILITY' }[ex.pattern];
    },
    moveCount(fmt, content) {
      switch (fmt) {
        case 'STRENGTH': return content >= 600 ? 4 : 2;
        case 'EMOM': return content >= 540 ? 3 : 2;
        case 'LADDER': case 'TABATA': return 2;
        case 'COMPLEX': return content >= 600 ? 4 : 3;
        case 'CHIPPER': return 5;
        default: return content >= 420 ? 4 : 3;
      }
    },
    deloadBlocks(blocks, goal) {
      const target = goal === 'STRENGTH' || goal === 'MUSCLE' ? 'STRENGTH' : 'INTERVALS';
      return [{ format: target, moves: [].concat(...blocks.map((b) => b.moves)) }];
    },
    slots(format, focus, goal) {
      if (goal === 'MOBILITY' && (format === 'INTERVALS' || format === 'STRENGTH')) return ['SQUAT', 'MOBILITY', 'HINGE', 'MOBILITY'];
      switch (format) {
        case 'STRENGTH': return focus === 'LOWER' ? ['HINGE', 'CORE', 'SQUAT', 'CARRY'] : focus === 'UPPER_CORE' ? ['PUSH', 'PULL', 'PUSH', 'CORE'] : focus === 'CONDITIONING' ? ['BALLISTIC', 'PUSH', 'SQUAT', 'PULL'] : ['HINGE', 'PUSH', 'SQUAT', 'PULL'];
        case 'EMOM': return focus === 'LOWER' ? ['HINGE', 'SQUAT', 'CORE'] : focus === 'UPPER_CORE' ? ['PUSH', 'PULL', 'CORE'] : focus === 'CONDITIONING' ? ['BALLISTIC', 'SQUAT', 'CORE'] : ['BALLISTIC', 'SQUAT', 'UPPER'];
        case 'AMRAP': case 'INTERVALS': case 'CHIPPER': {
          const base = focus === 'LOWER' ? ['HINGE', 'SQUAT', 'CORE', 'CARRY'] : focus === 'UPPER_CORE' ? ['PUSH', 'PULL', 'CORE', 'CARRY'] : focus === 'CONDITIONING' ? ['BALLISTIC', 'SQUAT', 'UPPER', 'CORE'] : ['BALLISTIC', 'SQUAT', 'PUSH', 'PULL'];
          return format === 'CHIPPER' ? base.concat(['CARRY']) : base;
        }
        case 'LADDER': return focus === 'LOWER' ? ['HINGE', 'SQUAT'] : focus === 'UPPER_CORE' ? ['PUSH', 'PULL'] : focus === 'CONDITIONING' ? ['BALLISTIC', 'SQUAT'] : ['PUSH', 'SQUAT'];
        case 'COMPLEX': return ['BALLISTIC', 'PULL', 'PUSH', 'SQUAT'];
        case 'TABATA': return ['BALLISTIC', 'SQUAT'];
        default: return [];
      }
    },
    shapesFor(goal) {
      switch (goal) {
        case 'FAT_LOSS': return [['INTERVALS', 'TABATA'], ['AMRAP', 'TABATA'], ['COMPLEX', 'INTERVALS'], ['EMOM', 'TABATA']];
        case 'STRENGTH': return [['STRENGTH'], ['STRENGTH', 'EMOM'], ['STRENGTH', 'LADDER']];
        case 'MUSCLE': return [['STRENGTH', 'LADDER'], ['STRENGTH', 'INTERVALS'], ['COMPLEX', 'STRENGTH']];
        case 'CONDITIONING': return [['EMOM', 'TABATA'], ['INTERVALS', 'CHIPPER'], ['AMRAP'], ['CHIPPER', 'TABATA']];
        case 'MOBILITY': return [['INTERVALS'], ['STRENGTH', 'INTERVALS']];
        default: return [['COMPLEX', 'EMOM'], ['EMOM', 'INTERVALS'], ['STRENGTH', 'TABATA']];
      }
    },
    secondSize: (f) => (f === 'TABATA' ? 240 : f === 'CHIPPER' ? 360 : f === 'STRENGTH' ? 420 : 300),
    resolveFocus(f, state, week) {
      if (f !== 'AUTO') return f;
      if (week) return week.focusCycle[state.sessions.length % week.focusCycle.length];
      const p = state.profile;
      if (p.primaryGoal === 'CONDITIONING' || p.primaryGoal === 'FAT_LOSS') return state.sessions.length % 3 === 2 ? 'CONDITIONING' : 'FULL';
      if (p.daysPerWeek >= 4) return ['LOWER', 'UPPER_CORE', 'FULL', 'CONDITIONING'][state.sessions.length % 4];
      return 'FULL';
    },
    reps(ex, goal, fmt, state, shift, intensity, deload) {
      const anchor = ex.dose.reps; if (anchor == null) return 0;
      const prog = state.progress[ex.id];
      if (ex.id === 'turkish_getup') return 1 + Math.min(1, prog ? prog.repLevel : 0);
      const goalReps = { STRENGTH: 6, SPORT: 6, MUSCLE: 10, FAT_LOSS: 12, CONDITIONING: 12, MOBILITY: 8 }[goal];
      let r = roundToInt((anchor + goalReps) / 2.0);
      if (ex.ballistic && ex.loadClass === 'SWING') r = Math.max(r, goal === 'STRENGTH' ? 10 : 15);
      r += (prog ? prog.repLevel : 0) + shift;
      r += intensity === 'EASY' ? -2 : intensity === 'HARD' ? 2 : 0;
      if (fmt === 'STRENGTH' && !deload) r -= Ladder.repCut(prog);
      if (deload) r = roundToInt(r * 0.7);
      if (fmt === 'EMOM') r = Math.min(r, Math.max(2, trunc(32.0 / ex.repSeconds)));
      else if (fmt === 'COMPLEX') r = Math.min(r, 6);
      if (ex.skill === 'SWING' && Safety.earlySwing(state)) r = Math.min(r, EARLY_SWING_REPS);
      return coerce(r, 1, 30);
    },
    item(ex, reps, seconds, kg, note = null) {
      return { exId: ex.id, reps, seconds, kg, perSide: ex.dose.perSide || (ex.unilateral && ex.dose.perSide), note };
    },
    buildBlock(fmt, exs, content, transition, state, goal, intensity, deload, shift, reasons) {
      const loads = {};
      for (const ex of exs) {
        const rec = WE.recommend(ex, state, fmt, deload);
        loads[ex.id] = rec.kg;
        if (rec.kg != null) reasons.set(ex.id, rec.reason);
      }
      if (fmt === 'COMPLEX') {
        const ks = exs.map((e) => loads[e.id]).filter((x) => x != null);
        const common = ks.length ? Math.min(...ks) : null;
        for (const ex of exs) if (loads[ex.id] != null) { loads[ex.id] = common; reasons.set(ex.id, 'Complexes use one bell for every move, so it\'s set by the hardest one.'); }
      }
      const kgOf = (id) => (loads[id] === undefined ? null : loads[id]);
      const tempo = goal === 'MOBILITY' ? 'Slow tempo: 3 seconds down, pause, smooth up.' : null;
      const segs = [];
      segs.push({ kind: 'TRANSITION', seconds: transition, items: exs.map((e) => ({ exId: e.id, reps: null, seconds: null, kg: kgOf(e.id), perSide: false, note: null })), label: 'Set up', cue: 'Next: ' + FORMAT_NAME[fmt] + '. Get your bells ready.' });
      const segSum = () => sum(segs, (s) => s.seconds);
      const addRemainder = (spread = false, cap = 15) => {
        const used = segSum() - transition;
        let rem = content - used;
        if (rem <= 0) return;
        const restIdx = []; segs.forEach((s, i) => { if (s.kind === 'REST') restIdx.push(i); });
        if (spread && restIdx.length) {
          const each = Math.min(cap, trunc(rem / restIdx.length));
          if (each > 0) for (const i of restIdx) { segs[i] = Object.assign({}, segs[i], { seconds: segs[i].seconds + each }); rem -= each; }
        }
        if (rem <= 0) return;
        const last = segs[segs.length - 1];
        if (last.kind === 'REST') segs[segs.length - 1] = Object.assign({}, last, { seconds: last.seconds + rem, label: 'Recover', cue: 'Breathe. Walk it off, sip some water.' });
        else segs.push({ kind: 'REST', seconds: rem, items: [], label: 'Recover', cue: 'Breathe. Walk it off, sip some water.' });
      };
      const R = (ex) => Gen.reps(ex, goal, fmt, state, shift, intensity, deload);
      if (fmt === 'STRENGTH') {
        const pairs = []; for (let i = 0; i < exs.length; i += 2) pairs.push(exs.slice(i, i + 2));
        const rest = (goal === 'STRENGTH' ? 45 : goal === 'MUSCLE' ? 35 : 30) + (deload ? 15 : 0) + (intensity === 'EASY' ? 10 : intensity === 'HARD' ? -10 : 0) + Coach.restAdjust(state);
        const work = (ex) => (ex.dose.perSide ? 60 : ex.dose.seconds != null ? ex.dose.seconds + 5 : 45);
        const rounds = pairs.map((pr) => sum(pr, (e) => work(e) + rest));
        const a = avg(rounds);
        const totalRounds = Math.max(pairs.length, trunc(content / a));
        const perPair = pairs.map(() => trunc(totalRounds / pairs.length));
        for (let i = 0; i < totalRounds % pairs.length; i++) perPair[i]++;
        pairs.forEach((pr, pi) => {
          for (let set = 1; set <= perPair[pi]; set++) {
            pr.forEach((ex, ei) => {
              const w = work(ex);
              if (segSum() - transition + w + rest > content) return;
              const label = String.fromCharCode(65 + pi) + (ei + 1) + ' - Set ' + set + ' of ' + perPair[pi];
              segs.push({ kind: 'WORK', seconds: w, items: [Gen.item(ex, ex.dose.reps != null ? R(ex) : null, ex.dose.seconds, kgOf(ex.id), tempo != null ? tempo : (ex.dose.reps != null && !deload ? Ladder.note(state.progress[ex.id]) : null))], label, cue: ex.cues[0] });
              const nxt = pr[ei + 1];
              segs.push({ kind: 'REST', seconds: rest, items: [], label: 'Rest', cue: ei === pr.length - 1 ? 'Shake it out.' : 'Next: ' + (nxt ? nxt.name : '') });
            });
          }
        });
        addRemainder(true, 30);
      } else if (fmt === 'EMOM') {
        const minutes = trunc(content / 60);
        for (let m = 0; m < minutes; m++) {
          const ex = exs[m % exs.length];
          const r = ex.dose.reps != null ? R(ex) : null;
          const sides = ex.dose.perSide ? 2 : 1;
          const work = r != null ? coerce(trunc(Math.ceil(r * ex.repSeconds * sides * 1.2 + 6)), 20, 50) : Math.min(40, ex.dose.seconds != null ? ex.dose.seconds : 30);
          segs.push({ kind: 'WORK', seconds: work, items: [Gen.item(ex, r, r == null ? work : null, kgOf(ex.id))], label: 'Minute ' + (m + 1) + ' of ' + minutes, cue: 'Start on the minute.' });
          const nxt = exs[(m + 1) % exs.length];
          segs.push({ kind: 'REST', seconds: 60 - work, items: [], label: 'Rest', cue: m + 1 < minutes ? 'Rest until the minute is up. Next: ' + nxt.name : 'Rest until the minute is up.' });
        }
        addRemainder();
      } else if (fmt === 'INTERVALS' || fmt === 'TABATA') {
        const [w, r] = fmt === 'TABATA' ? [20, 10] : goal === 'MOBILITY' ? [45, 15] : Coach.intervalPair(state, intensity);
        const cycles = fmt === 'TABATA' && content <= 270 ? 8 : trunc(content / (w + r));
        for (let c = 0; c < cycles; c++) {
          const ex = exs[c % exs.length];
          const est = Math.max(1, roundToInt(w / ex.repSeconds * 0.85));
          const note = tempo != null ? tempo : ex.dose.perSide ? 'Switch sides halfway. Aim for about ' + Math.max(1, trunc(est / 2)) + ' each side.' : ex.dose.reps == null ? 'Hold strong for the whole interval.' : 'Steady pace, about ' + est + ' reps.';
          const round = trunc(c / exs.length) + 1;
          const rounds = trunc((cycles + exs.length - 1) / exs.length);
          segs.push({ kind: 'WORK', seconds: w, items: [Gen.item(ex, null, w, kgOf(ex.id), note)], label: fmt === 'TABATA' ? 'Tabata ' + (c + 1) + ' of ' + cycles : 'Round ' + round + ' of ' + rounds, cue: ex.cues[0] });
          segs.push({ kind: 'REST', seconds: r, items: [], label: 'Rest', cue: 'Next: ' + exs[(c + 1) % exs.length].name });
        }
        addRemainder();
      } else if (fmt === 'AMRAP') {
        const items = exs.map((ex) => { const r = ex.dose.reps != null ? R(ex) : null; return Gen.item(ex, r, r == null ? 20 : null, kgOf(ex.id), tempo); });
        segs.push({ kind: 'CIRCUIT', seconds: content, items, label: 'AMRAP ' + trunc(content / 60) + ' min', cue: 'As many rounds as you can with good form. Tap + after each round.' });
      } else if (fmt === 'LADDER') {
        const items = exs.map((ex) => Gen.item(ex, null, null, kgOf(ex.id), ex.dose.perSide ? 'Each rung: that many reps per side.' : null));
        segs.push({ kind: 'CIRCUIT', seconds: content, items, label: 'Ladder ' + trunc(content / 60) + ' min', cue: 'Climb 2, 4, 6, 8, 10 reps of each move, then start again at 2. Tap + after each rung.' });
      } else if (fmt === 'COMPLEX') {
        const rest = intensity === 'EASY' ? 75 : intensity === 'HARD' ? 45 : 60;
        const rounds = Math.max(1, trunc(content / (60 + rest)));
        const n = 5 + coerce(shift, -2, 2);
        for (let round = 1; round <= rounds; round++) {
          segs.push({ kind: 'WORK', seconds: 60, items: exs.map((it) => Gen.item(it, it.dose.reps != null ? n : null, it.dose.reps == null ? 15 : null, kgOf(it.id))), label: 'Complex round ' + round + ' of ' + rounds, cue: 'Flow from one move to the next without putting the bell down.' });
          segs.push({ kind: 'REST', seconds: rest, items: [], label: 'Rest', cue: 'Switch hands for the next round.' });
        }
        addRemainder(true);
      } else if (fmt === 'CHIPPER') {
        const factors = [1.6, 1.3, 1.0, 0.8, 0.6];
        const items = exs.map((ex, i) => {
          const base = ex.dose.reps != null ? R(ex) : null;
          if (base == null) return Gen.item(ex, null, 40, kgOf(ex.id));
          return Gen.item(ex, coerce(roundToInt(base * factors[Math.min(i, 4)] * 1.6), 4, 60), null, kgOf(ex.id));
        });
        segs.push({ kind: 'CIRCUIT', seconds: content, items, label: 'Chipper - ' + trunc(content / 60) + ' min cap', cue: 'Work down the list once. Break the reps into chunks as needed. Tap + when you finish each exercise.' });
      }
      const desc = {
        STRENGTH: 'Supersets: alternate the paired exercises with rest between. Quality reps, heavy enough that the last two are hard.',
        EMOM: 'Every minute on the minute: do the reps, rest whatever is left of the minute.',
        INTERVALS: 'Timed work and rest. Keep a pace you could hold for every round.',
        AMRAP: 'As many rounds as possible in the time. Keep moving, rest only when you need to.',
        LADDER: 'Climb the rep ladder. When a rung gets hard, start again at the bottom.',
        COMPLEX: 'A complex: every move back to back with the same bell.',
        TABATA: '8 rounds of 20 seconds all-out and 10 seconds rest.',
        CHIPPER: 'One long list of reps. Chip away until it\'s done or time runs out.',
      }[fmt] || '';
      return { title: FORMAT_NAME[fmt] + ': ' + exs.map((e) => e.name).join(', '), format: fmt, description: desc, segments: segs };
    },
    keepBlock(exs, state, goal, intensity, shift, reasons) {
      const loads = {};
      for (const ex of exs) { const rec = WE.recommend(ex, state, 'STRENGTH', false); loads[ex.id] = rec.kg; if (rec.kg != null) reasons.set(ex.id, rec.reason); }
      const kgOf = (id) => (loads[id] === undefined ? null : loads[id]);
      const work = (ex) => (ex.dose.perSide ? 60 : ex.dose.seconds != null ? ex.dose.seconds + 5 : 45);
      const segs = [{ kind: 'TRANSITION', seconds: 30, items: exs.map((e) => ({ exId: e.id, reps: null, seconds: null, kg: kgOf(e.id), perSide: false, note: null })), label: 'Set up', cue: 'Top-up: a short heavy finish to keep what you built.' }];
      for (let set = 1; set <= Keep.SETS; set++) {
        exs.forEach((ex, i) => {
          segs.push({ kind: 'WORK', seconds: work(ex), items: [Gen.item(ex, ex.dose.reps != null ? Gen.reps(ex, goal, 'STRENGTH', state, shift, intensity, false) : null, ex.dose.seconds, kgOf(ex.id), 'Heavy: the last two reps should be hard.')], label: 'T' + (i + 1) + ' - Set ' + set + ' of ' + Keep.SETS, cue: ex.cues[0] });
          if (set === Keep.SETS && i === exs.length - 1) return;
          segs.push(i < exs.length - 1 ? { kind: 'REST', seconds: Keep.SWITCH_REST, items: [], label: 'Rest', cue: 'Next: ' + exs[i + 1].name } : { kind: 'REST', seconds: Keep.ROUND_REST, items: [], label: 'Rest', cue: 'Shake it out.' });
        });
      }
      return { title: 'Top-up: ' + exs.map((e) => e.name).join(', '), format: 'STRENGTH', description: Keep.DESCRIPTION, segments: segs };
    },
    fillerBlock(seconds, exs) {
      const segs = []; let left = seconds, i = 0;
      while (left > 0 && exs.length) {
        const s = Math.min(left, 45); const ex = exs[i % exs.length];
        segs.push({ kind: 'WORK', seconds: s, items: [{ exId: ex.id, reps: null, seconds: s, kg: null, perSide: false, note: null }], label: 'Mobility', cue: ex.cues[0] });
        left -= s; i++;
      }
      if (left > 0) segs.push({ kind: 'REST', seconds: left, items: [], label: 'Breathe', cue: null });
      return { title: 'Mobility flow', format: 'INTERVALS', description: 'Easy movement to keep the session complete.', segments: segs };
    },
    timedBlock(state, seconds, exs, fmt, title, desc, note) {
      const each = trunc(seconds / exs.length);
      const segs = exs.map((ex, i) => {
        const s = i === exs.length - 1 ? seconds - each * (exs.length - 1) : each;
        const kg = ex.loadClass === 'BODYWEIGHT' ? null : WE.recommend(ex, state, fmt).kg;
        return { kind: 'WORK', seconds: s, items: [{ exId: ex.id, reps: null, seconds: s, kg, perSide: false, note: ex.dose.perSide ? 'Switch sides halfway.' : note }], label: title + ' ' + (i + 1) + ' of ' + exs.length, cue: ex.cues[0] };
      });
      return { title, format: fmt, description: desc, segments: segs };
    },
    warmup(state, seconds, rng, used, fixed = [], ramp = null, focus = 'FULL') {
      const p = state.profile, learned = Gen.learnedAll(state);
      const ok = LIB.filter((e) => has(e.roles, 'WARMUP') && Safety.allowed(e, p, learned) && Safety.equipmentOk(e, state.equipment) && (e.loadClass === 'BODYWEIGHT' || WE.recommend(e, state, 'WARMUP').feasible));
      const mine = fixed.map((id) => ok.find((e) => e.id === id)).filter(Boolean);
      if (mine.length) return Gen.timedBlock(state, seconds, mine, 'WARMUP', 'Warm-up', 'Raise your temperature and rehearse today\'s patterns.', 'Easy pace, full range.');
      const groups = [
        ['glute_bridge', 'hinge_drill', 'good_morning', 'hike_pass'],
        ['bodyweight_squat', 'prying_goblet_squat', 'cossack_squat'],
        ['arm_circles', 'halo', 'pullover', 'thread_the_needle', 'cat_cow'],
        ['march', 'worlds_greatest_stretch', 'inchworm', 'hip_circles', 'around_the_body'],
      ];
      const order = focus === 'LOWER' ? [0, 1, 3, 2] : focus === 'UPPER_CORE' ? [2, 3, 0, 1] : [0, 1, 2, 3];
      const practice = ramp && Gen.rampable(ramp, state) ? ramp : null;
      const slots = practice ? 3 : 4;
      const chosen = order.slice(0, slots).map((gi) => rnd.randomOrNull(ok.filter((e) => groups[gi].includes(e.id) && !used.has(e.id)), rng)).filter(Boolean);
      while (chosen.length < slots) {
        const extra = rnd.randomOrNull(ok.filter((e) => !chosen.includes(e) && !used.has(e.id)), rng) || rnd.randomOrNull(ok.filter((e) => !chosen.includes(e)), rng);
        if (!extra) break;
        chosen.push(extra);
      }
      if (practice && !chosen.includes(practice)) chosen.push(practice);
      if (!chosen.length) chosen.push(get('march'));
      const each = trunc(seconds / chosen.length);
      const segs = chosen.map((ex, i) => {
        const s = i === chosen.length - 1 ? seconds - each * (chosen.length - 1) : each;
        const kg = ex.loadClass === 'BODYWEIGHT' ? null : WE.recommend(ex, state, 'WARMUP').kg;
        const note = ex === practice ? 'Practice set: light bell, smooth and perfect reps. Your first lift today.' : ex.dose.perSide ? 'Switch sides halfway.' : 'Easy pace, full range.';
        return { kind: 'WORK', seconds: s, items: [{ exId: ex.id, reps: null, seconds: s, kg, perSide: false, note }], label: ex === practice ? 'Warm-up ' + (i + 1) + ' of ' + chosen.length + ' - practice set' : 'Warm-up ' + (i + 1) + ' of ' + chosen.length, cue: ex.cues[0] };
      });
      return { title: 'Warm-up', format: 'WARMUP', description: 'Raise your temperature and rehearse today\'s patterns.', segments: segs };
    },
    cooldown(state, seconds, focus, rng, fixed = []) {
      const p = state.profile, learned = Gen.learnedAll(state);
      const ok = LIB.filter((e) => has(e.roles, 'COOLDOWN') && Safety.allowed(e, p, learned) && Safety.equipmentOk(e, state.equipment));
      const mine = fixed.map((id) => ok.find((e) => e.id === id)).filter(Boolean);
      if (mine.length) return Gen.timedBlock(state, seconds, mine, 'COOLDOWN', 'Cool-down', 'Bring your heart rate down and restore range.', 'Slow breathing.');
      const pref = focus === 'LOWER' ? ['hip_flexor_stretch', 'hamstring_stretch', 'prying_goblet_squat'] : focus === 'UPPER_CORE' ? ['thread_the_needle', 'childs_pose', 'cobra'] : ['hip_flexor_stretch', 'childs_pose', 'hamstring_stretch', 'thread_the_needle', 'crocodile_breathing'];
      const a = rnd.shuffled(ok.filter((e) => pref.includes(e.id)), rng);
      const b = rnd.shuffled(ok, rng);
      let chosen = distinct(a.concat(b)).slice(0, 2);
      if (!chosen.length) chosen = [get('march')];
      const each = trunc(seconds / chosen.length);
      const segs = chosen.map((ex, i) => {
        const s = i === chosen.length - 1 ? seconds - each * (chosen.length - 1) : each;
        const kg = ex.loadClass === 'BODYWEIGHT' ? null : WE.recommend(ex, state, 'COOLDOWN').kg;
        return { kind: 'WORK', seconds: s, items: [{ exId: ex.id, reps: null, seconds: s, kg, perSide: false, note: ex.dose.perSide ? 'Switch sides halfway.' : 'Slow breathing.' }], label: 'Cool-down ' + (i + 1) + ' of ' + chosen.length, cue: ex.cues[0] };
      });
      return { title: 'Cool-down', format: 'COOLDOWN', description: 'Bring your heart rate down and restore range.', segments: segs };
    },

    generate(state, opt, today) {
      opt = Object.assign({ minutes: 20, focus: 'AUTO', intensity: null, format: null, preferred: [], presetId: null, seed: Gen.newSeed(), shuffle: false, custom: null }, opt);
      const rng = new XorWow(opt.seed);
      const p = state.profile;
      const minutes = SessionLength.normalize(opt.minutes);
      const [warmSec, mainSec, coolSec] = Gen.budget(minutes);
      const program = opt.custom ? null : Programs.weekPlan(state.enrollment, today);
      const week = program ? program[1] : null;
      const dayPick = program && week && state.enrollment ? Programs.dayFor(state.enrollment, week, state.sessions, today) : null;
      const dayIndex = dayPick && opt.format == null && opt.presetId == null && (opt.focus === 'AUTO' || opt.focus === dayPick[1].focus) ? dayPick[0] : null;
      const day = dayIndex != null ? week.days[dayIndex] : null;
      const wave = !week && !opt.custom && opt.presetId == null ? Planner.freeWeek(state, today) : null;
      const ready = Planner.readiness(state, today);
      const deload = (week && week.deload) || (wave && wave.deload) || state.deloadUntilDay >= today || Insights.fatigued(state);
      const baseIntensity = opt.intensity || (week ? week.intensity : null) || (wave ? wave.intensity : null) || 'NORMAL';
      const intensity = deload ? 'EASY' : ready.cap(baseIntensity);
      const repShift = (week ? (week.repShift || 0) : wave ? wave.repShift : 0) + ready.repShift;
      const goal = day ? program[0].goal : p.primaryGoal;
      const focus = day ? day.focus : Gen.resolveFocus(opt.focus, state, week);
      const custom = opt.custom;
      const dayBlocks = custom ? [{ format: custom.format, moves: custom.main.map((m) => [m]) }] : day ? (deload ? Gen.deloadBlocks(day.blocks, goal) : day.blocks).map((b) => Planner.favour(b, state.enrollment ? state.enrollment.emphasis : null)) : null;

      const last = state.sessions.length ? state.sessions[state.sessions.length - 1] : null;
      const lastShape = last ? (last.formats || []).filter((f) => f !== 'WARMUP' && f !== 'COOLDOWN') : null;
      const sameShape = (a, b) => a != null && b != null && a.length === b.length && a.every((x, i) => x === b[i]);
      let shape;
      if (dayBlocks) shape = dayBlocks.map((b) => b.format);
      else if (opt.format != null) shape = [opt.format].concat(opt.format === 'INTERVALS' && intensity === 'HARD' ? ['TABATA'] : []);
      else if (deload) shape = [goal === 'STRENGTH' || goal === 'MUSCLE' ? 'STRENGTH' : 'INTERVALS'];
      else if (week) shape = distinct(week.formats);
      else {
        const options = Gen.shapesFor(goal);
        let fresh = options.filter((o) => !sameShape(o, lastShape)); if (!fresh.length) fresh = options;
        const sec = p.secondaryGoal;
        shape = sec != null && sec !== goal && rng.nextFloat() < f32(0.3) ? rnd.random(Gen.shapesFor(sec), rng) : rnd.random(fresh, rng);
      }
      if (shape.length > 2) shape = shape.slice(0, 2);

      const learned = Gen.learnedAll(state);
      const pool = LIB.filter((e) => (has(e.roles, 'MAIN') || has(e.roles, 'FINISHER')) && Gen.eligible(e, state, learned));
      const yesterday = new Set(); for (const s of state.sessions) if (s.epochDay === today - 1) for (const r of s.results) yesterday.add(r.exId);
      const weekPatterns = {};
      for (const s of state.sessions) if (s.epochDay > today - 7) for (const r of s.results) { const e = find(r.exId); if (e) weekPatterns[e.pattern] = (weekPatterns[e.pattern] || 0) + 1; }
      const cap = Safety.levelCap(p, state.sessions.length);
      const used = new Set();

      // ---- top-up: once a week, keep what an earlier program built and this one leaves out (see Keep) ----
      const keepEx = [];
      if (day && !custom && !deload && minutes !== SessionLength.EXPRESS) {
        const dayIds = new Set([].concat(...(dayBlocks || []).map((b) => [].concat(...b.moves))));
        const byId = {}; for (const e of pool) byId[e.id] = e;
        const taken = new Set();
        for (const d of Keep.due(state, program[0].id, week, today)) {
          const ok = (e) => !dayIds.has(e.id) && !taken.has(e.id) && Keep.hits(d.area, e) && Gen.formatOk('STRENGTH', e) && e.dose.reps != null && !e.ballistic;
          let ex = d.moves.map((id) => byId[id]).filter(Boolean).find(ok);
          if (!ex) { const c = pool.filter(ok); ex = c.length ? maxBy(c, (e) => (e.goalAffinity.STRENGTH != null ? e.goalAffinity.STRENGTH : 1) * 10 - e.difficulty) : null; }
          if (ex) { taken.add(ex.id); keepEx.push([ex, d.from]); }
        }
      }
      for (const [e] of keepEx) used.add(e.id);
      let keepSec = 0;
      const finisher = state.enrollment && state.enrollment.finisher && day && !custom && minutes !== SessionLength.EXPRESS && Finishers.offered(state.enrollment.finisher, program ? program[0].id : null) ? state.enrollment.finisher : null;
      let finSec = 0;

      const score = (ex) => {
        let s = (ex.goalAffinity[goal] != null ? ex.goalAffinity[goal] : 1) * 2.0 + (p.secondaryGoal != null ? (ex.goalAffinity[p.secondaryGoal] != null ? ex.goalAffinity[p.secondaryGoal] : 1) : 0) * 0.5;
        const prog = state.progress[ex.id];
        const lastDay = prog ? prog.lastEpochDay : -1;
        s += lastDay < 0 ? 0.8 : Math.min(7, today - lastDay) * 0.25;
        if (yesterday.has(ex.id)) s -= 8.0;
        s -= (prog ? prog.skips : 0) * 1.5;
        s -= Math.abs(ex.difficulty - (cap - 1)) * 0.4;
        s += (2 - Math.min(2, weekPatterns[ex.pattern] || 0)) * 0.4;
        if (opt.preferred.includes(ex.id)) s += 50.0;
        if (Ladder.varied(prog, today) && !opt.preferred.includes(ex.id)) s -= 6.0;
        if (week && state.enrollment && state.enrollment.emphasis === ex.pattern) s += 2.0;
        if (deload && ex.ballistic) s -= 1.0;
        return s + rng.nextDouble() * 2.2;
      };
      const LOOSE = { BALLISTIC: 'LOWER', HINGE: 'LOWER', SQUAT: 'LOWER', PUSH: 'UPPER', PULL: 'UPPER', CARRY: 'CORE', MOBILITY: 'CORE' };
      const pick = (slot, extra = () => true) => {
        let c = pool.filter((e) => !used.has(e.id) && Gen.slotMatches(slot, e) && extra(e));
        if (!c.length) { const loose = LOOSE[slot]; c = loose ? pool.filter((e) => !used.has(e.id) && Gen.slotMatches(loose, e) && extra(e)) : []; }
        if (!c.length) c = pool.filter((e) => !used.has(e.id) && extra(e));
        const chosen = maxBy(c, score);
        if (chosen) used.add(chosen.id);
        return chosen;
      };

      const sizes = shape.length === 1 ? [mainSec] : (() => { const second = Gen.secondSize(shape[1]); return [mainSec - second - 30, second + 30]; })();
      const specs = shape.map((fmt, i) => { const transition = i === 0 ? 20 : 30; const content = sizes[i] - transition; return { fmt, content, transition, n: custom ? custom.main.length : Gen.moveCount(fmt, content) }; });

      const swapNotes = new Map();
      const stallNotes = new Map();
      let dayChosen = null;
      if (dayBlocks) {
        const drills = goal === 'MOBILITY' ? LIB.filter((e) => !has(e.roles, 'MAIN') && !has(e.roles, 'FINISHER') && (has(e.roles, 'WARMUP') || has(e.roles, 'COOLDOWN')) && Gen.eligible(e, state, learned)) : [];
        const byId = {}; for (const e of pool.concat(drills)) byId[e.id] = e;
        const wanted = dayBlocks.map((blk, i) => blk.moves.slice(0, specs[i].n));
        const got = wanted.map((moves, i) => moves.map((alts) => {
          const all = alts.map((a) => byId[a]).filter(Boolean).filter((e) => !used.has(e.id) && Gen.formatOk(specs[i].fmt, e));
          const fresh = all.filter((e) => !Ladder.varied(state.progress[e.id], today));
          const c = !custom && fresh.length ? fresh : all;
          if (!custom && all.length && c[0].id !== all[0].id) stallNotes.set(c[0].id, all[0].name);
          const ex = opt.shuffle ? rnd.randomOrNull(c, rng) : (c[0] || null);
          if (ex) used.add(ex.id);
          return ex;
        }));
        wanted.forEach((moves, i) => moves.forEach((alts, j) => {
          if (got[i][j] == null) {
            const f = find(alts[0]); const slot = f ? Gen.slotFor(f) : 'UPPER';
            got[i][j] = pick(slot, (e) => Gen.formatOk(specs[i].fmt, e));
          }
        }));
        const taken = new Set(); for (const row of got) for (const e of row) if (e) taken.add(e.id);
        wanted.forEach((moves, i) => moves.forEach((alts, j) => {
          const ex = got[i][j]; if (!ex) return;
          const f = find(alts[0]); if (!f) return;
          if (ex.id === f.id) return;
          if (stallNotes.get(ex.id) === f.name) { swapNotes.set(ex.id, 'Standing in for ' + f.name + ', which had stopped moving. It comes back in two weeks.'); return; }
          let why;
          if (byId[f.id]) why = taken.has(f.id) ? 'is already in this session' : null;
          else if (!Safety.equipmentOk(f, state.equipment)) why = 'needs equipment you don\'t have';
          else if (!Safety.allowed(f, p, ALL_SKILLS)) why = 'doesn\'t suit the limitations you set';
          else if (f.difficulty > Safety.capFor(f, p, state.sessions.length)) why = 'is above your current level';
          else why = 'doesn\'t fit your bells';
          if (why != null) swapNotes.set(ex.id, 'Swapped in: ' + f.name + ' ' + why + '.');
        }));
        dayChosen = got.map((row) => row.filter(Boolean));
      }

      const reasons = new Map();
      const ladderNotes = new Map();
      const blocks = [];
      specs.forEach((sp, i) => {
        const fmt = sp.fmt;
        const wanted = Gen.slots(fmt, focus, goal);
        const chosen = dayChosen ? dayChosen[i] : wanted.slice(0, sp.n).map((slot) => (fmt === 'COMPLEX' || fmt === 'TABATA' ? pick(slot, (e) => Gen.formatOk(fmt, e)) : pick(slot))).filter(Boolean);
        if (!chosen.length) return;
        const stepped = custom ? chosen : chosen.map((ex) => {
          const pr = state.progress[ex.id];
          const harder = ex.progression != null && pr && pr.ladder >= Ladder.VARIATION ? find(ex.progression) : null;
          if (harder && !used.has(harder.id) && Gen.eligible(harder, state, learned) && Gen.formatOk(fmt, harder)) {
            used.add(harder.id);
            ladderNotes.set(harder.id, 'Harder version of ' + ex.name + ': you have outgrown your bell for that one.');
            return harder;
          }
          return ex;
        });
        blocks.push(Gen.buildBlock(fmt, stepped, sp.content, sp.transition, state, dayBlocks && dayBlocks[i] && dayBlocks[i].heavy ? 'STRENGTH' : goal, intensity, deload, repShift, reasons));
      });
      for (const [id, note] of ladderNotes) reasons.set(id, note + (reasons.has(id) ? ' ' + reasons.get(id) : ''));
      for (const [id, note] of swapNotes) reasons.set(id, note + (reasons.has(id) ? ' ' + reasons.get(id) : ''));

      const builtMain = sum(blocks, blockSeconds);
      if (builtMain < mainSec) {
        const gap = mainSec - builtMain;
        const mob = LIB.filter((e) => (has(e.roles, 'WARMUP') || has(e.roles, 'COOLDOWN')) && Safety.allowed(e, p, learned) && Safety.equipmentOk(e, state.equipment));
        blocks.push(Gen.fillerBlock(gap, rnd.shuffled(mob, rng).slice(0, 3)));
      }
      if (keepEx.length) {
        const b = Gen.keepBlock(keepEx.map((x) => x[0]), state, goal, intensity, repShift, reasons);
        keepSec = blockSeconds(b); blocks.push(b);
        for (const [ex, from] of keepEx) { const pr = Programs.find(from); reasons.set(ex.id, Keep.note(pr ? pr.name : 'an earlier program') + (reasons.has(ex.id) ? ' ' + reasons.get(ex.id) : '')); }
      }
      if (finisher) {
        const fexs = Finishers.moves(finisher, state, used, state.enrollment.sessionsDone || 0, learned);
        if (fexs.length) {
          for (const e of fexs) used.add(e.id);
          const b = Gen.buildBlock(Finishers.format(finisher), fexs, Finishers.SECONDS - 20, 20, state, finisher === 'MOBILITY' ? 'MOBILITY' : 'STRENGTH', deload ? 'EASY' : 'NORMAL', deload, 0, reasons);
          finSec = blockSeconds(b);
          blocks.push(Object.assign({}, b, { title: Finishers.title(finisher), description: Finishers.description(finisher) }));
        }
      }
      const firstId = blocks.length ? blockExIds(blocks[0])[0] : null;
      blocks.unshift(Gen.warmup(state, warmSec, rng, used, custom ? (custom.warm || []) : [], firstId ? find(firstId) : null, focus));
      blocks.push(Gen.cooldown(state, coolSec, focus, rng, custom ? (custom.cool || []) : []));

      const ids = distinct([].concat(...blocks.filter((b) => b.format !== 'WARMUP' && b.format !== 'COOLDOWN').map(blockExIds)));
      if (Safety.earlySwing(state)) for (const id of ids) if ((find(id) || {}).skill === 'SWING' && !reasons.has(id)) reasons.set(id, EARLY_SWING_NOTE);
      const focusName = focus === 'LOWER' ? 'Lower Body' : focus === 'UPPER_CORE' ? 'Upper & Core' : focus === 'CONDITIONING' ? 'Conditioning' : 'Full Body';
      const preset = D.presets.find((x) => x.id === opt.presetId);
      const title = (custom && custom.name) || (preset && preset.name) || (day && day.name) || (focusName + ' ' + FORMAT_NAME[shape[0]]);
      const subtitle = trunc((warmSec + mainSec + coolSec + keepSec + finSec) / 60) + ' min - ' + shape.map((f) => FORMAT_NAME[f]).join(' + ') + ' - ' + ids.length + ' exercises' + (deload ? ' - deload' : '') + (!deload && ready.eased ? ' - easy day' : '');
      const seedLow = Number(BigInt.asIntN(64, BigInt(opt.seed)) & 0xffffffn);
      const plan = {
        id: 'p-' + today + '-' + seedLow, epochDay: today, minutes, title, subtitle, goal, focus, intensity, deload, blocks,
        reasons: Object.fromEntries(reasons), seed: String(opt.seed), programId: program ? program[0].id : null,
        programWeek: state.enrollment ? Programs.weekNumber(state.enrollment, today) : null, presetId: opt.presetId,
        programDay: dayIndex != null ? dayIndex + 1 : null, customId: custom ? custom.id : null,
      };
      if (planTotal(plan) !== warmSec + mainSec + coolSec + keepSec + finSec) throw new Error('Time budget mismatch: ' + planTotal(plan) + ' vs ' + (warmSec + mainSec + coolSec + keepSec + finSec));
      return plan;
    },

    fam(e) { return ['HINGE', 'SQUAT', 'LUNGE'].includes(e.pattern) ? 0 : ['PUSH', 'PULL'].includes(e.pattern) ? 1 : ['CORE', 'ROTATION', 'CARRY'].includes(e.pattern) ? 2 : e.pattern === 'FULL_BODY' ? 3 : 4; },
    swapCandidates(state, plan, exId) {
      const ex = find(exId); if (!ex) return [];
      const inPlan = new Set(allIds(plan));
      const roleMain = has(ex.roles, 'MAIN') || has(ex.roles, 'FINISHER');
      const learned = Gen.learnedAll(state);
      const base = LIB.filter((e) => e.id !== ex.id && !inPlan.has(e.id) && Gen.eligible(e, state, learned) && Math.abs(e.difficulty - ex.difficulty) <= 1);
      const same = base.filter((e) => e.pattern === ex.pattern && (roleMain ? has(e.roles, 'MAIN') || has(e.roles, 'FINISHER') : e.roles.some((r) => has(ex.roles, r))));
      const family = base.filter((e) => Gen.fam(e) === Gen.fam(ex) && !same.includes(e) && (has(e.roles, 'MAIN') || !roleMain));
      return same.concat(family).slice(0, 8);
    },
    swap(state, plan, exId, toId) {
      const to = get(toId);
      const reasons = Object.assign({}, plan.reasons); delete reasons[exId];
      const fromName = get(exId).name;
      const blocks = plan.blocks.map((b) => {
        if (!b.segments.some((s) => s.items.some((it) => it.exId === exId))) return b;
        const rec = WE.recommend(to, state, b.format, plan.deload);
        if (rec.kg != null) reasons[toId] = rec.reason;
        return Object.assign({}, b, {
          title: b.title.split(fromName).join(to.name),
          segments: b.segments.map((s) => Object.assign({}, s, {
            items: s.items.map((it) => {
              if (it.exId !== exId) return it;
              const reps = it.reps != null && to.dose.reps != null ? it.reps : it.reps != null ? null : it.reps;
              const secs = it.reps != null && to.dose.reps == null ? Math.min(to.dose.seconds != null ? to.dose.seconds : 30, s.seconds) : it.seconds;
              return Object.assign({}, it, { exId: toId, kg: rec.kg, reps, seconds: secs, perSide: to.dose.perSide });
            }),
            cue: s.items.some((it) => it.exId === exId) && s.items.length === 1 ? to.cues[0] : s.cue,
          })),
        });
      });
      return Object.assign({}, plan, { blocks, reasons });
    },
    newSeed() {
      const a = BigInt((Math.random() * 4294967296) >>> 0), b = BigInt((Math.random() * 4294967296) >>> 0);
      return BigInt.asIntN(64, (a << 32n) | b);
    },
  };

  // ------------------------------------------------------------------ Recipes
  const Recipes = {
    PREFIX: 'recipe:',
    get all() { return D.recipes; },
    byId(id) { return D.recipes.find((r) => r.id === id) || null; },
    usable(ex, state) { return Safety.allowed(ex, state.profile, Gen.learnedAll(state)) && Safety.equipmentOk(ex, state.equipment) && WE.recommend(ex, state).feasible; },
    resolve(exId, state, taken) {
      const ex = find(exId); if (!ex) return null;
      if (Recipes.usable(ex, state)) return [ex, null];
      let alt = (ex.regression ? [ex.regression] : []).map(find).filter(Boolean).find((e) => Recipes.usable(e, state)) || null;
      if (!alt) alt = minBy(LIB.filter((e) => e.id !== ex.id && !taken.has(e.id) && e.pattern === ex.pattern && Recipes.usable(e, state)), (e) => Math.abs(e.difficulty - ex.difficulty) * 10 + (e.implement === ex.implement ? 0 : 5));
      if (!alt) return null;
      return [alt, 'In for ' + ex.name + ': that one isn\'t safe or unlocked for you yet.'];
    },
    est(ex, reps) { return coerce(trunc(Math.ceil(reps * ex.repSeconds * (ex.dose.perSide ? 2 : 1) * 1.1 + 6)), 15, 150); },
    build(state, r, today, seed) {
      if (seed == null) seed = Gen.newSeed();
      const rng = new XorWow(seed);
      const reasons = new Map(); const taken = new Set();
      const resolved = [];
      for (const st of r.steps) {
        const res = Recipes.resolve(st.exId, state, taken);
        if (res) { const [ex, why] = res; taken.add(ex.id); if (why != null) reasons.set(ex.id, why); resolved.push([st, ex]); }
      }
      if (!resolved.length) return null;
      const fmt = { ROUNDS: 'STRENGTH', COMPLEX: 'COMPLEX', AMRAP: 'AMRAP', TIMED: 'INTERVALS' }[r.kind];
      const loads = {};
      for (const [, ex] of resolved) loads[ex.id] = WE.recommend(ex, state, fmt).kg;
      if (r.kind === 'COMPLEX') {
        const vals = Object.values(loads).filter((x) => x != null); const common = vals.length ? Math.min(...vals) : null;
        for (const k of Object.keys(loads)) if (loads[k] != null) loads[k] = common;
      }
      const kgOf = (id) => (loads[id] === undefined ? null : loads[id]);
      const item = (st, ex, timed = null) => {
        const reps = timed == null ? (st.reps != null ? st.reps : ex.dose.reps) : null;
        const secs = timed != null ? timed : reps == null ? (st.seconds != null ? st.seconds : ex.dose.seconds != null ? ex.dose.seconds : 30) : null;
        return { exId: ex.id, reps, seconds: secs, kg: kgOf(ex.id), perSide: ex.dose.perSide, note: null };
      };
      const segs = [];
      segs.push({ kind: 'TRANSITION', seconds: 20, items: resolved.map(([, ex]) => ({ exId: ex.id, reps: null, seconds: null, kg: kgOf(ex.id), perSide: false, note: null })), label: 'Set up', cue: r.name + '. Get your bell ready.' });
      if (r.kind === 'ROUNDS') {
        for (let round = 1; round <= r.rounds; round++) {
          resolved.forEach(([st, ex], i) => {
            const it = item(st, ex);
            const sec = it.reps != null ? Recipes.est(ex, it.reps) : (it.seconds != null ? it.seconds : 30);
            segs.push({ kind: 'WORK', seconds: sec, items: [it], label: 'Round ' + round + ' of ' + r.rounds, cue: ex.cues[0] });
            if (i < resolved.length - 1) segs.push({ kind: 'TRANSITION', seconds: 12, items: [], label: 'Next', cue: 'Next: ' + get(resolved[i + 1][1].id).name });
          });
          if (round < r.rounds) segs.push({ kind: 'REST', seconds: r.restSec, items: [], label: 'Rest', cue: 'Breathe. Round ' + (round + 1) + ' next.' });
        }
      } else if (r.kind === 'COMPLEX') {
        for (let round = 1; round <= r.rounds; round++) {
          const items = resolved.map(([st, ex]) => item(st, ex));
          const sec = sum(resolved.map((p, i) => [p, items[i]]), ([p, it]) => (it.reps != null ? Recipes.est(p[1], it.reps) - 4 : (it.seconds != null ? it.seconds : 20)));
          segs.push({ kind: 'WORK', seconds: sec, items, label: 'Complex round ' + round + ' of ' + r.rounds, cue: 'Flow from one move to the next without putting the bell down.' });
          if (round < r.rounds) segs.push({ kind: 'REST', seconds: r.restSec, items: [], label: 'Rest', cue: 'Shake it out. Round ' + (round + 1) + ' next.' });
        }
      } else if (r.kind === 'AMRAP') {
        segs.push({ kind: 'CIRCUIT', seconds: r.minutes * 60, items: resolved.map(([st, ex]) => item(st, ex)), label: 'AMRAP ' + r.minutes + ' min', cue: 'As many rounds as you can with good form. Tap + after each round.' });
      } else {
        for (let round = 1; round <= r.rounds; round++) {
          resolved.forEach(([st, ex], i) => {
            segs.push({ kind: 'WORK', seconds: r.workSec, items: [item(st, ex, r.workSec)], label: 'Round ' + round + ' of ' + r.rounds, cue: ex.cues[0] });
            if (i < resolved.length - 1) segs.push({ kind: 'REST', seconds: r.gapSec, items: [], label: 'Rest', cue: 'Next: ' + resolved[i + 1][1].name });
          });
          if (round < r.rounds) segs.push({ kind: 'REST', seconds: r.restSec, items: [], label: 'Rest', cue: 'Round ' + (round + 1) + ' next.' });
        }
      }
      const main = { title: r.name, format: fmt, description: r.description, segments: segs };
      const used = new Set(resolved.map(([, ex]) => ex.id));
      const warm = Gen.warmup(state, WARMUP, rng, used, [], resolved[0][1], r.focus);
      const cool = Gen.cooldown(state, COOLDOWN, r.focus, rng);
      const blocks = [warm, main, cool];
      const total = sum(blocks, blockSeconds);
      const minutes = roundToInt(total / 60.0);
      const fmtName = r.kind === 'ROUNDS' ? r.rounds + ' rounds' : r.kind === 'COMPLEX' ? r.rounds + '-round complex' : r.kind === 'AMRAP' ? r.minutes + '-min AMRAP' : r.workSec + '/' + r.gapSec + ' intervals';
      const seedLow = Number(BigInt.asIntN(64, BigInt(seed)) & 0xffffffn);
      return {
        id: 'r-' + today + '-' + seedLow, epochDay: today, minutes, title: r.name, subtitle: minutes + ' min - ' + fmtName + ' - ' + resolved.length + ' exercises',
        goal: r.goal, focus: r.focus, intensity: 'NORMAL', deload: false, blocks, reasons: Object.fromEntries(reasons), seed: String(seed),
        programId: null, programWeek: null, presetId: Recipes.PREFIX + r.id, programDay: null, customId: null,
      };
    },
  };

  // ------------------------------------------------------------------ Weekly review, retests
  Object.assign(Coach, {
    reviewDue(state, today) {
      const e = state.enrollment; if (!e) return false;
      const p = Programs.find(e.programId); if (!p) return false;
      const since = e.lastReviewDay < 0 ? e.startEpochDay : e.lastReviewDay;
      const sessionsSince = e.sessionsDone - e.sessionsAtReview + state.sessions.filter((x) => x.customId != null && x.epochDay >= since).length;
      if (state.active != null) return false;
      return (today - since >= 7 && (sessionsSince > 0 || today - since >= 9)) || sessionsSince >= p.daysPerWeek;
    },
    review(state, today) {
      if (!Coach.reviewDue(state, today)) return null;
      const e = state.enrollment, p = Programs.find(e.programId);
      const since = e.lastReviewDay < 0 ? e.startEpochDay : e.lastReviewDay;
      const logs = state.sessions.filter((x) => (x.programId === p.id || x.customId != null) && x.epochDay >= since).slice(-(p.daysPerWeek * 2));
      const done = logs.length, planned = p.daysPerWeek;
      const rpes = logs.filter((x) => x.sessionRpe != null).map((x) => x.sessionRpe);
      const avgRpe = rpes.length ? sum(rpes, (x) => x) / rpes.length : null;
      const results = [].concat(...logs.map((x) => x.results)).filter((r) => !r.skipped);
      const completion = results.length ? sum(results, (r) => Math.min(r.completion, 1.0)) / results.length : 1.0;
      const tooHard = sum(logs, (x) => x.results.filter((r) => r.tooHard).length);
      const week = Programs.weekNumber(e, today);
      const thisWeek = p.weekPlans[coerce(week - 1, 0, p.weekPlans.length - 1)];
      const nextWeek = week < p.weekPlans.length ? p.weekPlans[week] : null;
      const pct = roundToInt(completion * 100);
      const r = (call, evidence) => ({ call, evidence, done, planned, avgRpe, completionPct: pct });
      if (done * 2 < planned) return r('REPEAT', 'FEW_SESSIONS');
      if ((avgRpe != null && avgRpe >= 8.5) || tooHard >= 3 || Insights.fatigued(state)) return thisWeek.deload || (nextWeek && nextWeek.deload) ? r('CONTINUE', 'TOO_HARD') : r('DELOAD', 'TOO_HARD');
      if (completion < 0.75) return r('REPEAT', 'MISSED_REPS');
      if (week >= p.weeks) return r('CONTINUE', 'LAST_WEEK');
      if (done >= planned && completion >= 0.95 && avgRpe != null && avgRpe <= 6.0 && nextWeek != null && !nextWeek.deload && week + 1 < p.weeks && (e.weekAdjust || 0) < 2) return r('MOVE_AHEAD', 'EASY');
      return r('CONTINUE', 'ON_TRACK');
    },
    answer(state, review, accept, today) {
      const e = state.enrollment; if (!e) return state;
      let ne = Object.assign({}, e, { lastReviewDay: today, sessionsAtReview: e.sessionsDone });
      let st = state;
      if (accept) {
        if (review.call === 'REPEAT') ne = Object.assign({}, ne, { weekAdjust: e.weekAdjust - 1 });
        else if (review.call === 'MOVE_AHEAD') ne = Object.assign({}, ne, { weekAdjust: e.weekAdjust + 1 });
        else if (review.call === 'DELOAD') st = Object.assign({}, st, { deloadUntilDay: today + 6 });
      }
      return Object.assign({}, st, { enrollment: ne });
    },
    retestDue(state, today) {
      if (state.sessions.length < 6) return null;
      const days = (state.tests || []).map((x) => x.epochDay);
      const last = days.length ? Math.max(...days) : null;
      if (last != null && today - last < 28) return null;
      const learned = Gen.learnedAll(state);
      const ok = BellTests.all.filter((t) => { const ex = find(t.exId); return !!ex && Safety.allowed(ex, state.profile, learned) && Safety.equipmentOk(ex, state.equipment) && WE.recommend(ex, state).feasible; });
      const lastOf = (t) => { const d = (state.tests || []).filter((x) => x.testId === t.id).map((x) => x.epochDay); return d.length ? Math.max(...d) : -Infinity; };
      let best = null, bk = null;
      for (const t of ok) { const k = lastOf(t); if (best == null || k < bk) { best = t; bk = k; } }
      return best;
    },
  });

  // ------------------------------------------------------------------ Bell tests
  const BellTests = {
    get all() { return D.bellTests; },
    get: (id) => D.bellTests.find((t) => t.id === id),
    available(state) {
      const learned = Gen.learnedAll(state);
      return D.bellTests.filter((t) => { const ex = find(t.exId); return !!ex && Safety.allowed(ex, state.profile, learned) && Safety.equipmentOk(ex, state.equipment) && (t.skill == null || has(learned, t.skill)); });
    },
    suggestedKg(t, state) {
      const trained = Object.values(state.progress || {}).filter((p) => { const ex = find(p.exId); return ex && has(t.family, ex.loadClass) && p.workingKg != null; }).map((p) => p.workingKg);
      if (trained.length) return Math.max(...trained);
      const rec = WE.recommend(get(t.exId), state).kg;
      if (rec != null) return rec;
      const l = Equip.loads(state.equipment, 1); return l.length ? l[0] : null;
    },
    passed: (t, reps, seconds, formHeld) => !!formHeld && reps >= t.reps && seconds <= t.limitSec,
    apply(t, kg, state, today) {
      const units = state.settings.units;
      const w = UnitFmt.weight(kg, units);
      const progress = Object.assign({}, state.progress || {});
      const moved = [];
      for (const ex of LIB.filter((e) => has(t.family, e.loadClass) && e.implement !== 'NONE')) {
        const loads = Equip.loads(state.equipment, needsBells(ex));
        const cur = progress[ex.id];
        const base = cur ? cur.workingKg : null;
        if (cur == null || base == null) continue;
        if (base > kg + 0.01) continue;
        const up = WE.stepUp(kg, loads);
        if (up == null) continue;
        if (up / kg > MAX_STEP_RATIO) continue;
        progress[ex.id] = Object.assign({}, cur, { workingKg: up, repLevel: 0, easyStreak: 0, hardStreak: 0, capped: false,
          lastChange: 'You passed the ' + t.name.toLowerCase() + ' test with ' + w + ', so this moves up to ' + UnitFmt.weight(up, units) + '.' });
        moved.push(ex.name);
      }
      const next = WE.stepUp(kg, Equip.loads(state.equipment, 1));
      let message;
      if (moved.length) message = 'Passed with ' + w + '. Moving up: ' + moved.slice(0, 4).join(', ') + (moved.length > 4 ? ' and more' : '') + '.';
      else if (next == null || next / kg > MAX_STEP_RATIO) {
        const b = STANDARD_KG.find((k) => k > kg + 0.01); const buy = b != null ? b : kg + 4;
        message = 'Passed with ' + w + '. You\'re ready for ' + UnitFmt.weight(buy, units) + ': that\'s the next bell worth getting.';
      } else message = 'Passed with ' + w + '. Next time these lifts come up they\'ll use ' + UnitFmt.weight(next, units) + '.';
      return { progress, message, moved };
    },
    latest(state) {
      const out = {};
      for (const r of (state.tests || [])) { const c = out[r.testId]; if (!c || r.epochDay > c.epochDay) out[r.testId] = r; }
      return out;
    },
  };

  // ------------------------------------------------------------------ App-state helpers
  const AppState = {
    recentPain(state, today, days = 3) {
      return distinct((state.pain || []).filter((p) => p.area != null && today - p.epochDay >= 1 && today - p.epochDay <= days).map((p) => p.area));
    },
    limitationsOn(state, day) {
      const sd = state.sore && state.sore.epochDay === day ? state.sore.areas : [];
      return distinct((state.profile.limitations || []).concat(sd));
    },
    forDay(state, day) {
      const extra = state.sore && state.sore.epochDay === day ? state.sore.areas : null;
      if (!extra || !extra.length) return state;
      return Object.assign({}, state, { profile: Object.assign({}, state.profile, { limitations: distinct((state.profile.limitations || []).concat(extra)) }) });
    },
  };

  // ------------------------------------------------------------------ Soreness, pain
  const Soreness = {
    areas: ['LOWER_BACK', 'KNEES', 'SHOULDERS', 'WRISTS', 'NECK'],
    areaName(l) { return { LOWER_BACK: 'lower back', KNEES: 'knees', SHOULDERS: 'shoulders', WRISTS: 'wrists', NECK: 'neck' }[l] || l.toLowerCase(); },
    whichArea(ex, sore, base, learned) {
      for (const a of sore) if (!Safety.allowed(ex, Object.assign({}, base, { limitations: distinct((base.limitations || []).concat([a])) }), learned)) return a;
      return null;
    },
    adapt(state, plan, today) {
      const sore = state.sore && state.sore.epochDay === today ? state.sore.areas : [];
      if (!sore.length) return { plan, swaps: [], rebuilt: false };
      const sd = AppState.forDay(state, today);
      const learned = Gen.learnedAll(state);
      let p = plan; const swaps = [];
      for (const id of allIds(plan)) {
        const ex = find(id); if (!ex) continue;
        if (Safety.allowed(ex, sd.profile, learned)) continue;
        const cands = Gen.swapCandidates(sd, p, id);
        if (!cands.length) return { plan: null, swaps, rebuilt: true };
        const to = cands[0];
        p = Gen.swap(sd, p, id, to.id);
        const why = Soreness.whichArea(ex, sore, state.profile, learned);
        p = Object.assign({}, p, { reasons: Object.assign({}, p.reasons, { [to.id]: 'In for ' + ex.name + ' because your ' + (why ? Soreness.areaName(why) : 'sore area') + ' needs a rest today.' }) });
        swaps.push([ex.name, to.name]);
      }
      return { plan: p, swaps, rebuilt: false };
    },
  };

  function deepEq(a, b) {
    if (a === b) return true;
    if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return a == null && b == null;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => deepEq(x, b[i]));
    const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => deepEq(a[k], b[k]));
  }

  const Pain = {
    adapt(state, plan, current, area, hurt, today) {
      const base = AppState.forDay(state, today);
      const sd = area == null ? base : Object.assign({}, base, { profile: Object.assign({}, base.profile, { limitations: distinct((base.profile.limitations || []).concat([area])) }) });
      const learned = Gen.learnedAll(state);
      const remaining = distinct([].concat(...segmentsOf(plan).slice(current + 1).map((s) => s.items.map((it) => it.exId))));
      const out = remaining.filter((id) => { const ex = find(id); if (!ex) return false; return has(hurt, id) || !Safety.allowed(ex, sd.profile, learned); });
      let p = plan; const swaps = [], dropped = [];
      for (const id of out) {
        const ex = get(id);
        const cands = Gen.swapCandidates(sd, p, id).filter((e) => !has(hurt, e.id));
        let to = null;
        if (has(hurt, id)) to = cands.find((e) => e.pattern !== ex.pattern) || null;
        if (!to) to = cands.length ? cands[0] : null;
        if (to) {
          p = Pain.swapAfter(sd, p, id, to.id, current);
          const why = area != null ? 'Your ' + Soreness.areaName(area) + ' hurt during ' + get(hurt[0]).name + '.' : ex.name + ' hurt today.';
          p = Object.assign({}, p, { reasons: Object.assign({}, p.reasons, { [to.id]: 'In for ' + ex.name + ': ' + why }) });
          swaps.push([ex.name, to.name]);
        } else { p = Pain.dropAfter(p, id, current); dropped.push(ex.name); }
      }
      return { plan: p, swaps, dropped };
    },
    swapAfter(state, plan, exId, toId, current) {
      const swapped = Gen.swap(state, plan, exId, toId);
      let g = 0;
      const blocks = plan.blocks.map((b, bi) => {
        const sb = swapped.blocks[bi];
        let changed = false;
        const segs = b.segments.map((s, si) => { const idx = g++; if (idx > current && !deepEq(sb.segments[si], s)) { changed = true; return sb.segments[si]; } return s; });
        return Object.assign({}, b, { segments: segs, title: changed && !segs.some((s) => s.items.some((it) => it.exId === exId)) ? sb.title : b.title });
      });
      const reasons = Object.assign({}, plan.reasons);
      for (const k of Object.keys(swapped.reasons)) if (!(k in plan.reasons)) reasons[k] = swapped.reasons[k];
      return Object.assign({}, plan, { blocks, reasons });
    },
    dropAfter(plan, exId, current) {
      let g = 0;
      const blocks = plan.blocks.map((b) => Object.assign({}, b, { segments: b.segments.map((s) => {
        const idx = g++;
        if (idx <= current || !s.items.some((it) => it.exId === exId)) return s;
        if (s.items.length > 1) return Object.assign({}, s, { items: s.items.filter((it) => it.exId !== exId) });
        return Object.assign({}, s, { kind: 'REST', items: [], seconds: Math.min(s.seconds, 30), label: 'Easy rest', cue: 'Breathe and walk it off.' });
      }) }));
      return Object.assign({}, plan, { blocks });
    },
  };

  // ------------------------------------------------------------------ Backup, Guide
  const Backup = {
    daysSince(state, today) { const d = state.settings.lastBackupDay; return d != null && d >= 0 ? today - d : null; },
    due(state, today) { if (state.sessions.length < 5) return false; const d = Backup.daysSince(state, today); return d == null ? true : d >= 30; },
  };

  const GUIDE_SIZES = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32];
  const isoDow = (epochDay) => ((((epochDay % 7) + 7) % 7) + 3) % 7 + 1;
  const Guide = {
    isNovice(state) { const x = state.profile.experience; return x === 'NEW' || x === 'MONTHS' || state.sessions.length < 9; },
    simpleToday(state) { const t = state.settings.todayFull; return t == null ? Guide.isNovice(state) : !t; },
    advancedTools(state) {
      const a = state.settings.advancedTools; if (a != null) return a;
      const x = state.profile.experience;
      return x === 'COMFORTABLE' || x === 'ADVANCED' || state.sessions.filter((s) => s.programId === 'foundations_4').length >= 9 || state.sessions.length >= 20;
    },
    trainingDays(state) {
      const n = coerce(state.profile.daysPerWeek, 1, 7);
      const r = state.settings.reminderDays || [];
      if (distinct(r).length === n) return distinct(r);
      return { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] }[n] || [1, 2, 3, 4, 5, 6, 7];
    },
    week(state, today) {
      const dow = isoDow(today), monday = today - (dow - 1);
      const plan = Guide.trainingDays(state), trained = new Set(state.sessions.map((x) => x.epochDay));
      const out = [];
      for (let i = 0; i < 7; i++) {
        const d = monday + i;
        const kind = trained.has(d) ? 'DONE' : !has(plan, i + 1) ? 'REST' : d < today ? 'MISSED' : 'TRAIN';
        out.push({ epochDay: d, dayOfWeek: i + 1, kind, today: d === today });
      }
      return out;
    },
    isRestDay: (state, today) => !has(Guide.trainingDays(state), isoDow(today)),
    hardStreak(state, today) {
      const days = new Map();
      for (const s of state.sessions) { if (!days.has(s.epochDay)) days.set(s.epochDay, []); days.get(s.epochDay).push(s); }
      const end = days.has(today) ? today : today - 1;
      for (let k = 0; k < 3; k++) { const l = days.get(end - k); if (!l || !l.some((x) => (x.sessionRpe == null ? 0 : x.sessionRpe) >= 8)) return false; }
      return true;
    },
    coachMessage(state, today) {
      if (state.active != null) return null;
      const doneToday = state.sessions.some((x) => x.epochDay === today);
      if (state.sessions.length === 0 && !state.settings.guideSeen && Guide.isNovice(state)) return 'FIRST_DAY';
      if (Planner.blockDone(state, today)) return 'BLOCK_DONE';
      if (Coach.review(state, today) != null) return 'REVIEW';
      if (!doneToday && Guide.hardStreak(state, today)) return 'HARD_STREAK';
      if (!doneToday && state.sessions.length > 0 && Guide.isRestDay(state, today)) return 'REST_DAY';
      if (Coach.retestDue(state, today) != null) return 'RETEST';
      if (state.enrollment == null && Coach.top(state, today) != null) return 'PICK_PROGRAM';
      if (Backup.due(state, today)) return 'BACKUP';
      if ((state.customs || []).length === 0 && state.sessions.length >= 6 && !Guide.isNovice(state)) return 'BUILD_OWN';
      return null;
    },
    REST_DAY_PRESET: 'hips_and_core',
    bellGuide(p) {
      const est = (id) => { const ex = find(id); return ex ? WE.baselineKg(ex, p, null) : 8.0; };
      const nearest = (kg) => { let b = GUIDE_SIZES[0]; for (const s of GUIDE_SIZES) if (Math.abs(s - kg) < Math.abs(b - kg)) b = s; return b; };
      const light = Math.max(nearest(est('press')), 4.0);
      const heavy = Math.max(nearest(Math.max(est('goblet_squat'), est('two_hand_swing'))), light + 2);
      return [{ kg: light, forWhat: 'upper' }, { kg: nearest(heavy), forWhat: 'lower' }];
    },
    programsShown: (state) => (Guide.isNovice(state) ? 3 : Number.MAX_SAFE_INTEGER),
  };

  const KW = {
    init, find, get, needsBells, SessionLength, isDouble, XorWow, rnd, UnitFmt, Profile, Equip, Safety, WE, Ladder, SkillTracks, Planner, Coach, BellTests, AppState, Soreness, Pain, Backup, Guide, Effort, Insights, Programs, Gen, Recipes, Finishers, Keep,
    PATTERNS: PATTERN_ORD, STANDARD_KG, STANDARD_LB, LB_PER_KG, planTotal, segmentsOf, mainIds, allIds, blockSeconds, blockExIds, f32,
    get LIB() { return LIB; }, get D() { return D; },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = KW; else root.KW = KW;
})(typeof window !== 'undefined' ? window : globalThis);

