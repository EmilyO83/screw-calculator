// Hand-check the maths. Run: node test-calc.mjs
import { JOB_TYPES, lengthRule } from './src/data/jobTypes.js';
import { runJob, specLine } from './src/lib/calc.js';
import { formatScrewSize, nearestStockLength, parseToMM } from './src/lib/units.js';

let fails = 0;
const ok = (name, got, want) => {
  const pass = got === want;
  if (!pass) fails++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n        got ${got}  want ${want}`);
};
const job = (id) => JOB_TYPES.find((j) => j.id === id);
const run = (id, v, o = {}) => runJob(job(id), v, { wastePct: 0, boxSize: 100, ...o });

console.log('=== DECKING ===');
// 3.6m board, joists at 400mm -> floor(3600/400)+1 = 10 joists. 2 each = 20/board.
// 12 boards = 240.
ok('3.6m x12 boards @400mm', run('decking', {
  boardLength: 3600, boardCount: 12, joistCentres: 400, boardThickness: 28,
}).screws, 240);

// Length rule: 28mm board, 4.5mm screw -> 28 + max(25, 27) = 55 -> stock 60mm.
ok('decking screw length', nearestStockLength(lengthRule(28, 4.5)), 60);
console.log('   spec:', specLine(run('decking', {
  boardLength: 3600, boardCount: 12, joistCentres: 400, boardThickness: 28,
}).spec, 'metric'));

console.log('\n=== LENGTH RULE SANITY (the bit that was broken) ===');
// The old "2.5x thickness" rule gave 250mm for 100mm timber. Absurd. Check we don't.
ok('100mm timber, 5mm screw', lengthRule(100, 5), 130);
ok('12.5mm plasterboard, 3.5mm screw', lengthRule(12.5, 3.5), 37.5);
ok('  -> stock length', nearestStockLength(lengthRule(12.5, 3.5)), 40);
console.log('   (old 2.5x rule would have said 250mm and 31mm respectively)');

console.log('\n=== PLASTERBOARD ===');
// 12m2 -> sqrt = 3464mm side. studs @400 -> round(3464/400)+1 = 10 lines.
// screws @300 -> floor(3464/300)+1 = 12 per line. 10*12 = 120.
ok('12m2 @300mm on 400mm studs', run('plasterboard', {
  area: 12, spacing: 300, studCentres: 400, boardThickness: 12.5,
}).screws, 120);

console.log('\n=== MASONRY (must not spec an anchor) ===');
const m = run('masonry', { runLength: 10000, spacing: 400, rows: 1 });
ok('10m @400mm', m.screws, 26); // floor(10000/400)+1 = 26
ok('no anchor spec', m.spec, null);
ok('prompts about plugs', m.plugPrompt, true);

console.log('\n=== ROOFING ===');
// 3m sheet, purlins @1200 -> floor(3000/1200)+1 = 3 purlins. 3 fixings each = 9/sheet.
// 8 sheets = 72.
ok('8 sheets, 3m, @1200mm, 3/purlin', run('roofing', {
  sheetCount: 8, sheetLength: 3000, purlinSpacing: 1200, fixingsPerPurlin: 3,
}).screws, 72);
ok('warns about edges', /eaves|verge|corner/i.test(job('roofing').calc({
  sheetCount: 8, sheetLength: 3000, purlinSpacing: 1200, fixingsPerPurlin: 3,
}).warn), true);

console.log('\n=== STUD WALL (incl. noggins) ===');
// 4m wall @400mm -> floor(4000/400)+1 = 11 studs. Plates: 11*2 = 22 junctions.
// Bays: 10. 1 row of noggins = 10 noggins, both ends = 20 junctions.
// 42 junctions x 2 screws = 84.
ok('4m @400mm, 1 noggin row', run('stud-wall', {
  wallLength: 4000, studCentres: 400, nogginRows: 1, screwsPerJunction: 2, timberThickness: 47,
}).screws, 84);

// No noggins = plates only: 22 junctions x 2 = 44. (This was the old, wrong answer.)
ok('same wall, no noggins', run('stud-wall', {
  wallLength: 4000, studCentres: 400, nogginRows: 0, screwsPerJunction: 2, timberThickness: 47,
}).screws, 44);

// 2 rows: 22 + (10*2 noggins * 2 ends = 40) = 62 junctions x 2 = 124.
ok('same wall, 2 noggin rows', run('stud-wall', {
  wallLength: 4000, studCentres: 400, nogginRows: 2, screwsPerJunction: 2, timberThickness: 47,
}).screws, 124);

console.log('   (v1 shipped 44 for this wall - noggins were missing entirely)');

console.log('\n=== METAL TO METAL (must not invent point sizes) ===');
ok('no spec invented', run('metal-to-metal', { runLength: 6000, spacing: 500, rows: 1 }).spec, null);

console.log('\n=== WASTE + BOXES ===');
const w = run('decking', {
  boardLength: 3600, boardCount: 12, joistCentres: 400, boardThickness: 28,
}, { wastePct: 10, boxSize: 250 });
ok('240 +10%', w.withWaste, 264);
ok('boxes of 250', w.boxes, 2);

console.log('\n=== UNIT CONVERSION ===');
ok('12ft -> mm', Math.round(parseToMM('12', 'imperial', 'long')), 3658);
ok('1in -> mm', parseToMM('1', 'imperial', 'short'), 25.4);
ok('imperial screw fmt', formatScrewSize(4.5, 60, 'imperial'), '3/16" x 2-3/8"');
ok('metric screw fmt', formatScrewSize(4.5, 60, 'metric'), '4.5 x 60mm');

// Same physical deck, entered in feet, must give the same answer.
const impLen = parseToMM('11.811', 'imperial', 'long'); // ~3.6m
const impCentre = parseToMM('15.748', 'imperial', 'short'); // ~400mm
ok('imperial deck == metric deck', run('decking', {
  boardLength: impLen, boardCount: 12, joistCentres: impCentre, boardThickness: 28,
}).screws, 240);

console.log(`\n${fails === 0 ? 'ALL PASS' : fails + ' FAILURE(S)'}`);
process.exit(fails ? 1 : 0);
