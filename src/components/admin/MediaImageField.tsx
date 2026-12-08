'use client';

import { useState } from 'react';
import type { MediaAssetItem } from '@/lib/admin-repository';

interface MediaImageFieldProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  uploadFolder?: 'blog' | 'seo' | 'general';
  placeholder?: string;
  mediaAssets: MediaAssetItem[];
  onEnsureMedia?: () => void;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

export default function MediaImageField({
  label,
  hint,
  value,
  onChange,
  uploadFolder = 'seo',
  placeholder = '/assets/images/social-share.png',
  mediaAssets,
  onEnsureMedia,
  onNotify,
}: MediaImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pickerPage, setPickerPage] = useState(1);
  const PICKER_PAGE_SIZE = 8;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', uploadFolder);
      const res = await fetch('/api/admin/upload/', {
        method: 'POST',
        body: fd,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.ok && data.url) {
        onChange(data.url);
        onNotify?.('Image uploaded!', 'success');
        onEnsureMedia?.();
      } else {
        onNotify?.(data.error || 'Image upload failed.', 'error');
      }
    } catch {
      onNotify?.('Image upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="admin-field">
      <label>
        {label}
        {hint ? <span className="admin-hint">{hint}</span> : null}
      </label>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          className="admin-input"
          style={{ flex: 1, minWidth: 210 }}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <label className="admin-btn admin-btn--secondary" style={{ margin: 0, cursor: 'pointer' }}>
          {uploading ? 'Uploading...' : 'Upload Local Image'}
          <input
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </label>
        <button
          type="button"
          className="admin-btn admin-btn--secondary"
          onClick={() => {
            onEnsureMedia?.();
            setPickerOpen((prev) => !prev);
          }}
        >
          Choose from Media
        </button>
      </div>

      {value ? (
        <div
          style={{
            marginTop: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: 10,
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt={`${label} preview`}
            style={{
              width: 96,
              height: 54,
              objectFit: 'cover',
              borderRadius: 8,
              background: '#e2e8f0',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
              Active Image Preview
            </div>
            <div
              style={{
                fontSize: 12,
                color: '#64748b',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {value}
            </div>
          </div>
          <button
            type="button"
            className="admin-btn admin-btn--secondary admin-btn--sm"
            onClick={() => onChange('')}
          >
            Clear
          </button>
        </div>
      ) : null}

      {pickerOpen && (
        <div
          style={{
            marginTop: 12,
            padding: 14,
            borderRadius: 12,
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.1)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
              flexWrap: 'wrap',
            }}
          >
            <strong style={{ fontSize: 14 }}>Pick Image from Media Library</strong>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="admin-input"
                style={{ width: 200, padding: '6px 10px', fontSize: 13 }}
                placeholder="Filter images..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPickerPage(1);
                }}
              />
              <button
                type="button"
                className="admin-btn admin-btn--secondary admin-btn--sm"
                onClick={() => setPickerOpen(false)}
              >
                Close
              </button>
            </div>
          </div>

          {mediaAssets.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>Loading media assets...</p>
          ) : (
            (() => {
              const matched = mediaAssets.filter((m) =>
                !search.trim()
                  ? true
                  : m.url.toLowerCase().includes(search.trim().toLowerCase())
              );
              const totalPages = Math.max(1, Math.ceil(matched.length / PICKER_PAGE_SIZE));
              const safePage = Math.min(pickerPage, totalPages);
              const sliced = matched.slice(
                (safePage - 1) * PICKER_PAGE_SIZE,
                safePage * PICKER_PAGE_SIZE
              );

              return (
                <>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                      gap: 10,
                      padding: 2,
                    }}
                  >
                    {sliced.map((m) => (
                      <button
                        key={m.url}
                        type="button"
                        onClick={() => {
                          onChange(m.url);
                          setPickerOpen(false);
                        }}
                        style={{
                          border: value === m.url ? '2px solid #2563eb' : '1px solid #e2e8f0',
                          borderRadius: 8,
                          padding: 4,
                          background: '#f8fafc',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                        title={m.url}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.url}
                          alt={m.name}
                          style={{
                            width: '100%',
                            height: 60,
                            objectFit: 'cover',
                            borderRadius: 6,
                            display: 'block',
                          }}
                        />
                        <div
                          style={{
                            fontSize: 11,
                            color: '#334155',
                            marginTop: 4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {m.name}
                        </div>
                      </button>
                    ))}
                  </div>
                  {totalPages > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginTop: 10,
                        paddingTop: 8,
                        borderTop: '1px solid #e2e8f0',
                        fontSize: 12,
                        color: '#64748b',
                      }}
                    >
                      <span>
                        Page {safePage} / {totalPages} ({matched.length} items)
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="admin-page-btn"
                          disabled={safePage <= 1}
                          onClick={() => setPickerPage((p) => Math.max(1, p - 1))}
                        >
                          &lsaquo; Prev
                        </button>
                        <button
                          type="button"
                          className="admin-page-btn"
                          disabled={safePage >= totalPages}
                          onClick={() => setPickerPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next &rsaquo;
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
