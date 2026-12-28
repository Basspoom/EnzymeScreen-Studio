// Run after starting preview.py. Only the test needs Playwright.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:23615/';
const cases = {NIT:[133,133,8,10,70], AmDH:[73,73,10,12,61], GH1:[102,102,5,9,50], IRED:[171,171,4,10,89]};

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:['--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    const click=async(action,id)=>{
      await p.waitForFunction(()=>!busy);
      await p.locator(`[data-action="${action}"]${id?'[data-id="'+id+'"]':''}`).first().click();
    };
    const picks='input[name=experimentPick]';
    const checkCopy=async()=>{
      assert.doesNotMatch(await p.title()+await p.locator('body').innerText(),/0\.2\.1|演示|快速查看|拖动旋转/);
      assert.equal(await p.locator('.shortcut,.spin,.scene-hint,[data-action=skin]').count(),0);
    };
    const checkWidth=async(wide=false)=>{
      for(const width of [320,390,768,1024,1440,1920,2560,...(wide?[3840]:[]),1440]){
        await p.setViewportSize({width,height:920});
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
        assert(await p.evaluate(()=>{
          const left=sel=>document.querySelector(sel).getBoundingClientRect().left;
          const edge=left('.brand');
          const panel=document.querySelector('.showcase')?.getBoundingClientRect();
          if(panel&&(Math.abs(panel.left-(innerWidth-panel.right))>=1 || (innerWidth>=1280&&panel.left<innerWidth*.05)))return false;
          return edge<=22 && Math.abs(edge-left(document.documentElement.classList.contains('creating')?'.workspace':'.rail'))<1;
        }),'misaligned navigation at '+width);
      }
    };
    await p.goto(base+'?ui=classic');
    await p.waitForSelector('#createForm');
    await checkCopy();
    await p.goto(base);
    await p.waitForSelector('#createForm');
    assert.equal(await p.locator('#scene,.dataset,canvas').count(),0);
    assert.equal(await p.inputValue('[name=ec]'),'');
    await p.waitForFunction(()=>document.querySelector('.studio-signature img')?.naturalWidth>0);
    assert(await p.locator('.studio-signature').isVisible());
    await checkWidth();
    await click('examples');
    await p.waitForSelector('#scene.spinning canvas');
    await checkWidth();
    assert.equal(await p.locator('.dataset').count(),4);
    assert(await p.locator('.studio-signature').isVisible());
    assert.deepEqual(await p.locator('.dataset').evaluateAll(all=>all.map(n=>n.dataset.id)),Object.keys(cases));
    assert.deepEqual(await p.locator('.primary-choice button').allTextContents().then(a=>a.map(x=>x.trim())),['查看输入']);
    const box=await p.locator('#molecule').boundingBox();
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await p.mouse.down();
    await p.mouse.move(box.x+30,box.y+60,{steps:5});
    await p.waitForSelector('#scene:not(.spinning)');
    await p.mouse.move(5,5);
    await p.mouse.up();
    await p.waitForSelector('#scene.spinning');
    for(const [key,expected] of Object.entries(cases)){
      await click('dataset',key);
      await checkCopy();
      await p.waitForSelector('.substrate-match');
      assert.equal(await p.locator('#scene').count(),0);
      assert.equal(await p.locator('.substrate-match').count(),['AmDH','IRED'].includes(key)?2:1);
      assert.equal(await p.evaluate(()=>run),null);
      assert.equal(await p.locator('#createForm').getAttribute('data-state'),'waiting');
      assert.equal(await p.locator('#fastaName').innerText(),key+'-candidates.fasta');
      const refs=require('./demo/'+key+'/task.json').task.reference_set.ids;
      assert.deepEqual(await p.evaluate(async()=>document.querySelector('[name=referenceFile]')?
        (await document.querySelector('[name=referenceFile]').files[0].text()).split('\n'):[document.querySelector('[name=accession]').value]),refs);
      await checkWidth();
      await p.locator('#createForm button[type=submit]').click();
      await p.waitForSelector('.brief-loading[data-state=active]');
      assert.equal(await p.locator('.entry-page').count(),0);
      if(key==='NIT'){
        await p.emulateMedia({reducedMotion:'no-preference'});
        assert(await p.locator('.loading-lines').evaluate(n=>[...n.children].every(i=>
          Math.abs(i.getBoundingClientRect().left-n.getBoundingClientRect().left)<1&&getComputedStyle(i).transform==='none')));
        await p.emulateMedia({reducedMotion:'reduce'});
      }
      await p.waitForSelector('.entry-reaction[data-state=done] .compound-drawing');
      assert.equal(await p.evaluate(()=>run.key),key);
      assert.equal(await p.locator('.compound-plus').count(),2);
      if(key==='AmDH'){
        for(const width of [390,1440]){
          await p.setViewportSize({width,height:900});
          assert(await p.evaluate(()=>[...document.querySelectorAll('.compound-plus')].every(sign=>{
            const current=sign.closest('figure'),prev=current.previousElementSibling;
            const b=sign.getBoundingClientRect(),now=current.getBoundingClientRect(),before=prev.getBoundingClientRect();
            const vertical=now.top>before.bottom;
            const x=vertical?now.left+now.width/2:(before.right+now.left)/2;
            const img=current.querySelector('img').getBoundingClientRect();
            const y=vertical?(before.bottom+now.top)/2:img.top+img.height/2;
            return Math.abs(x-b.x-b.width/2)<1&&Math.abs(y-b.y-b.height/2)<1;
          })));
        }
      }
      await p.goBack();
      await p.waitForSelector('.substrate-match');
      await click('results');
      await p.waitForSelector('#reportScores .hist');
      await p.waitForFunction(()=>document.querySelector('.report-heading img')?.naturalWidth>0);
      assert(await p.locator('.rail-signature').isVisible());
      assert(await p.locator('.studio-signature').isHidden());
      if(key==='NIT'){
        await p.waitForFunction(()=>!busy);
        await p.locator('#exportForm button[type=submit]').click();
        await p.waitForSelector('.export-receipt a[download]');
        assert(await p.evaluate(async()=>{
          const read=selector=>fetch(document.querySelector(selector).href);
          const standalone=await (await read('#reportScores a[target=_blank]')).text();
          const zip=await JSZip.loadAsync(await (await read('.export-receipt a[download]')).arrayBuffer());
          const packed=await zip.file('report.html').async('string');
          const logo=new DOMParser().parseFromString(packed,'text/html').querySelector('header img');
          return standalone===packed&&logo?.src.startsWith('data:image/svg+xml;base64,')&&
            atob(logo.src.split(',')[1])===await (await fetch(document.querySelector('.report-heading img').src)).text();
        }),'Standalone and zipped reports should embed the same logo as the preview');
      }
      await checkCopy();
      assert.equal(await p.evaluate(()=>run.key),key);
      await click('step','3');
      await p.waitForFunction(()=>referenceCache[referenceState]);
      const scenes=await p.evaluate(()=>run.reference_preview);
      assert.deepEqual(await p.evaluate(()=>[run.count,Demo.rank(Demo.read(selected)).length,run.papers.length,
        run.rules.length,run.rules.flatMap(g=>g.checks).length]),expected);
      for(const ref of scenes){
        if(scenes.length>1)await p.selectOption('[name=referenceState]',ref);
        await p.waitForFunction(scene=>{
          const path=Demo.path(run.key,referenceScene(scene).accession,scene);
          return viewer?.model&&viewer.url===path&&viewer.ligands.length>0&&
            document.querySelector('#coverRef')?.textContent===referenceScene(scene).accession&&
            document.querySelector('#referenceDownload')?.getAttribute('href')===path;
        },ref);
        await p.waitForFunction(id=>referenceState===id&&referenceCache[id],ref);
        const [active,visible]=await p.evaluate(()=>{
          const checks=referenceGroups(referenceCache[referenceState]).flatMap(g=>g.checks);
          return [checks.length,checks.filter(c=>c.points?.length&&c.points.every(Boolean)).length];
        });
        console.log(key,ref,visible,'/',active);
        assert(active>0);
        assert.equal(visible,active);
      }
      await click('view-check');
      await p.waitForFunction(()=>displaySelection.size>0);
      assert.equal(await p.evaluate(()=>referenceState),scenes.at(-1));
      if(key==='GH1'){
        const evidence=await p.evaluate(()=>[...document.querySelectorAll('[data-action=locate-evidence]')]
          .map(n=>n.dataset.id).find(id=>paperById(claims().find(e=>e.id===id).paper_id).local_url));
        assert(evidence);
        await click('locate-evidence',evidence);
        await p.frameLocator('#pdf').locator('.page[data-loaded=true] canvas').first().waitFor();
        await p.locator('#closePdf').click();
        await click('step','2A');
        await click('read-pdf','GH1_P1');
        const frame=p.frameLocator('#paperFrames iframe:not([hidden])');
        await frame.locator('.page[data-loaded=true] canvas').first().waitFor();
        await click('paper-full');
        assert(await p.locator('.paper-dock.reader-full').isVisible());
        await click('paper-full');
        await click('paper-close');
      }
      if(key!=='GH1')await click('step','2A');
      await p.waitForSelector('.lit-card');
      assert.equal(await p.locator('.lit-card').count(),{NIT:14,AmDH:14,GH1:9,IRED:8}[key]);
      const readers=p.locator('.lit-card [data-action=read-pdf]');
      assert.deepEqual(await readers.allTextContents(),Array({NIT:6,AmDH:8,GH1:4,IRED:4}[key]).fill('阅读PDF'));
      assert.equal(await p.locator('.lit-card:has(.paper-choice:not(:checked)) [data-action=read-pdf],.lit-card footer a').count(),0);
      assert.doesNotMatch(await p.locator('body').innerText(),/打开本机|导入本机|在线阅读|在线原文/);
      if(key==='NIT'){
        await checkWidth(true);
        const preview=await p.evaluate(()=>paperViewerUrl(paperById('NIT_P1')));
        assert.equal(new URL(preview).searchParams.get('url'),require('./demo/NIT/task.json').papers[0].pdfUrl);
        const [download]=await Promise.all([p.waitForEvent('download'),click('paper-export')]);
        const bytes=require('node:fs').readFileSync(await download.path());
        const pack=await require('./vendor/jszip.min.js').loadAsync(bytes);
        assert.deepEqual(Object.keys(pack.files).sort(),['NIT_P6.pdf','NIT_P7.pdf','index.html']);
        assert.equal((await pack.file('index.html').async('string')).match(/<li>/g).length,8);
      }
      await click('step','4');
      await p.waitForSelector('[name=rankCandidate]');
      const ids=await p.evaluate(()=>results.rows.slice(0,10).map(r=>r.id));
      const leaders={NIT:'NIT_2A27',AmDH:'AMDH_A0A3R6RH42',GH1:'GH1_ABE33903.1_Burkholderia-xenovorans-LB400',IRED:'IRED_IR0039'};
      assert.equal(ids[0],leaders[key]);
      const ranked=require('./demo/'+key+'/ranking.json');
      const fasta=require('node:fs').readFileSync(__dirname+'/demo/'+key+'/candidates.fasta','utf8');
      const input=fasta.split(/^>/m).slice(1).map(x=>x.split(/\s/,1)[0]);
      assert.equal(new Set(input).size,expected[0]);
      assert.deepEqual([...ranked.rows.map(x=>x[0]),...ranked.failed].sort(),input.sort());
      assert.deepEqual(ids,ranked.rows.slice(0,10).map(row=>row[0]));
      const bins=Array(50).fill(0);
      for(const row of ranked.rows)bins[Math.min(49,Math.floor(row[2]*50))]++;
      assert.deepEqual(await p.evaluate(()=>results.histogram),bins);
      await click('step','6');
      assert.deepEqual(await p.locator(picks+':checked').evaluateAll(nodes=>nodes.map(n=>n.value)),ids);
      await p.fill('#expCount','3');
      await click('exp-page','1');
      await p.locator(picks).first().check();
      await p.fill('#expSearch',ranked.rows.at(-1)[0]);
      await p.locator(picks).first().check();
      await p.waitForSelector('.cover #molecule canvas');
      assert.equal(await p.locator('.case-tag').count(),1);
      assert.equal(await p.inputValue('#expCount'),'5');
      await click('exp-confirm');
      assert.equal(await p.locator('[name=activity]').count(),5);
      if(key==='IRED'){
        const batch=await p.evaluate(()=>Demo.read(selected).pending.ids);
        await p.locator('[name=activity]').first().fill('71.5');
        await p.reload();
        assert.equal(await p.locator('[name=activity]').first().inputValue(),'71.5');
        await click('exp-fill');
        await click('exp-learn');
        await p.waitForSelector('.exp-round');
        for(const id of batch){
          await p.fill('#expSearch',id);
          assert.equal(await p.locator(picks).count(),0);
        }
      }
      await checkCopy();
      await click('examples');
    }
    await p.locator('#goHome').click();
    await p.waitForSelector('#createForm');
    assert.equal(await p.locator('#scene,canvas').count(),0);
    await click('examples');
    await click('dataset','NIT');
    await p.waitForSelector('.substrate-match');
    await p.locator('#createForm button[type=submit]').click();
    await p.waitForFunction(()=>run?.key==='NIT'&&run.count===133);
    await click('confirm-task');
    await click('step','2B');
    await p.waitForSelector('select[name=backend]');
    assert.equal(await p.inputValue('select[name=backend]'),'bioofold2');
    assert(await p.locator('select[name=backend] option[value=esmfold2]').count());
    await click('step','2A');
    const readButtons=p.locator('.lit-card [data-action=read-pdf]');
    await p.waitForSelector('.lit-card');
    assert.equal(await readButtons.count(),0);
    await p.waitForSelector('input[name=downloadPaper]');
    assert.equal(await readButtons.count(),0);
    assert.equal(await p.locator('.lit-card footer a').count(),0);
    assert(await p.evaluate(()=>PaperLibrary.forReader(paperById('NIT_P6')).then(()=>false,()=>true)));
    assert.equal(await p.locator('.lit-card').count(),14);
    assert.equal(await p.locator('[name=downloadPaper]:checked').count(),8);
    await click('download-choice','none');
    assert(await p.locator('[data-action=confirm-download]').isDisabled());
    await click('download-choice','recommended');
    await p.locator('[name=downloadPaper]').nth(1).uncheck();
    await click('confirm-download');
    await p.waitForSelector('[data-action=read-pdf][data-id=NIT_P1]');
    assert.equal(await p.locator('[data-action=read-pdf][data-id=NIT_P7]').count(),0);
    await p.waitForSelector('[data-action=confirm-papers]:enabled');
    assert.equal(await readButtons.count(),5);
    assert.equal(await p.locator('[data-action=read-pdf][data-id=NIT_P2]').count(),0);
    assert.equal(await p.locator('[name=rulePaper]:checked').count(),7);
    await click('review-downloads');
    assert.equal(await p.locator('[name=downloadPaper]:checked').count(),7);
    await click('paper-add');
    await p.fill('#findPaper input','10.3390/molecules24234232');
    await p.locator('#findPaper button').click();
    await p.waitForSelector('[data-action=paper-include]');
    assert.equal(await p.locator('#supplementMatches button').first().textContent(),'下载');
    assert.equal(await p.locator('#supplementMatches a').count(),0);
    await click('paper-include','0');
    await p.waitForSelector('[data-action=read-pdf][data-id=NIT_P6]');
    assert.equal(await p.locator('#paperFrames iframe:not([hidden])').count(),0);
    await click('read-pdf','NIT_P6');
    await p.frameLocator('#paperFrames iframe:not([hidden])').locator('.page[data-loaded=true] canvas').first().waitFor();
    await click('paper-close');
    await click('download-paper','NIT_P7');
    await p.waitForSelector('[data-action=read-pdf][data-id=NIT_P7]');
    assert.equal(await readButtons.count(),2);
    const sharedId='NIT_P6';
    await click('paper-add');
    const [upload]=await Promise.all([p.waitForEvent('filechooser'),click('paper-new-file')]);
    await upload.setFiles(require.resolve('./demo/articles/NIT_P6.pdf'));
    await p.frameLocator('#paperFrames iframe:not([hidden])').locator('.page[data-loaded=true] canvas').first().waitFor();
    assert(await p.evaluate(id=>paperById(id).local_url.startsWith('blob:'),sharedId));
    await click('paper-close');
    await checkCopy();
    assert.deepEqual(errors,[]);
    console.log('All four case previews passed.');
  }finally{await browser.close();}
})();
