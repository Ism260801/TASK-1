import { CheckCircle2, Clock, Flame, FileEdit, Sparkles, XCircle } from 'lucide-react';
import type { FundingStage, InvestmentInstrument, InvestmentStatus } from '../../types/inventory';

interface StageBadgeProps {
  stage: FundingStage;
  fundingPct?: number;
}

export function FundingStageBadge({ stage, fundingPct }: StageBadgeProps) {
  const styles: Record<
    FundingStage,
    { label: string; badgeClass: string; Icon: typeof Sparkles }
  > = {
    open: {
      label: 'Open',
      badgeClass: 'bg-[#EEF6F2] text-[#236350] border-[#A8C9B5]',
      Icon: Sparkles,
    },
    closing_soon: {
      label: 'Closing Soon',
      badgeClass: 'bg-[#FEF7EA] text-[#9A5B0C] border-[#E9A23B]/45',
      Icon: Flame,
    },
    fully_funded: {
      label: 'Fully Funded',
      badgeClass: 'bg-[#172B27] text-white border-[#172B27]',
      Icon: CheckCircle2,
    },
    draft: {
      label: 'Draft',
      badgeClass: 'bg-[#F6F7F3] text-[#5F6A64] border-[#E3E8E2]',
      Icon: FileEdit,
    },
  };

  const { label, badgeClass, Icon } = styles[stage];

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[11px] font-medium leading-4 ${badgeClass}`}
      >
        <Icon className="w-3 h-3 shrink-0 stroke-[2]" aria-hidden="true" />
        <span>{label}</span>
      </span>
      {fundingPct !== undefined && (
        <span className="font-mono text-[11px] text-[#5F6A64] tabular-nums">{fundingPct}%</span>
      )}
    </span>
  );
}

export function InvestmentStatusBadge({ status }: { status: InvestmentStatus }) {
  const config: Record<
    InvestmentStatus,
    { label: string; className: string; Icon: typeof Clock }
  > = {
    pending: {
      label: 'Pending Approval',
      className: 'bg-[#FEF7EA] text-[#9A5B0C] border-[#E9A23B]/45',
      Icon: Clock,
    },
    approved: {
      label: 'Approved & Funded',
      className: 'bg-[#EEF6F2] text-[#236350] border-[#A8C9B5]',
      Icon: CheckCircle2,
    },
    declined: {
      label: 'Declined',
      className: 'bg-[#FDF2F2] text-[#B53D39] border-[#D65B57]/35',
      Icon: XCircle,
    },
  };

  const { label, className, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[11px] font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0 stroke-[2]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function formatInstrument(instrument: InvestmentInstrument): string {
  switch (instrument) {
    case 'equity':
      return 'Equity Share';
    case 'revenue_share':
      return 'Revenue Share';
    case 'preorder_batch':
      return 'Pre-Order Batch';
  }
}
