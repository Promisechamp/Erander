import { useWorkspace } from "@/workspaces/WorkspaceContext";
import ErrandForm from "./ErrandForm";

/**
 * ErrandForm wired to whichever account is signed in (preferred currency,
 * default category). Replaces the separate customer and business wrappers.
 */
export default function WorkspaceErrandForm(props) {
  const ws = useWorkspace();
  const defaultCurrency = ws.useDefaultCurrency();

  return (
    <ErrandForm
      {...props}
      category={
        props.category ||
        props.initialValues?.form?.category ||
        (ws.isBusiness ? "business_support" : undefined)
      }
      preferredCurrency={defaultCurrency}
    />
  );
}
