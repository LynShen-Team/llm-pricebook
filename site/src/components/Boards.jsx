import { useEffect, useId, useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { onFirstView } from '../lib/motion.js';
import { STR } from '../lib/strings.js';
import { providerName, fmtTokens } from '../lib/format.js';
import { boards, priceOf, money } from '../lib/metrics.js';
import Logo from './Logo.jsx';

function Board({ title, sub, children }) {
  return (
    <article className="board card" data-ui>
      <h3>{title}</h3>
      <p className="board__sub">{sub}</p>
      <ol className="board__list">{children}</ol>
    </article>
  );
}

function Item({ i, m, base, name, w, value, onReveal }) {
  return (
    <li>
      <button type="button" className="board__row" onClick={() => onReveal(m)}>
        <span className="board__rank">{i + 1}</span>
        <Logo id={m.provider} base={base} size={16} />
        <span className="board__name">
          {m.name}
          <span className="board__maker">{name}</span>
        </span>
        <span className="board__val">{value}</span>
        <span className="board__bar" aria-hidden="true">
          <span style={{ width: `${Math.max(1.5, w * 100)}%` }} />
        </span>
      </button>
    </li>
  );
}

// Four small ranked lists: cheapest reasoning model, cheapest vision model, longest context, and the models
// whose lowest platform reference price is furthest below the official price.
export default function Boards({ lang, data, base, platform = [], onReveal }) {
  const S = STR[lang];
  const id = useId();
  const cur = lang === 'zh' ? 'CNY' : 'USD';
  const rate = data.fx.per_usd.CNY;
  const byKey = useMemo(() => new Map(data.models.map((m) => [m.key, m])), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);
  const b = useMemo(() => boards(data.models), [data]);
  const grid = useRef(null);

  // Entrance, once: the bars grow card by card, rank by rank.
  useEffect(() => {
    const bars = () => grid.current.querySelectorAll('.board__bar span');
    return onFirstView(
      grid.current,
      () => gsap.set(bars(), { scaleX: 0, transformOrigin: '0% 50%' }),
      () => gsap.to(bars(), { scaleX: 1, duration: 0.8, ease: 'expo.out', stagger: 0.045, clearProps: 'transform' }),
      { threshold: 0.2 },
    );
  }, []);

  const priced = (keys) => {
    const list = keys.map((k) => byKey.get(k)).filter(Boolean).map((m) => ({ m, p: priceOf(m, 'blended', cur) }));
    const max = Math.max(...list.map((x) => x.p.v));
    return list.map((x, i) => (
      <Item key={x.m.key} i={i} m={x.m} base={base} name={names[x.m.provider]} w={x.p.v / max} value={money(x.p.v, cur, x.p.conv)} onReveal={onReveal} />
    ));
  };
  const ctx = b.context.map((k) => byKey.get(k)).filter(Boolean);
  const ctxMax = Math.max(...ctx.map((m) => m.context_window));
  const conv = (usd) => (cur === 'USD' ? money(usd, 'USD') : money(usd * rate, 'CNY', true));

  return (
    <section className="sect" id="leaders" aria-labelledby={`${id}-h`}>
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id={`${id}-h`}>{S.bdTitle}</h2>
            <p className="sect__sub">{S.bdSub}</p>
          </div>
        </div>
        <div className="boards" ref={grid}>
          <Board title={S.bdReasoning} sub={S.bdPriceSub}>{priced(b.reasoning)}</Board>
          <Board title={S.bdVision} sub={S.bdPriceSub}>{priced(b.vision)}</Board>
          <Board title={S.bdContext} sub={S.bdContextSub}>
            {ctx.map((m, i) => (
              <Item key={m.key} i={i} m={m} base={base} name={names[m.provider]} w={m.context_window / ctxMax} value={fmtTokens(m.context_window)} onReveal={onReveal} />
            ))}
          </Board>
          <article className="board card" data-ui>
            <h3>{S.bdPlatform}</h3>
            <p className="board__sub">{S.bdPlatformSub}</p>
            <div className="legend legend--sm" aria-hidden="true">
              <span><i className="sw sw--off" />{S.official}</span>
              <span><i className="sw sw--a" />{S.lowestPlatform}</span>
            </div>
            <ol className="board__list">
              {platform.map((r, i) => {
                const m = byKey.get(r.key);
                if (!m) return null;
                const pname = r.platformName ? r.platformName[lang] : r.platform;
                return (
                  <li key={r.key}>
                    <button type="button" className="board__row board__row--two" onClick={() => onReveal(m)}>
                      <span className="board__rank">{i + 1}</span>
                      <Logo id={m.provider} base={base} size={16} />
                      <span className="board__name">
                        {m.name}
                        <span className="board__maker">{S.onPlatform.replace('{p}', pname)}</span>
                      </span>
                      <span className="board__val">
                        {conv(r.best)}
                        <span className="board__was">{conv(r.official)}</span>
                      </span>
                      <span className="board__bar board__bar--two" aria-hidden="true">
                        <span className="off" style={{ width: '100%' }} />
                        <span style={{ width: `${Math.max(1.5, (r.best / r.official) * 100)}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </article>
        </div>
      </div>
    </section>
  );
}
