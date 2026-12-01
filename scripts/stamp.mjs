// Puts the deploy's version into site/index.html: every __V__ (the build meta, ?v= on the stylesheet, the scripts in
// the import map and the pictures) becomes the commit. Run by the Pages workflow before upload; locally the page
// works unstamped. node scripts/stamp.mjs SITE_DIR VERSION
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, version] = process.argv.slice(2);
if (!dir || !/^[\w.-]+$/.test(version || '')) { console.error('usage: stamp.mjs SITE_DIR VERSION'); process.exit(1); }
const f = join(dir, 'index.html');
const html = readFileSync(f, 'utf8'), n = html.split('__V__').length - 1;
writeFileSync(f, html.replaceAll('__V__', version));
console.log(`stamp: ${n} references in ${f} -> ${version}`);
