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

console.log('\n=== STUD WALL (whole wall: frame + boards) ===');
const WALL = {
  wallLength: 4000, wallHeight: 2400, studCentres: 400, screwsPerJunction: 2,
  timberThickness: 47, boardSides: 2, boardSpacing: 300, boardThickness: 12.5,
};
const w2 = run('stud-wall', WALL);

// FRAME: 11 studs, plates 22 junctions. Height 2400 -> round(2400/1200)-1 = 1 noggin row.
// 10 bays x 1 row = 10 noggins, both ends = 20 junctions. 42 x 2 screws = 84.
ok('frame part', w2.parts[0].screws, 84);
ok('frame label', w2.parts[0].label, 'Frame');

// BOARDS: 11 stud lines x floor(2400/300)+1 = 9 down each = 99.
// Plus 1 noggin row: floor(400/300) = 1 screw per bay x 10 bays x 1 row = 10.
// 109 per side, x2 sides = 218.
ok('board part (2 sides)', w2.parts[1].screws, 218);
ok('board label', w2.parts[1].label, 'Boards (both sides)');

ok('total = frame + boards', w2.screws, 84 + 218);
ok('two separate specs', w2.parts.length, 2);
console.log('   frame screw:', specLine(w2.parts[0].spec, 'metric'));
console.log('   board screw:', specLine(w2.parts[1].spec, 'metric'));

// One side only.
const oneSide = run('stud-wall', { ...WALL, boardSides: 1 });
ok('one side boarded', oneSide.parts[1].screws, 109);
ok('one-side label', oneSide.parts[1].label, 'Boards (one side)');

// Mike's catch: MORE NOGGINS MUST MEAN MORE BOARD SCREWS.
// The board follows the frame, so a taller wall with 2 noggin rows must move
// BOTH numbers, not just the frame. This is the test that was missing.
const tall = run('stud-wall', { ...WALL, wallHeight: 3000 });
const short = run('stud-wall', WALL);
ok('taller wall: frame goes up', tall.parts[0].screws > short.parts[0].screws, true);
ok('taller wall: boards go up too', tall.parts[1].screws > short.parts[1].screws, true);

// 3m: 11 lines x floor(3000/300)+1 = 11 each = 121. Noggins: 2 rows x 10 bays x 1 = 20.
// 141 per side x 2 = 282.
ok('3m wall board count', tall.parts[1].screws, 282);

// Tighter board spacing must also pick up more screws along the noggins.
// @150mm: floor(400/150) = 2 per bay x 10 bays x 1 row = 20 (vs 10 @300mm).
const tight = run('stud-wall', { ...WALL, boardSpacing: 150 });
ok('tighter spacing: more noggin screws', tight.parts[1].screws > w2.parts[1].screws, true);

// Frame only: no board part at all.
const frameOnly = run('stud-wall', { ...WALL, boardSides: 0 });
ok('frame only = 1 part', frameOnly.parts.length, 1);
ok('frame only total', frameOnly.screws, 84);

// Taller wall -> more noggin rows off the height, not a guess.
// 3000 -> round(3000/1200)-1 = 2 rows. 22 + (10*2*2=40) = 62 junctions x 2 = 124.
ok('3m wall -> 2 noggin rows', run('stud-wall', { ...WALL, wallHeight: 3000 }).parts[0].screws, 124);

// Each part boxed separately at its own size.
const boxed = run('stud-wall', WALL, { wastePct: 10, boxSize: 0 });
ok('frame +10%', boxed.parts[0].withWaste, 93); // ceil(84*1.1)
ok('boards +10%', boxed.parts[1].withWaste, 240); // ceil(218*1.1)
ok('total is sum of parts', boxed.withWaste, 93 + 240);

console.log('   (v1 said 44 for this wall: no noggins, no boards. Real answer is 302.)');

console.log('\n=== OTHER JOBS UNAFFECTED BY parts[] ===');
ok('decking still single-part', run('decking', {
  boardLength: 3600, boardCount: 12, joistCentres: 400, boardThickness: 28,
}).parts.length, 0);
ok('decking still 240', run('decking', {
  boardLength: 3600, boardCount: 12, joistCentres: 400, boardThickness: 28,
}).screws, 240);
ok('masonry still no spec', run('masonry', { runLength: 10000, spacing: 400, rows: 1 }).spec, null);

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
