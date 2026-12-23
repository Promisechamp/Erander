
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as businessAuthApi from "@/services/business/businessAuthApi";

const BusinessAuthContext = createContext(null);

export function BusinessAuthProvider({ children }) {
  const [business, setBusiness] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [maintenance, setMaintenance] = useState(false);

  const refreshBusiness = useCallback(async () => {
    try {
      const response = await businessAuthApi.getCurrentBusiness();
      const data = response?.data ?? {};

      setBusiness(data.business ?? null);
      setBusinesses(
        Array.isArray(data.businesses) ? data.businesses : []
      );
      setUser(data.user ?? null);
      setMaintenance(false);

      return data.business ?? null;
    } catch (error) {
      // Full Block is not a logout.
      // Preserve the existing authenticated session and user data.
      if (error?.status === 503) {
        setMaintenance(true);
        return business;
      }

      setBusiness(null);
      setBusinesses([]);
      setUser(null);
      setMaintenance(false);

      if (error?.status !== 401 && error?.status !== 403) {
        throw error;
      }

      return null;
    } finally {
      setLoading(false);
    }
  }, [business]);

  useEffect(() => {
    let active = true;

    businessAuthApi.getCurrentBusiness()
      .then((response) => {
        if (!active) return;

        const data = response?.data ?? {};

        setBusiness(data.business ?? null);
        setBusinesses(
          Array.isArray(data.businesses) ? data.businesses : []
        );
        setUser(data.user ?? null);
        setMaintenance(false);
      })
      .catch((error) => {
        if (!active) return;

        // Preserve the session when maintenance blocks the request.
        if (error?.status === 503) {
          setMaintenance(true);
          return;
        }

        setBusiness(null);
        setBusinesses([]);
        setUser(null);
        setMaintenance(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (credentials) => {
    try {
      const response = await businessAuthApi.loginBusiness(credentials);
      const data = response?.data ?? {};

      setBusiness(data.business ?? null);
      setBusinesses(
        Array.isArray(data.businesses) ? data.businesses : []
      );
      setUser(data.user ?? null);
      setMaintenance(false);

      return data.business ?? null;
    } catch (error) {
      if (
        error?.status === 409 &&
        Array.isArray(error?.data?.businesses)
      ) {
        setBusinesses(error.data.businesses);
      }

      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await businessAuthApi.logoutBusiness();
    } finally {
      setBusiness(null);
      setBusinesses([]);
      setUser(null);
      setMaintenance(false);
    }
  }, []);

  const value = useMemo(() => ({
    business,
    businesses,
    user,
    loading,
    maintenance,
    isAuthenticated: Boolean(business),
    refreshBusiness,
    signIn,
    signOut,
  }), [
    business,
    businesses,
    user,
    loading,
    maintenance,
    refreshBusiness,
    signIn,
    signOut,
  ]);

  return (
    <BusinessAuthContext.Provider value={value}>
      {children}
    </BusinessAuthContext.Provider>
  );
}

export function useBusinessAuth() {
  const context = useContext(BusinessAuthContext);

  if (!context) {
    throw new Error(
      "useBusinessAuth must be used inside a BusinessAuthProvider."
    );
  }

  return context;
}
