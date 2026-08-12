import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../contexts/AuthContext";

const FeatureFlagContext = createContext({ flags: {}, loading: true });

/**
 * Fetches the resolved feature-flag map once the user is authenticated,
 * and makes it available via useFeatureFlag(key) anywhere in the tree.
 * Fails open (empty flag map, i.e. everything gated behind a flag defaults
 * to off) if the request fails — a flags outage should never crash the app.
 */
export function FeatureFlagProvider({ children }) {
  const { user } = useAuth();
  const [flags, setFlags] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setFlags({});
      setLoading(false);
      return;
    }
    api
      .get("/feature-flags")
      .then(({ data }) => setFlags(data.flags || {}))
      .catch(() => setFlags({}))
      .finally(() => setLoading(false));
  }, [user]);

  return <FeatureFlagContext.Provider value={{ flags, loading }}>{children}</FeatureFlagContext.Provider>;
}

/**
 * Usage: const showNewDashboard = useFeatureFlag("new-dashboard-layout");
 * Returns `false` (safe default) while loading or if the flag doesn't exist.
 */
export function useFeatureFlag(key) {
  const { flags } = useContext(FeatureFlagContext);
  return !!flags[key];
}
