/* Shared engine for interactive self-paced modules: progress, adaptive path, quizzes, widgets.
   No build step or external libraries; works on GitHub Pages and when opened locally. */
(function(){
  const Course = {};
  Course.init = function(cfg){
    Course.cfg = cfg; // {id, title, lessons:[{id,title,href,mins}]}
    Course.key = 'aicourse:' + cfg.id;
    try{ Course.s = JSON.parse(localStorage.getItem(Course.key)) || {}; }catch(e){ Course.s = {}; }
    Course.s.done = Course.s.done || {};
    Course.s.path = Course.s.path || {};
    Course.applyRole();
    Course.bindFlips();
    Course.renderProgress();
  };
  Course.save = function(){ try{ localStorage.setItem(Course.key, JSON.stringify(Course.s)); }catch(e){} Course.renderProgress(); };
  Course.reset = function(){ Course.s = {done:{}, path:{}}; Course.save(); location.reload(); };
  Course.pct = function(){
    const items = Course.cfg.lessons.map(l=>l.id).concat(['diagnostic','assessment']);
    const n = items.filter(i=>Course.s.done[i]).length;
    return Math.round(100*n/items.length);
  };
  Course.renderProgress = function(){
    const bar = document.querySelector('.progressbar>span');
    if(bar){ bar.style.transform = 'scaleX(' + (Course.pct()/100) + ')'; bar.parentElement.title = Course.pct() + '% complete'; }
    document.querySelectorAll('[data-pct]').forEach(e=>e.textContent = Course.pct() + '%');
  };
  Course.markDone = function(id){ Course.s.done[id] = true; Course.save(); };

  /* Role-specific content: elements with data-role="governance|technical|leader" */
  Course.roles = {governance:'Governance and risk', technical:'Technical or product', leader:'Leader or manager'};
  Course.applyRole = function(){
    const r = Course.s.role;
    document.querySelectorAll('[data-role]').forEach(el=>{
      el.style.display = (!r || el.dataset.role === r) ? '' : 'none';
    });
    document.querySelectorAll('[data-role-name]').forEach(el=>el.textContent = r ? Course.roles[r] : 'All roles');
  };

  /* Flip cards: .flip > .inner > .face.front + .face.back */
  Course.bindFlips = function(){
    document.querySelectorAll('.flip').forEach(f=>{
      if(f.dataset.bound) return; f.dataset.bound = 1;
      f.setAttribute('tabindex','0'); f.setAttribute('role','button');
      const t = ()=>f.classList.toggle('on');
      f.addEventListener('click', t);
      f.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); t(); }});
    });
  };

  /* Quiz component.
     questions: [{q, opts:[...], a:index, why:"explanation", tag:"l2"}]
     opts.mode: "instant" (feedback on click) */
  Course.quiz = function(el, questions, opts){
    opts = opts || {};
    let answered = 0, correct = 0; const byTag = {};
    el.innerHTML = '';
    questions.forEach((item, qi)=>{
      const box = document.createElement('div'); box.className = 'q card';
      const h = document.createElement('div'); h.innerHTML = '<strong>' + (qi+1) + '.</strong> ';
      const qt = document.createElement('span'); qt.textContent = item.q; h.appendChild(qt); box.appendChild(h);
      const o = document.createElement('div'); o.className = 'opts';
      item.opts.forEach((txt, oi)=>{
        const lab = document.createElement('label'); lab.className = 'opt';
        const r = document.createElement('input'); r.type = 'radio'; r.name = (opts.name||'q') + qi;
        const sp = document.createElement('span'); sp.textContent = txt;
        lab.appendChild(r); lab.appendChild(sp); o.appendChild(lab);
        r.addEventListener('change', ()=>{
          if(box.classList.contains('answered')) return;
          box.classList.add('answered'); answered++;
          const ok = oi === item.a; if(ok) correct++;
          if(item.tag){ byTag[item.tag] = byTag[item.tag] || {c:0,n:0}; byTag[item.tag].n++; if(ok) byTag[item.tag].c++; }
          o.querySelectorAll('input').forEach(i=>i.disabled = true);
          if(!opts.hideFeedback){
            lab.classList.add(ok ? 'correct' : 'wrong');
            o.children[item.a].classList.add('correct');
          }
          fb.innerHTML = (opts.hideFeedback ? '<span class="muted">Answer recorded.</span>' : (ok ? '<strong>Correct.</strong> ' : '<strong>Not quite.</strong> ')) ;
          if(!opts.hideFeedback && item.why){ const w = document.createElement('span'); w.textContent = item.why; fb.appendChild(w); }
          if(answered === questions.length && opts.onDone) opts.onDone({correct, total:questions.length, byTag});
        });
      });
      box.appendChild(o);
      const fb = document.createElement('div'); fb.className = 'fb'; box.appendChild(fb);
      el.appendChild(box);
    });
  };

  /* Click-to-sort activity (keyboard and touch friendly alternative to drag and drop).
     items: [{t:"text", bin:"binId", why:""}], bins: [{id, label, color}] */
  Course.sorter = function(el, items, bins, onDone){
    el.innerHTML = '';
    const pool = document.createElement('div'); pool.className = 'chips panel';
    const info = document.createElement('p'); info.className = 'muted'; info.style.width = '100%';
    info.textContent = 'Click a scenario, then click the box it belongs in.';
    const binWrap = document.createElement('div'); binWrap.className = 'grid g4';
    const fb = document.createElement('div'); fb.className = 'callout'; fb.style.display = 'none';
    let sel = null, placed = 0, right = 0;
    items.forEach(it=>{
      const c = document.createElement('span'); c.className = 'chip'; c.textContent = it.t; c.tabIndex = 0;
      c.addEventListener('click', ()=>{ if(c.dataset.placed) return; pool.querySelectorAll('.chip').forEach(x=>x.classList.remove('sel')); c.classList.add('sel'); sel = {c, it}; });
      c.addEventListener('keydown', e=>{ if(e.key==='Enter') c.click(); });
      pool.appendChild(c);
    });
    bins.forEach(b=>{
      const d = document.createElement('div'); d.className = 'bin'; d.tabIndex = 0;
      d.style.borderColor = b.color || '';
      const h = document.createElement('h4'); h.textContent = b.label; h.style.color = b.color || ''; d.appendChild(h);
      d.addEventListener('click', ()=>{
        if(!sel) return;
        const ok = sel.it.bin === b.id; placed++; if(ok) right++;
        sel.c.classList.remove('sel'); sel.c.classList.add(ok ? 'ok' : 'no'); sel.c.dataset.placed = 1;
        d.appendChild(sel.c);
        fb.style.display = 'block'; fb.className = 'callout ' + (ok ? 'tip' : 'warn');
        fb.textContent = (ok ? 'Correct. ' : 'Not quite: this belongs in "' + bins.find(x=>x.id===sel.it.bin).label + '". ') + (sel.it.why || '');
        sel = null;
        if(placed === items.length){ const s = document.createElement('p'); s.innerHTML = '<strong>You placed ' + right + ' of ' + items.length + ' correctly.</strong>'; fb.appendChild(s); if(onDone) onDone(right, items.length); }
      });
      d.addEventListener('keydown', e=>{ if(e.key==='Enter') d.click(); });
      binWrap.appendChild(d);
    });
    pool.prepend(info);
    el.appendChild(pool); el.appendChild(binWrap); el.appendChild(fb);
  };

  /* Tabs: .tabs > .tab[data-tab], panels [data-panel] */
  Course.tabs = function(root){
    const tabs = root.querySelectorAll('.tab'), panels = root.querySelectorAll('[data-panel]');
    const show = id=>{ tabs.forEach(t=>t.classList.toggle('on', t.dataset.tab===id)); panels.forEach(p=>p.style.display = p.dataset.panel===id ? '' : 'none'); };
    tabs.forEach(t=>{ t.tabIndex = 0; t.addEventListener('click', ()=>show(t.dataset.tab)); t.addEventListener('keydown', e=>{ if(e.key==='Enter') show(t.dataset.tab); }); });
    if(tabs[0]) show(tabs[0].dataset.tab);
  };

  /* Lesson footer: path badge, completion button and next link */
  Course.lessonFooter = function(lessonId){
    const i = Course.cfg.lessons.findIndex(l=>l.id===lessonId);
    const badge = document.getElementById('path-badge');
    if(badge){
      const p = Course.s.path[lessonId];
      badge.className = 'pill ' + (p || '');
      badge.textContent = p === 'review' ? 'Your path: quick review (you already know much of this)' : p === 'core' ? 'Your path: core lesson (study in full)' : 'Take the diagnostic to personalise your path';
    }
    const btn = document.getElementById('complete');
    if(btn){
      const upd = ()=>{ if(Course.s.done[lessonId]){ btn.textContent = '✓ Lesson complete'; btn.classList.add('ghost'); } };
      upd(); btn.addEventListener('click', ()=>{ Course.markDone(lessonId); upd(); });
    }
    const nav = document.getElementById('lesson-nav');
    if(nav){
      const prev = i > 0 ? Course.cfg.lessons[i-1] : null, next = i < Course.cfg.lessons.length-1 ? Course.cfg.lessons[i+1] : null;
      const a1 = document.createElement('a'); a1.className = 'btn ghost';
      a1.href = prev ? prev.href : 'index.html'; a1.textContent = prev ? 'Previous lesson' : 'Course home'; if(prev) a1.title = prev.title;
      const a2 = document.createElement('a'); a2.className = 'btn';
      a2.href = next ? next.href : 'assessment.html'; a2.textContent = next ? 'Next lesson' : 'Final assessment'; if(next) a2.title = next.title;
      nav.appendChild(a1); nav.appendChild(a2);
    }
  };
  window.Course = Course;
})();
