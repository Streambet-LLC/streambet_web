import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import moment from 'moment';
import { toast } from 'sonner';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Loader2,
  Mail,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { marketBriefAPI, marketHeatAPI } from '@/integrations/api/client';
import type { ApiBriefMarket, ApiHeatDriver, ApiMarketBrief } from '@/types/analytics-api';
import { InfoTip, TermTip } from './InfoTip';
import { MarketTrendChart } from './MarketTrendChart';
import { SectionBanner } from './SectionHeader';

const BRIEF_KEY = ['market-brief'] as const;

const heatColor = (n: number | null | undefined) =>
  n == null ? '#6b7280' : n >= 70 ? '#B4FF39' : n >= 45 ? '#fbbf24' : '#f87171';

const errMsg = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

const signed = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}`;
const pct = (n: number | null | undefined) =>
  n == null ? '—' : `${n > 0 ? '+' : ''}${Math.abs(n) >= 10 ? Math.round(n) : n.toFixed(1)}%`;
const money = (n: number | null | undefined) =>
  n == null ? '—' : `$${n < 100 ? n.toFixed(2) : Math.round(n).toLocaleString()}`;

/** The heat score's sub-scores: what each one is, in a line. */
const DRIVER_INFO: Record<ApiHeatDriver['key'], { label: string; tip: string }> = {
  price: { label: 'Price', tip: 'Are asking prices climbing? 50 means flat.' },
  supply: {
    label: 'Supply',
    tip: 'Are listings drying up? 50 means flat; higher means fewer listings.',
  },
  listed: { label: 'Scarcity', tip: 'How few copies are listed (single cards only).' },
  sellThrough: {
    label: 'Sell-through',
    tip: "Share of yesterday's sampled listings that are gone today. 40%+ scores 100.",
  },
  freshness: { label: 'Freshness', tip: 'How few listings have sat 14+ days.' },
  buzz: { label: 'Buzz', tip: 'Mentions on Reddit, YouTube and Bluesky. 50+ scores 100.' },
  tracking: {
    label: 'Tracking',
    tip: 'People on collectIQ adding these cards in the last 7 days.',
  },
};

const SCOPE_LABEL: Record<string, string> = {
  set: 'Set',
  player: 'Character',
  card: 'Card',
};

/** "+15" chip, green up / red down / grey flat. */
const Delta = ({ value, className }: { value: number | null; className?: string }) => {
  if (value == null) return null;
  const flat = Math.abs(value) < 1;
  return (
    <span
      className={cn('text-xs font-semibold tabular-nums', className)}
      style={{ color: flat ? '#9ca3af' : value > 0 ? '#B4FF39' : '#f87171' }}
    >
      {flat ? '±0' : signed(value)}
    </span>
  );
};

/** 7-day direction from the forecast, with its confidence on hover. */
const Trend = ({ m, bare }: { m: ApiBriefMarket; bare?: boolean }) => {
  const d = m.trend.direction;
  if (!d)
    return (
      <span className="text-[11px] text-white/35">
        {bare ? 'not enough data' : '7-day: not enough data'}
      </span>
    );
  const Icon = d === 'rising' ? ArrowUpRight : d === 'cooling' ? ArrowDownRight : ArrowRight;
  const color = d === 'rising' ? '#B4FF39' : d === 'cooling' ? '#f87171' : '#9ca3af';
  return (
    <TermTip
      tip={`A straight-line projection of the last few weeks: ${m.trend.projectedHeat ?? '—'} in 7 days. Confidence: ${m.trend.confidence ?? 'unknown'}.`}
    >
      <span className="inline-flex items-center gap-0.5 text-[11px] text-white/55">
        {!bare && '7-day '}
        <Icon className="h-3 w-3" style={{ color }} />
        <span style={{ color }}>{d}</span>
      </span>
    </TermTip>
  );
};

/**
 * The Market Brief: a "Today" card with the biggest takeaways, then one card
 * per market (score, change, one-liner, what's moving inside it). Clicking a
 * market opens its sub-scores, data checks and trend.
 */
export const MarketBriefPanel = () => {
  const qc = useQueryClient();
  const brief = useQuery({
    queryKey: BRIEF_KEY,
    queryFn: () => marketBriefAPI.get(),
    staleTime: 5 * 60_000,
  });
  const scale = useQuery({
    queryKey: ['market-heat-scale'],
    queryFn: marketHeatAPI.scale,
    staleTime: 10 * 60_000,
  });
  const refresh = useMutation({
    mutationFn: () => marketBriefAPI.get(true),
    onSuccess: d => {
      qc.setQueryData(BRIEF_KEY, d);
      toast.success(
        d.source === 'claude' ? 'Brief rewritten.' : 'Brief rebuilt from the latest numbers.'
      );
    },
    onError: e => toast.error(errMsg(e, "Couldn't rebuild the brief.")),
  });
  const emailMe = useMutation({
    mutationFn: marketBriefAPI.emailMe,
    onSuccess: r => toast.success(`Sent to ${r.sentTo}`),
    onError: e => toast.error(errMsg(e, "Couldn't send the email.")),
  });

  const [openKey, setOpenKey] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const openMarket = (key: string | null) => {
    if (!key) return;
    setOpenKey(k => (k === key ? null : key));
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    );
  };

  const b = brief.data;
  const open = b?.markets.find(m => m.key === openKey) ?? null;

  const actions = (
    <span className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="sm"
        disabled={!b || emailMe.isPending}
        onClick={() => emailMe.mutate()}
        title="Send this brief to your own inbox"
        className="h-7 gap-1.5 border-white/10 bg-black/40 text-xs text-white/80 hover:bg-white/5 hover:text-white"
      >
        {emailMe.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Mail className="h-3.5 w-3.5" />
        )}
        Email me
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={refresh.isPending}
        onClick={() => refresh.mutate()}
        title="Rebuild from the latest snapshot"
        className="h-7 gap-1.5 border-white/10 bg-black/40 text-xs text-white/80 hover:bg-white/5 hover:text-white"
      >
        <RefreshCw className={cn('h-3.5 w-3.5', refresh.isPending && 'animate-spin')} />
        Refresh
      </Button>
    </span>
  );

  return (
    <div className="space-y-8">
      <section data-tour="mh-today" className="space-y-4">
        <SectionBanner
          label="Today"
          tip="The day's biggest takeaways across every market, rebuilt after each morning snapshot. Click a line to open that market."
          action={actions}
        />
        {brief.isPending ? (
          <TodaySkeleton />
        ) : brief.isError || !b ? (
          <div className="rounded-xl border border-white/10 bg-black/30 p-5 text-sm text-white/70">
            Couldn't load today's brief. {errMsg(brief.error, '')}{' '}
            <button
              type="button"
              className="text-[#B4FF39] underline"
              onClick={() => brief.refetch()}
            >
              Try again
            </button>
          </div>
        ) : (
          <TodayCard brief={b} onOpen={openMarket} />
        )}
      </section>

      <section data-tour="mh-markets" className="space-y-4">
        <SectionBanner
          label="Markets"
          tip="One card per market: its heat (0-100, where 100 is the hottest reading on record), the change since yesterday, where it's heading, and what's moving inside it. Click a card for the sub-scores and the trend."
        />
        {brief.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-40 rounded-xl bg-white/5" />
            ))}
          </div>
        ) : b && b.markets.length ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {b.markets.map(m => (
                <MarketCard
                  key={m.key}
                  m={m}
                  selected={m.key === openKey}
                  onClick={() => openMarket(m.key)}
                />
              ))}
            </div>
            <div ref={detailRef} className="scroll-mt-24">
              {open && (
                <MarketDetail
                  m={open}
                  ignored={b.ignoredDrivers}
                  scale={scale.data ?? null}
                  onClose={() => setOpenKey(null)}
                />
              )}
            </div>
          </>
        ) : b ? (
          <p className="text-sm text-muted-foreground">No market snapshots yet.</p>
        ) : null}
      </section>
    </div>
  );
};

const TodaySkeleton = () => (
  <div className="space-y-3 rounded-xl border border-white/10 bg-[rgba(22,22,22,1)] p-5" aria-busy>
    <Skeleton className="h-3 w-40 bg-white/10" />
    <Skeleton className="h-6 w-3/4 bg-white/10" />
    <Skeleton className="h-4 w-2/3 bg-white/5" />
    <Skeleton className="h-4 w-1/2 bg-white/5" />
  </div>
);

const TodayCard = ({
  brief: b,
  onOpen,
}: {
  brief: ApiMarketBrief;
  onOpen: (key: string | null) => void;
}) => (
  <div className="rounded-xl border border-white/10 bg-[rgba(22,22,22,1)] p-5">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/50">
      <span>
        {moment(b.briefDate, 'YYYY-MM-DD', true).isValid()
          ? moment(b.briefDate, 'YYYY-MM-DD').format('dddd, MMM D')
          : 'Today'}
        {b.asOf && ` · data from ${moment(b.asOf).format('MMM D, h:mm A')}`}
      </span>
      {b.source === 'claude' ? (
        <span className="inline-flex items-center gap-1 text-[#B4FF39]/80">
          <Sparkles className="h-3 w-3" /> Written by Claude
        </span>
      ) : (
        <span className="inline-flex items-center gap-1">
          Auto summary
          <InfoTip>
            Claude didn't write this one{b.aiNote ? ` (${b.aiNote.replace(/\.$/, '')})` : ''}, so
            these are plain sentences built straight from the numbers.
          </InfoTip>
        </span>
      )}
      {b.overall?.heat != null && (
        <TermTip tip="The whole hobby, from the broad “All TCG” search.">
          <span>
            Whole hobby <span className="font-semibold text-white/80">{b.overall.heat}</span>{' '}
            <Delta value={b.overall.heatChange} />
          </span>
        </TermTip>
      )}
      {b.emailedAt && <span>Emailed to admins {moment(b.emailedAt).format('h:mm A')}</span>}
    </div>

    <p className="mt-2 text-lg font-semibold leading-snug text-white sm:text-xl">{b.headline}</p>

    {b.bullets.length > 0 && (
      <ul className="mt-3 space-y-1.5">
        {b.bullets.map((x, i) => (
          <li key={i} className="flex gap-2 text-sm leading-relaxed text-white/75">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4FF39]" />
            {x.market ? (
              <button
                type="button"
                onClick={() => onOpen(x.market)}
                className="text-left hover:text-white hover:underline"
              >
                {x.text}
              </button>
            ) : (
              <span>{x.text}</span>
            )}
          </li>
        ))}
      </ul>
    )}

    {b.dataNotes.length > 0 && (
      <div className="mt-4 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200/90">
        {b.dataNotes.map((n, i) => (
          <p key={i} className="flex gap-1.5">
            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {n}
          </p>
        ))}
      </div>
    )}
  </div>
);

const MarketCard = ({
  m,
  selected,
  onClick,
}: {
  m: ApiBriefMarket;
  selected: boolean;
  onClick: () => void;
}) => {
  const warns = m.flags.filter(f => f.level === 'warn');
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={selected}
      className={cn(
        'flex h-full flex-col rounded-xl border bg-[rgba(22,22,22,1)] p-4 text-left transition',
        selected
          ? 'border-[#B4FF39]/60 ring-1 ring-[#B4FF39]/30'
          : 'border-white/10 hover:border-white/25'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-semibold text-white">{m.label}</span>
        {warns.length > 0 && (
          <span title={warns.map(w => w.text).join('\n')}>
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0 text-amber-300"
              aria-label="Data check"
            />
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-3xl font-bold tabular-nums" style={{ color: heatColor(m.heat) }}>
          {m.heat ?? '—'}
        </span>
        <Delta value={m.heatChange} className="text-sm" />
        <span className="ml-auto">
          <Trend m={m} />
        </span>
      </div>
      <p className="mt-2 line-clamp-3 text-[13px] leading-snug text-white/70">{m.takeaway}</p>
      {m.hotInside.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1 pt-3">
          {m.hotInside.map(c => (
            <span
              key={c.segment}
              className={cn(
                'inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[10px]',
                c.flagged
                  ? 'border-[#B4FF39]/40 bg-[#B4FF39]/10 text-[#B4FF39]'
                  : 'border-white/10 bg-white/5 text-white/65'
              )}
            >
              {c.flagged && <Flame className="h-2.5 w-2.5 shrink-0" />}
              <span className="truncate">{c.label}</span>
            </span>
          ))}
        </div>
      )}
    </button>
  );
};

const Stat = ({ label, value, tip }: { label: string; value: ReactNode; tip?: string }) => (
  <div className="rounded-lg border border-white/8 bg-black/25 px-3 py-2">
    <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
      {tip ? <TermTip tip={tip}>{label}</TermTip> : label}
    </div>
    <div className="mt-0.5 text-sm font-semibold tabular-nums text-white">{value}</div>
  </div>
);

const MarketDetail = ({
  m,
  ignored,
  scale,
  onClose,
}: {
  m: ApiBriefMarket;
  ignored: string[];
  scale: Parameters<typeof MarketTrendChart>[0]['scale'];
  onClose: () => void;
}) => {
  const drivers = [...m.drivers].sort((a, b) => b.share - a.share);
  return (
    <div className="mt-4 rounded-xl border border-[#B4FF39]/30 bg-[rgba(22,22,22,1)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h3 className="truncate text-lg font-semibold text-white">{m.label}</h3>
            <span className="text-2xl font-bold tabular-nums" style={{ color: heatColor(m.heat) }}>
              {m.heat ?? '—'}
            </span>
            <Delta value={m.heatChange} className="text-sm" />
          </div>
          <p className="mt-1 max-w-3xl text-sm text-white/75">{m.takeaway}</p>
          <p className="mt-1 text-[11px] text-white/40">
            Snapshot {moment(m.capturedAt).fromNow()} · {m.readings} days of history
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded p-1 text-white/50 hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {m.flags.length > 0 && (
        <div className="mt-4 space-y-1 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2 text-xs">
          <p className="font-semibold text-amber-300">Data checks</p>
          {m.flags.map((f, i) => (
            <p key={i} className={f.level === 'warn' ? 'text-amber-200/90' : 'text-white/55'}>
              {f.text}
            </p>
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
            What makes up the score
          </h4>
          <div className="space-y-2">
            {drivers.map(d => {
              const info = DRIVER_INFO[d.key];
              const off = ignored.includes(d.key);
              return (
                <div key={d.key} className={cn(off && 'opacity-45')}>
                  <div className="flex items-baseline justify-between text-[11px] text-white/60">
                    <TermTip
                      tip={`${info.tip} Counts for ${Math.round(d.share * 100)}% of the score.`}
                    >
                      {info.label}
                    </TermTip>
                    <span className="tabular-nums">
                      {off && (
                        <span className="mr-2 text-amber-300/80">not telling markets apart</span>
                      )}
                      <span className="font-semibold" style={{ color: heatColor(d.score) }}>
                        {d.score}
                      </span>
                      <span className="ml-1.5 text-white/30">{Math.round(d.share * 100)}%</span>
                    </span>
                  </div>
                  <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(3, d.score)}%`, background: heatColor(d.score) }}
                    />
                    {(d.key === 'price' || d.key === 'supply') && (
                      <span className="absolute left-1/2 top-0 h-full w-px bg-white/40" />
                    )}
                  </div>
                </div>
              );
            })}
            {!drivers.length && <p className="text-xs text-muted-foreground">No sub-scores yet.</p>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Listed" value={m.stats.totalActive?.toLocaleString() ?? '—'} />
            <Stat label="Median ask" value={money(m.stats.medianAskUsd)} />
            <Stat label="Asks, 1 day" value={pct(m.stats.askChangePct)} />
            <Stat
              label="Listings, 1 day"
              value={pct(m.stats.supplyChangePct)}
              tip="Fewer listings than yesterday runs hotter."
            />
            <Stat
              label="Sell-through"
              value={
                m.stats.sellThroughPct != null ? `${Math.round(m.stats.sellThroughPct)}%` : '—'
              }
              tip="Share of yesterday's sampled listings that are gone today."
            />
            <Stat label="7-day trend" value={<Trend m={m} bare />} />
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
            Moving inside {m.label}
          </h4>
          {m.hotInside.length ? (
            <div className="space-y-1.5">
              {m.hotInside.map(c => (
                <div
                  key={c.segment}
                  className="flex items-center gap-3 rounded-lg border border-white/8 bg-black/25 px-3 py-2"
                >
                  <span
                    className="w-8 text-right text-sm font-bold tabular-nums"
                    style={{ color: heatColor(c.heat) }}
                  >
                    {c.heat ?? '—'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm text-white">{c.label}</span>
                      <span className="shrink-0 rounded border border-white/10 px-1 text-[9px] uppercase text-white/45">
                        {SCOPE_LABEL[c.scope] ?? c.scope}
                      </span>
                      {c.flagged && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#B4FF39]/15 px-1 text-[9px] font-semibold uppercase text-[#B4FF39]">
                          <Flame className="h-2.5 w-2.5" /> Spiking
                        </span>
                      )}
                    </div>
                    {c.reasons.length > 0 && (
                      <p className="truncate text-[11px] text-white/45">{c.reasons.join(' · ')}</p>
                    )}
                  </div>
                  <Delta value={c.heatChange} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Nothing inside this market is moving much today.
            </p>
          )}
        </div>
      </div>

      <div className="mt-6">
        <MarketTrendChart segment={m.key} label={m.label} scale={scale} />
      </div>
    </div>
  );
};
