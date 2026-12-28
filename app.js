'use strict';

const el = id => document.getElementById(id);
const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const disabled = yes => yes ? ' disabled' : '';
const field = (form, name) => form?.elements.namedItem(name);
const val = (form, name) => field(form,name)?.value.trim() || '';
const list = value => Array.isArray(value) ? value : [];
const number = value => Number.isFinite(Number(value)) && value !== null && value !== '' ? Number(value) : null;
const display = value => Array.isArray(value) ? value.map(display).filter(Boolean).join(' · ') : value && typeof value === 'object' ? Object.values(value).map(display).filter(Boolean).join(' · ') : String(value ?? '');
const labels = {
  backend:{bioofold2:'BiooFold2',esmfold2:'ESMFold2',protenix:'Protenix',boltz2:'Boltz-2'},
  role:{substrate:'底物',product:'产物',cofactor:'辅因子',cosubstrate:'共底物',metal:'金属离子',solvent:'溶剂',other:'其他'},
  direction:{'':'未指定',forward:'正向',reverse:'逆向',reversible:'可逆'},
  origin:{experimental:'实验结构',predicted:'预测结构',unresolved:'待核实'},
  assembly:{monomer:'单体',homomer:'同源寡聚体',heteromer:'异源组装',unresolved:'待核实'},
  triage:{pending:'待初筛',selected:'纳入',excluded:'排除'},
  identity:{unverified:'待核验',matched:'匹配',mismatched:'不匹配'},
  reading:{pending:'待阅读',read:'已读',unreadable:'不可读',missing:'全文缺失'},
  kind:{reaction_observation:'反应观察',geometry_observation:'结构观察',residue_function:'残基功能',interpretation:'机理解读',experiment:'实验观察',author_hypothesis:'作者假设',agent_inference:'推断'},
  category:{catalysis:'催化',recognition:'底物识别',auxiliary:'辅助'},
  relation:{same_function:'同功能',different_function:'异功能',unknown:'未知'},
  activity:{target_active:'有活性',target_inactive:'无活性',low_activity:'低活性',not_tested:'未测定',unknown:'未知'},
  comparability:{comparable:'可比较',limited:'有限',unknown:'未知'},
  msa:{et:'ET MSA',upload:'上传 A3M ZIP',single:'单序列'},
  status:{queued:'排队',running:'运行',complete:'完成',failed:'失败',retry:'待重试',waiting:'等待资源',ready:'就绪',missing:'缺失'},
  phase:{predicting:'结构预测',preparing_msa:'搜索 MSA',waiting_msa:'等待 MSA',validating:'结构校验',finished:'结束',waiting:'等待',scoring:'评分'},
  op:{distance:'距离',angle:'夹角',residue_identity:'残基身份'}
};
const steps = [['1','任务与反应'],['2A','文献与证据'],['2B','结构预测'],['3','机制规则'],['4','评分排名'],['5','报告导出'],['6','实验反馈']];
const pageSize = 40;
let run = null;
let selected = new URLSearchParams(location.search).get('run') || '';
let current = '1';
let busy = false;
let refreshing = false;
let renderKey = '';
let taskDraft = null;
let trashRows=[];
const blankSubstrate=()=>({query:'',kind:'auto',candidates:[],cid:null});
let createSubstrates=[blankSubstrate()];
let modelPreparation = null;
let labelsEditing = false;
let rulesDraft = null;
const ruleUndoHistories = new Map();
let paperDraft = null;
let reviewDraft = null;
let contextDraft = null;
let query = '';
let searchResults = null;
let initialDiscovery = null;
let triageFilter = '';
let predictionDraft = null;
let telemetry = null;
let jobs = null;
let jobsPage = 0;
let jobsFilter = {status:'',query:''};
let sampling = false;
let results = null;
let resultsPage = 0;
let rankingKey='';
let exportZip = null;
let exportTop = '20';
let exportScope='all', exportState=null, rankFilter={query:'',sort:'rank'}, rankMode='table';
let rankSelection=new Set(), candidate=null, candidateState='', candidateViewer=null;
let paperActive=null, paperPane='reader', paperFull=false;
const paperFrames=new Map();
let referenceCache = {};
let referenceState = '';
let experimental = '';
let chemistry = null;
let chemistryKey = '';
let substrate = null;
let product = null;
let enzymeViewer = null;
let substrateViewer = null;
let productViewer = null;
let proteinCatalog = null;
let activeGroup = '';
let activeCheck = '';
let overlayRules = false;
let displaySelection = null;
const workingRules = () => rulesDraft?.groups || list(run?.rules);
let accepted = new Set();
const ruleSnapshot=g=>JSON.stringify(g,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function rememberApprovals() {
  const snapshots=list(run.rules).filter(g=>accepted.has(g.id)).map(ruleSnapshot);
  try {localStorage.setItem('enzyme.review.'+selected,JSON.stringify(snapshots));} catch {}
}
function restoreApprovals() {
  try {
    const saved=new Set(JSON.parse(localStorage.getItem('enzyme.review.'+selected)||'[]'));
    accepted=new Set(list(run.rules).filter(g=>saved.has(ruleSnapshot(g))).map(g=>g.id));
  } catch {}
}
let viewer = null;
let viewerHost = null;
let reader = null;

const api = Demo.api;
const rpc = (action,args={}) => api(action,{run_id:selected,...args});
const file = Demo.file;
const newer = () => Boolean(run?.scientific_workflow);
const lit = () => run?.literature || {};
const claims = () => list(lit().evidence);
const papers = () => list(run?.papers);
const paperById = id => papers().find(p=>(p.id===id||p.batch_paper_id===id)&&p.asset) || list(run?.collection_papers).find(p=>p.id===id) || papers().find(p=>p.id===id) || list(lit().discovery).find(p=>p.id===id);
const evidencePaper = id => papers().find(p=>p.id===id&&p.asset) || paperById(id);
const compiled = () => list(run?.rule_summary?.groups);

function note(text='', error=false, pending=false) {
  const box = el('banner');
  clearTimeout(note.timer);
  if(text&&!error&&!pending)note.timer=setTimeout(()=>{box.hidden=true;},3800);
  box.textContent = text;
  box.classList.toggle('error',error);
  box.classList.toggle('activity',pending&&!error&&Boolean(text));
  box.hidden = !text;
}

async function act(fn, message='正在处理…') {
  if (busy) return;
  busy = true;
  note(message,false,true);
  try {
    const status = await fn();
    note(typeof status === 'string' ? status : '');
  } catch (error) {
    note(error.message,true);
  } finally {
    busy = false;
  }
}

const tag = (text, tone='', pending=false) => `<span class="tag ${tone}${pending?' activity':''}">${h(text)}</span>`;
const isPending = status => ['queued','running','predicting','preparing_msa','waiting_msa','validating','waiting','scoring'].includes(status);
const btn = (label, action, id='', options={}) =>
  `<button type="button" data-action="${action}" data-id="${h(id)}"${disabled(options.disabled)}${options.kind ? ` class="${options.kind}"` : ''}${options.pressed === undefined ? '' : ` aria-pressed="${options.pressed}"`}>${h(label)}</button>`;
const submit = (label, type='') => `<button type="submit"${type?` class="${type}"`:''}>${h(label)}</button>`;
const section = (title, body, extra='') => `<section class="box ${extra}">${title?`<h3>${h(title)}</h3>`:''}${body}</section>`;
const empty = (text,pending=false) => `<p class="empty${pending?' activity':''}"${pending?' role="status"':''}>${h(text)}</p>`;
const callout = (text, issue=false, pending=false) => `<p class="callout${issue?' issue':pending?' activity':''}">${h(text)}</p>`;
const hero = (title, status='', detail='', meta='') => `<section class="hero"><div class="row between"><h2>${h(title)}</h2>${status}</div>${detail?`<p class="muted">${h(detail)}</p>`:''}${meta?`<div class="hero-meta">${meta}</div>`:''}</section>`;
const detail = (title,body,open=false) => `<details${open?' open':''}><summary>${h(title)}</summary>${body}</details>`;
const kv = rows => `<dl class="kv">${rows.filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${h(k)}</dt><dd>${h(v)}</dd>`).join('')}</dl>`;
const text = value => `<p class="copy">${h(value)}</p>`;
const metric = rows => `<div class="metrics">${rows.map(([k,v])=>`<div class="metric"><small>${h(k)}</small><b>${h(v??'—')}</b></div>`).join('')}</div>`;
const external = (title, url) => typeof url==='string' && /^https:\/\/[^"'<>\s]+$/i.test(url) ?
  `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(title)}</a>` : h(title);
const source = value => value ? `<small class="copy">来源 ${external(display(value),value)}</small>` : '';
const checked = yes => yes ? ' checked' : '';
const opts = (choices, value) => Object.entries(choices).map(([id,name])=>`<option value="${h(id)}"${id===String(value)?' selected':''}>${h(name)}</option>`).join('');
const choose = (title,name,choices,value,attrs='') => `<label>${h(title)}<select name="${name}" ${attrs}>${opts(choices,value)}</select></label>`;
const input = (title,name,value='',attrs='') => `<label>${h(title)}<input name="${name}" value="${h(value)}" ${attrs}></label>`;
const area = (title,name,value='',attrs='') => `<label>${h(title)}<textarea name="${name}" ${attrs}>${h(value)}</textarea></label>`;
const stamp = time => {
  if (!time) return '—';
  const date = new Date(typeof time==='number' ? time*1000 : time);
  return Number.isNaN(date.getTime()) ? String(time) : date.toLocaleString('zh-CN',{hour12:false});
};
function statusLabel(value) { return labels.status[value] || labels.phase[value] || value || '—'; }

function allowed(step) {
  if (step==='1') return true;
  if (step==='2A'||step==='2B') return Boolean(run?.task_ok&&run.task.reference_set.phase!=='discovering'&&run.task.reference_set.phase!=='awaiting_review');
  if (step==='3') return Boolean(run?.papers_ok||run?.paper_selection);
  if (step==='4') return Boolean(run?.rules_ok);
  return Boolean(run?.report||results?.done);
}
function completion(step) {
  if (step==='1') return run?.task_ok;
  if (step==='2A') return allowed('3');
  if (step==='2B') return run?.progress?.structure_finished && allReferenceScenesReady();
  if (step==='3') return run?.rules_ok;
  if (step==='4'||step==='5') return run?.report;
  if (step==='6') return run?.demoRound>0;
}
function stepState(step){
  if(!run)return 'waiting';
  if((step==='3'&&rulesDraft?.dirty)||(step==='6'&&run.feedbackPending))return 'active';
  if(completion(step))return 'done';
  const started={'1':true,'2A':run.collection?.phase!=='waiting','2B':!!run.prediction,
    '3':run.papers_ok&&run.prediction,'4':run.rules_ok,'5':results?.done,'6':false};
  return started[step]?'active':'waiting';
}
const stateText={waiting:'待开始',active:'进行中',done:'已完成'};
function navigation() {
  el('flowToggle').textContent='任务流程 · '+(steps.find(([id])=>id===current)?.[1]||'');
  el('runContext').innerHTML = run ? `<strong>${h(run.task.reference.accession||'按反应查找参考')}</strong><small>EC ${h(run.task.reference.ec)} · ${h(run.count)} 条候选</small>${btn('删除任务','task-delete','',{kind:'ghost danger'})}` : '';
  el('steps').innerHTML = steps.map(([id,label]) =>
    `<button type="button" data-action="step" data-id="${id}" data-state="${stepState(id)}" title="${label} · ${stateText[stepState(id)]}"${disabled(!allowed(id))}${current===id?' class="active" aria-current="step"':''}>
      <span class="step-no">${id}</span><span>${label}</span><span class="step-status" aria-label="${stateText[stepState(id)]}">${stepState(id)==='done'?'✓':''}</span>
    </button>`).join('');
}
async function refreshList() {
  const all = await api('list_runs');
  const menu = el('runs');
  menu.disabled = !all.length;
  menu.innerHTML = '<option value="" disabled>历史任务</option>'+all.map(x=>`<option value="${h(x.id)}">${h(x.accession)} · ${h(x.equation||x.count+' 条候选序列')}${x.rules_draft?' · 规则审核草稿':''}</option>`).join('');
  menu.value = selected;
}
function signature(value) {
  const p = value?.progress;
  return JSON.stringify([value?.revision,value?.task?.reference_set?.phase,value?.demoUpdated,value?.brief_preparation,value?.collection,value?.rule_draft,value?.collection_papers?.map(p=>[p.id,p.local_url,p.download_status,p.provisional,p.recommended,p.download_selected,p.title,p.journal,p.year,p.research_summary,p.reason]),value?.task?.compound_revision,value?.task?.reference?.species_zh,value?.task?.reference?.function_zh,value?.report,value?.reference_preview,p?.structure,p?.structure_candidates,p?.structure_reference,p?.scores,p?.sync_error,
    p?.workers?.map(w=>[w.status,w.candidate,w.live,w.error]),Boolean(value?.rule_summary?.groups)]);
}
function resetDrafts() {
  Experiments.reset();taskDraft=null; modelPreparation=null; labelsEditing=false; rulesDraft=null; predictionDraft=null; paperDraft=null; reviewDraft=null; contextDraft=null;
  searchResults=null; initialDiscovery=null; query=''; triageFilter=''; telemetry=null; jobs=null; jobsPage=0; jobsFilter={status:'',query:''};
  results=null; resultsPage=0; exportZip=null; exportTop='20'; exportState=null; exportScope='all'; rankFilter={query:'',sort:'rank'}; rankSelection.clear(); candidate=null; candidateViewer?.instance.dispose(); candidateViewer=null; paperActive=null; paperFull=false; paperFrames.clear(); el('paperFrames')?.replaceChildren(); referenceState=''; experimental=''; referenceCache={}; activeGroup=''; activeCheck=''; displaySelection=null;overlayRules=false;accepted.clear();
  viewer?.dispose(); viewer=null; viewerHost=null;
  enzymeViewer?.instance.dispose(); enzymeViewer=null; substrateViewer?.instance.dispose(); substrateViewer=null;
  productViewer?.instance.dispose(); productViewer=null;
  chemistry=null; chemistryKey=''; substrate=null; product=null; proteinCatalog=null;
}
async function openRun(id, step='1', {page='',push=false}={}) {
  const item = id ? await api('get_run',{run_id:id}) : null;
  if(item?.codex_deleted_at)throw new Error('任务已移入回收站，恢复后可继续查看。');
  resetDrafts();
  selected=id; run=item;if(run)Demo.select(run.key); current=steps.some(([k])=>k===step)&&allowed(step)?step:'1';
  if(['4','5'].includes(current)) {await ranking();void pollExport();}
  if(!id){
    createSubstrates=[blankSubstrate()];
    if(!page)Demo.select('NIT');
  }
  if(page==='input')await Demo.load(Demo.key);
  const path=page==='input'?'?case='+Demo.key:page==='examples'?'?examples='+Demo.key:location.pathname;
  Studio.route(id ? '?run='+encodeURIComponent(id)+(current==='1'?'':'&step='+encodeURIComponent(current)) : path,push);
  el('runs').value = id;
  render();
  if(page==='input')await Demo.fill();
  window.scrollTo(0,0);
}
function adopt(value) {
  if(run?.id===value.id&&run.revision>value.revision) return;
  if (signature(value)!==signature(run)) {
    const old = run;
    if (old && old.revision !== value.revision) {
      if (!taskDraft?.dirty) taskDraft=null;
      if (!rulesDraft?.dirty) rulesDraft=null;
      if (!contextDraft?.dirty) contextDraft=null;
      if (!reviewDraft?.dirty) reviewDraft=null;
      if (JSON.stringify(old.rules)!==JSON.stringify(value.rules)) accepted.clear();
    }
    run=value;
  }
}

function substrateInputs() {
  return createSubstrates.map((r,i)=>`<div class="substrate-input" data-substrate="${i}"><div class="substrate-fields">
    ${input(createSubstrates.length>1?'底物 '+(i+1):'目标底物','substrateQuery',r.query,'maxlength="4000" placeholder="名称、SMILES、PubChem CID 或 ChEMBL ID"')}
    ${choose('输入类型','substrateKind',{auto:'自动识别',name:'化合物名称',smiles:'SMILES',pubchem:'PubChem CID',chembl:'ChEMBL ID'},r.kind)}
    ${btn('解析','substrate-resolve',i,{kind:'ghost'})}${createSubstrates.length>1?btn('删除','substrate-remove',i,{kind:'ghost'}):''}</div>
    <div class="substrate-matches">${list(r.candidates).map(c=>`<label class="substrate-match"><input type="radio" name="substrateMatch${i}" data-substrate-index="${i}" value="${c.cid}"${checked(r.cid===c.cid)}>
      <img src="${h(c.image)}" alt="${h(c.display_name||c.name)}的结构"><span><strong>${h(c.display_name||c.name)}</strong><small>${external('PubChem CID '+c.cid,c.url)} · ${h(c.formula)}</small><span class="mono">${h(c.smiles)}</span></span></label>`).join('')}</div>
      ${r.error?callout(r.error,true):r.candidates.length>1?'<p>请选择本次使用的化合物。</p>':''}</div>`).join('');
}
function captureSubstrates() {
  for(const row of document.querySelectorAll('[data-substrate]')) {
    const r=createSubstrates[Number(row.dataset.substrate)],query=row.querySelector('[name=substrateQuery]').value.trim(),kind=row.querySelector('[name=substrateKind]').value;
    if(query!==r.query||kind!==r.kind)Object.assign(r,{query,kind,candidates:[],cid:null,error:''});
  }
}
async function resolveSubstrate(index) {
  captureSubstrates();const r=createSubstrates[index];if(!r.query)return;
  const query=r.query,kind=r.kind;
  try {const candidates=await api('resolve_substrate',{query,kind});captureSubstrates();if(r.query!==query||r.kind!==kind)return;r.candidates=candidates;r.cid=candidates.length===1?candidates[0].cid:null;r.error='';}
  catch(error){r.error=error.message;}
  el('substrateInputs').innerHTML=substrateInputs();
}
function specifiedSubstrates(t) {
  const rows=list(t.brief?.target_substrates).map(c=>({...c,display_name:list(chemistry?.components).find(x=>x.cid===c.cid)?.display_name||c.display_name||(/[\u3400-\u9fff]/.test(c.query||'')?c.query:c.name)}));
  return rows.length?section('指定目标底物',`<div class="specified-substrates">${rows.map(c=>`<article class="specified-compound"><img src="${h(c.image)}" alt="${h(c.display_name||c.name)}的结构"><div><strong>${h(c.display_name||c.name)}</strong><small>${external('PubChem CID '+c.cid,c.url)} · ${h(c.formula)}</small></div></article>`).join('')}</div>`):'';
}
function taskInput(preset){
  const {icon}=Studio;
  return `<section class="new-task">
    <div class="row between"><h2>${preset?Demo.key+' · 筛选输入':'新建筛选任务'}</h2>
      ${preset?`<a class="input-download" download="${Demo.key}-candidates.fasta" href="demo/${Demo.key}/candidates.fasta">${icon('Download',16)} 下载 FASTA</a>`:''}
    </div>
    <form id="createForm" class="box">
      <div class="two">${input('EC 编号','ec','','placeholder="例如 3.1.1.1" autocomplete="off" required')}${choose('参考蛋白来源','referenceMode',{auto:'按反应自动查找',single:'指定一个 UniProt ID',manual_multi:'上传多个 UniProt ID'},'auto')}</div>
      <div class="reference-input" id="referenceInput"></div>
      <label class="sequence-field"><span class="row between">候选蛋白序列<small>最多 10,000 条 · 40 MB</small></span>
        <span class="sequence-drop">
          <input name="fasta" aria-label="候选序列 FASTA" type="file" accept=".fa,.faa,.fas,.fasta,.txt" required>
          <span class="upload-icon">${icon('Upload',23)}</span>
          <span id="fastaName" role="status"></span><span class="drop-label">拖放 FASTA 文件到此处，或<strong>选择文件</strong></span>
        </span>
      </label>
      <div id="substrateInputs" class="stack">${substrateInputs()}</div>
      <div class="row between form-actions">
        <button type="button" class="ghost" data-action="substrate-add">${icon('Plus',16)}添加底物</button>
        <div class="actions">${preset?btn('查看结果','results','',{kind:'ghost'}):''}<button type="submit">开始筛选 ${icon('ArrowRight',18)}</button></div>
      </div>
    </form>
  </section>`;
}
function referenceChoices(preview,holder,key) {
  const recommended=preview.recommended||{}, profiles=new Map(list(preview.profiles).map(p=>[p.accession,p]));
  const order=[...Object.keys(recommended),...preview.ids.filter(id=>!Object.hasOwn(recommended,id))];
  holder.dataset.scopeKey=key;
  holder.innerHTML='<fieldset class="ref-pick"><legend>选择本次使用的参考蛋白</legend><p id="refPickCount" aria-live="polite"></p><div class="reference-inventory">'+order.map(id=>{
    const p=profiles.get(id)||{};
    return '<label><input type="checkbox" name="pickReference" value="'+h(id)+'"'+(Object.hasOwn(recommended,id)?' checked':'')+'><span><b>'+h(id)+'</b> '+h(p.organism||'')+'<small>'+h([p.family,recommended[id]].filter(Boolean).join(' · '))+'</small></span></label>';
  }).join('')+'</div></fieldset>';
  updateReferenceCount();
}
function updateReferenceCount() {
  const boxes=[...document.querySelectorAll('[name="pickReference"]')],n=boxes.filter(b=>b.checked).length;
  for(const b of boxes)b.disabled=n>=10&&!b.checked;
  if(el('refPickCount'))el('refPickCount').textContent='已选 '+n+' / 10，可更换或取消。';
}
function referenceInput(mode) {
  if(mode==='single') return input('参考酶 UniProt ID','accession','','autocomplete="off" required');
  if(mode==='manual_multi') return '<label>参考蛋白名单<input type="file" name="referenceFile" accept=".txt,.tsv,.csv" required><small>每行一个 UniProt ID，最多选用 10 个。</small></label><div id="referencePreview" role="status"></div>';
  return '';
}
function referenceList(t) {
  const r=t.reference_set, members=list(r.members);
  const hint=r.phase==='discovering'?'正在检索与目标反应关联的蛋白及文献…':r.phase==='error'?r.error:r.phase==='no_evidence'?'现有记录尚不足以建立实验参考。':!members.length?'确认反应后检索 BRENDA 和 Rhea 的参考蛋白。':'';
  return section('参考蛋白',hint?`<p class="${r.phase==='discovering'?'activity':''}">${h(hint)}</p>`:
    `<div class="reference-inventory"><table><thead><tr><th>序列条目</th><th>蛋白名称</th><th>物种</th><th>家族</th>${r.mode==='auto'?'<th>入选理由</th>':''}</tr></thead><tbody>${members.map(x=>`<tr><td>${external(x.accession,x.uniprot)}</td><td>${h(x.name)}</td><td><i>${h(x.organism)}</i></td><td>${h(x.family||'尚无家族注释')}</td>${r.mode==='auto'?'<td>'+h(x.selection_reason||'')+(x.assay_evidence?'<br>'+h(x.assay_evidence.assay)+' · '+external(x.assay_evidence.locator,x.assay_evidence.source):'')+'</td>':''}</tr>`).join('')}</tbody></table></div>
    <small>采用 ${members.length} 个参考蛋白 · ${list(r.branches).length} 个机制分支${r.eligible_count!=null?' · 有目标反应证据 '+h(r.eligible_count)+' 个':''}${r.annotated_count!=null?' · 数据库关联记录 '+h(r.annotated_count)+' 条':''}</small>${r.phase==='awaiting_review'?btn('确认参考蛋白并开始文献收集','confirm-references','',{kind:'entry-primary'}):''}`);
}
function blankBrief() {
  return {reference_basis:'',species_zh:'',function_zh:'',assembly:{type:'unresolved',description:'',stoichiometry:'',source:''},
    structure:{kind:'unresolved',id:'',description:'',source:''},
    reaction:{id:'',direction:'',components:[],conditions:'',assay:{endpoint:'',method:'',limits:''},source:'',mapped_smiles:''},
    mechanism:[],open_questions:[]};
}
function newTaskDraft() {
  const t=run.task, b=blankBrief(), saved=t.brief||{};
  const brief={...b,...saved,assembly:{...b.assembly,...saved.assembly},structure:{...b.structure,...saved.structure},
    reaction:{...b.reaction,...saved.reaction,assay:{...b.reaction.assay,...saved.reaction?.assay}}};
  return {revision:run.revision,dirty:false,editing:false,
    data:{equation:t.equation,summary:t.summary,brief:structuredClone(brief)}};
}
function reactionSummary(t) {
  const r=t.brief?.reaction;
  const each = role => list(r?.components).filter(x=>x.role===role);
  const sides = [each('substrate'),each('product')];
  const others = list(r?.components).filter(x=>!['substrate','product'].includes(x.role));
  return section('目标反应', (t.equation?`<p class="formula copy">${h(t.equation)}</p>`:empty('待核对底物、产物及反应方向'))
    + (sides.some(x=>x.length)?`<div class="reaction">${sides.map((side,i)=>
      `${i===1?`<span class="reaction-arrow" aria-label="底物到产物">${r.direction==='reversible'?'⇌':'→'}</span>`:''}
      <div class="reaction-side"><b>${i===0?'底物':'产物'}</b>${side.map(x=>`<p>${h(x.stoichiometry)} ${h(x.name)}</p><small>${h([x.identifier,x.stereochemistry].filter(Boolean).join(' · '))}</small>`).join('')||'<small>待核对</small>'}</div>`).join('')}</div>`:'')
    + (others.length?`<div class="row">${others.map(x=>tag(`${labels.role[x.role]||x.role} ${x.stoichiometry||''} ${x.name}`,'neutral')).join('')}</div>`:'')
    + (r?kv([['反应条目',r.id],['方向',labels.direction[r.direction]],['条件',r.conditions],['测定终点',r.assay?.endpoint],
       ['测定方法',r.assay?.method],['方法限制',r.assay?.limits]])+source(r.source):'')
    + (t.summary?text(t.summary):''));
}
function entryHeading(t, b) {
  if(['manual_multi','auto'].includes(t.reference_set?.mode)) {
    const spec=t.reference_set;
    return hero('任务与反应',tag(run.task_ok?'任务已确认':'反应审核'),`EC ${t.reference.ec} · ${spec.mode==='auto'?'按反应查找参考蛋白':'手动指定 '+spec.ids.length+' 个参考蛋白'}`);
  }
  const r=t.reference, species=b.species_zh||r.species_zh||r.organism_zh;
  const enzyme=b.function_zh||r.function_zh;
  const concise=b.protein_name_zh||r.protein_name_zh||(r.name.length<=24&&!r.name.includes(' ')?r.name:'参考酶 '+r.accession);
  return `<header class="entry-heading">
    <div class="entry-title-block">
      <div class="row entry-ids"><span class="entry-id">EC ${h(r.ec)}</span><span class="entry-id">${h(r.accession)}</span>
        ${run.task_ok?tag('任务已确认'):''}</div>
      <h2>${h(concise)}</h2>
      <p class="entry-species">${species&&species!==r.organism?`<span lang="zh-CN">${h(species)}</span> · `:''}<i lang="la">${h(r.organism)}</i></p>
      ${enzyme?`<p class="entry-function copy" lang="zh-CN">${h(enzyme)}</p>`:run.brief_preparation?.phase==='researching'?'<p class="entry-function activity" role="status">正在依据参考酶资料整理中文简报…</p>':''}
      ${run.brief_preparation?.phase==='error'&&run.brief_preparation?.attempts>=2?`<p>${h(run.brief_preparation.error)}</p>${btn('重新整理中文简报','brief-retry','',{kind:'ghost'})}`:''}
    </div>
    <div class="entry-links">${external('UniProt 条目',r.uniprot)}${external('BRENDA EC 条目',r.brenda)}
      ${run.task_ok?btn('编辑中文名称与功能','label-edit','',{kind:'ghost',disabled:labelsEditing})
        :btn('修订简报','task-edit','',{kind:'ghost',disabled:taskDraft?.editing})}</div>
  </header>`;
}
const chemistryKeyFor = t => JSON.stringify([t?.equation,t?.brief?.reaction,t?.states,t?.compound_revision]);
function relatedAsset(path) {
  if(typeof path!=='string'||!path) return '';
  try {
    const base=new URL('.',location.href), url=new URL(path,base);
    return url.origin===base.origin&&url.pathname.startsWith(base.pathname)?url.href:'';
  } catch { return ''; }
}
function compoundCaption(data) {
  if(!data?.cid) return '';
  return `<small>${external('PubChem CID '+data.cid,data.source_url)}${data.formula?' · '+h(data.formula):''}</small>`;
}
function reactionChemistry(t) {
  const r=t.brief?.reaction||{};
  const checkedChem=chemistryKey===chemistryKeyFor(t)?chemistry:null;
  const annotated=list(r.components);
  const c=annotated.length?annotated.map((part,index)=>({part,index})):list(checkedChem?.components).map(part=>({part,index:Number(part.index)}));
  const left=c.filter(x=>['substrate','cosubstrate'].includes(x.part.role));
  const right=c.filter(x=>x.part.role==='product');
  const extras=c.map(x=>x.part).filter(x=>!['substrate','cosubstrate','product'].includes(x.role));
  const compound=({part,index},position)=>{
    const data=list(checkedChem?.components).find(x=>Number(x.index)===index);
    const image=relatedAsset(data?.image);
    part={...part,display_name:data?.display_name||part.display_name||part.name};
    return `<figure class="compound-figure">
      <div class="compound-visual">${position?'<span class="compound-plus" aria-hidden="true">+</span>':''}
      ${image?`<button type="button" class="compound-drawing" data-action="compound-image" data-id="${index}" aria-label="放大${h(part.display_name||part.name)}的二维化学结构式"><img src="${h(image)}" alt="${h(part.display_name||part.name)}的二维化学结构式" decoding="async"></button>`:''}</div>
      <figcaption><strong>${h(part.stoichiometry&&part.stoichiometry!=='1'?part.stoichiometry+' ':'')}${h(part.display_name||part.name)}</strong>
       ${compoundCaption(data)}</figcaption>
    </figure>`;
  };
  const direction=r.direction==='reversible'||!r.direction&&/⇌|↔|<=>/.test(t.equation)?'⇌'
    :r.direction||/→|->/.test(t.equation)?'⟶':'=';
  const chemicalGroup=(items,title)=>`<div class="chemical-side"><h4>${title}</h4>
    <div class="compound-line" style="--count:${items.length}">${items.map(compound).join('')}</div></div>`;
  return `<div class="entry-reaction-content stack">
    ${t.equation?`<p class="entry-equation copy">${h(t.equation)}</p>`:''}
    ${left.length||right.length?`<div class="chemical-flow">${chemicalGroup(left,'底物与共底物')}
      <div class="chemical-arrow" data-direction="${direction==='='?'unspecified':'defined'}"><span>EC ${h(t.reference.ec)}</span>
        <b aria-label="${direction==='⇌'?'可逆':direction==='='?'方向未指定':'底物转化为产物'}">${direction}</b></div>
      ${chemicalGroup(right,'产物')}</div>`:''}
    ${extras.length?`<div class="row">${extras.map(x=>tag(`${labels.role[x.role]||x.role} ${x.stoichiometry||''} ${x.name}`,'neutral')).join('')}</div>`:''}
    <div class="reaction-footnote">
      ${r.id?`<span>${h(r.id)}</span>`:''}${r.direction?`<span>${h(labels.direction[r.direction]||r.direction)}</span>`:''}${source(r.source||checkedChem?.source)}${r.basis_type==='inferred_target'?'<span>按反应类型编写的目标反应</span>':''}
    </div>
    </div>`;
}
function entryEvidence(t,b) {
  const r=t.reference,a=b.assembly||{},p=(proteinCatalog||r).profile||{};
  const kinds={'Active site':'催化位点','Binding site':'结合位点',Domain:'结构域',Region:'功能区',Signal:'信号肽',Transmembrane:'跨膜区'};
  const domains=list(p.domains).map(x=>`${kinds[x.type]||x.type} ${x.start??''}${x.end&&x.end!==x.start?'–'+x.end:''}${x.description?' · '+x.description:''}`);
  const existence={'Evidence at protein level':'蛋白水平证据','Evidence at transcript level':'转录水平证据','Inferred from homology':'同源推断',Predicted:'预测',Uncertain:'不确定'};
  const existenceKey=String(p.protein_existence||'').replace(/^\d+:\s*/,'');
  return section('参考酶信息',`<div class="row entry-badges">${tag(r.reviewed===true?'UniProtKB/Swiss-Prot':r.reviewed===false?'UniProtKB/TrEMBL':'UniProtKB','neutral')}${tag('EC '+r.ec,'neutral')}</div>`
    +`<div class="profile-section"><h4>身份与来源</h4>${kv([
      ['蛋白名称',r.name],['别名',display(r.aliases)],['UniProt ID',r.accession],['基因名称',display(p.genes)],
      ['来源物种',[b.species_zh||r.species_zh||r.organism_zh,r.organism].filter(Boolean).join(' · ')],['分类编号',p.taxon_id],
      ['蛋白存在证据',existence[existenceKey]||p.protein_existence]])}</div>`
    +`<div class="profile-section"><h4>分子与结构特征</h4>${kv([
      ['序列长度',`${r.length||r.sequence?.length||0} aa`],['分子量',p.mass?`${(p.mass/1000).toFixed(2)} kDa`:null],
      ['同工型',r.isoform],['亚细胞定位',display(p.locations)],['装配形式',a.type&&a.type!=='unresolved'?labels.assembly[a.type]:null],
      ['装配计量',a.stoichiometry],['装配说明',a.description],['蛋白家族',display(p.family)]])}</div>`
    +`<div class="profile-section"><h4>功能与生化特征</h4>${kv([
      ['功能说明',b.function_zh||r.function_zh||b.reference_basis],['辅因子',list(r.cofactors).map(x=>x.name||x.cofactor||'').filter(Boolean).join(' · ')],
      ['代谢途径',display(p.pathway)],['活性调控',display(p.regulation)],...list(p.biochemistry)])}</div>`
    +(domains.length?`<div class="profile-section"><h4>已注释的功能区域</h4><ul class="annotation-list">${domains.map(x=>`<li>${h(x)}</li>`).join('')}</ul></div>`:'')
    +(r.sequence?`<div class="profile-section"><div class="row between"><h4>氨基酸序列</h4>${btn('复制序列','copy-sequence','',{kind:'ghost'})}</div><pre class="protein-sequence">${h(r.sequence)}</pre></div>`:'')
    +`<footer class="profile-source">${external('UniProt 条目',r.uniprot)}${p.updated?`<small>注释更新 ${h(p.updated)}</small>`:''}</footer>`,'entry-info');
}
function proteinEntries(t) {
  return list((proteinCatalog||t.reference).structures).filter(x=>x.relation!=='canonical_reference'&&['PDB','AlphaFoldDB','Model'].includes(x.database)&&x.id);
}
function proteinEntry(t) {
  const catalog=proteinCatalog||t.reference, entries=proteinEntries(t);
  if(experimental) return entries.find(x=>x.id===experimental)||{id:experimental,database:'PDB',kind:'experimental'};
  return catalog.preferred_structure||(Object.hasOwn(catalog,'preferred_structure')?null:entries.find(x=>x.database==='PDB')||null);
}
function enzymeStructure(t) {
  const view=proteinEntry(t), entries=proteinEntries(t);
  const type=view?.kind||({PDB:'experimental',AlphaFoldDB:'predicted'}[view?.database]);
  const hint=(proteinCatalog||t.reference).structure_lookup?.message;
  const sourceName=view?.database==='PDB'?'PDB':view?.database==='AlphaFoldDB'?'AlphaFold DB':'参考模型';
  const resolution=view?.resolution, resText=/^\d+(?:\.\d+)?$/.test(String(resolution))?`${resolution} Å`:resolution;
  return `<div class="entry-protein-content stack">
    ${view?`<div class="row between"><div class="row"><span class="structure-origin ${type==='predicted'?'predicted':''}">${h(labels.origin[type]||'结构')}</span>
        ${external([sourceName,view.id].filter(Boolean).join(' '),view.url)}</div>
      <small>${h([view.method,resText,view.chains?`链 ${display(view.chains)}`:null].filter(Boolean).join(' · '))}</small></div>
      <div id="enzymeMount" class="enzyme-mount" aria-label="可旋转的参考酶三维结构"></div>`
      :empty(hint||(!proteinCatalog&& !Object.hasOwn(t.reference,'preferred_structure')?'正在检查对应 accession 的结构。':'当前 accession 暂无可用结构。'),proteinCatalog?.structure_lookup?.status==='loading'||!proteinCatalog&&!Object.hasOwn(t.reference,'preferred_structure'))}
    ${entries.length>1?`<label class="structure-picker">切换参考结构 <select id="entryStructure" aria-label="切换参考结构">
      ${entries.slice(0,61).map(x=>`<option value="${h(x.id)}"${x.id===view?.id?' selected':''}>${h(x.database)} · ${h(x.id)}${x.method?` · ${h(x.method)}`:''}</option>`).join('')}
      ${view&&!entries.some(x=>x.id===view.id)?`<option value="${h(view.id)}" selected>${h(view.id)}</option>`:''}</select></label>`:''}
    ${t.reference.structure_count>entries.length?detail('按登记的 PDB ID 查看',`<form id="experimentalForm" class="stack">
      ${input('PDB ID','pdb','','required maxlength="12" placeholder="例如 1LYZ"')}<div class="actions">${submit('加载 CIF','ghost')}</div></form>`):''}
    </div>`;
}
function moleculeStructure(t,side) {
  const isProduct=side==='product';
  const label=isProduct?'产物':'底物';
  const selection=isProduct?product:substrate;
  const checkedChem=chemistryKey===chemistryKeyFor(t)?chemistry:null;
  const roles=isProduct?['product']:['substrate','cosubstrate'];
  const records=list(checkedChem?.components).filter(x=>roles.includes(x.role)&&(x.model||x.smiles));
  if(!records.length) return checkedChem?'':empty(`正在查找${label}结构。`,true);
  const active=records.find(x=>String(x.index)===String(selection))||records.find(x=>x.role===side&&x.model)||records.find(x=>x.model)||records[0];
  const model=relatedAsset(active.model);
  return `<div class="stack">
    <div class="row molecule-tabs" role="group" aria-label="选择${label}">${records.length>1?records.map(s=>btn(s.display_name||s.name,`${side}-model`,s.index,
      {kind:'ghost',pressed:s===active})).join(''):''}</div>
    <div class="row between molecule-heading"><div><strong>${h(active.display_name||active.name)}</strong> ${compoundCaption(active)}</div>
      ${model?`<span class="structure-origin predicted">计算构象</span>`:''}</div>
    ${model?`<div id="${side}Mount" class="entry-molecule-mount" data-index="${h(active.index)}" aria-label="${h(active.display_name||active.name)}独立三维结构"></div>`
      :''}
    ${active.smiles?`<div class="molecule-smiles"><div class="row between"><strong>SMILES</strong>
      ${btn('复制 SMILES','copy-smiles',active.index,{kind:'ghost'})}</div><code>${h(active.smiles)}</code></div>`:''}
  </div>`;
}
function componentForm(c={}) {
  return `<div class="subbox component"><div class="three">
    ${input('组分名称','name',c.name,'required')}
    ${choose('作用','role',labels.role,c.role||'substrate')}
    ${input('化学计量','stoichiometry',c.stoichiometry||'1')}
    </div><div class="two">${input('化合物标识','identifier',c.identifier,'placeholder="PubChem CID"')}
    ${input('立体状态','stereochemistry',c.stereochemistry)}</div>
    ${input('已核对的 SMILES（可选）','smiles',c.smiles)}</div>`;
}
function taskEditor() {
  if(!taskDraft) taskDraft=newTaskDraft();
  const d=taskDraft.data,b=d.brief;
  const annotated=list(run.task.reference.reactions).filter(x=>x.ec===run.task.reference.ec&&x.equation);
  return section('',`<form id="taskForm" class="stack">
    <div class="row between"><h3>修订任务简报</h3><div class="actions">${submit('保存修改','ghost')}${btn('收起编辑','task-close','',{kind:'ghost'})}</div></div>
    ${taskDraft.revision!==run.revision?callout('工作台的原草稿已更新，请刷新后再编辑。',true):''}
    <div class="two">${input('物种中文名','species_zh',b.species_zh)}${input('参考选择依据','reference_basis',b.reference_basis)}</div>
    ${area('酶功能中文说明','function_zh',b.function_zh)}
    ${annotated.length?choose('从 UniProt 注释填入目标反应','annotation',{'':'选择一条具体反应',...Object.fromEntries(annotated.map((x,i)=>['r'+i,x.equation]))},'','id="catalyticAnnotation"'):''}
    ${area('目标反应式','equation',d.equation,'required')}${area('研究范围','summary',d.summary)}
    <div class="subbox"><h4>反应结构式</h4><div class="two">
      ${input('BRENDA / Rhea / 原文反应标识','reaction_id',b.reaction.id)}
      ${choose('反应方向','direction',labels.direction,b.reaction.direction)}</div>
      ${b.reaction.components.map(componentForm).join('')}
      <div class="actions">${btn('添加反应组分','add-component','',{kind:'ghost'})}${btn('移除末项','remove-component','',{kind:'ghost',disabled:!b.reaction.components.length})}</div>
      ${area('已核验的原子映射反应 SMILES（可选）','mapped_smiles',b.reaction.mapped_smiles,'class="mono"')}
      ${input('反应出处','reaction_source',b.reaction.source)}
    </div>
    ${detail('装配、结构与测定信息',`<div class="stack"><div class="three">${choose('装配类型','assembly_type',labels.assembly,b.assembly.type)}
      ${input('化学计量','assembly_stoichiometry',b.assembly.stoichiometry)}${input('装配出处','assembly_source',b.assembly.source)}</div>
      ${area('装配依据','assembly_description',b.assembly.description)}
      <div class="three">${choose('结构类型','structure_kind',labels.origin,b.structure.kind)}
      ${input('PDB / 模型标识','structure_id',b.structure.id)}${input('结构出处','structure_source',b.structure.source)}</div>
      ${area('结构依据与覆盖','structure_description',b.structure.description)}
      ${area('反应条件','conditions',b.reaction.conditions)}
      <div class="two">${input('测定终点','assay_endpoint',b.reaction.assay.endpoint)}${input('测定方法','assay_method',b.reaction.assay.method)}</div>
      ${area('测定限制','assay_limits',b.reaction.assay.limits)}</div>`)}
    </form>`,'entry-editor');
}
function taskPanel() {
  if(!run) return Studio.home();
  if(run.brief_preparation.phase==='researching'){
    const stage=run.brief_preparation.stage;
    const stages=['读取参考蛋白与序列','核对底物与反应式','加载三维结构','整理任务简报'];
    return hero('任务与反应',tag('信息获取中','neutral',true),`EC ${h(run.task.reference.ec)} · ${h(run.task.reference.accession)}`)
      +section('',progressBar(stages[stage],stage+1,stages.length,'',true)+
        '<div class="loading-lines" aria-hidden="true"><i></i><i></i><i></i></div>','brief-loading');
  }
  const t=run.task,b=t.brief||{};
  const editing=!run.task_ok&&taskDraft?.editing;
  const selection=b.target_selection;
  const options=list(selection?.options);
  const picker=!run.task_ok && (options.length>1 || !t.equation) && selection;
  return `<div class="entry-page">
    ${entryHeading(t,b)}
  ${run.demoMapped?callout('结构、文献和评分沿用 '+run.key+' 归档，未对新序列执行预测。'):''}${specifiedSubstrates(t)}
    ${labelsEditing?section('编辑中文名称与功能',`<form id="labelForm" class="stack">
      ${input('物种中文名','species_zh',b.species_zh||t.reference.species_zh||t.reference.organism_zh)}
      ${area('酶功能中文说明','function_zh',b.function_zh||t.reference.function_zh)}
      <div class="actions">${submit('保存中文说明','ghost')}${btn('收起编辑','label-close','',{kind:'ghost'})}</div></form>`,'entry-editor'):''}
    <section class="box entry-reaction"><div class="row between"><h3>催化反应</h3>${t.reference.ec_match?'':tag('EC 注释需核对','issue')}</div>
      ${!t.equation&&selection?.overview?`<p class="entry-equation copy">${h(selection.overview)}</p>`:''}
      ${picker?`<div class="target-options">
        ${selection.requested&&!t.equation?`<p>本次指定的目标为${h(selection.requested)}。</p>`:''}
        ${options.length?`<label>本次筛选的目标反应<select id="targetChoice">
          <option value="" disabled${options.some(o=>o.equation===t.equation)?'':' selected'}>请选择本次筛选的反应</option>${options.map((o,i)=>`<option value="${i}"${t.equation===o.equation?' selected':''}>${h(o.label)}</option>`).join('')}
        </select></label>
        ${!t.equation?detail('查看反应与出处',options.map(o=>`<p>${h(o.equation)} · ${external('实验或数据库记录',o.source)}</p>`).join('')):''}`
        :`<p class="activity">${list(selection.questions).length?h(selection.questions.map(display).join('；')):list(b.target_substrates).length?'正在查证并补全目标反应式…':'可在对话中指定本次目标底物。'}</p>
          ${btn('重新检索反应','refresh-definition','',{kind:'ghost'})}`}</div>`:''}
      <div id="reactionAssets">${reactionChemistry(t)}</div></section>
    ${['auto','manual_multi'].includes(t.reference_set?.mode)||t.reference_set.ids.length>1?referenceList(t):''}${`<div class="entry-profile">
      <div id="proteinInfo">${entryEvidence(t,b)}</div>
      <section class="box entry-protein"><h3>酶三维结构</h3><div id="proteinAssets">${enzymeStructure(t)}</div></section>
    </div>`}
    <div class="entry-molecules"><section class="box entry-substrates"><h3>底物三维结构</h3><div id="substrateAssets">${moleculeStructure(t,'substrate')}</div></section>
    <section class="box entry-products"><h3>产物三维结构</h3><div id="productAssets">${moleculeStructure(t,'product')}</div></section></div>
    ${run.candidate_inventory?section('候选序列',kv([['上传条数',run.count],['唯一序列',run.candidate_inventory.unique_sequences],
       ['序列长度',`${run.candidate_inventory.length_min}–${run.candidate_inventory.length_max} aa`]]),
       'entry-candidates'):''}
    ${editing?taskEditor():''}
    <footer class="entry-start">
      ${['discovering','awaiting_review'].includes(t.reference_set.phase)?'':btn(run.task_ok?'查看文献与证据':'开始文献收集以及复合物结构准备','confirm-task','',{kind:'entry-primary',disabled:!t.equation||run.brief_preparation.phase==='researching'})}
    </footer></div>`;
}

async function entryGet(path) {
  if(path.startsWith('chemistry/')) return {components:run.task.brief.reaction.components.map((x,index)=>({...x,index}))};
  return {structures:run.task.reference.structures};
}
function attachEntryViewer(holder, mount, mode) {
  if(!mount||!window.EnzymeViewer) return holder;
  if(!holder) {
    const host=document.createElement('div');
    host.className='enzyme-structure';
    mount.append(host);
    return {host,instance:new window.EnzymeViewer(host,{mode})};
  }
  if(holder.host.parentNode!==mount) mount.append(holder.host);
  return holder;
}
function mountEntryMolecule(holder,side) {
  const mount=el(`${side}Mount`);
  if(!mount) return holder;
  const molecule=list(chemistry?.components).find(c=>String(c.index)===mount.dataset.index);
  const url=relatedAsset(molecule?.model);
  const view=attachEntryViewer(holder,mount,'molecule');
  if(url&&view) void view.instance.update({key:`${selected}:${side}:${molecule.index}:${url}`,url,label:molecule.display_name||molecule.name,format:'sdf'})
    .catch(e=>note(e.message,true));
  return view;
}
function selectEntryMolecule(side,id) {
  if(side==='substrate') substrate=id;
  else product=id;
  const assets=el(`${side}Assets`);
  const focused=assets.contains(document.activeElement);
  assets.innerHTML=moleculeStructure(run.task,side);
  if(focused) assets.querySelector('.molecule-tabs button[aria-pressed=true]')?.focus({preventScroll:true});
  return mountEntryModels();
}
async function mountEntryModels() {
  if(current!=='1'||!run) return;
  const id=selected, view=proteinEntry(run.task);
  const proteinMount=el('enzymeMount');
  if(view&&proteinMount) {
    enzymeViewer=attachEntryViewer(enzymeViewer,proteinMount,'protein');
    if(enzymeViewer) void enzymeViewer.instance.update({
      key:`${id}:protein:${view.id}`,url:Demo.path(run.key,view.id),
      label:`${view.database} ${view.id}`,format:'cif'
    }).catch(e=>note(e.message,true));
  }
  substrateViewer=mountEntryMolecule(substrateViewer,'substrate');
  productViewer=mountEntryMolecule(productViewer,'product');
}
function syncEntryAssets() {
  if(current!=='1'||!run) return;
  const t=run.task, id=selected, ck=chemistryKeyFor(t), r=t.reference;
  const isActive=()=>selected===id&&current==='1';
  if(chemistryKey!==ck) {
    chemistryKey=ck;chemistry=null;substrate=null;product=null;
    if(t.equation||t.brief?.reaction?.components?.length) {
      entryGet(`chemistry/${encodeURIComponent(id)}`).then(value=>{
        if(selected!==id||chemistryKey!==ck) return;
        chemistry=value;
      }).catch(error=>{
        if(selected===id&&chemistryKey===ck) chemistry={components:[],changes:[],mapping_status:'unavailable',note:error.message};
      }).finally(()=>{
        if(!isActive()||chemistryKey!==ck||!el('reactionAssets')) return;
        el('reactionAssets').innerHTML=reactionChemistry(run.task);
        for(const side of ['substrate','product']) el(`${side}Assets`).innerHTML=moleculeStructure(run.task,side);
        void mountEntryModels().catch(e=>note(e.message,true));
      });
    } else {
      chemistry={components:[],changes:[]};
      for(const side of ['substrate','product']) el(`${side}Assets`).innerHTML=moleculeStructure(t,side);
    }
  }
  if(!proteinCatalog && el('proteinAssets')) {
    proteinCatalog={...r,structure_lookup:{status:'loading',message:'正在检查对应 accession 的结构。'}};
    entryGet(`protein/${encodeURIComponent(id)}`).then(value=>{
      if(selected===id) proteinCatalog={...r,...value};
    }).catch(error=>{
      if(selected===id) proteinCatalog={...r,structure_lookup:{status:'error',message:error.message}};
    }).finally(()=>{
      if(!isActive()||!el('proteinAssets')) return;
      el('proteinAssets').innerHTML=enzymeStructure(run.task);
      el('proteinInfo').innerHTML=entryEvidence(run.task,run.task.brief||{});
      void mountEntryModels().catch(e=>note(e.message,true));
    });
  }
  void mountEntryModels().catch(e=>note(e.message,true));
}

const byName = (node,name) => node.querySelector(`[name="${name}"]`);
const take = (node,names) => Object.fromEntries(names.map(name=>[name,byName(node,name)?.value.trim()||'']));
const selectedValues = (node,name) => [...node.querySelectorAll(`[name="${name}"]:checked`)].map(x=>x.value);
const locatorLabel = l => [l?.page!=null&&`PDF 第 ${l.page} 页`,l?.printed_page&&`印刷页 ${l.printed_page}`,l?.section,l?.figure,
  l?.paragraph!=null&&`段落 ${l.paragraph}`,l?.anchor].filter(Boolean).join(' · ');
const paperMeta = p => `<div class="row mini muted">${h([p.journal,p.year].filter(Boolean).join(' · '))}${p.doi?external('DOI '+p.doi,'https://doi.org/'+encodeURI(p.doi)):''}${p.pmid?external('PMID '+p.pmid,'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(p.pmid)+'/'):''}${p.pmcid?external(p.pmcid,'https://europepmc.org/articles/'+encodeURIComponent(p.pmcid)):''}</div>${p.authors?`<p class="muted mini copy">${h(p.authors)}</p>`:''}`;
const evidenceSummary = (e, showPaper=false) => `<article class="subbox">
    <div class="row">${tag(labels.kind[e.kind]||e.kind,e.kind==='experiment'?'':'neutral')}${tag(labels.category[e.category]||e.category,'neutral')}
      <small class="mono">${h(e.id)}</small></div>
    <strong class="copy">${h(e.claim)}</strong>${showPaper?`<small>${h(paperById(e.paper_id)?.title||e.paper_id)}</small>`:''}
    ${kv([['位置',locatorLabel(e.locator)],['蛋白',e.protein_id],['来源编号',e.source_numbering],['参考位置',e.reference_position],
      ['机制步骤',e.reaction_step],['条件',e.conditions],['对照',e.controls],['限制',e.limitations]])}
    ${paperById(e.paper_id)?.asset?`<div class="actions">${btn('回到全文位置','locate-evidence',e.id,{kind:'link-like'})}</div>`:''}</article>`;
function sourceOptions(name, entries, selectedIds=[], emptyText='尚无可选条目') {
  return entries.length ? `<div class="stack compact">${entries.map(e=>`<label class="check"><input type="checkbox" name="${name}" value="${h(e.id)}"${checked(selectedIds.includes(e.id))}>
    <span>${h(e.claim||e.title)} <small>${h(e.locator?locatorLabel(e.locator):'')}</small></span></label>`).join('')}</div>` : empty(emptyText);
}
function paperFiles(p) {
  const raw = p.file || (p.format==='xml'?p.id+'.xml':p.id+'.pdf');
  return p.asset || (!newer()&&p.sha256) ? `<div class="actions">
    ${btn(p.format==='xml'?'查看开放全文':'打开 PDF','read-pdf',p.id,{kind:'ghost'})}
    ${newer()?btn('阅读、定位正文','read-text',p.id,{kind:'ghost'}):''}
    <a href="${file('papers/'+raw)}" download>下载原文件</a></div>` : '';
}
function paperQueueCard(p) {
  const evidence = claims().filter(e=>e.paper_id===p.id);
  const state = p.reading?.status;
  const fileState = p.download?.status || (p.asset||p.sha256?'已保存':'missing');
  const attempts = list(p.download?.attempts);
  return `<article class="subbox">
    <div class="row between"><h4>${h(p.title)}</h4>
    <div class="row">${tag({downloaded:'全文已下载',imported:'全文已导入',missing:'缺全文'}[fileState]||fileState,fileState==='missing'?'issue':'neutral')}
      ${state?tag(labels.reading[state]||state,state==='read'?'':'neutral'):''}
      ${p.reading?.identity_check?tag(labels.identity[p.reading.identity_check],p.reading.identity_check==='mismatched'?'issue':'neutral'):''}</div></div>
    ${paperMeta(p)}${p.reason?text(p.reason):''}${p.evidence?text(p.evidence):''}
    ${p.reading?.identity_basis?kv([['核验依据',p.reading.identity_basis],['阅读备注',p.reading.notes]]):''}
    ${paperFiles(p)}
    ${p.sha256?detail('全文文件与校验',kv([['格式',p.format],['大小',p.size?`${(p.size/1024).toFixed(0)} KiB`:''],['SHA-256',p.sha256]])+source(p.source)):''}
    ${attempts.length?detail('全文获取记录（'+attempts.length+'）',`<div class="stack compact">${attempts.map(x=>`<p class="copy mini">${h([x.route,x.status,x.error,x.filename].filter(Boolean).join(' · '))}</p>`).join('')}</div>`):''}
    ${evidence.length?detail('已记录证据（'+evidence.length+'）',`<div class="stack">${evidence.map(x=>evidenceSummary(x)).join('')}</div>`):''}
    ${run.papers_ok?'':`<div class="actions">
      ${newer()?btn('全文核验与证据','review-paper',p.id):''}
      ${newer()&&fileState==='missing'?btn('获取或导入全文','attach-paper',p.id,{kind:'ghost'}):''}
      ${newer()?'':btn('移出清单','remove-paper',p.id,{kind:'ghost danger'})}</div>`}
    </article>`;
}
function discoveryPanel() {
  const all = newer() ? list(lit().discovery) : list(searchResults?.papers);
  const matching = all.filter(p=>!triageFilter||(p.status||'pending')===triageFilter);
  const log = list(lit().search_log);
  const options = {'':'全部',...labels.triage};
  return section('检索与初筛',`<form id="searchForm" class="stack">
    ${input('Europe PMC 检索式','query',query,'placeholder="留空按参考酶、目标反应与同源对照检索"')}
    <div class="actions">${submit('检索 Europe PMC')}${btn('登记或导入论文','attach-paper','manual',{kind:'ghost'})}</div>
    ${newer()?detail('追溯引文和检索条数',`<div class="two">${input('种子论文 PMID','anchor_pmid','','inputmode="numeric" pattern="[0-9]+"')}
      ${input('每条路线结果数','size','24','type="number" min="1" max="100" required')}</div>`):''}
    </form>
    ${initialDiscovery?.status==='loading'?callout('正在按参考酶和目标反应启动检索。',false,true):initialDiscovery?.error?callout(initialDiscovery.error,true):''}
    ${log.length?detail('检索记录（'+log.length+'）',`<div class="scroll"><table><thead><tr><th>路线 / 来源</th><th>检索式</th><th>返回</th><th>时间</th></tr></thead><tbody>
      ${log.slice().reverse().slice(0,40).map(x=>`<tr><td>${h(x.axis)}<br><small>${h(x.database)}</small></td><td class="copy">${h(x.query)}${x.error?`<p class="copy mini">${h(x.error)}</p>`:''}</td>
      <td class="num">${h(x.returned??'—')} / ${h(x.total??'—')}</td><td>${h(stamp(x.at))}</td></tr>`).join('')}</tbody></table></div>`):''}
    ${searchResults && !all.length?empty('此检索暂无已登记文献，查看检索记录或调整检索式。'):''}
    ${all.length?`<div class="row between"><strong>检索记录 ${matching.length} / ${all.length}</strong><div>${choose('筛选状态','triageFilter',options,triageFilter,'id="triageFilter"')}</div></div>
      <div class="stack">${matching.map((p,i)=>discoveryCard(p,all.indexOf(p))).join('')||empty('该状态没有记录。')}</div>`:''}`);
}
function discoveryCard(p,index) {
  const id = p.id||String(index);
  return detail((p.status?`[${labels.triage[p.status]}] `:'')+p.title,
    `<div class="stack compact">${paperMeta(p)}
      ${p.axes?.length?`<small>检索路线 ${h(p.axes.join('、'))}</small>`:''}
      ${p.identity_conflicts?.length?callout('发现书目标识冲突，请核对原文及 DOI。',true):''}
      ${p.abstract?text(p.abstract):''}
      ${newer()?`<form class="triage-form stack" data-id="${h(id)}">
        <div class="two">${choose('初筛决定','status',labels.triage,p.status||'pending')}${input('纳入 / 排除依据','reason',p.reason)}</div>
        <div class="actions">${submit('保存初筛','ghost')}${btn('获取或导入全文','attach-paper',id,{kind:'ghost'})}</div>
      </form>`:`<div class="actions">${btn('登记全文','attach-paper',id,{kind:'ghost'})}</div>`}</div>`);
}
function attachmentPanel() {
  const d = paperDraft;
  if (!d) return '';
  const p = d.paper || {};
  return section('登记与保存全文',`<form id="paperForm" class="stack">
    ${d.id==='manual'?`${input('题名','title',p.title,'required')}${input('期刊','journal',p.journal)}
      <div class="three">${input('年份','year',p.year)}${input('DOI','doi',p.doi)}${input('PMCID','pmcid',p.pmcid)}</div>`:`<strong>${h(p.title)}</strong>${paperMeta(p)}`}
    ${area('纳入理由','reason',d.reason||p.reason,'required')}
    ${area(newer()?'入库备注':'机制主张与正文位置','evidence',d.evidence,newer()?'':'required')}
    <label>本地 PDF <input type="file" name="pdf" accept=".pdf,application/pdf">${d.pdf?`<small class="file-caption">已选 ${h(d.pdf.name)}</small>`:''}</label>
    ${input('开放全文 HTTPS 地址','pdf_url',d.pdf_url,'type="url"')}

    <div class="actions">${submit('保存全文')}${btn('关闭表单','close-attachment','',{kind:'ghost'})}</div>
  </form>`);
}
const claimFields = [
  ['protein_id','蛋白、物种或构建体'],['source_numbering','原文位点编号'],['reaction_step','对应反应步骤'],
  ['conditions','实验条件'],['controls','原文对照'],['limitations','证据限制']
];
const claimDetails = [
  ['role','机制角色'],['substrate_atoms','底物原子'],['components','组分'],['state','反应状态'],
  ['measurement_proposal','测量构想'],['necessity','必要性'],['counterevidence','反证'],
  ['method','方法'],['measured_value','实测值'],['unit','单位'],['evidence_strength','证据强度'],['measurement_purpose','测量目的']
];
function claimForm(e,i) {
  const l=e.locator||{};
  return `<article class="subbox claim" data-index="${i}">
    <div class="row between"><h4>主张 ${i+1}</h4>${btn('移除此主张','remove-claim',i,{kind:'ghost'})}</div>
    <div class="two">${choose('证据层次','kind',labels.kind,e.kind||'experiment')}${choose('机制类别','category',labels.category,e.category||'catalysis')}</div>
    ${area('可核对的单条主张','claim',e.claim,'required')}
    <div class="three">${[
      ['page','PDF 物理页','type="number" min="1"'],['printed_page','印刷页',''],['section','小节',''],
      ['figure','图表',''],['paragraph','段落','type="number" min="1"'],['anchor','正文锚点','']
    ].map(([k,title,attrs])=>input(title,'loc_'+k,l[k],attrs)).join('')}</div>
    <div class="two">${claimFields.map(([k,title])=>input(title,k,e[k],'required')).join('')}
      ${input('参考序列位置','reference_position',e.reference_position,'type="number" min="1"')}${input('序列和构建体映射依据','mapping_basis',e.mapping_basis)}</div>
    ${detail('几何构想、定量证据与反证',`<div class="two">${claimDetails.map(([k,title])=>input(title,k,e[k])).join('')}</div>`)}
    </article>`;
}
function paperReviewPanel() {
  const draft=reviewDraft;
  const p=draft&&paperById(draft.id);
  if (!p) return '';
  const d=draft.data;
  return section('核验全文与登记证据',`<form id="paperReviewForm" class="stack">
    <strong>${h(p.title)}</strong>${paperMeta(p)}${paperFiles(p)}
    <div class="two">${choose('全文身份','identity_check',labels.identity,d.identity_check)}
      ${choose('阅读状态','reading_status',labels.reading,d.reading_status)}</div>
    ${area('身份核验依据（题名、作者、年份、DOI / PMID）','identity_basis',d.identity_basis,'required')}
    ${area('阅读或缺失说明','notes',d.notes)}
    <div id="reviewClaims" class="stack"${d.reading_status==='read'?'':' hidden'}>
    ${d.claims.map(claimForm).join('')}
    <div class="actions">${btn('添加全文证据','add-claim','',{kind:'ghost'})}</div></div>
    <div class="actions">${submit('保存核验与证据')}${btn('关闭核验','close-review','',{kind:'ghost'})}</div>
  </form>`);
}
function contextCard(row,i,type) {
  if (type==='gap') return `<article class="subbox gap-row" data-index="${i}">${input('缺口主题','topic',row.topic,'required')}
    ${area('缺失内容','details',row.details,'required')}${input('评估影响','impact',row.impact,'required')}
    ${detail('相关全文证据',sourceOptions('evidence_ids',claims(),list(row.evidence_ids)))}
    ${btn('移除缺口','remove-gap',i,{kind:'ghost'})}</article>`;
  return `<article class="subbox control-row" data-index="${i}">
    <div class="two">${input('蛋白标识 / 构建体','protein_id',row.protein_id,'required')}${choose('同源功能关系','relation',labels.relation,row.relation||'unknown')}
      ${choose('目标反应活性','target_activity',labels.activity,row.target_activity||'unknown')}${choose('实验可比性','comparability',labels.comparability,row.comparability||'unknown')}
      ${input('反应条件','conditions',row.conditions,'required')}${input('测定终点','assay_endpoint',row.assay_endpoint,'required')}</div>
    ${area('纳入与比较依据','reason',row.reason,'required')}
    ${detail('全文证据、序列与对照用途',`<div class="stack">${sourceOptions('evidence_ids',claims(),list(row.evidence_ids))}
      ${area('精确序列（验证对照必填）','sequence',row.sequence)}
      <div class="three">${input('构建体','construct',row.construct)}${input('来源编号','source_numbering',row.source_numbering)}${input('数据分组','split',row.split)}</div>
      <label class="check"><input type="checkbox" name="use_for_validation"${checked(row.use_for_validation)}>用作独立实验验证对照</label></div>`)}
    ${btn('移除对照','remove-control',i,{kind:'ghost'})}</article>`;
}
function contextPanel() {
  const controls=list(lit().controls), gaps=list(lit().gaps);
  if (contextDraft) return section('编辑同源对照与证据缺口',`<form id="contextForm" class="stack">
    <h4>同源对照</h4>${contextDraft.controls.map((x,i)=>contextCard(x,i,'control')).join('')}
    <div class="actions">${btn('添加同源对照','add-control','',{kind:'ghost'})}</div>
    <h4>证据缺口</h4>${contextDraft.gaps.map((x,i)=>contextCard(x,i,'gap')).join('')}
    <div class="actions">${btn('添加证据缺口','add-gap','',{kind:'ghost'})}</div>
    <div class="actions">${submit('保存对照与缺口')}${btn('关闭编辑','close-context','',{kind:'ghost'})}</div></form>`);
  return section('同源对照与证据缺口',
    (controls.length?controls.map(x=>`<article class="subbox"><div class="row"><strong>${h(x.protein_id)}</strong>
      ${tag(labels.relation[x.relation],'neutral')}${tag(labels.activity[x.target_activity],x.target_activity==='not_tested'?'issue':'neutral')}${tag(labels.comparability[x.comparability],'neutral')}</div>
      ${kv([['依据',x.reason],['条件',x.conditions],['测定终点',x.assay_endpoint],['证据',list(x.evidence_ids).join(' · ')]])}</article>`).join(''):empty('还没有同源酶对照。'))
    +gaps.map(x=>`<article class="subbox"><strong>${h(x.topic||'待核实')}</strong>${kv([['缺口',x.details||display(x)],['影响',x.impact],['证据',list(x.evidence_ids).join(' · ')]])}</article>`).join('')
    +(run.papers_ok?'':`<div class="actions">${btn('编辑对照与缺口','edit-context','',{kind:'ghost'})}</div>`));
}
function paperCatalog() { return run.collection_papers??papers(); }
function paperChoiceKey() { return 'enzyme-screen:papers:'+run.id+':'+(run.collection?.batch||'manual'); }
function checkedDownloads() {
  let saved=null;
  try { saved=JSON.parse(sessionStorage.getItem(paperChoiceKey()+':downloads')||'null'); } catch {}
  return new Set(paperCatalog().filter(p=>saved?saved.includes(p.id):p.recommended).map(p=>p.id));
}
function checkedPapers() {
  const saved=run.paper_selection;
  if(saved&&!saved.error) return new Set(saved.paper_ids);
  const ids=paperCatalog().filter(p=>p.asset&&p.download_selected!==false).map(p=>p.id);
  let excluded=[];
  try { excluded=JSON.parse(sessionStorage.getItem(paperChoiceKey())||'null')??(saved?ids.filter(id=>!saved.paper_ids.includes(id)):[]); } catch {}
  return new Set(ids.filter(id=>!excluded.includes(id)));
}
function progressBar(label,value,total,caption='',active=false) {
  const known=Number.isFinite(value)&&Number.isFinite(total)&&total>0;
  const pct=known?Math.min(100,Math.max(0,value/total*100)):null;
  return `<div class="progress-block" data-state="${active?'active':known&&value>=total?'done':'waiting'}"><div class="row between"><strong${active?' class="activity"':''}>${h(label)}</strong><span>${known?`${value} / ${total} · ${pct.toFixed(0)}%`:''}</span></div>
    <progress${active?' class="is-active"':''} aria-label="${h(label)}"${known?` max="${total}" value="${Math.max(0,value)}"`:active?'':' max="1" value="0"'}></progress>${caption?`<small>${h(caption)}</small>`:''}</div>`;
}
function evidencePanel() {
  const state=run.collection||{}, phase=state.phase;
  const choosing=phase==='awaiting_download';
  const active=['selection','download','reading','publish'].includes(phase);
  const chosen=choosing?checkedDownloads():checkedPapers(), locked=Boolean(run.papers_ok||(run.paper_selection&&!run.paper_selection.error));
  const published=new Map(papers().map(p=>[p.batch_paper_id||p.id,p]));
  const selectedPapers=paperCatalog().map(p=>phase==='ready'&&published.has(p.id)?{...p,...published.get(p.id),id:p.id}:p);
  const available=p=>Boolean(p.local_url||p.asset)&&p.reading?.status!=='missing';
  const downloaded=selectedPapers.filter(p=>p.local_url||p.asset).length;
  const failed=selectedPapers.filter(p=>!p.local_url&&!p.asset&&p.download_status==='failed').length;
  const search=state.search_progress||{complete:!!phase&&!['selection','stopped','error'].includes(phase),found:selectedPapers.length,selected:selectedPapers.filter(p=>!p.provisional).length};
  const download={...(state.download_progress||{total:search.complete?selectedPapers.length:0,downloaded,failed,missing:0,processed:downloaded+failed})};
  if(phase==='ready') {
    const requested=selectedPapers.filter(p=>p.download_selected!==false&&!p.provisional);
    download.total=download.processed=requested.length;
    download.downloaded=requested.filter(p=>p.local_url||p.asset).length;
    download.failed=requested.filter(p=>!p.local_url&&!p.asset&&p.download_status==='failed').length;
    download.missing=download.total-download.downloaded-download.failed;
  }
  const searchCaption=search.complete?`已发现 ${search.found} 篇 · 推荐 ${search.selected} 篇`:
    `${phase==='stopped'?'已停止':phase==='error'?'已中断':phase==='selection'?'正在核实文献与适用性':'等待任务确认'} · 已发现 ${search.found} 篇`;
  const reviewed=selectedPapers.filter(available);
  const pdfCount=reviewed.filter(PaperLibrary.readable).length;
  const webCount=reviewed.filter(p=>!PaperLibrary.readable(p)&&(p.full||p.pdfUrl)).length;
  const downloadCaption=choosing?'勾选后获取':phase==='ready'?[
    pdfCount&&`页内 PDF ${pdfCount} 篇`,webCount&&`在线原文 ${webCount} 篇`,
    reviewed.length>pdfCount+webCount&&`出版页 ${reviewed.length-pdfCount-webCount} 篇`
  ].filter(Boolean).join(' · ')||'暂无文献':
    phase==='reading'||phase==='publish'?'正在核对原文与证据':phase==='download'?`已处理 ${download.processed} 篇`:'等待选择文献';
  const confirm=choosing?btn('确认下载所选文献','confirm-download','',{disabled:!chosen.size}):
    locked?btn('进入机制规则','step','3'):phase==='ready'?btn('确认入选文献','confirm-papers','',{disabled:!chosen.size}):'';
  const review=choosing||phase==='ready';
  selectedPapers.sort((a,b)=>Number(!!b.manual)-Number(!!a.manual));
  const cards=selectedPapers.map(p=>{
    const doi=p.doi?external('DOI '+p.doi,publicationUrl(p)):p.pmid?external('PMID '+p.pmid,publicationUrl(p)):
      p.url&&p.full&&p.url!==p.full?external('机构题录',p.url):'';
    const summary=p.research_summary||p.reading?.notes||p.abstract||p.evidence||'';
    const pending=p.provisional||phase==='download'&&p.download_selected&&!available(p)&&!p.download_status;
    const inline=PaperLibrary.readable(p);
    const online=p.full||p.pdfUrl;
    const status=p.provisional?'筛选中':pending?'正在获取':available(p)?'已整理':choosing?'待选择':phase==='selection'?'已检索':p.unverified?'待核对':'';
    const evidence=claims().filter(e=>e.paper_id===p.id);
    const access=inline?btn('阅读 PDF','read-pdf',p.id,{kind:'ghost'}):
      onlineSource(p)?external(online?'在线阅读':'前往出版页',onlineSource(p)):'';
    const picked=choosing?chosen.has(p.id):phase==='selection'?p.recommended:phase==='ready'?chosen.has(p.id):p.download_selected;
    const eligible=!locked&&review&&(choosing||available(p));
    const summaryHtml=(p.authors?`<p>${h(p.authors)}</p>`:'')+(summary?`<p><strong>核读范围</strong>${h(summary)}</p>`:'')+(p.reason?`<p><strong>选择理由</strong>${h(p.reason)}</p>`:'');
    return `<article class="lit-card${paperActive?.id===p.id?' reading-active':''}" data-state="${pending?'active':available(p)?'done':'waiting'}">
      <input class="paper-choice" type="checkbox" name="${choosing?'downloadPaper':'rulePaper'}" id="choose-${h(p.id)}" value="${h(p.id)}"${checked(!p.provisional&&picked)}${disabled(!eligible)}>
      <div class="lit-meta">${tag(p.recommended?'推荐下载':p.manual?'手动补充':'相关文献',p.recommended?'':'neutral')}${h([p.journal,p.year].filter(Boolean).join(' · '))}</div>
      <h3 lang="en"><label for="choose-${h(p.id)}">${h(p.title)}</label></h3>
      ${summaryHtml?detail('文献信息与依据',summaryHtml):''}
      ${evidence.length?detail('查阅证据 · '+evidence.length,evidence.map(e=>`<p><strong>${h(e.id)}</strong> ${h(e.claim)}</p><small>${h(locatorLabel(e.locator))}</small>`).join('')):''}
      <footer>${doi}${status?tag(status,available(p)?'':'neutral',pending):''}
        <span class="paper-links">${access}${!inline&&p.pdfUrl&&p.full&&p.full!==p.pdfUrl?external('PDF',p.pdfUrl):''}</span>
      </footer></article>`;
  }).join('');
  return hero('文献与证据',tag(locked?'已确认入选文献':phase==='stopped'?'已停止':active?'文献收集中':'文献审核',locked?'':'neutral',active&&!locked))
    +`<section class="lit-work">
    ${section('',`<div class="two literature-progress">${progressBar('检索与筛选文献',search.complete?search.found:null,search.complete?search.found:null,searchCaption,phase==='selection')}
      ${progressBar('获取文献',download.processed,download.total||null,downloadCaption,phase==='download')}</div>`
      +(phase==='reading'||phase==='publish'?`<div class="reading-status activity" role="status">${phase==='reading'?'正在阅读全文并提取证据':'正在核对原文位置与证据记录'}</div>`:''))}
    ${PaperLibrary.toolbar()}
    ${state.recovery?.phase==='repairing'?callout(state.recovery.message,false,true):''}${phase==='awaiting_login'?callout(state.message)+`<div class="actions">${btn('配置 / 登录 WebVPN','download-setup','',{kind:'ghost'})}${btn('已登录，继续下载','download-resume')}${btn('跳过，使用已有全文','download-skip','',{kind:'ghost'})}</div>`:''}${phase==='error'?callout(state.error||'自动恢复未完成，请查看保留的诊断记录',true):''}${run.paper_selection?.error?callout(run.paper_selection.error,true):''}
    ${cards?`<div class="row between lit-toolbar"><p id="paperChoiceCount">${review?`${choosing?'待下载':'用于规则'} · 已选 ${chosen.size} / ${selectedPapers.length} 篇`:searchCaption}</p>
      <div class="actions">
        ${choosing?btn('仅推荐','download-choice','recommended',{kind:'ghost'})+btn('全选','download-choice','all',{kind:'ghost'})+btn('清空','download-choice','none',{kind:'ghost'}):''}
        ${phase==='ready'&&!locked?btn('调整下载名单','review-downloads','',{kind:'ghost'}):''}
        ${confirm}
      </div>
      ${paperActive?`<div class="paper-tabs">${btn('文献列表','paper-pane','list',{kind:'ghost',pressed:paperPane==='list'})}${btn('全文阅读','paper-pane','reader',{kind:'ghost',pressed:paperPane==='reader'})}</div>`:''}</div>
      <div class="papers-layout ${paperActive?'has-reader':''}" data-pane="${paperPane}"><div class="lit-list" id="paperList">${cards}</div>
      ${paperActive?`<div class="splitter paper-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="文献列表宽度" data-split="paper"></div><div id="paperSlot"></div>`:''}</div>`:''}
    </section>`;
}
function layoutPaperDock() {
  const dock=el('paperDock'), slot=el('paperSlot');
  if(!dock)return;
  dock.hidden=current!=='2A'||!paperActive||!slot||!slot.getBoundingClientRect().width;
  const full=paperFull&&!dock.hidden;
  for(const node of document.querySelectorAll('.shell,.top'))node.inert=full;
  dock.setAttribute('role',full?'dialog':'region');
  if(full)dock.setAttribute('aria-modal','true');else dock.removeAttribute('aria-modal');
  if(dock.hidden)return;
  dock.classList.toggle('reader-full',paperFull);
  if(paperFull) {dock.style.cssText='';return;}
  const rect=slot.getBoundingClientRect();
  Object.assign(dock.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
}
function loadPaperFrame(frame,url){
  frame.src=url;
  if(!url.startsWith('https://docs.google.com/viewer?'))return;
  // A 204 response can leave a newly opened preview on its initial blank document.
  setTimeout(()=>{
    if(frame.src===url&&frame.getClientRects().length&&frame.contentDocument?.URL==='about:blank')frame.src=url;
  },8000);
}
function showInlinePaper(p,location={}) {
  paperActive=p; paperPane='reader';
  let frame=paperFrames.get(p.id);
  const viewerUrl=paperViewerUrl(p,location);
  if(!frame) {
    frame=document.createElement('iframe');frame.title=p.title;frame.referrerPolicy='no-referrer';loadPaperFrame(frame,viewerUrl);
    el('paperFrames').append(frame);paperFrames.set(p.id,frame);
  } else if(frame.src!==viewerUrl)loadPaperFrame(frame,viewerUrl);
  for(const [id,f] of paperFrames)f.hidden=id!==p.id;
  el('paperTitle').textContent=p.title;
  el('paperExternal').hidden=!p.local_url;
  el('paperExternal').href=viewerUrl;
  el('paperReload').hidden=!!p.local_url;
  const save=el('paperSave');
  save.textContent=p.local_url?'下载 PDF':'原始 PDF';
  save.href=p.local_url||p.pdfUrl;
  if(p.local_url)save.download=(p.doi||p.pmid||p.id).replace(/[^a-z0-9.-]/ig,'_')+'.pdf';
  else save.removeAttribute('download');
  render();
  el('paperSlot')?.scrollIntoView({block:'nearest'});
}

function publicationUrl(p){return p.doi?'https://doi.org/'+encodeURI(p.doi):p.pmid?'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(p.pmid)+'/':p.url||'';}
function onlineSource(p){return p.full||p.pdfUrl||publicationUrl(p);}
function paperUrl(p,location={}) {
  if(!location.page&&!location.anchor)return p.local_url||onlineSource(p);
  const url=p.local_url||p.pdfUrl||onlineSource(p);
  if(!p.local_url&&!p.pdfUrl)return url;
  return url.split('#')[0]+(location.page?`#page=${encodeURIComponent(location.page)}`:`#${encodeURIComponent(location.anchor)}`);
}
function paperViewerUrl(p,locator={}) {
  if(!p.local_url&&PaperLibrary.readable(p))return 'https://docs.google.com/viewer?embedded=true&url='+encodeURIComponent(p.pdfUrl);
  const source=new URL(paperUrl(p,locator),document.baseURI);
  if(source.protocol!=='blob:'&&!source.pathname.toLowerCase().endsWith('.pdf'))return source.href;
  const page=source.hash;source.hash='';
  const viewer=new URL('vendor/pdfjs/web/viewer.html',document.baseURI);
  viewer.searchParams.set('file',source.href);
  viewer.hash=(page?page+'&':'')+'pagemode=none';
  return viewer.href;
}
async function openPaperFile(p, location={}) {
  if (!p) throw new Error('未找到登记的论文');
  p=await PaperLibrary.forReader(p);
  if(!PaperLibrary.readable(p)){
    const url=paperUrl(p,location);
    if(!/^https:\/\//.test(url))throw Error('未找到文献来源。');
    window.open(url,'_blank','noopener,noreferrer');return;
  }
  if(current==='2A') {showInlinePaper(p,location);return;}
  const url=paperViewerUrl(p,location);
  el('readerTitle').textContent=(!p.local_url&&location.page?'第 '+location.page+' 页 · ':'')+p.title;
  el('readerText').hidden=true;
  el('pdf').hidden=false;
  el('pdfLink').hidden=false;
  el('pdfLink').href=p.local_url?url:paperUrl(p,location);
  loadPaperFrame(el('pdf'),url);
  if (!el('viewer').open) {
    if(matchMedia('(max-width: 720px)').matches) el('viewer').showModal();
    else el('viewer').show();
  }
}
async function openReading(id, offset=0, locator=null) {
  const p=paperById(id);
  const body=await rpc('read_paper',{paper_id:id,offset,limit:5});
  reader=body;
  el('readerTitle').textContent=p.title;
  el('pdf').hidden=true;
  el('pdfLink').hidden=false;
  el('pdfLink').href=file('papers/'+(p.asset||p.id+'.pdf'));
  const textPanel=el('readerText');
  textPanel.hidden=false;
  textPanel.innerHTML=`<div class="stack">
      ${body.identity?detail('正文解析的书目信息',kv(Object.entries(body.identity).map(([key,value])=>[key,display(value)]))):''}
      ${list(body.warnings).map(x=>callout(x,true)).join('')}
      ${locator?callout(`要核对的位置 ${locatorLabel(locator)}`):''}
      <div class="row between"><small>${h(body.offset+1)}–${h(Math.min(body.offset+body.limit,body.total))} / ${h(body.total)}</small><div class="actions">
        ${btn('上一组','reader-page',Math.max(0,body.offset-body.limit),{kind:'ghost',disabled:body.offset===0})}
        ${btn('下一组','reader-page',body.offset+body.limit,{kind:'ghost',disabled:body.offset+body.limit>=body.total})}</div></div>
      ${list(body.blocks).map((b,i)=>`<article class="subbox"><div class="row between"><strong>${h(locatorLabel(b.locator)||'正文')}</strong>
       ${run.papers_ok?'':btn('用此位置登记证据','reader-claim',i,{kind:'ghost'})}</div>${text(b.text)}${b.truncated?'<small>当前文本块已截取，余文见原始全文。</small>':''}</article>`).join('')||empty('没有可提取的正文；请打开源文件核验。')}
    </div>`;
  textPanel.scrollTop=0;
  if (!el('viewer').open) el('viewer').showModal();
}

const units = (value, unit) => value==null ? '—' : `${value} ${unit}`;
const ratio = (used,total) => total>0&&used!=null ? Math.max(0,Math.min(100,Math.round(100*used/total))) : null;
function telemetryView() {
  if (!telemetry) return empty('正在读取 GPU 状态…',true);
  return `<div class="stack">
    <div class="row between"><small>${telemetry.sampled_at?`更新于 ${h(stamp(telemetry.sampled_at))}`:'等待更新'}</small>${tag(telemetry.stale?'数据暂未更新':'资源预览',telemetry.stale?'issue':'')}</div>
    ${telemetry.error?callout(telemetry.error,true):''}
    ${list(telemetry.msa_processes).map(p=>`<div class="subbox"><strong>MSA 搜索 · ${h(p.stage)}</strong>
      <small>PID ${h(p.pid)} · 分配 GPU ${h(p.gpu)}</small></div>`).join('')}
    <div class="gpu-grid">${list(telemetry.gpus).map(g=>{
      const used=ratio(g.used,g.total), util=number(g.util);
      const procs=list(g.processes);
      return `<article class="gpu"><div class="row between"><strong>GPU ${h(g.index)}</strong>
          ${tag(g.available?'可用':procs.some(x=>x.own)?'本任务运行':procs.length?'占用中':'状态未知',g.available?'':'issue')}</div>
        <small>${h(g.name)}</small>
        <div><small>显存 ${h(units(g.used,'MiB'))} / ${h(units(g.total,'MiB'))}</small>
          ${used==null?'':`<meter min="0" max="100" value="${used}" aria-label="显存占用百分比">${used}%</meter>`}</div>
        <div><small>计算利用率 ${util==null?'—':util+'%'}</small>${util==null?'':`<meter min="0" max="100" value="${util}" aria-label="GPU 计算利用率">${util}%</meter>`}</div>
        ${kv([['温度',units(g.temperature,'°C')],['功率',units(g.power,'W')+' / '+units(g.limit,'W')]])}
        ${procs.length?detail('进程（'+procs.length+'）',`<div class="stack compact">${procs.map(p=>`<small>PID ${h(p.pid??'—')} · ${h(units(p.memory,'MiB'))}${p.own?' · 本任务':''}</small>`).join('')}</div>`)
          :''}</article>`;
    }).join('')}</div></div>`;
}
function predictionForm() {
  const d=predictionDraft||(predictionDraft={backend:'bioofold2',gpus:[]});
  return section('开始结构预测',`<form id="predictionForm" class="stack">
    <label>预测模型 <select name="backend">${Object.entries(labels.backend).map(([key,name])=>
    `<option value="${key}"${key===d.backend?' selected':''}${disabled(telemetry?.backends?.[key]?.ready===false)}>${name}${telemetry?.backends?.[key]?.ready===false?'（不可用）':''}</option>`).join('')}</select></label>
    <div class="stack" id="gpuPicker">${gpuPicker(list(telemetry?.gpus))}</div>
    ${modelPreparation?.error?callout(modelPreparation.error,true):!modelPreparation?.ready?'<small class="activity" role="status">正在根据已确认的反应准备复合物输入…</small>':''}
    <div class="actions"><button type="submit" id="submitPrediction" disabled>开始结构预测</button></div></form>`);
}
async function prepareModelInputs() {
  if(!run?.task_ok||run.prediction||modelPreparation?.id===selected) return;
  if(run.task.reference_set?.mode==='auto' && run.task.reference_set.phase!=='ready')return;
  const id=selected, pending={id};
  modelPreparation=pending;
  try {
    const prepared=await api('prepare_prediction_inputs',{run_id:id});
    if(selected!==id||modelPreparation!==pending) return;
    pending.ready=true;
    adopt({...run,task:prepared.task,revision:prepared.revision});
  } catch(error) {
    if(selected!==id||modelPreparation!==pending) return;
    pending.error=error.message;
  }
  if(current==='2B') render();
}
function gpuPicker(devices) {
  return `<h4>选择 GPU</h4>${devices.length?devices.map(g=>`<label class="check">
    <input type="checkbox" name="gpu" value="${h(g.index)}"${checked(predictionDraft?.gpus.includes(g.index)&&g.available)}${disabled(!g.available)}>
    GPU ${h(g.index)} · ${h(g.name)} · ${h(g.available?'可选择':'已占用')}</label>`).join(''):empty('正在读取可用 GPU…',true)}`;
}
function predictionFields() {
  const f=el('predictionForm');
  if (!f) return;
  const d=predictionDraft;
  el('submitPrediction').disabled=!modelPreparation?.ready||!run.task.states.length||!telemetry||telemetry.stale||
    !telemetry.backends?.[d.backend]?.ready||!d.gpus.length||
    !d.gpus.every(id=>list(telemetry.gpus).some(g=>g.index===id&&g.available));
}
function jobsView() {
  if (!jobs) return empty('正在读取任务队列…',true);
  if (jobs.error) return callout(jobs.error,true);
  const rows=list(jobs.rows), limit=jobs.limit||pageSize;
  if (!rows.length) return empty(jobsFilter.query||jobsFilter.status?'没有符合此筛选的任务。':'队列尚未就绪。');
  return `<div class="stack"><div class="scroll"><table><thead><tr><th>候选 / 状态</th><th>流水线</th><th>尝试</th><th>时间</th><th>评分</th></tr></thead>
      <tbody>${rows.map(row=>`<tr><td class="name"><strong>${h(row.title||row.protein)}</strong><br><small>${h(row.protein)} · ${h(row.state)}</small></td>
      <td>${tag(statusLabel(row.status),row.status==='failed'?'issue':'neutral',isPending(row.status))}${row.phase&&row.phase!==row.status?` <small>${h(statusLabel(row.phase))}</small>`:''}
        ${row.detail?detail('运行详情',`<pre>${h(row.detail)}</pre>`):''}</td>
      <td class="num">${h(row.attempt??'—')}</td><td class="num"><small>${row.started_at?h(stamp(row.started_at)):'—'}
      ${row.elapsed!=null?`<br>${h(Math.round(row.elapsed))} 秒`:''}${row.finished_at?`<br>${h(stamp(row.finished_at))}`:''}</small></td>
      <td>${tag(statusLabel(row.score_status),'neutral',isPending(row.score_status))}</td></tr>`).join('')}</tbody></table></div>
      <div class="row between"><small>${jobs.offset+1}–${jobs.offset+rows.length} / ${jobs.total}</small><div class="actions">
        ${btn('上一页','jobs-prev','',{kind:'ghost',disabled:jobs.offset===0})}${btn('下一页','jobs-next','',{kind:'ghost',disabled:jobs.offset+limit>=jobs.total})}</div></div></div>`;
}
function predictionProgress() {
  const p=run.progress||{}, counts=p.structure||{}, scenes=expectedReferenceScenes();
  const workerNames=(p.structure_finished?[]:list(p.workers)).map(w=>`<article class="subbox">
    <div class="row between"><strong>GPU ${h(w.gpu)}</strong>${tag(statusLabel(w.status),w.live&&!['waiting','waiting_msa'].includes(w.status)?'':'neutral',w.live&&isPending(w.status))}</div>
    ${kv([['任务',w.candidate],['状态',w.state],['阶段开始',w.since?stamp(w.since):null],['错误',w.error]])}</article>`).join('');
  return progressBar('候选结构就绪',Number(p.candidate_ready||0),run.count,run.prediction?.import_only?'按序列与来源核验接入坐标；物理质控和结合姿态限制见下方说明':'所有必需反应状态通过校验后计为就绪',Boolean(counts.running||counts.queued))
    +progressBar('结构任务处理',Number(counts.complete||0)+Number(counts.failed||0),Object.values(counts).reduce((a,b)=>a+(Number(b)||0),0),`完成 ${counts.complete||0} · 失败 ${counts.failed||0} · 运行 ${counts.running||0} · 排队 ${counts.queued||0}`,Boolean(counts.running||counts.queued))
    +metric([['候选结构就绪',p.candidate_ready??'—'],['就绪参考状态',`${scenes.filter(k=>run.reference_preview.includes(k)).length} / ${scenes.length}`],
    ['结构状态在队',counts.queued],['结构状态运行',counts.running],['结构状态完成',counts.complete],['结构状态失败',counts.failed]])
    +(p.recovery?.phase==='reconnecting'?callout(p.recovery.message,false,true):p.sync_error?callout(p.sync_error,true):'')
    +`<div class="row">${scenes.map(key=>{
      const ready=run.reference_preview.includes(key),{accession,state}=referenceScene(key);
      const control=run.rule_summary?.reference_controls?.[accession]||(!run.rule_summary?.reference_controls&&run.rule_summary?.reference_control);
      const issues=Object.values(referenceCache[key]?.ligand_quality||control?.quality_notes?.[state]||{});
      return tag(referenceSceneLabel(key)+(ready?' · 坐标就绪':' · 等待')+(issues.length?' · '+issues.join('；'):''),issues.length?'issue':ready?'':'neutral');
    }).join('')}</div>`
    +(workerNames?`<div class="two">${workerNames}</div>`:'')
    +(counts.failed||p.sync_error||counts.queued&&!p.workers?.some(w=>w.live)?
      `<div class="actions">${btn('重试失败的预测','retry-prediction','',{kind:'ghost'})}</div>`:'')
    +(run.papers_ok?`<div class="actions">${btn('进入机制规则','step','3')}</div>`:'');
}
function structurePanel() {
  const p=run.prediction;
  const status=p?(run.progress?.structure_finished?'结构队列已处理':'预测任务已提交'):'待选择模型和 GPU';
  return hero('复合物结构预测',tag(status,p?'':'neutral',Boolean(p&&!run.progress?.structure_finished&&!run.progress?.sync_error)),
    p?(p.import_only?'已接入既有结构 · 各模型保留真实后端与来源':`${labels.backend[p.backend]||p.backend} · GPU ${p.gpus.join('、')}`):'')
    +(p?.import_quality_note?callout(p.import_quality_note,true):'')
    +section('',`<div class="row between"><h3>GPU 状态</h3>${btn('刷新状态','probe','',{kind:'ghost'})}</div><div id="telemetry">${telemetryView()}</div>`)
    +(p?section('任务进度',`<div class="stack" id="predictionProgress">${predictionProgress()}</div>`):predictionForm())
    +(p?section('',detail('结构任务明细',`<form id="jobsFilter" class="stack"><div class="two">
      ${choose('队列状态','status',{'':'全部',queued:'排队',running:'运行',complete:'完成',failed:'失败'},jobsFilter.status)}
      ${input('候选名、ID 或反应状态','query',jobsFilter.query,'maxlength="500"')}</div>
      <div class="actions">${submit('筛选队列','ghost')}</div></form><div id="jobsTable" class="jobs">${jobsView()}</div>`)):'');
}
async function sampleStructure(force=false) {
  if(sampling||!run||current!=='2B'||(busy&&!force)) return;
  sampling=true;
  const id=selected, jobPage=jobsPage, filter={...jobsFilter};
  try {
    const [g,j]=await Promise.allSettled([rpc('get_telemetry'),
      run.prediction ? rpc('get_jobs',{offset:jobPage*pageSize,limit:pageSize,...filter}) : Promise.resolve(null)]);
    if(selected!==id||current!=='2B') return;
    telemetry=g.status==='fulfilled'?g.value:{...telemetry,stale:true,error:g.reason.message};
    if(jobPage===jobsPage&&JSON.stringify(filter)===JSON.stringify(jobsFilter)) {
      if(j.status==='fulfilled'&&j.value) jobs=j.value;
      if(j.status==='rejected') jobs={error:j.reason.message};
    }
    if(el('telemetry')&&!el('telemetry').contains(document.activeElement)) el('telemetry').innerHTML=telemetryView();
    if(el('gpuPicker')) {
      const devices=list(telemetry?.gpus);
      capturePrediction();
      const form=el('predictionForm');
      for(const option of field(form,'backend').options) {
        option.disabled=telemetry?.backends?.[option.value]?.ready===false;
        option.textContent=labels.backend[option.value]+(option.disabled?'（不可用）':'');
      }
      const model=field(form,'backend');
      if(model.selectedOptions[0]?.disabled) {
        const first=[...model.options].find(o=>!o.disabled);
        if(first){model.value=first.value;predictionDraft.backend=first.value;}
      }
      predictionDraft.gpus=predictionDraft.gpus.filter(id=>devices.some(g=>g.index===id&&g.available));
      if(!el('gpuPicker').contains(document.activeElement)) el('gpuPicker').innerHTML=gpuPicker(devices);
      predictionFields();
    }
    if(el('jobsTable')&&!el('jobsTable').contains(document.activeElement)) el('jobsTable').innerHTML=jobsView();
  } finally { sampling=false; }
}
async function loadJobs() {
  jobs=await rpc('get_jobs',{offset:jobsPage*pageSize,limit:pageSize,...jobsFilter});
  if(el('jobsTable')) el('jobsTable').innerHTML=jobsView();
}

const atomText = a => a.any_of ? a.any_of.map(atomText).join(' / ') : a.position!=null ? `${a.chain}:${a.position}${a.atom?' '+a.atom:''}` : `${a.component} ${a.atom}`;
function ensureRuleDraft() {
  if(!rulesDraft) rulesDraft={revision:run.revision,dirty:false,groups:structuredClone(list(run.rules)),editing:false,index:0,checkIndex:0};
  return rulesDraft;
}
function ruleUndoStack() {
  if(!ruleUndoHistories.has(run.id)) {
    let saved=[];
    try {saved=JSON.parse(sessionStorage.getItem('enzyme-screen:rule-deletions:'+run.id)||'[]');} catch {}
    ruleUndoHistories.set(run.id,Array.isArray(saved)?saved:[]);
  }
  return ruleUndoHistories.get(run.id);
}
function persistRuleUndo() {
  try {sessionStorage.setItem('enzyme-screen:rule-deletions:'+run.id,JSON.stringify(ruleUndoStack()));} catch {}
}
function rememberRuleDeletion(entry) {
  ruleUndoStack().push(structuredClone(entry));persistRuleUndo();
}
function pruneRuleUndo() {
  const groups=workingRules();
  ruleUndoHistories.set(run.id,ruleUndoStack().filter(entry=>entry.kind==='group'
    ?!groups.some(g=>g.id===entry.value.id):!groups.some(g=>g.checks.some(c=>c.id===entry.value.id))));
  persistRuleUndo();
}
function undoRuleDeletion() {
  const stack=ruleUndoStack(),entry=stack.at(-1);if(!entry)return;
  captureRules();const d=ensureRuleDraft();let group;
  if(entry.kind==='group') {
    if(d.groups.some(g=>g.id===entry.value.id))throw new Error('同名规则已经存在，无法重复恢复。');
    group=structuredClone(entry.value);d.groups.splice(Math.min(entry.index,d.groups.length),0,group);d.checkIndex=0;
  } else {
    group=d.groups.find(g=>g.id===entry.parentId);
    if(!group)throw new Error('所属核心规则已不存在，请先恢复该核心规则。');
    if(d.groups.some(g=>g.checks.some(c=>c.id===entry.value.id)))throw new Error('这项细则已经存在，无法重复恢复。');
    d.checkIndex=Math.min(entry.index,group.checks.length);group.checks.splice(d.checkIndex,0,structuredClone(entry.value));
    group.evidence_ids=[...new Set([...list(group.evidence_ids),...list(entry.value.evidence_ids)])];
    group.weight=group.checks.reduce((sum,c)=>sum+c.weight,0);
  }
  stack.pop();persistRuleUndo();d.index=d.groups.indexOf(group);d.dirty=true;d.editing=true;accepted.clear();
  const checkId=entry.kind==='check'?checkKey(group,d.checkIndex,referenceScene(referenceState).state||run.task.states[0].id):'';
  if(displaySelection)displaySelection.add(checkId?'c:'+checkId:'g:'+group.id);
  syncRuleSelection(group.id,checkId);render();switchRulePane('rules');
  return '已撤回删除，请保存规则草稿。';
}
function defaultEndpoint(ligand=false) {
  const state=run.task.states.find(s=>s.id===referenceState)||run.task.states[0];
  const ref=referenceCache[state?.id];
  if(ligand && state?.ligands.length) {
    const l=state.ligands[0], atom=list(ref?.atoms).find(a=>!a.protein&&a.chain===l.chain);
    return {component:l.id,atom:atom?.atom||'C1'};
  }
  const atom=list(ref?.atoms).find(a=>a.protein&&a.atom==='CA');
  return {chain:atom?.chain||run.task.protein_chains[0],position:Number(atom?.position)||1,atom:'CA'};
}
function endpointEditor(spec,index) {
  const a=spec.any_of?.[0]||spec, protein=a.position!=null;
  return `<fieldset class="atom-editor" data-atom-index="${index}"><legend>原子 ${index+1}</legend>
    ${choose('所属组分','endpointKind',{protein:'蛋白残基',ligand:'底物 / 辅因子'},protein?'protein':'ligand')}
    <div class="three">${protein?choose('蛋白链','endpointChain',Object.fromEntries(run.task.protein_chains.map(x=>[x,x])),a.chain)+input('残基编号','endpointPosition',a.position,'type="number" min="1" max="'+run.task.reference.sequence.length+'" required'):
      choose('小分子','endpointComponent',Object.fromEntries(run.task.states.flatMap(s=>s.ligands).map(l=>[l.id,l.name||l.id])),a.component)}
    ${input('原子名称（等价原子用 / 分隔）','endpointAtom',spec.any_of?spec.any_of.map(x=>x.atom).join('/'):a.atom||'CA','required')}</div></fieldset>`;
}
function ruleEditor(g,i) {
  const n=Math.max(0,Math.min(rulesDraft.checkIndex||0,g.checks.length-1)),c=g.checks[n];
  rulesDraft.checkIndex=n;
  return `<article class="subbox rule-edit" data-index="${i}"><div class="row between"><h4>编辑核心规则</h4>${btn('收起编辑','hide-rule-editor','',{kind:'ghost'})}</div>
    ${input('核心规则名称','title',g.title,'required')}${area('生化解释','explanation',g.explanation,'required')}
    <small>权重合计 ${(g.checks.reduce((v,c)=>v+(Number(c.weight)||0),0)*100).toFixed(3)}%</small>
    ${detail('核心规则文献依据',sourceOptions('evidence_ids',claims(),list(g.evidence_ids)))}
    <div class="actions">${btn('新增细则','add-check',g.id,{kind:'ghost'})}${btn('删除核心规则','remove-rule',g.id,{kind:'ghost danger'})}</div>
    ${c?choose('编辑细则','editCheck',Object.fromEntries(g.checks.map((x,j)=>[j,(j+1)+'. '+(x.description||x.id)])),String(n),'id="editCheck"')+`
    <fieldset class="check-editor" data-check-index="${n}"><legend>编辑细则</legend>
      ${input('细则名称','checkDescription',c.description||'','required')}
      <div class="two">${choose('检查内容','checkOperator',{residue_identity:'残基化学身份',distance:'原子间距离',angle:'三原子夹角'},c.operator)}
      ${input('独立权重（%）','checkWeight',(c.weight||0)*100,'type="number" min="0" max="100000" step="any" required')}</div>
      ${choose('生化用途','functionalGroup',{critical_identity:'催化身份',chemistry:'口袋化学',scaffold:'蛋白支架',contacts:'底物接触',preorganization:'反应前组织'},c.functional_group)}
      ${c.operator==='residue_identity'?input('允许的残基（三字母，用逗号分隔）','checkAllowed',list(c.allowed).join(', '),'required'):
        `<div class="two">${input('评分中心（'+(c.operator==='distance'?'Å':'°')+'）','checkCenter',c.center,'type="number" step="any" required')}${input('评分宽度（'+(c.operator==='distance'?'Å':'°')+'）','checkWidth',c.width,'type="number" min="0.000001" max="180" step="any" required')}</div>`}
      ${c.atoms.map(endpointEditor).join('')}
      ${detail('适用反应状态',run.task.states.map(st=>`<label class="check"><input type="checkbox" name="checkState" value="${h(st.id)}"${checked(checkStates(c).includes(st.id))}>${h(st.id)}</label>`).join(''))}
      ${detail('细则文献依据',sourceOptions('checkEvidence',claims().filter(e=>list(g.evidence_ids).includes(e.id)),c.evidence_ids||g.evidence_ids))}
      ${btn('删除此细则','remove-check',c.id,{kind:'ghost danger'})}</fieldset>`:empty('请新增一项细则。')}
    <small id="liveRuleNote" role="status"></small></article>`;
}

function expectedReferenceScenes() {
  const branches=list(run?.task.reference_set?.branches);
  return list(run?.task.states).flatMap(s=>{
    if(!branches.length)return [s.id];
    const refs=branches.filter(b=>!s.branches||s.branches.includes(b.representative));
    return refs.map(b=>b.representative===run.task.reference.accession?s.id:b.representative+'--'+s.id);
  });
}
function allReferenceScenesReady() {
  const scenes=expectedReferenceScenes();
  return scenes.length>0 && scenes.every(key=>run.reference_preview.includes(key));
}
function referenceScene(key) {
  const split=key.indexOf('--');
  if(split<0||run.task.states.some(s=>s.id===key))return {accession:run.task.reference.accession,state:key};
  return {accession:key.slice(0,split),state:key.slice(split+2)};
}
function referenceSceneLabel(key) {
  const {accession,state}=referenceScene(key);
  return accession+' · '+(state==='reactants'?'反应物':state==='mandelonitrile_R'?'R-扁桃腈':state);
}
function checkStates(check) {
  return check.states || list(run.task.states).map(state=>state.id);
}
function checkKey(group,index,state) { return group.checks[index].id?`${group.checks[index].id}.${state}`:`${group.id}.${index+1}.${state}`; }

function referenceGroups(ref) {
  if(!rulesDraft?.dirty&&compiled().length) return compiled().map(g=>({...g,checks:g.checks.filter(c=>!c.scene||c.scene===(ref.scene||ref.state))}));
  const state=run.task.states.find(s=>s.id===ref.state);
  const atoms=new Map(list(ref.atoms).map(a=>[JSON.stringify([a.chain,a.protein?String(a.position):null,a.atom]),a]));
  const qualityIssue=spec=>spec.any_of?spec.any_of.map(qualityIssue).find(Boolean):ref.ligand_quality?.[spec.component];
  function endpoint(spec) {
    if(spec.any_of) return spec.any_of.map(endpoint).find(Boolean)||null;
    const protein=spec.position!=null;
    const chain=protein?spec.chain:state?.ligands?.find(l=>l.id===spec.component)?.chain;
    return atoms.get(JSON.stringify([chain,protein?String(spec.position):null,spec.atom||'CA']))?.xyz || null;
  }
  return workingRules().map(g=>({...g,checks:list(g.checks).flatMap((c,i)=>{
    if(c.reference_accession && c.reference_accession!==ref.reference_accession && !c.mappings?.[ref.reference_accession])return [];
    if(c.reference_accession && c.reference_accession!==ref.reference_accession){
      const mapping=c.mappings[ref.reference_accession];c={...c,atoms:mapping.atoms,states:mapping.states||c.states};
    }
    if(c.geometry_exclusion_reason||!checkStates(c).includes(ref.state)) return [];
    const issue=c.atoms.map(qualityIssue).find(Boolean);
    if(issue)return [{...c,id:checkKey(g,i,ref.state),state:ref.state,points:[],center:null,unmeasured_reason:issue}];
    const original=run.rules.find(x=>x.id===g.id)?.checks.find(x=>x.id===c.id);
    const cached=compiled().find(x=>x.id===g.id)?.checks.find(x=>x.id===checkKey(g,i,ref.state)&&(!x.scene||x.scene===(ref.scene||ref.state)));
    if(cached && original && ruleSnapshot(c)===ruleSnapshot(original)) return [cached];
    const specs=list(c.atoms).map(a=>a.any_of?.find(x=>endpoint(x))||a);
    const points=specs.map(endpoint);
    const measured={...c,atoms:specs,id:checkKey(g,i,ref.state),state:ref.state,points,target_center:c.center,center:null,
      diagnostic:ref.backend==='protenix'&&c.atoms.some(a=>a.component)};
    if(points.every(p=>p?.length===3&&p.every(Number.isFinite))) {
      const difference=(a,b)=>a.map((v,j)=>v-b[j]);
      if(c.operator==='distance'&&points.length===2) measured.center=Math.hypot(...difference(points[0],points[1]));
      if(c.operator==='angle'&&points.length===3) {
        const u=difference(points[0],points[1]),v=difference(points[2],points[1]),norm=Math.hypot(...u)*Math.hypot(...v);
        if(norm) measured.center=Math.acos(Math.max(-1,Math.min(1,u.reduce((sum,x,j)=>sum+x*v[j],0)/norm)))*180/Math.PI;
      }
    }
    return [measured];
  })}));
}
function evidenceCell(ids) {
  return list(ids).map(id=>{
    const e=claims().find(x=>x.id===id);
    if(!e) return '';
    const p=evidencePaper(e.paper_id), page=e.locator?.page;
    const citation=[p?.journal||p?.doi||p?.title||e.paper_id,p?.year].filter(Boolean).join(' · ');
    const label=citation+(page?' · 第 '+page+' 页':'');
    const link=PaperLibrary.readable(p)?btn(label,'locate-evidence',id,{kind:'link-like'}):
      p?external(label,paperUrl(p,e.locator)):h(label);
    return `<div class="rule-source"><span>${h(e.claim)}</span><small>${link}</small></div>`;
  }).join('');
}
function ruleTable(rules) {
  const visible=referenceCache[referenceState]?referenceGroups(referenceCache[referenceState]):compiled();
  const accession=referenceState?referenceScene(referenceState).accession:run.task.reference.accession;
  const groups=rules.map((g,i)=>{
    const checks=list(g.checks), selectable=checks.filter(c=>!c.geometry_exclusion_reason), used=new Set(checks.flatMap(c=>c.evidence_ids||g.evidence_ids||[]));
    const extra=list(g.evidence_ids).filter(id=>!used.has(id));
    const groupCell=`<th scope="rowgroup" rowspan="${Math.max(1,checks.length)+(extra.length?1:0)}">
      <div class="rule-choice"><input type="checkbox" name="useGroup" value="${h(g.id)}" aria-label="使用核心规则 ${h(g.title)}"${checked(selectable.length>0&&selectable.every(c=>c.enabled!==false))}${disabled(!selectable.length)}>${btn(`${i+1}. ${g.title}`,'view-group',g.id,{kind:'rule-select',pressed:activeGroup===g.id})}</div>
      <small>${checks.every(c=>c.weight!=null)?'细则权重合计 '+(g.weight*100).toFixed(2)+'%':'权重 '+h(g.weight)}</small>${g.explanation?detail('生化依据',text(g.explanation)):''}
      <div class="rule-row-actions">${btn('编辑','edit-rules',g.id,{kind:'link-like'})}${btn('新增细则','add-check',g.id,{kind:'link-like'})}${btn('删除','remove-rule',g.id,{kind:'link-like danger'})}</div></th>`;
    const rows=(checks.length?checks:[null]).map((c,j)=>{
      if(!c) return `<tr>${groupCell}<td></td><td></td></tr>`;
      const compiledGroup=visible.find(x=>x.id===g.id);
      const mapping=c.mappings?.[accession],branch=mapping?accession:c.reference_accession;
      const states=checkStates(c);
      const controls=(states.includes(referenceState)?[referenceState]:states).map(state=>{
        const match=compiledGroup?.checks.find(x=>x.id===checkKey(g,j,state)&&(!x.scene||!referenceState||x.scene===referenceState));
        const id=match?.id||checkKey(g,j,state);
        const label=states.length>1?' · '+state:'';
        const value=match?.unmeasured_reason?' · 未测量（'+match.unmeasured_reason+'）':match?.center!=null?` · ${match.center.toFixed(2)} ${c.operator==='distance'?'Å':'°'}`:'';
        return btn(`${i+1}.${j+1} ${c.description||labels.op[c.operator]||c.operator}${label}${value}`,'view-check',id,{kind:'rule-select',pressed:activeCheck===id});
      }).join('');
      const unit=c.operator==='distance'?'Å':'°';
      const parameter=c.operator==='residue_identity'?list(c.allowed).join(' / '):
        (c.center!=null?'评分中心 '+Number(c.center).toFixed(2)+' '+unit+' · ':'')+(c.width!=null?'评分宽度 '+c.width+' '+unit:'');
      const ids=c.evidence_ids||g.evidence_ids;
      const sources=evidenceCell(ids)||list(g.papers).map(id=>{
        const p=paperById(id);return p?.asset?btn(p.title,'read-pdf',id,{kind:'link-like'}):h(p?.title||id);
      }).join(' ');
      return `<tr>${j?'':groupCell}<td><div class="rule-choice"><input type="checkbox" name="useCheck" value="${h(c.id)}" aria-label="使用细则 ${h(c.description||c.id)}"${checked(c.enabled!==false)}${disabled(Boolean(c.geometry_exclusion_reason))}><div>${controls}</div></div>${c.geometry_exclusion_reason?`<small>${h(c.geometry_exclusion_reason)} · 不参与评分</small>`:''}<small>${h([run.task.reference_set.ids.length>1&&branch,list(mapping?.atoms||c.atoms).map(atomText).join(' → '),parameter,c.weight!=null?'独立权重 '+(c.weight*100).toFixed(4)+'%':''].filter(Boolean).join(' · '))}</small><div class="rule-row-actions">${btn('编辑','edit-check',c.id,{kind:'link-like'})}${btn('删除','remove-check',c.id,{kind:'link-like danger'})}</div></td><td>${sources}</td></tr>`;
    }).join('');
    return `<tbody data-group="${h(g.id)}">${rows}${extra.length?`<tr><td>整组依据</td><td>${evidenceCell(extra)}</td></tr>`:''}</tbody>`;
  }).join('');
  return `<table class="rule-table"><colgroup><col style="width:24%"><col style="width:34%"><col></colgroup><thead><tr><th>核心规则</th><th>对应细则</th><th>文献依据</th></tr></thead>${groups}</table>`;
}
function rulesPanel() {
  pruneRuleUndo();
  if(run.paper_selection&&!run.papers_ok) {
    const choice=run.paper_selection, issue=choice.error||run.collection?.error;
    return hero('机制规则',tag('已确认 '+choice.paper_ids.length+' 篇文献','neutral'),
      issue?'所选文献的证据需要处理。':'')
      +(issue?callout(issue,true):callout('全文证据整理中',false,true))+btn('查看入选文献','step','2A',{kind:'ghost'});
  }
  const states=list(run.reference_preview);
  const rules=workingRules();
  restoreApprovals();
  const editing=Boolean(rulesDraft?.editing);
  const allStates=states.length>0 && allReferenceScenesReady();
  const next=run.rules_ok?btn('查看排名','step','4'):btn('确认并评分','confirm-rules','',{disabled:!allStates||!rules.length});
  const manage=detail('编辑与更多',`<div class="actions">
    ${btn('新增规则','add-rule','',{kind:'ghost'})}
    ${btn('测量与预览','preview-rules','',{kind:'ghost',disabled:!rules.length||!allStates||Boolean(rulesDraft?.dirty)})}
    ${ruleUndoStack().length?btn('撤回删除','undo-rule-delete','',{kind:'ghost'}):''}
    </div>${!run.rules_ok?detail('导入 JSON 草稿',`<form id="ruleImport" class="stack">
      ${area('规则组、来源 ID 和计算检查','groups',JSON.stringify(rules,null,2),'class="code" required')}
      ${submit('保存导入的规则','ghost')}</form>`):''}`,editing);
  return hero('机制规则',tag(rulesDraft?.dirty?'有未保存修改':run.rules_ok?'规则已确认':'专家审核',run.rules_ok&&!rulesDraft?.dirty?'':'neutral'))
    +(!run.prediction?section('',`<div class="row between"><span>已确认文献，请先选择模型和 GPU，启动结构预测。</span>${btn('前往结构预测','step','2B')}</div>`):'')
    +section('',`<div class="rule-switch" aria-label="审核视图">
        <button class="ghost" type="button" data-pane="structure" aria-controls="ruleStructure" aria-pressed="true">复合物结构</button>
        <button class="ghost" type="button" data-pane="rules" aria-controls="ruleReview" aria-pressed="false">规则与依据</button>
      </div><div class="rule-area"><div id="ruleStructure" class="stack rule-molecule">
          <div class="row between model-head"><h3>参考蛋白与底物</h3>
            ${states.length>1?`<select aria-label="切换参考复合物" name="referenceState" id="refState">${opts(Object.fromEntries(states.map(s=>[s,referenceSceneLabel(s)])),referenceState||states[0])}</select>`:
              states.length?tag(referenceSceneLabel(states[0]),'neutral'):''}</div>
          ${states.length?`<div class="model-source"><span>${h(Demo.cases[run.key].name)} · BiooFold2</span>
            <a id="referenceDownload" download>下载 CIF</a></div>`:''}
          ${states.length?'<small id="referenceControl" hidden></small><div id="referenceQuality" hidden></div><div id="structureMount" aria-label="可互动的参考结构"></div>':empty('等待参考复合物。可先保存机制规则草稿。',Boolean(run.prediction&&!run.progress?.structure_finished&&!run.progress?.sync_error))}
        </div><div class="splitter rule-divider" role="separator" tabindex="0" aria-orientation="vertical" aria-label="复合物结构宽度" aria-controls="ruleStructure ruleReview" data-split="structure" title="拖动调整结构宽度，双击恢复默认"></div><div id="ruleReview" class="stack rule-pane">
          <div class="rule-toolbar">
            <div class="row between"><h3>规则审核</h3>
              <div class="actions" id="draftActions"${rulesDraft?.dirty?'':' hidden'}>
                ${btn('放弃修改','close-rules','',{kind:'ghost'})}${btn('保存修改','save-rule-draft')}
              </div>
              <div id="ruleNext"${rulesDraft?.dirty||!rules.length?' hidden':''}>${next}</div>
            </div>
            <div class="row between rule-controls">
              <label class="check"><input id="useAllRules" type="checkbox" name="useAll">全选</label>
              <span id="ruleSelectionCount"></span>
              <div class="rule-manage">${manage}</div>
            </div>
          </div>
          ${editing?`<form id="ruleForm" class="stack">
            ${rulesDraft.revision!==run.revision?callout('原草稿已有更新。请重新载入后再保存。',true):''}
            ${rulesDraft.groups.length?choose('当前核心规则','ruleIndex',Object.fromEntries(rulesDraft.groups.map((g,i)=>[i,(i+1)+'. '+(g.title||'新机制规则')])),String(rulesDraft.index),'id="ruleIndex"')+ruleEditor(rulesDraft.groups[rulesDraft.index],rulesDraft.index):''}</form>`:''}
          <div id="ruleTable">${rules.length?ruleTable(rules):''}</div>
          ${rules.length?'' :(run.rule_draft?.phase==='error'?
              callout(run.rule_draft.error,true)+btn('重新起草','retry-rule-draft','',{kind:'ghost'}):
              empty(run.rule_draft?.phase==='drafting'?'正在从入选全文证据提取机制细则，并归纳为供专家审核的核心规则。':
                run.rule_draft?.phase==='waiting_states'?'等待反应建模状态就绪。':run.rule_draft?.phase==='waiting_reference'?'等待参考复合物，以核实完整口袋细则；候选结构可继续并行准备。':'尚无机制规则草稿。',['drafting','waiting_states','waiting_reference'].includes(run.rule_draft?.phase)))}
        </div></div>`,'rule-workbench');
}
function ruleDisplayControls(){
  return `<div class="actions structure-selection">${btn('叠加所选','toggle-overlay','',{kind:'ghost',pressed:overlayRules})}
    ${btn('显示全部','show-all-rules','',{kind:'ghost'})}${btn('清空标注','clear-rule-display','',{kind:'ghost'})}<small id="overlayStatus"></small></div>`;
}
async function mountViewer() {
  const mount=el('structureMount');
  if (!mount) return;
  if (!window.EnzymeViewer) { mount.textContent='结构查看组件未加载。'; return; }
  if (!viewerHost) {
    viewerHost=document.createElement('div');
    viewerHost.className='enzyme-structure';
    mount.append(viewerHost);
    viewer=new window.EnzymeViewer(viewerHost);
    viewerHost.querySelector('.ev-display-options summary').insertAdjacentHTML('afterend',ruleDisplayControls());
    viewer.onFocus=(g,c)=>c?locateCheck(c):g?locateGroup(g):actions['show-all-rules']();
  } else if (viewerHost.parentNode!==mount) mount.append(viewerHost);
  const id=selected, panel=current;
  if (panel!=='3'||!run.reference_preview.length) return;
  if (!run.reference_preview.includes(referenceState)) referenceState=run.reference_preview[0];
  const state=referenceState;
  const ref=referenceCache[state]||await rpc('get_reference',{state});
  if (selected!==id||current!==panel||referenceState!==state) return;
  referenceCache[state]=ref;
  Studio.showModel(ref.reference_accession,state);
  el('referenceDownload').href=Demo.path(run.key,ref.reference_accession,state);
  const recipe=run.task.states.find(s=>s.id===ref.state);
  const control=run.rule_summary?.reference_controls?.[ref.reference_accession]||(!run.rule_summary?.reference_controls&&run.rule_summary?.reference_control);
  const info=[];
  if(Number.isFinite(control?.score)&&Number.isFinite(control?.coverage)&&!rulesDraft?.dirty)info.push('参考自身机制分 '+control.score.toFixed(3)+'，已启用细则覆盖率 '+(100*control.coverage).toFixed(0)+'%');
  if(ref.quality_review?.replacement_seed!=null)info.push('质检重试采用 BF2 种子 '+ref.quality_review.replacement_seed);
  if(Number.isFinite(ref.quality_review?.nearest_contact_angstrom)){
    const q=ref.quality_review;
    info.push('最近蛋白–配体重原子距离 '+q.nearest_contact_angstrom.toFixed(2)+' Å（'+q.nearest_protein_atom+' ↔ '+q.nearest_ligand_atom+'）');
  }
  el('referenceControl').hidden=!info.length;
  el('referenceControl').textContent=info.join(' · ');
  const issues=Object.entries(ref.ligand_quality||{}).map(([k,v])=>(recipe.ligands.find(l=>l.id===k)?.name||k)+'：'+v);
  el('referenceQuality').hidden=!issues.length;
  el('referenceQuality').textContent=issues.length?'参考配体校验：'+issues.join('；')+'。涉及该配体的几何细则标为未测量。':'';
  if(el('ruleTable'))el('ruleTable').innerHTML=ruleTable(workingRules());
  await viewer.update({key:`predicted:${state}:${ref.cif_sha256||id}`,url:Demo.path(run.key,ref.reference_accession,state),
    reference:{...ref,component_names:Object.fromEntries(recipe.ligands.map(l=>[l.chain,l.name]))},groups:referenceGroups(ref),groupId:activeGroup,checkId:activeCheck,selection:displaySelection==null?null:[...displaySelection],label:ref.reference_accession});
}

async function ranking() {
  const id=selected, page=resultsPage, filter={...rankFilter};
  const next=await rpc('get_results',{offset:page*50,limit:50,...filter});
  if(id===selected&&page===resultsPage&&JSON.stringify(filter)===JSON.stringify(rankFilter)) results=next;
}
function rankingSignature(){return JSON.stringify([results?.total,results?.filtered_total,results?.done,results?.offset,results?.rows?.map(r=>[r.id,r.score,r.coverage]),results?.histogram]);}
const scoreText=(v,d=3)=>number(v)==null?'—':Number(v).toFixed(d);
function histogramView(r) {
  const bins=list(r.histogram),max=Math.max(0,...bins);
  if(!max)return empty('等待评分结果');
  const start=Math.floor(bins.findIndex(Boolean)/5)*5;
  const axis=run.modified?'重排评分':'机制兼容性原始分';
  const range=i=>(i/bins.length).toFixed(2);
  const peak=bins.indexOf(max);
  return `<div class="distribution"><div class="hist-scale"><span>${max}</span><span>候选数</span><span>0</span></div><div>
    <div class="hist" role="img" aria-label="${axis}分布，共 ${r.total} 条，最高区间 ${range(peak)} 至 ${range(peak+1)}，${max} 条">
      ${bins.slice(start).map((n,j)=>`<div class="bar" title="${range(j+start)}–${range(j+start+1)} · ${n} 条" style="height:${n/max*100}%"></div>`).join('')}
    </div><div class="axis"><span>${range(start)}</span><span>${axis}</span><span>1.00</span></div>
    <small class="hist-summary">${r.total.toLocaleString('en-US')} 条 · 中位数 ${scoreText(r.median)} · 峰值区间 ${range(peak)}–${range(peak+1)}</small>
  </div></div>`;
}
function scorePanel() {
  const c=run.progress?.scores||{},r=results||{rows:[],total:0,groups:[],failures:[],histogram:[]};
  const unassigned=c.unassigned??list(r.failures).filter(x=>x.status==='unassigned'||x.unassigned).length;
  const failed=list(r.failures).filter(x=>x.status!=='unassigned'&&!x.unassigned).length, count=r.filtered_total??r.total;
  const scoring=Boolean(!r.done&&(run.progress?.score_busy||c.running||c.queued));
  const allPage=r.rows.length&&r.rows.every(x=>rankSelection.has(x.id));
  return hero('候选评分排名',tag(r.done?'评分完成':'分批评分',r.done?'':'neutral',scoring),run.modified?'评分已更新 · 基于归档数据':run.task.reference_set.ids.length>1?'按分支内百分位排序，分布图采用原始分。':'按原始分排序')
    +`<div class="score-overview">${section('评分概览',metric([['候选总数',run.count],['已获排名',r.total],...(r.low_confidence?[['低置信参考分支',r.low_confidence]]:[]),['评分失败',failed],...(unassigned?[['未能归类',unassigned]]:[]),['待处理',Math.max(0,run.count-r.total-failed-unassigned)]])
      +progressBar('已处理',r.total+failed+unassigned,run.count,'',scoring)+(failed?tag(failed+' 条未评分，未列入推荐','neutral'):''))}${section('得分分布',histogramView(r))}</div>`
    +section('候选与机制规则',`<form id="rankFilter" class="rank-toolbar">${input('搜索候选名称或 ID','query',rankFilter.query,'maxlength="500" placeholder="输入候选名称"')}
      ${choose('展示顺序','sort',{rank:'排名顺序',score_asc:'排序分从低到高',native:'原始分从高到低',coverage:'覆盖率从高到低',title:'候选名称'},rankFilter.sort)}${submit('应用','ghost')}</form>
      <div class="row between rank-actions"><div class="row">${btn('排名表','rank-mode','table',{kind:'ghost',pressed:rankMode==='table'})}${btn('规则热图','rank-mode','heatmap',{kind:'ghost',pressed:rankMode==='heatmap'})}</div>
      <div class="row"><span id="rankChosen">已选 ${rankSelection.size} 条</span>${btn('清空选择','rank-clear','',{kind:'ghost'})}${btn('导出已选','rank-export','',{disabled:!rankSelection.size||!r.done})}${r.done?btn('实验选样','to-experiment','',{kind:'ghost'}):''}</div></div>
      ${r.rows.length?`<div class="scroll ranking-scroll" id="rankingScroll"><table class="ranking-table ${rankMode==='heatmap'?'heatmap-table':''}"><thead><tr>
      <th class="pin-rank"><label class="check"><input type="checkbox" name="rankAll" aria-label="选择本页全部候选"${checked(allPage)}>排名</label></th><th class="pin-name">候选</th><th class="pin-score">${run.task.reference_set.ids.length>1&&!run.modified?'排序分':'总分'}</th>
      ${rankMode==='table'?'<th>覆盖率</th><th>限制状态</th>':''}${r.groups.map(g=>`<th>${h(g.title)}</th>`).join('')}</tr></thead><tbody>
      ${r.rows.map(x=>`<tr class="${rankSelection.has(x.id)?'rank-selected':''}"><td class="pin-rank"><label class="check"><input name="rankCandidate" type="checkbox" value="${h(x.id)}" aria-label="选择 ${h(x.title)}"${checked(rankSelection.has(x.id))}>${h(x.rank)}</label></td>
      <td class="pin-name name">${btn(x.title,'candidate-detail',x.id,{kind:'link-like'})}<small title="${h(x.assignment?.basis||'')}">${h([x.id,x.reference_accession,x.assignment?.low_confidence?'低置信归属':''].filter(Boolean).join(" · "))}</small></td>
      <td class="pin-score num"><strong>${scoreText(x.score,4)}</strong>${run.task.reference_set.ids.length>1&&!run.modified?`<small>原始分 ${scoreText(x.native,4)}</small>`:''}${x.lower!==x.upper?`<small>${scoreText(x.lower)}–${scoreText(x.upper)}</small>`:''}</td>
      ${rankMode==='table'?`<td class="num">${scoreText(x.coverage*100,1)}%</td><td>${h(x.limiting_state||'—')}</td>`:''}
      ${r.groups.map(g=>{const v=x.groups?.[g.id],color=v?`background:hsl(174 45% ${96-Math.max(0,Math.min(1,Number(v.score)||0))*66}%);color:${v.score>.65?'white':'#173e43'}`:'';
        return `<td class="heat" style="${color}" title="${h(g.title)} · 得分 ${scoreText(v?.score)} · 覆盖率 ${scoreText(v?.coverage*100,1)}%">${scoreText(v?.score,2)}</td>`;}).join('')}</tr>`).join('')}
      </tbody></table></div><div class="row between"><small>显示 ${r.offset+1}–${r.offset+r.rows.length} / ${count} 条${rankFilter.query?'（筛选结果）':''}</small><div class="actions">
      ${btn('上一页','rank-prev','',{kind:'ghost',disabled:resultsPage===0})}${btn('下一页','rank-next','',{kind:'ghost',disabled:(resultsPage+1)*50>=count})}</div></div>`:empty('没有符合条件的候选。')}
      ${r.failures?.length?detail(unassigned?'未纳入排名的候选':'评分失败记录',r.failures.map(x=>text((x.title||x.id)+' · '+(x.error||x.detail||'未返回详情'))).join('')):''}`)
    +(candidate?candidatePanel():'');
}
function candidatePanel() {
  const x=candidate, definitions=new Map(list(run.rules).flatMap(g=>list(g.checks).map(c=>[c.id,{...c,group:g.title}])));
  return `<section class="box candidate-detail" id="candidateDetail"><div class="row between"><h3>${h(x.title)}</h3>${btn('关闭详情','candidate-close','',{kind:'ghost'})}</div>
    ${metric([['排名',x.rank],['排序分',scoreText(x.score,4)],['分支原始分',scoreText(x.native,4)],['覆盖率',scoreText(x.coverage*100,1)+'%']])}
    ${x.assignment?.low_confidence?callout(x.assignment.basis):''}
    <div class="candidate-columns"><div><label>复合物状态<select id="candidateState">${run.task.states.map(s=>`<option value="${h(s.id)}"${s.id===candidateState?' selected':''}>${h(s.title||s.id)}</option>`).join('')}</select></label><div id="candidateMount" class="candidate-mount"></div></div>
    <div class="scroll atomic-scores"><table><thead><tr><th>细则</th><th>观测值</th><th>得分</th><th>权重</th><th>总分贡献</th></tr></thead><tbody>
      ${Object.entries(x.checks||{}).map(([id,v])=>{const d=definitions.get(id);return `<tr><td>${h(d?.description||id)}<small>${h(d?.group||'')}</small>${v.reason?`<small>${h(v.reason)}</small>`:''}</td><td>${h(v.value??'—')} ${h(v.unit||'')}</td><td>${scoreText(v.score)}</td><td>${scoreText(v.effective_weight??v.weight,4)}</td><td>${scoreText(v.contribution,4)}</td></tr>`;}).join('')}
    </tbody></table></div></div></section>`;
}
function mountCandidate() {
  if(!candidate||!el('candidateMount'))return;
  candidateViewer=attachEntryViewer(candidateViewer,el('candidateMount'),'protein');
  const url=Demo.path(run.key,candidate.reference_accession,candidateState);
  void candidateViewer.instance.update({key:url,url,label:candidate.title+' · 共用参考模型 '+candidate.reference_accession,format:'cif'}).catch(e=>note(e.message,true));
}
function exportReceipt() {
  if(!exportState)return '';
  const phases={preparing:'正在准备导出任务',packing:'正在打包排名、序列与结构',transferring:'正在准备本地结果包',reporting:'正在整理报告与审核记录'};
  if(phases[exportState.phase])return progressBar(phases[exportState.phase],null,null,'',true);
  if(exportState.phase==='error')return callout(exportState.error,true);
  if(exportState.phase!=='ready')return '';
  const scope=exportState.scope?.ids?'手动选择':exportState.scope?.top?'前 '+exportState.scope.top+' 名':'全部已获排名候选';
  return `<div class="export-receipt"><strong>已准备：${h(scope)} · ${exportState.count} 条</strong><small>${h(stamp(exportState.at))} · ${(exportState.bytes/1048576).toFixed(1)} MB</small>
    <a class="button" href="${file(exportState.file)}" download="酶筛选结果.zip">下载结果包</a></div>`;
}
function reportPanel() {
  const t=run.task,ready=Boolean(run.report||results?.done), total=results?.total||0;
  const selectedCount=exportScope==='selected'?rankSelection.size:exportScope==='top'?Math.min(Number(exportTop)||0,total):total;
  const generating=['preparing','packing','transferring','reporting'].includes(exportState?.phase);
  return hero('报告与导出',tag(ready?'结果已就绪':'等待评分',ready?'':'neutral'),`${t.reference.accession} · EC ${t.reference.ec}`)
    +`<div class="report-layout"><div class="report-preview">
      ${section('',`<header class="report-heading">
        <div><h3>筛选分析报告</h3><h2>${h(t.reference.name)}</h2><p class="copy">${h(t.equation)}</p></div>
        <img src="demo/brand/hidim-bio.svg" alt="塰维生物">
      </header>
        ${metric([['已获排名',total],['入选文献',papers().length],['核心规则',run.rules.length],['底层细则',run.rules.flatMap(g=>g.checks||[]).length]])}
        <nav class="report-sections"><a href="#reportReference">参考酶与反应</a><a href="#reportLiterature">文献与规则</a><a href="#reportScores">筛选结果</a></nav>`)}
      <section class="box" id="reportReference"><h3>参考酶与反应</h3>${kv([...(t.reference_set?.branches?.length?[['参考范围',t.reference_set.ids.join('、')],['机制分支',t.reference_set.branches.map(b=>b.name+' · '+b.representative).join('；')]]:[]),['UniProt',t.reference.accession],['来源物种',[t.brief?.species_zh,t.reference.organism].filter(Boolean).join(' · ')],['功能',t.brief?.function_zh],['目标反应',t.equation],['结构模型',labels.backend[run.prediction?.backend]]])}</section>
      <section class="box" id="reportLiterature"><h3>入选文献与机制规则</h3><ol class="report-paper-list">${papers().map(p=>`<li><strong>${h(p.title)}</strong><small>${h([p.journal,p.year].filter(Boolean).join(' · '))} ${PaperLibrary.readable(p)?btn('阅读 PDF','read-pdf',p.id,{kind:'link-like'}):external(p.full||p.pdfUrl?'在线原文':'出版页',onlineSource(p))}</small><p>${h(p.reason)}</p></li>`).join('')}</ol>
        <div class="report-rule-list">${run.rules.map(g=>`<article><strong>${h(g.title)}</strong><small>${list(g.checks).length} 条细则</small><p>${h(g.explanation)}</p></article>`).join('')}</div></section>
      <section class="box" id="reportScores"><h3>筛选结果分布</h3>${histogramView(results||{})}<div class="actions">${btn('查看完整排名','step','4')}${run.report?`<a class="button ghost" target="_blank" rel="noopener" href="${file(run.report)}">打开独立报告</a>`:''}</div></section>
      ${section('审核记录',kv([['任务确认',stamp(run.task_ok?.at)],['文献确认',stamp(run.papers_ok?.at)],['规则确认',stamp(run.rules_ok?.at)]]))}
    </div><aside class="box export-panel"><h3>导出筛选结果</h3>
      ${ready?`<form id="exportForm" class="stack">${choose('候选范围','scope',{all:'全部已获排名候选',top:'排名前 N 条',selected:'在排名页手动勾选的候选'},exportScope)}
      <div id="exportN"${exportScope==='top'?'':' hidden'}>${input('前 N 条','top',exportTop,`type="number" min="1" max="${Math.max(1,total)}" required`)}</div>
      <p id="exportCount">包含 ${selectedCount} 条候选</p><ul class="package-list"><li>所选候选排名表与细则得分</li><li>对应 FASTA 序列</li><li>参考复合物结构与候选索引</li><li>完整任务报告、文献与规则</li><li>原始提交 FASTA 与导出范围记录</li></ul>
      <button type="submit"${disabled(generating||!selectedCount)}>准备下载包</button></form>`:empty('全部候选处理后可导出。')}
      ${ready?btn('进入实验与主动学习','step','6',{kind:'ghost'}):''}<div id="exportStatus" aria-live="polite">${exportReceipt()}</div></aside></div>`;
}
async function pollExport() {
  if(!selected||!['4','5'].includes(current))return;
  const id=selected;
  const next=await rpc('get_export');
  if(id!==selected)return;
  if(JSON.stringify(next)!==JSON.stringify(exportState)) {
    exportState=next;
    if(el('exportStatus')){
      el('exportStatus').innerHTML=exportReceipt();
      el('exportStatus').closest('.export-panel').dataset.state=next.phase==='ready'?'done':'active';
    }
    const button=el('exportForm')?.querySelector('button[type=submit]');
    if(button) button.disabled=['preparing','packing','transferring','reporting'].includes(next.phase)||!(exportScope==='selected'?rankSelection.size:results?.total);
  }
}
function render() {
  const content=el('content');
  Studio.before();
  const same=!!run&&content.dataset.view===selected+':'+current;
  const pane=same?document.querySelector('.rule-switch [aria-pressed=true]')?.dataset.pane:null;
  const tableScroll=same?el('ruleReview')?.scrollTop:0;
  const scrolls=same?['paperList','rankingScroll'].map(id=>[id,el(id)?.scrollTop||0,el(id)?.scrollLeft||0]):[];
  const detailKey=summary=>summary.closest('.lit-card')?.querySelector('.paper-choice')?.id||summary.textContent;
  const open=new Set(same?[...content.querySelectorAll('details[open]>summary')].map(detailKey):[]);
  navigation();
  const views={'1':taskPanel,'2A':evidencePanel,'2B':structurePanel,'3':rulesPanel,'4':scorePanel,'5':reportPanel,'6':Experiments.panel};
  content.innerHTML=views[current]();
  content.dataset.view=selected+':'+current;
  Studio.after(same);
  if(el('ruleReview')) {
    switchRulePane(pane||'structure');
    el('ruleReview').scrollTop=tableScroll||0;
    applySplit('structure',splitValues.structure);
  }
  for (const summary of content.querySelectorAll('details>summary')) {
    if(open.has(detailKey(summary))) summary.parentElement.open=true;
  }
  if(current==='2B') {predictionFields();void prepareModelInputs();}
  if(current==='2A') reviewFields();
  for(const [id,top,left] of scrolls)if(el(id)){el(id).scrollTop=top;el(id).scrollLeft=left;}
  paperResize.disconnect();if(el('paperSlot'))paperResize.observe(el('paperSlot'));layoutPaperDock();
  if(current==='4') {mountCandidate();syncRankSelection();}
  if(current==='5')updateExportControls();
  if(current==='1'&&el('reactionAssets')) syncEntryAssets();
  if(current==='6') Experiments.bind();
  if(current==='3') void mountViewer().catch(e=>note(e.message,true));
  if(current==='3') {syncRuleSelection(activeGroup,activeCheck);syncRuleChecks();}
  renderKey=signature(run);
  rankingKey=rankingSignature();
}
async function refresh(force=false) {
  if(!force&&current==='6')return;
  if(!selected||refreshing||document.body.classList.contains('is-resizing')||busy&&!force) return;
  if(force&&rulesDraft?.dirty&&!window.confirm('有未保存的规则修改。是否放弃修改并刷新？'))return;
  refreshing=true;
  const id=selected;
  try {
    const item=await rpc('get_run');
    if(id!==selected||busy&&!force) return;
    if(force) {
      taskDraft=null; modelPreparation=null; labelsEditing=false; rulesDraft=null; contextDraft=null; reviewDraft=null; accepted.clear();
      chemistryKey=''; chemistry=null; proteinCatalog=null;
    }
    if(item.codex_deleted_at){await openRun('');await refreshList();note('此任务已移入回收站。');return;}
    adopt(item);
    if(['4','5'].includes(current)&&run.rules_ok) await ranking();
    if(selected!==id||busy&&!force) return;
    const focused=document.activeElement;
    if(!force&&current!=='2A'&&focused?.closest('#content form,#content input,#content textarea,#content select,#content summary,#content .enzyme-structure')) {
      if(current==='2B'&&el('predictionProgress')) el('predictionProgress').innerHTML=predictionProgress();
      return;
    }
    if(force||signature(run)!==renderKey||['4','5'].includes(current)&&rankingSignature()!==rankingKey) {
      if(!allowed(current)) current='1';
      render();
    }
  } finally { refreshing=false; }
}
function captureTask(dirty=false) {
  const f=el('taskForm');
  if(!f||!taskDraft) return;
  const d=taskDraft.data;
  d.equation=val(f,'equation'); d.summary=val(f,'summary');
  const b=d.brief;
  Object.assign(b,take(f,['reference_basis','species_zh','function_zh']));
  for(const [name,keys] of [['assembly',['type','stoichiometry','source','description']],['structure',['kind','id','source','description']]]) {
    b[name]={...b[name],...Object.fromEntries(keys.map(key=>[key,val(f,name+'_'+key)]))};
  }
  b.reaction={...b.reaction,id:val(f,'reaction_id'),direction:val(f,'direction'),mapped_smiles:val(f,'mapped_smiles'),
    components:[...f.querySelectorAll('.component')].map((x,i)=>({...b.reaction.components[i],...take(x,['name','role','stoichiometry','identifier','stereochemistry','smiles'])})),
    conditions:val(f,'conditions'),assay:{...b.reaction.assay,endpoint:val(f,'assay_endpoint'),method:val(f,'assay_method'),limits:val(f,'assay_limits')},source:val(f,'reaction_source')};
  if(dirty) taskDraft.dirty=true;
}
function capturePrediction() {
  const f=el('predictionForm');
  if(!f) return;
  predictionDraft={backend:val(f,'backend'),gpus:selectedValues(f,'gpu').map(Number)};
}
function capturePaper() {
  const f=el('paperForm');
  if(!f||!paperDraft) return;
  if(paperDraft.id==='manual') paperDraft.paper={...paperDraft.paper,...take(f,['title','journal','year','doi','pmcid'])};
  Object.assign(paperDraft,take(f,['reason','evidence','pdf_url']));
  paperDraft.pdf=field(f,'pdf').files[0]||paperDraft.pdf;
}
function captureReview(dirty=false) {
  const f=el('paperReviewForm');
  if(!f||!reviewDraft) return;
  const d=reviewDraft.data;
  Object.assign(d,take(f,['identity_check','reading_status','identity_basis','notes']));
  d.claims=[...f.querySelectorAll('.claim')].map((node,i)=>{
    const record={...d.claims[i],...take(node,['kind','category','claim','mapping_basis',...claimFields.map(([key])=>key),...claimDetails.map(([key])=>key)])};
    record.locator={};
    for(const key of ['page','printed_page','section','figure','paragraph','anchor']){
      const value=byName(node,'loc_'+key).value.trim();
      if(value) record.locator[key]=['page','paragraph'].includes(key)?Number(value):value;
    }
    const pos=byName(node,'reference_position').value.trim();
    if(pos) record.reference_position=Number(pos); else delete record.reference_position;
    return record;
  });
  if(dirty) reviewDraft.dirty=true;
}
function captureContext(dirty=false) {
  const f=el('contextForm');
  if(!f||!contextDraft) return;
  const d=contextDraft;
  d.controls=[...f.querySelectorAll('.control-row')].map((node,i)=>({
    ...d.controls[i],...take(node,['protein_id','relation','target_activity','comparability','conditions','assay_endpoint','reason','sequence','construct','source_numbering','split']),
    evidence_ids:selectedValues(node,'evidence_ids'),use_for_validation:byName(node,'use_for_validation').checked
  }));
  d.gaps=[...f.querySelectorAll('.gap-row')].map(node=>({...take(node,['topic','details','impact']),evidence_ids:selectedValues(node,'evidence_ids')}));
  if(dirty) d.dirty=true;
}
function captureRules(dirty=false) {
  const node=el('ruleForm')?.querySelector('.rule-edit');
  if(!node||!rulesDraft) return;
  const g=rulesDraft.groups[Number(node.dataset.index)];
  Object.assign(g,take(node,['title','explanation']),{evidence_ids:selectedValues(node,'evidence_ids')});
  const card=node.querySelector('.check-editor');
  if(card) {
    const c=g.checks[Number(card.dataset.checkIndex)];
    const oldAtoms=c.atoms;
    c.description=byName(card,'checkDescription').value;
    c.operator=byName(card,'checkOperator').value;
    const percent=Number(byName(card,'checkWeight').value);
    if(percent!==c.weight*100)c.weight=percent/100;
    c.functional_group=byName(card,'functionalGroup').value;
    c.states=selectedValues(card,'checkState');c.evidence_ids=selectedValues(card,'checkEvidence');
    if(byName(card,'checkAllowed')) c.allowed=byName(card,'checkAllowed').value.toUpperCase().split(/[,，/\s]+/).filter(Boolean);
    if(byName(card,'checkCenter')) c.center=Number(byName(card,'checkCenter').value);
    if(byName(card,'checkWidth')) c.width=Number(byName(card,'checkWidth').value);
    c.atoms=[...card.querySelectorAll('.atom-editor')].map((block,i)=>{
      const protein=byName(block,'endpointKind').value==='protein',old=oldAtoms[i],oldLeaf=old.any_of?.[0]||old;
      const base=protein?{chain:byName(block,'endpointChain')?.value||run.task.protein_chains[0],position:Number(byName(block,'endpointPosition')?.value)||1}:
        {component:byName(block,'endpointComponent')?.value||run.task.states[0].ligands[0]?.id||''};
      const atoms=byName(block,'endpointAtom').value.trim().split(/[ /,，]+/).filter(Boolean);
      if(atoms.length<2) return {...base,atom:atoms[0]||''};
      const same=protein?oldLeaf.chain===base.chain&&oldLeaf.position===base.position:oldLeaf.component===base.component;
      return {any_of:atoms.map(atom=>({...base,atom})),binding_id:same&&old.binding_id?old.binding_id:'core_'+(protein?base.chain+'_'+base.position:base.component)};
    });
    const count={residue_identity:1,distance:2,angle:3}[c.operator];
    c.atoms=c.atoms.slice(0,count);
    while(c.atoms.length<count) c.atoms.push(defaultEndpoint(c.atoms.length===1));
    if(c.operator==='residue_identity') {
      if(!c.atoms[0].position || c.atoms[0].any_of) c.atoms=[defaultEndpoint()];
      c.allowed ||= ['ALA'];delete c.center;delete c.width;
    } else {c.center??=3.3;c.width??=1.2;delete c.allowed;}
    c.diagnostic=run.prediction?.backend==='protenix'&&c.atoms.some(a=>a.component||a.any_of?.some(x=>x.component));
    if(c.diagnostic)c.weight=0;
  }
  g.weight=g.checks.reduce((sum,c)=>sum+(Number(c.weight)||0),0);
  if(dirty) {rulesDraft.dirty=true;accepted.clear();}
}
function syncRuleChecks() {
  const rules=workingRules(),checks=rules.flatMap(g=>g.checks).filter(c=>!c.geometry_exclusion_reason),n=checks.filter(c=>c.enabled!==false).length;
  for(const box of document.querySelectorAll('[name="useGroup"]')) {
    const cs=(rules.find(g=>g.id===box.value)?.checks||[]).filter(c=>!c.geometry_exclusion_reason),used=cs.filter(c=>c.enabled!==false).length;
    box.checked=cs.length>0&&used===cs.length;box.indeterminate=used>0&&used<cs.length;
  }
  if(el('useAllRules')) {el('useAllRules').checked=checks.length>0&&n===checks.length;el('useAllRules').indeterminate=n>0&&n<checks.length;}
  if(el('ruleSelectionCount'))el('ruleSelectionCount').textContent=`已选 ${n} / ${checks.length} 项细则`;
  if(el('draftActions'))el('draftActions').hidden=!rulesDraft?.dirty;
  if(el('ruleNext'))el('ruleNext').hidden=!!rulesDraft?.dirty||!rules.length;
  const save=document.querySelector('[data-action="save-rule-draft"]');if(save)save.disabled=!rulesDraft?.dirty;
  const confirm=document.querySelector('[data-action="confirm-rules"]');if(confirm)confirm.disabled=Boolean(rulesDraft?.dirty)||!n||!allReferenceScenesReady();
  const preview=document.querySelector('[data-action="preview-rules"]');if(preview)preview.disabled=Boolean(rulesDraft?.dirty)||!n||!allReferenceScenesReady();
}
let rulePreviewTimer;
function updateRulePreview() {
  clearTimeout(rulePreviewTimer);
  rulePreviewTimer=setTimeout(()=>{
    if(current!=='3')return;
    if(el('ruleTable'))el('ruleTable').innerHTML=ruleTable(workingRules());
    syncRuleChecks();syncRuleSelection(activeGroup,activeCheck);
    void mountViewer().catch(e=>note(e.message,true));
  },100);
}
async function saveRuleDraft() {
  captureRules();
  if(!rulesDraft?.dirty)return;
  if(el('ruleForm')&&!el('ruleForm').reportValidity())return;
  const groups=structuredClone(rulesDraft.groups);
  for(const g of groups)g.weight=g.checks.reduce((sum,c)=>sum+c.weight,0);
  const undo=structuredClone(ruleUndoStack());
  const changed=await rpc(run.rules_ok?'revise_rules':'save_rules',{groups,revision:rulesDraft.revision});
  if(selected!==changed.id){Experiments.reset();rankSelection.clear();candidate=null;resultsPage=0;exportState=null;}
  run=changed;selected=changed.id;rulesDraft=null;accepted.clear();results=null;exportZip=null;
  ruleUndoHistories.set(run.id,undo);persistRuleUndo();
  Studio.route('?run='+selected+'&step=3');await refreshList();render();
  return '规则草稿已保存，原有评分结果已保留。';
}
function reviewFields() {
  const region=el('reviewClaims');
  if(!region) return;
  region.hidden=val(el('paperReviewForm'),'reading_status')!=='read';
  for(const field of region.querySelectorAll('input,select,textarea,button')) field.disabled=region.hidden;
}
function scrollForm(id) {
  el(id)?.scrollIntoView({block:'start',behavior:'smooth'});
}
function as64(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
function reviewPaper(id, locator=null) {
  const p=paperById(id);
  if(!p) throw new Error('找不到论文记录');
  if(reviewDraft?.id!==id) reviewDraft={id,revision:run.revision,dirty:false,data:{
    identity_check:p.reading?.identity_check||'unverified',reading_status:p.reading?.status||(p.asset?'pending':'missing'),
    identity_basis:p.reading?.identity_basis||'',notes:p.reading?.notes||'',
    claims:structuredClone(claims().filter(e=>e.paper_id===id))}};
  if(locator) {
    reviewDraft.data.reading_status='read';
    reviewDraft.data.claims.push({kind:'experiment',category:'catalysis',locator:structuredClone(locator)});
    reviewDraft.dirty=true;
  }
  render();scrollForm('paperReviewForm');
}
function uniqueID(used,prefix) {
  let n=1;
  while(used.has(prefix+n)) n++;
  return prefix+n;
}
function editTaskCollection(action) {
  captureTask(true);
  const components=taskDraft.data.brief.reaction.components;
  if(action==='add-component') components.push({name:'',role:components.length?'product':'substrate',stoichiometry:'1'});
  else components.pop();
  render();
}
function selectAnnotation(value) {
  if(!value) return;
  captureTask(true);
  const ref=run.task.reference;
  const reaction=list(ref.reactions).filter(x=>x.ec===ref.ec&&x.equation)[Number(value.slice(1))];
  if(!reaction) return;
  const d=taskDraft.data,r=d.brief.reaction;
  if(d.equation!==reaction.equation) { r.components=[];r.mapped_smiles=''; }
  d.equation=reaction.equation;
  const identifier=list(reaction.sources).find(x=>/^RHEA:\d+$/i.test(x.id||''))?.id||'';
  r.id=identifier;
  r.source=identifier?'https://www.rhea-db.org/rhea/'+identifier.split(':')[1]:ref.uniprot||'UniProt';
  r.direction=/<=>|⇌|↔|\breversible\b/i.test(reaction.equation)?'reversible':/→|->/.test(reaction.equation)?'forward':'';
  render();
}
function editRuleCollection(action,id) {
  captureRules();const d=ensureRuleDraft(),groups=d.groups;
  if(action==='add-rule') {
    groups.push({id:uniqueID(new Set(groups.map(g=>g.id)),'rule'),title:'新核心规则',explanation:'',weight:0,evidence_ids:[],checks:[]});
    d.index=groups.length-1;d.checkIndex=0;
  } else {
    const index=groups.findIndex(g=>g.id===id);
    if(index<0)return;
    rememberRuleDeletion({kind:'group',index,value:groups[index]});
    groups.splice(index,1);d.index=Math.max(0,Math.min(index,groups.length-1));d.checkIndex=0;
  }
  d.dirty=true;d.editing=true;accepted.clear();render();switchRulePane('rules');
}
function editCheck(id) {
  captureRules();const d=ensureRuleDraft();
  d.index=d.groups.findIndex(g=>g.checks.some(c=>c.id===id));
  if(d.index<0)return;
  d.checkIndex=d.groups[d.index].checks.findIndex(c=>c.id===id);d.editing=true;
  render();switchRulePane('rules');el('ruleReview').scrollTop=0;
  void locateCheck(checkKey(d.groups[d.index],d.checkIndex,referenceScene(referenceState).state||run.task.states[0].id));
  if(document.querySelector('.rule-switch')?.offsetWidth)switchRulePane('rules');
}
function syncRuleSelection(groupId,checkId) {
  activeGroup=groupId||''; activeCheck=checkId||'';
  document.querySelector('[data-action="toggle-overlay"]')?.setAttribute('aria-pressed',String(overlayRules));
  if(el('overlayStatus'))el('overlayStatus').textContent=displaySelection==null?'显示全部':displaySelection.size?'已叠加 '+displaySelection.size+' 项':'未选择展示项';
  for(const group of document.querySelectorAll('.rule-table [data-group]')) group.classList.toggle('selected',group.dataset.group===activeGroup);
  for(const button of document.querySelectorAll('.rule-table button[aria-pressed]')) {
    const isCheck=button.dataset.action==='view-check';
    const selected=displaySelection==null || displaySelection.has((isCheck?'c:':'g:')+button.dataset.id);
    button.setAttribute('aria-pressed',String(selected));
  }
  for(const row of document.querySelectorAll('.rule-table tbody tr')) row.classList.toggle('selected-check',Boolean(row.querySelector('[data-action="view-check"][aria-pressed="true"]')));
}
function selectRule(groupId,checkId,state) {
  const token=checkId?'c:'+checkId:'g:'+groupId;
  if(overlayRules) {
    if(displaySelection==null)displaySelection=new Set();
    if(checkId&&displaySelection.has('g:'+groupId)) {
      displaySelection.delete('g:'+groupId);
      const group=workingRules().find(g=>g.id===groupId);
      group.checks.forEach((c,i)=>checkStates(c).forEach(st=>{const key=checkKey(group,i,st);if(key!==checkId)displaySelection.add('c:'+key);}));
    } else if(displaySelection.has(token))displaySelection.delete(token);else displaySelection.add(token);
  } else displaySelection=new Set([token]);
  if(state&&run.reference_preview.includes(state)) referenceState=state;
  if(el('refState')) el('refState').value=referenceState;
  syncRuleSelection(groupId,checkId);
  if(state&&!run.reference_preview.includes(state)) {
    if(viewer) viewer.focus(null,null);
    return '当前细则所需的参考结构尚未就绪。';
  }
  if(document.querySelector('.rule-switch')?.offsetWidth) switchRulePane('structure',true);
  return mountViewer();
}
function checkScene(c,state) {
  const scene=referenceScene(referenceState);
  if(scene.state===state && c.mappings?.[scene.accession])return referenceState;
  return c.reference_accession && c.reference_accession!==run.task.reference.accession?c.reference_accession+"--"+state:state;
}
function locateCheck(id) {
  for(const g of workingRules()) {
    for(const [i,c] of list(g.checks).entries()) {
      const state=checkStates(c).find(s=>checkKey(g,i,s)===id);
      if(state) return selectRule(g.id,id,checkScene(c,state));
    }
  }
}
function locateGroup(id) {
  const group=workingRules().find(g=>g.id===id);
  if(!group) return;
  const states=list(group.checks).flatMap(c=>checkStates(c).map(s=>checkScene(c,s)));
  return selectRule(id,'',states.includes(referenceState)?referenceState:states.find(s=>run.reference_preview.includes(s))||states[0]);
}

async function showTrash() {
  trashRows=await api('list_runs',{deleted:true});
  el('trashItems').innerHTML=trashRows.map(r=>`<article class="subbox"><div class="row between"><strong>${h(r.accession)} · ${r.count} 条候选</strong>${btn('恢复任务','task-restore',r.id,{kind:'ghost'})}</div><p>${h(r.equation||'尚未定义反应')}</p><small>删除于 ${h(stamp(r.deleted_at))} · ${h(r.id)}</small></article>`).join('')||empty('回收站为空。');
  if(!el('taskTrash').open)el('taskTrash').showModal();
}
let downloadSetupState=null;
let downloadSetupError='';
async function openDownloadSetup() {
  downloadSetupError='';
  downloadSetupState=await api('get_download_setup');
  const d=downloadSetupState;
  el('downloadSetupBody').innerHTML=`<p>本地预览，不会连接学校账户。请勿填写登录信息。</p>
    <form id="downloadSetupForm" class="stack">
    ${input('联系邮箱（可选）','email',d.email)}${input('学校代号（可选，可只填入口）','school',d.school)}
    ${input('高校 WebVPN 入口（可选）','webvpn_url',d.webvpn_url,'type="url" placeholder="https://webvpn.example.edu.cn"')}
    <div class="actions">${submit('检查配置')}${btn('预览学校登录','download-login','',{kind:'ghost'})}</div></form>
    <div id="downloadSetupStatus" role="status" aria-live="polite"></div>`;
  showDownloadSetupStatus(d);
  if(!el('downloadSetup').open)el('downloadSetup').showModal();
}
function showDownloadSetupStatus(d) {
  if(!el('downloadSetupStatus'))return;
  el('downloadSetupStatus').innerHTML=downloadSetupError||d.phase==='error'?callout(downloadSetupError||d.error,true):callout(d.message||'正在检查配置…',false,d.phase==='configuring');
}
async function saveDownloadSetup(login=false) {
  const f=el('downloadSetupForm');
  downloadSetupError='';
  try {
    downloadSetupState=await api('configure_download_tools',{email:val(f,'email'),school:val(f,'school'),webvpn_url:val(f,'webvpn_url'),login});
  } catch(e) { downloadSetupError=e.message; }
  showDownloadSetupStatus(downloadSetupState||{});
}
const actions={
  ...Studio.actions,
  ...PaperLibrary.actions,
  ...Experiments.actions,
  async 'to-experiment'(){Experiments.useRanking();await actions.step('6');},
  'paper-forget':PaperLibrary.forget,
  'download-setup':openDownloadSetup,
  'download-setup-close'(){el('downloadSetup').close();},
  'download-login'(){return saveDownloadSetup(true);},
  async 'download-resume'(){await rpc('resume_literature_download',{batch:run.collection.batch});run=await rpc('get_run');render();},
  async 'download-skip'(){await rpc('resume_literature_download',{batch:run.collection.batch,skip_webvpn:true});run=await rpc('get_run');render();},
  async 'brief-retry'(){run.brief_preparation=await rpc('prepare_brief',{retry:true});render();},
  'trash-open':showTrash,
  'trash-close'(){el('taskTrash').close();},
  async 'task-delete'(){
    if(!window.confirm(`删除此任务？\n${run.task.reference.accession} · ${run.count} 条候选\n${run.task.equation||''}\n任务将移入可恢复的回收站，已保存的结构和结果文件不会被清除。`))return;
    await rpc('delete_run',{revision:run.revision});await openRun('');await refreshList();return '任务已移入回收站。';
  },
  async 'task-restore'(id){const row=trashRows.find(r=>r.id===id);if(!row)return;await api('restore_run',{run_id:id,revision:row.revision});await refreshList();await showTrash();return '任务已恢复。';},
  'substrate-add'(){captureSubstrates();if(createSubstrates.length>=20)throw new Error('最多可指定 20 个底物。');createSubstrates.push(blankSubstrate());el('substrateInputs').innerHTML=substrateInputs();},
  'substrate-remove'(index){captureSubstrates();createSubstrates.splice(Number(index),1);el('substrateInputs').innerHTML=substrateInputs();},
  async 'substrate-resolve'(index){await resolveSubstrate(Number(index));},
  'copy-sequence':async()=>{await navigator.clipboard.writeText(run.task.reference.sequence);return '已复制氨基酸序列。';},
  'compound-image'(id) {
    const c=list(chemistry?.components).find(x=>String(x.index)===id);if(!c?.image)return;
    el('chemicalTitle').textContent=c.name;el('chemicalImage').src=relatedAsset(c.image);el('chemicalPreview').showModal();
  },
  'compound-close'(){el('chemicalPreview').close();},
  'paper-pane'(pane){paperPane=pane;render();},
  'paper-full'(){paperFull=!paperFull;layoutPaperDock();el('paperDock').querySelector('button')?.focus();},
  'paper-reload'(){const frame=paperFrames.get(paperActive.id);frame.src=frame.src;},
  'paper-close'(){paperActive=null;paperFull=false;render();},
  'rank-mode'(mode){rankMode=mode;render();},
  'rank-clear'(){rankSelection.clear();render();},
  async 'rank-export'(){exportScope='selected';await actions.step('5');void pollExport();},
  'candidate-detail'(id){candidate=results.rows.find(r=>r.id===id);candidateState=candidate.limiting_state||run.task.states[0]?.id||'';render();el('candidateDetail')?.scrollIntoView({block:'start',behavior:'auto'});},
  'candidate-close'(){candidate=null;render();},
  async 'retry-rule-draft'() {run.rule_draft=await rpc('retry_rule_draft');render();},
  async step(id) {
    if(!allowed(id)) return;
    el('flowToggle').setAttribute('aria-expanded','false');
    current=id;
    Studio.route('?run='+encodeURIComponent(selected)+'&step='+encodeURIComponent(id));
    if(id==='4'||id==='5') {await ranking();void pollExport();}
    render();
    el('content').focus({preventScroll:true});
    window.scrollTo(0,0);
    if(id==='2B') void sampleStructure(true);
  },
  async 'copy-smiles'(id) {
    const row=list(chemistry?.components).find(x=>String(x.index)===id);
    if(!row?.smiles) return;
    await navigator.clipboard.writeText(row.smiles);
    return `已复制${row.name}的 SMILES。`;
  },
  async 'copy-rules'() {
    await navigator.clipboard.writeText(`请用酶筛选工具读取任务 ${selected}，用专家勾选文献的全文证据、对应对照和参考结构制定机制规则。逐条引用已确认的证据 ID，注明检查、适用反应状态及权重依据，保存草稿供我核对。`);
    return '已复制规则协作指令。';
  },
  'task-edit'() {
    if(!taskDraft) taskDraft=newTaskDraft();
    taskDraft.editing=true;
    render();scrollForm('taskForm');
  },
  'task-close'() { captureTask();taskDraft.editing=false;render(); },
  async 'refresh-definition'() {
    run=await rpc('refresh_definition',{revision:run.revision});render();
    return '反应简报已更新。';
  },
  'label-edit'() { labelsEditing=true;render();scrollForm('labelForm'); },
  'label-close'() { labelsEditing=false;render(); },
  'add-component'() { editTaskCollection('add-component'); },
  'remove-component'() { editTaskCollection('remove-component'); },
  async 'confirm-references'() {
    run=await rpc('confirm_references',{revision:run.revision});
    await actions.step('2A');
    void prepareModelInputs();
  },
  async 'confirm-task'() {
    if(taskDraft?.dirty) throw new Error('任务表单有修改，请先保存草稿。');
    const approved=Boolean(run.task_ok);
    if(!approved) run=await rpc('confirm_task',{revision:run.revision});
    taskDraft=null;
    if(run.task.reference_set?.mode==='auto'&&run.task.reference_set.phase!=='ready') {
      render();
      return '已确认反应，正在查找有实验证据的参考蛋白。';
    }
    await actions.step('2A');
    void prepareModelInputs();
    return approved?'':'已确认反应，可以开始收集文献和设置复合物建模。';
  },
  experimental(id) {
    experimental=id;
    el('proteinAssets').innerHTML=enzymeStructure(run.task);
      el('proteinInfo').innerHTML=entryEvidence(run.task,run.task.brief||{});
    return mountEntryModels();
  },
  'substrate-model':id=>selectEntryMolecule('substrate',id),
  'product-model':id=>selectEntryMolecule('product',id),
  'attach-paper'(id) {
    const p=id==='manual'?{}:paperById(id)||list(searchResults?.papers)[Number(id)];
    if(!p) throw new Error('找不到检索记录');
    capturePaper();
    if(paperDraft?.id!==id) paperDraft={id,paper:p,reason:p.reason||'',evidence:p.evidence||'',pdf_url:'',pdf:null};
    render();scrollForm('paperForm');
  },
  'close-attachment'() { paperDraft=null;render(); },
  'review-paper'(id) { captureReview();reviewPaper(id); },
  'close-review'() { reviewDraft=null;render(); },
  'add-claim'() {
    captureReview(true);reviewDraft.data.claims.push({kind:'experiment',category:'catalysis',locator:{}});render();
  },
  'remove-claim'(id) {
    captureReview(true);reviewDraft.data.claims.splice(Number(id),1);render();
  },
  async 'remove-paper'(id) { run=await rpc('remove_paper',{paper_id:id});render(); },
  'read-pdf'(id) { return openPaperFile(paperById(id)); },
  'read-text'(id) { return openReading(id); },
  'reader-page'(id) { return openReading(reader.paper.id,Number(id)); },
  'reader-claim'(id) {
    const p=reader.paper, l=reader.blocks[Number(id)].locator;
    el('viewer').close();
    captureReview();
    reviewPaper(p.id,l);
  },
  async 'locate-evidence'(id) {
    const e=claims().find(x=>x.id===id), p=e&&evidencePaper(e.paper_id);
    if(!p) throw new Error('没有找到对应的证据原文');
    if(p.asset||p.local_url) return openPaperFile(p,e.locator);
    await openReading(p.id,0,e.locator);
  },
  'edit-context'() {
    contextDraft={revision:run.revision,dirty:false,controls:structuredClone(list(lit().controls)),
      gaps:list(lit().gaps).map(x=>typeof x==='string'?{topic:'待核实',details:x,impact:'由专家判断',evidence_ids:[]}:structuredClone(x))};
    render();scrollForm('contextForm');
  },
  'close-context'() { contextDraft=null;render(); },
  'add-control'() { captureContext(true);contextDraft.controls.push({});render(); },
  'remove-control'(id) { captureContext(true);contextDraft.controls.splice(Number(id),1);render(); },
  'add-gap'() { captureContext(true);contextDraft.gaps.push({});render(); },
  'remove-gap'(id) { captureContext(true);contextDraft.gaps.splice(Number(id),1);render(); },
  async 'confirm-papers'() {
    if(reviewDraft?.dirty||contextDraft?.dirty) throw new Error('还有文献审核草稿，请先保存当前修改。');
    const paper_ids=[...checkedPapers()];
    if(!paper_ids.length) throw new Error('请至少勾选一篇用于制定规则的文献。');
    run=await rpc('confirm_papers',{revision:run.revision,batch:run.collection?.batch||null,paper_ids});
    reviewDraft=null;paperDraft=null;contextDraft=null;
    await actions.step('3');
    return '已确认 '+paper_ids.length+' 篇规则来源文献。';
  },
  async 'review-downloads'(){
    run=await rpc('review_downloads');paperActive=null;paperFull=false;render();
  },
  'download-choice'(mode) {
    sessionStorage.setItem(paperChoiceKey()+':downloads',JSON.stringify(paperCatalog().filter(p=>mode==='all'||mode==='recommended'&&p.recommended).map(p=>p.id)));
    render();
  },
  async 'confirm-download'() {
    if(!(await api('get_download_setup')).configured){await openDownloadSetup();return '请先完成下载工具配置，勾选项已保留。';}
    await rpc('confirm_literature_download',{batch:run.collection.batch,paper_ids:[...checkedDownloads()]});
    run=await rpc('get_run');render();
    return '正在获取所选文献。';
  },
  probe() { return sampleStructure(true); },
  async 'retry-prediction'() { run=await rpc('retry_prediction');render();await sampleStructure(true); },
  async 'jobs-prev'() { jobsPage=Math.max(0,jobsPage-1);await loadJobs(); },
  async 'jobs-next'() { jobsPage++;await loadJobs(); },
  'view-check':locateCheck,
  'view-group':locateGroup,
  'toggle-overlay'() {overlayRules=!overlayRules;syncRuleSelection(activeGroup,activeCheck);},
  'show-all-rules'() {displaySelection=null;syncRuleSelection('','');return mountViewer();},
  'clear-rule-display'() {displaySelection=new Set();syncRuleSelection('','');return mountViewer();},
  'edit-rules'(id) {
    captureRules();const d=ensureRuleDraft();d.editing=true;
    d.index=Math.max(0,d.groups.findIndex(g=>g.id===(id||activeGroup)));d.checkIndex=0;
    render();switchRulePane('rules');el('ruleReview').scrollTop=0;
  },
  'edit-check':editCheck,
  'hide-rule-editor'() {captureRules();rulesDraft.editing=false;render();},
  'close-rules'() {rulesDraft=null;render();},
  'save-rule-draft':saveRuleDraft,
  'undo-rule-delete':undoRuleDeletion,
  'add-rule':id=>editRuleCollection('add-rule',id),
  'remove-rule':id=>editRuleCollection('remove-rule',id),
  'add-check'(id) {
    captureRules();const d=ensureRuleDraft(),g=d.groups.find(g=>g.id===id);if(!g)return;
    const c={id:uniqueID(new Set(d.groups.flatMap(g=>g.checks.map(c=>c.id))),'check'),description:'新细则',operator:'distance',
      atoms:[defaultEndpoint(),defaultEndpoint(true)],center:3.3,width:1.2,weight:.01,missing_score:.5,functional_group:'contacts',
      states:run.task.states.map(s=>s.id),evidence_ids:[...g.evidence_ids],requires:{quality_checks:['sequence_identity','components']},enabled:true,diagnostic:false};
    if(run.prediction?.backend==='protenix'){c.diagnostic=true;c.weight=0;}
    if(run.task.reference_set?.branches?.length){c.reference_accession=referenceCache[referenceState]?.reference_accession||run.task.reference.accession;c.scope="branch";}
    g.checks.push(c);d.dirty=true;d.editing=true;d.index=d.groups.indexOf(g);d.checkIndex=g.checks.length-1;accepted.clear();
    render();switchRulePane('rules');el('ruleReview').scrollTop=0;
  },
  'remove-check'(id) {
    captureRules();const d=ensureRuleDraft(),g=d.groups.find(g=>g.checks.some(c=>c.id===id));if(!g)return;
    rememberRuleDeletion({kind:'check',parentId:g.id,index:g.checks.findIndex(c=>c.id===id),value:g.checks.find(c=>c.id===id)});
    g.checks=g.checks.filter(c=>c.id!==id);d.dirty=true;d.checkIndex=0;accepted.clear();render();
  },
  async 'preview-rules'() {
    if(rulesDraft?.dirty) throw new Error('规则草稿有改动，请先保存再测量。');
    run=await rpc('preview_rules');render();return '已生成当前规则的参考测量。';
  },
  async 'confirm-rules'() {
    if(rulesDraft?.dirty) throw new Error('规则草稿有改动，请先保存并重新测量。');
    const revision=run.revision, ids=run.rules.map(g=>g.id);
    if(!compiled().length) {
      note('正在测量参考结构…',false,true);
      run=await rpc('preview_rules');
      if(run.revision!==revision) { render();throw new Error('规则已更新，请核对后再确认。'); }
    }
    run=await rpc('confirm_rules',{revision,accepted:ids});
    await actions.step('4');
    return '机制规则已确认。';
  },
  async 'rank-prev'() { resultsPage=Math.max(0,resultsPage-1);await ranking();render(); },
  async 'rank-next'() { resultsPage++;await ranking();render(); },
  async 'retry-scoring'() { run=await rpc('retry_scoring');await ranking();render(); }
};
const forms={
  findPaper:PaperLibrary.find,
  downloadSetupForm(){return saveDownloadSetup();},
  async createForm(f) {
    const fasta=field(f,'fasta').files[0];
    if(fasta.size>40_000_000) throw new Error('FASTA 文件上限为 40 MB。');
    captureSubstrates();
    for(let i=0;i<createSubstrates.length;i++)if(createSubstrates[i].query&&!createSubstrates[i].candidates.length)await resolveSubstrate(i);
    const rows=createSubstrates.filter(r=>r.query);
    if(rows.some(r=>!r.cid))throw new Error('请先核对底物解析结果；有多个结果时选择对应化合物。');
    if(!rows.length)throw new Error('请指定至少一个目标底物。');
    const mode=val(f,'referenceMode');
    const source={reference_mode:mode};
    if(mode==='single')source.accession=val(f,'accession');
    if(mode==='manual_multi') {
      const file=field(f,'referenceFile').files[0];
      if(!file||file.size>3000000)throw new Error('请上传不超过 3 MB 的单列 UniProt ID 名单。');
      source.reference_ids=await file.text();
      const parsed=await api('preview_references',{reference_ids:source.reference_ids});
      if(parsed.invalid_rows.length)throw new Error('名单中存在无效行号 '+parsed.invalid_rows.join('、'));
      if(parsed.ids.length>10){
        const holder=el('referencePreview'), ec=val(f,'ec'), substrates=rows.map(r=>({query:r.query,kind:r.kind,cid:r.cid}));
        const key=JSON.stringify([ec,substrates,parsed.ids]);
        if(holder.dataset.scopeKey!==key){
          holder.textContent='正在按目标反应、实验结构和家族挑选代表…';
          let preview=parsed,why='';
          try{preview=await api('preview_references',{reference_ids:source.reference_ids,ec,substrates});}
          catch(error){why=' 数据库推荐暂不可用，可按名单手选。';}
          referenceChoices(preview,holder,key);
          holder.scrollIntoView({block:'center'});
          return '请确认本次使用的参考蛋白，再生成简报。'+why;
        }
        source.selected_references=[...holder.querySelectorAll('input:checked')].map(b=>b.value);
        if(!source.selected_references.length)throw new Error('请勾选 1–10 个参考蛋白。');
      }
    }
    const created=await api('create_run',{...source,ec:val(f,'ec'),fasta:await fasta.text(),substrates:rows.map(r=>({query:r.query,kind:r.kind,cid:r.cid}))});
    await openRun(created.id,'1',{push:true});await refreshList();return '';
  },
  async taskForm() {
    captureTask();
    run=await rpc('save_task',{...taskDraft.data,revision:taskDraft.revision});
    taskDraft=null;render();await refreshList();return '任务简报已保存。';
  },
  async labelForm(f) {
    run=await rpc('save_reference_labels',{...take(f,['species_zh','function_zh']),revision:run.revision});
    labelsEditing=false;render();return '中文名称与功能已保存。';
  },
  async searchForm(f) {
    query=val(f,'query');
    searchResults=await rpc('search_papers',{query:query||null,...(newer()?{anchor_pmid:val(f,'anchor_pmid'),size:Number(val(f,'size'))||24}:{})});
    adopt(await rpc('get_run'));render();
    return `已返回 ${searchResults.papers.length} 条登记记录。`;
  },
  async paperForm() {
    capturePaper();
    const d=paperDraft;
    if(d.pdf?.size>60_000_000) throw new Error('PDF 文件上限为 60 MB。');
    const added=await rpc('add_paper',{paper:d.paper,reason:d.reason,evidence_note:d.evidence,pdf_url:d.pdf_url,
      discovery_id:d.id==='manual'?null:d.paper.id||null,pdf_b64:d.pdf?await as64(d.pdf):null});
    run=await rpc('get_run');paperDraft=null;render();
    return added.paper.download?.status==='missing'?'已登记文献，当前来源未取得全文。':'全文与记录已保存。';
  },
  async paperReviewForm() {
    captureReview();
    const d=reviewDraft.data;
    run=await rpc('save_paper_review',{paper_id:reviewDraft.id,...d,claims:d.reading_status==='read'?d.claims:[],revision:reviewDraft.revision});
    reviewDraft=null;render();return '全文核验与机制证据已保存。';
  },
  async contextForm() {
    captureContext();
    if(contextDraft.revision!==run.revision) throw new Error('文献证据版本已变化。请刷新后重新核对对照。');
    run=await rpc('save_literature_context',{controls:contextDraft.controls,gaps:contextDraft.gaps});
    contextDraft=null;render();return '对照和缺口已保存。';
  },
  async predictionForm() {
    capturePrediction();
    const d=predictionDraft;
    if(!d.gpus.length) throw new Error('请至少选择一张可用 GPU。');
    run=await rpc('start_prediction',{backend:d.backend,gpus:d.gpus,revision:run.revision});
    predictionDraft=null;render();window.scrollTo(0,0);void sampleStructure(true);return '结构预测任务已提交。';
  },
  async jobsFilter(f) {
    jobsFilter=take(f,['status','query']);jobsPage=0;await loadJobs();
  },
  async ruleForm() {return saveRuleDraft();},
  async ruleImport(f) {
    if(rulesDraft?.dirty) throw new Error('另一个规则草稿有本地修改，请先保存。');
    run=await rpc('save_rules',{groups:JSON.parse(val(f,'groups')),revision:run.revision});rulesDraft=null;accepted.clear();render();
    return '规则字典已保存。';
  },
  async rankFilter(f) {rankFilter=take(f,['query','sort']);resultsPage=0;await ranking();render();},
  async exportForm(f) {
    exportTop=val(f,'top');exportScope=val(f,'scope');
    exportState=await rpc('start_export',exportScope==='selected'?{ids:[...rankSelection]}:{top:exportScope==='top'?Number(exportTop):0});render();
    return '已开始准备导出包。';
  }
};

document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(!button) {
    const row=event.target.closest('.rule-table tbody');
    if(row&&!event.target.closest('button,a,input,details,label')) void act(()=>locateGroup(row.dataset.group));
    return;
  }
  if(button.disabled) return;
  if(button.tagName==='A') {
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
  }
  const action=actions[button.dataset.action];
  if(action)void act(()=>action(button.dataset.id));
});
document.addEventListener('submit',event=>{
  const form=event.target;
  const id=form.getAttribute('id');
  if(forms[id]) { event.preventDefault();void act(()=>forms[id](form)); }
  else if(form.classList.contains('triage-form')) {
    event.preventDefault();
    void act(async()=>{run=await rpc('triage_paper',{paper_id:form.dataset.id,...take(form,['status','reason'])});render();return '初筛已保存。';});
  }
});
document.addEventListener('input',event=>{
  const form=event.target.form;
  const id=form?.getAttribute('id');
  if(id==='taskForm') captureTask(true);
  if(id==='searchForm') query=val(form,'query');
  if(id==='paperForm') capturePaper();
  if(id==='paperReviewForm') captureReview(true);
  if(id==='contextForm') captureContext(true);
  if(id==='ruleForm'&&!['ruleIndex','editCheck'].includes(event.target.id)) {
    captureRules(true);updateRulePreview();
  }
  if(id==='exportForm') {exportTop=val(form,'top');updateExportControls();}
});
document.addEventListener('change',event=>{
  const input=event.target;
  if(input.name==='pickReference')updateReferenceCount();
  if(input.name==='fasta')el('fastaName').textContent=input.files[0]?.name||'';
  if(input.name==='referenceMode')el('referenceInput').innerHTML=referenceInput(input.value);
  if(input.name==='referenceFile' && input.files[0]) {
    const file=input.files[0], holder=el('referencePreview');
    delete holder.dataset.scopeKey;holder.textContent='正在读取名单…';
    if(file.size>3000000){holder.textContent='名单超过 3 MB';return;}
    file.text().then(reference_ids=>api('preview_references',{reference_ids})).then(r=>{
      if(input.files[0]!==file)return;
      holder.textContent=r.invalid_rows.length?'无效行号 '+r.invalid_rows.join('、'):r.ids.length+' 个参考蛋白'+(r.duplicate_rows.length?' · '+r.duplicate_rows.length+' 行重复':'')+(r.ids.length===1?' · 将使用单参考流程':r.ids.length>10?' · 生成简报时可核对推荐名单':'')+' · '+r.ids.slice(0,8).join('、');
    }).catch(err=>holder.textContent=err.message);
  }
  if(input.dataset.substrateIndex!=null)createSubstrates[Number(input.dataset.substrateIndex)].cid=Number(input.value);
  if(['substrateQuery','substrateKind'].includes(input.name)){captureSubstrates();const row=input.closest('[data-substrate]');if(row)row.querySelector('.substrate-matches').innerHTML='';}
  if(input.name==='rankCandidate') {if(input.checked)rankSelection.add(input.value);else rankSelection.delete(input.value);syncRankSelection();}
  if(input.name==='rankAll') {for(const r of results.rows){if(input.checked)rankSelection.add(r.id);else rankSelection.delete(r.id);}syncRankSelection();}
  if(input.form?.id==='exportForm'){exportScope=val(input.form,'scope');updateExportControls();}
  if(input.id==='candidateState'){candidateState=input.value;mountCandidate();}
  if(input.name==='rulePaper') {
    const boxes=[...document.querySelectorAll('input[name="rulePaper"]')];
    const excluded=boxes.filter(box=>!box.disabled&&!box.checked).map(box=>box.value);
    sessionStorage.setItem(paperChoiceKey(),JSON.stringify(excluded));
    const count=checkedPapers().size;
    el('paperChoiceCount').textContent=`用于规则 · 已选 ${count} / ${boxes.length} 篇`;
    const pack=document.querySelector('[data-action="paper-export"]');
    if(pack)pack.disabled=!count;
    const button=document.querySelector('[data-action="confirm-papers"]');
    if(button) button.disabled=!count||run.collection?.phase!=='ready';
  }
  if(input.name==='downloadPaper') {
    const boxes=[...document.querySelectorAll('input[name="downloadPaper"]')];
    const ids=boxes.filter(box=>box.checked).map(box=>box.value);
    sessionStorage.setItem(paperChoiceKey()+':downloads',JSON.stringify(ids));
    el('paperChoiceCount').textContent=`待下载 · 已选 ${ids.length} / ${boxes.length} 篇`;
    document.querySelector('[data-action="confirm-download"]').disabled=!ids.length;
  }
  if(input.closest('#predictionForm')) { capturePrediction();predictionFields(); }
  if(input.closest('#paperReviewForm')) reviewFields();
  if(input.id==='triageFilter') { triageFilter=input.value;render(); }
  if(input.id==='entryStructure') void act(()=>actions.experimental(input.value));
  if(input.id==='catalyticAnnotation') selectAnnotation(input.value);
  if(input.id==='targetChoice' && input.value!=='') void act(async()=>{
    try {
      run=await rpc('select_target',{option:Number(input.value),revision:run.revision});
      taskDraft=null;await refreshList();
    } finally { render(); }
  },'正在载入目标反应…');
  if(input.id==='refState') {
    referenceState=input.value;el('referenceDownload')?.removeAttribute('href');displaySelection=null;syncRuleSelection(null,null);
    void act(()=>mountViewer());
  }
  if(['useAll','useGroup','useCheck'].includes(input.name)) {
    captureRules();const d=ensureRuleDraft();
    for(const g of d.groups)for(const c of g.checks)if(input.name==='useAll'||input.name==='useGroup'&&g.id===input.value||input.name==='useCheck'&&c.id===input.value)c.enabled=!c.geometry_exclusion_reason&&input.checked;
    d.dirty=true;accepted.clear();render();
  }
  if(input.name==='checkOperator'||input.name==='endpointKind') {captureRules(true);render();switchRulePane('rules');}
  if(input.id==='editCheck'&&rulesDraft?.editing) {captureRules();rulesDraft.checkIndex=Number(input.value);render();switchRulePane('rules');}
  if(input.id==='ruleIndex'&&rulesDraft?.editing) {
    captureRules();rulesDraft.index=Number(input.value);rulesDraft.checkIndex=0;render();el('ruleReview').scrollTop=0;el('ruleIndex').focus({preventScroll:true});
  }
});
function switchRulePane(pane,focus=false) {
  for(const button of document.querySelectorAll('.rule-switch [data-pane]')) {
    const active=button.dataset.pane===pane;
    button.setAttribute('aria-pressed',String(active));
    if(active&&focus) {
      button.focus({preventScroll:true});
      if(button.getBoundingClientRect().top<0) button.scrollIntoView({block:'start'});
    }
  }
}
document.addEventListener('click',event=>{
  const tab=event.target.closest('.rule-switch [data-pane]');
  if(tab) switchRulePane(tab.dataset.pane);
});
el('flowToggle').onclick=event=>{
  const toggle=event.currentTarget;
  toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
};

const splitLimits={rail:[120,184,280,'px'],structure:[30,52,70,'%'],reader:[35,67,92,'vw'],paper:[25,38,65,'%']};
const splitValues={};
function applySplit(name,value) {
  const [min,initial,max,unit]=splitLimits[name];
  const next=Number.isFinite(value)?Math.max(min,Math.min(max,value)):initial;
  splitValues[name]=next;
  document.documentElement.style.setProperty('--'+name+'-width',next+unit);
  if(name==='paper')requestAnimationFrame(layoutPaperDock);
  const handle=document.querySelector('[data-split="'+name+'"]');
  if(handle) {
    handle.setAttribute('aria-valuemin',min);
    handle.setAttribute('aria-valuemax',max);
    handle.setAttribute('aria-valuenow',next);
    handle.setAttribute('aria-valuetext',next+(unit==='px'?' 像素':'%'));
  }
}
function saveSplit(name) {
  try {localStorage.setItem('enzyme.split.'+name,splitValues[name]);} catch {}
}
for(const name of Object.keys(splitLimits)) {
  let stored;
  try {stored=localStorage.getItem('enzyme.split.'+name);} catch {}
  applySplit(name,stored?Number(stored):null);
}
document.addEventListener('pointerdown',event=>{
  const handle=event.target.closest('[data-split]');
  if(!handle||event.button!==0||!event.isPrimary) return;
  event.preventDefault();
  handle.focus({preventScroll:true});
  const name=handle.dataset.split;
  const left=handle.previousElementSibling?.getBoundingClientRect();
  const width=['structure','paper'].includes(name)?handle.parentElement.getBoundingClientRect().width:document.documentElement.clientWidth;
  const start=name==='reader'?el('viewer').getBoundingClientRect().width:left.width;
  const origin=event.clientX;
  handle.setPointerCapture(event.pointerId);
  document.body.classList.add('is-resizing');
  function move(e) {
    if(e.pointerId!==event.pointerId) return;
    const pixels=start+(e.clientX-origin)*(name==='reader'?-1:1);
    applySplit(name,Math.round(name==='rail'?pixels:pixels*100/width));
  }
  function finish(e) {
    if(e.pointerId!==event.pointerId) return;
    document.body.classList.remove('is-resizing');
    handle.removeEventListener('pointermove',move);
    handle.removeEventListener('lostpointercapture',finish);
    saveSplit(name);
  }
  handle.addEventListener('pointermove',move);
  handle.addEventListener('lostpointercapture',finish);
});
document.addEventListener('dblclick',event=>{
  const name=event.target.closest('[data-split]')?.dataset.split;
  if(name) {applySplit(name,splitLimits[name][1]);saveSplit(name);}
});
document.addEventListener('keydown',event=>{
  const name=event.target.dataset.split;
  if(!name) return;
  const [min,initial,max]=splitLimits[name];
  const step=(name==='rail'?12:2)*(name==='reader'?-1:1);
  const next={ArrowLeft:splitValues[name]-step,ArrowRight:splitValues[name]+step,Home:min,End:max,Enter:initial}[event.key];
  if(next==null) return;
  event.preventDefault();applySplit(name,next);saveSplit(name);
});
function syncRankSelection() {
  if(!results)return;
  for(const box of document.querySelectorAll('[name="rankCandidate"]')){box.checked=rankSelection.has(box.value);box.closest('tr').classList.toggle('rank-selected',box.checked);}
  const count=results.rows.filter(r=>rankSelection.has(r.id)).length, all=document.querySelector('[name="rankAll"]');
  if(all){all.checked=count===results.rows.length;all.indeterminate=count>0&&count<results.rows.length;}
  if(el('rankChosen'))el('rankChosen').textContent=`已选 ${rankSelection.size} 条`;
  const button=document.querySelector('[data-action="rank-export"]');if(button)button.disabled=!rankSelection.size||!results.done;
}
function updateExportControls() {
  if(!el('exportForm'))return;
  el('exportN').hidden=exportScope!=='top';
  field(el('exportForm'),'top').disabled=exportScope!=='top';
  const count=exportScope==='selected'?rankSelection.size:exportScope==='top'?Math.min(Number(exportTop)||0,results?.total||0):results?.total||0;
  el('exportCount').textContent=`包含 ${count} 条候选`;
  el('exportForm').querySelector('button[type=submit]').disabled=!count||['preparing','packing','transferring','reporting'].includes(exportState?.phase);
}
const paperResize=new ResizeObserver(layoutPaperDock);
window.addEventListener('resize',layoutPaperDock);
window.addEventListener('scroll',layoutPaperDock,true);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&paperFull){paperFull=false;layoutPaperDock();}});
setInterval(()=>void pollExport().catch(e=>note(e.message,true)),500);
el('runs').addEventListener('change',()=>{
  const menu=el('runs');
  if(!Studio.canLeave()){menu.value=selected;return;}
  void act(async()=>{try { await openRun(menu.value); } catch(error) { menu.value=selected;throw error; }});
});
el('reload').addEventListener('click',()=>void act(async()=>{await refreshList();await refresh(true);return '任务已刷新。';}));
el('closePdf').addEventListener('click',()=>el('viewer').close());
el('viewer').addEventListener('close',()=>{if(!el('viewer').open) el('pdf').src='about:blank';});
async function loadLocation(){
  const query=new URLSearchParams(location.search),id=query.get('run')||'';
  const key=query.get('case')||query.get('examples');
  if((id&&!Object.hasOwn(Demo.cases,id.split('-')[0]))||(key&&!Object.hasOwn(Demo.cases,key))){
    Demo.select('NIT');await refreshList();return openRun('','1',{page:'examples'});
  }
  if(Object.hasOwn(Demo.cases,key))Demo.select(key);
  const view=query.get('view')||query.get('demo');
  if(!id&&['rules','experiment','ranking','papers','report'].includes(view)){
    await Studio.openCase(({rules:'3',experiment:'6',ranking:'4',papers:'2A',report:'5'})[view],false);
  }else{
    await refreshList();
    const page=id?'':query.has('examples')?'examples':Object.hasOwn(Demo.cases,key)?'input':'';
    await openRun(id,query.get('step')||'1',{page});
  }
}
function locationError(error){
  void openRun('').then(()=>note(error.message,true));
}
loadLocation().catch(locationError);
window.addEventListener('popstate',Studio.navigateHistory);
setInterval(()=>{
  if(run && (run.brief_preparation?.phase==='researching'||run.task.reference_set?.phase==='discovering'||
    ['selection','download','reading','publish'].includes(run.collection?.phase)||
    (run.prediction&&!run.progress.structure_finished)||run.rule_draft?.phase==='drafting'||
    (run.rules_ok&&!run.report)||signature(run)!==renderKey))
    void refresh().catch(error=>note(error.message,true));
},520);
setInterval(()=>void sampleStructure(),1600);
setInterval(()=>{if(!busy&&document.activeElement!==el('runs'))void refreshList().catch(()=>{});},17000);

window.addEventListener("beforeunload",event=>{if(rulesDraft?.dirty){event.preventDefault();event.returnValue="";}});

setInterval(async()=>{if(el('downloadSetup').open){try{downloadSetupState=await api('get_download_setup');showDownloadSetupStatus(downloadSetupState);}catch(e){note(e.message,true);}}},2500);
