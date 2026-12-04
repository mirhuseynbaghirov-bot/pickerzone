// Config, types, seasons, seed products and small UI bits shared by main.tsx and admin.tsx.
import { useEffect, useState } from 'react';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';

export const BRAND = {
  name: 'PickerZone',
  tagline: 'Search • Compare • Shop Smarter',
  logoSrc: '/logo.png',
  disclosure: 'As an Amazon Associate and eBay Partner, I earn from qualifying purchases.',
  socials: [
    { label: 'TikTok', href: 'https://www.tiktok.com/@verit0n' },
    { label: 'Instagram', href: 'https://www.instagram.com/pickerzone01' },
  ],
};

export const TAGS = ['Gift Ideas', 'Room & Decor', 'Trending'] as const;
export const RECIPIENTS = ['For Her', 'For Him', 'Friends', 'Home'] as const;
export type Badge = 'Top Pick' | 'Trending';
export type Store = 'amazon' | 'ebay';
export const STORES: { id: Store; label: string; buy: string }[] = [
  { id: 'amazon', label: 'Amazon', buy: 'Buy Product' },
  { id: 'ebay', label: 'eBay', buy: 'Buy Product' },
];
// Text for the buy button; products saved before the store field existed get a neutral label.
export const buyLabel = (p: Pick<Product, 'store'>) => STORES.find((s) => s.id === p.store)?.buy ?? 'Buy Product';

export interface Product {
  id: string;
  title: string;
  season: string;
  category: string;
  tags: string[];
  recipients: string[];
  badge?: Badge;
  store?: Store;
  bestFor: string;
  why: string;
  url: string;
  image?: string;
  isActive: boolean;
}

export interface Season {
  id: string; name: string; badge: string; headline: string; subline: string;
  heroClass: string; countdown?: { label: string; date: string }; snow: boolean;
}

export const SEASONS: Record<string, Season> = {
  'new-year': {
    id: 'new-year', name: 'New Year Edition', badge: 'New Year Edition',
    headline: 'Start the year with *picks worth keeping.*',
    subline: 'Cozy lights, gift-ready mugs, and desk decor, compared so you do not have to.',
    heroClass: 'theme-new-year',
    countdown: { label: 'until the New Year', date: '2027-01-01T00:00:00' },
    snow: true,
  },
  valentines: {
    id: 'valentines', name: "Valentine's Day Edition", badge: "Valentine's Day Edition",
    headline: 'Gifts that say it *better than a card.*',
    subline: 'Thoughtful finds for every taste, side by side.',
    heroClass: 'theme-valentines',
    countdown: { label: 'until Valentine’s Day', date: '2027-02-14T00:00:00' },
    snow: false,
  },
};
export const ACTIVE_SEASON = 'new-year'; // fallback; the live value is stored in Firestore
export const getSeason = (id?: string): Season => SEASONS[id ?? ''] ?? SEASONS[ACTIVE_SEASON];

export const FILTERS: { id: string; label: string; test: (p: Product) => boolean }[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'gift', label: 'Gift Ideas', test: (p) => p.tags.includes('Gift Ideas') },
  { id: 'decor', label: 'Room & Decor', test: (p) => p.tags.includes('Room & Decor') },
  { id: 'trending', label: 'Trending', test: (p) => p.badge === 'Trending' || p.tags.includes('Trending') },
];

const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export function normalizeProduct(id: string, d: Record<string, unknown>): Product {
  const badge = str(d.badge);
  return {
    id, title: str(d.title, 'Untitled'),
    season: str(d.season), category: str(d.category),
    tags: arr(d.tags), recipients: arr(d.recipients),
    store: d.store === 'amazon' || d.store === 'ebay' ? (d.store as Store) : undefined,
    badge: badge === 'Top Pick' || badge === 'Trending' ? (badge as Badge) : undefined,
    bestFor: str(d.bestFor), why: str(d.why), url: str(d.url, '#'), image: str(d.image) || undefined,
    isActive: d.isActive !== false,
  };
}

const G = 'Gift Ideas', D = 'Room & Decor';
const HER = 'For Her', HIM = 'For Him', FR = 'Friends', HOME = 'Home';
const P = (season: string, id: string, title: string, category: string, tags: string[],
  recipients: string[], badge: Badge | undefined, bestFor: string, why: string): Product =>
  ({ id, title, season, category, tags, recipients, badge, bestFor, why, url: `https://example.com/aff/${id}`, store: 'amazon', isActive: true });

export const SEED_PRODUCTS: Product[] = [
  P('new-year', 'warm-fairy-lights', 'Warm LED Fairy Lights (33 ft)', 'Lights', [D, G], [HER, HIM, FR, HOME], 'Top Pick', 'Instant cozy corners', 'Soft warm glow, USB powered, and the easiest room upgrade there is.'),
  P('new-year', 'holiday-mug-set', 'Aesthetic Holiday Mug Set (2)', 'Mugs', [G], [HER, HIM, FR, HOME], undefined, 'Couples & coworkers', 'Dishwasher safe, matte finish, ships gift-ready.'),
  P('new-year', 'desk-snow-globe', 'Desk Snow Globe', 'Decor', [D, G], [FR, HOME], 'Trending', 'Desk & shelf styling', 'Swirling snow and a warm LED base; the one everyone asks about on video.'),
  P('new-year', 'smart-ambient-lamp', 'Smart Ambient Lamp', 'Lights', [D], [HOME, HER, HIM], 'Top Pick', 'Mood lighting from your phone', 'Millions of colors, app and voice control, and a clean modern shape.'),
  P('new-year', 'new-year-gift-bundle', 'New Year Gift Bundle Box', 'Gift Bundles', [G], [HOME, HER, HIM, FR], undefined, 'One-click, no-stress gifting', 'Candle, tea, and notebook in a ready-to-give box.'),
  P('new-year', 'sherpa-throw', 'Cozy Sherpa Throw Blanket', 'Cozy', [D, G], [HOME, HER, HIM], 'Trending', 'Cold-night movie marathons', 'Double-sided fleece that stays soft after repeated washes.'),
  P('new-year', 'countdown-party-kit', 'Midnight Countdown Party Kit', 'Party', [G], [FR], undefined, 'Hosting a great party', 'Everything for the toast: crowns, poppers, and a countdown banner.'),
  P('new-year', 'scented-candle-trio', 'Scented Candle Trio', 'Candles', [G, D], [HER, HIM, HOME, FR], undefined, 'Easy thank-you gifts', 'Three winter scents with a clean burn and a long life.'),
  P('new-year', 'star-projector', 'Mini Star Projector Light', 'Lights', [D], [HOME, FR, HER, HIM], 'Trending', 'Bedroom & stream backdrops', 'Turns any wall into a night sky, with a timer and remote.'),
  P('new-year', 'goal-planner-2027', '2027 Goal Planner', 'Stationery', [G], [HOME, FR], undefined, 'Fresh-start resolutions', 'Quarterly goal pages plus weekly layouts, in a lay-flat binding.'),
  P('valentines', 'rose-gold-heart-necklace', 'Rose Gold Heart Necklace', 'Jewelry', [G], [HER, HIM], 'Top Pick', 'A classic, wearable keepsake', 'Hypoallergenic finish and a gift box included.'),
  P('valentines', 'preserved-rose-dome', 'Preserved Rose Glass Dome', 'Decor', [G, D], [HER, HIM, HOME], 'Trending', 'Flowers that last a year', 'Real preserved rose under glass with a soft LED base.'),
  P('valentines', 'couples-mug-pair', 'Couples Mug Pair', 'Mugs', [G], [HER, HIM, FR], undefined, 'Sweet and simple', 'Matching set with a clean modern print.'),
  P('valentines', 'heart-neon-light', 'Heart LED Neon Light', 'Lights', [D], [HOME, FR, HER, HIM], 'Trending', 'Room glow-ups', 'Low-heat LED neon that mounts or stands.'),
];

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const isFirebaseConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
export const app: FirebaseApp | null = isFirebaseConfigured ? (getApps().length ? getApp() : initializeApp(cfg)) : null;

export function useEscape(handler: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handler(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handler]);
}

export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <ellipse cx="24" cy="26" rx="21" ry="9" transform="rotate(-22 24 26)" stroke="#FF6B00" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="46 8" />
      <path d="M10 14h5l4 15h14l4-11H17" stroke="#0B1E4A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="21" cy="35" r="2.4" fill="#0B1E4A" /><circle cx="32" cy="35" r="2.4" fill="#0B1E4A" />
      <path d="M36 5l1.8 4.6L42 11l-4.2 1.4L36 17l-1.8-4.6L30 11l4.2-1.4z" fill="#FF6B00" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <a href="/" className={`logo ${light ? 'light' : ''}`} aria-label={BRAND.name}>
      <span className="logo-badge">
        {failed ? <LogoMark /> : <img src={BRAND.logoSrc} alt="" onError={() => setFailed(true)} />}
      </span>
      <span className="logo-text">
        <span className="logo-name">Picker<span>Zone</span></span>
        <span className="logo-tag">{BRAND.tagline}</span>
      </span>
    </a>
  );
}

// Muted fallback colours for products without a photo, picked from the title so they stay stable.
const TILES = ['#e8dfcf', '#d8e2ee', '#ead6d0', '#d6e3d9', '#e0dbea', '#efe6c4'];
export const initial = (t: string) => (t.trim().charAt(0) || '·').toUpperCase();
export const tileBg = (seed: string) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TILES[h % TILES.length];
};

// Cloudinary URLs get an auto-format, auto-quality, resized copy. Other URLs pass through.
export const CLOUDINARY = {
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined,
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined,
};
export const isCloudinaryConfigured = Boolean(CLOUDINARY.cloudName && CLOUDINARY.uploadPreset);
export const optimizeImage = (url?: string, width = 800) =>
  url && url.includes('res.cloudinary.com') && url.includes('/image/upload/') && !/\/image\/upload\/[^/]*(f_auto|q_auto)/.test(url)
    ? url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;

// Illustrated fallback for products without a photo: a frosty gradient with a line icon for the category.
const ART_GRADIENTS: [string, string][] = [
  ['#16306d', '#5b8ee0'], ['#ff7a1a', '#ffb066'], ['#0f2557', '#3f74c9'],
  ['#5b46a8', '#a58ae6'], ['#0e6d6a', '#4fc2b1'], ['#b03e66', '#f08aa8'],
];
const ART_PATHS: Record<string, string> = {
  lights: 'M6 12Q32 34 58 12M12.799999999999999 27.1a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M16.4 19.1v4.4M23.2 30.6a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M26.8 22.6v4.4M33.6 30.6a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M37.2 22.6v4.4M44.0 27.1a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0M47.6 19.1v4.4',
  mug: 'M16 26h26v16a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8ZM42 30h3a5 5 0 0 1 0 10h-3M24 14c-2 3 2 4 0 7M32 14c-2 3 2 4 0 7',
  globe: 'M32 10a17 17 0 1 1 0 34 17 17 0 0 1 0-34ZM21 48h22l-3 8H24ZM32 38l-5-9h10ZM25 21h.1M39 24h.1M33 17h.1',
  gift: 'M14 30h36v22a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3ZM11 22h42v8H11ZM32 22v33M32 22c-6-10-15-5-9 0M32 22c6-10 15-5 9 0',
  cozy: 'M10 22h44v11H10ZM14 33h40v11H14ZM10 22c-4 0-4 11 0 11M54 33c4 0 4 11 0 11M18 27.5h8M32 27.5h8M22 38.5h8M36 38.5h8M18 50h28',
  party: 'M12 54l9-26 17 17ZM36 14l2 6M46 24l6-2M44 12h.1M52 34h.1M30 22h.1',
  candle: 'M24 30h16v22H24ZM32 10c6 6 6 11 0 15-6-4-6-9 0-15ZM20 52h24M32 25v5',
  book: 'M19 10h26a2 2 0 0 1 2 2v40a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2ZM25 10v44M32 22h9M32 30h9M32 38h5',
  gem: 'M16 12c0 20 8 26 16 32M48 12c0 20-8 26-16 32M32 56l-8-8a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z',
  spark: 'M32 8l5 15 15 5-15 5-5 15-5-15-15-5 15-5ZM50 8v8M46 12h8',
};
const artFor = (category: string, title: string) => {
  const s = `${category} ${title}`.toLowerCase();
  if (/light|lamp|neon|projector/.test(s)) return 'lights';
  if (/mug|cup|tea/.test(s)) return 'mug';
  if (/globe|decor|dome/.test(s)) return 'globe';
  if (/bundle|gift|box/.test(s)) return 'gift';
  if (/cozy|blanket|throw/.test(s)) return 'cozy';
  if (/party|kit|countdown/.test(s)) return 'party';
  if (/candle/.test(s)) return 'candle';
  if (/station|planner|notebook/.test(s)) return 'book';
  if (/jewel|necklace|ring/.test(s)) return 'gem';
  return 'spark';
};
const hashOf = (t: string) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };

function CategoryArt({ title, category, className = '' }: { title: string; category: string; className?: string }) {
  const [a, b] = ART_GRADIENTS[hashOf(title) % ART_GRADIENTS.length];
  const d = ART_PATHS[artFor(category, title)];
  return (
    <div role="img" aria-label={title} className={`tile art ${className}`} style={{ background: `radial-gradient(circle at 25% 15%, rgba(255,255,255,.35), transparent 45%), linear-gradient(145deg, ${a}, ${b})` }}>
      <svg viewBox="0 0 64 64" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
      <i className="art-dot d1" /><i className="art-dot d2" /><i className="art-dot d3" />
    </div>
  );
}

// Shows the image, or a tile if the URL is missing or fails: an illustrated tile when `category` is given
// (storefront), otherwise a plain tile with the product's first letter (admin).
export function SafeImage({ src, alt, className = '', category }: { src?: string; alt: string; className?: string; category?: string }) {
  const [bad, setBad] = useState(!src);
  if (bad && category !== undefined) return <CategoryArt title={alt} category={category} className={className} />;
  if (bad) {
    return (
      <div role="img" aria-label={alt} className={`tile ${className}`} style={{ background: tileBg(alt) }}>
        <span aria-hidden="true">{initial(alt)}</span>
      </div>
    );
  }
  return <img src={optimizeImage(src)} alt={alt} loading="lazy" decoding="async" onError={() => setBad(true)} className={`object-cover ${className}`} />;
}
