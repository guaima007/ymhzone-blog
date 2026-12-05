import assert from 'node:assert/strict';
import test from 'node:test';
import { authorizeRequest } from './access.mjs';

const blog = 'https://www.ymhzone.xyz';
const math = 'https://880.ymhzone.xyz';
const exactOwner = 'user_owner';
const nav = { headers: { Accept: 'text/html' } };

function gateway(app, userId) {
  return authorizeRequest({
    app, ownerId: exactOwner, sessionScript: '',
    authenticate: async () => ({
      isAuthenticated: Boolean(userId),
      headers: new Headers(),
      toAuth: () => ({ userId }),
    }),
    forward: () => new Response('static content'),
  });
}

test('visitors can register and must sign in for blog, math and static resources', async () => {
  const publicPage = await gateway('blog')(new Request(blog + '/'));
  assert.match(await publicPage.text(), /注册账户/);
  const signUp = await gateway('blog')(new Request(blog + '/sign-up?return=//example.org'));
  assert.equal(signUp.status, 200);
  assert.match(await signUp.text(), /data-return="https:\/\/www\.ymhzone\.xyz\/"/);
  for (const [app, origin, privatePath] of [['blog', blog, '/blog/'], ['math', math, '/']]) {
    const response = await gateway(app)(new Request(origin + privatePath, nav));
    assert.equal(response.status, 303);
    assert.equal(new URL(response.headers.get('Location'), origin).pathname, '/sign-in');
  }
  for (const path of ['/catalog.json', '/media/item.webp', '/export-pdf.js']) {
    const response = await gateway('math')(new Request(math + path));
    assert.equal(response.status, 401);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
  }
});

test('themed forms preserve an internal return URL through signup and the hosted fallback', async () => {
  const response = await gateway('math')(new Request(math + '/sign-in?return=%2F%3Fseries%3Dhgd24%26_vercel_share%3Dsecret'));
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /data-sign-up="\/sign-up\?return=%2F%3Fseries%3Dhgd24"/);
  assert.match(html, /data-return="https:\/\/880\.ymhzone\.xyz\/\?series=hgd24"/);
  assert.match(html, /https:\/\/accounts\.ymhzone\.xyz\/sign-in\?redirect_url=/);
  assert.doesNotMatch(html, /_vercel_share|secret/);
  assert.equal((await gateway('blog')(new Request(blog + '/__membership/gojo.webp'))).status, 200);
  assert.equal((await gateway('blog')(new Request(blog + '/__membership/catalog.json'))).status, 401);
});

test('only the main site exposes the exact public cursor asset before sign-in', async () => {
  const cursor = '/__membership/cursed-cursor.js';
  const handle = gateway('blog');
  assert.match(await (await handle(new Request(blog + '/'))).text(), /src="\/__membership\/cursed-cursor\.js"/);
  assert.match(await (await handle(new Request(blog + '/sign-in'))).text(), /src="\/__membership\/cursed-cursor\.js"/);
  assert.equal((await handle(new Request(blog + cursor))).status, 200);
  assert.equal((await handle(new Request(blog + cursor + '/'))).status, 401);
  assert.equal((await handle(new Request(blog + cursor, { method: 'POST' }))).status, 405);
  assert.equal((await gateway('math')(new Request(math + cursor))).status, 401);
});

test('only the blog analytics script and page-view endpoint bypass authentication', async () => {
  const script = '/_vercel/insights/script.js';
  const view = '/_vercel/insights/view';
  const handle = gateway('blog');
  assert.equal((await handle(new Request(blog + script))).status, 200);
  assert.equal((await handle(new Request(blog + script, { method: 'HEAD' }))).status, 200);
  assert.equal((await handle(new Request(blog + view, { method: 'POST' }))).status, 200);
  assert.equal((await handle(new Request(blog + view))).status, 401);
  assert.equal((await handle(new Request(blog + script, { method: 'POST' }))).status, 405);
  assert.equal((await handle(new Request(blog + '/_vercel/insights/event', { method: 'POST' }))).status, 405);
  assert.equal((await handle(new Request(blog + view + '/', { method: 'POST' }))).status, 405);
  assert.equal((await gateway('math')(new Request(math + script))).status, 401);
  assert.equal((await gateway('math')(new Request(math + view, { method: 'POST' }))).status, 405);
});

test('owners alone can access 828 pages and direct assets', async () => {
  const routes = ['/828', '/828/', '/828/catalog.json', '/828/export-pdf.js',
    '/828/vendor/pdf.min.mjs', '/%38%32%38/index.html', '//828/catalog.json'];
  for (const route of routes) {
    assert.equal((await gateway('blog', 'user_member')(new Request(blog + route))).status, 403, route);
    assert.equal((await gateway('blog', exactOwner)(new Request(blog + route))).status, 200, route);
  }
  assert.equal((await gateway('blog', 'user_member')(new Request(blog + '/blog/'))).status, 200);
  assert.equal((await gateway('math', 'user_member')(new Request(math + '/catalog.json'))).status, 200);
  assert.equal((await gateway('blog', exactOwner)(new Request('https://mizuki-rouge.vercel.app/828/'))).status, 404);
});

test('an auth outage denies requests without serving protected content', async () => {
  const handle = authorizeRequest({
    app: 'blog', ownerId: exactOwner,
    authenticate: async () => { throw new Error('unavailable'); },
    forward: () => assert.fail('Protected content reached'),
  });
  assert.equal((await handle(new Request(blog + '/828/'))).status, 503);
});

test('math identifies the current account for browser storage without caching', async () => {
  const path = math + '/__membership/account.json';
  assert.equal((await gateway('math')(new Request(path))).status, 401);
  for (const [id, owner] of [['user_member', false], [exactOwner, true]]) {
    const response = await gateway('math', id)(new Request(path));
    assert.deepEqual(await response.json(), { userId: id, owner });
    assert.match(response.headers.get('Cache-Control'), /no-store/);
  }
});
