import { Router, type Response } from "express";
import {
  showDataDeletionInstructions,
  showPrivacyPolicy,
  showTermsOfService,
} from "../../controllers/legal/legal.controller.js";

export const legalRoutes = Router();

legalRoutes.get("/privacy-policy", (_request, response) => {
  sendLegalPage(response, showPrivacyPolicy());
});

legalRoutes.get("/terms-of-service", (_request, response) => {
  sendLegalPage(response, showTermsOfService());
});

legalRoutes.get("/data-deletion", (_request, response) => {
  sendLegalPage(response, showDataDeletionInstructions());
});

function sendLegalPage(response: Response, html: string) {
  response
    .set({
      "Cache-Control": "public, max-age=300",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
    })
    .status(200)
    .type("html")
    .send(html);
}
