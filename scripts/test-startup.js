const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'stockwise-startup-test-'));
async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function fixture(mode, env) {
  const child = spawn(process.execPath, ['scripts/startup-fixture.js', mode], { cwd: root, env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  await new Promise((resolve, reject) => {
    child.once('message', resolve);
    child.once('exit', code => reject(new Error(mode + ' exited: ' + code)));
  });
  return async () => {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.send('close');
    await exited;
  };
}
(async () => {
  const backendPort = await freePort();
  let webPort = await freePort();
  while (webPort === backendPort) webPort = await freePort();
  const env = { ...process.env, PORT: String(backendPort), TEST_WEB_PORT: String(webPort), STOCKWISE_DEV_DATABASE: path.join(scratch, 'workspace.sqlite'), DEMO_DB_DIR: path.join(scratch, 'demos') };
  const prepared = spawnSync(process.execPath, ['scripts/prepare-dev-db.js'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(prepared.status, 0, prepared.stderr);
  env.DB_PATH = path.join(scratch, 'source.sqlite');
  fs.copyFileSync(env.STOCKWISE_DEV_DATABASE, env.DB_PATH);
  const testWindows = path.join(scratch, 'windows');
  fs.mkdirSync(testWindows);
  function inspect(expectedBackend, expectedFrontend, unrelated = false, full = false) {
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'start-dev.ps1'), '-FrontendPort', String(webPort)];
    if (!full) args.push('-InspectOnly');
    else args.push('-TestHarnessDirectory', testWindows);
    const result = spawnSync('powershell.exe', args, { cwd: root, env, encoding: 'utf8', timeout: 60000 });
    if (unrelated) {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr + result.stdout, /unrecognized service/);
    } else {
      assert.equal(result.status, 0, result.stderr + result.stdout);
      assert.match(result.stdout, new RegExp(expectedBackend));
      assert.match(result.stdout, new RegExp(expectedFrontend));
    }
    console.log(full ? 'Startup and readiness passed: ' + expectedBackend + ' / ' + expectedFrontend : unrelated ? 'Unrelated listener rejected safely' : 'Decision passed: ' + expectedBackend + ' / ' + expectedFrontend);
  }
  const stopWindows = () => {
    for (const kind of ['backend', 'frontend']) fs.writeFileSync(path.join(testWindows, kind + '.stop'), '');
  };
  try {
    inspect('Frontend \\(started\\)', 'Backend  \\(started\\)', false, true);
  } finally { stopWindows(); }
  // Wait for the test windows to release their ports before the next scenario.
  await new Promise(resolve => setTimeout(resolve, 1500));
  fs.mkdirSync(path.join(scratch, 'frontend-only'));
  const frontendOnlyDir = path.join(scratch, 'frontend-only');
  // Each launch scenario gets independent stop signals.
  let stopFrontendOnly = await fixture('frontend', env);
  try {
    const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'start-dev.ps1'), '-FrontendPort', String(webPort), '-TestHarnessDirectory', frontendOnlyDir], { cwd: root, env, encoding: 'utf8', timeout: 60000 });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(result.stdout, /Frontend \(reused\)/);
    assert.match(result.stdout, /Backend  \(started\)/);
    console.log('Frontend only: backend started and ready');
  } finally {
    fs.writeFileSync(path.join(frontendOnlyDir, 'backend.stop'), '');
    await stopFrontendOnly();
  }
  await new Promise(resolve => setTimeout(resolve, 1500));
  const backendOnlyDir = path.join(scratch, 'backend-only');
  fs.mkdirSync(backendOnlyDir);
  const stopBackendOnly = await fixture('backend', env);
  try {
    const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'start-dev.ps1'), '-FrontendPort', String(webPort), '-TestHarnessDirectory', backendOnlyDir], { cwd: root, env, encoding: 'utf8', timeout: 60000 });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(result.stdout, /Frontend \(started\)/);
    assert.match(result.stdout, /Backend  \(reused\)/);
    console.log('Backend only: frontend started and ready');
  } finally {
    fs.writeFileSync(path.join(backendOnlyDir, 'frontend.stop'), '');
    await stopBackendOnly();
  }
  await new Promise(resolve => setTimeout(resolve, 1500));
  let stopBackend = await fixture('backend', env);
  let stopFrontend;
  try {
    inspect('reused', 'start');
    stopFrontend = await fixture('frontend', env);
    inspect('reused', 'reused');
    inspect('Frontend \\(reused\\)', 'Backend  \\(reused\\)', false, true);
    await stopBackend(); stopBackend = null;
    inspect('start', 'reused');
    await stopFrontend(); stopFrontend = null;
    const stopOther = await fixture('other', env);
    try { inspect('', '', true); } finally { await stopOther(); }
  } finally {
    if (stopFrontend) await stopFrontend();
    if (stopBackend) await stopBackend();
  }
  console.log('Disposable data retained at ' + scratch);
})().catch(error => { console.error(error); process.exitCode = 1; });
