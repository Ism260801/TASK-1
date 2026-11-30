import crypto from 'node:crypto';
import type {
  BootstrapPayload,
  Category,
  DiscountRecommendation,
  InventoryBatch,
  NotificationItem,
  Product,
  SalesRecord,
  StockMovement,
  Store,
  StoreSettings,
  UserProfile,
  UserRole,
} from '../src/types/inventory.ts';
import {
  addDaysToDateString,
  calculateDaysRemaining,
  computeSmartDiscountProposal,
  DEFAULT_DISCOUNT_RULES,
  DEFAULT_THRESHOLDS,
} from '../src/domain/intelligence.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface RelationalDatabase {
  stores: Store[];
  users: StoredUser[];
  settings: StoreSettings[];
  categories: Category[];
  products: Product[];
  batches: InventoryBatch[];
  movements: StockMovement[];
  recommendations: DiscountRecommendation[];
  sales: SalesRecord[];
  notifications: NotificationItem[];
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function toPublicUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    storeId: u.storeId,
    name: u.name,
    email: u.email,
    role: u.role,
    title: u.title,
  };
}

export const DEMO_STORE_ID = 'store-roots-rye';

const PRODUCT_IMAGES = {
  milk: '/src/assets/images/product_organic_milk_1796040900749.jpg',
  sourdough: '/src/assets/images/product_sourdough_loaf_1796040902568.jpg',
  yogurt: '/src/assets/images/product_greek_yogurt_1796040902471.jpg',
  juice: '/src/assets/images/product_cold_pressed_juice_1796040902239.jpg',
  cheese: '/src/assets/images/product_artisan_cheese_1796040914462.jpg',
};

export function createSeedDatabase(referenceDate: Date = new Date()): RelationalDatabase {
  const nowIso = referenceDate.toISOString();
  const daysAgoIso = (days: number) =>
    new Date(referenceDate.getTime() - days * 86_400_000).toISOString();

  const store: Store = {
    id: DEMO_STORE_ID,
    name: 'Roots & Rye Market',
    location: 'Portland, OR — Sample Store',
    currency: 'USD',
    isDemoData: true,
    createdAt: daysAgoIso(90),
  };

  const ownerCreds = hashPassword('owner-demo-2026');
  const managerCreds = hashPassword('manager-demo-2026');
  const staffCreds = hashPassword('staff-demo-2026');

  const users: StoredUser[] = [
    {
      id: 'user-owner',
      storeId: DEMO_STORE_ID,
      name: 'Clara Vance',
      email: 'clara@rootsandrye.demo',
      role: 'owner',
      title: 'Store Owner',
      passwordHash: ownerCreds.hash,
      passwordSalt: ownerCreds.salt,
    },
    {
      id: 'user-manager',
      storeId: DEMO_STORE_ID,
      name: 'Marcus Reid',
      email: 'marcus@rootsandrye.demo',
      role: 'manager',
      title: 'Inventory Manager',
      passwordHash: managerCreds.hash,
      passwordSalt: managerCreds.salt,
    },
    {
      id: 'user-staff',
      storeId: DEMO_STORE_ID,
      name: 'Elena Sato',
      email: 'elena@rootsandrye.demo',
      role: 'staff',
      title: 'Floor Associate',
      passwordHash: staffCreds.hash,
      passwordSalt: staffCreds.salt,
    },
  ];

  const settings: StoreSettings[] = [
    {
      storeId: DEMO_STORE_ID,
      thresholds: { ...DEFAULT_THRESHOLDS },
      discountRules: { ...DEFAULT_DISCOUNT_RULES },
      requireOwnerApproval: true,
    },
  ];

  const categories: Category[] = [
    { id: 'cat-dairy', storeId: DEMO_STORE_ID, name: 'Dairy & Chilled', defaultShelfLifeDays: 12 },
    { id: 'cat-bakery', storeId: DEMO_STORE_ID, name: 'Artisan Bakery', defaultShelfLifeDays: 4 },
    { id: 'cat-beverages', storeId: DEMO_STORE_ID, name: 'Cold-Pressed & Juices', defaultShelfLifeDays: 9 },
    { id: 'cat-deli', storeId: DEMO_STORE_ID, name: 'Cheese & Deli', defaultShelfLifeDays: 21 },
    { id: 'cat-produce', storeId: DEMO_STORE_ID, name: 'Fresh Produce', defaultShelfLifeDays: 7 },
    { id: 'cat-pantry', storeId: DEMO_STORE_ID, name: 'Specialty Pantry', defaultShelfLifeDays: 45 },
  ];

  const products: Product[] = [
    {
      id: 'prod-milk',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-dairy',
      name: 'Organic Pasture Whole Milk (1L)',
      sku: 'DRY-1042',
      barcode: '0849102001042',
      supplier: 'Meadowbrook Creamery',
      unit: 'bottles',
      purchasePrice: 3.1,
      sellingPrice: 5.5,
      imageUrl: PRODUCT_IMAGES.milk,
      createdAt: daysAgoIso(45),
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'prod-sourdough',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-bakery',
      name: 'Country Heritage Sourdough Loaf',
      sku: 'BKR-2018',
      barcode: '0849102002018',
      supplier: 'Hearthstone Mill Bakery',
      unit: 'loaves',
      purchasePrice: 3.4,
      sellingPrice: 7.25,
      imageUrl: PRODUCT_IMAGES.sourdough,
      createdAt: daysAgoIso(40),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'prod-yogurt',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-dairy',
      name: 'Terra Strained Greek Yogurt (454g)',
      sku: 'DRY-1089',
      barcode: '0849102001089',
      supplier: 'Terra Organics Dairy',
      unit: 'tubs',
      purchasePrice: 3.6,
      sellingPrice: 6.8,
      imageUrl: PRODUCT_IMAGES.yogurt,
      createdAt: daysAgoIso(35),
      updatedAt: daysAgoIso(3),
    },
    {
      id: 'prod-juice',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-beverages',
      name: 'Botanical Cold-Pressed Green Juice',
      sku: 'BEV-3011',
      barcode: '0849102003011',
      supplier: 'Orchard Press Co.',
      unit: 'bottles',
      purchasePrice: 4.1,
      sellingPrice: 8.5,
      imageUrl: PRODUCT_IMAGES.juice,
      createdAt: daysAgoIso(32),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'prod-cheddar',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-deli',
      name: 'Aged Farmhouse Clothbound Cheddar',
      sku: 'DEL-4024',
      barcode: '0849102004024',
      supplier: 'Alder Creek Creamery',
      unit: 'wedges',
      purchasePrice: 5.8,
      sellingPrice: 11.5,
      imageUrl: PRODUCT_IMAGES.cheese,
      createdAt: daysAgoIso(60),
      updatedAt: daysAgoIso(4),
    },
    {
      id: 'prod-kefir',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-dairy',
      name: 'Cultured Grass-Fed Plain Kefir',
      sku: 'DRY-1104',
      barcode: '0849102001104',
      supplier: 'Meadowbrook Creamery',
      unit: 'bottles',
      purchasePrice: 3.25,
      sellingPrice: 6.2,
      imageUrl: PRODUCT_IMAGES.milk,
      createdAt: daysAgoIso(30),
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'prod-rye-boule',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-bakery',
      name: 'Seeded Dark Rye Boule',
      sku: 'BKR-2055',
      barcode: '0849102002055',
      supplier: 'Hearthstone Mill Bakery',
      unit: 'loaves',
      purchasePrice: 3.7,
      sellingPrice: 7.8,
      imageUrl: PRODUCT_IMAGES.sourdough,
      createdAt: daysAgoIso(28),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'prod-greens',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-produce',
      name: 'Hydroponic Baby Kale & Arugula Mix',
      sku: 'PRD-5012',
      barcode: '0849102005012',
      supplier: 'Willamette Valley Greens',
      unit: 'packs',
      purchasePrice: 2.3,
      sellingPrice: 4.95,
      imageUrl: PRODUCT_IMAGES.juice,
      createdAt: daysAgoIso(25),
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'prod-brie',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-deli',
      name: 'Triple-Cream Soft Ripened Brie',
      sku: 'DEL-4061',
      barcode: '0849102004061',
      supplier: 'Alder Creek Creamery',
      unit: 'wheels',
      purchasePrice: 5.2,
      sellingPrice: 10.4,
      imageUrl: PRODUCT_IMAGES.cheese,
      createdAt: daysAgoIso(22),
      updatedAt: daysAgoIso(3),
    },
    {
      id: 'prod-granola',
      storeId: DEMO_STORE_ID,
      categoryId: 'cat-pantry',
      name: 'Maple Buckwheat Toasted Granola',
      sku: 'PNT-6008',
      barcode: '0849102006008',
      supplier: 'Northwood Roasters',
      unit: 'bags',
      purchasePrice: 4.6,
      sellingPrice: 9.2,
      imageUrl: PRODUCT_IMAGES.sourdough,
      createdAt: daysAgoIso(50),
      updatedAt: daysAgoIso(5),
    },
  ];

  // Dynamic calendar dates anchored to today so every expiry filter band has real live records
  const batches: InventoryBatch[] = [
    {
      id: 'batch-1',
      storeId: DEMO_STORE_ID,
      productId: 'prod-greens',
      batchNumber: 'LOT-PR-881',
      quantity: 9,
      initialQuantity: 24,
      receivedDate: addDaysToDateString(referenceDate, -8),
      expiryDate: addDaysToDateString(referenceDate, -1), // Expired yesterday
      status: 'active',
    },
    {
      id: 'batch-2',
      storeId: DEMO_STORE_ID,
      productId: 'prod-sourdough',
      batchNumber: 'LOT-BK-412',
      quantity: 14,
      initialQuantity: 32,
      receivedDate: addDaysToDateString(referenceDate, -3),
      expiryDate: addDaysToDateString(referenceDate, 0), // Expiring today
      status: 'active',
    },
    {
      id: 'batch-3',
      storeId: DEMO_STORE_ID,
      productId: 'prod-milk',
      batchNumber: 'LOT-DR-904',
      quantity: 28,
      initialQuantity: 48,
      receivedDate: addDaysToDateString(referenceDate, -9),
      expiryDate: addDaysToDateString(referenceDate, 2), // Critical: 2 days
      status: 'active',
    },
    {
      id: 'batch-4',
      storeId: DEMO_STORE_ID,
      productId: 'prod-juice',
      batchNumber: 'LOT-BV-318',
      quantity: 22,
      initialQuantity: 36,
      receivedDate: addDaysToDateString(referenceDate, -6),
      expiryDate: addDaysToDateString(referenceDate, 3), // Critical: 3 days
      status: 'active',
    },
    {
      id: 'batch-5',
      storeId: DEMO_STORE_ID,
      productId: 'prod-yogurt',
      batchNumber: 'LOT-DR-919',
      quantity: 34,
      initialQuantity: 42,
      receivedDate: addDaysToDateString(referenceDate, -7),
      expiryDate: addDaysToDateString(referenceDate, 5), // High: 5 days
      status: 'active',
    },
    {
      id: 'batch-6',
      storeId: DEMO_STORE_ID,
      productId: 'prod-rye-boule',
      batchNumber: 'LOT-BK-420',
      quantity: 16,
      initialQuantity: 20,
      receivedDate: addDaysToDateString(referenceDate, -1),
      expiryDate: addDaysToDateString(referenceDate, 2), // Critical: 2 days
      status: 'active',
    },
    {
      id: 'batch-7',
      storeId: DEMO_STORE_ID,
      productId: 'prod-brie',
      batchNumber: 'LOT-DL-210',
      quantity: 18,
      initialQuantity: 24,
      receivedDate: addDaysToDateString(referenceDate, -12),
      expiryDate: addDaysToDateString(referenceDate, 6), // High: 6 days
      status: 'active',
    },
    {
      id: 'batch-8',
      storeId: DEMO_STORE_ID,
      productId: 'prod-kefir',
      batchNumber: 'LOT-DR-928',
      quantity: 30,
      initialQuantity: 36,
      receivedDate: addDaysToDateString(referenceDate, -4),
      expiryDate: addDaysToDateString(referenceDate, 11), // Moderate: 11 days
      status: 'active',
    },
    {
      id: 'batch-9',
      storeId: DEMO_STORE_ID,
      productId: 'prod-cheddar',
      batchNumber: 'LOT-DL-225',
      quantity: 26,
      initialQuantity: 30,
      receivedDate: addDaysToDateString(referenceDate, -10),
      expiryDate: addDaysToDateString(referenceDate, 14), // Moderate: 14 days
      status: 'active',
    },
    {
      id: 'batch-10',
      storeId: DEMO_STORE_ID,
      productId: 'prod-milk',
      batchNumber: 'LOT-DR-950',
      quantity: 44,
      initialQuantity: 44,
      receivedDate: addDaysToDateString(referenceDate, -1),
      expiryDate: addDaysToDateString(referenceDate, 18), // Healthy: 18 days
      status: 'active',
    },
    {
      id: 'batch-11',
      storeId: DEMO_STORE_ID,
      productId: 'prod-granola',
      batchNumber: 'LOT-PN-109',
      quantity: 52,
      initialQuantity: 60,
      receivedDate: addDaysToDateString(referenceDate, -14),
      expiryDate: addDaysToDateString(referenceDate, 38), // Healthy: 38 days
      status: 'active',
    },
    {
      id: 'batch-12',
      storeId: DEMO_STORE_ID,
      productId: 'prod-cheddar',
      batchNumber: 'LOT-DL-240',
      quantity: 20,
      initialQuantity: 20,
      receivedDate: addDaysToDateString(referenceDate, -2),
      expiryDate: addDaysToDateString(referenceDate, 27), // Healthy: 27 days
      status: 'active',
    },
  ];

  // Generate transparent rule-based sample recommendations across all 4 workflow states
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const batchMap = new Map(batches.map((b) => [b.id, b]));

  const buildSeedRec = (
    id: string,
    batchId: string,
    status: DiscountRecommendation['status'],
    extra: Partial<DiscountRecommendation> = {}
  ): DiscountRecommendation => {
    const batch = batchMap.get(batchId)!;
    const product = prodMap.get(batch.productId)!;
    const daysRemaining = calculateDaysRemaining(batch.expiryDate, referenceDate);
    const proposal = computeSmartDiscountProposal(
      product,
      batch,
      daysRemaining,
      DEFAULT_THRESHOLDS,
      DEFAULT_DISCOUNT_RULES
    );
    return {
      id,
      storeId: DEMO_STORE_ID,
      batchId: batch.id,
      productId: product.id,
      originalPrice: product.sellingPrice,
      recommendedDiscountPct: proposal.recommendedDiscountPct,
      proposedPrice: proposal.proposedPrice,
      availableQuantityAtCreation: batch.quantity,
      daysRemainingAtCreation: daysRemaining,
      explanation: proposal.explanation,
      status,
      createdAt: daysAgoIso(1),
      updatedAt: nowIso,
      ...extra,
    };
  };

  const recommendations: DiscountRecommendation[] = [
    // Pending owner review (Recommended)
    buildSeedRec('rec-milk-crit', 'batch-3', 'recommended'),
    buildSeedRec('rec-yogurt-high', 'batch-5', 'recommended'),
    // Approved by owner, ready to publish
    buildSeedRec('rec-sourdough-today', 'batch-2', 'approved', {
      approvedBy: 'Clara Vance',
      approvedAt: daysAgoIso(0.2),
      offerChannel: 'In-Store Shelf Tag & POS',
    }),
    // Explicitly approved and published
    buildSeedRec('rec-juice-pub', 'batch-4', 'published', {
      approvedBy: 'Clara Vance',
      approvedAt: daysAgoIso(1.5),
      publishedBy: 'Clara Vance',
      publishedAt: daysAgoIso(1.4),
      offerChannel: 'In-Store Shelf Tag, POS & Local App',
    }),
    buildSeedRec('rec-brie-pub', 'batch-7', 'published', {
      approvedBy: 'Clara Vance',
      approvedAt: daysAgoIso(2),
      publishedBy: 'Clara Vance',
      publishedAt: daysAgoIso(1.9),
      offerChannel: 'Deli Counter Feature & POS',
    }),
    // Historical rejected recommendation
    buildSeedRec('rec-kefir-rej', 'batch-8', 'rejected', {
      rejectedBy: 'Clara Vance',
      rejectedAt: daysAgoIso(2.5),
      rejectionReason: 'Weekend foot traffic expected to clear batch at full price.',
    }),
  ];

  // Realistic sales records clearly distinguishing actual recovered revenue vs estimated loss avoided
  const sales: SalesRecord[] = [
    {
      id: 'sale-101',
      storeId: DEMO_STORE_ID,
      productId: 'prod-juice',
      batchId: 'batch-4',
      recommendationId: 'rec-juice-pub',
      quantitySold: 14,
      originalUnitPrice: 8.5,
      soldUnitPrice: 5.95,
      revenue: 83.3,
      estimatedLossAvoided: 119.0,
      isDiscounted: true,
      recordedBy: 'Marcus Reid',
      soldAt: daysAgoIso(0.8),
    },
    {
      id: 'sale-102',
      storeId: DEMO_STORE_ID,
      productId: 'prod-brie',
      batchId: 'batch-7',
      recommendationId: 'rec-brie-pub',
      quantitySold: 6,
      originalUnitPrice: 10.4,
      soldUnitPrice: 8.32,
      revenue: 49.92,
      estimatedLossAvoided: 62.4,
      isDiscounted: true,
      recordedBy: 'Clara Vance',
      soldAt: daysAgoIso(1.2),
    },
    {
      id: 'sale-103',
      storeId: DEMO_STORE_ID,
      productId: 'prod-sourdough',
      batchId: 'batch-2',
      quantitySold: 18,
      originalUnitPrice: 7.25,
      soldUnitPrice: 5.08,
      revenue: 91.44,
      estimatedLossAvoided: 130.5,
      isDiscounted: true,
      recordedBy: 'Elena Sato',
      soldAt: daysAgoIso(2.1),
    },
    {
      id: 'sale-104',
      storeId: DEMO_STORE_ID,
      productId: 'prod-milk',
      batchId: 'batch-3',
      quantitySold: 20,
      originalUnitPrice: 5.5,
      soldUnitPrice: 3.85,
      revenue: 77.0,
      estimatedLossAvoided: 110.0,
      isDiscounted: true,
      recordedBy: 'Marcus Reid',
      soldAt: daysAgoIso(4.5),
    },
    {
      id: 'sale-105',
      storeId: DEMO_STORE_ID,
      productId: 'prod-yogurt',
      batchId: 'batch-5',
      quantitySold: 8,
      originalUnitPrice: 6.8,
      soldUnitPrice: 6.8,
      revenue: 54.4,
      estimatedLossAvoided: 0,
      isDiscounted: false,
      recordedBy: 'Elena Sato',
      soldAt: daysAgoIso(1.5),
    },
    {
      id: 'sale-106',
      storeId: DEMO_STORE_ID,
      productId: 'prod-cheddar',
      batchId: 'batch-9',
      quantitySold: 12,
      originalUnitPrice: 11.5,
      soldUnitPrice: 9.2,
      revenue: 110.4,
      estimatedLossAvoided: 138.0,
      isDiscounted: true,
      recordedBy: 'Clara Vance',
      soldAt: daysAgoIso(6.2),
    },
    {
      id: 'sale-107',
      storeId: DEMO_STORE_ID,
      productId: 'prod-granola',
      batchId: 'batch-11',
      quantitySold: 8,
      originalUnitPrice: 9.2,
      soldUnitPrice: 9.2,
      revenue: 73.6,
      estimatedLossAvoided: 0,
      isDiscounted: false,
      recordedBy: 'Elena Sato',
      soldAt: daysAgoIso(3.4),
    },
  ];

  const movements: StockMovement[] = [
    {
      id: 'mov-1',
      storeId: DEMO_STORE_ID,
      batchId: 'batch-10',
      productId: 'prod-milk',
      type: 'restock',
      quantityDelta: 44,
      reason: 'Scheduled delivery from Meadowbrook Creamery',
      performedBy: 'Marcus Reid',
      createdAt: daysAgoIso(1),
    },
    {
      id: 'mov-2',
      storeId: DEMO_STORE_ID,
      batchId: 'batch-4',
      productId: 'prod-juice',
      type: 'discount_sale',
      quantityDelta: -14,
      reason: 'Sold under published 30% expiry clearance offer',
      performedBy: 'Marcus Reid',
      createdAt: daysAgoIso(0.8),
    },
    {
      id: 'mov-3',
      storeId: DEMO_STORE_ID,
      batchId: 'batch-7',
      productId: 'prod-brie',
      type: 'discount_sale',
      quantityDelta: -6,
      reason: 'Deli counter 20% markdown sell-through',
      performedBy: 'Clara Vance',
      createdAt: daysAgoIso(1.2),
    },
    {
      id: 'mov-4',
      storeId: DEMO_STORE_ID,
      batchId: 'batch-1',
      productId: 'prod-greens',
      type: 'spoilage',
      quantityDelta: -4,
      reason: 'Removed damaged clamshells during morning walk',
      performedBy: 'Elena Sato',
      createdAt: daysAgoIso(1.6),
    },
    {
      id: 'mov-5',
      storeId: DEMO_STORE_ID,
      batchId: 'batch-2',
      productId: 'prod-sourdough',
      type: 'sale',
      quantityDelta: -18,
      reason: 'Daily bakery register checkout',
      performedBy: 'Elena Sato',
      createdAt: daysAgoIso(2.1),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      storeId: DEMO_STORE_ID,
      title: 'Expired batch requires removal',
      message: 'Hydroponic Baby Kale (LOT-PR-881) passed expiry with 9 packs remaining.',
      severity: 'critical',
      read: false,
      createdAt: daysAgoIso(0.1),
      actionSection: 'expiry',
    },
    {
      id: 'notif-2',
      storeId: DEMO_STORE_ID,
      title: '2 smart discount proposals awaiting owner approval',
      message: 'Organic Whole Milk (35%) and Terra Greek Yogurt (25%) require explicit review.',
      severity: 'warning',
      read: false,
      createdAt: daysAgoIso(0.3),
      actionSection: 'discounts',
    },
    {
      id: 'notif-3',
      storeId: DEMO_STORE_ID,
      title: 'Approved offer ready to publish',
      message: 'Country Heritage Sourdough Loaf (30% off) is approved and waiting to go live.',
      severity: 'info',
      read: false,
      createdAt: daysAgoIso(0.5),
      actionSection: 'discounts',
    },
    {
      id: 'notif-4',
      storeId: DEMO_STORE_ID,
      title: 'Discounted batch recovery recorded',
      message: '14 bottles of Botanical Green Juice sold under published offer ($83.30 recovered).',
      severity: 'success',
      read: true,
      createdAt: daysAgoIso(0.8),
      actionSection: 'sales',
    },
  ];

  return {
    stores: [store],
    users,
    settings,
    categories,
    products,
    batches,
    movements,
    recommendations,
    sales,
    notifications,
  };
}

export class InventoryStore {
  private db: RelationalDatabase;
  private sessions = new Map<string, { userId: string; storeId: string; createdAt: number }>();

  constructor() {
    this.db = createSeedDatabase(new Date());
  }

  resetDemoData(): void {
    this.db = createSeedDatabase(new Date());
  }

  createSession(user: StoredUser): string {
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions.set(token, {
      userId: user.id,
      storeId: user.storeId,
      createdAt: Date.now(),
    });
    return token;
  }

  getUserByToken(token: string): StoredUser | undefined {
    const session = this.sessions.get(token);
    if (!session) return undefined;
    return this.db.users.find((u) => u.id === session.userId);
  }

  deleteSession(token: string): void {
    this.sessions.delete(token);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.db.users.find((u) => u.email.toLowerCase() === normalized);
  }

  getDemoUserByRole(role: UserRole): StoredUser {
    const found = this.db.users.find((u) => u.storeId === DEMO_STORE_ID && u.role === role);
    return found ?? this.db.users[0];
  }

  registerUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    storeName?: string;
  }): { user: StoredUser; token: string } {
    const existing = this.findUserByEmail(input.email);
    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const storeId = DEMO_STORE_ID;
    const { hash, salt } = hashPassword(input.password);
    const titleByRole: Record<UserRole, string> = {
      owner: 'Store Owner',
      manager: 'Inventory Manager',
      staff: 'Floor Associate',
    };

    const user: StoredUser = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      storeId,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      title: titleByRole[input.role],
      passwordHash: hash,
      passwordSalt: salt,
    };

    this.db.users.push(user);
    const token = this.createSession(user);
    return { user, token };
  }

  getBootstrap(user: StoredUser): BootstrapPayload {
    const storeId = user.storeId;
    const store = this.db.stores.find((s) => s.id === storeId) ?? this.db.stores[0];
    const settings =
      this.db.settings.find((s) => s.storeId === storeId) ?? {
        storeId,
        thresholds: { ...DEFAULT_THRESHOLDS },
        discountRules: { ...DEFAULT_DISCOUNT_RULES },
        requireOwnerApproval: true,
      };

    return {
      store,
      user: toPublicUser(user),
      settings,
      categories: this.db.categories.filter((c) => c.storeId === storeId),
      products: this.db.products.filter((p) => p.storeId === storeId),
      batches: this.db.batches.filter((b) => b.storeId === storeId),
      movements: this.db.movements
        .filter((m) => m.storeId === storeId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      recommendations: this.db.recommendations
        .filter((r) => r.storeId === storeId)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
      sales: this.db.sales
        .filter((s) => s.storeId === storeId)
        .sort((a, b) => (a.soldAt < b.soldAt ? 1 : -1)),
      notifications: this.db.notifications
        .filter((n) => n.storeId === storeId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    };
  }

  getSettings(storeId: string): StoreSettings {
    const existing = this.db.settings.find((s) => s.storeId === storeId);
    if (existing) return existing;
    const fallback: StoreSettings = {
      storeId,
      thresholds: { ...DEFAULT_THRESHOLDS },
      discountRules: { ...DEFAULT_DISCOUNT_RULES },
      requireOwnerApproval: true,
    };
    this.db.settings.push(fallback);
    return fallback;
  }

  createProduct(
    user: StoredUser,
    input: {
      name: string;
      sku: string;
      barcode: string;
      categoryId: string;
      supplier: string;
      unit: string;
      purchasePrice: number;
      sellingPrice: number;
      imageUrl?: string;
      initialBatch?: {
        batchNumber: string;
        quantity: number;
        expiryDate: string;
      };
    }
  ): { product: Product; batch?: InventoryBatch } {
    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      categoryId: input.categoryId,
      name: input.name.trim(),
      sku: input.sku.trim().toUpperCase(),
      barcode: input.barcode.trim(),
      supplier: input.supplier.trim(),
      unit: input.unit.trim() || 'units',
      purchasePrice: Number(input.purchasePrice.toFixed(2)),
      sellingPrice: Number(input.sellingPrice.toFixed(2)),
      imageUrl: input.imageUrl?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };

    this.db.products.unshift(product);

    let batch: InventoryBatch | undefined;
    if (input.initialBatch && input.initialBatch.quantity > 0) {
      batch = this.createBatch(user, {
        productId: product.id,
        batchNumber: input.initialBatch.batchNumber,
        quantity: input.initialBatch.quantity,
        expiryDate: input.initialBatch.expiryDate,
      });
    }

    return { product, batch };
  }

  updateProduct(
    user: StoredUser,
    productId: string,
    input: Partial<Omit<Product, 'id' | 'storeId' | 'createdAt'>>
  ): Product {
    const idx = this.db.products.findIndex((p) => p.id === productId && p.storeId === user.storeId);
    if (idx === -1) throw new Error('Product not found.');
    const current = this.db.products[idx];
    const updated: Product = {
      ...current,
      ...input,
      sku: input.sku ? input.sku.trim().toUpperCase() : current.sku,
      name: input.name ? input.name.trim() : current.name,
      purchasePrice:
        input.purchasePrice !== undefined ? Number(input.purchasePrice.toFixed(2)) : current.purchasePrice,
      sellingPrice:
        input.sellingPrice !== undefined ? Number(input.sellingPrice.toFixed(2)) : current.sellingPrice,
      updatedAt: new Date().toISOString(),
    };
    this.db.products[idx] = updated;
    return updated;
  }

  deleteProduct(user: StoredUser, productId: string): void {
    const exists = this.db.products.some((p) => p.id === productId && p.storeId === user.storeId);
    if (!exists) throw new Error('Product not found.');
    this.db.products = this.db.products.filter((p) => !(p.id === productId && p.storeId === user.storeId));
    this.db.batches = this.db.batches.filter((b) => !(b.productId === productId && b.storeId === user.storeId));
    this.db.recommendations = this.db.recommendations.filter(
      (r) => !(r.productId === productId && r.storeId === user.storeId)
    );
  }

  createBatch(
    user: StoredUser,
    input: {
      productId: string;
      batchNumber: string;
      quantity: number;
      expiryDate: string;
      receivedDate?: string;
    }
  ): InventoryBatch {
    const product = this.db.products.find((p) => p.id === input.productId && p.storeId === user.storeId);
    if (!product) throw new Error('Product not found in this store.');

    const now = new Date();
    const batch: InventoryBatch = {
      id: `batch-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      productId: product.id,
      batchNumber: input.batchNumber.trim().toUpperCase(),
      quantity: input.quantity,
      initialQuantity: input.quantity,
      receivedDate: input.receivedDate || addDaysToDateString(now, 0),
      expiryDate: input.expiryDate,
      status: 'active',
    };
    this.db.batches.unshift(batch);

    this.db.movements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      batchId: batch.id,
      productId: product.id,
      type: 'restock',
      quantityDelta: input.quantity,
      reason: `Batch ${batch.batchNumber} received`,
      performedBy: user.name,
      createdAt: now.toISOString(),
    });

    return batch;
  }

  adjustBatchStock(
    user: StoredUser,
    batchId: string,
    input: {
      quantityDelta: number;
      type: StockMovement['type'];
      reason: string;
    }
  ): InventoryBatch {
    const batch = this.db.batches.find((b) => b.id === batchId && b.storeId === user.storeId);
    if (!batch) throw new Error('Inventory batch not found.');

    const nextQty = batch.quantity + input.quantityDelta;
    if (nextQty < 0) {
      throw new Error('Stock quantity cannot be reduced below zero.');
    }

    batch.quantity = nextQty;
    if (batch.quantity === 0 && batch.status === 'active') {
      batch.status = 'depleted';
    } else if (batch.quantity > 0 && batch.status === 'depleted') {
      batch.status = 'active';
    }

    this.db.movements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      batchId: batch.id,
      productId: batch.productId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      reason: input.reason.trim() || 'Manual stock adjustment',
      performedBy: user.name,
      createdAt: new Date().toISOString(),
    });

    return batch;
  }

  resolveBatch(user: StoredUser, batchId: string, note: string): InventoryBatch {
    const batch = this.db.batches.find((b) => b.id === batchId && b.storeId === user.storeId);
    if (!batch) throw new Error('Inventory batch not found.');

    const previousQty = batch.quantity;
    batch.status = 'resolved';
    batch.resolutionNote = note.trim() || 'Marked resolved by team';
    batch.resolvedAt = new Date().toISOString();
    batch.quantity = 0;

    if (previousQty > 0) {
      this.db.movements.unshift({
        id: `mov-${crypto.randomUUID().slice(0, 8)}`,
        storeId: user.storeId,
        batchId: batch.id,
        productId: batch.productId,
        type: 'adjustment',
        quantityDelta: -previousQty,
        reason: batch.resolutionNote,
        performedBy: user.name,
        createdAt: batch.resolvedAt,
      });
    }

    return batch;
  }

  generateRecommendationForBatch(user: StoredUser, batchId: string): DiscountRecommendation {
    const batch = this.db.batches.find((b) => b.id === batchId && b.storeId === user.storeId);
    if (!batch) throw new Error('Inventory batch not found.');
    const product = this.db.products.find((p) => p.id === batch.productId && p.storeId === user.storeId);
    if (!product) throw new Error('Product not found.');

    const settings = this.getSettings(user.storeId);
    const daysRemaining = calculateDaysRemaining(batch.expiryDate, new Date());
    const proposal = computeSmartDiscountProposal(
      product,
      batch,
      daysRemaining,
      settings.thresholds,
      settings.discountRules
    );

    if (!proposal.eligible) {
      throw new Error(proposal.explanation);
    }

    // Check if an active recommended/approved/published recommendation already exists
    const existing = this.db.recommendations.find(
      (r) =>
        r.storeId === user.storeId &&
        r.batchId === batch.id &&
        (r.status === 'recommended' || r.status === 'approved' || r.status === 'published')
    );
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const rec: DiscountRecommendation = {
      id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      batchId: batch.id,
      productId: product.id,
      originalPrice: product.sellingPrice,
      recommendedDiscountPct: proposal.recommendedDiscountPct,
      proposedPrice: proposal.proposedPrice,
      availableQuantityAtCreation: batch.quantity,
      daysRemainingAtCreation: daysRemaining,
      explanation: proposal.explanation,
      // CRITICAL: Always starts in 'recommended' state; never auto-published.
      status: 'recommended',
      createdAt: now,
      updatedAt: now,
    };

    this.db.recommendations.unshift(rec);
    this.db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      title: `Discount proposal generated for ${product.name}`,
      message: `${rec.recommendedDiscountPct}% suggested markdown on ${batch.batchNumber}. Awaiting owner approval.`,
      severity: 'warning',
      read: false,
      createdAt: now,
      actionSection: 'discounts',
    });

    return rec;
  }

  editRecommendation(
    user: StoredUser,
    recommendationId: string,
    discountPct: number,
    offerChannel?: string
  ): DiscountRecommendation {
    const rec = this.db.recommendations.find(
      (r) => r.id === recommendationId && r.storeId === user.storeId
    );
    if (!rec) throw new Error('Discount recommendation not found.');
    if (rec.status === 'published') {
      throw new Error('Published offers cannot be modified directly.');
    }

    const clamped = Math.min(75, Math.max(5, Math.round(discountPct)));
    rec.recommendedDiscountPct = clamped;
    rec.proposedPrice = Number((rec.originalPrice * (1 - clamped / 100)).toFixed(2));
    if (offerChannel !== undefined) {
      rec.offerChannel = offerChannel.trim() || undefined;
    }
    rec.updatedAt = new Date().toISOString();
    return rec;
  }

  approveRecommendation(
    user: StoredUser,
    recommendationId: string,
    offerChannel?: string
  ): DiscountRecommendation {
    const rec = this.db.recommendations.find(
      (r) => r.id === recommendationId && r.storeId === user.storeId
    );
    if (!rec) throw new Error('Discount recommendation not found.');
    if (rec.status !== 'recommended') {
      throw new Error(`Cannot approve a recommendation in "${rec.status}" status.`);
    }

    const now = new Date().toISOString();
    rec.status = 'approved';
    rec.approvedBy = user.name;
    rec.approvedAt = now;
    rec.offerChannel = offerChannel?.trim() || rec.offerChannel || 'In-Store Shelf Tag & POS';
    rec.updatedAt = now;

    return rec;
  }

  rejectRecommendation(
    user: StoredUser,
    recommendationId: string,
    reason: string
  ): DiscountRecommendation {
    const rec = this.db.recommendations.find(
      (r) => r.id === recommendationId && r.storeId === user.storeId
    );
    if (!rec) throw new Error('Discount recommendation not found.');
    if (rec.status === 'published') {
      throw new Error('Published offers cannot be rejected.');
    }

    const now = new Date().toISOString();
    rec.status = 'rejected';
    rec.rejectedBy = user.name;
    rec.rejectedAt = now;
    rec.rejectionReason = reason.trim() || 'Declined by store owner';
    rec.updatedAt = now;
    return rec;
  }

  publishRecommendation(
    user: StoredUser,
    recommendationId: string,
    offerChannel?: string
  ): DiscountRecommendation {
    const rec = this.db.recommendations.find(
      (r) => r.id === recommendationId && r.storeId === user.storeId
    );
    if (!rec) throw new Error('Discount recommendation not found.');
    if (rec.status !== 'approved') {
      throw new Error(
        'Owner approval is strictly required before an offer can be published.'
      );
    }

    const now = new Date().toISOString();
    rec.status = 'published';
    rec.publishedBy = user.name;
    rec.publishedAt = now;
    rec.offerChannel = offerChannel?.trim() || rec.offerChannel || 'In-Store Shelf Tag & POS';
    rec.updatedAt = now;

    const product = this.db.products.find((p) => p.id === rec.productId);
    this.db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      title: `Offer published: ${product?.name ?? 'Product'}`,
      message: `${rec.recommendedDiscountPct}% markdown ($${rec.proposedPrice.toFixed(2)}) is now live on ${rec.offerChannel}.`,
      severity: 'success',
      read: false,
      createdAt: now,
      actionSection: 'sales',
    });

    return rec;
  }

  recordSale(
    user: StoredUser,
    input: {
      batchId: string;
      quantitySold: number;
      recommendationId?: string;
    }
  ): SalesRecord {
    const batch = this.db.batches.find((b) => b.id === input.batchId && b.storeId === user.storeId);
    if (!batch) throw new Error('Batch not found.');
    if (input.quantitySold <= 0 || input.quantitySold > batch.quantity) {
      throw new Error(`Quantity sold must be between 1 and ${batch.quantity}.`);
    }

    const product = this.db.products.find((p) => p.id === batch.productId && p.storeId === user.storeId);
    if (!product) throw new Error('Product not found.');

    const publishedOffer = input.recommendationId
      ? this.db.recommendations.find(
          (r) =>
            r.id === input.recommendationId &&
            r.storeId === user.storeId &&
            r.status === 'published'
        )
      : this.db.recommendations.find(
          (r) => r.batchId === batch.id && r.storeId === user.storeId && r.status === 'published'
        );

    const isDiscounted = Boolean(publishedOffer);
    const soldUnitPrice = publishedOffer ? publishedOffer.proposedPrice : product.sellingPrice;
    const revenue = Number((soldUnitPrice * input.quantitySold).toFixed(2));
    const estimatedLossAvoided = isDiscounted
      ? Number((product.sellingPrice * input.quantitySold).toFixed(2))
      : 0;

    batch.quantity -= input.quantitySold;
    if (batch.quantity === 0) {
      batch.status = 'depleted';
    }

    const now = new Date().toISOString();
    const sale: SalesRecord = {
      id: `sale-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      productId: product.id,
      batchId: batch.id,
      recommendationId: publishedOffer?.id,
      quantitySold: input.quantitySold,
      originalUnitPrice: product.sellingPrice,
      soldUnitPrice,
      revenue,
      estimatedLossAvoided,
      isDiscounted,
      recordedBy: user.name,
      soldAt: now,
    };
    this.db.sales.unshift(sale);

    this.db.movements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      storeId: user.storeId,
      batchId: batch.id,
      productId: product.id,
      type: isDiscounted ? 'discount_sale' : 'sale',
      quantityDelta: -input.quantitySold,
      reason: isDiscounted
        ? `Sold ${input.quantitySold} ${product.unit} via published ${publishedOffer?.recommendedDiscountPct}% offer`
        : `Standard register sale (${input.quantitySold} ${product.unit})`,
      performedBy: user.name,
      createdAt: now,
    });

    return sale;
  }

  updateSettings(
    user: StoredUser,
    input: {
      storeName?: string;
      storeLocation?: string;
      thresholds?: StoreSettings['thresholds'];
      discountRules?: StoreSettings['discountRules'];
    }
  ): { store: Store; settings: StoreSettings } {
    const store = this.db.stores.find((s) => s.id === user.storeId)!;
    if (input.storeName) store.name = input.storeName.trim();
    if (input.storeLocation) store.location = input.storeLocation.trim();

    const settings = this.getSettings(user.storeId);
    if (input.thresholds) {
      settings.thresholds = { ...input.thresholds };
    }
    if (input.discountRules) {
      settings.discountRules = { ...input.discountRules };
    }
    return { store, settings };
  }

  markAllNotificationsRead(user: StoredUser): void {
    for (const notif of this.db.notifications) {
      if (notif.storeId === user.storeId) {
        notif.read = true;
      }
    }
  }
}
