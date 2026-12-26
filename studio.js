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

const Studio=(()=>{
  const icon=(name,size=18)=>`<svg class="sym" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;
  const ui=document.documentElement;
  let classic=(new URLSearchParams(location.search).get('ui')||localStorage.getItem('studio.skin'))==='classic';
  let custom=false, spinning=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let model,resize,animation,previous,token=0;
  localStorage.setItem("studio.skin",classic?"classic":"studio");
  const isGallery=()=>!classic&&!custom;
  const choices={C2:['乙酸酯水解',4,9],C4:['丁酸酯水解',5,10],C8:['辛酸酯水解',7,9],AroQ:['分支酸变位',10,9]};
  const label={1:'FlaskConical','2A':'BookOpen','2B':'Box',3:'ScanLine',4:'ChartNoAxesColumn',5:'FileDown',6:'Beaker'};
  const shortcuts=[['3','ScanLine','规则审核'],['4','ChartNoAxesColumn','评分排名'],['6','FlaskConical','实验反馈']];
  const minMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const transition=(node,distance=8)=>{
    if(!node||minMotion()||classic)return;
    node.getAnimations().forEach(effect=>effect.cancel());
    node.animate([{opacity:.35,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],
      {duration:390,easing:'cubic-bezier(.2,.74,.21,1)'});
  };
  function applySkin(){
    ui.classList.toggle('studio',!classic);
    ui.classList.toggle('classic',classic);
    document.querySelectorAll('.skin button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===(classic?'classic':'studio'))));
    for(const [q,name,title] of [['#reload','RefreshCw','刷新'],['#goHome','Grid2x2','工作台'],['[data-action=download-setup]','Settings2','下载工具'],['[data-action=trash-open]','Trash2','回收站']]){
      const b=document.querySelector(q);
      b.innerHTML=classic?title:icon(name)+(q==='#goHome'?title:'');
      b.title=title;b.setAttribute('aria-label',title);
    }
  }
  applySkin();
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
        <div class="scene" id="scene"><div class="orbit"></div><div id="molecule" role="img" aria-label="可旋转的三维参考复合物"></div>
          <div class="scene-ref"><b></b><span id="structureName"></span></div>
          <span class="scene-hint">${icon('Rotate3d',17)} 拖动旋转 · 滚轮缩放</span>
          <button class="spin" data-action="spin" aria-label="旋转控制"></button>
        </div>
        <div class="description" id="description">${description()}</div>
        <div class="shortcut"><span>快速查看</span>${shortcuts.map(([id,i,t])=>`<button data-action="demo-ready" data-id="${id}">${icon(i,18)}${t}${icon('ChevronRight',15)}</button>`).join('')}</div>
      </section>
      <div class="gallery-note">${icon('Layers3',16)} 评分采用 0.2.1 归档结果。检索、预测进度与实验反馈为演示。任务保存在本机浏览器。</div>
    </div>`;
    return hero('新建筛选任务','','可直接填入示例，或替换候选序列体验任务输入。')
      +section('演示数据集',`<div class="actions">${Object.keys(choices).map(id=>btn(id+' · '+choices[id][0],'dataset',id,{kind:'ghost',pressed:id===k})).join('')}</div>
      <small>${Demo.cases[k].count.toLocaleString('en-US')} 条候选 · ${choices[k][1]} 篇文献 · ${choices[k][2]} 条核心规则　<a download href="demo/${k}/candidates.fasta">下载 FASTA</a></small>
      <div class="actions">${btn('填入示例','demo-fill')}${shortcuts.map(([id,,title])=>btn(title,'demo-ready',id,{kind:'ghost'})).join('')}${classic?'':btn('返回工作台','home','',{kind:'ghost'})}</div>
      <small>自定义输入沿用所选案例的归档结构与证据，仅演示流程。</small>`,'demo-intro');
  }
  function clear(){
    token++;resize?.disconnect();cancelAnimationFrame(animation);model?.destroy?.();model=null;
  }
  function spin(){
    cancelAnimationFrame(animation);
    const control=el('scene')?.querySelector('.spin');if(!control)return;
    control.innerHTML=icon(spinning?'Pause':'Play',16);
    control.title=spinning?'暂停旋转':'自动旋转';
    control.setAttribute('aria-label',control.title);
    let last=performance.now();
    function draw(time){
      if(!model||!spinning)return;
      if(time-last>=32&&!document.hidden){model.rotate(Math.min(time-last,75)*.006,'y');last=time;}
      animation=requestAnimationFrame(draw);
    }
    if(spinning&&model)animation=requestAnimationFrame(draw);
  }
  async function showcase(){
    const k=Demo.key,c=Demo.cases[k],myToken=++token;
    const canvas=el('molecule');
    if(!canvas)return;
    ui.dataset.case=k;
    el('structureName').textContent=c.ref+' · 参考复合物';
    const scene=el('scene');
    scene.classList.add('loading');
    const res=await fetch(Demo.path(k,c.ref));const cif=await res.text();
    if(token!==myToken||!canvas.isConnected)return;
    if(!res.ok)throw Error('参考结构文件不可用。');
    if(!model){
      model=window.$3Dmol.createViewer(canvas,{backgroundAlpha:0,backgroundColor:'#eff6ff',antialias:true,autoDestroy:false});
      model.setBackgroundColor('#ebf5ff',0);
      resize=new ResizeObserver(()=>{if(model){model.resize();model.render();}});
      resize.observe(canvas);
      canvas.addEventListener('pointerdown',()=>{spinning=false;spin();},{capture:true});
    }
    model.clear();model.addModel(cif,'cif');
    const palette={C2:['#2654d9','#3e84ff','#48cbe7','#2457cd'],C4:['#007f9a','#19afaa','#55d9c0','#158dc2'],
      C8:['#7151d4','#9871fb','#678dff','#9badff'],AroQ:['#e56942','#f99936','#3575da','#2ac2d5']}[k];
    const colorfunc=a=>palette[k==='AroQ'?(a.chain==='B'?2:0)+(Number(a.resi)>55?1:0):Math.min(3,Math.floor(Number(a.resi)/46))];
    model.setStyle({hetflag:false},{cartoon:{colorfunc,style:'oval',thickness:.55,arrows:true}});
    model.setStyle({hetflag:true},{stick:{radius:.27,colorscheme:'orangeCarbon'},sphere:{scale:.26,colorscheme:'orangeCarbon'}});
    model.zoomTo();model.rotate({C2:22,C4:86,C8:140,AroQ:65}[k],'y');model.rotate(-18,'x');
    model.zoom(k==='AroQ'?1.10:1.14);model.render();
    scene.classList.remove('loading');transition(canvas,4);spin();
  }
  function showModel(){
    showcase().catch(()=>{const box=el('molecule');if(box){box.innerHTML=`<img class="fallback" src="demo/${Demo.cases[Demo.key].cid}.svg" alt="底物结构式">`;
      el('scene').classList.remove('loading');el('structureName').textContent='底物二维结构 · WebGL 未就绪';el('scene').querySelector('.spin').hidden=true;}});
  }
  let previousPapers=new Set();
  function before(){
    if(!classic&&current==='2A')previousPapers=new Set([...document.querySelectorAll('.paper-choice')].map(e=>e.value));
    clear();
    ui.classList.toggle('creating',!run);
    ui.dataset.case=run?.key||Demo.key;
  }
  function after(same){
    if(!classic){
      document.querySelectorAll('#steps button').forEach(b=>{b.querySelector('.step-no').innerHTML=icon(label[b.dataset.id]);});
      if(run)el('runContext').insertAdjacentHTML('afterbegin',`<span class="case-tag">${run.key} · ${choices[run.key][0]}</span>`);
      if(!same||previous!==current)transition(el('content'));
      if(current==='2A'&&same)for(const paper of document.querySelectorAll('.paper-choice')){
        if(!previousPapers.has(paper.value))transition(paper.closest('.lit-card'),15);
      }
      if(el('molecule'))showModel();
    }
    previous=current;
  }
  function route(query){
    const url=new URL(query,location.href);
    url.searchParams.set('ui',classic?'classic':'studio');
    history.replaceState(null,'',url);
  }
  const instant=new Set(['dataset','skin','spin']);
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
    skin(id){
      if(busy||classic===(id==='classic'))return;
      classic=id==='classic';localStorage.setItem('studio.skin',id);
      route(location.href);
      applySkin();
      if(run){before();navigation();after(false);window.dispatchEvent(new Event('resize'));return;}
      custom=false;render();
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
  function digest(p){
    const dialog=el('viewer');el('readerTitle').textContent=p.title;
    el('pdf').hidden=true;el('readerText').hidden=false;el('pdfLink').hidden=false;el('pdfLink').href=paperUrl(p);
    el('readerText').innerHTML=section('归档证据',text(p.research_summary)+claims().filter(e=>e.paper_id===p.id).map(e=>text('原文第 '+e.page+' 页 · '+e.claim)).join(''));
    if(!dialog.open)dialog.showModal();
  }
  return {instant,route,actions:handlers,before,after,home,isGallery,digest};
})();
