import CategoryWorkspacePanel from "../shared/category-workspaces/CategoryWorkspacePanel";

export default function EranderCategoryWorkspace({ errand, sensitiveAccessAllowed = false }) {
  return (
    <CategoryWorkspacePanel
      errand={errand}
      role="erander"
      sensitiveAccessAllowed={sensitiveAccessAllowed}
    />
  );
}
