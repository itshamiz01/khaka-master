import { describe, expect, it } from "vitest";
import { browserName, detectInstallSituation, isIOS } from "../install-context";

/**
 * Real user agents, because the whole point of this module is to be right about phones
 * we cannot hold. Each string below is a browser that has actually failed to install the
 * app for someone, or one that installs it fine and must not be told otherwise.
 */
const UA = {
  whatsappIOS:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.12.76",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Instagram 337.0.0.35.90",
  facebookIOS:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/456.0.0.30.109]",
  telegramAndroid:
    "Mozilla/5.0 (Linux; Android 13; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 Telegram-Android/11.1.2",
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  ipadDesktopMode:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("install context — why the install offer is or is not there", () => {
  it("names the message app that is trapping the page", () => {
    expect(detectInstallSituation(UA.whatsappIOS)).toMatchObject({ situation: "in-app", app: "WhatsApp" });
    expect(detectInstallSituation(UA.instagramAndroid)).toMatchObject({ situation: "in-app", app: "Instagram" });
    expect(detectInstallSituation(UA.facebookIOS)).toMatchObject({ situation: "in-app", app: "Facebook" });
    expect(detectInstallSituation(UA.telegramAndroid)).toMatchObject({ situation: "in-app", app: "Telegram" });
  });

  it("tells an in-app browser how to get out, not to look for a button that cannot exist", () => {
    const advice = detectInstallSituation(UA.whatsappIOS);
    expect(advice.headline).toContain("WhatsApp");
    expect(advice.steps[0]).toContain("Open in browser");
    expect(advice.steps.join(" ")).not.toContain("Add to Home Screen");
  });

  it("distinguishes Safari from Chrome on the same iPhone", () => {
    expect(detectInstallSituation(UA.iphoneSafari).situation).toBe("ios-safari");
    expect(detectInstallSituation(UA.iphoneChrome)).toMatchObject({
      situation: "ios-other-browser",
      browser: "Chrome",
    });
    expect(detectInstallSituation(UA.iphoneChrome).steps.join(" ")).toContain("Safari");
  });

  it("reads an iPad in desktop mode as iOS, because the agent lies", () => {
    expect(isIOS(UA.ipadDesktopMode, 5)).toBe(true);
    expect(detectInstallSituation(UA.ipadDesktopMode, { maxTouchPoints: 5 }).situation).toBe("ios-safari");
    // The same string without a touch screen is a real Mac.
    expect(detectInstallSituation(UA.ipadDesktopMode, { maxTouchPoints: 0 }).situation).toBe("desktop");
  });

  it("sends Android to the browser menu and a computer to the address bar", () => {
    expect(detectInstallSituation(UA.androidChrome)).toMatchObject({ situation: "android", browser: "Chrome" });
    expect(detectInstallSituation(UA.desktopChrome).situation).toBe("desktop");
  });

  it("stops advising once the app is already installed", () => {
    const advice = detectInstallSituation(UA.androidChrome, { standalone: true });
    expect(advice.situation).toBe("installed");
    expect(advice.steps).toHaveLength(0);
  });

  it("names the browser it can actually see", () => {
    expect(browserName(UA.iphoneSafari)).toBe("Safari");
    expect(browserName(UA.iphoneChrome)).toBe("Chrome");
    expect(browserName(UA.androidChrome)).toBe("Chrome");
    expect(browserName(UA.desktopChrome)).toBe("Chrome");
    expect(browserName("Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/127.0")).toBe("Firefox");
    expect(browserName("Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 SamsungBrowser/25.0")).toBe(
      "Samsung Internet",
    );
  });
});
