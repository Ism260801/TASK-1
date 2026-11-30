export type UserRole = 'owner' | 'manager' | 'staff';

export type UrgencyLevel = 'expired' | 'critical' | 'high' | 'moderate' | 'healthy';

export type DiscountStatus = 'recommended' | 'approved' | 'published' | 'rejected';

export type DashboardSection =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'expiry'
  | 'discounts'
  | 'sales'
  | 'analytics'
  | 'settings';

export interface Store {
  id: string;
  name: string;
  location: string;
  currency: string;
  isDemoData: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  storeId: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

export interface Category {
  id: string;
  storeId: string;
  name: string;
  defaultShelfLifeDays: number;
}

export interface Product {
  id: string;
  storeId: string;
  categoryId: string;
  name: string;
  sku: string;
  barcode: string;
  supplier: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryBatch {
  id: string;
  storeId: string;
  productId: string;
  batchNumber: string;
  quantity: number;
  initialQuantity: number;
  receivedDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  status: 'active' | 'resolved' | 'depleted';
  resolutionNote?: string;
  resolvedAt?: string;
}

export interface StockMovement {
  id: string;
  storeId: string;
  batchId: string;
  productId: string;
  type: 'restock' | 'sale' | 'discount_sale' | 'spoilage' | 'adjustment';
  quantityDelta: number;
  reason: string;
  performedBy: string;
  createdAt: string;
}

export interface ExpiryThresholds {
  criticalDays: number; // 0..criticalDays (default 3)
  highDays: number; // criticalDays+1..highDays (default 7)
  moderateDays: number; // highDays+1..moderateDays (default 15)
}

export interface DiscountRuleConfig {
  criticalDiscountPct: number; // e.g. 30
  highDiscountPct: number; // e.g. 20
  moderateDiscountPct: number; // e.g. 10
  minMarginFloorPct: number; // minimum margin above purchase price (e.g. 5%)
  highStockBonusQty: number; // extra 5% markdown when stock >= threshold
  highStockBonusPct: number; // e.g. 5
}

export interface StoreSettings {
  storeId: string;
  thresholds: ExpiryThresholds;
  discountRules: DiscountRuleConfig;
  requireOwnerApproval: boolean;
}

export interface DiscountRecommendation {
  id: string;
  storeId: string;
  batchId: string;
  productId: string;
  originalPrice: number;
  recommendedDiscountPct: number;
  proposedPrice: number;
  availableQuantityAtCreation: number;
  daysRemainingAtCreation: number;
  explanation: string;
  status: DiscountStatus;
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  offerChannel?: string;
}

export interface SalesRecord {
  id: string;
  storeId: string;
  productId: string;
  batchId: string;
  recommendationId?: string;
  quantitySold: number;
  originalUnitPrice: number;
  soldUnitPrice: number;
  revenue: number;
  estimatedLossAvoided: number;
  isDiscounted: boolean;
  recordedBy: string;
  soldAt: string;
}

export interface NotificationItem {
  id: string;
  storeId: string;
  title: string;
  message: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  read: boolean;
  createdAt: string;
  actionSection?: DashboardSection;
}

export interface EnrichedBatch extends InventoryBatch {
  product: Product;
  categoryName: string;
  daysRemaining: number;
  urgency: UrgencyLevel;
  stockValue: number;
  costValue: number;
  activeRecommendation?: DiscountRecommendation;
  recommendedAction: string;
}

export interface BootstrapPayload {
  store: Store;
  user: UserProfile;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  batches: InventoryBatch[];
  movements: StockMovement[];
  recommendations: DiscountRecommendation[];
  sales: SalesRecord[];
  notifications: NotificationItem[];
}
