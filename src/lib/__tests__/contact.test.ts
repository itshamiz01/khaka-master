import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formatPhone, supportPhone, telUrl, whatsappNumber, whatsappUrl } from "@/lib/contact";

const setEnv = (key: string, value: string | undefined) => {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
};

describe("contact details", () => {
  beforeEach(() => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", undefined);
    setEnv("NEXT_PUBLIC_SUPPORT_PHONE", undefined);
  });

  afterEach(() => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", undefined);
    setEnv("NEXT_PUBLIC_SUPPORT_PHONE", undefined);
  });

  it("normalises a number written the way a person writes it", () => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "+91 90683 97010");
    expect(whatsappNumber()).toBe("919068397010");
    expect(whatsappUrl()).toBe("https://wa.me/919068397010");
  });

  it("treats the old placeholder as not configured", () => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "910000000000");
    expect(whatsappNumber()).toBeNull();
    expect(whatsappUrl()).toBeNull();
  });

  it("refuses a number too short to be real", () => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "90683");
    expect(whatsappUrl()).toBeNull();
  });

  it("returns nothing at all when unset, so no dead link can render", () => {
    expect(whatsappUrl()).toBeNull();
    expect(telUrl()).toBeNull();
  });

  it("pre-fills and encodes the message", () => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "919068397010");
    const url = whatsappUrl("Peacock pallu — ₹12,000 · Khaka Master");
    expect(url).toContain("https://wa.me/919068397010?text=");
    expect(url).toContain("%E2%82%B9"); // ₹
    expect(url).not.toContain(" ");
  });

  it("calls the support number if it differs from WhatsApp, else WhatsApp", () => {
    setEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "919068397010");
    expect(telUrl()).toBe("tel:+919068397010");

    setEnv("NEXT_PUBLIC_SUPPORT_PHONE", "912612345678");
    expect(telUrl()).toBe("tel:+912612345678");
    expect(whatsappNumber()).toBe("919068397010");
  });

  it("formats for reading", () => {
    expect(formatPhone("919068397010")).toBe("+91 90683 97010");
    expect(formatPhone("9068397010")).toBe("+91 90683 97010");
    expect(supportPhone()).toBeNull();
  });
});
