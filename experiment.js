'use strict';
const Experiments=(()=>{
  const pageSize=60;
  let page=0,rankedCount=0,picked=null,filter='',suggestions=[],timer;
  const reset=()=>{picked=null;filter='';page=0;suggestions=[];clearTimeout(timer);};
  function useRanking(){picked=rankSelection.size?new Set(rankSelection):null;filter='';page=0;}
  function recommendations(s){
    const rows=Demo.rank(s),tested=new Set(s.rounds.flatMap(r=>r.ids));
    // Deliberately synthetic rank movement for a browser prototype. No model is trained.
    rankedCount=rows.length;
    let order=rows.filter(x=>!tested.has(x.id)).map(x=>({...x,next:x.score,previous:x.rank}));
    for(const round of s.rounds){
      const signal=round.values.reduce((sum,v,i)=>sum+(i+1)*(v%10000),0);
      order.forEach((x,i)=>{
        x.previous=i+1;
        x.next=1/(1+Math.exp(-((x.next-.5)*5+Math.sin(x.rank*2.21+signal*.031))));
      });
      order.sort((a,b)=>b.next-a.next);
    }
    return order.map((x,i)=>({...x,position:i+1}));
  }
  const pickLabel=()=>`已选 ${picked.size} / ${suggestions.length} 条${picked.size>0&&suggestions.every((x,i)=>picked.has(x.id)===(i<picked.size))?' · Top '+picked.size:' · 手动选择'}`;
  function table(updated){
    const dual=run.task.reference_set.ids.length>1&&!run.modified;
    const q=filter.trim().toLowerCase();
    const rows=q?suggestions.filter(x=>(x.title+' '+x.id).toLowerCase().includes(q)):suggestions;
    page=Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1));
    const start=page*pageSize,end=Math.min(rows.length,start+pageSize);
    if(!rows.length)return '<p class="empty">未找到匹配的候选蛋白。</p>';
    return `<div class="scroll exp-table" id="expTable"><table><thead><tr><th>选入</th><th>${updated?'推荐顺序':'排名'}</th><th>候选蛋白</th>
      ${dual?'<th>原始分</th><th>排序分</th>':'<th>筛选得分</th>'}${updated?'<th>更新后得分</th><th>本轮变化</th>':''}<th>规则覆盖率</th></tr></thead>
      <tbody>${rows.slice(start,end).map(x=>{
        const delta=x.previous-x.position;
        return `<tr class="${picked.has(x.id)?'picked':''}">
          <td><input type="checkbox" name="experimentPick" aria-label="选择 ${h(x.id)}" value="${h(x.id)}"${checked(picked.has(x.id))}></td>
          <td>${x.position}</td><td><strong>${h(x.title)}</strong><small>${h(x.id)}</small></td>
          ${dual?`<td>${x.native.toFixed(4)}</td>`:''}<td>${x.score.toFixed(4)}</td>${updated?`<td><strong>${x.next.toFixed(4)}</strong></td><td>${delta?tag((delta>0?'↑ ':'↓ ')+Math.abs(delta),delta>0?'':'neutral'):'—'}</td>`:''}
          <td>${(x.coverage*100).toFixed(1)}%</td></tr>`;
      }).join('')}</tbody></table></div>
      <div class="row between"><small>${start+1}–${end} / ${rows.length}</small><div class="actions">
      ${btn('上一页','exp-page','-1',{kind:'ghost',disabled:!page})}
      ${btn('下一页','exp-page','1',{kind:'ghost',disabled:end===rows.length})}</div></div>`;
  }
  function selection(s){
    if(!suggestions.length)return section('全部候选已完成实验',text('可展开下方的批次记录，查看并下载各轮结果。'));
    const valid=new Set(suggestions.map(x=>x.id));
    picked=picked?new Set([...picked].filter(id=>valid.has(id))):new Set(suggestions.slice(0,10).map(x=>x.id));
    return section('实验蛋白选择',`<div class="actions exp-tools">
      ${input('实验数量','experimentCount',picked.size,`id="expCount" type="number" min="1" step="1" max="${suggestions.length}"`)}
      ${btn('按推荐顺序选择','exp-top','',{kind:'ghost'})}
      ${input('搜索候选','experimentSearch',filter,'type="search" id="expSearch" placeholder="候选名称或 ID"')}
      ${btn('清空选择','exp-clear','',{kind:'ghost'})}</div>
      <div class="row between"><strong id="expSelection" aria-live="polite">${pickLabel()}</strong>
      ${btn('确认实验批次','exp-confirm','',{disabled:!picked.size})}</div>
      <div class="stack" id="expList">${table(s.rounds.length)}</div><small>${s.rounds.length?'本轮变化只比较尚未实验的蛋白，已完成的蛋白不再推荐。':'首轮默认选择得分最高的 10 条，可修改数量或直接勾选。'}</small>`);
  }
  function historyPanel(s){
    if(!s.rounds.length)return '';
    return section('历轮实验记录',`<small>本示例将相对活性 ≥ 50% 的候选计为命中。仅用于演示。</small>`+
      s.rounds.map((r,i)=>{
        const hits=r.values.filter(v=>v>=50).length;
        return `<article class="exp-round"><div class="row between"><strong>第 ${i+1} 轮</strong>
          <span>${hits} / ${r.ids.length} 命中 · ${(100*hits/r.ids.length).toFixed(1)}%</span></div>
          <progress value="${hits}" max="${r.ids.length}" aria-label="第 ${i+1} 轮命中率"></progress>
          ${detail('查看实验结果',`<div class="actions">${btn('下载实验结果','exp-history',i,{kind:'ghost'})}</div><div class="scroll"><table><thead><tr><th>候选 ID</th><th>相对活性</th><th>状态</th></tr></thead>
          <tbody>${r.ids.map((id,j)=>`<tr><td>${h(id)}</td><td>${r.values[j]}%</td><td>${r.values[j]>=50?tag('命中'):tag('未命中','neutral')}</td></tr>`).join('')}</tbody></table></div>`)}
          </article>`;
      }).reverse().join(''));
  }
  function feedback(s){
    const p=s.pending;
    if(p.learning)return section('主动学习优化',`<div id="learning" role="status"></div>`);
    return section('实验结果反馈',`<div class="actions">${btn('下载蛋白 FASTA','exp-fasta','',{kind:'ghost'})}
      ${btn('下载实验模板','exp-template','',{kind:'ghost'})}${btn('导入结果 CSV','exp-import','',{kind:'ghost'})}
      <input id="expCsv" type="file" hidden accept=".csv,.tsv,.txt">${btn('填入示例结果','exp-fill','',{kind:'ghost'})}</div>
      <small>按模板填写相对活性百分数，零表示未检测到活性。可以分次录入，结果会保存在此浏览器中。</small>
      <div class="row between"><strong id="expProgress"></strong>${btn('调整名单','exp-back','',{kind:'ghost'})}</div>
      <div class="scroll exp-table"><table><thead><tr><th>候选 ID</th><th>筛选排名</th><th>相对活性（%）</th><th>状态</th></tr></thead>
      <tbody>${p.ids.map((id,i)=>`<tr><td>${h(id)}</td><td>${p.ranks[i]}</td><td><input aria-label="${h(id)} 相对活性" type="number" min="0" step="any" name="activity" value="${h(p.values[i])}" placeholder="待录入"></td><td data-result></td></tr>`).join('')}</tbody>
      </table></div><div class="actions">${btn('提交结果并更新推荐','exp-learn')}</div>`);
  }
  function panel(){
    const s=Demo.read(selected),n=s.rounds.reduce((a,r)=>a+r.ids.length,0),left=(s.pending?Demo.rank(s).length:(suggestions=recommendations(s),rankedCount))-n;
    clearTimeout(timer);
    return hero('实验与主动学习',tag(left?'第 '+(s.rounds.length+1)+' 轮':'实验完成'),
      '根据筛选排名选择实验蛋白。提交本轮结果后，系统将模拟更新剩余候选的推荐顺序。')
      +section('',metric([['可评分候选',left+n],['已完成实验',n],['本轮待反馈',s.pending?.ids.length||0],['剩余可选',left-(s.pending?.ids.length||0)]]),'exp-metrics')
      +(s.pending?feedback(s):selection(s))+historyPanel(s);
  }
  function updatePicks(){
    el('expSelection').textContent=pickLabel();
    el('expCount').value=picked.size;
    document.querySelector('[data-action="exp-confirm"]').disabled=!picked.size;
    for(const b of document.querySelectorAll('[name=experimentPick]')){
      b.checked=picked.has(b.value);
      b.closest('tr').classList.toggle('picked',b.checked);
    }
  }
  function top(n){
    if(!Number.isInteger(n)||n<1||n>suggestions.length)throw Error('请输入 1 至 '+suggestions.length+' 的整数。');
    picked=new Set(suggestions.slice(0,n).map(x=>x.id));
    updatePicks();
  }
  function listPage(delta){
    page+=delta;
    el('expList').innerHTML=table(run.demoRound);
  }
  function search(){
    filter=el('expSearch').value;
    page=0;listPage(0);
  }
  const valid=v=>v!==null&&String(v).trim()!==''&&Number.isFinite(+v)&&+v>=0;
  function updateProgress(s){
    const p=s.pending;
    const count=p.values.filter(valid).length;
    el('expProgress').textContent=`已录入 ${count} / ${p.ids.length} 条${count===p.ids.length?' · 可以提交':''}`;
    document.querySelector('[data-action="exp-learn"]').disabled=count!==p.ids.length;
    document.querySelectorAll('[data-result]').forEach((td,i)=>td.innerHTML=valid(p.values[i])?tag('已录入'):tag('待实验','neutral'));
  }
  function store(s){
    s.updated=Demo.now();Demo.save(s);run.demoUpdated=s.updated;run.demoRound=s.rounds.length;
  }
  function redraw(s){store(s);render();}
  function animate(){
    if(current!=='6'||!el('learning'))return;
    const s=Demo.read(selected),p=s.pending;
    if(!p?.learning){render();return;}
    const elapsed=Math.max(0,Demo.now()-p.learning);
    if(elapsed>=5){
      s.rounds.push({ids:p.ids,values:p.values.map(Number),at:Demo.now()});
      delete s.pending;reset();redraw(s);
      note('已更新推荐顺序，本轮已测蛋白已从下一批候选中移除。');return;
    }
    const stages=['正在核对候选与实验结果','正在整合历轮实验反馈','正在模拟更新模型','正在重新排列未测候选'];
    el('learning').innerHTML=progressBar(stages[Math.floor(elapsed/1.25)],Math.floor(elapsed*20),100,'演示模式 · 不执行真实训练',true);
    timer=setTimeout(animate,180);
  }
  function bind(){
    if(el('learning')){animate();return;}
    if(el('expCount')){
      el('expCount').oninput=e=>{
        const n=e.target.valueAsNumber;
        if(e.target.checkValidity()&&Number.isInteger(n))top(n);
        else document.querySelector('[data-action="exp-confirm"]').disabled=true;
      };
      el('expSearch').oninput=search;
      el('expList').onchange=e=>{
        const b=e.target;
        if(b.name!=='experimentPick')return;
        if(b.checked)picked.add(b.value);else picked.delete(b.value);
        updatePicks();
      };
    }else if(el('expCsv')){
      const s=Demo.read(selected);
      updateProgress(s);
      document.querySelectorAll('[name=activity]').forEach((b,i)=>b.oninput=()=>{
        s.pending.values[i]=b.value;
        try{store(s);updateProgress(s);}catch(e){note(e.message,true);}
      });
      el('expCsv').onchange=e=>{
        const file=e.target.files[0];e.target.value='';
        if(file)void act(async()=>{
          if(file.size>2000000)throw Error('结果文件上限 2 MB。');
          const lines=(await file.text()).trim().split(/\r?\n/);
          const split=x=>x.split(/[,\t]/).map(v=>v.trim().replace(/^"|"$/g,''));
          if(split(lines.shift()).join(',')!=='id,activity_percent')throw Error('请使用本轮下载的 CSV 模板。');
          const p=s.pending,values=[...p.values],seen=new Set();
          for(const line of lines){
            const [id,v,...extra]=split(line),i=p.ids.indexOf(id);
            if(i<0||extra.length||seen.has(id)||v===undefined||(v!==''&&!valid(v)))throw Error('请检查 ID、重复行或活性值 · '+id);
            if(v!==''){seen.add(id);values[i]=Number(v);}
          }
          if(!seen.size)throw Error('文件没有结果。');
          p.values=values;redraw(s);return '已导入 '+seen.size+' 条结果。';
        });
      };
    }
  }
  function download(name,data){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  function sheet(r,n,blank=false){
    download('round-'+n+(blank?'-template':'-results')+'.csv',Demo.csv([['id','activity_percent'],...r.ids.map((id,i)=>[id,blank?'':r.values[i]])]));
  }
  const handlers={
    'exp-page':delta=>listPage(+delta),
    'exp-top':()=>top(el('expCount').valueAsNumber),
    'exp-clear'(){picked.clear();updatePicks();},
    'exp-confirm'(){
      const s=Demo.read(selected),rows=suggestions.filter(x=>picked.has(x.id));
      if(!rows.length||s.pending||!el('expCount').reportValidity())return;
      s.pending={ids:rows.map(x=>x.id),ranks:rows.map(x=>x.rank),values:rows.map(()=>'')};
      redraw(s);window.scrollTo(0,0);
    },
    'exp-back'(){
      const s=Demo.read(selected);
      if(s.pending.values.some(valid)&&!confirm('调整名单会清空本轮未提交的数据。继续吗？'))return;
      picked=new Set(s.pending.ids);delete s.pending;redraw(s);
    },
    'exp-template'(){const s=Demo.read(selected);sheet(s.pending,s.rounds.length+1,true);},
    'exp-history'(i){sheet(Demo.read(selected).rounds[i],+i+1);},
    'exp-import'(){el('expCsv').click();},
    'exp-fasta'(){const s=Demo.read(selected);download('round-'+(s.rounds.length+1)+'.fasta',Demo.fasta(s,s.pending.ids));},
    'exp-fill'(){
      const s=Demo.read(selected);
      s.pending.values=s.pending.values.map((v,i)=>valid(v)?v:Math.round(51+47*Math.cos((i+1)*(s.rounds.length+2))));
      redraw(s);
    },
    'exp-learn'(){
      const s=Demo.read(selected);
      if(!s.pending.values.every(valid))throw Error('请补全本轮结果。');
      s.pending.learning=Demo.now();redraw(s);window.scrollTo(0,0);
    }
  };
  return {panel,bind,reset,useRanking,actions:handlers};
})();
