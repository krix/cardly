import { config } from './config';
import { createApp } from './app';

const app = createApp();

const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.info(
    `Cardly API läuft auf http://localhost:${config.PORT} | Vision: ${config.visionMode} | Preise: ${config.pricingMode}`,
  );
  if (!config.isProduction) {
    console.info('Vite-Client: http://localhost:5173');
  }
  if (config.visionMode === 'demo') {
    console.warn('Hinweis: Kein Vision-API-Key gesetzt – Bilderkennung läuft im Demo-Modus.');
  }
  if (config.pricingMode === 'demo') {
    console.warn('Hinweis: Keine eBay-Zugangsdaten – Preisabfrage läuft mit Demo-Daten.');
  }
});

function shutdown(signal: string) {
  console.info(`${signal} empfangen – Server wird beendet.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
