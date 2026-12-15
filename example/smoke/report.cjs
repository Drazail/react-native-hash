const {createServer} = require('node:http');

let timer;
const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/empty') {
    response.writeHead(200, {'Content-Length': 0}).end();
    return;
  }
  if (request.method === 'GET' && request.url === '/interrupted') {
    response.writeHead(200, {'Content-Length': 65536});
    response.write('incomplete', () => response.destroy());
    return;
  }
  if (request.method === 'GET' && request.url === '/benchmark-phase') {
    response.writeHead(200).end(process.env.RNH_BENCH_PHASE || '');
    return;
  }
  if (request.method === 'POST' && request.url === '/hash-url'
    && request.headers['x-rnhash-fixture'] === 'compatibility') {
    response.writeHead(200, {'Content-Type': 'application/octet-stream'});
    response.write('a'.repeat(12000));
    response.end('final-chunk');
    return;
  }

  if (request.method !== 'POST' || request.url !== '/') {
    response.writeHead(404).end();
    return;
  }

  let text = '';
  request.setEncoding('utf8');
  request.on('data', chunk => { text += chunk; });
  request.on('end', () => {
    try {
      const result = JSON.parse(text);
      if (result.ok !== true) {
        throw new Error(result.error || 'Simulator smoke check failed');
      }
      console.log('Packed-library smoke checks passed.');
      if (result.metrics) console.log('Benchmark samples '+JSON.stringify(result.metrics));
      if (process.env.RNH_METRICS) require('node:fs').writeFileSync(process.env.RNH_METRICS,JSON.stringify(result.metrics));
      response.writeHead(204).end();
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
      response.writeHead(400).end();
    }
    clearTimeout(timer);
    server.close();
  });
});

function startDeadline() {
  if (!server.listening) return;
  timer = setTimeout(() => {
    console.error('The app did not report a smoke result.');
    process.exitCode = 1;
    server.close();
  }, 360000);
}

server.listen(8765, '127.0.0.1', () => {
  if (process.argv.includes('--wait-for-launch')) {
    process.once('SIGUSR2', startDeadline);
  } else {
    startDeadline();
  }
});
