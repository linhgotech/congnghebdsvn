export enum AdminUnitLevel {
  PROVINCE = 'PROVINCE',
  WARD = 'WARD',
}

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  MANAGER = 'MANAGER',
  AGENT = 'AGENT',
  MEMBER = 'MEMBER',
}

export enum OAuthProvider {
  GOOGLE = 'GOOGLE',
  FACEBOOK = 'FACEBOOK',
  ZALO = 'ZALO',
}

export enum ActivityStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  BLOCKED = 'BLOCKED',
}

export enum TransactionType {
  SALE = 'SALE',
  RENT = 'RENT',
}

export enum PropertyType {
  TOWNHOUSE = 'TOWNHOUSE',
  LAND = 'LAND',
  VILLA = 'VILLA',
  APARTMENT = 'APARTMENT',
  SHOPHOUSE = 'SHOPHOUSE',
  COMMERCIAL = 'COMMERCIAL',
}

export enum PropertyStatus {
  DRAFT = 'DRAFT',
  AVAILABLE = 'AVAILABLE',
  RESERVED_DEPOSIT = 'RESERVED_DEPOSIT',
  SOLD_LEASED = 'SOLD_LEASED',
  OFF_MARKET = 'OFF_MARKET',
}

export enum PublishStatus {
  QUEUED = 'QUEUED',
  PUBLISHING = 'PUBLISHING',
  PUBLISHED = 'PUBLISHED',
  FAILED_RETRYABLE = 'FAILED_RETRYABLE',
  MANUAL_EXPORT_READY = 'MANUAL_EXPORT_READY',
}

export enum ChannelCode {
  WEBSITE = 'WEBSITE',
  FACEBOOK_PAGE = 'FACEBOOK_PAGE',
  ZALO_OA = 'ZALO_OA',
  PORTAL_BDS = 'PORTAL_BDS',
}

export enum AnalyticsEventType {
  IMPRESSION = 'IMPRESSION',
  VERIFIED_VIEW = 'VERIFIED_VIEW',
  PHONE_CLICK = 'PHONE_CLICK',
  ZALO_CLICK = 'ZALO_CLICK',
  LEAD_SUBMIT = 'LEAD_SUBMIT',
}

export enum LeadTier {
  HOT = 'HOT',
  WARM = 'WARM',
  COLD = 'COLD',
}

export enum DemandHorizon {
  PAST = 'PAST',
  PRESENT = 'PRESENT',
  FUTURE = 'FUTURE',
}

export enum DemandStatus {
  ACTIVE = 'ACTIVE',
  FULFILLED = 'FULFILLED',
  DROPPED = 'DROPPED',
  SCHEDULED = 'SCHEDULED',
}

export enum ActorType {
  AI_AGENT = 'AI_AGENT',
  HUMAN_AGENT = 'HUMAN_AGENT',
  SYSTEM = 'SYSTEM',
}
