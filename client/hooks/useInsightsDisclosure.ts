import { useEffect, useRef, useState } from "react";
import { readInsightsExpanded, writeInsightsExpanded } from "@/lib/insightPreferences";

/** A collapsed default that restores the saved choice without overwriting early taps. */
export function useInsightsDisclosure() {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expandedRef = useRef(false);
  const touched = useRef(false);
  const mounted = useRef(false);
  const revision = useRef(0);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    readInsightsExpanded()
      .then(value => {
        if (cancelled || touched.current) return;
        expandedRef.current = value;
        setExpanded(value);
      })
      .catch(() => {
        if (!cancelled && !touched.current) {
          setError("Your saved Insights view couldn't be loaded.");
        }
      });
    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, []);

  const toggle = () => {
    touched.current = true;
    const next = !expandedRef.current;
    expandedRef.current = next;
    const change = ++revision.current;
    setExpanded(next);
    setError(null);
    // Serialize rapid taps so an older write cannot replace the latest choice.
    writeQueue.current = writeQueue.current
      .then(() => writeInsightsExpanded(next))
      .catch(() => {
        if (mounted.current && change === revision.current) {
          setError("Your view changed, but the choice couldn't be saved.");
        }
      });
  };

  return { expanded, toggle, error };
}
