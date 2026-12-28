import type { MetadataRoute } from "next";

/**
 * The install manifest — what makes "Add to Home Screen" produce an app icon and
 * a chrome-less window instead of a bookmark.
 *
 * A service worker is deliberately absent: every screen here is authenticated,
 * personal, and server-rendered, and caching those pages would show one visitor
 * another visitor's orders the first time a session changed. Offline support needs
 * a real cache strategy, not a cached shell — see docs/PHASE-D.md.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Khaka Master — Custom Khaka & Hand Embroidery",
    short_name: "Khaka",
    description:
      "Browse hand-embroidery khaka designs, request a custom pattern, and follow every order.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBF8F1",
    theme_color: "#1C1A17",
    categories: ["shopping", "lifestyle", "design"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
