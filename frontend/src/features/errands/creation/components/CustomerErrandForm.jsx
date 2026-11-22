import { useAuth } from "@/contexts/AuthContext";
import ErrandForm from "./ErrandForm";

/** ErrandForm wired to the customer auth context (preferred currency). */
export default function CustomerErrandForm(props) {
  const { user } = useAuth();

  return (
    <ErrandForm
      {...props}
      preferredCurrency={
        user?.user_metadata?.preferred_currency || user?.preferred_currency
      }
    />
  );
}
