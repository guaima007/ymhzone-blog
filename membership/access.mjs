import { authPage, authPath, authReturn } from './auth-page.mjs';
import analyticsRoutes from './analytics-routes.mjs';

const blogOrigin = 'https://www.ymhzone.xyz';
const mathOrigin = 'https://880.ymhzone.xyz';

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
};

function respond(status, body, headers = {}) {
  return new Response(body, { status, headers: { ...privateHeaders, ...headers } });
}

function redirect(destination) {
  return respond(303, null, { Location: destination.toString() });
}

export function authorizeRequest({ app, authenticate, forward, sessionScript, authScript, publishableKey, ownerId }) {
  const expectedOrigin = app === 'blog' ? blogOrigin : app === 'math' ? mathOrigin : null;
  if (!expectedOrigin) throw new Error('Invalid membership app');

  return async request => {
    const url = new URL(request.url);
    if (url.origin !== expectedOrigin) {
      if (app === 'blog' && url.origin === 'https://ymhzone.xyz') {
        return redirect(blogOrigin + url.pathname + url.search);
      }
      return respond(404, '页面不存在');
    }
    // These routes serve Vercel Analytics and carry no member content.
    if (app === 'blog' && (
      (url.pathname === analyticsRoutes.scriptSrc && ['GET', 'HEAD'].includes(request.method)) ||
      (url.pathname === analyticsRoutes.viewEndpoint && request.method === 'POST')
    )) {
      return forward(new Headers());
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return respond(405, null, { Allow: 'GET, HEAD' });
    }

    let path;
    try {
      path = decodeURIComponent(url.pathname);
      if (/[%\\\u0000-\u001f]/u.test(path) || /%2f/i.test(url.pathname)) {
        return respond(400, '无效路径');
      }
    } catch {
      return respond(400, '无效路径');
    }
    path = path.replace(/\/{2,}/g, '/');
    const private828 = app === 'blog' && /^\/828(?:[/.;]|$)/i.test(path);
    const documentRequest = request.headers.get('Sec-Fetch-Mode') === 'navigate' ||
      request.headers.get('Accept')?.includes('text/html');
    if (path === '/robots.txt') {
      return respond(200, 'User-agent: *\nDisallow: /\n', { 'Content-Type': 'text/plain' });
    }
    if (path === '/__membership/session.js') {
      return respond(200, sessionScript, { 'Content-Type': 'text/javascript; charset=utf-8' });
    }
    if (path === '/__membership/auth.js') {
      return respond(200, authScript, { 'Content-Type': 'text/javascript; charset=utf-8' });
    }
    const publicArt = ['/__membership/gojo.webp', '/__membership/gojo-mobile.webp'].includes(url.pathname);
    const publicCursor = app === 'blog' && url.pathname === '/__membership/cursed-cursor.js';
    if (publicArt || publicCursor) {
      return forward(new Headers());
    }
    const authRoute = /^\/(sign-in|sign-up)\/?$/.exec(path);
    if (authRoute) {
      const destination = authReturn(expectedOrigin, url.searchParams.get('return'));
      const body = request.method === 'HEAD' ? null : authPage({ app, action: '/' + authRoute[1], destination, publishableKey });
      return respond(200, body, { 'Content-Type': 'text/html; charset=utf-8' });
    }

    let session;
    try {
      session = await authenticate(request);
    } catch {
      return respond(503, '登录服务暂时不可用');
    }

    if (session.status === 'handshake' && documentRequest && session.headers.get('location')) {
      const headers = new Headers(session.headers);
      for (const [k, v] of Object.entries(privateHeaders)) headers.set(k, v);
      return new Response(null, { status: 307, headers });
    }
    const userId = session.isAuthenticated ? session.toAuth().userId : null;
    if (private828 && (!ownerId || userId !== ownerId)) {
      return respond(userId ? 403 : 401, '专业课错题导出仅限站长。');
    }
    if (app === 'math' && path === '/__membership/account.json') {
      return userId ? respond(200, JSON.stringify({ userId, owner: userId === ownerId }), {
        'Content-Type': 'application/json; charset=utf-8',
      }) : respond(401, '请先登录。');
    }
    if (userId) return forward(session.headers);
    if (app === 'blog' && (path === '/' || path === '/index.html')) {
      const body = request.method === 'HEAD' ? null : authPage({ app, destination: new URL('/', expectedOrigin) });
      return respond(200, body, {
        'Content-Type': 'text/html; charset=utf-8',
      });
    }
    if (documentRequest || path === '/') {
      return redirect(authPath('/sign-in', authReturn(expectedOrigin, url.pathname + url.search)));
    }
    return respond(401, '请先登录。');
  };
}
