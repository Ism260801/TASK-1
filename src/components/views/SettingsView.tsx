import { useState } from 'react';
import { Check, Lock, RotateCcw, Save, Shield } from 'lucide-react';
import type {
  DiscountRuleConfig,
  ExpiryThresholds,
  Store,
  StoreSettings,
  UserProfile,
} from '../../types/inventory';
import { canApproveDiscount, canEditSettings } from '../../domain/intelligence';

interface SettingsViewProps {
  store: Store;
  user: UserProfile;
  settings: StoreSettings;
  onSaveSettings: (payload: {
    storeName: string;
    storeLocation: string;
    thresholds: ExpiryThresholds;
    discountRules: DiscountRuleConfig;
  }) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

export function SettingsView({
  store,
  user,
  settings,
  onSaveSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [storeName, setStoreName] = useState(store.name);
  const [storeLocation, setStoreLocation] = useState(store.location);
  const [thresholds, setThresholds] = useState<ExpiryThresholds>(settings.thresholds);
  const [rules, setRules] = useState<DiscountRuleConfig>(settings.discountRules);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const canEdit = canEditSettings(user.role);
  const isOwner = canApproveDiscount(user.role);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!(thresholds.criticalDays < thresholds.highDays && thresholds.highDays < thresholds.moderateDays)) {
      setError('Urgency windows must increase strictly: Critical < High < Moderate.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings({
        storeName,
        storeLocation,
        thresholds,
        discountRules: rules,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">Store Settings</h1>
        <p className="text-sm text-[#5F6A64] mt-1">
          Configure store details, expiry urgency thresholds, rule-based markdown bands, and team access control.
        </p>
      </div>

      {!canEdit && (
        <div className="bg-[#FAFBF9] border border-[#E3E8E2] rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-[#5F6A64]">
          <Lock className="w-4 h-4 text-[#B87314] shrink-0" />
          <span>
            You are signed in as <strong className="text-[#202925] capitalize">{user.role}</strong>. Store configuration and discount rules are read-only for Floor Staff.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-4 py-3">
            {error}
          </p>
        )}

        {/* Store Profile */}
        <section className="bg-white border border-[#E3E8E2] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#202925]">Store Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-store-name" className="block text-xs font-medium text-[#202925] mb-1">
                Store Name
              </label>
              <input
                id="set-store-name"
                disabled={!canEdit}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3] disabled:text-[#5F6A64]"
              />
            </div>
            <div>
              <label htmlFor="set-store-loc" className="block text-xs font-medium text-[#202925] mb-1">
                Location Label
              </label>
              <input
                id="set-store-loc"
                disabled={!canEdit}
                value={storeLocation}
                onChange={(e) => setStoreLocation(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3] disabled:text-[#5F6A64]"
              />
            </div>
          </div>
        </section>

        {/* Urgency Thresholds */}
        <section className="bg-white border border-[#E3E8E2] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202925]">Expiry Urgency Thresholds</h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Define day windows used to classify batches dynamically against today&apos;s date.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="set-crit" className="block text-xs font-medium text-[#202925] mb-1">
                Critical Window (0–N days)
              </label>
              <input
                id="set-crit"
                type="number"
                min={1}
                max={14}
                disabled={!canEdit}
                value={thresholds.criticalDays}
                onChange={(e) =>
                  setThresholds({ ...thresholds, criticalDays: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="set-high" className="block text-xs font-medium text-[#202925] mb-1">
                High Risk Window (max days)
              </label>
              <input
                id="set-high"
                type="number"
                min={2}
                max={30}
                disabled={!canEdit}
                value={thresholds.highDays}
                onChange={(e) =>
                  setThresholds({ ...thresholds, highDays: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="set-mod" className="block text-xs font-medium text-[#202925] mb-1">
                Moderate Window (max days)
              </label>
              <input
                id="set-mod"
                type="number"
                min={3}
                max={60}
                disabled={!canEdit}
                value={thresholds.moderateDays}
                onChange={(e) =>
                  setThresholds({ ...thresholds, moderateDays: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
          </div>
        </section>

        {/* Smart Discount Rules */}
        <section className="bg-white border border-[#E3E8E2] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202925]">
              Rule-Based Smart Discount Parameters
            </h2>
            <p className="text-xs text-[#5F6A64] mt-0.5">
              Every proposal still requires explicit Store Owner approval before publishing.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rule-crit" className="block text-xs font-medium text-[#202925] mb-1">
                Critical Band Base (%)
              </label>
              <input
                id="rule-crit"
                type="number"
                min={5}
                max={70}
                disabled={!canEdit}
                value={rules.criticalDiscountPct}
                onChange={(e) =>
                  setRules({ ...rules, criticalDiscountPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="rule-high" className="block text-xs font-medium text-[#202925] mb-1">
                High Risk Base (%)
              </label>
              <input
                id="rule-high"
                type="number"
                min={5}
                max={60}
                disabled={!canEdit}
                value={rules.highDiscountPct}
                onChange={(e) =>
                  setRules({ ...rules, highDiscountPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="rule-mod" className="block text-xs font-medium text-[#202925] mb-1">
                Moderate Band Base (%)
              </label>
              <input
                id="rule-mod"
                type="number"
                min={5}
                max={50}
                disabled={!canEdit}
                value={rules.moderateDiscountPct}
                onChange={(e) =>
                  setRules({ ...rules, moderateDiscountPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="rule-floor" className="block text-xs font-medium text-[#202925] mb-1">
                Min Margin Floor (%)
              </label>
              <input
                id="rule-floor"
                type="number"
                min={0}
                max={40}
                disabled={!canEdit}
                value={rules.minMarginFloorPct}
                onChange={(e) =>
                  setRules({ ...rules, minMarginFloorPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="rule-vol-qty" className="block text-xs font-medium text-[#202925] mb-1">
                High-Stock Qty Trigger
              </label>
              <input
                id="rule-vol-qty"
                type="number"
                min={5}
                max={500}
                disabled={!canEdit}
                value={rules.highStockBonusQty}
                onChange={(e) =>
                  setRules({ ...rules, highStockBonusQty: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="rule-vol-pct" className="block text-xs font-medium text-[#202925] mb-1">
                High-Stock Extra Markdown (%)
              </label>
              <input
                id="rule-vol-pct"
                type="number"
                min={0}
                max={20}
                disabled={!canEdit}
                value={rules.highStockBonusPct}
                onChange={(e) =>
                  setRules({ ...rules, highStockBonusPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
          </div>

          {canEdit && (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          )}
        </section>
      </form>

      {/* Role Permissions Matrix */}
      <section className="bg-white border border-[#E3E8E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3E8E2] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#32836B]" />
          <h2 className="text-sm font-semibold text-[#202925]">Role-Based Access Control Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                <th className="py-3 pl-6 pr-3">Capability</th>
                <th className="py-3 px-3 text-center">Owner</th>
                <th className="py-3 px-3 text-center">Manager</th>
                <th className="py-3 pl-3 pr-6 text-center">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8E2]">
              {[
                { name: 'Monitor expiry queue & adjust stock counts', o: true, m: true, s: true },
                { name: 'Add, edit, and delete catalog products', o: true, m: true, s: false },
                { name: 'Configure urgency thresholds & discount rules', o: true, m: true, s: false },
                { name: 'Approve, reject & publish customer discounts', o: true, m: false, s: false },
              ].map((row) => (
                <tr key={row.name}>
                  <td className="py-3 pl-6 pr-3 text-[#202925]">{row.name}</td>
                  {[row.o, row.m, row.s].map((allowed, idx) => (
                    <td key={idx} className="py-3 px-3 text-center">
                      {allowed ? (
                        <Check className="w-4 h-4 text-[#32836B] mx-auto" aria-label="Allowed" />
                      ) : (
                        <span className="text-[#78827C]" aria-label="Restricted">
                          —
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Demonstration Reset */}
      {isOwner && (
        <section className="bg-white border border-[#E3E8E2] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#202925]">Reset Sample Demonstration Data</h2>
            <p className="text-xs text-[#5F6A64] mt-1">
              Restore the Roots & Rye Market sample store to its clean baseline for live presentations.
            </p>
          </div>
          <button
            type="button"
            disabled={resetting}
            onClick={async () => {
              setResetting(true);
              try {
                await onResetDemoData();
              } finally {
                setResetting(false);
              }
            }}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[#E3E8E2] hover:bg-[#F6F7F3] text-xs font-medium text-[#202925] whitespace-nowrap self-start sm:self-auto disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#5F6A64]" />
            {resetting ? 'Resetting...' : 'Reset Demo Data'}
          </button>
        </section>
      )}
    </div>
  );
}
