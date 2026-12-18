import { MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Modal from "@/components/Modal";
import BusinessInternalDiscussion from "@/pages/business/BusinessInternalDiscussion";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import { Btn, Card } from "@/components/ui";

/**
 * Team discussion in a modal. Drop it on any page that has an errand id.
 *   <DiscussionModal open={open} onClose={() => setOpen(false)} errandId={id} />
 *
 * The modal has no title bar of its own: the discussion header (errand name,
 * privacy note, member count, media / full-view / close) is the only header.
 */
export function DiscussionModal({ open, onClose, errandId, chatId }) {
  const navigate = useNavigate();
  const ws = useWorkspace();

  const viewFull = (id) => {
    onClose?.();
    navigate(ws.routes.chat(id));
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      showCloseButton={false}
      resizable={false}
      size="sm"
      position="center"
      padded={false}
      bodyClassName="p-0"
    >
      {open ? (
        <BusinessInternalDiscussion
          errandId={errandId}
          chatId={chatId}
          compact
          bare
          onDismiss={onClose}
          onViewFull={viewFull}
        />
      ) : null}
    </Modal>
  );
}

/** Call-to-action card that opens the discussion. */
export function DiscussionLauncher({ onOpen, title = "Team discussion", description = "Comment privately with your team about this errand. Eranders never see these messages.", label = "Open discussion" }) {
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-pale text-brand"><MessageCircle size={18} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-content">{title}</h2>
          <p className="mt-0.5 max-w-xl text-xs leading-5 text-content-muted">{description}</p>
        </div>
      </div>
      <Btn variant="primary" size="sm" icon={MessageCircle} onClick={onOpen}>{label}</Btn>
    </Card>
  );
}

export default DiscussionModal;
