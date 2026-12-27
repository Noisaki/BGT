import {
  COOKIE_SESSION,
  DISCORD_API,
  buildCookie,
  clearCookie,
  decryptJsonCookie,
  encryptJsonCookie,
  fetchDiscordUserAndRoles,
  getAllowedOriginAndRedirect,
  getDiscordClientId,
  isSameOriginRequest,
  jsonResponse,
  mintFirebaseCustomToken,
  parseCookies,
  parseServiceAccount,
  type DiscordAuthEnv,
  type PagesFunctionContext,
  type SessionCookiePayload,
} from './_shared';

async function refreshDiscordAccessToken(
  refreshToken: string,
  env: DiscordAuthEnv
): Promise<{ accessToken: string; refreshToken: string; expiresAt: number } | null> {
  if (!env.DISCORD_CLIENT_SECRET) return null;
  try {
    const body = new URLSearchParams({
      client_id: getDiscordClientId(env),
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    const res = await fetch(`${DISCORD_API}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresAt: Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000,
    };
  } catch {
    return null;
  }
}

export async function onRequestPost(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { isSecure } = getAllowedOriginAndRedirect(request, env);

  if (!isSameOriginRequest(request, env)) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }
  if (!env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) {
    return jsonResponse({ error: 'server_not_configured' }, 500);
  }

  const cookies = parseCookies(request.headers.get('Cookie'));
  const session = await decryptJsonCookie<SessionCookiePayload>(
    cookies[COOKIE_SESSION],
    env.DISCORD_CLIENT_SECRET,
    'session'
  );
  if (!session || !session.accessToken) {
    return jsonResponse({ error: 'not_authenticated' }, 401);
  }

  let activeAccessToken = session.accessToken;
  let activeRefreshToken = session.refreshToken;
  let activeExpiresAt = session.expiresAt;
  let rotated = false;

  if (Date.now() > activeExpiresAt - 60_000 && activeRefreshToken) {
    const refreshed = await refreshDiscordAccessToken(activeRefreshToken, env);
    if (!refreshed) {
      const headers = new Headers();
      headers.append('Set-Cookie', clearCookie(COOKIE_SESSION, isSecure));
      return jsonResponse({ error: 'session_expired' }, 401, headers);
    }
    activeAccessToken = refreshed.accessToken;
    activeRefreshToken = refreshed.refreshToken;
    activeExpiresAt = refreshed.expiresAt;
    rotated = true;
  }

  let result = await fetchDiscordUserAndRoles(activeAccessToken);
  if (result.status === 401 && activeRefreshToken && !rotated) {
    const refreshed = await refreshDiscordAccessToken(activeRefreshToken, env);
    if (refreshed) {
      activeAccessToken = refreshed.accessToken;
      activeRefreshToken = refreshed.refreshToken;
      activeExpiresAt = refreshed.expiresAt;
      rotated = true;
      result = await fetchDiscordUserAndRoles(activeAccessToken);
    }
  }

  if (!result.profile) {
    const headers = new Headers();
    if (result.status === 401) {
      headers.append('Set-Cookie', clearCookie(COOKIE_SESSION, isSecure));
    }
    return jsonResponse(
      { error: result.status === 401 ? 'session_expired' : 'discord_unavailable' },
      result.status === 401 ? 401 : 503,
      headers
    );
  }

  let customToken: string;
  try {
    const serviceAccount = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    customToken = await mintFirebaseCustomToken(serviceAccount, `d_${result.profile.id}`, {
      provider: 'discord',
      discordId: result.profile.id,
      admin: result.profile.isVoteAdmin,
      voteAdmin: result.profile.isVoteAdmin,
      roleTier: result.profile.roleTier,
    });
  } catch {
    return jsonResponse({ error: 'custom_token_failed' }, 500);
  }

  const headers = new Headers();
  if (rotated) {
    const updatedCookie = await encryptJsonCookie<SessionCookiePayload>(
      {
        uid: result.profile.id,
        accessToken: activeAccessToken,
        refreshToken: activeRefreshToken,
        expiresAt: activeExpiresAt,
      },
      env.DISCORD_CLIENT_SECRET,
      'session'
    );
    headers.append(
      'Set-Cookie',
      buildCookie(COOKIE_SESSION, updatedCookie, { maxAge: 604800, secure: isSecure })
    );
  }

  return jsonResponse(
    {
      customToken,
      profile: result.profile,
    },
    200,
    headers
  );
}
