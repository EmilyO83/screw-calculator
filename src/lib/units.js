// Everything inside the calculator is millimetres.
// Imperial is a skin: convert on the way in, convert on the way out.
// The maths never knows which mode it is in, so it cannot drift.

const MM_PER_INCH = 25.4;
const MM_PER_FOOT = 304.8;

export const toMM = {
  mm: (v) => v,
  m: (v) => v * 1000,
  in: (v) => v * MM_PER_INCH,
  ft: (v) => v * MM_PER_FOOT,
};

export const fromMM = {
  mm: (v) => v,
  m: (v) => v / 1000,
  in: (v) => v / MM_PER_INCH,
  ft: (v) => v / MM_PER_FOOT,
};

// Which unit an input field uses, per system.
// "long" = board lengths, wall runs. "short" = spacings, thicknesses.
export const UNIT_FOR = {
  metric: { long: 'm', short: 'mm' },
  imperial: { long: 'ft', short: 'in' },
};

export function unitLabel(system, scale) {
  return UNIT_FOR[system][scale];
}

// Parse a user-typed value in the current system into mm.
export function parseToMM(value, system, scale) {
  const n = parseFloat(value);
  if (!isFinite(n)) return null;
  return toMM[UNIT_FOR[system][scale]](n);
}

// Format an internal mm value for display in the current system.
export function formatLength(mm, system, scale) {
  if (mm == null || !isFinite(mm)) return '-';
  const unit = UNIT_FOR[system][scale];
  const v = fromMM[unit](mm);
  const dp = unit === 'mm' ? 0 : unit === 'in' ? 1 : 2;
  return `${trimNum(v.toFixed(dp))}${unit}`;
}

// Screw sizes are quoted in mm in the UK and in inches (often fractions) in the US.
// Gauge is deliberately not converted: it is a separate, non-linear scale and
// guessing a mapping would be inventing data.
export function formatScrewSize(diaMM, lenMM, system) {
  if (diaMM == null || lenMM == null) return null;
  if (system === 'metric') {
    return `${trimNum(diaMM.toFixed(1))} x ${Math.round(lenMM)}mm`;
  }
  return `${nearestFraction(diaMM / MM_PER_INCH)}" x ${nearestFraction(lenMM / MM_PER_INCH)}"`;
}

// Round to the nearest sensible imperial fraction (16ths), shown in lowest terms.
function nearestFraction(inches) {
  const whole = Math.floor(inches);
  let num = Math.round((inches - whole) * 16);
  let den = 16;
  if (num === 16) return `${whole + 1}`;
  if (num === 0) return `${whole}`;
  while (num % 2 === 0 && den % 2 === 0) {
    num /= 2;
    den /= 2;
  }
  return whole > 0 ? `${whole}-${num}/${den}` : `${num}/${den}`;
}

function trimNum(s) {
  return s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

// Round a screw length up to a size actually sold, so the spec is buyable.
// UK common lengths in mm. Advisory only.
const COMMON_LENGTHS_MM = [
  12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90, 100, 120, 130, 150, 180, 200,
];

export function nearestStockLength(mm) {
  if (mm == null || !isFinite(mm)) return null;
  const fit = COMMON_LENGTHS_MM.find((l) => l >= mm);
  return fit ?? Math.ceil(mm / 10) * 10;
}
