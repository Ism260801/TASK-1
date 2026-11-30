import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  BootstrapPayload,
  DashboardSection,
  DiscountRuleConfig,
  EnrichedBatch,
  ExpiryThresholds,
  StockMovement,
  UserRole,
} from './types/inventory';
import { api } from './services/api';
import { buildInventoryReportCsv, enrichBatches } from './domain/intelligence';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { OverviewView } from './components/views/OverviewView';
import { ProductsView } from './components/views/ProductsView';
import { InventoryView } from './components/views/InventoryView';
import { ExpiryIntelligenceView } from './components/views/ExpiryIntelligenceView';
import { SmartDiscountsView } from './components/views/SmartDiscountsView';
import { SalesPerformanceView } from './components/views/SalesPerformanceView';
import { AnalyticsReportsView } from './components/views/AnalyticsReportsView';
import { SettingsView } from './components/views/SettingsView';
import { LandingPage } from './components/landing/LandingPage';
import { AuthModal } from './components/auth/AuthModal';
import { StockAdjustModal } from './components/modals/StockAdjustModal';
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
  const [receiveBatchOpen, setReceiveBatchOpen] = useState(false);
  const [receiveDefaultProductId, setReceiveDefaultProductId] = useState<string | null>(null);
  const [adjustingBatch, setAdjustingBatch] = useState<EnrichedBatch | null>(null);
  const [recordSaleOpen, setRecordSaleOpen] = useState(false);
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
      setLoadError(err instanceof Error ? err.message : 'Unable to load store workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initializeSession('owner');
  }, [initializeSession]);

  const enrichedBatches = useMemo(() => {
    if (!data) return [];
    return enrichBatches(
      data.batches,
      data.products,
      data.categories,
      data.recommendations,
      data.settings.thresholds
    );
  }, [data]);

  const criticalCount = useMemo(
    () =>
      enrichedBatches.filter(
        (b) =>
          b.status === 'active' &&
          b.quantity > 0 &&
          (b.urgency === 'expired' || b.urgency === 'critical')
      ).length,
    [enrichedBatches]
  );

  const pendingDiscountCount = useMemo(
    () => (data ? data.recommendations.filter((r) => r.status === 'recommended').length : 0),
    [data]
  );

  const handleSwitchDemoRole = async (role: UserRole) => {
    try {
      await api.loginDemoRole(role);
      const payload = await api.getBootstrap();
      setData(payload);
      pushToast(
        `Switched to ${payload.user.name} (${payload.user.role})`,
        role === 'staff'
          ? 'Discount approvals and settings are now read-only.'
          : 'Workspace permissions updated.',
        'info'
      );
    } catch (err) {
      pushToast('Role switch failed', err instanceof Error ? err.message : undefined, 'error');
    }
  };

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
    pushToast('Signed out', 'Returned to the public Shelfmark landing page.', 'info');
  };

  const handleLaunchFromLanding = async () => {
    if (!data) {
      await initializeSession('owner');
    } else {
      // Ensure a valid session exists if user previously signed out
      try {
        await api.getBootstrap();
      } catch {
        await initializeSession('owner');
      }
    }
    setViewMode('dashboard');
  };

  const handleExportCsv = useCallback(() => {
    const csv = buildInventoryReportCsv(enrichedBatches);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shelfmark-inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('CSV report exported', 'Downloaded current batch ledger and urgency status.');
  }, [enrichedBatches, pushToast]);

  const handleTopPrimaryAction = () => {
    if (activeSection === 'overview' || activeSection === 'products') {
      setActiveSection('products');
      setSelectedProductId(null);
      setProductModalOpen(true);
    } else if (activeSection === 'inventory') {
      setReceiveDefaultProductId(null);
      setReceiveBatchOpen(true);
    } else if (activeSection === 'expiry') {
      setActiveSection('settings');
    } else if (activeSection === 'discounts' || activeSection === 'sales') {
      setActiveSection('sales');
      setRecordSaleOpen(true);
    } else if (activeSection === 'analytics') {
      handleExportCsv();
    }
  };

  const navigateToSection = useCallback((sec: DashboardSection) => {
    setActiveSection(sec);
    setProductModalOpen(false);
    setReceiveBatchOpen(false);
    setRecordSaleOpen(false);
    setAdjustingBatch(null);
    if (sec !== 'products') setSelectedProductId(null);
  }, []);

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
        store={data.store}
        user={data.user}
        criticalCount={criticalCount}
        pendingDiscountCount={pendingDiscountCount}
        onOpenLanding={() => {
          setProductModalOpen(false);
          setReceiveBatchOpen(false);
          setRecordSaleOpen(false);
          setAdjustingBatch(null);
          setViewMode('landing');
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          user={data.user}
          products={data.products}
          enrichedBatches={enrichedBatches}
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
                  store={data.store}
                  userRole={data.user.role}
                  products={data.products}
                  categories={data.categories}
                  enrichedBatches={enrichedBatches}
                  movements={data.movements}
                  recommendations={data.recommendations}
                  sales={data.sales}
                  thresholds={data.settings.thresholds}
                  onSelectProduct={(id) => {
                    setSelectedProductId(id);
                    setActiveSection('products');
                  }}
                  onQuickAdjust={(batch) => setAdjustingBatch(batch)}
                  onRecommendDiscount={async (batchId) => {
                    try {
                      const res = await api.generateDiscount(batchId);
                      setData(res.bootstrap);
                      pushToast(
                        'Discount proposal generated',
                        'Review and approve in Smart Discounts before publishing.'
                      );
                    } catch (err) {
                      pushToast(
                        'Could not generate proposal',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onApproveDiscount={async (id, channel) => {
                    try {
                      const res = await api.approveDiscount(id, channel);
                      setData(res.bootstrap);
                      pushToast(
                        'Discount approved by Owner',
                        'Staged in Smart Discounts — publish when ready.'
                      );
                    } catch (err) {
                      pushToast(
                        'Approval restricted',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onResolveBatch={async (batchId) => {
                    try {
                      const res = await api.resolveBatch(batchId, 'Resolved from priority queue');
                      setData(res.bootstrap);
                      pushToast('Batch marked resolved', 'Removed from active expiry risk queue.');
                    } catch (err) {
                      pushToast(
                        'Failed to resolve batch',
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
                  store={data.store}
                  userRole={data.user.role}
                  products={data.products}
                  categories={data.categories}
                  enrichedBatches={enrichedBatches}
                  movements={data.movements}
                  selectedProductId={selectedProductId}
                  modalOpen={productModalOpen}
                  onCloseModal={() => setProductModalOpen(false)}
                  onOpenCreateModal={() => setProductModalOpen(true)}
                  onSelectProduct={setSelectedProductId}
                  onCreateProduct={async (payload) => {
                    try {
                      const res = await api.createProduct(payload);
                      setData(res.bootstrap);
                      pushToast('Product created', `${payload.name} added to store catalog.`);
                    } catch (err) {
                      pushToast(
                        'Create failed',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onUpdateProduct={async (id, payload) => {
                    try {
                      const res = await api.updateProduct(id, payload);
                      setData(res.bootstrap);
                      pushToast('Product updated', `${payload.name} saved.`);
                    } catch (err) {
                      pushToast(
                        'Update failed',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                      throw err;
                    }
                  }}
                  onDeleteProduct={async (id) => {
                    try {
                      const res = await api.deleteProduct(id);
                      setData(res.bootstrap);
                      setSelectedProductId(null);
                      pushToast('Product deleted', 'Removed from catalog and active batches.');
                    } catch (err) {
                      pushToast(
                        'Delete failed',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onQuickAdjustBatch={(batch) => setAdjustingBatch(batch)}
                  onOpenReceiveBatchForProduct={(prodId) => {
                    setReceiveDefaultProductId(prodId);
                    setActiveSection('inventory');
                    setReceiveBatchOpen(true);
                  }}
                />
              )}

              {activeSection === 'inventory' && (
                <InventoryView
                  store={data.store}
                  products={data.products}
                  enrichedBatches={enrichedBatches}
                  movements={data.movements}
                  receiveModalOpen={receiveBatchOpen}
                  defaultProductId={receiveDefaultProductId}
                  onCloseReceiveModal={() => setReceiveBatchOpen(false)}
                  onOpenReceiveModal={() => setReceiveBatchOpen(true)}
                  onCreateBatch={async (payload) => {
                    const res = await api.createBatch(payload);
                    setData(res.bootstrap);
                    pushToast(
                      'Batch received',
                      `${payload.batchNumber} logged with ${payload.quantity} units.`
                    );
                  }}
                  onQuickAdjust={(batch) => setAdjustingBatch(batch)}
                />
              )}

              {activeSection === 'expiry' && (
                <ExpiryIntelligenceView
                  store={data.store}
                  userRole={data.user.role}
                  enrichedBatches={enrichedBatches}
                  thresholds={data.settings.thresholds}
                  onUpdateThresholds={async (next: ExpiryThresholds) => {
                    const res = await api.updateSettings({ thresholds: next });
                    setData(res.bootstrap);
                    pushToast(
                      'Thresholds updated',
                      `Critical 0–${next.criticalDays}d · High ≤${next.highDays}d · Moderate ≤${next.moderateDays}d`
                    );
                  }}
                  onRecommendDiscount={async (batchId) => {
                    try {
                      const res = await api.generateDiscount(batchId);
                      setData(res.bootstrap);
                      pushToast(
                        'Discount proposal created',
                        'Staged for explicit Store Owner review.'
                      );
                    } catch (err) {
                      pushToast(
                        'Proposal error',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onResolveBatch={async (batchId) => {
                    const res = await api.resolveBatch(batchId, 'Removed expired stock from shelf');
                    setData(res.bootstrap);
                    pushToast('Batch resolved', 'Stock marked resolved and logged to history.');
                  }}
                  onSelectProduct={(id) => {
                    setSelectedProductId(id);
                    setActiveSection('products');
                  }}
                  onNavigate={(sec) => setActiveSection(sec)}
                />
              )}

              {activeSection === 'discounts' && (
                <SmartDiscountsView
                  store={data.store}
                  userRole={data.user.role}
                  products={data.products}
                  enrichedBatches={enrichedBatches}
                  recommendations={data.recommendations}
                  onGenerateDiscount={async (batchId) => {
                    const res = await api.generateDiscount(batchId);
                    setData(res.bootstrap);
                    pushToast('Proposal created', 'Awaiting owner approval.');
                  }}
                  onEditDiscount={async (id, pct, channel) => {
                    const res = await api.editDiscount(id, pct, channel);
                    setData(res.bootstrap);
                    pushToast('Proposal revised', `Updated markdown to ${pct}%.`);
                  }}
                  onApproveDiscount={async (id, channel) => {
                    try {
                      const res = await api.approveDiscount(id, channel);
                      setData(res.bootstrap);
                      pushToast(
                        'Discount approved by Owner',
                        'Now ready to publish from Owner Approved tab.'
                      );
                    } catch (err) {
                      pushToast(
                        'Approval restricted',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                  onRejectDiscount={async (id, reason) => {
                    const res = await api.rejectDiscount(id, reason);
                    setData(res.bootstrap);
                    pushToast('Recommendation rejected', 'Recorded in discount history.', 'info');
                  }}
                  onPublishDiscount={async (id, channel) => {
                    try {
                      const res = await api.publishDiscount(id, channel);
                      setData(res.bootstrap);
                      pushToast('Offer published live', 'Discount is now active for sales tracking.');
                    } catch (err) {
                      pushToast(
                        'Publish restricted',
                        err instanceof Error ? err.message : undefined,
                        'error'
                      );
                    }
                  }}
                />
              )}

              {activeSection === 'sales' && (
                <SalesPerformanceView
                  store={data.store}
                  categories={data.categories}
                  products={data.products}
                  enrichedBatches={enrichedBatches}
                  recommendations={data.recommendations}
                  sales={data.sales}
                  recordSaleOpen={recordSaleOpen}
                  onCloseRecordSale={() => setRecordSaleOpen(false)}
                  onOpenRecordSale={() => setRecordSaleOpen(true)}
                  onRecordSale={async (payload) => {
                    const res = await api.recordSale(payload);
                    setData(res.bootstrap);
                    pushToast(
                      'Sale recorded',
                      'Inventory deducted and revenue recovery updated.'
                    );
                  }}
                />
              )}

              {activeSection === 'analytics' && (
                <AnalyticsReportsView
                  store={data.store}
                  categories={data.categories}
                  products={data.products}
                  enrichedBatches={enrichedBatches}
                  recommendations={data.recommendations}
                  sales={data.sales}
                  thresholds={data.settings.thresholds}
                  onExportCsv={handleExportCsv}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  store={data.store}
                  user={data.user}
                  settings={data.settings}
                  onSaveSettings={async (payload: {
                    storeName: string;
                    storeLocation: string;
                    thresholds: ExpiryThresholds;
                    discountRules: DiscountRuleConfig;
                  }) => {
                    const res = await api.updateSettings(payload);
                    setData(res.bootstrap);
                    pushToast('Settings saved', 'Store intelligence rules updated.');
                  }}
                  onResetDemoData={async () => {
                    const res = await api.resetDemoData();
                    setData(res.bootstrap);
                    pushToast('Demonstration dataset reset', 'Restored clean Roots & Rye sample records.');
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Shared Modals */}
      <StockAdjustModal
        batch={adjustingBatch}
        onClose={() => setAdjustingBatch(null)}
        onSubmit={async (
          batchId: string,
          payload: { quantityDelta: number; type: StockMovement['type']; reason: string }
        ) => {
          const res = await api.adjustBatch(batchId, payload);
          setData(res.bootstrap);
          pushToast('Stock adjusted', 'Updated batch count and logged movement.');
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
