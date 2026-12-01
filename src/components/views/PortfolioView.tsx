import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Briefcase, Clock, DollarSign, HandCoins, TrendingUp } from 'lucide-react';
import type {
  Category,
  EnrichedProduct,
  InvestmentOffer,
  UserProfile,
  Workspace,
} from '../../types/inventory';
import { formatCurrency } from '../../domain/intelligence';
import { InvestmentStatusBadge, formatInstrument } from '../ui/UrgencyIndicator';

interface PortfolioViewProps {
  workspace: Workspace;
  user: UserProfile;
  categories: Category[];
  enrichedProducts: EnrichedProduct[];
  investments: InvestmentOffer[];
  onOpenInvest: () => void;
}

export function PortfolioView({
  workspace,
  user,
  categories,
  enrichedProducts,
  investments,
  onOpenInvest,
}: PortfolioViewProps) {
  const [scope, setScope] = useState<'mine' | 'all'>(user.role === 'investor' ? 'mine' : 'all');

  const productMap = useMemo(
    () => new Map(enrichedProducts.map((p) => [p.id, p])),
    [enrichedProducts]
  );

  const visibleInvestments = useMemo(() => {
    if (scope === 'mine' && user.role === 'investor') {
      return investments.filter((i) => i.investorId === user.id);
    }
    return investments;
  }, [investments, scope, user]);

  const totals = useMemo(() => {
    const approved = visibleInvestments.filter((i) => i.status === 'approved');
    const pending = visibleInvestments.filter((i) => i.status === 'pending');
    return {
      approvedAmount: approved.reduce((sum, i) => sum + i.amount, 0),
      pendingAmount: pending.reduce((sum, i) => sum + i.amount, 0),
      projectedReturn: approved.reduce((sum, i) => sum + i.projectedAnnualReturn, 0),
      backedProducts: new Set(approved.map((i) => i.productId)).size,
    };
  }, [visibleInvestments]);

  const categoryChart = useMemo(() => {
    return categories.map((cat) => {
      const catInvs = visibleInvestments.filter(
        (inv) => productMap.get(inv.productId)?.categoryId === cat.id && inv.status !== 'declined'
      );
      return {
        category: cat.name.split(' ')[0],
        approved: catInvs
          .filter((i) => i.status === 'approved')
          .reduce((sum, i) => sum + i.amount, 0),
        pending: catInvs
          .filter((i) => i.status === 'pending')
          .reduce((sum, i) => sum + i.amount, 0),
      };
    });
  }, [categories, visibleInvestments, productMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            {user.role === 'investor' ? 'Investor Portfolio & Ledger' : 'Investor Cap Table & Ledger'}
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Track approved allocations, pending commitments, and projected annual yield across
            newly launched hardware products.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {user.role === 'investor' && (
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E8E2] rounded-lg">
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  scope === 'mine' ? 'bg-[#172B27] text-white' : 'text-[#5F6A64]'
                }`}
              >
                My Investments
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  scope === 'all' ? 'bg-[#172B27] text-white' : 'text-[#5F6A64]'
                }`}
              >
                All Deals
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenInvest}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <HandCoins className="w-3.5 h-3.5" />
            New Investment
          </button>
        </div>
      </div>

      {/* Portfolio KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Approved Capital</span>
            <DollarSign className="w-4 h-4 text-[#32836B]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#32836B] mt-3">
            {formatCurrency(totals.approvedAmount, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">Owner-verified active allocations</p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Pending Review</span>
            <Clock className="w-4 h-4 text-[#B57214]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#202925] mt-3">
            {formatCurrency(totals.pendingAmount, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">Awaiting Product Owner sign-off</p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Est. Annual Yield</span>
            <TrendingUp className="w-4 h-4 text-[#172B27]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#172B27] mt-3">
            {formatCurrency(totals.projectedReturn, workspace.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">Projected annual return (sample estimate)</p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Backed Products</span>
            <Briefcase className="w-4 h-4 text-[#5F6A64]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#202925] mt-3">
            {totals.backedProducts}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">Distinct hardware launches funded</p>
        </div>
      </div>

      {/* Category Exposure Chart */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#202925]">
            Allocation by Hardware Category (Approved vs. Pending)
          </h2>
          <p className="text-xs text-[#5F6A64] mt-0.5">
            Distribution of committed capital across Smart TVs, Monitors, Audio, and Smart Home.
          </p>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChart} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
              <XAxis dataKey="category" tick={{ fill: '#5F6A64', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  name === 'approved' ? 'Approved Capital' : 'Pending Review',
                ]}
              />
              <Bar dataKey="approved" fill="#32836B" radius={[5, 5, 0, 0]} maxBarSize={34} />
              <Bar dataKey="pending" fill="#E9A23B" radius={[5, 5, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Investment Ledger */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8E2]">
          <h2 className="text-sm font-semibold text-[#202925]">Investment Transaction Ledger</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">Date</th>
                <th className="py-3 px-3">Product</th>
                <th className="py-3 px-3">Investor</th>
                <th className="py-3 px-3">Instrument</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3 text-right">Est. Share</th>
                <th className="py-3 pl-3 pr-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2]">
              {visibleInvestments.map((inv) => {
                const prod = productMap.get(inv.productId);
                return (
                  <tr key={inv.id} className="hover:bg-[#F6F7F3]/70">
                    <td className="py-3 pl-5 pr-3 font-mono text-[#5F6A64]">
                      {inv.createdAt.slice(0, 10)}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#202925]">
                      {prod?.name ?? 'Product'}
                    </td>
                    <td className="py-3 px-3 text-[#5F6A64]">
                      {inv.investorName}{' '}
                      <span className="text-[#78827C]">· {inv.investorOrg}</span>
                    </td>
                    <td className="py-3 px-3 text-[#5F6A64]">{formatInstrument(inv.instrument)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#202925]">
                      {formatCurrency(inv.amount, workspace.currency)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#32836B]">
                      {inv.estimatedSharePct}%
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <InvestmentStatusBadge status={inv.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
