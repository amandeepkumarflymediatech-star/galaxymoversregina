'use client';

import { useEffect, useState } from 'react';

const SNOW_STORAGE_KEY = 'gm_christmas_snow';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  opacity: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
}

export function useChristmasSnowPreference() {
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncReduced = () => setReducedMotion(mq.matches);
    syncReduced();
    mq.addEventListener('change', syncReduced);

    try {
      const saved = window.localStorage.getItem(SNOW_STORAGE_KEY);
      if (saved === 'off') {
        setSnowEnabled(false);
      } else if (saved === 'on') {
        setSnowEnabled(true);
      } else if (mq.matches) {
        setSnowEnabled(false);
      }
    } catch {
      if (mq.matches) setSnowEnabled(false);
    }

    const onCustomSync = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setSnowEnabled(detail);
      }
    };
    window.addEventListener('gm-christmas-snow-change', onCustomSync);

    return () => {
      mq.removeEventListener('change', syncReduced);
      window.removeEventListener('gm-christmas-snow-change', onCustomSync);
    };
  }, []);

  useEffect(() => {
    const active = snowEnabled && !reducedMotion;
    document.documentElement.classList.toggle('xmas-motion-paused', !active);
  }, [snowEnabled, reducedMotion]);

  const toggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNOW_STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new CustomEvent('gm-christmas-snow-change', { detail: next }));
      return next;
    });
  };

  return { snowEnabled, reducedMotion, toggleSnow };
}

export function ChristmasSnowfall() {
  const { snowEnabled, reducedMotion } = useChristmasSnowPreference();

  useEffect(() => {
    if (!snowEnabled || reducedMotion) return;

    const canvas = document.getElementById('gm-christmas-snow') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let flakes: Flake[] = [];
    let lastTime = performance.now();

    const createFlake = (randomY: boolean): Flake => {
      const depth = Math.random();
      return {
        x: Math.random() * (width || window.innerWidth),
        y: randomY ? Math.random() * (height || window.innerHeight) : -12,
        radius: 1.4 + depth * 3.1,
        speedY: 18 + depth * 34,
        speedX: (Math.random() - 0.45) * 10,
        opacity: 0.28 + depth * 0.55,
        swayAmp: 8 + Math.random() * 18,
        swayFreq: 0.6 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 640 ? 34 : width < 1100 ? 52 : 70;
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(createFlake(true));
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        f.x += (f.speedX + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp * 0.45) * dt;

        if (f.y > height + 12) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -10;
        if (f.x < -12) f.x = width + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity.toFixed(2)})`;
        ctx.shadowColor = 'rgba(219, 234, 254, 0.7)';
        ctx.shadowBlur = f.radius > 2.8 ? 4 : 0;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [snowEnabled, reducedMotion]);

  if (!snowEnabled || reducedMotion) return null;

  return <canvas id="gm-christmas-snow" className="xmas-snow-canvas" aria-hidden="true" />;
}

export function ChristmasTree() {
  return (
    <div className="xmas-tree-floating" aria-hidden="true">
      <svg
        className="xmas-tree-svg"
        viewBox="0 0 120 156"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="xmasStarGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="xmasPineTop" x1="60" y1="22" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#14532d" />
          </linearGradient>
          <linearGradient id="xmasPineMid" x1="60" y1="48" x2="60" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#16a34a" />
            <stop offset="100%" stopColor="#0f3d28" />
          </linearGradient>
          <linearGradient id="xmasPineBot" x1="60" y1="76" x2="60" y2="124" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#15803d" />
            <stop offset="100%" stopColor="#09291b" />
          </linearGradient>
        </defs>

        {/* Snow drift base */}
        <ellipse cx="60" cy="144" rx="46" ry="8" fill="#e2e8f0" opacity="0.9" />
        <ellipse cx="60" cy="143" rx="40" ry="6" fill="#ffffff" />

        {/* Trunk */}
        <rect x="52" y="122" width="16" height="20" rx="2" fill="#6b3e26" />
        <rect x="52" y="122" width="6" height="20" rx="1" fill="#854d2e" opacity="0.6" />

        {/* Bottom tier */}
        <path
          d="M60 72 L106 125 Q83 130 60 128 Q37 130 14 125 Z"
          fill="url(#xmasPineBot)"
          stroke="#062317"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Middle tier */}
        <path
          d="M60 44 L97 91 Q78 96 60 94 Q42 96 23 91 Z"
          fill="url(#xmasPineMid)"
          stroke="#083020"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Top tier */}
        <path
          d="M60 21 L86 60 Q73 64 60 62 Q47 64 34 60 Z"
          fill="url(#xmasPineTop)"
          stroke="#0c422c"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Subtle snow tips on boughs */}
        <path d="M40 59 Q50 62 60 60 Q70 62 80 59" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" opacity="0.82" />
        <path d="M29 89 Q44 93 60 91 Q76 93 91 89" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" opacity="0.78" />
        <path d="M19 123 Q40 128 60 126 Q80 128 101 123" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" opacity="0.78" />

        {/* Gold tinsel garlands */}
        <path d="M43 47 Q60 56 77 48" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.9" />
        <path d="M33 77 Q60 89 87 78" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.9" />
        <path d="M23 110 Q60 124 97 111" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.9" />

        {/* Ornaments */}
        <circle className="xmas-tree-ornament xmas-tree-ornament--1" cx="51" cy="44" r="3.4" fill="#ef4444" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--2" cx="69" cy="52" r="3.2" fill="#fde047" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--3" cx="44" cy="74" r="3.6" fill="#38bdf8" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--1" cx="63" cy="79" r="3.8" fill="#ef4444" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--2" cx="78" cy="84" r="3.4" fill="#fde047" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--3" cx="34" cy="108" r="4" fill="#fde047" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--1" cx="54" cy="114" r="4.2" fill="#dc2626" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--2" cx="74" cy="107" r="3.8" fill="#38bdf8" />
        <circle className="xmas-tree-ornament xmas-tree-ornament--3" cx="89" cy="117" r="3.8" fill="#ef4444" />

        {/* Gift boxes under the tree */}
        <g>
          <rect x="24" y="128" width="18" height="15" rx="2" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1" />
          <rect x="31" y="128" width="4" height="15" fill="#fbbf24" />
          <rect x="24" y="134" width="18" height="3.5" fill="#fbbf24" />
        </g>
        <g>
          <rect x="77" y="130" width="17" height="13" rx="2" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1" />
          <rect x="84" y="130" width="3.5" height="13" fill="#fde68a" />
          <rect x="77" y="135" width="17" height="3" fill="#fde68a" />
        </g>

        {/* Star topper + glow */}
        <circle className="xmas-tree-star-halo" cx="60" cy="16" r="15" fill="url(#xmasStarGlow)" />
        <path
          className="xmas-tree-star"
          d="M60 5 L63.1 11.7 L70.5 12.6 L65.1 17.7 L66.5 25 L60 21.4 L53.5 25 L54.9 17.7 L49.5 12.6 L56.9 11.7 Z"
          fill="#fde047"
          stroke="#d97706"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function ChristmasLights() {
  const bulbs = [
    'gold',
    'red',
    'green',
    'ice',
    'gold',
    'red',
    'green',
    'gold',
    'ice',
    'red',
    'green',
    'gold',
    'red',
    'ice',
    'green',
    'gold',
    'red',
    'green',
    'gold',
    'ice',
    'red',
    'green',
    'gold',
    'red',
  ];

  return (
    <div className="xmas-lights" aria-hidden="true">
      <div className="xmas-lights__wire" />
      <div className="xmas-lights__bulbs">
        {bulbs.map((tone, idx) => (
          <span
            key={idx}
            className={`xmas-bulb xmas-bulb--${tone}`}
            style={{ animationDelay: `${(idx % 6) * 0.35}s` }}
          />
        ))}
      </div>
    </div>
  );
}
