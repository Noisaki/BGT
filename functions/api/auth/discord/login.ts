import {
  COOKIE_OAUTH_STATE,
  DISCORD_SCOPE,
  buildCookie,
  generateRandomHex,
  getAllowedOriginAndRedirect,
  getDiscordClientId,
  redirectWithError,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from './_shared';

export async function onRequestGet(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { origin, redirectUri, isSecure } = getAllowedOriginAndRedirect(request, env);

  if (!env.DISCORD_CLIENT_SECRET || !env.FIREBASE_SERVICE_ACCOUNT) {
    return redirectWithError(origin, 'server_not_configured');
  }

  const state = generateRandomHex(32);
  const authUrl = new URL('https://discord.com/oauth2/authorize');
  authUrl.searchParams.set('client_id', getDiscordClientId(env));
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', DISCORD_SCOPE);
  authUrl.searchParams.set('state', state);

  const reqUrl = new URL(request.url);
  if (reqUrl.searchParams.get('silent') === '1') {
    authUrl.searchParams.set('prompt', 'none');
  }

  const headers = new Headers({
    Location: authUrl.toString(),
    'Cache-Control': 'no-store',
  });
  headers.append(
    'Set-Cookie',
    buildCookie(COOKIE_OAUTH_STATE, state, { maxAge: 600, secure: isSecure })
  );

  return new Response(null, { status: 302, headers });
}
