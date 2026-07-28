// 每日作业 - 后端服务器
// 用 Node.js 内置模块运行，无需安装任何依赖

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 8787;
const DATA_FILE = path.join(process.env.DATA_DIR || __dirname, 'data.json');
const HTML_FILE = path.join(__dirname, 'homework.html');

// ---------- 数据文件 ----------
function readDataFile() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('读取数据文件失败:', e.message);
  }
  return {};
}

function writeDataFile(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// 默认 PIN
function readPin() {
  const data = readDataFile();
  return data._pin || '1234';
}

function writePin(pin) {
  const data = readDataFile();
  data._pin = pin;
  writeDataFile(data);
}

// ---------- 辅助函数 ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

function getLocalIPs() {
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

// ---------- 请求解析 ----------
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { resolve(null); }
    });
    req.on('error', reject);
  });
}

// ---------- 路由 ----------
async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // API: 心跳
  if (pathname === '/api/ping' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // API: 获取所有数据
  if (pathname === '/api/data' && req.method === 'GET') {
    const data = readDataFile();
    // 排除内部字段
    const { _pin, ...homework } = data;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(homework));
    return;
  }

  // API: 保存所有数据
  if (pathname === '/api/data' && req.method === 'PUT') {
    const body = await parseBody(req);
    if (body) {
      const current = readDataFile();
      // 保留内部字段
      current._pin = current._pin || '1234';
      // 只保存 homework 字段，不覆盖 _pin
      for (const key of Object.keys(body)) {
        current[key] = body[key];
      }
      writeDataFile(current);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end('{"error":"invalid body"}');
    }
    return;
  }

  // API: 获取 PIN
  if (pathname === '/api/pin' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ pin: readPin() }));
    return;
  }

  // API: 修改 PIN
  if (pathname === '/api/pin' && req.method === 'PUT') {
    const body = await parseBody(req);
    if (body && body.pin) {
      writePin(body.pin);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end('{"error":"pin required"}');
    }
    return;
  }

  // 静态文件
  let filePath;
  if (pathname === '/' || pathname === '/homework.html') {
    filePath = HTML_FILE;
  } else {
    filePath = path.join(__dirname, pathname);
  }

  // 安全检查：只服务 outputs 目录下的文件
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved)) {
    // 回退到首页
    res.writeHead(302, { 'Location': '/' });
    res.end();
    return;
  }

  const ext = path.extname(resolved);
  const contentType = MIME[ext] || 'application/octet-stream';
  try {
    const content = fs.readFileSync(resolved);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch (e) {
    res.writeHead(500);
    res.end('Server error');
  }
}

// ---------- 启动 ----------
const server = http.createServer(handleRequest);

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('\n========================================');
  console.log('  每日作业 - 服务器已启动');
  console.log('========================================\n');
  console.log(`  本机访问:  http://localhost:${PORT}`);
  ips.forEach(ip => {
    console.log(`  手机访问:  http://${ip}:${PORT}`);
  });
  console.log('\n  在同一 WiFi 下，手机浏览器打开上面的地址即可');
  console.log('  妈妈和孩子可以同时使用，数据实时共享\n');
  console.log(`  数据文件: ${DATA_FILE}`);
  console.log('========================================\n');
});
