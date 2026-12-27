#!/usr/bin/env node
'use strict';
/* 语文小书房 · 自建云端 + 静态站点服务器（零依赖，Node 18+）
 *
 * 用法：
 *   node server.js
 *   浏览器打开 http://localhost:8787/
 *   老师端「高级：使用自己的云端存储」里填：http://localhost:8787/kv/
 *   学生端「高级」里填同一个地址，再填同一个班级码即可互通。
 *
 * 数据保存在本目录的 cloud-data/ 文件夹（会自动创建），请定期备份这个文件夹，
 * 它和“设置与数据 → 导出 JSON”是两份互补的备份。
 *
 * 上线到公网：把本服务放在 HTTPS 反向代理之后（Caddy / Nginx / Cloudflare Tunnel 等），
 * 老师端和学生端填 https://你的域名/kv/ 。浏览器要求公网必须是 HTTPS 才能加密同步。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 8787);
const ROOT = __dirname;
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'cloud-data');
const MAX = 2 * 1024 * 1024; /* 单个值最大 2MB，足够装加密后的班级和学生记录 */

fs.mkdirSync(DATA, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function send(res, code, body, headers) {
  res.writeHead(code, Object.assign({ 'Cache-Control': 'no-store' }, headers || {}));
  res.end(body);
}

function keyOk(k) {
  return /^[A-Za-z0-9_-]{1,120}$/.test(k);
}

const server = http.createServer((req, res) => {
  let u;
  try { u = new URL(req.url, 'http://' + (req.headers.host || 'localhost')); }
  catch (e) { return send(res, 400, 'bad request'); }

  let pathname;
  try { pathname = decodeURIComponent(u.pathname); }
  catch (e) { return send(res, 400, 'bad path'); }

  if (req.method === 'OPTIONS') return send(res, 204, '', cors());

  /* ---------- 云端键值接口：/kv/ ---------- */
  if (pathname === '/kv' || pathname.startsWith('/kv/')) {
    const k = pathname.slice(3).replace(/^\/+/, '');

    /* 列出全部键（换行分隔），和 kvdb 的根路径一致 */
    if (req.method === 'GET' && !k) {
      let keys = [];
      try { keys = fs.readdirSync(DATA).filter(f => !f.startsWith('.') && !f.includes('.tmp-')); }
      catch (e) {}
      return send(res, 200, keys.join('\n'), Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, cors()));
    }

    if (!keyOk(k)) return send(res, 400, 'bad key', cors());
    const file = path.join(DATA, k);

    if (req.method === 'GET') {
      return fs.readFile(file, (err, buf) => {
        if (err) return send(res, 404, 'not found', cors());
        send(res, 200, buf, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, cors()));
      });
    }

    if (req.method === 'PUT') {
      let size = 0;
      let chunks = [];
      let over = false;
      req.on('data', c => {
        if (over) return;
        size += c.length;
        if (size > MAX) { over = true; req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => {
        if (over) return send(res, 413, 'too large', cors());
        const body = Buffer.concat(chunks);
        const tmp = file + '.tmp-' + process.pid + '-' + Date.now();
        fs.writeFile(tmp, body, err => {
          if (err) return send(res, 500, 'write error', cors());
          fs.rename(tmp, file, er => {
            if (er) return send(res, 500, 'rename error', cors());
            send(res, 200, 'ok', cors());
          });
        });
      });
      req.on('error', () => { if (!res.headersSent) send(res, 400, 'request error', cors()); });
      return;
    }

    if (req.method === 'DELETE') {
      return fs.unlink(file, () => send(res, 200, 'ok', cors()));
    }

    return send(res, 405, 'method not allowed', cors());
  }

  /* ---------- 静态文件（和打开 index.html 一样，只是变成了网址） ---------- */
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
  if (pathname === '/') pathname = '/index.html';
  const rel = path.normalize(pathname).replace(/^([/\\])+/, '');
  if (rel.split(/[\\/]/).some(p => p.startsWith('.'))) return send(res, 403, 'forbidden');
  if (rel === 'cloud-data' || rel.startsWith('cloud-data' + path.sep) || rel === 'server.js') return send(res, 403, 'forbidden');

  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT + path.sep)) return send(res, 403, 'forbidden');

  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found');
    const ext = path.extname(full).toLowerCase();
    let buf;
    try { buf = fs.readFileSync(full); }
    catch (e) { return send(res, 500, 'read error'); }
    send(res, 200, buf, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  });
});

server.listen(PORT, () => {
  console.log('语文小书房已启动：');
  console.log('  本机访问：http://localhost:' + PORT + '/');
  console.log('  云端接口（老师端/学生端“高级”里填）：http://localhost:' + PORT + '/kv/');
  console.log('  云端数据目录：' + DATA);
  console.log('  停止服务：Ctrl + C（数据不会丢失）');
});