import {
  COOKIE_HANDOFF,
  COOKIE_OAUTH_STATE,
  COOKIE_SESSION,
  DISCORD_API,
  buildCookie,
  clearCookie,
  encryptJsonCookie,
  fetchDiscordUserAndRoles,
  getAllowedOriginAndRedirect,
  getDiscordClientId,
  mintFirebaseCustomToken,
  parseCookies,
  parseServiceAccount,
  redirectWithError,
  timingSafeEqualStr,
  type DiscordAuthEnv,
  type HandoffPayload,
  type PagesFunctionContext,
  type SessionCookiePayload,
} from './_shared';

export async function onRequestGet(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { origin, redirectUri, isSecure } = getAllowedOriginAndRedirect(request, env);
  const clearState = clearCookie(COOKIE_OAUTH_STATE, isSecure);

  if (!env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) {
    return redirectWithError(origin, 'server_not_configured', [clearState]);
  }

  const reqUrl = new URL(request.url);
  const discordError = reqUrl.searchParams.get('error');
  if (discordError) {
    return redirectWithError(origin, discordError, [clearState]);
  }

  const code = reqUrl.searchParams.get('code') || '';
  const returnedState = reqUrl.searchParams.get('state') || '';
  const cookies = parseCookies(request.headers.get('Cookie'));
  const expectedState = cookies[COOKIE_OAUTH_STATE] || '';

  if (
    !code ||
    code.length > 512 ||
    !returnedState ||
    !expectedState ||
    !timingSafeEqualStr(returnedState, expectedState)
  ) {
    return redirectWithError(origin, 'invalid_state', [clearState]);
  }

  let tokenData: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  try {
    const body = new URLSearchParams({
      client_id: getDiscordClientId(env),
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    });
    const tokenRes = await fetch(`${DISCORD_API}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!tokenRes.ok) {
      return redirectWithError(origin, 'token_exchange_failed', [clearState]);
    }
    tokenData = (await tokenRes.json()) as typeof tokenData;
  } catch {
    return redirectWithError(origin, 'token_exchange_failed', [clearState]);
  }

  if (!tokenData.access_token || typeof tokenData.access_token !== 'string') {
    return redirectWithError(origin, 'missing_access_token', [clearState]);
  }

  const { profile } = await fetchDiscordUserAndRoles(tokenData.access_token);
  if (!profile) {
    return redirectWithError(origin, 'profile_fetch_failed', [clearState]);
  }

  let customToken: string;
  try {
    const serviceAccount = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    customToken = await mintFirebaseCustomToken(serviceAccount, `d_${profile.id}`, {
      provider: 'discord',
      discordId: profile.id,
      admin: profile.isVoteAdmin,
      voteAdmin: profile.isVoteAdmin,
      roleTier: profile.roleTier,
    });
  } catch {
    return redirectWithError(origin, 'custom_token_failed', [clearState]);
  }

  const now = Date.now();
  const handoff: HandoffPayload = {
    customToken,
    profile,
    exp: now + 120_000,
  };
  const session: SessionCookiePayload = {
    uid: profile.id,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    expiresAt: now + Math.max(60, Number(tokenData.expires_in) || 3600) * 1000,
  };

  const [handoffCookieVal, sessionCookieVal] = await Promise.all([
    encryptJsonCookie(handoff, env.DISCORD_CLIENT_SECRET, 'handoff'),
    encryptJsonCookie(session, env.DISCORD_CLIENT_SECRET, 'session'),
  ]);

  const headers = new Headers({
    Location: `${origin}/?discord_auth=1`,
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', clearState);
  headers.append(
    'Set-Cookie',
    buildCookie(COOKIE_HANDOFF, handoffCookieVal, { maxAge: 120, secure: isSecure })
  );
  headers.append(
    'Set-Cookie',
    buildCookie(COOKIE_SESSION, sessionCookieVal, { maxAge: 604800, secure: isSecure })
  );

  return new Response(null, { status: 302, headers });
}
