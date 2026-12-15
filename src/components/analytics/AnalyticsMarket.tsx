import { useEffect, useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MarketBriefPanel } from './MarketBriefPanel';
import { MarketHeatPanel } from './MarketHeatPanel';
import { SpikeRadarPanel } from './SpikeRadarPanel';
import { MarketForecastPanel } from './MarketForecastPanel';
import { MarketTaxonomyPanel } from './MarketTaxonomyPanel';
import { SectionHeader, SectionBanner } from './SectionHeader';
import { GuidedTour, type TourStep } from './MarketHeatTour';

// v2: the brief (Today + Markets) moved to the top; show the tour again once.
const TOUR_KEY = 'mh_tour_seen_v2';
const DETAIL_KEY = 'mh_detail_open';

const TOUR_STEPS: TourStep[] = [
  {
    title: 'Welcome to Market Heat',
    body: "This page reads the live card market from eBay's active listings and turns it into early signals, before the sold comps catch up. Here's a quick 60-second tour.",
  },
  {
    selector: '[data-tour="mh-today"]',
    title: "Today's takeaway",
    body: 'Start here: the biggest moves across every market in a few lines, rebuilt after each morning snapshot. Click a line to jump to that market. The same brief is emailed to the admins when something notable moves.',
  },
  {
    selector: '[data-tour="mh-markets"]',
    title: 'One card per market',
    body: "Each market's heat (0-100), its change since yesterday, where it's heading, and what's moving inside it. Click a card for the sub-scores behind the number, data checks, and the trend.",
  },
  {
    selector: '[data-tour="mh-detail"]',
    title: 'Full detail',
    body: 'Everything else lives under Full detail: Spike Radar, the full heat list, the forecast and the market map. The next steps walk through it.',
  },
  {
    selector: '[data-tour="mh-radar"]',
    title: 'Catch spikes early',
    body: "Spike Radar compares every card, player and market to its own normal day and flags anything moving unusually: cheap copies getting bought up, the floor jumping, listings draining. Flagged items get snapshotted hourly, and it suggests what's likely to move next.",
  },
  {
    selector: '[data-tour="mh-scope"]',
    title: 'Pick what to look at',
    body: 'Switch between whole markets, sets, players and characters, or single cards. The dropdown narrows everything down to one market.',
  },
  {
    selector: '[data-tour="mh-rows"]',
    title: 'Read a market',
    body: 'Every row is a market with its heat score from 0 to 100, plus the drivers behind it: how many are listed, where supply and price are heading, and buzz. Click any row to open its trend over time.',
  },
  {
    selector: '[data-tour="mh-add"]',
    title: 'Track anything',
    body: 'Add a player, card, or set you care about. You can test the eBay search first to see what it pulls, then it starts snapshotting on its own.',
  },
  {
    selector: '[data-tour="mh-snapshot"]',
    title: 'Fresh data',
    body: 'It refreshes on its own once a day, but you can grab a new snapshot any time with this button.',
  },
  {
    selector: '[data-tour="mh-forecast"]',
    title: 'Forward predictions',
    body: "A simple read on where each market's heat looks headed over the next week. It gets sharper as more days of data come in.",
  },
  {
    selector: '[data-tour="mh-taxonomy"]',
    title: 'The market map',
    body: 'The hierarchy every metric slices by: markets, sets, players, and cards. Add or tweak what gets tracked here.',
  },
  {
    title: "You're all set",
    body: 'That was the tour. You can reopen it any time with the "Tour" button at the top of this page.',
  },
];

/**
 * Market Heat. Top to bottom (Nick, 2026-12-14: "overall market takeaway →
 * category-level intelligence → deeper analysis"):
 * - TODAY + MARKETS: the Market Brief (plain-English takeaways, one card per
 *   market with its sub-scores on click).
 * - FULL DETAIL (collapsed by default): Spike Radar, Live Heat, the 7-day
 *   forecast and the market map.
 * The older AI-researched dashboard lives in the "Additional Data" tab.
 * Ships with a skippable guided tour (auto-shown once, relaunchable).
 */
export const AnalyticsMarket = () => {
  const [tourOpen, setTourOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(() => {
    try {
      return localStorage.getItem(DETAIL_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleDetail = (open: boolean) => {
    setDetailOpen(open);
    try {
      localStorage.setItem(DETAIL_KEY, open ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  // Auto-show the tour on first visit only.
  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_KEY)) setTourOpen(true);
    } catch {
      /* private mode / blocked storage — just don't auto-show */
    }
  }, []);
  // The tour's later steps point into Full detail, so it has to be open.
  useEffect(() => {
    if (tourOpen) setDetailOpen(true);
  }, [tourOpen]);

  const closeTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setTourOpen(true)}
          className="h-7 gap-1.5 border-white/10 bg-black/40 text-xs text-white/80 hover:bg-white/5 hover:text-white"
        >
          <HelpCircle className="h-3.5 w-3.5" /> Tour
        </Button>
      </div>

      <MarketBriefPanel />

      <div data-tour="mh-detail">
        <button
          type="button"
          onClick={() => toggleDetail(!detailOpen)}
          aria-expanded={detailOpen}
          className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-left hover:border-white/25"
        >
          <span className="text-sm font-semibold text-white">Full detail</span>
          <span className="text-xs text-muted-foreground">
            Spike Radar, every tracked set, character and card, the forecast and the market map
          </span>
          <ChevronDown
            className={cn(
              'ml-auto h-4 w-4 text-white/60 transition-transform',
              detailOpen && 'rotate-180'
            )}
          />
        </button>
      </div>

      {detailOpen && (
        <>
          {/* 0 — EARLY WARNING */}
          <section data-tour="mh-radar" className="space-y-4">
            <SectionBanner
              label="Early Warning"
              tip="Spikes caught in their first hours: anything moving unusually for itself, where the market may rotate next, and specific cards lighting up inside what we track."
            />
            <SectionHeader
              title="Spike Radar"
              subtitle="The cards, players and markets moving unusually right now, judged against their own normal. Flagged items are watched hourly."
            />
            <SpikeRadarPanel />
          </section>

          {/* 1 — LIVE DATA */}
          <section className="space-y-4">
            <SectionBanner
              label="Live Data"
              tip="What the market is doing right now, pulled daily from eBay's active listings. These are early signals that tend to move before the sold comps do."
            />
            <SectionHeader
              title="Live Heat"
              subtitle="A heat score per market, plus the drivers behind it. Click any row to dig into its trend, or switch scope to go from markets down to players and cards."
            />
            <MarketHeatPanel />
          </section>

          {/* 2 — FORWARD PREDICTIONS */}
          <section data-tour="mh-forecast" className="space-y-4">
            <SectionBanner
              label="Forward Predictions"
              tip="Where each market looks headed next, projected from its recent trend. This is where heat turns into a forward view."
            />
            <SectionHeader
              title="7-Day Forecast"
              subtitle="Where each market's heat looks headed over the next week, based on its recent trend."
            />
            <MarketForecastPanel />
          </section>

          {/* 3 — MARKET MAP */}
          <section data-tour="mh-taxonomy" className="space-y-4">
            <SectionBanner
              label="Market Map"
              tip="The hierarchy everything is organized by: markets, sub-categories, sets, players, and cards. It's what lets you drill from a whole market down to a single card."
            />
            <SectionHeader
              title="Market Taxonomy"
              subtitle="The hierarchy every metric slices by. Add or curate markets, sets, players, and cards here."
            />
            <MarketTaxonomyPanel />
          </section>
        </>
      )}

      <GuidedTour steps={TOUR_STEPS} open={tourOpen} onClose={closeTour} />
    </div>
  );
};
