export type UserRole = 'owner' | 'investor';

export type DashboardSection =
  | 'overview'
  | 'products'
  | 'investments'
  | 'portfolio'
  | 'analytics'
  | 'settings';

export type FundingStage = 'open' | 'closing_soon' | 'fully_funded' | 'draft';

export type InvestmentInstrument = 'equity' | 'revenue_share' | 'preorder_batch';

export type InvestmentStatus = 'pending' | 'approved' | 'declined';

export interface Workspace {
  id: string;
  name: string;
  location: string;
  currency: string;
}

export interface UserProfile {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  organization?: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface LaunchProduct {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  manufacturer: string;
  tagline: string;
  specs: string;
  manufacturingCost: number;
  retailPrice: number;
  plannedUnits: number;
  fundingTarget: number;
  minTicket: number;
  equityOfferedPct: number;
  projectedRoiPct: number;
  launchDate: string; // YYYY-MM-DD
  fundingDeadline: string; // YYYY-MM-DD
  manualDraft?: boolean;
  imageUrl: string;
  createdAt: string;
}

export interface InvestmentOffer {
  id: string;
  productId: string;
  investorId: string;
  investorName: string;
  investorOrg: string;
  amount: number;
  instrument: InvestmentInstrument;
  estimatedSharePct: number;
  projectedAnnualReturn: number;
  note: string;
  status: InvestmentStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  declineReason?: string;
}

export interface ActivityLog {
  id: string;
  productId?: string;
  type:
    | 'investment_submitted'
    | 'investment_approved'
    | 'investment_declined'
    | 'product_launched'
    | 'product_updated';
  actorName: string;
  actorRole: UserRole;
  summary: string;
  amountDelta?: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  severity: 'info' | 'warning' | 'success';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  targetSection: DashboardSection;
}

export interface LaunchSettings {
  defaultMinTicket: number;
  closingSoonPctThreshold: number;
  maxOversubscriptionPct: number;
  autoCloseAtTarget: boolean;
}

export interface EnrichedProduct extends LaunchProduct {
  categoryName: string;
  approvedRaised: number;
  pendingCommitted: number;
  fundingPct: number;
  remainingAmount: number;
  grossMarginPct: number;
  investorCount: number;
  stage: FundingStage;
  daysUntilDeadline: number;
}

export interface BootstrapPayload {
  user: UserProfile;
  workspace: Workspace;
  settings: LaunchSettings;
  categories: Category[];
  products: LaunchProduct[];
  investments: InvestmentOffer[];
  activities: ActivityLog[];
  notifications: NotificationItem[];
}
