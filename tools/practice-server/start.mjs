// npm run practice  ->  the app on http://127.0.0.1:5199 with made-up data, signed in as an admin.
// Switches (see README.md here) can be set first, e.g. in PowerShell: $env:MOCK_STATUS='PENDING'; npm run practice
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const vite = fileURLToPath(new URL('../../node_modules/vite/bin/vite.js', import.meta.url));
const env = { MOCK: 'demo', MOCK_ADMIN: '1', ...process.env };
const port = env.PORT || '5199';

const child = spawn(process.execPath, [vite, '--config', here + 'vite.config.mjs', '--port', port, '--strictPort'], { stdio: 'inherit', env });
child.on('exit', code => process.exit(code ?? 0));
