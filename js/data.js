// Residence data for The Mareva (fictional development).

export const BRAND = {
  name: 'The Mareva',
  location: 'Biscayne Bay · Miami',
};

export const TYPES = {
  A: {
    name: 'Residence A', beds: 2, extra: '', baths: 2.5, sf: 2950, terrace: 420, base: 3.1,
    blurb: 'A bay-facing corner home with 10-foot floor-to-ceiling glass, a gallery-length living salon and a primary suite that opens to the water.',
  },
  B: {
    name: 'Residence B', beds: 2, extra: ' + Den', baths: 3, sf: 3180, terrace: 480, base: 3.6,
    blurb: 'An elevated layout with a flexible den, chef’s kitchen in Italian oak and an east-west orientation for sunrise over the bay and sunset over the city.',
  },
  C: {
    name: 'Residence C', beds: 2, extra: ' + Library', baths: 3, sf: 3320, terrace: 520, base: 4.4,
    blurb: 'High-floor residences above the skyline, with a private library, wraparound terraces and uninterrupted views to the Atlantic.',
  },
  PH: {
    name: 'Penthouse', beds: 3, extra: '', baths: 3.5, sf: 4800, terrace: 1250, base: 8.9,
    blurb: 'Crowning the tower beneath a 14-foot ceiling, the full-floor penthouses pair a sky terrace and summer kitchen with private elevator arrival.',
  },
};

export const FEATURES = [
  'Private elevator vestibule',
  '10′ floor-to-ceiling glass',
  'Italian oak kitchen by Molteni',
  'Calacatta marble primary bath',
  'Smart-home climate & lighting',
];

// Deterministic pseudo-random so availability is stable between visits.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function formatPrice(m) {
  return m >= 10 ? `$${m.toFixed(1)}M` : `$${m.toFixed(2)}M`;
}

// One residence per floor. Level index -> data.
export const LEVELS = [];
const PODIUM = 2;
const RES = 32;
const PH = 2;
const SKY = PODIUM + 16; // mid-tower sky lounge (not a residence)
const PH_START = PODIUM + RES + 1;
for (let i = 0; i < PODIUM + RES + 1 + PH; i++) {
  if (i < PODIUM) {
    LEVELS.push({ index: i, kind: 'podium', h: 5.6 });
    continue;
  }
  if (i === SKY) {
    LEVELS.push({ index: i, kind: 'sky', h: 7.0 });
    continue;
  }
  const floor = i + 1;
  const isPH = i >= PH_START;
  const typeKey = isPH ? 'PH' : floor <= 14 ? 'A' : floor <= 26 ? 'B' : 'C';
  const t = TYPES[typeKey];
  const r = hash(floor);
  const status = r < 0.6 ? 'available' : r < 0.84 ? 'reserved' : 'sold';
  const price = t.base * (1 + (floor - 3) * 0.011);
  LEVELS.push({
    index: i,
    kind: isPH ? 'ph' : 'res',
    h: isPH ? 4.4 : 3.4,
    floor,
    floorLabel: isPH ? `PH${i - PH_START + 1}` : String(floor),
    name: isPH ? `Penthouse ${i - PH_START === 0 ? 'I' : 'II'}` : t.name,
    typeKey,
    beds: t.beds,
    extra: t.extra,
    baths: t.baths,
    sf: t.sf,
    terrace: t.terrace,
    blurb: t.blurb,
    status,
    price: formatPrice(price),
  });
}

export const ROOMS = [
  { name: 'Primary Suite', dims: '19′4″ × 18′0″', pos: [-8.6, 2.2, -2.6] },
  { name: 'Dressing Room', dims: '11′6″ × 15′9″', pos: [-11.2, 2.2, 3.0] },
  { name: 'Primary Bath', dims: '18′0″ × 15′9″', pos: [-6.8, 2.2, 3.2] },
  { name: 'Living Salon', dims: '24′8″ × 21′2″', pos: [-1.2, 2.2, -2.4] },
  { name: 'Dining', dims: '14′2″ × 12′6″', pos: [3.0, 2.2, -2.6] },
  { name: 'Kitchen', dims: '16′0″ × 13′4″', pos: [8.2, 2.2, -2.8] },
  { name: 'Guest Suite', dims: '13′8″ × 20′6″', pos: [12.9, 2.2, -2.4] },
  { name: 'Foyer', dims: '12′10″ × 9′10″', pos: [-2.0, 2.2, 3.8] },
];
