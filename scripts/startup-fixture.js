const mode = process.argv[2];
let close;
async function start() {
  if (mode === 'backend') {
    const { server } = require('../src/server');
    if (!server.listening) await new Promise(resolve => server.once('listening', resolve));
    close = () => { server.close(() => process.exit(0)); };
  } else if (mode === 'frontend') {
    const { createServer } = await import('../frontend/node_modules/vite/dist/node/index.js');
    const web = await createServer({ root: require('node:path').resolve(__dirname, '../frontend'), server: { host: '127.0.0.1', port: Number(process.env.TEST_WEB_PORT), strictPort: true } });
    await web.listen();
    close = () => { void web.close().then(() => process.exit(0)); };
  } else {
    const server = require('node:http').createServer((_req, res) => res.end('Unrelated test service'));
    await new Promise(resolve => server.listen(Number(process.env.TEST_WEB_PORT), '127.0.0.1', resolve));
    close = () => server.close(() => process.exit(0));
  }
  process.send?.('ready');
  process.on('message', message => { if (message === 'close') close(); });
  if (process.env.STOCKWISE_TEST_STOP_DIR) {
    const stopFile = require('node:path').join(process.env.STOCKWISE_TEST_STOP_DIR, mode + '.stop');
    const timer = setInterval(() => {
      if (require('node:fs').existsSync(stopFile)) { clearInterval(timer); close(); }
    }, 200);
  }
}
start().catch(error => { console.error(error); process.exit(1); });
