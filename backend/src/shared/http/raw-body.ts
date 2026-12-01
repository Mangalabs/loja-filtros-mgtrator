import type { Request } from "express";

const rawBodyByRequest = new WeakMap<Request, Buffer>();

export function captureRawJsonBody(
  request: Request,
  _response: unknown,
  body: Buffer,
) {
  if (request.originalUrl.startsWith("/integrations/whatsapp/webhook")) {
    rawBodyByRequest.set(request, Buffer.from(body));
  }
}

export function getRawJsonBody(request: Request) {
  return rawBodyByRequest.get(request);
}
