import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sliders,
  Tag,
} from 'lucide-react';
import type {
  DashboardSection,
  EnrichedBatch,
  ExpiryThresholds,
  Store,
  UrgencyLevel,
  UserRole,
} from '../../types/inventory';
import { canEditSettings, formatCurrency } from '../../domain/intelligence';
import { ProductImage } from '../ui/ProductImage';
import { UrgencyIndicator } from '../ui/UrgencyIndicator';

type WindowFilter = 'all' | 'expired' | 'today' | '3d' | '7d' | '30d';

interface ExpiryIntelligenceViewProps {
  store: Store;
  userRole: UserRole;
  enrichedBatches: EnrichedBatch[];
  thresholds: ExpiryThresholds;
  onUpdateThresholds: (next: ExpiryThresholds) => Promise<void>;
  onRecommendDiscount: (batchId: string) => Promise<void>;
  onResolveBatch: (batchId: string) => Promise<void>;
  onSelectProduct: (productId: string) => void;
  onNavigate: (section: DashboardSection) => void;
}

const WINDOW_TABS: { id: WindowFilter; label: string }[] = [
  { id: 'all', label: 'All Monitored' },
  { id: 'expired', label: 'Expired' },
  { id: 'today', label: 'Expiring Today' },
  { id: '3d', label: 'Within 3 days' },
  { id: '7d', label: 'Within 7 days' },
  { id: '30d', label: 'Within 30 days' },
];

export function ExpiryIntelligenceView({
  store,
  userRole,
  enrichedBatches,
  thresholds,
  onUpdateThresholds,
  onRecommendDiscount,
  onResolveBatch,
  onSelectProduct,
  onNavigate,
}: ExpiryIntelligenceViewProps) {
  const [selectedBand, setSelectedBand] = useState<'all' | UrgencyLevel>('all');
  const [windowFilter, setWindowFilter] = useState<WindowFilter>('all');
  const [editingThresholds, setEditingThresholds] = useState(false);
  const [critDays, setCritDays] = useState(String(thresholds.criticalDays));
  const [highDays, setHighDays] = useState(String(thresholds.highDays));
  const [modDays, setModDays] = useState(String(thresholds.moderateDays));
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const [savingThresholds, setSavingThresholds] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canConfigure = canEditSettings(userRole);

  const activeBatches = useMemo(
    () => enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0),
    [enrichedBatches]
  );

  const bandSummary = useMemo(() => {
    const groups: Record<UrgencyLevel, { count: number; units: number; value: number }> = {
      expired: { count: 0, units: 0, value: 0 },
      critical: { count: 0, units: 0, value: 0 },
      high: { count: 0, units: 0, value: 0 },
      moderate: { count: 0, units: 0, value: 0 },
      healthy: { count: 0, units: 0, value: 0 },
    };

    for (const b of activeBatches) {
      const g = groups[b.urgency];
      g.count += 1;
      g.units += b.quantity;
      g.value = Number((g.value + b.stockValue).toFixed(2));
    }
    return groups;
  }, [activeBatches]);

  const visibleBatches = useMemo(() => {
    return activeBatches.filter((b) => {
      if (selectedBand !== 'all' && b.urgency !== selectedBand) return false;
      switch (windowFilter) {
        case 'expired':
          return b.daysRemaining < 0;
        case 'today':
          return b.daysRemaining === 0;
        case '3d':
          return b.daysRemaining >= 0 && b.daysRemaining <= 3;
        case '7d':
          return b.daysRemaining >= 0 && b.daysRemaining <= 7;
        case '30d':
          return b.daysRemaining >= 0 && b.daysRemaining <= 30;
        default:
          return true;
      }
    });
  }, [activeBatches, selectedBand, windowFilter]);

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdError(null);
    const c = Number(critDays);
    const h = Number(highDays);
    const m = Number(modDays);
    if (!Number.isInteger(c) || !Number.isInteger(h) || !Number.isInteger(m)) {
      setThresholdError('Thresholds must be whole numbers.');
      return;
    }
    if (!(c >= 1 && c < h && h < m)) {
      setThresholdError('Values must increase strictly: Critical < High < Moderate.');
      return;
    }
    setSavingThresholds(true);
    try {
      await onUpdateThresholds({ criticalDays: c, highDays: h, moderateDays: m });
      setEditingThresholds(false);
    } catch (err) {
      setThresholdError(err instanceof Error ? err.message : 'Unable to save thresholds');
    } finally {
      setSavingThresholds(false);
    }
  };

  const bands: {
    key: UrgencyLevel;
    label: string;
    window: string;
    color: string;
    Icon: typeof AlertOctagon;
  }[] = [
    { key: 'expired', label: 'Expired', window: 'Past expiry', color: 'text-[#A62F2B]', Icon: AlertOctagon },
    { key: 'critical', label: 'Critical', window: `0–${thresholds.criticalDays}d`, color: 'text-[#8F2420]', Icon: ShieldAlert },
    { key: 'high', label: 'Expiring Soon', window: `${thresholds.criticalDays + 1}–${thresholds.highDays}d`, color: 'text-[#925808]', Icon: AlertTriangle },
    { key: 'moderate', label: 'Watch', window: `${thresholds.highDays + 1}–${thresholds.moderateDays}d`, color: 'text-[#5F6A64]', Icon: Clock },
    { key: 'healthy', label: 'Healthy', window: `>${thresholds.moderateDays}d`, color: 'text-[#1F5C4A]', Icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Expiry Intelligence
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Monitor batches by live calendar urgency windows and trigger timely markdowns or shelf removals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCritDays(String(thresholds.criticalDays));
            setHighDays(String(thresholds.highDays));
            setModDays(String(thresholds.moderateDays));
            setEditingThresholds((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-xs font-medium text-[#202925] transition-colors self-start sm:self-auto"
        >
          <Sliders className="w-3.5 h-3.5 text-[#32836B]" />
          {editingThresholds ? 'Hide Thresholds' : 'Configure Thresholds'}
        </button>
      </div>

      {editingThresholds && (
        <form
          onSubmit={handleSaveThresholds}
          className="bg-white border border-[#E3E8E2] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Urgency Window Thresholds</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Recalculates urgency classifications immediately using live calendar dates.
              </p>
            </div>
            {!canConfigure && (
              <span className="text-xs text-[#925808] font-medium">Read-only for Staff role</span>
            )}
          </div>

          {thresholdError && (
            <p className="text-xs text-[#A62F2B] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
              {thresholdError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="thresh-crit" className="block text-xs font-medium text-[#202925] mb-1">
                Critical Max Days (0–N)
              </label>
              <input
                id="thresh-crit"
                type="number"
                disabled={!canConfigure}
                value={critDays}
                onChange={(e) => setCritDays(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="thresh-high" className="block text-xs font-medium text-[#202925] mb-1">
                Expiring Soon Max Days
              </label>
              <input
                id="thresh-high"
                type="number"
                disabled={!canConfigure}
                value={highDays}
                onChange={(e) => setHighDays(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="thresh-mod" className="block text-xs font-medium text-[#202925] mb-1">
                Watch Max Days
              </label>
              <input
                id="thresh-mod"
                type="number"
                disabled={!canConfigure}
                value={modDays}
                onChange={(e) => setModDays(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg disabled:opacity-60"
              />
            </div>
          </div>

          {canConfigure && (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingThresholds(false)}
                className="h-9 px-3.5 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingThresholds}
                className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
              >
                {savingThresholds ? 'Updating...' : 'Apply Thresholds'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* 5 Urgency Band Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {bands.map(({ key, label, window, color, Icon }) => {
          const stat = bandSummary[key];
          const isSelected = selectedBand === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setWindowFilter('all');
                setSelectedBand(isSelected ? 'all' : key);
              }}
              className={`text-left bg-white border rounded-xl p-4 transition-all ${
                isSelected
                  ? 'border-[#172B27] ring-1 ring-[#172B27]'
                  : 'border-[#E3E8E2] hover:border-[#32836B]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${color}`}>{label}</span>
                <Icon className={`w-4 h-4 ${color} stroke-[1.75]`} aria-hidden="true" />
              </div>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#202925] mt-2.5">
                {stat.count}{' '}
                <span className="text-xs font-sans font-normal text-[#5F6A64]">
                  {stat.count === 1 ? 'batch' : 'batches'}
                </span>
              </p>
              <p className="text-[11px] text-[#5F6A64] mt-1 font-mono tabular-nums">
                {window} · {formatCurrency(stat.value, store.currency)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Prioritized Queue with Explicit Time-Window Filter Tabs */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#E3E8E2] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202925]">
              Batch Expiry Queue ({visibleBatches.length})
            </h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Expired items are isolated for shelf removal; critical & upcoming items route to Smart Discounts.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter expiry queue by window"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg"
          >
            {WINDOW_TABS.map((tab) => {
              const active = windowFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedBand('all');
                    setWindowFilter(tab.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-[#172B27] text-white' : 'text-[#5F6A64] hover:text-[#202925]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {visibleBatches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#32836B] mx-auto mb-2 stroke-[1.5]" />
            <p className="text-sm font-medium text-[#202925]">No batches in this window</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-semibold text-[#5F6A64]">
                  <th className="py-3 pl-5 pr-3">Product</th>
                  <th className="py-3 px-3">Batch</th>
                  <th className="py-3 px-3 text-right">Qty</th>
                  <th className="py-3 px-3">Expiry Date</th>
                  <th className="py-3 px-3">Urgency & Days Left</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3">Recommended Action</th>
                  <th className="py-3 pl-3 pr-5 text-right">Intervention</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8E2] text-xs">
                {visibleBatches.map((b) => {
                  const busy = busyId === b.id;
                  const canRecommend =
                    b.urgency !== 'expired' && b.urgency !== 'healthy' && !b.activeRecommendation;

                  return (
                    <tr
                      key={b.id}
                      className={`hover:bg-[#F6F7F3]/75 transition-colors ${
                        b.urgency === 'expired' || b.urgency === 'critical'
                          ? 'bg-[#D65B57]/[0.025]'
                          : ''
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <ProductImage src={b.product.imageUrl} alt={b.product.name} size="sm" />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(b.product.id)}
                              className="font-medium text-[#202925] hover:text-[#32836B] text-left truncate block max-w-[200px] transition-colors"
                            >
                              {b.product.name}
                            </button>
                            <p className="font-mono text-[11px] text-[#5F6A64]">{b.product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#202925] whitespace-nowrap">
                        {b.batchNumber}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#202925] whitespace-nowrap">
                        {b.quantity} <span className="font-sans text-[#78827C]">{b.product.unit}</span>
                      </td>
                      <td className="py-3.5 px-3 font-mono tabular-nums text-[#5F6A64] whitespace-nowrap">
                        {b.expiryDate}
                      </td>
                      <td className="py-3.5 px-3">
                        <UrgencyIndicator urgency={b.urgency} daysRemaining={b.daysRemaining} />
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#202925] whitespace-nowrap">
                        {formatCurrency(b.product.sellingPrice, store.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-[#5F6A64] max-w-[170px] truncate">
                        {b.recommendedAction}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        {b.urgency === 'expired' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusyId(b.id);
                              try {
                                await onResolveBatch(b.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-8 px-3 rounded-lg bg-[#D65B57] hover:bg-[#BC4844] text-white text-xs font-medium whitespace-nowrap disabled:opacity-50"
                          >
                            Remove & Resolve
                          </button>
                        ) : canRecommend ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusyId(b.id);
                              try {
                                await onRecommendDiscount(b.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium whitespace-nowrap disabled:opacity-50"
                          >
                            <Tag className="w-3 h-3" />
                            Recommend
                          </button>
                        ) : b.activeRecommendation ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('discounts')}
                            className="h-8 px-3 rounded-lg border border-[#32836B]/40 text-[#1F5C4A] hover:bg-[#32836B]/10 text-xs font-medium whitespace-nowrap"
                          >
                            Manage Offer
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#78827C]">Healthy</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
