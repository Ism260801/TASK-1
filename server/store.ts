import crypto from 'node:crypto';
import type {
  ActivityLog,
  BootstrapPayload,
  Category,
  InvestmentInstrument,
  InvestmentOffer,
  LaunchProduct,
  LaunchSettings,
  NotificationItem,
  UserProfile,
  UserRole,
  Workspace,
} from '../src/types/inventory.ts';
import {
  addDaysToDateString,
  calculateEstimatedShare,
  calculateProjectedReturn,
  toDateOnlyString,
} from '../src/domain/intelligence.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export const PRODUCT_IMAGE_PRESETS = [
  {
    label: '65" 4K OLED Smart TV',
    url: '/src/assets/images/launch_oled_tv_1796144742793.jpg',
  },
  {
    label: '32" 6K Pro Studio Monitor',
    url: '/src/assets/images/launch_studio_monitor_1796144744070.jpg',
  },
  {
    label: 'Spatial ANC Headphones',
    url: '/src/assets/images/launch_anc_headphones_1796144746486.jpg',
  },
  {
    label: '4K Laser Projector',
    url: '/src/assets/images/launch_laser_projector_1796144908739.jpg',
  },
  {
    label: 'Smart Home Hub & Keyboard',
    url: '/src/assets/images/launch_smart_hub_1796144909819.jpg',
  },
];

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hash, 'hex'));
}

export function toPublicUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    workspaceId: user.workspaceId,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    organization: user.organization,
  };
}

export class LaunchpadStore {
  private workspace!: Workspace;
  private settings!: LaunchSettings;
  private users: StoredUser[] = [];
  private sessions = new Map<string, string>();
  private categories: Category[] = [];
  private products: LaunchProduct[] = [];
  private investments: InvestmentOffer[] = [];
  private activities: ActivityLog[] = [];
  private notifications: NotificationItem[] = [];

  constructor() {
    this.seedDemoData();
  }

  public resetDemoData(): void {
    this.sessions.clear();
    this.seedDemoData();
  }

  private seedDemoData(): void {
    const today = new Date();
    const daysAgoIso = (days: number) =>
      new Date(today.getTime() - days * 86_400_000).toISOString();

    this.workspace = {
      id: 'ws-shelfmark-launch',
      name: 'Vanta Hardware Studio',
      location: 'San Francisco, CA — Sample Launchpad',
      currency: 'USD',
    };

    this.settings = {
      defaultMinTicket: 1000,
      closingSoonPctThreshold: 75,
      maxOversubscriptionPct: 120,
      autoCloseAtTarget: false,
    };

    // Strictly 2 Roles: Owner and Investor
    const ownerPwd = hashPassword('owner1234');
    const investorPwd = hashPassword('investor1234');

    this.users = [
      {
        id: 'usr-owner',
        workspaceId: this.workspace.id,
        name: 'Clara Vance',
        email: 'clara@shelfmark.demo',
        role: 'owner',
        title: 'Product Launch Owner',
        organization: 'Vanta Hardware Studio',
        passwordHash: ownerPwd.hash,
        passwordSalt: ownerPwd.salt,
      },
      {
        id: 'usr-investor',
        workspaceId: this.workspace.id,
        name: 'Marcus Reid',
        email: 'marcus@shelfmark.demo',
        role: 'investor',
        title: 'Lead Hardware Investor',
        organization: 'Northstar Seed Capital',
        passwordHash: investorPwd.hash,
        passwordSalt: investorPwd.salt,
      },
    ];

    this.categories = [
      { id: 'cat-tv', name: 'Smart TVs & Displays' },
      { id: 'cat-monitors', name: 'Pro Monitors' },
      { id: 'cat-audio', name: 'Audio & Acoustics' },
      { id: 'cat-smarthome', name: 'Smart Home Tech' },
      { id: 'cat-computing', name: 'Computing Gear' },
    ];

    this.products = [
      {
        id: 'prod-oled-tv',
        name: 'Lumina 65" 4K OLED Smart TV',
        sku: 'TV-6501',
        categoryId: 'cat-tv',
        manufacturer: 'Lumina Display Labs',
        tagline: 'Ultra-thin frameless 120Hz OLED flagship television with zero-gap wall mount.',
        specs: '65" 4K 120Hz OLED · Dolby Vision IQ · 4× HDMI 2.1 · Brushed Anodized Stand',
        manufacturingCost: 780,
        retailPrice: 1499,
        plannedUnits: 1200,
        fundingTarget: 250000,
        minTicket: 5000,
        equityOfferedPct: 12,
        projectedRoiPct: 24,
        launchDate: addDaysToDateString(today, -12),
        fundingDeadline: addDaysToDateString(today, 18),
        imageUrl: '/src/assets/images/launch_oled_tv_1796144742793.jpg',
        createdAt: daysAgoIso(12),
      },
      {
        id: 'prod-studio-monitor',
        name: 'ApexView 32" 6K Studio Monitor',
        sku: 'MON-3204',
        categoryId: 'cat-monitors',
        manufacturer: 'Apex Optics Corp',
        tagline: 'Reference-grade 6K IPS Black workstation monitor for filmmakers and designers.',
        specs: '32" 6016×3384 6K · 99% DCI-P3 · Thunderbolt 4 96W PD · CNC Aluminum Body',
        manufacturingCost: 590,
        retailPrice: 1199,
        plannedUnits: 950,
        fundingTarget: 180000,
        minTicket: 2500,
        equityOfferedPct: 10,
        projectedRoiPct: 22,
        launchDate: addDaysToDateString(today, -9),
        fundingDeadline: addDaysToDateString(today, 24),
        imageUrl: '/src/assets/images/launch_studio_monitor_1796144744070.jpg',
        createdAt: daysAgoIso(9),
      },
      {
        id: 'prod-gaming-monitor',
        name: 'UltraCurve 49" Dual-QHD Pro Monitor',
        sku: 'MON-4910',
        categoryId: 'cat-monitors',
        manufacturer: 'Apex Optics Corp',
        tagline: 'Super-ultrawide 240Hz QD-OLED productivity and simulation monitor.',
        specs: '49" 5120×1440 240Hz · 0.03ms GTG · Built-in KVM Switch · HDR1000',
        manufacturingCost: 510,
        retailPrice: 1049,
        plannedUnits: 800,
        fundingTarget: 160000,
        minTicket: 2500,
        equityOfferedPct: 9,
        projectedRoiPct: 21,
        launchDate: addDaysToDateString(today, -20),
        fundingDeadline: addDaysToDateString(today, 10),
        imageUrl: '/src/assets/images/launch_studio_monitor_1796144744070.jpg',
        createdAt: daysAgoIso(20),
      },
      {
        id: 'prod-laser-projector',
        name: 'CineBeam 4K Short-Throw Laser Projector',
        sku: 'TV-4120',
        categoryId: 'cat-tv',
        manufacturer: 'Lumina Display Labs',
        tagline: 'Tri-laser ultra-short-throw cinema projector casting 130" from 10 inches away.',
        specs: '4K Tri-Laser 3200 ANSI Lumens · Integrated 40W Acoustic Array · Wi-Fi 6E',
        manufacturingCost: 940,
        retailPrice: 1899,
        plannedUnits: 700,
        fundingTarget: 300000,
        minTicket: 5000,
        equityOfferedPct: 14,
        projectedRoiPct: 26,
        launchDate: addDaysToDateString(today, -6),
        fundingDeadline: addDaysToDateString(today, 32),
        imageUrl: '/src/assets/images/launch_laser_projector_1796144908739.jpg',
        createdAt: daysAgoIso(6),
      },
      {
        id: 'prod-anc-headphones',
        name: 'Aether Pro Spatial ANC Headphones',
        sku: 'AUD-2108',
        categoryId: 'cat-audio',
        manufacturer: 'Aether Acoustics',
        tagline: 'Titanium-frame studio headphones with lossless USB-C audio and 48h battery.',
        specs: '45mm Beryllium Drivers · Adaptive -48dB ANC · Lossless USB-C & aptX Adaptive',
        manufacturingCost: 145,
        retailPrice: 399,
        plannedUnits: 2500,
        fundingTarget: 120000,
        minTicket: 1000,
        equityOfferedPct: 8,
        projectedRoiPct: 28,
        launchDate: addDaysToDateString(today, -14),
        fundingDeadline: addDaysToDateString(today, 14),
        imageUrl: '/src/assets/images/launch_anc_headphones_1796144746486.jpg',
        createdAt: daysAgoIso(14),
      },
      {
        id: 'prod-soundbar',
        name: 'Sonosfera Dolby Atmos Soundbar System',
        sku: 'AUD-5502',
        categoryId: 'cat-audio',
        manufacturer: 'Aether Acoustics',
        tagline: 'Architectural 11-driver spatial soundbar engineered for minimalist living rooms.',
        specs: '7.1.2 Dolby Atmos · Room-Calibration Mic · HDMI eARC · AirPlay 2',
        manufacturingCost: 290,
        retailPrice: 699,
        plannedUnits: 1400,
        fundingTarget: 140000,
        minTicket: 2000,
        equityOfferedPct: 9,
        projectedRoiPct: 23,
        launchDate: addDaysToDateString(today, -5),
        fundingDeadline: addDaysToDateString(today, 35),
        imageUrl: '/src/assets/images/launch_laser_projector_1796144908739.jpg',
        createdAt: daysAgoIso(5),
      },
      {
        id: 'prod-climate-hub',
        name: 'HaloSense AI Smart Air & Climate Hub',
        sku: 'SMH-3088',
        categoryId: 'cat-smarthome',
        manufacturer: 'Halo Home Systems',
        tagline: 'Whisper-quiet HEPA-14 air purifier with Matter-native indoor climate sensing.',
        specs: 'HEPA-14 + Carbon Stage · Matter / Thread · PM2.5/VOC/CO2 Sensors · 19dB Night Mode',
        manufacturingCost: 128,
        retailPrice: 329,
        plannedUnits: 2200,
        fundingTarget: 110000,
        minTicket: 1000,
        equityOfferedPct: 10,
        projectedRoiPct: 25,
        launchDate: addDaysToDateString(today, -8),
        fundingDeadline: addDaysToDateString(today, 28),
        imageUrl: '/src/assets/images/launch_smart_hub_1796144909819.jpg',
        createdAt: daysAgoIso(8),
      },
      {
        id: 'prod-workstation-kit',
        name: 'KeyCraft Aluminum Wireless Workstation Kit',
        sku: 'CMP-1940',
        categoryId: 'cat-computing',
        manufacturer: 'KeyCraft Industrial',
        tagline: 'Low-profile CNC aluminum mechanical keyboard with multi-host tactile switching.',
        specs: '6063 CNC Aluminum · Hot-Swap Tactile Switches · 2.4GHz + BT 5.3 · 180h Battery',
        manufacturingCost: 92,
        retailPrice: 249,
        plannedUnits: 3000,
        fundingTarget: 90000,
        minTicket: 1000,
        equityOfferedPct: 7.5,
        projectedRoiPct: 22,
        launchDate: addDaysToDateString(today, -18),
        fundingDeadline: addDaysToDateString(today, 7),
        imageUrl: '/src/assets/images/launch_smart_hub_1796144909819.jpg',
        createdAt: daysAgoIso(18),
      },
    ];

    this.investments = [
      // Approved capital tranches (drive live product raised totals)
      {
        id: 'inv-101',
        productId: 'prod-oled-tv',
        investorId: 'usr-investor',
        investorName: 'Marcus Reid',
        investorOrg: 'Northstar Seed Capital',
        amount: 115000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(115000, 250000, 12),
        projectedAnnualReturn: calculateProjectedReturn(115000, 24),
        note: 'Anchor equity tranche for initial 65" OLED panel tooling run.',
        status: 'approved',
        createdAt: daysAgoIso(10),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(9),
      },
      {
        id: 'inv-102',
        productId: 'prod-oled-tv',
        investorId: 'ext-inv-2',
        investorName: 'Priya Nair',
        investorOrg: 'Meridian Consumer Ventures',
        amount: 80000,
        instrument: 'revenue_share',
        estimatedSharePct: calculateEstimatedShare(80000, 250000, 12),
        projectedAnnualReturn: calculateProjectedReturn(80000, 24),
        note: 'Co-investment allocation alongside Northstar Seed.',
        status: 'approved',
        createdAt: daysAgoIso(7),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(6),
      },
      {
        id: 'inv-103',
        productId: 'prod-studio-monitor',
        investorId: 'usr-investor',
        investorName: 'Marcus Reid',
        investorOrg: 'Northstar Seed Capital',
        amount: 82000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(82000, 180000, 10),
        projectedAnnualReturn: calculateProjectedReturn(82000, 22),
        note: 'Backing 6K studio monitor launch batch for creative agencies.',
        status: 'approved',
        createdAt: daysAgoIso(8),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(7),
      },
      {
        id: 'inv-104',
        productId: 'prod-studio-monitor',
        investorId: 'ext-inv-3',
        investorName: 'Daniel Okafor',
        investorOrg: 'Foundry Hardware Syndicate',
        amount: 60000,
        instrument: 'preorder_batch',
        estimatedSharePct: calculateEstimatedShare(60000, 180000, 10),
        projectedAnnualReturn: calculateProjectedReturn(60000, 22),
        note: 'Inventory financing for first 500 retail demo units.',
        status: 'approved',
        createdAt: daysAgoIso(5),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(5),
      },
      {
        id: 'inv-105',
        productId: 'prod-gaming-monitor',
        investorId: 'ext-inv-2',
        investorName: 'Priya Nair',
        investorOrg: 'Meridian Consumer Ventures',
        amount: 160000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(160000, 160000, 9),
        projectedAnnualReturn: calculateProjectedReturn(160000, 21),
        note: 'Full round commitment closing 49" Dual-QHD launch.',
        status: 'approved',
        createdAt: daysAgoIso(14),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(13),
      },
      {
        id: 'inv-106',
        productId: 'prod-laser-projector',
        investorId: 'ext-inv-4',
        investorName: 'Hannah Lindqvist',
        investorOrg: 'Nordic Industrial Capital',
        amount: 168000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(168000, 300000, 14),
        projectedAnnualReturn: calculateProjectedReturn(168000, 26),
        note: 'Lead optical supply-chain funding tranche.',
        status: 'approved',
        createdAt: daysAgoIso(4),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(3),
      },
      {
        id: 'inv-107',
        productId: 'prod-anc-headphones',
        investorId: 'usr-investor',
        investorName: 'Marcus Reid',
        investorOrg: 'Northstar Seed Capital',
        amount: 98500,
        instrument: 'revenue_share',
        estimatedSharePct: calculateEstimatedShare(98500, 120000, 8),
        projectedAnnualReturn: calculateProjectedReturn(98500, 28),
        note: 'Strong 63% gross margin profile across initial headphone batch.',
        status: 'approved',
        createdAt: daysAgoIso(9),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(8),
      },
      {
        id: 'inv-108',
        productId: 'prod-soundbar',
        investorId: 'ext-inv-3',
        investorName: 'Daniel Okafor',
        investorOrg: 'Foundry Hardware Syndicate',
        amount: 74000,
        instrument: 'revenue_share',
        estimatedSharePct: calculateEstimatedShare(74000, 140000, 9),
        projectedAnnualReturn: calculateProjectedReturn(74000, 23),
        note: 'Initial acoustics tooling and Dolby certification funding.',
        status: 'approved',
        createdAt: daysAgoIso(3),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(2),
      },
      {
        id: 'inv-109',
        productId: 'prod-climate-hub',
        investorId: 'ext-inv-4',
        investorName: 'Hannah Lindqvist',
        investorOrg: 'Nordic Industrial Capital',
        amount: 62000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(62000, 110000, 10),
        projectedAnnualReturn: calculateProjectedReturn(62000, 25),
        note: 'Matter-certified smart home hardware allocation.',
        status: 'approved',
        createdAt: daysAgoIso(5),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(4),
      },
      {
        id: 'inv-110',
        productId: 'prod-workstation-kit',
        investorId: 'usr-investor',
        investorName: 'Marcus Reid',
        investorOrg: 'Northstar Seed Capital',
        amount: 90000,
        instrument: 'preorder_batch',
        estimatedSharePct: calculateEstimatedShare(90000, 90000, 7.5),
        projectedAnnualReturn: calculateProjectedReturn(90000, 22),
        note: 'Completed 100% of first CNC aluminum keyboard batch funding.',
        status: 'approved',
        createdAt: daysAgoIso(12),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(11),
      },
      // Pending Investment Offers awaiting explicit Owner review
      {
        id: 'inv-201',
        productId: 'prod-oled-tv',
        investorId: 'usr-investor',
        investorName: 'Marcus Reid',
        investorOrg: 'Northstar Seed Capital',
        amount: 35000,
        instrument: 'equity',
        estimatedSharePct: calculateEstimatedShare(35000, 250000, 12),
        projectedAnnualReturn: calculateProjectedReturn(35000, 24),
        note: 'Follow-on check to bring Lumina 65" OLED TV to 92% funded.',
        status: 'pending',
        createdAt: daysAgoIso(1),
      },
      {
        id: 'inv-202',
        productId: 'prod-laser-projector',
        investorId: 'ext-inv-2',
        investorName: 'Priya Nair',
        investorOrg: 'Meridian Consumer Ventures',
        amount: 50000,
        instrument: 'revenue_share',
        estimatedSharePct: calculateEstimatedShare(50000, 300000, 14),
        projectedAnnualReturn: calculateProjectedReturn(50000, 26),
        note: 'Committed to Q1 retail distribution rollout for CineBeam 4K.',
        status: 'pending',
        createdAt: daysAgoIso(1),
      },
      {
        id: 'inv-203',
        productId: 'prod-anc-headphones',
        investorId: 'ext-inv-3',
        investorName: 'Daniel Okafor',
        investorOrg: 'Foundry Hardware Syndicate',
        amount: 21500,
        instrument: 'preorder_batch',
        estimatedSharePct: calculateEstimatedShare(21500, 120000, 8),
        projectedAnnualReturn: calculateProjectedReturn(21500, 28),
        note: 'Final closing ticket to complete Aether Pro ANC round.',
        status: 'pending',
        createdAt: daysAgoIso(0),
      },
      // Declined historical offer
      {
        id: 'inv-301',
        productId: 'prod-soundbar',
        investorId: 'ext-inv-5',
        investorName: 'Apex Bridge Notes',
        investorOrg: 'Short-Term Debt Desk',
        amount: 15000,
        instrument: 'preorder_batch',
        estimatedSharePct: calculateEstimatedShare(15000, 140000, 9),
        projectedAnnualReturn: calculateProjectedReturn(15000, 23),
        note: 'Requested accelerated 45-day repayment schedule.',
        status: 'declined',
        createdAt: daysAgoIso(4),
        reviewedBy: 'Clara Vance',
        reviewedAt: daysAgoIso(3),
        declineReason: 'Term sheet misaligned with hardware manufacturing lead time.',
      },
    ];

    this.activities = [
      {
        id: 'act-1',
        productId: 'prod-anc-headphones',
        type: 'investment_submitted',
        actorName: 'Daniel Okafor',
        actorRole: 'investor',
        summary: 'Submitted $21,500 closing offer for Aether Pro Spatial ANC Headphones',
        amountDelta: 21500,
        createdAt: daysAgoIso(0),
      },
      {
        id: 'act-2',
        productId: 'prod-oled-tv',
        type: 'investment_submitted',
        actorName: 'Marcus Reid',
        actorRole: 'investor',
        summary: 'Submitted $35,000 follow-on equity offer for Lumina 65" 4K OLED Smart TV',
        amountDelta: 35000,
        createdAt: daysAgoIso(1),
      },
      {
        id: 'act-3',
        productId: 'prod-soundbar',
        type: 'investment_approved',
        actorName: 'Clara Vance',
        actorRole: 'owner',
        summary: 'Approved $74,000 revenue-share tranche on Sonosfera Dolby Atmos Soundbar',
        amountDelta: 74000,
        createdAt: daysAgoIso(2),
      },
      {
        id: 'act-4',
        productId: 'prod-laser-projector',
        type: 'investment_approved',
        actorName: 'Clara Vance',
        actorRole: 'owner',
        summary: 'Approved $168,000 lead equity tranche on CineBeam 4K Laser Projector',
        amountDelta: 168000,
        createdAt: daysAgoIso(3),
      },
      {
        id: 'act-5',
        productId: 'prod-soundbar',
        type: 'product_launched',
        actorName: 'Clara Vance',
        actorRole: 'owner',
        summary: 'Launched Sonosfera Dolby Atmos Soundbar System ($140,000 target)',
        createdAt: daysAgoIso(5),
      },
    ];

    this.notifications = [
      {
        id: 'ntf-1',
        severity: 'warning',
        title: '3 investor commitments awaiting Owner approval',
        message: '$106,500 in pending offers across OLED TV, Laser Projector, and ANC Headphones.',
        createdAt: daysAgoIso(0),
        read: false,
        targetSection: 'investments',
      },
      {
        id: 'ntf-2',
        severity: 'info',
        title: 'Lumina 65" 4K OLED Smart TV at 78% funded',
        message: 'Approving Marcus Reid’s $35,000 offer brings this launch to 92% of target.',
        createdAt: daysAgoIso(1),
        read: false,
        targetSection: 'products',
      },
      {
        id: 'ntf-3',
        severity: 'success',
        title: 'UltraCurve 49" Monitor reached 100% funded',
        message: '$160,000 target achieved via Meridian Consumer Ventures.',
        createdAt: daysAgoIso(2),
        read: false,
        targetSection: 'portfolio',
      },
    ];
  }

  public getDemoUserByRole(role: UserRole): StoredUser {
    const found = this.users.find((u) => u.role === role);
    if (!found) {
      throw new Error(`Demo user for role ${role} not found`);
    }
    return found;
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    const lower = email.trim().toLowerCase();
    return this.users.find((u) => u.email.toLowerCase() === lower);
  }

  public registerUser(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization?: string;
  }): { user: StoredUser; token: string } {
    if (this.findUserByEmail(input.email)) {
      throw new Error('An account with this email already exists.');
    }
    const { hash, salt } = hashPassword(input.password);
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      workspaceId: this.workspace.id,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      title: input.role === 'owner' ? 'Product Launch Owner' : 'Accredited Investor',
      organization:
        input.organization?.trim() ||
        (input.role === 'owner' ? this.workspace.name : 'Independent Investor'),
      passwordHash: hash,
      passwordSalt: salt,
    };
    this.users.push(user);
    const token = this.createSession(user);
    return { user, token };
  }

  public createSession(user: StoredUser): string {
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, user.id);
    return token;
  }

  public deleteSession(token: string): void {
    this.sessions.delete(token);
  }

  public getUserByToken(token: string): StoredUser | undefined {
    const userId = this.sessions.get(token);
    if (!userId) return undefined;
    return this.users.find((u) => u.id === userId);
  }

  public getBootstrap(user: StoredUser): BootstrapPayload {
    return {
      user: toPublicUser(user),
      workspace: { ...this.workspace },
      settings: { ...this.settings },
      categories: [...this.categories],
      products: [...this.products],
      investments: [...this.investments],
      activities: [...this.activities],
      notifications: [...this.notifications],
    };
  }

  public createProduct(
    user: StoredUser,
    input: {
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
      launchDate: string;
      fundingDeadline: string;
      imageUrl?: string;
    }
  ): LaunchProduct {
    if (this.products.some((p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase())) {
      throw new Error(`A launched product with SKU "${input.sku}" already exists.`);
    }
    const nowIso = new Date().toISOString();
    const product: LaunchProduct = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      sku: input.sku.trim().toUpperCase(),
      categoryId: input.categoryId,
      manufacturer: input.manufacturer.trim(),
      tagline: input.tagline.trim(),
      specs: input.specs.trim(),
      manufacturingCost: input.manufacturingCost,
      retailPrice: input.retailPrice,
      plannedUnits: input.plannedUnits,
      fundingTarget: input.fundingTarget,
      minTicket: input.minTicket,
      equityOfferedPct: input.equityOfferedPct,
      projectedRoiPct: input.projectedRoiPct,
      launchDate: input.launchDate || toDateOnlyString(new Date()),
      fundingDeadline: input.fundingDeadline || addDaysToDateString(new Date(), 30),
      imageUrl: input.imageUrl?.trim() || PRODUCT_IMAGE_PRESETS[0].url,
      createdAt: nowIso,
    };

    this.products.unshift(product);
    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      type: 'product_launched',
      actorName: user.name,
      actorRole: user.role,
      summary: `Launched ${product.name} ($${product.fundingTarget.toLocaleString()} target)`,
      createdAt: nowIso,
    });
    this.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      severity: 'success',
      title: `New product launched: ${product.name}`,
      message: `Open for investor commitments starting at $${product.minTicket.toLocaleString()}.`,
      createdAt: nowIso,
      read: false,
      targetSection: 'products',
    });

    return product;
  }

  public updateProduct(
    user: StoredUser,
    productId: string,
    patch: Partial<Omit<LaunchProduct, 'id' | 'createdAt'>>
  ): LaunchProduct {
    const idx = this.products.findIndex((p) => p.id === productId);
    if (idx === -1) throw new Error('Product not found.');
    const existing = this.products[idx];
    const updated: LaunchProduct = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      sku: patch.sku !== undefined ? patch.sku.trim().toUpperCase() : existing.sku,
      manufacturer:
        patch.manufacturer !== undefined ? patch.manufacturer.trim() : existing.manufacturer,
      tagline: patch.tagline !== undefined ? patch.tagline.trim() : existing.tagline,
      specs: patch.specs !== undefined ? patch.specs.trim() : existing.specs,
    };
    this.products[idx] = updated;
    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      productId: updated.id,
      type: 'product_updated',
      actorName: user.name,
      actorRole: user.role,
      summary: `Updated launch terms for ${updated.name}`,
      createdAt: new Date().toISOString(),
    });
    return updated;
  }

  public deleteProduct(user: StoredUser, productId: string): void {
    const existing = this.products.find((p) => p.id === productId);
    if (!existing) throw new Error('Product not found.');
    this.products = this.products.filter((p) => p.id !== productId);
    this.investments = this.investments.filter((i) => i.productId !== productId);
    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      type: 'product_updated',
      actorName: user.name,
      actorRole: user.role,
      summary: `Removed ${existing.name} (${existing.sku}) from active launches`,
      createdAt: new Date().toISOString(),
    });
  }

  public submitInvestment(
    user: StoredUser,
    input: {
      productId: string;
      amount: number;
      instrument: InvestmentInstrument;
      note?: string;
    }
  ): InvestmentOffer {
    const product = this.products.find((p) => p.id === input.productId);
    if (!product) throw new Error('Product not found.');

    if (input.amount < product.minTicket) {
      throw new Error(
        `Minimum investment ticket for ${product.name} is $${product.minTicket.toLocaleString()}.`
      );
    }

    const approvedRaised = this.investments
      .filter((i) => i.productId === product.id && i.status === 'approved')
      .reduce((sum, i) => sum + i.amount, 0);

    const maxAllowed = (product.fundingTarget * this.settings.maxOversubscriptionPct) / 100;
    if (this.settings.autoCloseAtTarget && approvedRaised >= product.fundingTarget) {
      throw new Error(`${product.name} is already 100% funded and closed for new commitments.`);
    }
    if (approvedRaised + input.amount > maxAllowed) {
      const capLeft = Math.max(0, Math.floor(maxAllowed - approvedRaised));
      throw new Error(
        `Offer exceeds maximum oversubscription cap (${this.settings.maxOversubscriptionPct}%). Remaining capacity: $${capLeft.toLocaleString()}.`
      );
    }

    const nowIso = new Date().toISOString();
    const offer: InvestmentOffer = {
      id: `inv-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      investorId: user.id,
      investorName: user.name,
      investorOrg: user.organization || 'Independent Investor',
      amount: input.amount,
      instrument: input.instrument,
      estimatedSharePct: calculateEstimatedShare(
        input.amount,
        product.fundingTarget,
        product.equityOfferedPct
      ),
      projectedAnnualReturn: calculateProjectedReturn(input.amount, product.projectedRoiPct),
      note:
        input.note?.trim() ||
        `Direct ${input.instrument.replace('_', ' ')} commitment on ${product.name}.`,
      status: 'pending',
      createdAt: nowIso,
    };

    this.investments.unshift(offer);
    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      type: 'investment_submitted',
      actorName: user.name,
      actorRole: user.role,
      summary: `Submitted $${input.amount.toLocaleString()} ${input.instrument.replace('_', ' ')} commitment on ${product.name}`,
      amountDelta: input.amount,
      createdAt: nowIso,
    });
    this.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      severity: 'warning',
      title: `New $${input.amount.toLocaleString()} offer on ${product.name}`,
      message: `${user.name} submitted an investment offer awaiting Owner approval.`,
      createdAt: nowIso,
      read: false,
      targetSection: 'investments',
    });

    return offer;
  }

  public approveInvestment(user: StoredUser, investmentId: string): InvestmentOffer {
    const offer = this.investments.find((i) => i.id === investmentId);
    if (!offer) throw new Error('Investment offer not found.');
    if (offer.status !== 'pending') {
      throw new Error(`Investment offer is already ${offer.status}.`);
    }

    const product = this.products.find((p) => p.id === offer.productId);
    const nowIso = new Date().toISOString();
    offer.status = 'approved';
    offer.reviewedBy = user.name;
    offer.reviewedAt = nowIso;

    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      productId: offer.productId,
      type: 'investment_approved',
      actorName: user.name,
      actorRole: user.role,
      summary: `Approved $${offer.amount.toLocaleString()} investment from ${offer.investorName} on ${product?.name ?? 'Product'}`,
      amountDelta: offer.amount,
      createdAt: nowIso,
    });
    this.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      severity: 'success',
      title: `Investment approved ($${offer.amount.toLocaleString()})`,
      message: `${offer.investorName}’s allocation on ${product?.name ?? 'Product'} is now funded.`,
      createdAt: nowIso,
      read: false,
      targetSection: 'investments',
    });

    return offer;
  }

  public declineInvestment(
    user: StoredUser,
    investmentId: string,
    reason: string
  ): InvestmentOffer {
    const offer = this.investments.find((i) => i.id === investmentId);
    if (!offer) throw new Error('Investment offer not found.');
    if (offer.status !== 'pending') {
      throw new Error(`Investment offer is already ${offer.status}.`);
    }

    const product = this.products.find((p) => p.id === offer.productId);
    const nowIso = new Date().toISOString();
    offer.status = 'declined';
    offer.reviewedBy = user.name;
    offer.reviewedAt = nowIso;
    offer.declineReason = reason.trim();

    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      productId: offer.productId,
      type: 'investment_declined',
      actorName: user.name,
      actorRole: user.role,
      summary: `Declined $${offer.amount.toLocaleString()} offer from ${offer.investorName} on ${product?.name ?? 'Product'}`,
      createdAt: nowIso,
    });

    return offer;
  }

  public updateSettings(
    user: StoredUser,
    patch: {
      workspaceName?: string;
      workspaceLocation?: string;
      defaultMinTicket?: number;
      closingSoonPctThreshold?: number;
      maxOversubscriptionPct?: number;
      autoCloseAtTarget?: boolean;
    }
  ): void {
    if (patch.workspaceName) this.workspace.name = patch.workspaceName.trim();
    if (patch.workspaceLocation) this.workspace.location = patch.workspaceLocation.trim();
    if (patch.defaultMinTicket !== undefined) {
      this.settings.defaultMinTicket = patch.defaultMinTicket;
    }
    if (patch.closingSoonPctThreshold !== undefined) {
      this.settings.closingSoonPctThreshold = patch.closingSoonPctThreshold;
    }
    if (patch.maxOversubscriptionPct !== undefined) {
      this.settings.maxOversubscriptionPct = patch.maxOversubscriptionPct;
    }
    if (patch.autoCloseAtTarget !== undefined) {
      this.settings.autoCloseAtTarget = patch.autoCloseAtTarget;
    }
    this.activities.unshift({
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      type: 'product_updated',
      actorName: user.name,
      actorRole: user.role,
      summary: 'Updated launchpad investment governance rules',
      createdAt: new Date().toISOString(),
    });
  }

  public markAllNotificationsRead(): void {
    for (const n of this.notifications) {
      n.read = true;
    }
  }
}
