"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

type OtherMember = {
  id: string;
  username: string;
  full_name: string;
  primary_role: string | null;
  avatar_url: string | null;
};

type LastMessage = {
  body: string | null;
  created_at: string | null;
  sender_id: string;
};

type Conversation = {
  id: string;
  last_message_at: string | null;
  otherMember: OtherMember | null;
  lastMessage: LastMessage | null;
  unread: boolean;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  created_at: string | null;
};

type ApiEnvelope<T> = {
  data: T | null;
  error: { message: string } | null;
};

async function readEnvelope<T>(response: Response): Promise<T> {
  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.error || payload.data === null) {
    throw new Error(payload?.error?.message ?? "Request could not be completed.");
  }
  return payload.data;
}

function readRealtimeMessage(value: unknown): Message | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.conversation_id !== "string" ||
    typeof row.sender_id !== "string" ||
    (row.body !== null && typeof row.body !== "string") ||
    (row.created_at !== null && typeof row.created_at !== "string")
  ) {
    return null;
  }

  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    body: row.body,
    created_at: row.created_at,
  };
}

function formatRelativeTime(value: string | null) {
  if (!value) {
    return "";
  }
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) {
    return "";
  }

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
}

function formatMessageTime(value: string | null) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function memberInitial(member: OtherMember | null) {
  return member?.full_name.trim().slice(0, 1).toUpperCase() || "?";
}

export default function Messages() {
  const client = useMemo(() => createClient(), []);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showMobileThread, setShowMobileThread] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(selectedId);
  const currentUserIdRef = useRef<string | null>(currentUserId);
  const conversationsRef = useRef<Conversation[]>(conversations);
  const processedRecipientRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    currentUserIdRef.current = currentUserId;
    conversationsRef.current = conversations;
  }, [conversations, currentUserId, selectedId]);

  const refreshInbox = useCallback(async () => {
    const response = await fetch("/api/v1/conversations", {
      cache: "no-store",
    });
    const inbox = await readEnvelope<Conversation[]>(response);
    setConversations(inbox);
    setSelectedId((current) =>
      current && inbox.some((conversation) => conversation.id === current)
        ? current
        : (inbox[0]?.id ?? null),
    );
    return inbox;
  }, []);

  const markRead = useCallback(async (conversationId: string) => {
    const response = await fetch(
      `/api/v1/conversations/${conversationId}/read`,
      { method: "POST" },
    );
    await readEnvelope<{ last_read_at: string }>(response);
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, unread: false }
          : conversation,
      ),
    );
  }, []);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const { data } = await client.auth.getUser();
        if (!active) return;
        setCurrentUserId(data.user?.id ?? null);

        const inbox = await refreshInbox();
        if (!active) return;

        const params = new URLSearchParams(window.location.search);
        const recipientId = params.get("to");
        const requestedConversationId =
          params.get("conversationId") ?? params.get("thread");

        if (recipientId && processedRecipientRef.current !== recipientId) {
          processedRecipientRef.current = recipientId;
          const response = await fetch("/api/v1/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ recipientId }),
          });
          const conversation = await readEnvelope<{ id: string }>(response);
          if (!active) return;
          setSelectedId(conversation.id);
          setThreadLoading(true);
          setShowMobileThread(true);
          await refreshInbox();
        } else if (
          requestedConversationId &&
          inbox.some((c) => c.id === requestedConversationId)
        ) {
          setSelectedId(requestedConversationId);
          setThreadLoading(true);
          setShowMobileThread(true);
        } else if (inbox.length > 0) {
          setThreadLoading(true);
        }
      } catch {
        if (active) {
          setError("Could not load conversations.");
        }
      } finally {
        if (active) {
          setInboxLoading(false);
        }
      }
    }

    void initialize();
    return () => {
      active = false;
    };
  }, [client, refreshInbox]);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }
    const conversationId: string = selectedId;

    let active = true;
    async function loadThread() {
      try {
        const response = await fetch(
          `/api/v1/conversations/${conversationId}/messages?limit=50`,
          { cache: "no-store" },
        );
        const thread = await readEnvelope<Message[]>(response);
        if (!active) return;
        setMessages(thread);

        try {
          await markRead(conversationId);
        } catch {
          if (active) {
            setError("Could not mark this conversation as read.");
          }
        }
      } catch {
        if (active) {
          setError("Could not load messages.");
        }
      } finally {
        if (active) {
          setThreadLoading(false);
        }
      }
    }

    void loadThread();
    return () => {
      active = false;
    };
  }, [markRead, selectedId]);

  useEffect(() => {
    const channel = client
      .channel("messages-inbox")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const incoming = readRealtimeMessage(payload.new);
          if (!incoming) {
            return;
          }

          const exists = conversationsRef.current.some(
            (conversation) => conversation.id === incoming.conversation_id,
          );
          if (!exists) {
            void refreshInbox().catch(() => {
              setError("Could not refresh conversations.");
            });
            return;
          }

          const receivedFromOther =
            incoming.sender_id !== currentUserIdRef.current;
          setConversations((current) =>
            current
              .map((conversation) =>
                conversation.id === incoming.conversation_id
                  ? {
                      ...conversation,
                      last_message_at: incoming.created_at,
                      lastMessage: {
                        body: incoming.body,
                        created_at: incoming.created_at,
                        sender_id: incoming.sender_id,
                      },
                      unread:
                        selectedIdRef.current === incoming.conversation_id
                          ? false
                          : receivedFromOther,
                    }
                  : conversation,
              )
              .sort(
                (left, right) =>
                  new Date(right.last_message_at ?? 0).getTime() -
                  new Date(left.last_message_at ?? 0).getTime(),
              ),
          );

          if (selectedIdRef.current === incoming.conversation_id) {
            setMessages((current) =>
              current.some((message) => message.id === incoming.id)
                ? current
                : [...current, incoming],
            );
            void markRead(incoming.conversation_id).catch(() => {
              setError("Could not mark this conversation as read.");
            });
          }
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [client, markRead, refreshInbox]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectedConversation =
    conversations.find((conversation) => conversation.id === selectedId) ??
    null;

  function selectConversation(conversationId: string) {
    setSelectedId(conversationId);
    setMessages([]);
    setThreadLoading(true);
    setShowMobileThread(true);
    setError(null);
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, unread: false }
          : conversation,
      ),
    );
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selectedId || sending) {
      return;
    }

    const conversationId = selectedId;
    const temporaryId = `optimistic-${Date.now()}`;
    const optimistic: Message = {
      id: temporaryId,
      conversation_id: conversationId,
      sender_id: currentUserId ?? "",
      body,
      created_at: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);
    setDraft("");
    setSending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/v1/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        },
      );
      const message = await readEnvelope<Message>(response);
      setMessages((current) => {
        const withoutOptimistic = current.filter(
          (existing) => existing.id !== temporaryId,
        );
        return withoutOptimistic.some((existing) => existing.id === message.id)
          ? withoutOptimistic
          : [...withoutOptimistic, message];
      });
      setConversations((current) =>
        current
          .map((conversation) =>
            conversation.id === conversationId
              ? {
                  ...conversation,
                  last_message_at: message.created_at,
                  lastMessage: {
                    body: message.body,
                    created_at: message.created_at,
                    sender_id: message.sender_id,
                  },
                  unread: false,
                }
              : conversation,
          )
          .sort(
            (left, right) =>
              new Date(right.last_message_at ?? 0).getTime() -
              new Date(left.last_message_at ?? 0).getTime(),
          ),
      );
    } catch {
      setMessages((current) =>
        current.filter((message) => message.id !== temporaryId),
      );
      setDraft(body);
      setError("Could not send message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-h1 text-ink">Messages</h1>
      </header>

      {error && (
        <p className="text-body text-ink" role="alert">
          {error}
        </p>
      )}

      <Card className="min-h-[34rem] overflow-hidden p-0 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-0">
        <aside
          className={`${showMobileThread ? "hidden" : "block"} min-h-0 border-b border-line lg:block lg:border-b-0 lg:border-r`}
        >
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-title font-semibold text-ink">
              Conversations
            </h2>
          </div>
          <div className="max-h-[34rem] overflow-y-auto p-2">
            {inboxLoading ? (
              <p className="p-4 text-body text-muted">
                Loading conversations…
              </p>
            ) : conversations.length === 0 ? (
              <p className="p-4 text-body text-muted">No conversations yet</p>
            ) : (
              <ul className="space-y-1">
                {conversations.map((conversation) => {
                  const member = conversation.otherMember;
                  const name = member?.full_name || "Conversation";
                  const preview =
                    conversation.lastMessage?.body || "No messages yet";
                  const timestamp =
                    conversation.lastMessage?.created_at ??
                    conversation.last_message_at;

                  return (
                    <li key={conversation.id}>
                      <button
                        aria-current={
                          selectedId === conversation.id ? "true" : undefined
                        }
                        className={`flex w-full items-center gap-3 rounded-control p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ink ${
                          selectedId === conversation.id
                            ? "bg-pill"
                            : "hover:bg-pill"
                        }`}
                        onClick={() => selectConversation(conversation.id)}
                        type="button"
                      >
                        <Avatar>
                          {member?.avatar_url && (
                            <AvatarImage alt={name} src={member.avatar_url} />
                          )}
                          <AvatarFallback>
                            {memberInitial(member)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-body font-medium text-ink">
                              {name}
                            </span>
                            <span className="shrink-0 text-meta text-muted">
                              {formatRelativeTime(timestamp)}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block truncate text-meta text-muted">
                                {member?.primary_role || "CineFile member"}
                              </span>
                              <span className="block truncate text-meta text-muted">
                                {preview}
                              </span>
                            </span>
                            {conversation.unread && (
                              <span
                                aria-label="Unread"
                                className="size-2 shrink-0 rounded-full bg-accent"
                              />
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section
          aria-label="Message thread"
          className={`${showMobileThread ? "flex" : "hidden"} min-h-[34rem] min-w-0 flex-col lg:flex`}
        >
          {selectedConversation ? (
            <>
              <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
                <Button
                  className="lg:hidden"
                  onClick={() => setShowMobileThread(false)}
                  type="button"
                  variant="ghost"
                >
                  Back
                </Button>
                <Avatar>
                  {selectedConversation.otherMember?.avatar_url && (
                    <AvatarImage
                      alt={selectedConversation.otherMember.full_name}
                      src={selectedConversation.otherMember.avatar_url}
                    />
                  )}
                  <AvatarFallback>
                    {memberInitial(selectedConversation.otherMember)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-medium text-ink">
                    {selectedConversation.otherMember?.full_name ??
                      "Conversation"}
                  </p>
                  <p className="truncate text-meta text-muted">
                    {selectedConversation.otherMember?.primary_role ??
                      "CineFile member"}
                  </p>
                </div>
                {selectedConversation.otherMember?.username && (
                  <Link
                    className="shrink-0 text-meta font-medium text-ink underline-offset-4 hover:underline"
                    href={`/${selectedConversation.otherMember.username}`}
                  >
                    View profile →
                  </Link>
                )}
              </header>

              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                  {threadLoading ? (
                    <p className="text-body text-muted">Loading messages…</p>
                  ) : messages.length === 0 ? (
                    <p className="text-body text-muted">
                      No messages yet. Say hello.
                    </p>
                  ) : (
                    messages.map((message) => {
                      const mine = message.sender_id === currentUserId;
                      return (
                        <div
                          className={`flex ${mine ? "justify-end" : "justify-start"}`}
                          key={message.id}
                        >
                          <div
                            className={`max-w-[85%] space-y-1 sm:max-w-[70%] ${
                              mine ? "text-right" : "text-left"
                            }`}
                          >
                            <p
                              className={`inline-block whitespace-pre-wrap break-words rounded-card px-4 py-2 text-body ${
                                mine ? "bg-accent text-accent-foreground" : "bg-pill text-ink"
                              }`}
                            >
                              {message.body ?? ""}
                            </p>
                            <p className="text-meta text-muted">
                              {formatMessageTime(message.created_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  className="flex items-center gap-2 border-t border-line p-3 sm:p-4"
                  onSubmit={sendMessage}
                >
                  <Input
                    aria-label="Write a message"
                    autoComplete="off"
                    disabled={sending || threadLoading}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Write a message…"
                    value={draft}
                  />
                  <Button
                    disabled={!draft.trim() || sending || threadLoading}
                    type="submit"
                    className="bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
                  >
                    {sending ? "Sending…" : "Send"}
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <p className="text-body text-muted">Select a conversation</p>
            </div>
          )}
        </section>
      </Card>
    </div>
  );
}
