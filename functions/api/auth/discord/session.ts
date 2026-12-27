import {
  COOKIE_HANDOFF,
  clearCookie,
  decryptJsonCookie,
  getAllowedOriginAndRedirect,
  isSameOriginRequest,
  jsonResponse,
  parseCookies,
  type DiscordAuthEnv,
  type HandoffPayload,
  type PagesFunctionContext,
} from './_shared';

export async function onRequestPost(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { isSecure } = getAllowedOriginAndRedirect(request, env);

  if (!isSameOriginRequest(request, env)) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }
  if (!env.DISCORD_CLIENT_SECRET) {
    return jsonResponse({ error: 'server_not_configured' }, 500);
  }

  const cookies = parseCookies(request.headers.get('Cookie'));
  const rawHandoff = cookies[COOKIE_HANDOFF];
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(COOKIE_HANDOFF, isSecure));

  const handoff = await decryptJsonCookie<HandoffPayload>(
    rawHandoff,
    env.DISCORD_CLIENT_SECRET,
    'handoff'
  );
  if (!handoff || !handoff.customToken || !handoff.profile || Date.now() > handoff.exp) {
    return jsonResponse({ error: 'no_pending_session' }, 401, headers);
  }

  return jsonResponse(
    {
      customToken: handoff.customToken,
      profile: handoff.profile,
    },
    200,
    headers
  );
}
