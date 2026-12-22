const $ = s => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const money = n => '$' + n.toLocaleString('en-US');

/* ---------- Hero: tune one string by ear ---------- */
const lever = $('#lever'), cv = $('#strings'), g = cv.getContext('2d');
let cents = -31, note = null, struck = -99, won = false, settle = 0;
const beatRate = c => Math.abs(440 * (2 ** (c / 1200) - 1));
const inTune = () => Math.abs(cents) < 0.8;

function strikeA() {
  if (note) note.stop();
  note = Piano.play(69, [cents, 0], { gain: 0.75 });
  struck = performance.now(); flashKey(69); wake();
}
function setLine(id, t) { const n = $(id); if (n.dataset.t !== t) { n.textContent = t; n.dataset.t = t; } }
function setCents(c) {
  cents = c; if (note) note.tune(0, c);
  const n = Math.round(Math.abs(c)), ok = inTune();
  setLine('#l1', ok ? 'This A is in tune.' : `This A is ${Math.max(1, n)} cent${n > 1 ? 's' : ''} ${c < 0 ? 'flat' : 'sharp'}.`);
  setLine('#l2', ok ? 'You did that.' : c > 0 ? 'Back a little.' : 'Fix it.');
  $('#beatsN').textContent = ok ? '0' : beatRate(c).toFixed(1);
  lever.setAttribute('aria-valuetext', ok ? 'in tune' : `${n} cents ${c < 0 ? 'flat' : 'sharp'}`);
  clearTimeout(settle);
  if (ok && !won) settle = setTimeout(() => { won = true; $('#won').textContent = 'One string down, about 229 to go. A full tuning takes us around 90 minutes.'; strikeA(); }, 450);
  wake();
}
lever.addEventListener('input', () => {
  if (performance.now() - struck > 2600) strikeA();
  setCents(+lever.value);
});
$('#strike').addEventListener('click', strikeA);

let drag = null;
cv.addEventListener('pointerdown', e => { drag = { y: e.clientY, c: cents }; cv.setPointerCapture(e.pointerId); strikeA(); });
cv.addEventListener('pointermove', e => {
  if (!drag) return;
  lever.value = drag.c + (drag.y - e.clientY) * 0.22;
  if (performance.now() - struck > 2600) strikeA();
  setCents(+lever.value);
});
['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => drag = null));

let W = 0, H = 0, raf = 0;
function size() {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); draw(performance.now());
}
function wake() { if (!raf) raf = requestAnimationFrame(loop); }
function loop(t) {
  raf = 0; draw(t);
  if (t - struck < 5000 || drag) wake();
}
function draw(t) {
  const age = Math.max(0, (t - struck) / 1000), env = age < 5 ? Math.exp(-age * 0.75) : 0;
  const still = calm.matches, phase = Math.cos(2 * Math.PI * beatRate(cents) * age);
  // Headline: a second copy, as far off as the string is
  const off = inTune() ? 0 : Math.sign(cents) * -(3 + Math.abs(cents) * 0.42) * Math.min(1, W / 1100 + 0.25);
  const wob = still ? 1 : 1 + 0.55 * env * (phase - 1) * 0.9;
  const h = $('#title').style;
  h.setProperty('--dx', (off * wob).toFixed(2) + 'px'); h.setProperty('--dy', (off * wob * 0.35).toFixed(2) + 'px'); h.setProperty('--go', off ? 1 : 0);

  g.clearRect(0, 0, W, H);
  const small = W < 700, px = small ? W * 0.36 : W * 0.27, gap = small ? 26 : 34, cy = H / 2, ys = [cy - gap, cy, cy + gap];
  // cast-iron plate
  const pw = px + (small ? 34 : 70);
  g.fillStyle = '#c39a4b'; g.beginPath(); g.moveTo(0, H * 0.06); g.lineTo(pw - 26, H * 0.06); g.quadraticCurveTo(pw, H * 0.06, pw, H * 0.06 + 26); g.lineTo(pw, H * 0.94 - 26); g.quadraticCurveTo(pw, H * 0.94, pw - 26, H * 0.94); g.lineTo(0, H * 0.94); g.fill();
  g.fillStyle = '#a57e34'; g.fillRect(pw - 9, H * 0.06 + 26, 9, H * 0.88 - 52);
  // strings: 0 is ours, 1 is the reference, 2 is wedged silent
  ys.forEach((y, i) => {
    const x0 = px + (i - 1) * (small ? 14 : 24), a = still ? 0 : env * (i === 2 ? 0 : i === 0 ? 7 : 6);
    const sway = i === 0 ? Math.cos(2 * Math.PI * (3.1 + beatRate(cents)) * age) : Math.cos(2 * Math.PI * 3.1 * age);
    g.strokeStyle = 'rgb(16 38 30 / .35)'; g.lineWidth = 2.5; line(pw, y + 7, a * sway);
    g.strokeStyle = i === 0 ? '#ffffff' : '#c4d0c8'; g.lineWidth = i === 0 ? 3 : 2.2;
    g.beginPath(); g.moveTo(x0, y - 7); g.lineTo(pw, y); g.stroke(); line(pw, y, a * sway);
    if (a > 0.3) { g.globalAlpha = 0.22; line(pw, y, -a); line(pw, y, a); g.globalAlpha = 1; }
    pin(x0, y, i === 0 ? leverAngle() : 0.5 + i);
  });
  // felt wedge muting the third string
  const wx = pw + (W - pw) * 0.16;
  g.fillStyle = '#c8312b'; g.beginPath(); g.moveTo(wx, ys[2] - 5); g.lineTo(wx + 46, ys[2] - 12); g.lineTo(wx + 46, ys[2] + 12); g.lineTo(wx, ys[2] + 5); g.fill();
  // tuning lever
  const lx = px - (small ? 14 : 24), len = small ? lx + 4 : Math.min(lx - 20, 320);
  g.save(); g.translate(lx, ys[0]); g.rotate(leverAngle());
  g.fillStyle = '#10261e'; g.globalAlpha = 0.25; round(-len + 4, 2, len, 18, 9); g.globalAlpha = 1;
  g.fillStyle = '#dfe6e1'; round(-len * 0.55, -5, len * 0.55, 10, 4);
  g.fillStyle = '#10261e'; round(-len, -12, len * 0.52, 24, 11);
  g.fillStyle = '#28483b'; round(-len + 8, -8, len * 0.45, 5, 2.5);
  g.fillStyle = '#dfe6e1'; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill();
  g.fillStyle = '#7f9187'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill();
  g.restore();
}
const leverAngle = () => (cents + 6) * 0.0125;
function line(x, y, a) { g.beginPath(); g.moveTo(x, y); const w = W - x; g.bezierCurveTo(x + w * 0.35, y + a * 1.3, x + w * 0.75, y + a * 1.3, W + 40, y); g.stroke(); }
function round(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function pin(x, y, a) {
  g.fillStyle = 'rgb(16 38 30 / .3)'; g.beginPath(); g.arc(x + 3, y + 4, 11, 0, 7); g.fill();
  g.fillStyle = '#52635b'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill();
  g.strokeStyle = '#c4d0c8'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke();
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#dfe6e1'; g.fillRect(-4.5, -4.5, 9, 9); g.restore();
}
new ResizeObserver(size).observe(cv);

/* ---------- Keyboard ---------- */
const FOUND = { 59: [-22, -31], 60: [-14, -19], 61: [-9, -20], 62: [-28, -17], 63: [-6, -13], 64: [-33, -21], 65: [-11, -24], 66: [-19, -8], 67: [-8, -17], 68: [-26, -15], 69: [-31, 0], 70: [-12, -25], 71: [-37, -26], 72: [-10, -2], 73: [-30, -20], 74: [-21, -34], 75: [-5, -16], 76: [-29, -12], 77: [-16, -27], 78: [-24, -9], 79: [-3, -18], 80: [-32, -22], 81: [-13, -29], 82: [-20, -7], 83: [-35, -23], 84: [-9, -21] };
const NAMES = ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'B flat', 'B'];
const PC = 'awsedftgyhujkolp;';
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
const tuned = () => $('#state input:checked').value === 'tuned';
const tuning = m => tuned() ? [0, 0.4] : m === 69 ? [cents, 0] : FOUND[m];
const voices = new Map(), keysEl = $('#keys');
let whites = 0;

function buildKeys() {
  const want = innerWidth < 700 ? 8 : 15; if (want === whites) return;
  whites = want; keysEl.replaceChildren();
  const last = want === 8 ? 72 : 84; let w = 0;
  for (let m = 60; m <= last; m++) {
    const b = el('button', { type: 'button', className: 'k ' + (isBlack(m) ? 'kb' : 'kw') + (m === 69 ? ' target' : '') });
    b.dataset.m = m; b.tabIndex = m === 69 ? 0 : -1;
    b.setAttribute('aria-label', NAMES[m % 12] + (Math.floor(m / 12) - 1));
    if (isBlack(m)) { b.style.width = 58 / want + '%'; b.style.left = `calc(${w * 100 / want}% - ${29 / want}%)`; }
    else { w++; if (m === 69) b.append('A'); }
    keysEl.append(b);
  }
}
function flashKey(m, ms = 180) { const k = keysEl.querySelector(`[data-m="${m}"]`); if (!k) return; k.classList.add('on'); setTimeout(() => { if (!voices.has(m)) k.classList.remove('on'); }, ms); }
function down(m) { if (voices.has(m) || !FOUND[m]) return; voices.set(m, Piano.play(m, tuning(m))); keysEl.querySelector(`[data-m="${m}"]`)?.classList.add('on'); }
function up(m) { const v = voices.get(m); if (!v) return; v.stop(); voices.delete(m); keysEl.querySelector(`[data-m="${m}"]`)?.classList.remove('on'); }
const held = new Map();
const keyAt = e => +(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.k')?.dataset.m || 0);
keysEl.addEventListener('pointerdown', e => { const m = keyAt(e); if (!m) return; held.set(e.pointerId, m); down(m); });
addEventListener('pointermove', e => { if (!held.has(e.pointerId)) return; const m = keyAt(e), o = held.get(e.pointerId); if (m !== o) { up(o); held.set(e.pointerId, m); if (m) down(m); } });
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => { if (held.has(e.pointerId)) { up(held.get(e.pointerId)); held.delete(e.pointerId); } }));
keysEl.addEventListener('keydown', e => {
  const m = +e.target.dataset.m; if (!m) return;
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); down(m); }
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) { const n = keysEl.querySelector(`[data-m="${m + step}"]`); if (n) { e.preventDefault(); e.target.tabIndex = -1; n.tabIndex = 0; n.focus(); } }
});
keysEl.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') up(+e.target.dataset.m); });
keysEl.addEventListener('focusout', e => { const m = +e.target.dataset.m; if (![...held.values()].includes(m)) up(m); });
const typing = e => e.target.matches('input:not([type=range]):not([type=radio]),select,textarea') || e.ctrlKey || e.metaKey || e.altKey;
addEventListener('keydown', e => { const i = PC.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && i >= 0 && !e.repeat && !typing(e) && scrollY < innerHeight) down(60 + i); });
addEventListener('keyup', e => { const i = PC.indexOf(e.key.toLowerCase()); if (e.key.length === 1 && i >= 0) up(60 + i); });
addEventListener('blur', () => [...voices.keys()].forEach(up));
addEventListener('resize', buildKeys); buildKeys();

/* Bach, Prelude in C, BWV 846, bars 1 to 4 */
const BARS = [[60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76]];
let run = null;
function stopBach() { if (!run) return; clearTimeout(run.timer); run.notes.forEach(n => n.stop()); run = null; $('#bach').textContent = 'Play four bars of Bach'; }
function playBach() {
  const seq = BARS.flatMap(b => [0, 1, 2, 3, 4, 2, 3, 4, 0, 1, 2, 3, 4, 2, 3, 4].map(i => b[i]));
  run = { notes: [], timer: 0 }; $('#bach').textContent = 'Stop';
  const me = run; let i = 0;
  (function next() {                       // one note at a time, so flipping the switch changes the sound mid-bar
    if (run !== me) return;
    if (i >= seq.length) { me.timer = setTimeout(stopBach, 1400); return; }
    const m = seq[i++]; me.notes.push(Piano.play(m, tuning(m), { gain: 0.42, hold: 1.1 })); if (me.notes.length > 12) me.notes.shift();
    flashKey(m); me.timer = setTimeout(next, 215);
  })();
}
$('#bach').addEventListener('click', () => run ? stopBach() : playBach());
$('#state').addEventListener('change', () => { if (!run) playBach(); });

/* ---------- Repairs ---------- */
const FIX = [
  { id: 'key', part: 'key', say: 'A key sticks', why: 'The key rocks on a pin inside a small felt bushing. In a damp summer the felt swells and grips the pin. We ease the bushing so the key drops back on its own.', price: 45, line: 'Free a sticking key', min: 20 },
  { id: 'jack', part: 'jack', say: 'A key goes down but makes no sound', why: 'The jack is the small upright piece that kicks the hammer. When it slips or its spring gives out, the key moves and nothing else does. We reseat the jack or replace the spring.', price: 75, line: 'Repair a silent key', min: 30 },
  { id: 'damper', part: 'damper', say: 'A note keeps ringing after I let go', why: 'The damper is the felt pad that should land back on the string. It has either hardened or bent away. We reset its angle, or fit new felt.', price: 55, line: 'Reset a damper', min: 25 },
  { id: 'hammer', part: 'hammer', say: 'Everything sounds harsh and tinny', why: 'Years of playing pack the hammer felt down until it hits like wood. We reshape the hammers and loosen the felt with needles, which is called voicing.', price: 140, line: 'Voice the hammers', min: 75 },
  { id: 'string', part: 'string', say: 'One note buzzes', why: 'Often it is a rusty or loose string, and sometimes a pencil on the soundboard. We find out which, and replace the string if it needs it.', price: 60, line: 'Trace and fix a buzz', min: 30 }
];
const chosen = new Set();
FIX.forEach((f, i) => {
  const inp = el('input', { type: 'radio', name: 'symptom', value: f.id, checked: i === 0 });
  inp.addEventListener('change', () => diagnose(f)); $('#symptoms').append(el('label', {}, inp, el('span', { textContent: f.say })));
  const c = el('input', { type: 'checkbox', value: f.id }); c.id = 'fix-' + f.id;
  c.addEventListener('change', () => { c.checked ? chosen.add(f.id) : chosen.delete(f.id); bill(); diagnose(current); });
  $('#fixes').append(el('label', {}, c, el('span', { textContent: f.say })));
});
let current = FIX[0];
function diagnose(f) {
  current = f; document.querySelectorAll('[data-part]').forEach(p => p.classList.toggle('hot', p.dataset.part === f.part));
  const has = chosen.has(f.id), b = el('button', { type: 'button', className: 'btn btn-dark', textContent: has ? 'Remove from my price' : 'Add to my price' });
  b.addEventListener('click', () => { has ? chosen.delete(f.id) : chosen.add(f.id); $('#fix-' + f.id).checked = !has; bill(); diagnose(f); $('#diag .btn').focus(); });
  $('#diag').replaceChildren(el('p', { textContent: f.why }), el('p', { className: 'cost', textContent: `${money(f.price)} on top of a tuning` }), b);
}
const act = $('#action'), wire = $('#wire'); let busy = 0;
$('#press').addEventListener('click', () => {
  clearTimeout(busy); act.classList.add('down', 'strike');
  setTimeout(() => {
    Piano.play(57, [0, 0.5], { hold: 0.9 }); act.classList.remove('strike');
    if (!calm.matches) { const t0 = performance.now(); (function shake(t) { const s = (t - t0) / 1000; if (s > 1 || s < 0) { if (s > 1) return wire.setAttribute('d', 'M572 10Q572 250 572 490'); } wire.setAttribute('d', `M572 10Q${572 + 9 * Math.exp(-Math.max(0, s) * 3) * Math.cos(s * 70)} 250 572 490`); requestAnimationFrame(shake); })(t0); }
  }, 90);
  busy = setTimeout(() => act.classList.remove('down'), 1000);
});

$('#cmp input').addEventListener('input', e => $('#cmp').style.setProperty('--p', e.target.value + '%'));

/* ---------- Price ---------- */
const quote = $('#quote'); let sum = { total: 0, mins: 0, lines: [] };
function bill() {
  const d = new FormData(quote), grand = d.get('kind') === 'grand', old = d.get('last') === '9';
  const L = [[grand ? 'Tune a grand' : 'Tune an upright', grand ? 220 : 190]]; let mins = 90;
  if (old) { L.push(['Pitch raise, a rough first pass', 90]); mins += 40; }
  FIX.filter(f => chosen.has(f.id)).forEach(f => { L.push([f.line, f.price]); mins += f.min; });
  const total = L.reduce((a, l) => a + l[1], 0); sum = { total, mins, lines: L };
  $('#lines').replaceChildren(...L.map(([t, p]) => el('tr', {}, Object.assign(el('th', { textContent: t }), { scope: 'row' }), el('td', { textContent: money(p) }))));
  $('#total').textContent = money(total);
  const h = Math.round(mins / 30) / 2;
  $('#time').textContent = `Plan for about ${h} hours of quiet at home.` + (old ? ' After a long gap the strings have to be pulled up to pitch first, or the tuning will not hold.' : '');
}
quote.addEventListener('change', bill); quote.addEventListener('submit', e => e.preventDefault());

/* ---------- Booking ---------- */
const ROUTE = { 1: ['Carroll Gardens', 'Gowanus', 'Park Slope'], 2: ['Greenpoint', 'Williamsburg'], 3: ['Bed-Stuy', 'Clinton Hill', 'Fort Greene'], 4: ['Bay Ridge', 'Sunset Park'], 5: ['Crown Heights', 'Ditmas Park', 'Flatbush'] };
const hood = $('#hood'), form = $('#bookform');
Object.entries(ROUTE).flatMap(([d, h]) => h.map(n => [n, d])).sort((a, b) => a[0].localeCompare(b[0])).forEach(([n, d]) => hood.append(el('option', { value: n, textContent: n })));
const dayOf = n => +Object.keys(ROUTE).find(d => ROUTE[d].includes(n));
function showDays() {
  fail('hood', ''); fail('slot', '');
  if (!hood.value) return $('#days').replaceChildren(el('p', { className: 'empty', textContent: 'Pick a neighborhood to see the next open visits.' }));
  const rows = [], d = new Date(); d.setDate(d.getDate() + 2);
  while (rows.length < 3) {
    if (d.getDay() === dayOf(hood.value)) {
      const label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), free = ['9:00 am', '12:30 pm', '4:00 pm'].filter((_, i) => (d.getDate() + i) % 3);
      rows.push(el('div', { className: 'day' }, el('b', { textContent: label }), el('div', { className: 'slots' }, ...free.map(t => {
        const i = el('input', { type: 'radio', name: 'slot', value: `${label} at ${t}` }); i.setAttribute('aria-label', `${label}, ${t}`);
        return el('label', {}, i, el('span', { textContent: t }));
      }))));
    }
    d.setDate(d.getDate() + 1);
  }
  $('#days').replaceChildren(...rows);
}
hood.addEventListener('change', showDays);
function fail(id, msg) { $(`#${id}-e`).textContent = msg; const f = $('#' + id); if (f) { msg ? f.setAttribute('aria-invalid', 'true') : f.removeAttribute('aria-invalid'); f.setAttribute('aria-describedby', id + '-e'); } }
['name', 'email'].forEach(id => $('#' + id).addEventListener('input', () => fail(id, '')));
$('#days').addEventListener('change', () => fail('slot', ''));
form.addEventListener('submit', e => {
  e.preventDefault(); const d = new FormData(form), name = d.get('name').trim(), mail = d.get('email').trim();
  const errs = { hood: hood.value ? '' : 'Choose a neighborhood so we know which day the van is near you.', slot: !hood.value || d.get('slot') ? '' : 'Choose an arrival time.', name: name ? '' : 'Enter the name to ask for at the door.', email: /^\S+@\S+\.\S+$/.test(mail) ? '' : 'Enter an email like name@example.com.' };
  Object.entries(errs).forEach(([k, v]) => fail(k, v));
  const bad = Object.keys(errs).find(k => errs[k]);
  if (bad) return (bad === 'slot' ? $('#days input') : $('#' + bad)).focus();
  const again = el('button', { type: 'button', className: 'btn btn-line', textContent: 'Change the visit' }), box = $('#done');
  again.addEventListener('click', () => { box.hidden = true; form.hidden = false; hood.focus(); });
  box.replaceChildren(el('h3', { textContent: `${d.get('slot')}, ${hood.value}` }), el('p', { textContent: `${name}, that is ${sum.lines.map(l => l[0].toLowerCase()).join(', ')}: ${money(sum.total)}.` }), el('p', { textContent: 'This is a concept site, so nothing was sent and nobody is coming. On a real one, the confirmation would now be in your inbox.' }), again);
  form.hidden = true; box.hidden = false; box.focus();
});

setCents(-31); diagnose(FIX[0]); bill();
