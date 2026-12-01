import { useMemo, useState } from 'react';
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
  DollarSign,
  Eye,
  HandCoins,
  Lock,
  MonitorSmartphone,
  Percent,
  Users,
} from 'lucide-react';
import type {
  ActivityLog,
  Category,
  DashboardSection,
  EnrichedProduct,
  FundingStage,
  InvestmentOffer,
  UserRole,
  Workspace,
} from '../../types/inventory';
import {
  canApproveInvestments,
  computeCategoryBreakdown,
  computeOverviewMetrics,
  formatCompactCurrency,
  formatCurrency,
  stageRank,
} from '../../domain/intelligence';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { ProductImage } from '../ui/ProductImage';
import { FundingStageBadge, formatInstrument } from '../ui/UrgencyIndicator';

interface OverviewViewProps {
  workspace: Workspace;
  userRole: UserRole;
  categories: Category[];
  enrichedProducts: EnrichedProduct[];
  investments: InvestmentOffer[];
  activities: ActivityLog[];
  onSelectProduct: (productId: string) => void;
  onOpenInvest: (productId: string) => void;
  onApproveInvestment: (investmentId: string) => Promise<void>;
  onNavigate: (section: DashboardSection) => void;
}

type StageFilter = 'all' | FundingStage;

const STAGE_FILTERS: { id: StageFilter; label: string }[] = [
  { id: 'all', label: 'All Launches' },
  { id: 'closing_soon', label: 'Closing Soon' },
  { id: 'open', label: 'Open' },
  { id: 'fully_funded', label: 'Fully Funded' },
];

export function OverviewView({
  workspace,
  userRole,
  categories,
  enrichedProducts,
  investments,
  activities,
  onSelectProduct,
  onOpenInvest,
  onApproveInvestment,
  onNavigate,
}: OverviewViewProps) {
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isOwner = canApproveInvestments(userRole);
  const metrics = useMemo(
    () => computeOverviewMetrics(enrichedProducts, investments),
    [enrichedProducts, investments]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(enrichedProducts, categories),
    [enrichedProducts, categories]
  );

  const productMap = useMemo(
    () => new Map(enrichedProducts.map((p) => [p.id, p])),
    [enrichedProducts]
  );

  const capitalTrendData = useMemo(() => {
    const total = metrics.totalRaised;
    const pending = metrics.pendingInvestmentsAmount;
    return [
      { period: 'Wk 1', raised: Math.round(total * 0.42), committed: Math.round(total * 0.46) },
      { period: 'Wk 2', raised: Math.round(total * 0.64), committed: Math.round(total * 0.71) },
      { period: 'Wk 3', raised: Math.round(total * 0.85), committed: Math.round(total * 0.92) },
      { period: 'Current', raised: total, committed: total + pending },
    ];
  }, [metrics]);

  const stageDistributionData = useMemo(
    () => [
      {
        stage: 'Open',
        count: enrichedProducts.filter((p) => p.stage === 'open').length,
        fill: '#32836B',
      },
      {
        stage: 'Closing Soon',
        count: enrichedProducts.filter((p) => p.stage === 'closing_soon').length,
        fill: '#E9A23B',
      },
      {
        stage: 'Fully Funded',
        count: enrichedProducts.filter((p) => p.stage === 'fully_funded').length,
        fill: '#172B27',
      },
    ],
    [enrichedProducts]
  );

  const pipelineData = useMemo(
    () => [
      {
        stage: 'Pending',
        count: investments.filter((i) => i.status === 'pending').length,
        fill: '#E9A23B',
      },
      {
        stage: 'Approved',
        count: investments.filter((i) => i.status === 'approved').length,
        fill: '#32836B',
      },
      {
        stage: 'Declined',
        count: investments.filter((i) => i.status === 'declined').length,
        fill: '#A8C9B5',
      },
    ],
    [investments]
  );

  const filteredProducts = useMemo(() => {
    const list =
      stageFilter === 'all'
        ? enrichedProducts
        : enrichedProducts.filter((p) => p.stage === stageFilter);
    return [...list].sort((a, b) => {
      const rankDiff = stageRank(a.stage) - stageRank(b.stage);
      if (rankDiff !== 0) return rankDiff;
      return b.fundingPct - a.fundingPct;
    });
  }, [enrichedProducts, stageFilter]);

  const pendingOffers = useMemo(
    () => investments.filter((i) => i.status === 'pending').slice(0, 4),
    [investments]
  );

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await onApproveInvestment(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Product Launch & Investment Overview
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Live capital formation across newly launched hardware products for {workspace.name}. ·
            Sample demonstration dataset
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('investments')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172B27] hover:text-[#32836B] transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <span>{metrics.pendingInvestmentsCount} pending owner approval</span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 4 Animated KPI Cards */}
      <section aria-label="Key launch metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 hover:border-[#C8D4CC] transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Launched Products</span>
            <div className="w-8 h-8 rounded-lg bg-[#F6F7F3] flex items-center justify-center text-[#5F6A64]">
              <MonitorSmartphone className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </div>
          </div>
          <p className="text-[28px] leading-tight font-semibold font-mono tabular-nums text-[#202925] mt-3">
            <AnimatedNumber value={metrics.totalProducts} />
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            {metrics.openCount + metrics.closingSoonCount} open · {metrics.fullyFundedCount} fully funded
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 hover:border-[#C8D4CC] transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Total Capital Raised</span>
            <div className="w-8 h-8 rounded-lg bg-[#EEF6F2] flex items-center justify-center text-[#32836B]">
              <DollarSign className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </div>
          </div>
          <p className="text-[28px] leading-tight font-semibold font-mono tabular-nums text-[#32836B] mt-3">
            <AnimatedNumber
              value={metrics.totalRaised}
              formatter={(n) => formatCurrency(Math.round(n), workspace.currency)}
            />
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            {metrics.overallFundedPct}% of {formatCompactCurrency(metrics.totalTarget, workspace.currency)} target
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 hover:border-[#C8D4CC] transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Pending Offers</span>
            <div className="w-8 h-8 rounded-lg bg-[#FEF7EA] flex items-center justify-center text-[#B57214]">
              <Users className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </div>
          </div>
          <p className="text-[28px] leading-tight font-semibold font-mono tabular-nums text-[#202925] mt-3">
            <AnimatedNumber value={metrics.pendingInvestmentsCount} />
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            {formatCurrency(metrics.pendingInvestmentsAmount, workspace.currency)} awaiting review · {metrics.uniqueInvestors} investors
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 hover:border-[#C8D4CC] transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Avg. Gross Margin</span>
            <div className="w-8 h-8 rounded-lg bg-[#F6F7F3] flex items-center justify-center text-[#172B27]">
              <Percent className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </div>
          </div>
          <p className="text-[28px] leading-tight font-semibold font-mono tabular-nums text-[#172B27] mt-3">
            <AnimatedNumber value={metrics.avgGrossMarginPct} formatter={(n) => `${n.toFixed(1)}%`} />
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            Weighted unit economics across {categories.length} hardware lines
          </p>
        </div>
      </section>

      {/* Primary Charts Row (3 Analytics Visualizations) */}
      <section aria-label="Funding analytics" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#202925]">Capital Raised Trend</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Approved capital vs. total investor commitments (sample trajectory)
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={capitalTrendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="commitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#172B27" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#172B27" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="raisedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#32836B" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#32836B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="period" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name?: string | number) => [
                    formatCurrency(Number(value), workspace.currency),
                    name === 'committed' ? 'Total Committed' : 'Approved Capital',
                  ]}
                />
                <Area type="monotone" dataKey="committed" stroke="#172B27" strokeWidth={2} fill="url(#commitGrad)" />
                <Area type="monotone" dataKey="raised" stroke="#32836B" strokeWidth={2} fill="url(#raisedGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#202925]">Funding by Category</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Approved capital allocated per hardware vertical
            </p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: '#F6F7F3' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E8E2',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [
                    formatCurrency(Number(value), workspace.currency),
                    'Capital Raised',
                  ]}
                />
                <Bar dataKey="raised" fill="#32836B" radius={[5, 5, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-[#E3E8E2] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#202925]">Category Allocation</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">Progress toward vertical target</p>
          </div>
          <div className="space-y-3.5 mt-4">
            {categoryBreakdown.map((row) => (
              <div key={row.category}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-[#202925] truncate pr-2">{row.category}</span>
                  <span className="font-mono tabular-nums text-[#5F6A64] shrink-0">
                    {formatCompactCurrency(row.raised, workspace.currency)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EEF1EC] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#32836B] transition-all duration-300"
                    style={{ width: `${Math.min(100, row.fundedPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary Analytics Row */}
      <section aria-label="Launch & investment pipeline" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Launch Stage Breakdown</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Active product launches grouped by live funding milestone
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              View catalog
            </button>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageDistributionData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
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
                  formatter={(value: unknown) => [`${value} products`, 'Launches']}
                />
                <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={42}>
                  {stageDistributionData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Investment Pipeline</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Investor commitments by Owner governance status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('investments')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              Review offers
            </button>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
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
                  formatter={(value: unknown) => [`${value} offers`, 'Commitments']}
                />
                <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={42}>
                  {pipelineData.map((entry) => (
                    <Cell key={entry.stage} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Operational Section 1: Newly Launched Products Table (7 balanced columns, zero clipping) */}
      <section
        aria-labelledby="featured-launches-heading"
        className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden"
      >
        <div className="p-5 border-b border-[#E3E8E2] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 id="featured-launches-heading" className="text-base font-semibold text-[#202925]">
              Newly Launched Products
            </h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Flagship hardware launches open for direct investor participation.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter products by funding stage"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg"
          >
            {STAGE_FILTERS.map((opt) => {
              const active = stageFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStageFilter(opt.id)}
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

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3E8E2] bg-[#FAFBF9] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">Product & SKU</th>
                <th className="py-3 px-3 text-right">Retail Price</th>
                <th className="py-3 px-3 text-right">Raised / Target</th>
                <th className="py-3 px-3">Funding Status</th>
                <th className="py-3 px-3 text-right">Min Ticket</th>
                <th className="py-3 px-3 text-right">Est. ROI</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2] text-xs">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-[#F6F7F3]/80 transition-colors">
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(p.id)}
                          className="font-medium text-[#202925] hover:text-[#32836B] text-left truncate block max-w-[235px]"
                        >
                          {p.name}
                        </button>
                        <p className="text-[11px] text-[#5F6A64] truncate">
                          <span className="font-mono">{p.sku}</span> · {p.categoryName}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#202925] whitespace-nowrap">
                    {formatCurrency(p.retailPrice, workspace.currency)}
                  </td>

                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <div className="font-mono tabular-nums text-[#202925] font-medium">
                      {formatCompactCurrency(p.approvedRaised, workspace.currency)}{' '}
                      <span className="text-[#78827C] font-normal">
                        / {formatCompactCurrency(p.fundingTarget, workspace.currency)}
                      </span>
                    </div>
                    <div className="w-24 h-1.5 rounded-full bg-[#EEF1EC] overflow-hidden ml-auto mt-1">
                      <div
                        className="h-full rounded-full bg-[#32836B]"
                        style={{ width: `${Math.min(100, p.fundingPct)}%` }}
                      />
                    </div>
                  </td>

                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#5F6A64] whitespace-nowrap">
                    {formatCurrency(p.minTicket, workspace.currency)}
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#286C58] font-medium whitespace-nowrap">
                    {p.projectedRoiPct}%
                  </td>

                  <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(p.id)}
                        title="View product details"
                        aria-label={`View details for ${p.name}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] text-[#5F6A64] hover:text-[#202925] hover:bg-white transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenInvest(p.id)}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors"
                      >
                        <HandCoins className="w-3.5 h-3.5" />
                        Invest
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-[#E3E8E2]">
          {filteredProducts.map((p) => (
            <div key={p.id} className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(p.id)}
                    className="text-sm font-medium text-[#202925] text-left leading-snug"
                  >
                    {p.name}
                  </button>
                  <p className="text-[11px] text-[#5F6A64] mt-0.5">
                    <span className="font-mono">{p.sku}</span> · {p.categoryName}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#202925] shrink-0">
                  {formatCurrency(p.retailPrice, workspace.currency)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                <span className="font-mono text-xs text-[#5F6A64]">
                  {formatCompactCurrency(p.approvedRaised, workspace.currency)} /{' '}
                  {formatCompactCurrency(p.fundingTarget, workspace.currency)}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectProduct(p.id)}
                  className="flex-1 h-9 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInvest(p.id)}
                  className="flex-1 h-9 rounded-lg bg-[#32836B] text-white text-xs font-medium"
                >
                  Invest Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Operational Sections 2 & 3: Pending Investment Approvals + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E3E8E2] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#202925]">Pending Investment Approvals</h2>
              <p className="text-xs text-[#5F6A64] mt-0.5">
                Owner sign-off required before investor allocations close
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('investments')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          {pendingOffers.length === 0 ? (
            <div className="px-5 py-10 text-center flex-1 flex flex-col justify-center">
              <CheckCircle2 className="w-6 h-6 text-[#32836B] mx-auto mb-2 stroke-[1.75]" />
              <p className="text-xs font-medium text-[#202925]">No investor offers awaiting approval</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E3E8E2]">
              {pendingOffers.map((inv) => {
                const prod = productMap.get(inv.productId);
                return (
                  <li
                    key={inv.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F7F3]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#202925] truncate">
                        {prod?.name ?? 'Product Launch'}
                      </p>
                      <p className="text-[11px] text-[#5F6A64] font-mono tabular-nums mt-0.5 truncate">
                        {formatCurrency(inv.amount, workspace.currency)} · {inv.investorName} ·{' '}
                        {formatInstrument(inv.instrument)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => handleApprove(inv.id)}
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
                <strong className="font-semibold text-[#32836B]">
                  {investments.filter((i) => i.status === 'approved').length}
                </strong>{' '}
                funded tranches
              </span>
              <span aria-hidden="true" className="text-[#C6CFC8]">·</span>
              <span>
                <strong className="font-semibold text-[#202925]">{metrics.uniqueInvestors}</strong>{' '}
                active investors
              </span>
            </div>
            <span className="text-[11px] text-[#78827C]">
              Owner-verified capital allocation
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E3E8E2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#32836B]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-[#202925]">Recent Launch Activity</h2>
                <p className="text-xs text-[#5F6A64] mt-0.5">
                  Latest investor commitments, approvals, and product launches
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('portfolio')}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58] whitespace-nowrap"
            >
              View ledger
            </button>
          </div>

          <ul className="divide-y divide-[#E3E8E2]">
            {activities.slice(0, 5).map((act) => (
              <li
                key={act.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[#F6F7F3]/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#202925] truncate">{act.summary}</p>
                  <p className="text-[11px] text-[#5F6A64] mt-0.5 capitalize">
                    {act.actorName} ({act.actorRole})
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {act.amountDelta ? (
                    <span className="font-mono font-semibold tabular-nums block text-[#286C58]">
                      +{formatCompactCurrency(act.amountDelta, workspace.currency)}
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-[#5F6A64] block">Launch</span>
                  )}
                  <span className="font-mono text-[10px] text-[#78827C]">
                    {act.createdAt.slice(0, 10)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
