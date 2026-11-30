import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowUpDown,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  Category,
  EnrichedBatch,
  Product,
  StockMovement,
  Store,
  UrgencyLevel,
  UserRole,
} from '../../types/inventory';
import {
  addDaysToDateString,
  canManageProducts,
  formatCurrency,
  urgencyRank,
} from '../../domain/intelligence';
import { ModalShell } from '../ui/ModalShell';
import { ProductImage } from '../ui/ProductImage';
import { UrgencyIndicator } from '../ui/UrgencyIndicator';

const PRODUCT_IMAGE_PRESETS = [
  { label: 'Organic Milk', url: '/src/assets/images/product_organic_milk_1796040900749.jpg' },
  { label: 'Artisan Bakery', url: '/src/assets/images/product_sourdough_loaf_1796040902568.jpg' },
  { label: 'Dairy Tub / Yogurt', url: '/src/assets/images/product_greek_yogurt_1796040902471.jpg' },
  { label: 'Cold-Pressed Juice', url: '/src/assets/images/product_cold_pressed_juice_1796040902239.jpg' },
  { label: 'Cheese & Deli', url: '/src/assets/images/product_artisan_cheese_1796040914462.jpg' },
];

const productFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Product name must be at least 2 characters'),
    sku: z.string().trim().min(2, 'SKU is required'),
    barcode: z.string().trim(),
    categoryId: z.string().min(1, 'Select a category'),
    supplier: z.string().trim().min(2, 'Supplier name is required'),
    unit: z.string().trim().min(1, 'Unit is required (e.g. bottles, loaves)'),
    purchasePrice: z.number().positive('Purchase price must be > 0'),
    sellingPrice: z.number().positive('Selling price must be > 0'),
    imageUrl: z.string().optional(),
    includeInitialBatch: z.boolean().optional(),
    batchNumber: z.string().optional(),
    batchQuantity: z.number().optional(),
    batchExpiryDate: z.string().optional(),
  })
  .refine((data) => data.sellingPrice >= data.purchasePrice, {
    message: 'Selling price should be greater than or equal to purchase price',
    path: ['sellingPrice'],
  });

type ProductFormValues = z.infer<typeof productFormSchema>;

interface ProductsViewProps {
  store: Store;
  userRole: UserRole;
  products: Product[];
  categories: Category[];
  enrichedBatches: EnrichedBatch[];
  movements: StockMovement[];
  selectedProductId: string | null;
  modalOpen: boolean;
  onCloseModal: () => void;
  onOpenCreateModal: () => void;
  onSelectProduct: (productId: string | null) => void;
  onCreateProduct: (payload: {
    name: string;
    sku: string;
    barcode: string;
    categoryId: string;
    supplier: string;
    unit: string;
    purchasePrice: number;
    sellingPrice: number;
    imageUrl?: string;
    initialBatch?: { batchNumber: string; quantity: number; expiryDate: string };
  }) => Promise<void>;
  onUpdateProduct: (
    id: string,
    payload: {
      name: string;
      sku: string;
      barcode: string;
      categoryId: string;
      supplier: string;
      unit: string;
      purchasePrice: number;
      sellingPrice: number;
      imageUrl?: string;
    }
  ) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onQuickAdjustBatch: (batch: EnrichedBatch) => void;
  onOpenReceiveBatchForProduct: (productId: string) => void;
}

export function ProductsView({
  store,
  userRole,
  products,
  categories,
  enrichedBatches,
  movements,
  selectedProductId,
  modalOpen,
  onCloseModal,
  onOpenCreateModal,
  onSelectProduct,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onQuickAdjustBatch,
  onOpenReceiveBatchForProduct,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'stock' | 'expiry'>('expiry');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canManage = canManageProducts(userRole);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const productStats = useMemo(() => {
    const stats = new Map<
      string,
      {
        totalUnits: number;
        soonestDays: number | null;
        urgency: UrgencyLevel | null;
        batchCount: number;
      }
    >();
    for (const p of products) {
      const pBatches = enrichedBatches.filter(
        (b) => b.productId === p.id && b.status === 'active' && b.quantity > 0
      );
      const totalUnits = pBatches.reduce((sum, b) => sum + b.quantity, 0);
      const soonestBatch = pBatches.reduce<EnrichedBatch | null>((best, curr) => {
        if (!best) return curr;
        return curr.daysRemaining < best.daysRemaining ? curr : best;
      }, null);
      stats.set(p.id, {
        totalUnits,
        soonestDays: soonestBatch ? soonestBatch.daysRemaining : null,
        urgency: soonestBatch ? soonestBatch.urgency : null,
        batchCount: pBatches.length,
      });
    }
    return stats;
  }, [products, enrichedBatches]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        const st = productStats.get(p.id);
        if (urgencyFilter !== 'all' && st?.urgency !== urgencyFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'price') return b.sellingPrice - a.sellingPrice;
        if (sortBy === 'stock') {
          return (productStats.get(b.id)?.totalUnits ?? 0) - (productStats.get(a.id)?.totalUnits ?? 0);
        }
        if (sortBy === 'expiry') {
          const stA = productStats.get(a.id);
          const stB = productStats.get(b.id);
          const rankA = stA?.urgency ? urgencyRank(stA.urgency) : 99;
          const rankB = stB?.urgency ? urgencyRank(stB.urgency) : 99;
          if (rankA !== rankB) return rankA - rankB;
          return (stA?.soonestDays ?? 999) - (stB?.soonestDays ?? 999);
        }
        return a.name.localeCompare(b.name);
      });
  }, [products, search, categoryFilter, urgencyFilter, sortBy, productStats]);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: '',
      sku: '',
      barcode: '',
      categoryId: categories[0]?.id ?? '',
      supplier: '',
      unit: 'units',
      purchasePrice: 3.0,
      sellingPrice: 6.0,
      imageUrl: PRODUCT_IMAGE_PRESETS[0].url,
      includeInitialBatch: true,
      batchNumber: '',
      batchQuantity: 20,
      batchExpiryDate: addDaysToDateString(new Date(), 5),
    },
  });

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    form.reset({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      categoryId: product.categoryId,
      supplier: product.supplier,
      unit: product.unit,
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      imageUrl: product.imageUrl ?? PRODUCT_IMAGE_PRESETS[0].url,
      includeInitialBatch: false,
    });
    onOpenCreateModal();
  };

  const openNew = () => {
    setEditingProduct(null);
    form.reset({
      name: '',
      sku: '',
      barcode: '',
      categoryId: categories[0]?.id ?? '',
      supplier: '',
      unit: 'units',
      purchasePrice: 3.5,
      sellingPrice: 7.0,
      imageUrl: PRODUCT_IMAGE_PRESETS[0].url,
      includeInitialBatch: true,
      batchNumber: `LOT-${Math.floor(100 + Math.random() * 900)}`,
      batchQuantity: 24,
      batchExpiryDate: addDaysToDateString(new Date(), 4),
    });
    onOpenCreateModal();
  };

  const onSubmit = async (values: ProductFormValues) => {
    setSubmitting(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, {
          name: values.name,
          sku: values.sku,
          barcode: values.barcode,
          categoryId: values.categoryId,
          supplier: values.supplier,
          unit: values.unit,
          purchasePrice: values.purchasePrice,
          sellingPrice: values.sellingPrice,
          imageUrl: values.imageUrl,
        });
      } else {
        const initialBatch =
          values.includeInitialBatch &&
          values.batchNumber &&
          values.batchQuantity &&
          values.batchQuantity > 0 &&
          values.batchExpiryDate
            ? {
                batchNumber: values.batchNumber,
                quantity: values.batchQuantity,
                expiryDate: values.batchExpiryDate,
              }
            : undefined;
        await onCreateProduct({
          name: values.name,
          sku: values.sku,
          barcode: values.barcode,
          categoryId: values.categoryId,
          supplier: values.supplier,
          unit: values.unit,
          purchasePrice: values.purchasePrice,
          sellingPrice: values.sellingPrice,
          imageUrl: values.imageUrl,
          initialBatch,
        });
      }
      setEditingProduct(null);
      onCloseModal();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedProduct = selectedProductId
    ? products.find((p) => p.id === selectedProductId) ?? null
    : null;

  // Product Detail View
  if (selectedProduct) {
    const pBatches = enrichedBatches.filter((b) => b.productId === selectedProduct.id);
    const pMovements = movements.filter((m) => m.productId === selectedProduct.id);
    const totalStock = pBatches
      .filter((b) => b.status === 'active')
      .reduce((s, b) => s + b.quantity, 0);
    const marginPct = (
      ((selectedProduct.sellingPrice - selectedProduct.purchasePrice) / selectedProduct.sellingPrice) *
      100
    ).toFixed(1);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectProduct(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F6A64] hover:text-[#202925] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Products
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenReceiveBatchForProduct(selectedProduct.id)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#E3E8E2] bg-white text-xs font-medium text-[#202925] hover:bg-[#F6F7F3] transition-colors"
            >
              <PackagePlus className="w-3.5 h-3.5 text-[#32836B]" />
              Add Batch
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => openEdit(selectedProduct)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#172B27] hover:bg-[#213C37] text-white text-xs font-medium transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Product
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-[#E3E8E2] rounded-xl p-5">
            <ProductImage src={selectedProduct.imageUrl} alt={selectedProduct.name} size="lg" />
            <div className="mt-4 pt-4 border-t border-[#E3E8E2] space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5F6A64]">SKU</span>
                <span className="font-mono font-medium text-[#202925]">{selectedProduct.sku}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6A64]">Barcode</span>
                <span className="font-mono text-[#202925]">{selectedProduct.barcode || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6A64]">Category</span>
                <span className="text-[#202925]">
                  {categoryMap.get(selectedProduct.categoryId) ?? 'Uncategorized'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5F6A64]">Supplier</span>
                <span className="text-[#202925]">{selectedProduct.supplier}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-[#E3E8E2] rounded-xl p-6">
              <h1 className="text-xl font-semibold text-[#202925]">{selectedProduct.name}</h1>
              <p className="text-xs text-[#5F6A64] mt-1">
                Unit pricing, margin economics, and active lot availability.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-[#E3E8E2]">
                <div>
                  <p className="text-xs text-[#5F6A64]">Purchase Cost</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[#202925] mt-1">
                    {formatCurrency(selectedProduct.purchasePrice, store.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5F6A64]">Selling Price</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[#202925] mt-1">
                    {formatCurrency(selectedProduct.sellingPrice, store.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5F6A64]">Gross Margin</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[#32836B] mt-1">
                    {marginPct}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5F6A64]">Active Stock</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[#202925] mt-1">
                    {totalStock}{' '}
                    <span className="text-xs font-sans font-normal text-[#5F6A64]">
                      {selectedProduct.unit}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E3E8E2]">
                <h2 className="text-sm font-semibold text-[#202925]">Tracked Batches</h2>
              </div>
              {pBatches.length === 0 ? (
                <p className="px-5 py-8 text-xs text-[#5F6A64] text-center">
                  No batches logged for this product yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[#5F6A64]">
                        <th className="py-2.5 pl-5 pr-3">Batch Number</th>
                        <th className="py-2.5 px-3">Received</th>
                        <th className="py-2.5 px-3">Expiry</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Quantity</th>
                        <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E8E2]">
                      {pBatches.map((b) => (
                        <tr key={b.id} className="hover:bg-[#F6F7F3]/70">
                          <td className="py-3 pl-5 pr-3 font-mono font-medium text-[#202925]">
                            {b.batchNumber}
                          </td>
                          <td className="py-3 px-3 font-mono text-[#5F6A64]">{b.receivedDate}</td>
                          <td className="py-3 px-3 font-mono text-[#202925]">{b.expiryDate}</td>
                          <td className="py-3 px-3">
                            <UrgencyIndicator urgency={b.urgency} daysRemaining={b.daysRemaining} />
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                            {b.quantity} / {b.initialQuantity}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right">
                            <button
                              type="button"
                              onClick={() => onQuickAdjustBatch(b)}
                              className="text-xs font-medium text-[#32836B] hover:text-[#286C58]"
                            >
                              Adjust Stock
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E3E8E2]">
                <h2 className="text-sm font-semibold text-[#202925]">Stock Movement History</h2>
              </div>
              {pMovements.length === 0 ? (
                <p className="px-5 py-8 text-xs text-[#5F6A64] text-center">
                  No stock adjustments recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#E3E8E2]">
                  {pMovements.slice(0, 10).map((m) => (
                    <li key={m.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#202925]">{m.reason}</p>
                        <p className="text-[#5F6A64] mt-0.5">
                          {m.performedBy} · {m.type.replace('_', ' ')} ·{' '}
                          <span className="font-mono">{m.createdAt.slice(0, 10)}</span>
                        </p>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          m.quantityDelta > 0 ? 'text-[#286C58]' : 'text-[#202925]'
                        }`}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">Product Catalog</h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            {products.length} tracked SKUs with live batch availability, gross margin, and expiry status.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#5F6A64] font-mono tabular-nums self-start sm:self-auto">
          <span>{filteredProducts.length} shown</span>
          <span aria-hidden="true" className="text-[#C6CFC8]">·</span>
          <span>
            {Array.from(productStats.values()).reduce((sum, s) => sum + s.totalUnits, 0)} active units
          </span>
        </div>
      </div>

      {/* Unified Filter & Search Bar */}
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
            placeholder="Search by product name, SKU, barcode, or supplier..."
            aria-label="Filter products"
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
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as 'all' | UrgencyLevel)}
            aria-label="Filter by expiry status"
            className="h-9 px-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="all">All Expiry Statuses</option>
            <option value="expired">Expired</option>
            <option value="critical">Critical</option>
            <option value="high">Expiring Soon</option>
            <option value="moderate">Watch</option>
            <option value="healthy">Healthy</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'price' | 'stock' | 'expiry')}
            aria-label="Sort products"
            className="h-9 px-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925]"
          >
            <option value="expiry">Sort: Expiry Urgency</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="stock">Sort: Stock Quantity</option>
            <option value="price">Sort: Selling Price</option>
          </select>
        </div>
      </div>

      {/* Shopify/Linear-Grade Product Table */}
      <div className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#202925]">No products match your filters</p>
            <p className="text-xs text-[#5F6A64] mt-1">
              Clear your search filter or add a new SKU to the store catalog.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-semibold text-[#5F6A64]">
                    <th className="py-3.5 pl-5 pr-3 w-[28%]">
                      <button
                        type="button"
                        onClick={() => setSortBy('name')}
                        className="inline-flex items-center gap-1 hover:text-[#202925]"
                      >
                        Product & SKU
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3.5 px-3 w-[16%]">Supplier</th>
                    <th className="py-3.5 px-3 text-right w-[9%]">Cost</th>
                    <th className="py-3.5 px-3 text-right w-[9%]">
                      <button
                        type="button"
                        onClick={() => setSortBy('price')}
                        className="inline-flex items-center gap-1 hover:text-[#202925] ml-auto"
                      >
                        Price
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3.5 px-3 text-right w-[10%]">
                      <button
                        type="button"
                        onClick={() => setSortBy('stock')}
                        className="inline-flex items-center gap-1 hover:text-[#202925] ml-auto"
                      >
                        On Hand
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3.5 px-3 w-[15%]">
                      <button
                        type="button"
                        onClick={() => setSortBy('expiry')}
                        className="inline-flex items-center gap-1 hover:text-[#202925]"
                      >
                        Expiry Status
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3.5 pl-3 pr-5 text-right w-[13%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E8E2] text-xs">
                  {filteredProducts.map((p) => {
                    const st = productStats.get(p.id) ?? {
                      totalUnits: 0,
                      soonestDays: null,
                      urgency: null,
                      batchCount: 0,
                    };
                    return (
                      <tr key={p.id} className="hover:bg-[#F6F7F3]/80 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(p.id)}
                                className="font-medium text-[#202925] hover:text-[#32836B] text-left truncate block max-w-[230px] transition-colors"
                              >
                                {p.name}
                              </button>
                              <p className="text-[11px] text-[#5F6A64] truncate">
                                <span className="font-mono">{p.sku}</span> ·{' '}
                                {categoryMap.get(p.categoryId) ?? 'Uncategorized'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-[#5F6A64] truncate max-w-[160px]">
                          {p.supplier}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#5F6A64] whitespace-nowrap">
                          {formatCurrency(p.purchasePrice, store.currency)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-[#202925] whitespace-nowrap">
                          {formatCurrency(p.sellingPrice, store.currency)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#202925] whitespace-nowrap">
                          {st.totalUnits}{' '}
                          <span className="font-sans text-[#78827C]">{p.unit}</span>
                        </td>
                        <td className="py-3.5 px-3">
                          {st.urgency ? (
                            <UrgencyIndicator
                              urgency={st.urgency}
                              daysRemaining={st.soonestDays ?? undefined}
                            />
                          ) : (
                            <span className="text-[11px] text-[#78827C]">No active stock</span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(p.id)}
                              className="h-8 px-2.5 rounded-lg border border-[#E3E8E2] bg-white text-[#202925] hover:border-[#172B27]/40 text-xs font-medium transition-colors"
                            >
                              Details
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  aria-label={`Edit ${p.name}`}
                                  title="Edit product"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] bg-white text-[#5F6A64] hover:text-[#202925] hover:border-[#172B27]/40 transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(p.id)}
                                  aria-label={`Delete ${p.name}`}
                                  title="Delete product"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] bg-white text-[#5F6A64] hover:text-[#A62F2B] hover:border-[#D65B57]/40 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#E3E8E2]">
              {filteredProducts.map((p) => {
                const st = productStats.get(p.id);
                return (
                  <div key={p.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(p.id)}
                            className="text-sm font-medium text-[#202925] text-left truncate block"
                          >
                            {p.name}
                          </button>
                          <p className="text-xs text-[#5F6A64] font-mono">
                            {p.sku} · {st?.totalUnits ?? 0} {p.unit}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#202925]">
                        {formatCurrency(p.sellingPrice, store.currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {st?.urgency ? (
                        <UrgencyIndicator
                          urgency={st.urgency}
                          daysRemaining={st.soonestDays ?? undefined}
                        />
                      ) : (
                        <span className="text-xs text-[#78827C]">No stock</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(p.id)}
                          className="h-8 px-3 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925]"
                        >
                          Details
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E3E8E2] text-[#5F6A64]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Product Modal using accessible ModalShell */}
      <ModalShell
        open={modalOpen}
        onClose={() => {
          setEditingProduct(null);
          onCloseModal();
        }}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        subtitle="Configure product pricing, supplier details, and initial lot expiry."
        titleId="product-modal-title"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-[#202925] mb-1">
                Product Name *
              </label>
              <input
                id="prod-name"
                {...form.register('name')}
                placeholder="e.g. Organic Oat Milk Barista (1L)"
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              />
              {form.formState.errors.name && (
                <p className="text-xs text-[#A62F2B] mt-1">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-[#202925] mb-1">
                SKU *
              </label>
              <input
                id="prod-sku"
                {...form.register('sku')}
                placeholder="DRY-1140"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
              {form.formState.errors.sku && (
                <p className="text-xs text-[#A62F2B] mt-1">{form.formState.errors.sku.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="prod-barcode" className="block text-xs font-medium text-[#202925] mb-1">
                Barcode (EAN/UPC)
              </label>
              <input
                id="prod-barcode"
                {...form.register('barcode')}
                placeholder="0849102001140"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-xs font-medium text-[#202925] mb-1">
                Category *
              </label>
              <select
                id="prod-cat"
                {...form.register('categoryId')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-supplier" className="block text-xs font-medium text-[#202925] mb-1">
                Supplier *
              </label>
              <input
                id="prod-supplier"
                {...form.register('supplier')}
                placeholder="Meadowbrook Creamery"
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              />
              {form.formState.errors.supplier && (
                <p className="text-xs text-[#A62F2B] mt-1">
                  {form.formState.errors.supplier.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="prod-cost" className="block text-xs font-medium text-[#202925] mb-1">
                Purchase Price ($) *
              </label>
              <input
                id="prod-cost"
                type="number"
                step="0.01"
                {...form.register('purchasePrice', { valueAsNumber: true })}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
              {form.formState.errors.purchasePrice && (
                <p className="text-xs text-[#A62F2B] mt-1">
                  {form.formState.errors.purchasePrice.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-[#202925] mb-1">
                Selling Price ($) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                {...form.register('sellingPrice', { valueAsNumber: true })}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg"
              />
              {form.formState.errors.sellingPrice && (
                <p className="text-xs text-[#A62F2B] mt-1">
                  {form.formState.errors.sellingPrice.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="prod-unit" className="block text-xs font-medium text-[#202925] mb-1">
                Unit Label *
              </label>
              <input
                id="prod-unit"
                {...form.register('unit')}
                placeholder="bottles, loaves, packs"
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="prod-img" className="block text-xs font-medium text-[#202925] mb-1">
                Studio Photography
              </label>
              <select
                id="prod-img"
                {...form.register('imageUrl')}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              >
                {PRODUCT_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!editingProduct && (
            <div className="pt-4 border-t border-[#E3E8E2] space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#202925]">
                <input
                  type="checkbox"
                  {...form.register('includeInitialBatch')}
                  className="rounded border-[#E3E8E2] accent-[#32836B]"
                />
                Log initial inventory batch & expiry date now
              </label>

              {form.watch('includeInitialBatch') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F6F7F3] p-3.5 rounded-lg border border-[#E3E8E2]">
                  <div>
                    <label
                      htmlFor="init-batch-num"
                      className="block text-[11px] font-medium text-[#5F6A64] mb-1"
                    >
                      Batch Number
                    </label>
                    <input
                      id="init-batch-num"
                      {...form.register('batchNumber')}
                      className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#E3E8E2] rounded-md"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="init-batch-qty"
                      className="block text-[11px] font-medium text-[#5F6A64] mb-1"
                    >
                      Quantity
                    </label>
                    <input
                      id="init-batch-qty"
                      type="number"
                      {...form.register('batchQuantity', { valueAsNumber: true })}
                      className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#E3E8E2] rounded-md"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="init-batch-exp"
                      className="block text-[11px] font-medium text-[#5F6A64] mb-1"
                    >
                      Expiry Date
                    </label>
                    <input
                      id="init-batch-exp"
                      type="date"
                      {...form.register('batchExpiryDate')}
                      className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#E3E8E2] rounded-md"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[#E3E8E2] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                onCloseModal();
              }}
              className="h-9 px-4 rounded-lg border border-[#E3E8E2] text-xs font-medium text-[#202925] hover:bg-[#F6F7F3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium transition-all disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Delete Confirmation Modal */}
      <ModalShell
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete product from catalog?"
        titleId="delete-prod-title"
      >
        <div className="p-6">
          <p className="text-xs text-[#5F6A64] leading-relaxed">
            This removes the product and its active batch records from the store ledger. This action cannot be undone.
          </p>
          <div className="mt-5 flex justify-end gap-2">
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
                if (!confirmDeleteId) return;
                const target = confirmDeleteId;
                setConfirmDeleteId(null);
                await onDeleteProduct(target);
              }}
              className="h-9 px-4 rounded-lg bg-[#D65B57] hover:bg-[#BC4844] text-white text-xs font-medium"
            >
              Delete Product
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
