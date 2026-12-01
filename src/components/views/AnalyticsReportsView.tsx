import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type {
  Category,
  EnrichedProduct,
  InvestmentOffer,
  Workspace,
} from '../../types/inventory';
import { computeCategoryBreakdown, formatCurrency } from '../../domain/intelligence';

interface AnalyticsReportsViewProps {
  workspace: Workspace;
  categories: Category[];
  enrichedProducts: EnrichedProduct[];
  investments: InvestmentOffer[];
  onExportCsv: () => void;
}

export function AnalyticsReportsView({
  workspace,
  categories,
  enrichedProducts,
  investments,
  onExportCsv,
}: AnalyticsReportsViewProps) {
  const categoryData = useMemo(
    () => computeCategoryBreakdown(enrichedProducts, categories),
    [enrichedProducts, categories]
  );

  const productFundingData = useMemo(
    () =>
      enrichedProducts.map((p) => ({
        sku: p.sku,
        name: p.name,
        raised: p.approvedRaised,
        remaining: p.remainingAmount,
      })),
    [enrichedProducts]
  );

  const summary = useMemo(() => {
    const totalTarget = enrichedProducts.reduce((s, p) => s + p.fundingTarget, 0);
    const totalRaised = enrichedProducts.reduce((s, p) => s + p.approvedRaised, 0);
    const approvedCount = investments.filter((i) => i.status === 'approved').length;
    const avgTicket = approvedCount > 0 ? Math.round(totalRaised / approvedCount) : 0;
    return { totalTarget, totalRaised, approvedCount, avgTicket };
  }, [enrichedProducts, investments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Analytics & Reports
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Capital efficiency, funding completion rates, and exportable launch reports for{' '}
            {workspace.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#172B27] hover:bg-[#23413B] text-white text-xs font-medium transition-colors self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export Launch Report (CSV)
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5F6A64]">Total Target Valuation Pool</span>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#202925] mt-2">
            {formatCurrency(summary.totalTarget, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1">Across {enrichedProducts.length} active launches</p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5F6A64]">Verified Capital Raised</span>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#32836B] mt-2">
            {formatCurrency(summary.totalRaised, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1">
            {summary.approvedCount} owner-approved tranches
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5F6A64]">Average Investor Ticket</span>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#172B27] mt-2">
            {formatCurrency(summary.avgTicket, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1">Across approved investor commitments</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202925]">Raised vs. Remaining by Product</h2>
          <p className="text-xs text-[#5F6A64] mt-0.5 mb-4">
            Capital raised compared against remaining target capacity per SKU.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={productFundingData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
                <XAxis dataKey="sku" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  formatter={(value: unknown, name?: string | number) => [
                    formatCurrency(Number(value), workspace.currency),
                    name === 'raised' ? 'Capital Raised' : 'Remaining Target',
                  ]}
                />
                <Bar dataKey="raised" stackId="a" fill="#32836B" radius={[0, 0, 0, 0]} maxBarSize={32} />
                <Bar dataKey="remaining" stackId="a" fill="#DDE5DF" radius={[5, 5, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202925]">Category Funding Performance</h2>
          <p className="text-xs text-[#5F6A64] mt-0.5 mb-4">
            Target pool versus approved capital raised by hardware category.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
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
                  formatter={(value: unknown, name?: string | number) => [
                    formatCurrency(Number(value), workspace.currency),
                    name === 'raised' ? 'Raised' : 'Target',
                  ]}
                />
                <Bar dataKey="raised" fill="#32836B" radius={[5, 5, 0, 0]} maxBarSize={28} />
                <Bar dataKey="target" fill="#A8C9B5" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8E2]">
          <h2 className="text-sm font-semibold text-[#202925]">Vertical Summary Report</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">Category</th>
                <th className="py-3 px-3 text-right">Products</th>
                <th className="py-3 px-3 text-right">Target Pool</th>
                <th className="py-3 px-3 text-right">Capital Raised</th>
                <th className="py-3 pl-3 pr-5 text-right">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2]">
              {categoryData.map((row) => (
                <tr key={row.category} className="hover:bg-[#F6F7F3]/70">
                  <td className="py-3 pl-5 pr-3 font-medium text-[#202925]">{row.category}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5F6A64]">
                    {row.productCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5F6A64]">
                    {formatCurrency(row.target, workspace.currency)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#32836B]">
                    {formatCurrency(row.raised, workspace.currency)}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-[#202925]">
                    {row.fundedPct}%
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
