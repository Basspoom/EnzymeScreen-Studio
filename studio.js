'use strict';
// Lucide icons, see vendor/lucide-LICENSE.txt
const shapes={
 "ArrowRight": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>",
 "ChevronRight": "<path d=\"m9 18 6-6-6-6\"/>",
 "Check": "<path d=\"M20 6 9 17l-5-5\"/>",
 "Rotate3d": "<path d=\"M16.466 7.5C15.643 4.237 13.952 2 12 2 9.239 2 7 6.477 7 12s2.239 10 5 10c.342 0 .677-.069 1-.2\"/><path d=\"m15.194 13.707 3.814 1.86-1.86 3.814\"/><path d=\"M19 15.57c-1.804.885-4.274 1.43-7 1.43-5.523 0-10-2.239-10-5s4.477-5 10-5c4.838 0 8.873 1.718 9.8 4\"/>",
 "Pause": "<rect x=\"14\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/><rect x=\"5\" y=\"3\" width=\"5\" height=\"18\" rx=\"1\"/>",
 "Play": "<path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\"/>",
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
// Other documents stay in this browser. Never send a selected file to the server.
const PaperLibrary=(()=>{
  const editions={
    '10.1007/s00253-016-7992-8':'PMC5320007',
    '10.1002/pro.70402':'PMC12720421',
    '10.1186/s13068-020-01742-8':'PMC7294632',
    '10.1371/journal.pone.0069125':'PMC3715468',
    '10.1074/jbc.273.11.6248':'JBC-273-6248'
  };
  const local=location.hostname==='127.0.0.1'&&location.port==='23615';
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
  function source(p){
    const edition=editions[p.doi];
    const url=links.get(p.pdf)||(edition?'demo/articles/'+edition+'.pdf':local?'papers/'+p.pdf+'.pdf':'');
    return {asset:p.pdf+'.pdf',local_url:url,digest:!url,reading:{status:'read'}};
  }
  function toolbar(){
    return `<div class="paper-import"><button class="ghost" data-action="paper-bundle">导入本机文献</button>
      <small>可选择已下载的 PDF 或文献包 ZIP，仅保存在此浏览器。</small>
      ${links.size?`<button class="link-like" data-action="paper-forget">清除本机导入的 ${links.size} 篇</button>`:''}</div>`;
  }
  async function commit(items){
    const store=await db;
    if(!store)throw Error('浏览器未允许保存本机文献，请启用站点存储。');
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
  async function ingest(files,paper,locator){
    if(!files.length)return;
    if(files.reduce((n,f)=>n+f.size,0)>60000000)throw Error('一次导入上限为 60 MB。');
    const catalogs=await Promise.all(Object.keys(Demo.cases).map(k=>fetch('demo/'+k+'/task.json').then(r=>r.json())));
    const known=new Set(catalogs.flatMap(c=>c.papers.map(p=>p.pdf)));
    const items=new Map();
    let skipped=0;
    async function add(bytes,expected){
      if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('文件不是有效的 PDF。');
      let key=await hash(bytes);
      if(expected&&expected!==key)throw Error('文献包校验失败，请重新选择原始文献包。');
      if(paper&&paper.pdf!==key){
        if(known.has(key))throw Error('此 PDF 属于另一篇文献。');
        if(!confirm('此文件与归档版本不同。确认对应这篇文章吗？页码可能不同。\n'+paper.title))return;
        key=paper.pdf;
      }
      if(known.has(key))items.set(key,{key,file:new Blob([bytes],{type:'application/pdf'})});else skipped++;
    }
    for(const f of files){
      if(!paper&&/\.zip$/i.test(f.name)){
        const zip=await JSZip.loadAsync(f);
        for(const key of known){
          const item=zip.file(key+'.pdf');
          if(item){
            if(item._data.uncompressedSize>60000000)throw Error('单篇文件过大。');
            await add(await item.async('uint8array'),key);
          }
        }
      }else await add(new Uint8Array(await f.arrayBuffer()));
    }
    if(!items.size)throw Error('没有匹配到归档文献。其他版本可在对应文章下选择“打开本机 PDF”。');
    await commit([...items.values()]);
    if(paper&&paperById(paper.id))openPaperFile(paperById(paper.id),locator);
    return `已在此浏览器保存 ${items.size} 篇全文。${skipped?'未匹配 '+skipped+' 篇。':''}`;
  }
  function choose(paper=null,locator={}){
    const input=el('paperFiles');
    input.value='';input.multiple=!paper;input.accept=paper?'.pdf':'.pdf,.zip';
    input.onchange=()=>{const files=[...input.files];input.value='';void act(()=>ingest(files,paper,locator),'正在核验本机文献…');};
    input.click();
  }
  async function forget(){
    if(confirm('仅清除当前浏览器内导入的 PDF，保留演示任务及磁盘上的原件。继续吗？')){
      await commit(null);return '已清除本机导入的 PDF。';
    }
  }
  return {source,ready,choose,toolbar,forget};
})();

const Studio=(()=>{
  const icon=(name,size=18)=>`<svg class="sym" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;
  const ui=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let custom=false,spinning=!reduced.matches;
  let model,animation,displayed,visible=false,token=0;
  const isGallery=()=>!custom;
  const choices={C2:['乙酸酯水解',4,9],C4:['丁酸酯水解',5,10],C8:['辛酸酯水解',7,9],AroQ:['分支酸变位',10,9]};
  const label={1:'FlaskConical','2A':'BookOpen','2B':'Box',3:'ScanLine',4:'ChartNoAxesColumn',5:'FileDown',6:'Beaker'};
  const shortcuts=[['3','ScanLine','规则审核'],['4','ChartNoAxesColumn','评分排名'],['6','FlaskConical','实验反馈']];
  const transition=(node,distance=8)=>{
    if(!node||reduced.matches)return;
    node.getAnimations().forEach(effect=>effect.cancel());
    node.animate([{opacity:.35,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],
      {duration:390,easing:'cubic-bezier(.2,.74,.21,1)'});
  };
  function setupHeader(){
    for(const [q,name,title] of [['#reload','RefreshCw','刷新'],['#goHome','Grid2x2','工作台'],['[data-action=download-setup]','Settings2','下载工具'],['[data-action=trash-open]','Trash2','回收站']]){
      const b=document.querySelector(q);
      b.innerHTML=icon(name)+(q==='#goHome'?title:'');
      b.title=title;b.setAttribute('aria-label',title);
    }
  }
  setupHeader();
  function picker(){
    return `<div class="dataset-list" role="group" aria-label="选择数据集">${Object.entries(Demo.cases).map(([k,c])=>
      `<button type="button" data-action="dataset" data-id="${k}" aria-pressed="${Demo.key===k}" class="dataset" title="${c.name}">
        <span class="dataset-line"><b>${k}</b><span>${c.protein}</span><i>${icon('Check',14)}</i></span>
        <img src="demo/${c.cid}.svg" alt="${c.name}结构式">
        <span class="dataset-foot"><strong>${choices[k][0]}</strong><small>${c.count.toLocaleString('en-US')} 条</small></span>
      </button>`).join('')}</div>`;
  }
  function description(){
    const k=Demo.key,c=Demo.cases[k],data=choices[k];
    return `<div class="eyeline"><span>${c.protein}</span><b></b> EC ${c.ec}</div>
      <h2>${c.name}${k==='AroQ'?'变位':'水解'}</h2>
      <p class="formula-line">${k==='AroQ'?'分支酸二阴离子 <span>⟶</span> 顺式预苯酸二阴离子':c.short[0]+'酸对硝基苯酯 + 水 <span>⟶</span> '+c.short[0]+'酸根 + 对硝基苯酚 + H⁺'}</p>
      <div class="case-numbers">${[[c.count,'候选蛋白'],[data[1],'入选文献'],[data[2],'核心规则']].map(([n,t])=>`<div><b>${n.toLocaleString('en-US')}</b><span>${t}</span></div>`).join('')}</div>
      <div class="actions primary-choice"><button data-action="start-case">开始完整演示 ${icon('ArrowRight',18)}</button>
        <button class="ghost" data-action="custom">${icon('SlidersHorizontal',16)} 编辑输入</button></div>`;
  }
  function home(){
    const k=Demo.key;
    if(isGallery())return `<div class="gallery">
      <div class="gallery-top"><h2>选择数据集</h2><a id="fastaLink" download href="demo/${k}/candidates.fasta">${icon('Download',16)} 下载候选 FASTA</a></div>
      ${picker()}
      <section class="showcase">
        <div class="description" id="description">${description()}</div>
        <div class="shortcut"><span>快速查看</span>${shortcuts.map(([id,i,t])=>`<button data-action="demo-ready" data-id="${id}">${icon(i,18)}${t}${icon('ChevronRight',15)}</button>`).join('')}</div>
      </section>
      <div class="gallery-note">${icon('Layers3',16)} 评分采用 0.2.1 归档结果。检索、预测进度与实验反馈为演示。任务保存在本机浏览器。</div>
    </div>`;
    return hero('新建筛选任务','','可直接填入示例，或替换候选序列体验任务输入。')
      +section('演示数据集',`<div class="actions">${Object.keys(choices).map(id=>btn(id+' · '+choices[id][0],'dataset',id,{kind:'ghost',pressed:id===k})).join('')}</div>
      <small>${Demo.cases[k].count.toLocaleString('en-US')} 条候选 · ${choices[k][1]} 篇文献 · ${choices[k][2]} 条核心规则　<a download href="demo/${k}/candidates.fasta">下载 FASTA</a></small>
      <div class="actions">${btn('填入示例','demo-fill')}${shortcuts.map(([id,,title])=>btn(title,'demo-ready',id,{kind:'ghost'})).join('')}${btn('返回工作台','home','',{kind:'ghost'})}</div>
      <small>自定义输入沿用所选案例的归档结构与证据，仅演示流程。</small>`,'demo-intro');
  }
  // Reuse one WebGL canvas through polling renders and step changes.
  const scene=document.createElement('div');
  scene.className='scene';scene.id='scene';
  scene.innerHTML=`<div class="orbit"></div><div id="molecule" role="img" aria-label="可旋转的三维参考复合物"></div>
          <div class="scene-ref"><b></b><span id="structureName"></span></div>
          <span class="scene-hint">${icon('Rotate3d',17)} 拖动旋转 · 滚轮缩放</span>
          <button class="spin" data-action="spin" aria-label="旋转控制"></button>
        `;
  const canvas=scene.querySelector('#molecule'),control=scene.querySelector('.spin');
  const caption=scene.querySelector('#structureName');
  function spin(){
    cancelAnimationFrame(animation);
    const live=spinning&&visible&&!document.hidden&&model&&scene.isConnected;
    scene.classList.toggle('spinning',!!live);
    control.innerHTML=icon(spinning?'Pause':'Play',16);
    control.title=spinning?'暂停旋转':'自动旋转';
    control.setAttribute('aria-label',control.title);
    if(!live)return;
    let last=performance.now();
    function draw(time){
      if(time-last>=32){model.rotate(Math.min(time-last,75)*.006,'y');last=time;}
      animation=requestAnimationFrame(draw);
    }
    animation=requestAnimationFrame(draw);
  }
  canvas.addEventListener('pointerdown',()=>{spinning=false;spin();},{capture:true});
  new ResizeObserver(()=>{
    if(model&&canvas.clientWidth&&canvas.clientHeight){model.resize();model.render();}
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;spin();
  }).observe(scene);
  document.addEventListener('visibilitychange',spin);
  reduced.addEventListener('change',()=>{spinning=!reduced.matches;spin();});
  async function showcase(){
    const k=Demo.key,c=Demo.cases[k];
    ui.dataset.case=k;
    if(displayed===k)return;
    const myToken=++token;
    displayed=k;
    caption.textContent=c.ref+' · 参考复合物';
    scene.classList.add('loading');
    const res=await fetch(Demo.path(k,c.ref));
    if(!res.ok)throw Error('未读取参考结构');
    const cif=await res.text();
    if(token!==myToken)return;
    if(!model){
      canvas.replaceChildren();
      model=window.$3Dmol.createViewer(canvas,{backgroundAlpha:0,backgroundColor:'#eff6ff',antialias:true,autoDestroy:false});
      model.setBackgroundColor('#ebf5ff',0);
    }
    model.clear();model.addModel(cif,'cif');
    const palette={C2:['#2654d9','#3e84ff','#48cbe7','#2457cd'],C4:['#007f9a','#19afaa','#55d9c0','#158dc2'],
      C8:['#7151d4','#9871fb','#678dff','#9badff'],AroQ:['#e56942','#f99936','#3575da','#2ac2d5']}[k];
    const colorfunc=a=>palette[k==='AroQ'?(a.chain==='B'?2:0)+(Number(a.resi)>55?1:0):Math.min(3,Math.floor(Number(a.resi)/46))];
    model.setStyle({hetflag:false},{cartoon:{colorfunc,style:'oval',thickness:.55,arrows:true}});
    model.setStyle({hetflag:true},{stick:{radius:.27,colorscheme:'orangeCarbon'},sphere:{scale:.26,colorscheme:'orangeCarbon'}});
    model.zoomTo();model.rotate({C2:22,C4:86,C8:140,AroQ:65}[k],'y');model.rotate(-18,'x');
    model.zoom(1.08);model.render();control.hidden=false;
    scene.classList.remove('loading');transition(canvas,4);spin();
  }
  function showModel(){
    const key=Demo.key;
    showcase().catch(()=>{
      if(key!==Demo.key)return;
      cancelAnimationFrame(animation);
      model?.destroy?.();model=null;
      canvas.innerHTML=`<img class="fallback" src="demo/${Demo.cases[key].cid}.svg" alt="底物结构式">`;
      scene.classList.remove('loading','spinning');caption.textContent='底物二维结构';control.hidden=true;
    });
  }
  let previousPapers=new Set();
  function before(){
    if(current==='2A')previousPapers=new Set([...document.querySelectorAll('.paper-choice')].map(e=>e.value));
    ui.classList.toggle('creating',!run);
    ui.dataset.case=run?.key||Demo.key;
  }
  function after(same){
    document.querySelectorAll('#steps button').forEach(b=>{b.querySelector('.step-no').innerHTML=icon(label[b.dataset.id]);});
    const key=Demo.key;
    if(run)el('runContext').insertAdjacentHTML('afterbegin',`<span class="case-tag">${key} · ${choices[key][0]}</span>`);
    const heading=el('content').querySelector('.showcase,.hero,.entry-heading');
    if(heading){
      if(heading.classList.contains('showcase'))heading.prepend(scene);
      else {
        heading.classList.add('cover');
        if(heading.classList.contains('hero'))heading.insertAdjacentHTML('afterbegin',
          `<div class="cover-label">${key}<i></i>${choices[key][0]}<i></i>${Demo.cases[key].ref}</div>`);
        heading.append(scene);
      }
      showModel();
    }
    if(!same)transition(heading||el('content'));
    if(current==='2A'&&same)for(const paper of document.querySelectorAll('.paper-choice')){
      if(!previousPapers.has(paper.value))transition(paper.closest('.lit-card'),15);
    }
  }
  function route(query){
    history.replaceState(null,'',query);
  }
  const instant=new Set(['dataset','spin']);
  const handlers={
    dataset(k){
      if(run||busy)return;
      if(Demo.key===k){if(!isGallery())void act(()=>Demo.fill());return;}
      Demo.select(k);
      if(!isGallery()){route('?case='+encodeURIComponent(k));render();void act(()=>Demo.fill());return;}
      document.querySelectorAll('.dataset').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===k)));
      el('description').innerHTML=description();transition(el('description'),6);
      el('fastaLink').href='demo/'+k+'/candidates.fasta';showModel();
      route('?case='+encodeURIComponent(k));
    },
    spin(){spinning=!spinning;spin();},
    async home(){
      if(rulesDraft?.dirty&&!confirm('离开任务将放弃未保存的规则修改，继续吗？'))return;
      custom=false;await openRun('');window.scrollTo(0,0);
    },
    async custom(){custom=true;render();await Demo.fill();window.scrollTo(0,0);},
    async 'start-case'(){
      const created=await api('start_case',{key:Demo.key});
      await refreshList();await openRun(created.id);window.scrollTo(0,0);
    }
  };
  function digest(p,locator){
    const dialog=el('viewer');el('readerTitle').textContent=p.title;
    el('pdf').hidden=true;el('readerText').hidden=false;el('pdfLink').hidden=false;el('pdfLink').href=paperUrl(p);
    el('readerText').innerHTML=section('归档证据',`<div class="row"><button id="bindPaper" type="button">打开本机 PDF</button><small>选择已下载的原文，可在此处阅读。</small></div>`+text(p.research_summary)+claims().filter(e=>e.paper_id===p.id).map(e=>text('原文第 '+e.page+' 页 · '+e.claim)).join(''));
    el('bindPaper').onclick=()=>{dialog.close();PaperLibrary.choose(p,locator);};
    if(!dialog.open)dialog.showModal();
  }
  return {instant,route,actions:handlers,before,after,home,isGallery,digest};
})();
