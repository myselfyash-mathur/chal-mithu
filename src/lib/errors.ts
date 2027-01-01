import type { ErrorCode } from "@/lib/contracts/plan-response";

const PUBLIC: Record<ErrorCode, { status: number; message: string }> = {
  invalid_request: { status: 400, message: "Something in that request isn't valid. Check your choices and try again." },
  forbidden: { status: 403, message: "This request isn't allowed." },
  not_found: { status: 404, message: "That plan has expired or doesn't exist. Make a new one to save it." },
  too_large: { status: 413, message: "That request is too large." },
  rate_limited: { status: 429, message: "That's a lot of plans in a minute. Wait a moment, then try again." },
  partner_unavailable: { status: 503, message: "A service we rely on isn't responding. Try again shortly." },
  server_error: { status: 500, message: "Something went wrong on our side. Try again." },
};
/** Carries a code for the user and a detail for the log. The two never mix. */
export class AppError extends Error {
  constructor(readonly code: ErrorCode, readonly detail = "", readonly retryAfter?: number) {
    super(detail || code);
    this.name = "AppError";
  }
}
export const publicError = (code: ErrorCode) => PUBLIC[code];
