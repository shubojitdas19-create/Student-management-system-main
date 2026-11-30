
import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Returns the authenticated user after checking the persisted session.
 * Refreshes an expired or nearly expired access token before making
 * authenticated database requests.
 */
export async function getValidSupabaseUser(
  supabase: SupabaseClient
): Promise<User | null> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  if (!session) {
    return null;
  }

  let currentSession = session;
  const expiresAt = (currentSession.expires_at ?? 0) * 1000;

  // Refresh 60 seconds before expiry to avoid requests using a stale JWT.
  if (!expiresAt || expiresAt <= Date.now() + 60_000) {
    const {
      data: { session: refreshedSession },
      error: refreshError,
    } = await supabase.auth.refreshSession();

    if (refreshError) {
      throw refreshError;
    }

    if (!refreshedSession) {
      return null;
    }

    currentSession = refreshedSession;
  }

  let {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  // A token can be rejected by the server even when its local expiry
  // timestamp appears valid. Attempt one refresh and retry.
  if (
    userError &&
    /expired|invalid jwt|invalid token/i.test(userError.message)
  ) {
    const {
      data: { session: refreshedSession },
      error: refreshError,
    } = await supabase.auth.refreshSession();

    if (refreshError) {
      throw refreshError;
    }

    if (!refreshedSession) {
      return null;
    }

    const retry = await supabase.auth.getUser();
    user = retry.data.user;
    userError = retry.error;
  }

  if (userError) {
    throw userError;
  }

  return user ?? null;
}
