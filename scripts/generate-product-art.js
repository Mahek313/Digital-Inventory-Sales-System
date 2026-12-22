const fs = require('node:fs');
const path = require('node:path');
const { profiles } = require('../src/demoProfiles');
const assignments = require('./product-art-assignments');
const shapes = require('./product-art-shapes');
const root = path.resolve(__dirname, '../frontend/public/assets/products');
const art = {
  packet: '<path d="M82 44L158 44 166 137 74 137Z"/><path d="M82 51H158M77 128H164" fill="none"/><rect x="88" y="67" width="64" height="43" rx="5" fill="#fff3d7"/><path d="M102 99Q120 72 138 99" fill="none"/>',
  bottle: '<path d="M105 35H135V52L149 69V132Q149 139 141 139H99Q91 139 91 132V69L105 52Z"/><rect x="103" y="27" width="34" height="13" rx="3" fill="#44575d"/><rect x="92" y="80" width="56" height="36" rx="3" fill="#fff3d7"/>',
  carton: '<path d="M88 58L101 37H145L155 59V138H88Z"/><path d="M88 58H155L145 37M101 37L111 58V138" fill="none"/><path d="M116 79H148V111H116Z" fill="#fff3d7"/>',
  book: '<path d="M72 48L151 37 165 119 84 133Z"/><path d="M84 133L82 125 164 112 165 119Z" fill="#fff3d7"/><path d="M89 48L102 124M108 62L143 57" fill="none"/>',
  pen: '<g transform="rotate(38 120 85)"><rect x="111" y="27" width="18" height="95" rx="4"/><path d="M111 122L120 142 129 122Z" fill="#f4d19e"/><path d="M111 48H129M124 29V62" fill="none"/></g>',
  tool: '<g transform="rotate(34 120 85)"><path d="M109 65Q87 48 104 29L110 47 129 50 140 34Q150 57 131 68L132 128Q120 147 108 128Z"/><circle cx="120" cy="126" r="5" fill="#fff3d7"/></g>',
  box: '<path d="M72 62L121 39 168 60 119 85Z" fill="#f4d19e"/><path d="M72 62L119 85V139L72 114Z"/><path d="M119 85L168 60V113L119 139Z"/><path d="M94 51L142 73V92L132 97V77L84 56Z" fill="#fff3d7"/>',
  jar: '<rect x="83" y="59" width="74" height="77" rx="12"/><rect x="80" y="45" width="80" height="19" rx="5" fill="#44575d"/><rect x="85" y="79" width="70" height="34" rx="4" fill="#fff3d7"/>',
  tube: '<path d="M89 35H151L140 118H100Z"/><rect x="100" y="118" width="40" height="20" rx="4" fill="#44575d"/><path d="M94 45H146M103 75H137" fill="none"/>',
  bulb: '<path d="M96 96Q69 72 89 47Q120 19 151 47Q171 72 144 96L137 111H103Z" fill="#f7d681"/><path d="M104 111H136V130H104Z" fill="#82959c"/><path d="M105 116H135M106 123H134M112 131H128" fill="none"/>',
  switch: '<rect x="72" y="37" width="96" height="99" rx="12"/><rect x="91" y="54" width="58" height="64" rx="5" fill="#fff3d7"/><path d="M92 86H149" fill="none"/>',
  lipstick: '<rect x="98" y="87" width="45" height="50" rx="5"/><rect x="104" y="68" width="33" height="22" fill="#d4a75c"/><path d="M109 68V40L132 29V68Z" fill="#bd555b"/>',
  roll: '<ellipse cx="119" cy="85" rx="47" ry="48"/><ellipse cx="119" cy="85" rx="21" ry="23" fill="#fff3d7"/><path d="M151 115L167 132H192" fill="none"/>',
};
function kind(name, group) {
  if (/lipstick|kajal|mascara/i.test(name)) return 'lipstick';
  if (/bulb|batten|light/i.test(name)) return 'bulb';
  if (/switch|socket|extension|connector/i.test(name)) return 'switch';
  if (/wire|tape|coil/i.test(name)) return 'roll';
  if (/hammer|pliers|spanner|screwdriver|wrench|drill|scissors|ruler|roller/i.test(name)) return 'tool';
  if (/notebook|register|journal|book|file|paper|pad|folder/i.test(name)) return 'book';
  if (/pen|pencil|marker|brush/i.test(name)) return 'pen';
  if (/milk|juice|drink|bread/i.test(name)) return 'carton';
  if (/shampoo|oil|wash|lotion|perfume|water|cola|conditioner|spray/i.test(name)) return 'bottle';
  if (/cream|curd|butter|powder|foundation|blush/i.test(name)) return 'jar';
  if (/sunscreen|face wash|toothpaste|scrub/i.test(name)) return 'tube';
  return group;
}
const defaults = { grocery: ['packet','carton','packet','box','tube','packet'], stationery: ['book','pen','book','book','box','box'], hardware: ['switch','tool','box','roll','jar','packet'], beauty: ['tube','bottle','jar','bottle','bottle','pen'] };
const colors = ['#c78b44','#528e9e','#8772aa','#47856a','#bb7069','#607fa9'];
// Printed labels sit within the illustrated packaging, leaving the product motif visible.
function packageLabel(name, assignment) {
  let placement;
  if (/^(riceBag|flourBag|lentilBag|biscuitPack|creamBiscuitPack|chipsBag|grainBag|noodlePack|teaPacket|detergentBag|cementBag)$/.test(assignment)) placement = [91, 61, 58];
  else if (/^(shampooBottle|pumpBottle|dishwashBottle|cleanerBottle|colaBottle|waterBottle|cleansingBottle|conditionerBottle|hairOilBottle|sprayBottle|mistBottle|lotionPump|bottle)$/.test(assignment)) placement = [96, 82, 48];
  else if (/^(toothpasteTube|faceTube|sunscreenTube|gelTube|creamTube)$/.test(assignment)) placement = [103, 64, 34];
  else if (/^(curdTub|coffeeJar|creamJar|scrubJar)$/.test(assignment)) placement = [89, 81, 62];
  else if (/^(milkCarton|juiceCarton|cerealBox)$/.test(assignment)) placement = [114, 73, 32];
  if (!placement) return '';
  const [x, y, width] = placement;
  const label = name.replace(/\s+\d.*$/, '').split(' ').slice(0, 2).join(' ').toUpperCase();
  const size = Math.min(7, width / Math.max(1, label.length * .61));
  return `<text x="${x + width / 2}" y="${y}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="${size}" fill="#344d43" stroke="none">${escapeXml(label)}</text>`;
}
const categoryManifest = {};
const audit = ['# StockWise product artwork audit', '', 'Generated from the catalogue and explicit artwork assignments. Previous types reflect the former keyword rules. No database records are changed.', ''];
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
for (const profile of profiles) {
  audit.push('## ' + profile.name, '', '| Product | Category | Previous type | Assigned artwork |', '|---|---|---|---|');
  categoryManifest[profile.id] = Object.fromEntries(profile.categories.map(([name], index) => [name, `/assets/products/${profile.id}/category-${index + 1}.svg`]));
  const dir = path.join(root, profile.id);
  fs.mkdirSync(dir, { recursive: true });
  let index = 0;
  profile.groups.forEach((names, category) => {
    names.forEach(name => {
      index++;
      const assignment = assignments[profile.id][category][names.indexOf(name)];
      const shape = shapes[assignment];
      if (!shape) throw new Error('Missing artwork for ' + name);
      audit.push(`| ${name} | ${profile.categories[category][0]} | ${kind(name, defaults[profile.id][category])} | ${assignment} |`);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170"><defs><linearGradient id="bg" x2="0.8" y2="1"><stop stop-color="#f9f4e9"/><stop offset="1" stop-color="#e8e1d2"/></linearGradient><linearGradient id="body" x2="1" y2="1"><stop stop-color="${colors[category]}"/><stop offset="1" stop-color="#687c76"/></linearGradient><filter id="shadow"><feGaussianBlur stdDeviation="4"/></filter></defs><rect width="240" height="170" rx="14" fill="url(#bg)"/><ellipse cx="120" cy="145" rx="55" ry="7" fill="#59665b" opacity=".23" filter="url(#shadow)"/><g fill="url(#body)" stroke="#405352" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${shape}</g></svg>`;
      const polished = svg
        .replace('</defs>', '<radialGradient id="studio"><stop stop-color="#fffdf7"/><stop offset="1" stop-color="#e9e2d5"/></radialGradient><linearGradient id="paper" x2=".2" y2="1"><stop stop-color="#fff9e9"/><stop offset="1" stop-color="#e6cf9e"/></linearGradient><linearGradient id="metal" x2="1" y2=".7"><stop stop-color="#e7eff0"/><stop offset=".32" stop-color="#91a5a8"/><stop offset=".52" stop-color="#d2dddc"/><stop offset="1" stop-color="#667e82"/></linearGradient><filter id="product-shadow" x="-25%" y="-25%" width="150%" height="155%"><feDropShadow dx="2" dy="3" stdDeviation="2" flood-color="#34483d" flood-opacity=".28"/></filter></defs>')
        .replace('<rect width="240" height="170" rx="14" fill="url(#bg)"/>', '<rect width="240" height="170" rx="14" fill="url(#studio)"/><path d="M22 139H218" stroke="#d9d1c4" opacity=".55"/>')
        .replace('stroke-width="2.2"', 'stroke-width="1.6"')
        .replace('stop-color="#687c76"', 'stop-color="#62776e"')
        .replace(`<stop stop-color="${colors[category]}"/><stop offset="1" stop-color="#62776e"/>`, `<stop stop-color="#fff0cd"/><stop offset=".18" stop-color="${colors[category]}"/><stop offset=".52" stop-color="${colors[category]}"/><stop offset="1" stop-color="#435e58"/>`)
        .replaceAll('fill="#fff0d1"', 'fill="url(#paper)"')
        .replaceAll('fill="#9baeb2"', 'fill="url(#metal)"')
        .replace('<g fill="url(#body)"', '<g filter="url(#product-shadow)" fill="url(#body)"')
        .replace('</g></svg>', packageLabel(name, assignment) + '</g></svg>')
        .replace('</svg>', `<text x="120" y="157" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" fill="#405352">${escapeXml(name)}</text></svg>`);
      fs.writeFileSync(path.join(dir, `${String(index).padStart(2,'0')}.svg`), polished);
    });
    const firstIndex = index - names.length + 1;
    const source = path.join(dir, `${String(firstIndex).padStart(2,'0')}.svg`);
    fs.copyFileSync(source, path.join(dir, `category-${category + 1}.svg`));
  });
}
fs.writeFileSync(path.resolve(__dirname, '../frontend/src/categoryArtwork.json'), JSON.stringify(categoryManifest, null, 2));
fs.writeFileSync(path.resolve(__dirname, '../PRODUCT_ART_AUDIT.md'), audit.join('\n') + '\n');
