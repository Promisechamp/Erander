import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Archive, ArchiveRestore, ImageIcon, MessageCircle, Search, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import WorkspacePage from "@/components/ui/WorkspacePage";
import BusinessInternalDiscussion from "@/pages/business/BusinessInternalDiscussion";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import Modal from "@/components/Modal";
import ChatThread from "./ChatThread";
import { archiveChat, hideChat, listChats, unarchiveChat } from "@/services/chat/chatApi";
import { cn } from "./chatUtils";
import "./chat.css";

function timeLabel(value) {
  if (!value) return "New";
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading conversations" className="divide-y" style={{ borderColor: "var(--erander-border-soft)" }}>
      <span className="sr-only">Loading conversations…</span>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3 px-4 py-4" aria-hidden="true">
          <div className="chat-skeleton h-11 w-11 shrink-0 animate-pulse rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="chat-skeleton h-3.5 w-2/5 animate-pulse rounded-full" />
            <div className="chat-skeleton h-3 w-3/5 animate-pulse rounded-full" />
            <div className="chat-skeleton h-3 w-4/5 animate-pulse rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Build the delete-confirmation copy depending on chat type.
function getDeleteCopy(chat) {
  if (!chat) return { title: "", subtitle: "", description: "" };

  if (chat.chat_type === "business_internal") {
    return {
      title: "Delete this team discussion?",
      description: "Removes from your list only",
      //description: `This removes the business team discussion "${chat.other_display_name || "this discussion"}" from your list. Other team members keep their copy. Team discussion messages and audit records are retained for business compliance.`,
    };
  }

  return {
    title: "Delete this conversation?",
    subtitle: "Removes from your list only",
    description: `This removes your conversation with ${chat.other_display_name || "this person"} from your list. The other participant keeps their copy. Text messages and audit records are retained; eligible images are automatically removed 30 days after successful settlement, unless a dispute, refund, claim, or support review is unresolved.`,
  };
}

export default function ChatPage() {
  const ws = useWorkspace();
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [chats, setChats] = useState([]);
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 30, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Delete-confirmation state
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadChats = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const result = await listChats({ archived, search, page });
      const rawChats = result?.data?.chats || [];
      // Only list chats that have at least one message.
      // last_message_at is set only when a message exists on the chat.
      const withMessages = rawChats.filter((chat) => Boolean(chat.last_message_at));
      setChats(withMessages);
      const nextPagination = result?.data?.pagination || { page, pageSize: 30, total: 0, totalPages: 1 };
      setPagination(nextPagination);
      if (page > nextPagination.totalPages) setPage(nextPagination.totalPages);
      setError("");
    } catch (loadError) {
      setError(loadError?.message || "Unable to load your conversations.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [archived, search, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadChats(), 180);
    return () => window.clearTimeout(timer);
  }, [loadChats]);

  useEffect(() => { setPage(1); }, [archived, search]);

  useEffect(() => {
    const timer = window.setInterval(() => loadChats({ silent: true }), 10000);
    return () => window.clearInterval(timer);
  }, [loadChats]);

  const handleArchive = async (event, id) => {
    event.stopPropagation();
    try {
      await archiveChat(id);
      toast.success("Conversation archived.");
      await loadChats({ silent: true });
      if (chatId === id) navigate(ws.routes.messages);
    } catch (actionError) {
      toast.error(actionError?.message || "Unable to archive conversation.");
    }
  };

  const handleUnarchive = async (event, id) => {
    event.stopPropagation();
    try {
      await unarchiveChat(id);
      toast.success("Conversation restored to your inbox.");
      await loadChats({ silent: true });
    } catch (actionError) {
      toast.error(actionError?.message || "Unable to restore conversation.");
    }
  };

  const handleHide = (event, chat) => {
    event.stopPropagation();
    setPendingDelete(chat);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const targetId = pendingDelete.id;
    setDeleting(true);
    try {
      await hideChat(targetId);
      toast.success(
        pendingDelete.chat_type === "business_internal"
          ? "Team discussion deleted from your list. Other members keep their copy."
          : "Conversation deleted from your list. The other participant keeps their copy."
      );
      await loadChats({ silent: true });
      if (chatId === targetId) navigate(ws.routes.messages);
      setPendingDelete(null);
    } catch (actionError) {
      toast.error(actionError?.message || "Unable to remove conversation from your list.");
    } finally {
      setDeleting(false);
    }
  };

  const deleteCopy = getDeleteCopy(pendingDelete);

  return (
    <WorkspacePage size="full">
      <div className="chat-shell">
        <div className="grid min-h-[min(100vh,680px)] grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]">
          {/* ------------------------------ Sidebar ------------------------------ */}
          <aside className={cn("chat-sidebar flex min-h-[600px] flex-col", chatId && "hidden lg:flex")}>
            <header className="chat-sidebar-header">
              <div className="flex items-center justify-between">
                <div>
                  <p className="chat-eyebrow">{ws.isBusiness ? "BUSINESS" : "ERANDER"}</p>
                  <h1 className="chat-heading mt-1 text-2xl">Messages</h1>
                </div>
                <div className="chat-icon-tile h-11 w-11 rounded-2xl">
                  <MessageCircle size={21} aria-hidden="true" />
                </div>
              </div>

              <div className="relative mt-4">
                <Search size={16} className="chat-text-subtle absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search chats or errands"
                  aria-label="Search conversations"
                  className="input-pill"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="chat-text-subtle absolute right-4 top-1/2 -translate-y-1/2"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="mt-3 flex gap-2" role="tablist" aria-label="Conversation folder">
                <button
                  type="button"
                  role="tab"
                  aria-selected={!archived}
                  onClick={() => setArchived(false)}
                  className={cn("filter-pill", !archived ? "filter-pill-active" : "filter-pill-inactive")}
                >
                  Inbox
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={archived}
                  onClick={() => setArchived(true)}
                  className={cn("filter-pill", archived ? "filter-pill-active" : "filter-pill-inactive")}
                >
                  Archived
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading ? (
                <ListSkeleton />
              ) : error ? (
                <div className="p-6">
                  <div className="chat-error p-5 text-center text-sm" role="alert">
                    <p className="font-bold">{error}</p>
                    <button type="button" onClick={() => loadChats()} className="btn-secondary mt-3">Try again</button>
                  </div>
                </div>
              ) : chats.length === 0 ? (
                <div className="px-7 py-14 text-center">
                  <div className="chat-icon-tile mx-auto h-14 w-14 rounded-2xl">
                    <MessageCircle size={24} aria-hidden="true" />
                  </div>
                  <h2 className="section-title mt-4 !text-sm">{archived ? "No archived conversations" : "Your inbox is quiet"}</h2>
                  <p className="chat-text-muted mt-1 text-xs leading-5">
                    Conversations begin from an errand when a customer and an erander have an offer relationship.
                  </p>
                </div>
              ) : (
                chats.map((chat) => {
                  const unread = Number(chat.unread_count) > 0;
                  return (
                    <div key={chat.id} data-active={chatId === chat.id} className="chat-row">
                      <button
                        type="button"
                        onClick={() => navigate(ws.routes.chat(chat.id))}
                        className="flex min-w-0 flex-1 items-start gap-3 px-2 py-3 text-left"
                      >
                        <div className="relative shrink-0">
                          <div className="chat-avatar h-12 w-12 text-sm">
                            {chat.chat_type === "business_internal" ? (
                              <Users size={18} aria-hidden="true" />
                            ) : chat.avatar_url ? (
                              <img src={chat.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                              (chat.other_display_name || "U").slice(0, 1).toUpperCase()
                            )}
                          </div>
                          {unread ? <span className="chat-unread-dot" aria-hidden="true" /> : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="chat-text truncate text-sm font-extrabold">{chat.other_display_name}</p>
                            <span className={cn("shrink-0 text-[10px] font-semibold", unread ? "chat-text-success" : "chat-text-subtle")}>
                              {timeLabel(chat.last_message_at || chat.created_at)}
                            </span>
                          </div>
                          <p className="chat-text-success mt-0.5 truncate text-[11px] font-bold">{chat.errand_title}</p>
                          <p className={cn("mt-1 flex items-center gap-1 truncate text-xs", unread ? "chat-text font-bold" : "chat-text-muted")}>
                            {chat.last_message_type === "image" && !chat.last_message_body ? (
                              <><ImageIcon size={12} className="shrink-0" aria-hidden="true" /> Photo</>
                            ) : (
                              chat.last_message_body || "Conversation created"
                            )}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className={cn("chat-chip", chat.status === "open" ? "chat-chip--open" : "chat-chip--closed")}>
                                {chat.status === "open" ? "Open" : "Closed"}
                              </span>
                              <span className="chat-text-subtle truncate text-[10px] font-semibold">{chat.reference_code}</span>
                            </span>
                            {unread ? (
                              <span className="chat-unread flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold">
                                {chat.unread_count}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>

                      <div className="chat-row-actions flex shrink-0 flex-col items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(event) => (archived ? handleUnarchive(event, chat.id) : handleArchive(event, chat.id))}
                          title={archived ? "Restore to inbox" : "Archive"}
                          className="chat-row-action"
                        >
                          <span className="sr-only">{archived ? "Restore to inbox" : "Archive conversation"}</span>
                          {archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={(event) => handleHide(event, chat)}
                          title="Delete from your list"
                          className="chat-row-action chat-row-action--danger"
                        >
                          <span className="sr-only">Delete conversation from your list</span>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}

              {pagination.totalPages > 1 ? (
                <div className="flex flex-col gap-2 p-3" style={{ borderTop: "1px solid var(--erander-border-soft)" }}>
                  <p className="chat-text-subtle text-center text-[10px] font-semibold">
                    {pagination.total} conversations · Page {page} of {pagination.totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="btn-secondary flex-1 !py-2 !text-xs"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages || loading}
                      onClick={() => setPage((value) => Math.min(pagination.totalPages, value + 1))}
                      className="btn-secondary flex-1 !py-2 !text-xs"
                    >
                      Next
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </aside>

          {/* ------------------------------ Thread ------------------------------- */}
          <section className={cn("min-w-0", chatId ? "block" : "hidden lg:flex lg:items-center lg:justify-center")} style={chatId ? undefined : { background: "var(--erander-surface)" }}>
            {chatId ? (
              chats.find((item) => item.id === chatId)?.chat_type === "business_internal" ? (
                <div className="w-full"><BusinessInternalDiscussion chatId={chatId} compact bare heightClassName="h-[min(100vh,680px)] max-h-none" onClose={() => navigate(ws.routes.messages)} /></div>
              ) : (
                <ChatThread chatId={chatId} mode="page" onClose={() => navigate(ws.routes.messages)} onChanged={() => loadChats({ silent: true })} />
              )
            ) : (
              <div className="max-w-sm px-8 text-center">
                <div className="chat-icon-tile mx-auto h-16 w-16 rounded-3xl">
                  <MessageCircle size={28} aria-hidden="true" />
                </div>
                <h2 className="chat-heading mt-5 text-xl">Your errand conversations, together.</h2>
                <p className="chat-text-muted mt-2 text-sm leading-6">
                  Choose a conversation to continue. Each errand and erander pairing has its own separate chat.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Delete confirmation — powered by the shared <Modal /> */}
      <Modal
        isOpen={!!pendingDelete}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
        position="bottom"
        size="sm"
        icon={Trash2}
        tone="danger"
        title={deleteCopy.title}
        subtitle={deleteCopy.subtitle}
        description={deleteCopy.description}
        loading={deleting}
        dismissible={!deleting}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              disabled={deleting}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={deleting}
              className="btn-primary !bg-danger hover:!bg-danger-text disabled:opacity-60"
            >
              {deleting ? "Deleting…" : "Delete conversation"}
            </button>
          </div>
        }
      />
    </WorkspacePage>
  );
}