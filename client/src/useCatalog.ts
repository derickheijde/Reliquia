import { useEffect, useState } from "react";
import { cachedCatalog, fetchCatalog, type Catalog } from "./cards";

export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(cachedCatalog());
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchCatalog().then(setCatalog).catch((e: Error) => setError(e.message));
  }, []);
  return { catalog, error };
}
