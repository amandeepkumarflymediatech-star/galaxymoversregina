'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: {
      ready?: (cb: () => void) => void;
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId: string) => void;
      remove?: (widgetId: string) => void;
    };
    galaxyOnTurnstileLoad?: () => void;
  }
}

export default function InteractiveEnhancements() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const searchKey = searchParams.toString();
  const prevRouteRef = useRef<string | null>(null);
  const isPopStateRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      isPopStateRef.current = true;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const currentRoute = `${pathname}?${searchKey}`;
    if (prevRouteRef.current === null) {
      prevRouteRef.current = currentRoute;
      return;
    }
    if (prevRouteRef.current === currentRoute) return;
    prevRouteRef.current = currentRoute;

    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }

    if (!window.location.hash) {
      const doScroll = () => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      };
      doScroll();
      const raf1 = requestAnimationFrame(() => {
        doScroll();
      });
      return () => cancelAnimationFrame(raf1);
    }
  }, [pathname, searchKey]);

  useEffect(() => {
    const envTsKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const tsSiteKey =
      envTsKey === 'disabled' || envTsKey === 'none'
        ? ''
        : envTsKey || '0x4AAAAAAGhDFeKEsUoPWhNj';

    let activeCleanup: (() => void) | null = null;
    let mountedShell: HTMLElement | null = null;
    let mountedRoute = '';
    let mountedContentLen = -1;

    const mountShell = (rootEl: HTMLElement) => {
      const cleanups: Array<() => void> = [];
      mountedShell = rootEl;
      mountedRoute = rootEl.getAttribute('data-route') || pathname;
      mountedContentLen = rootEl.innerHTML.length;

    // 1. Intercept internal links inside rendered HTML for Next.js client navigation
    const handleInternalClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('tel:') || rawHref.startsWith('mailto:') || rawHref.startsWith('javascript:')) {
        return;
      }

      try {
        const dest = new URL(rawHref, window.location.origin);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname.startsWith('/assets/') || dest.pathname.startsWith('/api/')) return;
        event.preventDefault();
        const target = dest.pathname + dest.search + dest.hash;
        router.push(target, { scroll: !dest.hash });
        if (!dest.hash) {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        }
      } catch {
        // Let browser handle malformed URL
      }
    };
    rootEl.addEventListener('click', handleInternalClick);
    cleanups.push(() => rootEl.removeEventListener('click', handleInternalClick));

    // 2. Service category filter (Homepage)
    const filterButtons = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('.services-filter-btn'));
    const serviceCards = Array.from(rootEl.querySelectorAll<HTMLElement>('.service-card'));
    filterButtons.forEach((btn) => {
      const onClick = () => {
        filterButtons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
        const filter = btn.getAttribute('data-filter') || 'all';
        serviceCards.forEach((card) => {
          const category = card.getAttribute('data-category') || '';
          if (filter === 'all' || category.toLowerCase().includes(filter.toLowerCase())) {
            card.style.display = 'flex';
            card.style.opacity = '1';
            card.style.transform = 'scale(1)';
          } else {
            card.style.display = 'none';
            card.style.opacity = '0';
            card.style.transform = 'scale(0.95)';
          }
        });
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // 3. Carousels (Logos & Reviews)
    const setupCarousel = (opts: {
      rootSelector: string;
      trackSelector: string;
      itemSelector: string;
      prevSelector: string;
      nextSelector: string;
      dotsSelector: string;
      visibleItems: number;
      intervalTime: number;
    }) => {
      rootEl.querySelectorAll<HTMLElement>(opts.rootSelector).forEach((root) => {
        const track = root.querySelector<HTMLElement>(opts.trackSelector);
        const items = Array.from(root.querySelectorAll<HTMLElement>(opts.itemSelector));
        const prevBtn = root.querySelector<HTMLButtonElement>(opts.prevSelector);
        const nextBtn = root.querySelector<HTMLButtonElement>(opts.nextSelector);
        const dots = root.querySelector<HTMLElement>(opts.dotsSelector);
        if (!track || !items.length) return;

        let idx = 0;
        let intervalId: number | undefined;
        let rafPending = false;

        const getVisible = () => {
          if (window.innerWidth <= 560) return 1;
          if (window.innerWidth <= 760) return 2;
          return opts.visibleItems;
        };
        const getMaxIndex = () => Math.max(0, items.length - getVisible());

        const updateDots = () => {
          if (!dots) return;
          Array.from(dots.children).forEach((dot, i) => {
            dot.setAttribute('aria-current', i === idx ? 'true' : 'false');
          });
        };

        const updateCarousel = () => {
          if (rafPending) return;
          rafPending = true;
          requestAnimationFrame(() => {
            const maxIdx = getMaxIndex();
            idx = Math.min(idx, maxIdx);
            if (items[0]) {
              const itemWidth = items[0].offsetWidth || 300;
              track.style.transform = `translateX(-${idx * (itemWidth + 16)}px)`;
            }
            updateDots();
            rafPending = false;
          });
        };

        if (dots) {
          dots.innerHTML = '';
          for (let i = 0; i <= getMaxIndex(); i++) {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.setAttribute('aria-label', `Show slide ${i + 1}`);
            dot.addEventListener('click', () => {
              idx = i;
              updateCarousel();
            });
            dots.appendChild(dot);
          }
        }

        const move = (dir: number) => {
          const maxIdx = getMaxIndex();
          idx += dir;
          if (idx > maxIdx) idx = 0;
          if (idx < 0) idx = maxIdx;
          updateCarousel();
        };

        const onPrev = () => move(-1);
        const onNext = () => move(1);
        const stopAuto = () => window.clearInterval(intervalId);
        const startAuto = () => {
          stopAuto();
          intervalId = window.setInterval(() => move(1), opts.intervalTime);
        };
        const onFocusOut = (e: FocusEvent) => {
          if (!root.contains(e.relatedTarget as Node | null)) startAuto();
        };

        prevBtn?.addEventListener('click', onPrev);
        nextBtn?.addEventListener('click', onNext);
        root.addEventListener('mouseenter', stopAuto);
        root.addEventListener('mouseleave', startAuto);
        root.addEventListener('focusin', stopAuto);
        root.addEventListener('focusout', onFocusOut);
        window.addEventListener('resize', updateCarousel);

        updateCarousel();
        startAuto();

        cleanups.push(() => {
          stopAuto();
          prevBtn?.removeEventListener('click', onPrev);
          nextBtn?.removeEventListener('click', onNext);
          root.removeEventListener('mouseenter', stopAuto);
          root.removeEventListener('mouseleave', startAuto);
          root.removeEventListener('focusin', stopAuto);
          root.removeEventListener('focusout', onFocusOut);
          window.removeEventListener('resize', updateCarousel);
        });
      });
    };

    setupCarousel({
      rootSelector: '[data-logo-carousel]',
      trackSelector: '[data-logo-track]',
      itemSelector: '.logo-carousel__item',
      prevSelector: '[data-logo-prev]',
      nextSelector: '[data-logo-next]',
      dotsSelector: '[data-logo-dots]',
      visibleItems: 3,
      intervalTime: 4200,
    });

    setupCarousel({
      rootSelector: '[data-reviews-carousel]',
      trackSelector: '[data-reviews-track]',
      itemSelector: '.review-card',
      prevSelector: '[data-reviews-prev]',
      nextSelector: '[data-reviews-next]',
      dotsSelector: '[data-reviews-dots]',
      visibleItems: 3,
      intervalTime: 5600,
    });

    // 4. Review Read More toggles
    rootEl.querySelectorAll<HTMLButtonElement>('[data-review-toggle]').forEach((toggle) => {
      const detailId = toggle.getAttribute('aria-controls');
      const detail = detailId ? document.getElementById(detailId) : null;
      const preview = toggle.closest('.review-card')?.querySelector<HTMLElement>('.review-card__preview');
      if (!detail || !preview) return;

      const onClick = () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        const next = !expanded;
        toggle.setAttribute('aria-expanded', next ? 'true' : 'false');
        detail.hidden = !next;
        preview.hidden = next;
        toggle.innerHTML = next
          ? 'Read less <span aria-hidden="true">↙</span>'
          : 'Read more <span aria-hidden="true">↗</span>';
      };
      toggle.addEventListener('click', onClick);
      cleanups.push(() => toggle.removeEventListener('click', onClick));
    });

    // 5a. Standard FAQ Accordions ([data-faq-toggle])
    const faqToggles = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-faq-toggle]'));
    faqToggles.forEach((toggle) => {
      const onClick = () => {
        const item = toggle.closest('.faq-item, .faq-page-item');
        const ansId = toggle.getAttribute('aria-controls');
        const answer = ansId ? document.getElementById(ansId) : null;
        const wasOpen = toggle.getAttribute('aria-expanded') === 'true';

        faqToggles.forEach((other) => {
          const oItem = other.closest('.faq-item, .faq-page-item');
          const oAnsId = other.getAttribute('aria-controls');
          const oAns = oAnsId ? document.getElementById(oAnsId) : null;
          other.setAttribute('aria-expanded', 'false');
          oItem?.classList.remove('is-open');
          if (oAns) oAns.hidden = true;
        });

        if (!wasOpen) {
          toggle.setAttribute('aria-expanded', 'true');
          item?.classList.add('is-open');
          if (answer) answer.hidden = false;
        }
      };
      toggle.addEventListener('click', onClick);
      cleanups.push(() => toggle.removeEventListener('click', onClick));
    });

    // 5b. Service FAQ Accordions (.svc-faq-btn)
    rootEl.querySelectorAll<HTMLButtonElement>('.svc-faq-btn').forEach((btn) => {
      const onClick = () => {
        const card = btn.closest('.svc-faq-card');
        if (!card) return;
        const ans = card.querySelector<HTMLElement>('.svc-faq-answer');
        const isActive = card.classList.contains('is-active');
        if (isActive) {
          card.classList.remove('is-active');
          btn.setAttribute('aria-expanded', 'false');
          if (ans) {
            ans.hidden = true;
            ans.style.display = 'none';
          }
        } else {
          card.classList.add('is-active');
          btn.setAttribute('aria-expanded', 'true');
          if (ans) {
            ans.hidden = false;
            ans.style.display = 'block';
          }
        }
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // 5c. Blog FAQ Accordions (.blog-faq-question)
    const blogFaqBtns = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('.blog-faq-question'));
    blogFaqBtns.forEach((btn) => {
      const onClick = () => {
        const item = btn.closest('.blog-faq-item');
        if (!item) return;
        const ans = item.querySelector<HTMLElement>('.blog-faq-answer');
        const isOpen = item.classList.contains('is-open');

        rootEl.querySelectorAll('.blog-faq-item').forEach((other) => {
          other.classList.remove('is-open');
          other.querySelector('.blog-faq-question')?.setAttribute('aria-expanded', 'false');
          const oAns = other.querySelector<HTMLElement>('.blog-faq-answer');
          if (oAns) oAns.style.display = 'none';
        });

        if (!isOpen) {
          item.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
          if (ans) ans.style.display = 'block';
        }
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // 6. Gallery Lightbox ([data-gallery])
    rootEl.querySelectorAll<HTMLElement>('[data-gallery]').forEach((gallery) => {
      const items = Array.from(gallery.querySelectorAll<HTMLElement>('[data-gallery-open]'));
      const track = gallery.querySelector<HTMLElement>('[data-gallery-track]');
      const prevBtn = gallery.querySelector<HTMLButtonElement>('[data-gallery-prev]');
      const nextBtn = gallery.querySelector<HTMLButtonElement>('[data-gallery-next]');
      const lightbox = gallery.querySelector<HTMLElement>('[data-gallery-lightbox]');
      const lbImg = gallery.querySelector<HTMLImageElement>('[data-gallery-lightbox-image]');
      const lbCaption = gallery.querySelector<HTMLElement>('[data-gallery-lightbox-caption]');
      const lbPrev = gallery.querySelector<HTMLButtonElement>('[data-gallery-lightbox-prev]');
      const lbNext = gallery.querySelector<HTMLButtonElement>('[data-gallery-lightbox-next]');
      const closeBtns = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-close]'));

      if (!track || !items.length || !lightbox || !lbImg) return;

      let carouselIndex = 0;
      let lightboxIndex = 0;

      const visibleItems = () => (window.innerWidth <= 560 ? 1 : window.innerWidth <= 760 ? 2 : 3);
      const updateGallery = () => {
        const maxIndex = Math.max(0, items.length - visibleItems());
        carouselIndex = Math.min(Math.max(0, carouselIndex), maxIndex);
        if (items[0]) {
          const itemWidth = items[0].offsetWidth || 300;
          track.style.transform = `translateX(-${carouselIndex * (itemWidth + 16)}px)`;
        }
        if (prevBtn) prevBtn.disabled = carouselIndex === 0;
        if (nextBtn) nextBtn.disabled = carouselIndex >= maxIndex;
      };

      const showLightboxImage = (index: number) => {
        lightboxIndex = (index + items.length) % items.length;
        const item = items[lightboxIndex];
        lbImg.src = item.getAttribute('data-gallery-src') || '';
        lbImg.alt = item.getAttribute('data-gallery-alt') || '';
        if (lbCaption) lbCaption.textContent = `${lightboxIndex + 1} / ${items.length}`;
      };

      const openLightbox = (index: number) => {
        showLightboxImage(index);
        lightbox.hidden = false;
        document.body.classList.add('gallery-is-open');
      };

      const closeLightbox = () => {
        lightbox.hidden = true;
        document.body.classList.remove('gallery-is-open');
      };

      const onPrev = () => {
        carouselIndex -= 1;
        updateGallery();
      };
      const onNext = () => {
        carouselIndex += 1;
        updateGallery();
      };
      const onKey = (e: KeyboardEvent) => {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') showLightboxImage(lightboxIndex - 1);
        if (e.key === 'ArrowRight') showLightboxImage(lightboxIndex + 1);
      };

      prevBtn?.addEventListener('click', onPrev);
      nextBtn?.addEventListener('click', onNext);
      const lbPrevClick = () => showLightboxImage(lightboxIndex - 1);
      const lbNextClick = () => showLightboxImage(lightboxIndex + 1);
      lbPrev?.addEventListener('click', lbPrevClick);
      lbNext?.addEventListener('click', lbNextClick);
      closeBtns.forEach((b) => b.addEventListener('click', closeLightbox));
      items.forEach((item, index) => {
        const handler = () => openLightbox(index);
        item.addEventListener('click', handler);
        cleanups.push(() => item.removeEventListener('click', handler));
      });
      document.addEventListener('keydown', onKey);
      window.addEventListener('resize', updateGallery);
      updateGallery();

      cleanups.push(() => {
        prevBtn?.removeEventListener('click', onPrev);
        nextBtn?.removeEventListener('click', onNext);
        lbPrev?.removeEventListener('click', lbPrevClick);
        lbNext?.removeEventListener('click', lbNextClick);
        closeBtns.forEach((b) => b.removeEventListener('click', closeLightbox));
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', updateGallery);
        document.body.classList.remove('gallery-is-open');
      });
    });

    // 7. Blog Reading Progress Bar & Copy URL
    const progressBar = document.getElementById('readingProgress');
    if (progressBar) {
      const onScroll = () => {
        const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        if (docHeight > 0) {
          const scrolled = (window.scrollY / docHeight) * 100;
          progressBar.style.width = `${Math.min(100, Math.max(0, scrolled))}%`;
        }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      cleanups.push(() => window.removeEventListener('scroll', onScroll));
    }

    const copyBtn = document.getElementById('btnCopyArticleUrl');
    const toast = document.getElementById('blogToast');
    if (copyBtn && toast) {
      const showToast = (msg: string) => {
        toast.textContent = msg;
        toast.classList.add('show');
        window.setTimeout(() => toast.classList.remove('show'), 2500);
      };
      const onCopy = () => {
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(window.location.href).then(() => showToast('Link copied to clipboard!')).catch(() => {});
        } else {
          const tmp = document.createElement('input');
          tmp.value = window.location.href;
          document.body.appendChild(tmp);
          tmp.select();
          document.execCommand('copy');
          document.body.removeChild(tmp);
          showToast('Link copied to clipboard!');
        }
      };
      copyBtn.addEventListener('click', onCopy);
      cleanups.push(() => copyBtn.removeEventListener('click', onCopy));
    }

    // 7b. Dynamic Blog Viewer Counter
    const viewEl = rootEl.querySelector<HTMLElement>('[data-blog-views-slug]');
    if (viewEl) {
      const slug = viewEl.getAttribute('data-blog-views-slug') || '';
      const countEl = viewEl.querySelector<HTMLElement>('[data-blog-views-count]');
      if (slug) {
        const sessionKey = `gm_blog_viewed_${slug}`;
        const alreadyViewed = window.sessionStorage?.getItem(sessionKey) === '1';
        if (!alreadyViewed) {
          window.sessionStorage?.setItem(sessionKey, '1');
          fetch(`/api/blogs/${encodeURIComponent(slug)}/view/`, { method: 'POST' })
            .then((r) => (r.ok ? r.json() : null))
            .then((data: { views?: number } | null) => {
              if (data && typeof data.views === 'number' && countEl) {
                countEl.textContent = String(data.views);
              }
            })
            .catch(() => {});
        }
      }
    }

    // 8. Lock past dates + Turnstile + Form Submission
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    rootEl.querySelectorAll<HTMLInputElement>('input[type="date"]').forEach((input) => {
      input.setAttribute('min', todayStr);
      const onChange = () => {
        if (input.value && input.value < todayStr) {
          alert('Please select today or a future date for your move.');
          input.value = todayStr;
        }
      };
      input.addEventListener('change', onChange);
      cleanups.push(() => input.removeEventListener('change', onChange));
    });

    const forms = Array.from(
      new Set(
        rootEl.querySelectorAll<HTMLFormElement>(
          '.quote-form, .service-form, .contact-form, form[action*="/api/"]'
        )
      )
    );

    const showTurnstileError = (form: HTMLFormElement, msg: string) => {
      const errBox = form.querySelector<HTMLElement>('.galaxy-turnstile-error');
      if (!errBox) return;
      errBox.textContent = msg;
      errBox.classList.toggle('is-visible', Boolean(msg));
    };

    const resetTurnstile = (form: HTMLFormElement) => {
      const wid = form.getAttribute('data-ts-widget-id');
      if (wid && window.turnstile) {
        try {
          window.turnstile.reset(wid);
        } catch {}
      }
    };

    const renderTurnstileIfAvailable = (form: HTMLFormElement) => {
      if (!tsSiteKey || typeof window.turnstile?.render !== 'function') return;
      const widgetBox = form.querySelector<HTMLElement>('.galaxy-turnstile-widget');
      if (!widgetBox || !widgetBox.isConnected || widgetBox.getAttribute('data-ts-rendered') === '1') return;

      widgetBox.innerHTML = '';
      widgetBox.setAttribute('data-ts-rendered', '1');
      const sizeMode = form.offsetWidth > 0 && form.offsetWidth < 310 ? 'compact' : 'flexible';
      try {
        const wid = window.turnstile.render(widgetBox, {
          sitekey: tsSiteKey,
          theme: 'light',
          size: sizeMode,
          callback: () => showTurnstileError(form, ''),
          'expired-callback': () =>
            showTurnstileError(form, 'Security verification expired. Please verify again.'),
          'error-callback': (errorCode?: unknown) => {
            const codeText = errorCode ? ` (code ${String(errorCode)})` : '';
            const isLocalHost =
              window.location.hostname === 'localhost' ||
              window.location.hostname === '127.0.0.1';
            showTurnstileError(
              form,
              isLocalHost
                ? `Cloudflare Turnstile failed on localhost${codeText}. Add localhost to Turnstile Hostname Management in Cloudflare or set NEXT_PUBLIC_TURNSTILE_SITE_KEY=disabled in .env.local.`
                : `Could not load security check${codeText}. Please refresh and try again.`
            );
          },
        });
        form.setAttribute('data-ts-widget-id', wid);
      } catch {
        widgetBox.removeAttribute('data-ts-rendered');
      }
    };

    const visibleForms = new Set<HTMLFormElement>();
    const renderAllTurnstiles = () => {
      visibleForms.forEach((f) => renderTurnstileIfAvailable(f));
    };

    const ensureTurnstileScript = () => {
      if (!tsSiteKey || window.turnstile) return;
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]'
      );
      if (existing) {
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=galaxyOnTurnstileLoad';
      script.addEventListener('error', () => {
        visibleForms.forEach((f) =>
          showTurnstileError(
            f,
            'Could not load Cloudflare Turnstile script. Check network/ad-blocker settings and try again.'
          )
        );
      });
      document.body.appendChild(script);
    };

    let tsRafId = 0;
    let tsPollId = 0;
    if (tsSiteKey) {
      window.galaxyOnTurnstileLoad = renderAllTurnstiles;
    }

    forms.forEach((form) => {
      if (tsSiteKey && !form.querySelector('.galaxy-turnstile-wrap')) {
        const tsWrap = document.createElement('div');
        tsWrap.className = 'galaxy-turnstile-wrap';
        tsWrap.innerHTML =
          '<div class="galaxy-turnstile-widget"></div><div class="galaxy-turnstile-error" role="alert"></div>';
        const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
        if (submitBtn && submitBtn.parentNode) {
          submitBtn.parentNode.insertBefore(tsWrap, submitBtn);
        } else {
          form.appendChild(tsWrap);
        }
      }

      if (tsSiteKey) {
        const rect = form.getBoundingClientRect();
        const isDedicatedFormPage =
          pathname.startsWith('/contact-us') ||
          pathname.startsWith('/get-a-quote') ||
          mountedRoute.startsWith('/contact-us') ||
          mountedRoute.startsWith('/get-a-quote');
        if (isDedicatedFormPage || rect.top < window.innerHeight + 300) {
          visibleForms.add(form);
          ensureTurnstileScript();
        }
        const activateFormTurnstile = () => {
          visibleForms.add(form);
          ensureTurnstileScript();
          renderTurnstileIfAvailable(form);
        };
        form.addEventListener('focusin', activateFormTurnstile, { once: true });
        form.addEventListener('pointerdown', activateFormTurnstile, { once: true });
        form.addEventListener('touchstart', activateFormTurnstile, { once: true, passive: true });
        form.addEventListener('pointerenter', activateFormTurnstile, { once: true });
        cleanups.push(() => {
          form.removeEventListener('focusin', activateFormTurnstile);
          form.removeEventListener('pointerdown', activateFormTurnstile);
          form.removeEventListener('touchstart', activateFormTurnstile);
          form.removeEventListener('pointerenter', activateFormTurnstile);
        });
      }

      cleanups.push(() => {
        const wid = form.getAttribute('data-ts-widget-id');
        if (wid && window.turnstile?.remove) {
          try {
            window.turnstile.remove(wid);
          } catch {}
        }
        form.removeAttribute('data-ts-widget-id');
        const box = form.querySelector('.galaxy-turnstile-widget');
        if (box) {
          box.removeAttribute('data-ts-rendered');
          box.innerHTML = '';
        }
      });

      const onSubmit = async (e: SubmitEvent) => {
        e.preventDefault();
        showTurnstileError(form, '');

        const hasRenderedTurnstile = Boolean(
          tsSiteKey &&
            window.turnstile &&
            form.querySelector('.galaxy-turnstile-widget[data-ts-rendered="1"]')
        );
        if (tsSiteKey && !hasRenderedTurnstile) {
          visibleForms.add(form);
          ensureTurnstileScript();
          renderTurnstileIfAvailable(form);
          showTurnstileError(
            form,
            window.turnstile
              ? 'Please complete the security check above before submitting.'
              : 'Loading security check... Please complete it above and submit again.'
          );
          form.querySelector('.galaxy-turnstile-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (hasRenderedTurnstile) {
          const tsInput = form.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
          const tsToken = tsInput ? tsInput.value.trim() : '';
          if (!tsToken) {
            showTurnstileError(form, 'Please complete the security check above before submitting.');
            form.querySelector('.galaxy-turnstile-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }

        const submitBtn = form.querySelector<HTMLButtonElement | HTMLInputElement>(
          'button[type="submit"], input[type="submit"]'
        );
        const originalHtml = submitBtn ? submitBtn.innerHTML : 'Submit';

        if (submitBtn) {
          submitBtn.disabled = true;
          if (submitBtn.tagName === 'BUTTON') {
            submitBtn.innerHTML = 'Submitting your request...';
          }
        }

        try {
          const formData = new FormData(form);
          const response = await fetch(form.getAttribute('action') || '/api/quote/', {
            method: 'POST',
            body: formData,
            headers: {
              Accept: 'application/json',
            },
          });
          const result = (await response.json()) as {
            success?: boolean;
            message?: string;
            turnstile_reset?: boolean;
          };
          if (result?.success) {
            const isContactForm =
              form.classList.contains('contact-form') ||
              (form.getAttribute('action') || '').includes('/api/contact');
            const successHeading = isContactForm ? 'Message Received!' : 'Quote Request Received!';
            form.innerHTML = `
              <div style="text-align: center; padding: 36px 20px; background: rgba(22, 163, 74, 0.08); border: 1px solid rgba(22, 163, 74, 0.25); border-radius: 14px; color: #15803d;">
                <div style="width: 52px; height: 52px; background: #16a34a; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 16px auto; color: #FFFFFF;">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <h3 style="margin: 0 0 8px 0; font-family: 'Cormorant Garamond', serif; font-size: 26px; color: #166534;">${successHeading}</h3>
                <p style="font-size: 14px; margin: 0; color: #15803d; line-height: 1.6;">${result.message || 'Thank you! Our moving coordinator will contact you shortly.'}</p>
              </div>
            `;
          } else {
            resetTurnstile(form);
            const errMsg =
              result?.message || 'There was an issue submitting your form. Please check required fields.';
            if (result?.turnstile_reset) {
              showTurnstileError(form, errMsg);
            } else {
              alert(errMsg);
            }
            if (submitBtn) {
              submitBtn.disabled = false;
              if (submitBtn.tagName === 'BUTTON') submitBtn.innerHTML = originalHtml;
            }
          }
        } catch {
          resetTurnstile(form);
          alert('Connection issue while submitting. Please try again.');
          if (submitBtn) {
            submitBtn.disabled = false;
            if (submitBtn.tagName === 'BUTTON') submitBtn.innerHTML = originalHtml;
          }
        }
      };

      form.addEventListener('submit', onSubmit);
      cleanups.push(() => form.removeEventListener('submit', onSubmit));
    });

    if (tsSiteKey) {
      tsRafId = window.requestAnimationFrame(() => {
        renderAllTurnstiles();
      });
      let polls = 0;
      tsPollId = window.setInterval(() => {
        polls += 1;
        if (window.turnstile) {
          renderAllTurnstiles();
          const pending = Array.from(visibleForms).some(
            (f) => !f.querySelector('.galaxy-turnstile-widget[data-ts-rendered="1"]')
          );
          if (!pending) {
            window.clearInterval(tsPollId);
            tsPollId = 0;
          }
        }
        if (polls >= 25) {
          window.clearInterval(tsPollId);
          tsPollId = 0;
        }
      }, 200);
      cleanups.push(() => {
        if (tsRafId) window.cancelAnimationFrame(tsRafId);
        if (tsPollId) window.clearInterval(tsPollId);
      });
    }

    // Prefill /get-a-quote/ pickup, dropoff & move type when routed from Popular Routes chips
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const moveTypeParam = searchParams.get('moveType');
    if (fromParam || toParam || moveTypeParam) {
      const pickupInput = rootEl.querySelector<HTMLInputElement>('#quote-pickup, input[name="pickup_address"]');
      const dropoffInput = rootEl.querySelector<HTMLInputElement>('#quote-dropoff, input[name="dropoff_address"]');
      const moveTypeSelect = rootEl.querySelector<HTMLSelectElement>('#quote-move-type, select[name="move_type"]');
      if (pickupInput && fromParam && !pickupInput.value) {
        pickupInput.value = fromParam;
      }
      if (dropoffInput && toParam && !dropoffInput.value) {
        dropoffInput.value = toParam;
      }
      if (moveTypeSelect && moveTypeParam) {
        const matchOpt = Array.from(moveTypeSelect.options).find(
          (o) =>
            o.value.toLowerCase() === moveTypeParam.toLowerCase() ||
            o.text.toLowerCase().includes(moveTypeParam.toLowerCase())
        );
        if (matchOpt) moveTypeSelect.value = matchOpt.value;
      }
    }

    // Prefill & highlight Christmas & New Year 10% OFF offer when routed from promo CTA
    const offerParam = searchParams.get('offer');
    if (offerParam === 'christmas-10-off') {
      const commentsField = rootEl.querySelector<HTMLTextAreaElement>('#quote-comments, textarea[name="comments"]');
      if (commentsField && !commentsField.value.trim()) {
        commentsField.value = 'Christmas & New Year 10% OFF Offer (Valid until 10th January 2027)';
      }
      const quoteForm = rootEl.querySelector<HTMLFormElement>('.quote-form');
      if (quoteForm && !quoteForm.querySelector('.xmas-quote-applied-banner')) {
        const banner = document.createElement('div');
        banner.className = 'xmas-quote-applied-banner';
        banner.innerHTML =
          '<span><strong>10% OFF* Christmas &amp; New Year Offer Selected</strong> — Valid until 10th January 2027.</span>';
        const formGrid = quoteForm.querySelector('.form-grid');
        if (formGrid && formGrid.parentNode) {
          formGrid.parentNode.insertBefore(banner, formGrid);
        } else {
          quoteForm.prepend(banner);
        }
        cleanups.push(() => banner.remove());
      }
    }

      return () => {
        cleanups.forEach((fn) => fn());
      };
    };

    const syncShellMount = () => {
      const currentShell = document.getElementById('__page_shell__');
      if (!currentShell) {
        if (activeCleanup) {
          activeCleanup();
          activeCleanup = null;
        }
        mountedShell = null;
        return;
      }
      const nextRoute = currentShell.getAttribute('data-route') || pathname;
      const nextHasForms = currentShell.querySelectorAll('form').length;
      const alreadyBoundForms = currentShell.querySelectorAll('.galaxy-turnstile-wrap').length;
      const needsRebind =
        currentShell !== mountedShell ||
        nextRoute !== mountedRoute ||
        (tsSiteKey && nextHasForms > 0 && alreadyBoundForms === 0) ||
        (mountedContentLen === 0 && currentShell.innerHTML.length > 0);

      if (needsRebind) {
        if (activeCleanup) {
          activeCleanup();
          activeCleanup = null;
        }
        activeCleanup = mountShell(currentShell);
      }
    };

    syncShellMount();

    let mutRaf = 0;
    const observer = new MutationObserver((mutations) => {
      const isOwnMutation = mutations.every(
        (m) =>
          m.target instanceof Element &&
          (m.target.classList.contains('galaxy-turnstile-wrap') ||
            m.target.classList.contains('galaxy-turnstile-widget') ||
            m.target.classList.contains('galaxy-turnstile-error'))
      );
      if (isOwnMutation) return;
      if (mutRaf) cancelAnimationFrame(mutRaf);
      mutRaf = requestAnimationFrame(() => syncShellMount());
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (mutRaf) cancelAnimationFrame(mutRaf);
      if (activeCleanup) activeCleanup();
    };
  }, [pathname, searchKey, router]);

  return null;
}
