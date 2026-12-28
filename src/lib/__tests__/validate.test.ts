import { describe, expect, it } from "vitest";
import {
  choice,
  email,
  errorMessage,
  integer,
  password,
  phone,
  rupeesToPaise,
  text,
  uuid,
  ValidationError,
} from "@/lib/validate";

describe("text", () => {
  it("trims and enforces a minimum", () => {
    expect(text("  Meera  ", "Name", { min: 2 })).toBe("Meera");
    expect(() => text("a", "Name", { min: 2 })).toThrow(ValidationError);
  });

  it("rejects blank input only when the caller says it is required", () => {
    expect(() => text("   ", "Name", { required: true })).toThrow();
    expect(text("", "Note")).toBe("");
  });

  it("enforces the maximum length", () => {
    expect(() => text("x".repeat(2000), "Note", { max: 500 })).toThrow();
  });
});

describe("email", () => {
  it("normalises case", () => {
    expect(email("  Hamid@Example.COM ")).toBe("hamid@example.com");
  });

  it("rejects malformed addresses", () => {
    for (const bad of ["nope", "a@b", "@example.com", "a b@example.com"]) {
      expect(() => email(bad)).toThrow();
    }
  });
});

describe("password", () => {
  it("requires ten characters and two character classes", () => {
    expect(password("Indigo-Loom-42")).toBe("Indigo-Loom-42");
    expect(() => password("short1A")).toThrow();
    expect(() => password("alllowercaseonly")).toThrow();
  });

  it("refuses the brand name and other obvious guesses", () => {
    expect(() => password("KhakaMaster2026")).toThrow();
    expect(() => password("letmein12345")).toThrow();
  });
});

describe("phone", () => {
  it("accepts an Indian mobile with or without +91", () => {
    expect(phone("9876543210")).toBe("9876543210");
    expect(phone("+91 98765 43210")).toBe("9876543210");
  });

  it("rejects a landline-looking number", () => {
    expect(() => phone("0112345678")).toThrow();
  });

  it("allows blank when not required", () => {
    expect(phone("")).toBe("");
  });
});

describe("numbers", () => {
  it("parses integers and refuses fractions", () => {
    expect(integer("42", "Qty", { min: 1, max: 99 })).toBe(42);
    expect(() => integer("4.5", "Qty", { min: 1, max: 99 })).toThrow();
    expect(() => integer("0", "Qty", { min: 1, max: 99 })).toThrow();
  });

  it("converts rupees to paise without floating point drift", () => {
    expect(rupeesToPaise("1200", "Price")).toBe(120000);
    expect(rupeesToPaise("19.99", "Price")).toBe(1999);
  });
});

describe("guards", () => {
  it("only accepts the listed choices", () => {
    expect(choice("digital", ["digital", "physical"] as const, "Scope")).toBe("digital");
    expect(() => choice("hybrid", ["digital", "physical"] as const, "Scope")).toThrow();
  });

  it("validates uuid shape", () => {
    expect(uuid("2f1c9f3e-6b4a-4f0e-9d3d-3c1f6a1b2c3d", "Design")).toContain("-");
    expect(() => uuid("design-1", "Design")).toThrow();
  });

  it("only ever surfaces our own validation sentences, never database text", () => {
    expect(errorMessage(new ValidationError("Enter a valid email address."), "Fallback")).toBe(
      "Enter a valid email address.",
    );
    // Anything else — a PostgREST error, a driver message — is replaced.
    expect(errorMessage(new Error("duplicate key value violates unique constraint"), "Fallback")).toBe(
      "Fallback",
    );
    expect(errorMessage(new Error("secret key rejected"), "Fallback")).not.toContain("secret");
  });
});
