'use strict';
// Lucide icons, see vendor/lucide-LICENSE.txt
const shapes={
 "Plus": '<path d="M12 5v14M5 12h14"/>',
 "Upload": '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
 "ArrowRight": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>",
 "Check": "<path d=\"M20 6 9 17l-5-5\"/>",
 "RefreshCw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
 "Download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>",
 "Settings2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>",
 "Trash2": "<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>",
 "FlaskConical": "<path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\"/><path d=\"M6.453 15h11.094\"/><path d=\"M8.5 2h7\"/>",
 "BookOpen": "<path d=\"M12 7v14\"/><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\"/>",
 "Box": "<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\"/><path d=\"m3.3 7 8.7 5 8.7-5\"/><path d=\"M12 22V12\"/>",
 "ScanLine": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M7 12h10\"/>",
 "ChartNoAxesColumn": "<path d=\"M5 21v-6\"/><path d=\"M12 21V3\"/><path d=\"M19 21V9\"/>",
 "FileDown": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M12 18v-6\"/><path d=\"m9 15 3 3 3-3\"/>",
 "Beaker": "<path d=\"M4.5 3h15\"/><path d=\"M6 3v16a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3\"/><path d=\"M6 14h12\"/>",
 "Layers3": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"/><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"/><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"/>",
 "Grid2x2": "<path d=\"M12 3v18\"/><path d=\"M3 12h18\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>",
 "SlidersHorizontal": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
};

// Public PDFs use the published editions credited in demo/articles/README.md.
// Only catalogued public URLs may use a remote reader. Uploads stay in this browser.
const PaperLibrary=(()=>{
  const links=new Map();
  const db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('EnzymeScreen.documents',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'key'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  }).catch(()=>null);
  function attach({key,file}){
    if(links.has(key))URL.revokeObjectURL(links.get(key));
    links.set(key,URL.createObjectURL(file));
  }
  const ready=db.then(store=>store&&new Promise(resolve=>{
    const req=store.transaction('papers').objectStore('papers').getAll();
    req.onsuccess=()=>{req.result.forEach(attach);resolve();};
    req.onerror=()=>resolve();
  }));
  function canDownload(p){
    return !!(links.has(p.pdf)||p.edition||(!p.localOnly&&!p.unverified&&p.reader&&p.pdfUrl?.startsWith('https://')));
  }
  function source(p){
    const url=links.get(p.pdf)||(p.edition?'demo/articles/'+p.edition+'.pdf':'');
    const asset=url||(!p.localOnly&&!p.unverified&&onlineSource(p));
    if(!asset)return {download_status:'missing'};
    const full=canDownload(p);
    return {asset,local_url:url,reading:{status:full?'read':'metadata'},download_status:full?'downloaded':'metadata'};
  }
  const readable=p=>p?.download_status==='downloaded'&&!!p.asset;
  const directFiles=new Map();
  async function pdfBytes(p){
    const res=await fetch(p.local_url||p.pdfUrl,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error('无法获取 '+p.title);
    const bytes=new Uint8Array(await res.arrayBuffer());
    if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-'||await hash(bytes)!==p.pdf)throw Error('PDF 校验失败 · '+p.title);
    return bytes;
  }
  async function forReader(p){
    if(!readable(p))throw Error('请先下载文献。');
    const paper={...p};
    if(!paper.local_url&&p.reader==='direct'){
      if(!directFiles.has(p.pdf)){
        note('正在加载 PDF…',false,true);
        try{
          const bytes=await pdfBytes(p);
          directFiles.set(p.pdf,URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})));
        }catch{return paper;}
      }
      paper.local_url=directFiles.get(p.pdf);
    }
    return paper;
  }
  function toolbar(){
    return `<div class="paper-import"><button class="ghost" data-action="paper-add">${Studio.icon('Plus',16)} 补充文献</button>
      ${run.collection?.phase==='ready'?btn('下载所选文献包','paper-export','',{kind:'ghost',disabled:!checkedPapers().size}):''}
      ${links.size?`<button class="link-like" data-action="paper-forget">清除已导入的 ${links.size} 篇</button>`:''}</div>`;
  }
  async function downloadSelection(){
    const chosen=checkedPapers(),items=paperCatalog().filter(p=>chosen.has(p.id));
    if(!items.length)throw Error('请先勾选文献。');
    const zip=new JSZip(),list=[],name=run.key;
    let count=0;
    for(const p of items){
      const entry=[p.authors,p.journal,p.year,p.doi].filter(Boolean).join(' · ');
      let link='';
      if(p.local_url||p.reader==='direct'){
        const file=p.id+'.pdf';
        const bytes=p.local_url?await pdfBytes(p):await pdfBytes(p).catch(()=>null);
        if(bytes){
          zip.file(file,bytes);count++;link=`<a href="${h(file)}">阅读PDF</a>`;
        }
      }
      if(!link&&readable(p)&&p.pdfUrl)link=external('阅读PDF',p.pdfUrl);
      const record=publicationUrl(p);
      const license=p.ccBy?' · '+external('CC BY '+p.ccBy,'https://creativecommons.org/licenses/by/'+p.ccBy+'/'):'';
      list.push(`<li><b>${h(p.title)}</b><br>${record?external(entry,record):h(entry)}${license}${link?'<br>'+link:''}</li>`);
    }
    zip.file('index.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name} · 文献</title><style>body{max-width:54rem;margin:3rem auto;padding:1rem;font:16px/1.6 system-ui;color:#152239}li{margin-bottom:1.2rem}a{color:#1465e8}</style><h1>${name} · 文献</h1><ol>${list.join('')}</ol></html>`);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(await zip.generateAsync({type:'blob'}));a.download=name+'-文献.zip';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    return `已打包 ${count} 份 PDF 和 ${items.length} 条文献索引。`;
  }
  async function commit(items){
    const store=await db;
    if(!store)throw Error('浏览器未允许保存上传的文献，请启用站点存储。');
    await new Promise((resolve,reject)=>{
      const tx=store.transaction('papers','readwrite'),table=tx.objectStore('papers');
      if(items)items.forEach(item=>table.put(item));else table.clear();
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(Error('未能保存文献，请检查浏览器可用存储空间。'));
    });
    if(items)items.forEach(attach);
    else {links.forEach(link=>URL.revokeObjectURL(link));links.clear();}
    if(run){
      paperActive=null;paperFull=false;paperFrames.clear();el('paperFrames').replaceChildren();
      run=await rpc('get_run');
    }
    render();
  }
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  async function ingest(files,addNew){
    if(!files.length)return;
    if(files.reduce((n,f)=>n+f.size,0)>60000000)throw Error('一次导入上限为 60 MB。');
    const library=await index();
    const known=new Set(library.map(c=>c.pdf).filter(Boolean));
    let supplement;
    const items=new Map();
    let skipped=0;
    async function add(bytes,expected){
      if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('文件不是有效的 PDF。');
      const key=await hash(bytes);
      if(expected&&expected!==key)throw Error('文献包校验失败，请重新选择原始文献包。');
      if(addNew){
        const existing=library.find(p=>p.pdf===key)||paperCatalog().find(p=>p.pdf===key);
        supplement=existing||{id:'local-'+key.slice(0,20),title:files[0].name.replace(/\.pdf$/i,''),pdf:key,localOnly:true};
        known.add(key);
      }
      if(known.has(key))items.set(key,{key,file:new Blob([bytes],{type:'application/pdf'})});else skipped++;
    }
    for(const f of files){
      if(/\.zip$/i.test(f.name)&&!addNew){
        const zip=await JSZip.loadAsync(f);
        for(const key of known){
          const item=zip.file(key+'.pdf')||zip.file(library.find(p=>p.pdf===key)?.id+'.pdf');
          if(item){
            if(item._data.uncompressedSize>60000000)throw Error('单篇文件过大。');
            await add(await item.async('uint8array'),key);
          }
        }
      }else await add(new Uint8Array(await f.arrayBuffer()));
    }
    if(!items.size)throw Error('未匹配到已有文献，可在「补充文献」中单独上传 PDF。');
    await commit([...items.values()]);
    if(supplement)await includePaper(supplement,true);
    return `已在此浏览器保存 ${items.size} 篇全文。${skipped?'未匹配 '+skipped+' 篇。':''}`;
  }
  function choose(addNew){
    el('paperAdd').close();
    const input=el('paperFiles');
    input.value='';input.multiple=!addNew;input.accept=addNew?'.pdf':'.pdf,.zip';
    input.onchange=()=>{const files=[...input.files];input.value='';void act(()=>ingest(files,addNew),'正在核验文献…');};
    input.click();
  }
  async function forget(){
    if(confirm('仅清除当前浏览器内导入的 PDF，保留任务及磁盘上的原件。继续吗？')){
      await commit(null);return '已清除导入的 PDF。';
    }
  }
  let indexPromise,matches=[];
  async function index(){
    if(!indexPromise)indexPromise=Promise.all(Object.keys(Demo.cases).map(async k=>{
      const get=async file=>{
        const response=await fetch('demo/'+k+'/'+file+'.json?v=9');
        if(!response.ok)throw Error('文献索引暂不可用。');
        return response.json();
      };
      const [task,related]=await Promise.all([get('task'),get('related')]);
      return [...task.papers,...related];
    })).then(sets=>sets.flat())
       .catch(error=>{indexPromise=null;throw error;});
    return indexPromise;
  }
  const normalize=s=>String(s||'').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
  async function find(form){
    const q=field(form,'q').value.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,'');
    const out=el('supplementMatches'),needle=normalize(q);
    if(needle.length<3){out.textContent='请至少输入三个字符。';return;}
    out.innerHTML='<span class="activity">正在检索文献…</span>';
    const doi=/^10\.\d{4,9}\/\S+$/i.test(q);
    try{
      // Keep all archived editions for import. Prefer this task's copy in search.
      const records=[...new Map([...(await index()),...paperCatalog()].map(p=>[p.id,p])).values()];
      matches=records.filter(p=>doi?p.doi?.toLowerCase()===q.toLowerCase():normalize(p.title).includes(needle));
      if(!matches.length){
        matches=[{id:'extra-'+(await hash(new TextEncoder().encode(needle))).slice(0,20),title:q,doi:doi?q:'',unverified:true}];
      }
      out.innerHTML=matches.slice(0,12).map((p,i)=>{
        const existing=paperCatalog().find(t=>t.id===p.id);
        const pending=existing?.download_status==='downloading';
        const label=readable(existing)?'阅读PDF':pending?'下载中':canDownload(p)?'下载':existing?'查看题录':'加入题录';
        return `<article class="subbox stack"><strong>${h(p.title)}</strong>
          <div class="row between"><small>${p.unverified?'未收录 · 题录待核对':h([p.journal,p.year,p.doi].filter(Boolean).join(' · '))}</small>
          ${btn(label,'paper-include',i,{kind:'ghost',disabled:pending})}</div></article>`;
      }).join('');
    }catch(error){out.textContent=error.message;}
  }
  async function includePaper(p,uploaded=false){
    const existing=paperById(p.id);
    const download=!uploaded&&!readable(existing)&&canDownload(p);
    let paper;
    if(!existing||uploaded&&!readable(existing)){
      paper={...p,recommended:!!existing?.recommended};
      if(!paper.recommended){delete paper.reason;delete paper.page;}
    }
    if(paper||download)run=await rpc('supplement',{paper,downloadId:download?p.id:null});
    el('paperAdd').close();el('supplementMatches').replaceChildren();
    render();
    const row=paperById(p.id);
    if(!download&&readable(row))return openPaperFile(row);
    el('choose-'+p.id)?.closest('.lit-card')?.scrollIntoView({block:'center'});
  }
  const actions={
    'paper-add'(){el('findPaper').reset();el('supplementMatches').replaceChildren();el('paperAdd').showModal();},
    'paper-cancel'(){el('paperAdd').close();},
    'paper-new-file'(){choose(true);},
    'paper-bundle'(){choose(false);},
    'paper-export':downloadSelection,
    'paper-include'(id){return includePaper(matches[id]);},
    'download-paper'(id){return includePaper(paperById(id));}
  };
  return {source,canDownload,readable,forReader,ready,toolbar,forget,actions,find};
})();

const Studio=(()=>{
  const icon=(name,size=18)=>`<svg class="sym" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;
  const ui=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let model,animation,displayed,visible=false,token=0;
  const pointers=new Set();
  let lastQuery=location.search,params=new URLSearchParams(lastQuery);
  const isGallery=()=>!run&&params.has('examples');
  const isInput=()=>!run&&params.has('case');
  const label={1:'FlaskConical','2A':'BookOpen','2B':'Box',3:'ScanLine',4:'ChartNoAxesColumn',5:'FileDown',6:'Beaker'};
  const transition=(node,distance=8)=>{
    if(!node||reduced.matches)return;
    node.getAnimations().forEach(effect=>effect.cancel());
    node.animate([{opacity:.35,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],
      {duration:390,easing:'cubic-bezier(.2,.74,.21,1)'});
  };
  function setupHeader(){
    for(const [q,name,title] of [['#reload','RefreshCw','刷新'],['#goHome','Plus','新建任务'],['#examples','Grid2x2','示例'],['[data-action=download-setup]','Settings2','下载工具'],['[data-action=trash-open]','Trash2','回收站']]){
      const b=document.querySelector(q);
      b.innerHTML=icon(name)+(['#goHome','#examples'].includes(q)?title:'');
      b.title=title;b.setAttribute('aria-label',title);
    }
  }
  setupHeader();
  function picker(){
    return `<div class="dataset-list" role="group" aria-label="选择数据集">${Object.entries(Demo.cases).map(([k,c])=>
      `<button type="button" data-action="dataset" data-id="${k}" aria-pressed="${Demo.key===k}" class="dataset" title="${c.name}">
        <span class="dataset-line"><b>${k}</b><span>${c.protein}</span><i>${icon('Check',14)}</i></span>
        <span class="dataset-chem"><img src="demo/${c.cid}.svg" alt="${c.name}结构式">${c.partner?'<span>+&nbsp; '+c.partner+'</span>':''}</span>
        <span class="dataset-foot"><strong>${c.label}</strong><small>${c.count.toLocaleString('en-US')} 条</small></span>
      </button>`).join('')}</div>`;
  }
  function description(){
    const k=Demo.key,c=Demo.cases[k];
    return `<div class="eyeline"><span>${c.protein}</span><b></b> EC ${c.ec}</div>
      <h2>${c.title}</h2>
      <p class="formula-line">${c.equation.replace('→','<span>⟶</span>')}</p>
      <div class="case-numbers">${[[c.count,'候选蛋白'],[c.papers,'入选文献'],[c.groups,'核心规则']].map(([n,t])=>`<div><b>${n.toLocaleString('en-US')}</b><span>${t}</span></div>`).join('')}</div>
      <div class="actions primary-choice"><button data-action="custom">查看输入 ${icon('ArrowRight',18)}</button></div>`;
  }
  function home(){
    if(!isGallery())return taskInput(isInput());
    return `<div class="gallery">
      <div class="gallery-top"><h2>选择示例</h2></div>
      ${picker()}
      <section class="showcase"><div class="description" id="description">${description()}</div></section>
    </div>`;
  }
  // Reuse one WebGL canvas through polling renders and step changes.
  const scene=document.createElement('div');
  scene.className='scene';scene.id='scene';
  scene.innerHTML=`<div class="orbit"></div><div id="molecule" role="img" aria-label="可旋转的三维参考复合物"></div>
          <div class="scene-ref"><b></b><span id="structureName"></span></div>`;
  const canvas=scene.querySelector('#molecule');
  const caption=scene.querySelector('#structureName');
  function spin(){
    cancelAnimationFrame(animation);
    const live=!pointers.size&&visible&&!document.hidden&&model&&scene.isConnected;
    scene.classList.toggle('spinning',!!live);
    if(!live)return;
    let last=performance.now();
    function draw(time){
      if(time-last>=32){model.rotate(Math.min(time-last,75)*.006,'y');last=time;}
      animation=requestAnimationFrame(draw);
    }
    animation=requestAnimationFrame(draw);
  }
  canvas.addEventListener('pointerdown',e=>{
    pointers.add(e.pointerId);
    spin();
  },true);
  function release(e){
    if(pointers.delete(e.pointerId)&&!pointers.size)spin();
  }
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,release,true);
  window.addEventListener('blur',()=>{pointers.clear();spin();});
  new ResizeObserver(()=>{
    if(model&&canvas.clientWidth&&canvas.clientHeight){model.resize();model.render();}
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;spin();
  }).observe(scene);
  document.addEventListener('visibilitychange',spin);
  async function showcase(ref,state){
    const k=Demo.key,identity=Demo.path(k,ref,state);
    ui.dataset.case=k;
    const badge=el('coverRef');
    if(badge)badge.textContent=ref;
    if(displayed===identity){spin();return;}
    const myToken=++token;
    displayed=identity;
    caption.textContent=ref+' · 参考复合物';
    scene.classList.add('loading');
    const res=await fetch(identity);
    if(!res.ok)throw Error('未读取参考结构');
    const cif=await res.text();
    if(token!==myToken)return;
    if(!model){
      canvas.replaceChildren();
      model=window.$3Dmol.createViewer(canvas,{backgroundAlpha:0,backgroundColor:'#eff6ff',antialias:true,autoDestroy:false});
      model.setBackgroundColor('#ebf5ff',0);
    }
    model.clear();model.addModel(cif,'cif');
    const palette={NIT:['#2654d9','#3e84ff','#48cbe7','#2457cd'],AmDH:['#007f9a','#19afaa','#55d9c0','#158dc2'],
      GH1:['#7151d4','#9871fb','#678dff','#9badff'],IRED:['#e56942','#f99936','#3575da','#2ac2d5']}[k];
    const length=Math.max(...model.getModel().selectedAtoms({atom:'CA'}).map(a=>Number(a.resi)),1);
    const colorfunc=a=>palette[Math.min(3,Math.floor((Number(a.resi)-1)*4/length))];
    model.setStyle({hetflag:false},{cartoon:{colorfunc,style:'oval',thickness:.55,arrows:true}});
    model.setStyle({hetflag:true},{stick:{radius:.27,colorscheme:'orangeCarbon'},sphere:{scale:.26,colorscheme:'orangeCarbon'}});
    model.zoomTo();model.rotate({NIT:22,AmDH:86,GH1:140,IRED:65}[k],'y');model.rotate(-18,'x');
    model.zoom(1.08);model.render();
    scene.classList.remove('loading');transition(canvas,4);spin();
  }
  function showModel(ref=Demo.cases[Demo.key].ref,state){
    const key=Demo.key;
    showcase(ref,state).catch(()=>{
      if(displayed!==Demo.path(key,ref,state))return;
      cancelAnimationFrame(animation);displayed=null;
      model?.destroy?.();model=null;
      canvas.innerHTML=`<img class="fallback" src="demo/${Demo.cases[key].cid}.svg" alt="底物结构式">`;
      scene.classList.remove('loading','spinning');caption.textContent='底物二维结构';
    });
  }
  let previousPapers=new Set();
  function before(){
    if(current==='2A')previousPapers=new Set([...document.querySelectorAll('.paper-choice')].map(e=>e.value));
    ui.classList.toggle('creating',!run);
    el('goHome').hidden=!run&&!isGallery()&&!isInput();
    el('examples').hidden=isGallery();
    el('reload').hidden=!run;
    ui.dataset.case=run?.key||Demo.key;
  }
  let lastStates=new Map();
  function cardStates(same){
    const state=stepState(current),next=new Map();
    const cards=document.querySelectorAll('#content :is(.box,.cover,.showcase,.dataset,.progress-block,.lit-card,.gpu,.exp-round),#steps button');
    cards.forEach((card,i)=>{
      let status=card.dataset.state||state;
      if(card.classList.contains('exp-round'))status='done';
      if(card.classList.contains('gpu'))status=stepState('2B');
      if(card.classList.contains('export-panel')&&exportState)status=exportState.phase==='ready'?'done':'active';
      if(current==='1'&&run&&run.brief_preparation.phase==='ready'&&card.matches('.box,.cover'))status='done';
      card.dataset.state=status;
      const key=card.id||card.dataset.id||card.querySelector('.paper-choice')?.id||String(i);
      next.set(key,status);
      if(!reduced.matches&&status==='done'&&(!same||lastStates.get(key)!==status)){
        card.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:340,easing:'ease-out'});
      }
    });
    lastStates=next;
  }
  function after(same){
    document.querySelectorAll('#steps button').forEach(b=>{b.querySelector('.step-no').innerHTML=icon(label[b.dataset.id]);});
    const key=Demo.key;
    if(run)el('runContext').insertAdjacentHTML('afterbegin',`<span class="case-tag">${key} · ${Demo.cases[key].label}</span>`);
    const heading=el('content').querySelector(run?'.hero,.entry-heading':'.showcase');
    if(heading){
      if(heading.classList.contains('showcase'))heading.prepend(scene);
      else {
        heading.classList.add('cover');
        if(heading.classList.contains('hero'))heading.insertAdjacentHTML('afterbegin',
          `<div class="cover-label">${key}<i></i>${Demo.cases[key].label}<i></i><span id="coverRef">${Demo.cases[key].ref}</span></div>`);
        heading.append(scene);
      }
      showModel(undefined,run&&current==='3'?referenceState:'');
    }else spin();
    cardStates(same);
    if(!same)transition(heading||el('content'));
    if(current==='2A'&&same)for(const paper of document.querySelectorAll('.paper-choice')){
      if(!previousPapers.has(paper.value))transition(paper.closest('.lit-card'),15);
    }
  }
  function navigateHistory(){
    if(location.search===lastQuery)return;
    if(!canLeave()){route(lastQuery,true);return;}
    loadLocation().catch(locationError);
  }
  function route(query,push=false){
    history[push?'pushState':'replaceState'](null,'',query);
    lastQuery=location.search;
    params=new URLSearchParams(lastQuery);
  }
  async function openCase(step,push=true){
    const created=await api('completed',{step});
    await refreshList();
    await openRun(created.id,step,{push});
  }
  function previewCase(k){
    if(!isGallery()||busy||Demo.key===k)return;
    Demo.select(k);
    document.querySelectorAll('.dataset').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===k)));
    el('description').innerHTML=description();
    transition(el('description'),6);
    showModel();
    route('?examples='+encodeURIComponent(k));
  }
  for(const event of ['pointerover','focusin'])document.addEventListener(event,e=>{
    const tile=e.target.closest('.dataset');
    if(tile&&e.pointerType!=='touch')previewCase(tile.dataset.id);
  });
  const canLeave=()=>!rulesDraft?.dirty||confirm('离开任务将放弃未保存的规则修改，继续吗？');
  async function leaveTask(page=''){
    if(!page&&!run&&!isGallery()&&!isInput())return;
    if(!canLeave())return;
    await openRun('','1',{page,push:!!page});
  }
  const handlers={
    dataset(k){
      Demo.select(k);
      route('?examples='+encodeURIComponent(k));
      return leaveTask('input');
    },
    home:()=>leaveTask(),
    examples:()=>leaveTask('examples'),
    custom:()=>leaveTask('input'),
    results:()=>openCase('5')
  };
  return {showModel,route,navigateHistory,canLeave,openCase,actions:handlers,before,after,home,icon};
})();
