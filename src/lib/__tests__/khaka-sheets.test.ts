import { describe, expect, it } from "vitest";
import { SPECS, TEMPLATES, DROP, EXTRA } from "../../../scripts/catalogue/specs.mjs";
import { sheetSvg, sheetSize, sheetNote, paletteFor } from "../../../scripts/catalogue/sheets.mjs";

type Component = { t: string; label: string };

/** The same rule build.mjs uses: template minus drops, plus extras. */
function componentsFor(spec: (typeof SPECS)[number]): Component[] {
  const base = (TEMPLATES as Record<string, Component[]>)[spec.c] ?? TEMPLATES.A;
    const drops = DROP as Record<string, string>;
  const extras = EXTRA as Record<string, Component>;
  const dropped = new Set<string>((spec.drop ?? []).map((key: string) => drops[key] ?? key));
  const list = base.filter((component) => !dropped.has(component.t));
  const seen = new Set(list.map((component) => component.label));
  for (const key of spec.add ?? []) {
    const extra = extras[key];
    if (extra && !seen.has(extra.label)) {
      list.push(extra);
      seen.add(extra.label);
    }
  }
  return list;
}

describe("khaka sheets — one drawing per product, drawn from that product's spec", () => {
  it("draws every sheet with the design's own code, cloth colour and motif", () => {
    for (const spec of SPECS) {
      const { cloth } = paletteFor(spec);
      for (const component of componentsFor(spec)) {
        const svg = sheetSvg(spec, component);
        expect(svg).toContain(spec.code);
        expect(svg).toContain(component.label);
        expect(svg.toLowerCase()).toContain(cloth.toLowerCase());
        expect(svg).toContain("CONCEPT TRACING");
      }
    }
  });

  it("never produces the same drawing for two different products", () => {
    const seen = new Map<string, string>();
    for (const spec of SPECS) {
      const [first] = componentsFor(spec);
      const svg = sheetSvg(spec, first);
      // strip the title block so the comparison is about the drawing, not the code
      const drawing = svg.replace(new RegExp(spec.code, "g"), "").replace(first.label, "");
      const twin = seen.get(drawing);
      expect(twin, `${spec.code} draws the same ${first.t} as ${twin}`).toBeUndefined();
      seen.set(drawing, spec.code);
    }
  });

  it("gives bands and garment parts their own geometry", () => {
    expect(sheetSize("cuff")).toEqual({ w: 1400, h: 620 });
    expect(sheetSize("front-panel")).toEqual({ w: 1000, h: 1400 });
    expect(sheetNote(SPECS[0], { t: "front-panel", label: "Front panel" })).toContain(SPECS[0].colour);
  });

  it("keeps every set between five and eleven sheets, and never repeats a part", () => {
    for (const spec of SPECS) {
      const components = componentsFor(spec);
      expect(components.length).toBeGreaterThanOrEqual(5);
      expect(components.length).toBeLessThanOrEqual(11);
      expect(new Set(components.map((c) => c.label)).size).toBe(components.length);
    }
  });
});
