'use strict';
// The original workbench consumes snapshots. Only user decisions and start times need persistence.
const Demo = (() => {

  const prefix='studio.021.',now=()=>Date.now()/1000, datasets=new Map(), inflight=new Map();
  const cases={
    NIT:{name:"外消旋扁桃腈",protein:"NitA",count:133,ec:"3.5.5.1",ref:"Q5EG61",cid:10758,label:"扁桃腈水解",title:"扁桃腈水解",equation:"外消旋扁桃腈 + 2 水 → 扁桃酸 + 氨",papers:8,groups:10},
    AmDH:{name:"环己酮",protein:"CfusAmDH",count:73,ec:"1.4.1.28",ref:"S9Q235",cid:7967,partner:"NH₃",label:"胺脱氢酶",title:"环己酮与氨的还原胺化",equation:"环己酮 + 氨 + NAD(P)H + H⁺ → 环己胺 + NAD(P)⁺ + 水",papers:10,groups:12},
    GH1:{name:"pNPG",protein:"TnBgl1A",count:102,ec:"3.2.1.21",ref:"B9K7M5",cid:92930,label:"pNPG 水解",title:"pNPG 水解",equation:"pNPG + 水 → D-葡萄糖 + 对硝基苯酚",papers:5,groups:9},
    IRED:{name:"环己酮",protein:"AspRedAm",count:171,ec:"1.5.1.48",ref:"Q2TW47",cid:7967,partner:"CH₃NH₂",label:"亚胺还原酶",title:"环己酮与甲胺的还原胺化",equation:"环己酮 + 甲胺 + NADPH + H⁺ → N-甲基环己胺 + NADP⁺ + 水",papers:4,groups:10}
  };
  const initial=new URLSearchParams(location.search).get('case');
  let key=Object.hasOwn(cases,initial)?initial:'NIT';
  const info=s=>datasets.get(s.key);
  const cifName=(k,ref,state)=>ref+(state&&datasets.get(k)?.scenes.indexOf(state)>0?'-'+state:'')+'.cif';
  const path=(k,ref,state)=>'demo/'+k+'/'+cifName(k,ref,state);
  const sequenceName=id=>id.replace('_',' · ');
  function select(k){if(Object.hasOwn(cases,k))key=k;}
  async function asset(name) {
    const response=await fetch('demo/'+name);
    if(!response.ok)throw Error('示例文件读取失败 · '+name);
    return response.text();
  }

  // The standalone report also travels inside ZIP files, without a base URL.
  const reportLogo=asset('brand/hidim-bio.svg').then(svg=>'data:image/svg+xml;base64,'+btoa(svg)).catch(()=>'');
  async function load(k){
    await PaperLibrary.ready;
    if(!Object.hasOwn(cases,k))throw Error('无效的数据集。');
    if(!inflight.has(k))inflight.set(k,Promise.all([...['task.json?v=9','ranking.json','candidates.fasta','related.json?v=9'].map(n=>asset(k+'/'+n)),reportLogo])
      .then(([task,ranked,fasta,related,logo])=>{
        const data={logo,related:JSON.parse(related),...JSON.parse(task),...JSON.parse(ranked),fasta,input:parseFasta(fasta)};
        if(data.rows.length+data.failed.length!==data.input.length)throw Error('候选与归档排名数量不一致。');
        data.items=data.rules.flatMap(g=>g.checks);
        data.scenes=data.task.states.map(state=>state.id);
        data.structures=data.task.reference_set.ids.map(id=>({id,database:'Model',kind:'predicted',method:'参考复合物',url:''}));
        datasets.set(k,data);return data;
      }).catch(err=>{inflight.delete(k);throw err;}));
    return inflight.get(k);
  }
  async function reference(s,scene){
    const d=info(s),ref=s.members[0];
    if(!d.scenes.includes(scene))throw Error('参考结构尚未就绪。');
    const cif=await asset(s.key+'/'+cifName(s.key,ref,scene));
    const fields=cif.split('\n').filter(x=>x.startsWith('_atom_site.')).map(x=>x.trim().slice(11));
    const [name,chain,seq,x,y,z]=['label_atom_id','label_asym_id','auth_seq_id','Cartn_x','Cartn_y','Cartn_z'].map(k=>fields.indexOf(k));
    if([name,chain,seq,x,y,z].includes(-1))throw Error('参考结构字段不完整。');
    const atoms=cif.split('\n').filter(x=>/^(ATOM|HETATM)\s/.test(x)).map(line=>{
      const v=line.trim().split(/\s+/);
      return {atom:v[name],chain:v[chain],position:+v[seq],protein:v[0]==='ATOM',xyz:[+v[x],+v[y],+v[z]]};
    });
    if(!atoms.length||atoms.some(a=>!a.xyz.every(Number.isFinite)))throw Error('无法读取结构坐标。');
    return {atoms,state:scene,scene,reference_accession:ref,backend:'bioofold2'};
  }
  function record(id){return JSON.parse(localStorage.getItem(prefix+id)||'null');}
  function read(id){
    const s=record(id);
    if(!s)throw Error('此浏览器没有该任务，请从新建任务开始。');
    s.input=s.raw?parseFasta(s.raw):info(s).input;
    return s;
  }
  function save(s){
    const {input,...state}=s;
    try{localStorage.setItem(prefix+s.id,JSON.stringify(state));}
    catch{throw Error('浏览器存储空间不足，请使用示例 FASTA。');}
  }
  function parseRefs(str){
    const ids=[],invalid_rows=[],duplicate_rows=[];
    str.toUpperCase().split(/\r?\n/).forEach((line,i)=>{
      const id=line.trim();
      if(!id||/^ACCESSION$|^UNIPROT(_ID)?$/.test(id))return;
      if(!/^[A-Z0-9]{6,10}(-\d+)?$/.test(id)) invalid_rows.push(i+1);
      else if(ids.includes(id))duplicate_rows.push(i+1);
      else ids.push(id);
    });
    return {ids,invalid_rows,duplicate_rows,recommended:Object.fromEntries(ids.slice(0,10).map(x=>[x,'参考名单']))};
  }
  function parseFasta(raw){
    const ids=new Set();
    if(!raw.trim().startsWith('>'))throw Error('请提供以 > 开头的 FASTA 文件。');
    const rows=raw.trim().slice(1).split(/\r?\n>/).map(entry=>{
      const [head,...lines]=entry.split(/\r?\n/), id=head.trim().split(/\s+/)[0], seq=lines.join('').replace(/\s/g,'').toUpperCase();
      if(!/^[a-zA-Z0-9_][a-zA-Z0-9_.|:-]{0,119}$/.test(id)||ids.has(id)||!/^[A-Z*-]+$/.test(seq))
        throw Error('请检查候选 ID 是否唯一、格式正确且含有序列。');
      ids.add(id);
      return {id,title:head.slice(id.length).trim()||id,seq};
    });
    if(rows.length>10000)throw Error('最多可用 10,000 条序列。');
    return rows;
  }

  async function newRun(a,step){
    const k=a.key||key,d=await load(k),c=cases[k],t=now()-(step?100:0);
    if(a.ec&&!/^\d+\.\d+\.\d+\.\d+$/.test(a.ec))throw Error('请填写四级 EC 编号。');
    const raw=a.fasta&&a.fasta.replaceAll('\r','').trim()!==d.fasta.trim()?a.fasta:null;
    const input=raw?parseFasta(raw):d.input;
    const s={key:k,id:k+'-'+Date.now(),revision:1,created:t,members:d.task.reference_set.ids,raw,input,
      count:input.length,rounds:[],mode:a.reference_mode||'preset',ec:c.ec,substrate:c.name,
      mapped:!!raw||!!a.ec&&(a.ec!==c.ec||a.accession&&a.accession!==c.ref||a.substrates?.[0]?.cid!==c.cid)};
    if(step){
      const ids=d.papers.map(p=>p.id);
      Object.assign(s,{confirmed:t+5,collect:t+5,download:t+20,choice:ids,included:ids,papersAt:t+40,
        predict:t+8,backend:'bioofold2',gpus:[0,1],scoreAt:step==='3'?null:t+45});
    }
    save(s);return s;
  }
  function task(s,t){
    const d=info(s),result=structuredClone(d.task),age=t-s.created;
    const {reference:r,reference_set:rs,brief:b}=result;
    rs.mode=s.mode;rs.phase=s.mode!=='auto'||s.collect?'ready':!s.confirmed?'waiting':t-s.confirmed<3?'discovering':'awaiting_review';
    if(rs.phase!=='ready')rs.members=[];
    r.structures=d.structures;r.preferred_structure=r.structures[0];
    if(age<3)b.function_zh='';
    if(s.edits)Object.assign(result,structuredClone(s.edits));
    Object.assign(result.brief,s.labels);
    return result;
  }
  function catalog(s){
    const d=info(s);
    const records=new Map([...d.papers,...d.related].map(p=>[p.id,p]));
    for(const p of s.supplements||[])records.set(p.id,{...records.get(p.id)||p,manual:true});
    return [...records.values()];
  }
  const hasAllSources=s=>info(s).papers.every(p=>s.included?.includes(p.id));
  function literature(s,t) {
    const d=info(s),records=catalog(s),size=d.papers.length+d.related.length;
    const age=t-s.collect,elapsed=t-s.download;
    const n=s.collect?Math.max(0,Math.min(size,Math.floor(age/.55))):0;
    const seconds=.85,count=s.choice?.length||0,done=s.download?Math.min(count,Math.floor(elapsed/seconds)):0;
    const finished=s.collect&&age>=(size+1)*.55;
    const phase=!s.collect?'waiting':!finished?'selection':!s.download?'awaiting_download':
      done<count?'download':elapsed<seconds*count+2?'reading':elapsed<seconds*count+3?'publish':'ready';
    const collection_papers=records.flatMap((p,i)=>{
      if(i>=n&&!p.manual)return [];
      const index=s.choice?.indexOf(p.id)??-1,started=s.singleDownloads?.[p.id];
      const complete=(index>=0&&index<done)||(started?t-started>=seconds:p.manual);
      const pending=!!started||phase==='download'&&index===done;
      const file=complete?PaperLibrary.source(p):{download_status:pending?'downloading':''};
      return [{...p,...file,provisional:!finished&&i===n-1&&!p.manual,
        download_selected:index>=0||!!started||!!p.manual}];
    });
    const papers=collection_papers.filter(p=>p.asset&&(!s.included||s.included.includes(p.id)));
    const requests=collection_papers.filter(p=>p.download_selected);
    const processed=requests.filter(p=>p.download_status&&p.download_status!=='downloading').length;
    const downloaded=requests.filter(PaperLibrary.readable).length;
    return {collection_papers,papers,collection:{batch:'1',phase,
      search_progress:{complete:!!finished,found:collection_papers.length,selected:collection_papers.filter(p=>p.recommended&&!p.provisional).length},
      download_progress:{total:requests.length,processed,downloaded,missing:processed-downloaded}},
      literature:{evidence:d.evidence.filter(e=>papers.some(p=>p.id===e.paper_id))},
      paper_selection:s.included?{paper_ids:s.included}:null,papers_ok:s.included?{at:s.papersAt}:null};
  }

  function sampleRules(s){
    const d=info(s);
    if(hasAllSources(s))return d.rules;
    const cited=new Set(d.evidence.filter(e=>s.included.includes(e.paper_id)).map(e=>e.id));
    const trim=item=>({...item,evidence_ids:(item.evidence_ids||[]).filter(id=>cited.has(id))});
    return d.rules.map(g=>({...trim(g),checks:g.checks.map(trim).filter(c=>c.evidence_ids.length)})).filter(g=>g.checks.length);
  }
  function progress(s,t){
    const n=s.input.length, elapsed=t-s.predict, cards=s.gpus||[];
    const complete=s.predict?Math.max(0,Math.min(n+1,Math.floor((elapsed-1)*(n+1)/17))):0;
    const running=Math.min(cards.length,n+1-complete),ready=Math.max(0,complete-1);
    const scored=s.scoreAt?Math.min(ready,Math.floor(n*(t-s.scoreAt)/7)):0;
    return {structure:{queued:n+1-complete-running,running,complete,failed:0},candidate_ready:ready,
      structure_finished:complete===n+1,scores:{complete:scored,queued:s.scoreAt?n-scored:0,failed:scored===n&&!s.raw?info(s).failed.length:0},
      workers:cards.slice(0,running).map((gpu,i)=>({gpu,live:true,state:'反应物',since:s.predict,
        status:elapsed<2?'preparing_msa':elapsed%4<3?'predicting':'validating',
        candidate:complete+i?s.input[complete+i-1]?.id:s.members[0]}))};
  }
  function snapshot(s,t=now()){
    const count=s.input.length, lengths=s.input.map(c=>c.seq.length), p=progress(s,t);
    const rulePhase=!s.included?'':!s.predict?'waiting_states':!p.structure.complete?'waiting_reference':
      t-Math.max(s.papersAt,s.predict+1+17/(count+1))<3?'drafting':'ready';
    return {key:s.key,id:s.id,revision:s.revision,task:task(s,t),count,codex_deleted_at:s.deleted,
      brief_preparation:{phase:t-s.created<3?'researching':'ready',stage:Math.min(4,Math.floor((t-s.created)*1.34))},
      candidate_inventory:{unique_sequences:new Set(s.input.map(c=>c.seq)).size,length_min:Math.min(...lengths),length_max:Math.max(...lengths)},
      task_ok:s.confirmed?{at:s.confirmed}:null,...literature(s,t),
      prediction:s.predict?{backend:s.backend,gpus:s.gpus}:null,progress:p,
      reference_preview:p.structure.complete?info(s).scenes:[],rule_draft:{phase:rulePhase},
      rules:rulePhase==='ready'?s.rules||sampleRules(s):[],rules_ok:s.scoreAt?{at:s.scoreAt}:null,
      report:p.scores.complete===count?'report':null, demoRound:s.rounds.length,feedbackPending:!!s.pending,
      demoUpdated:s.updated, demoMapped:s.mapped,modified:!!s.raw||!!s.rules||!hasAllSources(s)};
  }
  function telemetry(s,t,p){
    const gpus=[0,1,2,3].map(index=>{
      const own=p.workers.some(w=>w.gpu===index),active=own||index===3,util=active?Math.round(81+15*Math.sin(t+index)):0;
      const used=active?Math.round(55000+6200*Math.cos(t+index)):8;
      return {index,name:'NVIDIA A100 80GB',available:!active,used,total:81920,util,temperature:active?57+index:32,
        power:active?245+util:49,limit:400,processes:active?[{pid:1786+index,memory:used,own}]:[]};
    });
    return {sampled_at:t,gpus,backends:Object.fromEntries(Object.keys(labels.backend).map(k=>[k,{ready:true}]))};
  }
  function jobs(s,a,t,p){
    const workers=p.workers, n=p.structure.complete;
    const all=[{id:s.members[0],title:'参考复合物'},...s.input].map((c,i)=>{
      const status=i<n?'complete':i<n+workers.length?'running':'queued';
      return {protein:c.id,title:c.title,state:info(s).scenes[0],attempt:status==='queued'?0:1,status,
        phase:workers[i-n]?.status,started_at:status!=='queued'?s.predict:null,finished_at:i<n?s.predict+1+17*(i+1)/(s.input.length+1):null,
        score_status:i>0&&i<=p.scores.complete?'complete':'waiting'};
    }).filter(c=>(!a.status||c.status===a.status)&&matches(c.title+c.protein+c.state,a.query));
    return {rows:all.slice(a.offset,a.offset+a.limit),total:all.length,limit:a.limit,offset:a.offset};
  }
  function matches(text,q){return !q||text.toLowerCase().includes(q.toLowerCase());}

  function rank(s,n=s.input.length){
    const d=info(s),custom=s.raw||s.rules||!hasAllSources(s);
    const active=s.rules||sampleRules(s),enabled=new Map(active.flatMap(g=>g.checks.filter(c=>c.enabled!==false).map(c=>[c.id,c])));
    const rows=[];
    for(let i=0;i<Math.min(n,s.raw?n:d.rows.length);i++){
      const [name,score,native,branchRank,ref,coverage,low,groupData,checkData,limitingState]=d.rows[i%d.rows.length];
      const id=s.raw?s.input[i].id:name;
      let cachedChecks,cachedGroups;
      const item={id,title:s.raw?s.input[i].title:sequenceName(id),score,native,rank:i+1,branch_rank:branchRank,
        reference_accession:ref,coverage,limiting_state:limitingState,assignment:{low_confidence:low,basis:'本条参考分支归属置信度较低。'}};
      if(custom){
        let sum=0,weights=0;
        d.items.forEach((c,j)=>{
          const active=enabled.get(c.id),v=checkData[j];
          if(!active||!v)return;
          const weight=active.weight===c.weight?v[2]:active.weight;
          sum+=v[0]*weight;weights+=weight;
        });
        if(!weights)continue;
        item.score=item.native=sum/weights;
      }
      // Materialize only the visible rows and any requested export.
      Object.defineProperties(item,{
        groups:{get:()=>cachedGroups??=Object.fromEntries(d.rules.flatMap((g,j)=>{
          const v=groupData[j];
          if(!v)return [];
          if(!custom)return [[g.id,{score:v[0],coverage:v[1]}]];
          const vals=g.checks.filter(c=>enabled.has(c.id)).map(c=>item.checks[c.id]).filter(Boolean);
          const total=vals.reduce((z,c)=>z+c.effective_weight,0);
          return total?[[g.id,{score:vals.reduce((z,c)=>z+c.contribution,0)/total,coverage:v[1]}]]:[];
        }))},
        checks:{get:()=>{
          if(cachedChecks)return cachedChecks;
          const checks={};let sum=0;
          d.items.forEach((c,j)=>{
            const check=enabled.get(c.id),v=checkData[j];if(!v||!check)return;
            const weight=check.weight===c.weight?v[2]:check.weight;
            checks[c.id]={score:v[0],value:v[1],effective_weight:weight,contribution:v[3],
              unit:{distance:'Å',angle:'°'}[c.operator],reason:v[4]?'':'未观测'};
            sum+=weight;
          });
          if(custom&&sum)for(const v of Object.values(checks)){v.effective_weight/=sum;v.contribution=v.effective_weight*v.score;}
          return cachedChecks=checks;
        }}
      });
      rows.push(item);
    }
    if(custom)rows.sort((a,b)=>b.score-a.score).forEach((r,i)=>r.rank=i+1);
    return rows;
  }
  function scores(s,a,p){
    const rows=rank(s,p.scores.complete);
    // Branch percentiles are useful for ordering, but hide the empirical distribution.
    const values=rows.map(x=>x.native).sort((a,b)=>a-b);
    const histogram=Array(50).fill(0);
    for(const value of values)histogram[Math.max(0,Math.min(histogram.length-1,Math.floor(value*histogram.length)))]++;
    const mid=values.length>>1;
    const median=values.length?(values[mid]+values[(values.length-1)>>1])/2:null;
    const filtered=rows.filter(x=>matches(x.id+x.title,a.query));
    if(a.sort==='score_asc')filtered.reverse();
    if(a.sort==='native')filtered.sort((x,y)=>y.native-x.native);
    if(a.sort==='title')filtered.sort((x,y)=>x.title.localeCompare(y.title));
    if(a.sort==='coverage')filtered.sort((x,y)=>y.coverage-x.coverage);
    const done=p.scores.complete===s.input.length;
    const present=new Set(rows.map(x=>x.id));
    return {rows:filtered.slice(a.offset,a.offset+a.limit),offset:a.offset,filtered_total:filtered.length,
      done,total:rows.length,groups:s.rules||sampleRules(s),histogram,median,low_confidence:rows.filter(x=>x.assignment.low_confidence).length,
      failures:done?s.input.filter(x=>!present.has(x.id)).map(x=>({id:x.id,detail:'未获得可用评分，未参与实验推荐。'})):[]};
  }
  function validate(groups){
    if(!Array.isArray(groups)||!groups.length)throw Error('请至少保留一条核心规则。');
    const used=new Set();
    for(const g of groups){
      if(!g?.title||!Array.isArray(g.checks)||!g.checks.length)throw Error('请为每组规则填写名称并添加细则。');
      for(const item of [g,...g.checks]){
        if(typeof item.id!=='string'||!/^\w[\w.-]*$/.test(item.id)||used.has(item.id))throw Error('规则和细则需要唯一的 ID。');
        used.add(item.id);
      }
      for(const c of g.checks){
        const arity={angle:3,distance:2,residue_identity:1}[c.operator];
        if(!arity||!Array.isArray(c.atoms)||c.atoms.length!==arity||!Number.isFinite(c.weight)||c.weight<0||
           c.atoms.some(a=>!a||!(a.atom||a.any_of?.length))||
           (arity>1&&(!Number.isFinite(c.center)||!(c.width>0))))throw Error('请核对细则的原子、权重和测量参数。');
      }
      g.weight=g.checks.reduce((n,c)=>n+c.weight,0);
    }
  }
  const downloads=new Map();
  function csv(rows){return '\uFEFF'+rows.map(row=>row.map(x=>String(x??'').replace(/^[=+\-@]/,"'$&")).join(',')).join('\r\n')+'\r\n';}
  function fasta(s,ids){
    const entries=new Map(s.input.map(x=>[x.id,x]));
    return ids.map(id=>'>'+id+'\n'+entries.get(id).seq+'\n').join('');
  }
  function report(s){
    const sources=catalog(s),taskData=task(s,now()),rules=s.rules||sampleRules(s),rows=rank(s);
    return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<title>酶筛选 · 筛选报告</title><style>body{font:16px/1.7 system-ui;max-width:920px;margin:4% auto;padding:16px;color:#162c36}h2{color:#096d62}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #d8e2e9;padding:8px}small{color:#526875}header{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem}header img{width:clamp(72px,15%,112px);height:auto;flex:none}h1{font-size:clamp(1.25rem,4vw,2rem);line-height:1.35;margin:0}p,td{overflow-wrap:anywhere}</style>'+
      `<header><div><h1>${h(taskData.reference.protein_name_zh)} · 筛选报告</h1>
      <p>${h(taskData.equation)} · ${h(s.members.join(' / '))}</p></div>
      ${info(s).logo?'<img src="'+info(s).logo+'" alt="塰维生物">':''}</header><p>${s.rules||s.raw||!hasAllSources(s)?'基于归档数据重排':'归档评分'} · ${h(s.key)} · 未执行新预测</p>
      <h2>入选文献</h2>${sources.filter(p=>s.included.includes(p.id)).map(p=>`<p>${external(p.title,onlineSource(p))}${p.page?' · PDF 第 '+h(p.page)+' 页':''}</p>`).join('')}
      <h2>机制规则</h2>${rules.map(g=>`<h3>${h(g.title)}</h3>${g.checks.map(c=>`<p>${h(c.description)} · ${c.enabled===false?'未启用':(100*c.weight).toFixed(2)+'%'}</p>`).join('')}`).join('')}
      <h2>候选排名</h2><table><tr><th>排名</th><th>蛋白 ID</th><th>排序分</th><th>原始分</th></tr>${rows.map(x=>`<tr><td>${x.rank}</td><td>${h(x.id)}</td><td>${x.score.toFixed(4)}</td><td>${x.native.toFixed(4)}</td></tr>`).join('')}</table>
      <h2>实验反馈</h2>${s.rounds.map((r,i)=>`<h3>第 ${i+1} 轮</h3>${r.ids.map((id,j)=>h(id)+' · '+h(r.values[j])+'%').join('<br>')}`).join('')||'暂无实验批次'}</html>`;
  }
  async function pack(s,a){
    const sources=catalog(s),zip=new JSZip(), all=rank(s), scope=a.ids?new Set(a.ids):null;
    const rows=scope?all.filter(x=>scope.has(x.id)):all.slice(0,a.top||all.length);
    if(!rows.length)throw Error('请先选择导出范围。');

    const checks=info(s).items.map(c=>c.id);
    zip.file('ranking.csv',csv([['rank','id','score','branch','native_score',...checks],...rows.map(x=>{
      const vals=x.checks;return [x.rank,x.id,x.score,x.reference_accession,x.native,...checks.map(c=>vals[c]?.score)];
    })]));
    zip.file('selected.fasta',fasta(s,rows.map(x=>x.id)));
    zip.file('input.fasta',s.raw||info(s).fasta);
    zip.file('report.html',report(s));
    zip.file('review.json',JSON.stringify({demo:true,scope:a,rules:s.rules||sampleRules(s),
      papers:sources.filter(p=>s.included.includes(p.id)),rounds:s.rounds},null,2));

    for(const scene of info(s).scenes){
      const name=cifName(s.key,s.members[0],scene);
      zip.file('structures/'+name,await asset(s.key+'/'+name));
    }
    zip.file('structures/index.csv',csv([['id','reference_template'],...rows.map(x=>[x.id,cifName(s.key,x.reference_accession,x.limiting_state)])]));
    const file=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
    const old=downloads.get(s.id);
    if(old)URL.revokeObjectURL(old.file);
    const state={file:URL.createObjectURL(file),at:now(),count:rows.length,scope:a,bytes:file.size};
    downloads.set(s.id,state);
    return state;
  }
  function downloadState(id,t){
    const state=downloads.get(id);
    if(!state)return {phase:'idle'};
    return {...state,phase:['preparing','packing','transferring','reporting'][Math.floor(t-state.at)]||'ready'};
  }
  function file(name){
    if(name==='report'){
      const doc=new Blob([report(read(selected))],{type:'text/html;charset=utf-8'});
      const url=URL.createObjectURL(doc);
      setTimeout(()=>URL.revokeObjectURL(url),600000);
      return url;
    }
    return name.startsWith('blob:')?name:'demo/'+name.split('/').pop();
  }
  async function api(action,a={}){

    if(a.run_id){
      const pending=record(a.run_id);
      if(pending)await load(pending.key);
    }
    const t=now();
    switch(action){
      case 'list_runs':return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>record(k.slice(prefix.length)))
        .filter(s=>Object.hasOwn(cases,s.key)&&!!s.deleted===!!a.deleted).sort((x,y)=>y.created-x.created).map(s=>({
          id:s.id,revision:s.revision,accession:s.key+' · '+s.members[0],count:s.count,deleted_at:s.deleted,
          equation:`${s.count} 条候选 · ${s.scoreAt?'评分':s.included?'规则':s.collect?'文献':'简报'} · ${new Date(s.created*1000).toLocaleTimeString('zh-CN')}`}));
      case 'get_download_setup':return {configured:true,phase:'ready',message:'文献与 PDF 阅读器已就绪。'};
      case 'configure_download_tools':return {configured:true,phase:'ready',message:a.login?'登录预览完成，未连接外部服务。':'文献与 PDF 阅读器已就绪。'};
      case 'preview_references':return parseRefs(a.reference_ids);

      case 'resolve_substrate':{
        const q=a.query.trim().toLowerCase();
        const match=Object.keys(cases).find(k=>[cases[k].name.toLowerCase(),String(cases[k].cid)].includes(q));
        const parts=(await load(match||key)).task.brief.reaction.components;
        if(match)return [parts[0]];
        return [parts.find(x=>[x.name,x.display_name,x.smiles,x.formula,x.cid].some(v=>String(v).toLowerCase()===q))||{...parts[0],name:'示例底物 · '+parts[0].name}];
      }
      case 'create_run':{
        const keys=Object.keys(cases),cid=a.substrates?.[0]?.cid;
        const match=keys.find(k=>cases[k].ref===a.accession)
          ||keys.find(k=>cases[k].ec===a.ec&&cases[k].cid===cid)
          ||(cases[key].cid===cid?key:keys.find(k=>cases[k].cid===cid));
        return newRun({...a,key:match});
      }
      case 'completed':return newRun(a,a.step||'6');
    }
    let s=read(a.run_id);
    const p=progress(s,t);
    switch(action){
      case 'get_run':return snapshot(s,t);
      case 'delete_run':s.deleted=t;break;
      case 'restore_run':delete s.deleted;break;
      case 'confirm_task':s.confirmed=t;if(s.mode!=='auto')s.collect=t;break;
      case 'confirm_references':s.collect=t;break;
      case 'save_task':s.edits={brief:a.brief,equation:a.equation,summary:a.summary};break;
      case 'save_reference_labels':s.labels={species_zh:a.species_zh,function_zh:a.function_zh};break;
      case 'refresh_definition':s.created=t;delete s.edits;break;
      case 'prepare_prediction_inputs':await new Promise(resolve=>setTimeout(resolve,900));return snapshot(read(s.id));
      case 'get_telemetry':return telemetry(s,t,p);
      case 'get_jobs':return jobs(s,a,t,p);
      case 'start_prediction':s.backend=a.backend;s.gpus=a.gpus;s.predict=t;break;
      case 'supplement':
        if(a.paper){
          const added={...a.paper,manual:true};
          s.supplements=(s.supplements||[]).filter(x=>x.id!==added.id).concat(added);
        }
        if(a.downloadId)(s.singleDownloads??={})[a.downloadId]=t;
        break;
      case 'review_downloads':
        if(s.included)throw Error('已确认的证据保留在原任务中。');
        s.choice=null;s.download=null;break;
      case 'confirm_literature_download':
        if(!a.paper_ids.length)throw Error('请先选择文献。');
        s.choice=a.paper_ids;s.download=t;break;
      case 'confirm_papers':
        if(literature(s,t).collection.phase!=='ready')throw Error('请等待全文阅读完成。');
        s.included=literature(s,t).papers.map(p=>p.id).filter(x=>a.paper_ids.includes(x));if(s.included.length&&!sampleRules(s).length)throw Error('所选文献尚无关联细则，请至少选择一篇带有规则证据的文献。');s.papersAt=t;
        if(!s.included.length)throw Error('请选择已下载的文献。');
        break;

      case 'get_reference':return reference(s,a.state);
      case 'revise_rules':
        s={...s,id:s.key+'-'+Date.now(),scoreAt:null,rounds:[],pending:null,updated:t};
        // fall through: a revision is a new task, preserving the old round history.
      case 'save_rules':validate(a.groups);s.rules=a.groups;break;
      case 'preview_rules':return snapshot(s,t);
      case 'confirm_rules':
        if(!(s.rules||sampleRules(s)).some(g=>g.checks.some(c=>c.enabled!==false&&c.weight>0)))throw Error('请选择至少一项权重大于零的细则。');
        s.scoreAt=t;break;
      case 'get_results':return scores(s,a,p);
      case 'start_export':await pack(s,a);return downloadState(s.id,now());
      case 'get_export':return downloadState(s.id,t);
      default:throw Error('此操作暂不可用。');
    }
    s.revision++;
    save(s);
    return snapshot(s);
  }
  async function fill(){
    const form=el('createForm'),d=await load(key),c=cases[key];
    if(!form.isConnected)return;
    field(form,'ec').value=c.ec;
    const refs=d.task.reference_set.ids;
    const mode=refs.length>1?'manual_multi':'single';
    field(form,'referenceMode').value=mode;
    el('referenceInput').innerHTML=referenceInput(mode);
    function attach(name,filename,text){
      const files=new DataTransfer();
      files.items.add(new File([text],filename,{type:'text/plain'}));
      const input=field(form,name);
      input.files=files.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    if(refs.length>1)attach('referenceFile',key+'-references.txt',refs.join('\n'));
    else field(form,'accession').value=c.ref;
    attach('fasta',key+'-candidates.fasta',d.fasta);
    createSubstrates=d.task.brief.target_substrates.map(x=>({query:x.name,kind:'auto',cid:x.cid,candidates:[x]}));
    el('substrateInputs').innerHTML=substrateInputs();
  }

  return {api,file,fill,read,save,rank,now,csv,fasta,cases,load,select,path,get key(){return key;}};
})();
