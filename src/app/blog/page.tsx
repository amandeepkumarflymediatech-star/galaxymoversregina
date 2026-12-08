import type { Metadata } from 'next';
import Link from 'next/link';
import { listBlogPosts } from '@/lib/admin-repository';
import { getBlogViewCounts } from '@/lib/blog-views';
import { buildNextMetadata, getRuntimePageByRoute } from '@/lib/runtime-pages';

export const dynamic = 'force-dynamic';

interface BlogPageProps {
  searchParams: Promise<{ category?: string; q?: string; sort?: string }>;
}

export async function generateMetadata({ searchParams }: BlogPageProps): Promise<Metadata> {
  const { category } = await searchParams;
  const basePage = await getRuntimePageByRoute('/blog');
  if (!basePage) return {};

  const meta = buildNextMetadata(basePage);
  if (category) {
    meta.title = `${category} | Blog - Galaxy Movers Regina`;
  }
  return meta;
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const { category = '', q = '', sort = '' } = await searchParams;
  const basePage = await getRuntimePageByRoute('/blog');
  const [allPosts, viewCounts] = await Promise.all([listBlogPosts(), getBlogViewCounts()]);

  // Compute category counts dynamically from all blog posts (including newly added ones!)
  const categoryCounts = new Map<string, number>();
  for (const post of allPosts) {
    const cat = post.category || 'Moving Tips';
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
  }
  const categories = [...categoryCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  const filteredPosts = allPosts
    .filter((post) => {
      if (category && post.category.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (q) {
        const needle = q.toLowerCase();
        const hay = `${post.title} ${post.excerpt} ${post.category}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    })
    .map((post) => ({
      ...post,
      views: viewCounts[post.slug] ?? post.views ?? 0,
    }));

  if (sort === 'popular') {
    filteredPosts.sort((a, b) => b.views - a.views);
  }

  const stylesheets = basePage?.stylesheets || [
    '/assets/css/style.css?v=2.5',
    '/assets/css/header.css?v=2.5',
    '/assets/css/footer.css?v=2.5',
    '/assets/css/home.css?v=2.5',
    '/assets/css/responsive.css?v=2.5',
  ];
  const inlineStyles = basePage?.inlineStyles || [];

  return (
    <>
      {stylesheets.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}
      {inlineStyles.map((css, idx) => (
        <style key={idx} dangerouslySetInnerHTML={{ __html: css }} />
      ))}

      <main className="blog-index-page">
        <section className="blog-hero">
          <div className="site-container">
            <div className="blog-hero__badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              Galaxy Movers Blog &amp; Guides
            </div>
            <h1 className="blog-hero__title">
              Moving Insights &amp; <span>Expert Advice</span>
            </h1>
            <p className="blog-hero__lead">
              Explore professional packing strategies, cost-saving relocation guides, and local Saskatchewan moving tips written by experienced moving professionals.
            </p>
          </div>
        </section>

        <div className="site-container">
          <div className="blog-toolbar">
            <div className="blog-pills">
              <Link
                className={`blog-pill ${!category && sort !== 'popular' ? 'blog-pill--active' : 'blog-pill--inactive'}`}
                href="/blog/"
              >
                All Guides ({allPosts.length})
              </Link>
              <Link
                className={`blog-pill ${sort === 'popular' ? 'blog-pill--active' : 'blog-pill--inactive'}`}
                href={category ? `/blog/?category=${encodeURIComponent(category)}&sort=popular` : '/blog/?sort=popular'}
              >
                Most Viewed
              </Link>
              {categories.map(([catName, count]) => {
                const isActive = category.toLowerCase() === catName.toLowerCase();
                return (
                  <Link
                    key={catName}
                    className={`blog-pill ${isActive ? 'blog-pill--active' : 'blog-pill--inactive'}`}
                    href={`/blog/?category=${encodeURIComponent(catName)}`}
                  >
                    {catName} ({count})
                  </Link>
                );
              })}
            </div>

            <form className="blog-search-box" action="/blog/" method="GET">
              {category ? <input type="hidden" name="category" value={category} /> : null}
              <input
                className="blog-search-input"
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Search moving guides..."
              />
              <button className="blog-search-submit" type="submit">
                Search
              </button>
            </form>
          </div>

          {filteredPosts.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: '#475569' }}>
              <h2>No articles matched your filter.</h2>
              <p>
                <Link href="/blog/" style={{ color: '#c93632', fontWeight: 700 }}>
                  View all moving guides
                </Link>
              </p>
            </div>
          ) : (
            <div className="blog-grid">
              {filteredPosts.map((post) => {
                const authorShort = post.author?.includes('Team')
                  ? 'Galaxy Movers'
                  : post.author || 'Galaxy Movers';
                const initial = authorShort.charAt(0).toUpperCase() || 'G';
                return (
                  <Link key={post.slug} className="blog-card" href={`/${post.slug}/`}>
                    <div className="blog-card__image-wrap">
                      <img
                        className="blog-card__image"
                        src={post.featuredImage || '/assets/images/social-share.png'}
                        alt={post.title}
                        loading="lazy"
                      />
                      <span className="blog-card__category">{post.category}</span>
                    </div>
                    <div className="blog-card__body">
                      <div className="blog-card__meta">
                        <span className="blog-card__meta-item">{post.readTime || '4 min read'}</span>
                        <span>&bull;</span>
                        <span className="blog-card__meta-item">{post.publishedDate}</span>
                        <span>&bull;</span>
                        <span className="blog-card__meta-item">{post.views} views</span>
                      </div>
                      <h2 className="blog-card__title">{post.title}</h2>
                      <p className="blog-card__excerpt">{post.excerpt}</p>
                      <div className="blog-card__footer">
                        <div className="blog-card__author">
                          <div className="blog-card__avatar">{initial}</div>
                          <span className="blog-card__author-name">{authorShort}</span>
                        </div>
                        <span className="blog-card__readmore">Read Guide &rarr;</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
