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
import { CheckCircle2, DollarSign, Leaf, Plus, Tag } from 'lucide-react';
import type {
  Category,
  DiscountRecommendation,
  EnrichedBatch,
  Product,
  SalesRecord,
  Store,
} from '../../types/inventory';
import { formatCurrency } from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';

interface SalesPerformanceViewProps {
  store: Store;
  categories: Category[];
  products: Product[];
  enrichedBatches: EnrichedBatch[];
  recommendations: DiscountRecommendation[];
  sales: SalesRecord[];
  recordSaleOpen: boolean;
  onCloseRecordSale: () => void;
  onOpenRecordSale: () => void;
  onRecordSale: (payload: {
    batchId: string;
    quantitySold: number;
    recommendationId?: string;
  }) => Promise<void>;
}

export function SalesPerformanceView({
  store,
  categories,
  products,
  enrichedBatches,
  recommendations,
  sales,
  recordSaleOpen,
  onCloseRecordSale,
  onOpenRecordSale,
  onRecordSale,
}: SalesPerformanceViewProps) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateWindow, setDateWindow] = useState<'all' | '7d' | '30d'>('all');
  const [saleBatchId, setSaleBatchId] = useState('');
  const [saleQty, setSaleQty] = useState('3');
  const [saleError, setSaleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const activeSellableBatches = useMemo(
    () => enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0 && b.urgency !== 'expired'),
    [enrichedBatches]
  );

  const filteredSales = useMemo(() => {
    const now = Date.now();
    return sales.filter((s) => {
      const prod = productMap.get(s.productId);
      if (categoryFilter !== 'all' && prod?.categoryId !== categoryFilter) return false;
      if (dateWindow !== 'all') {
        const diffDays = (now - new Date(s.soldAt).getTime()) / 86_400_000;
        if (dateWindow === '7d' && diffDays > 7) return false;
        if (dateWindow === '30d' && diffDays > 30) return false;
      }
      return true;
    });
  }, [sales, productMap, categoryFilter, dateWindow]);

  const summary = useMemo(() => {
    let actualRecoveredRevenue = 0;
    let estimatedLossAvoided = 0;
    let unitsSoldDiscounted = 0;
    let standardRevenue = 0;

    for (const s of filteredSales) {
      if (s.isDiscounted) {
        actualRecoveredRevenue += s.revenue;
        estimatedLossAvoided += s.estimatedLossAvoided;
        unitsSoldDiscounted += s.quantitySold;
      } else {
        standardRevenue += s.revenue;
      }
    }

    const approvedCount = recommendations.filter(
      (r) => r.status === 'approved' || r.status === 'published'
    ).length;
    const publishedCount = recommendations.filter((r) => r.status === 'published').length;

    return {
      actualRecoveredRevenue: Number(actualRecoveredRevenue.toFixed(2)),
      estimatedLossAvoided: Number(estimatedLossAvoided.toFixed(2)),
      unitsSoldDiscounted,
      standardRevenue: Number(standardRevenue.toFixed(2)),
      approvedCount,
      publishedCount,
    };
  }, [filteredSales, recommendations]);

  const categoryChartData = useMemo(() => {
    return categories.map((cat) => {
      const catSales = filteredSales.filter((s) => productMap.get(s.productId)?.categoryId === cat.id);
      const recovered = Number(
        catSales
          .filter((s) => s.isDiscounted)
          .reduce((sum, s) => sum + s.revenue, 0)
          .toFixed(2)
      );
      const avoided = Number(
        catSales
          .filter((s) => s.isDiscounted)
          .reduce((sum, s) => sum + s.estimatedLossAvoided, 0)
          .toFixed(2)
      );
      return {
        category: cat.name.split(' ')[0],
        recovered,
        avoided,
      };
    });
  }, [categories, filteredSales, productMap]);

  const selectedBatch = activeSellableBatches.find(
    (b) => b.id === (saleBatchId || activeSellableBatches[0]?.id)
  );
  const activePublishedForBatch = selectedBatch
    ? recommendations.find((r) => r.batchId === selectedBatch.id && r.status === 'published')
    : undefined;

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaleError(null);
    if (!selectedBatch) {
      setSaleError('No active non-expired batch available to record a sale.');
      return;
    }
    const qty = Number(saleQty);
    if (!Number.isInteger(qty) || qty <= 0 || qty > selectedBatch.quantity) {
      setSaleError(`Enter a whole number between 1 and ${selectedBatch.quantity}.`);
      return;
    }
    setSaving(true);
    try {
      await onRecordSale({
        batchId: selectedBatch.id,
        quantitySold: qty,
        recommendationId: activePublishedForBatch?.id,
      });
      setSaleQty('3');
      onCloseRecordSale();
    } catch (err) {
      setSaleError(err instanceof Error ? err.message : 'Unable to record sale');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Sales & Recovery Performance
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Separates actual cash revenue recovered from discounted sell-through against estimated retail loss avoided.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dateWindow}
            onChange={(e) => setDateWindow(e.target.value as 'all' | '7d' | '30d')}
            aria-label="Filter by date range"
            className="h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="all">All Recorded Dates</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenRecordSale}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Record Sale
          </button>
        </div>
      </div>

      {/* Distinct Actual vs Estimated KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Actual Revenue Recovered</span>
            <DollarSign className="w-4 h-4 text-[#32836B]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#32836B] mt-3">
            {formatCurrency(summary.actualRecoveredRevenue, store.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            Realized register receipts from discounted batches
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Est. Inventory Loss Avoided</span>
            <Leaf className="w-4 h-4 text-[#172B27]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#172B27] mt-3">
            {formatCurrency(summary.estimatedLossAvoided, store.currency)}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            Estimated full retail value prevented from spoilage
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Units Sold via Discounts</span>
            <Tag className="w-4 h-4 text-[#78827C]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#202925] mt-3">
            {summary.unitsSoldDiscounted}
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            Clearance sell-through across filtered records
          </p>
        </div>

        <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5F6A64]">Offers Approved / Published</span>
            <CheckCircle2 className="w-4 h-4 text-[#32836B]" />
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#202925] mt-3">
            {summary.approvedCount}{' '}
            <span className="text-sm font-normal text-[#78827C]">/ {summary.publishedCount} live</span>
          </p>
          <p className="text-xs text-[#5F6A64] mt-1.5">
            100% owner-authorized before publishing
          </p>
        </div>
      </div>

      {/* Chart: Actual Recovered vs Estimated Loss Avoided */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-[#202925]">
            Discount Recovery by Category (Actual Revenue vs. Estimated Loss Avoided)
          </h2>
          <p className="text-xs text-[#5F6A64] mt-0.5">
            Direct comparison of cash recovered at markdown price against full retail value protected.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E8E2" vertical={false} />
              <XAxis
                dataKey="category"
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
                formatter={(value: unknown, name?: string | number) => [
                  formatCurrency(Number(value), store.currency),
                  name === 'recovered' ? 'Actual Recovered Revenue' : 'Estimated Loss Avoided',
                ]}
              />
              <Bar dataKey="recovered" fill="#32836B" radius={[5, 5, 0, 0]} maxBarSize={32} />
              <Bar dataKey="avoided" fill="#A8C9B5" radius={[5, 5, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sales Ledger */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8E2]">
          <h2 className="text-sm font-semibold text-[#202925]">Recorded Sales Ledger</h2>
        </div>
        {filteredSales.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-[#5F6A64]">
            No sales records match the current filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead>
                <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Sale Type</th>
                  <th className="py-3 px-3 text-right">Qty</th>
                  <th className="py-3 px-3 text-right">Sold Price</th>
                  <th className="py-3 px-3 text-right">Actual Revenue</th>
                  <th className="py-3 pl-3 pr-5 text-right">Est. Loss Avoided</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8E2]">
                {filteredSales.map((s) => {
                  const prod = productMap.get(s.productId);
                  return (
                    <tr key={s.id} className="hover:bg-[#F6F7F3]/70">
                      <td className="py-3 pl-5 pr-3 font-mono text-[#5F6A64]">
                        {s.soldAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#202925]">
                        {prod?.name ?? 'Product'}
                      </td>
                      <td className="py-3 px-3 text-[#5F6A64]">
                        {prod ? categoryMap.get(prod.categoryId) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-medium ${
                            s.isDiscounted ? 'text-[#286C58]' : 'text-[#5F6A64]'
                          }`}
                        >
                          {s.isDiscounted ? 'Published Discount' : 'Standard Retail'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                        {s.quantitySold}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5F6A64]">
                        {formatCurrency(s.soldUnitPrice, store.currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#202925]">
                        {formatCurrency(s.revenue, store.currency)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-[#32836B]">
                        {s.isDiscounted
                          ? formatCurrency(s.estimatedLossAvoided, store.currency)
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Sale Modal */}
      <ModalShell
        open={recordSaleOpen}
        onClose={onCloseRecordSale}
        title="Record Batch Sale"
        subtitle="Deduct active stock and log recovered revenue"
        titleId="record-sale-title"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordSubmit} className="p-6 space-y-4">
              {saleError && (
                <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
                  {saleError}
                </p>
              )}

              <div>
                <label htmlFor="sale-batch" className="block text-xs font-medium text-[#202925] mb-1">
                  Active Batch *
                </label>
                <select
                  id="sale-batch"
                  value={selectedBatch?.id ?? ''}
                  onChange={(e) => setSaleBatchId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
                >
                  {activeSellableBatches.map((b) => {
                    const pub = recommendations.find(
                      (r) => r.batchId === b.id && r.status === 'published'
                    );
                    return (
                      <option key={b.id} value={b.id}>
                        {b.product.name} ({b.batchNumber}) — {b.quantity} left
                        {pub ? ` · ${pub.recommendedDiscountPct}% Live Offer` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="sale-qty" className="block text-xs font-medium text-[#202925] mb-1">
                  Quantity Sold *
                </label>
                <input
                  id="sale-qty"
                  type="number"
                  min={1}
                  max={selectedBatch?.quantity ?? 1}
                  value={saleQty}
                  onChange={(e) => setSaleQty(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
                />
              </div>

              {selectedBatch && (
                <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg p-3.5 text-xs space-y-1">
                  <p className="font-medium text-[#202925]">
                    {activePublishedForBatch
                      ? `Published ${activePublishedForBatch.recommendedDiscountPct}% offer will apply`
                      : 'Standard retail price will apply'}
                  </p>
                  <p className="text-[#5F6A64] font-mono tabular-nums">
                    Unit price:{' '}
                    {formatCurrency(
                      activePublishedForBatch
                        ? activePublishedForBatch.proposedPrice
                        : selectedBatch.product.sellingPrice,
                      store.currency
                    )}
                  </p>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCloseRecordSale}
                  className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Record Sale'}
                </button>
              </div>
        </form>
      </ModalShell>
    </div>
  );
}
