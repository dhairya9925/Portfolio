"use client";

import { useEffect } from "react";

const VISIT_SESSION_KEY = "portfolio_visit_tracked";

export default function VisitTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(VISIT_SESSION_KEY)) return;
      sessionStorage.setItem(VISIT_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors (e.g., strict privacy mode)
    }

    void fetch("/api/track-visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: window.location.pathname,
        referrer: document.referrer || undefined,
      }),
      keepalive: true,
    }).catch(() => {
      // Visitor tracking should never interrupt portfolio UX
    });
  }, []);

  return null;
}

