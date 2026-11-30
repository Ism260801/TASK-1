import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  Leaf,
  Lock,
  Send,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react';
import type {
  DiscountRecommendation,
  DiscountStatus,
  EnrichedBatch,
  Product,
  Store,
  UserRole,
} from '../../types/inventory';
import {
  canApproveDiscount,
  canEditSettings,
  canPublishDiscount,
  formatCurrency,
} from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';
import { ProductImage } from '../ui/ProductImage';
import { DiscountStatusLabel, UrgencyIndicator } from '../ui/UrgencyIndicator';

type DiscountTab = 'eligible' | DiscountStatus;

interface SmartDiscountsViewProps {
  store: Store;
  userRole: UserRole;
  products: Product[];
  enrichedBatches: EnrichedBatch[];
  recommendations: DiscountRecommendation[];
  onGenerateDiscount: (batchId: string) => Promise<void>;
  onEditDiscount: (id: string, discountPct: number, offerChannel?: string) => Promise<void>;
  onApproveDiscount: (id: string, offerChannel?: string) => Promise<void>;
  onRejectDiscount: (id: string, reason: string) => Promise<void>;
  onPublishDiscount: (id: string, offerChannel?: string) => Promise<void>;
}

const TABS: { id: DiscountTab; label: string }[] = [
  { id: 'recommended', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'published', label: 'Published' },
  { id: 'eligible', label: 'Recommended Batches' },
  { id: 'rejected', label: 'Rejected' },
];

export function SmartDiscountsView({
  store,
  userRole,
  products,
  enrichedBatches,
  recommendations,
  onGenerateDiscount,
  onEditDiscount,
  onApproveDiscount,
  onRejectDiscount,
  onPublishDiscount,
}: SmartDiscountsViewProps) {
  const [activeTab, setActiveTab] = useState<DiscountTab>('recommended');
  const [editingRec, setEditingRec] = useState<DiscountRecommendation | null>(null);
  const [editPct, setEditPct] = useState('20');
  const [editChannel, setEditChannel] = useState('In-Store Shelf Tag & POS');
  const [rejectingRec, setRejectingRec] = useState<DiscountRecommendation | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewRec, setPreviewRec] = useState<DiscountRecommendation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isOwner = canApproveDiscount(userRole);
  const canEdit = canEditSettings(userRole);
  const canPublish = canPublishDiscount(userRole);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const batchMap = useMemo(() => new Map(enrichedBatches.map((b) => [b.id, b])), [enrichedBatches]);

  const eligibleBatches = useMemo(
    () =>
      enrichedBatches.filter(
        (b) =>
          b.status === 'active' &&
          b.quantity > 0 &&
          (b.urgency === 'critical' || b.urgency === 'high' || b.urgency === 'moderate') &&
          !b.activeRecommendation
      ),
    [enrichedBatches]
  );

  const counts = useMemo(() => {
    const c: Record<DiscountTab, number> = {
      eligible: eligibleBatches.length,
      recommended: 0,
      approved: 0,
      published: 0,
      rejected: 0,
    };
    for (const r of recommendations) c[r.status] += 1;
    return c;
  }, [recommendations, eligibleBatches.length]);

  const filteredRecs = useMemo(
    () =>
      activeTab === 'eligible'
        ? []
        : recommendations.filter((r) => r.status === activeTab),
    [recommendations, activeTab]
  );

  const openEditor = (rec: DiscountRecommendation) => {
    setEditingRec(rec);
    setEditPct(String(rec.recommendedDiscountPct));
    setEditChannel(rec.offerChannel || 'In-Store Shelf Tag & POS');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Smart Discount Engine
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Rule-based markdown recommendations with margin protection. Store Owner approval is required before any offer is published.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 text-xs text-[#202925] bg-white border border-[#E3E8E2] rounded-lg px-3 py-2 self-start sm:self-auto">
          {isOwner ? (
            <>
              <ShieldCheck className="w-4 h-4 text-[#32836B]" />
              <span>Owner Approval Authority Active</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-[#925808]" />
              <span>Approval locked for {userRole} role</span>
            </>
          )}
        </div>
      </div>

      {/* Clear 5-state workflow navigation */}
      <div
        role="tablist"
        aria-label="Discount workflow stages"
        className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E3E8E2] rounded-lg w-fit"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-[#172B27] text-white' : 'text-[#5F6A64] hover:text-[#202925]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-[#A8C9B5]' : 'text-[#78827C]'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'eligible' ? (
        <section className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3E8E2]">
            <h2 className="text-sm font-semibold text-[#202925]">
              Recommended Candidate Batches
            </h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Generate a rule-based markdown proposal to stage it in Pending Approval. Nothing goes live until approved and published.
            </p>
          </div>
          {eligibleBatches.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-[#5F6A64]">
              All eligible approaching-expiry batches already have active proposals.
            </div>
          ) : (
            <div className="divide-y divide-[#E3E8E2]">
              {eligibleBatches.map((b) => (
                <div
                  key={b.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-[#F6F7F3]/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductImage src={b.product.imageUrl} alt={b.product.name} size="sm" />
                    <div className="min-w-0">
                      <p className="font-medium text-[#202925] truncate">{b.product.name}</p>
                      <p className="text-[#5F6A64] font-mono text-[11px]">
                        {b.batchNumber} · {b.quantity} {b.product.unit} · Retail value{' '}
                        {formatCurrency(b.stockValue, store.currency)} · Expires {b.expiryDate}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <UrgencyIndicator urgency={b.urgency} daysRemaining={b.daysRemaining} />
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={async () => {
                        setBusyId(b.id);
                        try {
                          await onGenerateDiscount(b.id);
                          setActiveTab('recommended');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="h-8 px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      Create Proposal
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : filteredRecs.length === 0 ? (
        <div className="bg-white border border-[#E3E8E2] rounded-xl px-6 py-12 text-center">
          <Tag className="w-8 h-8 text-[#78827C] mx-auto mb-2.5 stroke-[1.5]" />
          <p className="text-sm font-medium text-[#202925]">
            No offers in this stage right now
          </p>
          <p className="text-xs text-[#5F6A64] mt-1">
            {activeTab === 'recommended'
              ? 'Switch to Recommended Batches to generate a new markdown proposal.'
              : activeTab === 'approved'
                ? 'Approve a pending proposal as the Store Owner to stage it for publishing.'
                : 'Completed offers in this stage will appear here with audit timestamps.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecs.map((rec) => {
            const product = productMap.get(rec.productId);
            const batch = batchMap.get(rec.batchId);
            if (!product) return null;

            const currentQty = batch ? batch.quantity : rec.availableQuantityAtCreation;
            const daysLeft = batch ? batch.daysRemaining : rec.daysRemainingAtCreation;
            const potentialRecovery = Number((rec.proposedPrice * currentQty).toFixed(2));
            const potentialWasteReductionValue = Number((rec.originalPrice * currentQty).toFixed(2));
            const marginPct =
              rec.proposedPrice > 0
                ? (((rec.proposedPrice - product.purchasePrice) / rec.proposedPrice) * 100).toFixed(1)
                : '0.0';
            const isBusy = busyId === rec.id;

            return (
              <article
                key={rec.id}
                className="bg-white border border-[#E3E8E2] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:border-[#32836B]/35 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <ProductImage src={product.imageUrl} alt={product.name} size="md" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h2 className="text-sm font-semibold text-[#202925]">{product.name}</h2>
                      <span className="font-mono text-xs text-[#5F6A64]">
                        {product.sku} · {batch?.batchNumber ?? 'Batch'}
                      </span>
                      <DiscountStatusLabel status={rec.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                      <span className="text-[#5F6A64]">
                        Current:{' '}
                        <span className="font-mono tabular-nums line-through text-[#78827C]">
                          {formatCurrency(rec.originalPrice, store.currency)}
                        </span>
                      </span>
                      <span className="text-[#202925] font-medium">
                        Suggested:{' '}
                        <span className="font-mono tabular-nums font-semibold text-[#32836B]">
                          {formatCurrency(rec.proposedPrice, store.currency)}
                        </span>{' '}
                        <span className="font-mono text-[#1F5C4A]">
                          (-{rec.recommendedDiscountPct}%)
                        </span>
                      </span>
                      <span className="text-[#5F6A64]">
                        Expiry:{' '}
                        <span className="font-mono tabular-nums text-[#202925]">
                          {batch?.expiryDate ?? '—'}
                        </span>
                      </span>
                      <span className="text-[#5F6A64]">
                        Margin:{' '}
                        <span className="font-mono tabular-nums text-[#202925]">{marginPct}%</span>
                      </span>
                      {batch && (
                        <UrgencyIndicator urgency={batch.urgency} daysRemaining={daysLeft} />
                      )}
                    </div>

                    {/* Potential waste reduction & recovery clarity */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#1F5C4A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                        Potential waste reduction: <strong>{currentQty} {product.unit}</strong> (est.{' '}
                        <span className="font-mono tabular-nums">
                          {formatCurrency(potentialWasteReductionValue, store.currency)}
                        </span>{' '}
                        retail protected)
                      </span>
                      <span className="text-[#5F6A64]">
                        Est. cash recovery:{' '}
                        <span className="font-mono tabular-nums font-medium text-[#202925]">
                          {formatCurrency(potentialRecovery, store.currency)}
                        </span>
                      </span>
                    </div>

                    <p className="text-xs text-[#5F6A64] leading-relaxed bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg px-3.5 py-2.5">
                      <span className="font-medium text-[#202925]">Rule Rationale: </span>
                      {rec.explanation}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#78827C]">
                      {rec.status === 'recommended' && (
                        <span>Not published — requires explicit Store Owner approval.</span>
                      )}
                      {rec.approvedBy && (
                        <span>
                          Approved by <strong className="text-[#202925] font-medium">{rec.approvedBy}</strong>
                        </span>
                      )}
                      {rec.publishedBy && (
                        <span>
                          Published by <strong className="text-[#1F5C4A] font-medium">{rec.publishedBy}</strong> ({rec.offerChannel})
                        </span>
                      )}
                      {rec.rejectedBy && (
                        <span>
                          Rejected by <strong className="text-[#202925] font-medium">{rec.rejectedBy}</strong>: {rec.rejectionReason}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 lg:flex-col lg:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewRec(rec)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925] hover:bg-[#F6F7F3] transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5F6A64]" />
                      Preview Offer
                    </button>

                    {(rec.status === 'recommended' || rec.status === 'approved') && canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditor(rec)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925] hover:bg-[#F6F7F3] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#5F6A64]" />
                        Edit %
                      </button>
                    )}
                  </div>

                  {rec.status === 'recommended' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isOwner || isBusy}
                        onClick={() => {
                          setRejectingRec(rec);
                          setRejectReason('');
                        }}
                        title={!isOwner ? 'Requires Store Owner role' : 'Reject recommendation'}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#A62F2B] hover:bg-[#FDF2F2] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={!isOwner || isBusy}
                        onClick={async () => {
                          setBusyId(rec.id);
                          try {
                            await onApproveDiscount(rec.id, rec.offerChannel);
                            setActiveTab('approved');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        title={!isOwner ? 'Only Store Owners can approve discounts' : 'Approve discount'}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve Discount
                      </button>
                    </div>
                  )}

                  {rec.status === 'approved' && (
                    <button
                      type="button"
                      disabled={!canPublish || isBusy}
                      onClick={async () => {
                        setBusyId(rec.id);
                        try {
                          await onPublishDiscount(rec.id, rec.offerChannel);
                          setActiveTab('published');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      title={!canPublish ? 'Only Store Owners can publish offers' : 'Publish approved offer'}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#172B27] hover:bg-[#213C37] active:scale-[0.98] text-white text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-all"
                    >
                      <Send className="w-3.5 h-3.5 text-[#A8C9B5]" />
                      Publish Approved Offer
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Discount Modal */}
      <ModalShell
        open={Boolean(editingRec)}
        onClose={() => setEditingRec(null)}
        title="Adjust Proposed Discount"
        titleId="edit-discount-title"
      >
        {editingRec && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onEditDiscount(editingRec.id, Number(editPct), editChannel);
              setEditingRec(null);
            }}
            className="p-6 space-y-4"
          >
            <div>
              <label htmlFor="edit-pct" className="block text-xs font-medium text-[#202925] mb-1">
                Discount Percentage (5% – 75%)
              </label>
              <input
                id="edit-pct"
                type="number"
                min={5}
                max={75}
                value={editPct}
                onChange={(e) => setEditPct(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
              <p className="text-xs text-[#5F6A64] mt-1.5 font-mono tabular-nums">
                New Offer Price:{' '}
                <strong className="text-[#32836B]">
                  {formatCurrency(
                    Number((editingRec.originalPrice * (1 - Number(editPct || 0) / 100)).toFixed(2)),
                    store.currency
                  )}
                </strong>{' '}
                (from {formatCurrency(editingRec.originalPrice, store.currency)})
              </p>
            </div>

            <div>
              <label htmlFor="edit-chan" className="block text-xs font-medium text-[#202925] mb-1">
                Publishing Channel
              </label>
              <select
                id="edit-chan"
                value={editChannel}
                onChange={(e) => setEditChannel(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              >
                <option value="In-Store Shelf Tag & POS">In-Store Shelf Tag & POS</option>
                <option value="In-Store Shelf Tag, POS & Local App">
                  In-Store Shelf Tag, POS & Local App
                </option>
                <option value="Deli Counter Feature & POS">Deli Counter Feature & POS</option>
                <option value="Evening Bakery Clearance POS">Evening Bakery Clearance POS</option>
              </select>
            </div>

            <div className="pt-3 border-t border-[#E3E8E2] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRec(null)}
                className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium"
              >
                Save Revision
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Reject Discount Modal */}
      <ModalShell
        open={Boolean(rejectingRec)}
        onClose={() => setRejectingRec(null)}
        title="Reject Discount Recommendation"
        titleId="reject-discount-title"
      >
        {rejectingRec && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (rejectReason.trim().length < 2) return;
              await onRejectDiscount(rejectingRec.id, rejectReason.trim());
              setRejectingRec(null);
              setActiveTab('rejected');
            }}
            className="p-6 space-y-4"
          >
            <div>
              <label htmlFor="rej-reason" className="block text-xs font-medium text-[#202925] mb-1">
                Reason for declining *
              </label>
              <textarea
                id="rej-reason"
                required
                minLength={2}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Weekend foot traffic is high enough to clear batch at standard retail price."
                className="w-full p-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingRec(null)}
                className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#D65B57] hover:bg-[#BC4844] text-white text-xs font-medium"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Shelf-Tag Offer Preview Modal */}
      <ModalShell
        open={Boolean(previewRec)}
        onClose={() => setPreviewRec(null)}
        title={store.name}
        subtitle="Shelf Tag & POS Offer Preview"
        titleId="preview-offer-title"
        darkHeader
      >
        {previewRec && (
          <div className="p-6 space-y-4">
            {(() => {
              const prod = productMap.get(previewRec.productId);
              const batch = batchMap.get(previewRec.batchId);
              if (!prod) return null;
              return (
                <>
                  <div className="flex items-center gap-4">
                    <ProductImage src={prod.imageUrl} alt={prod.name} size="md" />
                    <div>
                      <p className="text-base font-semibold text-[#202925]">{prod.name}</p>
                      <p className="text-xs text-[#5F6A64] mt-0.5">
                        Freshness Markdown · Best by {batch?.expiryDate ?? 'soon'}
                      </p>
                    </div>
                  </div>
                  <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4 flex items-baseline justify-between">
                    <div>
                      <p className="text-xs text-[#5F6A64]">Markdown Offer</p>
                      <p className="text-3xl font-semibold font-mono tabular-nums text-[#32836B] mt-1">
                        {formatCurrency(previewRec.proposedPrice, store.currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-mono line-through text-[#78827C]">
                        {formatCurrency(previewRec.originalPrice, store.currency)}
                      </p>
                      <p className="text-sm font-semibold text-[#172B27] mt-1">
                        Save {previewRec.recommendedDiscountPct}%
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#5F6A64]">
                    Channel:{' '}
                    <strong className="text-[#202925]">
                      {previewRec.offerChannel || 'In-Store Shelf Tag & POS'}
                    </strong>
                  </p>
                </>
              );
            })()}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPreviewRec(null)}
                className="h-9 px-4 rounded-lg bg-[#172B27] text-white text-xs font-medium"
              >
                Close Preview
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
