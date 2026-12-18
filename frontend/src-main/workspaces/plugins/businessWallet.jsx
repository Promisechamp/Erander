import BusinessFundingRecords from "./BusinessFundingRecords";

/** Wallet page extras for business accounts: funding payment records. */
export function useBusinessWalletPlugin() {
  return { sections: [<BusinessFundingRecords key="business-funding-records" />] };
}
