const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const lan = process.argv.includes('--lan');
const port = lan ? 3001 : 3000;
const root = path.join(__dirname, 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg' };
// Demo API used by the API tests. In-memory only: data resets when the server restarts.
const plans = [
  { id: 'cut', name: 'Corte', price: 80, includedWeekdays: [1, 2, 3], payAsYouGoPrice: 35 },
  { id: 'cut-premium', name: 'Corte Premium', price: 100, includedWeekdays: [0, 1, 2, 3, 4, 5, 6], payAsYouGoPrice: 35 },
  { id: 'combo', name: 'Combo', price: 130, includedWeekdays: [1, 2, 3], payAsYouGoPrice: 60 },
  { id: 'combo-premium', name: 'Combo Premium', price: 160, includedWeekdays: [0, 1, 2, 3, 4, 5, 6], payAsYouGoPrice: 60 },
];
const bookings = new Map();
let nextBookingId = 1;

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') return sendJson(res, 200, { status: 'ok' });
  if (req.method === 'GET' && pathname === '/api/plans') return sendJson(res, 200, plans);

  if (req.method === 'POST' && pathname === '/api/bookings') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      let input;
      try { input = JSON.parse(raw || '{}'); } catch { return sendJson(res, 400, { error: 'Invalid JSON body' }); }
      const plan = plans.find(p => p.id === input.plan);
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') && !Number.isNaN(Date.parse(input.date + 'T00:00:00Z'));
      const validTime = /^([01]\d|2[0-3]):(00|30)$/.test(input.time || '');
      const errors = [];
      if (!plan) errors.push('plan');
      if (!validDate) errors.push('date');
      if (!validTime) errors.push('time');
      if (errors.length) return sendJson(res, 400, { error: 'Invalid fields', fields: errors });
      const weekday = new Date(input.date + 'T00:00:00Z').getUTCDay();
      const included = plan.includedWeekdays.includes(weekday);
      const booking = { id: nextBookingId++, plan: plan.id, date: input.date, time: input.time, included, price: included ? 0 : plan.payAsYouGoPrice };
      bookings.set(booking.id, booking);
      sendJson(res, 201, booking);
    });
    return;
  }

  const match = pathname.match(/^\/api\/bookings\/(\d+)$/);
  if (match && req.method === 'GET') {
    const booking = bookings.get(Number(match[1]));
    return booking ? sendJson(res, 200, booking) : sendJson(res, 404, { error: 'Booking not found' });
  }
  return sendJson(res, 404, { error: 'Not found' });
}

http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);
  const file = path.join(root, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); return res.end('Arquivo não encontrado'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Cortevia demo: http://127.0.0.1:${port}`);
  if (lan) {
    for (const addresses of Object.values(os.networkInterfaces())) {
      for (const address of addresses || []) {
        if (address.family === 'IPv4' && !address.internal) console.log(`Celular na mesma rede: http://${address.address}:${port}`);
      }
    }
  }
});