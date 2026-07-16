import { BOX_SIZES } from '../data/jobTypes.js';
import { nearestStockLength, formatScrewSize } from './units.js';

// Run a job's calc, then apply waste and work out what to buy.
// Inputs arrive already normalised to mm / plain counts / m2.
export function runJob(job, values, { wastePct, boxSize }) {
  const base = job.calc(values);

  const screws = Math.max(0, Math.ceil(base.screws));
  const withWaste = Math.ceil(screws * (1 + wastePct / 100));
  const boxes = boxSize > 0 ? Math.ceil(withWaste / boxSize) : null;

  let spec = null;
  if (base.spec) {
    const len = base.spec.len != null ? nearestStockLength(base.spec.len) : null;
    spec = { ...base.spec, len };
  }

  return {
    screws,
    withWaste,
    boxes,
    boxSize,
    wastePct,
    spec,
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
