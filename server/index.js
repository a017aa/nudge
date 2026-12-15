import { createApp } from './app.js';
import { config } from './config.js';
import { closeDb } from './db.js';
import { ensureSeed } from './seed.js';

async function main() {
  if (config.seed.onStart) await ensureSeed({ quiet: false });

  const server = createApp().listen(config.port, config.host, () => {
    console.log(`Nudge ready → ${config.appUrl}`);
    console.log(`Database → ${config.databaseUrl.startsWith('file:') ? config.databaseUrl : 'remote libSQL'}`);
    if (!config.whatsappCloud.token) {
      console.log('WhatsApp Cloud API not configured — reminders will be simulated.');
    }
  });

  const shutdown = () => {
    server.close(() => {
      closeDb();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
