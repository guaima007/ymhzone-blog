import {exportPdf, cropImage, pinDiagram, pinCaption} from './export-pdf.js';

const $ = id => document.getElementById(id);
const keyOf = item => item.year + '-' + item.num;
const titleOf = item => item.year + ' 年 · 第 ' + item.num + ' 题';
const storageKey = 'ymhz.seu828.wrongbook.v1';
const timers = new Set(['2005-4','2006-10','2007-10','2010-8','2013-10','2015-5','2026-1']);
const rom = new Map([
  ['2017-9','关联练习 · 地址译码'],
  ['2018-10','格雷码转换与 LUT 编程'],
  ['2019-10','ROM 查表与倒 T 形电阻网络'],
  ['2022-10','JK 触发器与开关电容网络'],
  ['2023-9','可控序列检测与自启动']
]);
const topics = [
  {hash:'#555',button:'topic',title:'555 定时器',keys:timers},
  {hash:'#rom',button:'rom',title:'ROM 存储器',keys:rom,labels:rom}
];
for (const entry of topics) entry.selected = new Set(entry.keys.keys());
const missing = item => keyOf(item)==='2011-7';
let catalog = [], reviewing = false, busy = false, topic = null;
let records = {}, storageFailed = false;
try { records = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(records)); }
  catch { storageFailed=true; $('saved').textContent = '当前浏览器无法保存记录，本次仍可导出。'; }
}
function selected(item) {
  if (missing(item)) return false;
  return topic ? topic.selected.has(keyOf(item)) : !!records[keyOf(item)]?.selected;
}
function mark(item, value) {
  const key = keyOf(item);
  if (topic) {
    if(value) topic.selected.add(key); else topic.selected.delete(key);
  } else (records[key] ??= {}).selected = value;
  $('status').textContent = '';
}
function chosen() { return catalog.filter(selected); }
function current() {
  return catalog.filter(item => topic ? topic.keys.has(keyOf(item)) : item.year === Number($('year').value));
}
function updateActions() {
  const items = chosen(), count = items.length;
  $('count').textContent = count;
  $('download').disabled = busy || !count;
  $('review').disabled = !catalog.length || (!count && !reviewing);
  $('review').textContent = reviewing ? (topic?'返回专题':'返回试卷') : '查看已选';
  for (const entry of topics) {
    $(entry.button).setAttribute('aria-pressed', String(topic === entry));
    $(entry.button).disabled = !catalog.length;
  }
  $('scope').textContent = topic ? topic.title+'专题' : '我的错题';
  if (!storageFailed) $('saved').textContent = topic ? '专题单独选题，不影响已保存的错题。' : '选题与笔记保存在当前浏览器。';
  $('all').disabled = !catalog.length;
  $('all').hidden = reviewing;
  $('all').textContent = current().filter(q=>!missing(q)).every(selected) ? '取消全选' : (topic?'全选专题':'全选本卷');
  const answers = items.filter(q=>q.a?.length).length;
  $('answerHint').textContent = count ? (answers ? '已选题目中有 '+answers+' 题附解析' : '已选题目均无原卷解析') : '仅 2026 年试卷附解析';
  $('answers').disabled = !answers;
}
async function displayCrops(parent, crops) {
  for (const crop of crops) parent.append(await cropImage(crop));
}
async function preview(panel,item) {
  const detail = document.createElement('div');
  detail.textContent = '正在读取原卷…';
  panel.replaceChildren(detail);
  try {
    const imageList = document.createElement('div');
    await displayCrops(imageList,item.q);
    if (topic && keyOf(item)==='2026-1') {
      const figure=document.createElement('figure');
      const caption=document.createElement('figcaption');
      caption.textContent=pinCaption;
      figure.append(await cropImage(pinDiagram),caption);
      imageList.append(figure);
    }
    panel.replaceChildren(imageList);
    if (item.a) {
      const fold = document.createElement('details'), title = document.createElement('summary');
      title.textContent = '查看原卷解析'; fold.append(title); panel.append(fold);
      fold.addEventListener('toggle',async () => {
        if (!fold.open || fold.dataset.loaded) return;
        fold.dataset.loaded = 'true';
        const container = document.createElement('div');
        try { await displayCrops(container,item.a); fold.append(container); }
        catch { delete fold.dataset.loaded; $('status').textContent='解析加载失败，请收起后重试。'; }
      });
    }
    const label = document.createElement('label'), note = document.createElement('textarea');
    label.textContent = '我的复盘笔记'; note.rows = 2; note.placeholder = '记录错因或下次要检查的步骤';
    const key = keyOf(item); note.value = records[key]?.note || '';
    note.addEventListener('input',() => { (records[key] ??= {}).note = note.value; save(); });
    label.append(note); panel.append(label);
  } catch { detail.textContent = '原卷加载失败，请收起后再展开。'; }
}
function render() {
  const year = Number($('year').value);
  const items = reviewing ? chosen() : current();
  $('paper-title').textContent = reviewing ? '已选题目' : topic ? topic.title : year + ' 年试卷';
  $('paper-total').textContent = items.length + ' 题';
  $('rom-guide').hidden = topic?.hash !== '#rom' || reviewing;
  $('sourceNote').textContent = reviewing ? '取消勾选即可从本次导出移除。' :
    topic?.hash === '#rom' ? '4 道 ROM 真题，另含 2017 年地址译码练习。只练 ROM 可取消勾选第 1 题。' :
    topic ? '按年份排列，综合题保留全部小问。点击专题按钮可返回试卷。' :
    year === 2026 ? '本卷附 10 道题的原资料解析。' :
    year === 2016 ? '原卷从第五题跳至第七题，沿用卷面题号。' :
    year === 2011 ? '原卷第七题标为缺失。' : '展开题目查看原图，也可以写下复盘笔记。';
  const list = $('questions'); list.replaceChildren();
  for (const item of items) {
    const key = keyOf(item), card = document.createElement('article');
    const head = document.createElement('div'), label = document.createElement('label');
    const input = document.createElement('input'), button = document.createElement('button');
    const panel = document.createElement('div'); head.className = 'qhead';
    input.type = 'checkbox'; input.checked = selected(item);
    if (topic?.labels) {
      const desc = document.createElement('span'), tag = document.createElement('small');
      desc.className = 'topic-title';
      tag.textContent = topic.labels.get(key);
      desc.append(titleOf(item),tag);
      label.append(input,desc);
    } else label.append(input,reviewing || topic ? titleOf(item) : '第 ' + item.num + ' 题');
    if (item.year === 2011 && item.num === 7) { label.append('（原卷缺题）'); input.disabled = true; }
    input.addEventListener('change',() => {
      mark(item, input.checked); if (!topic) save();
      if (reviewing) render(); else updateActions();
    });
    panel.hidden = true; panel.className = 'preview'; panel.id = 'q-' + key;
    button.textContent = '查看原题'; button.setAttribute('aria-controls',panel.id);
    button.setAttribute('aria-expanded','false');
    button.onclick = () => {
      panel.hidden = !panel.hidden; button.textContent = panel.hidden ? '查看原题' : '收起';
      button.setAttribute('aria-expanded',String(!panel.hidden));
      if (!panel.hidden) preview(panel,item);
    };
    head.append(label,button); card.append(head,panel); list.append(card);
  }
  if (!items.length) { const p = document.createElement('p'); p.className='empty'; p.textContent='尚未选题，请返回选题。'; list.append(p); }
  updateActions();
}
function browse(inTopic) {
  topic = inTopic;
  reviewing = false;
  $('status').textContent = '';
  if (topic) {
    if ($('year').value) $('year').dataset.last = $('year').value;
    $('year').value = '';
  } else if (!$('year').value) $('year').value = $('year').dataset.last;
  render();
}
function switchTopic(entry) {
  history.replaceState(null,'', location.pathname + location.search + (entry?.hash || ''));
  browse(entry);
}
function fromHash() {
  browse(topics.find(t=>t.hash===location.hash.toLowerCase()) || null);
}
$('year').onchange = () => switchTopic(null);
for (const entry of topics) $(entry.button).onclick = () => switchTopic(topic === entry ? null : entry);
window.addEventListener('hashchange',fromHash);
$('all').onclick = () => {
  const rows = current().filter(q=>!missing(q));
  const value = !rows.every(selected);
  rows.forEach(item=>mark(item,value));
  if (!topic) save();
  render();
};
$('review').onclick = () => { reviewing = !reviewing; render(); };
$('download').onclick = async () => {
  const items = chosen(); if (!items.length || busy) return;
  const active = topic;
  const name = active?.title || '专业课错题集';
  busy = true; updateActions();
  try {
    const pdf = await exportPdf(items,{
      title:name, labels:active?.labels, answers:$('answers').checked, single:$('draft').checked,
      notes:items.map(q=>records[keyOf(q)]?.note || ''), itemName:titleOf,
      onProgress:(n,total) => { $('status').textContent='正在生成 '+n+' / '+total; }});
    const url = URL.createObjectURL(pdf), link = document.createElement('a');
    link.href = url;
    link.download = '东南大学828'+(active?'-'+name.replaceAll(' ','')+'真题':'错题集')+'-'+items.length+'题.pdf';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url),60000);
    $('status').textContent = '已生成 '+items.length+' 题的 PDF。';
  } catch { $('status').textContent = '生成失败，请检查网络或登录状态后重试。'; }
  finally { busy = false; updateActions(); }
};
try {
  const response = await fetch('/828/catalog.json');
  if (!response.ok) throw Error();
  catalog = await response.json();
  for (const year of [...new Set(catalog.map(q => q.year))].reverse()) $('year').add(new Option(year+' 年',year));
  const special = new Option('跨年专题',''); special.disabled = true; $('year').add(special);
  $('year').disabled = false;
  fromHash();
} catch { $('paper-title').textContent = '题库加载失败，请刷新重试。'; }
