import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  BootstrapPayload,
  DashboardSection,
  UserRole,
} from './types/inventory';
import { api } from './services/api';
import { buildLaunchReportCsv, enrichProducts } from './domain/intelligence';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { OverviewView } from './components/views/OverviewView';
import { ProductsView } from './components/views/ProductsView';
import { InvestmentsView } from './components/views/InvestmentsView';
import { PortfolioView } from './components/views/PortfolioView';
import { AnalyticsReportsView } from './components/views/AnalyticsReportsView';
import { SettingsView } from './components/views/SettingsView';
import { LandingPage } from './components/landing/LandingPage';
import { AuthModal } from './components/auth/AuthModal';
import { InvestModal } from './components/modals/InvestModal';
import { ToastContainer, type ToastItem } from './components/ui/ToastContainer';

export default function App() {
  const initialMode = useMemo<'dashboard' | 'landing'>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'landing') return 'landing';
    return 'dashboard';
  }, []);

  const [viewMode, setViewMode] = useState<'dashboard' | 'landing'>(initialMode);
  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [investModalOpen, setInvestModalOpen] = useState(false);
  const [investProductId, setInvestProductId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastItem['variant'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const initializeSession = useCallback(async (role: UserRole = 'owner') => {
    setLoading(true);
    setLoadError(null);
    try {
      await api.loginDemoRole(role);
      const payload = await api.getBootstrap();
      setData(payload);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load launchpad workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initializeSession('owner');
  }, [initializeSession]);

  const enrichedProducts = useMemo(() => {
    if (!data) return [];
    return enrichProducts(data.products, data.categories, data.investments, data.settings);
  }, [data]);

  const openProductsCount = useMemo(
    () => enrichedProducts.filter((p) => p.stage === 'open' || p.stage === 'closing_soon').length,
    [enrichedProducts]
  );

  const pendingInvestmentsCount = useMemo(
    () => (data ? data.investments.filter((i) => i.status === 'pending').length : 0),
    [data]
  );

  const handleSwitchDemoRole = useCallback(
    async (role: UserRole) => {
      try {
        await api.loginDemoRole(role);
        const payload = await api.getBootstrap();
        setData(payload);
        pushToast(
          `Switched to ${payload.user.name} (${payload.user.role})`,
          role === 'investor'
            ? 'You can now invest directly in newly launched products.'
            : 'Owner controls active for launching products and approving investments.',
          'info'
        );
      } catch (err) {
        pushToast('Role switch failed', err instanceof Error ? err.message : undefined, 'error');
      }
    },
    [pushToast]
  );

  const handleLogin = async (email: string, password: string) => {
    await api.login(email, password);
    const payload = await api.getBootstrap();
    setData(payload);
    setViewMode('dashboard');
    pushToast(`Welcome back, ${payload.user.name}`);
  };

  const handleRegister = async (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization?: string;
  }) => {
    await api.register(input);
    const payload = await api.getBootstrap();
    setData(payload);
    setViewMode('dashboard');
    pushToast('Account created', `Signed in as ${payload.user.name} (${payload.user.role})`);
  };

  const handleSignOut = async () => {
    await api.logout();
    setViewMode('landing');
    pushToast('Signed out', 'Returned to the public product showcase.', 'info');
  };

  const handleLaunchFromLanding = async () => {
    if (!data) {
      await initializeSession('owner');
    } else {
      try {
        await api.getBootstrap();
      } catch {
        await initializeSession('owner');
      }
    }
    setViewMode('dashboard');
  };

  const handleExportCsv = useCallback(() => {
    if (!data) return;
    const csv = buildLaunchReportCsv(enrichedProducts, data.investments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shelfmark-product-launches-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('CSV report exported', 'Downloaded current launched products and funding metrics.');
  }, [data, enrichedProducts, pushToast]);

  const navigateToSection = useCallback((sec: DashboardSection) => {
    setActiveSection(sec);
    setProductModalOpen(false);
    setInvestModalOpen(false);
    if (sec !== 'products') setSelectedProductId(null);
  }, []);

  const handleOpenInvest = useCallback((productId?: string) => {
    setInvestProductId(productId ?? null);
    setInvestModalOpen(true);
  }, []);

  const handleTopPrimaryAction = () => {
    if (activeSection === 'analytics') {
      handleExportCsv();
      return;
    }
    if (data?.user.role === 'investor') {
      handleOpenInvest(selectedProductId ?? undefined);
      return;
    }
    setActiveSection('products');
    setSelectedProductId(null);
    setProductModalOpen(true);
  };

  if (viewMode === 'landing') {
    return (
      <>
        <LandingPage
          onLaunchDashboard={handleLaunchFromLanding}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onDemoRoleLogin={async (role) => {
            await handleSwitchDemoRole(role);
            setViewMode('dashboard');
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#F6F7F3] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 w-48 bg-[#E3E8E2] rounded animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 bg-white border border-[#E3E8E2] rounded-xl animate-pulse" />
            <div className="h-24 bg-white border border-[#E3E8E2] rounded-xl animate-pulse" />
          </div>
          <div className="h-44 bg-white border border-[#E3E8E2] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-[#F6F7F3] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E3E8E2] rounded-xl p-6 max-w-md w-full text-center space-y-3">
          <h1 className="text-base font-semibold text-[#202925]">Unable to load workspace</h1>
          <p className="text-xs text-[#5F6A64]">{loadError ?? 'Connection interrupted.'}</p>
          <button
            type="button"
            onClick={() => initializeSession('owner')}
            className="h-9 px-4 rounded-lg bg-[#32836B] text-white text-xs font-medium"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#202925] flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={navigateToSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        workspace={data.workspace}
        user={data.user}
        openProductsCount={openProductsCount}
        pendingInvestmentsCount={pendingInvestmentsCount}
        onOpenLanding={() => {
          setProductModalOpen(false);
          setInvestModalOpen(false);
          setViewMode('landing');
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          user={data.user}
          products={enrichedProducts}
          notifications={data.notifications}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectSection={navigateToSection}
          onSelectProduct={(prodId) => {
            setProductModalOpen(false);
            setSelectedProductId(prodId);
            setActiveSection('products');
          }}
          onSwitchDemoRole={handleSwitchDemoRole}
          onSignOut={handleSignOut}
          onOpenAuth={() => setAuthModalOpen(true)}
          onMarkAllRead={async () => {
            try {
              const res = await api.markAllNotificationsRead();
              setData(res.bootstrap);
            } catch (err) {
              pushToast('Action failed', err instanceof Error ? err.message : undefined, 'error');
            }
          }}
          onPrimaryAction={handleTopPrimaryAction}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-7 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeSection}-${selectedProductId ?? 'list'}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'overview' && (
                <OverviewView
                  workspace={data.workspace}
                  userRole={data.user.role}
                  categories={data.categories}
                  enrichedProducts={enrichedProducts}
                  investments={data.investments}
                  activities={data.activities}
                  onSelectProduct={(id) => {
                    setSelectedProductId(id);
                    setActiveSection('products');
                  }}
                  onOpenInvest={(id) => handleOpenInvest(id)}
                  onApproveInvestment={async (id) => {
                    try {
                      const res = await api.approveInvestment(id);
                      setData(res.bootstrap);
                      pushToast(
                        'Investment approved',
                        'Capital added to product funding progress.'
                      );
                    } catch (err) {
                      pushToast(
                        'Approval restricted',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onNavigate={navigateToSection}
                />
              )}

              {activeSection === 'products' && (
                <ProductsView
                  workspace={data.workspace}
                  userRole={data.user.role}
                  categories={data.categories}
                  enrichedProducts={enrichedProducts}
                  investments={data.investments}
                  selectedProductId={selectedProductId}
                  modalOpen={productModalOpen}
                  onCloseModal={() => setProductModalOpen(false)}
                  onOpenCreateModal={() => setProductModalOpen(true)}
                  onSelectProduct={setSelectedProductId}
                  onOpenInvest={(id) => handleOpenInvest(id)}
                  onCreateProduct={async (payload) => {
                    const res = await api.createProduct(payload);
                    setData(res.bootstrap);
                    pushToast(
                      'New product launched',
                      `${payload.name} is now open for investor commitments.`
                    );
                  }}
                  onUpdateProduct={async (id, payload) => {
                    const res = await api.updateProduct(id, payload);
                    setData(res.bootstrap);
                    pushToast('Launch updated', 'Saved product details and terms.');
                  }}
                  onDeleteProduct={async (id) => {
                    const res = await api.deleteProduct(id);
                    setData(res.bootstrap);
                    setSelectedProductId(null);
                    pushToast('Product removed', 'Deleted from active launches.', 'info');
                  }}
                />
              )}

              {activeSection === 'investments' && (
                <InvestmentsView
                  workspace={data.workspace}
                  userRole={data.user.role}
                  enrichedProducts={enrichedProducts}
                  investments={data.investments}
                  onApproveInvestment={async (id) => {
                    try {
                      const res = await api.approveInvestment(id);
                      setData(res.bootstrap);
                      pushToast(
                        'Investment approved by Owner',
                        'Allocation is now funded and reflected across charts.'
                      );
                    } catch (err) {
                      pushToast(
                        'Approval restricted',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onDeclineInvestment={async (id, reason) => {
                    const res = await api.declineInvestment(id, reason);
                    setData(res.bootstrap);
                    pushToast('Investment declined', 'Recorded in governance history.', 'info');
                  }}
                  onOpenInvest={(id) => handleOpenInvest(id)}
                />
              )}

              {activeSection === 'portfolio' && (
                <PortfolioView
                  workspace={data.workspace}
                  user={data.user}
                  categories={data.categories}
                  enrichedProducts={enrichedProducts}
                  investments={data.investments}
                  onOpenInvest={() => handleOpenInvest()}
                />
              )}

              {activeSection === 'analytics' && (
                <AnalyticsReportsView
                  workspace={data.workspace}
                  categories={data.categories}
                  enrichedProducts={enrichedProducts}
                  investments={data.investments}
                  onExportCsv={handleExportCsv}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  workspace={data.workspace}
                  user={data.user}
                  settings={data.settings}
                  onSaveSettings={async (payload) => {
                    const res = await api.updateSettings(payload);
                    setData(res.bootstrap);
                    pushToast('Settings saved', 'Launchpad governance rules updated.');
                  }}
                  onResetDemoData={async () => {
                    const res = await api.resetDemoData();
                    setData(res.bootstrap);
                    pushToast(
                      'Sample data restored',
                      'Reset all flagship launches and investor commitments.'
                    );
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Shared Modals */}
      <InvestModal
        open={investModalOpen}
        workspace={data.workspace}
        userRole={data.user.role}
        products={enrichedProducts}
        initialProductId={investProductId}
        onClose={() => setInvestModalOpen(false)}
        onSwitchToInvestor={async () => {
          await handleSwitchDemoRole('investor');
        }}
        onSubmitInvestment={async (payload) => {
          const res = await api.submitInvestment(payload);
          setData(res.bootstrap);
          pushToast(
            'Investment submitted',
            'Staged for Owner approval in Investments & Portfolio.'
          );
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onDemoRoleLogin={handleSwitchDemoRole}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
