"use client";

import Script from "next/script";
import { useEffect } from "react";
import {
  GA_MEASUREMENT_ID,
  PLAUSIBLE_DOMAIN,
  PLAUSIBLE_SCRIPT,
  track,
  type AnalyticsEvent,
  type AnalyticsItem,
} from "@/lib/analytics";

/** Loads the analytics script, if one is configured (see lib/analytics.ts). */
export function Analytics() {
  if (PLAUSIBLE_DOMAIN) {
    return (
      <>
        {/* Queue events fired before the script loads. */}
        <Script id="plausible-queue" strategy="afterInteractive">
          {"window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments) };"}
        </Script>
        <Script src={PLAUSIBLE_SCRIPT} data-domain={PLAUSIBLE_DOMAIN} strategy="afterInteractive" />
      </>
    );
  }
  if (GA_MEASUREMENT_ID) {
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
        <Script id="gtag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
window.gtag = function () { dataLayer.push(arguments); };
gtag("js", new Date());
gtag("config", ${JSON.stringify(GA_MEASUREMENT_ID)});`}
        </Script>
      </>
    );
  }
  return null;
}

/** Fire one event when a server-rendered page mounts (product views, searches). */
export function TrackEvent({
  event,
  items,
  value,
  currency,
  searchTerm,
}: {
  event: AnalyticsEvent;
  items?: AnalyticsItem[];
  value?: number;
  currency?: string;
  searchTerm?: string;
}) {
  const key = JSON.stringify([event, items?.map((i) => i.item_id), searchTerm]);
  useEffect(() => {
    track(event, { items, value, currency, search_term: searchTerm });
    // Once per page or search term, not on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
