import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR } from '../lib/strings.js';
import { providerName, fmtTokens } from '../lib/format.js';
import { isCurrent, priceOf, money, logScale } from '../lib/metrics.js';
import { reduced, onFirstView } from '../lib/motion.js';
import { Seg } from './PriceChart.jsx';
import Logo from './Logo.jsx';

const pow = (lo, hi, base) => {
  const out = [];
  for (let v = lo; v <= hi * 1.0001; v *= base) out.push(v);
  return out;
};

// Beeswarm: marks that would overlap are moved sideways within their column, nearest free place first, so a pile
// at one context size (1M tokens) spreads into a readable swarm. Deterministic; the y position never moves.
// Worked out on a nominal 1000 x 440 plot with 27px marks; the offset is stored as a % of the plot width.
function swarm(points, X, Y) {
  const W = 1000;
  const H = 440;
  const D = 27;
  const placed = [];
  return points.map((p) => {
    const x = (X(p.x) / 100) * W;
    const y = (Y(p.y) / 100) * H;
    let off = 0;
    for (let k = 0; k < 40; k++) {
      off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7;
      const cx = x + off;
      if (!placed.some((q) => (q.x - cx) ** 2 + (q.y - y) ** 2 < D * D)) break;
    }
    placed.push({ x: x + off, y });
    return (off / W) * 100;
  });
}

// Price against context window, both on log scales, one mark per current model (its maker's logo).
// Motion: the marks settle in once when the plot first comes into view; hovering lifts one mark, dims the rest and
// the tooltip glides to it; the region switch sends the other marks back in a left-to-right wave.
export default function Scatter({ lang, data, base, onReveal }) {
  const S = STR[lang];
  const id = useId();
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const [region, setRegion] = useState('');
  const [hover, setHover] = useState(null);
  const [shown, setShown] = useState(null);
  const plot = useRef(null);
  const tip = useRef(null);
  const firstRegion = useRef(true);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const regionOf = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, p.region])), [data]);

  const pts = useMemo(
    () =>
      data.models
        .filter((m) => isCurrent(m) && m.context_window)
        .map((m) => ({ m, p: priceOf(m, 'blended', cur) }))
        .filter((x) => x.p && x.p.v > 0)
        .sort((a, b) => a.m.context_window - b.m.context_window || a.p.v - b.p.v),
    [data, cur],
  );
  const xs = pts.map((x) => x.m.context_window);
  const ys = pts.map((x) => x.p.v);
  const x0 = 2 ** Math.floor(Math.log2(Math.min(...xs)));
  const x1 = 2 ** Math.ceil(Math.log2(Math.max(...xs)));
  const y0 = 10 ** Math.floor(Math.log10(Math.min(...ys)));
  const y1 = 10 ** Math.ceil(Math.log10(Math.max(...ys)));
  const X = logScale(x0, x1, 0, 100);
  const Y = logScale(y0, y1, 100, 0);
  const xt = pow(x0, x1, x1 / x0 > 1024 ? 4 : 2);
  const yt = pow(y0, y1, 10);
  const dx = useMemo(() => swarm(pts.map(({ m, p }) => ({ x: m.context_window, y: p.v })), X, Y), [pts]); // eslint-disable-line react-hooks/exhaustive-deps
  const posOf = (i) => ({ left: X(pts[i].m.context_window) + dx[i], top: Y(pts[i].p.v) });

  // Entrance, once.
  useEffect(() => {
    const marks = () => plot.current.querySelectorAll('.sc__pt');
    return onFirstView(
      plot.current,
      () => gsap.set(marks(), { opacity: 0, scale: 0.3 }),
      () => gsap.to(marks(), { opacity: (i, el) => (el.classList.contains('is-off') ? 0.12 : 1), scale: (i, el) => (el.classList.contains('is-off') ? 0.45 : 1), duration: 0.6, ease: 'back.out(1.4)', stagger: { amount: 1.1 } }),
      { threshold: 0.35 },
    );
  }, []);

  // Region switch: a wave across the plot, left to right.
  useLayoutEffect(() => {
    const els = [...plot.current.querySelectorAll('.sc__pt')];
    const to = (el) => (el.classList.contains('is-off') ? { scale: 0.45, opacity: 0.12 } : { scale: 1, opacity: 1 });
    if (firstRegion.current || reduced()) {
      firstRegion.current = false;
      if (reduced()) els.forEach((el) => gsap.set(el, to(el)));
      return;
    }
    els.forEach((el, i) => {
      const t = to(el);
      gsap.to(el, { ...t, duration: 0.5, ease: t.scale === 1 ? 'back.out(1.6)' : 'power3.out', delay: (i / els.length) * 0.4, overwrite: 'auto' });
    });
  }, [region]);

  // The tooltip glides from mark to mark and fades when the pointer leaves the plot.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el) return;
    if (hover === null) {
      gsap.to(el, { opacity: 0, duration: 0.18, overwrite: 'auto' });
      return;
    }
    const { left, top } = posOf(hover);
    const side = { xPercent: left > 60 ? -100 : 0, x: left > 60 ? -18 : 18, yPercent: -50 };
    if (reduced() || Number(el.style.opacity || 0) < 0.05) gsap.set(el, { left: `${left}%`, top: `${top}%`, ...side });
    gsap.to(el, { left: `${left}%`, top: `${top}%`, ...side, opacity: 1, duration: reduced() ? 0 : 0.28, ease: 'power3.out', overwrite: 'auto' });
  }, [hover]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = (i) => {
    setHover(i);
    setShown(i);
  };
  const h = shown !== null ? pts[shown] : null;
  return (
    <section className="sect" id="compare" aria-labelledby={`${id}-h`}>
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id={`${id}-h`}>{S.scTitle}</h2>
            <p className="sect__sub">{S.scSub}</p>
          </div>
          <Seg label={S.region} value={region} onChange={setRegion} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
        </div>
        <div className="sc card" data-ui>
          <div className="sc__ylab" aria-hidden="true">{S.scY.replace('{c}', cur)}</div>
          <div className={`sc__plot${hover !== null ? ' is-hover' : ''}`} ref={plot} onMouseLeave={() => setHover(null)}>
            {yt.map((v) => (
              <span key={`y${v}`} className="sc__gy" style={{ top: `${Y(v)}%` }} aria-hidden="true">
                <span>{money(v, cur)}</span>
              </span>
            ))}
            {xt.map((v) => (
              <span key={`x${v}`} className="sc__gx" style={{ left: `${X(v)}%` }} aria-hidden="true">
                <span>{fmtTokens(v)}</span>
              </span>
            ))}
            {pts.map(({ m, p }, i) => {
              const off = region && regionOf[m.provider] !== region;
              const { left, top } = posOf(i);
              return (
                <button
                  key={m.key}
                  type="button"
                  className={`sc__pt${off ? ' is-off' : ''}${hover === i ? ' is-on' : ''}`}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  tabIndex={off ? -1 : 0}
                  aria-label={`${m.name}, ${names[m.provider]}: ${money(p.v, cur, p.conv)}, ${fmtTokens(m.context_window)}`}
                  onMouseEnter={() => enter(i)}
                  onFocus={() => enter(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => onReveal(m)}
                >
                  <span className="sc__in">
                    <Logo id={m.provider} base={base} size={14} />
                  </span>
                </button>
              );
            })}
            <div className="tip" ref={tip} role="status" style={{ opacity: 0 }}>
              {h ? (
                <>
                  <strong>{h.m.name}</strong>
                  <span className="tip__maker">{names[h.m.provider]}</span>
                  <span className="tip__row"><span>{S.mBlended}</span><b>{money(h.p.v, cur, h.p.conv)}</b></span>
                  <span className="tip__row"><span>{S.colContext}</span><b>{fmtTokens(h.m.context_window)}</b></span>
                </>
              ) : null}
            </div>
          </div>
          <div className="sc__xlab" aria-hidden="true">{S.scX}</div>
        </div>
      </div>
    </section>
  );
}
