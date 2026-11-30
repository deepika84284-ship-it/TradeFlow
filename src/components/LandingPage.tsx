import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Hexagon,
  Layers,
  Network,
  Package,
  Truck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { ASSET_IMAGES } from '../data/initialData';
import { TradeFlowMark } from './TradeFlowLogo';

interface LandingPageProps {
  onStartTrial: () => void;
  onShowToast: (message: string) => void;
  isAuthenticated?: boolean;
  userDisplayName?: string;
  onOpenSignIn?: () => void;
  onLogout?: () => void;
}

type ShowcaseTab = 'orders' | 'inventory' | 'analytics';

const SHOWCASE_CONTENT: Record<
  ShowcaseTab,
  {
    label: string;
    title: string;
    status: string;
    desc: string;
    metricLabel: string;
    metricValue: string;
    icon: React.ReactNode;
  }
> = {
  orders: {
    label: 'Order Flow',
    title: 'Automated Dispatch #TF-892',
    status: 'In Transit',
    desc: 'Routed automatically to Rotterdam Hub. Customs clearance pre-approved via TradeFlow API.',
    metricLabel: 'Clearance Time',
    metricValue: '14 mins',
    icon: <Truck className="w-5 h-5 text-secondary" />,
  },
  inventory: {
    label: 'Inventory',
    title: 'Multi-Warehouse Sync',
    status: '99.4% Stocked',
    desc: 'Real-time SKU allocation across 14 fulfillment centers with predictive reorder triggers.',
    metricLabel: 'Sync Latency',
    metricValue: '42 ms',
    icon: <Package className="w-5 h-5 text-secondary" />,
  },
  analytics: {
    label: 'Analytics',
    title: 'Q3 Margin Velocity',
    status: '+18.2% YoY',
    desc: 'Automated landed-cost reconciliation and live FX exposure hedging across 28 currencies.',
    metricLabel: 'Active Currencies',
    metricValue: '28 FX Pairs',
    icon: <BarChart3 className="w-5 h-5 text-secondary" />,
  },
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartTrial,
  onShowToast,
  isAuthenticated = false,
  userDisplayName,
  onOpenSignIn,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('orders');
  const [showcaseImgError, setShowcaseImgError] = useState(false);
  const [elenaImgError, setElenaImgError] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoCompany, setDemoCompany] = useState('');
  const [demoError, setDemoError] = useState('');

  const currentShowcase = SHOWCASE_CONTENT[activeTab];

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = demoEmail.trim();
    if (!demoName.trim() || !trimmedEmail.includes('@') || !demoCompany.trim()) {
      setDemoError('Please provide your name, work email, and company name.');
      return;
    }
    setDemoError('');
    setDemoModalOpen(false);
    setDemoName('');
    setDemoEmail('');
    setDemoCompany('');
    onShowToast('Demo request received. Our operations team will reach out shortly.');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-on-surface whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-secondary rounded-md"
          >
            <TradeFlowMark size="sm" />
            <span>TradeFlow</span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-on-surface-variant"
          >
            <a
              href="#trusted"
              className="hover:text-on-surface hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Platform
            </a>
            <a
              href="#capabilities"
              className="hover:text-on-surface hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#showcase"
              className="hover:text-on-surface hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Preview
            </a>
            <a
              href="#impact"
              className="hover:text-on-surface hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Impact
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                {userDisplayName && (
                  <span className="hidden sm:inline text-xs font-medium text-on-surface-variant truncate max-w-[140px]">
                    {userDisplayName}
                  </span>
                )}
                <button
                  type="button"
                  data-action="trial"
                  onClick={onStartTrial}
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-sm font-medium hover:bg-secondary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Open Workspace
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Logout
                  </button>
                )}
              </>
            ) : (
              <>
                {onOpenSignIn && (
                  <button
                    type="button"
                    data-action="signin"
                    onClick={onOpenSignIn}
                    className="px-3.5 py-2 rounded-lg text-sm font-medium text-on-surface hover:bg-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                )}
                <button
                  type="button"
                  data-action="trial"
                  onClick={onStartTrial}
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-sm font-medium hover:bg-secondary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Start Free Trial
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 flex flex-col">
        {/* 1. Hero Section */}
        <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Hero Copy */}
            <div className="lg:col-span-6 flex flex-col justify-center items-start gap-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
                Global Trade Operations Platform
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] lg:leading-[1.12] font-bold tracking-tight text-on-surface text-balance max-w-xl">
                The Operating System for Modern Trade
              </h1>
              <p className="text-base sm:text-[17px] leading-relaxed text-on-surface-variant max-w-lg">
                Unify global orders, real-time inventory, and commercial finance in one high-velocity
                workspace built for scale.
              </p>
              <div className="flex flex-col sm:flex-row w-full sm:w-auto gap-3 pt-2">
                <button
                  type="button"
                  data-action="trial"
                  onClick={onStartTrial}
                  className="h-11 px-6 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-sm hover:bg-secondary-container active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Free Trial</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-action="demo"
                  onClick={() => setDemoModalOpen(true)}
                  className="h-11 px-6 rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant/60 text-sm font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-secondary" />
                  <span>Book Demo</span>
                </button>
              </div>
            </div>

            {/* Clean SaaS Dashboard Preview Illustration */}
            <div className="lg:col-span-6 flex items-stretch">
              <div className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-error/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed-dim" />
                    <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                  </div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                    Live Workspace
                  </span>
                </div>

                <div className="rounded-lg bg-surface-container-low p-4 sm:p-5 flex flex-col gap-4 flex-1 justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-on-surface-variant">
                        Net Trade Volume
                      </span>
                      <span className="font-display text-2xl sm:text-3xl font-bold text-on-surface tabular-nums mt-0.5">
                        $4,829,400
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-secondary tabular-nums">
                      +24.8% vs prior
                    </span>
                  </div>

                  {/* Inline SVG Sparkline */}
                  <div className="w-full py-1">
                    <svg
                      className="w-full h-24 text-secondary overflow-visible"
                      fill="none"
                      viewBox="0 0 280 64"
                      aria-label="Net trade volume growth curve"
                    >
                      <defs>
                        <linearGradient id="heroSpark" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0 52 C35 48, 55 34, 85 38 C115 42, 135 18, 170 22 C205 26, 235 8, 280 6 L280 64 L0 64 Z"
                        fill="url(#heroSpark)"
                      />
                      <path
                        d="M0 52 C35 48, 55 34, 85 38 C115 42, 135 18, 170 22 C205 26, 235 8, 280 6"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeWidth="2.5"
                      />
                      <circle cx="280" cy="6" fill="currentColor" r="4" />
                    </svg>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded-lg bg-surface-container-lowest border border-outline-variant/30 p-3 flex flex-col">
                      <span className="text-xs text-on-surface-variant">Active Orders</span>
                      <span className="font-display text-lg font-semibold text-on-surface tabular-nums">
                        1,428
                      </span>
                    </div>
                    <div className="rounded-lg bg-surface-container-lowest border border-outline-variant/30 p-3 flex flex-col">
                      <span className="text-xs text-on-surface-variant">Avg. Fulfillment</span>
                      <span className="font-display text-lg font-semibold text-on-surface tabular-nums">
                        1.4 hrs
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Trusted-by Enterprise Logos Strip */}
        <section id="trusted" className="bg-surface-container-low border-y border-outline-variant/30 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center gap-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant text-center">
              Trusted by 2,400+ global operations teams
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full max-w-4xl">
              {[
                { name: 'Vanguard', icon: <Hexagon className="w-4 h-4 text-secondary" /> },
                { name: 'Kinetix', icon: <Package className="w-4 h-4 text-secondary" /> },
                { name: 'Meridian', icon: <Network className="w-4 h-4 text-secondary" /> },
                { name: 'Stratos', icon: <Layers className="w-4 h-4 text-secondary" /> },
              ].map((brand) => (
                <div
                  key={brand.name}
                  className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-on-surface"
                >
                  {brand.icon}
                  <span className="font-display font-semibold text-sm tracking-tight">
                    {brand.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. 4-Card Core Capabilities Grid */}
        <section id="capabilities" className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 flex flex-col gap-7">
          <div className="flex flex-col gap-1.5 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Core Capabilities
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-on-surface text-balance">
              Built for high-stakes daily operations
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'Real-time Analytics',
                desc: 'Live margin tracking and cashflow forecasting across every region.',
                icon: <BarChart3 className="w-5 h-5 text-secondary" />,
              },
              {
                title: 'Automated Order Flow',
                desc: 'Zero-touch routing from purchase order creation to carrier dispatch.',
                icon: <Zap className="w-5 h-5 text-secondary" />,
              },
              {
                title: 'Unified Customer CRM',
                desc: 'Complete account history, credit terms, and SLA health in one view.',
                icon: <Users className="w-5 h-5 text-secondary" />,
              },
              {
                title: 'Smart Inventory',
                desc: 'Predictive restock alerts and multi-warehouse sync in milliseconds.',
                icon: <Package className="w-5 h-5 text-secondary" />,
              },
            ].map((cap) => (
              <div
                key={cap.title}
                className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-5 flex flex-col gap-3"
              >
                <div className="w-10 h-10 rounded-lg bg-secondary-fixed flex items-center justify-center shrink-0">
                  {cap.icon}
                </div>
                <h3 className="font-display text-base font-semibold text-on-surface">
                  {cap.title}
                </h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">{cap.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Interactive Product Showcase Section */}
        <section id="showcase" className="bg-surface-container-low border-y border-outline-variant/30 py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
                  Interactive Preview
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-on-surface">
                  Precision control at your fingertips
                </h2>
              </div>

              {/* Interactive Tab Switcher */}
              <div
                role="tablist"
                aria-label="Product workflow preview"
                className="flex items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant/40 w-full md:w-auto"
              >
                {(['orders', 'inventory', 'analytics'] as ShowcaseTab[]).map((tabKey) => {
                  const isActive = activeTab === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-tab={tabKey}
                      onClick={() => setActiveTab(tabKey)}
                      className={`flex-1 md:flex-none px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {SHOWCASE_CONTENT[tabKey].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-5 sm:p-6 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {currentShowcase.icon}
                      <h3 className="font-display text-lg font-semibold text-on-surface truncate">
                        {currentShowcase.title}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                    <span className="font-medium text-secondary">{currentShowcase.status}</span>
                    <span aria-hidden="true">·</span>
                    <span>Live API Telemetry</span>
                  </div>
                  <p className="text-sm leading-relaxed text-on-surface-variant">
                    {currentShowcase.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface-variant">
                      {currentShowcase.metricLabel}
                    </span>
                    <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                      {currentShowcase.metricValue}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onStartTrial}
                    className="px-4 py-2 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold hover:bg-surface-container transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-lg overflow-hidden bg-surface-container min-h-[200px] lg:min-h-[260px]">
                {!showcaseImgError ? (
                  <img
                    src={ASSET_IMAGES.showcaseLogistics}
                    alt="Modern enterprise logistics control center displaying global supply chain data visualizations"
                    referrerPolicy="no-referrer"
                    onError={() => setShowcaseImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-primary-container text-on-primary gap-2">
                    <Network className="w-8 h-8 text-secondary-fixed" />
                    <span className="font-display text-sm font-semibold">
                      Global Supply Chain Control Center
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Proven Impact & Testimonial Section */}
        <section id="impact" className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 flex flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
              Proven Impact
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-on-surface">
              Engineered for reliability at scale
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-5 flex flex-col justify-between gap-2">
                <span className="font-display text-3xl font-bold text-secondary tabular-nums">
                  99.99%
                </span>
                <div>
                  <div className="font-display text-base font-semibold text-on-surface">
                    Uptime SLA
                  </div>
                  <div className="text-xs text-on-surface-variant mt-0.5">
                    Zero-downtime global edge across 14 regions
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-5 flex flex-col justify-between gap-2">
                <span className="font-display text-3xl font-bold text-secondary tabular-nums">
                  3.2x
                </span>
                <div>
                  <div className="font-display text-base font-semibold text-on-surface">
                    Faster Fulfillment
                  </div>
                  <div className="text-xs text-on-surface-variant mt-0.5">
                    Automated PO-to-cash settlement cycle
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 flex flex-col justify-between gap-4">
              <p className="text-base leading-relaxed text-on-surface">
                &ldquo;TradeFlow replaced four legacy ERPs for us in under three weeks. Our finance
                and warehouse teams finally operate from a single source of truth.&rdquo;
              </p>
              <div className="flex items-center gap-3">
                {!elenaImgError ? (
                  <img
                    src={ASSET_IMAGES.elenaAvatar}
                    alt="Elena Rostova, COO at Meridian Global"
                    referrerPolicy="no-referrer"
                    onError={() => setElenaImgError(true)}
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center font-display font-semibold text-sm shrink-0">
                    ER
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-on-surface">Elena Rostova</span>
                  <span className="text-xs text-on-surface-variant">
                    COO, Meridian Global · 240+ Fulfillment Hubs
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. High-Converting CTA Banner in Deep Navy */}
        <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <div className="rounded-xl bg-primary-container text-on-primary p-6 sm:p-10 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col gap-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-on-primary text-balance">
                Ready to modernize your trade operations?
              </h2>
              <p className="text-sm sm:text-base text-primary-fixed-dim">
                Deploy TradeFlow in minutes. Start your 14-day free trial with full enterprise
                support.
              </p>
            </div>
            <button
              type="button"
              data-action="trial"
              onClick={onStartTrial}
              className="h-11 px-6 rounded-lg bg-secondary text-on-secondary text-sm font-semibold shadow-sm hover:bg-secondary-container active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start Free Trial</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* 7. Clean Minimal Footer */}
      <footer className="border-t border-outline-variant/40 bg-surface-container-lowest py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <TradeFlowMark size="sm" />
            <span className="font-display font-semibold text-base text-on-surface">TradeFlow</span>
            <span className="text-on-surface-variant" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-on-surface-variant">SOC2 Type II Certified</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-on-surface-variant">
            <a href="#trusted" className="hover:text-on-surface transition-colors">
              Platform
            </a>
            <a href="#capabilities" className="hover:text-on-surface transition-colors">
              Capabilities
            </a>
            <a href="#showcase" className="hover:text-on-surface transition-colors">
              Solutions
            </a>
            <a href="#impact" className="hover:text-on-surface transition-colors">
              Impact
            </a>
            <button
              type="button"
              onClick={() => setDemoModalOpen(true)}
              className="hover:text-on-surface transition-colors cursor-pointer"
            >
              Book Demo
            </button>
          </div>

          <span className="text-xs text-on-surface-variant">
            © 2025 TradeFlow Inc. All rights reserved.
          </span>
        </div>
      </footer>

      {/* Book Demo Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDemoModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-modal-title"
            className="w-full max-w-md rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="demo-modal-title" className="font-display text-lg font-semibold text-on-surface">
                  Book an Enterprise Demo
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Walk through order routing, inventory sync, and ERP connectors.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDemoModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDemoSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="demo-name" className="text-xs font-medium text-on-surface-variant">
                  Full Name
                </label>
                <input
                  id="demo-name"
                  type="text"
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="demo-email" className="text-xs font-medium text-on-surface-variant">
                  Work Email
                </label>
                <input
                  id="demo-email"
                  type="email"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="jordan@company.com"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="demo-company" className="text-xs font-medium text-on-surface-variant">
                  Company
                </label>
                <input
                  id="demo-company"
                  type="text"
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="Meridian Logistics"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary"
                />
              </div>

              {demoError && (
                <p className="text-xs text-error font-medium">{demoError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  className="h-10 px-4 rounded-lg bg-surface-container-low text-on-surface text-sm font-medium hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Request Demo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
