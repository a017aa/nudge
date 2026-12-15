import { config } from './config.js';

const clients = new Set();

export function openEventStream(req, res) {
  if (config.isVercel) {
    res.status(501).json({
      error: { code: 'REALTIME_POLLING', message: 'This deployment uses polling for live updates.' }
    });
    return;
  }

  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');

  const client = { res };
  clients.add(client);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      // The connection is closing.
    }
  }, 20_000);
  heartbeat.unref?.();

  const cleanup = () => {
    clearInterval(heartbeat);
    clients.delete(client);
  };
  req.on('close', cleanup);
  res.on('close', cleanup);
}

export function broadcast(type) {
  const frame = `event: ${type}\ndata: {}\n\n`;
  for (const client of clients) {
    try {
      client.res.write(frame);
    } catch {
      clients.delete(client);
    }
  }
}
