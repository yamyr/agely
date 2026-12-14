import type { Page } from "@playwright/test";

/**
 * Element evidence for a screenshot checkpoint: every visible element's stable key, box in
 * full-page screenshot coordinates, text and a fixed set of computed styles. Comparing the same
 * checkpoint in two revisions shows which elements moved or changed style, and the changed
 * properties point at the CSS or TSX lines that set them (tools/regression-bench/localise.mjs).
 *
 * Coordinates: the visual suite scrolls to the top before capturing a full-page screenshot at
 * CSS scale, so a box is getBoundingClientRect() plus the scroll offset, in CSS pixels.
 */
export const EVIDENCE_PROPERTIES = [
  "color", "background-color", "font-family", "font-size", "font-weight", "line-height",
  "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top-width", "border-top-color", "border-top-left-radius", "outline-style", "outline-width",
  "box-shadow", "display", "text-decoration-line", "opacity", "visibility", "gap", "width", "height",
] as const;

export interface ElementEvidence {
  readonly key: string;
  readonly tag: string;
  readonly classes: readonly string[];
  readonly role: string | null;
  readonly text: string;
  /** Current value of a form field, which is not part of its text. */
  readonly value?: string;
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly style: Readonly<Record<string, string>>;
  readonly inlineStyle: string | null;
}

export interface CheckpointEvidence {
  readonly scroll: { readonly x: number; readonly y: number };
  readonly document: { readonly w: number; readonly h: number };
  readonly elements: readonly ElementEvidence[];
}

export async function captureEvidence(page: Page): Promise<CheckpointEvidence> {
  // Computed styles read mid-transition hold the old values, while the screenshot is taken with
  // animations finished. Wait for finite animations and transitions to end (at most 2 s).
  await page.evaluate(async () => {
    const finite = document.getAnimations().filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
    await Promise.race([Promise.all(finite.map((a) => a.finished.catch(() => undefined))), new Promise((r) => setTimeout(r, 2000))]);
  });
  return page.evaluate((props) => {
    const keyOf = (el: Element): string => {
      const parts: string[] = [];
      for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) {
        const parent = e.parentElement;
        const same = parent ? [...parent.children].filter((c) => c.tagName === e!.tagName) : [];
        const cls = [...e.classList].sort().map((c) => `.${c}`).join("");
        parts.unshift(`${e.tagName.toLowerCase()}${cls}${same.length > 1 ? `:${same.indexOf(e) + 1}` : ""}`);
      }
      return parts.join(">");
    };
    const elements = [];
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const style: Record<string, string> = {};
      for (const p of props) style[p] = cs.getPropertyValue(p);
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join(" ").replace(/\s+/g, " ").trim();
      elements.push({
        key: keyOf(el),
        tag: el.tagName.toLowerCase(),
        classes: [...el.classList],
        role: el.getAttribute("role"),
        text: own.slice(0, 160),
        ...(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement ? { value: el.value.slice(0, 160) } : {}),
        box: { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) },
        style,
        inlineStyle: el.getAttribute("style"),
      });
    }
    return {
      scroll: { x: scrollX, y: scrollY },
      document: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight },
      elements,
    };
  }, [...EVIDENCE_PROPERTIES]);
}
