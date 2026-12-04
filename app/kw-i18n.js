/* Kettlewise web app in Spanish. The app is written in English; when the device's language is Spanish, every piece of
 * text that appears on screen is swapped for its Spanish version from window.KW_ES (built by tools/build_i18n.py from
 * the web app's own table and the Android app's exercise and programme translations). Exercise names stay in English,
 * as in the Android app. Text with numbers in it goes through the patterns below. */
(function () {
  'use strict';
  const lang = /^es\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'es' : 'en';
  window.KW_LANG = lang;
  if (lang !== 'es' || !window.KW_ES) { window.KWT = (s) => s; return; }
  document.documentElement.lang = 'es';

  const D = window.KW_ES;
  const map = Object.assign({}, D.content, D.programs, D.ui);
  const P = D.programs;
  const word = (s) => map[s] || s;
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  const MON_EN = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const DAY = { Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue', Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom', Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado', Sunday: 'domingo' };
  const SWAP_WHY = {
    'is already in this session': 'ya está en esta sesión',
    "needs equipment you don't have": 'necesita equipamiento que no tienes',
    "doesn't suit the limitations you set": 'no encaja con las limitaciones que indicaste',
    'unlocks when you pass its skill check': 'se desbloquea al superar su prueba de técnica',
    'is above your current level': 'está por encima de tu nivel actual',
    "doesn't fit your bells": 'no encaja con tus pesas',
  };

  // [pattern, replacement]: tried in order on text that has no exact entry.
  const RULES = [
    [/^Swapped in: (.+?) (is already in this session|needs equipment you don't have|doesn't suit the limitations you set|unlocks when you pass its skill check|is above your current level|doesn't fit your bells)\.( .*)?$/,
      (m, move, why, rest) => 'Sustituido: ' + move + ' ' + SWAP_WHY[why] + '.' + (rest ? ' ' + tr(rest.trim()) : '')],
    [/^Top-up from (.+?): a couple of hard sets a week with the same bell keep the strength and size you built there\.( .*)?$/,
      (m, prog, rest) => 'Mantenimiento de ' + word(prog) + ': un par de series duras a la semana con la misma pesa conservan la fuerza y el músculo que ganaste ahí.' + (rest ? ' ' + tr(rest.trim()) : '')],
    [/^Standing in for (.+?), which had stopped moving\. It comes back in two weeks\.$/, 'Sustituye a $1, que se había estancado. Vuelve dentro de dos semanas.'],
    [/^About (\d+)(% of the moves .*)$/, (m, n, rest) => 'Aproximadamente el ' + n + tr(rest)],
    [/^(\d+) min - (.+)$/, (m, n, rest) => n + ' min - ' + rest.split(' - ').map((x) => tr(x)).join(' - ')],
    [/^(\d+) exercises$/, '$1 ejercicios'],
    [/^(\d+) exercise$/, '$1 ejercicio'],
    [/^(\d+) min$/, '$1 min'],
    [/^(\d+) sec$/, '$1 s'],
    [/^(\d+) reps?$/, (m, n) => n + (n === '1' ? ' repetición' : ' repeticiones')],
    [/^(\d+) reps? each side$/, (m, n) => n + (n === '1' ? ' repetición' : ' repeticiones') + ' por lado'],
    [/^(\d+) s each side$/, '$1 s por lado'],
    [/^(\d+) rounds?$/, (m, n) => n + (n === '1' ? ' ronda' : ' rondas')],
    [/^(\d+) rounds · (.+)$/, (m, n, rest) => n + ' rondas · ' + tr(rest)],
    [/^(\d+) × (.+)$/, (m, n, rest) => n + ' × ' + tr(rest)],
    [/^(\d+) sessions?$/, (m, n) => n + (n === '1' ? ' sesión' : ' sesiones')],
    [/^(\d+) weeks?$/, (m, n) => n + (n === '1' ? ' semana' : ' semanas')],
    [/^(\d+) days?$/, (m, n) => n + (n === '1' ? ' día' : ' días')],
    [/^(\d+) days? ago$/, (m, n) => 'hace ' + n + (n === '1' ? ' día' : ' días')],
    [/^(\d+) of (\d+) sessions$/, '$1 de $2 sesiones'],
    [/^(\d+) of (\d+) qualifying sessions$/, '$1 de $2 sesiones válidas'],
    [/^Practising · (\d+) of (\d+) sessions$/, 'Practicando · $1 de $2 sesiones'],
    [/^(\d+) weeks · (\d+) days a week$/, '$1 semanas · $2 días por semana'],
    [/^(\d+) days a week$/, '$1 días por semana'],
    [/^Week (\d+)$/, 'Semana $1'],
    [/^Week (\d+) of (\d+)$/, 'Semana $1 de $2'],
    [/^week (\d+)$/, 'semana $1'],
    [/^Day (\d+)$/, 'Día $1'],
    [/^day (\d+)$/, 'día $1'],
    [/^· week (\d+)$/, '· semana $1'],
    [/^· day (\d+)$/, '· día $1'],
    [/^Step (\d+) of (\d+)$/, 'Paso $1 de $2'],
    [/^Set (\d+) of (\d+)$/, 'Serie $1 de $2'],
    [/^Round (\d+) of (\d+)$/, 'Ronda $1 de $2'],
    [/^Round (\d+)$/, 'Ronda $1'],
    [/^Rest (\d+) s$/, 'Descanso $1 s'],
    [/^Rest (\d+) seconds$/, 'Descanso de $1 segundos'],
    [/^(\d+) seconds$/, '$1 segundos'],
    [/^Unlocks after (.+)$/, (m, x) => 'Se activa después de ' + x.split(' and ').map(tr).join(' y ')],
    [/^Hi,? (.+)$/, 'Hola, $1'],
    [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:day|sday|nesday|rsday|urday)? (\d+) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/, (m, d, n, mo) => DAY[d] + ' ' + n + ' ' + MONTHS[MON_EN[mo]]],
    [/^(\d+) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/, (m, n, mo) => n + ' ' + MONTHS[MON_EN[mo]]],
    [/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/, (m, d) => DAY[d]],
    [/^(.+) - deload$/, (m, x) => tr(x) + ' - descarga'],
    [/^(.+) - easy day$/, (m, x) => tr(x) + ' - día fácil'],
    [/^Finisher: (.+)$/, (m, x) => 'Final: ' + word(x)],
    [/^Your (\d+)(st|nd|rd|th) session$/, 'Tu sesión n.º $1'],
    [/^(\d+) of (\d+) reps$/, '$1 de $2 repeticiones'],
    [/^(\d+) of (\d+)$/, '$1 de $2'],
    [/^effort (\d+)$/, 'esfuerzo $1'],
    [/^(\d+) sessions? streak$/, (m, n) => 'Racha de ' + n + (n === '1' ? ' sesión' : ' sesiones')],
    [/^(\d+:\d\d) trained, (\d+(?:[.,]\d+)?) (kg|lb) moved\.(.*)$/, (m, t, n, u, rest) => t + ' entrenados, ' + n + ' ' + u + ' movidos.' + (rest ? ' ' + tr(rest.trim()) : '')],
    [/^You trained (\d+) times? this week and moved (\d+(?:[.,]\d+)?) (kg|lb) in total(\.?)$/, (m, n, v, u, dot) => 'Esta semana entrenaste ' + n + (n === '1' ? ' vez' : ' veces') + ' y moviste ' + v + ' ' + u + ' en total' + dot],
    [/^Pick (\d+) days to match your plan; otherwise an even spread is used\. Rest days and missed days on the week strip follow this\.$/, 'Elige $1 días para que coincidan con tu plan; si no, se reparten por igual. Los días de descanso y los días perdidos de la franja semanal siguen esto.'],
    [/^(\d+) sessions a week, (as you planned|fewer than you planned|more than you planned)$/, (m, n, x) => n + ' sesiones por semana, ' + tr('sessions a week, ' + x).replace(/^sesiones por semana, /, '')],
    [/^(\d+) days, (\d+) min work$/, '$1 días, $2 min de trabajo'],
    [/^(.+) demonstration$/, 'Demostración de $1'],
    [/^(Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP|Warm-up|Cool-down|Mobility): (.+)$/, (m, f, x) => word(f) + ': ' + x],
    [/^(full body|hinge|squat|lunge|push|pull|carry|rotation|core|mobility) · (.+)$/, (m, p, ms) => word(p) + ' · ' + ms.split(', ').map(word).join(', ')],
    [/^(Get-Up|Turkish Get-Up): (.+):$/, (m, a, b) => m],
    [/^Rounds: (\d+)$/, 'Rondas: $1'],
    [/^Estimated energy: about (\d+) kcal, give or take a quarter\. It comes from the type and length of each block and your body weight, not from a measurement\.$/, 'Energía estimada: unas $1 kcal, con un margen de una cuarta parte arriba o abajo. Sale del tipo y la duración de cada bloque y de tu peso, no de una medición.'],
    [/^(\d+) strict presses each side$/, '$1 presses estrictos por lado'],
    [/^(\d+) rows each side$/, '$1 remos por lado'],
    [/^(\d+) (.+) each side$/, '$1 $2 por lado'],
    [/^Next week, (.+) (is|are) lined up to progress if (it feels|they feel) comfortable again\.$/, (m, x, v) => 'La semana que viene, ' + x.replace(/ and /g, ' y ') + (v === 'is' ? ' está listo' : ' están listos') + ' para progresar si vuelven a ir cómodos.'],
    // weights and coaching notes (WeightEngine, Generator, Insights)
    [/^Same as last time: (\d+(?:[.,]\d+)? (?:kg|lb)) felt right\.$/, 'Igual que la última vez: $1 fue bien.'],
    [/^Lighter than your strength bell \((\d+(?:[.,]\d+)? (?:kg|lb))\) because this block is about pace and reps\.$/, 'Más ligera que tu pesa de fuerza ($1) porque este bloque va de ritmo y repeticiones.'],
    [/^That was a battle at (\d+(?:[.,]\d+)? (?:kg|lb)), so we're trimming the reps\.$/, 'Te costó mucho con $1, así que recortamos repeticiones.'],
    [/^That was a battle at (\d+(?:[.,]\d+)? (?:kg|lb)), so the tempo goes back to normal\.$/, 'Te costó mucho con $1, así que el tempo vuelve a ser normal.'],
    [/^Last time (\d+(?:[.,]\d+)? (?:kg|lb)) was too heavy, so today we drop to (\d+(?:[.,]\d+)? (?:kg|lb)) and rebuild\.$/, 'La última vez $1 fue demasiado, así que hoy bajamos a $2 y reconstruimos.'],
    [/^Tough last time at (\d+(?:[.,]\d+)? (?:kg|lb))\. Same bell, fewer reps, focus on form\.$/, 'Te costó la última vez con $1. Misma pesa, menos repeticiones, céntrate en la técnica.'],
    [/^Two hard sessions at (\d+(?:[.,]\d+)? (?:kg|lb)), so reps come down a notch\.$/, 'Dos sesiones duras con $1, así que las repeticiones bajan un poco.'],
    [/^Two hard sessions at (\d+(?:[.,]\d+)? (?:kg|lb)), so the tempo goes back to normal\.$/, 'Dos sesiones duras con $1, así que el tempo vuelve a ser normal.'],
    [/^Two hard sessions in a row at (\d+(?:[.,]\d+)? (?:kg|lb)), so we step back to (\d+(?:[.,]\d+)? (?:kg|lb))\.$/, 'Dos sesiones duras seguidas con $1, así que bajamos a $2.'],
    [/^Holding at (\d+(?:[.,]\d+)? (?:kg|lb)) until it feels smoother\.$/, 'Nos quedamos en $1 hasta que salga más fluido.'],
    [/^Last time (\d+(?:[.,]\d+)? (?:kg|lb)) was hard work, so we hold here\.$/, 'La última vez $1 costó, así que nos quedamos aquí.'],
    [/^Comfortable at (\d+(?:[.,]\d+)? (?:kg|lb)), so we're adding reps\.$/, 'Cómodo con $1, así que añadimos repeticiones.'],
    [/^Your last sessions were comfortable at (\d+(?:[.,]\d+)? (?:kg|lb)), so today we go to (\d+(?:[.,]\d+)? (?:kg|lb))\.$/, 'Tus últimas sesiones fueron cómodas con $1, así que hoy pasamos a $2.'],
    [/^Felt good at (\d+(?:[.,]\d+)? (?:kg|lb))\. One more like that and we progress\.$/, 'Bien con $1. Una más así y progresamos.'],
    [/^Right on target at (\d+(?:[.,]\d+)? (?:kg|lb))\. Same again\.$/, 'Justo en el objetivo con $1. Repetimos.'],
    [/^You have done everything (\d+(?:[.,]\d+)? (?:kg|lb)) can teach you, so today you take the jump to (\d+(?:[.,]\d+)? (?:kg|lb))\. Reps start low\.$/, 'Ya has sacado todo lo que $1 puede enseñarte, así que hoy das el salto a $2. Las repeticiones empiezan bajas.'],
    [/^You've outgrown (\d+(?:[.,]\d+)? (?:kg|lb)) for this one\. A heavier bell would help; see the next-bell advice\.$/, 'Se te ha quedado pequeña la de $1 para este. Una pesa más pesada ayudaría; mira el consejo de siguiente pesa.'],
    [/^No sensible heavier bell after (\d+(?:[.,]\d+)? (?:kg|lb)), so the reps get harder instead: lower each one for 3 seconds\.$/, 'No hay una pesa razonable por encima de $1, así que las repeticiones se endurecen: baja cada una en 3 segundos.'],
    [/^Slow reps at (\d+(?:[.,]\d+)? (?:kg|lb)) are comfortable now, so add a 2-second pause in the hardest position\.$/, 'Las repeticiones lentas con $1 ya son cómodas, así que añade una pausa de 2 segundos en la posición más difícil.'],
    [/^You've got all you can from (\d+(?:[.,]\d+)? (?:kg|lb)) here, so the harder version of this lift comes in\.$/, 'Ya has sacado todo lo que puedes de $1 aquí, así que entra la versión más difícil de este levantamiento.'],
    [/^Three sessions at (\d+(?:[.,]\d+)? (?:kg|lb)) without moving, so a variation of this lift takes over for two weeks where one fits\. You come back to it fresh\.$/, 'Tres sesiones con $1 sin avanzar, así que una variante de este levantamiento toma el relevo durante dos semanas si hay una que encaje. Vuelves a él con energía.'],
    [/^Harder version of (.+): you have outgrown your bell for that one\.$/, 'Versión más difícil de $1: tu pesa se te ha quedado pequeña para ese.'],
    [/^Heaviest (.+): (\d+(?:[.,]\d+)? (?:kg|lb))$/, 'Más pesado en $1: $2'],
    [/^Start with one (\d+(?:[.,]\d+)? (?:kg|lb)) bell: it suits squats, swings, deadlifts and rows for your size and experience\.$/, 'Empieza con una pesa de $1: encaja con sentadillas, swings, pesos muertos y remos para tu tamaño y experiencia.'],
    [/^You've maxed out your (\d+(?:[.,]\d+)? (?:kg|lb)) on (.+)\. A (\d+(?:[.,]\d+)? (?:kg|lb)) bell is the next sensible step\.$/, 'Has sacado el máximo a tu pesa de $1 en $2. Una pesa de $3 es el siguiente paso razonable.'],
    [/^Your lightest bell is too heavy for pressing and get-ups\. A (\d+(?:[.,]\d+)? (?:kg|lb)) bell opens up the whole upper-body library\.$/, 'Tu pesa más ligera es demasiado pesada para presses y get-ups. Una pesa de $1 abre toda la biblioteca de tren superior.'],
    [/^A second (\d+(?:[.,]\d+)? (?:kg|lb)) bell unlocks double-bell work \(double front squats, presses and cleans\), the fastest route to strength\.$/, 'Una segunda pesa de $1 permite el trabajo con dos pesas (sentadillas frontales, presses y cleans dobles), el camino más rápido hacia la fuerza.'],
    [/^The jump from (\d+(?:[.,]\d+)? (?:kg|lb)) to (\d+(?:[.,]\d+)? (?:kg|lb)) is big\. A (\d+(?:[.,]\d+)? (?:kg|lb)) bell makes progress smoother\.$/, 'El salto de $1 a $2 es grande. Una pesa de $3 hace el progreso más suave.'],
    // player labels and cues
    [/^(\d+):(\d\d) left$/, 'quedan $1:$2'],
    [/^Warm-up (\d+) of (\d+)$/, 'Calentamiento $1 de $2'],
    [/^Warm-up (\d+) of (\d+) - practice set$/, 'Calentamiento $1 de $2 - serie de práctica'],
    [/^Cool-down (\d+) of (\d+)$/, 'Vuelta a la calma $1 de $2'],
    [/^([A-Z])(\d+) - Set (\d+) of (\d+)$/, '$1$2 - Serie $3 de $4'],
    [/^Minute (\d+) of (\d+)$/, 'Minuto $1 de $2'],
    [/^Tabata (\d+) of (\d+)$/, 'Tabata $1 de $2'],
    [/^Complex round (\d+) of (\d+)$/, 'Ronda de complejo $1 de $2'],
    [/^AMRAP (\d+) min$/, 'AMRAP $1 min'],
    [/^Ladder (\d+) min$/, 'Escalera $1 min'],
    [/^Chipper - (\d+) min cap$/, 'Chipper - máximo $1 min'],
    [/^Mobility (\d+) of (\d+)$/, 'Movilidad $1 de $2'],
    [/^Round (\d+) next\.$/, 'Siguiente: ronda $1.'],
    [/^Next: (.+?)\. Get your bells ready\.$/, (m, x) => 'Siguiente: ' + tr(x) + '. Prepara tus pesas.'],
    [/^Next: (.+?)\. Get your bell ready\.$/, (m, x) => 'Siguiente: ' + tr(x) + '. Prepara tu pesa.'],
    [/^Rest until the minute is up\. Next: (.+)$/, 'Descansa hasta que acabe el minuto. Siguiente: $1'],
    [/^Next: (.+)$/, (m, x) => 'Siguiente: ' + tr(x)],
    [/^Switch sides halfway\. Aim for about (\d+) each side\.$/, 'Cambia de lado a mitad. Intenta hacer unas $1 por lado.'],
    [/^Steady pace, about (\d+) reps\.$/, 'Ritmo constante, unas $1 repeticiones.'],
    [/^(Breathe|Shake it out)\. Round (\d+)(.*)$/, (m, a, n, rest) => (a === 'Breathe' ? 'Respira' : 'Suelta los músculos') + '. Ronda ' + n + tr(rest)],
    [/^Weight for (.+)$/, 'Peso para $1'],
    [/^How was that set of (.+)\?$/, '¿Qué tal esa serie de $1?'],
    [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun): (.+)$/, (m, d, x) => DAY[d] + ': ' + tr(x)],
    [/^(Full Body|Lower Body|Upper & Core|Conditioning) (Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP)$/, (m, f, x) => word(x) + ' · ' + word(f).toLowerCase()],
    [/^((?:Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP|Warm-up|Cool-down|Finisher|Top-up)(?: \+ (?:Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP|Warm-up|Cool-down|Finisher|Top-up))*) · (\d+) exercises?$/, (m, f, n) => f.split(' + ').map(word).join(' + ') + ' · ' + n + (n === '1' ? ' ejercicio' : ' ejercicios')],
    [/^(?:Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP)(?: \+ (?:Strength|Intervals|Ladder|Complex|Chipper|Tabata|EMOM|AMRAP))+$/, (m) => m.split(' + ').map(word).join(' + ')],
  ];

  function tr(s) {
    if (s == null) return s;
    const t = String(s).trim();
    if (!t) return s;
    let r = map[t];
    if (r == null && /\s{2,}|\u00a0/.test(t)) { const k = t.replace(/[\s\u00a0]+/g, ' '); const hit = map[k] || map[Object.keys(map).find((x) => x.replace(/[\s\u00a0]+/g, ' ') === k)]; if (hit) r = hit; }
    if (r == null) {
      for (const [re, rep] of RULES) if (re.test(t)) { r = t.replace(re, rep); break; }
    }
    if (r == null && t.includes(' · ')) { const parts = t.split(' · '); const out = parts.map((x) => tr(x)); if (out.some((x, i) => x !== parts[i])) r = out.join(' · '); }
    if (r == null && /[.!?] [A-Z]/.test(t)) {
      const parts = t.split(/(?<=[.!?]) (?=[A-Z0-9])/); const out = parts.map((x) => tr(x));
      if (out.some((x, i) => x !== parts[i])) r = out.join(' ');
    }
    if (r == null || r === t) return s;
    const str = String(s);
    return str.slice(0, str.length - str.trimStart().length) + r + str.slice(str.trimEnd().length);
  }
  window.KWT = tr;

  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function fixAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n); } }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.nodeName] || root.closest && root.closest('[data-no-tr]')) return;
    fixAttrs(root);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === 1 && (SKIP[n.nodeName] || n.hasAttribute('data-no-tr')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let n;
    while ((n = it.nextNode())) { if (n.nodeType === 3) fixText(n); else fixAttrs(n); }
  }
  function fixText(n) {
    const p = n.parentNode; if (p && p.nodeType === 1 && SKIP[p.nodeName]) return;
    const v = n.nodeValue; if (!v || !/[A-Za-z]/.test(v)) return;
    const t = tr(v); if (t !== v) n.nodeValue = t;
  }

  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') fixText(m.target);
      else if (m.type === 'attributes') fixAttrs(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  });
  function start() {
    walk(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    document.title = tr(document.title);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // confirm() and alert() text goes through the same table
  const c = window.confirm, a = window.alert;
  window.confirm = (msg) => c.call(window, tr(msg));
  window.alert = (msg) => a.call(window, tr(msg));
})();
