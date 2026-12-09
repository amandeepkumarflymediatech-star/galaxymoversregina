'use client';

import { useCallback, useEffect, useState } from 'react';
import Pagination from '@/components/admin/Pagination';
import type { AdminPageSummary } from '@/lib/admin-repository';
import type {
  PopularRouteItem,
  PopularRoutesConfig,
} from '@/lib/popular-routes-store';

interface PopularRoutesPanelProps {
  allPages: AdminPageSummary[];
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export default function PopularRoutesPanel({
  allPages,
  onNotify,
}: PopularRoutesPanelProps) {
  const [config, setConfig] = useState<PopularRoutesConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [groupFilter, setGroupFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [routesTab, setRoutesTab] = useState<'list' | 'settings'>('list');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [editingItem, setEditingItem] = useState<{
    isNew: boolean;
    id: string;
    groupId: string;
    fromCity: string;
    toCity: string;
    href: string;
    openInNewTab: boolean;
    sortOrder: number;
    isActive: boolean;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/popular-routes/');
      const data = await res.json();
      if (res.ok && data.config) {
        setConfig(data.config);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const persistConfig = async (nextConfig: PopularRoutesConfig, successMsg: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/popular-routes/', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextConfig),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setConfig(data.config);
        onNotify(successMsg, 'success');
        return true;
      }
      onNotify(data.error || 'Failed to save popular routes.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="admin-card">
        <p style={{ margin: 0, color: '#64748b' }}>Loading Popular Routes configuration...</p>
      </div>
    );
  }

  const filteredRoutes = config.routes.filter((r) => {
    if (groupFilter !== 'all' && r.groupId !== groupFilter) return false;
    const q = search.trim().toLowerCase();
    if (q && !`${r.fromCity} ${r.toCity} ${r.href}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRoutes.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRoutes = filteredRoutes.slice((safePage - 1) * pageSize, safePage * pageSize);

  const groupNameMap = new Map(config.groups.map((g) => [g.id, g.title]));

  const handleSaveItem = async () => {
    if (!editingItem) return;
    if (!editingItem.fromCity.trim() || !editingItem.toCity.trim()) {
      onNotify('From City and Destination City are required.', 'error');
      return;
    }

    const updatedItem: PopularRouteItem = {
      id: editingItem.id,
      groupId: editingItem.groupId,
      fromCity: editingItem.fromCity.trim(),
      toCity: editingItem.toCity.trim(),
      href: editingItem.href.trim(),
      openInNewTab: editingItem.openInNewTab,
      sortOrder: editingItem.sortOrder,
      isActive: editingItem.isActive,
    };

    const exists = config.routes.some((r) => r.id === updatedItem.id);
    const nextRoutes = exists
      ? config.routes.map((r) => (r.id === updatedItem.id ? updatedItem : r))
      : [...config.routes, updatedItem];

    const ok = await persistConfig(
      { ...config, routes: nextRoutes },
      editingItem.isNew ? 'Route added to Popular Routes!' : 'Route updated!'
    );
    if (ok) setEditingItem(null);
  };

  const handleToggleRoute = async (item: PopularRouteItem) => {
    const nextRoutes = config.routes.map((r) =>
      r.id === item.id ? { ...r, isActive: !r.isActive } : r
    );
    await persistConfig(
      { ...config, routes: nextRoutes },
      item.isActive ? 'Route hidden.' : 'Route published.'
    );
  };

  const handleDeleteRoute = async (item: PopularRouteItem) => {
    if (!window.confirm(`Remove route "${item.fromCity} → ${item.toCity}"?`)) return;
    const nextRoutes = config.routes.filter((r) => r.id !== item.id);
    await persistConfig({ ...config, routes: nextRoutes }, 'Route deleted.');
  };

  return (
    <div className="admin-card">
      <div className="admin-toolbar" style={{ marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>
            Popular Routes We Frequently Cover from Regina
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
            Configure clickable corridor redirects rendered on{' '}
            <code>/long-distance-moving-and-packing/</code>.
          </p>
        </div>
        <a
          href="/long-distance-moving-and-packing/"
          target="_blank"
          rel="noopener noreferrer"
          className="admin-btn admin-btn--secondary admin-btn--sm"
        >
          Preview Page &#8599;
        </a>
      </div>

      <div className="admin-subtabs">
        <button
          type="button"
          className={`admin-subtab ${routesTab === 'list' ? 'is-active' : ''}`}
          onClick={() => setRoutesTab('list')}
        >
          Route Redirects ({config.routes.length})
        </button>
        <button
          type="button"
          className={`admin-subtab ${routesTab === 'settings' ? 'is-active' : ''}`}
          onClick={() => setRoutesTab('settings')}
        >
          Headings &amp; CTA Strip
        </button>
      </div>

      {routesTab === 'settings' && (
        <div>
          <div className="admin-grid-2">
            <div className="admin-field">
              <label>Badge Tag</label>
              <input
                className="admin-input"
                value={config.headingTag}
                onChange={(e) => setConfig({ ...config, headingTag: e.target.value })}
              />
            </div>
            <div className="admin-field">
              <label>Section Heading</label>
              <input
                className="admin-input"
                value={config.headingTitle}
                onChange={(e) => setConfig({ ...config, headingTitle: e.target.value })}
              />
            </div>
          </div>

          <div className="admin-field">
            <label>Section Subtitle</label>
            <textarea
              className="admin-textarea"
              rows={2}
              value={config.headingSubtitle}
              onChange={(e) => setConfig({ ...config, headingSubtitle: e.target.value })}
            />
          </div>

          <div className="admin-grid-2">
            <div className="admin-field">
              <label>CTA Strip Title</label>
              <input
                className="admin-input"
                value={config.ctaTitle}
                onChange={(e) => setConfig({ ...config, ctaTitle: e.target.value })}
              />
            </div>
            <div className="admin-field">
              <label>CTA Strip Subtitle</label>
              <input
                className="admin-input"
                value={config.ctaSubtitle}
                onChange={(e) => setConfig({ ...config, ctaSubtitle: e.target.value })}
              />
            </div>
          </div>

          <div className="admin-grid-2">
            <div className="admin-field">
              <label>Primary CTA Button Text &amp; URL</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="admin-input"
                  style={{ flex: 1, minWidth: 160 }}
                  value={config.ctaPrimaryText}
                  onChange={(e) => setConfig({ ...config, ctaPrimaryText: e.target.value })}
                />
                <input
                  className="admin-input"
                  style={{ flex: 1, minWidth: 160 }}
                  value={config.ctaPrimaryHref}
                  onChange={(e) => setConfig({ ...config, ctaPrimaryHref: e.target.value })}
                />
              </div>
            </div>
            <div className="admin-field">
              <label>Phone CTA Text &amp; Link</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="admin-input"
                  style={{ flex: 1, minWidth: 160 }}
                  value={config.ctaPhoneText}
                  onChange={(e) => setConfig({ ...config, ctaPhoneText: e.target.value })}
                />
                <input
                  className="admin-input"
                  style={{ flex: 1, minWidth: 160 }}
                  value={config.ctaPhoneHref}
                  onChange={(e) => setConfig({ ...config, ctaPhoneHref: e.target.value })}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            className="admin-btn admin-btn--primary"
            disabled={saving}
            onClick={() => persistConfig(config, 'Section texts & CTA settings saved!')}
          >
            {saving ? 'Saving...' : 'Save Section Settings'}
          </button>
        </div>
      )}

      {routesTab === 'list' && (
        <div>
        {editingItem ? (
          <div>
            <div className="admin-toolbar">
              <h3 style={{ margin: 0, fontSize: 17 }}>
                {editingItem.isNew ? 'Add Popular Route' : `Edit Route: ${editingItem.fromCity} → ${editingItem.toCity}`}
              </h3>
              <button
                type="button"
                className="admin-btn admin-btn--secondary admin-btn--sm"
                onClick={() => setEditingItem(null)}
              >
                &larr; Back to Routes
              </button>
            </div>

            <div className="admin-grid-3">
              <div className="admin-field">
                <label>Route Group</label>
                <select
                  className="admin-select"
                  value={editingItem.groupId}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, groupId: e.target.value })
                  }
                >
                  {config.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-field">
                <label>From City *</label>
                <input
                  className="admin-input"
                  value={editingItem.fromCity}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, fromCity: e.target.value })
                  }
                />
              </div>
              <div className="admin-field">
                <label>Destination City / Province *</label>
                <input
                  className="admin-input"
                  placeholder="e.g., Calgary, AB"
                  value={editingItem.toCity}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, toCity: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="admin-field">
              <label>
                Redirect / Target URL
                <span className="admin-hint">
                  Enter any internal route, external URL, or leave blank for non-clickable badge
                </span>
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="admin-input"
                  style={{ flex: 1, minWidth: 240 }}
                  placeholder="/movers-in-yorkton/ or /get-a-quote/?from=Regina&to=Calgary"
                  value={editingItem.href}
                  onChange={(e) => setEditingItem({ ...editingItem, href: e.target.value })}
                />
                <select
                  className="admin-select"
                  style={{ maxWidth: 260 }}
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    if (e.target.value === '__quote__') {
                      const params = new URLSearchParams({
                        from: editingItem.fromCity || 'Regina, SK',
                        to: editingItem.toCity || '',
                        moveType: 'Long Distance Moving',
                      });
                      setEditingItem({
                        ...editingItem,
                        href: `/get-a-quote/?${params.toString()}`,
                      });
                    } else {
                      setEditingItem({ ...editingItem, href: e.target.value });
                    }
                  }}
                >
                  <option value="">Quick-pick redirect target...</option>
                  <option value="__quote__">
                    Prefilled Quote (/get-a-quote/?from=...&amp;to=...)
                  </option>
                  {allPages
                    .filter(
                      (p) =>
                        p.pageType === 'location' ||
                        p.pageType === 'service' ||
                        p.pageType === 'blog-post'
                    )
                    .map((p) => (
                      <option key={p.route} value={p.route === '/' ? '/' : `${p.route}/`}>
                        {p.route}/ ({p.pageType})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="admin-grid-3">
              <div className="admin-field">
                <label>Sort Order</label>
                <input
                  type="number"
                  className="admin-input"
                  value={editingItem.sortOrder}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      sortOrder: Number(e.target.value) || 1,
                    })
                  }
                />
              </div>
              <div className="admin-field">
                <label>Status</label>
                <select
                  className="admin-select"
                  value={editingItem.isActive ? 'active' : 'hidden'}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      isActive: e.target.value === 'active',
                    })
                  }
                >
                  <option value="active">Active (Visible)</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
              <div className="admin-field">
                <label>Open Redirect Link</label>
                <select
                  className="admin-select"
                  value={editingItem.openInNewTab ? 'blank' : 'same'}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      openInNewTab: e.target.value === 'blank',
                    })
                  }
                >
                  <option value="same">Same Tab</option>
                  <option value="blank">New Tab (_blank)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                disabled={saving}
                onClick={handleSaveItem}
              >
                {saving ? 'Saving...' : 'Save Route'}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="admin-toolbar">
              <div className="admin-filters">
                <input
                  className="admin-input"
                  style={{ maxWidth: 240 }}
                  placeholder="Search city or redirect URL..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
                <select
                  className="admin-select"
                  style={{ maxWidth: 260 }}
                  value={groupFilter}
                  onChange={(e) => {
                    setGroupFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">All Groups ({config.routes.length})</option>
                  {config.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({config.routes.filter((r) => r.groupId === g.id).length})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                onClick={() =>
                  setEditingItem({
                    isNew: true,
                    id: `r-${Date.now()}`,
                    groupId:
                      groupFilter !== 'all'
                        ? groupFilter
                        : config.groups[0]?.id || 'sk-regional',
                    fromCity: 'Regina',
                    toCity: '',
                    href: '/get-a-quote/',
                    openInNewTab: false,
                    sortOrder: config.routes.length + 1,
                    isActive: true,
                  })
                }
              >
                + Add Route Chip
              </button>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order &amp; Corridor</th>
                    <th>Group</th>
                    <th>Redirect URL</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRoutes.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Order & Corridor">
                        <div style={{ fontWeight: 700 }}>
                          #{r.sortOrder} &middot; {r.fromCity} &rarr; {r.toCity}
                        </div>
                      </td>
                      <td data-label="Group">
                        <span className="admin-badge">
                          {groupNameMap.get(r.groupId) || r.groupId}
                        </span>
                      </td>
                      <td data-label="Redirect URL" style={{ maxWidth: 260 }}>
                        <code
                          style={{
                            fontSize: 12,
                            color: '#1e40af',
                            wordBreak: 'break-all',
                          }}
                        >
                          {r.href || '(none)'}
                        </code>
                      </td>
                      <td data-label="Status">
                        <button
                          type="button"
                          className={`admin-badge ${
                            r.isActive ? 'admin-badge--ok' : 'admin-badge--warn'
                          }`}
                          style={{ border: 0, cursor: 'pointer' }}
                          onClick={() => handleToggleRoute(r)}
                        >
                          {r.isActive ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td data-label="Actions">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn--primary admin-btn--sm"
                            onClick={() =>
                              setEditingItem({
                                isNew: false,
                                ...r,
                              })
                            }
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            onClick={() => handleDeleteRoute(r)}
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
                totalItems={filteredRoutes.length}
                currentPage={safePage}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                pageSizeOptions={[6, 10, 20, 50]}
              />
            </div>
          </>
        )}
        </div>
      )}
    </div>
  );
}
