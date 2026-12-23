import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { DiscussionModal } from "@/pages/business/components/DiscussionModal";
import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import { Notice } from "@/components/ui";

/**
 * Business-only extras on the errands list:
 *  - private team discussion per errand
 *  - a notice while the business is not yet verified
 */
export function useBusinessErrandsListPlugin() {
  const { business } = useBusinessAuth();
  const [discussionId, setDiscussionId] = useState(null);
  const verified = business?.verification_status === "verified";

  return {
    sections: verified
      ? []
      : [
          <Notice key="verification" tone="warning">
            Your business verification is {business?.verification_status || "pending"}. You can create errands once it is verified.
          </Notice>,
        ],
    rowMenuItems: (row) => {
      const id = row?.id;
      return [
        {
          id: "internal-chat",
          label: "Internal business chat",
         // description: "Open the private discussion for this errand",
          icon: MessageCircle,
          onClick: () => {
            if (!id) return toast.error("This errand is missing an ID.");
            setDiscussionId(id);
          },
        },
      ];
    },
    overlays: [
      <DiscussionModal
        key="discussion"
        open={Boolean(discussionId)}
        onClose={() => setDiscussionId(null)}
        errandId={discussionId}
      />,
    ],
  };
}
