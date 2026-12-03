import { lazy, StrictMode, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  ACTIVE_SEASON, app, BRAND, buyLabel, FILTERS, getSeason, isFirebaseConfigured, Logo, normalizeProduct,
  initial, SafeImage, SEED_PRODUCTS, tileBg, useEscape, type Product, type Season,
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
const IconShare = () => <svg width="19" height="19" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>;
const IconCompare = () => <svg width="19" height="19" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M7 4v16M17 4v16M3 8h8M13 16h8" /></svg>;
const IconCheck = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} strokeWidth={2.6} aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
const IconUp = () => <svg width="20" height="20" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>;
const IconClose = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
const Arrow = () => <svg width="16" height="16" viewBox="0 0 24 24" {...S} aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
const IconSnow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...S} strokeWidth={1.8} aria-hidden="true">
    {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a} 12 12)`} d="M12 12V2.5M9.6 5 12 7.4 14.4 5" />)}
  </svg>
);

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

function Header({ savedCount, onOpenSaved, snowAvailable, snowOn, onToggleSnow }: { savedCount: number; onOpenSaved: () => void; snowAvailable: boolean; snowOn: boolean; onToggleSnow: () => void }) {
  const scrolled = useScrolled();
  const [bump, setBump] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setBump(true); const t = window.setTimeout(() => setBump(false), 450); return () => window.clearTimeout(t);
  }, [savedCount]);
  return (
    <header className={`hdr ${scrolled ? 'scrolled' : ''}`}>
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Primary">
          <a href="#picks">All picks</a><a href="#how">How we pick</a>
        </nav>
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
    </header>
  );
}

const renderHeadline = (h: string) => h.split('*').map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));

function useCountdown(date?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!date) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, [date]);
  if (!date) return null;
  const diff = new Date(date).getTime() - now;
  if (!(diff > 0)) return null;
  return { d: Math.floor(diff / 86_400_000), h: Math.floor(diff / 3_600_000) % 24, m: Math.floor(diff / 60_000) % 60, s: Math.floor(diff / 1000) % 60 };
}
const pad = (n: number) => String(n).padStart(2, '0');

function Hero({ season, products, query, onQuery, onSearch, onFilter }: { season: Season; products: Product[]; query: string; onQuery: (v: string) => void; onSearch: () => void; onFilter: (id: string) => void }) {
  const cd = useCountdown(season.countdown?.date);
  const feature = useMemo(() => [...products].sort((a, b) => Number(!!b.badge) - Number(!!a.badge)).slice(0, 3), [products]);
  return (
    <section className={`hero ${season.heroClass}`}>
      <div className="wrap hero-grid">
        <div>
          <p className="eyebrow">{season.badge}</p>
          <h1>{renderHeadline(season.headline)}</h1>
          <p className="sub">{season.subline}</p>
          <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); onSearch(); }}>
            <IconSearch />
            <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search lights, mugs, gift bundles…" aria-label="Search picks" />
            <button className="pz-btn pz-btn-accent" type="submit"><span className="txt">Find picks</span><Arrow /></button>
          </form>
          <div className="quick">
            <span>Browse:</span>
            {FILTERS.filter((f) => f.id !== 'all').map((f) => <button key={f.id} onClick={() => onFilter(f.id)}>{f.label}</button>)}
          </div>
          <ul className="trust">
            <li><IconCheck size={15} />Hand-picked</li>
            <li><IconCheck size={15} />Compared side by side</li>
            <li><IconCheck size={15} />Costs you nothing extra</li>
          </ul>
          {cd && <p className="cd-mini"><b>{cd.d}</b> {cd.d === 1 ? 'day' : 'days'} {season.countdown?.label}</p>}
        </div>

        <aside className="side">
          {cd && (
            <div role="timer" aria-label={`Time ${season.countdown?.label}`}>
              <p className="cd-label">{season.countdown?.label && season.countdown.label.charAt(0).toUpperCase() + season.countdown.label.slice(1)}</p>
              <div className="cd-row">
                {([['days', cd.d], ['hours', cd.h], ['min', cd.m], ['sec', cd.s]] as const).map(([l, v]) => <div className="cd-u" key={l}><b>{pad(v)}</b><span>{l}</span></div>)}
              </div>
            </div>
          )}
          {feature.length > 0 && (
            <div className="shelf">
              <h2>Right now</h2>
              <ol>
                {feature.map((p) => (
                  <li key={p.id}><a href={`#p-${p.id}`}><span><span className="n">{p.title}</span><span className="p">{p.badge ?? p.category}</span></span></a></li>
                ))}
              </ol>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

const CAT_META: Record<string, { blurb: string }> = {
  gift: { blurb: 'Ready to wrap' },
  decor: { blurb: 'For your space' },
  trending: { blurb: 'What people are saving' },
};

function Categories({ products, onPick }: { products: Product[]; onPick: (id: string) => void }) {
  return (
    <div className="wrap">
      <div className="cats">
        {FILTERS.filter((f) => CAT_META[f.id]).map((f, i) => (
          <Reveal key={f.id} delay={i}>
            <button className="cat" style={{ width: '100%' }} onClick={() => onPick(f.id)}>
              <em>{products.filter(f.test).length}</em>
              <b>{f.label}</b>
              <span>{CAT_META[f.id].blurb}</span>
            </button>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

function Spotlight({ product: p }: { product: Product }) {
  return (
    <Reveal className="wrap section" >
      <div className="sec-head"><h2 className="h2">Our number one right now</h2></div>
      <article className="spot">
        <div className="spot-visual"><SafeImage src={p.image} alt={p.title} className="tile" /></div>
        <div className="spot-body">
          <span className="tag">Top pick</span>
          <h3>{p.title}</h3>
          <p>{p.why}</p>
          <div className="meta"><span>{p.category}</span><span>Best for: {p.bestFor}</span></div>
          <div className="buy">
            <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="pz-btn pz-btn-accent">{buyLabel(p)} <Arrow /></a>
          </div>
        </div>
      </article>
    </Reveal>
  );
}

function ProductCard({ product: p, index, saved, comparing, highlighted, onSave, onCompare, onShare }: { product: Product; index: number; saved: boolean; comparing: boolean; highlighted: boolean; onSave: () => void; onCompare: () => void; onShare: () => void }) {
  const [ref, shown] = useReveal<HTMLElement>();
  return (
    <article ref={ref} id={`p-${p.id}`} style={{ ['--i' as string]: index % 3 }} className={`card reveal ${shown ? 'in' : ''} ${highlighted ? 'hl' : ''} ${comparing ? 'cmp' : ''}`}>
      <div className="card-media">
        <SafeImage src={p.image} alt={p.title} className="tile" />
        {p.badge && <span className={`badge ${p.badge === 'Top Pick' ? 'top' : 'trend'}`}>{p.badge === 'Top Pick' ? 'Top pick' : 'Trending'}</span>}
        <button onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${p.title} from My Picks` : `Save ${p.title} to My Picks`} className="heart"><IconHeart /></button>
      </div>
      <div className="card-body">
        <span className="cat-line">{p.category}</span>
        <h3>{p.title}</h3>
        {p.bestFor && <span className="best"><i>Best for:</i> {p.bestFor}</span>}
        <p className="why">{p.why}</p>
        <div className="actions">
          <a href={p.url} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackAffiliateClick(p)} className="pz-btn pz-btn-accent">{buyLabel(p)} <Arrow /></a>
          <button onClick={onCompare} aria-pressed={comparing} aria-label={comparing ? `Remove ${p.title} from comparison` : `Compare ${p.title}`} title="Compare" className="sq"><IconCompare /></button>
          <button onClick={onShare} aria-label={`Share ${p.title}`} title="Share" className="sq"><IconShare /></button>
        </div>
      </div>
    </article>
  );
}

function ProductSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="pgrid" aria-busy="true" aria-label="Loading picks">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skel">
          <div className="b" style={{ aspectRatio: '5/4', borderRadius: 0 }} />
          <div style={{ padding: 20, display: 'grid', gap: 12 }}><div className="b" style={{ height: 14, width: '40%' }} /><div className="b" style={{ height: 22, width: '80%' }} /><div className="b" style={{ height: 14 }} /><div className="b" style={{ height: 48, marginTop: 8 }} /></div>
        </div>
      ))}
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
                  <SafeImage src={p.image} alt={p.title} className="tile" />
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

function SavedDrawer({ items, onClose, onRemove }: { items: Product[]; onClose: () => void; onRemove: (id: string) => void }) {
  useEscape(onClose);
  return (
    <div className="overlay" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="My Picks" onClick={(e) => e.stopPropagation()} className="drawer">
        <div className="drawer-h"><h2>My Picks</h2><button onClick={onClose} className="close" aria-label="Close My Picks"><IconClose /></button></div>
        {items.length === 0 ? <p className="empty">Nothing saved yet. Tap the heart on any pick and it will wait for you here.</p> : (
          <ul>
            {items.map((p) => (
              <li key={p.id}>
                <span className="t" style={{ background: tileBg(p.title) }} aria-hidden="true">{initial(p.title)}</span>
                <span style={{ minWidth: 0, flex: 1 }}><span className="n" style={{ display: 'block' }}>{p.title}</span></span>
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
    <section id="how" className="wrap section" style={{ scrollMarginTop: 80 }}>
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
const rank = (p: Product) => (p.badge === 'Top Pick' ? 0 : p.badge === 'Trending' ? 1 : 2);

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
  const [focusId, setFocusId] = useState<string | null>(params.get('pick'));
  const [toast, setToast] = useState('');
  const scrolled = useScrolled(700);

  const flash = useCallback((msg: string) => { setToast(msg); window.setTimeout(() => setToast(''), 2200); }, []);

  // Deep link: ?pick=<id> scrolls to and highlights that product once the catalog is ready.
  useEffect(() => {
    if (!focusId || loading) return;
    document.getElementById(`p-${focusId}`)?.scrollIntoView({ block: 'center' });
    const t = window.setTimeout(() => setFocusId(null), 4000);
    return () => window.clearTimeout(t);
  }, [focusId, loading]);

  const list = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
    const q = query.trim().toLowerCase();
    const out = products.filter((p) => f.test(p) && (!q || `${p.title} ${p.category} ${p.bestFor} ${p.why}`.toLowerCase().includes(q)));
    out.sort((a, b) => rank(a) - rank(b));
    return out;
  }, [products, filter, query]);

  const spotlight = useMemo(() => products.find((p) => p.badge === 'Top Pick') ?? products[0], [products]);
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
  const toPicks = () => document.getElementById('picks')?.scrollIntoView();
  const jump = (id: string) => { setFilter(id); setQuery(''); window.setTimeout(toPicks, 30); };
  const snowVisible = season.snow && snowOn && !reducedMotion;
  const filtered = filter !== 'all' || query.trim() !== '';

  return (
    <>
      {snowVisible && <Snow />}
      <Announce season={season} />
      <Header savedCount={savedProducts.length} onOpenSaved={() => setShowSaved(true)} snowAvailable={season.snow && !reducedMotion} snowOn={snowOn} onToggleSnow={() => setSnowOn(!snowOn)} />
      <main id="top">
        <Hero season={season} products={products} query={query} onQuery={setQuery} onSearch={() => { setFilter('all'); toPicks(); }} onFilter={jump} />
        {!loading && <Categories products={products} onPick={jump} />}
        {!loading && spotlight && !filtered && <Spotlight product={spotlight} />}

        <section id="picks" aria-label="All picks" className="wrap section" style={{ scrollMarginTop: 80 }}>
          <div className="sec-head">
            <h2 className="h2">All picks</h2>
            <p className="result-count" aria-live="polite"><b>{list.length}</b> {list.length === 1 ? 'pick' : 'picks'}{filtered && ' match'}</p>
          </div>
          <div className="toolbar">
            <label className="field"><IconSearch /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search lights, mugs, gifts…" aria-label="Search picks" />{query && <button type="button" className="x" onClick={() => setQuery('')} aria-label="Clear search"><IconClose size={12} /></button>}</label>
            <div className="chip-row no-scrollbar" role="group" aria-label="Filters">
              {FILTERS.map((f) => <button key={f.id} className="pz-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>)}
            </div>
          </div>
          {loading ? <ProductSkeleton /> : list.length === 0 ? (
            <div className="none">Nothing matches that search.<br /><button className="pz-btn pz-btn-ink pz-btn-sm" onClick={() => { setQuery(''); setFilter('all'); }}>Clear search and filters</button></div>
          ) : (
            <div className="pgrid">
              {list.map((p, i) => <ProductCard key={p.id} product={p} index={i} saved={saved.includes(p.id)} comparing={compare.includes(p.id)} highlighted={focusId === p.id} onSave={() => toggleSave(p.id)} onCompare={() => toggleCompare(p.id)} onShare={() => share(p)} />)}
            </div>
          )}
        </section>

        <HowItWorks />
      </main>
      <Footer onJump={jump} />

      {compareProducts.length > 0 && (
        <div className="cmpbar" role="region" aria-label="Comparison">
          <div className="em" aria-hidden="true">{compareProducts.map((p) => <span key={p.id}>{initial(p.title)}</span>)}</div>
          <p><b>{compareProducts.length}/{MAX_COMPARE} selected</b>{compareProducts.length < 2 ? 'Pick one more to compare' : 'Ready to compare'}</p>
          <button className="clear" onClick={() => setCompare([])}>Clear</button>
          <button className="pz-btn pz-btn-accent pz-btn-sm" disabled={compareProducts.length < 2} onClick={() => setShowCompare(true)}>Compare <Arrow /></button>
        </div>
      )}
      {showCompare && compareProducts.length >= 2 && <CompareModal items={compareProducts} onClose={() => setShowCompare(false)} onRemove={(id) => { const next = compare.filter((x) => x !== id); setCompare(next); if (next.length < 2) setShowCompare(false); }} />}
      {showSaved && <SavedDrawer items={savedProducts} onClose={() => setShowSaved(false)} onRemove={toggleSave} />}
      {toast && <div className="toast" role="status">{toast}</div>}
      <button className={`totop ${scrolled && compareProducts.length === 0 ? '' : 'hide'}`} aria-label="Back to top" onClick={() => window.scrollTo({ top: 0 })}><IconUp /></button>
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
