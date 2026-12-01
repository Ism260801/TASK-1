import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  CheckCheck,
  ChevronDown,
  HandCoins,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type {
  DashboardSection,
  EnrichedProduct,
  NotificationItem,
  UserProfile,
  UserRole,
} from '../../types/inventory';

interface TopBarProps {
  activeSection: DashboardSection;
  user: UserProfile;
  products: EnrichedProduct[];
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

const SECTION_TITLE: Record<DashboardSection, string> = {
  overview: 'Overview',
  products: 'Launched Products',
  investments: 'Investments',
  portfolio: 'Investor Portfolio',
  analytics: 'Analytics & Reports',
  settings: 'Settings',
};

export function TopBar({
  activeSection,
  user,
  products,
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
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.manufacturer.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [searchQuery, products]);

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

  const primaryAction = useMemo(() => {
    if (activeSection === 'analytics') {
      return { label: 'Export CSV', shortLabel: 'CSV', icon: 'plus' as const };
    }
    if (user.role === 'investor') {
      return { label: 'Invest Now', shortLabel: 'Invest', icon: 'invest' as const };
    }
    if (activeSection === 'settings') return null;
    return { label: 'Launch Product', shortLabel: 'Launch', icon: 'plus' as const };
  }, [activeSection, user.role]);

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
          <span className="font-semibold text-[#202925] truncate">
            {SECTION_TITLE[activeSection]}
          </span>
        </nav>
      </div>

      {/* Right: Aligned h-9 utility bar */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block w-56 xl:w-72">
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
            placeholder="Search TVs, monitors, SKUs..."
            aria-label="Search launched products"
            className="w-full h-9 pl-8 pr-3 text-xs bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg text-[#202925] placeholder:text-[#78827C] focus:bg-white focus:border-[#32836B] transition-colors"
          />

          <AnimatePresence>
            {searchOpen && searchQuery.trim().length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-80 bg-white border border-[#E3E8E2] rounded-xl shadow-lg py-2 z-50"
              >
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-[#5F6A64]">
                    No products matched &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <div>
                    <p className="px-3.5 pt-1 pb-1.5 text-[11px] font-medium text-[#78827C]">
                      Launched Products
                    </p>
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct(p.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#F6F7F3] flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-[#202925] block truncate">
                            {p.name}
                          </span>
                          <span className="text-[11px] text-[#5F6A64]">{p.categoryName}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#32836B] shrink-0">
                          {p.fundingPct}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Date pill */}
        <div className="hidden xl:flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#F6F7F3] border border-[#E3E8E2] text-xs font-mono text-[#5F6A64] whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-[#78827C] shrink-0" aria-hidden="true" />
          <span>{formattedDate}</span>
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            aria-label="Open notifications"
            aria-expanded={notifOpen}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-[#202925] transition-colors"
          >
            <Bell className="w-4 h-4 stroke-[1.75]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D65B57] text-white font-mono text-[10px] font-semibold flex items-center justify-center shadow-xs">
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
                className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E3E8E2] rounded-xl shadow-lg overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-[#E3E8E2] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#202925]">Launch Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#32836B] hover:text-[#286C58]"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#E3E8E2]">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[#5F6A64]">
                      You’re all caught up.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onSelectSection(n.targetSection);
                          setNotifOpen(false);
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-[#F6F7F3] transition-colors flex gap-3 ${
                          n.read ? 'opacity-65' : 'bg-white'
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            n.severity === 'warning'
                              ? 'bg-[#E9A23B]'
                              : n.severity === 'success'
                                ? 'bg-[#32836B]'
                                : 'bg-[#172B27]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#202925]">{n.title}</p>
                          <p className="text-[11px] text-[#5F6A64] mt-0.5 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile & Strict 2-Role Switcher: ONLY Owner & Investor */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            aria-label="Account and role menu"
            aria-expanded={profileOpen}
            className="inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-xs font-medium text-[#202925] transition-colors"
          >
            <span className="w-6 h-6 rounded-md bg-[#172B27] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
              {user.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </span>
            <span className="hidden sm:inline capitalize whitespace-nowrap">{user.role}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#78827C] shrink-0" />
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
                    Switch Role (Owner / Investor)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['owner', 'investor'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          onSwitchDemoRole(r);
                          setProfileOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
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
                    Sign Out to Showcase Page
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Primary CTA */}
        {primaryAction && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-lg bg-[#32836B] hover:bg-[#286C58] active:scale-[0.98] text-white text-xs font-medium shadow-xs transition-all whitespace-nowrap shrink-0"
          >
            {primaryAction.icon === 'invest' ? (
              <HandCoins className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
            ) : (
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{primaryAction.label}</span>
            <span className="sm:hidden">{primaryAction.shortLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
}
