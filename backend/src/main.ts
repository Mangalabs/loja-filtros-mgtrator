import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { validateRuntimeConfiguration } from "./config/runtime-checks.js";
import { startWhatsappWebhookWorker } from "./controllers/customer-service/whatsapp-webhook-worker.js";

validateRuntimeConfiguration(env);

const app = createApp();

app.listen(env.port, env.host, () => {
  startWhatsappWebhookWorker();
  console.log(`Backend running on http://${env.host}:${env.port}`);
});
