import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInventoryReportCsv,
  calculateDaysRemaining,
  canApproveDiscount,
  canEditSettings,
  classifyUrgency,
  computeOverviewMetrics,
  computeSmartDiscountProposal,
  DEFAULT_DISCOUNT_RULES,
  DEFAULT_THRESHOLDS,
  enrichBatches,
} from './intelligence';
import type {
  Category,
  DiscountRecommendation,
  InventoryBatch,
  Product,
  SalesRecord,
} from '../types/inventory';

const sampleProduct: Product = {
  id: 'prod-1',
  storeId: 'store-1',
  categoryId: 'cat-dairy',
  name: 'Organic Whole Milk',
  sku: 'DRY-1042',
  barcode: '0849102001042',
  supplier: 'Meadowbrook Creamery',
  unit: 'bottles',
  purchasePrice: 3.1,
  sellingPrice: 5.5,
  createdAt: '2026-11-01T09:00:00.000Z',
  updatedAt: '2026-11-01T09:00:00.000Z',
};

const sampleCategories: Category[] = [
  { id: 'cat-dairy', storeId: 'store-1', name: 'Dairy & Chilled', defaultShelfLifeDays: 10 },
];

test('calculateDaysRemaining computes exact calendar differences across bands', () => {
  const ref = '2026-11-30';
  assert.equal(calculateDaysRemaining('2026-11-28', ref), -2);
  assert.equal(calculateDaysRemaining('2026-11-30', ref), 0);
  assert.equal(calculateDaysRemaining('2026-12-03', ref), 3);
  assert.equal(calculateDaysRemaining('2026-12-07', ref), 7);
  assert.equal(calculateDaysRemaining('2026-12-20', ref), 20);
});

test('classifyUrgency honors configurable store thresholds', () => {
  assert.equal(classifyUrgency(-1, DEFAULT_THRESHOLDS), 'expired');
  assert.equal(classifyUrgency(0, DEFAULT_THRESHOLDS), 'critical');
  assert.equal(classifyUrgency(3, DEFAULT_THRESHOLDS), 'critical');
  assert.equal(classifyUrgency(4, DEFAULT_THRESHOLDS), 'high');
  assert.equal(classifyUrgency(7, DEFAULT_THRESHOLDS), 'high');
  assert.equal(classifyUrgency(12, DEFAULT_THRESHOLDS), 'moderate');
  assert.equal(classifyUrgency(16, DEFAULT_THRESHOLDS), 'healthy');

  const stricterThresholds = { criticalDays: 2, highDays: 5, moderateDays: 10 };
  assert.equal(classifyUrgency(3, stricterThresholds), 'high');
  assert.equal(classifyUrgency(11, stricterThresholds), 'healthy');
});

test('computeSmartDiscountProposal recommends transparent markdown and protects margin floor', () => {
  const criticalBatch: InventoryBatch = {
    id: 'batch-1',
    storeId: 'store-1',
    productId: 'prod-1',
    batchNumber: 'LOT-2611A',
    quantity: 30,
    initialQuantity: 40,
    receivedDate: '2026-11-22',
    expiryDate: '2026-12-02',
    status: 'active',
  };

  const proposal = computeSmartDiscountProposal(
    sampleProduct,
    criticalBatch,
    2,
    DEFAULT_THRESHOLDS,
    DEFAULT_DISCOUNT_RULES
  );

  assert.equal(proposal.eligible, true);
  // Base 30% + 5% volume bonus for >= 25 units = 35%
  assert.equal(proposal.recommendedDiscountPct, 35);
  assert.equal(proposal.proposedPrice, 3.58);
  assert.ok(proposal.proposedPrice >= sampleProduct.purchasePrice);
  assert.match(proposal.explanation, /Critical/);
  assert.match(proposal.explanation, /high-stock velocity adjustment/);

  // Expired batch must never be eligible for consumer discount
  const expiredProposal = computeSmartDiscountProposal(
    sampleProduct,
    criticalBatch,
    -1,
    DEFAULT_THRESHOLDS,
    DEFAULT_DISCOUNT_RULES
  );
  assert.equal(expiredProposal.eligible, false);
  assert.equal(expiredProposal.recommendedDiscountPct, 0);
});

test('RBAC restricts discount approval to owners and settings to owners/managers', () => {
  assert.equal(canApproveDiscount('owner'), true);
  assert.equal(canApproveDiscount('manager'), false);
  assert.equal(canApproveDiscount('staff'), false);

  assert.equal(canEditSettings('owner'), true);
  assert.equal(canEditSettings('manager'), true);
  assert.equal(canEditSettings('staff'), false);
});

test('computeOverviewMetrics and CSV export derive accurate totals from records', () => {
  const batches: InventoryBatch[] = [
    {
      id: 'batch-crit',
      storeId: 'store-1',
      productId: 'prod-1',
      batchNumber: 'LOT-01',
      quantity: 10,
      initialQuantity: 20,
      receivedDate: '2026-11-24',
      expiryDate: '2026-12-02',
      status: 'active',
    },
    {
      id: 'batch-healthy',
      storeId: 'store-1',
      productId: 'prod-1',
      batchNumber: 'LOT-02',
      quantity: 20,
      initialQuantity: 20,
      receivedDate: '2026-11-29',
      expiryDate: '2026-12-25',
      status: 'active',
    },
  ];

  const recs: DiscountRecommendation[] = [
    {
      id: 'rec-1',
      storeId: 'store-1',
      batchId: 'batch-crit',
      productId: 'prod-1',
      originalPrice: 5.5,
      recommendedDiscountPct: 30,
      proposedPrice: 3.85,
      availableQuantityAtCreation: 10,
      daysRemainingAtCreation: 2,
      explanation: 'Critical window markdown',
      status: 'recommended',
      createdAt: '2026-11-30T08:00:00.000Z',
      updatedAt: '2026-11-30T08:00:00.000Z',
    },
  ];

  const sales: SalesRecord[] = [
    {
      id: 'sale-1',
      storeId: 'store-1',
      productId: 'prod-1',
      batchId: 'batch-crit',
      recommendationId: 'rec-1',
      quantitySold: 6,
      originalUnitPrice: 5.5,
      soldUnitPrice: 3.85,
      revenue: 23.1,
      estimatedLossAvoided: 33.0,
      isDiscounted: true,
      recordedBy: 'Clara Vance',
      soldAt: '2026-11-29T16:00:00.000Z',
    },
  ];

  const enriched = enrichBatches(batches, [sampleProduct], sampleCategories, recs, DEFAULT_THRESHOLDS, '2026-11-30');
  const metrics = computeOverviewMetrics([sampleProduct], enriched, recs, sales);

  assert.equal(metrics.totalProducts, 1);
  assert.equal(metrics.totalActiveUnits, 30);
  assert.equal(metrics.totalInventoryValue, 165.0);
  assert.equal(metrics.expiringSoonBatches, 1);
  assert.equal(metrics.actualRecoveredRevenue, 23.1);
  assert.equal(metrics.estimatedLossAvoided, 33.0);
  assert.equal(metrics.pendingApprovalCount, 1);

  const csv = buildInventoryReportCsv(enriched);
  assert.match(csv, /^SKU,Product Name,Category/);
  assert.match(csv, /DRY-1042,Organic Whole Milk,Dairy & Chilled,LOT-01/);
});
