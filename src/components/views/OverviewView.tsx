import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClockAlert,
  DollarSign,
  Eye,
  Leaf,
  Lock,
  Package,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';
import type {
  Category,
  DashboardSection,
  DiscountRecommendation,
  EnrichedBatch,
  ExpiryThresholds,
  Product,
  SalesRecord,
  StockMovement,
  Store,
  UserRole,
} from '../../types/inventory';
import {
  canApproveDiscount,
  computeCategoryRisk,
  computeExpiryDistribution,
  computeOverviewMetrics,
  formatCurrency,
} from '../../domain/intelligence';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { ProductImage } from '../ui/ProductImage';
import { UrgencyIndicator } from '../ui/UrgencyIndicator';

type ExpiryFilter = 'at_risk' | 'expired' | 'today' | '3d' | '7d' | '30d';

interface OverviewViewProps {
  store: Store;
  userRole: UserRole;
  products: Product[];
  categories: Category[];
  enrichedBatches: EnrichedBatch[];
  movements: StockMovement[];
  recommendations: DiscountRecommendation[];
  sales: SalesRecord[];
  thresholds: ExpiryThresholds;
  onSelectProduct: (productId: string) => void;
  onQuickAdjust: (batch: EnrichedBatch) => void;
  onRecommendDiscount: (batchId: string) => Promise<void>;
  onApproveDiscount: (id: string, offerChannel?: string) => Promise<void>;
  onResolveBatch: (batchId: string) => Promise<void>;
  onNavigate: (section: DashboardSection) => void;
}

const FILTER_OPTIONS: { id: ExpiryFilter; label: string }[] = [
  { id: 'at_risk', label: 'Priority' },
  { id: 'expired', label: 'Expired' },
  { id: 'today', label: 'Today' },
  { id: '3d', label: '≤ 3 days' },
  { id: '7d', label: '≤ 7 days' },
  { id: '30d', label: '≤ 30 days' },
];

export function OverviewView({
  store,
  userRole,
  products,
  categories,
  enrichedBatches,
  movements,
  recommendations,
  sales,
  thresholds,
  onSelectProduct,
  onQuickAdjust,
  onRecommendDiscount,
  onApproveDiscount,
  onResolveBatch,
  onNavigate,
}: OverviewViewProps) {
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('at_risk');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isOwner = canApproveDiscount(userRole);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const metrics = useMemo(
    () => computeOverviewMetrics(products, enrichedBatches, recommendations, sales),
    [products, enrichedBatches, recommendations, sales]
  );

  const expiryDistribution = useMemo(
    () => computeExpiryDistribution(enrichedBatches, thresholds),
    [enrichedBatches, thresholds]
  );

  const categoryData = useMemo(
    () => computeCategoryRisk(products, categories, enrichedBatches),
    [products, categories, enrichedBatches]
  );

  const valueTrendData = useMemo(() => {
    const currentVal = metrics.totalInventoryValue;
    const recovered = metrics.actualRecoveredRevenue;
    return [
      { period: 'Wk 1', inventoryValue: Math.round(currentVal * 0.91), recoveredRevenue: Math.round(recovered * 0.45) },
      { period: 'Wk 2', inventoryValue: Math.round(currentVal * 0.95), recoveredRevenue: Math.round(recovered * 0.62) },
      { period: 'Wk 3', inventoryValue: Math.round(currentVal * 0.98), recoveredRevenue: Math.round(recovered * 0.81) },
      { period: 'Current', inventoryValue: Math.round(currentVal), recoveredRevenue: Math.round(recovered) },
    ];
  }, [metrics.totalInventoryValue, metrics.actualRecoveredRevenue]);

  const stockMovementSummary = useMemo(() => {
    const totals = {
      restock: 0,
      sale: 0,
      discount_sale: 0,
      spoilage: 0,
      adjustment: 0,
    };
    for (const m of movements) {
      totals[m.type] += Math.abs(m.quantityDelta);
    }
    return [
      { label: 'Restocked', units: totals.restock, fill: '#32836B' },
      { label: 'Discount Sales', units: totals.discount_sale, fill: '#172B27' },
      { label: 'Regular Sales', units: totals.sale, fill: '#A8C9B5' },
      { label: 'Spoilage / Adj.', units: totals.spoilage + totals.adjustment, fill: '#E9A23B' },
    ];
  }, [movements]);

  const discountPerfData = useMemo(() => {
    const pending = recommendations.filter((r) => r.status === 'recommended').length;
    const approved = recommendations.filter((r) => r.status === 'approved').length;
    const published = recommendations.filter((r) => r.status === 'published').length;
    const rejected = recommendations.filter((r) => r.status === 'rejected').length;
    return [
      { stage: 'Pending', count: pending, fill: '#E9A23B' },
      { stage: 'Approved', count: approved, fill: '#172B27' },
      { stage: 'Published', count: published, fill: '#32836B' },
      { stage: 'Rejected', count: rejected, fill: '#A8C9B5' },
    ];
  }, [recommendations]);

  const pendingApprovals = useMemo(
    () => recommendations.filter((r) => r.status === 'recommended').slice(0, 4),
    [recommendations]
  );

  const filteredBatches = useMemo(() => {
    const active = enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0);
    return active.filter((b) => {
      switch (expiryFilter) {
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
        case 'at_risk':
        default:
          return b.daysRemaining <= thresholds.highDays;
      }
    });
  }, [enrichedBatches, expiryFilter, thresholds.highDays]);

  const handleAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const activeBatchCount = enrichedBatches.filter(
    (b) => b.status === 'active' && b.quantity > 0
  ).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Inventory Intelligence Overview
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Real-time expiry visibility, valuation, and owner-controlled markdown recovery for {store.name}.
            {store.isDemoData && (
              <span className="text-[#78827C]"> · Sample demonstration dataset</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('discounts')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B27] hover:text-[#32836B] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <span>{metrics.pendingApprovalCount} pending owner approval</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 KPI Cards with subtle count-up animation */}
      <section aria-label="Key performance indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Products',
            value: metrics.totalProducts,
            formatter: (v: number) => String(Math.round(v)),
            subtext: `${metrics.totalActiveUnits} active units across ${activeBatchCount} batches`,
            Icon: Package,
            accent: 'text-[#202925]',
            onClick: () => onNavigate('products'),
          },
          {
            label: 'Inventory Value',
            value: metrics.totalInventoryValue,
            formatter: (v: number) => formatCurrency(v, store.currency),
            subtext: `Cost basis ${formatCurrency(metrics.totalCostValue, store.currency)}`,
            Icon: DollarSign,
            accent: 'text-[#202925]',
            onClick: () => onNavigate('inventory'),
          },
          {
            label: 'Expiring Soon',
            value: metrics.expiringSoonBatches,
            formatter: (v: number) => String(Math.round(v)),
            subtext: `${metrics.criticalBatches} critical (0–${thresholds.criticalDays}d) · ${metrics.expiredBatches} expired`,
            Icon: ClockAlert,
            accent:
              metrics.criticalBatches > 0 || metrics.expiredBatches > 0
                ? 'text-[#B53D39]'
                : 'text-[#32836B]',
            onClick: () => onNavigate('expiry'),
          },
          {
            label: 'Waste Avoided (Est.)',
            value: metrics.estimatedLossAvoided,
            formatter: (v: number) => formatCurrency(v, store.currency),
            subtext: `${formatCurrency(metrics.actualRecoveredRevenue, store.currency)} actual recovered · ${metrics.unitsSavedThroughDiscounts} units`,
            Icon: Leaf,
            accent: 'text-[#32836B]',
            onClick: () => onNavigate('sales'),
          },
        ].map((card, index) => (
          <motion.button
            key={card.label}
            type="button"
            onClick={card.onClick}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="text-left bg-white border border-[#E3E8E2] rounded-xl p-5 hover:border-[#32836B]/50 hover:shadow-[0_4px_16px_rgba(23,43,39,0.05)] hover:-translate-y-[1px] transition-all duration-150 group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5F6A64]">{card.label}</span>
              <span className="w-7 h-7 rounded-lg bg-[#F6F7F3] flex items-center justify-center text-[#5F6A64] group-hover:text-[#32836B] group-hover:bg-[#32836B]/10 transition-colors">
                <card.Icon className="w-3.5 h-3.5 stroke-[1.85]" aria-hidden="true" />
              </span>
            </div>
            <p className={`text-[26px] leading-tight font-semibold tracking-tight mt-3 ${card.accent}`}>
              <AnimatedNumber value={card.value} formatter={card.formatter} />
            </p>
            <p className="text-xs text-[#5F6A64] mt-2 leading-relaxed">{card.subtext}</p>
          </motion.button>
        ))}
      </section>

      {/* Primary Analytics Row: Value Trend, Expiry Distribution, Inventory by Category */}
      <section aria-label="Core inventory charts" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#202925]">Inventory Value Trend</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Retail valuation vs. realized markdown revenue (sample baseline)
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={valueTrendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="valFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#172B27" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#172B27" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="recFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#32836B" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#32836B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="period" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#202925',
                  }}
                  formatter={(value: unknown, name?: string | number) => [
                    formatCurrency(Number(value), store.currency),
                    name === 'inventoryValue' ? 'Inventory Value' : 'Recovered Revenue',
                  ]}
                />
                <Area type="monotone" dataKey="inventoryValue" stroke="#172B27" strokeWidth={2} fill="url(#valFill)" />
                <Area type="monotone" dataKey="recoveredRevenue" stroke="#32836B" strokeWidth={2} fill="url(#recFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#202925]">Expiry Distribution</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Active stock units by live calendar urgency window
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expiryDistribution} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="band" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F6F7F3' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${value} units`, 'On Hand']}
                />
                <Bar dataKey="units" radius={[5, 5, 0, 0]} maxBarSize={34}>
                  {expiryDistribution.map((entry) => (
                    <Cell key={entry.key} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-[#E3E8E2] rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#202925]">Inventory by Category</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">Retail valuation & expiry share</p>
          </div>
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {categoryData.map((row) => {
              const maxVal = Math.max(...categoryData.map((c) => c.totalValue), 1);
              const pct = Math.round((row.totalValue / maxVal) * 100);
              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#202925] truncate pr-2">{row.category}</span>
                    <span className="font-mono tabular-nums text-[#5F6A64] shrink-0">
                      {formatCurrency(row.totalValue, store.currency)}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#EEF1EC] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: row.atRiskPct >= 50 ? '#E9A23B' : '#32836B',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Secondary Analytics Row: Stock Movement & Discount Performance */}
      <section aria-label="Movement and discount analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Stock Movement Breakdown</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Units recorded across restocks, sales, markdowns, and spoilage
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              View ledger
            </button>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockMovementSummary} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F6F7F3' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${value} units`, 'Volume']}
                />
                <Bar dataKey="units" radius={[5, 5, 0, 0]} maxBarSize={38}>
                  {stockMovementSummary.map((entry) => (
                    <Cell key={entry.label} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Discount Pipeline Performance</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Offers by governance stage · {formatCurrency(metrics.actualRecoveredRevenue, store.currency)} actual cash recovered
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              Sales report
            </button>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={discountPerfData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="stage" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F6F7F3' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [`${value} offers`, 'Count']}
                />
                <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={38}>
                  {discountPerfData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Operational Section 1: Critical Expiry Alerts — Zero horizontal clipping on desktop */}
      <section
        aria-labelledby="critical-expiry-heading"
        className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-[#E3E8E2] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 id="critical-expiry-heading" className="text-base font-semibold text-[#202925]">
              Critical Expiry Alerts
            </h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Prioritized by real calendar days remaining. Intervene before perishable stock is written off.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter batches by expiry window"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = expiryFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setExpiryFilter(opt.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-[#172B27] text-white' : 'text-[#5F6A64] hover:text-[#202925]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredBatches.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#32836B] mx-auto mb-2.5 stroke-[1.5]" />
            <p className="text-sm font-medium text-[#202925]">
              No active batches match this expiry window
            </p>
            <p className="text-xs text-[#5F6A64] mt-1">
              Switch filter tabs above or inspect the full inventory catalog.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table — 7 balanced columns that fit inside 1440px viewport without horizontal clipping */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3E8E2] bg-[#FAFBF9] text-[11px] font-medium text-[#5F6A64]">
                    <th className="py-3 pl-5 pr-3">Product & SKU</th>
                    <th className="py-3 px-3">Batch</th>
                    <th className="py-3 px-3 text-right">Stock</th>
                    <th className="py-3 px-3">Expiry</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Price</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E8E2] text-xs">
                  {filteredBatches.map((batch) => {
                    const isBusy = busyId === batch.id;
                    const canDiscount =
                      batch.urgency !== 'expired' &&
                      batch.urgency !== 'healthy' &&
                      !batch.activeRecommendation;

                    return (
                      <tr key={batch.id} className="hover:bg-[#F6F7F3]/75 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <ProductImage
                              src={batch.product.imageUrl}
                              alt={batch.product.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(batch.product.id)}
                                className="font-medium text-[#202925] hover:text-[#32836B] text-left truncate block max-w-[220px] transition-colors"
                              >
                                {batch.product.name}
                              </button>
                              <p className="text-[11px] text-[#5F6A64] truncate">
                                <span className="font-mono">{batch.product.sku}</span> · {batch.categoryName}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[#202925] whitespace-nowrap">
                          {batch.batchNumber}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#202925] whitespace-nowrap">
                          {batch.quantity}{' '}
                          <span className="text-[#78827C] font-sans">{batch.product.unit}</span>
                        </td>
                        <td className="py-3.5 px-3 font-mono tabular-nums text-[#5F6A64] whitespace-nowrap">
                          {batch.expiryDate}
                        </td>
                        <td className="py-3.5 px-3">
                          <UrgencyIndicator
                            urgency={batch.urgency}
                            daysRemaining={batch.daysRemaining}
                          />
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#202925] whitespace-nowrap">
                          {formatCurrency(batch.product.sellingPrice, store.currency)}
                        </td>
                        <td className="py-3.5 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(batch.product.id)}
                              aria-label={`View details for ${batch.product.name}`}
                              title="View details"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] text-[#5F6A64] hover:text-[#202925] hover:bg-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickAdjust(batch)}
                              aria-label={`Adjust stock for ${batch.batchNumber}`}
                              title="Adjust stock"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] text-[#5F6A64] hover:text-[#202925] hover:bg-white transition-colors"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            {canDiscount ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAction(batch.id, () => onRecommendDiscount(batch.id))}
                                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium transition-all whitespace-nowrap disabled:opacity-50"
                              >
                                <Tag className="w-3 h-3" />
                                Recommend
                              </button>
                            ) : batch.activeRecommendation ? (
                              <button
                                type="button"
                                onClick={() => onNavigate('discounts')}
                                className="inline-flex items-center h-8 px-2.5 rounded-lg border border-[#32836B]/40 text-[#1F5C4A] hover:bg-[#32836B]/10 text-xs font-medium transition-colors whitespace-nowrap"
                              >
                                View Offer
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(batch.id, () => onResolveBatch(batch.id))}
                              aria-label={`Mark batch ${batch.batchNumber} as resolved`}
                              className="inline-flex items-center h-8 px-2.5 rounded-lg border border-[#E3E8E2] text-[#202925] hover:bg-[#172B27] hover:text-white hover:border-[#172B27] text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50"
                            >
                              Resolve
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden divide-y divide-[#E3E8E2]">
              {filteredBatches.map((batch) => {
                const isBusy = busyId === batch.id;
                const canDiscount =
                  batch.urgency !== 'expired' &&
                  batch.urgency !== 'healthy' &&
                  !batch.activeRecommendation;

                return (
                  <div key={batch.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductImage src={batch.product.imageUrl} alt={batch.product.name} size="sm" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(batch.product.id)}
                            className="text-sm font-medium text-[#202925] text-left truncate block"
                          >
                            {batch.product.name}
                          </button>
                          <p className="text-xs font-mono text-[#5F6A64]">
                            {batch.batchNumber} · {batch.quantity} {batch.product.unit}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#202925] shrink-0">
                        {formatCurrency(batch.product.sellingPrice, store.currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <UrgencyIndicator urgency={batch.urgency} daysRemaining={batch.daysRemaining} />
                      <span className="font-mono text-[11px] text-[#5F6A64]">{batch.expiryDate}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onQuickAdjust(batch)}
                        className="h-9 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                      >
                        Adjust
                      </button>
                      {canDiscount && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(batch.id, () => onRecommendDiscount(batch.id))}
                          className="h-9 px-3 rounded-lg bg-[#32836B] text-white text-xs font-medium"
                        >
                          Recommend
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(batch.id, () => onResolveBatch(batch.id))}
                        className="h-9 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Operational Sections 2 & 3: Pending Discount Approvals + Recent Inventory Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Discount Approvals */}
        <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E3E8E2] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Pending Discount Approvals</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Owner sign-off required before any markdown publishes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('discounts')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="px-5 py-10 text-center flex-1 flex flex-col justify-center">
              <CheckCircle2 className="w-6 h-6 text-[#32836B] mx-auto mb-2 stroke-[1.75]" />
              <p className="text-xs font-medium text-[#202925]">No proposals awaiting approval</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E3E8E2]">
              {pendingApprovals.map((rec) => {
                const prod = productMap.get(rec.productId);
                if (!prod) return null;
                return (
                  <li
                    key={rec.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F7F3]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#202925] truncate">{prod.name}</p>
                      <p className="text-[11px] text-[#5F6A64] font-mono tabular-nums mt-0.5">
                        -{rec.recommendedDiscountPct}% → {formatCurrency(rec.proposedPrice, store.currency)} ·{' '}
                        {rec.availableQuantityAtCreation} {prod.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busyId === rec.id}
                          onClick={() =>
                            handleAction(rec.id, () => onApproveDiscount(rec.id, rec.offerChannel))
                          }
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          Approve
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#78827C]">
                          <Lock className="w-3 h-3" />
                          Owner only
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-auto px-5 py-3.5 bg-[#FAFBF9] border-t border-[#E3E8E2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6A64]">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>
                <strong className="font-semibold text-[#202925]">
                  {recommendations.filter((r) => r.status === 'approved').length}
                </strong>{' '}
                approved
              </span>
              <span aria-hidden="true" className="text-[#C6CFC8]">·</span>
              <span>
                <strong className="font-semibold text-[#32836B]">
                  {recommendations.filter((r) => r.status === 'published').length}
                </strong>{' '}
                live published
              </span>
            </div>
            <span className="text-[11px] text-[#78827C]">
              Zero auto-publishing without Owner sign-off
            </span>
          </div>
        </div>

        {/* Recent Inventory Activity */}
        <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E3E8E2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#32836B]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-[#202925]">Recent Inventory Activity</h2>
                <p className="text-xs text-[#5F6A64] mt-0.5">
                  Latest stock receipts, discounted checkouts, and adjustments
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              Full history
            </button>
          </div>

          <ul className="divide-y divide-[#E3E8E2]">
            {movements.slice(0, 5).map((m) => {
              const prod = productMap.get(m.productId);
              return (
                <li
                  key={m.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[#F6F7F3]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#202925] truncate">
                      {prod?.name ?? 'Inventory item'}
                    </p>
                    <p className="text-[11px] text-[#5F6A64] truncate mt-0.5">
                      {m.reason} · {m.performedBy}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-mono font-semibold tabular-nums block ${
                        m.quantityDelta > 0 ? 'text-[#286C58]' : 'text-[#202925]'
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </span>
                    <span className="font-mono text-[10px] text-[#78827C]">
                      {m.createdAt.slice(0, 10)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
