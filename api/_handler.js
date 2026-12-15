import { createApp } from '../server/app.js';
import { config } from '../server/config.js';
import { ensureSeed } from '../server/seed.js';

const app = createApp();
let ready = null;

function initialize() {
  if (!ready) {
    ready = (config.seed.onStart ? ensureSeed({ quiet: true }) : Promise.resolve())
      .catch((error) => {
        ready = null;
        throw error;
      });
  }
  return ready;
}

export default async function handler(req, res) {
  try {
    await initialize();
  } catch (error) {
    console.error('[init]', error);
    res.status(503).json({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is unavailable.' }
    });
    return;
  }

  if (req.query?.path) {
    const rawPath = Array.isArray(req.query.path) ? req.query.path.join('/') : req.query.path;
    let path = String(rawPath);
    try { path = decodeURIComponent(path); } catch {}
    const queryIndex = String(req.url).indexOf('?');
    const search = queryIndex === -1 ? '' : String(req.url).slice(queryIndex);
    req.url = `/api/${path}${search}`;
  }

  return app(req, res);
}
