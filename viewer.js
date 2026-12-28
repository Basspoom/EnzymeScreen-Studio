'use strict';

(() => {
  const colors = ['#296991', '#af4b36', '#087d76', '#8657ab', '#876512', '#4758a6', '#a34170', '#496a24'];
  const water = new Set(['HOH', 'WAT', 'DOD', 'H2O']);
  const svgNS = 'http://www.w3.org/2000/svg';
  const position = a => ({x:a.x, y:a.y, z:a.z});
  const residueKey = a => JSON.stringify([a.chain, a.resi, a.icode || '']);
  const residueName = a => a.resn.slice(0, 1).toUpperCase() + a.resn.slice(1).toLowerCase() + a.resi + (a.icode || '');
  const atomName = a => `${a.hetflag ? a.resn : residueName(a)} ${a.atom}`;
  const atomTitle = a => `${a.resn} ${a.chain}:${a.resi}${a.icode || ''} ${a.atom}`;
  const unique = atoms => [...new Map(atoms.map(a => [a.serial, a])).values()];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const overlaps = (a,b) => a.x < b.x+b.w+4 && a.x+a.w+4 > b.x && a.y < b.y+b.h+4 && a.y+a.h+4 > b.y;

  class EnzymeViewer {
    constructor(host, {mode = 'rules'} = {}) {
      this.host = host;
      this.mode = mode;
      this.key = '';
      this.labels = [];
      this.offsets = new Map();
      this.groups = [];
      this.muted = new Set();
      host.classList.add('enzyme-structure');
      host.dataset.viewerMode = mode;
      host.innerHTML = `<div class="ev-tools">
        <button type="button" class="ghost" data-all>全部规则叠加</button>
        <button type="button" class="ghost" data-whole>整体结构</button>
        <button type="button" class="ghost" data-pocket>口袋视图</button>
        <button type="button" class="ghost" data-focus>定位当前规则</button>
        <button type="button" class="ghost" data-zoom-in aria-label="放大结构">＋</button>
        <button type="button" class="ghost" data-zoom-out aria-label="缩小结构">−</button>
        <button type="button" class="ghost" data-drag-zoom aria-pressed="false">左键拖动缩放</button>
        <button type="button" class="ghost" data-reset>重置视角</button>
        <button type="button" class="ghost" data-export>保存结构图 PNG</button>
      </div><div class="ev-tools ev-annotations" aria-label="结构标注开关">
        <label><input data-labels type="checkbox" checked>氨基酸名称</label>
        <label><input data-atoms type="checkbox" checked>关键原子名称</label>
        <label title="距离细则显示 Å，角度细则显示 °"><input data-metrics type="checkbox" checked>距离</label>
      </div><div class="ev-tools ev-options">
        <label><input data-ligands type="checkbox" checked>底物／辅因子／配体</label>
        <label><input data-solvent type="checkbox">水及游离组分</label>
        <label>蛋白不透明度<input data-opacity type="range" min="0.15" max="0.85" step="0.05" value="0.45"></label>
      </div><div class="ev-tools ev-label-tools">
        <label><input data-avoid type="checkbox" checked>标签自动避让</label>
        <label>标签字号<input data-size type="range" min="10" max="24" value="13"><output data-font>13 px</output></label>
        <button type="button" class="ghost" data-clear-labels>重置标签位置</button>
      </div><div class="ev-viewport">
        <div class="ev-model" data-model role="img" aria-label="可旋转的三维分子结构"></div>
        <span class="ev-status activity" data-status role="status" aria-live="polite">正在读取结构</span>
        <svg class="ev-leaders" data-leaders aria-hidden="true"></svg>
        <div class="ev-labels" data-float aria-label="结构标签"></div>
      </div>
      <div class="ev-legend" data-legend></div><p class="ev-note muted mini" data-note hidden></p>`;
      if (mode === 'rules') {
        host.querySelector('[data-all]').hidden=true;
        const options=document.createElement('details');
        options.className='ev-display-options';
        options.innerHTML='<summary>显示设置</summary>';
        host.querySelector('.ev-viewport').before(options);
        options.append(host.querySelector('.ev-annotations'),host.querySelector('.ev-options'),host.querySelector('.ev-label-tools'),host.querySelector('.ev-legend'));
        const tools=options.querySelector('.ev-label-tools');
        tools.append(host.querySelector('[data-drag-zoom]'),host.querySelector('[data-export]'));
        const views=host.querySelector('.ev-tools');
        views.classList.add('ev-views');
        host.querySelector('[data-reset]').textContent='重置';
        host.querySelector('[data-whole]').textContent='整体';
        host.querySelector('[data-pocket]').textContent='结合口袋';
      }
      if (mode !== 'rules') {
        for (const selector of ['[data-all]', '[data-focus]', '.ev-annotations', '.ev-label-tools']) {
          const control = host.querySelector(selector);
          (control.closest('label') || control).hidden = true;
        }
      }
      if (mode === 'protein') host.querySelector('[data-opacity]').value = '0.80';
      if (mode === 'molecule') {
        host.querySelector('.ev-options').hidden = true;
        host.querySelector('[data-pocket]').hidden = true;
        host.querySelector('[data-whole]').textContent = '适合窗口';
      }
      this.el = name => host.querySelector(`[data-${name}]`);
      this.el('all').onclick = () => this.focus(null, null);
      this.el('whole').onclick = () => this.zoom([]);
      this.el('pocket').onclick = () => this.zoom(unique([...this.highlights, ...this.ligands]), .7);
      this.el('focus').onclick = () => this.zoom(this.highlights, .62);
      this.el('focus').textContent = '聚焦所选';
      this.el('zoom-in').onclick = () => { this.viewer?.zoom(1.2); this.viewer?.render(); };
      this.el('zoom-out').onclick = () => { this.viewer?.zoom(1/1.2); this.viewer?.render(); };
      this.el('drag-zoom').onclick = () => {
        this.dragZoom = !this.dragZoom;
        this.el('drag-zoom').setAttribute('aria-pressed',String(this.dragZoom));
        this.el('model').style.cursor = this.dragZoom ? 'ns-resize' : '';
      };
      const canvas = this.el('model');
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointerdown', e => {
        if(!this.model || !(e.button===2 || e.button===0&&this.dragZoom)) return;
        e.preventDefault();e.stopImmediatePropagation();
        this.zoomPointer={id:e.pointerId,y:e.clientY};canvas.setPointerCapture(e.pointerId);
      },true);
      canvas.addEventListener('pointermove', e => {
        if(this.zoomPointer?.id!==e.pointerId) return;
        e.preventDefault();e.stopImmediatePropagation();
        this.viewer.zoom(Math.exp((this.zoomPointer.y-e.clientY)*.01));
        this.zoomPointer.y=e.clientY;this.viewer.render();
      },true);
      for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,e=>{
        if(this.zoomPointer?.id!==e.pointerId) return;
        e.preventDefault();e.stopImmediatePropagation();this.zoomPointer=null;
        if(canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      },true);
      this.el('reset').onclick = () => { this.viewer.setView(this.fullView); this.viewer.render(); };
      this.el('export').onclick = () => this.exportPNG().catch(e => this.status(`图片导出失败：${e.message}`, true));
      for (const name of ['labels', 'atoms', 'metrics', 'ligands', 'solvent']) this.el(name).onchange = () => {
        if (name === 'atoms' && !this.el('atoms').checked) this.picked = null;
        this.draw();
      };
      this.el('opacity').oninput = () => this.draw();
      this.el('avoid').onchange = this.el('size').oninput = () => this.layoutLabels();
      this.el('clear-labels').onclick = () => { this.offsets.delete(this.key); this.layoutLabels(); };
      this.resizeObserver = new ResizeObserver(() => {
        if (this.model && this.el('model').clientWidth) {
          this.viewer.resize();
          this.viewer.render();
          this.scheduleLabels();
        }
      });
      this.resizeObserver.observe(this.el('model'));
      this.controls();
    }

    status(message, error = false, pending = false) {
      const status = this.el('status');
      status.textContent = message;
      status.classList.toggle('error', error);
      status.classList.toggle('activity', pending && !error);
    }

    controls() {
      for (const name of ['whole', 'reset', 'export']) this.el(name).disabled = !this.model;
      this.el('all').disabled = !this.model || !this.groups.length;
      this.el('all').setAttribute('aria-pressed', String(!this.groupId && !this.checkId));
      this.el('pocket').disabled = !this.model || !this.highlights.length && !this.ligands.length;
      this.el('focus').disabled = !this.model || !this.highlights.length;
    }

    async update({key, url, reference, groups = [], groupId, checkId, selection = null, label = '', format = 'cif'}) {
      if (this.disposed) return;
      const changedStructure = this.key !== key;
      const changedOverlay = JSON.stringify(this.selection)!==JSON.stringify(selection);
      this.selection = selection;
      this.componentNames=reference?.component_names||{};
      const state = reference?.state;
      const groupsForState = groups.map((group, i) => ({...group, number:String(i+1).padStart(2, '0'), color:colors[i % colors.length],
        checks:group.checks.filter(check => check.state === state)})).filter(group => group.checks.length);
      const signature = JSON.stringify(groupsForState);
      const changedGroups = this.groupSignature !== signature;
      const previousSelection = [this.groupId, this.checkId];
      if (changedStructure || groupId !== undefined) this.groupId = groupId || null;
      if (changedStructure || groupId !== undefined || checkId !== undefined) this.checkId = checkId || null;
      if (!groupsForState.some(g => g.id === this.groupId)) this.groupId = null;
      if (!groupsForState.some(g => g.checks.some(c => c.id === this.checkId))) this.checkId = null;
      const changedSelection = this.groupId !== previousSelection[0] || this.checkId !== previousSelection[1];
      this.groups = groupsForState;
      this.groupSignature = signature;
      this.label = label || [reference?.backend, state].filter(Boolean).join(' · ');
      if (!changedStructure && this.model) {
        this.describe();
        if (changedGroups || changedSelection || changedOverlay) { this.picked=null; this.draw(); }
        return;
      }
      if (!changedStructure && this.pending) return this.pending;

      this.abort?.abort();
      this.pending = null;
      this.abort = null;
      this.key = key;
      this.url = url;
      this.model = null;
      this.picked = null;
      if (changedStructure) this.muted.clear();
      this.setLabels([]);
      this.viewer?.clear();
      this.el('legend').replaceChildren();
      this.el('note').hidden = true;
      this.controls();
      if (!url) return this.status('该状态的原始结构尚未就绪');
      const controller = new AbortController();
      this.abort = controller;
      this.status('正在加载三维结构…', false, true);
      this.pending = this.load(url, reference, format, controller);
      return this.pending;
    }

    async load(url, reference, format, controller) {
      try {
        const response = await fetch(url, {signal:controller.signal});
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error || (response.status === 404 ? '原始结构文件尚未同步' : `读取失败 (${response.status})`));
        }
        const text = await response.text();
        if (controller.signal.aborted) return;
        if (!window.$3Dmol) throw new Error('本地 3Dmol 组件未加载');
        if (!this.viewer) {
          this.viewer = window.$3Dmol.createViewer(this.el('model'), {
            backgroundColor:'#fcfdff', antialias:true, autoDestroy:false
          });
          this.viewer.setViewChangeCallback(() => this.scheduleLabels());
        }
        const model = this.viewer.addModel(text, format);
        this.atoms = model.selectedAtoms({});
        if (!this.atoms.length) throw new Error('结构没有可读取的原子');
        this.model = model;
        const freeChains = new Set(reference?.free_reagent_chains || []);
        this.solvent = this.atoms.filter(a => a.hetflag && (water.has(a.resn) || freeChains.has(a.chain)));
        const solventIDs = new Set(this.solvent.map(a => a.serial));
        this.ligands = this.atoms.filter(a => a.hetflag && !solventIDs.has(a.serial));
        this.residues = new Map();
        for (const a of this.atoms.filter(a => !a.hetflag)) {
          const rk = residueKey(a);
          if (!this.residues.has(rk)) this.residues.set(rk, []);
          this.residues.get(rk).push(a);
        }
        this.viewer.setClickable({}, true, a => this.pickAtom(a));
        this.draw();
        this.zoom([]);
        this.fullView = this.viewer.getView();
        if(this.mode==='rules'&&this.ligands.length)this.zoom(unique([...this.highlights,...this.ligands]),.7);
        else if(this.highlights.length)this.zoom(this.highlights,.62);
        this.describe();
      } catch (e) {
        if (controller.signal.aborted) return;
        this.model = null;
        this.viewer?.clear();
        this.controls();
        this.status(`结构加载失败：${e.message}`, true);
      } finally {
        if (this.abort === controller) this.pending = null;
      }
    }

    describe() {
      this.status([this.label, `${this.atoms.length.toLocaleString('zh-CN')} 原子`].filter(Boolean).join(' · '));
    }

    focus(groupId, checkId) {
      if(this.onFocus) return this.onFocus(groupId,checkId);
      this.groupId = groupId;
      this.checkId = checkId;
      this.onFocus?.(groupId,checkId);
      this.picked = null;
      this.draw();
    }

    zoom(atoms, factor) {
      if (!this.model || factor && !atoms.length) return;
      this.viewer.zoomTo(atoms.length ? {serial:atoms.map(a => a.serial)} : {});
      const fit = factor || (!atoms.length && (this.mode === 'molecule' ? 1.75 : this.mode === 'protein' ? 1.14 : 0));
      if (fit) this.viewer.zoom(fit);
      this.viewer.render();
      this.scheduleLabels();
    }

    findEndpoint(check, index) {
      const [x, y, z] = check.points[index] || [];
      const spec = check.atoms?.[index];
      if (!spec || ![x, y, z].every(Number.isFinite)) return null;
      const nearby = this.atoms.filter(a => Math.abs(a.x-x) < .002 && Math.abs(a.y-y) < .002 && Math.abs(a.z-z) < .002);
      const named = nearby.find(a => a.atom === (spec.atom || 'CA') && (spec.position == null || (
        String(a.resi) === String(spec.position) && a.chain === spec.chain)));
      // CIF parsers may expose label rather than author names. Accept a unique coordinate match.
      return named || (nearby.length === 1 ? nearby[0] : null);
    }

    draw(focus = false) {
      if (!this.model) return;
      const viewer = this.viewer;
      viewer.removeAllShapes();
      if (this.mode === 'molecule') {
        this.highlights = [];
        this.annotations = [];
        viewer.setStyle({}, {});
        const heavy = this.atoms.filter(a => a.elem !== 'H').map(a => a.serial);
        viewer.setStyle(heavy.length > 1 ? {serial:heavy} : {}, {stick:{radius:.19}, sphere:{scale:.25}});
        viewer.render();
        this.controls();
        return;
      }
      viewer.setStyle({}, {cartoon:{color:this.mode === 'protein' ? '#4e8498' : '#83a8bb',
        opacity:Number(this.el('opacity').value)}});
      viewer.setStyle({hetflag:true}, {});
      if (this.ligands.length && this.el('ligands').checked) viewer.setStyle({serial:this.ligands.map(a => a.serial)},
        {stick:{colorscheme:'orangeCarbon', radius:.18}, sphere:{scale:.21}});
      if (this.solvent.length && this.el('solvent').checked) viewer.setStyle({serial:this.solvent.map(a => a.serial)},
        {stick:{colorscheme:'cyanCarbon', radius:.15}, sphere:{scale:.3}});

      const single = Boolean(this.checkId) && (!this.selection || this.selection.length===1);
      const showResidues = this.el('labels').checked;
      const residues = new Map(), atomLabels = new Map(), annotations = [], highlights = [];
      const ligandLabels = new Map();
      let diagnostic = 0, missing = 0;
      for (const group of this.groups) {
        const marked = true;
        const color = group.color;
        for (const check of group.checks) {
          if(this.selection && !this.selection.includes('g:'+group.id) && !this.selection.includes('c:'+check.id)) continue;
          const detail = this.selection ? this.selection.includes('c:'+check.id) : check.id === this.checkId;
          const showAtoms = detail && this.el('atoms').checked;
          const showMetrics = detail && this.el('metrics').checked;
          const points = (check.points || []).map((_, i) => this.findEndpoint(check, i));
          const found = points.filter(Boolean);
          highlights.push(...found);
          if (check.diagnostic) diagnostic++;
          const arity = {distance:2, angle:3, residue_identity:1}[check.operator];
          const complete = found.length === arity && points.length === arity;
          if (!complete) missing++;
          for (const a of found) {
            if(a.hetflag) ligandLabels.set(residueKey(a),a);
            if (!a.hetflag) {
              const rk = residueKey(a);
              if (!residues.has(rk)) residues.set(rk, {a, color, marked});
              else if (marked && !residues.get(rk).marked) Object.assign(residues.get(rk), {color, marked});
            }
            if (showAtoms && marked) {
              if (!atomLabels.has(a.serial)) atomLabels.set(a.serial, {a, color:'#29465b', tooltip:atomTitle(a)});
            }
            if (check.operator !== 'residue_identity') viewer.addStyle({serial:a.serial}, {sphere:{color, radius:.27, scale:1}});
          }
          if (!complete || check.diagnostic || check.operator === 'residue_identity') continue;
          if (this.el('metrics').checked) for (let i=1; i<points.length; i++) viewer.addLine({start:position(points[i-1]), end:position(points[i]), color, dashed:true, linewidth:2});
          if (showMetrics && marked && Number.isFinite(check.center)) {
            const anchor = Object.fromEntries(['x', 'y', 'z'].map((axis, i) => [axis,
              check.points.reduce((sum, xyz) => sum + xyz[i], 0) / points.length]));
            const value = `${check.center.toFixed(2)}${check.operator === 'distance' ? ' Å' : '°'}`;
            annotations.push({key:`metric:${check.id}`, text:single ? value : `${group.number} · ${value}`, anchor, color,
              tooltip:`${group.title} · ${points.map(atomTitle).join(' ↔ ')} · ${value}`});
          }
        }
      }
      for(const [key,a] of ligandLabels) annotations.push({key:'ligand:'+key,
        text:this.componentNames[a.chain]||'底物 / '+a.resn,anchor:position(a),color:'#876512',tooltip:`${a.resn} · ${a.chain}`});
      for (const [rk, {a, color, marked}] of residues) {
        const atoms = this.residues.get(rk);
        viewer.addStyle({serial:atoms.map(atom => atom.serial)}, {stick:{color, radius:.2}});
        const anchor = atoms.find(atom => atom.atom === 'CA') || a;
        if (showResidues && marked) annotations.push({key:`residue:${rk}`, text:residueName(a), anchor:position(anchor),
          color, tooltip:`${a.resn} ${a.chain}:${a.resi}${a.icode || ''}`});
      }
      for (const [serial, {a, color, tooltip}] of atomLabels) annotations.push({key:`atom:${serial}`, text:atomName(a),
        anchor:position(a), color, tooltip});
      this.annotations = annotations;
      this.highlights = unique(highlights);
      viewer.render();
      this.setLabels(this.picked ? [...annotations, this.picked] : annotations);
      this.drawLegend();
      const note = this.el('note');
      const current=single?this.groups.flatMap(g=>g.checks).find(c=>c.id===this.checkId):null;
      const target=current?.target_center!=null?`评分中心 ${Number(current.target_center).toFixed(2)} ${current.operator==='distance'?'Å':'°'} · 宽度 ${current.width} ${current.operator==='distance'?'Å':'°'}（修改评分参数不会移动结构原子）`:'';
      note.textContent = [target,diagnostic ? `${diagnostic} 项仅诊断，定位原子供参考。` : '',
        missing ? `${missing} 项检查的端点未能完整映射到当前结构。` : ''].join(' ');
      note.hidden = !target && !diagnostic && !missing;
      this.controls();
    }

    drawLegend() {
      const legend = this.el('legend');
      legend.replaceChildren();
      for (const group of this.groups) {
        const chip = document.createElement('span');
        const button = document.createElement('button');
        chip.className = 'ev-chip';
        chip.style.setProperty('--rule-color', group.color);
        button.type = 'button';
        button.textContent = `${group.number} ${group.title}`;
        button.setAttribute('aria-pressed', String(!this.selection || this.selection.includes('g:'+group.id)));
        button.onclick = () => this.focus(group.id, null);
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = !this.muted.has(group.id);
        checkbox.setAttribute('aria-label', `显示 ${group.title} 的标记`);
        checkbox.onchange = () => {
          if (checkbox.checked) this.muted.delete(group.id);
          else this.muted.add(group.id);
          this.draw();
          this.el('legend').querySelectorAll('input[type=checkbox]')[this.groups.indexOf(group)]?.focus();
        };
        label.hidden = Boolean(this.groupId || this.checkId);
        label.append(checkbox, '标记');
        chip.append(button);
        legend.appendChild(chip);
      }
    }

    pickAtom(a) {
      if (this.mode === 'molecule') {
        this.status(`${this.label} · ${a.elem} · (${a.x.toFixed(2)}, ${a.y.toFixed(2)}, ${a.z.toFixed(2)}) Å`);
        return;
      }
      if (this.mode === 'rules' && !this.el('atoms').checked) return;
      this.picked = {key:'picked', text:atomName(a), anchor:position(a), color:'#29465b', tooltip:atomTitle(a)};
      this.setLabels([...this.annotations, this.picked]);
    }

    // Labels stay in screen space while their leaders track model coordinates.
    setLabels(annotations) {
      const layer = this.el('float');
      layer.replaceChildren();
      const offsets = this.offsets.get(this.key) || new Map();
      this.offsets.set(this.key, offsets);
      this.labels = annotations.map(a => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'ev-label';
        el.textContent = a.text;
        el.title = `${a.tooltip || a.text} · 拖动调整 · 双击恢复 · 方向键微调`;
        el.setAttribute('aria-label', el.title);
        el.style.color = a.color;
        const item = {...a, el};
        let drag;
        const move = (x,y) => {
          // Look up the map again in case the user reset positions since creating this label.
          if (!this.offsets.has(this.key)) this.offsets.set(this.key, new Map());
          this.offsets.get(this.key).set(item.key, {x:x-item.ax, y:y-item.ay});
          this.layoutLabels();
        };
        el.onpointerdown = e => {
          if (e.button !== 0) return;
          e.stopPropagation();
          el.setPointerCapture(e.pointerId);
          drag = {clientX:e.clientX, clientY:e.clientY, x:item.x, y:item.y};
        };
        el.onpointermove = e => {
          if (!drag) return;
          e.stopPropagation();
          move(drag.x+e.clientX-drag.clientX, drag.y+e.clientY-drag.clientY);
        };
        el.onpointerup = el.onpointercancel = () => { drag = null; };
        el.ondblclick = () => { this.offsets.get(this.key)?.delete(item.key); this.layoutLabels(); };
        el.onkeydown = e => {
          const delta = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[e.key];
          if (!delta) return;
          e.preventDefault();
          const step = e.shiftKey ? 10 : 2;
          move(item.x+delta[0]*step, item.y+delta[1]*step);
        };
        layer.appendChild(el);
        return item;
      });
      this.scheduleLabels();
    }

    scheduleLabels() {
      if (this.frame || this.disposed) return;
      this.frame = requestAnimationFrame(() => { this.frame = 0; this.layoutLabels(); });
    }

    layoutLabels() {
      const font = Number(this.el('size').value), layer = this.el('float'), leaders = this.el('leaders');
      this.el('font').textContent = `${font} px`;
      leaders.replaceChildren();
      const rect = layer.getBoundingClientRect(), W = rect.width, H = rect.height;
      if (!this.model || !this.labels.length || !W || !H) return;
      const projected = this.viewer.modelToScreen(this.labels.map(a => a.anchor));
      const offsets = this.offsets.get(this.key);
      this.labels.forEach((a, i) => {
        a.el.style.fontSize = `${font}px`;
        a.ax = projected[i].x-rect.left-window.scrollX;
        a.ay = projected[i].y-rect.top-window.scrollY;
        a.visible = a.ax >= 0 && a.ax <= W && a.ay >= 0 && a.ay <= H;
        a.el.hidden = !a.visible;
        a.w = a.el.offsetWidth;
        a.h = a.el.offsetHeight;
        a.offset = offsets?.get(a.key);
      });
      const placed = [], visible = this.labels.filter(a => a.visible), avoid = this.el('avoid').checked;
      visible.sort((a,b) => Number(Boolean(b.offset))-Number(Boolean(a.offset)) || a.ay-b.ay || a.ax-b.ax);
      leaders.setAttribute('viewBox', `0 0 ${W} ${H}`);
      for (const a of visible) {
        const boundX = v => clamp(v, 6, W-a.w-6), boundY = v => clamp(v, 6, H-a.h-6);
        let best = {x:boundX(a.ax+(a.offset?.x ?? 10)), y:boundY(a.ay+(a.offset?.y ?? -a.h/2)), w:a.w, h:a.h};
        if (avoid && !a.offset && placed.some(b => overlaps(best,b))) {
          // ponytail: use nearby labels to propose positions in crowded views, then check all labels for collisions.
          const neighbors = placed.slice(-18);
          const xs = new Set([best.x, 6, W-a.w-6, a.ax-a.w-10, ...neighbors.flatMap(b => [b.x-a.w-5, b.x+b.w+5])].map(boundX));
          const ys = new Set([best.y, 6, H-a.h-6, ...neighbors.flatMap(b => [b.y-a.h-5, b.y+b.h+5])].map(boundY));
          let cost = Infinity;
          for (const x of xs) for (const y of ys) {
            const distance = (x+a.w/2-a.ax)**2 + (y+a.h/2-a.ay)**2;
            const candidate = {x, y, w:a.w, h:a.h};
            if (distance < cost && !placed.some(b => overlaps(candidate,b))) { best = candidate; cost = distance; }
          }
        }
        a.x = best.x;
        a.y = best.y;
        a.el.style.left = `${a.x}px`;
        a.el.style.top = `${a.y}px`;
        a.el.classList.toggle('ev-pinned', Boolean(a.offset));
        placed.push(best);
        a.lx = clamp(a.ax, a.x, a.x+a.w);
        a.ly = clamp(a.ay, a.y, a.y+a.h);
        if (Math.hypot(a.lx-a.ax, a.ly-a.ay) < 3) continue;
        const line = document.createElementNS(svgNS, 'line');
        for (const [key, value] of Object.entries({x1:a.ax, y1:a.ay, x2:a.lx, y2:a.ly, stroke:a.color, 'stroke-opacity':.65})) {
          line.setAttribute(key, value);
        }
        leaders.appendChild(line);
      }
    }

    async exportPNG() {
      this.viewer.render();
      this.layoutLabels();
      const image = new Image(), key = this.key;
      image.src = this.viewer.pngURI();
      await image.decode();
      if (key !== this.key || this.disposed) return;
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d'), box = this.el('float').getBoundingClientRect();
      ctx.drawImage(image, 0, 0);
      ctx.scale(image.width/box.width, image.height/box.height);
      const visible = this.labels.filter(a => a.visible);
      for (const a of visible) {
        ctx.strokeStyle = a.color;
        ctx.globalAlpha = .65;
        ctx.beginPath();
        ctx.moveTo(a.ax, a.ay);
        ctx.lineTo(a.lx, a.ly);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const a of visible) {
        ctx.fillStyle = 'rgba(255,255,255,.94)';
        ctx.fillRect(a.x, a.y, a.w, a.h);
        ctx.strokeStyle = '#cedbe5';
        ctx.strokeRect(a.x+.5, a.y+.5, a.w-1, a.h-1);
        ctx.font = getComputedStyle(a.el).font;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = a.color;
        ctx.fillText(a.text, a.x+6, a.y+a.h/2, a.w-12);
      }
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${(this.label || '参考结构').replace(/[<>:"/\\|?*]/g, '_')}_标注结构.png`;
      link.click();
    }

    dispose() {
      this.disposed = true;
      this.abort?.abort();
      this.resizeObserver.disconnect();
      cancelAnimationFrame(this.frame);
      this.viewer?.destroy();
      this.host.replaceChildren();
    }
  }

  window.EnzymeViewer = EnzymeViewer;
})();
