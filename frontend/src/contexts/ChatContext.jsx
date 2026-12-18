import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { toast } from "sonner";
import { openErrandChat } from "@/services/chat/chatApi";
import ChatModal from "@/pages/chat/ChatModal";
import { WorkspaceCtx, useWorkspace } from "@/workspaces/WorkspaceContext";
import { personalWorkspace } from "@/workspaces/personal";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [chatId, setChatId] = useState(null);
  const [opening, setOpening] = useState(false);
  // The provider sits above the workspace tree, so the modal borrows the
  // workspace of whichever page opened it.
  const [workspace, setWorkspace] = useState(personalWorkspace);

  const openChat = useCallback(async ({ errandId, eranderId, serviceLocation = null, workspace: caller }) => {
    if (!errandId || !eranderId || opening) return null;
    if (caller) setWorkspace(caller);
    setOpening(true);
    try {
      const result = await openErrandChat(errandId, eranderId, serviceLocation);
      const id = result?.data?.chatId;
      if (!id) throw new Error("The conversation could not be opened.");
      setChatId(id);
      return id;
    } catch (error) {
      toast.error(error?.message || "Unable to open this conversation.");
      return null;
    } finally {
      setOpening(false);
    }
  }, [opening]);

  const closeChatModal = useCallback(() => setChatId(null), []);
  const value = useMemo(() => ({ openChat, closeChatModal, opening }), [openChat, closeChatModal, opening]);

  return (
    <ChatContext.Provider value={value}>
      {children}
      <WorkspaceCtx.Provider value={workspace}>
        <ChatModal chatId={chatId} onClose={closeChatModal} />
      </WorkspaceCtx.Provider>
    </ChatContext.Provider>
  );
}

export function useChat() {
  const value = useContext(ChatContext);
  const workspace = useWorkspace();
  const openChat = useCallback((args) => value?.openChat({ ...args, workspace }), [value, workspace]);
  const merged = useMemo(() => (value ? { ...value, openChat } : null), [value, openChat]);
  if (!merged) throw new Error("useChat must be used inside ChatProvider.");
  return merged;
}
