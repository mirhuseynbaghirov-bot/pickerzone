import { lazy, StrictMode, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  ACTIVE_SEASON, app, BRAND, buyLabel, FILTERS, getSeason, isFirebaseConfigured, Logo, normalizeProduct,
  initial, SafeImage, SEED_PRODUCTS, STORES, tileBg, useEscape, type Product, type Season,
} from './shared';
import Snow from './snow';
import './style.css';

const AdminPage = lazy(() => import('./admin'));
document.documentElement.classList.add('js');


type TikTokPixel = {
  track: (event: string, params?: Record<string, string>) => void;
};

type MetaPixel = {
  (...args: unknown[]): void;
};

function trackAffiliateClick(p: Product) {
  const w = window as Window & {
    ttq?: TikTokPixel;
    fbq?: MetaPixel;
  };

  // Meta Pixel: track affiliate link clicks
  w.fbq?.('trackCustom', 'AffiliateClick', {
    content_ids: [p.id],
    content_type: 'product',
    content_name: p.title,
  });

  // TikTok Pixel: existing tracking preserved
  w.ttq?.track('ClickButton', {
    content_id: p.id,
    content_type: 'product',
    content_name: p.title,
  });
}


function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } }, [key, value]);
  return [value, setValue] as const;
}

// Fades an element in the first time it scrolls into view.
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, shown] as const;
}

function Reveal({ as: Tag = 'div', delay = 0, className = '', children }: { as?: 'div' | 'section'; delay?: number; className?: string; children: ReactNode }) {
  const [ref, shown] = useReveal<HTMLDivElement>();
  return <Tag ref={ref as never} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ ['--i' as string]: delay }}>{children}</Tag>;
}

function useScrolled(offset = 12) {
  const [v, setV] = useState(false);
  useEffect(() => {
    const on = () => setV(window.scrollY > offset);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [offset]);
  return v;
}

interface Catalog { activeSeason: string; products: Product[] }
const CACHE_KEY = 'pz:catalog:v1';
const seedCatalog = (): Catalog => ({ activeSeason: ACTIVE_SEASON, products: SEED_PRODUCTS });

async function fetchCatalog() {
  const { collection, doc, getDoc, getDocs, getFirestore } = await import('firebase/firestore/lite');
  const db = getFirestore(app!);
  const [settings, snap] = await Promise.all([getDoc(doc(db, 'settings', 'general')), getDocs(collection(db, 'products'))]);
  const s = settings.data()?.activeSeason;
  return { activeSeason: typeof s === 'string' ? s : undefined, products: snap.docs.map((d) => normalizeProduct(d.id, d.data())) };
}

// Cached data shows instantly, then refreshes from Firestore. Empty/failed Firestore falls back to seed data.
function useCatalog() {
  const [data, setData] = useState<Catalog | null>(() => {
    if (!isFirebaseConfigured) return seedCatalog();
    try { const raw = localStorage.getItem(CACHE_KEY); return raw ? (JSON.parse(raw) as Catalog) : null; } catch { return null; }
  });
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let off = false;
    fetchCatalog().then((r) => {
      if (off) return;
      if (r.products.length === 0) return setData({ activeSeason: r.activeSeason ?? ACTIVE_SEASON, products: SEED_PRODUCTS });
      const next = { activeSeason: r.activeSeason ?? ACTIVE_SEASON, products: r.products };
      setData(next);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    }).catch(() => { if (!off) setData((prev) => prev ?? seedCatalog()); });
    return () => { off = true; };
  }, []);
  return useMemo(() => {
    const season = getSeason(data?.activeSeason);
    return { loading: data === null, season, products: (data?.products ?? []).filter((p) => p.isActive && p.season === season.id) };
  }, [data]);
}

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const IconSearch = () => <svg width="20" height="20" viewBox="0 0 24 24" {...S} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
const IconHeart = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M20.8 5.6a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21.8l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z" /></svg>;
const IconShare = () => <svg width="18" height="18" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>;
const IconCompare = ({ size = 17 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M7 4v16M17 4v16M3 8h8M13 16h8" /></svg>;
const IconCheck = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} strokeWidth={2.6} aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
const IconUp = () => <svg width="20" height="20" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>;
const IconClose = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
const IconLock = () => <svg width="14" height="14" viewBox="0 0 24 24" {...S} aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const IconEye = () => <svg width="15" height="15" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>;
const Arrow = () => <svg width="16" height="16" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
const IconSnow = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...S} strokeWidth={1.8} aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a} 12 12)`} d="M12 12V2.5M9.6 5 12 7.4 14.4 5" />)}
  </svg>
);

const rank = (p: Product) => (p.badge === 'Top Pick' ? 0 : p.badge === 'Trending' ? 1 : 2);
const storeName = (p: Product) => STORES.find((s) => s.id === p.store)?.label;

function Announce({ season }: { season: Season }) {
  return (
    <div className="announce">
      <div className="wrap">
        <span><b>{season.badge}</b> is live<span className="long"> — hand-picked finds, compared side by side</span></span>
        <a href="#disclosure">Affiliate disclosure</a>
      </div>
    </div>
  );
}

function useCountdown(date?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!date) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, [date]);
  if (!date) return null;
  const diff = new Date(date).getTime() - now;
  if (!(diff > 0)) return null;
  return { d: Math.floor(diff / 86_400_000), h: Math.floor(diff / 3_600_000) % 24, m: Math.floor(diff / 60_000) % 60, s: Math.floor(diff / 1000) % 60 };
}
const pad = (n: number) => String(n).padStart(2, '0');

function MiniCountdown({ season }: { season: Season }) {
  const cd = useCountdown(season.countdown?.date);
  if (!cd) return null;
  return <span className="sn-cd"><IconSnow size={14} /><b>{cd.d}</b> {cd.d === 1 ? 'day' : 'days'} {season.countdown?.label}</span>;
}

/* ---------- header: Amazon-style search with live suggestions + category strip ---------- */

interface HeaderProps {
  products: Product[]; query: string; onQuery: (v: string) => void; filter: string; onFilter: (id: string) => void;
  onOpen: (p: Product) => void; season: Season; savedCount: number; onOpenSaved: () => void;
  snowAvailable: boolean; snowOn: boolean; onToggleSnow: () => void;
}

function Header({ products, query, onQuery, filter, onFilter, onOpen, season, savedCount, onOpenSaved, snowAvailable, snowOn, onToggleSnow }: HeaderProps) {
  const [bump, setBump] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setBump(true); const t = window.setTimeout(() => setBump(false), 450); return () => window.clearTimeout(t);
  }, [savedCount]);

  const q = query.trim().toLowerCase();
  const sugg = useMemo(
    () => (q ? products.filter((p) => `${p.title} ${p.category} ${p.bestFor}`.toLowerCase().includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, 5) : []),
    [products, q],
  );
  const open = focused && sugg.length > 0;
  useEffect(() => setActive(-1), [q]);

  const choose = (p: Product) => { setFocused(false); (document.activeElement as HTMLElement | null)?.blur(); onOpen(p); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' && open) { e.preventDefault(); setActive((i) => (i + 1) % sugg.length); }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); setActive((i) => (i <= 0 ? sugg.length - 1 : i - 1)); }
    else if (e.key === 'Enter' && open && active >= 0) { e.preventDefault(); choose(sugg[active]); }
    else if (e.key === 'Escape') setFocused(false);
  };

  return (
    <header className="hdr">
      <div className="hdr-top">
        <div className="wrap">
          <Logo light />
          <form className="sbar" role="search" onSubmit={(e) => { e.preventDefault(); setFocused(false); (document.activeElement as HTMLElement | null)?.blur(); }}>
            <select value={filter} onChange={(e) => onFilter(e.target.value)} aria-label="Category">
              {FILTERS.map((f) => <option key={f.id} value={f.id}>{f.id === 'all' ? 'All picks' : f.label}</option>)}
            </select>
            <input
              type="search" value={query} onChange={(e) => onQuery(e.target.value)} onKeyDown={onKey}
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              placeholder="Search lights, mugs, gift bundles…" aria-label="Search picks" autoComplete="off"
              role="combobox" aria-expanded={open} aria-controls="sugg" aria-autocomplete="list"
            />
            <button type="submit" aria-label="Search"><IconSearch /></button>
            {open && (
              <ul className="sugg" id="sugg" role="listbox">
                {sugg.map((p, i) => (
                  <li key={p.id} role="option" aria-selected={i === active}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)} className={i === active ? 'on' : ''}>
                      <span className="th"><SafeImage src={p.image} alt={p.title} category={p.category} /></span>
                      <span className="tx"><b>{p.title}</b><span>{p.category}{p.badge ? ` · ${p.badge}` : ''}</span></span>
                      <Arrow />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>
          <div className="hdr-actions">
            {snowAvailable && (
              <button onClick={onToggleSnow} aria-pressed={snowOn} aria-label={snowOn ? 'Turn snow off' : 'Turn snow on'} className="icon-btn">
                <IconSnow /><span className="hide-sm">{snowOn ? 'On' : 'Off'}</span>
              </button>
            )}
            <button onClick={onOpenSaved} className="icon-btn" aria-label={`My Picks, ${savedCount} saved`}>
              <IconHeart size={18} /> <span className="hide-sm">My Picks</span>
              <span className={`count ${bump ? 'bump' : ''}`}>{savedCount}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="subnav">
        <div className="wrap no-scrollbar">
          {FILTERS.map((f) => <button key={f.id} className="sn" aria-pressed={filter === f.id} onClick={() => onFilter(f.id)}>{f.label}</button>)}
          <a className="sn" href="#how">How we pick</a>
          <span className="sn-right"><MiniCountdown season={season} /></span>
        </div>
      </div>
    </header>
  );
}

/* ---------- the banner lives inside the product grid, so products are visible on arrival ---------- */

const renderHeadline = (h: string) => h.split('*').map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));

function Flake() {
  return (
    <svg className="b-flake" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 100 100)`}>
          <path d="M100 100V12M100 38l-16-14M100 38l16-14M100 62l-24-18M100 62l24-18M100 84l-14-10M100 84l14-10" />
        </g>
      ))}
      <circle cx="100" cy="100" r="14" />
    </svg>
  );
}

function Banner({ season, products, onFilter, onOpen }: { season: Season; products: Product[]; onFilter: (id: string) => void; onOpen: (p: Product) => void }) {
  const cd = useCountdown(season.countdown?.date);
  const feature = useMemo(() => [...products].sort((a, b) => rank(a) - rank(b)).slice(0, 3), [products]);
  return (
    <section className={`banner ${season.heroClass}`} aria-label={season.name}>
      <i className="aurora" aria-hidden="true" />
      <Flake />
      <span className="b-eyebrow"><IconSnow size={15} />{season.badge}</span>
      <h1>{renderHeadline(season.headline)}</h1>
      <p className="b-sub">{season.subline}</p>
      {cd && (
        <div className="b-cd" role="timer" aria-label={`Time ${season.countdown?.label}`}>
          {([['days', cd.d], ['hrs', cd.h], ['min', cd.m], ['sec', cd.s]] as const).map(([l, v]) => <div key={l}><b>{pad(v)}</b><span>{l}</span></div>)}
          <p>{season.countdown?.label}</p>
        </div>
      )}
      <div className="b-quick">
        {FILTERS.filter((f) => f.id !== 'all').map((f) => <button key={f.id} onClick={() => onFilter(f.id)}>{f.label}<Arrow /></button>)}
      </div>
      {feature.length > 0 && (
        <div className="b-now">
          <h2>Right now</h2>
          {feature.map((p, i) => (
            <button key={p.id} onClick={() => onOpen(p)}>
              <span className="n">{i + 1}</span>
              <span className="th"><SafeImage src={p.image} alt={p.title} category={p.category} /></span>
              <span className="tx"><b>{p.title}</b><span>{p.badge ?? p.category}</span></span>
              <Arrow />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- product card ---------- */

function ProductCard({ product: p, index, saved, comparing, onOpen, onSave, onCompare }: { product: Product; index: number; saved: boolean; comparing: boolean; onOpen: () => void; onSave: () => void; onCompare: () => void }) {
  return (
    <article id={`p-${p.id}`} style={{ ['--i' as string]: Math.min(index, 11) }} className={`pc ${comparing ? 'cmp' : ''}`}>
      <div className="pc-media">
        <SafeImage src={p.image} alt={p.title} category={p.category} />
        {p.badge && <span className={`badge ${p.badge === 'Top Pick' ? 'top' : 'trend'}`}>{p.badge === 'Top Pick' ? 'Top pick' : 'Trending'}</span>}
        <div className="pc-tools">
          <button onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${p.title} from My Picks` : `Save ${p.title} to My Picks`} className="rbtn heart"><IconHeart size={17} /></button>
          <button onClick={onCompare} aria-pressed={comparing} aria-label={comparing ? `Remove ${p.title} from comparison` : `Compare ${p.title}`} title="Compare" className="rbtn cmpbtn"><IconCompare size={16} /></button>
        </div>
        <span className="qv" aria-hidden="true"><IconEye /> Quick view</span>
      </div>
      <div className="pc-body">
        <span className="pc-cat">{p.category}</span>
        <h3><button className="pc-title" onClick={onOpen}>{p.title}</button></h3>
        {p.bestFor && <p className="pc-best"><i>Best for</i> {p.bestFor}</p>}
        <div className="pc-foot">
          <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="buy">{buyLabel(p)} <Arrow /></a>
        </div>
      </div>
    </article>
  );
}

function ProductSkeleton({ count = 10 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skel" aria-hidden="true">
          <div className="b" style={{ aspectRatio: '4/3', borderRadius: 0 }} />
          <div style={{ padding: 14, display: 'grid', gap: 10 }}><div className="b" style={{ height: 11, width: '35%' }} /><div className="b" style={{ height: 16, width: '85%' }} /><div className="b" style={{ height: 38, marginTop: 6, borderRadius: 999 }} /></div>
        </div>
      ))}
    </>
  );
}

/* ---------- product pop-up (quick view) ---------- */

interface ModalProps {
  product: Product; more: Product[]; saved: boolean; comparing: boolean;
  onClose: () => void; onSwap: (p: Product) => void; onSave: () => void; onCompare: () => void; onShare: () => void;
}

function ProductModal({ product: p, more, saved, comparing, onClose, onSwap, onSave, onCompare, onShare }: ModalProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const titleId = `pm-title-${p.id}`;
  useEscape(onClose);

  // lock page scroll, move focus in, hand it back on close
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add('pm-lock');
    dialog.current?.focus();
    return () => { document.documentElement.classList.remove('pm-lock'); prev?.focus?.(); };
  }, []);
  // switching to another product scrolls the pop-up back to the top
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [p.id]);

  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialog.current) return;
    const els = [...dialog.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
    if (!els.length) return;
    const a = els[0], z = els[els.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === dialog.current)) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };

  const store = storeName(p);
  return (
    <div className="overlay pm-ov" onClick={onClose}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="pm" onClick={(e) => e.stopPropagation()} onKeyDown={trap}>
        <button onClick={onClose} className="close pm-x" aria-label="Close"><IconClose /></button>
        <div className="pm-scroll" ref={scroller}>
          <div className="pm-main" key={p.id}>
            <div className="pm-media">
              <SafeImage src={p.image} alt={p.title} category={p.category} />
              {p.badge && <span className={`badge lg ${p.badge === 'Top Pick' ? 'top' : 'trend'}`}>{p.badge === 'Top Pick' ? 'Top pick' : 'Trending'}</span>}
            </div>
            <div className="pm-info">
              <span className="pm-cat">{p.category}</span>
              <h2 id={titleId}>{p.title}</h2>
              {p.tags.length > 0 && <div className="pm-chips">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>}
              <p className="pm-why">{p.why}</p>
              <dl className="pm-facts">
                {p.bestFor && <div><dt>Best for</dt><dd>{p.bestFor}</dd></div>}
                {p.recipients.length > 0 && <div><dt>Great for</dt><dd className="rc">{p.recipients.map((r) => <span key={r}>{r}</span>)}</dd></div>}
              </dl>
              <div className="pm-buy">
                <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="buy xl">{buyLabel(p)} <Arrow /></a>
                <small><IconLock /> Opens {store ?? 'the store'} in a new tab · same price for you</small>
              </div>
              <div className="pm-tools">
                <button onClick={onSave} aria-pressed={saved}><IconHeart size={17} />{saved ? 'Saved' : 'Save'}</button>
                <button onClick={onCompare} aria-pressed={comparing}><IconCompare />{comparing ? 'Comparing' : 'Compare'}</button>
                <button onClick={onShare}><IconShare />Share</button>
              </div>
            </div>
          </div>

          {more.length > 0 && (
            <section className="pm-more" aria-label="More picks">
              <div className="pm-more-h"><h3>More from {BRAND.name}</h3><span>{more.length} more {more.length === 1 ? 'pick' : 'picks'}</span></div>
              <div className="pm-grid">
                {more.map((m) => (
                  <button key={m.id} className="mini" onClick={() => onSwap(m)}>
                    <span className="mini-media">
                      <SafeImage src={m.image} alt={m.title} category={m.category} />
                      {m.badge && <span className={`badge sm ${m.badge === 'Top Pick' ? 'top' : 'trend'}`}>{m.badge === 'Top Pick' ? 'Top pick' : 'Trending'}</span>}
                    </span>
                    <span className="mini-body"><i>{m.category}</i><b>{m.title}</b></span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="pm-bar">
          <span className="pm-bar-t">{p.title}</span>
          <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="buy">{buyLabel(p)} <Arrow /></a>
        </div>
      </div>
    </div>
  );
}

function CompareModal({ items, onClose, onRemove }: { items: Product[]; onClose: () => void; onRemove: (id: string) => void }) {
  useEscape(onClose);
  return (
    <div className="overlay center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Compare products" onClick={(e) => e.stopPropagation()} className="modal">
        <div className="modal-h"><h2>Side by side</h2><button onClick={onClose} className="close" aria-label="Close comparison"><IconClose /></button></div>
        <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
          <div className="cmp-grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(230px, 1fr))` }}>
            {items.map((p) => (
                <div key={p.id} className="cmp-col">
                  <SafeImage src={p.image} alt={p.title} category={p.category} className="tile" />
                  <h3>{p.title}</h3>
                  <dl>
                    <div><dt>Best for</dt><dd>{p.bestFor || '—'}</dd></div>
                    <div><dt>Why we picked it</dt><dd>{p.why || '—'}</dd></div>
                    <div><dt>Label</dt><dd>{p.badge ?? '—'}</dd></div>
                  </dl>
                  <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="pz-btn pz-btn-accent" style={{ marginTop: 'auto' }}>{buyLabel(p)} <Arrow /></a>
                  <button onClick={() => onRemove(p.id)} className="linkbtn">Remove</button>
                </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SavedDrawer({ items, onClose, onRemove, onOpen }: { items: Product[]; onClose: () => void; onRemove: (id: string) => void; onOpen: (p: Product) => void }) {
  useEscape(onClose);
  return (
    <div className="overlay" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="My Picks" onClick={(e) => e.stopPropagation()} className="drawer">
        <div className="drawer-h"><h2>My Picks</h2><button onClick={onClose} className="close" aria-label="Close My Picks"><IconClose /></button></div>
        {items.length === 0 ? <p className="empty">Nothing saved yet. Tap the heart on any pick and it will wait for you here.</p> : (
          <ul>
            {items.map((p) => (
              <li key={p.id}>
                <button className="dv-open" onClick={() => onOpen(p)} aria-label={`View ${p.title}`}>
                  <span className="t" style={{ background: tileBg(p.title) }} aria-hidden="true">{initial(p.title)}</span>
                  <span style={{ minWidth: 0, flex: 1 }}><span className="n" style={{ display: 'block' }}>{p.title}</span></span>
                </button>
                <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="pz-btn pz-btn-accent pz-btn-sm">{buyLabel(p)}</a>
                <button className="rm" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.title}`}><IconClose size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    { title: 'Search', text: 'We look at what people actually buy and save, then cut the list down to the few worth your time.' },
    { title: 'Compare', text: 'Quality and who each one suits best, lined up side by side, so you are not juggling a dozen tabs.' },
    { title: 'Shop', text: 'Tap through to the retailer. The price is the same for you, and we may earn a small commission.' },
  ];
  return (
    <section id="how" className="wrap section" style={{ scrollMarginTop: 120 }}>
      <Reveal><div className="sec-head"><div><h2 className="h2">How we pick</h2><p className="lead">Every pick has to earn its spot on the list.</p></div></div></Reveal>
      <div className="how">
        {steps.map((s, i) => (
          <Reveal key={s.title} delay={i}><div className="how-i"><span className="no" aria-hidden="true">0{i + 1}</span><h3>{s.title}</h3><p>{s.text}</p></div></Reveal>
        ))}
      </div>
    </section>
  );
}

function Footer({ onJump }: { onJump: (filterId: string) => void }) {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-cta">
          <h2>New picks every week. Follow along.</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {BRAND.socials.map((s) => <a key={s.label} href={s.href} target="_blank" rel="noopener" className="pz-btn pz-btn-accent">{s.label}</a>)}
          </div>
        </div>
        <div className="foot-grid">
          <div>
            <Logo light />
            <p id="disclosure" className="disclosure" style={{ scrollMarginTop: 120 }}><b>Affiliate disclosure.</b> {BRAND.disclosure}</p>
          </div>
          <nav aria-label="Jump to a category"><h4>Browse</h4>
            <ul>{FILTERS.filter((f) => f.id !== 'all').map((f) => <li key={f.id}><button onClick={() => onJump(f.id)}>{f.label}</button></li>)}</ul>
          </nav>
          <div><h4>Follow</h4>
            <ul>{BRAND.socials.map((s) => <li key={s.label}><a href={s.href} target="_blank" rel="noopener">{s.label}</a></li>)}</ul>
          </div>
        </div>
        <div className="foot-bar"><span>© {new Date().getFullYear()} {BRAND.name}. {BRAND.tagline}</span></div>
      </div>
    </footer>
  );
}

const MAX_COMPARE = 3;

function Home() {
  const { loading, season, products } = useCatalog();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const reducedMotion = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [filter, setFilter] = useState('all');
  const [saved, setSaved] = useLocalStorage<string[]>('pz:saved', []);
  const [snowOn, setSnowOn] = useLocalStorage<boolean>('pz:snow', true);
  const [compare, setCompare] = useState<string[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [openId, setOpenId] = useState<string | null>(params.get('pick'));
  const [toast, setToast] = useState('');
  const scrolled = useScrolled(700);

  const flash = useCallback((msg: string) => { setToast(msg); window.setTimeout(() => setToast(''), 2200); }, []);

  const list = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
    const q = query.trim().toLowerCase();
    const out = products.filter((p) => f.test(p) && (!q || `${p.title} ${p.category} ${p.bestFor} ${p.why}`.toLowerCase().includes(q)));
    out.sort((a, b) => rank(a) - rank(b));
    return out;
  }, [products, filter, query]);

  const openProduct = useMemo(() => products.find((p) => p.id === openId) ?? null, [products, openId]);

  // ?pick=<id> is both the share link and the pop-up's address; keep it in sync without adding history entries.
  useEffect(() => {
    if (loading) return;
    if (openId && !openProduct) { setOpenId(null); return; }
    const url = new URL(window.location.href);
    if (openId) url.searchParams.set('pick', openId); else url.searchParams.delete('pick');
    window.history.replaceState(null, '', url);
  }, [openId, openProduct, loading]);

  // "More from PickerZone": everything else, closest matches (same category, then shared tags) first.
  const more = useMemo(() => {
    if (!openProduct) return [];
    const score = (p: Product) => (p.category === openProduct.category ? 2 : 0) + p.tags.filter((t) => openProduct.tags.includes(t)).length;
    return products.filter((p) => p.id !== openProduct.id).sort((a, b) => score(b) - score(a) || rank(a) - rank(b));
  }, [products, openProduct]);

  const savedProducts = products.filter((p) => saved.includes(p.id));
  const compareProducts = compare.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);
  const toggleSave = (id: string) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleCompare = (id: string) => {
    if (compare.includes(id)) return setCompare(compare.filter((x) => x !== id));
    if (compare.length >= MAX_COMPARE) return flash(`Compare up to ${MAX_COMPARE} items`);
    setCompare([...compare, id]);
  };
  const share = async (p: Product) => {
    const url = `${window.location.origin}${window.location.pathname}?pick=${p.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: `${p.title} · PickerZone`, url }); return; }
      await navigator.clipboard.writeText(url); flash('Link copied');
    } catch { /* share cancelled */ }
  };
  const toPicks = () => { if (window.scrollY > 240) document.getElementById('picks')?.scrollIntoView(); };
  const pickFilter = (id: string) => { setFilter(id); window.setTimeout(toPicks, 30); };
  const jump = (id: string) => { setFilter(id); setQuery(''); window.setTimeout(toPicks, 30); };
  const snowVisible = season.snow && snowOn && !reducedMotion;
  const filtered = filter !== 'all' || query.trim() !== '';
  const activeFilter = FILTERS.find((f) => f.id === filter);

  return (
    <>
      {snowVisible && <Snow />}
      <Announce season={season} />
      <Header
        products={products} query={query} onQuery={setQuery} filter={filter} onFilter={pickFilter} onOpen={(p) => setOpenId(p.id)}
        season={season} savedCount={savedProducts.length} onOpenSaved={() => setShowSaved(true)}
        snowAvailable={season.snow && !reducedMotion} snowOn={snowOn} onToggleSnow={() => setSnowOn(!snowOn)}
      />
      <main id="top">
        <section id="picks" aria-label="All picks" className="wrap shop">
          <div className="shop-head">
            <h2>{filtered ? (query.trim() ? `Results for “${query.trim()}”` : activeFilter?.label) : `${season.name.replace(' Edition', '')} picks`}</h2>
            <p className="result-count" aria-live="polite"><b>{list.length}</b> {list.length === 1 ? 'pick' : 'picks'}</p>
            {filtered && <button className="clear-f" onClick={() => { setQuery(''); setFilter('all'); }}><IconClose size={12} /> Clear</button>}
          </div>
          <div className="pgrid">
            {loading ? <ProductSkeleton /> : (
              <>
                {!filtered && <Banner season={season} products={products} onFilter={jump} onOpen={(p) => setOpenId(p.id)} />}
                {list.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} saved={saved.includes(p.id)} comparing={compare.includes(p.id)}
                    onOpen={() => setOpenId(p.id)} onSave={() => toggleSave(p.id)} onCompare={() => toggleCompare(p.id)} />
                ))}
              </>
            )}
          </div>
          {!loading && list.length === 0 && (
            <div className="none">Nothing matches that search.<br /><button className="pz-btn pz-btn-ink pz-btn-sm" onClick={() => { setQuery(''); setFilter('all'); }}>Clear search and filters</button></div>
          )}
        </section>

        <HowItWorks />
      </main>
      <Footer onJump={jump} />

      {openProduct && (
        <ProductModal
          product={openProduct} more={more} saved={saved.includes(openProduct.id)} comparing={compare.includes(openProduct.id)}
          onClose={() => setOpenId(null)} onSwap={(p) => setOpenId(p.id)}
          onSave={() => toggleSave(openProduct.id)} onCompare={() => toggleCompare(openProduct.id)} onShare={() => share(openProduct)}
        />
      )}
      {compareProducts.length > 0 && (
        <div className="cmpbar" role="region" aria-label="Comparison">
          <div className="em" aria-hidden="true">{compareProducts.map((p) => <span key={p.id}>{initial(p.title)}</span>)}</div>
          <p><b>{compareProducts.length}/{MAX_COMPARE} selected</b>{compareProducts.length < 2 ? 'Pick one more to compare' : 'Ready to compare'}</p>
          <button className="clear" onClick={() => setCompare([])}>Clear</button>
          <button className="pz-btn pz-btn-accent pz-btn-sm" disabled={compareProducts.length < 2} onClick={() => setShowCompare(true)}>Compare <Arrow /></button>
        </div>
      )}
      {showCompare && compareProducts.length >= 2 && <CompareModal items={compareProducts} onClose={() => setShowCompare(false)} onRemove={(id) => { const next = compare.filter((x) => x !== id); setCompare(next); if (next.length < 2) setShowCompare(false); }} />}
      {showSaved && <SavedDrawer items={savedProducts} onClose={() => setShowSaved(false)} onRemove={toggleSave} onOpen={(p) => { setShowSaved(false); setOpenId(p.id); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      <button className={`totop ${scrolled && compareProducts.length === 0 && !openProduct ? '' : 'hide'}`} aria-label="Back to top" onClick={() => window.scrollTo({ top: 0 })}><IconUp /></button>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Suspense fallback={<div className="p-10 text-center text-slate-500">Loading admin…</div>}><AdminPage /></Suspense>} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
