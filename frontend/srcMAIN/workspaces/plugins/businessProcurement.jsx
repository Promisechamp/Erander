import ProcurementExecutionPanel from "@/features/errands/shared/ProcurementExecutionPanel";

/**
 * Business-only: item-by-item purchase evidence and review for procurement
 * style errands. Rendered as an extra section on the errand details page.
 */
export function useBusinessProcurementPlugin({ errand, currency, reload }) {
  return {
    sections: [
      <ProcurementExecutionPanel
        key="procurement"
        errand={errand}
        role="customer"
        currency={currency}
        onUpdated={() => reload?.({ silent: true })}
      />,
    ],
  };
}
