'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

interface GlobalBodyScriptsProps {
  id: string;
  html: string;
}

export default function GlobalBodyScripts({ id, html }: GlobalBodyScriptsProps) {
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isAdmin = pathname?.startsWith('/admin');

  useEffect(() => {
    const container = containerRef.current;
    if (!container || isAdmin) return;

    container.innerHTML = '';
    if (!html || !html.trim()) return;

    const range = document.createRange();
    range.selectNode(container);
    const fragment = range.createContextualFragment(html);
    const scripts = Array.from(fragment.querySelectorAll('script'));

    // Replace inert <script> nodes inside fragment with executable <script> elements
    scripts.forEach((oldScript) => {
      const newScript = document.createElement('script');
      for (const attr of Array.from(oldScript.attributes)) {
        newScript.setAttribute(attr.name, attr.value);
      }
      if (oldScript.textContent) {
        newScript.textContent = oldScript.textContent;
      }
      oldScript.parentNode?.replaceChild(newScript, oldScript);
    });

    container.appendChild(fragment);

    return () => {
      container.innerHTML = '';
    };
  }, [html, isAdmin]);

  if (isAdmin || !html || !html.trim()) return null;

  return <div ref={containerRef} id={id} data-global-scripts />;
}
