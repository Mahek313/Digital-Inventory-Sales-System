const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
require('dotenv').config();
const root = path.resolve(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'stockwise-connection-'));
const source = path.resolve(root, process.env.DB_PATH || 'inventory.db');
const copy = path.join(scratch, 'workspace.db');
fs.copyFileSync(source, copy);
process.env.DB_PATH = copy;
process.env.DEMO_DB_DIR = path.join(scratch, 'demo');
const demos = require('../src/demoProfiles');
for (const profile of demos.profiles) demos.seedDemoProfile(profile.id);
demos.closeDemoDatabases();
const port = process.env.PORT || '3001';
const env = { ...process.env, PORT: port };
const api = spawn(process.execPath, ['src/server.js'], { cwd: root, env, stdio: 'inherit' });
process.env.PORT = port;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  let web;
  try {
    const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
    web = await createServer({ root: path.join(root, 'frontend'), server: { host: '127.0.0.1', port: 5174, strictPort: true } });
    await web.listen();
    console.log('Vite listener:', web.httpServer.address());
    let ready = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      try {
        const health = await fetch('http://127.0.0.1:5174/api/health');
        if (health.ok && (await health.json()).data.status === 'ok') { ready = true; break; }
      } catch (error) { if (attempt === 29) console.error('Health request:', error.cause || error); }
      await delay(500);
    }
    if (!ready) throw new Error('Proxied health endpoint did not become ready.');
    for (const profile of demos.profiles) {
      for (const endpoint of ['dashboard', 'products', 'sales', 'purchases', 'reports', 'notifications']) {
        const response = await fetch('http://127.0.0.1:5174/api/' + endpoint, { headers: { 'x-stockwise-business-profile': profile.id } });
        const body = await response.json();
        if (!response.ok || !body.success) throw new Error(profile.id + ' ' + endpoint + ' failed');
        if (endpoint === 'dashboard' && body.data.total_products !== 32) throw new Error('Unexpected product count');
      }
      console.log(profile.id + ': all proxied endpoints passed');
    }
    console.log('Disposable database directory:', scratch);
    if (process.argv.includes('--serve')) {
      console.log('Review at http://127.0.0.1:5174. Press Ctrl+C to stop.');
      await new Promise(resolve => {
        process.once('SIGINT', resolve);
        process.once('SIGTERM', resolve);
      });
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    api.kill();
    if (web) await web.close();
  }
})();
