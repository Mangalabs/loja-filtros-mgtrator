import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  parseMetaWhatsappWebhook,
  verifyMetaWebhookSignature,
} from "../integrations/whatsapp/meta-whatsapp-webhook.js";

describe("Meta WhatsApp webhook", () => {
  it("validates the exact raw request signature", () => {
    const appSecret = "meta-app-secret-for-test";
    const rawBody = Buffer.from('{"object":"whatsapp_business_account"}');
    const signature = `sha256=${createHmac("sha256", appSecret)
      .update(rawBody)
      .digest("hex")}`;

    assert.equal(
      verifyMetaWebhookSignature({ appSecret, rawBody, signature }),
      true,
    );
    assert.equal(
      verifyMetaWebhookSignature({
        appSecret,
        rawBody: Buffer.from(`${rawBody.toString()} `),
        signature,
      }),
      false,
    );
  });

  it("normalizes inbound messages, app echoes, and delivery statuses", () => {
    const result = parseMetaWhatsappWebhook({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-123",
          changes: [
            {
              field: "messages",
              value: {
                metadata: {
                  display_phone_number: "5563991012458",
                  phone_number_id: "phone-123",
                },
                contacts: [
                  {
                    profile: { name: "Cliente Teste" },
                    wa_id: "5563999991111",
                  },
                ],
                messages: [
                  {
                    from: "5563999991111",
                    id: "wamid.inbound",
                    timestamp: "1796040000",
                    type: "text",
                    text: { body: "Preciso de um filtro" },
                  },
                ],
                statuses: [
                  {
                    id: "wamid.outbound",
                    status: "delivered",
                  },
                ],
              },
            },
            {
              field: "smb_message_echoes",
              value: {
                metadata: {
                  display_phone_number: "5563991012458",
                  phone_number_id: "phone-123",
                },
                contacts: [
                  {
                    profile: { username: "cliente_teste" },
                    wa_id: "5563999991111",
                    user_id: "bsuid-cliente-1",
                  },
                ],
                message_echoes: [
                  {
                    from: "5563991012458",
                    to: "5563999991111",
                    to_user_id: "bsuid-cliente-1",
                    id: "wamid.echo",
                    timestamp: "1796040060",
                    type: "document",
                    document: {
                      id: "media-123",
                      filename: "orcamento.pdf",
                      mime_type: "application/pdf",
                      caption: "Segue o orçamento",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    assert.equal(result.messages.length, 2);
    assert.deepEqual(result.messages[0], {
      providerBusinessAccountId: "waba-123",
      providerPhoneNumberId: "phone-123",
      providerMessageId: "wamid.inbound",
      providerContactId: "5563999991111",
      contactName: "Cliente Teste",
      contactPhone: "5563999991111",
      direction: "INBOUND",
      messageType: "TEXT",
      status: "RECEIVED",
      historical: false,
      textBody: "Preciso de um filtro",
      providerMediaId: null,
      mediaFilename: null,
      mediaMimeType: null,
      occurredAt: new Date("2026-11-30T12:00:00.000Z"),
    });
    assert.equal(result.messages[1]?.direction, "OUTBOUND");
    assert.equal(result.messages[1]?.providerContactId, "bsuid-cliente-1");
    assert.equal(result.messages[1]?.contactName, "cliente_teste");
    assert.equal(result.messages[1]?.contactPhone, "5563999991111");
    assert.equal(result.messages[1]?.messageType, "DOCUMENT");
    assert.equal(result.messages[1]?.mediaFilename, "orcamento.pdf");
    assert.deepEqual(result.statuses, [
      { providerMessageId: "wamid.outbound", status: "DELIVERED" },
    ]);
  });

  it("accepts unrelated Meta events without trying to ingest them", () => {
    const result = parseMetaWhatsappWebhook({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-123",
          changes: [
            {
              field: "account_update",
              value: {
                event: "PARTNER_ADDED",
                waba_info: { waba_id: "waba-123" },
              },
            },
          ],
        },
      ],
    });

    assert.deepEqual(result, {
      messages: [],
      statuses: [],
      contacts: [],
      historySyncs: [],
      channelEvents: [],
    });
  });

  it("normalizes historical threads, contacts, and synchronization progress", () => {
    const result = parseMetaWhatsappWebhook({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-123",
          changes: [
            {
              field: "smb_app_state_sync",
              value: {
                metadata: {
                  display_phone_number: "5563991012458",
                  phone_number_id: "phone-123",
                },
                state_sync: [
                  {
                    type: "contact",
                    action: "add",
                    contact: {
                      full_name: "Cliente Histórico",
                      phone_number: "5563999991111",
                      user_id: "bsuid-1",
                    },
                    metadata: { timestamp: "1796040000" },
                  },
                ],
              },
            },
            {
              field: "history",
              value: {
                metadata: {
                  display_phone_number: "5563991012458",
                  phone_number_id: "phone-123",
                },
                history: [
                  {
                    metadata: { phase: 0, chunk_order: 1, progress: 100 },
                    threads: [
                      {
                        id: "5563999991111",
                        context: {
                          wa_id: "5563999991111",
                          user_id: "bsuid-1",
                        },
                        messages: [
                          {
                            from: "5563991012458",
                            to: "5563999991111",
                            id: "wamid.history",
                            timestamp: "1796040060",
                            type: "text",
                            text: { body: "Mensagem antiga" },
                            history_context: { status: "read" },
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    assert.equal(result.contacts[0]?.providerContactId, "bsuid-1");
    assert.equal(result.contacts[0]?.fullName, "Cliente Histórico");
    assert.equal(result.messages[0]?.direction, "OUTBOUND");
    assert.equal(result.messages[0]?.status, "READ");
    assert.equal(result.messages[0]?.historical, true);
    assert.deepEqual(result.historySyncs, [
      {
        providerPhoneNumberId: "phone-123",
        status: "COMPLETED",
        progress: 100,
      },
    ]);
  });

  it("keeps a declined history synchronization from being overwritten by progress", () => {
    const result = parseMetaWhatsappWebhook({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-123",
          changes: [
            {
              field: "history",
              value: {
                metadata: {
                  display_phone_number: "5563991012458",
                  phone_number_id: "phone-123",
                },
                history: [
                  {
                    metadata: { phase: 0, chunk_order: 1, progress: 10 },
                    errors: [{ code: 2593109 }],
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    assert.deepEqual(result.historySyncs, [
      {
        providerPhoneNumberId: "phone-123",
        status: "DECLINED",
        progress: 0,
      },
    ]);
  });
});
