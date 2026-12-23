import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, ClipboardList } from "lucide-react";

import { WorkspacePage } from "@/components/ui";
import { useWorkspace } from "@/workspaces/WorkspaceContext";
import CreateErrandModal from "./components/CreateErrandModal";
import { imageFailureMessage, uploadErrandImages } from "./uploadErrandImages";

export default function CreateErrandPage() {
  const navigate = useNavigate();
  const ws = useWorkspace();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(payload) {
    if (submitting) return;

    setSubmitting(true);
    try {
      const { mediaFiles = [], ...errandPayload } = payload;
      const result = await ws.api.createErrand(errandPayload);
      const createdErrand = result?.data?.errand ?? result?.data?.erand ?? result?.data;
      const errandId = createdErrand?.id ?? createdErrand?.errand?.id ?? createdErrand?.erand?.id;
      const failedImages = await uploadErrandImages(errandId, mediaFiles, ws.api.uploadErrandImage);
      toast.success(
        result?.message || "Your errand request has been submitted."
      );

      if (failedImages) toast.error(imageFailureMessage(failedImages));

      navigate(
        errandId ? ws.routes.errand(errandId) : ws.routes.errands,
        { replace: true }
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <WorkspacePage size="full" title="Create an errand">
      <CreateErrandModal
        isOpen
        onClose={() => navigate(ws.routes.errands, { replace: true })}
        onSubmit={handleSubmit}
        submitting={submitting}
      />
    </WorkspacePage>
  );
}
