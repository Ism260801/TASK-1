import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { DiscountStatus, UrgencyLevel } from '../../types/inventory';

interface UrgencyIndicatorProps {
  urgency: UrgencyLevel;
  daysRemaining?: number;
  compact?: boolean;
  showDayDetail?: boolean;
}

/**
 * High-contrast semantic status badge (micro-radius rectangular tag, never candy pills).
 * Always pairs an explicit icon + readable label + color contrast >= WCAG AA.
 */
export function UrgencyIndicator({
  urgency,
  daysRemaining,
  compact = false,
  showDayDetail = true,
}: UrgencyIndicatorProps) {
  const config: Record<
    UrgencyLevel,
    {
      label: string;
      surfaceClass: string;
      Icon: typeof AlertTriangle;
    }
  > = {
    expired: {
      label: 'Expired',
      surfaceClass: 'bg-[#D65B57]/12 text-[#A62F2B] border-[#D65B57]/30',
      Icon: AlertOctagon,
    },
    critical: {
      label: 'Critical',
      surfaceClass: 'bg-[#B53D39]/14 text-[#8F2420] border-[#B53D39]/35',
      Icon: ShieldAlert,
    },
    high: {
      label: 'Expiring Soon',
      surfaceClass: 'bg-[#E9A23B]/14 text-[#925808] border-[#E9A23B]/35',
      Icon: AlertTriangle,
    },
    moderate: {
      label: 'Watch',
      surfaceClass: 'bg-[#F6F7F3] text-[#4C5852] border-[#D5DDD5]',
      Icon: Clock,
    },
    healthy: {
      label: 'Healthy',
      surfaceClass: 'bg-[#32836B]/10 text-[#1F5C4A] border-[#32836B]/25',
      Icon: CheckCircle2,
    },
  };

  const { label, surfaceClass, Icon } = config[urgency];

  let dayDetail = '';
  if (daysRemaining !== undefined) {
    if (daysRemaining < 0) {
      dayDetail = `${Math.abs(daysRemaining)}d ago`;
    } else if (daysRemaining === 0) {
      dayDetail = 'Today';
    } else {
      dayDetail = `${daysRemaining}d left`;
    }
  }

  return (
    <div className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium leading-4 ${surfaceClass}`}
      >
        <Icon className="w-3 h-3 shrink-0 stroke-[2]" aria-hidden="true" />
        <span>{label}</span>
      </span>
      {!compact && showDayDetail && dayDetail && (
        <span className="font-mono text-[11px] tabular-nums text-[#5F6A64]">{dayDetail}</span>
      )}
    </div>
  );
}

export function DiscountStatusLabel({ status }: { status: DiscountStatus }) {
  const map: Record<DiscountStatus, { text: string; classes: string }> = {
    recommended: {
      text: 'Pending Approval',
      classes: 'bg-[#E9A23B]/14 text-[#925808] border-[#E9A23B]/35',
    },
    approved: {
      text: 'Approved · Ready to Publish',
      classes: 'bg-[#172B27]/10 text-[#172B27] border-[#172B27]/25',
    },
    published: {
      text: 'Published Live',
      classes: 'bg-[#32836B]/12 text-[#1F5C4A] border-[#32836B]/30',
    },
    rejected: {
      text: 'Rejected',
      classes: 'bg-[#F6F7F3] text-[#5F6A64] border-[#D5DDD5]',
    },
  };
  const item = map[status];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${item.classes}`}
    >
      {item.text}
    </span>
  );
}
