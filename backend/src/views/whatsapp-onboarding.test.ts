import assert from "node:assert/strict";
import { it } from "node:test";
import {
  authorizeMetaWhatsappBusinessApp,
  requestMetaWhatsappBusinessAppSync,
} from "../integrations/whatsapp/meta-whatsapp-onboarding.js";
import { AppError } from "../shared/errors/app-error.js";

it("validates a coexistence number and subscribes the app to its webhooks", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: URL; authorization?: string; method?: string }> =
    [];

  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    requests.push({
      url,
      authorization: new Headers(init?.headers).get("authorization") ?? undefined,
      method: init?.method,
    });

    if (url.pathname.endsWith("/oauth/access_token")) {
      return Response.json({ access_token: "temporary-business-token" });
    }

    if (url.pathname.endsWith("/123456789")) {
      return Response.json({
        id: "123456789",
        display_phone_number: "+55 63 99101-2458",
        is_on_biz_app: true,
        platform_type: "CLOUD_API",
      });
    }

    return Response.json({ success: true });
  }) as typeof fetch;

  try {
    const result = await authorizeMetaWhatsappBusinessApp({
      graphApiVersion: "v27.0",
      appId: "meta-app-id",
      appSecret: "meta-app-secret",
      code: "single-use-authorization-code",
      providerPhoneNumberId: "123456789",
      providerBusinessAccountId: "987654321",
      expectedPhoneNumber: "5563991012458",
    });

    assert.deepEqual(result, {
      accessToken: "temporary-business-token",
      providerPhoneNumberId: "123456789",
      providerBusinessAccountId: "987654321",
    });
    assert.equal(requests.length, 3);
    assert.equal(
      requests[0]?.url.pathname,
      "/v27.0/oauth/access_token",
    );
    assert.equal(requests[0]?.url.searchParams.get("client_id"), "meta-app-id");
    assert.equal(requests[0]?.authorization, undefined);
    assert.equal(requests[1]?.authorization, "Bearer temporary-business-token");
    assert.equal(requests[2]?.url.pathname, "/v27.0/987654321/subscribed_apps");
    assert.equal(requests[2]?.method, "POST");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

it("does not connect a different phone returned by Meta", async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input) => {
    const url = new URL(String(input));

    if (url.pathname.endsWith("/oauth/access_token")) {
      return Response.json({ access_token: "temporary-business-token" });
    }

    return Response.json({
      id: "123456789",
      display_phone_number: "+55 63 99999-0000",
      is_on_biz_app: true,
      platform_type: "CLOUD_API",
    });
  }) as typeof fetch;

  try {
    await assert.rejects(
      authorizeMetaWhatsappBusinessApp({
        graphApiVersion: "v27.0",
        appId: "meta-app-id",
        appSecret: "meta-app-secret",
        code: "single-use-authorization-code",
        providerPhoneNumberId: "123456789",
        providerBusinessAccountId: "987654321",
        expectedPhoneNumber: "5563991012458",
      }),
      (error: unknown) =>
        error instanceof AppError &&
        error.statusCode === 409 &&
        error.message.includes("nao corresponde"),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

it("starts contact and history synchronization immediately after onboarding", async () => {
  const originalFetch = globalThis.fetch;
  const syncTypes: string[] = [];

  globalThis.fetch = (async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { sync_type: string };
    syncTypes.push(body.sync_type);
    return Response.json({
      messaging_product: "whatsapp",
      request_id: `request-${body.sync_type}`,
    });
  }) as typeof fetch;

  try {
    const result = await requestMetaWhatsappBusinessAppSync({
      graphApiVersion: "v27.0",
      accessToken: "temporary-business-token",
      providerPhoneNumberId: "123456789",
      syncContacts: true,
      syncHistory: true,
    });

    assert.deepEqual(syncTypes.sort(), ["history", "smb_app_state_sync"]);
    assert.deepEqual(result, {
      contactsSyncRequestId: "request-smb_app_state_sync",
      historySyncRequestId: "request-history",
      contactsSyncFailed: false,
      historySyncFailed: false,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
