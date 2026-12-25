// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { FancyDataGrid } from "../src/FancyDataGrid";
import { contrasts, tooFaint } from "./contrast-of";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];
function mount(el: ReactElement): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(el));
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

const LOOKS = [false, true].flatMap((dark) => [false, true].map((hover) => ({ dark, hover })));

describe("the grid", () => {
  const grid = (rows: Array<{ id: string; sku: string }>, pinned: string[] = []) => (
    <FancyDataGrid gridId="g" rowNumbers columns={[{ id: "sku", header: "SKU" }, { id: "q", header: "Q" }]} rows={rows} state={{ columnPinning: { left: pinned } }} />
  );

  it.each(LOOKS)("keeps every text at 4.5:1, row numbers included (dark: $dark, hover: $hover)", (look) => {
    for (const pinned of [[], ["sku"]]) {
      const host = mount(grid([{ id: "a", sku: "A" }], pinned));
      expect(contrasts(host, look).map((c) => c.text)).toEqual(expect.arrayContaining(["1", "SKU", "A"]));
      expect(tooFaint(host, look)).toEqual([]);
    }
    expect(tooFaint(mount(grid([])), look)).toEqual([]);
  });
});
