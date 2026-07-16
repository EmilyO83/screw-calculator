import './style.css';
import { JOB_TYPES, BOX_SIZES, DEFAULT_WASTE_PCT } from './data/jobTypes.js';
import { runJob, specLine, suggestBoxSize } from './lib/calc.js';
import { parseToMM, unitLabel, UNIT_FOR } from './lib/units.js';

const app = document.getElementById('app');

const state = {
  jobId: null,
  system: load('system', 'metric'),
  mode: load('mode', 'trade'), // trade | diy
  wastePct: Number(load('waste', DEFAULT_WASTE_PCT)),
  boxSize: Number(load('box', 0)) || 0, // 0 = auto
  values: {},
};

function load(k, d) {
  try { return localStorage.getItem('sc_' + k) ?? d; } catch { return d; }
}
function save(k, v) {
  try { localStorage.setItem('sc_' + k, String(v)); } catch { /* private mode */ }
}

// Field suffix per input scale, in the current system.
function suffixFor(scale, system) {
  if (scale === 'count') return '';
  if (scale === 'area') return system === 'metric' ? 'm²' : 'ft²';
  return unitLabel(system, scale);
}

// Turn raw field strings into engine units: mm for lengths, m² for area, plain for counts.
function normalise(job, raw, system) {
  const out = {};
  for (const f of job.inputs) {
    const s = raw[f.key];
    const n = parseFloat(s);
    if (!isFinite(n) || n <= 0) return null;
    if (f.scale === 'count') out[f.key] = n;
    else if (f.scale === 'area') out[f.key] = system === 'metric' ? n : n * 0.092903;
    else out[f.key] = parseToMM(s, system, f.scale);
  }
  return out;
}

// Defaults are authored in metric. Convert them for display in imperial.
function defaultFor(field, system) {
  if (field.scale === 'count') return field.default;
  if (field.scale === 'area') {
    return system === 'metric' ? field.default : round(field.default * 10.7639, 1);
  }
  const mm = field.scale === 'long' ? field.default * 1000 : field.default;
  if (system === 'metric') return field.default;
  return field.scale === 'long' ? round(mm / 304.8, 2) : round(mm / 25.4, 2);
}

function round(n, dp) {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

function resetValues(job) {
  state.values = {};
  for (const f of job.inputs) state.values[f.key] = String(defaultFor(f, state.system));
}

// Re-express the currently typed values when the unit system flips,
// so the numbers on screen stay the same physical size.
function convertValues(job, from, to) {
  if (!job) return;
  for (const f of job.inputs) {
    const n = parseFloat(state.values[f.key]);
    if (!isFinite(n)) continue;
    if (f.scale === 'count') continue;
    if (f.scale === 'area') {
      state.values[f.key] = String(round(from === 'metric' ? n * 10.7639 : n * 0.092903, 2));
      continue;
    }
    const mm = parseToMM(String(n), from, f.scale);
    const unit = UNIT_FOR[to][f.scale];
    const v = unit === 'mm' ? mm : unit === 'm' ? mm / 1000 : unit === 'in' ? mm / 25.4 : mm / 304.8;
    state.values[f.key] = String(round(v, unit === 'mm' ? 0 : 2));
  }
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function render() {
  const job = JOB_TYPES.find((j) => j.id === state.jobId);
  app.innerHTML = job ? renderJob(job) : renderHome();
  wire(job);
}

function renderHome() {
  return `
    <div class="top">
      <h1>Screw Calculator</h1>
      ${segSystem()}
    </div>
    <div class="grid">
      ${JOB_TYPES.map((j) => `
        <button class="job" data-job="${j.id}">
          <span class="ico">${j.icon}</span>
          <span class="nm">${esc(j.name)}</span>
          <div class="bl">${esc(j.blurb)}</div>
        </button>
      `).join('')}
    </div>
    <div class="foot">
      Estimates for ordering, not a specification.<br>
      Always check the maker's instructions, and an engineer's drawing where there is one.
    </div>
  `;
}

function segSystem() {
  return `
    <div class="seg" id="seg-system">
      <button data-sys="metric" class="${state.system === 'metric' ? 'on' : ''}">mm</button>
      <button data-sys="imperial" class="${state.system === 'imperial' ? 'on' : ''}">inch</button>
    </div>
  `;
}

function renderJob(job) {
  const norm = normalise(job, state.values, state.system);
  const boxSize = state.boxSize || null;

  let out = '';
  if (norm) {
    const auto = state.boxSize === 0;
    const pre = runJob(job, norm, { wastePct: state.wastePct, boxSize: 1 });
    const box = auto ? suggestBoxSize(pre.withWaste) : boxSize;
    const r = runJob(job, norm, { wastePct: state.wastePct, boxSize: box });
    const sl = specLine(r.spec, state.system);

    const body = r.parts.length
      ? r.parts.map((p) => {
          const psl = specLine(p.spec, state.system);
          return `
            <div class="part">
              <div class="part-hd">
                <span class="part-nm">${esc(p.label)}</span>
                <span class="part-n">${p.withWaste.toLocaleString()}</span>
              </div>
              <div class="rows">
                <div class="row"><span class="k">Buy</span><span class="v">${p.boxes} x ${p.boxSize} box${p.boxes > 1 ? 'es' : ''}</span></div>
                ${psl ? `<div class="row"><span class="k">Screw</span><span class="v">${esc(psl)}</span></div>` : ''}
              </div>
              ${state.mode === 'diy' && p.workings.length ? `
                <div class="workings"><ul>${p.workings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>
              ` : ''}
            </div>
          `;
        }).join('')
      : `
        <div class="rows">
          <div class="row"><span class="k">Buy</span><span class="v">${r.boxes} x ${box} box${r.boxes > 1 ? 'es' : ''}</span></div>
          ${sl ? `<div class="row"><span class="k">Screw</span><span class="v">${esc(sl)}</span></div>` : ''}
          ${r.plugPrompt ? `<div class="row"><span class="k">Plugs</span><span class="v">depends on your fixing</span></div>` : ''}
        </div>
        ${state.mode === 'diy' && r.workings.length ? `
          <div class="workings"><ul>${r.workings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>
        ` : ''}
      `;

    out = `
      <div class="result">
        <div class="big">${r.withWaste.toLocaleString()}<span>screws${r.parts.length ? ' in total' : ''}</span></div>
        <div class="sub">${r.screws.toLocaleString()} needed + ${r.wastePct}% spare${r.parts.length > 1 ? `, ${r.parts.length} types` : ''}</div>
        ${body}
        ${state.mode === 'diy' && r.why ? `<div class="why">${esc(r.why)}</div>` : ''}
        ${r.warn ? `<div class="warn">${esc(r.warn)}</div>` : ''}
      </div>
    `;
  } else {
    out = `<div class="result"><div class="sub">Fill in the numbers above.</div></div>`;
  }

  return `
    <div class="top">
      <button class="back" id="back">‹</button>
      <h1>${esc(job.name)}</h1>
      ${segSystem()}
    </div>

    <div class="seg" id="seg-mode" style="margin-bottom:16px">
      <button data-mode="trade" class="${state.mode === 'trade' ? 'on' : ''}">Trade</button>
      <button data-mode="diy" class="${state.mode === 'diy' ? 'on' : ''}">Explain</button>
    </div>

    ${job.inputs.map((f) => `
      <div class="field">
        <label for="f_${f.key}">${esc(f.label)}</label>
        <div class="inputwrap">
          <input id="f_${f.key}" data-key="${f.key}" type="text" inputmode="decimal"
                 value="${esc(state.values[f.key] ?? '')}" />
          <span class="suffix">${suffixFor(f.scale, state.system)}</span>
        </div>
      </div>
    `).join('')}

    <div class="tweaks">
      <div class="field">
        <label for="f_waste">Spare</label>
        <div class="inputwrap">
          <input id="f_waste" type="text" inputmode="decimal" value="${state.wastePct}" />
          <span class="suffix">%</span>
        </div>
      </div>
      <div class="field">
        <label for="f_box">Box size</label>
        <div class="inputwrap">
          <input id="f_box" type="text" inputmode="numeric"
                 value="${state.boxSize === 0 ? '' : state.boxSize}" placeholder="auto" />
          <span class="suffix">per box</span>
        </div>
      </div>
    </div>

    ${out}

    <div class="foot">
      An estimate for ordering, not a specification.
    </div>
  `;
}

function wire(job) {
  app.querySelectorAll('[data-job]').forEach((b) =>
    b.addEventListener('click', () => {
      state.jobId = b.dataset.job;
      resetValues(JOB_TYPES.find((j) => j.id === state.jobId));
      render();
    })
  );

  const back = app.querySelector('#back');
  if (back) back.addEventListener('click', () => { state.jobId = null; render(); });

  app.querySelectorAll('#seg-system button').forEach((b) =>
    b.addEventListener('click', () => {
      const next = b.dataset.sys;
      if (next === state.system) return;
      convertValues(job, state.system, next);
      state.system = next;
      save('system', next);
      render();
    })
  );

  app.querySelectorAll('#seg-mode button').forEach((b) =>
    b.addEventListener('click', () => {
      state.mode = b.dataset.mode;
      save('mode', state.mode);
      render();
    })
  );

  // Live recalc without losing focus or caret position.
  app.querySelectorAll('input[data-key]').forEach((el) =>
    el.addEventListener('input', () => {
      state.values[el.dataset.key] = el.value;
      softUpdate(job, el);
    })
  );

  const waste = app.querySelector('#f_waste');
  if (waste) waste.addEventListener('input', () => {
    const n = parseFloat(waste.value);
    state.wastePct = isFinite(n) && n >= 0 ? n : 0;
    save('waste', state.wastePct);
    softUpdate(job, waste);
  });

  const box = app.querySelector('#f_box');
  if (box) box.addEventListener('input', () => {
    const n = parseInt(box.value, 10);
    state.boxSize = isFinite(n) && n > 0 ? n : 0;
    save('box', state.boxSize);
    softUpdate(job, box);
  });
}

// Replace only the result block, so typing is never interrupted.
function softUpdate(job, focusEl) {
  const tmp = document.createElement('div');
  tmp.innerHTML = renderJob(job);
  const fresh = tmp.querySelector('.result');
  const cur = app.querySelector('.result');
  if (fresh && cur) cur.replaceWith(fresh);
  if (focusEl) focusEl.focus();
}

render();
