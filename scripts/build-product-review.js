// Generate a local visual review page for the catalogue artwork.
const fs = require('node:fs');
const path = require('node:path');
const { profiles } = require('../src/demoProfiles');

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const sections = profiles.map(profile => {
  let index = 0;
  const items = profile.groups.flatMap((names, category) => names.map(name => {
    const file = String(++index).padStart(2, '0');
    return `<figure><img src="/assets/products/${profile.id}/${file}.svg" alt="${escape(name)}"><figcaption><strong>${escape(name)}</strong><small>${escape(profile.categories[category][0])}</small></figcaption></figure>`;
  })).join('');
  return `<section id="${profile.id}"><h2>${escape(profile.name)}</h2><div class="catalogue">${items}</div></section>`;
}).join('');
const links = profiles.map(profile => `<a href="#${profile.id}">${escape(profile.name)}</a>`).join(' · ');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>StockWise artwork review</title><style>
body{margin:0;background:#f5f1e8;color:#25362e;font:14px system-ui,sans-serif}header,section{padding:18px 24px}header{background:#e5eddf}h1,h2{margin:0 0 10px}a{color:#315b40}section{scroll-margin-top:8px}.catalogue{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:10px}figure{margin:0;background:#fffdf8;border:1px solid #ddd7cb;border-radius:8px;overflow:hidden}img{display:block;width:100%;aspect-ratio:240/170;object-fit:contain}figcaption{padding:5px 8px 9px}small{display:block;color:#52645a}@media(max-width:900px){.catalogue{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:480px){.catalogue{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body><header><h1>StockWise artwork review</h1><nav>${links}</nav></header>${sections}</body></html>`;
fs.writeFileSync(path.resolve(__dirname, '../frontend/product-art-review.html'), html);
