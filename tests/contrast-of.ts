/**
 * The contrast of every text a rendered component shows, from its own classes
 * and inline styles: which colour wins on each element (light, dark, hovered),
 * every `var(--token,fallback)` resolved against a theme, and translucent
 * backgrounds laid over the page. jsdom has no stylesheet, so nothing here
 * depends on Tailwind being compiled.
 */
export interface Look {
  dark: boolean;
  hover?: boolean;
  theme?: Record<string, string>;
}

/** Themes that set the kit's tokens: the one react-fancy's README ships, and two the showcase uses. */
export const THEMES: Record<string, Record<string, string>> = {
  "no token set": {},
  "the README theme": {
    "--fancy-surface": "#fbf6ee", "--fancy-surface-dark": "#1f2833",
    "--fancy-border": "#e4d3bd", "--fancy-border-dark": "#3a4757",
    "--fancy-text": "#3b2a1e", "--fancy-text-dark": "#e6edf5",
  },
  stone: {
    "--fancy-surface": "var(--color-stone-50)", "--fancy-surface-dark": "var(--color-stone-900)",
    "--fancy-text": "var(--color-stone-950)", "--fancy-text-dark": "var(--color-stone-50)",
    "--fancy-text-soft": "var(--color-stone-800)", "--fancy-text-soft-dark": "var(--color-stone-200)",
  },
  teal: {
    "--fancy-surface": "var(--color-teal-50)", "--fancy-surface-dark": "var(--color-teal-950)",
    "--fancy-text": "var(--color-teal-950)", "--fancy-text-dark": "var(--color-teal-50)",
    "--fancy-text-soft": "var(--color-teal-900)", "--fancy-text-soft-dark": "var(--color-teal-100)",
  },
};

/** Tailwind 4's own values, as hex, for the steps these components use. An unknown step throws. */
const PALETTE: Record<string, string> = {
  "zinc-50": "#fafafa", "zinc-100": "#f4f4f5", "zinc-200": "#e4e4e7", "zinc-300": "#d4d4d8", "zinc-400": "#9f9fa9", "zinc-500": "#71717b", "zinc-600": "#52525c", "zinc-700": "#3f3f46", "zinc-800": "#27272a", "zinc-900": "#18181b", "zinc-950": "#09090b",
  "stone-50": "#fafaf9", "stone-100": "#f5f5f4", "stone-200": "#e7e5e4", "stone-300": "#d6d3d1", "stone-400": "#a6a09b", "stone-500": "#79716b", "stone-600": "#57534d", "stone-700": "#44403b", "stone-800": "#292524", "stone-900": "#1c1917", "stone-950": "#0c0a09",
  "teal-50": "#f0fdfa", "teal-100": "#cbfbf1", "teal-200": "#96f7e4", "teal-300": "#46ecd5", "teal-400": "#00d5be", "teal-500": "#00bba7", "teal-600": "#009689", "teal-700": "#00786f", "teal-800": "#005f5a", "teal-900": "#0b4f4a", "teal-950": "#022f2e",
  "amber-50": "#fffbeb", "amber-100": "#fef3c6", "amber-200": "#fee685", "amber-300": "#ffd230", "amber-400": "#ffb900", "amber-500": "#fe9a00", "amber-600": "#e17100", "amber-700": "#bb4d00", "amber-800": "#973c00", "amber-900": "#7b3306", "amber-950": "#461901",
  "red-50": "#fef2f2", "red-100": "#ffe2e2", "red-200": "#ffc9c9", "red-300": "#ffa2a2", "red-400": "#ff6467", "red-500": "#fb2c36", "red-600": "#e7000b", "red-700": "#c10007", "red-800": "#9f0712", "red-900": "#82181a", "red-950": "#460809",
};

type Rgba = [number, number, number, number];

function hex(value: string): Rgba {
  const h = value.slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).concat(1) as Rgba;
}

/** react-fancy's `secondary` scale is zinc, and turns itself over in dark mode. */
const FLIP: Record<string, string> = { 50: "950", 100: "900", 200: "800", 300: "700", 400: "600", 500: "500", 600: "400", 700: "300", 800: "200", 900: "100", 950: "50" };

function named(name: string, dark: boolean): Rgba {
  const step = name.startsWith("secondary-") ? name.slice(10) : null;
  const key = step ? `zinc-${dark ? FLIP[step] : step}` : name;
  const value = { white: "#ffffff", black: "#000000" }[key] ?? PALETTE[key];
  if (!value) throw new Error(`no value for the colour ${name}`);
  return hex(value);
}

/** Split on the commas that are not inside parentheses. */
function args(inner: string): string[] {
  const out = [""];
  let depth = 0;
  for (const c of inner) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/** A colour expression to rgba, or null for `inherit`. */
function resolve(expression: string, look: Look): Rgba | null {
  const e = expression.trim();
  if (e === "inherit" || e === "currentcolor") return null;
  if (e === "transparent") return [0, 0, 0, 0];
  if (e === "white") return hex("#ffffff");
  if (e === "black") return hex("#000000");
  if (e.startsWith("#")) return hex(e);
  const inner = e.slice(e.indexOf("(") + 1, -1);
  if (e.startsWith("var(")) {
    const [name, ...rest] = args(inner);
    const set = look.theme?.[name!];
    if (set) return resolve(set, look);
    if (name!.startsWith("--color-")) return named(name!.slice(8), look.dark);
    return resolve(rest.join(","), look);
  }
  if (e.startsWith("rgb")) {
    const n = inner.split(/[\s,/]+/).map(Number);
    return [n[0]!, n[1]!, n[2]!, n[3] ?? 1];
  }
  if (e.startsWith("linear-gradient(")) return resolve(args(inner)[0]!, look);
  const mix = /^(.+?) (\d+)%$/.exec(args(inner)[1] ?? "");
  if (e.startsWith("color-mix(") && mix && args(inner)[2] === "transparent") {
    const c = resolve(mix[1]!, look)!;
    return [c[0], c[1], c[2], (c[3] * Number(mix[2])) / 100];
  }
  throw new Error(`cannot resolve ${e}`);
}

/** The class that wins for `property` on this element, as a colour. */
function winner(el: Element, property: "bg" | "text" | "image", look: Look): Rgba | null {
  let best = -1;
  let value: Rgba | null = null;
  for (const cls of (el.getAttribute("class") ?? "").split(/\s+/)) {
    const m = /^((?:[\w-]+(?:\/[\w-]+)?:)*)(!?)(bg|text)-(.+)$/.exec(cls);
    if (!m) continue;
    const variants = m[1]!.split(":").filter(Boolean);
    const states = variants.filter((v) => v !== "dark");
    if (variants.includes("dark") && !look.dark) continue;
    if (states.some((v) => !(look.hover && (v === "hover" || v.startsWith("group-hover"))))) continue;
    const arbitrary = /^\[(color|image):(.+)\](?:\/(\d+))?$/.exec(m[4]!);
    const plain = /^((?:[a-z]+-\d{2,3})|white|black|transparent|inherit)(?:\/(\d+))?$/.exec(m[4]!);
    if (!arbitrary && !plain) continue; // a size, an alignment
    if ((arbitrary?.[1] === "image" ? "image" : m[3]) !== property) continue;
    const weight = (m[2] ? 100 : 0) + (variants.length - states.length) * 10 + states.length;
    if (weight < best) continue;
    best = weight;
    const expression = arbitrary ? arbitrary[2]!.replaceAll("_", " ") : /-\d/.test(plain![1]!) ? `var(--color-${plain![1]})` : plain![1]!;
    const colour = resolve(expression, look);
    const alpha = Number((arbitrary ? arbitrary[3] : plain![2]) ?? 100) / 100;
    value = colour && [colour[0], colour[1], colour[2], colour[3] * alpha];
  }
  return value;
}

const inline = (el: Element, name: string) => (el as HTMLElement).style?.getPropertyValue(name) ?? "";
const over = (top: Rgba, under: Rgba): Rgba =>
  [0, 1, 2].map((i) => top[i]! * top[3] + under[i]! * (1 - top[3])).concat(1) as Rgba;

function luminance(c: Rgba) {
  const [r, g, b] = c.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** Every visible text (and every icon drawn in the text colour) under `root`, with its contrast. */
export function contrasts(root: Element, look: Look): Array<{ text: string; ratio: number }> {
  const page = resolve(look.dark ? "var(--fancy-surface-dark,#18181b)" : "var(--fancy-surface,#ffffff)", look)!;
  const ink = resolve(look.dark ? "var(--fancy-text-dark,#f4f4f5)" : "var(--fancy-text,#18181b)", look)!;
  const found: Array<{ text: string; ratio: number }> = [];
  const walk = (el: Element, bg: Rgba, colour: Rgba, opacity: number) => {
    // A disabled control is exempt (WCAG 1.4.3), and a style element is not text.
    if ((el as HTMLButtonElement).disabled || el.tagName === "STYLE") return;
    const background = inline(el, "background") || inline(el, "background-color");
    for (const layer of [background ? resolve(background, look) : winner(el, "bg", look), winner(el, "image", look)]) {
      if (layer) bg = over(layer, bg);
    }
    const color = inline(el, "color");
    colour = (color ? resolve(color, look) : winner(el, "text", look)) ?? colour;
    opacity *= Number(inline(el, "opacity") || 1);
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (own || el.getAttribute("stroke") === "currentColor") {
      const seen = over([colour[0], colour[1], colour[2], colour[3] * opacity], bg);
      const [hi, lo] = [luminance(seen), luminance(bg)].sort((a, b) => b - a);
      found.push({ text: own || `icon in ${el.parentElement?.getAttribute("aria-label") ?? "?"}`, ratio: Math.floor(((hi! + 0.05) / (lo! + 0.05)) * 100) / 100 });
    }
    for (const child of el.children) walk(child, bg, colour, opacity);
  };
  walk(root, page, ink, 1);
  return found;
}

/** The texts under 4.5:1, readable in a failure message. */
export const tooFaint = (root: Element, look: Look) =>
  contrasts(root, look).filter((c) => c.ratio < 4.5).map((c) => `${c.text}: ${c.ratio}`);
