'use client';

import { useCallback, useEffect, useState } from 'react';
import Pagination from '@/components/admin/Pagination';
import type { FaqItemRecord } from '@/lib/faqs-store';

interface PageFaqsPanelProps {
  route: string;
  onNotify: (message: string, type?: 'success' | 'error') => void;
  onChanged?: () => void;
}

function normalizeRouteClient(raw: string): string {
  let r = (raw || '/faqs').trim();
  if (!r.startsWith('/')) r = `/${r}`;
  if (r.length > 1) r = r.replace(/\/+$/, '');
  return r;
}

export default function PageFaqsPanel({ route, onNotify, onChanged }: PageFaqsPanelProps) {
  const normRoute = normalizeRouteClient(route);
  const [items, setItems] = useState<FaqItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [faqPage, setFaqPage] = useState(1);
  const [faqPageSize, setFaqPageSize] = useState(5);
  const [draft, setDraft] = useState<{
    isNew: boolean;
    id?: string;
    question: string;
    answer: string;
    sortOrder: number;
    isActive: boolean;
  } | null>(null);

  const loadRouteFaqs = useCallback(async () => {
    if (!normRoute) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/faqs/?route=${encodeURIComponent(normRoute)}`);
      const data = await res.json();
      if (res.ok) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [normRoute]);

  useEffect(() => {
    setDraft(null);
    void loadRouteFaqs();
  }, [loadRouteFaqs]);

  const handleSaveDraft = async () => {
    if (!draft) return;
    if (!draft.question.trim() || !draft.answer.trim()) {
      onNotify('Question and answer are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/faqs/', {
        method: draft.isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: draft.id,
          route: normRoute,
          question: draft.question,
          answer: draft.answer,
          sortOrder: draft.sortOrder,
          isActive: draft.isActive,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onNotify(draft.isNew ? `FAQ added to ${normRoute}` : `FAQ updated on ${normRoute}`);
        setDraft(null);
        await loadRouteFaqs();
        onChanged?.();
      } else {
        onNotify(data.error || 'Failed to save FAQ.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: FaqItemRecord) => {
    const res = await fetch('/api/admin/faqs/', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (res.ok) {
      onNotify(item.isActive ? 'FAQ hidden on page.' : 'FAQ published on page.');
      await loadRouteFaqs();
      onChanged?.();
    } else {
      onNotify('Failed to update FAQ visibility.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this FAQ from this page?')) return;
    const res = await fetch(`/api/admin/faqs/?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      onNotify('FAQ deleted.');
      await loadRouteFaqs();
      onChanged?.();
    } else {
      onNotify('Failed to delete FAQ.', 'error');
    }
  };

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 12,
        border: '1px solid #e2e8f0',
        background: '#f8fafc',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 12,
        }}
      >
        <div>
          <strong style={{ fontSize: 15, color: '#0f172a' }}>
            Page-Specific FAQs ({items.length})
          </strong>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            Route: <code>{normRoute === '/' ? '/' : `${normRoute}/`}</code> &middot; Renders live FAQ
            accordion &amp; FAQPage schema on this page
          </div>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn--primary admin-btn--sm"
          onClick={() =>
            setDraft({
              isNew: true,
              question: '',
              answer: '',
              sortOrder: items.length + 1,
              isActive: true,
            })
          }
        >
          + Add FAQ for This Page
        </button>
      </div>

      {draft && (
        <div
          style={{
            marginBottom: 14,
            padding: 14,
            borderRadius: 10,
            border: '1px solid #cbd5e1',
            background: '#ffffff',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
            {draft.isNew ? `New FAQ for ${normRoute}` : 'Edit FAQ'}
          </div>
          <div className="admin-grid-2">
            <div className="admin-field">
              <label>Sort Order</label>
              <input
                className="admin-input"
                type="number"
                min={1}
                value={draft.sortOrder}
                onChange={(e) =>
                  setDraft({ ...draft, sortOrder: Number(e.target.value) || 1 })
                }
              />
            </div>
            <div className="admin-field">
              <label>Visibility</label>
              <select
                className="admin-select"
                value={draft.isActive ? 'active' : 'hidden'}
                onChange={(e) => setDraft({ ...draft, isActive: e.target.value === 'active' })}
              >
                <option value="active">Active (Published)</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>
          </div>
          <div className="admin-field">
            <label>Question</label>
            <input
              className="admin-input"
              placeholder="e.g., How much does this moving service cost?"
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
            />
          </div>
          <div className="admin-field">
            <label>Answer</label>
            <textarea
              className="admin-textarea"
              rows={3}
              placeholder="Write a clear, helpful answer..."
              value={draft.answer}
              onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="admin-btn admin-btn--primary admin-btn--sm"
              disabled={saving}
              onClick={handleSaveDraft}
            >
              {saving ? 'Saving...' : draft.isNew ? 'Save FAQ' : 'Update FAQ'}
            </button>
            <button
              type="button"
              className="admin-btn admin-btn--secondary admin-btn--sm"
              onClick={() => setDraft(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>Loading page FAQs...</p>
      ) : items.length === 0 ? (
        <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>
          No FAQs configured for this particular page yet. Click &ldquo;+ Add FAQ for This
          Page&rdquo; above to add one.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {items
            .slice(
              (Math.min(faqPage, Math.max(1, Math.ceil(items.length / faqPageSize))) - 1) * faqPageSize,
              Math.min(faqPage, Math.max(1, Math.ceil(items.length / faqPageSize))) * faqPageSize
            )
            .map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
                padding: 12,
                borderRadius: 10,
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 12, color: '#475569' }}>
                    #{item.sortOrder}
                  </span>
                  <button
                    type="button"
                    className={`admin-badge ${
                      item.isActive ? 'admin-badge--ok' : 'admin-badge--warn'
                    }`}
                    style={{ border: 'none', cursor: 'pointer' }}
                    onClick={() => handleToggleActive(item)}
                  >
                    {item.isActive ? 'Active' : 'Hidden'}
                  </button>
                </div>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#0f172a', marginBottom: 3 }}>
                  {item.question}
                </div>
                <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.5 }}>
                  {item.answer}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="admin-btn admin-btn--primary admin-btn--sm"
                  onClick={() =>
                    setDraft({
                      isNew: false,
                      id: item.id,
                      question: item.question,
                      answer: item.answer,
                      sortOrder: item.sortOrder,
                      isActive: item.isActive,
                    })
                  }
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn--danger admin-btn--sm"
                  onClick={() => handleDelete(item.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          <Pagination
            totalItems={items.length}
            currentPage={faqPage}
            pageSize={faqPageSize}
            onPageChange={setFaqPage}
            onPageSizeChange={setFaqPageSize}
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
      )}
    </div>
  );
}
