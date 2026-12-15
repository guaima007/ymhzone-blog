import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { loadContributionCalendar } from './blog-visual/github-contributions.mjs';
import defaultAnalyticsRoutes from './membership/analytics-routes.mjs';

const themeRevision = 'ab978f122de0d552f7302f6ccf88489402263c6a';
const live = 'https://mizuki-jp28i3ybw-guaima007s-projects.vercel.app';
const domain = 'https://www.ymhzone.xyz';
const workspace = mkdtempSync('shirone-work-');
const theme = join(workspace,'theme');
const siteContent = 'site-content';
const run = (command,args,cwd) => execFileSync(command,args,{cwd,stdio:'inherit',env:{...process.env, GIT_TERMINAL_PROMPT:'0'}});
function checkout(dir, repo, sha) {
  mkdirSync(dir);
  run('git',['init','-q'],dir);
  run('git',['fetch','--depth=1','https://github.com/'+repo+'.git',sha],dir);
  run('git',['checkout','-q','--detach','FETCH_HEAD'],dir);
}
checkout(theme,'LyraVoid/Shirone',themeRevision);

const read = relative => readFileSync(join(theme,relative),'utf8');
function write(relative,data) {
  const destination=join(theme,relative);
  mkdirSync(dirname(destination),{recursive:true});
  writeFileSync(destination,data);
}
function edit(file,before,after) {
  const original=read(file);
  if(!original.includes(before))throw Error('Expected upstream setting in '+file+': '+before);
  write(file,original.replace(before,after));
}
function copy(path) {
  const dest=join(theme,path);
  const source=join(siteContent,path);
  if(!existsSync(source))throw Error('Missing site content '+path);
  mkdirSync(dirname(dest),{recursive:true});
  cpSync(source,dest,{recursive:true});
}
for(const section of ['posts','spec','series','moments']) {
  const directory=join(theme,'src/content',section);
  rmSync(directory,{recursive:true,force:true});
  mkdirSync(directory,{recursive:true});
}
for(const path of ['src/content/posts','src/content/spec','src/data/friends.ts','public/images/posts','public/images/device','public/assets/images/avatar.webp','public/favicon']) copy(path);
for (const filename of readdirSync('posts').filter(name => name.endsWith('.md'))) {
  write(join('src/content/posts', filename), readFileSync(join('posts', filename)));
}
const figureDirectory = 'images/posts/circuit-diagrams';
const figures = readdirSync('figures').filter(name => /\.(webp|svg)$/.test(name));
for (const filename of figures) {
  write(join('public', figureDirectory, filename), readFileSync(join('figures', filename)));
}
edit('src/content/posts/fisheries-esp32-2026.md','licenseName: "保留权利，详见文末"','license:\n  name: "保留权利，详见文末"\n  url: ""');

const config='src/config/siteConfig.ts';
edit(config,'site: "https://shirone.mysqil.com/"','site: "https://www.ymhzone.xyz/"');
edit(config,'title: "Shirone"','title: "領域展開"');
edit(config,'subtitle: "A Material 3 anime blog"','subtitle: "呪術廻戦 · 术式的尽头是觉悟"');
edit(config,'lang: "en"','lang: "zh_CN"');
edit(config,'hue: 315','hue: 70');
edit(config,'["assets/images/banner/desktop/1.webp"]','["/assets/portal/gojo.webp"]');
edit(config,'["assets/images/banner/mobile/1.webp"]','["/assets/portal/gojo-mobile.webp"]');
edit(config,'title: "Shirone"','title: "領域展開"');
const siteConfig=read(config);
const captionStart=siteConfig.indexOf('subtitle: [', siteConfig.indexOf('homeText:'));
const captionEnd=siteConfig.indexOf('],',captionStart);
if(captionStart<0||captionEnd<0)throw Error('Banner copy not found');
write(config,siteConfig.slice(0,captionStart)+'subtitle: ["项目笔记与考研复习"'+siteConfig.slice(captionEnd));
edit(config,'{ src: "/logo/icon.webp" }','{ src: "/favicon/favicon.ico" }');

write('src/config/profileConfig.ts',`import type { ProfileConfig } from "@/types/config";
import { withUserConfig } from "../utils/config-overlay.ts";
export const profileConfig: ProfileConfig = withUserConfig("profile", {
  avatar: "/assets/images/avatar.webp",
  name: "杨洺惠泽",
  bio: "呪術師として、最強を目指す",
  links: [{name:"GitHub",icon:"fa7-brands:github",url:"https://github.com/guaima007"}],
});
`);
edit('src/config/integrationsConfig.ts', "ignore: ['a[href=\"#\"]'],", "ignore: ['a[href=\"#\"]', 'a[href=\"/\"]', 'a[href=\"/828/\"]'],");
const topBar = 'src/components/organisms/TopAppBar.astro';
edit(topBar, 'class="shrink-0 lg:!hidden"', 'class="shrink-0 min-[70rem]:!hidden"');
edit(topBar, 'class="group flex h-10 items-center', 'class="group flex h-10 shrink-0 items-center');
edit(
  topBar,
  '"top-app-bar__nav hidden h-full items-center gap-1 lg:flex", siteConfig.topAppBar.contentAlign === "center" ? "lg:absolute lg:left-1/2 lg:-translate-x-1/2" : "ml-4"',
  '"top-app-bar__nav hidden h-full flex-1 items-center gap-0.5 min-[70rem]:flex", siteConfig.topAppBar.contentAlign === "center" ? "justify-center" : "ml-4"',
);
edit(topBar, '<div class="flex-1"></div>', '<div class="flex-1 min-[70rem]:hidden"></div>');
edit(topBar, 'const active = (link.dataset.navKey || "") === pageKey;', 'const active = pageKey !== "" && link.dataset.navKey === pageKey;');
edit(topBar, '.top-app-bar__nav-group {\n\t\tposition: relative;\n\t}', `.top-app-bar__nav-group {
		position: relative;
		flex: none;
	}

	.top-app-bar__nav-link {
		white-space: nowrap;
		padding-inline: 0.5rem;
	}

	/* Keep the full link labels visible before there is room for their icons. */
	@media (width < 80rem) {
		.top-app-bar__nav-link > :global(svg:first-child) {
			display: none;
		}
	}`);
const navUtils = 'src/utils/nav-utils.ts';
edit(navUtils, 'if (pathname === "/") return "home";', `if (pathname === "/") return "portal";
	if (pathname === "/blog/circuits") return "circuits";
	if (pathname === "/blog" || /^\\/blog\\/\\d+$/.test(pathname)) return "home";`);
const nav='src/config/navBarConfig.ts';
const navCode=read(nav), begin=navCode.indexOf('const defaultNavBarConfig:');
const end=navCode.indexOf('\n};',begin);
if(begin<0||end<0)throw Error('Missing Shirone navbar config');
write(nav,navCode.slice(0,begin)+`const defaultNavBarConfig: NavBarConfig = {
  links: [
    {name:"博客",url:"/blog/",icon:"material-symbols:home-outline-rounded",pageKey:"home"},
    LinkPresets.Archive,
    {name:"数模电归档",url:"/blog/circuits/",icon:"material-symbols:archive-outline-rounded",pageKey:"circuits"},
    {name:"专业课错题导出",url:"/828/",icon:"material-symbols:menu-book-outline"},
    {name:"数学错题导出",url:"https://880.ymhzone.xyz/",icon:"material-symbols:picture-as-pdf-outline",external:true},
    LinkPresets.Friends,
    LinkPresets.Devices,
    LinkPresets.About,
    {name:"网站导航",url:"/",icon:"material-symbols:apps-rounded",pageKey:"portal"},
    {...LinkPresets.GitHub,url:"https://github.com/guaima007"},
  ],`+navCode.slice(end));
for(const feature of ['anime','albums','compass','moments','games','projects','series','skills','timeline','announcement','comment','umami','music']) {
  const file='src/config/'+feature+'Config.ts';
  if(existsSync(join(theme,file)))write(file,read(file).replace(/\benable:\s*true,/, 'enable: false,'));
}
const deviceSource=readFileSync(join(siteContent,'src/data/devices.ts'),'utf8');
const categories=[['手机','phone','Apple'],['平板','tablet','HUAWEI'],['相机','camera',null]];
const deviceData=[];
for(const [label,category,brand] of categories){
  const body=deviceSource.split(label+': [')[1]?.split('],')[0];
  if(!body)throw Error('Missing devices '+label);
  for(const match of body.matchAll(/\{([^}]+)\}/g)){
    const entries=Object.fromEntries([...match[1].matchAll(/(\w+): "([^"]*)"/g)].map(row=>[row[1],row[2]]));
    deviceData.push({...entries,id:entries.image.split('/').pop().replace(/\.webp$/,''),category,brand:brand||entries.name.split(' ')[0],status:'active'});
  }
}
if(deviceData.length!==4)throw Error('Device migration mismatch');
write('src/data/devices.ts','import type {DeviceItem} from "@/types/devicesConfig";\nexport const devicesData: DeviceItem[] = '+JSON.stringify(deviceData,null,2)+';\nexport function getDevicesList(): DeviceItem[] { return devicesData; }\n');
const devices='src/config/devicesConfig.ts', dc=read(devices);
write(devices,dc.replace(/categories: \[[\s\S]*?\n\t\],/,'categories: '+JSON.stringify(categories.map(([label,key])=>({label,key})))+','));

const analyticsConfig = process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG;
const candidate = analyticsConfig ? JSON.parse(analyticsConfig).analytics : undefined;
let analyticsRoutes = defaultAnalyticsRoutes;
if (candidate) {
  const route = (value, fallback) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'string') throw Error('Invalid Vercel Analytics route');
    const url = new URL(value, domain + '/');
    const allowedPath = /^\/(?:[\w.-]+\/)*[\w.-]+\/?$/;
    const protectedPath = /^\/(?:828|blog|posts|archive|assets|__membership|sign-in|sign-up)(?:\/|$)/i;
    if (url.origin !== domain || !allowedPath.test(url.pathname) || protectedPath.test(url.pathname) ||
        url.username || url.password || url.search || url.hash) {
      throw Error('Invalid Vercel Analytics route');
    }
    return url.pathname;
  };
  analyticsRoutes = {
    scriptSrc: route(candidate.scriptSrc, defaultAnalyticsRoutes.scriptSrc),
    viewEndpoint: route(candidate.viewEndpoint, defaultAnalyticsRoutes.viewEndpoint),
  };
  writeFileSync('membership/analytics-routes.mjs',
    'export default ' + JSON.stringify(analyticsRoutes) + ';\n');
}
console.log('Vercel Analytics script and view routes:', analyticsRoutes.scriptSrc, analyticsRoutes.viewEndpoint);
const blogAnalytics = String.raw`
<script is:inline type="application/json" data-blog-analytics>${JSON.stringify(analyticsRoutes)}</script>
<script>
  import { inject } from '@vercel/analytics';

  const config = document.querySelector('script[data-blog-analytics]');
  if (config?.textContent) {
    inject({
      ...JSON.parse(config.textContent),
      beforeSend(event) {
        const url = new URL(event.url, window.location.origin);
        if (event.type !== 'pageview' || !/^\/(?:blog|posts|archive)(?:\/|$)/.test(url.pathname)) {
          return null;
        }
        url.search = '';
        url.hash = '';
        return { ...event, url: url.href };
      },
    });
  }
</script>`;
edit('src/layouts/Layout.astro', '</head>', blogAnalytics + '\n</head>');

const originalPage='src/pages/[...page].astro', blogPage='src/pages/blog/[...page].astro';
write(blogPage,read(originalPage)
  .replace('"../layouts/MainGridLayout.astro"','"@layouts/MainGridLayout.astro"')
  .replace('"../utils/content-utils"','"@utils/content-utils"'));
write('src/components/molecules/GitHubHeatmap.astro', readFileSync('blog-visual/GitHubHeatmap.astro'));
edit(blogPage, 'import Pagination', 'import GitHubHeatmap from "@components/molecules/GitHubHeatmap.astro";\nimport Pagination');
edit(blogPage, '<PostPage page={page}>', '{page.currentPage === 1 && <GitHubHeatmap />}\n    <PostPage page={page}>');
const contributionSnapshot = JSON.parse(readFileSync('blog-visual/github-contributions.json', 'utf8'));
const contributionCalendar = await loadContributionCalendar(contributionSnapshot);
write('src/data/github-contributions.json', JSON.stringify(contributionCalendar));
edit(
  'src/components/molecules/Pagination.astro',
  'const getPageUrl = (p: number) => (p === 1 ? "/" : `/${p}/`);',
  'const getPageUrl = (p: number) => (p === 1 ? "/blog/" : `/blog/${p}/`);',
);
rmSync(join(theme,originalPage));
edit('src/integration/index.ts','sitemap({','sitemap({\n          customPages: ["https://www.ymhzone.xyz/"],');

write('src/pages/blog/circuits.astro',readFileSync('circuits.astro'));
const bannerStage = 'src/components/organisms/BannerStage.astro';
write('src/components/molecules/BlogWordmark.astro', readFileSync('blog-visual/BlogWordmark.astro'));
edit(bannerStage, 'import BannerWaves', 'import BlogWordmark from "@components/molecules/BlogWordmark.astro";\nimport BannerWaves');
edit(bannerStage, '<h1>{siteConfig.banner.homeText.title}</h1>', '<BlogWordmark />\n\t\t\t<h1>{siteConfig.banner.homeText.title}</h1>');
cpSync('portal/fonts/portal', join(theme, 'public/fonts/portal'), { recursive: true });

const requestOptions = {signal:AbortSignal.timeout(20000)};
async function retrieve(path) {
  let lastError;
  for(let attempt=0;attempt<3;attempt++) {
    for(const origin of [live,domain]) try {
      const options={...requestOptions,signal:AbortSignal.timeout(20000),redirect:'manual',headers:{}};
      if(origin===live&&process.env.VERCEL_OIDC_TOKEN)options.headers['x-vercel-trusted-oidc-idp-token']=process.env.VERCEL_OIDC_TOKEN;
      const response=await fetch(new URL(path,origin),options);
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=Buffer.from(await response.arrayBuffer());
      if(path.endsWith('.webp') && !(data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'))throw Error('Invalid WebP');
      if(path.endsWith('.svg')&&!data.toString('utf8').includes('<svg'))throw Error('Invalid SVG');
      if(/\.(?:js|css|json)$/.test(path)&&data.toString('utf8',0,50).match(/^\s*<!?html/i))throw Error('Unexpected HTML');
      return data;
    }catch(error){lastError=error}
    await delay(300*(attempt+1));
  }
  throw Error(path+' '+lastError.message);
}
const downloaded=new Set();
async function keepAsset(path) {
  if(downloaded.has(path))return;
  downloaded.add(path);
  const bytes=await retrieve(path);
  write('public'+path,bytes);
  if(path.endsWith('.css')||path.endsWith('.js')) {
    const text=bytes.toString('utf8');
    const links=path.endsWith('.css')
      ? [...text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map(m=>m[1])
      : [...text.matchAll(/["']((?:\.\.?\/|\/_astro\/|\/assets\/portal\/)[^"'\s]+\.(?:css|m?js|webp))["']/g)].map(m=>m[1]);
    await Promise.all(links.filter(ref=>ref.startsWith('/')||ref.startsWith('.')||/^\w[^:/]*\.(?:woff2|woff|ttf)$/.test(ref)).map(ref=>new URL(ref,domain+path).pathname)
      .filter(p=>p.startsWith('/_astro/')||p.startsWith('/assets/portal/')).map(keepAsset));
  }
}
// The blog banner still uses these existing images. The portal has its own local sources.
await Promise.all(['/assets/portal/gojo-mobile.webp', '/assets/portal/gojo.webp'].map(keepAsset));
// Ship the workbook UI from this repo. Only the existing scans, catalog and SEU artwork come from the original deployment.
for (const name of ['index.html','app.js','export-pdf.js','style.css']) {
  write('public/828/'+name, readFileSync('subject828/'+name));
}
await Promise.all(['catalog.json','seal.svg','hall.svg'].map(name=>keepAsset('/828/'+name)));
const catalog=JSON.parse(read('public/828/catalog.json'));
const media=[...new Set(catalog.flatMap(row=>[...row.q,...(row.a||[])].map(crop=>crop[0])))];
if(catalog.length!==222||media.length!==107)throw Error('Incomplete 828 catalog');
for(let i=0;i<media.length;i+=12)await Promise.all(media.slice(i,i+12).map(p=>keepAsset('/828/media/'+String(p).padStart(3,'0')+'.webp')));

edit('package.json','npx pagefind --site dist','pnpm exec pagefind --site dist');
run('npx',['--yes','--package=node@26.13.0','--package=pnpm@11.28.2','-c','node -v && pnpm --version && pnpm install --frozen-lockfile && pnpm exec astro check && pnpm build'],theme);
const dist=join(theme,'dist');
// The feed lists the same published posts as the blog, including posts on later pages.
const feed = read('dist/rss.xml').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
const postCount = [...feed.matchAll(/<item(?:\s[^>]*)?>/g)].length;
const portal = readFileSync('portal/index.html', 'utf8');
const countPlaceholder = '<span data-post-count hidden></span>';
if (!portal.includes(countPlaceholder)) throw Error('Missing blog post count placeholder in portal');
write('dist/index.html', portal.replace(countPlaceholder, `<span> · ${postCount} 篇</span>`));
for (const file of ['portal.css', 'portal-line-field.js']) {
  write('dist/' + file, readFileSync(join('portal', file)));
}
const required=['blog/index.html','blog/circuits/index.html','archive/index.html','about/index.html','friends/index.html','devices/index.html','rss.xml','828/index.html','828/media/095.webp',...readdirSync(join(theme,'src/content/posts')).filter(n=>n.endsWith('.md')).map(n=>'posts/'+n.slice(0,-3)+'/index.html')];
required.push(...['style.css','app.js','export-pdf.js','seal.svg','hall.svg','catalog.json'].map(f=>'828/'+f));
if (!read('dist/828/index.html').includes('555 定时器') ||
    !read('dist/828/app.js').includes('2026-1') ||
    !read('dist/828/export-pdf.js').includes('作答区')) throw Error('Missing 828 timer workbook');
for (const [year,num,page] of [[2005,4,11],[2006,10,18],[2007,10,22],[2010,8,33],[2013,10,47],[2015,5,53],[2026,1,95]]) {
  if(!catalog.some(row=>row.year===year && row.num===num && row.q[0][0]===page)) throw Error('828 catalog mismatch: '+year);
}
console.log('Verified 828 timer workbook and 7 source pages');
if (!read('dist/828/index.html').includes('ROM 存储器')) throw Error('Missing ROM topic');
for (const [year,num,...pages] of [[2017,9,62],[2018,10,67],[2019,10,71,72],[2022,10,89],[2023,9,94]]) {
  const row=catalog.find(q=>q.year===year && q.num===num);
  if (row?.q.map(c=>c[0]).join()!==pages.join() || !read('dist/828/app.js').includes(year+'-'+num)) {
    throw Error('ROM topic mismatch: '+year);
  }
}
console.log('Verified ROM workbook: four questions plus one decoder exercise');
required.push('fonts/portal/sora.woff', 'fonts/portal/space-mono.woff');
required.push(...figures.map(filename => join(figureDirectory, filename)));
for(const file of required)if(!existsSync(join(dist,file)))throw Error('Missing published route: '+file);
if(existsSync(join(dist,'politics'))||existsSync(join(dist,'assets/politics')))throw Error('Politics route unexpectedly restored');
const blogIndex = read('dist/blog/index.html');
if (!blogIndex.includes('data-blog-analytics') || !blogIndex.includes(analyticsRoutes.scriptSrc)) {
  throw Error('Missing blog analytics configuration in the built HTML');
}

const blogPagePath = page => page === 1 ? '/blog/' : '/blog/' + page + '/';
const jumpButton = html => html.match(/<button\b[^>]*\bdata-static-page-jump\b[^>]*>/)?.[0] ?? '';
const pageCount = Number(jumpButton(blogIndex).match(/\bdata-total="(\d+)"/)?.[1]);
if (!Number.isInteger(pageCount) || pageCount < 1) throw Error('Missing blog pagination');
for (let page = 1; page <= pageCount; page++) {
  const path = blogPagePath(page);
  const html = read('dist' + path + 'index.html');
  const jump = jumpButton(html);
  if (!jump.includes('data-current="' + page + '"') ||
      !jump.includes('data-href-first="/blog/"') ||
      !jump.includes('data-href-template="/blog/{page}/"')) {
    throw Error('Invalid blog pagination jump on ' + path);
  }
  const links = [...html.matchAll(/<a\b[^>]*\bm3-blog-pagination__(?:arrow|num)\b[^>]*>/g)]
    .map(([tag]) => tag.match(/\bhref="([^"]+)"/)?.[1]);
  const neighbors = [page - 1, page + 1].filter(number => number >= 1 && number <= pageCount);
  if (links.some(href => !href || !/^\/blog\/(?:\d+\/)?$/.test(href) ||
      !existsSync(join(dist, href.slice(1), 'index.html'))) ||
      neighbors.some(number => !links.includes(blogPagePath(number)))) {
    throw Error('Invalid blog pagination links on ' + path);
  }
}
if (!blogIndex.includes('Fisheries')) throw Error('Blog content not applied');
if (!blogIndex.includes('class="ymhz-wordmark"') || !blogIndex.includes('領域展開') ||
    !blogIndex.includes('/assets/portal/gojo.webp')) {
  throw Error('Missing blog wordmark, title, or banner art');
}
const heatmap = blogIndex.match(/<section\b[^>]*\bdata-github-heatmap\b[\s\S]*?<\/section>/)?.[0] ?? '';
if ((heatmap.match(/\bdata-date="\d{4}-\d{2}-\d{2}"/g) ?? []).length !== 365 ||
    !heatmap.includes('https://github.com/' + contributionCalendar.account)) {
  throw Error('Missing GitHub contribution calendar on the blog homepage');
}
if (blogIndex.includes('/blog/explore/') || existsSync(join(dist, 'blog/explore')) ||
    existsSync(join(dist, 'blog-explore.js'))) {
  throw Error('Removed Explore feature is still present');
}
const circuitsArchive = read('dist/blog/circuits/index.html');
let circuitFigureCount = 0;
let illustratedCircuitPosts = 0;
const circuitImage = /!\[[^\r\n]*?\]\(\/images\/posts\/circuit-diagrams\/([^)\s]+)\)/g;
for (const filename of readdirSync('posts').filter(name => name.endsWith('.md'))) {
  const source = readFileSync(join('posts', filename), 'utf8');
  const paths = [...source.matchAll(circuitImage)].map(([, name]) => '/' + figureDirectory + '/' + name);
  if (paths.length === 0) continue;
  const slug = filename.slice(0, -3);
  const page = read(join('dist/posts', slug, 'index.html'));
  for (const path of paths) {
    if (!page.includes(path) || !existsSync(join(dist, path.slice(1)))) {
      throw Error('Missing circuit figure in ' + slug + ': ' + path);
    }
  }
  illustratedCircuitPosts++;
  circuitFigureCount += paths.length;
}
console.log('Verified ' + circuitFigureCount + ' circuit figure references across ' + illustratedCircuitPosts + ' articles.');

const cardDestinations = [...portal.matchAll(/<a class="field-card [^"]+" href="([^"]+)"/g)].map(([, href]) => href);
const expectedDestinations = ['/828/', 'https://880.ymhzone.xyz/', '/blog/'];
if (cardDestinations.length !== expectedDestinations.length ||
    expectedDestinations.some((href, index) => cardDestinations[index] !== href)) {
  throw Error('Unexpected portal card destinations: ' + cardDestinations.join(', '));
}
const decoderPage = read('dist/posts/74ls139-decoder-logic/index.html');
for (const marker of ['/blog/circuits/#combinational-logic', '74ls139-two-gates.svg', '74ls139-three-gates.svg', '门数核验']) {
  if (!decoderPage.includes(marker)) throw Error('Missing 74LS139 article content: ' + marker);
}
const decoderTables = decoderPage.match(/<table\b[^>]*>[\s\S]*?<\/table>/g) ?? [];
for (const [heading, rows] of [['最小项', 9], ['组选', 3]]) {
  if (!decoderTables.some(table => table.includes(heading) && (table.match(/<tr\b/g) ?? []).length === rows)) {
    throw Error('Missing 74LS139 table or rows: ' + heading);
  }
}
const decoderDisplays = (decoderPage.match(/class="katex-display"/g) ?? []).length;
const decoderMathError = decoderPage.match(/class="katex-error"[^>]*>/)?.[0];
if (decoderDisplays !== 4 || decoderMathError) {
  throw Error('74LS139 HTML: display equations=' + decoderDisplays +
    ', math error=' + (decoderMathError ?? 'none'));
}
console.log('Verified 74LS139 article, two schematics, two tables and four display equations.');
const seqReview = read('dist/posts/seu828-sequential-logic-design/index.html');
for (let i = 1; i <= 8; i++) {
  const name = 'seu828-wired-' + i + '.svg';
  if (!seqReview.includes(name) || !read('dist/' + figureDirectory + '/' + name).includes('实心点表示相连')) {
    throw Error('Missing complete 828 schematic: ' + name);
  }
}
const seqTables = (seqReview.match(/<thead\b/g) ?? []).length;
const seqMath = (seqReview.match(/class="katex-display"/g) ?? []).length;
const seqFigures = new Set(seqReview.match(/seu828-wired-\d+\.svg/g) ?? []).size;
if (seqTables < 14 || seqMath !== 13 || seqFigures !== 8 || seqReview.includes('class="katex-error"')) {
  throw Error('828 review rendering failed ' + JSON.stringify({seqTables,seqMath,seqFigures}));
}
console.log('Verified 828 review', {seqTables,seqMath,seqFigures});
const archivedPosts = [
  ['sequential-logic', 'seu828-msi-sequential-analysis'],
  ['sequential-logic', 'seu828-sequential-logic-design'],
  ['integrated-op-amps', 'op-amp-linear-nonlinear'],
  ['basic-amplifiers', 'darlington-input-resistance'],
  ['basic-amplifiers', 'common-emitter-resistor-bandwidth'],
  ['basic-amplifiers', 'multistage-amplifier-constant-current-ocl'],
  ['power-amplifiers', 'bjt-power-dissipation'],
  ['power-amplifiers', 'multistage-amplifier-constant-current-ocl'],
  ['sine-wave-oscillators', 'wien-bridge-diode-stabilization'],
  ['dc-power', 'rectifier-capacitor-filter'],
  ['combinational-logic', 'combinational-logic-static-hazard'],
  ['combinational-logic', '74ls139-decoder-logic'],
  ['sequential-logic', '74ls161-counter-frequency-divider'],
  ['sequential-logic', 'mealy-moore-sequence-detector'],
  ['sequential-logic', '74194-parallel-to-serial'],
  ['pulse-waveforms', 'schmitt-trigger-555-triangle-wave'],
  ['digital-to-analog', 'two-stage-weighted-resistor-dac'],
  ['digital-to-analog', 'weighted-current-dac'],
];
for (const [chapter, slug] of archivedPosts) {
  const chapterStart = circuitsArchive.indexOf(`id="${chapter}"`);
  const chapterEnd = circuitsArchive.indexOf('</section>', chapterStart);
  if (chapterStart < 0 || chapterEnd < 0 || !circuitsArchive.slice(chapterStart, chapterEnd).includes(`/posts/${slug}/`)) {
    throw Error(`The article ${slug} is missing from its chapter ${chapter}`);
  }
}
const serialPage = read('dist/posts/74194-parallel-to-serial/index.html');
const wienPage = read('dist/posts/wien-bridge-diode-stabilization/index.html');
for (const marker of ['我的原答案', '疑似原图绘错', '考研标准答案', 'wien-bridge-diode-feedback.svg', 'F=1/3', 'A=3', '\\lvert AF\\rvert=1']) {
  if (!wienPage.includes(marker)) throw Error('Wien bridge article missing ' + marker);
}
if (wienPage.includes('class="katex-error"')) throw Error('Wien bridge equation failed to render');
for (const marker of ['74194-cascade.svg', '74194-timing.svg', '12.5%', 'SL SER', 'class="katex-display"']) {
  if (!serialPage.includes(marker)) throw Error('74194 article missing ' + marker);
}
if (serialPage.includes('class="katex-error"') || (serialPage.match(/<table(?:\s|>)/g) ?? []).length < 2) {
  throw Error('74194 function table, state table or math failed to render');
}
console.log('Verified 74194 chapter entry, figures, tables and equations.');
const weightedCurrentPage = read('dist/posts/weighted-current-dac/index.html');
for (const figure of ['weighted-current-dac-question.svg', 'weighted-current-dac-ladder.svg']) {
  if (!weightedCurrentPage.includes('/' + figureDirectory + '/' + figure)) {
    throw Error('Missing weighted-current DAC figure: ' + figure);
  }
}
if (!weightedCurrentPage.includes('class="katex-display"') || weightedCurrentPage.includes('class="katex-error"')) {
  throw Error('Weighted-current DAC equations did not render');
}
console.log('Verified weighted-current DAC chapter entry, figures and equations.');
const multistagePage = read('dist/posts/multistage-amplifier-constant-current-ocl/index.html');
for (const figure of ['multistage-amplifier-question.svg', 'ocl-crossover-waveforms.svg']) {
  if (!multistagePage.includes('/' + figureDirectory + '/' + figure)) {
    throw Error('Missing multistage amplifier figure: ' + figure);
  }
}
if (!multistagePage.includes('class="katex-display"') || multistagePage.includes('class="katex-error"')) {
  throw Error('Multistage amplifier equations did not render');
}
console.log('Verified multistage amplifier article in both chapters, its equations and two figures.');
const dividerSlug = '74ls161-counter-frequency-divider';
const detectorPage = read('dist/posts/mealy-moore-sequence-detector/index.html');
for (const figure of ['mealy-states', 'mealy-circuit', 'moore-states', 'moore-circuit', 'timing']) {
  const path = '/images/posts/circuit-diagrams/1101-' + figure + '.svg';
  if (!detectorPage.includes(path) || !read('dist' + path).includes('<svg')) {
    throw Error('Missing sequence detector figure: ' + figure);
  }
}
const detectorChecks = {
  chapter: detectorPage.includes('/blog/circuits/#sequential-logic'),
  trace: detectorPage.includes('1101101'),
  tableHeaders: (detectorPage.match(/<thead\b/g) ?? []).length,
  displays: (detectorPage.match(/class="katex-display"/g) ?? []).length,
  mathError: detectorPage.match(/class="katex-error"[^>]*>/)?.[0],
};
if (!detectorChecks.chapter || !detectorChecks.trace || detectorChecks.tableHeaders !== 9 ||
    detectorChecks.displays !== 2 || detectorChecks.mathError) {
  throw Error('Detector article verification: ' + JSON.stringify(detectorChecks));
}
console.log('Verified detector chapter entry, nine tables, two display equations and five figures.');
const opAmpPage = read('dist/posts/op-amp-linear-nonlinear/index.html');
if (!opAmpPage.includes('/blog/circuits/#integrated-op-amps') ||
    !opAmpPage.includes('虚断仍然成立') ||
    (opAmpPage.match(/class="katex-display"/g) ?? []).length !== 4 ||
    opAmpPage.includes('class="katex-error"')) {
  throw Error('Op-amp article is missing its chapter link, answer or four rendered display equations');
}
console.log('Verified op-amp answer, four rendered equations and circuit archive chapter links.');
const msiPage = read('dist/posts/seu828-msi-sequential-analysis/index.html');
const msiDisplays = (msiPage.match(/class="katex-display"/g) ?? []).length;
const msiTables = (msiPage.match(/<thead\b/g) ?? []).length;
if (msiDisplays !== 12 || msiTables !== 12 || msiPage.includes('katex-error')) {
  throw Error('MSI math or tables: ' + JSON.stringify({msiDisplays, msiTables}));
}
for (const id of ['msi-index','msi-end', ...Array.from({length:10}, (_, i) => 'msi'+String(i+1).padStart(2,'0'))]) {
  if (!msiPage.includes('id="'+id+'"') || !msiPage.includes('href="#'+id+'"')) throw Error('MSI anchor '+id);
  if (id.startsWith('msi-')) continue;
  const file = figureDirectory + '/seu828-msi-' + id.slice(-2) + '.svg';
  if (!msiPage.includes('src="/'+file+'"') || !read('dist/'+file).includes('原题电路')) throw Error('MSI image '+id);
}
console.log('Verified MSI 10 figures, 12 anchors, 12 displays, 12 tables and sequential logic archive.');
const dividerPage = read('dist/posts/' + dividerSlug + '/index.html');
for (const marker of ['/blog/circuits/#sequential-logic', '<table', '74ls161-divider-connections.svg', 'mod4-divide-by-8.svg', '248', '496']) {
  if (!dividerPage.includes(marker)) throw Error('Missing divider article content: ' + marker);
}
if (!read('dist/blog/index.html').includes('/blog/circuits/')) throw Error('Missing blog navigation to the circuit archive');
console.log('Verified blog navigation, sequential logic chapter, divider article, state table and both diagrams.');
rmSync('shirone-output',{recursive:true,force:true});
renameSync(dist,'shirone-output');
console.log('Verified Shirone blog, circuit chapters, article routes, feeds, portal and 107 exam assets.');
