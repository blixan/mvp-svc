const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const url = require('url');
const { setWsClients } = require('../modules/emergency/controller');

const clients = new Map(); // key: "role:id", value: ws

function initWebSocket(server) {
  const wss = new WebSocket.Server({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    try {
      const { query: qs } = url.parse(req.url, true);
      const token = qs.token;

      if (!token) return ws.close(4001, 'No token');

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const clientKey = `${decoded.role}:${decoded.userId}`;

      clients.set(clientKey, ws);
      setWsClients(clients);

      console.log(`🔌 WS connected: ${clientKey}`);

      ws.send(JSON.stringify({ type: 'CONNECTED', message: 'WebSocket connected to Blixan', clientKey }));

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data);
          handleMessage(ws, decoded, msg, clients);
        } catch {
          ws.send(JSON.stringify({ type: 'ERROR', message: 'Invalid JSON' }));
        }
      });

      ws.on('close', () => {
        clients.delete(clientKey);
        setWsClients(clients);
        console.log(`🔌 WS disconnected: ${clientKey}`);
      });

      ws.on('error', (err) => console.error('WS error:', err));

      // Heartbeat
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });

    } catch (err) {
      ws.close(4001, 'Invalid token');
    }
  });

  // Ping all clients every 30s to keep alive
  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(interval));

  console.log('✅ WebSocket server initialized');
  return wss;
}

function handleMessage(ws, user, msg, clients) {
  switch (msg.type) {
    case 'PING':
      ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date() }));
      break;

    case 'LOCATION_UPDATE':
      // Broadcast ambulance location to all hospital admins
      if (user.role === 'ambulance') {
        const payload = JSON.stringify({
          type: 'AMBULANCE_LOCATION',
          ambulanceUserId: user.userId,
          latitude: msg.latitude,
          longitude: msg.longitude,
          timestamp: new Date(),
        });
        clients.forEach((client, key) => {
          if (key.startsWith('hospital_admin:') && client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        });
      }
      break;

    case 'SOS_UPDATE':
      // Broadcast SOS status update to patient
      if (['ambulance', 'hospital_admin', 'doctor'].includes(user.role)) {
        const patientKey = `patient:${msg.patientId}`;
        const patientWs = clients.get(patientKey);
        if (patientWs?.readyState === WebSocket.OPEN) {
          patientWs.send(JSON.stringify({
            type: 'SOS_STATUS_UPDATE',
            sosId: msg.sosId,
            status: msg.status,
            message: msg.message,
            timestamp: new Date(),
          }));
        }
      }
      break;

    default:
      ws.send(JSON.stringify({ type: 'ERROR', message: `Unknown message type: ${msg.type}` }));
  }
}

module.exports = { initWebSocket, clients };