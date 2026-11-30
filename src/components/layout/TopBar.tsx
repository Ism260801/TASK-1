import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type {
  DashboardSection,
  EnrichedBatch,
  NotificationItem,
  Product,
  UserProfile,
  UserRole,
} from '../../types/inventory';

interface TopBarProps {
  activeSection: DashboardSection;
  user: UserProfile;
  products: Product[];
  enrichedBatches: EnrichedBatch[];
  notifications: NotificationItem[];
  onOpenMobileMenu: () => void;
  onSelectSection: (section: DashboardSection) => void;
  onSelectProduct: (productId: string) => void;
  onSwitchDemoRole: (role: UserRole) => void;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onMarkAllRead: () => void;
  onPrimaryAction: () => void;
}

const SECTION_META: Record<
  DashboardSection,
  { title: string; actionLabel: string | null }
> = {
  overview: { title: 'Overview', actionLabel: 'Add Product' },
  products: { title: 'Products', actionLabel: 'Add Product' },
  inventory: { title: 'Inventory', actionLabel: 'Receive Batch' },
  expiry: { title: 'Expiry Intelligence', actionLabel: 'Adjust Thresholds' },
  discounts: { title: 'Smart Discounts', actionLabel: 'Record Sale' },
  sales: { title: 'Sales & Performance', actionLabel: 'Record Sale' },
  analytics: { title: 'Analytics & Reports', actionLabel: 'Export CSV' },
  settings: { title: 'Settings', actionLabel: null },
};

export function TopBar({
  activeSection,
  user,
  products,
  enrichedBatches,
  notifications,
  onOpenMobileMenu,
  onSelectSection,
  onSelectProduct,
  onSwitchDemoRole,
  onSignOut,
  onOpenAuth,
  onMarkAllRead,
  onPrimaryAction,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { products: [], batches: [] };
    const matchedProducts = products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
      )
      .slice(0, 4);
    const matchedBatches = enrichedBatches
      .filter(
        (b) =>
          b.batchNumber.toLowerCase().includes(q) ||
          b.product.name.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { products: matchedProducts, batches: matchedBatches };
  }, [searchQuery, products, enrichedBatches]);

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const meta = SECTION_META[activeSection];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E3E8E2] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
      {/* Left: Mobile toggle & Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E3E8E2] text-[#202925] hover:bg-[#F6F7F3] transition-colors shrink-0"
        >
          <Menu className="w-4 h-4 stroke-[1.75]" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            className="hidden sm:inline text-[#78827C] hover:text-[#202925] transition-colors whitespace-nowrap"
          >
            Shelfmark
          </button>
          <span className="hidden sm:inline text-[#C6CFC8]" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-[#202925] truncate whitespace-nowrap">
            {meta.title}
          </span>
        </nav>
      </div>

      {/* Right aligned utility cluster — consistent h-9 geometry */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Global search */}
        <div ref={searchRef} className="relative hidden md:block w-56 lg:w-64">
          <Search
            className="w-3.5 h-3.5 text-[#78827C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search SKUs, products, lots..."
            aria-label="Search inventory"
            className="w-full h-9 pl-8 pr-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925] placeholder:text-[#78827C] focus:bg-white focus:border-[#32836B] transition-colors"
          />

          <AnimatePresence>
            {searchOpen && searchQuery.trim().length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 mt-1.5 w-80 bg-white border border-[#E3E8E2] rounded-xl shadow-lg py-2 z-50"
              >
                {searchResults.products.length === 0 && searchResults.batches.length === 0 ? (
                  <p className="px-3.5 py-4 text-xs text-[#5F6A64] text-center">
                    No matching SKUs or batches found.
                  </p>
                ) : (
                  <>
                    {searchResults.products.length > 0 && (
                      <div>
                        <p className="px-3.5 py-1 text-[11px] font-medium text-[#78827C]">
                          Products
                        </p>
                        {searchResults.products.map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              onSelectProduct(prod.id);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-[#F6F7F3] flex items-center justify-between gap-2 transition-colors"
                          >
                            <span className="text-xs font-medium text-[#202925] truncate">
                              {prod.name}
                            </span>
                            <span className="font-mono text-[11px] text-[#5F6A64] shrink-0">
                              {prod.sku}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.batches.length > 0 && (
                      <div className="mt-1 pt-1 border-t border-[#E3E8E2]">
                        <p className="px-3.5 py-1 text-[11px] font-medium text-[#78827C]">
                          Batches
                        </p>
                        {searchResults.batches.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              onSelectSection('expiry');
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-[#F6F7F3] flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#202925] truncate">
                                {b.product.name}
                              </p>
                              <p className="font-mono text-[11px] text-[#5F6A64]">
                                {b.batchNumber} · {b.quantity} {b.product.unit}
                              </p>
                            </div>
                            <span className="font-mono text-[11px] text-[#5F6A64] shrink-0 tabular-nums">
                              {b.expiryDate}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Date pill-free readout */}
        <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#5F6A64] font-mono tabular-nums px-2.5 h-9 border border-[#E3E8E2] rounded-lg bg-[#F6F7F3]">
          <Calendar className="w-3.5 h-3.5 text-[#78827C]" aria-hidden="true" />
          <span className="whitespace-nowrap">{formattedDate}</span>
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            aria-expanded={notifOpen}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E3E8E2] bg-white text-[#202925] hover:bg-[#F6F7F3] active:scale-[0.97] transition-all"
          >
            <Bell className="w-4 h-4 stroke-[1.75]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-[#D65B57] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-xs">
                {unreadCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E3E8E2] rounded-xl shadow-lg z-50 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[#E3E8E2] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#202925]">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#32836B] hover:text-[#286C58] transition-colors"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#E3E8E2]">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-xs text-[#5F6A64] text-center">
                      All caught up. No alerts right now.
                    </p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (n.actionSection) onSelectSection(n.actionSection);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-[#F6F7F3] transition-colors ${
                          n.read ? 'opacity-75' : 'bg-[#F6F7F3]/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-[#202925] leading-snug">
                            {n.title}
                          </p>
                          {!n.read && (
                            <span className="text-[10px] font-semibold text-[#32836B] shrink-0">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5F6A64] mt-1 leading-relaxed">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile & RBAC role switcher */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Account and role menu"
            aria-expanded={profileOpen}
            className="inline-flex items-center gap-2 h-9 px-2.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] active:scale-[0.98] transition-all"
          >
            <span className="w-6 h-6 rounded-md bg-[#172B27] text-white text-[11px] font-semibold flex items-center justify-center">
              {user.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')}
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#202925] capitalize whitespace-nowrap">
              {user.role}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#78827C]" />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="absolute right-0 mt-2 w-64 bg-white border border-[#E3E8E2] rounded-xl shadow-lg py-2 z-50"
              >
                <div className="px-3.5 py-2 border-b border-[#E3E8E2]">
                  <p className="text-xs font-semibold text-[#202925]">{user.name}</p>
                  <p className="text-[11px] text-[#5F6A64] truncate">{user.email}</p>
                </div>

                <div className="px-3.5 py-2.5 border-b border-[#E3E8E2]">
                  <p className="text-[11px] font-medium text-[#78827C] mb-2 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#32836B]" />
                    Switch Demo Role (RBAC)
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {(['owner', 'manager', 'staff'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          onSwitchDemoRole(r);
                          setProfileOpen(false);
                        }}
                        className={`px-2 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                          user.role === r
                            ? 'bg-[#172B27] text-white'
                            : 'bg-[#F6F7F3] text-[#202925] hover:bg-[#EAEFE8]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[#202925] hover:bg-[#F6F7F3] flex items-center gap-2 transition-colors"
                  >
                    <UserCog className="w-3.5 h-3.5 text-[#5F6A64]" />
                    Sign In / Register Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[#B53D39] hover:bg-[#F6F7F3] flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out to Landing Page
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Primary CTA with clear visual priority */}
        {meta.actionLabel && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium shadow-xs transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            <span className="hidden sm:inline">{meta.actionLabel}</span>
            <span className="sm:hidden">Add</span>
          </button>
        )}
      </div>
    </header>
  );
}
