import { useEffect, useState } from 'react';
import { Lock, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import type { LaunchSettings, UserProfile, Workspace } from '../../types/inventory';
import { canEditSettings } from '../../domain/intelligence';

interface SettingsViewProps {
  workspace: Workspace;
  user: UserProfile;
  settings: LaunchSettings;
  onSaveSettings: (payload: {
    workspaceName: string;
    workspaceLocation: string;
    defaultMinTicket: number;
    closingSoonPctThreshold: number;
    maxOversubscriptionPct: number;
    autoCloseAtTarget: boolean;
  }) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

export function SettingsView({
  workspace,
  user,
  settings,
  onSaveSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [workspaceName, setWorkspaceName] = useState(workspace.name);
  const [workspaceLocation, setWorkspaceLocation] = useState(workspace.location);
  const [defaultMinTicket, setDefaultMinTicket] = useState(settings.defaultMinTicket);
  const [closingSoonPctThreshold, setClosingSoonPctThreshold] = useState(
    settings.closingSoonPctThreshold
  );
  const [maxOversubscriptionPct, setMaxOversubscriptionPct] = useState(
    settings.maxOversubscriptionPct
  );
  const [autoCloseAtTarget, setAutoCloseAtTarget] = useState(settings.autoCloseAtTarget);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const canEdit = canEditSettings(user.role);

  useEffect(() => {
    setWorkspaceName(workspace.name);
    setWorkspaceLocation(workspace.location);
    setDefaultMinTicket(settings.defaultMinTicket);
    setClosingSoonPctThreshold(settings.closingSoonPctThreshold);
    setMaxOversubscriptionPct(settings.maxOversubscriptionPct);
    setAutoCloseAtTarget(settings.autoCloseAtTarget);
  }, [workspace, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      await onSaveSettings({
        workspaceName,
        workspaceLocation,
        defaultMinTicket,
        closingSoonPctThreshold,
        maxOversubscriptionPct,
        autoCloseAtTarget,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#202925]">
            Launchpad Settings
          </h1>
          <p className="text-sm text-[#5F6A64] mt-1">
            Configure workspace identity, funding thresholds, and investor ticket governance.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E3E8E2] text-xs font-medium text-[#202925] self-start sm:self-auto">
          {canEdit ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-[#32836B]" />
              Owner Controls Active
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5 text-[#78827C]" />
              Read-Only (Investor Role)
            </>
          )}
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E3E8E2] rounded-xl p-6 space-y-6"
      >
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#202925]">Workspace Identity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ws-name" className="block text-xs font-medium text-[#202925] mb-1">
                Workspace / Brand Name
              </label>
              <input
                id="ws-name"
                disabled={!canEdit}
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3] disabled:text-[#78827C]"
              />
            </div>
            <div>
              <label htmlFor="ws-loc" className="block text-xs font-medium text-[#202925] mb-1">
                Location / Subtitle
              </label>
              <input
                id="ws-loc"
                disabled={!canEdit}
                value={workspaceLocation}
                onChange={(e) => setWorkspaceLocation(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3] disabled:text-[#78827C]"
              />
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-[#E3E8E2] space-y-4">
          <h2 className="text-sm font-semibold text-[#202925]">Investment Governance Rules</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="s-min" className="block text-xs font-medium text-[#202925] mb-1">
                Default Min Ticket ($)
              </label>
              <input
                id="s-min"
                type="number"
                disabled={!canEdit}
                value={defaultMinTicket}
                onChange={(e) => setDefaultMinTicket(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="s-close" className="block text-xs font-medium text-[#202925] mb-1">
                Closing Soon Threshold (%)
              </label>
              <input
                id="s-close"
                type="number"
                min={50}
                max={99}
                disabled={!canEdit}
                value={closingSoonPctThreshold}
                onChange={(e) => setClosingSoonPctThreshold(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
            <div>
              <label htmlFor="s-cap" className="block text-xs font-medium text-[#202925] mb-1">
                Oversubscription Cap (%)
              </label>
              <input
                id="s-cap"
                type="number"
                min={100}
                max={200}
                disabled={!canEdit}
                value={maxOversubscriptionPct}
                onChange={(e) => setMaxOversubscriptionPct(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#E3E8E2] rounded-lg disabled:bg-[#F6F7F3]"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={autoCloseAtTarget}
              onChange={(e) => setAutoCloseAtTarget(e.target.checked)}
              className="w-4 h-4 rounded accent-[#32836B]"
            />
            <span className="text-xs text-[#202925]">
              Automatically stop accepting new investor commitments once a product reaches 100% of
              its funding target
            </span>
          </label>
        </div>

        <div className="pt-5 border-t border-[#E3E8E2] flex flex-wrap items-center justify-between gap-3">
          {canEdit ? (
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
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#E3E8E2] hover:bg-[#F6F7F3] text-xs font-medium text-[#5F6A64]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resetting ? 'Resetting...' : 'Reset Sample Launches'}
            </button>
          ) : (
            <span className="text-xs text-[#78827C]">
              Switch to the Owner role in the top menu to edit settings.
            </span>
          )}

          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
