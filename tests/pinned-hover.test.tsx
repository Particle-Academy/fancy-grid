// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { FancyDataGrid } from "../src/FancyDataGrid";
import type { FancyGridState } from "../src/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Tailwind's own values for the few steps the hover and the pinned surface fall back to. */
const ZINC: Record<string, string> = { "--color-zinc-50": "#fafafa", "--color-zinc-800": "#27272a" };

/** The theme react-fancy's README ships, light and dark, and the same with a hover of its own. */
const README_THEME = { "--fancy-surface": "#fbf6ee", "--fancy-surface-dark": "#1f2833" };
const THEMES: Record<string, Record<string, string>> = {
  "no token set": {},
  "the README theme": README_THEME,
  "the README theme with a hover": { ...README_THEME, "--fancy-surface-hover": "#e4d3bd", "--fancy-surface-hover-dark": "#3a4757" },
  "a grid surface of its own": { "--fancy-grid-surface": "#334455" },
};

type Rgba = [number, number, number, number];

/** Resolve a class's colour expression: var() with fallback, hex, and `color-mix(in_oklab,X_N%,transparent)`. */
function resolve(expression: string, theme: Record<string, string>): Rgba {
  const e = expression.trim();
  if (e.startsWith("var(")) {
    const inner = e.slice(4, -1);
    const comma = inner.indexOf(",");
    const name = comma < 0 ? inner : inner.slice(0, comma);
    const value = theme[name] ?? ZINC[name] ?? inner.slice(comma + 1);
    return resolve(value, theme);
  }
  const mix = e.match(/^color-mix[(]in_oklab,(.+)_(\d+)%,transparent[)]$/);
  if (mix) {
    const [r, g, b] = resolve(mix[1]!, theme);
    return [r, g, b, Number(mix[2]) / 100];
  }
  const hex = e.slice(1).length === 3 ? [...e.slice(1)].map((c) => c + c).join("") : e.slice(1);
  expect(hex, `cannot resolve ${e}`).toMatch(/^[0-9a-f]{6}$/);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1) as Rgba;
}

const over = ([r, g, b, a]: Rgba, under: Rgba) =>
  [r, g, b].map((v, i) => Math.round(v * a + under[i]! * (1 - a))) as [number, number, number];

const SURFACE = (dark: boolean) => (dark ? "dark:bg-[color:" : "bg-[color:");
const pick = (el: Element, prefix: string) =>
  el.className.split(" ").find((c) => c.startsWith(prefix))?.slice(prefix.length, -1) ?? "";
/** `linear-gradient(X,X)` -> X */
const layer = (gradient: string) => {
  const inner = gradient.slice("linear-gradient(".length, -1);
  const half = (inner.length - 1) / 2;
  expect(inner.slice(0, half)).toBe(inner.slice(half + 1));
  return inner.slice(0, half);
};

function mount(state: FancyGridState) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <FancyDataGrid
        gridId="g"
        columns={[{ id: "sku", header: "SKU" }, { id: "q", header: "Q" }]}
        rows={[{ id: "a", sku: "A", q: 1 }]}
        state={{ columnPinning: { left: ["sku"] }, ...state }}
      />,
    ),
  );
  return {
    row: host.querySelector('[data-fancy-grid-row="a"]')!,
    pinned: host.querySelector('[data-fancy-grid-cell="sku"]')!,
  };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the hover of a pinned cell", () => {
  it.each([false, true])("is the row's own hover (dark: %s)", (dark) => {
    const { row, pinned } = mount({});
    const d = dark ? "dark:" : "";
    const ordinary = pick(row, `${d}hover:bg-[color:`);
    expect(ordinary).toContain(dark ? "--fancy-surface-hover-dark" : "--fancy-surface-hover");
    expect(layer(pick(pinned, `${d}group-hover/fancy-grid-row:bg-[image:`))).toBe(ordinary);
  });

  for (const [name, theme] of Object.entries(THEMES)) {
    it.each([false, true])(`differs from its resting colour with ${name} (dark: %s)`, (dark) => {
      const { pinned } = mount({});
      const resting = resolve(pick(pinned, SURFACE(dark)), theme);
      const hover = resolve(layer(pick(pinned, `${dark ? "dark:" : ""}group-hover/fancy-grid-row:bg-[image:`)), theme);
      expect(resting[3], "a pinned cell is opaque").toBe(1);
      expect(over(hover, resting)).not.toEqual(resting.slice(0, 3));
    });
  }

  it("paints the colours it always did with no token set", () => {
    const { pinned } = mount({});
    const at = (dark: boolean) =>
      over(resolve(layer(pick(pinned, `${dark ? "dark:" : ""}group-hover/fancy-grid-row:bg-[image:`)), {}), resolve(pick(pinned, SURFACE(dark)), {}));
    expect(at(false)).toEqual([0xfa, 0xfa, 0xfa]);
    expect(at(true)).toEqual([0x1e, 0x1e, 0x21]);
  });

  it("is left off a staged cell, whose tint must not change under the pointer", () => {
    const { pinned } = mount({
      pendingPaste: {
        id: "p", source: "human", anchor: { rowId: "a", columnId: "sku" }, rowIds: ["a"], columnIds: ["sku"],
        cells: [{ rowId: "a", columnId: "sku", raw: "B", value: "B", changed: true }],
        valid: 1, invalid: 0, unchanged: 0,
      } as unknown as FancyGridState["pendingPaste"],
    });
    expect(pinned.className).toContain("!bg-[color:var(--fancy-p-warning-100");
    expect(pinned.className).not.toContain("group-hover/fancy-grid-row:bg-");
  });
});
