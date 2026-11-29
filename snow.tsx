import { useEffect, useRef } from 'react';

// Falling snow made of crystals. Each crystal is drawn once onto a small
// offscreen canvas and then stamped around, so 30-40 flakes cost almost nothing.

type Seg = [number, number, number, number];
type Kind = 'fern' | 'plate' | 'star' | 'fork';
const KINDS: Kind[] = ['fern', 'plate', 'star', 'fork'];

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COS60 = Math.cos(Math.PI / 3);
const SIN60 = Math.sin(Math.PI / 3);

// One arm, pointing along +x from the centre. The other five are rotated copies.
function armSegments(kind: Kind, R: number, rand: () => number): Seg[] {
  const segs: Seg[] = [];
  const side = (at: number, len: number) => {
    segs.push([at, 0, at + len * COS60, len * SIN60], [at, 0, at + len * COS60, -len * SIN60]);
  };
  const jitter = (v: number, amt = 0.1) => v * (1 - amt + rand() * amt * 2);

  if (kind === 'fern') {
    segs.push([0, 0, R, 0]);
    side(R * jitter(0.3), R * jitter(0.34));
    side(R * jitter(0.52), R * jitter(0.28));
    side(R * jitter(0.74), R * jitter(0.18));
  } else if (kind === 'plate') {
    segs.push([0, 0, R * 0.92, 0]);
    side(R * 0.72, R * jitter(0.2));
    segs.push([R * 0.92, -R * 0.09, R * 0.92, R * 0.09]);
  } else if (kind === 'star') {
    segs.push([0, 0, R, 0]);
    side(R * jitter(0.34), R * jitter(0.2));
    side(R * jitter(0.62), R * jitter(0.38));
    segs.push([R * 0.9, -R * 0.1, R * 0.9, R * 0.1]);
  } else {
    segs.push([0, 0, R * 0.78, 0]);
    side(R * 0.3, R * jitter(0.18));
    segs.push([R * 0.62, 0, R * 0.98, R * 0.2], [R * 0.62, 0, R * 0.98, -R * 0.2]);
  }
  return segs;
}

function hexPath(g: CanvasRenderingContext2D, r: number) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
}

function makeCrystal(px: number, kind: Kind, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  const R = px * 0.47;
  const arm = armSegments(kind, R, mulberry(seed));
  const lw = Math.max(1.1, px * 0.05);

  g.translate(px / 2, px / 2);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // a soft blue rim first, so the white crystal still shows on the pale page background
  const passes: [string, number][] = [['rgba(80,125,200,0.42)', lw + px * 0.045], ['rgba(255,255,255,0.97)', lw]];
  for (const [color, width] of passes) {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((Math.PI / 3) * k);
      g.beginPath();
      for (const [x1, y1, x2, y2] of arm) { g.moveTo(x1, y1); g.lineTo(x2, y2); }
      g.stroke();
      g.restore();
    }
    if (kind === 'plate') {
      hexPath(g, R * 0.5); g.stroke();
      hexPath(g, R * 0.24); g.stroke();
    }
  }
  if (kind === 'plate') {
    g.fillStyle = 'rgba(255,255,255,0.28)';
    hexPath(g, R * 0.5); g.fill();
  }
  return c;
}

interface Flake {
  x: number; y: number; size: number; speed: number; amp: number; freq: number;
  phase: number; rot: number; spin: number; alpha: number; sprite: number;
}

const BUCKETS = [40, 72, 128]; // sprite sizes in device pixels

export default function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.imageSmoothingQuality = 'high';

    const sprites = BUCKETS.map((px) =>
      KINDS.flatMap((kind, i) => [0, 1].map((v) => makeCrystal(px, kind, 11 + i * 7 + v * 31))),
    );
    const variants = sprites[0].length;

    let w = 0, h = 0, raf = 0;
    const flakes: Flake[] = [];

    const spawn = (anywhere: boolean): Flake => {
      const r = Math.random();
      const size = 15 + 27 * r * r;
      const depth = (size - 15) / 27;
      return {
        x: Math.random(),
        y: anywhere ? Math.random() * h : -size,
        size,
        speed: 24 + depth * 48 + Math.random() * 10,
        amp: 10 + Math.random() * 26,
        freq: 0.35 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.9,
        alpha: 0.6 + depth * 0.35,
        sprite: Math.floor(Math.random() * variants),
      };
    };

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const want = w < 640 ? 20 : 36;
      while (flakes.length < want) flakes.push(spawn(true));
      flakes.length = want;
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += f.freq * dt;
        f.rot += f.spin * dt;
        if (f.y - f.size > h) { flakes[i] = spawn(false); continue; }

        const x = f.x * w + Math.sin(f.phase) * f.amp;
        const need = f.size * dpr;
        const bucket = BUCKETS.findIndex((b) => b >= need);
        const set = sprites[bucket === -1 ? BUCKETS.length - 1 : bucket];
        const cos = Math.cos(f.rot) * dpr, sin = Math.sin(f.rot) * dpr;
        ctx.setTransform(cos, sin, -sin, cos, x * dpr, f.y * dpr);
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(set[f.sprite], -f.size / 2, -f.size / 2, f.size, f.size);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}
