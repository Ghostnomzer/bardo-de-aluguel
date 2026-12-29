'use strict';

const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, resolve } = require('node:path');

const types = {
  '.css': 'text/css', '.js': 'text/javascript', '.html': 'text/html',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf',
};
const root = resolve(__dirname, '..');

function serve() {
  return createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const name = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!/^\/(index\.html|(?:styles|assets|scripts)\/[a-z0-9/_-]+\.[a-z0-9]+)$/i.test(name)) {
      return response.writeHead(404).end();
    }
    try {
      const data = await readFile(resolve(root, name.slice(1)));
      response.writeHead(200, { 'Content-Type': types[extname(name)] || 'text/plain' });
      response.end(data);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (require.main === module) {
  const server = serve();
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
    console.log('Bardo de Aluguel — http://127.0.0.1:' + server.address().port);
  });
}

module.exports = { serve };
