// Run after starting preview.py. Only the test needs Playwright.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:23615/';
const cases = {C2:[1561,1560,4,9,26], C4:[1572,1570,5,10,24], C8:[1547,1546,7,9,25], AroQ:[3074,3067,10,9,36]};

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    args:['--disable-gpu','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    const click=(action,id)=>p.locator(`[data-action="${action}"]${id?'[data-id="'+id+'"]':''}`).first().click();
    const picks='input[name=experimentPick]';
    await p.goto(base+'?ui=classic');
    await p.waitForSelector('.gallery');
    assert.equal(await p.locator('[data-action=skin]').count(),0);
    await p.goto(base);
    await p.waitForSelector('#molecule canvas');
    for(const width of [360,768,1280,1920,1440]){
      await p.setViewportSize({width,height:920});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.equal(await p.locator('.dataset').count(),4);
    for(const [key,expected] of Object.entries(cases)){
      await click('dataset',key);
      await p.waitForSelector('#scene:not(.loading) canvas');
      await click('demo-ready','3');
      await p.waitForFunction(()=>referenceCache[referenceState]);
      const scenes=await p.evaluate(()=>run.reference_preview);
      assert.deepEqual(await p.evaluate(()=>[run.count,Demo.rank(Demo.read(selected)).length,run.papers.length,
        run.rules.length,run.rules.flatMap(g=>g.checks).length]),expected);
      for(const ref of scenes){
        await p.selectOption('[name=referenceState]',ref);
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
      assert.equal(await p.inputValue("#refState"),scenes.at(-1));
      if(key==='C2'){
        await click('locate-evidence');
        await p.frameLocator('#pdf').locator('.page[data-loaded=true] canvas').first().waitFor();
        await p.locator('#closePdf').click();
        await click('step','2A');
        await click('read-pdf');
        const frame=p.frameLocator('#paperFrames iframe:not([hidden])');
        await frame.locator('.page[data-loaded=true] canvas').first().waitFor();
        await click('paper-full');
        assert(await p.locator('.paper-dock.reader-full').isVisible());
        await click('paper-full');
        await click('paper-close');
      }
      await p.locator('#goHome').click();
      await click('demo-ready','4');
      await p.waitForSelector('[name=rankCandidate]');
      const ids=await p.evaluate(()=>results.rows.slice(0,10).map(r=>r.id));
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
      if(key==='AroQ'){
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
      await p.locator('#goHome').click();
    }
    await click('dataset','C2');
    await click('custom');
    await p.waitForFunction(()=>document.querySelector('[name=fasta]').files.length);
    await p.locator('#createForm button[type=submit]').click();
    await p.waitForFunction(()=>run?.key==='C2'&&run.count===1561);
    await click('confirm-task');
    await click('step','2B');
    await p.waitForSelector('select[name=backend]');
    assert.equal(await p.inputValue('select[name=backend]'),'bioofold2');
    assert(await p.locator('select[name=backend] option[value=esmfold2]').count());
    assert.deepEqual(errors,[]);
    console.log('All four case previews passed.');
  }finally{await browser.close();}
})();
