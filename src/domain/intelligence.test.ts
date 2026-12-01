import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLaunchReportCsv,
  calculateEstimatedShare,
  calculateGrossMarginPct,
  calculateProjectedReturn,
  canApproveInvestments,
  canEditSettings,
  canManageProducts,
  canSubmitInvestment,
  computeOverviewMetrics,
  enrichProducts,
} from './intelligence.ts';
import type { Category, InvestmentOffer, LaunchProduct, LaunchSettings } from '../types/inventory.ts';

const SETTINGS: LaunchSettings = {
  defaultMinTicket: 1000,
  closingSoonPctThreshold: 75,
  maxOversubscriptionPct: 120,
  autoCloseAtTarget: false,
};

const CATEGORIES: Category[] = [
  { id: 'cat-tv', name: 'Smart TVs & Displays' },
  { id: 'cat-mon', name: 'Pro Monitors' },
];

const SAMPLE_PRODUCTS: LaunchProduct[] = [
  {
    id: 'p1',
    name: 'Lumina 65" OLED TV',
    sku: 'TV-6501',
    categoryId: 'cat-tv',
    manufacturer: 'Lumina Vision',
    tagline: 'Flagship 4K OLED smart television',
    specs: '65" 4K 120Hz OLED · Dolby Vision',
    manufacturingCost: 750,
    retailPrice: 1500,
    plannedUnits: 1000,
    fundingTarget: 200000,
    minTicket: 5000,
    equityOfferedPct: 10,
    projectedRoiPct: 24,
    launchDate: '2026-11-15',
    fundingDeadline: '2026-12-20',
    imageUrl: '/src/assets/images/launch_oled_tv_1796144742793.jpg',
    createdAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'p2',
    name: 'ApexView 32" 6K Monitor',
    sku: 'MON-3204',
    categoryId: 'cat-mon',
    manufacturer: 'Apex Displays',
    tagline: 'Color-calibrated 6K studio monitor',
    specs: '32" 6K IPS Black · 99% DCI-P3',
    manufacturingCost: 600,
    retailPrice: 1200,
    plannedUnits: 800,
    fundingTarget: 100000,
    minTicket: 2500,
    equityOfferedPct: 8,
    projectedRoiPct: 20,
    launchDate: '2026-11-20',
    fundingDeadline: '2026-12-30',
    imageUrl: '/src/assets/images/launch_studio_monitor_1796144744070.jpg',
    createdAt: '2026-11-20T10:00:00Z',
  },
];

const SAMPLE_INVESTMENTS: InvestmentOffer[] = [
  {
    id: 'inv-1',
    productId: 'p1',
    investorId: 'u-inv-1',
    investorName: 'Marcus Reid',
    investorOrg: 'Northstar Seed Capital',
    amount: 160000,
    instrument: 'equity',
    estimatedSharePct: 8,
    projectedAnnualReturn: 38400,
    note: 'Lead display tranche',
    status: 'approved',
    createdAt: '2026-11-22T09:00:00Z',
  },
  {
    id: 'inv-2',
    productId: 'p2',
    investorId: 'u-inv-2',
    investorName: 'Elena Sato',
    investorOrg: 'Pacific Hardware Fund',
    amount: 100000,
    instrument: 'revenue_share',
    estimatedSharePct: 8,
    projectedAnnualReturn: 20000,
    note: 'Full target subscription',
    status: 'approved',
    createdAt: '2026-11-25T11:00:00Z',
  },
  {
    id: 'inv-3',
    productId: 'p1',
    investorId: 'u-inv-1',
    investorName: 'Marcus Reid',
    investorOrg: 'Northstar Seed Capital',
    amount: 20000,
    instrument: 'equity',
    estimatedSharePct: 1,
    projectedAnnualReturn: 4800,
    note: 'Follow-on allocation',
    status: 'pending',
    createdAt: '2026-11-29T14:00:00Z',
  },
];

test('unit economics, equity share, and projected return math are exact', () => {
  assert.equal(calculateGrossMarginPct(750, 1500), 50);
  assert.equal(calculateEstimatedShare(20000, 200000, 10), 1);
  assert.equal(calculateProjectedReturn(25000, 24), 6000);
});

test('enrichProducts dynamically computes funding progress and stage thresholds', () => {
  const enriched = enrichProducts(
    SAMPLE_PRODUCTS,
    CATEGORIES,
    SAMPLE_INVESTMENTS,
    SETTINGS,
    new Date(2026, 11, 1)
  );
  const tv = enriched.find((p) => p.id === 'p1')!;
  const mon = enriched.find((p) => p.id === 'p2')!;

  assert.equal(tv.approvedRaised, 160000);
  assert.equal(tv.pendingCommitted, 20000);
  assert.equal(tv.fundingPct, 80);
  assert.equal(tv.stage, 'closing_soon');

  assert.equal(mon.approvedRaised, 100000);
  assert.equal(mon.fundingPct, 100);
  assert.equal(mon.stage, 'fully_funded');
});

test('strict 2-role RBAC restricts management/approvals to owner and investing to investor', () => {
  assert.equal(canManageProducts('owner'), true);
  assert.equal(canManageProducts('investor'), false);

  assert.equal(canApproveInvestments('owner'), true);
  assert.equal(canApproveInvestments('investor'), false);

  assert.equal(canEditSettings('owner'), true);
  assert.equal(canEditSettings('investor'), false);

  assert.equal(canSubmitInvestment('investor'), true);
  assert.equal(canSubmitInvestment('owner'), false);
});

test('computeOverviewMetrics aggregates totals accurately from approved vs pending offers', () => {
  const enriched = enrichProducts(SAMPLE_PRODUCTS, CATEGORIES, SAMPLE_INVESTMENTS, SETTINGS);
  const metrics = computeOverviewMetrics(enriched, SAMPLE_INVESTMENTS);

  assert.equal(metrics.totalProducts, 2);
  assert.equal(metrics.closingSoonCount, 1);
  assert.equal(metrics.fullyFundedCount, 1);
  assert.equal(metrics.totalRaised, 260000);
  assert.equal(metrics.totalTarget, 300000);
  assert.equal(metrics.pendingInvestmentsCount, 1);
  assert.equal(metrics.pendingInvestmentsAmount, 20000);
  assert.equal(metrics.uniqueInvestors, 2);
});

test('buildLaunchReportCsv produces clean header and SKU rows', () => {
  const enriched = enrichProducts(SAMPLE_PRODUCTS, CATEGORIES, SAMPLE_INVESTMENTS, SETTINGS);
  const csv = buildLaunchReportCsv(enriched, SAMPLE_INVESTMENTS);
  assert.ok(csv.startsWith('SKU,Product Name,Category'));
  assert.ok(csv.includes('TV-6501'));
  assert.ok(csv.includes('MON-3204'));
});
