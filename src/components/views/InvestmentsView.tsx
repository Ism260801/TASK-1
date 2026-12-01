import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  HandCoins,
  Lock,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type {
  EnrichedProduct,
  InvestmentOffer,
  UserRole,
  Workspace,
} from '../../types/inventory';
import { canApproveInvestments, formatCurrency } from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';
import { ProductImage } from '../ui/ProductImage';
import { FundingStageBadge, InvestmentStatusBadge, formatInstrument } from '../ui/UrgencyIndicator';

interface InvestmentsViewProps {
  workspace: Workspace;
  userRole: UserRole;
  enrichedProducts: EnrichedProduct[];
  investments: InvestmentOffer[];
  onApproveInvestment: (id: string) => Promise<void>;
  onDeclineInvestment: (id: string, reason: string) => Promise<void>;
  onOpenInvest: (productId: string) => void;
}

type TabKey = 'pending' | 'approved' | 'opportunities' | 'declined';

export function InvestmentsView({
  workspace,
  userRole,
  enrichedProducts,
  investments,
  onApproveInvestment,
  onDeclineInvestment,
  onOpenInvest,
}: InvestmentsViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>(
    userRole === 'investor' ? 'opportunities' : 'pending'
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [declineTarget, setDeclineTarget] = useState<InvestmentOffer | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const isOwner = canApproveInvestments(userRole);
  const productMap = useMemo(
    () => new Map(enrichedProducts.map((p) => [p.id, p])),
    [enrichedProducts]
  );

  const pendingOffers = useMemo(
    () => investments.filter((i) => i.status === 'pending'),
    [investments]
  );
  const approvedOffers = useMemo(
    () => investments.filter((i) => i.status === 'approved'),
    [investments]
  );
  const declinedOffers = useMemo(
    () => investments.filter((i) => i.status === 'declined'),
    [investments]
  );
  const openOpportunities = useMemo(
    () => enrichedProducts.filter((p) => p.stage !== 'fully_funded' && p.stage !== 'draft'),
    [enrichedProducts]
  );

  const tabs: { id: TabKey; label: string; count: number }[] = [
    { id: 'pending', label: 'Pending Approval', count: pendingOffers.length },
    { id: 'approved', label: 'Approved & Funded', count: approvedOffers.length },
    { id: 'opportunities', label: 'Open Opportunities', count: openOpportunities.length },
    { id: 'declined', label: 'Declined', count: declinedOffers.length },
  ];

  const renderOfferCard = (inv: InvestmentOffer) => {
    const product = productMap.get(inv.productId);
    if (!product) return null;

    return (
      <div
        key={inv.id}
        className="bg-white border border-[#E3E8E2] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="flex items-start gap-4 min-w-0 flex-1">
          <ProductImage src={product.imageUrl} alt={product.name} size="md" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-[#202925]">{product.name}</h3>
              <span className="font-mono text-[11px] text-[#5F6A64]">{product.sku}</span>
              <InvestmentStatusBadge status={inv.status} />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <span>
                <span className="text-[#5F6A64]">Investor: </span>
                <strong className="font-medium text-[#202925]">{inv.investorName}</strong>{' '}
                <span className="text-[#78827C]">({inv.investorOrg})</span>
              </span>
              <span>
                <span className="text-[#5F6A64]">Commitment: </span>
                <strong className="font-mono text-[#32836B] font-semibold">
                  {formatCurrency(inv.amount, workspace.currency)}
                </strong>
              </span>
              <span>
                <span className="text-[#5F6A64]">Instrument: </span>
                <strong className="font-medium text-[#202925]">
                  {formatInstrument(inv.instrument)}
                </strong>
              </span>
              <span className="font-mono text-[#202925]">
                Est. Share: <strong>{inv.estimatedSharePct}%</strong>
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[#286C58]">
                <TrendingUp className="w-3.5 h-3.5" />
                {formatCurrency(inv.projectedAnnualReturn, workspace.currency)}/yr est.
              </span>
            </div>

            <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-lg px-3.5 py-2.5 text-xs text-[#5F6A64]">
              <strong className="text-[#202925]">Investor Note:</strong> {inv.note}
              {inv.declineReason && (
                <p className="text-[#B53D39] mt-1">
                  <strong>Decline Reason:</strong> {inv.declineReason}
                </p>
              )}
            </div>

            <p className="text-[11px] text-[#78827C]">
              {inv.status === 'pending'
                ? 'Staged — requires explicit Product Owner approval before allocation closes.'
                : inv.status === 'approved'
                  ? `Approved by ${inv.reviewedBy ?? 'Owner'} on ${inv.reviewedAt?.slice(0, 10) ?? inv.createdAt.slice(0, 10)}.`
                  : `Declined by ${inv.reviewedBy ?? 'Owner'}.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
          {inv.status === 'pending' &&
            (isOwner ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === inv.id}
                  onClick={() => {
                    setDeclineTarget(inv);
                    setDeclineReason('');
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#D65B57]/40 text-[#B53D39] hover:bg-[#FDF2F2] text-xs font-medium transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Decline
                </button>
                <button
                  type="button"
                  disabled={busyId === inv.id}
                  onClick={async () => {
                    setBusyId(inv.id);
                    try {
                      await onApproveInvestment(inv.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium shadow-xs transition-colors disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve Investment
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2] text-xs text-[#5F6A64]">
                <Lock className="w-3.5 h-3.5" />
                Owner Approval Required
              </span>
            ))}

          {inv.status === 'approved' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#236350]">
              <CheckCircle2 className="w-4 h-4 text-[#32836B]" />
              Capital Allocated
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Investments & Deal Governance
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Investors commit directly to newly launched hardware; Product Owners review and approve
            every allocation.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#E3E8E2] text-xs font-medium text-[#202925] self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4 text-[#32836B]" />
          {isOwner ? 'Owner Approval Authority Active' : 'Investor Access Active'}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E3E8E2] rounded-xl w-fit">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                active ? 'bg-[#172B27] text-white' : 'text-[#5F6A64] hover:text-[#202925]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-[#A8C9B5]' : 'text-[#78827C]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'opportunities' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {openOpportunities.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E3E8E2] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#C8D4CC] transition-colors"
            >
              <div className="flex items-start gap-4">
                <ProductImage src={p.imageUrl} alt={p.name} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#5F6A64]">{p.sku}</span>
                    <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                  </div>
                  <h3 className="text-sm font-semibold text-[#202925] mt-1">{p.name}</h3>
                  <p className="text-xs text-[#5F6A64] mt-0.5 line-clamp-2">{p.tagline}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#202925] font-semibold">
                    {formatCurrency(p.approvedRaised, workspace.currency)} raised
                  </span>
                  <span className="text-[#5F6A64]">
                    of {formatCurrency(p.fundingTarget, workspace.currency)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EEF1EC] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#32836B]"
                    style={{ width: `${Math.min(100, p.fundingPct)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E3E8E2]">
                <div className="text-xs font-mono tabular-nums text-[#5F6A64]">
                  Min {formatCurrency(p.minTicket, workspace.currency)} · {p.projectedRoiPct}% est. ROI
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInvest(p.id)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors"
                >
                  <HandCoins className="w-3.5 h-3.5" />
                  Invest Now
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {(activeTab === 'pending'
            ? pendingOffers
            : activeTab === 'approved'
              ? approvedOffers
              : declinedOffers
          ).length === 0 ? (
            <div className="bg-white border border-[#E3E8E2] rounded-xl px-6 py-14 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#32836B] mx-auto mb-2.5 stroke-[1.5]" />
              <p className="text-sm font-medium text-[#202925]">No investment offers in this stage</p>
              <p className="text-xs text-[#5F6A64] mt-1">
                Switch tabs or browse Open Opportunities to invest in newly launched products.
              </p>
            </div>
          ) : (
            (activeTab === 'pending'
              ? pendingOffers
              : activeTab === 'approved'
                ? approvedOffers
                : declinedOffers
            ).map(renderOfferCard)
          )}
        </div>
      )}

      {/* Decline Modal */}
      <ModalShell
        open={Boolean(declineTarget)}
        onClose={() => setDeclineTarget(null)}
        title="Decline Investment Offer"
        subtitle="Provide a brief governance reason recorded in the audit log"
        titleId="decline-offer-title"
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!declineTarget) return;
            const reason = declineReason.trim() || 'Allocation cap reached for this tranche.';
            setBusyId(declineTarget.id);
            try {
              await onDeclineInvestment(declineTarget.id, reason);
              setDeclineTarget(null);
            } finally {
              setBusyId(null);
            }
          }}
          className="p-6 space-y-4"
        >
          <div>
            <label htmlFor="dec-reason" className="block text-xs font-medium text-[#202925] mb-1">
              Decline Reason *
            </label>
            <textarea
              id="dec-reason"
              rows={3}
              required
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g., Target allocation already reserved for strategic distribution partners."
              className="w-full px-3 py-2 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeclineTarget(null)}
              className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#D65B57] hover:bg-[#B53D39] text-white text-xs font-medium"
            >
              Confirm Decline
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
