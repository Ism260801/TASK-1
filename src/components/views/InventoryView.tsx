import { useMemo, useState } from 'react';
import { PackagePlus, SlidersHorizontal } from 'lucide-react';
import type {
  EnrichedBatch,
  Product,
  StockMovement,
  Store,
} from '../../types/inventory';
import { addDaysToDateString, formatCurrency } from '../../domain/intelligence';
import { ProductImage } from '../ui/ProductImage';
import { UrgencyIndicator } from '../ui/UrgencyIndicator';
import { ModalShell } from '../ui/ModalShell';

interface InventoryViewProps {
  store: Store;
  products: Product[];
  enrichedBatches: EnrichedBatch[];
  movements: StockMovement[];
  receiveModalOpen: boolean;
  defaultProductId?: string | null;
  onCloseReceiveModal: () => void;
  onOpenReceiveModal: () => void;
  onCreateBatch: (payload: {
    productId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: string;
  }) => Promise<void>;
  onQuickAdjust: (batch: EnrichedBatch) => void;
}

export function InventoryView({
  store,
  products,
  enrichedBatches,
  movements,
  receiveModalOpen,
  defaultProductId,
  onCloseReceiveModal,
  onOpenReceiveModal,
  onCreateBatch,
  onQuickAdjust,
}: InventoryViewProps) {
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'resolved' | 'depleted'>('active');
  const [productId, setProductId] = useState(defaultProductId || products[0]?.id || '');
  const [batchNumber, setBatchNumber] = useState(`LOT-${Math.floor(1000 + Math.random() * 9000)}`);
  const [quantity, setQuantity] = useState('24');
  const [expiryDate, setExpiryDate] = useState(addDaysToDateString(new Date(), 10));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredBatches = useMemo(() => {
    if (statusFilter === 'all') return enrichedBatches;
    return enrichedBatches.filter((b) => b.status === statusFilter);
  }, [enrichedBatches, statusFilter]);

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedQty = Number(quantity);
    const chosenProductId = productId || products[0]?.id;
    if (!chosenProductId) {
      setFormError('Select a product.');
      return;
    }
    if (!batchNumber.trim() || batchNumber.trim().length < 2) {
      setFormError('Enter a valid batch number.');
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      setFormError('Quantity must be a positive whole number.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      setFormError('Select a valid expiry date.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateBatch({
        productId: chosenProductId,
        batchNumber: batchNumber.trim(),
        quantity: parsedQty,
        expiryDate,
      });
      setBatchNumber(`LOT-${Math.floor(1000 + Math.random() * 9000)}`);
      setQuantity('24');
      onCloseReceiveModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save batch');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Inventory & Batch Ledger
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Track lot-level stock quantities, shelf arrival dates, expiry windows, and audit movements.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReceiveModal}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <PackagePlus className="w-3.5 h-3.5" />
          Receive New Batch
        </button>
      </div>

      {/* Status filter */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E8E2] rounded-lg w-fit">
        {(['active', 'all', 'depleted', 'resolved'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
              statusFilter === status
                ? 'bg-[#172B27] text-white'
                : 'text-[#5F6A64] hover:text-[#202925]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Batches Table */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">Product</th>
                <th className="py-3 px-3">Batch Number</th>
                <th className="py-3 px-3">Received</th>
                <th className="py-3 px-3">Expiry Date</th>
                <th className="py-3 px-3">Urgency</th>
                <th className="py-3 px-3 text-right">Stock</th>
                <th className="py-3 px-3 text-right">Retail Value</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2] text-xs">
              {filteredBatches.map((b) => (
                <tr key={b.id} className="hover:bg-[#F6F7F3]/70 transition-colors">
                  <td className="py-3 pl-5 pr-3">
                    <div className="flex items-center gap-3">
                      <ProductImage src={b.product.imageUrl} alt={b.product.name} size="sm" />
                      <div>
                        <p className="font-medium text-[#202925]">{b.product.name}</p>
                        <p className="font-mono text-[11px] text-[#5F6A64]">{b.product.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono font-medium text-[#202925]">{b.batchNumber}</td>
                  <td className="py-3 px-3 font-mono text-[#5F6A64]">{b.receivedDate}</td>
                  <td className="py-3 px-3 font-mono text-[#202925]">{b.expiryDate}</td>
                  <td className="py-3 px-3">
                    <UrgencyIndicator urgency={b.urgency} daysRemaining={b.daysRemaining} />
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                    {b.quantity}{' '}
                    <span className="text-[#78827C] font-sans">/ {b.initialQuantity}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                    {formatCurrency(b.stockValue, store.currency)}
                  </td>
                  <td className="py-3 px-3 capitalize text-[#5F6A64]">{b.status}</td>
                  <td className="py-3 pl-3 pr-5 text-right">
                    <button
                      type="button"
                      onClick={() => onQuickAdjust(b)}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E3E8E2] text-[#202925] hover:bg-white text-xs font-medium transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#32836B]" />
                      Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Stock Movements */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8E2]">
          <h2 className="text-sm font-semibold text-[#202925]">Recent Stock Adjustments & Movements</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-2.5 pl-5 pr-3">Date</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Reason</th>
                <th className="py-2.5 px-3">Recorded By</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2]">
              {movements.slice(0, 12).map((m) => {
                const prod = productMap.get(m.productId);
                return (
                  <tr key={m.id} className="hover:bg-[#F6F7F3]/60">
                    <td className="py-2.5 pl-5 pr-3 font-mono text-[#5F6A64] whitespace-nowrap">
                      {m.createdAt.slice(0, 10)}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#202925]">
                      {prod?.name ?? 'Removed SKU'}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-[#5F6A64]">
                      {m.type.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-3 text-[#5F6A64]">{m.reason}</td>
                    <td className="py-2.5 px-3 text-[#5F6A64]">{m.performedBy}</td>
                    <td
                      className={`py-2.5 pl-3 pr-5 text-right font-mono font-semibold tabular-nums ${
                        m.quantityDelta > 0 ? 'text-[#286C58]' : 'text-[#202925]'
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receive Batch Modal */}
      <ModalShell
        open={receiveModalOpen}
        onClose={onCloseReceiveModal}
        title="Receive Inventory Batch"
        subtitle="Log incoming delivery lot and shelf expiry date"
        titleId="receive-batch-title"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleReceiveSubmit} className="p-6 space-y-4">
              {formError && (
                <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label htmlFor="recv-prod" className="block text-xs font-medium text-[#202925] mb-1">
                  Product *
                </label>
                <select
                  id="recv-prod"
                  value={productId || products[0]?.id || ''}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="recv-lot" className="block text-xs font-medium text-[#202925] mb-1">
                    Batch Number *
                  </label>
                  <input
                    id="recv-lot"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="recv-qty" className="block text-xs font-medium text-[#202925] mb-1">
                    Quantity *
                  </label>
                  <input
                    id="recv-qty"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="recv-exp" className="block text-xs font-medium text-[#202925] mb-1">
                  Expiry Date *
                </label>
                <input
                  id="recv-exp"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-[#E3E8E2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCloseReceiveModal}
                  className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
                >
                  {submitting ? 'Logging...' : 'Save Batch'}
                </button>
              </div>
        </form>
      </ModalShell>
    </div>
  );
}
