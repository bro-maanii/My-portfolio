"use client";

import { useEffect } from "react";
import posthog from "posthog-js";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { track } from "@vercel/analytics";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

/** Name a click by where the link goes, so the dashboards read like "cv_download" or "live_demo_click". */
function classifyLink(anchor: HTMLAnchorElement): string | null {
  const href = anchor.getAttribute("href") || "";
  const url = href.toLowerCase();
  const path = url.split(/[?#]/)[0]; // ignore cache-busting like ?v=2026-11

  if (path.includes("/cv/") && path.endsWith(".pdf")) return "cv_download";
  if (path.includes("/certificates/")) return "certificate_view";
  if (url.startsWith("mailto:")) return "email_click";
  if (url.startsWith("tel:") || url.includes("wa.me") || url.includes("whatsapp")) return "phone_click";
  if (url.includes("linkedin.com")) {
    // A LinkedIn post used as a project demo is a demo click, not a profile visit.
    return url.includes("linkedin.com/in/") ? "linkedin_click" : "live_demo_click";
  }
  if (url.includes("github.com")) {
    // A repo link inside a project card is a "view code", the profile link is social.
    return /github\.com\/[^/]+\/[^/?#]+/.test(url) ? "code_click" : "github_click";
  }
  if (url.includes("instagram.com") || url.includes("facebook.com") || url.includes("x.com") || url.includes("twitter.com")) {
    return "social_click";
  }
  if (url === "#contact") return "hire_me_click";
  if (url.startsWith("http") && !url.includes(window.location.host)) return "live_demo_click";
  return null;
}

/** Find the project title for a click inside a project card, if any. */
function projectTitle(anchor: HTMLAnchorElement): string | undefined {
  const card = anchor.closest("article, [data-project], .group, .mb-10");
  return card?.querySelector("h3")?.textContent?.trim() || undefined;
}

export function Analytics() {
  useEffect(() => {
    if (POSTHOG_KEY && !posthog.__loaded) {
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,
        defaults: "latest", // SPA page views, autocapture of clicks, scroll depth
        person_profiles: "identified_only", // visitors stay anonymous
        session_recording: { maskAllInputs: true }, // never record what people type in the contact form
      });
    }

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      const name = classifyLink(anchor);
      if (!name) return;

      const props = {
        href: anchor.getAttribute("href") || "",
        label: anchor.textContent?.trim().slice(0, 80) || "",
        project: projectTitle(anchor) || "",
        section: anchor.closest("section")?.id || "",
      };

      if (POSTHOG_KEY) posthog.capture(name, props);
      track(name, props); // shows up in Vercel if custom events are on your plan; ignored otherwise
    };

    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return <VercelAnalytics />;
}
