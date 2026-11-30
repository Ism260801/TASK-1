import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  titleId: string;
  maxWidthClass?: string;
  darkHeader?: boolean;
  children: ReactNode;
}

/**
 * Reusable accessible modal shell.
 * Backdrop renders strictly when open === true, dismisses on Escape or backdrop click,
 * and uses restrained Motion transitions.
 */
export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  titleId,
  maxWidthClass = 'max-w-md',
  darkHeader = false,
  children,
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 bg-[#10201D]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`bg-white border border-[#E3E8E2] rounded-xl shadow-2xl w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto`}
          >
            <div
              className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${
                darkHeader
                  ? 'bg-[#172B27] border-white/10 text-white'
                  : 'bg-white border-[#E3E8E2] text-[#202925]'
              }`}
            >
              <div className="min-w-0">
                <h2 id={titleId} className="text-base font-semibold truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p
                    className={`text-xs mt-0.5 truncate ${
                      darkHeader ? 'text-[#A8C9B5]' : 'text-[#5F6A64]'
                    }`}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors shrink-0 ${
                  darkHeader
                    ? 'text-[#A8C9B5] hover:text-white hover:bg-white/10'
                    : 'text-[#78827C] hover:text-[#202925] hover:bg-[#F6F7F3]'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
