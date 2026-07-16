import { BOX_SIZES } from '../data/jobTypes.js';
import { nearestStockLength, formatScrewSize } from './units.js';

function stockSpec(spec) {
  if (!spec) return null;
  const len = spec.len != null ? nearestStockLength(spec.len) : null;
  return { ...spec, len };
}

// Run a job's calc, then apply waste and work out what to buy.
// Inputs arrive already normalised to mm / plain counts / m2.
//
// A job may return EITHER a single `screws` number, OR a `parts` array when the
// job needs different screws for different bits of the same task (a stud wall
// needs frame screws and board screws, and you cannot buy them as one number).
// Parts are costed separately: each has its own spec and its own box.
export function runJob(job, values, { wastePct, boxSize }) {
  const base = job.calc(values);

  const parts = (base.parts ?? []).map((p) => {
    const n = Math.max(0, Math.ceil(p.screws));
    const withWaste = Math.ceil(n * (1 + wastePct / 100));
    const box = boxSize > 0 ? boxSize : suggestBoxSize(withWaste);
    return {
      label: p.label,
      screws: n,
      withWaste,
      boxSize: box,
      boxes: box > 0 ? Math.ceil(withWaste / box) : null,
      spec: stockSpec(p.spec),
      workings: p.workings ?? [],
    };
  });

  // Total is the sum of the parts when there are parts, otherwise the plain number.
  const screws = parts.length
    ? parts.reduce((a, p) => a + p.screws, 0)
    : Math.max(0, Math.ceil(base.screws));
  const withWaste = parts.length
    ? parts.reduce((a, p) => a + p.withWaste, 0)
    : Math.ceil(screws * (1 + wastePct / 100));
  const boxes = parts.length ? null : boxSize > 0 ? Math.ceil(withWaste / boxSize) : null;

  return {
    screws,
    withWaste,
    boxes,
    boxSize,
    wastePct,
    parts,
    spec: stockSpec(base.spec),
    workings: base.workings ?? [],
    why: base.why ?? null,
    warn: base.warn ?? null,
    plugPrompt: base.plugPrompt ?? false,
  };
}

export function specLine(spec, system) {
  if (!spec) return null;
  const size = spec.len != null ? formatScrewSize(spec.dia, spec.len, system) : null;
  return [size, spec.note].filter(Boolean).join('  ');
}

export function suggestBoxSize(count) {
  return BOX_SIZES.find((b) => b >= count) ?? BOX_SIZES[BOX_SIZES.length - 1];
}
