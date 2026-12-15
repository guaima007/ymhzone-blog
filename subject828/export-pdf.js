// The PDF embeds finished A4 pages, preserving Chinese text and source diagrams
// without sending the selection or notes to a rendering service.
const pageWidth = 595;
const pageHeight = 842;
const margin = 42;
const width = pageWidth - 2 * margin;
const bottom = pageHeight - 48;
const encoder = new TextEncoder();

function pdfDocument(jpegs, pixelsWide, pixelsHigh, bookmarks) {
  const chunks = [];
  const offsets = [0];
  let length = 0;
  function write(part) {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.size ?? bytes.byteLength;
  }
  function object(...parts) {
    offsets.push(length);
    write(`${offsets.length - 1} 0 obj\n`);
    for (const part of parts) write(part);
    write('\nendobj\n');
  }

  write('%PDF-1.4\n');
  const outline = 3 + jpegs.length * 3;
  object(`<< /Type /Catalog /Pages 2 0 R /Outlines ${outline} 0 R >>`);
  const kids = jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  object(`<< /Type /Pages /Kids [${kids}] /Count ${jpegs.length} >>`);
  const content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/Im0 Do\nQ\n`;
  for (const [i, jpeg] of jpegs.entries()) {
    const id = 3 + i * 3;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      `/Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    object(`<< /Type /XObject /Subtype /Image /Width ${pixelsWide} /Height ${pixelsHigh} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`,
      jpeg, '\nendstream');
    object(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
  }
  object(`<< /Type /Outlines /First ${outline+1} 0 R /Last ${outline+bookmarks.length} 0 R /Count ${bookmarks.length} >>`);
  bookmarks.forEach(({caption,page},i)=>{
    const id=outline+i+1;
    const hex=caption.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
    object(`<< /Title <FEFF${hex}> /Parent ${outline} 0 R `+
      (i ? `/Prev ${id-1} 0 R ` : '') + (i+1<bookmarks.length ? `/Next ${id+1} 0 R ` : '') +
      `/Dest [${3+page*3} 0 R /Fit] >>`);
  });
  const xref = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) write(`${String(offset).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, {type: 'application/pdf'});
}

// Source coordinates use the same 1320 px reference width as the catalog.
// The 2026 recall paper mentions a supplied pin diagram but omits the figure.
export const pinDiagram = [18,390,780,683,546];
export const pinCaption = '参考图取自 2006 年第 10 题（原卷第 18 页）';
export async function cropImage([number,top,bottom,left=80,span=1170]) {
  const image = new Image();
  image.src = '/828/media/'+String(number).padStart(3,'0')+'.webp';
  await image.decode();
  const k = image.naturalWidth / 1320;
  const crop = document.createElement('canvas');
  crop.width = Math.round(span*k);
  crop.height = Math.round((bottom-top)*k);
  crop.getContext('2d').drawImage(image,left*k,top*k,crop.width,crop.height,0,0,crop.width,crop.height);
  crop.setAttribute('aria-label','原卷第 '+number+' 页');
  return crop;
}

export async function exportPdf(items, {title, labels, answers, single, notes, itemName, onProgress}) {
  const canvas = document.createElement('canvas');
  const resolution = 3;
  canvas.width = pageWidth*resolution;
  canvas.height = pageHeight*resolution;
  const ctx = canvas.getContext('2d',{alpha:false});
  ctx.scale(resolution,resolution);
  ctx.imageSmoothingQuality = 'high';
  const pages = [], bookmarks = [];
  const green = '#104437', gold = '#ae852f', muted = '#54675e';
  const sans = '"Microsoft YaHei", "PingFang SC", sans-serif';
  const serif = 'Georgia, "Songti SC", SimSun, serif';
  const right = pageWidth-margin;
  const pad = n=>String(n).padStart(2,'0');
  let y, index=0;
  function line(x1,x2,at,color,weight=.6) {
    ctx.fillStyle=color;
    ctx.fillRect(x1,at,x2-x1,weight);
  }
  function label(s,x,at,size,color=green,face=sans,bold=false,align='left') {
    ctx.fillStyle=color;
    ctx.font=(bold?'bold ':'')+size+'px '+face;
    ctx.textAlign=align;
    ctx.fillText(s,x,at);
  }
  function start() {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,pageWidth,pageHeight);
    ctx.beginPath();
    ctx.moveTo(margin,40);
    for (const [x,t] of [[4,40],[4,30],[11,30],[11,40],[18,40],[18,30],[25,30]]) ctx.lineTo(margin+x,t);
    ctx.lineWidth=1.6; ctx.strokeStyle=green; ctx.stroke();
    label('东南大学  828',margin+34,39,11,green,sans,true);
    label('电子技术基础',margin+125,39,9,muted);
    label(title,right,39,13,green,serif,true,'right');
    line(margin,right,51,green,.8);
    line(margin,margin+25,51,gold,1.6);
    line(margin,right,800,'#acc1b6');
    label('YMHZ',margin,818,9,green,serif,true);
    label('止于至善',margin+42,818,8.5,muted);
    label('复习日期      ____  /  ____  /  ____',pageWidth/2,818,8.5,muted,sans,false,'center');
    label('P.  '+pad(pages.length+1),right,818,10,green,serif,true,'right');
    y=66;
  }
  async function flush() {
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
    if(!jpeg) throw Error('PDF 页面生成失败');
    pages.push(jpeg);
  }
  function subtitle(row) { return labels?.get(row.year+'-'+row.num); }
  function heading(continued=false) {
    const row=items[index], nums=[...new Set(row.q.map(c=>c[0]))];
    label(pad(index+1),margin,y+16,20,green,serif,true);
    label('/  '+pad(items.length),margin+30,y+15,10,muted,serif);
    label(itemName(row)+(continued?'（续）':''),margin+68,y+15,14,green,sans,true);
    if (subtitle(row)) label(subtitle(row),margin+217,y+14,9,muted);
    label('原卷第 '+nums.join('、')+' 页',right,y+14,9,muted,sans,false,'right');
    y+=28;
  }
  async function more() { await flush(); start(); heading(true); }
  async function draw(crops, caption='') {
    const images=[];
    for(const crop of crops) images.push(await cropImage(crop));
    const room=bottom-y-(caption?24:0);
    const fullHeight=images.reduce((sum,c)=>sum+c.height*width/c.width,0);
    // Keep the whole question together, including diagrams continued on a later scan.
    const ratio=caption ? 1 : Math.min(1,room/fullHeight);
    for(const [n,img] of images.entries()){
      const w=Math.min(width*ratio,(bottom-122)*img.width/img.height);
      const h=w*img.height/img.width;
      const first=caption && !n;
      if(y+h+(first?24:0)>bottom+.01) await more();
      if(first){label(caption,margin,y+14,11,green,sans,true);y+=24;}
      ctx.drawImage(img,(pageWidth-w)/2,y,w,h);
      y+=h;
    }
    y+=8;
  }
  async function note(value) {
    if (y+46>bottom) await more();
    label('复盘笔记',margin,y+14,11,green,sans,true); y+=24;
    for(const paragraph of value.split('\n')){
      let buffer='';
      for(const c of paragraph+'\n'){
        ctx.font='11px '+sans;
        if (c==='\n'||ctx.measureText(buffer+c).width>width) {
          if(y+18>bottom) await more();
          label(buffer,margin,y+12,11,muted); y+=18;
          buffer='';
        }
        if(c!=='\n') buffer+=c;
      }
    }
  }
  function workspace() {
    if(y+65>bottom) return;
    y+=18;
    label('作答区',margin,y,10,green,sans,true);
    line(margin+42,right-128,y-4,'#ccd6ce');
    for(const [i,s] of ['待复习','已掌握'].entries()){
      const x=right-106+i*60;
      ctx.strokeStyle='#658276';ctx.lineWidth=.65;ctx.strokeRect(x,y-7,7,7);
      label(s,x+12,y,9,muted);
    }
    ctx.fillStyle='#c9d6ce';
    for(let t=y+20;t<bottom-3;t+=14.17)
      for(let x=margin;x<=right;x+=14.17) ctx.fillRect(x,t,.91,.91);
  }
  start();
  for(const [i,item] of items.entries()){
    index=i;
    const full=item.q.reduce((s,[,a,b])=>s+(b-a)*width/1170,0);
    if(i && (single || y+42+full>bottom)){await flush();start();}
    bookmarks.push({caption:[itemName(item),subtitle(item)].filter(Boolean).join('  ·  '),page:pages.length});
    heading();
    await draw(item.q);
    if(title==='555 定时器' && item.year===2026 && item.num===1) {
      const diagram=await cropImage(pinDiagram);
      const w=178,h=w*diagram.height/diagram.width;
      if(y+h>bottom) await more();
      label('第（1）问  ·  555 内部框图与引脚',margin,y+h/2-6,11,green,sans,true);
      label(pinCaption,margin,y+h/2+14,9,muted);
      ctx.drawImage(diagram,right-w-22,y,w,h);
      y+=h+8;
    }
    if(answers && item.a?.length) await draw(item.a,'原卷解析');
    if(notes[i]) await note(notes[i]);
    if(single && !(answers && item.a?.length)) workspace();
    y+=12;
    onProgress(i+1,items.length);
  }
  await flush();
  return pdfDocument(pages,canvas.width,canvas.height,bookmarks);
}
