// Single-user app: Supabase auth proves *someone* is logged in, this proves it's the owner.
// Fails closed if HEALTH_USER_ID is unset.
export function isOwner(userId: string | null | undefined): boolean {
  const owner = process.env.HEALTH_USER_ID;
  return !!owner && userId === owner;
}

// Vercel cron sends `Authorization: Bearer <CRON_SECRET>`; manual/Shortcut calls use x-cron-secret.
export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (
    request.headers.get("authorization") === `Bearer ${secret}` ||
    request.headers.get("x-cron-secret") === secret
  );
}
