import type {
  Category,
  DiscountRecommendation,
  DiscountRuleConfig,
  EnrichedBatch,
  ExpiryThresholds,
  InventoryBatch,
  Product,
  SalesRecord,
  UrgencyLevel,
  UserRole,
} from '../types/inventory.ts';

export const DEFAULT_THRESHOLDS: ExpiryThresholds = {
  criticalDays: 3,
  highDays: 7,
  moderateDays: 15,
};

export const DEFAULT_DISCOUNT_RULES: DiscountRuleConfig = {
  criticalDiscountPct: 30,
  highDiscountPct: 20,
  moderateDiscountPct: 10,
  minMarginFloorPct: 5,
  highStockBonusQty: 25,
  highStockBonusPct: 5,
};

/**
 * Parse a YYYY-MM-DD calendar string into a UTC midnight timestamp
 * so days remaining is deterministic regardless of local DST transitions.
 */
export function parseCalendarDateUtc(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
      return Date.UTC(1970, 0, 1);
    }
    return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
}

/**
 * Format a Date object as YYYY-MM-DD in local calendar terms (or UTC if specified).
 */
export function toCalendarDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Offset a reference date by a signed number of days and return YYYY-MM-DD.
 */
export function addDaysToDateString(baseDate: Date, offsetDays: number): string {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() + offsetDays);
  return toCalendarDateString(copy);
}

/**
 * Calculate whole calendar days remaining until expiryDate relative to referenceDate.
 * Negative values indicate expired batches; 0 indicates expiring today.
 */
export function calculateDaysRemaining(
  expiryDate: string,
  referenceDate: Date | string = new Date()
): number {
  const expiryUtc = parseCalendarDateUtc(expiryDate);
  const refStr =
    typeof referenceDate === 'string'
      ? referenceDate
      : toCalendarDateString(referenceDate);
  const refUtc = parseCalendarDateUtc(refStr);
  const MS_PER_DAY = 86_400_000;
  return Math.round((expiryUtc - refUtc) / MS_PER_DAY);
}

/**
 * Classify urgency dynamically from real days remaining and configurable store thresholds.
 */
export function classifyUrgency(
  daysRemaining: number,
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS
): UrgencyLevel {
  if (daysRemaining < 0) return 'expired';
  if (daysRemaining <= thresholds.criticalDays) return 'critical';
  if (daysRemaining <= thresholds.highDays) return 'high';
  if (daysRemaining <= thresholds.moderateDays) return 'moderate';
  return 'healthy';
}

export function urgencyRank(urgency: UrgencyLevel): number {
  switch (urgency) {
    case 'expired':
      return 0;
    case 'critical':
      return 1;
    case 'high':
      return 2;
    case 'moderate':
      return 3;
    case 'healthy':
      return 4;
  }
}

export function getRecommendedActionLabel(
  urgency: UrgencyLevel,
  activeRecommendation?: DiscountRecommendation
): string {
  if (urgency === 'expired') {
    return 'Remove from shelf & audit';
  }
  if (activeRecommendation) {
    if (activeRecommendation.status === 'published') {
      return `Live ${activeRecommendation.recommendedDiscountPct}% offer`;
    }
    if (activeRecommendation.status === 'approved') {
      return `Approved (${activeRecommendation.recommendedDiscountPct}%) — Publish`;
    }
    if (activeRecommendation.status === 'recommended') {
      return `Review ${activeRecommendation.recommendedDiscountPct}% markdown`;
    }
  }
  switch (urgency) {
    case 'critical':
      return 'Recommend urgent markdown';
    case 'high':
      return 'Recommend smart discount';
    case 'moderate':
      return 'Monitor & feature upfront';
    case 'healthy':
      return 'Standard merchandising';
  }
}

export interface ComputedDiscountProposal {
  eligible: boolean;
  recommendedDiscountPct: number;
  proposedPrice: number;
  marginAfterDiscountPct: number;
  estimatedRecoveryValue: number;
  explanation: string;
}

/**
 * Transparent rule-based Smart Discount Engine.
 * Never fabricates AI claims: explicitly derives percentage from expiry band,
 * stock depth, and minimum margin floor above unit purchase cost.
 */
export function computeSmartDiscountProposal(
  product: Product,
  batch: InventoryBatch,
  daysRemaining: number,
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS,
  rules: DiscountRuleConfig = DEFAULT_DISCOUNT_RULES
): ComputedDiscountProposal {
  const urgency = classifyUrgency(daysRemaining, thresholds);

  if (urgency === 'expired' || batch.quantity <= 0 || batch.status !== 'active') {
    return {
      eligible: false,
      recommendedDiscountPct: 0,
      proposedPrice: product.sellingPrice,
      marginAfterDiscountPct:
        product.sellingPrice > 0
          ? Number((((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100).toFixed(1))
          : 0,
      estimatedRecoveryValue: 0,
      explanation:
        urgency === 'expired'
          ? 'Expired batches are ineligible for consumer discounts and must be pulled from shelves.'
          : 'Batch has no active sellable stock.',
    };
  }

  let basePct = 0;
  let bandLabel = '';
  if (urgency === 'critical') {
    basePct = rules.criticalDiscountPct;
    bandLabel = `Critical (0–${thresholds.criticalDays}d)`;
  } else if (urgency === 'high') {
    basePct = rules.highDiscountPct;
    bandLabel = `High (${thresholds.criticalDays + 1}–${thresholds.highDays}d)`;
  } else if (urgency === 'moderate') {
    basePct = rules.moderateDiscountPct;
    bandLabel = `Moderate (${thresholds.highDays + 1}–${thresholds.moderateDays}d)`;
  } else {
    return {
      eligible: false,
      recommendedDiscountPct: 0,
      proposedPrice: product.sellingPrice,
      marginAfterDiscountPct:
        product.sellingPrice > 0
          ? Number((((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100).toFixed(1))
          : 0,
      estimatedRecoveryValue: Number((product.sellingPrice * batch.quantity).toFixed(2)),
      explanation: `Healthy shelf life (${daysRemaining} days remaining). No markdown required.`,
    };
  }

  const volumeBonus = batch.quantity >= rules.highStockBonusQty ? rules.highStockBonusPct : 0;
  let targetPct = Math.min(60, basePct + volumeBonus);

  // Enforce margin floor for high & moderate bands; critical clearance may sell down to unit cost
  const minAllowedPrice =
    urgency === 'critical'
      ? product.purchasePrice
      : product.purchasePrice * (1 + rules.minMarginFloorPct / 100);

  let proposedPrice = Number((product.sellingPrice * (1 - targetPct / 100)).toFixed(2));
  let floorApplied = false;

  if (proposedPrice < minAllowedPrice && product.sellingPrice > minAllowedPrice) {
    proposedPrice = Number(minAllowedPrice.toFixed(2));
    targetPct = Math.max(
      5,
      Math.floor(((product.sellingPrice - proposedPrice) / product.sellingPrice) * 100)
    );
    proposedPrice = Number((product.sellingPrice * (1 - targetPct / 100)).toFixed(2));
    floorApplied = true;
  }

  const marginAfterDiscountPct =
    proposedPrice > 0
      ? Number((((proposedPrice - product.purchasePrice) / proposedPrice) * 100).toFixed(1))
      : 0;

  const estimatedRecoveryValue = Number((proposedPrice * batch.quantity).toFixed(2));

  const dayText =
    daysRemaining === 0
      ? 'expires today'
      : `expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}`;

  const parts: string[] = [
    `Batch ${batch.batchNumber} ${dayText} (${bandLabel}) with ${batch.quantity} ${product.unit} on hand.`,
    `Base rule applies ${basePct}% markdown`,
  ];
  if (volumeBonus > 0) {
    parts[1] += ` + ${volumeBonus}% high-stock velocity adjustment (≥${rules.highStockBonusQty} units).`;
  } else {
    parts[1] += '.';
  }
  if (floorApplied) {
    parts.push(
      `Capped at ${targetPct}% to protect the ${urgency === 'critical' ? 'unit cost' : `${rules.minMarginFloorPct}% margin`} floor.`
    );
  } else {
    parts.push(`Retains ${marginAfterDiscountPct}% gross margin above unit cost.`);
  }

  return {
    eligible: true,
    recommendedDiscountPct: targetPct,
    proposedPrice,
    marginAfterDiscountPct,
    estimatedRecoveryValue,
    explanation: parts.join(' '),
  };
}

/**
 * Strict RBAC policy checks.
 * Staff members cannot approve/publish discounts or modify store intelligence settings.
 */
export function canApproveDiscount(role: UserRole): boolean {
  return role === 'owner';
}

export function canPublishDiscount(role: UserRole): boolean {
  return role === 'owner';
}

export function canEditSettings(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function canManageProducts(role: UserRole): boolean {
  return role === 'owner' || role === 'manager';
}

export function canAdjustStock(role: UserRole): boolean {
  return role === 'owner' || role === 'manager' || role === 'staff';
}

export function enrichBatches(
  batches: InventoryBatch[],
  products: Product[],
  categories: Category[],
  recommendations: DiscountRecommendation[],
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS,
  referenceDate: Date | string = new Date()
): EnrichedBatch[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  // Find latest non-rejected recommendation per batch
  const activeRecByBatch = new Map<string, DiscountRecommendation>();
  for (const rec of recommendations) {
    if (rec.status === 'rejected') continue;
    const existing = activeRecByBatch.get(rec.batchId);
    if (!existing || rec.updatedAt > existing.updatedAt) {
      activeRecByBatch.set(rec.batchId, rec);
    }
  }

  const enriched: EnrichedBatch[] = [];
  for (const batch of batches) {
    const product = productMap.get(batch.productId);
    if (!product) continue;
    const daysRemaining = calculateDaysRemaining(batch.expiryDate, referenceDate);
    const urgency = classifyUrgency(daysRemaining, thresholds);
    const activeRecommendation = activeRecByBatch.get(batch.id);
    enriched.push({
      ...batch,
      product,
      categoryName: categoryMap.get(product.categoryId) ?? 'Uncategorized',
      daysRemaining,
      urgency,
      stockValue: Number((batch.quantity * product.sellingPrice).toFixed(2)),
      costValue: Number((batch.quantity * product.purchasePrice).toFixed(2)),
      activeRecommendation,
      recommendedAction: getRecommendedActionLabel(urgency, activeRecommendation),
    });
  }

  return enriched.sort((a, b) => {
    const rankDiff = urgencyRank(a.urgency) - urgencyRank(b.urgency);
    if (rankDiff !== 0) return rankDiff;
    if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
    return b.stockValue - a.stockValue;
  });
}

export interface OverviewMetrics {
  totalProducts: number;
  totalActiveUnits: number;
  totalInventoryValue: number;
  totalCostValue: number;
  expiringSoonBatches: number;
  expiringSoonUnits: number;
  expiringSoonValue: number;
  expiredBatches: number;
  criticalBatches: number;
  actualRecoveredRevenue: number;
  estimatedLossAvoided: number;
  unitsSavedThroughDiscounts: number;
  pendingApprovalCount: number;
  publishedOfferCount: number;
}

export function computeOverviewMetrics(
  products: Product[],
  enrichedBatches: EnrichedBatch[],
  recommendations: DiscountRecommendation[],
  sales: SalesRecord[]
): OverviewMetrics {
  const activeBatches = enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0);

  let totalActiveUnits = 0;
  let totalInventoryValue = 0;
  let totalCostValue = 0;
  let expiringSoonBatches = 0;
  let expiringSoonUnits = 0;
  let expiringSoonValue = 0;
  let expiredBatches = 0;
  let criticalBatches = 0;

  for (const batch of activeBatches) {
    totalActiveUnits += batch.quantity;
    totalInventoryValue += batch.stockValue;
    totalCostValue += batch.costValue;
    if (batch.urgency === 'expired') {
      expiredBatches += 1;
    }
    if (batch.urgency === 'critical') {
      criticalBatches += 1;
    }
    if (batch.urgency === 'critical' || batch.urgency === 'high') {
      expiringSoonBatches += 1;
      expiringSoonUnits += batch.quantity;
      expiringSoonValue += batch.stockValue;
    }
  }

  let actualRecoveredRevenue = 0;
  let estimatedLossAvoided = 0;
  let unitsSavedThroughDiscounts = 0;

  for (const sale of sales) {
    if (sale.isDiscounted) {
      actualRecoveredRevenue += sale.revenue;
      estimatedLossAvoided += sale.estimatedLossAvoided;
      unitsSavedThroughDiscounts += sale.quantitySold;
    }
  }

  const pendingApprovalCount = recommendations.filter((r) => r.status === 'recommended').length;
  const publishedOfferCount = recommendations.filter((r) => r.status === 'published').length;

  return {
    totalProducts: products.length,
    totalActiveUnits,
    totalInventoryValue: Number(totalInventoryValue.toFixed(2)),
    totalCostValue: Number(totalCostValue.toFixed(2)),
    expiringSoonBatches,
    expiringSoonUnits,
    expiringSoonValue: Number(expiringSoonValue.toFixed(2)),
    expiredBatches,
    criticalBatches,
    actualRecoveredRevenue: Number(actualRecoveredRevenue.toFixed(2)),
    estimatedLossAvoided: Number(estimatedLossAvoided.toFixed(2)),
    unitsSavedThroughDiscounts,
    pendingApprovalCount,
    publishedOfferCount,
  };
}

export interface ExpiryDistributionPoint {
  band: string;
  key: UrgencyLevel;
  batches: number;
  units: number;
  value: number;
  fill: string;
}

export function computeExpiryDistribution(
  enrichedBatches: EnrichedBatch[],
  thresholds: ExpiryThresholds = DEFAULT_THRESHOLDS
): ExpiryDistributionPoint[] {
  const active = enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0);
  const buckets: ExpiryDistributionPoint[] = [
    { band: 'Expired', key: 'expired', batches: 0, units: 0, value: 0, fill: '#D65B57' },
    {
      band: `0–${thresholds.criticalDays}d`,
      key: 'critical',
      batches: 0,
      units: 0,
      value: 0,
      fill: '#C44D49',
    },
    {
      band: `${thresholds.criticalDays + 1}–${thresholds.highDays}d`,
      key: 'high',
      batches: 0,
      units: 0,
      value: 0,
      fill: '#E9A23B',
    },
    {
      band: `${thresholds.highDays + 1}–${thresholds.moderateDays}d`,
      key: 'moderate',
      batches: 0,
      units: 0,
      value: 0,
      fill: '#A8C9B5',
    },
    {
      band: `>${thresholds.moderateDays}d`,
      key: 'healthy',
      batches: 0,
      units: 0,
      value: 0,
      fill: '#32836B',
    },
  ];

  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const batch of active) {
    const bucket = byKey.get(batch.urgency);
    if (!bucket) continue;
    bucket.batches += 1;
    bucket.units += batch.quantity;
    bucket.value = Number((bucket.value + batch.stockValue).toFixed(2));
  }
  return buckets;
}

export interface CategoryRiskRow {
  category: string;
  skuCount: number;
  totalUnits: number;
  totalValue: number;
  atRiskValue: number;
  atRiskPct: number;
  expiredUnits: number;
}

export function computeCategoryRisk(
  products: Product[],
  categories: Category[],
  enrichedBatches: EnrichedBatch[]
): CategoryRiskRow[] {
  const active = enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0);
  const rows = categories.map((cat) => {
    const catProducts = products.filter((p) => p.categoryId === cat.id);
    const catBatches = active.filter((b) => b.product.categoryId === cat.id);
    const totalUnits = catBatches.reduce((sum, b) => sum + b.quantity, 0);
    const totalValue = Number(catBatches.reduce((sum, b) => sum + b.stockValue, 0).toFixed(2));
    const atRiskValue = Number(
      catBatches
        .filter((b) => b.urgency === 'expired' || b.urgency === 'critical' || b.urgency === 'high')
        .reduce((sum, b) => sum + b.stockValue, 0)
        .toFixed(2)
    );
    const expiredUnits = catBatches
      .filter((b) => b.urgency === 'expired')
      .reduce((sum, b) => sum + b.quantity, 0);
    const atRiskPct = totalValue > 0 ? Number(((atRiskValue / totalValue) * 100).toFixed(1)) : 0;
    return {
      category: cat.name,
      skuCount: catProducts.length,
      totalUnits,
      totalValue,
      atRiskValue,
      atRiskPct,
      expiredUnits,
    };
  });

  return rows.sort((a, b) => b.atRiskValue - a.atRiskValue);
}

export interface InventoryAgeingPoint {
  bucket: string;
  units: number;
  value: number;
}

export function computeInventoryAgeing(
  enrichedBatches: EnrichedBatch[],
  referenceDate: Date | string = new Date()
): InventoryAgeingPoint[] {
  const active = enrichedBatches.filter((b) => b.status === 'active' && b.quantity > 0);
  const buckets = [
    { bucket: '0–7d in stock', min: 0, max: 7, units: 0, value: 0 },
    { bucket: '8–14d in stock', min: 8, max: 14, units: 0, value: 0 },
    { bucket: '15–30d in stock', min: 15, max: 30, units: 0, value: 0 },
    { bucket: '30d+ in stock', min: 31, max: Infinity, units: 0, value: 0 },
  ];

  for (const batch of active) {
    const ageDays = Math.max(0, -calculateDaysRemaining(batch.receivedDate, referenceDate));
    const match = buckets.find((b) => ageDays >= b.min && ageDays <= b.max) ?? buckets[3];
    match.units += batch.quantity;
    match.value = Number((match.value + batch.stockValue).toFixed(2));
  }

  return buckets.map(({ bucket, units, value }) => ({ bucket, units, value }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildInventoryReportCsv(enrichedBatches: EnrichedBatch[]): string {
  const headers = [
    'SKU',
    'Product Name',
    'Category',
    'Batch Number',
    'Status',
    'Quantity',
    'Unit Price',
    'Stock Value',
    'Expiry Date',
    'Days Remaining',
    'Urgency',
    'Recommended Action',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const b of enrichedBatches) {
    lines.push(
      [
        b.product.sku,
        b.product.name,
        b.categoryName,
        b.batchNumber,
        b.status,
        b.quantity,
        b.product.sellingPrice.toFixed(2),
        b.stockValue.toFixed(2),
        b.expiryDate,
        b.daysRemaining,
        b.urgency,
        b.recommendedAction,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
