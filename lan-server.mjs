import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_PORT = 4310;
const MAX_PLAYERS = 4;
const MAX_ROOMS = 24;
const MAX_STATE_BYTES = 256 * 1024;
const SMALL_BODY_BYTES = 4096;
const HEARTBEAT_MS = 12000;
const ASSET_ROOT = new URL('./', import.meta.url);
const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

function ipv4Interfaces() {
  return Object.values(networkInterfaces()).flat().filter(address => (
    address && !address.internal && (address.family === 'IPv4' || address.family === 4)
  ));
}

function ipv4Number(address) {
  if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(address ?? '')) return null;
  const parts = address.split('.').map(Number);
  if (parts.some(part => part > 255)) return null;
  return parts.reduce((value, part) => (value << 8) | part, 0) >>> 0;
}

function isLocalAddress(address, interfaces) {
  const peer = ipv4Number(address?.replace(/^::ffff:/, ''));
  if (peer === null) return false;
  if (peer >>> 24 === 127) return true;
  return interfaces.some(({ address: local, netmask }) => {
    const network = ipv4Number(local), mask = ipv4Number(netmask);
    return network !== null && mask !== null && mask !== 0 && (peer & mask) === (network & mask);
  });
}

function getUrls(interfaces, port) {
  return [...new Set(interfaces.map(({ address }) => `http://${address}:${port}`))];
}

function originFor(request, interfaces) {
  const match = /^(localhost|(?:\d{1,3}\.){3}\d{1,3})(?::(\d{1,5}))?$/i.exec(request.headers.host ?? '');
  if (!match || Number(match[2] ?? 80) !== request.socket.localPort) return null;
  const hostname = match[1].toLowerCase();
  if (hostname !== 'localhost' && hostname !== '127.0.0.1' && !interfaces.some(entry => entry.address === hostname)) return null;
  return new URL(`http://${request.headers.host}`).origin;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    ...PRIVATE_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  response.end(body);
}

function readJSON(request, limit) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
    request.resume();
    throw new HttpError(415, '请求必须使用 JSON。');
  }
  if (Number(request.headers['content-length']) > limit) {
    request.resume();
    throw new HttpError(413, '请求内容过大。');
  }
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [];
    request.on('data', chunk => {
      if (chunks === null) return;
      size += chunk.length;
      if (size > limit) {
        chunks = null;
        reject(new HttpError(413, '请求内容过大。'));
        return;
      }
      chunks.push(chunk);
    });
    request.once('error', reject);
    request.once('aborted', () => reject(new HttpError(400, '请求中断。')));
    request.once('end', () => {
      if (chunks === null) return;
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!isObject(value)) throw new Error();
        resolve(value);
      } catch {
        reject(new HttpError(400, '请发送有效的 JSON 对象。'));
      }
    });
  });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function limited(bucket, key, maximum, periodMs) {
  const now = Date.now();
  let window = bucket.get(key);
  if (!window || window.until <= now) {
    window = { count: 0, until: now + periodMs };
    bucket.set(key, window);
  }
  if (++window.count > maximum) throw new HttpError(429, '操作太频繁，请稍后再试。');
}

function readNickname(name) {
  const value = typeof name === 'string' ? name.trim() : '';
  if (!value || [...value].length > 24 || /[\p{Cc}\p{Cf}]/u.test(value)) {
    throw new HttpError(400, '请输入 1–24 个字符的昵称。');
  }
  return value;
}

function roomInfo(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    players: [...room.players.values()].map(({ id, name, stream }) => ({ id, name, connected: Boolean(stream) })),
    started: room.started
  };
}

function sendEvent(stream, name, value) {
  if (!stream || stream.destroyed || stream.writableEnded) return;
  if (stream.writableLength > MAX_STATE_BYTES * 2) {
    stream.destroy();
    return;
  }
  stream.write(`event: ${name}\ndata: ${JSON.stringify(value)}\n\n`);
}

export async function createLanServer({
  assetRoot = ASSET_ROOT,
  connectGraceMs = 40000,
  disconnectGraceMs = 12000
} = {}) {
  const [page, ui, client] = await Promise.all([
    readFile(new URL('index.html', assetRoot), 'utf8'),
    readFile(new URL('lan-ui.js', assetRoot)),
    readFile(new URL('lan.js', assetRoot))
  ]);
  const bodyEnd = page.lastIndexOf('</body>');
  if (bodyEnd < 0) throw new Error('index.html 缺少 </body>。');
  const scripts = '<script src="/lan-ui.js"></script><script src="/lan.js"></script>\n';
  const html = Buffer.from(page.slice(0, bodyEnd) + scripts + page.slice(bodyEnd));
  const files = new Map([
    ['/', ['text/html; charset=utf-8', html]],
    ['/index.html', ['text/html; charset=utf-8', html]],
    ['/lan-ui.js', ['text/javascript; charset=utf-8', ui]],
    ['/lan.js', ['text/javascript; charset=utf-8', client]]
  ]);
  const interfaces = ipv4Interfaces();
  const rooms = new Map(), playersByToken = new Map(), publicRates = new Map();

  function broadcastLobby(room) {
    const info = roomInfo(room);
    for (const player of room.players.values()) sendEvent(player.stream, 'lobby', info);
  }

  function removePlayer(player) {
    clearTimeout(player.expire);
    playersByToken.delete(player.token);
    player.room.players.delete(player.id);
    const stream = player.stream;
    player.stream = null;
    if (stream && !stream.writableEnded) stream.end();
  }

  function leave(player, message) {
    if (!playersByToken.has(player.token)) return;
    const { room } = player;
    if (player.id === room.hostId) {
      rooms.delete(room.code);
      for (const peer of room.players.values()) {
        if (peer !== player) sendEvent(peer.stream, 'closed', { message });
        removePlayer(peer);
      }
      return;
    }
    removePlayer(player);
    broadcastLobby(room);
  }

  function expirePlayerAfter(player, delay, message) {
    clearTimeout(player.expire);
    player.expire = setTimeout(() => leave(player, message), delay);
    player.expire.unref();
  }

  function addPlayer(room, name) {
    const player = {
      id: randomUUID(),
      name: readNickname(name),
      token: randomBytes(24).toString('base64url'),
      room,
      stream: null,
      expire: null,
      rates: new Map()
    };
    room.players.set(player.id, player);
    playersByToken.set(player.token, player);
    expirePlayerAfter(player, connectGraceMs, '房主未连接，房间已关闭。');
    return player;
  }

  function authenticate(token) {
    const player = typeof token === 'string' ? playersByToken.get(token) : null;
    if (!player) throw new HttpError(401, '房间连接已失效，请重新加入。');
    return player;
  }

  function attachEvents(response, player) {
    limited(player.rates, 'events', 12, 10000);
    clearTimeout(player.expire);
    const previous = player.stream;
    player.stream = response;
    if (previous) previous.end();
    response.writeHead(200, {
      ...PRIVATE_HEADERS,
      'Content-Type': 'text/event-stream; charset=utf-8',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    response.flushHeaders();
    response.write('retry: 2500\n\n');
    response.on('close', () => {
      if (player.stream !== response) return;
      player.stream = null;
      broadcastLobby(player.room);
      expirePlayerAfter(player, disconnectGraceMs, '房主已断开，房间已关闭。');
    });
    broadcastLobby(player.room);
    if (player.id !== player.room.hostId && player.room.started && player.room.state) {
      sendEvent(response, 'state', player.room.state);
    }
  }

  const endpoints = new Set([
    '/api/room/create', '/api/room/join', '/api/input', '/api/state', '/api/start', '/api/leave'
  ]);
  const server = createServer({
    headersTimeout: 8000,
    requestTimeout: 10000,
    maxHeaderSize: 8192
  }, async (request, response) => {
    try {
      const origin = originFor(request, interfaces);
      if (!origin || !isLocalAddress(request.socket.remoteAddress, interfaces)) {
        throw new HttpError(403, '请从本机或同一局域网访问。');
      }
      if (request.headers.origin && request.headers.origin !== origin) {
        throw new HttpError(403, '请在游戏所在的页面连接房间。');
      }
      if (!request.url?.startsWith('/') || request.url.startsWith('//')) {
        throw new HttpError(400, '无效的请求地址。');
      }
      const url = new URL(request.url, origin);
      const route = url.pathname;
      if ((request.method === 'GET' || request.method === 'HEAD') && files.has(route)) {
        const [type, body] = files.get(route);
        response.writeHead(200, { ...PRIVATE_HEADERS, 'Content-Type': type, 'Content-Length': body.length });
        response.end(request.method === 'HEAD' ? undefined : body);
        return;
      }
      if (request.method === 'GET' && route === '/api/info') {
        json(response, 200, { addresses: getUrls(interfaces, request.socket.localPort) });
        return;
      }
      if (request.method === 'GET' && route === '/api/events') {
        attachEvents(response, authenticate(url.searchParams.get('token')));
        return;
      }
      if (request.method !== 'POST' || !endpoints.has(route)) {
        throw new HttpError(404, '找不到这个页面。');
      }
      const body = await readJSON(request, route === '/api/state' ? MAX_STATE_BYTES : SMALL_BODY_BYTES);
      if (route === '/api/room/create' || route === '/api/room/join') {
        limited(publicRates, request.socket.remoteAddress, 24, 15000);
        if (route === '/api/room/create') {
          if (rooms.size >= MAX_ROOMS) throw new HttpError(429, '当前房间数量已满。');
          let code;
          do { code = String(randomInt(100000, 1000000)); } while (rooms.has(code));
          const room = { code, hostId: null, players: new Map(), started: false, state: null };
          const player = addPlayer(room, body.name);
          room.hostId = player.id;
          rooms.set(code, room);
          json(response, 201, { ...roomInfo(room), id: player.id, token: player.token });
          return;
        }
        const code = typeof body.code === 'string' ? body.code.trim() : '';
        const room = /^\d{6}$/.test(code) ? rooms.get(code) : null;
        if (!room) throw new HttpError(404, '房间不存在，请检查六位房间码。');
        if (room.started) throw new HttpError(409, '本局已经开始，请等房主返回大厅。');
        if (room.players.size >= MAX_PLAYERS) throw new HttpError(409, '房间最多容纳 4 人。');
        const player = addPlayer(room, body.name);
        broadcastLobby(room);
        json(response, 200, { ...roomInfo(room), id: player.id, token: player.token });
        return;
      }

      const player = authenticate(body.token);
      const { room } = player;
      const host = player.id === room.hostId;
      if (route === '/api/input') {
        if (host || !room.started) throw new HttpError(409, '当前无法转发玩家操作。');
        if (!isObject(body.input)) throw new HttpError(400, '缺少有效的玩家操作。');
        limited(player.rates, 'input', 70, 1000);
        sendEvent(room.players.get(room.hostId)?.stream, 'input', { id: player.id, input: body.input });
      } else if (route === '/api/state') {
        if (!host) throw new HttpError(403, '只有房主可以同步战局。');
        if (!room.started) throw new HttpError(409, '战局尚未开始。');
        if (!isObject(body.state)) throw new HttpError(400, '缺少有效的战局数据。');
        limited(player.rates, 'state', 36, 1000);
        room.state = body.state;
        for (const peer of room.players.values()) {
          if (peer !== player) sendEvent(peer.stream, 'state', room.state);
        }
      } else if (route === '/api/start') {
        if (!host) throw new HttpError(403, '只有房主可以开始或结束战局。');
        if (body.started !== undefined && typeof body.started !== 'boolean') {
          throw new HttpError(400, '战局状态无效。');
        }
        limited(player.rates, 'start', 12, 10000);
        const started = body.started ?? true;
        if (room.started !== started) {
          room.started = started;
          room.state = null;
          broadcastLobby(room);
        }
      } else if (route === '/api/leave') {
        leave(player, '房主离开，房间已关闭。');
      }
      json(response, 200, { ok: true });
    } catch (error) {
      if (response.headersSent || response.destroyed) {
        response.destroy();
      } else {
        request.resume();
        json(response, error instanceof HttpError ? error.status : 500,
          { error: error instanceof HttpError ? error.message : '局域网服务发生错误。' });
      }
    }
  });
  server.maxConnections = 144;
  const heartbeat = setInterval(() => {
    for (const player of playersByToken.values()) {
      const stream = player.stream;
      if (!stream || stream.destroyed || stream.writableEnded) continue;
      if (stream.writableLength > MAX_STATE_BYTES * 2) stream.destroy();
      else stream.write(': keep-alive\n\n');
    }
    const now = Date.now();
    for (const [address, window] of publicRates) if (window.until < now) publicRates.delete(address);
  }, HEARTBEAT_MS);
  heartbeat.unref();
  server.once('close', () => {
    clearInterval(heartbeat);
    for (const player of playersByToken.values()) clearTimeout(player.expire);
  });
  return server;
}

async function run() {
  const port = Number(process.argv[2] ?? process.env.PORT ?? DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('端口须为 1–65535 之间的整数。');
  const server = await createLanServer();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? `端口 ${port} 正在使用，请传入另一个端口。` : error.message);
    process.exitCode = 1;
  });
  server.listen(port, '0.0.0.0', () => {
    console.log(`Nightshift Foundry LAN · http://localhost:${port}`);
    const addresses = getUrls(ipv4Interfaces(), port);
    if (addresses.length) console.log(`同一局域网的玩家可打开：\n${addresses.join('\n')}`);
    else console.log('尚未找到可供其他设备访问的局域网 IPv4 地址。');
    console.log('进入游戏的「局域网联机」创建房间，再把地址和六位房间码发给同伴。');
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(process.argv[1]))) {
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
