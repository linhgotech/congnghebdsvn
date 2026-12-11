import { z } from 'zod';
import {
  ActivityStatus,
  AnalyticsEventType,
  ChannelCode,
  DemandHorizon,
  DemandStatus,
  PropertyStatus,
  PropertyType,
  TransactionType,
} from './enums';
import { GMAIL_REGEX, VN_PHONE_REGEX } from './constants';

export const LoginSchema = z.object({
  email: z.string().trim().email('Email không đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  captchaToken: z.string().optional(),
  captchaAnswer: z.string().optional(),
});

export const RegisterGmailSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(100),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .regex(GMAIL_REGEX, 'Vui lòng sử dụng địa chỉ Gmail hợp lệ (@gmail.com)'),
    phone: z
      .string()
      .trim()
      .regex(VN_PHONE_REGEX, 'Số điện thoại Việt Nam phải gồm 10 chữ số bắt đầu bằng 0')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Mật khẩu tối thiểu 8 ký tự')
      .regex(/[A-Za-z]/, 'Mật khẩu phải có ít nhất 1 chữ cái')
      .regex(/\d/, 'Mật khẩu phải có ít nhất 1 chữ số'),
    confirmPassword: z.string().min(8, 'Vui lòng xác nhận mật khẩu'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

export const ForgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .regex(GMAIL_REGEX, 'Vui lòng nhập đúng địa chỉ Gmail (@gmail.com) để nhận mã OTP'),
  captchaToken: z.string().optional(),
  captchaAnswer: z.string().optional(),
});

export const ResetPasswordOtpSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
    otp: z.string().trim().regex(/^\d{6}$/, 'Mã OTP gồm đúng 6 chữ số'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới tối thiểu 8 ký tự')
      .regex(/[A-Za-z]/, 'Mật khẩu phải có ít nhất 1 chữ cái')
      .regex(/\d/, 'Mật khẩu phải có ít nhất 1 chữ số'),
    confirmPassword: z.string().min(8, 'Vui lòng xác nhận mật khẩu mới'),
    captchaToken: z.string().optional(),
    captchaAnswer: z.string().optional(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token không hợp lệ').optional(),
});

export const DateRangePaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  search: z.string().max(150).optional(),
});

export const CreatePropertySchema = z.object({
  code: z
    .string()
    .min(3, 'Mã BĐS tối thiểu 3 ký tự')
    .max(32, 'Mã BĐS tối đa 32 ký tự')
    .regex(/^[A-Za-z0-9_-]+$/, 'Mã BĐS chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới'),
  title: z.string().min(10, 'Tiêu đề cần tối thiểu 10 ký tự').max(200, 'Tiêu đề tối đa 200 ký tự'),
  description: z.string().min(20, 'Mô tả cần tối thiểu 20 ký tự'),
  transactionType: z.nativeEnum(TransactionType),
  propertyType: z.nativeEnum(PropertyType),
  priceVnd: z.coerce.number().int().positive('Giá BĐS phải lớn hơn 0'),
  areaM2: z.coerce.number().positive('Diện tích phải lớn hơn 0'),
  bedrooms: z.coerce.number().int().min(0).max(50).optional().nullable(),
  bathrooms: z.coerce.number().int().min(0).max(50).optional().nullable(),
  floors: z.coerce.number().int().min(0).max(100).optional().nullable(),
  direction: z.string().max(40).optional().nullable(),
  roadWidthM: z.coerce.number().min(0).max(100).optional().nullable(),
  addressDetail: z.string().max(255).optional().nullable(),
  legalStatus: z.string().max(120).optional().nullable(),
  status: z.nativeEnum(PropertyStatus).default(PropertyStatus.DRAFT),
  provinceCode: z.string().min(1, 'Vui lòng chọn Tỉnh/Thành phố'),
  wardCode: z.string().min(1, 'Vui lòng chọn Phường/Xã'),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  images: z.array(z.string().url('URL hình ảnh không hợp lệ')).default([]),
  assignedAgentId: z.string().uuid().optional().nullable(),
});

export const UpdatePropertySchema = CreatePropertySchema.partial().omit({ code: true });

export const UpdatePropertyStatusSchema = z.object({
  status: z.nativeEnum(PropertyStatus),
  reason: z.string().max(300).optional(),
});

export const PropertyFilterSchema = z.object({
  provinceCode: z.string().optional(),
  provinceSlug: z.string().optional(),
  wardCode: z.string().optional(),
  wardSlug: z.string().optional(),
  transactionType: z.nativeEnum(TransactionType).optional(),
  propertyType: z.nativeEnum(PropertyType).optional(),
  status: z.nativeEnum(PropertyStatus).optional(),
  includeAllStatuses: z.coerce.boolean().optional().default(false),
  priceMin: z.coerce.number().nonnegative().optional(),
  priceMax: z.coerce.number().positive().optional(),
  areaMin: z.coerce.number().nonnegative().optional(),
  areaMax: z.coerce.number().positive().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  search: z.string().max(120).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'area_desc']).optional().default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const BatchPublishSchema = z.object({
  propertyIds: z
    .array(z.string().min(1))
    .min(1, 'Vui lòng chọn ít nhất 1 bất động sản')
    .max(50, 'Mỗi lô đăng tối đa 50 bất động sản'),
  channelCodes: z
    .array(z.nativeEnum(ChannelCode))
    .min(1, 'Vui lòng chọn ít nhất 1 kênh phân phối'),
  customContentMap: z.record(z.string(), z.string()).optional(),
  campaignName: z.string().max(80).optional(),
});

export const GenerateAiContentSchema = z.object({
  propertyId: z.string().min(1, 'Thiếu mã bất động sản'),
});

export const TrackEventSchema = z.object({
  propertyId: z.string().min(1, 'Thiếu propertyId'),
  channelPostId: z.string().optional().nullable(),
  trackingShortCode: z.string().optional().nullable(),
  eventType: z.nativeEnum(AnalyticsEventType),
  visitorId: z.string().min(4).max(128).optional(),
  utmSource: z.string().max(80).optional().nullable(),
  dwellTimeMs: z.coerce.number().int().min(0).max(3_600_000).optional().default(0),
});

export const RevealPhoneSchema = z.object({
  channelPostId: z.string().optional().nullable(),
  trackingShortCode: z.string().optional().nullable(),
  utmSource: z.string().max(80).optional().nullable(),
});

export const CaptureLeadSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(VN_PHONE_REGEX, 'Số điện thoại Việt Nam phải gồm 10 chữ số bắt đầu bằng 0'),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên tối thiểu 2 ký tự').max(100),
  email: z.string().email('Email không hợp lệ').optional().nullable().or(z.literal('')),
  zaloId: z.string().max(64).optional().nullable(),
  sourceChannel: z.string().max(64).optional().default('WEBSITE'),
  propertyId: z.string().optional().nullable(),
  channelPostId: z.string().optional().nullable(),
  trackingShortCode: z.string().optional().nullable(),
  horizon: z.nativeEnum(DemandHorizon).default(DemandHorizon.PRESENT),
  provinceCode: z.string().default('92'),
  wardCodes: z.array(z.string()).default([]),
  propertyTypes: z.array(z.string()).default([]),
  budgetMin: z.coerce.number().nonnegative().optional().nullable(),
  budgetMax: z.coerce.number().nonnegative().optional().nullable(),
  targetDate: z.string().datetime().optional().nullable(),
  futureMonthsAhead: z.coerce.number().int().min(1).max(36).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  requestedViewingOrLegal: z.boolean().optional().default(false),
  deepEngagement: z.boolean().optional().default(false),
});

export const CreateCustomerDemandSchema = z.object({
  horizon: z.nativeEnum(DemandHorizon),
  status: z.nativeEnum(DemandStatus).optional(),
  provinceCode: z.string().default('92'),
  wardCodes: z.array(z.string()).default([]),
  propertyTypes: z.array(z.string()).default([]),
  budgetMin: z.coerce.number().nonnegative().optional().nullable(),
  budgetMax: z.coerce.number().nonnegative().optional().nullable(),
  targetDate: z.string().datetime().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

export const UpdateCustomerDemandSchema = CreateCustomerDemandSchema.partial();

export const AiChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Vui lòng nhập nội dung câu hỏi').max(1500),
  propertyId: z.string().optional().nullable(),
  sessionId: z.string().max(120).optional(),
  customerPhone: z.string().optional().nullable(),
  customerName: z.string().optional().nullable(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1500),
      }),
    )
    .max(12)
    .optional()
    .default([]),
});

export const PostTraceScanSchema = z.object({
  sourceUrl: z
    .string()
    .trim()
    .url('Vui lòng nhập đúng định dạng đường dẫn (URL bắt đầu bằng http:// hoặc https://)'),
  fallbackTitle: z.string().trim().max(240).optional(),
  fallbackDescription: z.string().trim().max(4000).optional(),
  fallbackPriceVnd: z.coerce.number().positive().optional().nullable(),
  fallbackImages: z.array(z.string().url()).max(10).optional().default([]),
  minSimilarity: z.coerce.number().int().min(10).max(100).optional().default(25),
});

export const ActivityLogFilterSchema = z.object({
  userId: z.string().optional(),
  module: z.string().optional(),
  action: z.string().optional(),
  status: z.nativeEnum(ActivityStatus).optional(),
  search: z.string().max(150).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type LoginInput = z.infer<typeof LoginSchema>;
export type RegisterGmailInput = z.infer<typeof RegisterGmailSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordOtpInput = z.infer<typeof ResetPasswordOtpSchema>;
export type CreatePropertyInput = z.infer<typeof CreatePropertySchema>;
export type UpdatePropertyInput = z.infer<typeof UpdatePropertySchema>;
export type UpdatePropertyStatusInput = z.infer<typeof UpdatePropertyStatusSchema>;
export type PropertyFilterInput = z.infer<typeof PropertyFilterSchema>;
export type BatchPublishInput = z.infer<typeof BatchPublishSchema>;
export type TrackEventInput = z.infer<typeof TrackEventSchema>;
export type RevealPhoneInput = z.infer<typeof RevealPhoneSchema>;
export type CaptureLeadInput = z.infer<typeof CaptureLeadSchema>;
export type CreateCustomerDemandInput = z.infer<typeof CreateCustomerDemandSchema>;
export type UpdateCustomerDemandInput = z.infer<typeof UpdateCustomerDemandSchema>;
export type AiChatRequestInput = z.infer<typeof AiChatRequestSchema>;
export type PostTraceScanInput = z.infer<typeof PostTraceScanSchema>;
export type ActivityLogFilterInput = z.infer<typeof ActivityLogFilterSchema>;
