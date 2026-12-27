import {
  COOKIE_HANDOFF,
  COOKIE_OAUTH_STATE,
  COOKIE_SESSION,
  clearCookie,
  getAllowedOriginAndRedirect,
  isSameOriginRequest,
  jsonResponse,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from './_shared';

export async function onRequestPost(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { isSecure } = getAllowedOriginAndRedirect(request, env);

  if (!isSameOriginRequest(request, env)) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }

  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(COOKIE_OAUTH_STATE, isSecure));
  headers.append('Set-Cookie', clearCookie(COOKIE_HANDOFF, isSecure));
  headers.append('Set-Cookie', clearCookie(COOKIE_SESSION, isSecure));

  return jsonResponse({ ok: true }, 200, headers);
}
