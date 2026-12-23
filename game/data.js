// BALLAST GP — the harbour master's ledger. All advertised scale comes here.
export const TITLE = 'BALLAST GP: every item is weight - carry it for grip and banked speed, drop it to fly - 12 circuits x 2 tides = 24 layouts, 12 karts, 96 named corners, 6 surfaces, 5 weathers, 72 medals';

export const SURFACES = [
  { id: 'tarmac', name: 'Tarmac', grip: 1, accel: 1, color: '#526b70', edge: '#d4d8c1' },
  { id: 'cobble', name: 'Cobble', grip: .91, accel: .94, color: '#777e7b', edge: '#d9ccb0' },
  { id: 'stone', name: 'Wet stone', grip: .84, accel: .97, color: '#617f88', edge: '#c9d9d0' },
  { id: 'sand', name: 'Sand-over', grip: .79, accel: .86, color: '#b5a17a', edge: '#ead8af' },
  { id: 'steel', name: 'Steel plate', grip: .87, accel: 1.06, color: '#718990', edge: '#dfb65e' },
  { id: 'timber', name: 'Timber pier', grip: .95, accel: .92, color: '#987c60', edge: '#e7c991' }
];

export const WEATHERS = [
  { name: 'Clear', grip: 1, visibility: 1, wind: 0, sky: ['#8fc7cc', '#e9e7bf'], sea: '#207b82' },
  { name: 'Harbour mist', grip: .96, visibility: .70, wind: .1, sky: ['#9ebdbf', '#dce0cf'], sea: '#538b8c' },
  { name: 'Rain', grip: .88, visibility: .82, wind: .2, sky: ['#6c8c9d', '#b8cdd0'], sea: '#326c7c' },
  { name: 'Crosswind', grip: .98, visibility: 1, wind: .9, sky: ['#7cb9c9', '#f0dfac'], sea: '#176c7c' },
  { name: 'Dusk glare', grip: .97, visibility: .9, wind: .15, sky: ['#9a8ba9', '#f6c88c'], sea: '#416f80' }
];

export const ITEMS = [
  { id: 'anchor', name: 'Anchor', kg: 42, grip: .16, penalty: .11, cap: 30, effect: 'heavy obstacle', color: '#324e5a', glyph: '⚓' },
  { id: 'ball', name: 'Cannonball', kg: 32, grip: .13, penalty: .09, cap: 27, effect: 'rolls forward', color: '#263b46', glyph: '●' },
  { id: 'chain', name: 'Chain coil', kg: 26, grip: .11, penalty: .08, cap: 24, effect: 'tow-line drag', color: '#8b9ba0', glyph: '∞' },
  { id: 'oil', name: 'Oil drum', kg: 22, grip: .09, penalty: .07, cap: 22, effect: 'slick patch', color: '#be5c3d', glyph: '▤' },
  { id: 'shot', name: 'Shot sack', kg: 18, grip: .08, penalty: .06, cap: 21, effect: 'grip dust', color: '#cab47e', glyph: '◆' },
  { id: 'buoy', name: 'Buoy', kg: 12, grip: .06, penalty: .04, cap: 18, effect: 'bounce pad', color: '#ed7850', glyph: '◈' },
  { id: 'anvil', name: 'Anvil', kg: 56, grip: .22, penalty: .16, cap: 36, effect: 'dead stop', color: '#46616c', glyph: '▰' },
  { id: 'keg', name: 'Powder keg', kg: 24, grip: .10, penalty: .08, cap: 25, effect: 'nearby blast', color: '#a87945', glyph: '✹' }
];

export const KARTS = [
  { name: 'Mara Vane', call: 'KEELHAUL', color: '#ed6848', speed: 1, grip: 1.02, weight: 86, personality: 'patient', scarf: '#ffe4a0' },
  { name: 'Pip Brass', call: 'BRASS FOX', color: '#e2b84a', speed: 1.03, grip: .97, weight: 72, personality: 'bold', scarf: '#295e68' },
  { name: 'Ivo Salt', call: 'SALT RUNNER', color: '#5fbdc2', speed: .99, grip: 1.05, weight: 91, personality: 'keeper', scarf: '#fff1ce' },
  { name: 'Nell Quay', call: 'QUAYSIDE', color: '#e9e1bd', speed: 1.01, grip: 1, weight: 80, personality: 'patient', scarf: '#d75343' },
  { name: 'Otto Reef', call: 'REEF RAT', color: '#83a574', speed: .98, grip: 1.08, weight: 98, personality: 'keeper', scarf: '#f7c95d' },
  { name: 'Kit Flint', call: 'FLINTLOCK', color: '#bb7988', speed: 1.04, grip: .95, weight: 74, personality: 'bold', scarf: '#e4e9d1' },
  { name: 'Ada Storm', call: 'STORM PETREL', color: '#789dc3', speed: 1.02, grip: 1.01, weight: 82, personality: 'hunter', scarf: '#f1bc58' },
  { name: 'Bo Rope', call: 'ROPE TRICK', color: '#d48e4a', speed: 1, grip: 1.04, weight: 89, personality: 'hunter', scarf: '#e9e4c7' },
  { name: 'Lux Bell', call: 'BELL BUOY', color: '#acb9b0', speed: 1.02, grip: 1, weight: 79, personality: 'bold', scarf: '#e95b45' },
  { name: 'Ren Wake', call: 'WAKE MAKER', color: '#bca3c6', speed: .99, grip: 1.03, weight: 87, personality: 'patient', scarf: '#f4d17a' },
  { name: 'Sal Dock', call: 'DOCKHAND', color: '#c3ac79', speed: 1.01, grip: 1.01, weight: 85, personality: 'keeper', scarf: '#398a96' },
  { name: 'Fenn Gull', call: 'GULL WING', color: '#69aaa0', speed: 1.03, grip: .98, weight: 76, personality: 'hunter', scarf: '#faf0cf' }
];

// Eight named turns per chart, not generated placeholder names.
const CORNER_NAMES = [
  ['Bellmouth', 'Crane Hook', 'Saltcut', 'Gullwing', 'Lantern Bend', 'Old Customs', 'Ropewalk', 'Home Tide'],
  ['Fishgate', 'Silver Scale', 'Net Knot', 'Cold Store', 'Trawler Turn', 'Market Hook', 'Icehouse', 'Auction Bend'],
  ['Copper Entry', 'Furnace', 'Rivet', 'Hammerhead', 'Foundry Fall', 'Steel Kiss', 'Spark Gap', 'Iron Home'],
  ['Dune Gate', 'Glass Beach', 'Sandbar', 'Kite Hook', 'Shell Spiral', 'Driftwood', 'Low Water', 'Gold Return'],
  ['Abbey Arch', 'Chapel Cut', 'Monkfish', 'Bell Tower', 'Grave Reach', 'Pilgrim', 'Cloister', 'Vesper'],
  ['North Hook', 'White Flash', 'Beacon', 'Fog Horn', 'Lens Bend', 'Keeper Cut', 'Wick', 'Safe Haven'],
  ['Slipway', 'Dry Dock', 'Hull Turn', 'Propeller', 'Bilge Bend', 'Paint Shed', 'Keel Cut', 'Launch'],
  ['Red Lock', 'Sluice', 'Gatehouse', 'Canal Cut', 'Barge Bend', 'Towpath', 'Weir', 'Lockkeeper'],
  ['West Steps', 'Tea Clipper', 'Spice Turn', 'Silk Road', 'Customs', 'Crate Maze', 'Tea Chest', 'East Steps'],
  ['Storm Gate', 'Broken Mast', 'Reef Hook', 'Salvage', 'Wreck Reach', 'Black Flag', 'Stern Cut', 'Rescue'],
  ['Timber Mouth', 'Sawtooth', 'Log Roll', 'Sawdust', 'Pine Cut', 'Cedar Bend', 'Oak Hook', 'Mill Race'],
  ['Admiral', 'Brass Rail', 'Parade', 'Crown Hook', 'Fort Wall', 'Signal Cut', 'Victory', 'Grand Return']
];

// Pars and every non-geometric ledger value are unchanged.
const CIRCUIT_SPECS = [
  ['Gullwing Quay', 0, 'Lighthouse', 216, 0],
  ['Fishmarket Mile', 1, 'Auction hall', 180, 1],
  ['Copperworks', 4, 'Foundry crane', 182, 2],
  ['Sandbar Sprint', 3, 'Beach huts', 185, 3],
  ['Abbey Anchorage', 2, 'Abbey tower', 177, 4],
  ['Northlight Run', 0, 'Twin beacons', 180, 5],
  ['Drydock Dash', 4, 'Shipyard', 174, 6],
  ['Lockkeeper Loop', 2, 'Sluice gates', 182, 7],
  ['Clipper Exchange', 1, 'Customs house', 180, 8],
  ['Wreckers Reach', 3, 'Broken frigate', 181, 9],
  ['Sawmill Sound', 5, 'Timber mill', 184, 10],
  ['Admiralty Circuit', 5, 'Signal fort', 194, 11]
];

// Twelve deliberately different chart silhouettes, each still twelve controls.
const CHARTS = [
  // Working quay, hooked western hairpin and broad Gullwing double apex.
  [[0,300],[155,290],[270,190],[275,40],[210,-90],[270,-230],[120,-310],[-60,-270],[-240,-290],[-300,-90],[-220,100],[-170,270]],
  // Narrow hairpin: long parallel market aisles, a hooked return.
  [[-250,240],[20,240],[260,220],[290,150],[240,80],[20,80],[-130,60],[-140,-90],[40,-110],[220,-150],[160,-250],[-250,-230]],
  // Angular foundry dogleg, with a deep inside elbow.
  [[-280,230],[0,230],[260,220],[280,80],[80,40],[80,-180],[-30,-260],[-180,-240],[-190,-60],[-300,-40],[-320,60],[-300,150]],
  // Long harbour straight and a very tight northern turnaround.
  [[-95,330],[95,330],[105,200],[100,40],[85,-160],[70,-310],[0,-350],[-70,-310],[-85,-160],[-100,40],[-105,200],[-100,280]],
  // Kidney: the abbey gardens carve a deep bay into the east side.
  [[-80,290],[130,260],[260,140],[180,40],[30,0],[110,-100],[170,-240],[-30,-290],[-240,-180],[-280,0],[-240,170],[-170,250]],
  // A triangular beacon run, three broad vertices and long exposed sides.
  [[0,320],[90,170],[190,0],[290,-190],[240,-260],[90,-260],[-90,-260],[-240,-260],[-290,-190],[-190,0],[-90,170],[-40,280]],
  // Twin-lobed drydock, pinched but not crossing at the central slipway.
  [[-35,20],[-230,150],[-280,290],[-110,330],[60,220],[35,30],[220,-80],[280,-250],[110,-320],[-60,-230],[-60,-90],[-90,-20]],
  // Rectangular canal with a square bite out of the towpath.
  [[-290,250],[0,250],[290,250],[290,30],[290,-230],[70,-230],[70,-40],[-70,-40],[-70,-230],[-290,-230],[-290,-40],[-290,120]],
  // Sweeping S around two customs basins.
  [[-200,300],[80,300],[250,200],[150,70],[-100,-30],[-190,-150],[-80,-270],[200,-280],[280,-160],[100,-60],[0,90],[-260,160]],
  // Crescent along the wreck reef; clearly open inner coastline.
  [[-230,260],[20,320],[240,210],[300,0],[220,-220],[0,-310],[-230,-230],[-100,-160],[80,-140],[140,0],[50,130],[-110,160]],
  // Sawtooth timber landings, with a long straight home bank.
  [[-300,220],[-80,300],[60,150],[220,250],[310,100],[140,-30],[260,-170],[100,-300],[-80,-160],[-240,-260],[-300,-100],[-300,70]],
  // Fort perimeter: chamfered diamond with a narrow parade spur.
  [[0,330],[110,150],[300,60],[310,-80],[130,-150],[70,-300],[-70,-300],[-130,-150],[-310,-80],[-300,60],[-110,150],[-70,290]]
];

export const TIDES = [
  { name: 'Low tide', floodOffset: 0, reverseRows: false },
  { name: 'High tide', floodOffset: 2, reverseRows: true }
];

export const CIRCUITS = CIRCUIT_SPECS.map((spec, i) => {
  const [name, surface, landmark, par, seed] = spec;
  return {
    id: i,
    name,
    surface,
    landmark,
    par,
    seed,
    controls: CHARTS[i],
    corners: CORNER_NAMES[i],
    tideSchedule: [3, 5, 2, 6, 4, 1, 7, 0],
    width: 24 + i % 3,
    itemRows: [.035, .19, .34, .51, .68, .84]
  };
});

export const MEDALS = CIRCUITS.flatMap(circuit => TIDES.flatMap((tide, ti) => [
  { circuit: circuit.id, tide: ti, rank: 'gold', seconds: circuit.par + ti * 7 },
  { circuit: circuit.id, tide: ti, rank: 'silver', seconds: (circuit.par + ti * 7) * 1.14 },
  { circuit: circuit.id, tide: ti, rank: 'bronze', seconds: (circuit.par + ti * 7) * 1.32 }
]));

export const FEATS = [
  { id: 'carry20', name: 'Steady as she goes', detail: 'Carry for 20 seconds', target: 20, metric: 'longestCarry' },
  { id: 'carry30', name: 'Heavy weather', detail: 'Carry for 30 seconds', target: 30, metric: 'longestCarry' },
  { id: 'drop1', name: 'Let go', detail: 'Drop your first ballast', target: 1, metric: 'drops' },
  { id: 'drop8', name: 'Harbour litter', detail: 'Drop eight weights', target: 8, metric: 'drops' },
  { id: 'drop24', name: 'Light work', detail: 'Drop 24 weights', target: 24, metric: 'drops' },
  { id: 'bank18', name: 'Compound interest', detail: 'Release 18 km/h', target: 18, metric: 'bestBank' },
  { id: 'bank30', name: 'Full vault', detail: 'Release 30 km/h', target: 30, metric: 'bestBank' },
  { id: 'pick1', name: 'Cargo aboard', detail: 'Pick up ballast', target: 1, metric: 'pickups' },
  { id: 'pick12', name: 'Dockworker', detail: 'Pick up 12 weights', target: 12, metric: 'pickups' },
  { id: 'pick48', name: 'Harbour master', detail: 'Pick up 48 weights', target: 48, metric: 'pickups' },
  { id: 'drift1', name: 'Sideways sailor', detail: 'Earn a drift boost', target: 1, metric: 'driftBoosts' },
  { id: 'drift10', name: 'Broadside', detail: 'Earn ten drift boosts', target: 10, metric: 'driftBoosts' },
  { id: 'lap1', name: 'Round the buoy', detail: 'Complete a lap', target: 1, metric: 'laps' },
  { id: 'lap12', name: 'Watchkeeper', detail: 'Complete 12 laps', target: 12, metric: 'laps' },
  { id: 'lap36', name: 'Long watch', detail: 'Complete 36 laps', target: 36, metric: 'laps' },
  { id: 'win1', name: 'First pennant', detail: 'Win a race', target: 1, metric: 'wins' },
  { id: 'win6', name: 'Commodore', detail: 'Win six races', target: 6, metric: 'wins' },
  { id: 'race1', name: 'Landfall', detail: 'Finish a race', target: 1, metric: 'races' },
  { id: 'race12', name: 'Grand tour', detail: 'Finish twelve races', target: 12, metric: 'races' },
  { id: 'wet10', name: 'Sea legs', detail: 'Drive wet for ten seconds', target: 10, metric: 'wetSeconds' },
  { id: 'wet60', name: 'Amphibious', detail: 'Drive wet for a minute', target: 60, metric: 'wetSeconds' },
  { id: 'fast100', name: 'Flying fish', detail: 'Reach 100 km/h', target: 100, metric: 'topSpeed' },
  { id: 'dust1', name: 'Good neighbour', detail: 'Use shot dust', target: 1, metric: 'dusts' },
  { id: 'anchor4', name: 'Hold fast', detail: 'Hold ballast through four corners', target: 4, metric: 'heldCorners' }
];

export const SCALE = Object.freeze({
  circuits: CIRCUITS.length,
  tides: TIDES.length,
  layouts: CIRCUITS.length * TIDES.length,
  karts: KARTS.length,
  corners: CIRCUITS.reduce((n, c) => n + c.corners.length, 0),
  surfaces: SURFACES.length,
  weathers: WEATHERS.length,
  medals: MEDALS.length,
  feats: FEATS.length
});

export const SCALE_TEXT = `${SCALE.circuits} CIRCUITS × ${SCALE.tides} TIDES = ${SCALE.layouts} LAYOUTS · ${SCALE.karts} KARTS · ${SCALE.corners} NAMED CORNERS · ${SCALE.surfaces} SURFACES · ${SCALE.weathers} WEATHERS · ${SCALE.medals} MEDALS`;

export function medalFor(circuit, tide, time) {
  return MEDALS.find(m => m.circuit === circuit && m.tide === tide && time <= m.seconds)?.rank || null;
}

export function randomSource(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
