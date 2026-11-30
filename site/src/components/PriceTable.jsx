import { memo, useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { STR, t } from '../lib/strings.js';
import { CAPS, mainRow, usd, fmtTokens, bandText, matchesQuery, providerName } from '../lib/format.js';
import { priceOf, money } from '../lib/metrics.js';
import { Seg } from './PriceChart.jsx';
import { reduced, EASE, tweenText, numberOf } from '../lib/motion.js';
import { Price, Detail } from './Detail.jsx';
import Logo from './Logo.jsx';

const SORTERS = {
  name: (m) => m.name.toLowerCase(),
  provider: (m) => m.provider,
  input: (m) => usd(mainRow(m), 'input'),
  output: (m) => usd(mainRow(m), 'output'),
  blended: (m) => priceOf(m, 'blended', 'USD')?.v ?? null,
  context: (m) => m.context_window,
};

function sortList(list, sort, dir) {
  if (!sort || !SORTERS[sort]) return list;
  const key = SORTERS[sort];
  const sign = dir === 'desc' ? -1 : 1;
  return list
    .map((m, i) => [m, key(m), i])
    .sort((a, b) => {
      const av = a[1];
      const bv = b[1];
      if (av === null || av === undefined) return bv === null || bv === undefined ? a[2] - b[2] : 1;
      if (bv === null || bv === undefined) return -1;
      if (av < bv) return -sign;
      if (av > bv) return sign;
      return a[2] - b[2];
    })
    .map(([m]) => m);
}

function Spec({ value, field, m, S }) {
  if (value) return fmtTokens(value);
  if (m.unverified.includes(field)) return <span className="pending">{S.pending}</span>;
  return <span className="nil">{S.none}</span>;
}

// Blended price in the table's currency: the row's own currency for "Original".
function blendedIn(m, cur) {
  const r = mainRow(m);
  if (!r) return null;
  return priceOf(m, 'blended', cur === 'orig' ? r.currency : cur);
}

// The detail row opens and closes by height, both ways; its content stays mounted until it has closed.
function DetailRow({ m, open, cur, lang, base }) {
  const [mounted, setMounted] = useState(open);
  const box = useRef(null);
  useLayoutEffect(() => {
    if (open) setMounted(true);
  }, [open]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !mounted) return undefined;
    if (open) {
      if (reduced()) return undefined;
      const tw = gsap.fromTo(el, { height: 0 }, { height: 'auto', duration: 0.45, ease: EASE, clearProps: 'height' });
      return () => tw.kill();
    }
    if (reduced()) {
      setMounted(false);
      return undefined;
    }
    const tw = gsap.to(el, { height: 0, duration: 0.35, ease: EASE, onComplete: () => setMounted(false) });
    return () => tw.kill();
  }, [open, mounted]);
  return (
    <tr className="d" data-flip-id={`${m.key}#d`} hidden={!mounted}>
      <td colSpan={7}>
        <div className="dclip" ref={box}>{mounted ? <Detail m={m} cur={cur} lang={lang} base={base} /> : null}</div>
      </td>
    </tr>
  );
}

const Row = memo(function Row({ m, lang, base, cur, isOpen, provider, max, onToggle }) {
  const S = STR[lang];
  const r = mainRow(m);
  const next = (m.upcoming || []).map((u) => u.from).sort()[0];
  const bl = blendedIn(m, cur);
  const bu = priceOf(m, 'blended', 'USD');
  const w = bu ? Math.max(0.6, (bu.v / max) * 100) : 0;
  return (
    <>
      <tr
        className={`m${isOpen ? ' open' : ''}`}
        data-key={m.key}
        data-flip-id={m.key}
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={(e) => {
          if (!e.target.closest('a')) onToggle(m.key);
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
            e.preventDefault();
            onToggle(m.key);
          }
        }}
      >
        <th scope="row" className="name">
          <span className="name__in">
            <Logo id={m.provider} base={base} size={22} />
            <span className="name__txt">
              <span className="nm">
                {m.name}
                {S.status[m.status] ? <span className={`badge s-${m.status}`}>{S.status[m.status]}</span> : null}
                {next ? <span className="badge s-change">{t(lang, 'changes', { d: next.slice(5) })}</span> : null}
              </span>
              <span className="id" title={r && r.when ? `${m.id} · ${bandText(r.when, lang)}` : m.id}>
                {m.id}
                {r && r.when ? ` · ${bandText(r.when, lang)}` : ''}
              </span>
            </span>
          </span>
        </th>
        <td className="prov">{provider}</td>
        <td className="num price" data-c={`${m.key}:i`}><Price row={r} field="input" m={m} cur={cur} lang={lang} /></td>
        <td className="num price" data-c={`${m.key}:o`}><Price row={r} field="output" m={m} cur={cur} lang={lang} /></td>
        <td className="blend">
          {bl ? (
            <span className="blend__in">
              <span className="blend__v price" data-c={`${m.key}:b`}>{money(bl.v, cur === 'orig' ? r.currency : cur, bl.conv)}</span>
              <span className="blend__bar" aria-hidden="true">
                <span style={{ width: `${w}%` }}>
                  <i className="pc__a" style={{ flexGrow: bl.a }} />
                  <i className="pc__b" style={{ flexGrow: bl.b }} />
                </span>
              </span>
            </span>
          ) : (
            <span className="nil">{S.none}</span>
          )}
        </td>
        <td className="num"><Spec value={m.context_window} field="context_window" m={m} S={S} /></td>
        <td className="chevc" aria-hidden="true">
          <svg className="chev" viewBox="0 0 16 16" width="14" height="14"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </td>
      </tr>
      <DetailRow m={m} open={isOpen} cur={cur} lang={lang} base={base} />
    </>
  );
});

export default function PriceTable({ lang, data, base, filters, update, open, setOpen }) {
  const S = STR[lang];
  const body = useRef(null);
  const flip = useRef(null);
  const q = useDeferredValue(filters.q);
  const region = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, p.region])), [data]);
  const names = useMemo(() => Object.fromEntries(data.providers.map((p) => [p.id, providerName(p, lang)])), [data, lang]);

  const list = useMemo(() => {
    const f = filters;
    const out = data.models.filter((m) => {
      if (!f.legacy && (m.status === 'legacy' || m.status === 'deprecated')) return false;
      if (f.provider && m.provider !== f.provider) return false;
      if (f.region && region[m.provider] !== f.region) return false;
      for (const c of f.caps) if (m.capabilities[c] !== true) return false;
      return matchesQuery(m, q);
    });
    return sortList(out, f.sort, f.dir);
  }, [data, region, q, filters.legacy, filters.provider, filters.region, filters.caps, filters.sort, filters.dir]); // eslint-disable-line react-hooks/exhaustive-deps

  const max = useMemo(() => Math.max(1e-9, ...list.map((m) => priceOf(m, 'blended', 'USD')?.v ?? 0)), [list]);

  // Every change to the list moves as one: rows that stay slide from their old place, rows that leave fade and fold
  // away (a snapshot of them, laid over the table), rows that arrive rise in. Only rows on screen move; all DOM reads
  // happen in one batch before and one batch after the change.
  const sheet = useRef(null);
  const ghosts = useRef(null);
  const count = useRef(null);
  const rowsOf = () => [...body.current.querySelectorAll('tr.m, tr.d:not([hidden])')];
  const snap = () => {
    if (!body.current || reduced()) return;
    const vh = window.innerHeight;
    const sTop = sheet.current.getBoundingClientRect().top;
    const width = body.current.parentElement.offsetWidth;
    const rows = rowsOf().map((el) => {
      const r = el.getBoundingClientRect();
      const vis = r.bottom > -40 && r.top < vh + 40;
      return { el, id: el.dataset.flipId, top: r.top - sTop, h: r.height, vis, cells: vis ? [...el.children].map((c) => c.offsetWidth) : null };
    });
    flip.current = { rows: new Map(rows.map((r) => [r.id, r])), width, n: numberOf(count.current?.textContent) };
  };
  const change = (patch) => {
    snap();
    update(patch);
  };
  const setSort = (key) => {
    if (filters.sort !== key) change({ sort: key, dir: 'asc' });
    else if (filters.dir === 'asc') change({ dir: 'desc' });
    else change({ sort: '', dir: 'asc' });
  };
  useLayoutEffect(() => {
    const prev = flip.current;
    if (!prev) return;
    flip.current = null;
    const vh = window.innerHeight;
    const sTop = sheet.current.getBoundingClientRect().top;
    const now = rowsOf().map((el) => {
      const r = el.getBoundingClientRect();
      return { el, id: el.dataset.flipId, top: r.top - sTop, vis: r.bottom > -40 && r.top < vh + 40 };
    });
    const here = new Set(now.map((r) => r.id));
    let k = 0;
    for (const r of now) {
      if (!r.vis) continue;
      const o = prev.rows.get(r.id);
      const dy = o ? o.top - r.top : null;
      if (dy === 0) continue;
      if (dy !== null && Math.abs(dy) < vh) gsap.fromTo(r.el, { y: dy }, { y: 0, duration: 0.55, ease: EASE, clearProps: 'transform' });
      else gsap.fromTo(r.el, { y: 16, opacity: 0.25 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', delay: Math.min(k++, 12) * 0.018, clearProps: 'transform,opacity' });
    }
    // Leaving rows: a copy of each, at its old place, fades and folds up.
    for (const o of prev.rows.values()) {
      if (!o.vis || here.has(o.id) || !o.cells) continue;
      const tbl = document.createElement('table');
      tbl.className = 'ghost';
      tbl.style.width = `${prev.width}px`;
      tbl.style.top = `${o.top}px`;
      const tb = document.createElement('tbody');
      const tr = o.el.cloneNode(true);
      tr.className = 'gone';
      tr.removeAttribute('data-key');
      tr.removeAttribute('data-flip-id');
      tr.removeAttribute('tabindex');
      [...tr.children].forEach((c, i) => {
        c.style.width = `${o.cells[i]}px`;
      });
      tb.appendChild(tr);
      tbl.appendChild(tb);
      ghosts.current.appendChild(tbl);
      gsap.to(tbl, { opacity: 0, scaleY: 0.5, y: -6, duration: 0.32, ease: 'power2.in', onComplete: () => tbl.remove() });
    }
    if (count.current && prev.n !== undefined) tweenText(count.current, prev.n, 0.5);
  }, [list]);

  // Switching currency: every price on screen counts from its old number to its new one.
  const curFrom = useRef(null);
  const setCur = (v) => {
    if (v === filters.cur) return;
    if (!reduced() && body.current) {
      const vh = window.innerHeight;
      const m = new Map();
      body.current.querySelectorAll('[data-c]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < vh) m.set(el.dataset.c, numberOf(el.textContent));
      });
      curFrom.current = m;
    }
    update({ cur: v });
  };
  useLayoutEffect(() => {
    const m = curFrom.current;
    if (!m) return;
    curFrom.current = null;
    body.current.querySelectorAll('[data-c]').forEach((el) => {
      const from = m.get(el.dataset.c);
      if (from === undefined) return;
      const t = el.querySelector('.conv') || el;
      tweenText(t, from, 0.6);
    });
  }, [filters.cur]);

  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const th = (key, label, cls = '') => {
    const sorted = filters.sort === key;
    return (
      <th scope="col" className={cls} aria-sort={sorted ? (filters.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
        <button type="button" onClick={() => setSort(key)}>
          {label}
          <svg className="sort" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 2 8 6H2z" fill="currentColor" /></svg>
        </button>
      </th>
    );
  };

  return (
    <section className="sect prices" id="prices" aria-labelledby="prices-h">
      <div className="wrap">
        <div className="sect__head">
          <div>
            <h2 id="prices-h">{S.pricesH2}</h2>
            <p className="sect__sub" aria-live="polite">
              <span ref={count}>{list.length}</span>
              {t(lang, 'shown', { n: '', t: data.models.length })} · {S.perM}
            </p>
          </div>
          <Seg
            className="seg--cur"
            label={S.currency}
            value={filters.cur}
            onChange={setCur}
            options={[['orig', S.curOrig], ['USD', 'USD'], ['CNY', 'CNY']]}
          />
        </div>
        <div className="tools" role="search">
          <label className="tools__field">
            <span className="sr">{S.search}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <input type="search" placeholder={S.search} autoComplete="off" spellCheck="false" value={filters.q} onChange={(e) => change({ q: e.target.value })} />
          </label>
          <Seg label={S.region} value={filters.region} onChange={(v) => change({ region: v })} options={[['', S.regionAll], ['intl', S.regionIntl], ['cn', S.regionCn]]} />
          <div className="chips">
            {CAPS.map((k) => {
              const on = filters.caps.includes(k);
              return (
                <button key={k} type="button" className="chip" aria-pressed={on} onClick={() => change({ caps: on ? filters.caps.filter((c) => c !== k) : [...filters.caps, k] })}>
                  {S[k]}
                </button>
              );
            })}
            <button type="button" className="chip" aria-pressed={filters.legacy} onClick={() => change({ legacy: !filters.legacy })}>
              {S.legacy}
            </button>
          </div>
          <label className="tools__sel">
            <span className="sr">{S.colProvider}</span>
            <select value={filters.provider} onChange={(e) => change({ provider: e.target.value })}>
              <option value="">{S.allProviders}</option>
              {data.providers.map((p) => (
                <option key={p.id} value={p.id}>{names[p.id]}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="sheet card" data-ui ref={sheet}>
          <div className="ghosts" ref={ghosts} aria-hidden="true" />
          <div className="scroller">
            <table>
              <caption className="sr">{`${S.pricesH2}, ${S.perM}`}</caption>
              <thead>
                <tr>
                  {th('name', S.colModel, 'name')}
                  {th('provider', S.colProvider, 'prov')}
                  {th('input', S.colInput, 'num')}
                  {th('output', S.colOutput, 'num')}
                  {th('blended', S.mBlendedCol, 'blend')}
                  {th('context', S.colContext, 'num')}
                  <th scope="col" className="chevc"><span className="sr">{S.details}</span></th>
                </tr>
              </thead>
              <tbody ref={body}>
                {list.length ? (
                  list.map((m) => (
                    <Row key={m.key} m={m} lang={lang} base={base} cur={filters.cur} isOpen={open.has(m.key)} provider={names[m.provider]} max={max} onToggle={toggle} />
                  ))
                ) : (
                  <tr className="empty"><td colSpan={7}>{S.empty}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
