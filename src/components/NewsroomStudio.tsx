import { Check, Copy, Download, FileCode2, FileText, Image as ImageIcon, MessageSquareText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  buildCsvDataset,
  buildJsonDataset,
  buildMarkdownDispatch,
  buildXThread,
  type EditorialBriefInput,
} from '../analytics/briefExporter';
import type { SolanaMintInspection } from '../types/ledger';
import {
  downloadDataUrl,
  downloadTextFile,
  renderInfographicPngDataUrl,
} from '../utils/cardExport';

interface NewsroomStudioProps {
  briefInput: EditorialBriefInput;
  inspectionsByMint: Record<string, SolanaMintInspection>;
}

type StudioTab = 'markdown' | 'xthread' | 'opendata' | 'infographic';

export function NewsroomStudio({
  briefInput,
  inspectionsByMint,
}: NewsroomStudioProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('markdown');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dataFormat, setDataFormat] = useState<'csv' | 'json'>('csv');
  const [cardDataUrl, setCardDataUrl] = useState<string | null>(null);

  const markdownText = useMemo(() => buildMarkdownDispatch(briefInput), [briefInput]);
  const xThread = useMemo(() => buildXThread(briefInput), [briefInput]);

  const combinedPools = useMemo(
    () => [...briefInput.trendingTurnover.pools, ...briefInput.newTurnover.pools],
    [briefInput],
  );

  const csvText = useMemo(
    () => buildCsvDataset(combinedPools, inspectionsByMint),
    [combinedPools, inspectionsByMint],
  );

  const jsonText = useMemo(
    () => buildJsonDataset(briefInput, inspectionsByMint),
    [briefInput, inspectionsByMint],
  );

  useEffect(() => {
    if (activeTab === 'infographic') {
      const url = renderInfographicPngDataUrl(briefInput);
      setCardDataUrl(url);
    }
  }, [activeTab, briefInput]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleDownloadCard = () => {
    const url = cardDataUrl ?? renderInfographicPngDataUrl(briefInput);
    if (url) {
      downloadDataUrl('solanaledger-infographic-1200x675.png', url);
    }
  };

  return (
    <section className="editorial-panel" style={{ padding: '22px 24px', marginBottom: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
          marginBottom: 16,
          paddingBottom: 14,
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div>
          <h2
            className="serif"
            style={{ margin: 0, fontSize: 21, fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            Editorial newsroom &amp; media brief studio
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
            Publish-ready research dispatch, 5-post X thread, open CSV/JSON datasets, and 1200×675 PNG infographic
          </p>
        </div>

        <div className="segment-group" role="tablist" aria-label="Newsroom studio outputs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'markdown'}
            className={`segment-btn ${activeTab === 'markdown' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('markdown')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <FileText size={14} strokeWidth={1.6} />
            <span>Markdown Dispatch</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'xthread'}
            className={`segment-btn ${activeTab === 'xthread' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('xthread')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <MessageSquareText size={14} strokeWidth={1.6} />
            <span>5-Post X Thread</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'opendata'}
            className={`segment-btn ${activeTab === 'opendata' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('opendata')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <FileCode2 size={14} strokeWidth={1.6} />
            <span>Open Data (CSV/JSON)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'infographic'}
            className={`segment-btn ${activeTab === 'infographic' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab('infographic')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <ImageIcon size={14} strokeWidth={1.6} />
            <span>1200×675 Infographic PNG</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Markdown Dispatch */}
      {activeTab === 'markdown' ? (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              Full newsroom briefing anchored to live Solana Epoch and CoinGecko DEX cohorts
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-base"
                onClick={() => copyText('md', markdownText)}
              >
                {copiedKey === 'md' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'md' ? 'Copied' : 'Copy Markdown'}</span>
              </button>
              <button
                type="button"
                className="btn-primary btn-base"
                onClick={() =>
                  downloadTextFile('solanaledger-dispatch.md', markdownText, 'text/markdown')
                }
              >
                <Download size={14} />
                <span>Download .md</span>
              </button>
            </div>
          </div>

          <pre
            className="mono"
            style={{
              margin: 0,
              padding: 16,
              borderRadius: 8,
              border: '1px solid var(--border-hairline)',
              backgroundColor: '#F9FAFB',
              color: 'var(--ink-primary)',
              fontSize: 12.5,
              lineHeight: 1.55,
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              maxHeight: 380,
            }}
          >
            {markdownText}
          </pre>
        </div>
      ) : null}

      {/* Tab 2: 5-Post X Thread */}
      {activeTab === 'xthread' ? (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              Every post is strictly capped at 280 characters for immediate X publishing
            </span>
            <button
              type="button"
              className="btn-primary btn-base"
              onClick={() =>
                copyText(
                  'thread-all',
                  xThread.map((p) => p.body).join('\n\n---\n\n'),
                )
              }
            >
              {copiedKey === 'thread-all' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedKey === 'thread-all' ? 'Copied all 5' : 'Copy full thread'}</span>
            </button>
          </div>

          <div className="studio-threads-grid">
            {xThread.map((post) => {
              const copyId = `post-${post.index}`;
              const nearLimit = post.charCount > 265;
              return (
                <article
                  key={post.index}
                  className="editorial-card"
                  style={{
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-primary)' }}>
                        Post {post.index}/{post.total} · {post.headline}
                      </span>
                      <span
                        className={`status-pill mono ${
                          nearLimit ? 'badge-amber' : 'badge-positive'
                        }`}
                        style={{ padding: '2px 7px', fontSize: 11 }}
                      >
                        {post.charCount}/280
                      </span>
                    </div>

                    <p
                      style={{
                        margin: 0,
                        fontSize: 13.5,
                        lineHeight: 1.5,
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {post.body}
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn-base"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={() => copyText(copyId, post.body)}
                    >
                      {copiedKey === copyId ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedKey === copyId ? 'Copied' : 'Copy post'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Tab 3: Open Data (CSV / JSON) */}
      {activeTab === 'opendata' ? (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div className="segment-group">
              <button
                type="button"
                className={`segment-btn ${dataFormat === 'csv' ? 'is-selected' : ''}`}
                onClick={() => setDataFormat('csv')}
              >
                CSV Ledger ({combinedPools.length} rows)
              </button>
              <button
                type="button"
                className={`segment-btn ${dataFormat === 'json' ? 'is-selected' : ''}`}
                onClick={() => setDataFormat('json')}
              >
                JSON Schema v1
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-base"
                onClick={() => copyText('opendata', dataFormat === 'csv' ? csvText : jsonText)}
              >
                {copiedKey === 'opendata' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'opendata' ? 'Copied' : `Copy ${dataFormat.toUpperCase()}`}</span>
              </button>
              <button
                type="button"
                className="btn-primary btn-base"
                onClick={() =>
                  downloadTextFile(
                    `solanaledger-dataset.${dataFormat}`,
                    dataFormat === 'csv' ? csvText : jsonText,
                    dataFormat === 'csv' ? 'text/csv' : 'application/json',
                  )
                }
              >
                <Download size={14} />
                <span>Download .{dataFormat}</span>
              </button>
            </div>
          </div>

          <pre
            className="mono"
            style={{
              margin: 0,
              padding: 16,
              borderRadius: 8,
              border: '1px solid var(--border-hairline)',
              backgroundColor: '#F9FAFB',
              color: 'var(--ink-primary)',
              fontSize: 12,
              lineHeight: 1.5,
              overflowX: 'auto',
              maxHeight: 360,
            }}
          >
            {dataFormat === 'csv' ? csvText : jsonText}
          </pre>
        </div>
      ) : null}

      {/* Tab 4: 1200x675 Infographic PNG */}
      {activeTab === 'infographic' ? (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              Client-rendered 1200×675 Reuters-style editorial card ready for X, Substack, or research notes
            </span>
            <button
              type="button"
              className="btn-primary btn-base"
              onClick={handleDownloadCard}
            >
              <Download size={14} />
              <span>Download 1200×675 PNG</span>
            </button>
          </div>

          {cardDataUrl ? (
            <div
              style={{
                border: '1px solid var(--border-hairline)',
                borderRadius: 8,
                overflow: 'hidden',
                backgroundColor: '#FFFFFF',
              }}
            >
              <img
                src={cardDataUrl}
                alt="SolanaLedger 1200x675 market-structure infographic card"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              Rendering infographic preview…
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
