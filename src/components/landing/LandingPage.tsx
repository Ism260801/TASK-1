import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, HandCoins, ShieldCheck, Tv } from 'lucide-react';
import type { EnrichedProduct } from '../../types/inventory';
import { api } from '../../services/api';
import { enrichProducts, formatCompactCurrency, formatCurrency } from '../../domain/intelligence';
import { BrandMark } from '../layout/Sidebar';
import { ProductImage } from '../ui/ProductImage';
import { FundingStageBadge } from '../ui/UrgencyIndicator';

interface LandingPageProps {
  onLaunchDashboard: () => void;
  onOpenAuth: () => void;
}

export function LandingPage({ onLaunchDashboard, onOpenAuth }: LandingPageProps) {
  const [featured, setFeatured] = useState<EnrichedProduct[]>([]);

  useEffect(() => {
    let active = true;
    api
      .getPublicPreview()
      .then((res) => {
        if (!active) return;
        const enriched = enrichProducts(
          res.products,
          res.categories,
          res.investments,
          res.settings
        );
        setFeatured(enriched.slice(0, 4));
      })
      .catch(() => {
        // Fallback silently if preview unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#202925]">
      {/* Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E3E8E2]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-tight text-[#172B27]">
              Shelfmark
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-9 px-3.5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#F6F7F3] text-xs font-medium text-[#202925] transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-xs font-medium transition-colors"
            >
              Open Launchpad
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-mono uppercase tracking-wider text-[#32836B] font-medium">
            Product Launch & Investor Platform · Sample Showcase
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#172B27] leading-[1.08]">
            Launch flagship hardware. Fund what ships next.
          </h1>
          <p className="text-base text-[#5F6A64] leading-relaxed max-w-xl">
            Product Owners publish newly launched smart TVs, pro monitors, and acoustic gear with
            transparent unit economics. Investors review live progress and commit capital directly
            under Owner-verified governance.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#172B27] hover:bg-[#23413B] text-white text-sm font-medium transition-colors"
            >
              Explore Live Launches
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-11 px-5 rounded-lg border border-[#E3E8E2] bg-white hover:bg-[#FAFBF9] text-sm font-medium text-[#202925] transition-colors"
            >
              Switch Owner / Investor Role
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E3E8E2]">
            <div>
              <p className="text-xs text-[#78827C]">Roles Supported</p>
              <p className="text-sm font-semibold text-[#172B27] mt-0.5">Owner & Investor</p>
            </div>
            <div>
              <p className="text-xs text-[#78827C]">Deal Governance</p>
              <p className="text-sm font-semibold text-[#172B27] mt-0.5">Owner-Approved</p>
            </div>
            <div>
              <p className="text-xs text-[#78827C]">Instruments</p>
              <p className="text-sm font-semibold text-[#172B27] mt-0.5">Equity & Rev-Share</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white border border-[#E3E8E2] rounded-2xl p-3 shadow-sm">
            <img
              src="/src/assets/images/hero_product_launchpad_1796144909472.jpg"
              alt="Flagship OLED smart TV and industrial audio hardware showroom"
              className="w-full aspect-[16/10] object-cover rounded-xl"
            />
          </div>
        </div>
      </section>

      {/* Featured Newly Launched Products */}
      {featured.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-[#172B27]">Featured New Launches</h2>
              <p className="text-xs text-[#5F6A64] mt-1">
                Sample hardware releases currently open for investor participation.
              </p>
            </div>
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="text-xs font-medium text-[#32836B] hover:text-[#286C58]"
            >
              View all launches →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#E3E8E2] rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <ProductImage src={p.imageUrl} alt={p.name} size="lg" />
                  <div className="space-y-1">
                    <FundingStageBadge stage={p.stage} fundingPct={p.fundingPct} />
                    <h3 className="text-sm font-semibold text-[#202925] leading-snug pt-1">
                      {p.name}
                    </h3>
                    <p className="text-[11px] text-[#5F6A64] line-clamp-2">{p.tagline}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E3E8E2] flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-[#32836B]">
                    {formatCompactCurrency(p.approvedRaised)}
                  </span>
                  <span className="text-[#5F6A64]">
                    Retail {formatCurrency(p.retailPrice)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Two-Role Architecture Strip */}
      <section className="bg-[#172B27] text-white py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white/[0.05] border border-white/10 rounded-xl p-5 space-y-2">
            <Tv className="w-5 h-5 text-[#A8C9B5]" />
            <h3 className="text-sm font-semibold">Launch Any New Product</h3>
            <p className="text-xs text-[#C6D8CE] leading-relaxed">
              Owners list newly launched TVs, monitors, audio systems, and smart devices with
              complete manufacturing cost, retail pricing, and target funding milestones.
            </p>
          </div>
          <div className="bg-white/[0.05] border border-white/10 rounded-xl p-5 space-y-2">
            <HandCoins className="w-5 h-5 text-[#A8C9B5]" />
            <h3 className="text-sm font-semibold">Direct Investor Commitments</h3>
            <p className="text-xs text-[#C6D8CE] leading-relaxed">
              Investors compare gross margins, choose equity or revenue-share tickets, preview
              estimated allocation, and track every deal in their portfolio.
            </p>
          </div>
          <div className="bg-white/[0.05] border border-white/10 rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#A8C9B5]" />
            <h3 className="text-sm font-semibold">Owner-Verified Governance</h3>
            <p className="text-xs text-[#C6D8CE] leading-relaxed">
              Every incoming investor commitment requires explicit Owner approval before entering
              the funded cap table—keeping roles clear and auditable.
            </p>
          </div>
        </div>
      </section>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5F6A64]">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#32836B]" />
          Shelfmark Product Launch & Investor Platform (Sample Demonstration Data)
        </span>
        <button
          type="button"
          onClick={onLaunchDashboard}
          className="font-medium text-[#172B27] hover:text-[#32836B]"
        >
          Launch Workspace →
        </button>
      </footer>
    </div>
  );
}
