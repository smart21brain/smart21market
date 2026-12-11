// Generates (1) original SVG product art in web/public/samples and (2) migrations/seed/seed.sql
// Run: node scripts/generate-seed.mjs
// Everything seeded here is SAMPLE data (products.is_sample = 1, fictional brands).
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const samplesDir = path.join(root, 'web/public/samples');
const seedDir = path.join(root, 'migrations/seed');
mkdirSync(samplesDir, { recursive: true });
mkdirSync(seedDir, { recursive: true });

// ---------------------------------------------------------------- password hashing (must match worker/src/lib/crypto.ts)
const ITER = 100000;
function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pw, salt, ITER, 32, 'sha256');
  return `pbkdf2$${ITER}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------------------------------------------------------------- SVG product art (original, stylised)
const T = '#2dd4bf';
function frame(inner, tint, variant) {
  const bgs = [
    `<radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="${tint}" stop-opacity=".35"/><stop offset="1" stop-color="#07090a"/></radialGradient>`,
    `<radialGradient id="bg" cx="30%" cy="30%" r="90%"><stop offset="0" stop-color="${tint}" stop-opacity=".5"/><stop offset="1" stop-color="#0b0f10"/></radialGradient>`,
    `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b0f10"/><stop offset="1" stop-color="${tint}" stop-opacity=".45"/></linearGradient>`,
  ];
  const scale = [1, 1.12, 1.35][variant];
  const rot = [0, -6, 4][variant];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs>${bgs[variant]}
<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4547"/><stop offset=".5" stop-color="#151b1c"/><stop offset="1" stop-color="#050707"/></linearGradient>
<linearGradient id="tealg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#34d399"/></linearGradient>
<linearGradient id="shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="600" height="600" fill="url(#bg)"/>
<ellipse cx="300" cy="520" rx="170" ry="16" fill="#000" opacity=".55"/>
<g transform="translate(300 300) rotate(${rot}) scale(${scale}) translate(-300 -300)">${inner}</g>
</svg>`;
}

const art = {
  watch: (c) => `
<rect x="255" y="40" width="90" height="140" rx="22" fill="url(#metal)"/><rect x="255" y="420" width="90" height="140" rx="22" fill="url(#metal)"/>
<circle cx="300" cy="300" r="128" fill="url(#metal)" stroke="${c}" stroke-width="4"/>
<circle cx="300" cy="300" r="106" fill="#050707" stroke="#222" stroke-width="3"/>
${Array.from({ length: 12 }, (_, i) => { const a = (i * 30 * Math.PI) / 180; return `<line x1="${300 + 92 * Math.sin(a)}" y1="${300 - 92 * Math.cos(a)}" x2="${300 + 102 * Math.sin(a)}" y2="${300 - 102 * Math.cos(a)}" stroke="${i % 3 === 0 ? c : '#8a9a9b'}" stroke-width="${i % 3 === 0 ? 5 : 2}"/>`; }).join('')}
<circle cx="300" cy="300" r="44" fill="none" stroke="#1d2829" stroke-width="3"/>
<line x1="300" y1="300" x2="300" y2="226" stroke="#e8f5f3" stroke-width="5" stroke-linecap="round"/>
<line x1="300" y1="300" x2="352" y2="326" stroke="#e8f5f3" stroke-width="4" stroke-linecap="round"/>
<line x1="300" y1="300" x2="268" y2="262" stroke="${c}" stroke-width="2" filter="url(#glow)"/>
<circle cx="300" cy="300" r="7" fill="${c}"/><rect x="428" y="288" width="22" height="24" rx="6" fill="url(#metal)"/>
<path d="M200 230 Q300 160 400 230" fill="none" stroke="url(#shine)" stroke-width="18"/>`,
  bag: (c) => `
<path d="M215 230 Q215 120 300 120 Q385 120 385 230" fill="none" stroke="#2a3436" stroke-width="16" stroke-linecap="round"/>
<path d="M150 230 H450 L478 500 Q480 520 460 520 H140 Q120 520 122 500 Z" fill="url(#metal)"/>
<path d="M150 230 H450 L458 300 H142 Z" fill="#fff" opacity=".05"/>
<rect x="270" y="250" width="60" height="40" rx="8" fill="none" stroke="${c}" stroke-width="3"/>
<path d="M170 400 H430" stroke="#2a3436" stroke-width="3"/><path d="M200 230 L215 520" stroke="url(#shine)" stroke-width="30" opacity=".6"/>`,
  sneaker: (c) => `
<path d="M70 400 Q70 330 120 320 L200 300 Q230 230 300 250 L350 300 Q440 310 500 360 Q540 390 530 430 H80 Q70 430 70 400 Z" fill="url(#metal)"/>
<path d="M70 430 H530 Q540 470 500 478 H100 Q60 470 70 430 Z" fill="#e8eeee" opacity=".92"/>
<path d="M70 440 H530" stroke="${c}" stroke-width="5" filter="url(#glow)"/>
<path d="M230 290 L350 310 M215 320 L340 340 M205 350 L330 368" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".85"/>
<path d="M120 340 Q200 320 260 335" stroke="url(#shine)" stroke-width="16" fill="none"/>`,
  phone: (c) => `
<rect x="195" y="60" width="210" height="440" rx="38" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="207" y="72" width="186" height="416" rx="30" fill="#050707"/>
<rect x="207" y="72" width="186" height="416" rx="30" fill="url(#tealg)" opacity=".2"/>
<rect x="268" y="82" width="64" height="16" rx="8" fill="#000"/>
<circle cx="300" cy="270" r="48" fill="none" stroke="${c}" stroke-width="4" filter="url(#glow)"/>
<path d="M276 270 l16 16 l32 -34" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>
<rect x="225" y="380" width="150" height="10" rx="5" fill="#223032"/><rect x="225" y="405" width="100" height="10" rx="5" fill="#223032"/>
<rect x="262" y="470" width="76" height="5" rx="2.5" fill="#6b7c7d"/>`,
  laptop: (c) => `
<path d="M120 130 H480 Q494 130 494 144 V370 H106 V144 Q106 130 120 130 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="124" y="146" width="352" height="208" rx="6" fill="#050707"/><rect x="124" y="146" width="352" height="208" rx="6" fill="url(#tealg)" opacity=".18"/>
<path d="M150 320 L220 250 L270 290 L340 200 L450 310" fill="none" stroke="${c}" stroke-width="5" filter="url(#glow)"/>
<path d="M60 380 H540 L520 420 Q516 430 504 430 H96 Q84 430 80 420 Z" fill="url(#metal)"/>
<rect x="250" y="388" width="100" height="8" rx="4" fill="#0b0f10"/>`,
  headphones: (c) => `
<path d="M130 340 V300 Q130 130 300 130 Q470 130 470 300 V340" fill="none" stroke="url(#metal)" stroke-width="26" stroke-linecap="round"/>
<path d="M130 300 Q130 140 300 140 Q470 140 470 300" fill="none" stroke="${c}" stroke-width="3" opacity=".7" filter="url(#glow)"/>
<rect x="92" y="320" width="84" height="150" rx="38" fill="url(#metal)" stroke="${c}" stroke-width="3"/>
<rect x="424" y="320" width="84" height="150" rx="38" fill="url(#metal)" stroke="${c}" stroke-width="3"/>
<circle cx="134" cy="395" r="16" fill="${c}" opacity=".6"/><circle cx="466" cy="395" r="16" fill="${c}" opacity=".6"/>`,
  camera: (c) => `
<path d="M110 200 H230 L255 160 H345 L370 200 H490 Q510 200 510 220 V430 Q510 450 490 450 H110 Q90 450 90 430 V220 Q90 200 110 200 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<circle cx="300" cy="330" r="98" fill="#050707" stroke="#2a3436" stroke-width="8"/>
<circle cx="300" cy="330" r="70" fill="#0b1213" stroke="${c}" stroke-width="4" filter="url(#glow)"/>
<circle cx="300" cy="330" r="34" fill="url(#tealg)" opacity=".5"/><circle cx="280" cy="310" r="12" fill="#fff" opacity=".35"/>
<rect x="420" y="215" width="50" height="22" rx="6" fill="${c}" opacity=".85"/>`,
  tv: (c) => `
<rect x="70" y="120" width="460" height="290" rx="14" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="84" y="134" width="432" height="262" rx="6" fill="#050707"/><rect x="84" y="134" width="432" height="262" rx="6" fill="url(#tealg)" opacity=".22"/>
<circle cx="300" cy="265" r="54" fill="none" stroke="${c}" stroke-width="5" filter="url(#glow)"/><path d="M284 240 L330 265 L284 290 Z" fill="${c}"/>
<path d="M240 410 L220 470 H380 L360 410" fill="url(#metal)"/><rect x="190" y="470" width="220" height="12" rx="6" fill="#222c2d"/>`,
  shirt: (c) => `
<path d="M200 110 Q300 160 400 110 L520 190 L470 270 L430 245 V500 H170 V245 L130 270 L80 190 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<path d="M200 110 Q300 190 400 110" fill="none" stroke="${c}" stroke-width="5" filter="url(#glow)"/>
<circle cx="300" cy="330" r="38" fill="none" stroke="${c}" stroke-width="4"/><path d="M282 330 h36 M300 312 v36" stroke="${c}" stroke-width="4"/>
<path d="M190 240 L200 500" stroke="url(#shine)" stroke-width="26" opacity=".6"/>`,
  chair: (c) => `
<path d="M200 90 H400 Q430 90 430 120 V270 H170 V120 Q170 90 200 90 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="150" y="270" width="300" height="70" rx="18" fill="url(#metal)" stroke="${c}" stroke-width="3"/>
<path d="M190 340 L160 500 M410 340 L440 500" stroke="#2a3436" stroke-width="20" stroke-linecap="round"/>
<path d="M200 120 H400" stroke="${c}" stroke-width="3" opacity=".7"/>`,
  bottle: (c) => `
<rect x="262" y="70" width="76" height="70" rx="12" fill="url(#metal)" stroke="${c}" stroke-width="3"/>
<rect x="278" y="140" width="44" height="40" fill="#1a2425"/>
<path d="M230 180 H370 Q400 180 400 215 V470 Q400 510 360 510 H240 Q200 510 200 470 V215 Q200 180 230 180 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="228" y="300" width="144" height="110" rx="10" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="300" cy="355" r="20" fill="none" stroke="${c}" stroke-width="3"/>
<path d="M225 210 L235 500" stroke="url(#shine)" stroke-width="20" opacity=".7"/>`,
  router: (c) => `
<path d="M180 120 L160 330 M420 120 L440 330 M300 90 V330" stroke="#2a3436" stroke-width="16" stroke-linecap="round"/>
<rect x="90" y="330" width="420" height="120" rx="26" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
${[0, 1, 2, 3].map((i) => `<circle cx="${160 + i * 52}" cy="390" r="9" fill="${c}" filter="url(#glow)"/>`).join('')}
<rect x="380" y="378" width="100" height="24" rx="8" fill="#050707"/>`,
  gamepad: (c) => `
<path d="M150 200 Q300 140 450 200 Q520 230 520 330 Q520 440 450 440 Q410 440 390 400 L370 360 H230 L210 400 Q190 440 150 440 Q80 440 80 330 Q80 230 150 200 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<circle cx="190" cy="290" r="38" fill="#050707" stroke="${c}" stroke-width="3"/><path d="M190 270 v40 M170 290 h40" stroke="${c}" stroke-width="5"/>
<circle cx="440" cy="260" r="14" fill="${c}"/><circle cx="410" cy="295" r="14" fill="#8a9a9b"/><circle cx="470" cy="295" r="14" fill="#8a9a9b"/><circle cx="440" cy="330" r="14" fill="${c}" opacity=".6"/>`,
  dumbbell: (c) => `
<rect x="70" y="210" width="70" height="180" rx="14" fill="url(#metal)" stroke="${c}" stroke-width="3"/><rect x="140" y="240" width="50" height="120" rx="10" fill="url(#metal)"/>
<rect x="190" y="282" width="220" height="36" rx="12" fill="#2a3436"/>
<rect x="410" y="240" width="50" height="120" rx="10" fill="url(#metal)"/><rect x="460" y="210" width="70" height="180" rx="14" fill="url(#metal)" stroke="${c}" stroke-width="3"/>`,
  wheel: (c) => `
<circle cx="300" cy="300" r="190" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/><circle cx="300" cy="300" r="150" fill="none" stroke="${c}" stroke-width="3" filter="url(#glow)"/>
<circle cx="300" cy="300" r="60" fill="#050707" stroke="${c}" stroke-width="4"/>
${Array.from({ length: 5 }, (_, i) => { const a = ((i * 72 - 90) * Math.PI) / 180; return `<line x1="${300 + 60 * Math.cos(a)}" y1="${300 + 60 * Math.sin(a)}" x2="${300 + 148 * Math.cos(a)}" y2="${300 + 148 * Math.sin(a)}" stroke="#4a5859" stroke-width="22" stroke-linecap="round"/>`; }).join('')}`,
  printer: (c) => `
<rect x="130" y="90" width="340" height="130" rx="8" fill="#e8f5f3" opacity=".9"/><rect x="150" y="110" width="300" height="10" fill="#9aa" opacity=".5"/><rect x="150" y="135" width="220" height="10" fill="#9aa" opacity=".5"/>
<rect x="80" y="220" width="440" height="190" rx="24" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<rect x="130" y="380" width="340" height="110" rx="6" fill="#e8f5f3" opacity=".92"/><circle cx="450" cy="262" r="9" fill="${c}" filter="url(#glow)"/>
<rect x="110" y="250" width="180" height="30" rx="8" fill="#050707"/>`,
  box: (c) => `
<path d="M300 110 L480 190 V400 L300 490 L120 400 V190 Z" fill="url(#metal)" stroke="#3a4547" stroke-width="3"/>
<path d="M120 190 L300 270 L480 190 M300 270 V490" stroke="${c}" stroke-width="4" fill="none" filter="url(#glow)"/>
<path d="M210 150 L390 230" stroke="${c}" stroke-width="16" opacity=".75"/>`,
};

const colorTints = { Black: '#2dd4bf', Silver: '#9fb4b6', Midnight: '#3b82f6', Emerald: '#10b981', Graphite: '#64748b', Gold: '#d4a24c', Navy: '#1e40af', White: '#e2e8f0', Red: '#ef4444', Olive: '#84cc16' };
const colorHex = { Black: '#111111', Silver: '#c0c7c9', Midnight: '#1e2a52', Emerald: '#0d9f6e', Graphite: '#444c52', Gold: '#c9a24a', Navy: '#1b2a6b', White: '#f1f5f5', Red: '#c0392b', Olive: '#5e7a2e' };

function writeArt(slug, kind, color) {
  const tint = colorTints[color] || T;
  const out = [];
  for (let v = 0; v < 3; v++) {
    const file = `${slug}-${v + 1}.svg`;
    writeFileSync(path.join(samplesDir, file), frame(art[kind](tint), tint, v));
    out.push(`/samples/${file}`);
  }
  return out;
}

// ---------------------------------------------------------------- catalogue data (ALL SAMPLE)
const categories = [
  ['Smartphones', 'smartphones', 'smartphone'], ['Computers & Laptops', 'computers-laptops', 'laptop'], ['Electronics', 'electronics', 'cpu'],
  ['Fashion & Clothing', 'fashion-clothing', 'shirt'], ['Shoes & Sneakers', 'shoes-sneakers', 'footprints'], ['Watches & Accessories', 'watches-accessories', 'watch'],
  ['Home & Furniture', 'home-furniture', 'sofa'], ['Beauty & Personal Care', 'beauty-personal-care', 'sparkles'], ['Networking Equipment', 'networking-equipment', 'router'],
  ['Gaming', 'gaming', 'gamepad-2'], ['Sports & Fitness', 'sports-fitness', 'dumbbell'], ['Automotive', 'automotive', 'car'],
  ['Cameras & Photography', 'cameras-photography', 'camera'], ['Office Equipment', 'office-equipment', 'printer'], ['Other Products', 'other-products', 'package'],
];
// cover art per category uses a product kind
const catKind = ['phone', 'laptop', 'tv', 'shirt', 'sneaker', 'watch', 'chair', 'bottle', 'router', 'gamepad', 'dumbbell', 'wheel', 'camera', 'printer', 'box'];

const brands = ['Obsidian', 'Luna Atelier', 'Solstice', 'NovaTech', 'Aurora Labs', 'Zenith Home', 'Kilimanjaro Gear', 'Pulse Audio', 'Vertex', 'Savanna Beauty', 'Meridian'];

const stores = [
  { seller: 1, name: 'Sample Tech Hub', slug: 'sample-tech-hub', desc: 'Sample store — electronics and computing (demo data).' },
  { seller: 2, name: 'Sample Style House', slug: 'sample-style-house', desc: 'Sample store — fashion, watches and beauty (demo data).' },
  { seller: 3, name: 'Sample Home & Sport', slug: 'sample-home-sport', desc: 'Sample store — home, sports and automotive (demo data).' },
];

// [store, cat(1-15), brand(1-based), name, kind, price, discount|null, colors[], sizes[]|null, spec{}, flash(bool), desc]
const P = [
  [1, 1, 4, 'Nova X1 Pro 5G Smartphone', 'phone', 1850000, 1650000, ['Black', 'Silver', 'Midnight'], null, { Display: '6.7" AMOLED 120Hz', Storage: '256GB', RAM: '12GB', Battery: '5000mAh', Camera: '50MP triple' }, true, 'Flagship sample smartphone with an edge-to-edge AMOLED display, all-day battery and a triple camera system.'],
  [1, 1, 5, 'Aurora A9 Smartphone', 'phone', 780000, null, ['Graphite', 'Emerald'], null, { Display: '6.5" OLED', Storage: '128GB', RAM: '8GB', Battery: '4800mAh' }, false, 'Balanced sample smartphone with fast charging and a crisp OLED panel.'],
  [1, 2, 4, 'NovaBook Air 14 Laptop', 'laptop', 2650000, 2399000, ['Silver', 'Graphite'], null, { Display: '14" 2.8K', CPU: '8-core', RAM: '16GB', Storage: '512GB SSD', Weight: '1.2kg' }, true, 'Ultra-light sample laptop for work and travel with a vivid 2.8K display.'],
  [1, 2, 9, 'Vertex Creator 16 Workstation', 'laptop', 4200000, null, ['Black'], null, { Display: '16" 4K', CPU: '12-core', RAM: '32GB', Storage: '1TB SSD', GPU: 'Dedicated 8GB' }, false, 'High-performance sample laptop built for creators and developers.'],
  [1, 3, 8, 'Pulse ANC Wireless Headphones', 'headphones', 420000, 349000, ['Black', 'Silver', 'Navy'], null, { Type: 'Over-ear', Battery: '40 hours', Noise: 'Active cancelling', Connectivity: 'Bluetooth 5.3' }, true, 'Immersive sample headphones with adaptive noise cancelling and 40-hour battery.'],
  [1, 3, 4, 'NovaVision 55" 4K Smart TV', 'tv', 1950000, 1790000, ['Black'], null, { Size: '55"', Resolution: '4K UHD', Panel: 'QLED', Refresh: '120Hz', Smart: 'Built-in apps' }, false, 'Cinematic sample 4K television with deep blacks and a smart interface.'],
  [2, 4, 2, 'Luna Essential Tee', 'shirt', 45000, null, ['Black', 'White', 'Olive'], ['S', 'M', 'L', 'XL'], { Material: '100% cotton', Fit: 'Regular', Care: 'Machine wash' }, false, 'Soft premium sample cotton t-shirt, cut for everyday wear.'],
  [2, 4, 2, 'Luna Tailored Overshirt', 'shirt', 135000, 112000, ['Navy', 'Olive'], ['S', 'M', 'L', 'XL'], { Material: 'Cotton twill', Fit: 'Relaxed', Pockets: '2' }, true, 'Versatile sample overshirt in structured cotton twill.'],
  [2, 5, 3, 'Solstice Knit Sneaker', 'sneaker', 210000, 189000, ['Black', 'White', 'Graphite'], ['40', '41', '42', '43', '44'], { Upper: 'Engineered knit', Sole: 'Cushioned EVA', Weight: '280g' }, true, 'Breathable sample knit sneaker with a cushioned sole and teal accent line.'],
  [2, 5, 3, 'Solstice Runner Elite', 'sneaker', 265000, null, ['Black', 'Emerald'], ['40', '41', '42', '43', '44', '45'], { Upper: 'Mesh', Sole: 'Responsive foam', Drop: '8mm' }, false, 'Lightweight sample running shoe tuned for daily miles.'],
  [2, 6, 1, 'Obsidian Chronograph', 'watch', 850000, 790000, ['Black', 'Silver', 'Gold'], null, { Movement: 'Quartz chronograph', Case: '42mm steel', Water: '100m', Glass: 'Sapphire' }, false, 'Precision sample chronograph in a brushed steel case with luminous markers.'],
  [2, 6, 2, 'Luna Noir Tote', 'bag', 1299000, null, ['Black', 'Graphite'], null, { Material: 'Full-grain leather', Capacity: '15L', Lining: 'Suede', Closure: 'Magnetic' }, false, 'Structured sample leather tote with a suede lining and magnetic closure.'],
  [3, 7, 6, 'Zenith Lounge Chair', 'chair', 680000, 599000, ['Graphite', 'Emerald'], null, { Material: 'Velvet / steel', Height: '85cm', Weight: '9kg', Assembly: 'Required' }, false, 'Sculpted sample accent chair with a steel frame.'],
  [3, 8, 10, 'Savanna Glow Serum 30ml', 'bottle', 68000, 59000, null, null, { Volume: '30ml', Type: 'Vitamin C serum', Skin: 'All types' }, false, 'Brightening sample serum with a lightweight texture.'],
  [1, 9, 8, 'Pulse WiFi 7 Router', 'router', 390000, 349000, ['Black'], null, { Standard: 'WiFi 7', Speed: 'BE9300', Ports: '4x 2.5GbE', Coverage: '300 sqm' }, true, 'Tri-band sample router with multi-gig ports for demanding homes.'],
  [1, 9, 9, 'Vertex Mesh Duo Pack', 'router', 520000, null, ['White'], null, { Standard: 'WiFi 6E', Nodes: '2', Coverage: '450 sqm' }, false, 'Seamless sample mesh system for whole-home coverage.'],
  [1, 10, 9, 'Vertex Pro Wireless Controller', 'gamepad', 185000, 165000, ['Black', 'Red'], null, { Connectivity: 'Bluetooth / USB-C', Battery: '30 hours', Features: 'Hall-effect sticks' }, true, 'Responsive sample game controller with Hall-effect sticks.'],
  [3, 11, 7, 'Kilimanjaro Adjustable Dumbbell Set', 'dumbbell', 320000, 285000, ['Black'], null, { Range: '2–24kg', Adjust: 'Dial', Material: 'Steel / rubber' }, false, 'Space-saving sample adjustable dumbbells for home training.'],
  [3, 12, 11, 'Meridian Sport Steering Wheel Cover', 'wheel', 75000, null, ['Black', 'Red'], null, { Material: 'Perforated leather', Fit: '37–39cm', Grip: 'Anti-slip' }, false, 'Comfortable sample steering wheel cover with a premium grip.'],
  [1, 13, 5, 'Aurora M50 Mirrorless Camera', 'camera', 3100000, 2890000, ['Black', 'Silver'], null, { Sensor: '24MP APS-C', Video: '4K 60p', Stabilisation: '5-axis', Screen: 'Flip touch' }, false, 'Compact sample mirrorless camera with 4K video and fast autofocus.'],
  [1, 14, 5, 'Aurora LaserJet Office Printer', 'printer', 560000, null, ['White'], null, { Type: 'Mono laser', Speed: '38ppm', Duplex: 'Auto', Connectivity: 'WiFi / Ethernet' }, false, 'Reliable sample office laser printer with automatic duplexing.'],
  [3, 15, 6, 'Zenith Premium Gift Box', 'box', 55000, 49000, null, null, { Contents: 'Curated set', Packaging: 'Rigid box' }, false, 'Elegant sample gift box, ready to present.'],
  [3, 7, 6, 'Zenith Smart Desk Lamp', 'chair', 145000, null, ['Black', 'White'], null, { Light: 'Tunable white', Power: '12W', Control: 'Touch' }, false, 'Sample desk lamp with touch dimming and tunable colour temperature.'],
  [2, 8, 10, 'Savanna Hydra Night Cream', 'bottle', 82000, null, null, null, { Volume: '50ml', Type: 'Night cream' }, false, 'Rich sample night cream for overnight hydration.'],
  [1, 3, 8, 'Pulse Mini Bluetooth Speaker', 'headphones', 160000, 139000, ['Black', 'Navy', 'Emerald'], null, { Battery: '14 hours', Water: 'IP67', Output: '20W' }, true, 'Pocket-sized sample speaker with punchy sound and IP67 protection.'],
];

// ---------------------------------------------------------------- build SQL
const sql = [];
sql.push('-- SMART21MARKET sample seed data. EVERYTHING here is demo data (products.is_sample = 1).');
sql.push('-- Regenerate with: node scripts/generate-seed.mjs');
sql.push('PRAGMA foreign_keys = ON;');

// users: 1 admin, 3 sellers, 3 customers
const DEMO_PW = {
  admin: 'Admin@12345', seller: 'Seller@12345', customer: 'Customer@12345',
};
const users = [
  [1, 'admin@smart21market.test', 'Platform Admin', '+255700000001', 1, DEMO_PW.admin],
  [2, 'seller1@smart21market.test', 'Amina Mushi', '+255700000002', 2, DEMO_PW.seller],
  [3, 'seller2@smart21market.test', 'Joseph Kimaro', '+255700000003', 2, DEMO_PW.seller],
  [4, 'seller3@smart21market.test', 'Neema Massawe', '+255700000004', 2, DEMO_PW.seller],
  [5, 'customer@smart21market.test', 'Demo Customer', '+255700000005', 3, DEMO_PW.customer],
  [6, 'reviewer1@sample.test', 'Sample Reviewer A', '+255700000006', 3, DEMO_PW.customer],
  [7, 'reviewer2@sample.test', 'Sample Reviewer B', '+255700000007', 3, DEMO_PW.customer],
];
for (const [id, email, name, phone, role, pw] of users) {
  sql.push(`INSERT INTO users (id,email,password_hash,full_name,phone,role_id) VALUES (${id},${q(email)},${q(hashPassword(pw))},${q(name)},${q(phone)},${role});`);
}

const sellerRows = [
  [1, 2, 'Sample Tech Hub Ltd', 'Amina Mushi', 'seller1@smart21market.test', '+255700000002', 'Sample electronics seller (demo).'],
  [2, 3, 'Sample Style House Ltd', 'Joseph Kimaro', 'seller2@smart21market.test', '+255700000003', 'Sample fashion seller (demo).'],
  [3, 4, 'Sample Home & Sport Ltd', 'Neema Massawe', 'seller3@smart21market.test', '+255700000004', 'Sample home and sport seller (demo).'],
];
for (const [id, uid, biz, owner, email, phone, desc] of sellerRows) {
  sql.push(`INSERT INTO sellers (id,user_id,business_name,owner_name,contact_email,contact_phone,business_description,verification_status,commission_rate) VALUES (${id},${uid},${q(biz)},${q(owner)},${q(email)},${q(phone)},${q(desc)},'verified',0.10);`);
}
stores.forEach((s, i) => sql.push(`INSERT INTO stores (id,seller_id,name,slug,description) VALUES (${i + 1},${s.seller},${q(s.name)},${q(s.slug)},${q(s.desc)});`));

// categories with cover art
categories.forEach(([name, slug, icon], i) => {
  const cover = `/samples/cat-${slug}.svg`;
  writeFileSync(path.join(samplesDir, `cat-${slug}.svg`), frame(art[catKind[i]](T), T, 1));
  sql.push(`INSERT INTO categories (id,name,slug,icon,image_url,sort_order) VALUES (${i + 1},${q(name)},${q(slug)},${q(icon)},${q(cover)},${i + 1});`);
});
brands.forEach((b, i) => sql.push(`INSERT INTO brands (id,name,slug) VALUES (${i + 1},${q(b)},${q(slugify(b))});`));

let variantId = 0;
let imageId = 0;
const nowMs = Date.now();
P.forEach((p, idx) => {
  const [storeId, catId, brandId, name, kind, price, disc, colors, sizes, specs, flash, desc] = p;
  const id = idx + 1;
  const slug = slugify(name);
  const sku = `S21-${String(id).padStart(4, '0')}`;
  const flashEnds = flash ? new Date(nowMs + (idx % 4 + 2) * 86400000).toISOString() : null;
  const created = new Date(nowMs - (P.length - idx) * 3600 * 1000 * 9).toISOString();
  sql.push(`INSERT INTO products (id,store_id,category_id,brand_id,name,slug,description,price,discount_price,sku,specs_json,status,is_sample,flash_sale_ends_at,sold_count,view_count,created_at,updated_at) VALUES (${id},${storeId},${catId},${brandId},${q(name)},${q(slug)},${q(desc + ' (SAMPLE PRODUCT — demo data)')},${price},${q(disc)},${q(sku)},${q(JSON.stringify(specs))},'approved',1,${q(flashEnds)},${(idx * 37) % 120},${(idx * 91) % 900},${q(created)},${q(created)});`);

  const imgs = writeArt(slug, kind, (colors && colors[0]) || 'Black');
  imgs.forEach((url, i) => { imageId++; sql.push(`INSERT INTO product_images (id,product_id,url,alt,sort_order) VALUES (${imageId},${id},${q(url)},${q(name + ' view ' + (i + 1))},${i});`); });

  const cs = colors && colors.length ? colors : [null];
  const ss = sizes && sizes.length ? sizes : [null];
  let n = 0;
  for (const c of cs) for (const s of ss) {
    variantId++; n++;
    const vsku = `${sku}-${n}`;
    sql.push(`INSERT INTO product_variants (id,product_id,sku,color,color_hex,size,price_delta) VALUES (${variantId},${id},${q(vsku)},${q(c)},${q(c ? colorHex[c] || '#222' : null)},${q(s)},0);`);
    sql.push(`INSERT INTO inventory (variant_id,quantity,low_stock_threshold) VALUES (${variantId},${8 + ((idx * 7 + n * 5) % 40)},5);`);
  }
});

// reviews (sample)
const reviewBodies = [
  [5, 'Excellent quality', 'Looks even better in person. Fast delivery and great packaging. (sample review)'],
  [4, 'Very good', 'Solid build and great value for the price. (sample review)'],
  [5, 'Love it', 'Exactly as described, would buy again. (sample review)'],
  [4, 'Great product', 'Does everything I need. Minor wish: more colour options. (sample review)'],
];
let rid = 0;
P.forEach((_, idx) => {
  const pid = idx + 1;
  const picks = [5, 6, 7].slice(0, 1 + (idx % 3));
  picks.forEach((uid, j) => {
    const [r, t, b] = reviewBodies[(idx + j) % reviewBodies.length];
    rid++;
    sql.push(`INSERT INTO reviews (id,product_id,user_id,rating,title,body,verified_purchase) VALUES (${rid},${pid},${uid},${r},${q(t)},${q(b)},0);`);
  });
  sql.push(`UPDATE products SET rating_avg = (SELECT ROUND(AVG(rating),1) FROM reviews WHERE product_id=${pid}), rating_count = (SELECT COUNT(*) FROM reviews WHERE product_id=${pid}) WHERE id=${pid};`);
});

// coupons, delivery, banners, settings
sql.push(`INSERT INTO coupons (code,type,value,min_subtotal,max_uses,active) VALUES ('WELCOME10','percent',10,50000,NULL,1),('SMART5000','fixed',5000,40000,NULL,1);`);
const zones = [['Dar es Salaam', 5000, 150000, '1-2'], ['Pwani', 8000, 200000, '2-3'], ['Arusha', 12000, 250000, '2-4'], ['Dodoma', 12000, 250000, '2-4'], ['Mwanza', 14000, 300000, '3-5'], ['Mbeya', 14000, 300000, '3-5'], ['Zanzibar', 15000, 300000, '2-4'], ['Other regions', 18000, 350000, '4-7']];
zones.forEach(([r, f, free, eta]) => sql.push(`INSERT INTO delivery_zones (region,fee,free_over,eta_days) VALUES (${q(r)},${f},${free},${q(eta)});`));
sql.push(`INSERT INTO delivery_methods (code,name,fee_multiplier,extra_fee,provider) VALUES ('standard','Standard delivery',1,0,'in_house'),('express','Express delivery',1.6,3000,'in_house'),('pickup','Store pickup (free)',0,0,'pickup');`);
sql.push(`INSERT INTO banners (title,subtitle,link,sort_order) VALUES ('Flash Deals — up to 20% off','Limited-time offers on sample products','/flash-deals',1);`);
const settings = [['site_name', 'SMART21MARKET'], ['tagline', 'THE FUTURE OF SHOPPING.'], ['default_currency', 'TZS'], ['default_commission_rate', '0.10'], ['support_email', 'support@smart21market.example'], ['support_phone', '+255 700 000 000'], ['company_address', 'Dar es Salaam, Tanzania']];
settings.forEach(([k, v]) => sql.push(`INSERT INTO settings (key,value) VALUES (${q(k)},${q(v)});`));
sql.push(`INSERT INTO addresses (user_id,label,full_name,phone,line1,city,region,country,is_default) VALUES (5,'Home','Demo Customer','+255700000005','Samora Avenue 12','Dar es Salaam','Dar es Salaam','Tanzania',1);`);
sql.push(`INSERT INTO notifications (user_id,type,title,body) VALUES (5,'info','Welcome to SMART21MARKET','This account is a demo account seeded with sample data.');`);

writeFileSync(path.join(seedDir, 'seed.sql'), sql.join('\n') + '\n');
console.log(`Seed written: ${P.length} sample products, ${variantId} variants, ${categories.length} categories.`);
