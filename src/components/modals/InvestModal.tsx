import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ShieldCheck, TrendingUp } from 'lucide-react';
import type {
  EnrichedProduct,
  InvestmentInstrument,
  UserRole,
  Workspace,
} from '../../types/inventory';
import {
  calculateEstimatedShare,
  calculateProjectedReturn,
  formatCurrency,
} from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';
import { ProductImage } from '../ui/ProductImage';

interface InvestModalProps {
  open: boolean;
  workspace: Workspace;
  userRole: UserRole;
  products: EnrichedProduct[];
  initialProductId?: string | null;
  onClose: () => void;
  onSwitchToInvestor: () => Promise<void>;
  onSubmitInvestment: (payload: {
    productId: string;
    amount: number;
    instrument: InvestmentInstrument;
    note?: string;
  }) => Promise<void>;
}

export function InvestModal({
  open,
  workspace,
  userRole,
  products,
  initialProductId,
  onClose,
  onSwitchToInvestor,
  onSubmitInvestment,
}: InvestModalProps) {
  const openProducts = useMemo(
    () => products.filter((p) => p.stage !== 'draft'),
    [products]
  );

  const [selectedId, setSelectedId] = useState<string>(initialProductId || openProducts[0]?.id || '');
  const [amount, setAmount] = useState<string>('10000');
  const [instrument, setInstrument] = useState<InvestmentInstrument>('equity');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const target =
      (initialProductId && openProducts.find((p) => p.id === initialProductId)) ||
      openProducts.find((p) => p.stage !== 'fully_funded') ||
      openProducts[0];
    if (target) {
      setSelectedId(target.id);
      setAmount(String(Math.max(target.minTicket, 10000)));
    }
    setInstrument('equity');
    setNote('');
    setError(null);
  }, [open, initialProductId, openProducts]);

  const product = openProducts.find((p) => p.id === selectedId) ?? openProducts[0];
  const numericAmount = Number(amount) || 0;

  const estimatedShare = product
    ? calculateEstimatedShare(numericAmount, product.fundingTarget, product.equityOfferedPct)
    : 0;
  const projectedReturn = product
    ? calculateProjectedReturn(numericAmount, product.projectedRoiPct)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!product) {
      setError('Select a newly launched product.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < product.minTicket) {
      setError(
        `Minimum investment ticket for ${product.name} is ${formatCurrency(product.minTicket, workspace.currency)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitInvestment({
        productId: product.id,
        amount: numericAmount,
        instrument,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit investment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Invest in Launched Product"
      subtitle="Commit capital directly into newly launched hardware products"
      titleId="invest-modal-title"
      maxWidthClass="max-w-lg"
      darkHeader
    >
      <div className="p-6 space-y-5">
        {userRole !== 'investor' ? (
          <div className="space-y-4">
            <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4 space-y-2">
              <p className="text-sm font-semibold text-[#202925] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#32836B]" />
                You are currently signed in as Product Owner
              </p>
              <p className="text-xs text-[#5F6A64] leading-relaxed">
                Owners launch products and review incoming investor offers. Switch to the{' '}
                <strong className="text-[#202925]">Investor</strong> role to commit capital and
                experience the live investment checkout flow.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onSwitchToInvestor();
                  } finally {
                    setSubmitting(false);
                  }
                }}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors"
              >
                Switch to Investor Role
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="inv-product" className="block text-xs font-medium text-[#202925] mb-1">
                Select Newly Launched Product *
              </label>
              <select
                id="inv-product"
                value={product?.id ?? ''}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  const next = openProducts.find((p) => p.id === e.target.value);
                  if (next && numericAmount < next.minTicket) {
                    setAmount(String(next.minTicket));
                  }
                }}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg text-[#202925]"
              >
                {openProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.fundingPct}% funded · Min {formatCurrency(p.minTicket, workspace.currency)})
                  </option>
                ))}
              </select>
            </div>

            {product && (
              <div className="flex items-center gap-3.5 p-3.5 bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl">
                <ProductImage src={product.imageUrl} alt={product.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#202925] truncate">{product.name}</p>
                  <p className="text-[11px] text-[#5F6A64] truncate">{product.specs}</p>
                  <div className="flex items-center gap-3 mt-1.5 font-mono text-[11px] tabular-nums">
                    <span className="text-[#202925]">
                      Raised {formatCurrency(product.approvedRaised, workspace.currency)} /{' '}
                      {formatCurrency(product.fundingTarget, workspace.currency)}
                    </span>
                    <span className="text-[#32836B] font-medium">{product.fundingPct}%</span>
                  </div>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="inv-amount" className="text-xs font-medium text-[#202925]">
                  Investment Amount ({workspace.currency}) *
                </label>
                {product && (
                  <span className="text-[11px] font-mono text-[#5F6A64]">
                    Min ticket: {formatCurrency(product.minTicket, workspace.currency)}
                  </span>
                )}
              </div>
              <input
                id="inv-amount"
                type="number"
                step={500}
                min={product?.minTicket ?? 500}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg text-[#202925]"
              />
              {product && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[product.minTicket, 10000, 25000, 50000]
                    .filter((val, idx, arr) => val >= product.minTicket && arr.indexOf(val) === idx)
                    .map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(String(preset))}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-mono tabular-nums border transition-colors ${
                          numericAmount === preset
                            ? 'bg-[#172B27] text-white border-[#172B27]'
                            : 'bg-white text-[#202925] border-[#E3E8E2] hover:bg-[#F6F7F3]'
                        }`}
                      >
                        {formatCurrency(preset, workspace.currency)}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202925] mb-1.5">
                Investment Instrument *
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'equity', label: 'Equity Share' },
                    { id: 'revenue_share', label: 'Revenue Share' },
                    { id: 'preorder_batch', label: 'Pre-Order Batch' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setInstrument(item.id)}
                    className={`h-9 px-2 rounded-lg text-xs font-medium border transition-colors ${
                      instrument === item.id
                        ? 'bg-[#172B27] text-white border-[#172B27]'
                        : 'bg-white text-[#202925] border-[#E3E8E2] hover:bg-[#F6F7F3]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {product && numericAmount > 0 && (
              <div className="bg-[#EEF6F2] border border-[#A8C9B5] rounded-xl p-3.5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-[#236350] block">Est. Product Equity</span>
                  <span className="font-mono font-semibold text-sm text-[#172B27] tabular-nums">
                    {estimatedShare}%{' '}
                    <span className="text-[11px] font-normal text-[#236350]">
                      of {product.equityOfferedPct}% pool
                    </span>
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#236350] flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    Projected Annual Return
                  </span>
                  <span className="font-mono font-semibold text-sm text-[#172B27] tabular-nums">
                    {formatCurrency(projectedReturn, workspace.currency)}{' '}
                    <span className="text-[11px] font-normal text-[#236350]">
                      ({product.projectedRoiPct}% est.)
                    </span>
                  </span>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="inv-note" className="block text-xs font-medium text-[#202925] mb-1">
                Commitment Note (Optional)
              </label>
              <textarea
                id="inv-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Backing initial display manufacturing batch and retail rollout..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#E3E8E2] rounded-lg text-[#202925]"
              />
            </div>

            <div className="pt-3 border-t border-[#E3E8E2] flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#5F6A64]">
                Requires Owner approval before allocation closes.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Investment'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </ModalShell>
  );
}
