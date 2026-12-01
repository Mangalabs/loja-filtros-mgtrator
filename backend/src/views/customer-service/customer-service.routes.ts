import { Router } from "express";
import { z } from "zod";
import {
  connectWhatsappChannelToMeta,
  indexWhatsappChannels,
  indexWhatsappConversations,
  indexWhatsappMessages,
  storeWhatsappChannel,
  showWhatsappMetaConfiguration,
} from "../../controllers/customer-service/customer-service.controller.js";
import { requireActiveBranchId } from "../../shared/auth/branch-context.js";
import {
  requireAdmin,
  requirePermission,
} from "../../shared/auth/authorization-middleware.js";

export const customerServiceRoutes = Router();

const cursorQuerySchema = z
  .object({
    beforeAt: z.coerce.date().optional(),
    beforeId: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(30),
  })
  .refine(
    ({ beforeAt, beforeId }) => Boolean(beforeAt) === Boolean(beforeId),
    "beforeAt e beforeId devem ser informados juntos.",
  );

const conversationsQuerySchema = cursorQuerySchema.and(
  z.object({
    channelId: z.uuid().optional(),
    status: z.enum(["OPEN", "CLOSED"]).optional(),
    search: z.string().trim().min(1).max(120).optional(),
  }),
);

const conversationParamsSchema = z.object({
  id: z.uuid(),
});

const channelParamsSchema = z.object({
  id: z.uuid(),
});

const channelSchema = z.object({
  phoneNumber: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .pipe(z.string().min(10).max(15)),
  displayName: z.string().trim().min(2).max(120),
});

const metaOnboardingSchema = z.object({
  code: z.string().trim().min(20).max(4096),
  providerPhoneNumberId: z.string().trim().regex(/^\d+$/).max(120),
  providerBusinessAccountId: z.string().trim().regex(/^\d+$/).max(120),
  isOnBizApp: z.literal(true),
});

customerServiceRoutes.use(
  "/customer-service",
  requirePermission("VIEW_WHATSAPP_CHATS"),
);

customerServiceRoutes.get(
  "/customer-service/channels",
  async (_request, response) => {
    response.status(200).json(
      await indexWhatsappChannels({
        branchId: requireActiveBranchId(response.locals),
      }),
    );
  },
);

customerServiceRoutes.post(
  "/customer-service/channels",
  requireAdmin,
  async (request, response) => {
    const input = channelSchema.parse(request.body);
    const result = await storeWhatsappChannel({
      branchId: requireActiveBranchId(response.locals),
      ...input,
    });

    response.status(201).json(result);
  },
);

customerServiceRoutes.get(
  "/customer-service/meta-configuration",
  requireAdmin,
  (_request, response) => {
    response.status(200).json(showWhatsappMetaConfiguration());
  },
);

customerServiceRoutes.post(
  "/customer-service/channels/:id/meta-onboarding",
  requireAdmin,
  async (request, response) => {
    const { id } = channelParamsSchema.parse(request.params);
    const input = metaOnboardingSchema.parse(request.body);

    response.status(200).json(
      await connectWhatsappChannelToMeta({
        branchId: requireActiveBranchId(response.locals),
        channelId: id,
        code: input.code,
        providerPhoneNumberId: input.providerPhoneNumberId,
        providerBusinessAccountId: input.providerBusinessAccountId,
      }),
    );
  },
);

customerServiceRoutes.get(
  "/customer-service/conversations",
  async (request, response) => {
    const query = conversationsQuerySchema.parse(request.query);

    response.status(200).json(
      await indexWhatsappConversations({
        branchId: requireActiveBranchId(response.locals),
        channelId: query.channelId,
        status: query.status,
        search: query.search,
        cursor: timelineCursor(query),
        limit: query.limit,
      }),
    );
  },
);

customerServiceRoutes.get(
  "/customer-service/conversations/:id/messages",
  async (request, response) => {
    const { id } = conversationParamsSchema.parse(request.params);
    const query = cursorQuerySchema.parse(request.query);

    response.status(200).json(
      await indexWhatsappMessages({
        branchId: requireActiveBranchId(response.locals),
        conversationId: id,
        cursor: timelineCursor(query),
        limit: query.limit,
      }),
    );
  },
);

function timelineCursor(input: { beforeAt?: Date; beforeId?: string }) {
  return input.beforeAt && input.beforeId
    ? { beforeAt: input.beforeAt, beforeId: input.beforeId }
    : undefined;
}
