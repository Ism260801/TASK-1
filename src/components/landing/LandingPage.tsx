import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClockAlert,
  Layers,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { BootstrapPayload, UrgencyLevel } from '../../types/inventory';
import { api } from '../../services/api';
import { computeOverviewMetrics, enrichBatches, formatCurrency } from '../../domain/intelligence';
import { BrandMark } from '../layout/Sidebar';
import { ProductImage } from '../ui/ProductImage';
import { UrgencyIndicator } from '../ui/UrgencyIndicator';

interface LandingPageProps {
  onLaunchDashboard: () => void;
  onOpenAuth: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_retail_intelligence_1796040899530.jpg';
const HERO_WORDS = ['Inventory', 'intelligence.', 'Without', 'the', 'waste.'];

export function LandingPage({ onLaunchDashboard, onOpenAuth }: LandingPageProps) {
  const [preview, setPreview] = useState<Pick<
    BootstrapPayload,
    'store' | 'settings' | 'categories' | 'products' | 'batches' | 'recommendations' | 'sales'
  > | null>(null);
  const [previewBand, setPreviewBand] = useState<'all' | UrgencyLevel>('all');

  useEffect(() => {
    let active = true;
    api
      .getPublicPreview()
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const enrichedPreview = useMemo(() => {
    if (!preview) return [];
    return enrichBatches(
      preview.batches,
      preview.products,
      preview.categories,
      preview.recommendations,
      preview.settings.thresholds
    ).filter((b) => b.status === 'active' && b.quantity > 0);
  }, [preview]);

  const previewMetrics = useMemo(() => {
    if (!preview) return null;
    return computeOverviewMetrics(
      preview.products,
      enrichedPreview,
      preview.recommendations,
      preview.sales
    );
  }, [preview, enrichedPreview]);

  const visiblePreviewRows = useMemo(() => {
    const list =
      previewBand === 'all'
        ? enrichedPreview
        : enrichedPreview.filter((b) => b.urgency === previewBand);
    return list.slice(0, 5);
  }, [enrichedPreview, previewBand]);

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#202925]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#F6F7F3]/95 backdrop-blur-sm border-b border-[#E3E8E2]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-[#172B27] whitespace-nowrap shrink-0"
          >
            <BrandMark />
            <span>Shelfmark</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5F6A64]"
          >
            <a href="#solution" className="hover:text-[#172B27] transition-colors whitespace-nowrap shrink-0">
              Product
            </a>
            <a href="#features" className="hover:text-[#172B27] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172B27] transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#impact" className="hover:text-[#172B27] transition-colors whitespace-nowrap shrink-0">
              Impact
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onLaunchDashboard}
              className="h-9 px-4 rounded-lg bg-[#172B27] hover:bg-[#213C37] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Get started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 1. Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#32836B] mb-4">
                Perishable Retail Inventory Intelligence
              </p>

              <h1 className="text-[clamp(2.4rem,4.4vw,3.85rem)] font-semibold tracking-[-0.03em] leading-[1.05] text-[#172B27]">
                {HERO_WORDS.map((word, idx) => (
                  <motion.span
                    key={`${word}-${idx}`}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.42,
                      delay: idx * 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`inline-block mr-[0.26em] ${
                      idx >= 2 ? 'text-[#32836B]' : 'text-[#172B27]'
                    }`}
                  >
                    {word}
                  </motion.span>
                ))}
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="text-base sm:text-lg text-[#5F6A64] leading-relaxed mt-6 max-w-xl"
              >
                Know what&apos;s expiring, act before it&apos;s too late, and turn potential losses into smarter business decisions — with every markdown approved by the store owner.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-wrap items-center gap-3 mt-8"
              >
                <button
                  type="button"
                  onClick={onLaunchDashboard}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-sm font-medium transition-colors whitespace-nowrap"
                >
                  <span>Open Live Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-white border border-[#E3E8E2] hover:border-[#172B27]/40 text-[#202925] text-sm font-medium transition-colors whitespace-nowrap"
                >
                  Sign in to Store
                </button>
              </motion.div>

              <p className="text-xs text-[#78827C] mt-5">
                Interactive MVP preloaded with clearly labeled demonstration data from Roots & Rye Market.
              </p>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex"
            >
              <div className="relative w-full rounded-2xl overflow-hidden border border-[#E3E8E2] bg-[#172B27] min-h-[320px] lg:min-h-[440px]">
                <img
                  src={HERO_IMAGE}
                  alt="Modern specialty organic grocery store interior with organized produce and chilled shelving"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#10201D]/85 via-[#10201D]/45 to-transparent p-6 text-white">
                  <p className="text-xs text-[#A8C9B5] font-medium">
                    Don&apos;t just manage inventory. Make inventory intelligent.
                  </p>
                  <p className="text-sm text-white/90 mt-1">
                    Batch-level shelf monitoring paired with rule-based markdown approval.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 2. Problem & Opportunity */}
        <section className="bg-white border-y border-[#E3E8E2] py-20">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#32836B]">Problem & Opportunity</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27] mt-2">
                Spreadsheets count stock. They rarely warn you in time to save it.
              </h2>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8 text-sm text-[#5F6A64] leading-relaxed">
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#202925]">Blind expiry erosion</h3>
                <p>
                  Independent grocers and specialty markets lose margin every week when short-dated dairy, bakery, and chilled batches sit unnoticed behind newer deliveries until write-off day.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#202925]">Uncontrolled ad-hoc discounting</h3>
                <p>
                  Slashing prices manually at closing time erodes brand equity and lacks margin discipline. Retailers need timely visibility, clear pricing rules, and owner sign-off before any markdown goes live.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Product Solution */}
        <section id="solution" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-[#32836B]">Product Solution</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27] mt-2">
              One operational ledger from receiving dock to recovered sale
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[#172B27] text-white rounded-2xl p-8 flex flex-col justify-between gap-6">
              <div>
                <ClockAlert className="w-6 h-6 text-[#A8C9B5] stroke-[1.75]" />
                <h3 className="text-xl font-semibold mt-4">Live Calendar Expiry Intelligence</h3>
                <p className="text-sm text-[#C9DBD1] leading-relaxed mt-2 max-w-lg">
                  Every lot tracks exact receipt and expiry dates. Shelfmark dynamically computes days remaining against configurable store windows — separating expired removals from actionable critical and high-risk queues.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/10 text-xs">
                <div>
                  <p className="font-mono text-base font-semibold text-[#F4A6A3]">0–3d</p>
                  <p className="text-[#A8C9B5] mt-0.5">Critical window</p>
                </div>
                <div>
                  <p className="font-mono text-base font-semibold text-[#F4C47C]">4–7d</p>
                  <p className="text-[#A8C9B5] mt-0.5">High risk window</p>
                </div>
                <div>
                  <p className="font-mono text-base font-semibold text-white">8–15d</p>
                  <p className="text-[#A8C9B5] mt-0.5">Moderate watch</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E3E8E2] rounded-2xl p-8 flex flex-col justify-between gap-6">
              <div>
                <ShieldCheck className="w-6 h-6 text-[#32836B] stroke-[1.75]" />
                <h3 className="text-xl font-semibold text-[#202925] mt-4">
                  Owner-Approved Smart Discounts
                </h3>
                <p className="text-sm text-[#5F6A64] leading-relaxed mt-2">
                  Transparent rule-based markdown recommendations account for expiry urgency, batch depth, and unit purchase cost. Nothing publishes automatically — store owners inspect, edit, approve, or reject every offer.
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchDashboard}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#32836B] hover:text-[#286C58] self-start"
              >
                <span>Inspect the approval workflow</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* 4. How It Works */}
        <section id="how-it-works" className="bg-white border-y border-[#E3E8E2] py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#32836B]">How it works</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27] mt-2">
                Four structured steps built for daily retail velocity
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                {
                  step: '01.',
                  title: 'Track batches by expiry',
                  body: 'Log deliveries with lot numbers, supplier pricing, and exact best-by dates alongside regular SKUs.',
                },
                {
                  step: '02.',
                  title: 'Surface real-time urgency',
                  body: 'Shelfmark ranks batches daily using live date math so floor teams immediately see what needs attention.',
                },
                {
                  step: '03.',
                  title: 'Review & approve discounts',
                  body: 'Rule-based markdown suggestions protect cost floors and wait for explicit Store Owner approval.',
                },
                {
                  step: '04.',
                  title: 'Measure real recovery',
                  body: 'Record discounted sell-through to separate actual recovered cash revenue from estimated loss avoided.',
                },
              ].map((item) => (
                <div key={item.step} className="space-y-2.5">
                  <span className="font-mono text-sm font-semibold text-[#32836B]">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-[#202925]">{item.title}</h3>
                  <p className="text-sm text-[#5F6A64] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Feature Showcase */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-[#32836B]">Feature Showcase</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27] mt-2">
              Built for store owners, managers, and floor staff
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                Icon: Layers,
                title: 'Lot-Level Inventory & Audit Movements',
                desc: 'Maintain separate batches for the same SKU so short-dated milk or bakery stock never hides behind newly received units. Every adjustment records user and reason.',
                img: '/src/assets/images/product_organic_milk_1796040900749.jpg',
                alt: 'Organic whole milk bottle studio photo',
              },
              {
                Icon: Tag,
                title: 'Explainable Margin-Safe Markdowns',
                desc: 'See exact rule rationale, gross margin after discount, and a live shelf-tag preview before publishing to POS or counter signage.',
                img: '/src/assets/images/product_sourdough_loaf_1796040902568.jpg',
                alt: 'Artisan sourdough loaf studio photo',
              },
              {
                Icon: ShieldCheck,
                title: 'Role-Based Access Governance',
                desc: 'Floor staff can update shelf counts and flag spoilage, while pricing approvals and intelligence rules remain protected for Store Owners and Managers.',
                img: '/src/assets/images/product_greek_yogurt_1796040902471.jpg',
                alt: 'Strained Greek yogurt tub studio photo',
              },
              {
                Icon: BarChart3,
                title: 'Ageing, Category Risk & CSV Reports',
                desc: 'Identify which product categories carry chronic expiry exposure and export full batch ledgers to CSV for weekly vendor order adjustments.',
                img: '/src/assets/images/product_artisan_cheese_1796040914462.jpg',
                alt: 'Aged farmhouse cheddar wedge studio photo',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="bg-white border border-[#E3E8E2] rounded-2xl p-6 flex flex-col sm:flex-row gap-5 items-start"
              >
                <div className="w-full sm:w-36 shrink-0">
                  <ProductImage src={feat.img} alt={feat.alt} size="lg" />
                </div>
                <div className="space-y-2">
                  <feat.Icon className="w-4 h-4 text-[#32836B]" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#202925]">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-[#5F6A64] leading-relaxed">{feat.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Interactive Dashboard Preview */}
        <section className="bg-white border-y border-[#E3E8E2] py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium text-[#32836B]">Interactive Dashboard Preview</p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27] mt-2">
                  Explore live expiry calculations before signing in
                </h2>
                <p className="text-xs text-[#5F6A64] mt-1">
                  Sample demonstration dataset — Roots & Rye Market
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F6F7F3] border border-[#E3E8E2] rounded-lg w-fit">
                {(['all', 'critical', 'high', 'healthy'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setPreviewBand(b)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                      previewBand === b ? 'bg-[#172B27] text-white' : 'text-[#5F6A64]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            {previewMetrics && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
                <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4">
                  <p className="text-xs text-[#5F6A64]">Tracked Products</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#202925] mt-1">
                    {previewMetrics.totalProducts}
                  </p>
                </div>
                <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4">
                  <p className="text-xs text-[#5F6A64]">Inventory Value</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#202925] mt-1">
                    {formatCurrency(previewMetrics.totalInventoryValue)}
                  </p>
                </div>
                <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4">
                  <p className="text-xs text-[#5F6A64]">Expiring Soon</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#C44541] mt-1">
                    {previewMetrics.expiringSoonBatches} batches
                  </p>
                </div>
                <div className="bg-[#F6F7F3] border border-[#E3E8E2] rounded-xl p-4">
                  <p className="text-xs text-[#5F6A64]">Recovered Revenue (Sample)</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#32836B] mt-1">
                    {formatCurrency(previewMetrics.actualRecoveredRevenue)}
                  </p>
                </div>
              </div>
            )}

            <div className="border border-[#E3E8E2] rounded-xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead>
                    <tr className="bg-[#FAFBF9] border-b border-[#E3E8E2] text-[11px] font-medium text-[#5F6A64]">
                      <th className="py-3 pl-5 pr-3">Product</th>
                      <th className="py-3 px-3">Batch</th>
                      <th className="py-3 px-3">Expiry</th>
                      <th className="py-3 px-3">Urgency</th>
                      <th className="py-3 px-3 text-right">Qty</th>
                      <th className="py-3 pl-3 pr-5">Recommended Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8E2]">
                    {visiblePreviewRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F6F7F3]/70">
                        <td className="py-3 pl-5 pr-3 font-medium text-[#202925]">
                          {row.product.name}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#5F6A64]">{row.batchNumber}</td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#202925]">
                          {row.expiryDate}
                        </td>
                        <td className="py-3 px-3">
                          <UrgencyIndicator urgency={row.urgency} daysRemaining={row.daysRemaining} />
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#202925]">
                          {row.quantity} {row.product.unit}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-[#5F6A64]">{row.recommendedAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3.5 bg-[#FAFBF9] border-t border-[#E3E8E2] flex items-center justify-between text-xs">
                <span className="text-[#5F6A64]">
                  Want to approve discounts, adjust stock, and export CSV reports?
                </span>
                <button
                  type="button"
                  onClick={onLaunchDashboard}
                  className="font-semibold text-[#32836B] hover:text-[#286C58] inline-flex items-center gap-1"
                >
                  Enter Full Dashboard
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Impact & Sustainability */}
        <section id="impact" className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-medium text-[#32836B]">Impact & Operational Clarity</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172B27]">
                Honest accounting for both store profit and food waste prevention
              </h2>
              <p className="text-sm text-[#5F6A64] leading-relaxed">
                Shelfmark avoids inflated vanity percentages. Every report explicitly separates realized cash collected from discounted sales against estimated retail value kept out of landfill — giving owners real numbers they can audit alongside POS receipts.
              </p>
              <ul className="space-y-2.5 pt-2 text-sm text-[#202925]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#32836B] shrink-0 mt-0.5" />
                  <span>Distinguishes actual recovered revenue from estimated loss avoided.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#32836B] shrink-0 mt-0.5" />
                  <span>Protects unit cost floors during rule-based markdown calculation.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#32836B] shrink-0 mt-0.5" />
                  <span>Keeps expired items strictly separated from discountable inventory.</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-[#E3E8E2] bg-white p-6 space-y-5">
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#EAEFE8]">
                  <img
                    src="/src/assets/images/product_cold_pressed_juice_1796040902239.jpg"
                    alt="Cold-pressed green botanical juice bottle on travertine stone"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#5F6A64]">
                  <span>Sample Store Demonstration Mode</span>
                  <span className="font-mono text-[#202925]">100% Owner-Controlled Offers</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Final CTA */}
        <section className="max-w-7xl mx-auto px-6 pb-20">
          <div className="bg-[#172B27] text-white rounded-2xl px-8 py-14 sm:px-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Ready to inspect the full Shelfmark workspace?
              </h2>
              <p className="text-sm text-[#C9DBD1] mt-2 leading-relaxed">
                Explore live expiry triage, approve smart discount proposals as a Store Owner, test Staff role restrictions, and export real CSV reports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onLaunchDashboard}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-lg bg-[#32836B] hover:bg-[#286C58] text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <span>Launch Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 9. Quiet Footer */}
      <footer className="border-t border-[#E3E8E2] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-[#5F6A64]">
          <div className="flex items-center gap-2.5 text-[#172B27] font-semibold">
            <BrandMark />
            <span>Shelfmark</span>
            <span className="font-normal text-[#78827C]">· Inventory Intelligence Platform</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#solution" className="hover:text-[#172B27]">
              Product
            </a>
            <a href="#features" className="hover:text-[#172B27]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172B27]">
              How it works
            </a>
            <button type="button" onClick={onOpenAuth} className="hover:text-[#172B27]">
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
