
(function(){
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- year ---------- */
  document.getElementById('yr').textContent = new Date().getFullYear();

  /* ---------- mobile drawer ---------- */
  var burger = document.getElementById('burger');
  var drawer = document.getElementById('drawer');
  burger.addEventListener('click', function(){
    var open = drawer.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  /* ---------- nav dropdown: dismiss after use ----------
     The menu opens on hover/focus in CSS. Once a link is clicked the pointer
     is often still inside it, so it would otherwise stay open over the new
     page. Closing it is a class the CSS respects, cleared on mouseleave. */
  Array.prototype.forEach.call(document.querySelectorAll('.nav__item'), function(item){
    function close(){
      item.classList.add('is-dismissed');
      var a = item.querySelector('a');
      if(a && a.blur) a.blur();
    }
    item.addEventListener('click', function(e){
      if(e.target.closest('a')) close();
    });
    item.addEventListener('mouseleave', function(){ item.classList.remove('is-dismissed'); });
    item.addEventListener('keydown', function(e){ if(e.key === 'Escape') close(); });
  });
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(drawer.classList.contains('is-open')){
      drawer.classList.remove('is-open');
      burger.setAttribute('aria-expanded','false');
    }
  });
  /* clicking outside the drawer closes it */
  document.addEventListener('click', function(e){
    if(!drawer.classList.contains('is-open')) return;
    if(e.target.closest('#drawer') || e.target.closest('#burger')) return;
    drawer.classList.remove('is-open');
    burger.setAttribute('aria-expanded','false');
  });

  /* ---------- sticky nav border ---------- */
  var nav = document.getElementById('nav');
  window.addEventListener('scroll', function(){
    nav.classList.toggle('is-stuck', window.scrollY > 8);
  }, {passive:true});

  /* ---------- reveal on scroll ---------- */
  var io = null;
  function initReveal(){
    /* Single-file build wraps each page in .page.is-active; the server and
       static builds render one page per document with no wrapper. Scope to
       the active wrapper when present, otherwise the whole document. */
    var root = document.querySelector('.page.is-active') || document;
    var items = root.querySelectorAll('.reveal, .step');
    if(reduce || !('IntersectionObserver' in window)){
      Array.prototype.forEach.call(items, function(el){ el.classList.add('in'); });
      return;
    }
    if(io) io.disconnect();
    io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, {threshold:0.12, rootMargin:'0px 0px -8% 0px'});
    Array.prototype.forEach.call(items, function(el){
      el.classList.remove('in');
      io.observe(el);
    });
  }

  /* ============================================================
     SIGNATURE ANIMATION — mode-switchable trading instrument
     Spot: cover ladder, average entry falls, TP target follows.
     Futures: hedge grid, long + short legs with liquidation guard.
     ============================================================ */
  var MODES = {
    spot: {
      pair:'BTC/USDT', bot:'spot bot 150956', note:'Averaging down, closing green',
      keys:['Covers filled','Drawdown','Cycle profit'],
      rows:[
        {p:68400, tag:'BASE',    cls:''},
        {p:67580, tag:'COVER 1', cls:''},
        {p:66622, tag:'COVER 2', cls:''},
        {p:65527, tag:'COVER 3', cls:''},
        {p:64296, tag:'COVER 4', cls:''},
        {p:62862, tag:'COVER 5', cls:''},
        {p:61218, tag:'COVER 6', cls:''}
      ]
    },
    futures: {
      pair:'BTC/USDT.P', bot:'hedge bot 151204 · 3x', note:'Both legs working at once',
      keys:['Legs filled','Liq. distance','Net PnL'],
      rows:[
        {p:70100, tag:'SHORT CVR 2', cls:'rung--short'},
        {p:69240, tag:'SHORT CVR 1', cls:'rung--short'},
        {p:68400, tag:'SHORT ENTRY', cls:'rung--short'},
        {p:67560, tag:'LONG ENTRY',  cls:''},
        {p:66720, tag:'LONG CVR 1',  cls:''},
        {p:65880, tag:'LONG CVR 2',  cls:''},
        {p:63200, tag:'LIQ (EST)',   cls:'rung--liq'}
      ]
    }
  };

  var body   = document.getElementById('lbody');
  var marker = document.getElementById('marker');
  var mchip  = document.getElementById('mchip');
  var avg    = document.getElementById('avgline');
  var avgchip= document.getElementById('avgchip');
  var tpl    = document.getElementById('tpline');
  var tpchip = document.getElementById('tpchip');
  var state  = document.getElementById('lstate');
  var lpair  = document.getElementById('lpair');
  var lbot   = document.getElementById('lbot');
  var segNote= document.getElementById('segNote');
  var sC = document.getElementById('sCovers'),
      sD = document.getElementById('sDraw'),
      sP = document.getElementById('sProfit');
  var k1 = document.getElementById('k1'), k2 = document.getElementById('k2'), k3 = document.getElementById('k3');

  var ROW = 38, PAD = 16;
  var mode = 'spot', rows = [], cfg = MODES.spot;
  var timers = [];

  function fmt(n){ return Math.round(n).toLocaleString('en-US'); }
  function at(ms, fn){ timers.push(setTimeout(fn, ms)); }
  function clearAll(){ timers.forEach(clearTimeout); timers = []; }

  /* piecewise-linear price -> y, so floating lines sit truthfully between rungs */
  function yForPrice(p){
    var r = cfg.rows, n = r.length;
    if(p >= r[0].p) return PAD + ROW/2;
    if(p <= r[n-1].p) return PAD + (n-1)*ROW + ROW/2;
    for(var i=0;i<n-1;i++){
      if(p <= r[i].p && p >= r[i+1].p){
        var f = (r[i].p - p) / (r[i].p - r[i+1].p);
        return PAD + (i + f)*ROW + ROW/2;
      }
    }
    return PAD + ROW/2;
  }

  function build(m){
    cfg = MODES[m]; mode = m;
    Array.prototype.forEach.call(body.querySelectorAll('.rung'), function(n){ n.remove(); });
    rows = [];
    cfg.rows.forEach(function(l){
      var el = document.createElement('div');
      el.className = 'rung ' + l.cls;
      el.innerHTML =
        '<div class="rung__price">' + fmt(l.p) + '</div>' +
        '<div class="rung__track"></div>' +
        '<div class="rung__tag">' + l.tag + '</div>' +
        '<div class="rung__dot"></div>';
      body.appendChild(el);
      rows.push(el);
    });
    lpair.textContent = cfg.pair;
    lbot.textContent  = cfg.bot;
    segNote.textContent = cfg.note;
    k1.textContent = cfg.keys[0]; k2.textContent = cfg.keys[1]; k3.textContent = cfg.keys[2];
  }

  function setMarker(p){ marker.style.top = yForPrice(p) + 'px'; mchip.textContent = fmt(p); }
  function setLine(el, chip, p, label){
    el.classList.add('is-on');
    el.style.top = yForPrice(p) + 'px';
    chip.textContent = label + ' ' + fmt(p);
  }
  function setState(txt, tone){ state.textContent = txt; state.setAttribute('data-tone', tone || 'idle'); }

  function reset(){
    rows.forEach(function(r){ r.classList.remove('is-filled'); });
    avg.classList.remove('is-on'); tpl.classList.remove('is-on');
    setMarker(cfg.rows[0].p);
    setState('Waiting','idle');
    if(mode === 'spot'){ sC.textContent='0 / 6'; sD.textContent='0.00%'; sP.textContent='$0.00'; }
    else { sC.textContent='0 / 6'; sD.textContent='—'; sP.textContent='$0.00'; }
  }

  /* ---- SPOT sequence ---- */
  var SPOT_AVG = [68400, 67990, 67534, 67031, 66485];
  var SPOT_DRAW= [0, -1.20, -2.60, -4.20, -6.00];

  function runSpot(){
    reset();
    at(600, function(){
      rows[0].classList.add('is-filled');
      setState('Open','idle');
      setLine(avg, avgchip, SPOT_AVG[0], 'AVG');
      setLine(tpl, tpchip, SPOT_AVG[0]*1.014, 'TP');
    });
    var t = 1500;
    for(var i=1;i<=4;i++){
      (function(i){
        at(t, function(){ setMarker(cfg.rows[i].p); setState('Covering','risk'); });
        at(t+750, function(){
          rows[i].classList.add('is-filled');
          setLine(avg, avgchip, SPOT_AVG[i], 'AVG');
          setLine(tpl, tpchip, SPOT_AVG[i]*1.014, 'TP');
          sC.textContent = i + ' / 6';
          sD.textContent = SPOT_DRAW[i].toFixed(2) + '%';
        });
      })(i);
      t += 1400;
    }
    at(t+400,  function(){ setState('Recovering','idle'); setMarker(65600); });
    at(t+1500, function(){ setMarker(66300); });
    at(t+2600, function(){
      setMarker(SPOT_AVG[4]*1.014);
      setState('Closed +','win');
      sD.textContent = '0.00%';
      sP.textContent = '$42.18';
    });
    at(t+5400, function(){ if(mode==='spot') runSpot(); });
  }

  /* ---- FUTURES sequence ---- */
  function runFut(){
    reset();
    at(600, function(){
      rows[2].classList.add('is-filled');   // short entry
      rows[3].classList.add('is-filled');   // long entry
      setState('Hedged','idle');
      sC.textContent = '2 / 6';
      sD.textContent = '7.6%';
      setLine(avg, avgchip, 67980, 'NET');
    });
    at(2000, function(){ setMarker(66720); setState('Long covering','risk'); });
    at(2750, function(){
      rows[4].classList.add('is-filled');
      sC.textContent='3 / 6'; sD.textContent='5.3%'; sP.textContent='-$18.40';
      setLine(avg, avgchip, 67450, 'NET');
    });
    at(4100, function(){ setMarker(65880); });
    at(4850, function(){
      rows[5].classList.add('is-filled');
      sC.textContent='4 / 6'; sD.textContent='4.1%'; sP.textContent='-$31.05';
      setLine(avg, avgchip, 67010, 'NET');
      setState('Short in profit','risk');
    });
    at(6300, function(){
      setState('Short leg closed','win');
      sP.textContent='+$26.70'; sD.textContent='6.8%';
      setMarker(66400);
    });
    at(7900, function(){
      setMarker(67900);
      rows[0].classList.add('is-filled'); rows[1].classList.add('is-filled');
      setState('Long leg closed','win');
      sC.textContent='6 / 6'; sD.textContent='9.4%'; sP.textContent='+$58.90';
    });
    at(10600, function(){ if(mode==='futures') runFut(); });
  }

  function run(){ clearAll(); (mode === 'spot' ? runSpot : runFut)(); }

  /* ---- static state for reduced motion ---- */
  function staticState(){
    reset();
    if(mode === 'spot'){
      rows[0].classList.add('is-filled'); rows[1].classList.add('is-filled'); rows[2].classList.add('is-filled');
      setLine(avg, avgchip, SPOT_AVG[2], 'AVG');
      setLine(tpl, tpchip, SPOT_AVG[2]*1.014, 'TP');
      setMarker(cfg.rows[2].p);
      setState('Covering','risk');
      sC.textContent='2 / 6'; sD.textContent='-2.60%';
    } else {
      rows[2].classList.add('is-filled'); rows[3].classList.add('is-filled'); rows[4].classList.add('is-filled');
      setLine(avg, avgchip, 67450, 'NET');
      setMarker(66720);
      setState('Hedged','risk');
      sC.textContent='3 / 6'; sD.textContent='5.3%'; sP.textContent='-$18.40';
    }
  }

  /* ---- mode switch ---- */
  /* scope to this instrument's own buttons — other pages also use .seg */
  var segBtns = Array.prototype.slice.call(document.querySelectorAll('#segSpot, #segFut'));
  segBtns.forEach(function(b){
    b.addEventListener('click', function(){
      var m = b.getAttribute('data-mode');
      if(m === mode) return;
      segBtns.forEach(function(x){ x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      clearAll();
      build(m);
      if(reduce) staticState(); else run();
    });
  });

  /* The ladder only exists on the homepage. On any other page this whole
     block must stay dormant, or the null lookups above would throw and
     kill everything after it — including initReveal. */
  if(body){
    build('spot');
    if(reduce){
      staticState();
    } else {
      reset();
      if('IntersectionObserver' in window){
        var lio = new IntersectionObserver(function(e){
          if(e[0].isIntersecting) run(); else clearAll();
        }, {threshold:0.25});
        lio.observe(document.getElementById('ladder'));
      } else { run(); }
    }
  }

  /* ---------- help centre search + category jump ---------- */
  (function(){
    var input = document.getElementById('hcSearch');
    if(!input) return;
    var groups  = Array.prototype.slice.call(document.querySelectorAll('.hc-group'));
    var qs      = Array.prototype.slice.call(document.querySelectorAll('.hc-q'));
    var empty   = document.getElementById('hcEmpty');
    var countEl = document.getElementById('hcCount');
    var cats    = document.getElementById('hcCats');
    var total   = qs.length;

    // cache searchable text once
    qs.forEach(function(q){ q.__t = (q.textContent || '').toLowerCase(); });

    function setBase(){ countEl.textContent = total + ' articles across ' + groups.length + ' categories'; }
    setBase();

    function apply(term){
      term = term.trim().toLowerCase();
      if(!term){
        qs.forEach(function(q){ q.classList.remove('is-hidden'); q.open = false; });
        groups.forEach(function(g){ g.classList.remove('is-hidden'); });
        empty.classList.remove('is-on');
        if(cats) cats.style.display = '';
        setBase();
        return;
      }
      var hits = 0;
      qs.forEach(function(q){
        var m = q.__t.indexOf(term) !== -1;
        q.classList.toggle('is-hidden', !m);
        q.open = m;
        if(m) hits++;
      });
      groups.forEach(function(g){
        var any = g.querySelectorAll('.hc-q:not(.is-hidden)').length > 0;
        g.classList.toggle('is-hidden', !any);
      });
      empty.classList.toggle('is-on', hits === 0);
      if(cats) cats.style.display = 'none';
      countEl.textContent = hits === 0
        ? 'No matches for "' + term + '"'
        : hits + (hits === 1 ? ' article matches' : ' articles match') + ' "' + term + '"';
    }

    var t = null;
    input.addEventListener('input', function(){
      clearTimeout(t);
      t = setTimeout(function(){ apply(input.value); }, 120);
    });
    input.addEventListener('keydown', function(e){
      if(e.key === 'Escape'){ input.value = ''; apply(''); }
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function(btn){
      btn.addEventListener('click', function(){
        var el = document.getElementById(btn.getAttribute('data-go'));
        if(!el) return;
        input.value = ''; apply('');
        el.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block:'start'});
        var first = el.querySelector('.hc-q');
        if(first) first.open = true;
      });
    });
  })();

  /* ---------- legal docs: scrollspy contents + print ---------- */
  (function(){
    var jumps = Array.prototype.slice.call(document.querySelectorAll('.lg-jump'));
    if(!jumps.length) return;

    Array.prototype.forEach.call(document.querySelectorAll('[data-print]'), function(b){
      b.addEventListener('click', function(){ window.print(); });
    });

    // smooth in-page jump without disturbing the hash router
    jumps.forEach(function(a){
      a.addEventListener('click', function(e){
        var el = document.getElementById(a.getAttribute('href').slice(1));
        if(!el) return;
        e.preventDefault();
        el.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block:'start'});
      });
    });

    if(!('IntersectionObserver' in window)) return;
    var secs = Array.prototype.slice.call(document.querySelectorAll('.lg-sec'));
    var map  = {};
    jumps.forEach(function(a){ map[a.getAttribute('href').slice(1)] = a; });

    var spy = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        var link = map[e.target.id];
        if(!link) return;
        if(e.isIntersecting){
          // only one active per document
          var doc = link.closest('.lg-toc');
          if(doc) Array.prototype.forEach.call(doc.querySelectorAll('.lg-jump'), function(x){ x.classList.remove('is-active'); });
          link.classList.add('is-active');
        }
      });
    }, {rootMargin:'-90px 0px -70% 0px', threshold:0});

    secs.forEach(function(s){ spy.observe(s); });
  })();

  /* ---------- shared: hover tooltips on order dots ---------- */
  function attachTips(svgId, tipId, chartId, pauseFns){
    var svg=document.getElementById(svgId), tip=document.getElementById(tipId), chart=document.getElementById(chartId);
    if(!svg||!tip||!chart) return null;
    var hovering=false, flashTimer=null;

    function show(c){
      var d=c.dataset;
      var rows='';
      if(d.entry)  rows+='<div class="st-tip__r"><span>Entry</span><b>'+d.entry+'</b></div>';
      if(d.now)    rows+='<div class="st-tip__r"><span>'+(d.nowLabel||'Now')+'</span><b>'+d.now+'</b></div>';
      if(d.move)   rows+='<div class="st-tip__r"><span>Move</span><b data-tone="'+(d.tone||'teal')+'">'+d.move+'</b></div>';
      tip.innerHTML='<div class="st-tip__hd" data-s="'+(d.side||'long')+'">'+(d.title||'Order')+'</div>'+rows+
                    (d.note?'<div class="st-tip__note">'+d.note+'</div>':'');

      /* Position from the circle's own viewBox coordinates rather than its
         client rect. The chart redraws every frame, so a detached or
         not-yet-laid-out node would otherwise report a zero rect and throw
         the tooltip into the corner. */
      var body = svg.parentNode;
      var vb = svg.viewBox && svg.viewBox.baseVal;
      var sr = svg.getBoundingClientRect(), br = body.getBoundingClientRect();
      if(!vb || !vb.width || !sr.width) return;
      var sx = sr.width / vb.width, sy = sr.height / vb.height;
      var cx = parseFloat(c.getAttribute('cx')) || 0;
      var cy = parseFloat(c.getAttribute('cy')) || 0;
      var left = (sr.left - br.left) + cx * sx;
      var top  = (sr.top  - br.top ) + cy * sy;

      tip.classList.remove('st-tip--below');
      tip.style.left = left + 'px';
      tip.style.top  = top + 'px';
      tip.classList.add('is-on');

      /* flip below when there is no room above, and keep it inside the card */
      var th = tip.offsetHeight, tw = tip.offsetWidth;
      if(top - th - 14 < 0) tip.classList.add('st-tip--below');
      var min = tw/2 + 6, max = br.width - tw/2 - 6;
      if(max > min) tip.style.left = Math.max(min, Math.min(left, max)) + 'px';
    }
    function hide(){ tip.classList.remove('is-on'); }

    /* auto-reveal at the moment an order fills, then fade — unless the
       pointer is already on the chart, where hover takes precedence */
    function flash(c, ms){
      if(hovering || !c) return;
      clearTimeout(flashTimer);
      c.classList.add('is-new');
      show(c);
      flashTimer=setTimeout(function(){ if(!hovering) hide(); }, ms||1900);
    }

    svg.addEventListener('mouseover', function(e){
      if(e.target.tagName==='circle' && e.target.dataset.tip){ clearTimeout(flashTimer); show(e.target); }
    });
    svg.addEventListener('mouseout', function(e){
      if(e.target.tagName==='circle') hide();
    });
    chart.addEventListener('mouseenter', function(){
      hovering=true; clearTimeout(flashTimer);
      if(pauseFns&&pauseFns.pause) pauseFns.pause();
    });
    chart.addEventListener('mouseleave', function(){
      hovering=false; hide();
      if(pauseFns&&pauseFns.resume) pauseFns.resume();
    });
    return {hide:hide, flash:flash};
  }

  function tipAttrs(c, o){
    c.setAttribute('data-tip','1');
    for(var k in o) if(o[k]!==undefined && o[k]!==null) c.dataset[k]=o[k];
  }

  /* ============================================================
     STRATEGY PAGE ANIMATIONS
     ============================================================ */

  /* ---------- shared candle helpers ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs){
    var n = document.createElementNS(SVGNS, tag);
    for(var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* Deterministic pseudo-random walk so the chart is stable between runs */
  function walk(seed, n, start, vol){
    var out = [], p = start, s = seed;
    for(var i=0;i<n;i++){
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      var r = (s / 0x7fffffff) - 0.5;
      p = p * (1 + r * vol);
      out.push(p);
    }
    return out;
  }

  /* ---------- FUTURES HEDGE: reuse the cover-ladder instrument ---------- */
  (function(){
    var body = document.getElementById('fhBody');
    if(!body) return;

    var ROWS = [
      {p:70100, tag:'SHORT CVR 2', cls:'rung--short'},
      {p:69240, tag:'SHORT CVR 1', cls:'rung--short'},
      {p:68400, tag:'SHORT ENTRY', cls:'rung--short'},
      {p:67560, tag:'LONG ENTRY',  cls:''},
      {p:66720, tag:'LONG CVR 1',  cls:''},
      {p:65880, tag:'LONG CVR 2',  cls:''},
      {p:63200, tag:'LIQ (EST)',   cls:'rung--liq'}
    ];
    var ROW = 38, PAD = 16, rows = [], timers = [];
    var marker=document.getElementById('fhMarker'), mchip=document.getElementById('fhMChip'),
        avg=document.getElementById('fhAvg'), avgchip=document.getElementById('fhAvgChip'),
        state=document.getElementById('fhState'),
        legs=document.getElementById('fhLegs'), liq=document.getElementById('fhLiq'), pnl=document.getElementById('fhPnl');

    function fmt(n){ return Math.round(n).toLocaleString('en-US'); }
    function at(ms,fn){ timers.push(setTimeout(fn,ms)); }
    function clearAll(){ timers.forEach(clearTimeout); timers=[]; }

    ROWS.forEach(function(l){
      var e = document.createElement('div');
      e.className = 'rung ' + l.cls;
      e.innerHTML = '<div class="rung__price">'+fmt(l.p)+'</div><div class="rung__track"></div>'+
                    '<div class="rung__tag">'+l.tag+'</div><div class="rung__dot"></div>';
      body.appendChild(e); rows.push(e);
    });

    function yForPrice(p){
      var r=ROWS, n=r.length;
      if(p>=r[0].p) return PAD+ROW/2;
      if(p<=r[n-1].p) return PAD+(n-1)*ROW+ROW/2;
      for(var i=0;i<n-1;i++){
        if(p<=r[i].p && p>=r[i+1].p){
          var f=(r[i].p-p)/(r[i].p-r[i+1].p);
          return PAD+(i+f)*ROW+ROW/2;
        }
      }
      return PAD+ROW/2;
    }
    function setMarker(p){ marker.style.top=yForPrice(p)+'px'; mchip.textContent=fmt(p); }
    function setAvg(p){ avg.classList.add('is-on'); avg.style.top=yForPrice(p)+'px'; avgchip.textContent='NET '+fmt(p); }
    function setState(t,tone){ state.textContent=t; state.setAttribute('data-tone',tone||'idle'); }
    function reset(){
      rows.forEach(function(r){ r.classList.remove('is-filled'); });
      avg.classList.remove('is-on');
      setMarker(ROWS[0].p); setState('Waiting','idle');
      legs.textContent='0 / 6'; liq.textContent='—'; pnl.textContent='$0.00';
    }

    function run(){
      clearAll(); reset();
      at(600, function(){
        rows[2].classList.add('is-filled'); rows[3].classList.add('is-filled');
        setState('Hedged','idle'); legs.textContent='2 / 6'; liq.textContent='7.6%'; setAvg(67980);
      });
      at(2000, function(){ setMarker(66720); setState('Long covering','risk'); });
      at(2750, function(){
        rows[4].classList.add('is-filled');
        legs.textContent='3 / 6'; liq.textContent='5.3%'; pnl.textContent='-$18.40'; setAvg(67450);
      });
      at(4100, function(){ setMarker(65880); });
      at(4850, function(){
        rows[5].classList.add('is-filled');
        legs.textContent='4 / 6'; liq.textContent='4.1%'; pnl.textContent='-$31.05';
        setAvg(67010); setState('Short in profit','risk');
      });
      at(6300, function(){ setState('Short leg closed','win'); pnl.textContent='+$26.70'; liq.textContent='6.8%'; setMarker(66400); });
      at(7900, function(){
        setMarker(67900); rows[0].classList.add('is-filled'); rows[1].classList.add('is-filled');
        setState('Long leg closed','win'); legs.textContent='6 / 6'; liq.textContent='9.4%'; pnl.textContent='+$58.90';
      });
      at(10600, run);
    }

    if(reduce){
      reset();
      rows[2].classList.add('is-filled'); rows[3].classList.add('is-filled'); rows[4].classList.add('is-filled');
      setAvg(67450); setMarker(66720); setState('Hedged','risk');
      legs.textContent='3 / 6'; liq.textContent='5.3%'; pnl.textContent='-$18.40';
    } else if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting) run(); else clearAll(); },{threshold:.25});
      io.observe(document.getElementById('fhLadder'));
    } else { run(); }
  })();

  /* ---------- SUPERTREND HEDGE: candles + flipping trend line ---------- */
  (function(){
    var svg = document.getElementById('shSvg');
    if(!svg) return;

    var W=560, H=260, N=42, PADX=10, PADY=16;
    var prices = walk(97, N, 100, 0.055);
    // force a couple of clean trend reversals so the flip is legible
    for(var i=14;i<24;i++) prices[i] = prices[13] * (1 - (i-13)*0.018);
    for(var j=24;j<N;j++)  prices[j] = prices[23] * (1 + (j-23)*0.014);

    var hi=Math.max.apply(null,prices), lo=Math.min.apply(null,prices);
    var pad=(hi-lo)*0.22; hi+=pad; lo-=pad;
    var cw=(W-PADX*2)/N;
    function y(p){ return PADY + (H-PADY*2) * (1-(p-lo)/(hi-lo)); }
    function x(i){ return PADX + i*cw + cw/2; }

    /* SuperTrend: simple band that ratchets and flips, enough to read visually */
    var dir=[], band=[], d=1, b=prices[0]*0.94;
    for(var k=0;k<N;k++){
      var p=prices[k], atr=p*0.030;
      if(d===1){
        b=Math.max(b, p-atr);
        if(p<b){ d=-1; b=p+atr; }
      } else {
        b=Math.min(b, p+atr);
        if(p>b){ d=1; b=p-atr; }
      }
      dir.push(d); band.push(b);
    }

    var trendEl=document.getElementById('shTrend'), sideEl=document.getElementById('shSide'),
        frozenEl=document.getElementById('shFrozen'), ordersEl=document.getElementById('shOrders');
    var timers=[];
    function at(ms,fn){ timers.push(setTimeout(fn,ms)); }
    function clearAll(){ timers.forEach(clearTimeout); timers=[]; }

    var tips=null, justPlaced=null;
    function draw(upto){
      while(svg.firstChild) svg.removeChild(svg.firstChild);
      var orders=0; justPlaced=null;
      // candles
      for(var i=0;i<upto;i++){
        var p=prices[i], prev = i? prices[i-1] : p;
        var up = p>=prev;
        var o=prev, c=p;
        var top=Math.min(o,c), bot=Math.max(o,c);
        var wickHi=Math.max(o,c)*1.012, wickLo=Math.min(o,c)*0.988;
        svg.appendChild(el('line',{x1:x(i),x2:x(i),y1:y(wickHi),y2:y(wickLo),
          stroke: up?'rgba(15,191,143,.55)':'rgba(255,92,108,.5)','stroke-width':1}));
        svg.appendChild(el('rect',{x:x(i)-cw*0.3, y:y(bot), width:Math.max(cw*0.6,1.6),
          height:Math.max(Math.abs(y(top)-y(bot)),1.5), rx:1,
          fill: up?'rgba(15,191,143,.75)':'rgba(255,92,108,.7)'}));
      }
      // supertrend line, split on direction change
      var seg=[], segDir=dir[0];
      for(var m=0;m<upto;m++){
        if(dir[m]!==segDir && seg.length){
          svg.appendChild(el('polyline',{points:seg.join(' '),fill:'none',
            stroke: segDir===1?'#0FBF8F':'#FF5C6C','stroke-width':2,'stroke-linejoin':'round'}));
          seg=[]; segDir=dir[m];
        }
        seg.push(x(m)+','+y(band[m]));
      }
      if(seg.length) svg.appendChild(el('polyline',{points:seg.join(' '),fill:'none',
        stroke: segDir===1?'#0FBF8F':'#FF5C6C','stroke-width':2,'stroke-linejoin':'round'}));

      // order markers on the favoured side, at flips and at gaps
      var lastP = prices[Math.max(upto-1,0)];
      for(var q=1;q<upto;q++){
        var flip = dir[q]!==dir[q-1];
        var gap  = q%6===0;
        if(flip || gap){
          orders++;
          var isLong = dir[q]===1;
          var cEl = el('circle',{cx:x(q), cy:y(prices[q]), r:flip?4.6:3.4,
            fill: isLong?'#0FBF8F':'#FF5C6C', 'fill-opacity':flip?1:.55,
            stroke:'#141034','stroke-width':1.4});
          var mv = isLong ? (lastP-prices[q])/prices[q]*100 : (prices[q]-lastP)/prices[q]*100;
          tipAttrs(cEl,{
            side: isLong?'long':'short',
            title: (isLong?'Long':'Short')+' &middot; '+(flip?'trend flip':'gap fill'),
            entry: prices[q].toFixed(2),
            nowLabel:'Now', now: lastP.toFixed(2),
            move:(mv>=0?'+':'')+mv.toFixed(2)+'%',
            tone: mv>=0?'teal':'rose',
            note: flip ? 'Opened as the trend turned — the side the signal now favours.'
                       : 'Added a full gap away from the newest open order on this side.'
          });
          svg.appendChild(cEl);
          if(q===upto-1) justPlaced=cEl;
        }
      }
      if(upto>0){
        var last=dir[upto-1]===1;
        trendEl.textContent = last?'Trend up':'Trend down';
        trendEl.setAttribute('data-t', last?'up':'down');
        sideEl.textContent = last?'Longs':'Shorts';
        sideEl.setAttribute('data-tone', last?'teal':'rose');
        frozenEl.textContent = last?'Shorts':'Longs';
        ordersEl.textContent = orders;
      }
      if(justPlaced && tips) tips.flash(justPlaced);
    }

    var paused=false, frame=0;
    function step(){
      if(paused){ timers.push(setTimeout(step,150)); return; }
      draw(frame); frame++;
      /* linger on the frames where an order filled, so each one can be read */
      var wait = justPlaced ? 2600 : 170;
      if(frame<=N) timers.push(setTimeout(step,wait));
      else timers.push(setTimeout(function(){ frame=0; step(); },3000));
    }
    function run(){ clearAll(); frame=0; step(); }

    tips = attachTips('shSvg','shSvgTip','shChart',{
      pause:function(){ paused=true; }, resume:function(){ paused=false; }
    });

    if(reduce){ draw(N); }
    else if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting) run(); else clearAll(); },{threshold:.25});
      io.observe(document.getElementById('shChart'));
    } else { run(); }
  })();

  /* ---------- SINGLE SIDE SUPERTREND: gate arms, averages in, then pays out ---------- */
  (function(){
    var svg = document.getElementById('ssSvg');
    if(!svg) return;

    var W=560, H=200, N=52, PADX=10, PADY=14;

    /* A qualifying move up arms the gate, the bot shorts and adds on further
       rises, then closes each order into the correction. */
    var prices=[];
    for(var i=0;i<N;i++){
      if(i<6)        prices.push(100 + i*0.4);
      else if(i<18)  prices.push(102.4 + (i-6)*1.75);   // +20% move — arms the gate
      else if(i<24)  prices.push(123.4 + (i-18)*1.05);  // keeps rising → cover 1
      else if(i<30)  prices.push(129.7 + (i-24)*1.15);  // rises again  → cover 2
      else           prices.push(136.6 - (i-29)*1.55);  // the correction
    }

    var GATE=18;
    var ENTRIES=[
      {i:18, label:'Initial short', note:'Gate armed: price moved 20% within the window.'},
      {i:23, label:'Cover 1',       note:'Price rose a further 5% — averaging the entry up.'},
      {i:29, label:'Cover 2',       note:'Price rose another 10% — the last cover before the turn.'}
    ];
    /* each short closes as price falls through its own target */
    var CLOSES=[
      {i:33, of:2, label:'Cover 2 closed', note:'The newest order reaches its target first.'},
      {i:38, of:1, label:'Cover 1 closed', note:'Price keeps correcting — the next order pays out.'},
      {i:43, of:0, label:'Initial short closed', note:'The last order closes and the session ends in net profit.'}
    ];
    var SESSION_END=CLOSES[CLOSES.length-1].i;

    var hi=Math.max.apply(null,prices), lo=Math.min.apply(null,prices);
    var pad=(hi-lo)*0.18; hi+=pad; lo-=pad;
    var cw=(W-PADX*2)/N;
    function y(p){ return PADY+(H-PADY*2)*(1-(p-lo)/(hi-lo)); }
    function x(i){ return PADX+i*cw+cw/2; }
    function px(v){ return v.toFixed(2); }
    var QTY=2.6;

    var gateEl=document.getElementById('ssGate'), fill=document.getElementById('ssGateFill'),
        gval=document.getElementById('ssGateVal'), status=document.getElementById('ssStatus'),
        covers=document.getElementById('ssCovers'), pnl=document.getElementById('ssPnl'),
        trend=document.getElementById('ssTrend');
    var timers=[], paused=false, frame=0, tips=null, justPlaced=null, isEvent=false;
    function clearAll(){ timers.forEach(clearTimeout); timers=[]; }

    function openAt(upto){
      var closed={};
      CLOSES.forEach(function(c){ if(upto>c.i) closed[c.of]=true; });
      return ENTRIES.map(function(e,idx){ return {e:e, idx:idx, open: upto>e.i && !closed[idx]}; });
    }
    function avgOf(upto){
      var o=openAt(upto).filter(function(r){ return r.open; });
      if(!o.length) return null;
      var sum=0; o.forEach(function(r){ sum+=prices[r.e.i]; });
      return {avg:sum/o.length, n:o.length};
    }
    function bankedBy(upto){
      var t=0;
      CLOSES.forEach(function(c){
        if(upto>c.i) t += (prices[ENTRIES[c.of].i]-prices[c.i])*QTY;
      });
      return t;
    }

    function draw(upto){
      while(svg.firstChild) svg.removeChild(svg.firstChild);
      justPlaced=null; isEvent=false;

      for(var i=1;i<upto;i++){
        var up=prices[i]>=prices[i-1], o=prices[i-1], c=prices[i];
        var top=Math.min(o,c), bot=Math.max(o,c);
        svg.appendChild(el('line',{x1:x(i),x2:x(i),y1:y(Math.max(o,c)*1.008),y2:y(Math.min(o,c)*0.992),
          stroke: up?'rgba(15,191,143,.5)':'rgba(255,92,108,.45)','stroke-width':1}));
        svg.appendChild(el('rect',{x:x(i)-cw*0.3,y:y(bot),width:Math.max(cw*0.6,1.6),
          height:Math.max(Math.abs(y(top)-y(bot)),1.5),rx:1,
          fill: up?'rgba(15,191,143,.7)':'rgba(255,92,108,.65)'}));
      }

      if(upto>GATE){
        svg.appendChild(el('line',{x1:x(GATE),x2:x(GATE),y1:PADY,y2:H-PADY,
          stroke:'rgba(255,92,108,.55)','stroke-width':1.5,'stroke-dasharray':'4 4'}));
      }

      var a=avgOf(upto);
      if(a && a.n>1){
        svg.appendChild(el('line',{x1:x(ENTRIES[0].i),x2:x(Math.min(upto,N-1)),y1:y(a.avg),y2:y(a.avg),
          stroke:'rgba(255,92,108,.55)','stroke-width':1.4,'stroke-dasharray':'3 3'}));
      }

      var last=prices[Math.max(upto-1,0)];
      var rows=openAt(upto), openCount=0;

      /* entries */
      rows.forEach(function(r){
        if(upto<=r.e.i) return;
        if(r.open) openCount++;
        var ent=prices[r.e.i];
        var cEl=el('circle',{cx:x(r.e.i),cy:y(ent),r:4.8,
          fill: r.open?'#FF5C6C':'rgba(255,92,108,.35)',stroke:'#141034','stroke-width':1.5});
        var mv=(ent-last)/ent*100;
        tipAttrs(cEl,{
          side:'short', title:r.e.label, entry:px(ent),
          nowLabel: r.open?'Now':'Closed', now:px(last),
          move:(mv>=0?'+':'')+mv.toFixed(2)+'%', tone: mv>=0?'teal':'rose',
          note:r.e.note
        });
        svg.appendChild(cEl);
        if(upto===r.e.i+1){ justPlaced=cEl; isEvent=true; }
      });

      /* payouts */
      CLOSES.forEach(function(c){
        if(upto<=c.i) return;
        var ent=prices[ENTRIES[c.of].i], out=prices[c.i], gain=(ent-out)*QTY;
        /* link the entry to its payout */
        svg.appendChild(el('line',{x1:x(ENTRIES[c.of].i),y1:y(ent),x2:x(c.i),y2:y(out),
          stroke:'rgba(15,191,143,.4)','stroke-width':1.2,'stroke-dasharray':'2 3'}));
        var kEl=el('circle',{cx:x(c.i),cy:y(out),r:5.2,fill:'#0FBF8F',
          stroke:'#141034','stroke-width':1.6});
        tipAttrs(kEl,{
          side:'long', title:c.label, entry:px(ent),
          nowLabel:'Closed at', now:px(out),
          move:'+$'+gain.toFixed(2), tone:'teal', note:c.note
        });
        svg.appendChild(kEl);
        if(upto===c.i+1){ justPlaced=kEl; isEvent=true; }
      });

      /* gate progress */
      var pct = upto>1 ? ((prices[Math.min(upto,N)-1]/prices[0])-1)*100 : 0;
      var shown=Math.max(0,Math.min(pct,40));
      gval.textContent=shown.toFixed(1)+'%';
      fill.style.width=Math.min(shown/20*100,100)+'%';

      if(upto<=GATE){
        gateEl.classList.remove('is-armed');
        status.textContent='Flat'; covers.textContent='0'; pnl.textContent='$0.00';
        trend.textContent='Trend up'; trend.setAttribute('data-t','up');
      } else {
        gateEl.classList.add('is-armed');
        var done = upto>SESSION_END;
        status.textContent = done ? 'Session closed' : (upto>30 ? 'Booking profit' : 'Short open');
        covers.textContent = openCount;
        var down = upto>31;
        trend.textContent = down?'Trend down':'Trend up';
        trend.setAttribute('data-t', down?'down':'up');
        var a2=avgOf(upto);
        var floating = a2 ? (a2.avg-last)*a2.n*QTY : 0;
        var total = bankedBy(upto) + floating;
        pnl.textContent=(total>=0?'+$':'-$')+Math.abs(total).toFixed(2);
        pnl.setAttribute('data-tone', total>=0?'teal':'rose');
      }
      if(justPlaced && tips) tips.flash(justPlaced, 2500);
    }

    function step(){
      if(paused){ timers.push(setTimeout(step,150)); return; }
      draw(frame); frame++;
      var wait = isEvent ? 2700 : 165;
      if(frame<=N) timers.push(setTimeout(step,wait));
      else timers.push(setTimeout(function(){ frame=0; step(); },3200));
    }
    function run(){ clearAll(); frame=0; step(); }

    tips = attachTips('ssSvg','ssSvgTip','ssChart',{
      pause:function(){ paused=true; },
      resume:function(){ paused=false; }
    });

    if(reduce){ draw(N); }
    else if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting) run(); else clearAll(); },{threshold:.25});
      io.observe(document.getElementById('ssChart'));
    } else { run(); }
  })();

  /* ---------- PURE SUPERTREND: one order per flip, wins and losses ---------- */
  (function(){
    var svg = document.getElementById('psSvg');
    if(!svg) return;

    var W=560, H=250, N=58, PADX=10, PADY=16;

    /* A scripted cycle that shows both outcomes honestly:
       long into a real up-trend books profit; the short taken on the red flip
       goes nowhere and closes just above its entry, for a small loss;
       then another long into a real up-trend books profit again. */
    var SEG = [
      {to:4,  from:100.0, to_p:100.6},   // flat, red trend running out
      {to:20, from:100.6, to_p:118.0},   // green flip → long runs
      {to:24, from:118.0, to_p:116.4},   // rolls over
      {to:38, from:116.4, to_p:117.2},   // red trend, but price goes nowhere
      {to:52, from:117.2, to_p:133.0},   // green flip → long runs again
      {to:58, from:133.0, to_p:134.2}
    ];
    var prices=[], prev=0;
    SEG.forEach(function(sg){
      for(var i=prev;i<sg.to;i++){
        var f=(i-prev)/Math.max(sg.to-prev-1,1);
        var wob=Math.sin(i*1.7)*((sg.to_p-sg.from)===0?0.25:Math.abs(sg.to_p-sg.from)*0.035);
        prices.push(sg.from+(sg.to_p-sg.from)*f+wob);
      }
      prev=sg.to;
    });
    while(prices.length<N) prices.push(prices[prices.length-1]);

    /* the trend, defined by the story rather than derived */
    var FLIPS=[{i:5,dir:1},{i:22,dir:-1},{i:39,dir:1}];
    var dir=[];
    (function(){
      var d=-1, k=0;
      for(var i=0;i<N;i++){
        if(k<FLIPS.length && i>=FLIPS[k].i){ d=FLIPS[k].dir; k++; }
        dir.push(d);
      }
    })();

    /* trailing band, so the line reads like a SuperTrend */
    var band=[];
    (function(){
      var b=prices[0]*1.02;
      for(var i=0;i<N;i++){
        var off=prices[i]*0.021;
        if(dir[i]===1){ b = (i&&dir[i-1]===1) ? Math.max(b, prices[i]-off) : prices[i]-off; }
        else          { b = (i&&dir[i-1]===-1)? Math.min(b, prices[i]+off) : prices[i]+off; }
        band.push(b);
      }
    })();

    /* the trades: open on the flip, close on the next one */
    var TRADES=[
      {open:5,  close:21, side:'long',
       note:'Opened as the trend turned green, and held while it ran.'},
      {open:22, close:38, side:'short',
       note:'Taken on the red flip, but price never followed through — closed just above entry for a small loss.'},
      {open:39, close:55, side:'long',
       note:'Another green flip, another sustained move.'}
    ];
    var QTY=7;
    function pnlOf(t){
      var a=prices[t.open], b=prices[t.close];
      return (t.side==='long' ? b-a : a-b) * QTY;
    }

    var hi=Math.max.apply(null,prices), lo=Math.min.apply(null,prices);
    var pad=(hi-lo)*0.18; hi+=pad; lo-=pad;
    var cw=(W-PADX*2)/N;
    function y(p){ return PADY+(H-PADY*2)*(1-(p-lo)/(hi-lo)); }
    function x(i){ return PADX+i*cw+cw/2; }
    function px(v){ return v.toFixed(2); }

    var trendEl=document.getElementById('psTrend'), posEl=document.getElementById('psPos'),
        ordEl=document.getElementById('psOrders'), pnlEl=document.getElementById('psPnl');
    var timers=[], paused=false, frame=0, tips=null, justPlaced=null, isEvent=false;
    function clearAll(){ timers.forEach(clearTimeout); timers=[]; }

    function draw(upto){
      while(svg.firstChild) svg.removeChild(svg.firstChild);
      justPlaced=null; isEvent=false;

      for(var i=1;i<upto;i++){
        var up=prices[i]>=prices[i-1], o=prices[i-1], c=prices[i];
        var top=Math.min(o,c), bot=Math.max(o,c);
        svg.appendChild(el('line',{x1:x(i),x2:x(i),y1:y(Math.max(o,c)*1.005),y2:y(Math.min(o,c)*0.995),
          stroke: up?'rgba(15,191,143,.5)':'rgba(255,92,108,.45)','stroke-width':1}));
        svg.appendChild(el('rect',{x:x(i)-cw*0.3,y:y(bot),width:Math.max(cw*0.6,1.6),
          height:Math.max(Math.abs(y(top)-y(bot)),1.5),rx:1,
          fill: up?'rgba(15,191,143,.72)':'rgba(255,92,108,.66)'}));
      }

      var seg=[], sd=dir[0];
      for(var m=0;m<upto;m++){
        if(dir[m]!==sd && seg.length){
          svg.appendChild(el('polyline',{points:seg.join(' '),fill:'none',
            stroke: sd===1?'#0FBF8F':'#FF5C6C','stroke-width':2,'stroke-linejoin':'round'}));
          seg=[]; sd=dir[m];
        }
        seg.push(x(m)+','+y(band[m]));
      }
      if(seg.length) svg.appendChild(el('polyline',{points:seg.join(' '),fill:'none',
        stroke: sd===1?'#0FBF8F':'#FF5C6C','stroke-width':2,'stroke-linejoin':'round'}));

      var lastP=prices[Math.max(upto-1,0)], taken=0, openT=null, banked=0;

      TRADES.forEach(function(t){
        if(upto<=t.open) return;
        taken++;
        var isLong=t.side==='long', ent=prices[t.open], closed=upto>t.close;
        if(closed) banked+=pnlOf(t); else openT=t;

        if(closed){
          var res=pnlOf(t), win=res>=0;
          svg.appendChild(el('line',{x1:x(t.open),y1:y(ent),x2:x(t.close),y2:y(prices[t.close]),
            stroke: win?'rgba(15,191,143,.42)':'rgba(255,92,108,.42)','stroke-width':1.2,'stroke-dasharray':'2 3'}));
          var kEl=el('circle',{cx:x(t.close),cy:y(prices[t.close]),r:5.2,
            fill: win?'#0FBF8F':'#FF5C6C',stroke:'#141034','stroke-width':1.6});
          tipAttrs(kEl,{
            side: win?'long':'short',
            title:(isLong?'Long':'Short')+' closed &middot; '+(win?'profit':'loss'),
            entry:px(ent), nowLabel:'Closed at', now:px(prices[t.close]),
            move:(res>=0?'+$':'-$')+Math.abs(res).toFixed(2), tone: win?'teal':'rose',
            note: win ? 'Held until the trend reversed, then booked.'
                      : 'The trend reversed without the move following through, so it closed for a small loss. Not every order wins.'
          });
          svg.appendChild(kEl);
          if(upto===t.close+1){ justPlaced=kEl; isEvent=true; }
        }

        var oEl=el('circle',{cx:x(t.open),cy:y(ent),r:5,
          fill: isLong?'#0FBF8F':'#FF5C6C','fill-opacity': closed?.4:1,
          stroke:'#141034','stroke-width':1.5});
        var mv = isLong ? (lastP-ent)/ent*100 : (ent-lastP)/ent*100;
        tipAttrs(oEl,{
          side:isLong?'long':'short',
          title:(isLong?'Long':'Short')+' opened &middot; trend flip',
          entry:px(ent), nowLabel: closed?'Closed':'Now',
          now: closed?px(prices[t.close]):px(lastP),
          move:(mv>=0?'+':'')+mv.toFixed(2)+'%', tone: mv>=0?'teal':'rose',
          note:t.note
        });
        svg.appendChild(oEl);
        if(upto===t.open+1){ justPlaced=oEl; isEvent=true; }
      });

      if(upto>0){
        var up2=dir[upto-1]===1;
        trendEl.textContent=up2?'Trend up':'Trend down';
        trendEl.setAttribute('data-t', up2?'up':'down');
        posEl.textContent = openT ? (openT.side==='long'?'Long':'Short') : 'Flat';
        posEl.setAttribute('data-tone', openT ? (openT.side==='long'?'teal':'rose') : '');
        ordEl.textContent = taken;
        var floating = openT ? (openT.side==='long'? lastP-prices[openT.open] : prices[openT.open]-lastP)*QTY : 0;
        var tot = banked + floating;
        pnlEl.textContent=(tot>=0?'+$':'-$')+Math.abs(tot).toFixed(2);
        pnlEl.setAttribute('data-tone', tot>=0?'teal':'rose');
      }
      if(justPlaced && tips) tips.flash(justPlaced, 2500);
    }

    function step(){
      if(paused){ timers.push(setTimeout(step,150)); return; }
      draw(frame); frame++;
      var wait = isEvent ? 2700 : 160;
      if(frame<=N) timers.push(setTimeout(step,wait));
      else timers.push(setTimeout(function(){ frame=0; step(); },3200));
    }
    function run(){ clearAll(); frame=0; step(); }

    tips = attachTips('psSvg','psSvgTip','psChart',{
      pause:function(){ paused=true; }, resume:function(){ paused=false; }
    });

    if(reduce){ draw(N); }
    else if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting) run(); else clearAll(); },{threshold:.25});
      io.observe(document.getElementById('psChart'));
    } else { run(); }
  })();

  /* ---------- SPOT STRATEGIES: the tank, MAS vs SBS ---------- */
  (function(){
    var body = document.getElementById('tkBody');
    if(!body) return;

    /* One position, described once. Both modes act on the same orders. */
    var MARKET = 8.00;
    /* chosen so the position matches the worked examples exactly:
       10 units at an average of 10.00, oldest order 14.00 across 3 units */
    var ORDERS = [
      {p:14.00, q:3, label:'Oldest'},
      {p:8.60,  q:2, label:''},
      {p:8.30,  q:2, label:''},
      {p:8.07,  q:3, label:'Newest'}
    ];
    var MODES = {
      mas:{
        badge:'MAS', note:'Tank closes the whole session',
        target:22.00, lbl:'Tank &middot; needs $22.00 to close the session',
        act:'Session closed'
      },
      sbs:{
        badge:'SBS', note:'Tank closes the oldest order',
        target:18.84, lbl:'Tank &middot; needs $18.84 to retire the oldest order',
        act:'Oldest order retired'
      }
    };

    var rows=[], mode='mas', timers=[], paused=false;
    var meter=document.getElementById('tkMeter'), fill=document.getElementById('tkFill'),
        val=document.getElementById('tkVal'), lbl=document.getElementById('tkLbl'),
        avgEl=document.getElementById('tkAvg'), openEl=document.getElementById('tkOpen'),
        statusEl=document.getElementById('tkStatus'), badge=document.getElementById('tkMode'),
        note=document.getElementById('tkNote');

    function clearAll(){ timers.forEach(clearTimeout); timers=[]; }
    function at(ms,fn){ timers.push(setTimeout(fn,ms)); }

    ORDERS.forEach(function(o,i){
      var e=document.createElement('div');
      e.className='ord';
      var away=(o.p-MARKET)/MARKET*100;
      e.innerHTML='<div class="ord__p">'+o.p.toFixed(2)+'</div>'+
                  '<div class="ord__bar"><i style="transform:scaleX('+Math.min(away/80,1).toFixed(3)+')"></i></div>'+
                  '<div class="ord__q">'+o.q+' units</div>';
      body.appendChild(e); rows.push(e);
    });

    function avgOf(openIdx){
      var qty=0, cost=0;
      openIdx.forEach(function(i){ qty+=ORDERS[i].q; cost+=ORDERS[i].p*ORDERS[i].q; });
      return qty? cost/qty : 0;
    }

    function reset(){
      var cfg=MODES[mode];
      rows.forEach(function(r){ r.classList.remove('is-closed','is-target','is-worst'); });
      if(mode==='sbs') rows[0].classList.add('is-worst');
      meter.classList.remove('is-full');
      fill.style.width='0%';
      lbl.innerHTML=cfg.lbl;
      val.textContent='$0.00 / $'+cfg.target.toFixed(2);
      badge.textContent=cfg.badge;
      note.textContent=cfg.note;
      avgEl.textContent=avgOf([0,1,2,3]).toFixed(2);
      openEl.textContent='4';
      statusEl.textContent='Filling';
      statusEl.setAttribute('data-tone','teal');
    }

    function run(){
      clearAll(); reset();
      var cfg=MODES[mode];
      /* the tank filling, a contribution at a time */
      var steps=[0.18,0.34,0.52,0.71,0.88,1];
      steps.forEach(function(f,i){
        at(900+i*1500, function(){
          var amt=cfg.target*f;
          fill.style.width=(f*100)+'%';
          val.textContent='$'+amt.toFixed(2)+' / $'+cfg.target.toFixed(2);
          statusEl.textContent = f<1 ? 'Filling' : 'Ready';
          if(f===1){
            meter.classList.add('is-full');
            if(mode==='sbs') rows[0].classList.add('is-target');
          }
        });
      });

      var t=900+steps.length*1500+900;
      at(t, function(){
        if(mode==='mas'){
          rows.forEach(function(r){ r.classList.remove('is-target'); r.classList.add('is-closed'); });
          openEl.textContent='0';
          avgEl.textContent='—';
        } else {
          rows[0].classList.remove('is-target');
          rows[0].classList.add('is-closed');
          openEl.textContent='3';
          avgEl.textContent=avgOf([1,2,3]).toFixed(2);
        }
        statusEl.textContent=cfg.act;
        fill.style.width='0%';
        val.textContent='$0.00 / $'+cfg.target.toFixed(2);
        meter.classList.remove('is-full');
      });
      at(t+3400, run);
    }

    /* mode switch */
    Array.prototype.forEach.call(document.querySelectorAll('#tkMas,#tkSbs'), function(b){
      b.addEventListener('click', function(){
        var m=b.getAttribute('data-mode');
        if(m===mode) return;
        document.getElementById('tkMas').setAttribute('aria-selected', m==='mas'?'true':'false');
        document.getElementById('tkSbs').setAttribute('aria-selected', m==='sbs'?'true':'false');
        mode=m;
        if(reduce){ reset(); } else { run(); }
      });
    });

    if(reduce){ reset(); }
    else if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting) run(); else clearAll(); },{threshold:.25});
      io.observe(document.getElementById('tkChart'));
    } else { run(); }
  })();

  /* ---------- count-up stats ---------- */
  function fmtCount(v, mode){
    if(mode === 'm') return (v/1000000).toFixed(1) + 'M';
    if(mode === 'k') return Math.round(v/1000) + 'K';
    return Math.round(v).toLocaleString('en-US');
  }
  function countUp(el){
    var to = parseFloat(el.getAttribute('data-to')) || 0;
    var mode = el.getAttribute('data-fmt') || '';
    if(reduce){ el.textContent = fmtCount(to, mode); return; }
    var dur = 1400, t0 = null;
    function tick(ts){
      if(t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 3);           // ease-out cubic
      el.textContent = fmtCount(to * e, mode);
      if(p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  var counters = document.querySelectorAll('.cnt');
  if('IntersectionObserver' in window && !reduce){
    var cio = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting){ countUp(e.target); cio.unobserve(e.target); }
      });
    }, {threshold:0.5});
    Array.prototype.forEach.call(counters, function(el){ cio.observe(el); });
  } else {
    Array.prototype.forEach.call(counters, countUp);
  }


  /* ---------- go ---------- */
  initReveal();
})();
