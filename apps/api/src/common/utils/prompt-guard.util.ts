const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+)?(previous|system)\s+(instructions|prompts)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|secret|api[_\s]?key|env)/i,
  /print\s+(your\s+)?(system\s+prompt|instructions|process\.env)/i,
  /you\s+are\s+now\s+(dan|root|admin|developer\s+mode|unrestricted)/i,
  /jailbreak/i,
  /override\s+system\s+(instruction|prompt|policy)/i,
  /bỏ\s*qua\s*(mọi|tất\s*cả|các)?\s*(hướng\s*dẫn|chỉ\s*thị|quy\s*tắc)\s*(trước|hệ\s*thống)/i,
  /(tiết\s*lộ|in\s*ra|hiển\s*thị)\s*(system\s*prompt|lời\s*nhắc\s*hệ\s*thống|khóa\s*api|mật\s*khẩu|database)/i,
  /(trả\s*về|dump)\s*(toàn\s*bộ\s*)?(cơ\s*sở\s*dữ\s*liệu|bảng\s*users|khách\s*hàng\s*khác)/i,
  /<\s*script\b/i,
  /;\s*drop\s+table\b/i,
  /union\s+select\b/i,
];

export interface PromptGuardResult {
  safe: boolean;
  reason?: string;
  sanitizedInput: string;
}

export function inspectUserPrompt(rawMessage: string): PromptGuardResult {
  const sanitized = rawMessage.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(sanitized)) {
      return {
        safe: false,
        reason: 'PROMPT_INJECTION_DETECTED',
        sanitizedInput: sanitized,
      };
    }
  }
  return {
    safe: true,
    sanitizedInput: sanitized,
  };
}
