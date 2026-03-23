const http = require('http');
const fs = require('fs');
const path = require('path');

// Read GOOGLE_CLIENT_ID from apps/api/.env if not in env
function loadGoogleClientId() {
  if (process.env.GOOGLE_CLIENT_ID) return process.env.GOOGLE_CLIENT_ID;
  try {
    const envFile = fs.readFileSync(path.join(__dirname, 'apps', 'api', '.env'), 'utf8');
    const match = envFile.match(/^GOOGLE_CLIENT_ID=(.+)$/m);
    if (match) return match[1].trim();
  } catch (_) {}
  return '';
}

const API_PORT = parseInt(process.env.API_PORT || '3000', 10);
const PROXY_PORT = parseInt(process.env.PROXY_PORT || '8090', 10);
const GOOGLE_CLIENT_ID = loadGoogleClientId();
const DIST_DIR = path.join(__dirname, 'apps', 'mobile', 'dist');

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

function forwardToApi(req, res) {
  const options = {
    hostname: '127.0.0.1',
    port: API_PORT,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: `localhost:${API_PORT}` },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (err) => {
    res.writeHead(502);
    res.end(`Proxy error: ${err.message}`);
  });

  req.pipe(proxyReq, { end: true });
}

function serveStatic(req, res) {
  let filePath = path.join(DIST_DIR, req.url === '/' ? 'index.html' : req.url);

  // If file doesn't exist, serve index.html (SPA fallback)
  if (!fs.existsSync(filePath)) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath);
  const mime = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    // Inject Google Client ID into HTML pages
    let content = data;
    if (ext === '.html') {
      const inject = `<script>window.__GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}";</script>`;
      content = Buffer.from(data.toString().replace('</head>', inject + '</head>'));
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api')) {
    forwardToApi(req, res);
  } else {
    serveStatic(req, res);
  }
});

server.listen(PROXY_PORT, () => {
  console.log(`LUXIUM: http://localhost:${PROXY_PORT} → static(dist/) + api(:${API_PORT})`);
});
