// Safety checks run before every build. A failed check stops the deploy.
// 1. Shops are created only through src/api/createShop.ts (one account, one shop).
//    Duplicate shops were made on 7 and 8 December by a second way of creating them.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = [];
const walk = d => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(f)) files.push(p);
  }
};
walk('src');

const problems = [];
for (const f of files) {
  if (f.replace(/\\/g, '/').endsWith('src/api/createShop.ts')) continue;
  const text = readFileSync(f, 'utf8');
  if (/request\s*(<[^>]*>)?\s*\(\s*['"`]\/providers['"`]\s*,\s*['"`]POST['"`]/.test(text)) {
    problems.push(`${f}: creates a shop directly. Use createShopOnce from src/api/createShop.ts`);
  }
}

if (problems.length) {
  console.error('[guards] Stopped:\n' + problems.map(p => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log('[guards] ok');
