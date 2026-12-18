import { createContext, useContext } from "react";

/** Lets deeply nested sidebar items read counts fetched once by their layout. */
export const NavCountsContext = createContext({});
export const useNavCountsContext = () => useContext(NavCountsContext);
