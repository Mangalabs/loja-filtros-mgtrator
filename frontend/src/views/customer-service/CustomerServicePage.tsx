import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import { MessageCircle, Phone, RefreshCw, Search, UserRound } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  apiGet,
  apiPost,
  type ApiResult,
  type TimelinePage,
  type WhatsappChannel,
  type WhatsappConversation,
  type WhatsappMessage,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";
import { EmptyState, PageHeader, PagePanel } from "../../components/layout";
import { formatDateTime } from "../../utils/format";

type TimelineCursor = TimelinePage<unknown>["nextCursor"];

type MetaConfiguration = {
  enabled: boolean;
  appId: string | null;
  embeddedSignupConfigId: string | null;
  graphApiVersion: string;
};

type MetaSignupSession = {
  phoneNumberId: string;
  businessAccountId: string;
  isOnBizApp: true;
};

export function CustomerServicePage({
  activeBranchId,
}: {
  activeBranchId: string;
}) {
  const { user } = useAuth();
  const [channels, setChannels] = useState<WhatsappChannel[]>([]);
  const [conversations, setConversations] = useState<WhatsappConversation[]>([]);
  const [conversationCursor, setConversationCursor] =
    useState<TimelineCursor>(null);
  const [selectedConversationId, setSelectedConversationId] =
    useState<string>();
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [messageCursor, setMessageCursor] = useState<TimelineCursor>(null);
  const [channelId, setChannelId] = useState("");
  const [status, setStatus] = useState<"" | "OPEN" | "CLOSED">("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingMoreConversations, setLoadingMoreConversations] =
    useState(false);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [error, setError] = useState("");

  const selectedConversation = useMemo(
    () =>
      conversations.find(
        (conversation) => conversation.id === selectedConversationId,
      ),
    [conversations, selectedConversationId],
  );

  const loadConversations = useCallback(async () => {
    if (!activeBranchId) {
      setChannels([]);
      setConversations([]);
      setSelectedConversationId(undefined);
      return;
    }

    setLoadingConversations(true);
    setError("");

    try {
      const [channelResult, conversationResult] = await Promise.all([
        apiGet<ApiResult<WhatsappChannel[]>>("/customer-service/channels"),
        apiGet<ApiResult<TimelinePage<WhatsappConversation>>>(
          conversationPath({ channelId, search, status }),
        ),
      ]);

      setChannels(channelResult.data);
      setConversations(conversationResult.data.items);
      setConversationCursor(conversationResult.data.nextCursor);
      setSelectedConversationId((currentId) => {
        if (
          currentId &&
          conversationResult.data.items.some(
            (conversation) => conversation.id === currentId,
          )
        ) {
          return currentId;
        }

        return conversationResult.data.items[0]?.id;
      });
    } catch (loadError) {
      setChannels([]);
      setConversations([]);
      setSelectedConversationId(undefined);
      setError(errorMessage(loadError));
    } finally {
      setLoadingConversations(false);
    }
  }, [activeBranchId, channelId, search, status]);

  useEffect(() => {
    setChannels([]);
    setConversations([]);
    setConversationCursor(null);
    setSelectedConversationId(undefined);
    setMessages([]);
    setMessageCursor(null);
    setError("");
  }, [activeBranchId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([]);
      setMessageCursor(null);
      return;
    }

    let current = true;
    setLoadingMessages(true);
    setError("");

    void apiGet<ApiResult<TimelinePage<WhatsappMessage>>>(
      `/customer-service/conversations/${selectedConversationId}/messages?limit=40`,
    )
      .then((result) => {
        if (!current) {
          return;
        }

        setMessages(result.data.items);
        setMessageCursor(result.data.nextCursor);
      })
      .catch((loadError: unknown) => {
        if (current) {
          setMessages([]);
          setMessageCursor(null);
          setError(errorMessage(loadError));
        }
      })
      .finally(() => {
        if (current) {
          setLoadingMessages(false);
        }
      });

    return () => {
      current = false;
    };
  }, [selectedConversationId]);

  async function loadMoreConversations() {
    if (!conversationCursor || loadingMoreConversations) {
      return;
    }

    setLoadingMoreConversations(true);
    setError("");

    try {
      const result = await apiGet<
        ApiResult<TimelinePage<WhatsappConversation>>
      >(
        conversationPath({
          channelId,
          cursor: conversationCursor,
          search,
          status,
        }),
      );

      setConversations((current) => [...current, ...result.data.items]);
      setConversationCursor(result.data.nextCursor);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoadingMoreConversations(false);
    }
  }

  async function loadOlderMessages() {
    if (
      !selectedConversationId ||
      !messageCursor ||
      loadingOlderMessages
    ) {
      return;
    }

    setLoadingOlderMessages(true);
    setError("");

    try {
      const params = cursorParams(messageCursor);
      params.set("limit", "40");
      const result = await apiGet<ApiResult<TimelinePage<WhatsappMessage>>>(
        `/customer-service/conversations/${selectedConversationId}/messages?${params.toString()}`,
      );

      setMessages((current) => [...result.data.items, ...current]);
      setMessageCursor(result.data.nextCursor);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoadingOlderMessages(false);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
  }

  if (!activeBranchId) {
    return (
      <PagePanel wide>
        <PageHeader
          description="Selecione uma filial para visualizar os números e atendimentos."
          title="Central de atendimento"
        />
        <Alert severity="info" variant="outlined">
          Nenhuma filial ativa foi selecionada.
        </Alert>
      </PagePanel>
    );
  }

  return (
    <PagePanel className="overflow-hidden" wide>
      <PageHeader
        actions={
          <Button
            disabled={loadingConversations}
            startIcon={<RefreshCw size={17} />}
            variant="outlined"
            onClick={() => void loadConversations()}
          >
            Atualizar conversas
          </Button>
        }
        description="Visualização compartilhada dos números comerciais conectados à filial."
        title="Central de atendimento"
      />

      {error ? (
        <Alert className="mb-4" severity="error" variant="outlined">
          {error}
        </Alert>
      ) : null}

      {user?.role === "ADMIN" ? (
        <ChannelSetupPanel
          channels={channels}
          loading={loadingConversations}
          onSaved={loadConversations}
        />
      ) : null}

      {!loadingConversations && channels.length === 0 ? (
        <div className="grid gap-4">
          <Alert severity="info" variant="outlined">
            Cadastre o número comercial acima e conclua a conexão oficial com a
            Meta para receber as conversas nesta filial.
          </Alert>
          <EmptyState message="Nenhum telefone de atendimento foi conectado nesta filial." />
        </div>
      ) : (
        <div className="grid min-h-[560px] overflow-hidden rounded-xl border border-[#dfe5e1] bg-[#fbfcfb] lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
          <section className="grid min-h-0 content-start border-b border-[#dfe5e1] bg-white lg:border-b-0 lg:border-r">
            <form
              className="grid gap-3 border-b border-[#e4e9e5] p-3"
              onSubmit={submitSearch}
            >
              <div className="flex gap-2">
                <TextField
                  fullWidth
                  label="Pesquisar conversa"
                  placeholder="Cliente ou telefone"
                  size="small"
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                />
                <Button aria-label="Pesquisar" type="submit" variant="contained">
                  <Search size={18} />
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <TextField
                  label="Telefone"
                  select
                  size="small"
                  value={channelId}
                  onChange={(event) => setChannelId(event.target.value)}
                >
                  <MenuItem value="">Todos os números</MenuItem>
                  {channels.map((channel) => (
                    <MenuItem key={channel.id} value={channel.id}>
                      {channel.displayName}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Situação"
                  select
                  size="small"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as "" | "OPEN" | "CLOSED")
                  }
                >
                  <MenuItem value="">Todas</MenuItem>
                  <MenuItem value="OPEN">Em atendimento</MenuItem>
                  <MenuItem value="CLOSED">Finalizadas</MenuItem>
                </TextField>
              </div>
            </form>

            <div className="max-h-[580px] min-h-0 overflow-y-auto">
              {loadingConversations ? (
                <ConversationListSkeleton />
              ) : conversations.length === 0 ? (
                <div className="p-3">
                  <EmptyState message="Nenhuma conversa encontrada para os filtros selecionados." />
                </div>
              ) : (
                <div className="grid">
                  {conversations.map((conversation) => (
                    <ConversationButton
                      active={conversation.id === selectedConversationId}
                      conversation={conversation}
                      key={conversation.id}
                      onClick={() => setSelectedConversationId(conversation.id)}
                    />
                  ))}
                  {conversationCursor ? (
                    <Button
                      className="m-3"
                      disabled={loadingMoreConversations}
                      variant="text"
                      onClick={() => void loadMoreConversations()}
                    >
                      {loadingMoreConversations
                        ? "Carregando…"
                        : "Carregar mais conversas"}
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          </section>

          <ConversationDetail
            conversation={selectedConversation}
            loading={loadingMessages}
            loadingOlder={loadingOlderMessages}
            messages={messages}
            showLoadOlder={Boolean(messageCursor)}
            onLoadOlder={() => void loadOlderMessages()}
          />
        </div>
      )}
    </PagePanel>
  );
}

function ChannelSetupPanel({
  channels,
  loading,
  onSaved,
}: {
  channels: WhatsappChannel[];
  loading: boolean;
  onSaved: () => Promise<void>;
}) {
  const [phoneNumber, setPhoneNumber] = useState("5563991012458");
  const [displayName, setDisplayName] = useState("WhatsApp Vendas");
  const [metaConfiguration, setMetaConfiguration] =
    useState<MetaConfiguration>();
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [setupError, setSetupError] = useState("");
  const pendingChannel = channels.find(
    (channel) => channel.status !== "ACTIVE",
  );

  useEffect(() => {
    if (!pendingChannel) {
      setMetaConfiguration(undefined);
      return;
    }

    let current = true;
    setLoadingMeta(true);

    void apiGet<ApiResult<MetaConfiguration>>(
      "/customer-service/meta-configuration",
    )
      .then((result) => {
        if (current) {
          setMetaConfiguration(result.data);
        }
      })
      .catch((loadError: unknown) => {
        if (current) {
          setSetupError(errorMessage(loadError));
        }
      })
      .finally(() => {
        if (current) {
          setLoadingMeta(false);
        }
      });

    return () => {
      current = false;
    };
  }, [pendingChannel?.id]);

  async function createChannel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setSetupError("");

    try {
      await apiPost<ApiResult<WhatsappChannel>>("/customer-service/channels", {
        phoneNumber,
        displayName,
      });
      setNotice(
        "Número cadastrado. Agora conclua a conexão oficial com a Meta abaixo.",
      );
      await onSaved();
    } catch (saveError) {
      setSetupError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function connectChannel(code: string, session: MetaSignupSession) {
    if (!pendingChannel) return;
    setSaving(true);
    setNotice("");
    setSetupError("");

    try {
      await apiPost<ApiResult<WhatsappChannel>>(
        `/customer-service/channels/${pendingChannel.id}/meta-onboarding`,
        {
          code,
          providerPhoneNumberId: session.phoneNumberId,
          providerBusinessAccountId: session.businessAccountId,
          isOnBizApp: session.isOnBizApp,
        },
      );
      setNotice(
        "Número conectado à Meta. Envie uma mensagem de teste para confirmar o recebimento.",
      );
      setPhoneNumber("");
      setDisplayName("");
      await onSaved();
    } catch (saveError) {
      setSetupError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  if (loading && channels.length === 0) {
    return null;
  }

  return (
    <section className="mb-4 grid gap-3 rounded-xl border border-[#dfe5e1] bg-white p-4">
      <div>
        <strong className="text-[#2c281e]">Configuração do número</strong>
        <p className="mt-1 text-sm text-[#5f665f]">
          Cadastre o telefone da filial. Os tokens e o segredo da Meta permanecem
          protegidos no backend.
        </p>
      </div>

      {channels
        .filter((channel) => channel.status === "ACTIVE")
        .map((channel) => (
          <Alert
            key={channel.id}
            severity={
              channel.historySyncStatus === "DECLINED" ? "warning" : "success"
            }
            variant="outlined"
          >
            {channel.displayName} está configurado para receber eventos da Meta.
            {channel.historySyncStatus === "IN_PROGRESS"
              ? ` O histórico está sendo sincronizado (${channel.historySyncProgress}%). Mantenha o WhatsApp Business aberto até concluir.`
              : ""}
            {channel.historySyncStatus === "COMPLETED"
              ? " O histórico inicial foi sincronizado."
              : ""}
            {channel.historySyncStatus === "DECLINED"
              ? " O compartilhamento do histórico não foi autorizado no WhatsApp Business."
              : ""}
            {channel.lastWebhookAt
              ? ` Último evento recebido em ${formatDateTime(channel.lastWebhookAt)}.`
              : " Aguardando o primeiro evento do WhatsApp."}
          </Alert>
        ))}

      {setupError ? (
        <Alert severity="error" variant="outlined">
          {setupError}
        </Alert>
      ) : null}
      {notice ? (
        <Alert severity="success" variant="outlined">
          {notice}
        </Alert>
      ) : null}

      {!pendingChannel ? (
        <form
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          onSubmit={createChannel}
        >
          <TextField
            required
            helperText="País, DDD e telefone. Somente números."
            label="Número de atendimento"
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
          />
          <TextField
            required
            label="Identificação do número"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <Button disabled={saving} type="submit" variant="contained">
            {saving ? "Salvando…" : "Cadastrar número"}
          </Button>
        </form>
      ) : (
        <MetaSignupPanel
          configuration={metaConfiguration}
          loading={loadingMeta}
          saving={saving}
          onComplete={connectChannel}
          onError={setSetupError}
        />
      )}
    </section>
  );
}

function MetaSignupPanel({
  configuration,
  loading,
  saving,
  onComplete,
  onError,
}: {
  configuration?: MetaConfiguration;
  loading: boolean;
  saving: boolean;
  onComplete: (code: string, session: MetaSignupSession) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [sdkReady, setSdkReady] = useState(false);
  const codeRef = useRef<string | undefined>(undefined);
  const sessionRef = useRef<MetaSignupSession | undefined>(undefined);

  useEffect(() => {
    const enabled = configuration?.enabled;
    const appId = configuration?.appId;
    const embeddedSignupConfigId = configuration?.embeddedSignupConfigId;
    const graphApiVersion = configuration?.graphApiVersion;

    if (
      !enabled ||
      !appId ||
      !embeddedSignupConfigId ||
      !graphApiVersion
    ) {
      setSdkReady(false);
      return;
    }

    let current = true;

    void loadFacebookSdk({
      appId,
      graphApiVersion,
    })
      .then(() => {
        if (current) setSdkReady(true);
      })
      .catch(() => {
        if (current) {
          setSdkReady(false);
          onError("Não foi possível carregar a conexão segura da Meta.");
        }
      });

    return () => {
      current = false;
    };
  }, [
    configuration?.appId,
    configuration?.embeddedSignupConfigId,
    configuration?.enabled,
    configuration?.graphApiVersion,
    onError,
  ]);

  function launchSignup() {
    const facebook = window.FB;
    const configId = configuration?.embeddedSignupConfigId;

    if (!facebook || !sdkReady || !configId) {
      onError("A conexão da Meta ainda não está pronta.");
      return;
    }

    onError("");
    codeRef.current = undefined;
    sessionRef.current = undefined;
    let completed = false;

    const cleanup = () => {
      window.removeEventListener("message", sessionListener);
      window.clearTimeout(timeoutId);
    };
    const tryComplete = () => {
      const code = codeRef.current;
      const session = sessionRef.current;

      if (!completed && code && session) {
        completed = true;
        cleanup();
        void onComplete(code, session);
      }
    };
    const sessionListener = (event: MessageEvent) => {
      if (!isFacebookOrigin(event.origin)) return;

      const session = parseMetaSignupSession(event.data);

      if (session) {
        sessionRef.current = session;
        tryComplete();
      }
    };
    const timeoutId = window.setTimeout(() => {
      if (!completed) {
        cleanup();
        onError(
          "A conexão com a Meta expirou. Abra novamente e conclua todas as etapas.",
        );
      }
    }, 120_000);

    window.addEventListener("message", sessionListener);
    facebook.login(
      (response) => {
        const code = response.authResponse?.code;

        if (!code) {
          cleanup();
          onError("A conexão com a Meta foi cancelada antes da conclusão.");
          return;
        }

        codeRef.current = code;
        tryComplete();
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, version: "v5" },
      },
    );
  }

  if (loading) {
    return <Skeleton height={54} variant="rounded" width="100%" />;
  }

  if (!configuration?.enabled) {
    return (
      <Alert severity="warning" variant="outlined">
        A conexão oficial ainda precisa das configurações da Meta no servidor.
        Preencha APP ID, APP SECRET, ID da configuração do Embedded Signup e o
        token de verificação do webhook.
      </Alert>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <p className="text-sm text-[#5f665f]">
        A conexão abre o fluxo oficial da Meta e mantém o WhatsApp Business
        funcionando no telefone. Execute esta etapa no endereço HTTPS de
        produção cadastrado no aplicativo da Meta.
      </p>
      <Button
        disabled={!sdkReady || saving}
        type="button"
        variant="contained"
        onClick={launchSignup}
      >
        {saving
          ? "Conectando…"
          : sdkReady
            ? "Conectar com a Meta"
            : "Carregando Meta…"}
      </Button>
    </div>
  );
}

function ConversationButton({
  active,
  conversation,
  onClick,
}: {
  active: boolean;
  conversation: WhatsappConversation;
  onClick: () => void;
}) {
  return (
    <ButtonBase
      className="grid min-w-0 gap-1 border-b border-[#eef1ef] px-4 py-3 text-left"
      sx={{
        backgroundColor: active ? "#eef2f8" : "#ffffff",
        display: "grid",
        justifyContent: "stretch",
        textAlign: "left",
        width: "100%",
        "&:hover": { backgroundColor: active ? "#eef2f8" : "#f8f9f8" },
      }}
      onClick={onClick}
    >
      <span className="flex min-w-0 items-center justify-between gap-3">
        <strong className="truncate text-sm text-[#2c281e]">
          {conversation.clientName ??
            conversation.contactName ??
            conversation.contactPhone ??
            "Contato sem identificação"}
        </strong>
        {conversation.unreadCount > 0 ? (
          <span className="flex min-h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#203466] px-1.5 text-[11px] font-bold text-white">
            {conversation.unreadCount}
          </span>
        ) : null}
      </span>
      <span className="truncate text-xs text-[#5f665f]">
        {conversation.lastMessagePreview ?? "Mensagem sem texto"}
      </span>
      <span className="flex min-w-0 items-center justify-between gap-2 text-[11px] text-[#78807a]">
        <span className="truncate">
          {conversation.channelDisplayName}
          {conversation.channelAssignedUserName
            ? ` · ${conversation.channelAssignedUserName}`
            : ""}
        </span>
        <span className="shrink-0">
          {formatConversationTime(conversation.lastMessageAt)}
        </span>
      </span>
    </ButtonBase>
  );
}

function ConversationDetail({
  conversation,
  loading,
  loadingOlder,
  messages,
  showLoadOlder,
  onLoadOlder,
}: {
  conversation?: WhatsappConversation;
  loading: boolean;
  loadingOlder: boolean;
  messages: WhatsappMessage[];
  showLoadOlder: boolean;
  onLoadOlder: () => void;
}) {
  if (!conversation) {
    return (
      <section className="flex min-h-[360px] items-center justify-center p-5">
        <EmptyState message="Selecione uma conversa para visualizar o histórico." />
      </section>
    );
  }

  return (
    <section className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] bg-[#f4f6f4]">
      <header className="grid gap-2 border-b border-[#dfe5e1] bg-white px-4 py-3 sm:flex sm:items-center sm:justify-between">
        <div className="min-w-0">
          <strong className="block truncate text-[#2c281e]">
            {conversation.clientName ??
              conversation.contactName ??
              conversation.contactPhone ??
              "Contato sem identificação"}
          </strong>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f665f]">
            {conversation.contactPhone ? (
              <span className="inline-flex items-center gap-1">
                <Phone size={13} /> {conversation.contactPhone}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <MessageCircle size={13} /> {conversation.channelDisplayName}
            </span>
            <span className="inline-flex items-center gap-1">
              <UserRound size={13} />
              {conversation.assignedToUserName ??
                conversation.channelAssignedUserName ??
                "Sem responsável"}
            </span>
          </span>
        </div>
        <Chip
          color={conversation.status === "OPEN" ? "success" : "default"}
          label={conversation.status === "OPEN" ? "Em atendimento" : "Finalizada"}
          size="small"
          variant="outlined"
        />
      </header>

      <div className="max-h-[620px] min-h-[380px] overflow-y-auto p-4">
        {loading ? (
          <MessageListSkeleton />
        ) : (
          <div className="grid content-end gap-3">
            {showLoadOlder ? (
              <Button
                disabled={loadingOlder}
                size="small"
                variant="text"
                onClick={onLoadOlder}
              >
                {loadingOlder ? "Carregando…" : "Carregar mensagens anteriores"}
              </Button>
            ) : null}
            {messages.length === 0 ? (
              <EmptyState message="Esta conversa ainda não possui mensagens sincronizadas." />
            ) : (
              messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function MessageBubble({ message }: { message: WhatsappMessage }) {
  const outbound = message.direction === "OUTBOUND";

  return (
    <div className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[86%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[72%] ${
          outbound
            ? "rounded-br-md bg-[#dce6f6] text-[#203466]"
            : "rounded-bl-md bg-white text-[#2c281e]"
        }`}
      >
        <span className="whitespace-pre-wrap break-words text-sm">
          {message.textBody ?? messageTypeLabel(message)}
        </span>
        <span className="mt-1 block text-right text-[10px] text-[#69736d]">
          {message.sentByUserName ? `${message.sentByUserName} · ` : ""}
          {formatDateTime(message.occurredAt)}
        </span>
      </div>
    </div>
  );
}

function ConversationListSkeleton() {
  return (
    <div className="grid gap-3 p-4" aria-label="Carregando conversas" role="status">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="grid gap-2" key={index}>
          <Skeleton height={20} variant="rounded" width="60%" />
          <Skeleton height={17} variant="rounded" width="90%" />
        </div>
      ))}
    </div>
  );
}

function MessageListSkeleton() {
  return (
    <div className="grid gap-3" aria-label="Carregando mensagens" role="status">
      <Skeleton height={58} variant="rounded" width="62%" />
      <Skeleton height={72} sx={{ justifySelf: "end" }} variant="rounded" width="70%" />
      <Skeleton height={54} variant="rounded" width="48%" />
    </div>
  );
}

function conversationPath(input: {
  channelId: string;
  cursor?: NonNullable<TimelineCursor>;
  search: string;
  status: "" | "OPEN" | "CLOSED";
}) {
  const params = input.cursor ? cursorParams(input.cursor) : new URLSearchParams();
  params.set("limit", "30");

  if (input.channelId) {
    params.set("channelId", input.channelId);
  }

  if (input.search) {
    params.set("search", input.search);
  }

  if (input.status) {
    params.set("status", input.status);
  }

  return `/customer-service/conversations?${params.toString()}`;
}

function cursorParams(cursor: NonNullable<TimelineCursor>) {
  return new URLSearchParams({
    beforeAt: cursor.beforeAt,
    beforeId: cursor.beforeId,
  });
}

function messageTypeLabel(message: WhatsappMessage) {
  const labels: Record<WhatsappMessage["messageType"], string> = {
    TEXT: "Mensagem de texto",
    IMAGE: "Imagem",
    AUDIO: "Áudio",
    VIDEO: "Vídeo",
    DOCUMENT: message.mediaFilename ?? "Documento",
    CONTACT: "Contato",
    LOCATION: "Localização",
    STICKER: "Figurinha",
    REACTION: "Reação",
    UNKNOWN: "Mensagem não suportada",
  };

  return labels[message.messageType];
}

function formatConversationTime(value: string) {
  const date = new Date(value);
  const today = new Date();

  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("pt-BR");
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Não foi possível carregar a central de atendimento.";
}

type FacebookLoginResponse = {
  authResponse?: { code?: string };
};

type FacebookSdk = {
  init: (options: {
    appId: string;
    autoLogAppEvents: boolean;
    xfbml: boolean;
    version: string;
  }) => void;
  login: (
    callback: (response: FacebookLoginResponse) => void,
    options: {
      config_id: string;
      response_type: "code";
      override_default_response_type: true;
      extras: { setup: Record<string, never>; version: "v5" };
    },
  ) => void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

let facebookSdkPromise: Promise<void> | undefined;

function loadFacebookSdk(input: {
  appId: string;
  graphApiVersion: string;
}) {
  if (window.FB) {
    initializeFacebookSdk(window.FB, input);
    return Promise.resolve();
  }

  facebookSdkPromise ??= new Promise<void>((resolve, reject) => {
    window.fbAsyncInit = () => {
      if (!window.FB) {
        reject(new Error("SDK da Meta indisponível."));
        return;
      }

      initializeFacebookSdk(window.FB, input);
      resolve();
    };

    const existingScript = document.getElementById("facebook-jssdk");

    if (existingScript) return;

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.src = "https://connect.facebook.net/pt_BR/sdk.js";
    script.onerror = () => {
      facebookSdkPromise = undefined;
      script.remove();
      reject(new Error("Falha ao carregar SDK da Meta."));
    };
    document.head.appendChild(script);
  });

  return facebookSdkPromise;
}

function initializeFacebookSdk(
  facebook: FacebookSdk,
  input: { appId: string; graphApiVersion: string },
) {
  facebook.init({
    appId: input.appId,
    autoLogAppEvents: true,
    xfbml: false,
    version: input.graphApiVersion,
  });
}

function isFacebookOrigin(origin: string) {
  try {
    const hostname = new URL(origin).hostname;
    return hostname === "facebook.com" || hostname.endsWith(".facebook.com");
  } catch {
    return false;
  }
}

function parseMetaSignupSession(value: unknown): MetaSignupSession | undefined {
  let payload: unknown = value;

  if (typeof value === "string") {
    try {
      payload = JSON.parse(value) as unknown;
    } catch {
      return undefined;
    }
  }

  if (!isRecord(payload) || payload.type !== "WA_EMBEDDED_SIGNUP") {
    return undefined;
  }

  if (payload.event !== "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING") {
    return undefined;
  }

  const data = payload.data;

  if (
    !isRecord(data) ||
    typeof data.phone_number_id !== "string" ||
    data.is_on_biz_app !== true ||
    !Array.isArray(data.messaging_account_ids) ||
    typeof data.messaging_account_ids[0] !== "string"
  ) {
    return undefined;
  }

  return {
    phoneNumberId: data.phone_number_id,
    businessAccountId: data.messaging_account_ids[0],
    isOnBizApp: true,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}
