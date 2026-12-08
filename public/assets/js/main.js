document.addEventListener('DOMContentLoaded', () => {
    const setupHomeCarousel = ({
        rootSelector,
        trackSelector,
        itemSelector,
        previousSelector,
        nextSelector,
        dotsSelector,
        visibleItems,
        intervalTime = 5000,
    }) => {
        document.querySelectorAll(rootSelector).forEach((root) => {
            const track = root.querySelector(trackSelector);
            const items = Array.from(root.querySelectorAll(itemSelector));
            const previousButton = root.querySelector(previousSelector);
            const nextButton = root.querySelector(nextSelector);
            const dots = root.querySelector(dotsSelector);

            if (!track || !items.length) {
                return;
            }

            let carouselIndex = 0;
            let intervalId;

            const getVisibleItems = () => {
                if (window.innerWidth <= 560) {
                    return 1;
                }

                if (window.innerWidth <= 760) {
                    return 2;
                }

                return visibleItems;
            };

            const getMaxIndex = () => Math.max(0, items.length - getVisibleItems());

            const updateDots = () => {
                if (!dots) {
                    return;
                }

                Array.from(dots.children).forEach((dot, index) => {
                    dot.setAttribute('aria-current', index === carouselIndex ? 'true' : 'false');
                });
            };

            let rafPending1 = false;
            const updateCarousel = () => {
                if (rafPending1) return;
                rafPending1 = true;
                requestAnimationFrame(() => {
                    const maxIndex = getMaxIndex();
                    carouselIndex = Math.min(carouselIndex, maxIndex);
                    if (items.length && items[0]) {
                        const itemWidth = items[0].offsetWidth || 300;
                        const gap = 16;
                        track.style.transform = `translateX(-${carouselIndex * (itemWidth + gap)}px)`;
                    }
                    updateDots();
                    rafPending1 = false;
                });
            };

            if (dots) {
                for (let index = 0; index <= getMaxIndex(); index += 1) {
                    const dot = document.createElement('button');
                    dot.type = 'button';
                    dot.setAttribute('aria-label', `Show slide ${index + 1}`);
                    dot.addEventListener('click', () => {
                        carouselIndex = index;
                        updateCarousel();
                    });
                    dots.appendChild(dot);
                }
            }

            const moveCarousel = (direction) => {
                const maxIndex = getMaxIndex();
                carouselIndex += direction;

                if (carouselIndex > maxIndex) {
                    carouselIndex = 0;
                }

                if (carouselIndex < 0) {
                    carouselIndex = maxIndex;
                }

                updateCarousel();
            };

            previousButton?.addEventListener('click', () => moveCarousel(-1));
            nextButton?.addEventListener('click', () => moveCarousel(1));

            const stopAutoPlay = () => {
                window.clearInterval(intervalId);
            };

            const startAutoPlay = () => {
                stopAutoPlay();
                intervalId = window.setInterval(() => moveCarousel(1), intervalTime);
            };

            root.addEventListener('mouseenter', stopAutoPlay);
            root.addEventListener('mouseleave', startAutoPlay);
            root.addEventListener('focusin', stopAutoPlay);
            root.addEventListener('focusout', (event) => {
                if (!root.contains(event.relatedTarget)) {
                    startAutoPlay();
                }
            });
            window.addEventListener('resize', updateCarousel);

            updateCarousel();
            startAutoPlay();
        });
    };

    const initCarousels = () => {
        setupHomeCarousel({
            rootSelector: '[data-logo-carousel]',
            trackSelector: '[data-logo-track]',
            itemSelector: '.logo-carousel__item',
            previousSelector: '[data-logo-prev]',
            nextSelector: '[data-logo-next]',
            dotsSelector: '[data-logo-dots]',
            visibleItems: 3,
            intervalTime: 4200,
        });

        setupHomeCarousel({
            rootSelector: '[data-reviews-carousel]',
            trackSelector: '[data-reviews-track]',
            itemSelector: '.review-card',
            previousSelector: '[data-reviews-prev]',
            nextSelector: '[data-reviews-next]',
            dotsSelector: '[data-reviews-dots]',
            visibleItems: 3,
            intervalTime: 5600,
        });
    };

    if ('requestIdleCallback' in window) {
        requestIdleCallback(initCarousels, { timeout: 2500 });
    } else {
        setTimeout(initCarousels, 600);
    }

    document.querySelectorAll('[data-review-toggle]').forEach((toggle) => {
        const detail = document.getElementById(toggle.getAttribute('aria-controls'));
        const preview = toggle.closest('.review-card')?.querySelector('.review-card__preview');

        if (!detail || !preview) {
            return;
        }

        toggle.addEventListener('click', () => {
            const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
            const nextExpandedState = !isExpanded;

            toggle.setAttribute('aria-expanded', nextExpandedState ? 'true' : 'false');
            detail.hidden = !nextExpandedState;
            preview.hidden = nextExpandedState;
            toggle.innerHTML = nextExpandedState
                ? 'Read less <span aria-hidden="true">↙</span>'
                : 'Read more <span aria-hidden="true">↗</span>';
        });
    });

    const faqItems = document.querySelectorAll('[data-faq-toggle]');

    faqItems.forEach((toggle) => {
        toggle.addEventListener('click', () => {
            const item = toggle.closest('.faq-item');
            const answer = document.getElementById(toggle.getAttribute('aria-controls'));
            const wasOpen = toggle.getAttribute('aria-expanded') === 'true';

            faqItems.forEach((otherToggle) => {
                const otherItem = otherToggle.closest('.faq-item');
                const otherAnswer = document.getElementById(otherToggle.getAttribute('aria-controls'));

                otherToggle.setAttribute('aria-expanded', 'false');
                otherItem?.classList.remove('is-open');
                if (otherAnswer) {
                    otherAnswer.hidden = true;
                }
            });

            if (!wasOpen) {
                toggle.setAttribute('aria-expanded', 'true');
                item?.classList.add('is-open');
                if (answer) {
                    answer.hidden = false;
                }
            }
        });
    });

    document.querySelectorAll('[data-gallery]').forEach((gallery) => {
        const items = Array.from(gallery.querySelectorAll('[data-gallery-open]'));
        const track = gallery.querySelector('[data-gallery-track]');
        const previousButton = gallery.querySelector('[data-gallery-prev]');
        const nextButton = gallery.querySelector('[data-gallery-next]');
        const lightbox = gallery.querySelector('[data-gallery-lightbox]');
        const lightboxImage = gallery.querySelector('[data-gallery-lightbox-image]');
        const lightboxCaption = gallery.querySelector('[data-gallery-lightbox-caption]');
        const lightboxPrevious = gallery.querySelector('[data-gallery-lightbox-prev]');
        const lightboxNext = gallery.querySelector('[data-gallery-lightbox-next]');
        const closeButtons = gallery.querySelectorAll('[data-gallery-close]');

        if (!track || !items.length || !lightbox || !lightboxImage) {
            return;
        }

        let carouselIndex = 0;
        let lightboxIndex = 0;

        const visibleItems = () => {
            if (window.innerWidth <= 560) {
                return 1;
            }

            if (window.innerWidth <= 760) {
                return 2;
            }

            return 3;
        };

        let rafPending2 = false;
        const updateCarousel = () => {
            if (rafPending2) return;
            rafPending2 = true;
            requestAnimationFrame(() => {
                const maxIndex = Math.max(0, items.length - visibleItems());
                carouselIndex = Math.min(carouselIndex, maxIndex);
                if (items.length && items[0]) {
                    const itemWidth = items[0].offsetWidth || 300;
                    const gap = 16;
                    track.style.transform = `translateX(-${carouselIndex * (itemWidth + gap)}px)`;
                }
                if (previousButton) {
                    previousButton.disabled = carouselIndex === 0;
                }
                if (nextButton) {
                    nextButton.disabled = carouselIndex >= maxIndex;
                }
                rafPending2 = false;
            });
        };

        const showLightboxImage = (index) => {
            lightboxIndex = (index + items.length) % items.length;
            const item = items[lightboxIndex];
            const source = item.getAttribute('data-gallery-src');
            const alt = item.getAttribute('data-gallery-alt') || '';

            lightboxImage.src = source;
            lightboxImage.alt = alt;

            if (lightboxCaption) {
                lightboxCaption.textContent = `${lightboxIndex + 1} / ${items.length}`;
            }
        };

        const openLightbox = (index) => {
            showLightboxImage(index);
            lightbox.hidden = false;
            document.body.classList.add('gallery-is-open');
        };

        const closeLightbox = () => {
            lightbox.hidden = true;
            document.body.classList.remove('gallery-is-open');
        };

        previousButton?.addEventListener('click', () => {
            carouselIndex -= 1;
            updateCarousel();
        });

        nextButton?.addEventListener('click', () => {
            carouselIndex += 1;
            updateCarousel();
        });

        items.forEach((item, index) => {
            item.addEventListener('click', () => openLightbox(index));
        });

        lightboxPrevious?.addEventListener('click', () => {
            showLightboxImage(lightboxIndex - 1);
        });

        lightboxNext?.addEventListener('click', () => {
            showLightboxImage(lightboxIndex + 1);
        });

        closeButtons.forEach((button) => {
            button.addEventListener('click', closeLightbox);
        });

        document.addEventListener('keydown', (event) => {
            if (lightbox.hidden) {
                return;
            }

            if (event.key === 'Escape') {
                closeLightbox();
            }

            if (event.key === 'ArrowLeft') {
                showLightboxImage(lightboxIndex - 1);
            }

            if (event.key === 'ArrowRight') {
                showLightboxImage(lightboxIndex + 1);
            }
        });

        window.addEventListener('resize', updateCarousel);
        updateCarousel();
    });

    // Handle AJAX quote and contact form submissions
    const forms = Array.from(new Set(document.querySelectorAll('.quote-form, .service-form, form[action*="contact-form.php"], form[action*="quote-form.php"]')));
    forms.forEach((form) => {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
            const originalText = submitBtn ? submitBtn.innerHTML : 'Submit';

            if (window.galaxyShowTurnstileError) {
                window.galaxyShowTurnstileError(form, '');
            }

            // Ensure Cloudflare Turnstile verification is completed if widget is present
            const hasTurnstile = !!form.querySelector('.galaxy-turnstile-widget');
            if (hasTurnstile) {
                const tsInput = form.querySelector('input[name="cf-turnstile-response"]');
                const tsToken = tsInput ? tsInput.value.trim() : '';
                if (!tsToken) {
                    const msg = 'Please complete the security check above before submitting.';
                    if (window.galaxyShowTurnstileError) {
                        window.galaxyShowTurnstileError(form, msg);
                    } else {
                        alert(msg);
                    }
                    return;
                }
            }

            // Show loading state
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = 'Submitting your request...';
            }

            try {
                const formData = new FormData(form);
                const response = await fetch(form.action, {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        'Accept': 'application/json'
                    }
                });

                const rawText = await response.text();
                let result = null;
                try {
                    result = JSON.parse(rawText);
                } catch (_) {
                    throw new Error('Invalid JSON response');
                }

                if (result && result.success) {
                    // Show success message container
                    form.innerHTML = `
                        <div style="text-align: center; padding: 36px 20px; background: rgba(22, 163, 74, 0.08); border: 1px solid rgba(22, 163, 74, 0.25); border-radius: 14px; color: #15803d;">
                            <div style="width: 52px; height: 52px; background: #16a34a; border-radius: 50%; display: grid; place-items: center; margin: 0 auto 16px auto; color: #FFFFFF;">
                                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            </div>
                            <h3 style="margin: 0 0 8px 0; font-family: 'Cormorant Garamond', serif; font-size: 26px; color: #166534;">Quote Request Received!</h3>
                            <p style="font-size: 14px; margin: 0; color: #15803d; line-height: 1.6;">${result.message || 'Thank you! Our moving coordinator will contact you shortly.'}</p>
                        </div>
                    `;
                } else {
                    const errMsg = (result && result.message) ? result.message : 'There was an issue submitting your form. Please check required fields.';
                    if (window.galaxyResetTurnstile) {
                        window.galaxyResetTurnstile(form);
                    }
                    if (result && result.turnstile_reset && window.galaxyShowTurnstileError) {
                        window.galaxyShowTurnstileError(form, errMsg);
                    } else {
                        alert(errMsg);
                    }
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = originalText;
                    }
                }
            } catch (err) {
                if (window.galaxyResetTurnstile) {
                    window.galaxyResetTurnstile(form);
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalText;
                }
                alert('Connection issue while submitting. Please try again.');
            }
        });
    });
});

