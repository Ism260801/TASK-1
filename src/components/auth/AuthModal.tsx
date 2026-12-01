import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { UserRole } from '../../types/inventory';
import { ModalShell } from '../ui/ModalShell';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization?: string;
  }) => Promise<void>;
  onDemoRoleLogin: (role: UserRole) => Promise<void>;
}

export function AuthModal({
  open,
  onClose,
  onLogin,
  onRegister,
  onDemoRoleLogin,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('investor');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin(email.trim(), password);
      } else {
        await onRegister({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          organization: organization.trim() || undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Sign in to Shelfmark' : 'Create launchpad account'}
      subtitle="Owner & Investor workspace access"
      titleId="auth-modal-title"
      maxWidthClass="max-w-md"
      darkHeader
    >
      <div className="p-6 space-y-5">
        {/* Quick Demo Access: STRICTLY ONLY Owner & Investor */}
        <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4 space-y-2.5">
          <p className="text-xs font-medium text-[#202925] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#32836B]" />
            Quick Demo Access (Sample Portfolio)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(['owner', 'investor'] as UserRole[]).map((demoRole) => (
              <button
                key={demoRole}
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onDemoRoleLogin(demoRole);
                    onClose();
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="h-9 px-3 rounded-lg bg-white border border-[#E3E8E2] hover:border-[#32836B] text-xs font-medium text-[#202925] capitalize transition-colors"
              >
                {demoRole}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-[#E3E8E2]" />
          <span className="text-[11px] text-[#78827C]">or use credentials</span>
          <div className="flex-1 h-px bg-[#E3E8E2]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <p className="text-xs text-[#B53D39] bg-[#FDF2F2] border border-[#D65B57]/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#202925] mb-1">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Patel"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="auth-org" className="block text-xs font-medium text-[#202925] mb-1">
                  Fund / Company
                </label>
                <input
                  id="auth-org"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Horizon Ventures"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#202925] mb-1">
              Work Email
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="marcus@shelfmark.demo"
              className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="block text-xs font-medium text-[#202925] mb-1">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-role" className="block text-xs font-medium text-[#202925] mb-1">
                Account Role
              </label>
              <select
                id="auth-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#E3E8E2] rounded-lg"
              >
                <option value="investor">Investor (Browse launches & invest capital)</option>
                <option value="owner">Owner (Launch products & approve investments)</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-center text-[#5F6A64]">
          {mode === 'login' ? 'New to Shelfmark?' : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="font-medium text-[#32836B] hover:text-[#286C58]"
          >
            {mode === 'login' ? 'Create an account' : 'Sign in instead'}
          </button>
        </p>
      </div>
    </ModalShell>
  );
}
