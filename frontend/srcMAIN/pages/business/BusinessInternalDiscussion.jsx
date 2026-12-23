
import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, Users } from "lucide-react";
import { toast } from "sonner";
import PrivateChatImage from "@/pages/chat/PrivateChatImage";
import ChatMediaPanel from "@/pages/chat/ChatMediaPanel";
import { fetchAllPagedMessages } from "@/pages/chat/chatUtils";
import ChatPanel from "./components/ChatPanel";
import { Badge } from "@/components/ui";
import {
  businessDiscussionAttachmentUrl,
  getBusinessDiscussion,
  openBusinessDiscussion,
  sendBusinessDiscussionMessage,
} from "@/services/business/businessDiscussionApi";

function imageDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error("The selected image could not be read."));

    reader.readAsDataURL(file);
  });
}

/**
 * Private discussion between active members of a business.
 * Pass errandId to open or create the discussion for that errand,
 * or chatId to load an existing discussion.
 */
export default function BusinessInternalDiscussion({
  errandId,
  chatId: suppliedChatId,
  compact = false,
  bare = false,
  onClose,
  onDismiss,
  onViewFull,
  heightClassName,
}) {
  const [chatId, setChatId] = useState(suppliedChatId || "");
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [viewerId, setViewerId] = useState("");
  const [loading, setLoading] = useState(Boolean(suppliedChatId || errandId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [mediaOpen, setMediaOpen] = useState(false);

  const load = useCallback(async (id) => {
    if (!id) return;

    const result = await getBusinessDiscussion(id, { limit: 200 });
    const data = result?.data || {};

    setChat(data.chat || null);
    setMessages(data.messages || []);
    setMembers(data.members || []);
    setViewerId(data.viewerId || "");
  }, []);

  const start = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      let id = suppliedChatId;

      if (!id && errandId) {
        const opened = await openBusinessDiscussion(errandId);
        id = opened?.data?.chatId || "";
      }

      if (!id) {
        throw new Error("The internal discussion could not be opened.");
      }

      setChatId(id);
      await load(id);
    } catch (loadError) {
      setError(
        loadError?.message || "Unable to load the business discussion."
      );
    } finally {
      setLoading(false);
    }
  }, [errandId, suppliedChatId, load]);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (!chatId) return undefined;

    const timer = window.setInterval(() => {
      load(chatId).catch(() => {});
    }, 15000);

    return () => window.clearInterval(timer);
  }, [chatId, load]);

  const items = useMemo(
    () =>
      messages.map((message) => ({
        id: message.id,
        senderId: message.sender_id,
        senderName: message.sender_name || "Business member",
        body: message.body,
        createdAt: message.created_at,
        replyBody: message.reply_body,
        replySenderName: message.reply_sender_name,
        canReply: message.message_type === "text",
        raw: message,
        attachment: message.attachment_id ? (
          <PrivateChatImage
            src={businessDiscussionAttachmentUrl(message.attachment_id)}
            alt={message.original_filename || "Discussion attachment"}
            className="max-h-72 max-w-full rounded-xl object-contain"
            lazy={false}
          />
        ) : null,
      })),
    [messages]
  );

  const fetchAllMessages = useCallback(
    ({ onProgress } = {}) =>
      fetchAllPagedMessages(
        async (params) =>
          (await getBusinessDiscussion(chatId, params))?.data?.messages || [],
        { onProgress }
      ),
    [chatId]
  );

  const handleSend = async ({ body, image, replyTo }) => {
    if (!chatId) return;

    setSending(true);

    try {
      await sendBusinessDiscussionMessage(chatId, {
        body,
        replyToMessageId:
          replyTo?.raw?.message_type === "text" ? replyTo.id : null,
        image: image
          ? {
              filename: image.name,
              dataUrl: await imageDataUrl(image),
            }
          : null,
      });

      await load(chatId);
    } catch (sendError) {
      toast.error(sendError?.message || "Unable to send your message.");
      throw sendError;
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden">
      <ChatPanel
        title={chat?.errand_title || "Team discussion"}
        subtitle="Private to active members of this business workspace"
        icon={MessageCircle}
        onBack={onClose}
        onOpenMedia={
          chatId && !loading && !error
            ? () => setMediaOpen(true)
            : undefined
        }
        overlay={
          <ChatMediaPanel
            inline
            open={mediaOpen}
            chatId={chatId}
            chat={chat}
            userId={viewerId}
            fetchMessages={fetchAllMessages}
            urlFor={businessDiscussionAttachmentUrl}
            subtitle={chat?.errand_title || "Team discussion"}
            onClose={() => setMediaOpen(false)}
          />
        }
        backLabel="Back to messages"
        meta={
          <Badge tone="neutral" icon={Users}>
            {members.length} active{" "}
            {members.length === 1 ? "member" : "members"}
          </Badge>
        }
        onDismiss={onDismiss}
        onViewFull={
          onViewFull && chatId ? () => onViewFull(chatId) : undefined
        }
        messages={items}
        viewerId={viewerId}
        loading={loading}
        error={error}
        onRetry={start}
        onSend={handleSend}
        sending={sending}
        placeholder="Message team…"
        footerNote="Messages and attachments are visible only to active members of this business. Enter to send, Shift+Enter for a new line."
        emptyTitle="Start the discussion"
        emptyDescription="Share updates, ask questions and coordinate this errand with your team."
        heightClassName={
          heightClassName ||
          (compact
            ? "h-full min-h-0 max-h-full"
            : "h-[620px] max-h-[78vh]")
        }
        className={bare ? "" : "rounded-2xl border border-line"}
      />
    </div>
  );
}
