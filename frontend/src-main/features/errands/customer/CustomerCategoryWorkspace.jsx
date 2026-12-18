import CategoryWorkspacePanel from "../shared/category-workspaces/CategoryWorkspacePanel";

export default function CustomerCategoryWorkspace({ errand }) {
  return <CategoryWorkspacePanel errand={errand} role="customer" />;
}
