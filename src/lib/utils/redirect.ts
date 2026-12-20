/**
 * Prevents open-redirect vulnerabilities from untrusted ?next= query params.
 * Allows only single-leading-slash relative paths.
 */
export function getSafeRedirectUrl(rawNext: string | null): string {
  if (!rawNext) return "/";
  if (rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")) {
    return rawNext;
  }
  return "/";
}
