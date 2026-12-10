import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Gauge, FileText, LineChart, Briefcase } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';

/** Markets we cover — colors mirror the analytics dashboard's segment palette. */
const SEGMENTS: { label: string; color: string }[] = [
  { label: 'Pokémon', color: '#65a30d' },
  { label: 'Sports', color: '#0284c7' },
  { label: 'One Piece', color: '#d97706' },
  { label: 'Magic', color: '#8b5cf6' },
  { label: 'Lorcana', color: '#dc2626' },
  { label: 'Star Wars', color: '#14b8a6' },
  { label: 'Dragon Ball', color: '#f97316' },
  { label: 'Yu-Gi-Oh!', color: '#ec4899' },
];

/** What collectIQ Analytics does (Aaron's wording, 2026-12-09). */
const FEATURES: {
  icon: typeof Gauge;
  title: string;
  desc: string;
}[] = [
  {
    icon: Gauge,
    title: 'Market temperature',
    desc: 'Heat, momentum, demand, & supply pressure distilled into a single 0–100 score.',
  },
  {
    icon: FileText,
    title: 'AI market brief',
    desc: 'Full research reports on cards and markets, based on real-time data.',
  },
  {
    icon: LineChart,
    title: 'Trends over time',
    desc: 'Momentum trajectories charted across card markets and individual assets over time.',
  },
  {
    icon: Briefcase,
    title: 'Apply to your portfolio',
    desc: 'Load in your portfolio & watchlists to track heat & momentum signals across assets, and receive buy/sell/hold notifications.',
  },
];

/**
 * The "collectIQ Analytics" tab (`/analytics`) for everyone but admins: a
 * branded "Coming Soon" overview of collectIQ's market intelligence. The
 * waitlist sign-up was removed on 2026-11-09. Admins get the dashboard on
 * the same tab (see AnalyticsTab).
 */
export default function Waitlist() {
  return (
    // Own scroll container: global CSS locks `body { overflow-y: hidden }`
    // (fixed-viewport app shell), so the page must scroll itself.
    <div className="relative flex h-[100dvh] flex-col overflow-y-auto overflow-x-hidden bg-background">
      <div className="auth-bg-gradient" />

      {/* Shared top bar: this page is the "collectIQ Analytics" tab for non-admins. */}
      <SiteHeader />

      <div className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-5 pb-16 pt-12 sm:pt-16">
        {/* ---------------- Hero ---------------- */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl text-center"
        >
          {/* "collectIQ Analytics" lockup. Chakra Petch is the logo's typeface;
              the em sizes match its cap height and baseline to the wordmark. */}
          <div className="mb-12 flex items-baseline justify-center gap-[0.12em] font-heading text-[clamp(1.35rem,7vw,2.375rem)] font-semibold leading-none text-white">
            <img
              src="/collectiq-logo.png"
              alt="collectIQ"
              className="h-[1.47em] w-auto translate-y-[0.436em]"
            />
            <span>Analytics</span>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-[#B4FF39]/25 bg-[#B4FF39]/10 px-3 py-1 text-xs font-medium text-[#B4FF39]">
            Coming Soon
          </span>

          <h1 className="mt-5 text-4xl font-semibold leading-tight text-white sm:text-5xl">
            The card market, decoded.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/70">
            CollectIQ is AI-powered data for the modern trading cards world - real-time demand &
            momentum signals, market heat, and trend analysis.
          </p>
        </motion.div>

        {/* ---------------- Features + markets ---------------- */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="mt-16"
        >
          {/* Four cards: three across with the last one full-width below (2x2 on
              tablets, stacked on phones). */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => {
              const wide = i === FEATURES.length - 1;
              return (
                <div
                  key={f.title}
                  className={`rounded-2xl border border-white/8 bg-[rgba(22,22,22,0.6)] p-5 transition-colors hover:border-[#B4FF39]/25 ${
                    wide ? 'lg:col-span-3 lg:flex lg:items-center lg:gap-4' : ''
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-[#B4FF39]">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3
                      className={`mt-4 text-sm font-semibold text-white ${wide ? 'lg:mt-0' : ''}`}
                    >
                      {f.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Segment coverage — 8 markets fold into clean rows of 4 (2 on mobile). */}
          <div className="mt-14 flex flex-col items-center">
            <p className="text-xs uppercase tracking-[0.2em] text-white/40">
              We cover ALL card markets, including:
            </p>
            <div className="mt-5 grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SEGMENTS.map(s => (
                <span
                  key={s.label}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-black/30 px-4 py-1.5 text-sm text-white/80"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.label}
                </span>
              ))}
            </div>
          </div>
        </motion.section>
      </div>

      {/* Footer: legal + discreet admin login; the content's flex-1 keeps it at the bottom. */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pb-8 text-xs text-white/40">
        <span>© collectIQ {new Date().getFullYear()}</span>
        <Link to="/about" className="hover:text-white/70">
          About
        </Link>
        <Link to="/privacy" className="hover:text-white/70">
          Privacy
        </Link>
        <Link to="/terms" className="hover:text-white/70">
          Terms
        </Link>
        <Link to="/login" className="hover:text-white/70">
          Log in
        </Link>
      </div>
    </div>
  );
}
