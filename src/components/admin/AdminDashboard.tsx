'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import MediaImageField from '@/components/admin/MediaImageField';
import PageFaqsPanel from '@/components/admin/PageFaqsPanel';
import Pagination from '@/components/admin/Pagination';
import PopularRoutesPanel from '@/components/admin/PopularRoutesPanel';
import type { AdminBlogListItem, AdminPageSummary, MediaAssetItem } from '@/lib/admin-repository';
import type { FaqItemRecord } from '@/lib/faqs-store';
import type { GlobalScriptsConfig } from '@/lib/global-scripts';
import type { SiteGlobalsConfig } from '@/lib/global-settings';
import type { SeoFilesConfig } from '@/lib/seo-files';

const CKEditorField = dynamic(() => import('@/components/admin/CKEditorField'), {
  ssr: false,
  loading: () => <p style={{ color: '#64748b' }}>Loading CKEditor...</p>,
});

interface AdminDashboardProps {
  initialAuth: {
    configured: boolean;
    authenticated: boolean;
    username: string | null;
  };
}

interface LeadItem {
  id: number;
  form_type: 'quote' | 'contact';
  full_name: string;
  email: string | null;
  phone: string | null;
  subject: string | null;
  service_name: string | null;
  move_type: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  moving_date: string | null;
  comments: string | null;
  email_sent: number;
  email_status: string | null;
  status: 'new' | 'contacted' | 'booked' | 'archived';
  created_at: string;
}

interface OverviewStats {
  totalPages: number;
  countsByType: Record<string, number>;
  totalMedia: number;
  totalBlogViews?: number;
  mysqlStatus: 'connected' | 'not_configured' | 'error';
  hasHeadScripts: boolean;
  hasFooterScripts: boolean;
  recentLeads: LeadItem[];
}

type SectionKey =
  | 'overview'
  | 'pages'
  | 'blogs'
  | 'faqs'
  | 'popular-routes'
  | 'seo'
  | 'seo-files'
  | 'scripts'
  | 'globals'
  | 'media'
  | 'leads';

const BLOG_CATEGORIES = [
  'Moving Tips',
  'Residential Moving',
  'Commercial Relocation',
  'Long Distance Moving',
  'Packing & Specialty Moving',
  'Junk Removal',
];

const PAGE_TYPES = ['service', 'location', 'core', 'blog-post', 'home'];

function slugifyTitle(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export default function AdminDashboard({ initialAuth }: AdminDashboardProps) {
  const [configured] = useState(initialAuth.configured);
  const [authenticated, setAuthenticated] = useState(initialAuth.authenticated);
  const [username, setUsername] = useState(initialAuth.username || 'admin');

  const [loginUser, setLoginUser] = useState('admin');
  const [loginPass, setLoginPass] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pagesTreeOpen, setPagesTreeOpen] = useState(false);
  const [sidebarPageFilter, setSidebarPageFilter] = useState('');

  const [activeSection, setActiveSection] = useState<SectionKey>('overview');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  // --- Overview ---
  const [overview, setOverview] = useState<OverviewStats | null>(null);

  // --- All Pages + Dynamic Page Editor ---
  const [allPages, setAllPages] = useState<AdminPageSummary[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [pageSearch, setPageSearch] = useState('');
  const [pageTypeFilter, setPageTypeFilter] = useState('all');
  const [pageEditorTab, setPageEditorTab] = useState<'content' | 'preview' | 'faqs' | 'routes' | 'seo' | 'styles'>('content');
  const [pageBodyMode, setPageBodyMode] = useState<'html' | 'ckeditor'>('html');
  const [editingPage, setEditingPage] = useState<{
    isNew: boolean;
    originalRoute?: string;
    route: string;
    pageType: string;
    title: string;
    metaDescription: string;
    canonical: string;
    robots: string;
    ogImage: string;
    stylesheetsText: string;
    inlineStylesText: string;
    jsonLdText: string;
    contentHtml: string;
  } | null>(null);
  const [pageSaving, setPageSaving] = useState(false);

  // --- Blogs ---
  const [blogs, setBlogs] = useState<AdminBlogListItem[]>([]);
  const [blogsLoading, setBlogsLoading] = useState(false);
  const [blogSearch, setBlogSearch] = useState('');
  const [blogCatFilter, setBlogCatFilter] = useState('all');
  const [blogSortBy, setBlogSortBy] = useState<'default' | 'views'>('default');
  const [blogEditorMode, setBlogEditorMode] = useState<'ckeditor' | 'html' | 'preview'>('ckeditor');
  const [blogEditorTab, setBlogEditorTab] = useState<'content' | 'media' | 'faqs' | 'seo'>('content');
  const [seoFilesTab, setSeoFilesTab] = useState<'general' | 'robots' | 'llms'>('general');
  const [scriptsTab, setScriptsTab] = useState<'head' | 'body' | 'footer'>('head');
  const [globalsTab, setGlobalsTab] = useState<'contact' | 'json'>('contact');
  const [editingBlog, setEditingBlog] = useState<
    (Partial<AdminBlogListItem> & {
      originalSlug?: string;
      jsonLdText?: string;
      isNew?: boolean;
    }) | null
  >(null);
  const [blogSaving, setBlogSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // --- FAQs ---
  const [faqs, setFaqs] = useState<FaqItemRecord[]>([]);
  const [faqsLoading, setFaqsLoading] = useState(false);
  const [faqRouteFilter, setFaqRouteFilter] = useState('all');
  const [faqSearch, setFaqSearch] = useState('');
  const [faqsListPage, setFaqsListPage] = useState(1);
  const [faqsPageSize, setFaqsPageSize] = useState(5);
  const [editingFaq, setEditingFaq] = useState<{
    isNew: boolean;
    id?: string;
    route: string;
    question: string;
    answer: string;
    sortOrder: number;
    isActive: boolean;
  } | null>(null);
  const [faqSaving, setFaqSaving] = useState(false);

  // --- SEO ---
  const [seoSearch, setSeoSearch] = useState('');
  const [seoTypeFilter, setSeoTypeFilter] = useState('all');
  const [seoRobotsFilter, setSeoRobotsFilter] = useState<'all' | 'index' | 'noindex'>('all');
  const [seoEditorTab, setSeoEditorTab] = useState<'meta' | 'faqs' | 'schema'>('meta');
  const [editingSeo, setEditingSeo] = useState<{
    isNew?: boolean;
    route: string;
    pageType: string;
    title: string;
    metaDescription: string;
    canonical: string;
    robots: string;
    ogTitle: string;
    ogDescription: string;
    ogImage: string;
    ogType: string;
    twitterCard: string;
    twitterTitle: string;
    twitterDescription: string;
    twitterImage: string;
    jsonLdText: string;
    faqData?: {
      source: 'page' | 'fallback';
      effectiveFaqs: FaqItemRecord[];
      jsonLd: Record<string, unknown>[];
    };
  } | null>(null);
  const [seoSaving, setSeoSaving] = useState(false);

  // --- Global Scripts ---
  const [scripts, setScripts] = useState<GlobalScriptsConfig>({
    headScripts: '',
    bodyTopScripts: '',
    footerScripts: '',
  });
  const [scriptsLoading, setScriptsLoading] = useState(false);
  const [scriptsSaving, setScriptsSaving] = useState(false);

  // --- Site Globals ---
  const [globalsData, setGlobalsData] = useState<SiteGlobalsConfig | null>(null);
  const [globalsJsonText, setGlobalsJsonText] = useState('');
  const [globalsLoading, setGlobalsLoading] = useState(false);
  const [globalsSaving, setGlobalsSaving] = useState(false);

  // --- SEO Files (sitemap.xml, robots.txt, llms.txt) ---
  const [seoFiles, setSeoFiles] = useState<SeoFilesConfig | null>(null);
  const [seoFilesPreview, setSeoFilesPreview] = useState('');
  const [excludedRoutesText, setExcludedRoutesText] = useState('');
  const [seoFilesLoading, setSeoFilesLoading] = useState(false);
  const [seoFilesSaving, setSeoFilesSaving] = useState(false);

  // --- Media ---
  const [mediaAssets, setMediaAssets] = useState<MediaAssetItem[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaFolderFilter, setMediaFolderFilter] = useState('all');

  // --- Leads ---
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [leadsMysqlConfigured, setLeadsMysqlConfigured] = useState(true);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [leadStatusFilter, setLeadStatusFilter] = useState('all');

  // --- Pagination State for Every Section ---
  const [sidebarPage, setSidebarPage] = useState(1);
  const SIDEBAR_PAGE_SIZE = 4;
  const [overviewPage, setOverviewPage] = useState(1);
  const [overviewPageSize, setOverviewPageSize] = useState(4);
  const [pagesListPage, setPagesListPage] = useState(1);
  const [pagesPageSize, setPagesPageSize] = useState(6);
  const [blogsListPage, setBlogsListPage] = useState(1);
  const [blogsPageSize, setBlogsPageSize] = useState(6);
  const [seoListPage, setSeoListPage] = useState(1);
  const [seoPageSize, setSeoPageSize] = useState(6);
  const [mediaListPage, setMediaListPage] = useState(1);
  const [mediaPageSize, setMediaPageSize] = useState(8);
  const [leadsListPage, setLeadsListPage] = useState(1);
  const [leadsPageSize, setLeadsPageSize] = useState(6);

  const loadOverview = useCallback(async () => {
    const res = await fetch('/api/admin/overview');
    if (res.ok) setOverview(await res.json());
  }, []);

  const loadAllPages = useCallback(async () => {
    setPagesLoading(true);
    try {
      const res = await fetch('/api/admin/pages');
      const data = await res.json();
      if (res.ok) setAllPages(data.pages || []);
    } finally {
      setPagesLoading(false);
    }
  }, []);

  const loadBlogs = useCallback(async () => {
    setBlogsLoading(true);
    try {
      const res = await fetch('/api/admin/blogs');
      const data = await res.json();
      if (res.ok) setBlogs(data.blogs || []);
    } finally {
      setBlogsLoading(false);
    }
  }, []);

  const loadFaqs = useCallback(async () => {
    setFaqsLoading(true);
    try {
      const res = await fetch('/api/admin/faqs');
      const data = await res.json();
      if (res.ok) setFaqs(data.items || []);
    } finally {
      setFaqsLoading(false);
    }
  }, []);

  const loadScripts = useCallback(async () => {
    setScriptsLoading(true);
    try {
      const res = await fetch('/api/admin/scripts');
      const data = await res.json();
      if (res.ok && data.scripts) setScripts(data.scripts);
    } finally {
      setScriptsLoading(false);
    }
  }, []);

  const loadGlobals = useCallback(async () => {
    setGlobalsLoading(true);
    try {
      const res = await fetch('/api/admin/globals');
      const data = await res.json();
      if (res.ok && data.globals) {
        setGlobalsData(data.globals);
        setGlobalsJsonText(JSON.stringify(data.globals, null, 2));
      }
    } finally {
      setGlobalsLoading(false);
    }
  }, []);

  const loadSeoFiles = useCallback(async () => {
    setSeoFilesLoading(true);
    try {
      const res = await fetch('/api/admin/seo-files');
      const data = await res.json();
      if (res.ok && data.config) {
        setSeoFiles(data.config);
        setSeoFilesPreview(data.autoPreview || '');
        setExcludedRoutesText((data.config.sitemapExcludedRoutes || []).join('\n'));
      }
    } finally {
      setSeoFilesLoading(false);
    }
  }, []);

  const loadMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await fetch('/api/admin/media');
      const data = await res.json();
      if (res.ok) setMediaAssets(data.assets || []);
    } finally {
      setMediaLoading(false);
    }
  }, []);

  const loadLeads = useCallback(async () => {
    setLeadsLoading(true);
    try {
      const res = await fetch('/api/admin/leads');
      const data = await res.json();
      if (res.ok) {
        setLeadsMysqlConfigured(Boolean(data.mysqlConfigured));
        setLeads(data.leads || []);
      }
    } finally {
      setLeadsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    loadOverview();
    loadAllPages();
    loadFaqs();
  }, [authenticated, loadOverview, loadAllPages, loadFaqs]);

  useEffect(() => {
    if (!authenticated) return;
    if (activeSection === 'blogs') loadBlogs();
    else if (activeSection === 'faqs') loadFaqs();
    else if (activeSection === 'seo-files') loadSeoFiles();
    else if (activeSection === 'scripts') loadScripts();
    else if (activeSection === 'globals') loadGlobals();
    else if (activeSection === 'media') loadMedia();
    else if (activeSection === 'leads') loadLeads();
  }, [authenticated, activeSection, loadBlogs, loadFaqs, loadSeoFiles, loadScripts, loadGlobals, loadMedia, loadLeads]);

  // Close mobile drawer on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const switchSection = (section: SectionKey, pageTypePreset?: string) => {
    setActiveSection(section);
    setSidebarOpen(false);
    setEditingPage(null);
    setEditingBlog(null);
    setEditingFaq(null);
    setEditingSeo(null);
    if (section === 'pages' && pageTypePreset) {
      setPageTypeFilter(pageTypePreset);
      setPagesListPage(1);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (res.ok) {
        setAuthenticated(true);
        setUsername(data.username || loginUser);
        setLoginPass('');
      } else {
        showToast(data.error || 'Login failed.', 'error');
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/login', { method: 'DELETE' });
    setAuthenticated(false);
  };

  // --- Dynamic Page Editor handlers ---
  const openNewPage = () => {
    setActiveSection('pages');
    setSidebarOpen(false);
    setPageEditorTab('content');
    setPageBodyMode('ckeditor');
    setEditingPage({
      isNew: true,
      route: '/new-service-page',
      pageType: 'service',
      title: 'New Moving Service | Galaxy Movers Regina',
      metaDescription: '',
      canonical: 'https://galaxymoversregina.ca/new-service-page/',
      robots: 'index, follow',
      ogImage: 'https://galaxymoversregina.ca/assets/images/social-share.png',
      stylesheetsText: [
        '/assets/css/style.css?v=2.5',
        '/assets/css/header.css?v=2.5',
        '/assets/css/footer.css?v=2.5',
        '/assets/css/home.css?v=2.5',
        '/assets/css/content-pages.css?v=2.5',
        '/assets/css/service-page.css?v=2.5',
        '/assets/css/responsive.css?v=2.5',
      ].join('\n'),
      inlineStylesText: '',
      jsonLdText: '[]',
      contentHtml:
        '<main class="premium-service-page">\n  <section class="section-padding">\n    <div class="container">\n      <h1>New Page Title</h1>\n      <p>Write your page content here.</p>\n    </div>\n  </section>\n</main>',
    });
  };

  const openEditPage = async (route: string) => {
    setActiveSection('pages');
    setSidebarOpen(false);
    setPageEditorTab('content');
    const res = await fetch(`/api/admin/pages?route=${encodeURIComponent(route)}`);
    const data = await res.json();
    if (!res.ok || !data.page) {
      showToast(data.error || 'Unable to load page.', 'error');
      return;
    }
    const p = data.page;
    setPageBodyMode(p.pageType === 'blog-post' ? 'ckeditor' : 'html');
    setEditingPage({
      isNew: false,
      originalRoute: p.route,
      route: p.route,
      pageType: p.pageType || 'service',
      title: p.metadata?.title || '',
      metaDescription: p.metadata?.description || '',
      canonical: p.metadata?.alternates?.canonical || '',
      robots: p.metadata?.robots || 'index, follow',
      ogImage: p.metadata?.openGraph?.images?.[0]?.url || '',
      stylesheetsText: (p.stylesheets || []).join('\n'),
      inlineStylesText: (p.inlineStyles || []).join('\n\n/* --- NEXT STYLE BLOCK --- */\n\n'),
      jsonLdText: JSON.stringify(p.jsonLd || [], null, 2),
      contentHtml: p.contentHtml || '',
    });
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;

    let parsedJsonLd: Record<string, unknown>[] = [];
    if (editingPage.jsonLdText.trim()) {
      try {
        const parsed = JSON.parse(editingPage.jsonLdText);
        parsedJsonLd = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        showToast('Invalid JSON in JSON-LD field.', 'error');
        return;
      }
    }

    const stylesheets = editingPage.stylesheetsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const inlineStyles = editingPage.inlineStylesText
      .split('/* --- NEXT STYLE BLOCK --- */')
      .map((s) => s.trim())
      .filter(Boolean);

    setPageSaving(true);
    try {
      const res = await fetch('/api/admin/pages', {
        method: editingPage.isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route: editingPage.route,
          originalRoute: editingPage.originalRoute,
          pageType: editingPage.pageType,
          title: editingPage.title,
          metaDescription: editingPage.metaDescription,
          canonical: editingPage.canonical,
          robots: editingPage.robots,
          ogImage: editingPage.ogImage,
          stylesheets,
          inlineStyles,
          jsonLd: parsedJsonLd,
          contentHtml: editingPage.contentHtml,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Saved page ${data.route}`);
        setEditingPage(null);
        await Promise.all([loadAllPages(), loadOverview()]);
      } else {
        showToast(data.error || 'Failed to save page.', 'error');
      }
    } finally {
      setPageSaving(false);
    }
  };

  const handleDeletePage = async (route: string) => {
    if (route === '/') return;
    if (!window.confirm(`Delete page "${route}"?`)) return;
    const res = await fetch(`/api/admin/pages?route=${encodeURIComponent(route)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast(`Deleted ${route}`);
      setEditingPage(null);
      await Promise.all([loadAllPages(), loadOverview()]);
    } else {
      const data = await res.json();
      showToast(data.error || 'Delete failed.', 'error');
    }
  };

  // --- Blog handlers ---
  const openNewBlog = () => {
    const today = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    setBlogEditorMode('ckeditor');
    setBlogEditorTab('content');
    setEditingBlog({
      isNew: true,
      title: '',
      slug: '',
      category: 'Moving Tips',
      author: 'Galaxy Movers Regina Team',
      publishedDate: today,
      readTime: '4 min read',
      featuredImage: '/assets/images/social-share.png',
      excerpt: '',
      bodyHtml: '<p>Write your moving guide content here...</p>',
      metaTitle: '',
      metaDescription: '',
      canonical: '',
      ogImage: '',
      robots: 'index, follow',
      jsonLdText: '',
    });
  };

  const openEditBlog = async (slug: string) => {
    setBlogEditorMode('ckeditor');
    setBlogEditorTab('content');
    const res = await fetch(`/api/admin/blogs/${encodeURIComponent(slug)}`);
    const data = await res.json();
    if (!res.ok || !data.blog) {
      showToast(data.error || 'Unable to load blog post.', 'error');
      return;
    }
    const b = data.blog as AdminBlogListItem;
    setEditingBlog({
      ...b,
      isNew: false,
      originalSlug: b.slug,
      jsonLdText: JSON.stringify(b.jsonLd || [], null, 2),
    });
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload/', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        onSuccess(data.url);
        showToast('Image uploaded!');
      } else {
        showToast(data.error || 'Upload failed.', 'error');
      }
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlog) return;

    let parsedJsonLd: Record<string, unknown>[] | undefined;
    if (editingBlog.jsonLdText && editingBlog.jsonLdText.trim()) {
      try {
        const parsed = JSON.parse(editingBlog.jsonLdText);
        parsedJsonLd = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        showToast('Invalid JSON in JSON-LD field.', 'error');
        return;
      }
    }

    setBlogSaving(true);
    try {
      const endpoint = editingBlog.isNew
        ? '/api/admin/blogs'
        : `/api/admin/blogs/${encodeURIComponent(editingBlog.originalSlug || editingBlog.slug || '')}`;
      const method = editingBlog.isNew ? 'POST' : 'PUT';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingBlog.title,
          slug: editingBlog.slug,
          category: editingBlog.category,
          author: editingBlog.author,
          publishedDate: editingBlog.publishedDate,
          readTime: editingBlog.readTime,
          featuredImage: editingBlog.featuredImage,
          excerpt: editingBlog.excerpt,
          bodyHtml: editingBlog.bodyHtml,
          metaTitle: editingBlog.metaTitle,
          metaDescription: editingBlog.metaDescription,
          canonical: editingBlog.canonical,
          ogImage: editingBlog.ogImage,
          robots: editingBlog.robots,
          jsonLd: parsedJsonLd,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Published blog (${data.route}/)`);
        setEditingBlog(null);
        await Promise.all([loadBlogs(), loadAllPages(), loadOverview()]);
      } else {
        showToast(data.error || 'Failed to save blog post.', 'error');
      }
    } finally {
      setBlogSaving(false);
    }
  };

  const handleDeleteBlog = async (slug: string, title: string) => {
    if (!window.confirm(`Delete blog post "${title}"?`)) return;
    const res = await fetch(`/api/admin/blogs/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Blog post deleted.');
      await Promise.all([loadBlogs(), loadAllPages(), loadOverview()]);
    } else {
      showToast('Failed to delete blog post.', 'error');
    }
  };

  // --- SEO handlers ---
  const openNewSeo = () => {
    setSeoEditorTab('meta');
    setEditingSeo({
      isNew: true,
      route: '/new-seo-page',
      pageType: 'service',
      title: 'New Moving Service Regina | Galaxy Movers Regina',
      metaDescription: '',
      canonical: 'https://galaxymoversregina.ca/new-seo-page/',
      robots: 'index, follow',
      ogTitle: '',
      ogDescription: '',
      ogImage: 'https://galaxymoversregina.ca/assets/images/social-share.png',
      ogType: 'website',
      twitterCard: 'summary_large_image',
      twitterTitle: '',
      twitterDescription: '',
      twitterImage: 'https://galaxymoversregina.ca/assets/images/social-share.png',
      jsonLdText: '[]',
    });
  };

  const openEditSeo = async (route: string) => {
    setSeoEditorTab('meta');
    const res = await fetch(`/api/admin/seo?route=${encodeURIComponent(route)}`);
    const data = await res.json();
    if (!res.ok || !data.page) {
      showToast('Unable to load page SEO.', 'error');
      return;
    }
    const m = data.page.metadata || {};
    setEditingSeo({
      isNew: false,
      route: data.page.route,
      pageType: data.page.pageType,
      title: m.title || '',
      metaDescription: m.description || '',
      canonical: m.alternates?.canonical || '',
      robots: m.robots || 'index, follow',
      ogTitle: m.openGraph?.title || m.title || '',
      ogDescription: m.openGraph?.description || m.description || '',
      ogImage: m.openGraph?.images?.[0]?.url || '',
      ogType: m.openGraph?.type || 'website',
      twitterCard: m.twitter?.card || 'summary_large_image',
      twitterTitle: m.twitter?.title || m.title || '',
      twitterDescription: m.twitter?.description || m.description || '',
      twitterImage: m.twitter?.images?.[0] || m.openGraph?.images?.[0]?.url || '',
      jsonLdText: JSON.stringify(data.page.jsonLd || [], null, 2),
      faqData: data.page.faqData,
    });
  };

  const refreshEditingSeoFaqs = async (route: string) => {
    const res = await fetch(`/api/admin/seo?route=${encodeURIComponent(route)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.page?.faqData) {
      setEditingSeo((prev) =>
        prev && prev.route === route ? { ...prev, faqData: data.page.faqData } : prev
      );
    }
  };

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSeo) return;

    let parsedJsonLd: Record<string, unknown>[] = [];
    if (editingSeo.jsonLdText.trim()) {
      try {
        const parsed = JSON.parse(editingSeo.jsonLdText);
        parsedJsonLd = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        showToast('Invalid JSON in JSON-LD schema.', 'error');
        return;
      }
    }

    setSeoSaving(true);
    try {
      const res = await fetch('/api/admin/seo', {
        method: editingSeo.isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingSeo.isNew
            ? {
                route: editingSeo.route,
                pageType: editingSeo.pageType,
                title: editingSeo.title,
                metaDescription: editingSeo.metaDescription,
                canonical: editingSeo.canonical,
                robots: editingSeo.robots,
                ogTitle: editingSeo.ogTitle,
                ogDescription: editingSeo.ogDescription,
                ogImage: editingSeo.ogImage,
                ogType: editingSeo.ogType,
                twitterCard: editingSeo.twitterCard,
                twitterTitle: editingSeo.twitterTitle,
                twitterDescription: editingSeo.twitterDescription,
                twitterImage: editingSeo.twitterImage,
                jsonLd: parsedJsonLd,
              }
            : {
                route: editingSeo.route,
                seo: {
                  title: editingSeo.title,
                  metaDescription: editingSeo.metaDescription,
                  canonical: editingSeo.canonical,
                  robots: editingSeo.robots,
                  ogTitle: editingSeo.ogTitle,
                  ogDescription: editingSeo.ogDescription,
                  ogImage: editingSeo.ogImage,
                  ogType: editingSeo.ogType,
                  twitterCard: editingSeo.twitterCard,
                  twitterTitle: editingSeo.twitterTitle,
                  twitterDescription: editingSeo.twitterDescription,
                  twitterImage: editingSeo.twitterImage,
                  jsonLd: parsedJsonLd,
                },
              }
        ),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`${editingSeo.isNew ? 'Created' : 'Updated'} SEO for ${data.route || editingSeo.route}`);
        setEditingSeo(null);
        await Promise.all([loadAllPages(), loadOverview()]);
      } else {
        showToast(data.error || 'Failed to save SEO.', 'error');
      }
    } finally {
      setSeoSaving(false);
    }
  };

  const handleToggleSeoRobots = async (route: string, currentRobots: string) => {
    const isNoIndex = (currentRobots || '').toLowerCase().includes('noindex');
    const nextRobots = isNoIndex ? 'index, follow' : 'noindex, nofollow';
    const res = await fetch('/api/admin/seo/', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ route, robots: nextRobots }),
    });
    const data = await res.json();
    if (res.ok) {
      setAllPages((prev) =>
        prev.map((p) => (p.route === route ? { ...p, robots: nextRobots } : p))
      );
      showToast(`${route} set to "${nextRobots}"`);
    } else {
      showToast(data.error || 'Failed to update robots setting.', 'error');
    }
  };

  const handleDeleteSeo = async (route: string) => {
    if (route === '/') return;
    if (!window.confirm(`Delete page & SEO entry "${route}"?`)) return;
    const res = await fetch(`/api/admin/seo?route=${encodeURIComponent(route)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast(`Deleted ${route}`);
      setEditingSeo(null);
      await Promise.all([loadAllPages(), loadOverview()]);
    } else {
      const data = await res.json();
      showToast(data.error || 'Failed to delete SEO page.', 'error');
    }
  };

  // --- Global Scripts handlers ---
  const handleSaveScripts = async (e: React.FormEvent) => {
    e.preventDefault();
    setScriptsSaving(true);
    try {
      const res = await fetch('/api/admin/scripts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scripts),
      });
      const data = await res.json();
      if (res.ok) {
        setScripts(data.scripts);
        showToast('Global Header & Footer scripts saved!');
        loadOverview();
      } else {
        showToast(data.error || 'Failed to save global scripts.', 'error');
      }
    } finally {
      setScriptsSaving(false);
    }
  };

  // --- Site Globals handlers ---
  const handleSaveGlobals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalsData) return;

    let payloadToSave = globalsData;
    if (globalsJsonText.trim()) {
      try {
        const parsed = JSON.parse(globalsJsonText) as SiteGlobalsConfig;
        payloadToSave = {
          ...parsed,
          topbar: globalsData.topbar,
          floatingWhatsapp: globalsData.floatingWhatsapp,
          footer: {
            ...parsed.footer,
            copyright: globalsData.footer.copyright,
          },
        };
      } catch {
        showToast('Invalid JSON in Navigation/Footer config.', 'error');
        return;
      }
    }

    setGlobalsSaving(true);
    try {
      const res = await fetch('/api/admin/globals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadToSave),
      });
      const data = await res.json();
      if (res.ok) {
        setGlobalsData(data.globals);
        setGlobalsJsonText(JSON.stringify(data.globals, null, 2));
        showToast('Site Header, Footer & Contact Globals updated!');
      } else {
        showToast(data.error || 'Failed to save site globals.', 'error');
      }
    } finally {
      setGlobalsSaving(false);
    }
  };

  // --- FAQs handlers ---
  const openNewFaq = () => {
    setEditingFaq({
      isNew: true,
      route: faqRouteFilter === 'all' ? '/faqs' : faqRouteFilter,
      question: '',
      answer: '',
      sortOrder: faqs.length + 1,
      isActive: true,
    });
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    setFaqSaving(true);
    try {
      const res = await fetch('/api/admin/faqs/', {
        method: editingFaq.isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingFaq),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(editingFaq.isNew ? 'FAQ added!' : 'FAQ updated!');
        setEditingFaq(null);
        await loadFaqs();
      } else {
        showToast(data.error || 'Failed to save FAQ.', 'error');
      }
    } finally {
      setFaqSaving(false);
    }
  };

  const handleToggleFaqActive = async (item: FaqItemRecord) => {
    const res = await fetch('/api/admin/faqs/', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (res.ok) {
      showToast(item.isActive ? 'FAQ hidden' : 'FAQ published');
      await loadFaqs();
    }
  };

  const handleDeleteFaq = async (id: string) => {
    if (!window.confirm('Delete this FAQ?')) return;
    const res = await fetch(`/api/admin/faqs/?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('FAQ deleted.');
      await loadFaqs();
    }
  };

  // --- SEO Files handler ---
  const handleSaveSeoFiles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seoFiles) return;
    setSeoFilesSaving(true);
    try {
      const excluded = excludedRoutesText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/seo-files', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...seoFiles,
          sitemapExcludedRoutes: excluded,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSeoFiles(data.config);
        setSeoFilesPreview(data.autoPreview || '');
        showToast('Updated sitemap.xml, robots.txt & llms.txt!');
      } else {
        showToast(data.error || 'Failed to save SEO files.', 'error');
      }
    } finally {
      setSeoFilesSaving(false);
    }
  };

  // --- Lead status handler ---
  const handleLeadStatusChange = async (
    id: number,
    status: 'new' | 'contacted' | 'booked' | 'archived'
  ) => {
    const res = await fetch('/api/admin/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      showToast('Lead status updated.');
    }
  };

  const sidebarFilteredPages = useMemo(() => {
    const q = sidebarPageFilter.trim().toLowerCase();
    return allPages.filter((p) => {
      if (!q) return true;
      return p.route.toLowerCase().includes(q) || p.title.toLowerCase().includes(q);
    });
  }, [allPages, sidebarPageFilter]);

  const filteredPagesTable = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    return allPages.filter((p) => {
      if (pageTypeFilter !== 'all' && p.pageType !== pageTypeFilter) return false;
      if (q && !`${p.route} ${p.title} ${p.metaDescription}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allPages, pageSearch, pageTypeFilter]);

  const filteredBlogs = useMemo(() => {
    const q = blogSearch.trim().toLowerCase();
    const list = blogs.filter((b) => {
      if (blogCatFilter !== 'all' && b.category !== blogCatFilter) return false;
      if (q && !`${b.title} ${b.slug} ${b.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (blogSortBy === 'views') {
      return [...list].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
    }
    return list;
  }, [blogs, blogCatFilter, blogSearch, blogSortBy]);

  const filteredSeo = useMemo(() => {
    const q = seoSearch.trim().toLowerCase();
    return allPages.filter((p) => {
      if (seoTypeFilter !== 'all' && p.pageType !== seoTypeFilter) return false;
      const isNoIndex = (p.robots || '').toLowerCase().includes('noindex');
      if (seoRobotsFilter === 'noindex' && !isNoIndex) return false;
      if (seoRobotsFilter === 'index' && isNoIndex) return false;
      if (q && !`${p.route} ${p.title} ${p.metaDescription}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allPages, seoTypeFilter, seoRobotsFilter, seoSearch]);

  const mediaFolders = useMemo(() => {
    return Array.from(new Set(mediaAssets.map((m) => m.folder))).sort();
  }, [mediaAssets]);

  const filteredMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return mediaAssets.filter((m) => {
      if (mediaFolderFilter !== 'all' && m.folder !== mediaFolderFilter) return false;
      if (q && !m.url.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [mediaAssets, mediaFolderFilter, mediaSearch]);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => leadStatusFilter === 'all' || l.status === leadStatusFilter);
  }, [leads, leadStatusFilter]);

  const faqAvailableRoutes = useMemo(() => {
    const routes = new Set<string>(['/faqs', '/', '/about-us', '/get-a-quote']);
    for (const p of allPages) routes.add(p.route);
    for (const f of faqs) routes.add(f.route);
    return Array.from(routes).sort((a, b) => a.localeCompare(b));
  }, [allPages, faqs]);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return faqs.filter((f) => {
      if (faqRouteFilter !== 'all' && f.route !== faqRouteFilter) return false;
      if (q && !`${f.question} ${f.answer} ${f.route}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [faqs, faqRouteFilter, faqSearch]);

  const paginate = <T,>(items: T[], page: number, size: number): T[] => {
    const totalPages = Math.max(1, Math.ceil(items.length / size));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * size;
    return items.slice(start, start + size);
  };

  const sidebarTotalPages = Math.max(1, Math.ceil(sidebarFilteredPages.length / SIDEBAR_PAGE_SIZE));
  const safeSidebarPage = Math.min(sidebarPage, sidebarTotalPages);
  const paginatedSidebarPages = paginate(sidebarFilteredPages, safeSidebarPage, SIDEBAR_PAGE_SIZE);

  const paginatedOverviewPages = paginate(allPages, overviewPage, overviewPageSize);
  const paginatedPagesTable = paginate(filteredPagesTable, pagesListPage, pagesPageSize);
  const paginatedBlogs = paginate(filteredBlogs, blogsListPage, blogsPageSize);
  const paginatedSeo = paginate(filteredSeo, seoListPage, seoPageSize);
  const paginatedMedia = paginate(filteredMedia, mediaListPage, mediaPageSize);
  const paginatedLeads = paginate(filteredLeads, leadsListPage, leadsPageSize);
  const paginatedFaqs = paginate(filteredFaqs, faqsListPage, faqsPageSize);

  const sectionTitleMap: Record<SectionKey, string> = {
    overview: 'Dashboard Overview',
    pages: editingPage ? (editingPage.isNew ? 'Create New Page' : `Editing ${editingPage.route}`) : 'All Pages & Content',
    blogs: editingBlog ? (editingBlog.isNew ? 'New Blog Post' : 'Edit Blog Post') : 'Blog Posts',
    faqs: editingFaq ? (editingFaq.isNew ? 'Add New FAQ' : 'Edit FAQ') : 'Dynamic FAQs Manager',
    'popular-routes': 'Popular Moving Routes',
    seo: editingSeo ? (editingSeo.isNew ? 'Create SEO Page' : `SEO: ${editingSeo.route}`) : 'SEO & JSON-LD Manager',
    'seo-files': 'Sitemap, Robots.txt & llms.txt',
    scripts: 'Global Header & Footer Scripts',
    globals: 'Site Globals, Header & Footer',
    media: 'Media Library',
    leads: 'Leads & Bookings',
  };

  if (!configured) {
    return (
      <div className="admin-root">
        <div className="admin-login-wrap">
          <div className="admin-login-card">
            <span className="admin-login-logo">Galaxy Movers Admin</span>
            <h1>Admin Setup Required</h1>
            <p>
              Set <code>ADMIN_USERNAME</code>, <code>ADMIN_PASSWORD</code>, and{' '}
              <code>ADMIN_SESSION_SECRET</code> in <code>.env.local</code>, then restart the server
              to access the admin dashboard.
            </p>
            <Link href="/" className="admin-btn admin-btn--secondary">
              &larr; Return to Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="admin-root">
        <div className="admin-login-wrap">
          <form className="admin-login-card" onSubmit={handleLogin}>
            <span className="admin-login-logo">CMS &amp; SEO Control</span>
            <h1>Galaxy Movers Admin</h1>
            {/* <p>
              Sign in to manage all pages dynamically, publish blogs, update SEO &amp; JSON-LD,
              paste global header/footer scripts, and review leads.
            </p> */}

            <div className="admin-field">
              <label htmlFor="admin-user">Username</label>
              <input
                id="admin-user"
                className="admin-input"
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                required
              />
            </div>

            <div className="admin-field">
              <label htmlFor="admin-pass">Password</label>
              <input
                id="admin-pass"
                className="admin-input"
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="admin-btn admin-btn--primary"
              style={{ width: '100%' }}
              disabled={loginLoading}
            >
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          {toast ? (
            <div className={`admin-toast admin-toast--${toast.type}`}>{toast.message}</div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-root">
      <div className="admin-layout">
        {/* Mobile & Tablet Backdrop */}
        <div
          className={`admin-backdrop ${sidebarOpen ? 'is-open' : ''}`}
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />

        {/* Responsive Sidebar */}
        <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Admin Navigation">
          <div className="admin-sidebar-header">
            <div className="admin-brand">
              <div className="admin-brand-mark">GM</div>
              <div className="admin-brand-text">
                <div className="admin-brand-title">Galaxy Movers</div>
                <div className="admin-brand-sub">Dynamic CMS &amp; SEO</div>
              </div>
            </div>
            <button
              type="button"
              className="admin-sidebar-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              &times;
            </button>
          </div>

          <div className="admin-sidebar-scroll">
            <div className="admin-nav-section-label">Workspace</div>
            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'overview' ? 'is-active' : ''}`}
              onClick={() => switchSection('overview')}
            >
              <span className="admin-nav-btn-left">Dashboard Overview</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'leads' ? 'is-active' : ''}`}
              onClick={() => switchSection('leads')}
            >
              <span className="admin-nav-btn-left">Leads &amp; Bookings</span>
            </button>

            <div className="admin-nav-section-label">Content &amp; All Pages</div>
            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'pages' ? 'is-active' : ''}`}
              onClick={() => {
                if (activeSection === 'pages') setPagesTreeOpen((v) => !v);
                else {
                  switchSection('pages', 'all');
                  setPagesTreeOpen(true);
                }
              }}
            >
              <span className="admin-nav-btn-left">
                All Pages <span style={{ fontSize: 10, opacity: 0.7 }}>{pagesTreeOpen ? '▾' : '▸'}</span>
              </span>
              <span className="admin-nav-count">{allPages.length}</span>
            </button>

            {pagesTreeOpen && (
              <div className="admin-sidebar-pages">
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                  {[
                    ['all', 'All'],
                    ['service', 'Services'],
                    ['location', 'Locations'],
                    ['core', 'Core'],
                    ['blog-post', 'Blogs'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`admin-sidebar-page-link ${
                        activeSection === 'pages' && pageTypeFilter === key ? 'is-active' : ''
                      }`}
                      style={{ width: 'auto', padding: '3px 7px', fontSize: 11 }}
                      onClick={() => switchSection('pages', key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  className="admin-sidebar-page-filter"
                  placeholder="Jump to page..."
                  value={sidebarPageFilter}
                  onChange={(e) => {
                    setSidebarPageFilter(e.target.value);
                    setSidebarPage(1);
                  }}
                />
                <div className="admin-sidebar-pages-list">
                  {paginatedSidebarPages.map((p) => (
                    <button
                      key={p.route}
                      type="button"
                      className={`admin-sidebar-page-link ${
                        editingPage?.route === p.route ? 'is-active' : ''
                      }`}
                      title={`${p.route} — ${p.title}`}
                      onClick={() => openEditPage(p.route)}
                    >
                      {p.route}
                    </button>
                  ))}
                </div>
                {sidebarTotalPages > 1 ? (
                  <div className="admin-sidebar-pager">
                    <button
                      type="button"
                      className="admin-sidebar-pager-btn"
                      disabled={safeSidebarPage <= 1}
                      onClick={() => setSidebarPage((p) => Math.max(1, p - 1))}
                    >
                      &lsaquo; Prev
                    </button>
                    <span>
                      {safeSidebarPage} / {sidebarTotalPages}
                    </span>
                    <button
                      type="button"
                      className="admin-sidebar-pager-btn"
                      disabled={safeSidebarPage >= sidebarTotalPages}
                      onClick={() => setSidebarPage((p) => Math.min(sidebarTotalPages, p + 1))}
                    >
                      Next &rsaquo;
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'blogs' ? 'is-active' : ''}`}
              onClick={() => switchSection('blogs')}
            >
              <span className="admin-nav-btn-left">Blog Posts</span>
              <span className="admin-nav-count">
                {overview?.countsByType?.['blog-post'] ?? allPages.filter((p) => p.pageType === 'blog-post').length}
              </span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'faqs' ? 'is-active' : ''}`}
              onClick={() => switchSection('faqs')}
            >
              <span className="admin-nav-btn-left">FAQs Manager</span>
              {faqs.length > 0 ? <span className="admin-nav-count">{faqs.length}</span> : null}
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'popular-routes' ? 'is-active' : ''}`}
              onClick={() => switchSection('popular-routes')}
            >
              <span className="admin-nav-btn-left">Popular Routes</span>
              <span className="admin-nav-count">LD</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'media' ? 'is-active' : ''}`}
              onClick={() => switchSection('media')}
            >
              <span className="admin-nav-btn-left">Media Library</span>
              {overview?.totalMedia ? <span className="admin-nav-count">{overview.totalMedia}</span> : null}
            </button>

            <div className="admin-nav-section-label">SEO &amp; Global Config</div>
            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'seo' ? 'is-active' : ''}`}
              onClick={() => switchSection('seo')}
            >
              <span className="admin-nav-btn-left">SEO &amp; JSON-LD</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'seo-files' ? 'is-active' : ''}`}
              onClick={() => switchSection('seo-files')}
            >
              <span className="admin-nav-btn-left">Sitemap, Robots &amp; llms.txt</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'scripts' ? 'is-active' : ''}`}
              onClick={() => switchSection('scripts')}
            >
              <span className="admin-nav-btn-left">Global Header &amp; Footer Scripts</span>
            </button>

            <button
              type="button"
              className={`admin-nav-btn ${activeSection === 'globals' ? 'is-active' : ''}`}
              onClick={() => switchSection('globals')}
            >
              <span className="admin-nav-btn-left">Site Header, Footer &amp; Contact</span>
            </button>
          </div>

          <div className="admin-sidebar-footer">
            <span>Signed in: {username}</span>
            <button
              type="button"
              className="admin-btn admin-btn--secondary admin-btn--sm"
              onClick={handleLogout}
            >
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="admin-workspace">
          <header className="admin-topbar">
            <div className="admin-topbar-left">
              <button
                type="button"
                className="admin-menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                &#9776;
              </button>
              <h1 className="admin-page-heading">{sectionTitleMap[activeSection]}</h1>
            </div>

            <div className="admin-topbar-actions">
              <button type="button" className="admin-btn admin-btn--primary admin-btn--sm" onClick={openNewPage}>
                + New Page
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary admin-btn--sm"
                onClick={() => {
                  switchSection('blogs');
                  openNewBlog();
                }}
              >
                + New Blog
              </button>
              <Link href="/" target="_blank" className="admin-btn admin-btn--secondary admin-btn--sm">
                View Site &#8599;
              </Link>
            </div>
          </header>

          <main className="admin-content">
            {/* OVERVIEW SECTION */}
            {activeSection === 'overview' && (
              <>
                <div className="admin-stats-grid">
                  <div className="admin-stat-card">
                    <div className="admin-stat-label">Total Dynamic Pages</div>
                    <div className="admin-stat-value">{overview?.totalPages ?? allPages.length}</div>
                    <div className="admin-stat-sub">
                      Services: {overview?.countsByType?.service ?? 0} &middot; Locations:{' '}
                      {overview?.countsByType?.location ?? 0}
                    </div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-label">Published Blogs</div>
                    <div className="admin-stat-value">
                      {overview?.countsByType?.['blog-post'] ?? 0}
                    </div>
                    <div className="admin-stat-sub">
                      {(overview?.totalBlogViews ?? 0).toLocaleString()} total views &middot; /blog/ &amp; sitemap.xml
                    </div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-label">Media Assets</div>
                    <div className="admin-stat-value">{overview?.totalMedia ?? '—'}</div>
                    <div className="admin-stat-sub">Images in /public/assets/images/</div>
                  </div>
                  <div className="admin-stat-card">
                    <div className="admin-stat-label">MySQL Database</div>
                    <div className="admin-stat-value" style={{ fontSize: 20, marginTop: 4 }}>
                      <span
                        className={`admin-badge ${
                          overview?.mysqlStatus === 'connected'
                            ? 'admin-badge--ok'
                            : overview?.mysqlStatus === 'error'
                            ? 'admin-badge--err'
                            : 'admin-badge--warn'
                        }`}
                      >
                        {overview?.mysqlStatus === 'connected'
                          ? 'Connected'
                          : overview?.mysqlStatus === 'error'
                          ? 'Connection Error'
                          : 'JSON Fallback Mode'}
                      </span>
                    </div>
                    <div className="admin-stat-sub">
                      Scripts: {overview?.hasHeadScripts ? 'Head active' : 'Head empty'} &middot;{' '}
                      {overview?.hasFooterScripts ? 'Footer active' : 'Footer empty'}
                    </div>
                  </div>
                </div>

                <div className="admin-card">
                  <div className="admin-toolbar">
                    <h2 style={{ margin: 0, fontSize: 17 }}>Quick Actions</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="admin-btn admin-btn--primary" onClick={openNewPage}>
                      + Create Dynamic Page
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => {
                        switchSection('blogs');
                        openNewBlog();
                      }}
                    >
                      + Write Blog Post
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => switchSection('scripts')}
                    >
                      Paste Header / Footer Scripts
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => switchSection('globals')}
                    >
                      Edit Header Nav &amp; Footer
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => switchSection('seo')}
                    >
                      Manage All SEO &amp; JSON-LD
                    </button>
                  </div>
                </div>

                <div className="admin-card">
                  <div className="admin-toolbar">
                    <h2 style={{ margin: 0, fontSize: 17 }}>Site Pages Directory</h2>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                      onClick={() => switchSection('pages', 'all')}
                    >
                      Open All Pages Manager
                    </button>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Route</th>
                          <th>Type</th>
                          <th>Title</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedOverviewPages.map((p) => (
                          <tr key={p.route}>
                            <td data-label="Route" style={{ fontWeight: 600 }}>
                              {p.route}
                            </td>
                            <td data-label="Type">
                              <span className="admin-badge">{p.pageType}</span>
                            </td>
                            <td data-label="Title">{p.title || '—'}</td>
                            <td data-label="Action">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--primary admin-btn--sm"
                                  onClick={() => openEditPage(p.route)}
                                >
                                  Edit
                                </button>
                                <a
                                  href={p.route === '/' ? '/' : `${p.route}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-btn admin-btn--secondary admin-btn--sm"
                                >
                                  View
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    totalItems={allPages.length}
                    currentPage={overviewPage}
                    pageSize={overviewPageSize}
                    pageSizeOptions={[4, 6, 10, 20]}
                    onPageChange={setOverviewPage}
                    onPageSizeChange={setOverviewPageSize}
                  />
                </div>
              </>
            )}

            {/* ALL PAGES LIST */}
            {activeSection === 'pages' && !editingPage && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <input
                      className="admin-input"
                      style={{ maxWidth: 280 }}
                      placeholder="Search any route, title, or description..."
                      value={pageSearch}
                      onChange={(e) => {
                        setPageSearch(e.target.value);
                        setPagesListPage(1);
                      }}
                    />
                    <select
                      className="admin-select"
                      style={{ maxWidth: 200 }}
                      value={pageTypeFilter}
                      onChange={(e) => {
                        setPageTypeFilter(e.target.value);
                        setPagesListPage(1);
                      }}
                    >
                      <option value="all">All Page Types ({allPages.length})</option>
                      <option value="home">Home</option>
                      <option value="core">Core Pages</option>
                      <option value="service">Services</option>
                      <option value="location">Locations</option>
                      <option value="locations-directory">Locations Directory</option>
                      <option value="blog-index">Blog Index</option>
                      <option value="blog-post">Blog Posts</option>
                    </select>
                  </div>
                  <button type="button" className="admin-btn admin-btn--primary" onClick={openNewPage}>
                    + Create New Page
                  </button>
                </div>

                {pagesLoading ? (
                  <p>Loading all pages...</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Route</th>
                          <th>Type</th>
                          <th>Title &amp; Meta Description</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedPagesTable.map((p) => (
                          <tr key={p.route}>
                            <td data-label="Route" style={{ fontWeight: 600 }}>{p.route}</td>
                            <td data-label="Type">
                              <span className="admin-badge">{p.pageType}</span>
                            </td>
                            <td data-label="Title & Description">
                              <div style={{ fontWeight: 600, marginBottom: 3 }}>{p.title || '—'}</div>
                              <div style={{ fontSize: 12.5, color: '#475569' }}>
                                {p.metaDescription || '—'}
                              </div>
                            </td>
                            <td data-label="Actions">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <a
                                  href={p.route === '/' ? '/' : `${p.route}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-btn admin-btn--secondary admin-btn--sm"
                                >
                                  View
                                </a>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--primary admin-btn--sm"
                                  onClick={() => openEditPage(p.route)}
                                >
                                  Edit Page
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--secondary admin-btn--sm"
                                  onClick={() => {
                                    switchSection('seo');
                                    openEditSeo(p.route);
                                  }}
                                >
                                  SEO
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      totalItems={filteredPagesTable.length}
                      currentPage={pagesListPage}
                      pageSize={pagesPageSize}
                      onPageChange={setPagesListPage}
                      onPageSizeChange={setPagesPageSize}
                    />
                  </div>
                )}
              </div>
            )}

            {/* DYNAMIC PAGE EDITOR */}
            {activeSection === 'pages' && editingPage && (
              <form className="admin-card" onSubmit={handleSavePage}>
                <div className="admin-toolbar">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>
                      {editingPage.isNew ? 'Create New Dynamic Page' : `Edit Page: ${editingPage.route}`}
                    </h2>
                    <span className="admin-hint">
                      Changes publish immediately to MySQL &amp; runtime routes
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!editingPage.isNew && (
                      <a
                        href={editingPage.route === '/' ? '/' : `${editingPage.route}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-btn admin-btn--secondary admin-btn--sm"
                      >
                        Preview Live &#8599;
                      </a>
                    )}
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                      onClick={() => setEditingPage(null)}
                    >
                      &larr; All Pages
                    </button>
                  </div>
                </div>

                <div className="admin-grid-2">
                  <div className="admin-field">
                    <label>Route Path *</label>
                    <input
                      className="admin-input"
                      value={editingPage.route}
                      disabled={editingPage.originalRoute === '/'}
                      onChange={(e) => setEditingPage({ ...editingPage, route: e.target.value })}
                      placeholder="/my-custom-page"
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label>Page Type</label>
                    <select
                      className="admin-select"
                      value={editingPage.pageType}
                      onChange={(e) => setEditingPage({ ...editingPage, pageType: e.target.value })}
                    >
                      {PAGE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-subtabs">
                  <button
                    type="button"
                    className={`admin-subtab ${pageEditorTab === 'content' ? 'is-active' : ''}`}
                    onClick={() => setPageEditorTab('content')}
                  >
                    HTML Content
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${pageEditorTab === 'preview' ? 'is-active' : ''}`}
                    onClick={() => setPageEditorTab('preview')}
                  >
                    Visual Preview
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${pageEditorTab === 'faqs' ? 'is-active' : ''}`}
                    onClick={() => setPageEditorTab('faqs')}
                  >
                    Page FAQs
                  </button>
                  {editingPage.route === '/long-distance-moving-and-packing' && (
                    <button
                      type="button"
                      className={`admin-subtab ${pageEditorTab === 'routes' ? 'is-active' : ''}`}
                      onClick={() => setPageEditorTab('routes')}
                    >
                      Popular Routes
                    </button>
                  )}
                  <button
                    type="button"
                    className={`admin-subtab ${pageEditorTab === 'seo' ? 'is-active' : ''}`}
                    onClick={() => setPageEditorTab('seo')}
                  >
                    SEO &amp; JSON-LD
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${pageEditorTab === 'styles' ? 'is-active' : ''}`}
                    onClick={() => setPageEditorTab('styles')}
                  >
                    Stylesheets &amp; CSS
                  </button>
                </div>

                {pageEditorTab === 'content' && (
                  <div className="admin-field">
                    <label>
                      Page Body HTML
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`admin-btn admin-btn--sm ${
                            pageBodyMode === 'ckeditor' ? 'admin-btn--primary' : 'admin-btn--secondary'
                          }`}
                          onClick={() => setPageBodyMode('ckeditor')}
                        >
                          CKEditor Visual
                        </button>
                        <button
                          type="button"
                          className={`admin-btn admin-btn--sm ${
                            pageBodyMode === 'html' ? 'admin-btn--primary' : 'admin-btn--secondary'
                          }`}
                          onClick={() => setPageBodyMode('html')}
                        >
                          Raw HTML
                        </button>
                      </span>
                    </label>
                    {pageBodyMode === 'ckeditor' ? (
                      <CKEditorField
                        value={editingPage.contentHtml}
                        onChange={(html) =>
                          setEditingPage((prev) => (prev ? { ...prev, contentHtml: html } : prev))
                        }
                      />
                    ) : (
                      <textarea
                        className="admin-textarea admin-textarea--code"
                        rows={18}
                        value={editingPage.contentHtml}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, contentHtml: e.target.value })
                        }
                      />
                    )}
                  </div>
                )}

                {pageEditorTab === 'preview' && (
                  <div
                    className="admin-preview-box"
                    dangerouslySetInnerHTML={{ __html: editingPage.contentHtml }}
                  />
                )}

                {pageEditorTab === 'faqs' && (
                  <PageFaqsPanel
                    route={editingPage.route}
                    onNotify={showToast}
                    onChanged={() => {
                      void loadFaqs();
                    }}
                  />
                )}

                {pageEditorTab === 'routes' && (
                  <PopularRoutesPanel allPages={allPages} onNotify={showToast} />
                )}

                {pageEditorTab === 'seo' && (
                  <>
                    <div className="admin-field">
                      <label>
                        Meta Title <span className="admin-hint">{editingPage.title.length} chars</span>
                      </label>
                      <input
                        className="admin-input"
                        value={editingPage.title}
                        onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                      />
                    </div>
                    <div className="admin-field">
                      <label>
                        Meta Description{' '}
                        <span className="admin-hint">{editingPage.metaDescription.length} chars</span>
                      </label>
                      <textarea
                        className="admin-textarea"
                        rows={3}
                        value={editingPage.metaDescription}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, metaDescription: e.target.value })
                        }
                      />
                    </div>
                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>Canonical URL</label>
                        <input
                          className="admin-input"
                          value={editingPage.canonical}
                          onChange={(e) =>
                            setEditingPage({ ...editingPage, canonical: e.target.value })
                          }
                        />
                      </div>
                      <div className="admin-field">
                        <label>Robots</label>
                        <select
                          className="admin-select"
                          value={editingPage.robots || 'index, follow'}
                          onChange={(e) => setEditingPage({ ...editingPage, robots: e.target.value })}
                        >
                          <option value="index, follow">index, follow</option>
                          <option value="noindex, nofollow">noindex, nofollow</option>
                          <option value="noindex, follow">noindex, follow</option>
                          <option value="index, nofollow">index, nofollow</option>
                        </select>
                      </div>
                    </div>
                    <MediaImageField
                      label="OG Image URL"
                      hint="1200×630 recommended · Upload local image or choose from Media Library"
                      uploadFolder="seo"
                      value={editingPage.ogImage}
                      onChange={(url) => setEditingPage({ ...editingPage, ogImage: url })}
                      mediaAssets={mediaAssets}
                      onEnsureMedia={() => {
                        void loadMedia();
                      }}
                      onNotify={showToast}
                    />
                    <div className="admin-field">
                      <label>JSON-LD Structured Data</label>
                      <textarea
                        className="admin-textarea admin-textarea--code"
                        rows={10}
                        value={editingPage.jsonLdText}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, jsonLdText: e.target.value })
                        }
                      />
                    </div>
                  </>
                )}

                {pageEditorTab === 'styles' && (
                  <>
                    <div className="admin-field">
                      <label>
                        Stylesheet URLs (one per line)
                        <span className="admin-hint">Served from /public/assets/css/</span>
                      </label>
                      <textarea
                        className="admin-textarea admin-textarea--code"
                        rows={8}
                        value={editingPage.stylesheetsText}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, stylesheetsText: e.target.value })
                        }
                      />
                    </div>
                    <div className="admin-field">
                      <label>Page Custom Inline CSS</label>
                      <textarea
                        className="admin-textarea admin-textarea--code"
                        rows={10}
                        value={editingPage.inlineStylesText}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, inlineStylesText: e.target.value })
                        }
                      />
                    </div>
                  </>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                  <button type="submit" className="admin-btn admin-btn--primary" disabled={pageSaving}>
                    {pageSaving ? 'Saving...' : 'Save & Publish Page'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setEditingPage(null)}
                  >
                    Cancel
                  </button>
                  {!editingPage.isNew && editingPage.route !== '/' && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      style={{ marginLeft: 'auto' }}
                      onClick={() => handleDeletePage(editingPage.route)}
                    >
                      Delete Page
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* BLOGS LIST */}
            {activeSection === 'blogs' && !editingBlog && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <input
                      className="admin-input"
                      style={{ maxWidth: 260 }}
                      placeholder="Search blog posts..."
                      value={blogSearch}
                      onChange={(e) => {
                        setBlogSearch(e.target.value);
                        setBlogsListPage(1);
                      }}
                    />
                    <select
                      className="admin-select"
                      style={{ maxWidth: 220 }}
                      value={blogCatFilter}
                      onChange={(e) => {
                        setBlogCatFilter(e.target.value);
                        setBlogsListPage(1);
                      }}
                    >
                      <option value="all">All Categories</option>
                      {BLOG_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      className="admin-select"
                      style={{ maxWidth: 180 }}
                      value={blogSortBy}
                      onChange={(e) => {
                        setBlogSortBy(e.target.value as 'default' | 'views');
                        setBlogsListPage(1);
                      }}
                    >
                      <option value="default">Default Order</option>
                      <option value="views">Most Viewed</option>
                    </select>
                  </div>
                  <button type="button" className="admin-btn admin-btn--primary" onClick={openNewBlog}>
                    + Add New Blog Post
                  </button>
                </div>

                {blogsLoading ? (
                  <p>Loading blog posts...</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Title &amp; Slug</th>
                          <th>Category</th>
                          <th>Views</th>
                          <th>Published</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedBlogs.map((b) => (
                          <tr key={b.slug}>
                            <td data-label="Title & Slug">
                              <div style={{ fontWeight: 600 }}>{b.title}</div>
                              <div style={{ fontSize: 12, color: '#64748b' }}>/{b.slug}/</div>
                            </td>
                            <td data-label="Category">
                              <span className="admin-badge">{b.category}</span>
                            </td>
                            <td data-label="Views">
                              <span className="admin-badge admin-badge--ok">
                                {(b.views ?? 0).toLocaleString()} views
                              </span>
                            </td>
                            <td data-label="Published" style={{ color: '#475569' }}>
                              {b.publishedDate}
                            </td>
                            <td data-label="Actions">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <a
                                  href={`/${b.slug}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-btn admin-btn--secondary admin-btn--sm"
                                >
                                  View
                                </a>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--primary admin-btn--sm"
                                  onClick={() => openEditBlog(b.slug)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--danger admin-btn--sm"
                                  onClick={() => handleDeleteBlog(b.slug, b.title)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      totalItems={filteredBlogs.length}
                      currentPage={blogsListPage}
                      pageSize={blogsPageSize}
                      onPageChange={setBlogsListPage}
                      onPageSizeChange={setBlogsPageSize}
                    />
                  </div>
                )}
              </div>
            )}

            {/* BLOG EDITOR */}
            {activeSection === 'blogs' && editingBlog && (
              <form className="admin-card" onSubmit={handleSaveBlog}>
                <div className="admin-toolbar">
                  <h2 style={{ margin: 0, fontSize: 19 }}>
                    {editingBlog.isNew ? 'Add New Blog Post' : `Edit Blog: ${editingBlog.title}`}
                  </h2>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary admin-btn--sm"
                    onClick={() => setEditingBlog(null)}
                  >
                    &larr; Back to Blogs
                  </button>
                </div>

                <div className="admin-subtabs">
                  <button
                    type="button"
                    className={`admin-subtab ${blogEditorTab === 'content' ? 'is-active' : ''}`}
                    onClick={() => setBlogEditorTab('content')}
                  >
                    Article &amp; Body
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${blogEditorTab === 'media' ? 'is-active' : ''}`}
                    onClick={() => setBlogEditorTab('media')}
                  >
                    Details &amp; Featured Image
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${blogEditorTab === 'faqs' ? 'is-active' : ''}`}
                    onClick={() => setBlogEditorTab('faqs')}
                  >
                    Blog FAQs
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${blogEditorTab === 'seo' ? 'is-active' : ''}`}
                    onClick={() => setBlogEditorTab('seo')}
                  >
                    Blog SEO &amp; Schema
                  </button>
                </div>

                {blogEditorTab === 'content' && (
                  <>
                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>Blog Title *</label>
                        <input
                          className="admin-input"
                          value={editingBlog.title || ''}
                          onChange={(e) => {
                            const nextTitle = e.target.value;
                            setEditingBlog((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    title: nextTitle,
                                    slug: prev.isNew ? slugifyTitle(nextTitle) : prev.slug,
                                  }
                                : prev
                            );
                          }}
                          required
                        />
                      </div>
                      <div className="admin-field">
                        <label>
                          URL Slug * <span className="admin-hint">/{editingBlog.slug || 'slug'}/</span>
                        </label>
                        <input
                          className="admin-input"
                          value={editingBlog.slug || ''}
                          onChange={(e) => setEditingBlog({ ...editingBlog, slug: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div className="admin-field">
                      <label>
                        Article Body (HTML) — CKEditor
                        <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`admin-btn admin-btn--sm ${
                              blogEditorMode === 'ckeditor' ? 'admin-btn--primary' : 'admin-btn--secondary'
                            }`}
                            onClick={() => setBlogEditorMode('ckeditor')}
                          >
                            CKEditor
                          </button>
                          <button
                            type="button"
                            className={`admin-btn admin-btn--sm ${
                              blogEditorMode === 'html' ? 'admin-btn--primary' : 'admin-btn--secondary'
                            }`}
                            onClick={() => setBlogEditorMode('html')}
                          >
                            Raw HTML
                          </button>
                          <button
                            type="button"
                            className={`admin-btn admin-btn--sm ${
                              blogEditorMode === 'preview' ? 'admin-btn--primary' : 'admin-btn--secondary'
                            }`}
                            onClick={() => setBlogEditorMode('preview')}
                          >
                            Preview
                          </button>
                        </span>
                      </label>

                      {blogEditorMode === 'ckeditor' ? (
                        <CKEditorField
                          value={editingBlog.bodyHtml || ''}
                          onChange={(html) =>
                            setEditingBlog((prev) => (prev ? { ...prev, bodyHtml: html } : prev))
                          }
                        />
                      ) : blogEditorMode === 'html' ? (
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={12}
                          value={editingBlog.bodyHtml || ''}
                          onChange={(e) =>
                            setEditingBlog((prev) => (prev ? { ...prev, bodyHtml: e.target.value } : prev))
                          }
                        />
                      ) : (
                        <div
                          className="admin-preview-box"
                          dangerouslySetInnerHTML={{ __html: editingBlog.bodyHtml || '' }}
                        />
                      )}
                    </div>
                  </>
                )}

                {blogEditorTab === 'media' && (
                  <>
                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>Category</label>
                        <select
                          className="admin-select"
                          value={editingBlog.category || 'Moving Tips'}
                          onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value })}
                        >
                          {BLOG_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>Author</label>
                        <input
                          className="admin-input"
                          value={editingBlog.author || ''}
                          onChange={(e) => setEditingBlog({ ...editingBlog, author: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>Published Date</label>
                        <input
                          className="admin-input"
                          value={editingBlog.publishedDate || ''}
                          onChange={(e) =>
                            setEditingBlog({ ...editingBlog, publishedDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="admin-field">
                        <label>Read Time</label>
                        <input
                          className="admin-input"
                          value={editingBlog.readTime || ''}
                          onChange={(e) => setEditingBlog({ ...editingBlog, readTime: e.target.value })}
                        />
                      </div>
                    </div>

                    <MediaImageField
                      label="Featured Image URL"
                      hint={
                        !editingBlog.isNew
                          ? `Upload from device or Media Library · ${(editingBlog.views ?? 0).toLocaleString()} views`
                          : 'Upload from device or Media Library'
                      }
                      uploadFolder="blog"
                      placeholder="/assets/images/blog/your-image.jpg"
                      value={editingBlog.featuredImage || ''}
                      onChange={(url) =>
                        setEditingBlog((prev) => (prev ? { ...prev, featuredImage: url } : prev))
                      }
                      mediaAssets={mediaAssets}
                      onEnsureMedia={() => {
                        void loadMedia();
                      }}
                      onNotify={showToast}
                    />

                    <div className="admin-field">
                      <label>Excerpt / Summary</label>
                      <textarea
                        className="admin-textarea"
                        rows={3}
                        value={editingBlog.excerpt || ''}
                        onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })}
                      />
                    </div>
                  </>
                )}

                {blogEditorTab === 'faqs' && (
                  <div style={{ marginBottom: 18 }}>
                    <PageFaqsPanel
                      route={`/${(
                        editingBlog.slug ||
                        editingBlog.originalSlug ||
                        slugifyTitle(editingBlog.title || '') ||
                        'new-blog-post'
                      ).replace(/^\/+|\/+$/g, '')}`}
                      onNotify={showToast}
                      onChanged={() => {
                        void loadFaqs();
                      }}
                    />
                  </div>
                )}

                {blogEditorTab === 'seo' && (
                  <>
                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>SEO Meta Title</label>
                        <input
                          className="admin-input"
                          value={editingBlog.metaTitle || ''}
                          onChange={(e) => setEditingBlog({ ...editingBlog, metaTitle: e.target.value })}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Canonical URL</label>
                        <input
                          className="admin-input"
                          value={editingBlog.canonical || ''}
                          onChange={(e) => setEditingBlog({ ...editingBlog, canonical: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-field">
                      <label>SEO Meta Description</label>
                      <textarea
                        className="admin-textarea"
                        rows={2}
                        value={editingBlog.metaDescription || ''}
                        onChange={(e) =>
                          setEditingBlog({ ...editingBlog, metaDescription: e.target.value })
                        }
                      />
                    </div>

                    <div className="admin-field">
                      <label>Robots</label>
                      <select
                        className="admin-select"
                        value={editingBlog.robots || 'index, follow'}
                        onChange={(e) => setEditingBlog({ ...editingBlog, robots: e.target.value })}
                      >
                        <option value="index, follow">index, follow</option>
                        <option value="noindex, nofollow">noindex, nofollow</option>
                        <option value="noindex, follow">noindex, follow</option>
                        <option value="index, nofollow">index, nofollow</option>
                      </select>
                    </div>

                    <MediaImageField
                      label="OG Image URL"
                      hint="Optional custom social image · Upload local image or pick from Media Library"
                      uploadFolder="seo"
                      value={editingBlog.ogImage || ''}
                      onChange={(url) => setEditingBlog({ ...editingBlog, ogImage: url })}
                      mediaAssets={mediaAssets}
                      onEnsureMedia={() => {
                        void loadMedia();
                      }}
                      onNotify={showToast}
                    />

                    <div className="admin-field">
                      <label>JSON-LD Schema (Optional)</label>
                      <textarea
                        className="admin-textarea admin-textarea--code"
                        rows={6}
                        value={editingBlog.jsonLdText || ''}
                        onChange={(e) => setEditingBlog({ ...editingBlog, jsonLdText: e.target.value })}
                      />
                    </div>
                  </>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                  <button type="submit" className="admin-btn admin-btn--primary" disabled={blogSaving}>
                    {blogSaving ? 'Saving...' : 'Publish / Save Blog Post'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setEditingBlog(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* FAQS MANAGER */}
            {activeSection === 'faqs' && !editingFaq && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <input
                      className="admin-input"
                      style={{ maxWidth: 260 }}
                      placeholder="Search questions or answers..."
                      value={faqSearch}
                      onChange={(e) => {
                        setFaqSearch(e.target.value);
                        setFaqsListPage(1);
                      }}
                    />
                    <select
                      className="admin-select"
                      style={{ maxWidth: 280 }}
                      value={faqRouteFilter}
                      onChange={(e) => {
                        setFaqRouteFilter(e.target.value);
                        setFaqsListPage(1);
                      }}
                    >
                      <option value="all">All FAQ Pages ({faqs.length})</option>
                      {faqAvailableRoutes.map((r) => {
                        const count = faqs.filter((f) => f.route === r).length;
                        return (
                          <option key={r} value={r}>
                            {r === '/' ? '/ (Homepage)' : `${r}/`} {count > 0 ? `(${count})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <button type="button" className="admin-btn admin-btn--primary" onClick={openNewFaq}>
                    + Add New FAQ
                  </button>
                </div>

                {faqsLoading ? (
                  <p>Loading FAQs...</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Order &amp; Page</th>
                          <th>Question &amp; Answer</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedFaqs.map((faq) => (
                          <tr key={faq.id}>
                            <td data-label="Order & Page">
                              <div style={{ fontWeight: 700 }}>#{faq.sortOrder}</div>
                              <span className="admin-badge">{faq.route}</span>
                            </td>
                            <td data-label="Question & Answer">
                              <div style={{ fontWeight: 600, marginBottom: 4 }}>{faq.question}</div>
                              <div style={{ fontSize: 12.5, color: '#475569' }}>{faq.answer}</div>
                            </td>
                            <td data-label="Status">
                              <button
                                type="button"
                                className={`admin-badge ${
                                  faq.isActive ? 'admin-badge--ok' : 'admin-badge--warn'
                                }`}
                                style={{ border: 0, cursor: 'pointer' }}
                                onClick={() => handleToggleFaqActive(faq)}
                              >
                                {faq.isActive ? 'Active' : 'Hidden'}
                              </button>
                            </td>
                            <td data-label="Actions">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--primary admin-btn--sm"
                                  onClick={() =>
                                    setEditingFaq({
                                      isNew: false,
                                      id: faq.id,
                                      route: faq.route,
                                      question: faq.question,
                                      answer: faq.answer,
                                      sortOrder: faq.sortOrder,
                                      isActive: faq.isActive,
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--danger admin-btn--sm"
                                  onClick={() => handleDeleteFaq(faq.id)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      totalItems={filteredFaqs.length}
                      currentPage={faqsListPage}
                      pageSize={faqsPageSize}
                      onPageChange={setFaqsListPage}
                      onPageSizeChange={setFaqsPageSize}
                    />
                  </div>
                )}
              </div>
            )}

            {/* FAQ EDITOR */}
            {activeSection === 'faqs' && editingFaq && (
              <form className="admin-card" onSubmit={handleSaveFaq}>
                <div className="admin-toolbar">
                  <h2 style={{ margin: 0, fontSize: 19 }}>
                    {editingFaq.isNew ? 'Add New FAQ' : 'Edit FAQ'}
                  </h2>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary admin-btn--sm"
                    onClick={() => setEditingFaq(null)}
                  >
                    &larr; Back to FAQs
                  </button>
                </div>

                <div className="admin-grid-3">
                  <div className="admin-field">
                    <label>Target Page *</label>
                    <select
                      className="admin-select"
                      value={editingFaq.route}
                      onChange={(e) => setEditingFaq({ ...editingFaq, route: e.target.value })}
                    >
                      {faqAvailableRoutes.map((r) => (
                        <option key={r} value={r}>
                          {r === '/' ? '/ (Homepage)' : `${r}/`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-field">
                    <label>Sort Order</label>
                    <input
                      type="number"
                      className="admin-input"
                      value={editingFaq.sortOrder}
                      onChange={(e) =>
                        setEditingFaq({ ...editingFaq, sortOrder: Number(e.target.value) || 1 })
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label>Visibility</label>
                    <select
                      className="admin-select"
                      value={editingFaq.isActive ? 'active' : 'hidden'}
                      onChange={(e) =>
                        setEditingFaq({ ...editingFaq, isActive: e.target.value === 'active' })
                      }
                    >
                      <option value="active">Active (Visible on site)</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>

                <div className="admin-field">
                  <label>Question *</label>
                  <input
                    className="admin-input"
                    value={editingFaq.question}
                    onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                    required
                  />
                </div>

                <div className="admin-field">
                  <label>Answer *</label>
                  <textarea
                    className="admin-textarea"
                    rows={5}
                    value={editingFaq.answer}
                    onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="submit" className="admin-btn admin-btn--primary" disabled={faqSaving}>
                    {faqSaving ? 'Saving...' : 'Save FAQ'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setEditingFaq(null)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* POPULAR ROUTES MANAGER */}
            {activeSection === 'popular-routes' && (
              <PopularRoutesPanel allPages={allPages} onNotify={showToast} />
            )}

            {/* SEO MANAGER */}
            {activeSection === 'seo' && !editingSeo && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <input
                      className="admin-input"
                      style={{ maxWidth: 280 }}
                      placeholder="Search route, title, or description..."
                      value={seoSearch}
                      onChange={(e) => {
                        setSeoSearch(e.target.value);
                        setSeoListPage(1);
                      }}
                    />
                    <select
                      className="admin-select"
                      style={{ maxWidth: 200 }}
                      value={seoTypeFilter}
                      onChange={(e) => {
                        setSeoTypeFilter(e.target.value);
                        setSeoListPage(1);
                      }}
                    >
                      <option value="all">All Page Types</option>
                      <option value="home">Home</option>
                      <option value="core">Core</option>
                      <option value="service">Service</option>
                      <option value="location">Location</option>
                      <option value="locations-directory">Locations Directory</option>
                      <option value="blog-index">Blog Index</option>
                      <option value="blog-post">Blog Post</option>
                    </select>
                    <select
                      className="admin-select"
                      style={{ maxWidth: 200 }}
                      value={seoRobotsFilter}
                      onChange={(e) => {
                        setSeoRobotsFilter(e.target.value as 'all' | 'index' | 'noindex');
                        setSeoListPage(1);
                      }}
                    >
                      <option value="all">All Index Status</option>
                      <option value="index">Indexed (index, follow)</option>
                      <option value="noindex">Noindex (noindex, nofollow)</option>
                    </select>
                  </div>
                  <button type="button" className="admin-btn admin-btn--primary" onClick={openNewSeo}>
                    + New SEO Page
                  </button>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Route &amp; Type</th>
                        <th>Meta Title &amp; Description</th>
                        <th>Indexing &amp; Schema</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedSeo.map((p) => (
                        <tr key={p.route}>
                          <td data-label="Route & Type">
                            <div style={{ fontWeight: 600 }}>{p.route}</div>
                            <span className="admin-badge">{p.pageType}</span>
                          </td>
                          <td data-label="Meta Title & Description">
                            <div style={{ fontWeight: 600, marginBottom: 4 }}>
                              {p.title || <em style={{ color: '#b91c1c' }}>Missing title</em>}
                            </div>
                            <div style={{ fontSize: 12.5, color: '#475569' }}>
                              {p.metaDescription || (
                                <em style={{ color: '#b91c1c' }}>Missing description</em>
                              )}
                            </div>
                          </td>
                          <td data-label="Indexing & Schema">
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className={`admin-badge ${
                                  (p.robots || '').toLowerCase().includes('noindex')
                                    ? 'admin-badge--warn'
                                    : 'admin-badge--ok'
                                }`}
                                style={{ border: 0, cursor: 'pointer' }}
                                title="Click to toggle index, follow / noindex, nofollow"
                                onClick={() => handleToggleSeoRobots(p.route, p.robots)}
                              >
                                {p.robots || 'index, follow'}
                              </button>
                              <span className="admin-badge">{p.jsonLdCount} schema(s)</span>
                              <span
                                className={`admin-badge ${
                                  faqs.some((f) => f.route === p.route && f.isActive)
                                    ? 'admin-badge--ok'
                                    : ''
                                }`}
                              >
                                {faqs.filter((f) => f.route === p.route && f.isActive).length > 0
                                  ? `${faqs.filter((f) => f.route === p.route && f.isActive).length} page FAQs`
                                  : 'Global FAQ schema'}
                              </span>
                            </div>
                          </td>
                          <td data-label="Action">
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <a
                                href={p.route === '/' ? '/' : `${p.route}/`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="admin-btn admin-btn--secondary admin-btn--sm"
                              >
                                View
                              </a>
                              <button
                                type="button"
                                className="admin-btn admin-btn--primary admin-btn--sm"
                                onClick={() => openEditSeo(p.route)}
                              >
                                Edit SEO
                              </button>
                              {p.route !== '/' && (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--danger admin-btn--sm"
                                  onClick={() => handleDeleteSeo(p.route)}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination
                    totalItems={filteredSeo.length}
                    currentPage={seoListPage}
                    pageSize={seoPageSize}
                    onPageChange={setSeoListPage}
                    onPageSizeChange={setSeoPageSize}
                  />
                </div>
              </div>
            )}

            {/* SEO EDITOR */}
            {activeSection === 'seo' && editingSeo && (
              <form className="admin-card" onSubmit={handleSaveSeo}>
                <div className="admin-toolbar">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>
                      {editingSeo.isNew ? 'Create New SEO Page' : `Edit SEO: ${editingSeo.route}`}
                    </h2>
                    <span className="admin-badge">{editingSeo.pageType}</span>
                  </div>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary admin-btn--sm"
                    onClick={() => setEditingSeo(null)}
                  >
                    &larr; Back to SEO List
                  </button>
                </div>

                <div className="admin-subtabs">
                  <button
                    type="button"
                    className={`admin-subtab ${seoEditorTab === 'meta' ? 'is-active' : ''}`}
                    onClick={() => setSeoEditorTab('meta')}
                  >
                    Meta &amp; Social Images
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${seoEditorTab === 'faqs' ? 'is-active' : ''}`}
                    onClick={() => setSeoEditorTab('faqs')}
                  >
                    FAQs &amp; Live FAQ Schema (
                    {editingSeo.faqData?.effectiveFaqs.length ??
                      faqs.filter((f) => f.route === editingSeo.route && f.isActive).length}
                    )
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab ${seoEditorTab === 'schema' ? 'is-active' : ''}`}
                    onClick={() => setSeoEditorTab('schema')}
                  >
                    Custom JSON-LD
                  </button>
                </div>

                {seoEditorTab === 'meta' && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        padding: '10px 14px',
                        marginBottom: 14,
                        borderRadius: 10,
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        fontSize: 13,
                      }}
                    >
                      <div>
                        <strong>&lt;head&gt; FAQPage Schema:</strong>{' '}
                        {editingSeo.faqData?.source === 'page' ? (
                          <span className="admin-badge admin-badge--ok">
                            Page-Specific ({editingSeo.faqData.effectiveFaqs.length} FAQs)
                          </span>
                        ) : (
                          <span className="admin-badge admin-badge--warn">
                            Sitewide Fallback ({editingSeo.faqData?.effectiveFaqs.length ?? 0} FAQs)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary admin-btn--sm"
                        onClick={() => setSeoEditorTab('faqs')}
                      >
                        View / Edit FAQ Data &rarr;
                      </button>
                    </div>

                    {editingSeo.isNew && (
                      <div className="admin-grid-2">
                        <div className="admin-field">
                          <label>Route Path *</label>
                          <input
                            className="admin-input"
                            value={editingSeo.route}
                            onChange={(e) => {
                              const r = e.target.value;
                              const clean = r.startsWith('/') ? r : `/${r}`;
                              setEditingSeo({
                                ...editingSeo,
                                route: r,
                                canonical: `https://galaxymoversregina.ca${clean.replace(/\/+$/, '')}/`,
                              });
                            }}
                            placeholder="/new-service-page"
                            required
                          />
                        </div>
                        <div className="admin-field">
                          <label>Page Type</label>
                          <select
                            className="admin-select"
                            value={editingSeo.pageType}
                            onChange={(e) =>
                              setEditingSeo({ ...editingSeo, pageType: e.target.value })
                            }
                          >
                            {PAGE_TYPES.filter((t) => t !== 'home').map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="admin-field">
                      <label>
                        Meta Title <span className="admin-hint">{editingSeo.title.length} chars</span>
                      </label>
                      <input
                        className="admin-input"
                        value={editingSeo.title}
                        onChange={(e) => setEditingSeo({ ...editingSeo, title: e.target.value })}
                        required
                      />
                    </div>

                    <div className="admin-field">
                      <label>
                        Meta Description{' '}
                        <span className="admin-hint">{editingSeo.metaDescription.length} chars</span>
                      </label>
                      <textarea
                        className="admin-textarea"
                        rows={3}
                        value={editingSeo.metaDescription}
                        onChange={(e) =>
                          setEditingSeo({ ...editingSeo, metaDescription: e.target.value })
                        }
                      />
                    </div>

                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>Canonical URL</label>
                        <input
                          className="admin-input"
                          value={editingSeo.canonical}
                          onChange={(e) => setEditingSeo({ ...editingSeo, canonical: e.target.value })}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Robots</label>
                        <select
                          className="admin-select"
                          value={editingSeo.robots || 'index, follow'}
                          onChange={(e) => setEditingSeo({ ...editingSeo, robots: e.target.value })}
                        >
                          <option value="index, follow">index, follow</option>
                          <option value="noindex, nofollow">noindex, nofollow</option>
                          <option value="noindex, follow">noindex, follow</option>
                          <option value="index, nofollow">index, nofollow</option>
                        </select>
                      </div>
                    </div>

                    <div className="admin-grid-2">
                      <div className="admin-field">
                        <label>OG Title</label>
                        <input
                          className="admin-input"
                          value={editingSeo.ogTitle}
                          onChange={(e) => setEditingSeo({ ...editingSeo, ogTitle: e.target.value })}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Twitter Title</label>
                        <input
                          className="admin-input"
                          value={editingSeo.twitterTitle}
                          onChange={(e) => setEditingSeo({ ...editingSeo, twitterTitle: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-field">
                      <label>OG Description</label>
                      <textarea
                        className="admin-textarea"
                        rows={2}
                        value={editingSeo.ogDescription}
                        onChange={(e) =>
                          setEditingSeo({ ...editingSeo, ogDescription: e.target.value })
                        }
                      />
                    </div>

                    <MediaImageField
                      label="OG Image URL"
                      hint="1200×630 recommended · Upload local image or choose from Media Library"
                      uploadFolder="seo"
                      value={editingSeo.ogImage}
                      onChange={(url) => setEditingSeo({ ...editingSeo, ogImage: url })}
                      mediaAssets={mediaAssets}
                      onEnsureMedia={() => {
                        void loadMedia();
                      }}
                      onNotify={showToast}
                    />

                    <MediaImageField
                      label="Twitter Image URL"
                      hint="Leave same as OG Image or upload a custom social image"
                      uploadFolder="seo"
                      value={editingSeo.twitterImage}
                      onChange={(url) => setEditingSeo({ ...editingSeo, twitterImage: url })}
                      mediaAssets={mediaAssets}
                      onEnsureMedia={() => {
                        void loadMedia();
                      }}
                      onNotify={showToast}
                    />
                  </>
                )}

                {seoEditorTab === 'faqs' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16 }}>
                    <PageFaqsPanel
                      route={editingSeo.route}
                      onNotify={showToast}
                      onChanged={() => {
                        void loadFaqs();
                        void refreshEditingSeoFaqs(editingSeo.route);
                      }}
                    />

                    {editingSeo.faqData && (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 10,
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            marginBottom: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <strong style={{ fontSize: 14 }}>
                            Active &lt;head&gt; FAQPage Schema ({editingSeo.faqData.effectiveFaqs.length}{' '}
                            questions)
                          </strong>
                          <span className="admin-badge">
                            {editingSeo.faqData.source === 'page'
                              ? 'Using Page-Specific FAQs'
                              : 'Using Sitewide General FAQ Fallback'}
                          </span>
                        </div>
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={8}
                          readOnly
                          value={JSON.stringify(
                            editingSeo.faqData.jsonLd.find(
                              (s) => (s as Record<string, unknown>)?.['@type'] === 'FAQPage'
                            ) || {},
                            null,
                            2
                          )}
                        />
                      </div>
                    )}
                  </div>
                )}

                {seoEditorTab === 'schema' && (
                  <div className="admin-field">
                    <label>
                      Custom JSON-LD Structured Data (Page Schema)
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary admin-btn--sm"
                        onClick={() => {
                          try {
                            const formatted = JSON.stringify(
                              JSON.parse(editingSeo.jsonLdText),
                              null,
                              2
                            );
                            setEditingSeo({ ...editingSeo, jsonLdText: formatted });
                          } catch {
                            showToast('Invalid JSON.', 'error');
                          }
                        }}
                      >
                        Format JSON
                      </button>
                    </label>
                    <textarea
                      className="admin-textarea admin-textarea--code"
                      rows={12}
                      value={editingSeo.jsonLdText}
                      onChange={(e) => setEditingSeo({ ...editingSeo, jsonLdText: e.target.value })}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="submit" className="admin-btn admin-btn--primary" disabled={seoSaving}>
                    {seoSaving
                      ? 'Saving...'
                      : editingSeo.isNew
                      ? 'Create SEO Page'
                      : 'Save SEO Changes'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setEditingSeo(null)}
                  >
                    Cancel
                  </button>
                  {!editingSeo.isNew && editingSeo.route !== '/' && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      style={{ marginLeft: 'auto' }}
                      onClick={() => handleDeleteSeo(editingSeo.route)}
                    >
                      Delete Page
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* SITEMAP, ROBOTS & LLMS.TXT */}
            {activeSection === 'seo-files' && (
              <form className="admin-card" onSubmit={handleSaveSeoFiles}>
                <div className="admin-toolbar">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>
                      Dynamic Sitemap, Robots.txt &amp; llms.txt
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#475569' }}>
                      Manage live crawler rules, XML sitemap exclusions, and AI discovery
                      (<code>/llms.txt</code> &amp; <code>/llms.text</code>).
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a
                      href="/sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                    >
                      /sitemap.xml &#8599;
                    </a>
                    <a
                      href="/robots.txt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                    >
                      /robots.txt &#8599;
                    </a>
                    <a
                      href="/llms.txt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn admin-btn--secondary admin-btn--sm"
                    >
                      /llms.txt &#8599;
                    </a>
                  </div>
                </div>

                {seoFilesLoading || !seoFiles ? (
                  <p>Loading SEO files configuration...</p>
                ) : (
                  <>
                    <div className="admin-subtabs">
                      <button
                        type="button"
                        className={`admin-subtab ${seoFilesTab === 'general' ? 'is-active' : ''}`}
                        onClick={() => setSeoFilesTab('general')}
                      >
                        Sitemap &amp; Profile
                      </button>
                      <button
                        type="button"
                        className={`admin-subtab ${seoFilesTab === 'robots' ? 'is-active' : ''}`}
                        onClick={() => setSeoFilesTab('robots')}
                      >
                        robots.txt &amp; Exclusions
                      </button>
                      <button
                        type="button"
                        className={`admin-subtab ${seoFilesTab === 'llms' ? 'is-active' : ''}`}
                        onClick={() => setSeoFilesTab('llms')}
                      >
                        llms.txt Editor
                      </button>
                    </div>

                    {seoFilesTab === 'general' && (
                      <>
                        <div className="admin-grid-2">
                          <div className="admin-field">
                            <label>Canonical Base URL (sitemap.xml &amp; llms.txt)</label>
                            <input
                              className="admin-input"
                              value={seoFiles.sitemapBaseUrl}
                              onChange={(e) =>
                                setSeoFiles({ ...seoFiles, sitemapBaseUrl: e.target.value })
                              }
                            />
                          </div>
                          <div className="admin-field">
                            <label>llms.txt Generation Mode</label>
                            <select
                              className="admin-select"
                              value={seoFiles.llmsMode}
                              onChange={(e) =>
                                setSeoFiles({
                                  ...seoFiles,
                                  llmsMode: e.target.value as 'auto' | 'custom',
                                })
                              }
                            >
                              <option value="auto">
                                Auto-Generate Dynamically from Live Pages &amp; Blogs
                              </option>
                              <option value="custom">Custom Manual Override</option>
                            </select>
                          </div>
                        </div>

                        <div className="admin-grid-2">
                          <div className="admin-field">
                            <label>llms.txt Tagline</label>
                            <input
                              className="admin-input"
                              value={seoFiles.llmsTagline}
                              onChange={(e) =>
                                setSeoFiles({ ...seoFiles, llmsTagline: e.target.value })
                              }
                            />
                          </div>
                          <div className="admin-field">
                            <label>Operating Hours (for llms.txt)</label>
                            <input
                              className="admin-input"
                              value={seoFiles.llmsOperatingHours}
                              onChange={(e) =>
                                setSeoFiles({ ...seoFiles, llmsOperatingHours: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {seoFilesTab === 'robots' && (
                      <div className="admin-grid-2">
                        <div className="admin-field">
                          <label>robots.txt Content</label>
                          <textarea
                            className="admin-textarea admin-textarea--code"
                            rows={10}
                            value={seoFiles.robotsTxt}
                            onChange={(e) =>
                              setSeoFiles({ ...seoFiles, robotsTxt: e.target.value })
                            }
                          />
                        </div>
                        <div className="admin-field">
                          <label>
                            Excluded Routes from sitemap.xml &amp; llms.txt
                            <span className="admin-hint">One route per line (e.g. /thank-you)</span>
                          </label>
                          <textarea
                            className="admin-textarea admin-textarea--code"
                            rows={10}
                            placeholder="/thank-you"
                            value={excludedRoutesText}
                            onChange={(e) => setExcludedRoutesText(e.target.value)}
                          />
                        </div>
                      </div>
                    )}

                    {seoFilesTab === 'llms' && (
                      <div className="admin-field">
                        <label>
                          {seoFiles.llmsMode === 'custom'
                            ? 'Custom llms.txt Content'
                            : 'Live Auto-Generated llms.txt Preview'}
                          {seoFiles.llmsMode === 'custom' && (
                            <button
                              type="button"
                              className="admin-btn admin-btn--secondary admin-btn--sm"
                              onClick={() =>
                                setSeoFiles({ ...seoFiles, llmsCustomTxt: seoFilesPreview })
                              }
                            >
                              Load Live Auto-Generated Draft
                            </button>
                          )}
                        </label>
                        {seoFiles.llmsMode === 'custom' ? (
                          <textarea
                            className="admin-textarea admin-textarea--code"
                            rows={12}
                            value={seoFiles.llmsCustomTxt}
                            onChange={(e) =>
                              setSeoFiles({ ...seoFiles, llmsCustomTxt: e.target.value })
                            }
                          />
                        ) : (
                          <textarea
                            className="admin-textarea admin-textarea--code"
                            rows={12}
                            readOnly
                            value={seoFilesPreview}
                          />
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="admin-btn admin-btn--primary"
                      disabled={seoFilesSaving}
                    >
                      {seoFilesSaving ? 'Saving...' : 'Save & Publish SEO Files'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* GLOBAL HEADER & FOOTER SCRIPTS */}
            {activeSection === 'scripts' && (
              <form className="admin-card" onSubmit={handleSaveScripts}>
                <div className="admin-toolbar">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>Global Header &amp; Footer Scripts</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#475569' }}>
                      Paste scripts, Meta Pixel, GTM, Google verification tags, or chat widgets to
                      inject globally across every public page.
                    </p>
                  </div>
                  {scripts.updatedAt ? (
                    <span className="admin-badge">
                      Updated: {new Date(scripts.updatedAt).toLocaleString()}
                    </span>
                  ) : null}
                </div>

                {scriptsLoading ? (
                  <p>Loading scripts...</p>
                ) : (
                  <>
                    <div className="admin-subtabs">
                      <button
                        type="button"
                        className={`admin-subtab ${scriptsTab === 'head' ? 'is-active' : ''}`}
                        onClick={() => setScriptsTab('head')}
                      >
                        Header (&lt;head&gt;)
                      </button>
                      <button
                        type="button"
                        className={`admin-subtab ${scriptsTab === 'body' ? 'is-active' : ''}`}
                        onClick={() => setScriptsTab('body')}
                      >
                        Body Top
                      </button>
                      <button
                        type="button"
                        className={`admin-subtab ${scriptsTab === 'footer' ? 'is-active' : ''}`}
                        onClick={() => setScriptsTab('footer')}
                      >
                        Footer (&lt;/body&gt;)
                      </button>
                    </div>

                    {scriptsTab === 'head' && (
                      <div className="admin-field">
                        <label>
                          Global Header Scripts (&lt;head&gt;)
                          <span className="admin-hint">
                            Supports &lt;script&gt;, &lt;meta&gt;, &lt;link&gt;, &lt;style&gt;
                          </span>
                        </label>
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={10}
                          placeholder='<meta name="google-site-verification" content="..." />'
                          value={scripts.headScripts}
                          onChange={(e) => setScripts({ ...scripts, headScripts: e.target.value })}
                        />
                      </div>
                    )}

                    {scriptsTab === 'body' && (
                      <div className="admin-field">
                        <label>
                          Global Body Top Scripts (right after &lt;body&gt;)
                          <span className="admin-hint">e.g., GTM &lt;noscript&gt; iframe</span>
                        </label>
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={10}
                          value={scripts.bodyTopScripts}
                          onChange={(e) => setScripts({ ...scripts, bodyTopScripts: e.target.value })}
                        />
                      </div>
                    )}

                    {scriptsTab === 'footer' && (
                      <div className="admin-field">
                        <label>
                          Global Footer Scripts (before &lt;/body&gt;)
                          <span className="admin-hint">Chat widgets, conversion pixels, custom JS</span>
                        </label>
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={10}
                          value={scripts.footerScripts}
                          onChange={(e) => setScripts({ ...scripts, footerScripts: e.target.value })}
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      className="admin-btn admin-btn--primary"
                      disabled={scriptsSaving}
                    >
                      {scriptsSaving ? 'Saving...' : 'Save & Publish Global Scripts'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* SITE GLOBALS (HEADER, FOOTER, CONTACT) */}
            {activeSection === 'globals' && (
              <form className="admin-card" onSubmit={handleSaveGlobals}>
                <div className="admin-toolbar">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 19 }}>Site Header, Footer &amp; Contact Globals</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#475569' }}>
                      Update business contact details, WhatsApp button, header navigation menus, and
                      footer links across the entire website.
                    </p>
                  </div>
                </div>

                {globalsLoading || !globalsData ? (
                  <p>Loading site globals...</p>
                ) : (
                  <>
                    <div className="admin-subtabs">
                      <button
                        type="button"
                        className={`admin-subtab ${globalsTab === 'contact' ? 'is-active' : ''}`}
                        onClick={() => setGlobalsTab('contact')}
                      >
                        Contact &amp; Footer Info
                      </button>
                      <button
                        type="button"
                        className={`admin-subtab ${globalsTab === 'json' ? 'is-active' : ''}`}
                        onClick={() => setGlobalsTab('json')}
                      >
                        Menus &amp; Columns JSON
                      </button>
                    </div>

                    {globalsTab === 'contact' && (
                      <>
                        <div className="admin-grid-3">
                          <div className="admin-field">
                            <label>Display Phone</label>
                            <input
                              className="admin-input"
                              value={globalsData.topbar.phone}
                              onChange={(e) =>
                                setGlobalsData({
                                  ...globalsData,
                                  topbar: {
                                    ...globalsData.topbar,
                                    phone: e.target.value,
                                    phoneHref: `tel:${e.target.value.replace(/\D+/g, '')}`,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="admin-field">
                            <label>Contact Email</label>
                            <input
                              className="admin-input"
                              value={globalsData.topbar.email}
                              onChange={(e) =>
                                setGlobalsData({
                                  ...globalsData,
                                  topbar: {
                                    ...globalsData.topbar,
                                    email: e.target.value,
                                    emailHref: `mailto:${e.target.value}`,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="admin-field">
                            <label>Office Address</label>
                            <input
                              className="admin-input"
                              value={globalsData.topbar.address}
                              onChange={(e) =>
                                setGlobalsData({
                                  ...globalsData,
                                  topbar: { ...globalsData.topbar, address: e.target.value },
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="admin-grid-2">
                          <div className="admin-field">
                            <label>WhatsApp Floating CTA Link</label>
                            <input
                              className="admin-input"
                              value={globalsData.floatingWhatsapp.href}
                              onChange={(e) =>
                                setGlobalsData({
                                  ...globalsData,
                                  floatingWhatsapp: {
                                    ...globalsData.floatingWhatsapp,
                                    href: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="admin-field">
                            <label>Footer Copyright Text</label>
                            <input
                              className="admin-input"
                              value={globalsData.footer.copyright}
                              onChange={(e) =>
                                setGlobalsData({
                                  ...globalsData,
                                  footer: { ...globalsData.footer, copyright: e.target.value },
                                })
                              }
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {globalsTab === 'json' && (
                      <div className="admin-field">
                        <label>
                          Full Header Navigation &amp; Footer Columns JSON
                          <span className="admin-hint">Edit menus, dropdowns, and footer links</span>
                        </label>
                        <textarea
                          className="admin-textarea admin-textarea--code"
                          rows={12}
                          value={globalsJsonText}
                          onChange={(e) => setGlobalsJsonText(e.target.value)}
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      className="admin-btn admin-btn--primary"
                      disabled={globalsSaving}
                    >
                      {globalsSaving ? 'Saving...' : 'Save Site Globals'}
                    </button>
                  </>
                )}
              </form>
            )}

            {/* MEDIA LIBRARY */}
            {activeSection === 'media' && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <input
                      className="admin-input"
                      style={{ maxWidth: 260 }}
                      placeholder="Search images..."
                      value={mediaSearch}
                      onChange={(e) => {
                        setMediaSearch(e.target.value);
                        setMediaListPage(1);
                      }}
                    />
                    <select
                      className="admin-select"
                      style={{ maxWidth: 200 }}
                      value={mediaFolderFilter}
                      onChange={(e) => {
                        setMediaFolderFilter(e.target.value);
                        setMediaListPage(1);
                      }}
                    >
                      <option value="all">All Folders ({mediaAssets.length})</option>
                      {mediaFolders.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="admin-btn admin-btn--primary" style={{ margin: 0 }}>
                    {uploadingImg ? 'Uploading...' : '+ Upload Image'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleUploadImage(e, () => loadMedia())}
                    />
                  </label>
                </div>

                {mediaLoading ? (
                  <p>Loading media assets...</p>
                ) : (
                  <>
                    <div className="admin-media-grid">
                      {paginatedMedia.map((m) => (
                        <div key={m.url} className="admin-media-card">
                          <div className="admin-media-thumb">
                            <img src={m.url} alt={m.name} loading="lazy" />
                          </div>
                          <div className="admin-media-meta">
                            <div className="admin-media-name" title={m.url}>
                              {m.name}
                            </div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {m.folder} &middot; {Math.round(m.sizeBytes / 1024)} KB
                            </div>
                            <button
                              type="button"
                              className="admin-btn admin-btn--secondary admin-btn--sm"
                              onClick={() => {
                                navigator.clipboard?.writeText(m.url);
                                showToast(`Copied ${m.url}`);
                              }}
                            >
                              Copy URL
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Pagination
                      totalItems={filteredMedia.length}
                      currentPage={mediaListPage}
                      pageSize={mediaPageSize}
                      pageSizeOptions={[8, 12, 24, 48]}
                      onPageChange={setMediaListPage}
                      onPageSizeChange={setMediaPageSize}
                    />
                  </>
                )}
              </div>
            )}

            {/* LEADS & BOOKINGS */}
            {activeSection === 'leads' && (
              <div className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <h2 style={{ margin: 0, fontSize: 19 }}>Quote Requests &amp; Contact Inquiries</h2>
                    <select
                      className="admin-select"
                      style={{ maxWidth: 160 }}
                      value={leadStatusFilter}
                      onChange={(e) => {
                        setLeadStatusFilter(e.target.value);
                        setLeadsListPage(1);
                      }}
                    >
                      <option value="all">All Statuses</option>
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="booked">Booked</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <button type="button" className="admin-btn admin-btn--secondary" onClick={loadLeads}>
                    Refresh
                  </button>
                </div>

                {!leadsMysqlConfigured ? (
                  <p style={{ color: '#475569' }}>
                    MySQL is not configured yet. Set <code>MYSQL_HOST</code>, <code>MYSQL_USER</code>,{' '}
                    <code>MYSQL_PASSWORD</code>, and <code>MYSQL_DATABASE</code> in{' '}
                    <code>.env.local</code> and run <code>npm run db:seed</code> to store and view
                    leads here.
                  </p>
                ) : leadsLoading ? (
                  <p>Loading leads...</p>
                ) : filteredLeads.length === 0 ? (
                  <p style={{ color: '#475569' }}>No quote or contact submissions recorded yet.</p>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Type &amp; Date</th>
                          <th>Customer</th>
                          <th>Move / Inquiry Details</th>
                          <th>Email Delivery</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedLeads.map((lead) => (
                          <tr key={lead.id}>
                            <td data-label="Type & Date">
                              <span className="admin-badge">{lead.form_type}</span>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                                {new Date(lead.created_at).toLocaleString()}
                              </div>
                            </td>
                            <td data-label="Customer">
                              <div style={{ fontWeight: 600 }}>{lead.full_name}</div>
                              <div style={{ fontSize: 12.5 }}>{lead.email}</div>
                              <div style={{ fontSize: 12.5 }}>{lead.phone}</div>
                            </td>
                            <td data-label="Move / Inquiry Details">
                              {lead.service_name || lead.move_type || lead.subject ? (
                                <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                                  {[lead.service_name, lead.move_type, lead.subject]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              ) : null}
                              {lead.pickup_address || lead.dropoff_address ? (
                                <div style={{ fontSize: 12.5, color: '#334155' }}>
                                  {lead.pickup_address || '?'} &rarr; {lead.dropoff_address || '?'}
                                </div>
                              ) : null}
                              {lead.moving_date ? (
                                <div style={{ fontSize: 12, color: '#475569' }}>
                                  Move Date: {lead.moving_date}
                                </div>
                              ) : null}
                              {lead.comments ? (
                                <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>
                                  {lead.comments}
                                </div>
                              ) : null}
                            </td>
                            <td data-label="Email Delivery">
                              <span
                                className={`admin-badge ${
                                  lead.email_sent ? 'admin-badge--ok' : 'admin-badge--warn'
                                }`}
                              >
                                {lead.email_sent ? 'Sent' : lead.email_status || 'Pending'}
                              </span>
                            </td>
                            <td data-label="Status">
                              <select
                                className="admin-select"
                                style={{ width: 130 }}
                                value={lead.status}
                                onChange={(e) =>
                                  handleLeadStatusChange(
                                    lead.id,
                                    e.target.value as 'new' | 'contacted' | 'booked' | 'archived'
                                  )
                                }
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="booked">Booked</option>
                                <option value="archived">Archived</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      totalItems={filteredLeads.length}
                      currentPage={leadsListPage}
                      pageSize={leadsPageSize}
                      onPageChange={setLeadsListPage}
                      onPageSizeChange={setLeadsPageSize}
                    />
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {toast ? <div className={`admin-toast admin-toast--${toast.type}`}>{toast.message}</div> : null}
    </div>
  );
}
