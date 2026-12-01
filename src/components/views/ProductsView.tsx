import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowUpDown,
  Edit3,
  HandCoins,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  Category,
  EnrichedProduct,
  FundingStage,
  InvestmentOffer,
  LaunchProduct,
  UserRole,
  Workspace,
} from '../../types/inventory';
import {
  addDaysToDateString,
  canManageProducts,
  formatCompactCurrency,
  formatCurrency,
  stageRank,
  toDateOnlyString,
} from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';
import { ProductImage } from '../ui/ProductImage';
import { FundingStageBadge, InvestmentStatusBadge, formatInstrument } from '../ui/UrgencyIndicator';

const IMAGE_PRESETS = [
  { label: '65" 4K OLED Smart TV', url: '/src/assets/images/launch_oled_tv_1796144742793.jpg' },
  { label: '32" 6K Pro Studio Monitor', url: '/src/assets/images/launch_studio_monitor_1796144744070.jpg' },
  { label: 'Spatial ANC Headphones', url: '/src/assets/images/launch_anc_headphones_1796144746486.jpg' },
  { label: '4K Laser Projector', url: '/src/assets/images/launch_laser_projector_1796144908739.jpg' },
  { label: 'Smart Hub & Keyboard', url: '/src/assets/images/launch_smart_hub_1796144909819.jpg' },
];

const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().min(2, 'SKU is required'),
  categoryId: z.string().min(1, 'Category is required'),
  manufacturer: z.string().trim().min(2, 'Brand / manufacturer is required'),
  tagline: z.string().trim().min(4, 'Launch tagline is required'),
  specs: z.string().trim().min(3, 'Specifications are required'),
  manufacturingCost: z.number().positive('Must be > 0'),
  retailPrice: z.number().positive('Must be > 0'),
  plannedUnits: z.number().int().positive('Must be > 0'),
  fundingTarget: z.number().positive('Must be > 0'),
  minTicket: z.number().positive('Must be > 0'),
  equityOfferedPct: z.number().min(0.5).max(80),
  projectedRoiPct: z.number().min(1).max(200),
  launchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  fundingDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  imageUrl: z.string().optional(),
});

type ProductFormValues = z.infer<typeof productFormSchema>;

interface ProductsViewProps {
  workspace: Workspace;
  userRole: UserRole;
  categories: Category[];
  enrichedProducts: EnrichedProduct[];
  investments: InvestmentOffer[];
  selectedProductId: string | null;
  modalOpen: boolean;
  onCloseModal: () => void;
  onOpenCreateModal: () => void;
  onSelectProduct: (id: string | null) => void;
  onOpenInvest: (productId: string) => void;
  onCreateProduct: (payload: Omit<LaunchProduct, 'id' | 'createdAt' | 'manualDraft'>) => Promise<void>;
  onUpdateProduct: (
    id: string,
    payload: Partial<Omit<LaunchProduct, 'id' | 'createdAt'>>
  ) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

export function ProductsView({
  workspace,
  userRole,
  categories,
  enrichedProducts,
  investments,
  selectedProductId,
  modalOpen,
  onCloseModal,
  onOpenCreateModal,
  onSelectProduct,
  onOpenInvest,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState<'all' | FundingStage>('all');
  const [sortBy, setSortBy] = useState<'stage' | 'funding' | 'price' | 'name'>('stage');
  const [editingProduct, setEditingProduct] = useState<EnrichedProduct | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const isOwner = canManageProducts(userRole);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: '',
      sku: '',
      categoryId: categories[0]?.id ?? 'cat-tv',
      manufacturer: '',
      tagline: '',
      specs: '',
      manufacturingCost: 450,
      retailPrice: 999,
      plannedUnits: 1000,
      fundingTarget: 150000,
      minTicket: 2500,
      equityOfferedPct: 10,
      projectedRoiPct: 24,
      launchDate: toDateOnlyString(new Date()),
      fundingDeadline: addDaysToDateString(new Date(), 30),
      imageUrl: IMAGE_PRESETS[0].url,
    },
  });

  useEffect(() => {
    if (!modalOpen) return;
    setFormError(null);
    if (editingProduct) {
      form.reset({
        name: editingProduct.name,
        sku: editingProduct.sku,
        categoryId: editingProduct.categoryId,
        manufacturer: editingProduct.manufacturer,
        tagline: editingProduct.tagline,
        specs: editingProduct.specs,
        manufacturingCost: editingProduct.manufacturingCost,
        retailPrice: editingProduct.retailPrice,
        plannedUnits: editingProduct.plannedUnits,
        fundingTarget: editingProduct.fundingTarget,
        minTicket: editingProduct.minTicket,
        equityOfferedPct: editingProduct.equityOfferedPct,
        projectedRoiPct: editingProduct.projectedRoiPct,
        launchDate: editingProduct.launchDate,
        fundingDeadline: editingProduct.fundingDeadline,
        imageUrl: editingProduct.imageUrl,
      });
    } else {
      form.reset({
        name: '',
        sku: `NEW-${Math.floor(1000 + Math.random() * 9000)}`,
        categoryId: categories[0]?.id ?? 'cat-tv',
        manufacturer: '',
        tagline: '',
        specs: '',
        manufacturingCost: 450,
        retailPrice: 999,
        plannedUnits: 1000,
        fundingTarget: 150000,
        minTicket: 2500,
        equityOfferedPct: 10,
        projectedRoiPct: 24,
        launchDate: toDateOnlyString(new Date()),
        fundingDeadline: addDaysToDateString(new Date(), 30),
        imageUrl: IMAGE_PRESETS[0].url,
      });
    }
  }, [modalOpen, editingProduct, categories, form]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedProducts
      .filter((p) => {
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        if (stageFilter !== 'all' && p.stage !== stageFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.manufacturer.toLowerCase().includes(q) ||
          p.specs.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'funding') return b.fundingPct - a.fundingPct;
        if (sortBy === 'price') return b.retailPrice - a.retailPrice;
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        const rankDiff = stageRank(a.stage) - stageRank(b.stage);
        if (rankDiff !== 0) return rankDiff;
        return b.fundingPct - a.fundingPct;
      });
  }, [enrichedProducts, search, categoryFilter, stageFilter, sortBy]);

  const selectedProduct = useMemo(
    () => (selectedProductId ? enrichedProducts.find((p) => p.id === selectedProductId) ?? null : null),
    [selectedProductId, enrichedProducts]
  );

  const openEdit = (p: EnrichedProduct) => {
    setEditingProduct(p);
    onOpenCreateModal();
  };

  const handleCloseModal = () => {
    setEditingProduct(null);
    onCloseModal();
  };

  const onSubmit = async (values: ProductFormValues) => {
    setFormError(null);
    try {
      const payload = {
        ...values,
        imageUrl: values.imageUrl || IMAGE_PRESETS[0].url,
      };
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, payload);
      } else {
        await onCreateProduct(payload);
      }
      handleCloseModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product');
    }
  };

  const renderProductModal = () => (
    <ModalShell
      open={modalOpen}
      onClose={handleCloseModal}
      title={editingProduct ? 'Edit Launched Product' : 'Launch New Product'}
      subtitle="Configure hardware unit economics, funding target, and investor terms"
      titleId="product-modal-title"
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
        {formError && (
          <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="p-name" className="block text-xs font-medium text-[#202925] mb-1">
              Product Name *
            </label>
            <input
              id="p-name"
              placeholder='e.g., Lumina 75" MicroLED Smart TV'
              {...form.register('name')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            />
            {form.formState.errors.name && (
              <p className="text-[11px] text-[#B53D39] mt-1">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="p-sku" className="block text-xs font-medium text-[#202925] mb-1">
              Model SKU *
            </label>
            <input
              id="p-sku"
              placeholder="TV-7500"
              {...form.register('sku')}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="p-cat" className="block text-xs font-medium text-[#202925] mb-1">
              Category *
            </label>
            <select
              id="p-cat"
              {...form.register('categoryId')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="p-mfg" className="block text-xs font-medium text-[#202925] mb-1">
              Brand / Hardware Lab *
            </label>
            <input
              id="p-mfg"
              placeholder="Lumina Display Labs"
              {...form.register('manufacturer')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label htmlFor="p-tagline" className="block text-xs font-medium text-[#202925] mb-1">
              Launch Summary *
            </label>
            <input
              id="p-tagline"
              placeholder="Ultra-thin flagship display engineered for modern living rooms."
              {...form.register('tagline')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-specs" className="block text-xs font-medium text-[#202925] mb-1">
              Key Technical Specs *
            </label>
            <input
              id="p-specs"
              placeholder='75" 4K 144Hz MicroLED · Dolby Vision · 4× HDMI 2.1'
              {...form.register('specs')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="p-cost" className="block text-xs font-medium text-[#202925] mb-1">
              Mfg Cost ($) *
            </label>
            <input
              id="p-cost"
              type="number"
              step="1"
              {...form.register('manufacturingCost', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-retail" className="block text-xs font-medium text-[#202925] mb-1">
              Retail Price ($) *
            </label>
            <input
              id="p-retail"
              type="number"
              step="1"
              {...form.register('retailPrice', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-units" className="block text-xs font-medium text-[#202925] mb-1">
              Launch Batch Units *
            </label>
            <input
              id="p-units"
              type="number"
              step="50"
              {...form.register('plannedUnits', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-target" className="block text-xs font-medium text-[#202925] mb-1">
              Funding Target ($) *
            </label>
            <input
              id="p-target"
              type="number"
              step="5000"
              {...form.register('fundingTarget', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-min" className="block text-xs font-medium text-[#202925] mb-1">
              Min Ticket ($) *
            </label>
            <input
              id="p-min"
              type="number"
              step="500"
              {...form.register('minTicket', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-eq" className="block text-xs font-medium text-[#202925] mb-1">
              Equity Pool (%) *
            </label>
            <input
              id="p-eq"
              type="number"
              step="0.5"
              {...form.register('equityOfferedPct', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="p-roi" className="block text-xs font-medium text-[#202925] mb-1">
              Projected ROI (%) *
            </label>
            <input
              id="p-roi"
              type="number"
              step="1"
              {...form.register('projectedRoiPct', { valueAsNumber: true })}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-launch" className="block text-xs font-medium text-[#202925] mb-1">
              Launch Date *
            </label>
            <input
              id="p-launch"
              type="date"
              {...form.register('launchDate')}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="p-deadline" className="block text-xs font-medium text-[#202925] mb-1">
              Funding Deadline *
            </label>
            <input
              id="p-deadline"
              type="date"
              {...form.register('fundingDeadline')}
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label htmlFor="p-img" className="block text-xs font-medium text-[#202925] mb-1">
            Product Studio Visual
          </label>
          <select
            id="p-img"
            {...form.register('imageUrl')}
            className="w-full h-9 px-3 text-xs bg-white border border-[#E3E8E2] rounded-lg"
          >
            {IMAGE_PRESETS.map((preset) => (
              <option key={preset.url} value={preset.url}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-3 border-t border-[#E3E8E2] flex justify-end gap-2">
          <button
            type="button"
            onClick={handleCloseModal}
            className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
          >
            {form.formState.isSubmitting
              ? 'Saving...'
              : editingProduct
                ? 'Save Changes'
                : 'Publish Launch'}
          </button>
        </div>
      </form>
    </ModalShell>
  );

  // Detail View
  if (selectedProduct) {
    const productInvestments = investments.filter((i) => i.productId === selectedProduct.id);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectProduct(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F6A64] hover:text-[#202925] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Launched Products
          </button>

          <div className="flex items-center gap-2">
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => openEdit(selectedProduct)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-xs font-medium text-[#202925]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Launch
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedProduct.id)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D65B57]/35 bg-white hover:bg-[#FDF2F2] text-xs font-medium text-[#B53D39]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onOpenInvest(selectedProduct.id)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium shadow-xs"
            >
              <HandCoins className="w-3.5 h-3.5" />
              Invest in Product
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 space-y-4">
              <ProductImage src={selectedProduct.imageUrl} alt={selectedProduct.name} size="lg" />
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#5F6A64]">
                    {selectedProduct.sku} · {selectedProduct.categoryName}
                  </span>
                  <FundingStageBadge
                    stage={selectedProduct.stage}
                    fundingPct={selectedProduct.fundingPct}
                  />
                </div>
                <h1 className="text-xl font-semibold text-[#202925] mt-2">
                  {selectedProduct.name}
                </h1>
                <p className="text-xs text-[#5F6A64] mt-1 leading-relaxed">
                  {selectedProduct.tagline}
                </p>
              </div>

              <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg p-3.5 text-xs">
                <span className="text-[11px] font-medium text-[#78827C] block mb-1">
                  Hardware Specifications
                </span>
                <p className="text-[#202925] leading-relaxed">{selectedProduct.specs}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-lg p-3">
                  <span className="text-[#78827C] block">Retail Price</span>
                  <span className="font-mono font-semibold text-sm text-[#202925]">
                    {formatCurrency(selectedProduct.retailPrice, workspace.currency)}
                  </span>
                </div>
                <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-lg p-3">
                  <span className="text-[#78827C] block">Mfg Unit Cost</span>
                  <span className="font-mono font-semibold text-sm text-[#202925]">
                    {formatCurrency(selectedProduct.manufacturingCost, workspace.currency)}
                  </span>
                </div>
                <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-lg p-3">
                  <span className="text-[#78827C] block">Gross Margin</span>
                  <span className="font-mono font-semibold text-sm text-[#32836B]">
                    {selectedProduct.grossMarginPct}%
                  </span>
                </div>
                <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-lg p-3">
                  <span className="text-[#78827C] block">Launch Batch</span>
                  <span className="font-mono font-semibold text-sm text-[#202925]">
                    {selectedProduct.plannedUnits.toLocaleString()} units
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {/* Funding Progress Card */}
            <div className="bg-white border border-[#E3E8E2] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-[#5F6A64]">Capital Raised</span>
                  <p className="text-3xl font-semibold font-mono tabular-nums text-[#32836B] mt-1">
                    {formatCurrency(selectedProduct.approvedRaised, workspace.currency)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#5F6A64] block">Target Goal</span>
                  <span className="font-mono text-base font-semibold text-[#202925]">
                    {formatCurrency(selectedProduct.fundingTarget, workspace.currency)}
                  </span>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#EEF1EC] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#32836B] transition-all duration-300"
                  style={{ width: `${Math.min(100, selectedProduct.fundingPct)}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-[#78827C] block">Min Ticket</span>
                  <span className="font-mono font-medium text-[#202925]">
                    {formatCurrency(selectedProduct.minTicket, workspace.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[#78827C] block">Equity Pool</span>
                  <span className="font-mono font-medium text-[#202925]">
                    {selectedProduct.equityOfferedPct}%
                  </span>
                </div>
                <div>
                  <span className="text-[#78827C] block">Projected ROI</span>
                  <span className="font-mono font-medium text-[#286C58]">
                    {selectedProduct.projectedRoiPct}% / yr
                  </span>
                </div>
                <div>
                  <span className="text-[#78827C] block">Deadline</span>
                  <span className="font-mono font-medium text-[#202925]">
                    {selectedProduct.fundingDeadline}
                  </span>
                </div>
              </div>
            </div>

            {/* Investor Commitments Ledger for this product */}
            <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E3E8E2] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#32836B]" />
                  <h2 className="text-sm font-semibold text-[#202925]">
                    Investor Commitments ({productInvestments.length})
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#5F6A64]">
                  {formatCurrency(selectedProduct.pendingCommitted, workspace.currency)} pending
                </span>
              </div>
              {productInvestments.length === 0 ? (
                <p className="px-5 py-10 text-center text-xs text-[#5F6A64]">
                  No investor commitments yet. Be the first investor to back {selectedProduct.name}.
                </p>
              ) : (
                <div className="divide-y divide-[#E3E8E2]">
                  {productInvestments.map((inv) => (
                    <div
                      key={inv.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-[#202925]">
                          {inv.investorName}{' '}
                          <span className="text-[#5F6A64] font-normal">· {inv.investorOrg}</span>
                        </p>
                        <p className="text-[11px] text-[#5F6A64] mt-0.5">{inv.note}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right font-mono tabular-nums">
                          <span className="font-semibold text-[#202925] block">
                            {formatCurrency(inv.amount, workspace.currency)}
                          </span>
                          <span className="text-[11px] text-[#5F6A64]">
                            {formatInstrument(inv.instrument)} · {inv.estimatedSharePct}%
                          </span>
                        </div>
                        <InvestmentStatusBadge status={inv.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {renderProductModal()}

        <ModalShell
          open={Boolean(confirmDeleteId)}
          onClose={() => setConfirmDeleteId(null)}
          title="Remove Launched Product"
          subtitle="This deletes the product and its associated offers"
          titleId="delete-product-title"
          maxWidthClass="max-w-sm"
        >
          <div className="p-6 space-y-4">
            <p className="text-xs text-[#5F6A64] leading-relaxed">
              Are you sure you want to remove{' '}
              <strong className="text-[#202925]">{selectedProduct.name}</strong> from active
              launches?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (confirmDeleteId) {
                    await onDeleteProduct(confirmDeleteId);
                    setConfirmDeleteId(null);
                  }
                }}
                className="h-9 px-4 rounded-lg bg-[#D65B57] hover:bg-[#B53D39] text-white text-xs font-medium"
              >
                Remove Product
              </button>
            </div>
          </div>
        </ModalShell>
      </div>
    );
  }

  // Catalog List View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Launched Products
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            {enrichedProducts.length} newly launched hardware products with live unit economics and
            investor funding progress.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#5F6A64] font-mono tabular-nums self-start sm:self-auto">
          <span>{filteredProducts.length} shown</span>
          <span aria-hidden="true" className="text-[#C6CFC8]">·</span>
          <span>
            {formatCompactCurrency(
              enrichedProducts.reduce((sum, p) => sum + p.approvedRaised, 0),
              workspace.currency
            )}{' '}
            raised
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 text-[#78827C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TVs, monitors, audio, SKUs, or specs..."
            aria-label="Filter launched products"
            className="w-full h-9 pl-8 pr-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925] placeholder:text-[#78827C] focus:bg-white focus:border-[#32836B] transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 px-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | FundingStage)}
            aria-label="Filter by funding stage"
            className="h-9 px-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="all">All Funding Stages</option>
            <option value="closing_soon">Closing Soon</option>
            <option value="open">Open for Investment</option>
            <option value="fully_funded">Fully Funded</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'stage' | 'funding' | 'price' | 'name')}
            aria-label="Sort products"
            className="h-9 px-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="stage">Sort: Launch Priority</option>
            <option value="funding">Sort: Highest Funded %</option>
            <option value="price">Sort: Retail Price</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Desktop Product Table */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => setSortBy('name')}
                    className="inline-flex items-center gap-1 hover:text-[#202925]"
                  >
                    Product & SKU
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => setSortBy('price')}
                    className="inline-flex items-center gap-1 hover:text-[#202925]"
                  >
                    Retail Price
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">Margin</th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => setSortBy('funding')}
                    className="inline-flex items-center gap-1 hover:text-[#202925]"
                  >
                    Raised / Target
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3">Funding Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2] text-xs">
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-[#F6F7F3]/75 transition-colors">
                  <td className="py-3.5 pl-5 pr-3">
                    <div className="flex items-center gap-3">
                      <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(p.id)}
                          className="font-medium text-[#202925] hover:text-[#32836B] text-left truncate block max-w-[260px]"
                        >
                          {p.name}
                        </button>
                        <p className="text-[11px] text-[#5F6A64] truncate">
                          <span className="font-mono">{p.sku}</span> · {p.categoryName} ·{' '}
                          {p.manufacturer}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#202925] whitespace-nowrap">
                    {formatCurrency(p.retailPrice, workspace.currency)}
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#286C58] whitespace-nowrap">
                    {p.grossMarginPct}%
                  </td>

                  <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-medium text-[#202925]">
                      {formatCompactCurrency(p.approvedRaised, workspace.currency)}
                    </span>{' '}
                    <span className="text-[#78827C]">
                      / {formatCompactCurrency(p.fundingTarget, workspace.currency)}
                    </span>
                  </td>

                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                  </td>

                  <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(p.id)}
                        className="h-8 px-2.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-xs font-medium text-[#202925]"
                      >
                        Details
                      </button>

                      {isOwner ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-[#5F6A64] hover:text-[#202925]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            aria-label={`Delete ${p.name}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#FDF2F2] text-[#5F6A64] hover:text-[#B53D39]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenInvest(p.id)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium"
                        >
                          <HandCoins className="w-3.5 h-3.5" />
                          Invest
                        </button>
                      )}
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
                  <p className="text-sm font-medium text-[#202925]">{p.name}</p>
                  <p className="text-[11px] text-[#5F6A64]">
                    <span className="font-mono">{p.sku}</span> · {p.categoryName}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#202925]">
                  {formatCurrency(p.retailPrice, workspace.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                <span className="font-mono text-xs text-[#5F6A64]">
                  {formatCompactCurrency(p.approvedRaised, workspace.currency)} /{' '}
                  {formatCompactCurrency(p.fundingTarget, workspace.currency)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectProduct(p.id)}
                  className="flex-1 h-9 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                >
                  Details
                </button>
                {isOwner ? (
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="flex-1 h-9 rounded-lg bg-[#172B27] text-white text-xs font-medium"
                  >
                    Edit Launch
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenInvest(p.id)}
                    className="flex-1 h-9 rounded-lg bg-[#32836B] text-white text-xs font-medium"
                  >
                    Invest Now
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {renderProductModal()}

      <ModalShell
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title="Remove Launched Product"
        subtitle="Confirm deletion from active product catalog"
        titleId="delete-list-product-title"
        maxWidthClass="max-w-sm"
      >
        <div className="p-6 space-y-4">
          <p className="text-xs text-[#5F6A64] leading-relaxed">
            Removing this product will also clear its associated sample investment offers.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (confirmDeleteId) {
                  await onDeleteProduct(confirmDeleteId);
                  setConfirmDeleteId(null);
                }
              }}
              className="h-9 px-4 rounded-lg bg-[#D65B57] hover:bg-[#B53D39] text-white text-xs font-medium"
            >
              Delete
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
