export function hasCoverLetterAccess(user: {
  role?: string | null;
  planId?: string | null;
  maxCvs?: number | null;
}): boolean {
  if (user.role === "admin") return true;
  if (!user.maxCvs || user.maxCvs <= 0) return false;
  return user.planId === "pro" || user.planId === "executive";
}
