/**
 * Which situation the person holding the phone is actually in.
 *
 * A web app install fails silently: the browser shows no error, it just refuses to offer
 * install. In practice nearly every failure is one of four situations, and all four can be
 * recognised from the user agent before the page renders a single step:
 *
 *   in-app     — the link was opened inside WhatsApp, Instagram, Facebook, Telegram …
 *                Those browsers cannot install a web app at all. The person has to get
 *                the page into a real browser first. This is the common case whenever a
 *                link is shared by message, which is exactly how this page gets used.
 *   ios-browser— on iOS only Safari can add to the home screen. Chrome, Firefox and Edge
 *                on an iPhone are Safari underneath but cannot install.
 *   android    — Chrome can install, often only after the service worker has started.
 *   ios-safari — Safari: Share → Add to Home Screen.
 *
 * Kept as a pure function so it can be tested against real user-agent strings instead of
 * being believed.
 */

export type InstallSituation = "installed" | "in-app" | "ios-other-browser" | "android" | "ios-safari" | "desktop";

export type InstallAdvice = {
  situation: InstallSituation;
  /** Name of the app whose browser is trapping the page, when it can be named. */
  app?: string;
  /** Name of the browser actually rendering the page. */
  browser: string;
  /** One sentence, already written for that situation. */
  headline: string;
  /** What to do about it, in the order it has to be done. */
  steps: string[];
};

const APPS: Array<[RegExp, string]> = [
  [/WhatsApp/i, "WhatsApp"],
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB|FB4A/i, "Facebook"],
  [/Telegram/i, "Telegram"],
  [/Snapchat/i, "Snapchat"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Line\//i, "LINE"],
  [/MicroMessenger/i, "WeChat"],
  [/Twitter/i, "X"],
  [/GSA\//i, "the Google app"],
];

export function browserName(ua: string): string {
  if (/EdgiOS|EdgA|Edg\//.test(ua)) return "Edge";
  if (/OPiOS|OPR\//.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/FxiOS|Firefox/.test(ua)) return "Firefox";
  if (/CriOS|Chrome/.test(ua)) return "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return "your browser";
}

export function isIOS(ua: string, maxTouchPoints = 0): boolean {
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports a desktop Safari agent; only the touch points give it away.
  return /Macintosh/.test(ua) && maxTouchPoints > 1;
}

export function detectInstallSituation(
  ua: string,
  options: { maxTouchPoints?: number; standalone?: boolean } = {},
): InstallAdvice {
  const { maxTouchPoints = 0, standalone = false } = options;
  const browser = browserName(ua);
  const ios = isIOS(ua, maxTouchPoints);
  const app = APPS.find(([pattern]) => pattern.test(ua))?.[1];

  if (standalone) {
    return {
      situation: "installed",
      browser,
      headline: "Already installed — open Khaka from your home screen.",
      steps: [],
    };
  }

  if (app) {
    return {
      situation: "in-app",
      app,
      browser,
      headline: `You are inside ${app}, and ${app}'s browser cannot install apps.`,
      steps: [
        `Tap the ••• or ⋯ button at the top of this screen and choose “Open in browser”, “Open in Safari” or “Open in Chrome”.`,
        "Then follow the two steps below on the page that opens.",
        "If there is no such button, copy the link and paste it into Safari or Chrome yourself.",
      ],
    };
  }

  if (ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) {
    return {
      situation: "ios-other-browser",
      browser,
      headline: `On an iPhone only Safari can install — ${browser} cannot.`,
      steps: [
        "Copy this link.",
        "Open Safari and paste it into the address bar.",
        "Then: Share button → “Add to Home Screen” → Add.",
      ],
    };
  }

  if (ios) {
    return {
      situation: "ios-safari",
      browser,
      headline: "You are in Safari — install it from the Share menu.",
      steps: [
        "Tap the Share button at the bottom of the screen.",
        "Scroll down and choose “Add to Home Screen”.",
        "Tap Add. The Khaka icon appears with your other apps.",
      ],
    };
  }

  if (/Android/i.test(ua)) {
    return {
      situation: "android",
      browser,
      headline: `You are in ${browser} on Android — install it from the browser menu.`,
      steps: [
        "Tap the ⋮ menu, top right.",
        "Choose “Install app” or “Add to Home screen”.",
        "Tap Install. The Khaka icon appears with your other apps.",
      ],
    };
  }

  return {
    situation: "desktop",
    browser,
    headline: `You are on a computer in ${browser}.`,
    steps: [
      "Look for the install icon at the right of the address bar and click it.",
      "Or open this link on your phone to install it there.",
    ],
  };
}
