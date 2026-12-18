import { useState } from "react";
import { MessageCircle } from "lucide-react";
import {
  DiscussionLauncher,
  DiscussionModal,
} from "@/pages/business/components/DiscussionModal";

/**
 * Business-only: private team discussion about an errand.
 * Adds a launcher card, an action-menu entry and the modal itself.
 *
 * Works on any page whose plugin context carries an `errandId`.
 */
export function useBusinessDiscussionPlugin({ errandId }) {
  const [open, setOpen] = useState(false);

  return {
    sections: [
      <DiscussionLauncher
        key="team-discussion"
        onOpen={() => setOpen(true)}
      />,
    ],

    menuItems: [
      {
        id: "business-team-discussion",
        label: "Internal business chat",
        description: "Open the private discussion with your business team",
        icon: MessageCircle,
        onClick: () => setOpen(true),
      },
    ],

    overlays: [
      <DiscussionModal
        key="team-discussion-modal"
        open={open}
        onClose={() => setOpen(false)}
        errandId={errandId}
      />,
    ],
  };
}