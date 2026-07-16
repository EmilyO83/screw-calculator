// The whole product is this table.
// Add a job = add an entry. The engine in calc.js never changes.
//
// Every job returns: how many screws. That is the question being asked.
// `spec` is a BONUS, present only where there is a real convention to quote.
// Where there isn't one, spec is null and the user goes and picks their own.
// The app never selects an anchor or a structural fastener for the user.
//
// All lengths in this file are millimetres.

// Screw length rule that scales sanely at both ends.
// A pure ratio explodes on thick timber (2.5 x 100mm = a 250mm screw).
// A pure constant under-drives fat screws. Eurocode 5 scales embedment with
// diameter, so: go through the material, then bite by the greater of 25mm or 6x dia.
export function lengthRule(materialThicknessMM, diaMM) {
  return materialThicknessMM + Math.max(25, 6 * diaMM);
}

export const JOB_TYPES = [
  {
    id: 'decking',
    name: 'Decking',
    icon: '🪵',
    blurb: 'Deck boards down onto joists.',
    inputs: [
      { key: 'boardLength', label: 'Board length', scale: 'long', default: 3.6 },
      { key: 'boardCount', label: 'Number of boards', scale: 'count', default: 12 },
      { key: 'joistCentres', label: 'Joist centres', scale: 'short', default: 400 },
      { key: 'boardThickness', label: 'Board thickness', scale: 'short', default: 28 },
    ],
    calc({ boardLength, boardCount, joistCentres, boardThickness }) {
      // Joists crossed by a board = spans along its length, plus one for the far end.
      const joists = Math.floor(boardLength / joistCentres) + 1;
      const perBoard = joists * 2; // 2 fixings per board per joist crossing
      const dia = 4.5;
      return {
        screws: perBoard * boardCount,
        spec: { dia, len: lengthRule(boardThickness, dia), note: 'Decking screw, A2 stainless outdoors' },
        workings: [
          `${joists} joists crossed per board`,
          `2 screws per board per joist = ${perBoard} per board`,
          `${perBoard} x ${boardCount} boards`,
        ],
        // Solid, unconditional convention (Timber Decking & Cladding Association).
        why: '2 fixings per board at every joist crossing is standard decking practice. It stops the board cupping and twisting.',
      };
    },
  },

  {
    id: 'plasterboard',
    name: 'Plasterboard',
    icon: '🧱',
    blurb: 'Boards onto timber or metal studs.',
    inputs: [
      { key: 'area', label: 'Wall/ceiling area', scale: 'area', default: 12 },
      { key: 'spacing', label: 'Screw spacing', scale: 'short', default: 300 },
      { key: 'studCentres', label: 'Stud/joist centres', scale: 'short', default: 400 },
      { key: 'boardThickness', label: 'Board thickness', scale: 'short', default: 12.5 },
    ],
    calc({ area, spacing, studCentres, boardThickness }) {
      // Screws land on studs only: rows of studs across the area, screws down each row.
      const areaMM2 = area * 1e6; // m2 in, mm2 internally
      const sideMM = Math.sqrt(areaMM2);
      const studRuns = Math.max(1, Math.round(sideMM / studCentres) + 1);
      const perRun = Math.max(1, Math.floor(sideMM / spacing) + 1);
      const dia = 3.5;
      return {
        screws: studRuns * perRun,
        spec: { dia, len: lengthRule(boardThickness, dia), note: 'Drywall screw, bugle head' },
        workings: [
          `~${studRuns} stud lines across the area`,
          `~${perRun} screws down each line at ${spacing}mm`,
        ],
        why: 'UK practice is 300mm spacing on walls (200mm at external angles) and 230/150mm on ceilings. 300mm is a maximum, not a target - plenty of people work tighter.',
        warn: 'Spacing differs for ceilings and for fire-rated systems. Check the board maker\'s sheet if it matters.',
      };
    },
  },

  {
    id: 'sheet-to-timber',
    name: 'Sheet to timber',
    icon: '▦',
    blurb: 'Ply, OSB or chipboard onto joists or studs.',
    inputs: [
      { key: 'sheetCount', label: 'Number of sheets', scale: 'count', default: 6 },
      { key: 'sheetLength', label: 'Sheet length', scale: 'long', default: 2.4 },
      { key: 'sheetWidth', label: 'Sheet width', scale: 'long', default: 1.2 },
      { key: 'perimeterSpacing', label: 'Edge spacing', scale: 'short', default: 150 },
      { key: 'fieldSpacing', label: 'Middle spacing', scale: 'short', default: 300 },
      { key: 'sheetThickness', label: 'Sheet thickness', scale: 'short', default: 18 },
    ],
    calc({ sheetCount, sheetLength, sheetWidth, perimeterSpacing, fieldSpacing, sheetThickness }) {
      const perimeter = 2 * (sheetLength + sheetWidth);
      const edgeScrews = Math.ceil(perimeter / perimeterSpacing);
      // Interior lines of support, excluding the two edges already counted.
      const fieldRuns = Math.max(0, Math.round(sheetWidth / fieldSpacing) - 1);
      const perFieldRun = Math.max(0, Math.floor(sheetLength / fieldSpacing));
      const perSheet = edgeScrews + fieldRuns * perFieldRun;
      const dia = 4.0;
      return {
        screws: perSheet * sheetCount,
        spec: { dia, len: lengthRule(sheetThickness, dia), note: 'Countersunk wood screw' },
        workings: [
          `${edgeScrews} around the edge of each sheet`,
          `${fieldRuns * perFieldRun} through the middle of each sheet`,
          `${perSheet} per sheet x ${sheetCount} sheets`,
        ],
        why: 'Closer round the edges than through the middle. 150/300mm is the common pairing, but chipboard flooring is often 300/300.',
        warn: 'If this is racking or structural sheathing, the spacing comes off the engineer\'s drawing, not off a calculator.',
      };
    },
  },

  {
    id: 'masonry',
    name: 'Into masonry',
    icon: '🧱',
    blurb: 'Battens or frames onto brick, block or concrete.',
    inputs: [
      { key: 'runLength', label: 'Total length of batten', scale: 'long', default: 10 },
      { key: 'spacing', label: 'Fixing spacing', scale: 'short', default: 400 },
      { key: 'rows', label: 'Number of runs', scale: 'count', default: 1 },
    ],
    calc({ runLength, spacing, rows }) {
      const perRun = Math.floor(runLength / spacing) + 1;
      return {
        screws: perRun * rows,
        // Deliberately no spec. Anchor selection depends on the substrate and the
        // load, and picking one for you would be doing a job this app isn't doing.
        spec: null,
        workings: [`${perRun} fixings per run at ${spacing}mm`, `x ${rows} run(s)`],
        why: 'Straight division: a fixing every so often along the run, plus one to finish the end.',
        warn: 'Pick your own fixing to suit the wall. Concrete screws take no plug; plug-and-screw takes one each; frame fixings come as one unit. Count accordingly.',
        plugPrompt: true,
      };
    },
  },

  {
    id: 'roofing',
    name: 'Roofing sheets',
    icon: '🏠',
    blurb: 'Profiled sheets onto purlins.',
    inputs: [
      { key: 'sheetCount', label: 'Number of sheets', scale: 'count', default: 8 },
      { key: 'sheetLength', label: 'Sheet length', scale: 'long', default: 3 },
      { key: 'purlinSpacing', label: 'Purlin spacing', scale: 'short', default: 1200 },
      { key: 'fixingsPerPurlin', label: 'Fixings per sheet per purlin', scale: 'count', default: 3 },
    ],
    calc({ sheetCount, sheetLength, purlinSpacing, fixingsPerPurlin }) {
      const purlins = Math.floor(sheetLength / purlinSpacing) + 1;
      const perSheet = purlins * fixingsPerPurlin;
      return {
        screws: perSheet * sheetCount,
        spec: { dia: 5.5, len: null, note: 'Self-drilling roofing screw with bonded washer' },
        workings: [
          `${purlins} purlins per sheet`,
          `${fixingsPerPurlin} fixings per purlin = ${perSheet} per sheet`,
          `x ${sheetCount} sheets`,
        ],
        why: 'Box profile fixes in the valley; corrugated fixes on the crown (a flat washer will not seal a curved trough). Fibre cement is 2 per sheet per purlin.',
        warn: 'Eaves, verges and corners need MORE fixings than the middle of the roof. This count is the field rate - add extra at the edges.',
      };
    },
  },

  {
    id: 'stud-wall',
    name: 'Stud wall',
    icon: '🔨',
    blurb: 'Studs, plates and noggins.',
    inputs: [
      { key: 'wallLength', label: 'Wall length', scale: 'long', default: 4 },
      { key: 'studCentres', label: 'Stud centres', scale: 'short', default: 400 },
      { key: 'nogginRows', label: 'Rows of noggins', scale: 'count', default: 1 },
      { key: 'screwsPerJunction', label: 'Screws per junction', scale: 'count', default: 2 },
      { key: 'timberThickness', label: 'Timber thickness', scale: 'short', default: 47 },
    ],
    calc({ wallLength, studCentres, nogginRows, screwsPerJunction, timberThickness }) {
      const studs = Math.floor(wallLength / studCentres) + 1;
      const plateJunctions = studs * 2; // top plate and bottom plate

      // Noggins sit in the gaps BETWEEN studs, so one fewer than the stud count
      // per row, and each one is fixed at both ends.
      const bays = Math.max(0, studs - 1);
      const noggins = bays * Math.max(0, nogginRows);
      const nogginJunctions = noggins * 2;

      const junctions = plateJunctions + nogginJunctions;
      const dia = 5.0;
      return {
        screws: junctions * screwsPerJunction,
        spec: { dia, len: lengthRule(timberThickness, dia), note: 'Structural timber screw' },
        workings: [
          `${studs} studs at ${studCentres}mm`,
          `${plateJunctions} plate junctions (top + bottom)`,
          ...(noggins > 0
            ? [`${noggins} noggins across ${bays} bays x ${nogginRows} row(s), fixed both ends = ${nogginJunctions}`]
            : ['no noggins']),
          `${junctions} junctions x ${screwsPerJunction} screws each`,
        ],
        why: 'Studs fixed top and bottom, plus the noggins between them. Noggins go in the gaps, so there is one fewer per row than there are studs, and each gets fixed at both ends.',
        warn: 'If this wall is structural, the fixing schedule comes from the engineer. This is a count, not a spec.',
      };
    },
  },

  {
    id: 'metal-to-metal',
    name: 'Metal to metal',
    icon: '⚙️',
    blurb: 'Self-drilling screws, sheet or section.',
    inputs: [
      { key: 'runLength', label: 'Total length of run', scale: 'long', default: 6 },
      { key: 'spacing', label: 'Screw spacing', scale: 'short', default: 500 },
      { key: 'rows', label: 'Number of runs', scale: 'count', default: 1 },
    ],
    calc({ runLength, spacing, rows }) {
      const perRun = Math.floor(runLength / spacing) + 1;
      return {
        screws: perRun * rows,
        // Self-driller point sizing is a US gauge system with no trustworthy
        // metric mapping. Not inventing one.
        spec: null,
        workings: [`${perRun} screws per run at ${spacing}mm`, `x ${rows} run(s)`],
        why: 'Straight division along the run.',
        warn: 'Match the drill point to your total metal thickness - check the box. Above roughly 12mm you want self-tappers into a pre-drilled hole.',
      };
    },
  },
];

// Box sizes vary by supplier and scale inversely with screw size, so this is a
// starting point the user can change, not a fact.
export const BOX_SIZES = [25, 50, 100, 200, 250, 500, 1000];

export const DEFAULT_WASTE_PCT = 10;
