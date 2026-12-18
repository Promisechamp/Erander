/**
 * Workspace context
 * -----------------
 * One page implementation serves every account type. What differs between a
 * personal (customer / erander) account and a business account is described by
 * a *workspace* object and read through `useWorkspace()`:
 *
 *   key        "personal" | "business"
 *   isBusiness boolean convenience flag
 *   Shell      navigation chrome wrapped around every page
 *   routes     every URL the shared pages link to
 *   api        data functions with ONE signature for both account types
 *   plugins    optional extras for a page (see `useWorkspacePlugins`)
 *
 * Pages must never branch on `businessMode`. If a business account needs
 * something extra on a page, it is added as a plugin in `./business.jsx`.
 */
import { createContext, useContext, useEffect } from "react";
import { setActiveScope } from "@/services/workspaceScope";
import { personalWorkspace } from "./personal";

export const WorkspaceCtx = createContext(null);

export function WorkspaceProvider({ workspace, children }) {
  // The API layer reads the active scope to choose the personal or business
  // backend. Set during render so children's first effects already see it.
  setActiveScope(workspace.key);
  useEffect(() => {
    setActiveScope(workspace.key);
    window.dispatchEvent(new Event("erander:workspace-change"));
    return () => {
      setActiveScope("personal");
      window.dispatchEvent(new Event("erander:workspace-change"));
    };
  }, [workspace.key]);
  return <WorkspaceCtx.Provider value={workspace}>{children}</WorkspaceCtx.Provider>;
}

/** Personal is the default, so customer / erander routes need no provider. */
export function useWorkspace() {
  return useContext(WorkspaceCtx) ?? personalWorkspace;
}

const NO_PLUGINS = Object.freeze([]);

/**
 * Plugins let a workspace add to a shared page without forking it.
 *
 * A plugin is a hook: `(ctx) => ({ sections, menuItems, overlays, tabs })`
 * where every key is optional.
 *
 *   sections   ReactNode[]  rendered inside the page body
 *   menuItems  object[]     extra entries for the page's action menu
 *   overlays   ReactNode[]  modals / drawers owned by the plugin
 *   tabs       object[]     extra tabs: { value, label, count?, render() }
 *   rowMenuItems (row) => object[]   extra per-row action-menu entries (list pages)
 *
 * `workspace.plugins[page]` is a constant array for the lifetime of a mounted
 * page, so calling the hooks in a loop keeps hook order stable.
 */
export function useWorkspacePlugins(page, ctx) {
  const workspace = useWorkspace();
  const list = workspace.plugins?.[page] ?? NO_PLUGINS;
  const result = { sections: [], menuItems: [], overlays: [], tabs: [], rowMenuItems: [] };

  list.forEach((usePlugin) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const output = usePlugin(ctx) || {};
    if (output.sections) result.sections.push(...output.sections);
    if (output.menuItems) result.menuItems.push(...output.menuItems);
    if (output.overlays) result.overlays.push(...output.overlays);
    if (output.tabs) result.tabs.push(...output.tabs);
    if (output.rowMenuItems) result.rowMenuItems.push(output.rowMenuItems);
  });

  return result;
}
