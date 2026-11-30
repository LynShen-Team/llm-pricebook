import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName } from '../lib/format.js';
import { flagships, priceOf, money, ticks } from '../lib/metrics.js';
import { reduced, EASE, setText } from '../lib/motion.js';
import Logo from './Logo.jsx';

// Segmented control with one sliding indicator. Without script each pressed button carries its own fill.
export function Seg({ label, value, options, onChange, className = '' }) {
  const box = useRef(null);
  const ind = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = box.current?.querySelector('button[aria-pressed="true"]');
    if (!el || !ind.current) return;
    box.current.classList.add('seg--live');
    const to = { x: el.offsetLeft, width: el.offsetWidth };
    if (first.current || reduced()) gsap.set(ind.current, to);
    else gsap.to(ind.current, { ...to, duration: 0.42, ease: EASE, overwrite: true });
    first.current = false;
  }, [value]);
  // Re-measure when fonts load or the control re-wraps.
  useLayoutEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const el = box.current?.querySelector('button[aria-pressed="true"]');
      if (el && ind.current) gsap.set(ind.current, { x: el.offsetLeft, width: el.offsetWidth });
    });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div className={`seg ${className}`} role="group" aria-label={label} ref={box}>
      <span className="seg__ind" ref={ind} aria-hidden="true" />
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

// The first screen's answer: flagship models ranked by price per 1M tokens, drawn to a linear scale from zero.
// Blended = 3 parts input + 1 part output, shown as two segments.
// On a switch everything moves as one: the axis rescales, each bar grows or shrinks to its new value (its two
// segments re-split), its tip label counts to the new number and rides on the bar, and rows slide to their new rank
// (moving rows dim their label while they cross others).
export default function PriceChart({ lang, data, base, play, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const [metric, setMetric] = useState('blended');
  const [cur, setCur] = useState(lang === 'zh' ? 'CNY' : 'USD');
  const [ghostTicks, setGhostTicks] = useState([]);
  const list = useRef(null);
  const axis = useRef(null);
  const before = useRef(null);
  const topRef = useRef(null);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const models = useMemo(() => flagships(data.models), [data]);

  const rows = models
    .map((m) => ({ m, p: priceOf(m, metric, cur) }))
    .filter((r) => r.p)
    .sort((x, y) => x.p.v - y.p.v);
  const tk = ticks(Math.max(...rows.map((r) => r.p.v)), 4);
  const top = tk[tk.length - 1];
  const pct = (v, t = top) => (v / t) * 100;
  const allTicks = [...tk, ...ghostTicks.filter((v) => !tk.includes(v))];

  // Read everything the animation needs before the switch (one batch of reads).
  const remember = () => {
    if (!list.current) return;
    const m = new Map();
    list.current.querySelectorAll('.pc__row').forEach((el) => {
      const bar = el.querySelector('.pc__bar');
      m.set(el.dataset.key, { y: el.offsetTop, v: Number(bar.dataset.v), a: Number(bar.dataset.a), b: Number(bar.dataset.b) });
    });
    before.current = { rows: m, top, ticks: tk };
  };
  const change = (fn) => (v) => {
    remember();
    fn(v);
  };

  useLayoutEffect(() => {
    const els = [...list.current.querySelectorAll('.pc__row')];
    const bars = els.map((el) => el.querySelector('.pc__bar'));
    if (topRef.current === null) {
      topRef.current = top;
      // Entrance: bars grow from zero in order, then their labels appear.
      if (play && !reduced()) {
        gsap.fromTo(bars, { width: '0%' }, { width: (i, el) => `${el.dataset.w}%`, duration: 1.1, ease: 'expo.out', stagger: 0.035, delay: 0.35 });
        gsap.fromTo(els.map((el) => el.querySelector('.pc__val')), { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.035, delay: 0.75 });
      }
      return;
    }
    const prev = before.current;
    before.current = null;
    topRef.current = top;
    if (!prev || reduced()) {
      setGhostTicks([]);
      return;
    }
    const D = 0.75;
    const ys = els.map((el) => el.offsetTop);
    const state = { t: 0 };
    const tickEls = [...axis.current.querySelectorAll('.pc__tick')];
    const items = els.map((el, i) => {
      const o = prev.rows.get(el.dataset.key) || { v: 0, a: 0, b: 0 };
      const bar = bars[i];
      return {
        bar,
        segA: bar.querySelector('.pc__a'),
        segB: bar.querySelector('.pc__b'),
        val: el.querySelector('.pc__val'),
        final: el.querySelector('.pc__val').textContent,
        prefix: el.querySelector('.pc__val').textContent.replace(/[0-9.,]+$/, ''),
        o,
        n: { v: Number(bar.dataset.v), a: Number(bar.dataset.a), b: Number(bar.dataset.b) },
        dy: o.y === undefined ? 0 : o.y - ys[i],
      };
    });
    const lerp = (a, b, t) => a + (b - a) * t;
    const digits = (v) => (v < 0.1 ? 3 : v < 10 ? 2 : v < 100 ? 1 : 0);
    const render = () => {
      const t = state.t;
      const topNow = lerp(prev.top, top, t);
      for (const it of items) {
        const v = lerp(it.o.v, it.n.v, t);
        it.bar.style.width = `${(v / topNow) * 100}%`;
        if (it.segA) it.segA.style.flexGrow = lerp(it.o.a, it.n.a, t);
        if (it.segB) it.segB.style.flexGrow = lerp(it.o.b, it.n.b, t);
        setText(it.val, t >= 1 ? it.final : it.prefix + v.toLocaleString('en-US', { maximumFractionDigits: digits(v) }));
      }
      for (const el of tickEls) {
        const v = Number(el.dataset.v);
        el.style.left = `${(v / topNow) * 100}%`;
        const inNew = tk.includes(v);
        const inOld = prev.ticks.includes(v);
        const x = (v / topNow) * 100;
        el.style.opacity = String((inNew && inOld ? 1 : inNew ? t : 1 - t) * (x > 101 ? 0 : 1));
      }
    };
    render();
    const tl = gsap.timeline({ onComplete: () => setGhostTicks([]) });
    tl.to(state, { t: 1, duration: D, ease: EASE, onUpdate: render }, 0);
    items.forEach((it) => {
      if (!it.dy) return;
      const row = it.bar.closest('.pc__row');
      tl.fromTo(row, { y: it.dy }, { y: 0, duration: D, ease: EASE, clearProps: 'transform' }, 0);
      tl.fromTo(it.val, { opacity: 1 }, { keyframes: [{ opacity: 0.15, duration: D * 0.35 }, { opacity: 0.15, duration: D * 0.3 }, { opacity: 1, duration: D * 0.35 }], ease: 'none' }, 0);
    });
    return () => tl.kill();
  }, [metric, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the outgoing ticks rendered while the axis rescales.
  const switchTo = (fn) =>
    change((v) => {
      if (!reduced()) setGhostTicks(tk);
      fn(v);
    });

  const anyConv = rows.some((r) => r.p.conv);
  return (
    <figure className="pc card" aria-labelledby={`${id}-t`} data-ui>
      <div className="pc__head">
        <div>
          <h2 className="pc__title" id={`${id}-t`}>{S.chartTitle}</h2>
          <p className="pc__sub">{S[`chartSub_${metric}`]}</p>
        </div>
        <div className="pc__ctl">
          <Seg label={S.metric} value={metric} onChange={switchTo(setMetric)} options={[['blended', S.mBlended], ['input', S.colInput], ['output', S.colOutput]]} />
          <Seg label={S.currency} value={cur} onChange={switchTo(setCur)} options={[['USD', 'USD'], ['CNY', 'CNY']]} />
        </div>
      </div>
      <div className={`legend pc__legend${metric === 'blended' ? '' : ' is-single'}`} aria-hidden="true">
        <span className={metric === 'output' ? 'is-off' : ''}><i className="sw sw--a" />{metric === 'blended' ? `${S.colInput} × ¾` : S.colInput}</span>
        <span className={metric === 'input' ? 'is-off' : ''}><i className="sw sw--b" />{metric === 'blended' ? `${S.colOutput} × ¼` : S.colOutput}</span>
      </div>
      <div className="pc__plot">
        <div className="pc__axis" aria-hidden="true" ref={axis}>
          {allTicks.map((v) => (
            <span key={v} className="pc__tick" data-v={v} style={{ left: `${pct(v)}%`, opacity: tk.includes(v) ? 1 : 0 }}>
              <span>{money(v, cur)}</span>
            </span>
          ))}
        </div>
        <ol className="pc__rows" ref={list}>
          {rows.map(({ m, p }) => {
            const w = pct(p.v);
            return (
              <li key={m.key} className="pc__row" data-key={m.key}>
                <button type="button" className="pc__btn" onClick={() => onReveal(m)} aria-label={`${m.name}, ${names[m.provider]}: ${money(p.v, cur, p.conv)}`}>
                  <span className="pc__lab">
                    <Logo id={m.provider} base={base} size={18} />
                    <span className="pc__name">{m.name}</span>
                  </span>
                  <span className="pc__track">
                    <span className="pc__bar" data-w={w.toFixed(3)} data-v={p.v} data-a={p.a} data-b={p.b} style={{ width: `${w.toFixed(3)}%` }}>
                      <span className="pc__fill">
                        <span className="pc__seg pc__a" style={{ flexGrow: p.a }} />
                        <span className="pc__seg pc__b" style={{ flexGrow: p.b }} />
                      </span>
                      <span className="pc__val">{money(p.v, cur, p.conv)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="pc__note">
        {S.chartNote}
        {anyConv ? ` ${S.chartNoteFx}` : ''}
      </figcaption>
    </figure>
  );
}

