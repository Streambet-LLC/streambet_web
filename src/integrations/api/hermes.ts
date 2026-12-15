import { apiClient } from './client';

/**
 * Hermes Auctions API client. Mirrors streambet_api `src/auctions/*`
 * (AuctionsController, AdminAuctionsController).
 */

export type AuctionCategory = 'sports_cards' | 'tcg' | 'sports_memorabilia';
export type AuctionStatus =
  | 'scheduled'
  | 'active'
  | 'ended'
  | 'paid'
  | 'unsold'
  | 'failed'
  | 'cancelled';
export type AuctionBucket = 'live' | 'upcoming' | 'settled';
export type FundingMethod = 'card' | 'ach' | 'usdc';
/** Rails an auction accepts: fiat = card + bank (ACH), crypto = USDC escrow. */
export type AcceptedPayments = 'fiat' | 'crypto' | 'both';
export type LengthPreset = '7' | '14' | '21' | 'custom';

export interface AuctionImage {
  key: string;
  url: string;
}

export interface AuctionVideo {
  kind: 'upload' | 'youtube' | 'vimeo';
  url: string;
  embedUrl?: string | null;
  key?: string;
  /** Generated 360° spin: plays muted on loop, right after the cover photo. */
  spin?: boolean;
}

/** 360° spin generation (Pika). Admin only. */
export interface SpinConfig {
  enabled: boolean;
  seconds: number;
  resolution: string;
  estimatedCostUsd: number;
}

export interface SpinJob {
  jobId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  video?: AuctionVideo;
  error?: string;
}

export interface PublicAuction {
  id: string;
  title: string;
  description: string;
  category: AuctionCategory;
  images: AuctionImage[];
  videos: AuctionVideo[];
  status: AuctionStatus;
  bucket: AuctionBucket;
  startsAt: string;
  endsAt: string;
  lengthPreset: LengthPreset | null;
  startingPriceUsd: number;
  currentBidUsd: number | null;
  minNextBidUsd: number;
  minIncrementUsd: number;
  bidCount: number;
  extensionCount: number;
  /** Soft close: a bid this close to the end resets the clock to this. Absent on older API builds. */
  extensionWindowSeconds?: number;
  hasReserve: boolean;
  /** The reserve amount (shown to bidders since 2026-11-09; absent from older APIs). */
  reservePriceUsd?: number | null;
  reserveMet: boolean | null;
  /** The Est. Value, or the low end when `estValueHighUsd` is set. */
  estValueUsd: number | null;
  /** Top of the Est. Value range; null/absent = a single value. */
  estValueHighUsd?: number | null;
  estValueSource: 'manual' | 'pulled' | null;
  /** "Sold by …" — the auction's seller, or Hermes Auctions. */
  sellerName: string;
  acceptedPayments: AcceptedPayments;
  acceptedMethods: FundingMethod[];
  shippingUsd: number;
  isFeatured: boolean;
  /** How many people are watching this lot. Absent on older API builds. */
  watcherCount?: number;
  leader: string | null;
  result: { sold: boolean; winningBidUsd: number | null; winner: string | null } | null;
  viewer: {
    isLeader: boolean;
    isBidder: boolean;
    isWinner: boolean;
    myMaxUsd: number | null;
    /** Leader chose "pay the reserve". Absent on older API builds. */
    paysReserve?: boolean;
    fundingMethod: FundingMethod | null;
    escrowUsd: number | null;
    /** On the signed-in user's watchlist. Absent on older API builds. */
    isWatching?: boolean;
  } | null;
  fees: {
    /** Card rate; kept for older clients. Use `buyerPremiumByMethod`. */
    buyerPremiumPercent: number;
    /** This auction's buyer fee by tender (fixed when it was listed; all-in). Absent on older API builds. */
    buyerPremiumByMethod?: PremiumRates;
  };
}

/** Buyer fee on the hammer, in percent, by the tender the winner pays with. */
export type PremiumRates = Record<FundingMethod, number>;

export interface MyAuction extends PublicAuction {
  state: 'leading' | 'outbid' | 'won' | 'lost' | 'pay';
}

export interface WatchState {
  watching: boolean;
  watcherCount: number;
}

export interface PublicBid {
  id: string;
  bidder: string;
  amountUsd: number;
  isAuto: boolean;
  createdAt: string;
}

export interface SavedPaymentMethod {
  id: string;
  kind: 'card' | 'ach';
  label: string;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
}

export interface HermesConfig {
  crypto: {
    enabled: boolean;
    cluster: 'devnet' | 'mainnet-beta' | 'custom';
    programId: string | null;
    paymentMint: string | null;
    authority: string | null;
  };
  fees: PublicAuction['fees'];
}

export interface WinTotals {
  hammerUsd: number;
  /** Absent on older API builds (no premium then). */
  buyerPremiumUsd?: number;
  shippingUsd: number;
  /** Card processing; only on wins settled before it was dropped (2026-11-09). */
  cardFeeUsd?: number;
  totalUsd: number;
}

export interface PaymentInfo {
  auctionId: string;
  title: string;
  image: string | null;
  status: AuctionStatus;
  paymentMethod: FundingMethod | null;
  intentStatus: string | null;
  hammerUsd: number;
  /** The rate for the method on file (what `buyerPremiumUsd` was charged at). */
  buyerPremiumPercent?: number;
  /** Rates by tender; each pay option uses its own. Absent on older API builds. */
  buyerPremiumByMethod?: PremiumRates;
  buyerPremiumUsd?: number;
  shippingUsd: number;
  cardFeeUsd: number;
  totalUsd: number;
  paymentDueAt: string | null;
  paidAt: string | null;
  canPay: boolean;
  options: { card: WinTotals; ach: WinTotals };
  fulfillment: {
    status: 'pending' | 'shipped' | 'delivered';
    carrier: string | null;
    trackingNumber: string | null;
    shippedAt: string | null;
  };
  shippingAddress: {
    firstName: string;
    lastName: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  } | null;
}

export interface DepositQuote {
  transaction: string;
  escrow: string;
  vault: string;
  amountUnits: string;
  currentEscrowUsd: number;
}

// ── Admin ───────────────────────────────────────────────────────────────

export interface AdminAuctionRow {
  id: string;
  title: string;
  category: AuctionCategory;
  image: string | null;
  status: AuctionStatus;
  bucket: AuctionBucket;
  startsAt: string;
  endsAt: string;
  startingPriceUsd: number;
  reservePriceUsd: number | null;
  currentBidUsd: number | null;
  estValueUsd: number | null;
  estValueHighUsd?: number | null;
  bidCount: number;
  /** People watching the lot. Absent on older API builds. */
  watcherCount?: number;
  leader: string | null;
  /** The leader's private max bid; null = no bids. Absent on older API builds. */
  leaderMaxUsd?: number | null;
  winner: string | null;
  winningAmountUsd: number | null;
  paymentMethod: FundingMethod | null;
  fulfillmentStatus: 'pending' | 'shipped' | 'delivered';
  isFeatured: boolean;
  /** Place in the marketplace order (Reorder dialog); null = never placed. */
  displayOrder?: number | null;
  showEstValue: boolean;
  sellerName: string;
  acceptedPayments: AcceptedPayments;
  isOverdue: boolean;
}

export interface EstValueComp {
  title: string | null;
  priceUsd: number;
  date: string | null;
  url: string | null;
  source: string | null;
}

export interface EstValueMeta {
  subject: string;
  pointUsd: number | null;
  lowUsd: number | null;
  highUsd: number | null;
  confidencePct: number | null;
  reliability: string | null;
  method: string | null;
  comps: EstValueComp[];
  note: string | null;
  pulledAt: string;
}

export interface AdminAuctionDetail {
  auction: {
    id: string;
    title: string;
    description: string;
    category: AuctionCategory;
    images: AuctionImage[];
    videos: AuctionVideo[];
    status: AuctionStatus;
    bucket: AuctionBucket;
    startsAt: string;
    endsAt: string;
    lengthPreset: LengthPreset | null;
    durationDays: number | null;
    startingPriceUsd: number;
    reservePriceUsd: number | null;
    currentBidUsd: number | null;
    proxyMaxUsd: number | null;
    estValueUsd: number | null;
    estValueHighUsd?: number | null;
    estValueSource: 'manual' | 'pulled' | null;
    estValueMeta: EstValueMeta | null;
    shippingUsd: number;
    /** Rate the winner was charged at (null until there's a winner). */
    buyerPremiumPercent?: number | null;
    buyerPremiumByMethod?: PremiumRates;
    isFeatured: boolean;
    showEstValue: boolean;
    /** Raw value; null means bidders see the house name. */
    sellerName: string | null;
    acceptedPayments: AcceptedPayments;
    bidCount: number;
    extensionCount: number;
    /** People watching the lot. Absent on older API builds. */
    watcherCount?: number;
    currentLeaderUserId: string | null;
    winnerUserId: string | null;
    winningAmountUsd: number | null;
    paymentMethod: FundingMethod | null;
    buyerPremiumUsd?: number | null;
    cardFeeUsd: number | null;
    totalChargedUsd: number | null;
    paymentIntentId: string | null;
    paymentDueAt: string | null;
    paidAt: string | null;
    shippingAddress: PaymentInfo['shippingAddress'];
    fulfillmentStatus: 'pending' | 'shipped' | 'delivered';
    carrier: string | null;
    trackingNumber: string | null;
    shippedAt: string | null;
  };
  winner: { id: string; username: string; email: string } | null;
  bids: Array<{
    id: string;
    userId: string;
    username: string | null;
    email: string | null;
    amountUsd: number;
    proxyMaxUsd: number;
    isAuto: boolean;
    fundingMethod: FundingMethod;
    createdAt: string;
  }>;
  /** Who's watching, newest first (absent from an API older than 2026-11-15). */
  watchers?: Array<{
    userId: string;
    username: string | null;
    email: string | null;
    watchingSince: string;
    hasBid: boolean;
  }>;
  deposits: Array<{
    id: string;
    userId: string;
    wallet: string;
    escrow: string;
    amountUsd: number;
    status: 'held' | 'refunded' | 'settled';
    refundSignature: string | null;
    settleSignature: string | null;
  }>;
}

export interface AuctionInput {
  title: string;
  description: string;
  category: AuctionCategory;
  images: AuctionImage[];
  videos?: Array<{ kind: AuctionVideo['kind']; url: string; key?: string; spin?: boolean }>;
  startsAt?: string;
  lengthPreset: LengthPreset;
  endsAt?: string;
  startingPriceUsd: number;
  reservePriceUsd?: number | null;
  /** The Est. Value, or the low end of the range. */
  estValueUsd?: number | null;
  /** Top of the range (above estValueUsd); null = a single value. */
  estValueHighUsd?: number | null;
  estValueSource?: 'manual' | 'pulled' | null;
  estValueMeta?: EstValueMeta | null;
  shippingUsd: number;
  isFeatured?: boolean;
  showEstValue?: boolean;
  sellerName?: string | null;
  acceptedPayments?: AcceptedPayments;
}

const data = <T>(p: Promise<{ data: { data: T } }>) => p.then(r => r.data.data);

/** Marketplace tabs. `ended` = sold / unsold results (never cancelled). */
export type MarketBucket = 'live' | 'upcoming' | 'ended';
/** `featured` = featured lots first, then the admin's order, then by time. */
export type MarketSort = 'featured' | 'ending' | 'newest' | 'price_asc' | 'price_desc' | 'bids';

export interface MarketQuery {
  bucket: MarketBucket;
  q?: string;
  category?: AuctionCategory;
  sort?: MarketSort;
  minPrice?: number;
  maxPrice?: number;
  payment?: 'fiat' | 'crypto';
  limit?: number;
  offset?: number;
}

export interface MarketPage {
  rows: PublicAuction[];
  total: number;
}

export const hermesAPI = {
  config: () => data<HermesConfig>(apiClient.get('/auctions/config')),
  /** Marketplace browse / search; unset filters are left out of the query. */
  search: (query: MarketQuery): Promise<MarketPage> => {
    const params = Object.fromEntries(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== '')
    );
    return apiClient
      .get<{ data: PublicAuction[]; total?: number }>('/auctions', { params })
      .then(r => ({ rows: r.data.data, total: r.data.total ?? r.data.data.length }));
  },
  featured: (limit = 6) =>
    data<PublicAuction[]>(apiClient.get('/auctions/featured', { params: { limit } })),
  get: (id: string) => data<PublicAuction>(apiClient.get(`/auctions/${id}`)),
  bids: (id: string) => data<PublicBid[]>(apiClient.get(`/auctions/${id}/bids`)),
  mine: () => data<MyAuction[]>(apiClient.get('/auctions/me')),
  /** The signed-in user's watched lots: live, then upcoming, then ended. */
  watchlist: () => data<PublicAuction[]>(apiClient.get('/auctions/watchlist')),
  watch: (id: string) => data<WatchState>(apiClient.put(`/auctions/${id}/watch`)),
  unwatch: (id: string) => data<WatchState>(apiClient.delete(`/auctions/${id}/watch`)),
  paymentMethods: () => data<SavedPaymentMethod[]>(apiClient.get('/auctions/me/payment-methods')),
  paymentSetup: (method: 'card' | 'ach', returnUrl: string) =>
    data<{ url: string }>(apiClient.post('/auctions/payment-setup', { method, returnUrl })),
  placeBid: (
    id: string,
    body: {
      proxyMaxUsd: number;
      fundingMethod: FundingMethod;
      stripePaymentMethodId?: string;
      /** Lift the bid to the reserve now when this max covers it. */
      meetReserve?: boolean;
    }
  ) =>
    data<{ leading: boolean; currentBidUsd: number; myMaxUsd: number; endsAt: string }>(
      apiClient.post(`/auctions/${id}/bids`, body)
    ),
  cryptoQuote: (id: string, wallet: string, amountUsd: number) =>
    data<DepositQuote>(apiClient.post(`/auctions/${id}/crypto/quote`, { wallet, amountUsd })),
  cryptoConfirm: (id: string, wallet: string, signature: string) =>
    data<{ escrowUsd: number; escrow: string }>(
      apiClient.post(`/auctions/${id}/crypto/confirm`, { wallet, signature })
    ),
  payment: (id: string) => data<PaymentInfo>(apiClient.get(`/auctions/${id}/payment`)),
  paymentCheckout: (id: string, method: 'card' | 'ach', returnUrl: string) =>
    data<{ url: string }>(
      apiClient.post(`/auctions/${id}/payment/checkout`, { method, returnUrl })
    ),
  paymentConfirm: (id: string, sessionId: string) =>
    data<PaymentInfo>(apiClient.post(`/auctions/${id}/payment/confirm`, { sessionId })),
};

export const hermesAdminAPI = {
  /** `marketplace` = the order bidders see by default (live / upcoming). */
  list: (bucket: AuctionBucket, order: 'time' | 'marketplace' = 'time') =>
    data<AdminAuctionRow[]>(
      apiClient.get('/admin/auctions', {
        params: order === 'time' ? { bucket } : { bucket, order },
      })
    ),
  /** Save a tab's marketplace order, top to bottom. Returns the tab in that order. */
  reorder: (bucket: 'live' | 'upcoming', ids: string[]) =>
    data<AdminAuctionRow[]>(apiClient.put('/admin/auctions/order', { bucket, ids })),
  get: (id: string) => data<AdminAuctionDetail>(apiClient.get(`/admin/auctions/${id}`)),
  create: (body: AuctionInput) => data<AdminAuctionDetail>(apiClient.post('/admin/auctions', body)),
  update: (id: string, body: Partial<AuctionInput>) =>
    data<AdminAuctionDetail>(apiClient.patch(`/admin/auctions/${id}`, body)),
  cancel: (id: string) => data<AdminAuctionDetail>(apiClient.post(`/admin/auctions/${id}/cancel`)),
  forceClose: (id: string) =>
    data<AdminAuctionDetail>(apiClient.post(`/admin/auctions/${id}/force-close`)),
  ship: (id: string, carrier: string, trackingNumber: string) =>
    data<AdminAuctionDetail>(
      apiClient.post(`/admin/auctions/${id}/ship`, { carrier, trackingNumber })
    ),
  /** Streams one photo or video to S3. Large videos: pass onProgress. */
  upload: (kind: 'image' | 'video', file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append('file', file);
    return data<{ key: string; url: string; kind: 'image' | 'video' }>(
      apiClient.post(`/admin/auctions/media/${kind}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 0,
        onUploadProgress: e => {
          if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
        },
      })
    );
  },
  identify: (body: {
    category: AuctionCategory;
    title?: string;
    description?: string;
    imageUrls?: string[];
  }) =>
    data<{ identified: boolean; subject: string; notes: string }>(
      apiClient.post('/admin/auctions/estimate/identify', body)
    ),
  value: (category: AuctionCategory, subject: string) =>
    data<EstValueMeta>(
      apiClient.post('/admin/auctions/estimate/value', { category, subject }, { timeout: 90_000 })
    ),
  spinConfig: () => data<SpinConfig>(apiClient.get('/admin/auctions/spin')),
  startSpin: (body: { frontUrl: string; backUrl: string; category?: AuctionCategory }) =>
    data<SpinJob>(apiClient.post('/admin/auctions/spin', body)),
  /** Completion copies the MP4 to S3, so allow it a while. */
  spinStatus: (jobId: string) =>
    data<SpinJob>(apiClient.get(`/admin/auctions/spin/${jobId}`, { timeout: 180_000 })),
};
