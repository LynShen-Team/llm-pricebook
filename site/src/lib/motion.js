// Shared motion helpers. Everything here does nothing under prefers-reduced-motion: the page then rests.
import { gsap } from 'gsap';

export const EASE = 'power3.inOut';
export const EASE_OUT = 'power3.out';

export function reduced() {
  return typeof window === 'undefined' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Write text without replacing React's own text node (React keeps a reference to it and updates it later).
export function setText(el, text) {
  const n = el.firstChild;
  if (n && n.nodeType === 3 && el.childNodes.length === 1) n.nodeValue = text;
  else el.textContent = text;
}

// Split a rendered price like "≈$1.26" or "¥8,210" into its prefix, number and decimals.
function parse(text) {
  const m = /^([^0-9]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/.exec(text || '');
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, ''));
  const dec = (m[2].split('.')[1] || '').length;
  return { pre: m[1], n, dec, post: m[3], grouped: m[2].includes(',') };
}

// Count an element's number from `from` to the number in its final text; the final text is restored exactly.
export function tweenText(el, from, duration = 0.6, ease = EASE) {
  const final = el.textContent;
  const p = parse(final);
  if (!p || !(from >= 0) || from === p.n) return null;
  const digits = Math.min(4, Math.max(p.dec, p.n < 1 ? 3 : p.n < 10 ? 2 : 0));
  const o = { v: from };
  return gsap.to(o, {
    v: p.n,
    duration,
    ease,
    onUpdate: () => {
      const s = o.v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits, useGrouping: p.grouped || o.v >= 1000 });
      setText(el, p.pre + s + p.post);
    },
    onComplete: () => setText(el, final),
    onInterrupt: () => setText(el, final),
  });
}

export function numberOf(text) {
  return parse(text)?.n;
}

// Arm an element's entrance just before it scrolls into view (nothing visible changes), and play it once it is
// well in view. If the element is already on screen when the page loads, nothing is hidden and nothing plays.
export function onFirstView(el, arm, play, { margin = '0px 0px 25% 0px', threshold = 0.3 } = {}) {
  if (!el || reduced() || !('IntersectionObserver' in window)) return () => {};
  let armed = false;
  let done = false;
  const a = new IntersectionObserver(
    (e) => {
      if (!e[0].isIntersecting || armed) return;
      a.disconnect();
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) return; // already visible: leave it at rest
      armed = true;
      arm();
    },
    { rootMargin: margin },
  );
  const p = new IntersectionObserver(
    (e) => {
      if (!e[0].isIntersecting || done) return;
      done = true;
      p.disconnect();
      if (armed) play();
    },
    { threshold },
  );
  a.observe(el);
  p.observe(el);
  return () => {
    a.disconnect();
    p.disconnect();
  };
}
