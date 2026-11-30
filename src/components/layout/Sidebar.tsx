import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  ClockAlert,
  ExternalLink,
  Layers,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store as StoreIcon,
  Tag,
  TrendingUp,
  X,
} from 'lucide-react';
import type { DashboardSection, Store, UserProfile } from '../../types/inventory';

interface SidebarProps {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  store: Store;
  user: UserProfile;
  criticalCount: number;
  pendingDiscountCount: number;
  onOpenLanding: () => void;
}

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill={light ? '#32836B' : '#172B27'}
      />
      <path
        d="M6.5 8.5H17.5M6.5 12.5H14.5M6.5 16.5H11.5"
        stroke="#F6F7F3"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="15.5" r="2" fill="#A8C9B5" />
    </svg>
  );
}

interface NavGroup {
  items: {
    id: DashboardSection;
    label: string;
    Icon: typeof LayoutDashboard;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
      { id: 'products', label: 'Products', Icon: Package },
      { id: 'inventory', label: 'Inventory', Icon: Layers },
    ],
  },
  {
    items: [
      { id: 'expiry', label: 'Expiry Intelligence', Icon: ClockAlert },
      { id: 'discounts', label: 'Smart Discounts', Icon: Tag },
    ],
  },
  {
    items: [
      { id: 'sales', label: 'Sales & Performance', Icon: TrendingUp },
      { id: 'analytics', label: 'Analytics & Reports', Icon: BarChart3 },
      { id: 'settings', label: 'Settings', Icon: Settings },
    ],
  },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  store,
  user,
  criticalCount,
  pendingDiscountCount,
  onOpenLanding,
}: SidebarProps) {
  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full bg-[#172B27] text-[#F6F7F3] select-none">
      {/* Brand header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={() => onSelectSection('overview')}
          className="flex items-center gap-2.5 text-left min-w-0 rounded-md focus-visible:ring-2 focus-visible:ring-[#A8C9B5]"
          aria-label="Shelfmark home"
        >
          <BrandMark light />
          {!isCollapsed && (
            <span className="text-[15px] font-semibold tracking-tight text-white whitespace-nowrap">
              Shelfmark
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#A8C9B5]/80 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
        >
          {isCollapsed ? (
            <PanelLeftOpen className="w-4 h-4 stroke-[1.75]" />
          ) : (
            <PanelLeftClose className="w-4 h-4 stroke-[1.75]" />
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#A8C9B5] hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>

      {/* Store workspace summary */}
      {!isCollapsed && (
        <div className="px-4 py-3.5 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-white/[0.08] border border-white/[0.08] flex items-center justify-center shrink-0">
              <StoreIcon className="w-3.5 h-3.5 text-[#A8C9B5]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate leading-tight">{store.name}</p>
              <p className="text-[11px] text-[#A8C9B5]/75 mt-0.5 truncate">{store.location}</p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation groups — designed to fit cleanly without nested scrollbars on desktop */}
      <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group, groupIdx) => (
          <div
            key={groupIdx}
            className={groupIdx > 0 ? 'pt-4 border-t border-white/[0.08] space-y-1' : 'space-y-1'}
          >
            {group.items.map(({ id, label, Icon }) => {
              const isActive = activeSection === id;
              const badgeCount =
                id === 'expiry'
                  ? criticalCount
                  : id === 'discounts'
                    ? pendingDiscountCount
                    : 0;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectSection(id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  title={isCollapsed ? label : undefined}
                  className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#23413B] text-white shadow-[inset_0_0_0_1px_rgba(168,201,181,0.16)]'
                      : 'text-[#C6D8CE] hover:text-white hover:bg-white/[0.06]'
                  } ${isCollapsed ? 'justify-center px-2' : ''}`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-indicator"
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[#A8C9B5]"
                    />
                  )}
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 stroke-[1.75] transition-colors ${
                      isActive ? 'text-[#A8C9B5]' : 'text-[#8FAEA0] group-hover:text-white'
                    }`}
                    aria-hidden="true"
                  />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1 text-left truncate whitespace-nowrap">{label}</span>
                      {badgeCount > 0 && (
                        <span
                          className={`font-mono text-[11px] tabular-nums font-medium px-1.5 py-0.5 rounded ${
                            id === 'expiry'
                              ? 'bg-[#D65B57]/25 text-[#FFD2D0]'
                              : 'bg-[#E9A23B]/25 text-[#FFE1B0]'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer: Landing link & Profile card */}
      <div className="p-3 border-t border-white/[0.08] space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenLanding();
            onCloseMobile();
          }}
          title={isCollapsed ? 'Product Landing Page' : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#A8C9B5] hover:text-white hover:bg-white/[0.06] transition-colors ${
            isCollapsed ? 'justify-center px-2' : ''
          }`}
        >
          <ExternalLink className="w-4 h-4 shrink-0 stroke-[1.75]" aria-hidden="true" />
          {!isCollapsed && <span className="truncate whitespace-nowrap">Product Landing Page</span>}
        </button>

        <div
          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white/[0.05] border border-white/[0.07] ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-[#32836B] text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user.name
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white truncate">{user.name}</p>
              <p className="text-[11px] text-[#A8C9B5]/80 truncate capitalize">
                {user.role} · {user.title}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 self-stretch bg-[#172B27] border-r border-[#172B27] transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[74px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#10201D]/55 backdrop-blur-[2px]"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-[268px] max-w-[85vw] h-full shadow-2xl z-10"
            >
              {renderNavContent(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
