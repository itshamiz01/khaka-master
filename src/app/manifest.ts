import type { MetadataRoute } from "next";

/**
 * The install manifest — what turns "Add to Home Screen" into a real app icon and a
 * chrome-less window instead of a bookmark.
 *
 * Two things matter for installability: PNG icons at 192 and 512 (Android needs real
 * bitmaps, an SVG is not enough), and a `start_url` inside the scope. The maskable
 * variant is padded into the launcher's safe zone so Android does not crop the mark
 * into a circle-cut letter.
 *
 * The service worker (public/sw.js) deliberately never caches authenticated pages —
 * see the comment there. It exists to make the app installable and to survive a dead
 * connection, not to serve one customer another customer's orders.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Khaka Master — Custom Khaka & Hand Embroidery",
    short_name: "Khaka",
    description:
      "Browse hand-embroidery khaka designs, price custom studio work, and follow every order from the atelier.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    lang: "en-IN",
    dir: "ltr",
    background_color: "#FBF8F1",
    theme_color: "#1C1A17",
    categories: ["shopping", "lifestyle", "design", "business"],
    // There is no store listing to prefer; saying so explicitly keeps Chromium from
    // holding back the install prompt while it looks for one.
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Design gallery", short_name: "Designs", url: "/designs" },
      { name: "Rate calculator", short_name: "Calculator", url: "/calculator" },
      { name: "My orders", short_name: "Orders", url: "/orders" },
    ],
  };
}
