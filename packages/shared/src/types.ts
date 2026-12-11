import {
  ActivityStatus,
  ActorType,
  AdminUnitLevel,
  ChannelCode,
  DemandHorizon,
  DemandStatus,
  LeadTier,
  OAuthProvider,
  PropertyStatus,
  PropertyType,
  PublishStatus,
  TransactionType,
  UserRole,
} from './enums';

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  meta?: Record<string, unknown>;
  error: ApiErrorDetail | null;
}

export interface AdminUnitDto {
  code: string;
  parentCode: string | null;
  name: string;
  slug: string;
  level: AdminUnitLevel;
  isActive: boolean;
  wardCount?: number;
}

export interface UserProfileDto {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  authProvider?: string;
  role: UserRole;
  provinceScope: string[];
}

export interface PaginationMetaDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CaptchaChallengeDto {
  captchaToken: string;
  svgDataUri: string;
  expiresInSeconds: number;
}

export interface PostTraceMatchDto {
  id: string;
  traceRunId: string;
  propertyId: string | null;
  channelPostId: string | null;
  channelCode: string;
  postUrl: string;
  title: string;
  priceVnd: number | null;
  priceDiffPct: number | null;
  thumbnailUrl: string | null;
  authorName: string | null;
  postedAt: string | null;
  contentScore: number;
  imageScore: number;
  priceScore: number;
  overallScore: number;
  matchReasons: string[];
  createdAt: string;
}

export interface PostTraceRunDto {
  id: string;
  sourceUrl: string;
  sourceTitle: string | null;
  sourceDescription: string | null;
  sourcePriceVnd: number | null;
  sourceImages: string[];
  sourceChannel: string | null;
  sourceAuthor: string | null;
  sourcePostedAt: string | null;
  totalScanned: number;
  matchesCount: number;
  createdById: string | null;
  createdByName?: string | null;
  createdAt: string;
  matches?: PostTraceMatchDto[];
}

export interface MemberActivityLogDto {
  id: string;
  userId: string | null;
  userEmail: string | null;
  userFullName: string | null;
  userRole: string | null;
  action: string;
  module: string;
  targetId: string | null;
  targetLabel: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  status: ActivityStatus;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface OAuthProviderStatusDto {
  provider: OAuthProvider;
  label: string;
  configured: boolean;
  authUrl: string;
}

export interface PropertyAuditLogDto {
  id: string;
  propertyId: string;
  changedById: string | null;
  changedByName?: string | null;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
}

export interface PropertyDto {
  id: string;
  code: string;
  title: string;
  slug: string;
  description: string;
  transactionType: TransactionType;
  propertyType: PropertyType;
  priceVnd: number;
  areaM2: number;
  bedrooms: number | null;
  bathrooms: number | null;
  floors: number | null;
  direction: string | null;
  roadWidthM: number | null;
  addressDetail: string | null;
  legalStatus: string | null;
  status: PropertyStatus;
  provinceCode: string;
  provinceName?: string;
  provinceSlug?: string;
  wardCode: string;
  wardName?: string;
  wardSlug?: string;
  latitude: number | null;
  longitude: number | null;
  images: string[];
  assignedAgentId: string | null;
  assignedAgentName?: string | null;
  createdAt: string;
  updatedAt: string;
  metrics?: {
    rawViews: number;
    verifiedViews: number;
    phoneClicks: number;
    leadCount: number;
  };
  auditLogs?: PropertyAuditLogDto[];
}

export interface PropertyDetailResponseDto {
  property: PropertyDto;
  similarProperties: PropertyDto[];
  seo: {
    canonicalUrl: string;
    schemaAvailability: 'https://schema.org/InStock' | 'https://schema.org/SoldOut';
    title: string;
    description: string;
  };
}

export interface ExportPackageDto {
  channelCode: ChannelCode;
  headline: string;
  body: string;
  hashtags: string[];
  trackingUrl: string;
  images: string[];
  generatedAt: string;
}

export interface ChannelPostDto {
  id: string;
  propertyId: string;
  propertyCode?: string;
  propertyTitle?: string;
  propertySlug?: string;
  channelCode: ChannelCode;
  externalPostId: string | null;
  externalUrl: string | null;
  trackingShortCode: string;
  utmParams: Record<string, string> | null;
  publishStatus: PublishStatus;
  customContent: string | null;
  exportPackage: ExportPackageDto | null;
  rawViews: number;
  verifiedViews: number;
  phoneClicks: number;
  leadCount: number;
  publishedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiContentVariantsDto {
  propertyId: string;
  websiteSeo: string;
  facebookPost: string;
  zaloOa: string;
  portalBds: string;
}

export interface CustomerDemandDto {
  id: string;
  customerId: string;
  horizon: DemandHorizon;
  status: DemandStatus;
  provinceCode: string;
  wardCodes: string[];
  propertyTypes: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  targetDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivityDto {
  id: string;
  customerId: string;
  propertyId: string | null;
  channelPostId: string | null;
  actorType: ActorType;
  activityType: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface Customer360Dto {
  id: string;
  phone: string;
  fullName: string;
  email: string | null;
  zaloId: string | null;
  leadScore: number;
  leadTier: LeadTier;
  sourceChannel: string | null;
  assignedAgentId: string | null;
  assignedAgentName?: string | null;
  createdAt: string;
  updatedAt: string;
  demands: {
    PAST: CustomerDemandDto[];
    PRESENT: CustomerDemandDto[];
    FUTURE: CustomerDemandDto[];
  };
  activities: LeadActivityDto[];
  matchedProperties?: PropertyDto[];
}

export interface FutureReminderDto {
  demand: CustomerDemandDto;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    leadScore: number;
    leadTier: LeadTier;
  };
  daysUntilTarget: number;
  matchedProperties: PropertyDto[];
}

export interface DashboardMetricsDto {
  provinceScope: string;
  generatedAt: string;
  kpis: {
    totalProperties: number;
    availableProperties: number;
    soldLeasedProperties: number;
    totalRawViews: number;
    totalVerifiedViews: number;
    botFilterRatioPct: number;
    totalLeads: number;
    hotLeads: number;
    warmLeads: number;
    coldLeads: number;
    conversionRatePct: number;
    activeChannelPosts: number;
  };
  channelPerformance: Array<{
    channelCode: ChannelCode;
    channelName: string;
    postsCount: number;
    rawViews: number;
    verifiedViews: number;
    phoneClicks: number;
    leadCount: number;
    ctrPct: number;
  }>;
  leadFunnel: Array<{
    stage: string;
    label: string;
    count: number;
    conversionPct: number;
  }>;
  wardHeatmap: Array<{
    wardCode: string;
    wardName: string;
    supplyCount: number;
    demandCount: number;
    avgPricePerM2Vnd: number;
  }>;
  topPosts: ChannelPostDto[];
  recentActivities: Array<LeadActivityDto & { customerName?: string; leadTier?: LeadTier }>;
}

export interface AiChatResponseDto {
  reply: string;
  blocked: boolean;
  propertyContext?: {
    id: string;
    code: string;
    title: string;
    status: PropertyStatus;
    priceVnd: number;
  } | null;
  suggestedProperties: PropertyDto[];
  extractedLead?: {
    captured: boolean;
    customerId?: string;
    leadScore?: number;
    leadTier?: LeadTier;
    horizon?: DemandHorizon;
  };
}
