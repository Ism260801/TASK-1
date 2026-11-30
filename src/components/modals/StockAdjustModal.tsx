import { useState } from 'react';
import type { EnrichedBatch, StockMovement } from '../../types/inventory';
import { ModalShell } from '../ui/ModalShell';

interface StockAdjustModalProps {
  batch: EnrichedBatch | null;
  onClose: () => void;
  onSubmit: (
    batchId: string,
    payload: {
      quantityDelta: number;
      type: StockMovement['type'];
      reason: string;
    }
  ) => Promise<void>;
}

export function StockAdjustModal({ batch, onClose, onSubmit }: StockAdjustModalProps) {
  const [direction, setDirection] = useState<'add' | 'remove'>('remove');
  const [amount, setAmount] = useState('2');
  const [type, setType] = useState<StockMovement['type']>('adjustment');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batch) return;
    setError(null);
    const parsed = Number(amount);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setError('Enter a positive whole number.');
      return;
    }
    const delta = direction === 'add' ? parsed : -parsed;
    if (batch.quantity + delta < 0) {
      setError(`Cannot remove more than the ${batch.quantity} available ${batch.product.unit}.`);
      return;
    }
    if (reason.trim().length < 2) {
      setError('Provide a brief audit reason for this stock adjustment.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(batch.id, {
        quantityDelta: delta,
        type,
        reason: reason.trim(),
      });
      setReason('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={Boolean(batch)}
      onClose={onClose}
      title="Adjust Batch Stock"
      subtitle={batch ? `${batch.product.name} · ${batch.batchNumber}` : undefined}
      titleId="adjust-stock-title"
    >
      {batch && (
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p className="text-xs text-[#A62F2B] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-[#5F6A64]">Current Batch Quantity</span>
            <span className="font-mono font-semibold tabular-nums text-[#202925]">
              {batch.quantity} {batch.product.unit}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg">
            <button
              type="button"
              onClick={() => setDirection('remove')}
              className={`py-2 rounded-md text-xs font-medium transition-colors ${
                direction === 'remove' ? 'bg-[#172B27] text-white' : 'text-[#5F6A64]'
              }`}
            >
              Deduct Stock (−)
            </button>
            <button
              type="button"
              onClick={() => setDirection('add')}
              className={`py-2 rounded-md text-xs font-medium transition-colors ${
                direction === 'add' ? 'bg-[#32836B] text-white' : 'text-[#5F6A64]'
              }`}
            >
              Add Stock (+)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="adj-qty" className="block text-xs font-medium text-[#202925] mb-1">
                Units
              </label>
              <input
                id="adj-qty"
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="adj-type" className="block text-xs font-medium text-[#202925] mb-1">
                Movement Type
              </label>
              <select
                id="adj-type"
                value={type}
                onChange={(e) => setType(e.target.value as StockMovement['type'])}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              >
                <option value="adjustment">Audit Adjustment</option>
                <option value="sale">Standard Sale</option>
                <option value="spoilage">Spoilage / Damage</option>
                <option value="restock">Restock Correction</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="adj-reason" className="block text-xs font-medium text-[#202925] mb-1">
              Reason *
            </label>
            <input
              id="adj-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Morning shelf count verification"
              className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925] hover:bg-[#F6F7F3] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium transition-all disabled:opacity-50"
            >
              {saving ? 'Updating...' : 'Save Adjustment'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
