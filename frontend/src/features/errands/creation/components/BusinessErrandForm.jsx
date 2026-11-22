import { useBusinessAuth } from "@/contexts/BusinessAuthContext";
import ErrandForm from "./ErrandForm";

// Re-exported for the business portal's edit page, which imports them from here.
export { getCurrentDestination, toLocalInput } from "../errandFormUtils";

/** ErrandForm for the business portal (business auth, no saved addresses). */
export default function BusinessErrandForm(props) {
  const { user } = useBusinessAuth();

  return (
    <ErrandForm
      {...props}
      category="business_support"
      preferredCurrency={
        user?.user_metadata?.preferred_currency || user?.preferred_currency
      }
    />
  );
}
