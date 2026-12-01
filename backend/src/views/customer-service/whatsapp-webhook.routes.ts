import { Router } from "express";
import { z } from "zod";
import {
  receiveWhatsappWebhook,
  verifyWhatsappWebhook,
} from "../../controllers/customer-service/whatsapp-webhook.controller.js";
import { getRawJsonBody } from "../../shared/http/raw-body.js";

export const whatsappWebhookRoutes = Router();

const verificationQuerySchema = z.object({
  "hub.mode": z.string().min(1).max(40),
  "hub.verify_token": z.string().min(1).max(500),
  "hub.challenge": z.string().min(1).max(500),
});

whatsappWebhookRoutes.get(
  "/integrations/whatsapp/webhook",
  (request, response) => {
    const query = verificationQuerySchema.parse(request.query);
    const challenge = verifyWhatsappWebhook({
      mode: query["hub.mode"],
      token: query["hub.verify_token"],
      challenge: query["hub.challenge"],
    });

    response.status(200).type("text/plain").send(challenge);
  },
);

whatsappWebhookRoutes.post(
  "/integrations/whatsapp/webhook",
  async (request, response) => {
    response.status(200).json({
      code: 200,
      status: "success",
      data: await receiveWhatsappWebhook({
        payload: request.body,
        rawBody: getRawJsonBody(request),
        signature: request.get("x-hub-signature-256"),
      }),
    });
  },
);
