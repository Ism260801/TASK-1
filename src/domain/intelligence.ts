import type {
  Category,
  EnrichedProduct,
  FundingStage,
  InvestmentOffer,
  LaunchProduct,
  LaunchSettings,
  UserRole,
} from '../types/inventory';

const MS_PER_DAY = 86_400_000;

export function toDateOnlyString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(base: Date, days: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return toDateOnlyString(copy);
}

export function calculateDaysUntil(targetDateStr: string, referenceDate: Date = new Date()): number {
  const [y, m, d] = targetDateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const targetUtc = Date.UTC(y, m - 1, d);
  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((targetUtc - refUtc) / MS_PER_DAY);
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCompactCurrency(amount: number, currency = 'USD'): string {
  if (amount >= 1_000_000) {
    return `${currency === 'USD' ? '$' : ''}${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 10_000) {
    return `${currency === 'USD' ? '$' : ''}${(amount / 1_000).toFixed(1)}k`;
  }
  return formatCurrency(amount, currency);
}

export function calculateGrossMarginPct(manufacturingCost: number, retailPrice: number): number {
  if (retailPrice <= 0) return 0;
  return Number((((retailPrice - manufacturingCost) / retailPrice) * 100).toFixed(1));
}

export function calculateEstimatedShare(
  amount: number,
  fundingTarget: number,
  equityOfferedPct: number
): number {
  if (fundingTarget <= 0 || amount <= 0) return 0;
  return Number(((amount / fundingTarget) * equityOfferedPct).toFixed(2));
}

export function calculateProjectedReturn(amount: number, projectedRoiPct: number): number {
  if (amount <= 0 || projectedRoiPct <= 0) return 0;
  return Number((amount * (projectedRoiPct / 100)).toFixed(2));
}

export function computeProductStage(
  product: LaunchProduct,
  approvedRaised: number,
  settings: LaunchSettings
): FundingStage {
  if (product.manualDraft) return 'draft';
  const pct = product.fundingTarget > 0 ? (approvedRaised / product.fundingTarget) * 100 : 0;
  if (pct >= 100) return 'fully_funded';
  if (pct >= settings.closingSoonPctThreshold) return 'closing_soon';
  return 'open';
}

export function stageRank(stage: FundingStage): number {
  switch (stage) {
    case 'closing_soon':
      return 0;
    case 'open':
      return 1;
    case 'fully_funded':
      return 2;
    case 'draft':
      return 3;
  }
}

export function enrichProducts(
  products: LaunchProduct[],
  categories: Category[],
  investments: InvestmentOffer[],
  settings: LaunchSettings,
  referenceDate: Date = new Date()
): EnrichedProduct[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  return products.map((product) => {
    const productInvestments = investments.filter((inv) => inv.productId === product.id);
    const approved = productInvestments.filter((inv) => inv.status === 'approved');
    const pending = productInvestments.filter((inv) => inv.status === 'pending');

    const approvedRaised = Number(
      approved.reduce((sum, inv) => sum + inv.amount, 0).toFixed(2)
    );
    const pendingCommitted = Number(
      pending.reduce((sum, inv) => sum + inv.amount, 0).toFixed(2)
    );
    const fundingPct =
      product.fundingTarget > 0
        ? Math.min(150, Number(((approvedRaised / product.fundingTarget) * 100).toFixed(1)))
        : 0;
    const remainingAmount = Math.max(0, Number((product.fundingTarget - approvedRaised).toFixed(2)));
    const investorIds = new Set(approved.map((inv) => inv.investorId));

    return {
      ...product,
      categoryName: categoryMap.get(product.categoryId) ?? 'Hardware',
      approvedRaised,
      pendingCommitted,
      fundingPct,
      remainingAmount,
      grossMarginPct: calculateGrossMarginPct(product.manufacturingCost, product.retailPrice),
      investorCount: investorIds.size,
      stage: computeProductStage(product, approvedRaised, settings),
      daysUntilDeadline: calculateDaysUntil(product.fundingDeadline, referenceDate),
    };
  });
}

export interface OverviewMetrics {
  totalProducts: number;
  openCount: number;
  closingSoonCount: number;
  fullyFundedCount: number;
  totalRaised: number;
  totalTarget: number;
  overallFundedPct: number;
  pendingInvestmentsCount: number;
  pendingInvestmentsAmount: number;
  uniqueInvestors: number;
  avgGrossMarginPct: number;
}

export function computeOverviewMetrics(
  enrichedProducts: EnrichedProduct[],
  investments: InvestmentOffer[]
): OverviewMetrics {
  const totalProducts = enrichedProducts.length;
  const openCount = enrichedProducts.filter((p) => p.stage === 'open').length;
  const closingSoonCount = enrichedProducts.filter((p) => p.stage === 'closing_soon').length;
  const fullyFundedCount = enrichedProducts.filter((p) => p.stage === 'fully_funded').length;

  const totalRaised = Number(
    enrichedProducts.reduce((sum, p) => sum + p.approvedRaised, 0).toFixed(2)
  );
  const totalTarget = Number(
    enrichedProducts.reduce((sum, p) => sum + p.fundingTarget, 0).toFixed(2)
  );
  const overallFundedPct =
    totalTarget > 0 ? Number(((totalRaised / totalTarget) * 100).toFixed(1)) : 0;

  const pending = investments.filter((i) => i.status === 'pending');
  const pendingInvestmentsCount = pending.length;
  const pendingInvestmentsAmount = Number(
    pending.reduce((sum, i) => sum + i.amount, 0).toFixed(2)
  );

  const uniqueInvestors = new Set(
    investments.filter((i) => i.status !== 'declined').map((i) => i.investorId)
  ).size;

  const avgGrossMarginPct =
    totalProducts > 0
      ? Number(
          (
            enrichedProducts.reduce((sum, p) => sum + p.grossMarginPct, 0) / totalProducts
          ).toFixed(1)
        )
      : 0;

  return {
    totalProducts,
    openCount,
    closingSoonCount,
    fullyFundedCount,
    totalRaised,
    totalTarget,
    overallFundedPct,
    pendingInvestmentsCount,
    pendingInvestmentsAmount,
    uniqueInvestors,
    avgGrossMarginPct,
  };
}

export interface CategoryAllocationRow {
  category: string;
  shortLabel: string;
  raised: number;
  target: number;
  fundedPct: number;
  productCount: number;
}

export function computeCategoryBreakdown(
  enrichedProducts: EnrichedProduct[],
  categories: Category[]
): CategoryAllocationRow[] {
  return categories.map((cat) => {
    const items = enrichedProducts.filter((p) => p.categoryId === cat.id);
    const raised = Number(items.reduce((sum, p) => sum + p.approvedRaised, 0).toFixed(2));
    const target = Number(items.reduce((sum, p) => sum + p.fundingTarget, 0).toFixed(2));
    const fundedPct = target > 0 ? Math.min(100, Number(((raised / target) * 100).toFixed(1))) : 0;
    const shortLabel = cat.name.includes('TV')
      ? 'TVs'
      : cat.name.includes('Monitor')
        ? 'Monitors'
        : cat.name.includes('Audio')
          ? 'Audio'
          : cat.name.includes('Smart Home')
            ? 'Home'
            : cat.name.split(' ')[0];
    return {
      category: cat.name,
      shortLabel,
      raised,
      target,
      fundedPct,
      productCount: items.length,
    };
  });
}

export function buildLaunchReportCsv(
  enrichedProducts: EnrichedProduct[],
  investments: InvestmentOffer[]
): string {
  const headers = [
    'SKU',
    'Product Name',
    'Category',
    'Manufacturer',
    'Retail Price',
    'Mfg Cost',
    'Gross Margin %',
    'Funding Target',
    'Capital Raised',
    'Funded %',
    'Min Ticket',
    'Equity Offered %',
    'Stage',
    'Pending Offers',
  ];

  const rows = enrichedProducts.map((p) => {
    const pendingCount = investments.filter(
      (i) => i.productId === p.id && i.status === 'pending'
    ).length;
    return [
      p.sku,
      p.name,
      p.categoryName,
      p.manufacturer,
      p.retailPrice.toFixed(2),
      p.manufacturingCost.toFixed(2),
      `${p.grossMarginPct}%`,
      p.fundingTarget.toFixed(2),
      p.approvedRaised.toFixed(2),
      `${p.fundingPct}%`,
      p.minTicket.toFixed(2),
      `${p.equityOfferedPct}%`,
      p.stage,
      String(pendingCount),
    ];
  });

  const escape = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

// Strict 2-role RBAC: ONLY 'owner' and 'investor'
export function canManageProducts(role: UserRole): boolean {
  return role === 'owner';
}

export function canApproveInvestments(role: UserRole): boolean {
  return role === 'owner';
}

export function canEditSettings(role: UserRole): boolean {
  return role === 'owner';
}

export function canSubmitInvestment(role: UserRole): boolean {
  return role === 'investor';
}
