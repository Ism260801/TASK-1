import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type {
  Category,
  DiscountRecommendation,
  EnrichedBatch,
  ExpiryThresholds,
  Product,
  SalesRecord,
  Store,
} from '../../types/inventory';
import {
  computeCategoryRisk,
  computeExpiryDistribution,
  computeInventoryAgeing,
  computeOverviewMetrics,
  formatCurrency,
} from '../../domain/intelligence';

interface AnalyticsReportsViewProps {
  store: Store;
  categories: Category[];
  products: Product[];
  enrichedBatches: EnrichedBatch[];
  recommendations: DiscountRecommendation[];
  sales: SalesRecord[];
  thresholds: ExpiryThresholds;
  onExportCsv: () => void;
}

export function AnalyticsReportsView({
  store,
  categories,
  products,
  enrichedBatches,
  recommendations,
  sales,
  thresholds,
  onExportCsv,
}: AnalyticsReportsViewProps) {
  const ageing = useMemo(() => computeInventoryAgeing(enrichedBatches), [enrichedBatches]);
  const expiryDist = useMemo(
    () => computeExpiryDistribution(enrichedBatches, thresholds),
    [enrichedBatches, thresholds]
  );
  const categoryRisk = useMemo(
    () => computeCategoryRisk(products, categories, enrichedBatches),
    [products, categories, enrichedBatches]
  );
  const overview = useMemo(
    () => computeOverviewMetrics(products, enrichedBatches, recommendations, sales),
    [products, enrichedBatches, recommendations, sales]
  );

  const discountEffectiveness = useMemo(() => {
    const total = recommendations.length;
    const approvedOrPub = recommendations.filter(
      (r) => r.status === 'approved' || r.status === 'published'
    ).length;
    const published = recommendations.filter((r) => r.status === 'published').length;
    const rejected = recommendations.filter((r) => r.status === 'rejected').length;
    const avgDiscount =
      total > 0
        ? (
            recommendations.reduce((s, r) => s + r.recommendedDiscountPct, 0) / total
          ).toFixed(1)
        : '0.0';
    return { total, approvedOrPub, published, rejected, avgDiscount };
  }, [recommendations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Analytics & Reports
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Inventory ageing, category risk exposure, discount effectiveness, and exportable ledger reports derived from stored records.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#172B27] hover:bg-[#213C37] text-white text-xs font-medium transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#A8C9B5]" />
          Export Inventory CSV
        </button>
      </div>

      {/* Charts: Inventory Ageing & Expiry Value Exposure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202925]">Inventory Ageing Profile</h2>
          <p className="text-xs text-[#5F6A64] mt-0.5 mb-4">
            Retail stock value grouped by days elapsed since batch receipt
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageing} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis
                  dataKey="bucket"
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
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
                    formatCurrency(Number(value), store.currency),
                    'Retail Value',
                  ]}
                />
                <Bar dataKey="value" fill="#172B27" radius={[5, 5, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202925]">Retail Value by Expiry Window</h2>
          <p className="text-xs text-[#5F6A64] mt-0.5 mb-4">
            Dollar value currently sitting in each urgency window
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expiryDist} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis
                  dataKey="band"
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5F6A64', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v}`}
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
                    formatCurrency(Number(value), store.currency),
                    'Value',
                  ]}
                />
                <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={44}>
                  {expiryDist.map((item) => (
                    <Cell key={item.key} fill={item.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Discount Effectiveness & Waste Prevention Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#202925]">Discount Governance & Effectiveness</h2>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2]">
              <p className="text-[#5F6A64]">Total Proposals Generated</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#202925] mt-1">
                {discountEffectiveness.total}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2]">
              <p className="text-[#5F6A64]">Average Markdown</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#202925] mt-1">
                {discountEffectiveness.avgDiscount}%
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2]">
              <p className="text-[#5F6A64]">Owner Approved / Published</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#32836B] mt-1">
                {discountEffectiveness.approvedOrPub} / {discountEffectiveness.published}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2]">
              <p className="text-[#5F6A64]">Owner Declined</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#5F6A64] mt-1">
                {discountEffectiveness.rejected}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#202925]">Waste Prevention Summary</h2>
          <p className="text-xs text-[#5F6A64]">
            Calculated directly from stored demonstration records for {store.name}.
          </p>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8E2]">
              <span className="text-[#5F6A64]">Units Sold Through Expiry Discounts</span>
              <span className="font-mono font-semibold tabular-nums text-[#202925]">
                {overview.unitsSavedThroughDiscounts} units
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8E2]">
              <span className="text-[#5F6A64]">Actual Revenue Recovered</span>
              <span className="font-mono font-semibold tabular-nums text-[#32836B]">
                {formatCurrency(overview.actualRecoveredRevenue, store.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8E2]">
              <span className="text-[#5F6A64]">Estimated Retail Loss Avoided</span>
              <span className="font-mono font-semibold tabular-nums text-[#172B27]">
                {formatCurrency(overview.estimatedLossAvoided, store.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[#5F6A64]">Current Value in Critical/High Risk Windows</span>
              <span className="font-mono font-semibold tabular-nums text-[#B87314]">
                {formatCurrency(overview.expiringSoonValue, store.currency)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category-Level Risk Table */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8E2]">
          <h2 className="text-sm font-semibold text-[#202925]">Category-Level Inventory Risk</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">Category</th>
                <th className="py-3 px-3 text-right">SKUs</th>
                <th className="py-3 px-3 text-right">Active Units</th>
                <th className="py-3 px-3 text-right">Total Value</th>
                <th className="py-3 px-3 text-right">At-Risk Value</th>
                <th className="py-3 px-3 text-right">Risk Exposure</th>
                <th className="py-3 pl-3 pr-5 text-right">Expired Units</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2]">
              {categoryRisk.map((row) => (
                <tr key={row.category} className="hover:bg-[#F6F7F3]/70">
                  <td className="py-3 pl-5 pr-3 font-medium text-[#202925]">{row.category}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5F6A64]">
                    {row.skuCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                    {row.totalUnits}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                    {formatCurrency(row.totalValue, store.currency)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#B87314]">
                    {formatCurrency(row.atRiskValue, store.currency)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#202925]">
                    {row.atRiskPct}%
                  </td>
                  <td
                    className={`py-3 pl-3 pr-5 text-right font-mono tabular-nums ${
                      row.expiredUnits > 0 ? 'text-[#B53D39] font-semibold' : 'text-[#78827C]'
                    }`}
                  >
                    {row.expiredUnits}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
