export interface BlogPostFields {
  slug: string;
  title: string;
  category: string;
  author: string;
  publishedDate: string;
  readTime: string;
  featuredImage: string;
  excerpt: string;
  bodyHtml: string;
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeHtml(str: string): string {
  return (str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtml((html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

export function slugifyBlogTitle(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export function extractBlogFieldsFromHtml(slug: string, contentHtml: string, fallbackTitle = '', fallbackDesc = ''): BlogPostFields {
  const titleMatch = contentHtml.match(/<h1 class="blog-hero__title">([\s\S]*?)<\/h1>/i);
  const catMatch = contentHtml.match(/<div class="blog-hero__category">[\s\S]*?<span>([\s\S]*?)<\/span>/i);
  const authorMatch = contentHtml.match(/<div class="blog-author-name">\s*<span>([\s\S]*?)<\/span>/i);
  const dateMatch = contentHtml.match(/Published:\s*([^<]+)/i);
  const readMatch = contentHtml.match(/(\d+\s*min read)/i);
  const imgMatch = contentHtml.match(/<div class="blog-featured-media">\s*<img[^>]*src="([^"]+)"/i);
  const excerptMatch = contentHtml.match(/<div class="blog-excerpt-highlight">[\s\S]*?<\/div>\s*([\s\S]*?)<\/div>/i);

  let bodyHtml = '';
  const bodyStart = contentHtml.indexOf('<div class="blog-body">');
  if (bodyStart !== -1) {
    const afterStart = contentHtml.slice(bodyStart + '<div class="blog-body">'.length);
    const shareIdx = afterStart.indexOf('<!-- Optional Custom HTML Block -->');
    const shareBarIdx = afterStart.indexOf('<div class="blog-share-bar">');
    const cutIdx = shareIdx !== -1 ? shareIdx : shareBarIdx;
    const rawSlice = cutIdx !== -1 ? afterStart.slice(0, cutIdx) : afterStart;
    bodyHtml = rawSlice.replace(/<\/div>\s*$/, '').trim();
  }

  return {
    slug,
    title: titleMatch ? stripTags(titleMatch[1]) : fallbackTitle.replace(/\s*\|\s*Galaxy Movers Regina.*$/i, ''),
    category: catMatch ? stripTags(catMatch[1]) : 'Moving Tips',
    author: authorMatch ? stripTags(authorMatch[1]) : 'Galaxy Movers Regina Team',
    publishedDate: dateMatch ? decodeHtml(dateMatch[1]) : new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    readTime: readMatch ? decodeHtml(readMatch[1]) : '4 min read',
    featuredImage: imgMatch ? imgMatch[1] : '/assets/images/social-share.png',
    excerpt: excerptMatch ? stripTags(excerptMatch[1]) : fallbackDesc,
    bodyHtml,
  };
}

export function buildBlogPostHtml(fields: BlogPostFields): string {
  const safeTitle = escapeHtml(fields.title);
  const safeCat = escapeHtml(fields.category || 'Moving Tips');
  const safeAuthor = escapeHtml(fields.author || 'Galaxy Movers Regina Team');
  const safeDate = escapeHtml(fields.publishedDate);
  const safeRead = escapeHtml(fields.readTime || '4 min read');
  const safeExcerpt = escapeHtml(fields.excerpt);
  const safeImg = escapeHtml(fields.featuredImage || '/assets/images/social-share.png');
  const catQuery = encodeURIComponent(fields.category || 'Moving Tips').replace(/%20/g, '+');
  const fullUrl = encodeURIComponent(`https://galaxymoversregina.ca/${fields.slug}/`);
  const shareText = encodeURIComponent(fields.title);
  const initials = safeAuthor
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'GM';

  return `<div class="reading-progress-bar" id="readingProgress"></div>

<main class="blog-single-page">
    <header class="blog-hero">
        <div class="blog-hero__container">
            <nav class="blog-breadcrumbs" aria-label="Breadcrumb">
                <a href="/">Home</a>
                <span class="separator">/</span>
                <a href="/blog/">Blog</a>
                <span class="separator">/</span>
                <a href="/blog/?category=${catQuery}">${safeCat}</a>
                <span class="separator">/</span>
                <span class="current" aria-current="page">${safeTitle}</span>
            </nav>

            <div class="blog-hero__category">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                <span>${safeCat}</span>
            </div>

            <h1 class="blog-hero__title">${safeTitle}</h1>

            <div class="blog-meta-bar">
                <div class="blog-meta-author">
                    <div class="blog-author-avatar">${initials}</div>
                    <div class="blog-author-info">
                        <div class="blog-author-name">
                            <span>${safeAuthor}</span>
                            <span class="blog-author-badge">Verified Movers</span>
                        </div>
                        <span style="font-size: 12px; color: var(--muted, #655F59);">Regina Moving &amp; Relocation Specialists</span>
                    </div>
                </div>

                <div class="blog-meta-details">
                    <div class="blog-meta-item">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        <span>Published: ${safeDate}</span>
                    </div>
                    <div class="blog-meta-item">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                        <span>${safeRead}</span>
                    </div>
                </div>
            </div>
        </div>
    </header>

    <div class="blog-content-layout">
        <article class="blog-article">
            ${
              fields.featuredImage
                ? `<div class="blog-featured-media">
                    <img src="${safeImg}" alt="${safeTitle}" loading="eager">
                </div>`
                : ''
            }

            ${
              safeExcerpt
                ? `<div class="blog-excerpt-highlight">
                    <div class="blog-excerpt-highlight__title">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                        <span>Key Guide Summary</span>
                    </div>
                    ${safeExcerpt}
                </div>`
                : ''
            }

            <div class="blog-body">
                ${fields.bodyHtml}
            </div>

            <div class="blog-share-bar">
                <div class="blog-share-label">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                    <span>Share This Guide:</span>
                </div>
                <div class="blog-share-buttons">
                    <button class="blog-share-btn blog-share-btn--copy" id="btnCopyArticleUrl" type="button">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                        <span>Copy Link</span>
                    </button>
                    <a class="blog-share-btn" href="https://api.whatsapp.com/send?text=${shareText}%20-%20${fullUrl}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <a class="blog-share-btn" href="https://www.facebook.com/galaxymoversregina/" target="_blank" rel="noopener noreferrer">Facebook</a>
                    <a class="blog-share-btn" href="https://www.instagram.com/galaxy_movers_regina/" target="_blank" rel="noopener noreferrer">Instagram</a>
                </div>
            </div>

            <div class="blog-author-box">
                <div class="blog-author-box__avatar">${initials}</div>
                <div>
                    <h3 class="blog-author-box__name">${safeAuthor}</h3>
                    <p class="blog-author-box__bio">
                        Professional residential and commercial movers serving Regina, SK and all surrounding Saskatchewan communities. Dedicated to providing safe, reliable, and stress-free relocation solutions.
                    </p>
                </div>
            </div>

            <div class="blog-cta-banner">
                <div class="blog-cta-banner__content">
                    <div class="blog-cta-banner__eyebrow">Ready For A Seamless Move?</div>
                    <h2 class="blog-cta-banner__title">Get Your Free Moving Estimate Today</h2>
                    <p class="blog-cta-banner__desc">
                        Looking for trusted movers in Regina? Contact Galaxy Movers for prompt scheduling, upfront transparent pricing, and 100% insured moving services.
                    </p>
                </div>
                <div class="blog-cta-banner__actions">
                    <a href="/get-a-quote/" class="blog-cta-btn-primary">
                        <span>Get Free Quote</span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                    </a>
                    <a href="tel:3064500708" class="blog-cta-btn-secondary">
                        <span>Call 306 450 0708</span>
                    </a>
                </div>
            </div>
        </article>

        <aside class="blog-sidebar">
            <div class="blog-widget blog-widget--dark">
                <h3 class="blog-widget__title">
                    <span>Direct Moving Assistance</span>
                </h3>
                <p style="font-size: 13.5px; color: #cbd5e1; line-height: 1.6; margin-bottom: 18px;">
                    Have questions about your move date, equipment, or heavy item handling? Speak directly with our dispatch team.
                </p>
                <a href="tel:3064500708" class="blog-phone-box">
                    <div class="blog-phone-info">
                        <span class="blog-phone-label">Tap to Call 7 Days a Week</span>
                        <span class="blog-phone-number">306 450 0708</span>
                    </div>
                </a>
                <div style="font-size: 12px; color: #94a3b8; margin-bottom: 16px;">Mon - Sun: 7:00 AM - 9:00 PM</div>
                <a href="/get-a-quote/" class="blog-cta-btn-primary" style="width: 100%; justify-content: center; box-shadow: none;">
                    Request Moving Quote &rarr;
                </a>
            </div>

            <div class="blog-widget">
                <h3 class="blog-widget__title">Popular Moving Services</h3>
                <ul class="blog-services-list">
                    <li><a href="/house-removal/"><span>House Removal</span><span>&rsaquo;</span></a></li>
                    <li><a href="/condo-and-apartment-moving/"><span>Condo &amp; Apartment Moving</span><span>&rsaquo;</span></a></li>
                    <li><a href="/commercial-moving/"><span>Commercial &amp; Office Moving</span><span>&rsaquo;</span></a></li>
                    <li><a href="/piano-moving/"><span>Piano &amp; Specialty Moving</span><span>&rsaquo;</span></a></li>
                    <li><a href="/long-distance-moving-and-packing/"><span>Long Distance Moving</span><span>&rsaquo;</span></a></li>
                    <li><a href="/storage-services/"><span>Storage Solutions</span><span>&rsaquo;</span></a></li>
                    <li><a href="/packaging-materials/"><span>Packaging Materials</span><span>&rsaquo;</span></a></li>
                </ul>
            </div>
        </aside>
    </div>
</main>
<div class="blog-toast" id="blogToast">Link copied to clipboard!</div>`;
}

export const DEFAULT_BLOG_STYLESHEETS = [
  '/assets/css/style.css?v=2.5',
  '/assets/css/header.css?v=2.5',
  '/assets/css/footer.css?v=2.5',
  '/assets/css/home.css?v=2.5',
  '/assets/css/faq.css?v=2.5',
  '/assets/css/about.css?v=2.5',
  '/assets/css/content-pages.css?v=2.5',
  '/assets/css/service-page.css?v=2.5',
  '/assets/css/blog-single.css?v=2.5',
  '/assets/css/contact.css?v=2.5',
  '/assets/css/responsive.css?v=2.5',
];
