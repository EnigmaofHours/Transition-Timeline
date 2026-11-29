/* Transition Ops — application */
(function () {
'use strict';
var P = window.PLAN;
var MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
var DOW = ['M','T','W','T','F','S','S'];
var RANGE_FROM = '2026-12-01', RANGE_TO = '2028-12-31';

/* ---------------- dates (UTC, no drift) ---------------- */
function f(s){var p=String(s||'').split('-');return new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));}
function t(d){return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');}
function ok(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(f(s).getTime());}
function ad(s,n){var d=f(s);d.setUTCDate(d.getUTCDate()+n);return t(d);}
function am(s,n){var d=f(s);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);return t(d);}
function dtg(s){if(!ok(s))return '--';var d=f(s);return String(d.getUTCDate()).padStart(2,'0')+MON[d.getUTCMonth()]+String(d.getUTCFullYear()).slice(2);}
function dif(a,b){return Math.round((f(b)-f(a))/864e5);}
function mk(s){return s.slice(0,7);}
function ml(k){return MON[+k.slice(5,7)-1]+' '+k.slice(0,4);}
function dowIdx(s){return (f(s).getUTCDay()+6)%7;} /* Monday = 0 */
function dim(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();}
var TODAY=(function(){var n=new Date();return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');})();
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function $(id){return document.getElementById(id);}

/* ---------------- state ---------------- */
var TRACK={},TSILO={};P.TRACKS.forEach(function(x){TRACK[x.id]=x;TSILO[x.id]=x.silo;});
var ST={
  time:'A', degree:'joint', view:'cal',
  silos:{pro:true,per:true},
  tracks:(function(){var o={};P.TRACKS.forEach(function(x){o[x.id]=true;});return o;})(),
  q:'', hideDone:false,
  prog:{},      /* id -> {status, note, date} */
  custom:{},    /* id -> event object */
  sel:null, addMode:false, mode:'local', ctx:null
};
var ANCH={};
function recomputeAnchors(){
  var c=P.TIME_COAS[ST.time];
  var sbStart=c.sbStart, sbEnd=ad(sbStart,c.sbDays-1), leaveStart=ad(sbEnd,1), dos=ad(leaveStart,c.leaveDays-1);
  var greEv=byId['gre-exam'];
  ANCH={sbStart:sbStart,sbEnd:sbEnd,leaveStart:leaveStart,dos:dos,
        schoolStart:P.SCHOOL_START, gre:(ST.prog['gre-exam']&&ST.prog['gre-exam'].date)||(greEv&&greEv.fixed)||P.GRE_NLT};
}
var byId={};
function reindex(){byId={};allEvents().forEach(function(e){byId[e.id]=e;});}
function allEvents(){
  var out=P.EVENTS.slice();
  Object.keys(ST.custom).forEach(function(k){out.push(ST.custom[k]);});
  return out;
}

/* ---------------- storage ---------------- */
var db=null, dl=null, LS='eaos-calendar.v1', LS_OLD='transition-ops.v1';
function snapshot(){return {time:ST.time,degree:ST.degree,prog:ST.prog,custom:ST.custom};}
function lsRead(){try{return JSON.parse(localStorage.getItem(LS)||localStorage.getItem(LS_OLD)||'null');}catch(e){return null;}}
function lsWrite(){try{localStorage.setItem(LS,JSON.stringify(snapshot()));}catch(e){}}
var saveT=null;
function persist(){
  if(ST.mode==='db'&&db){clearTimeout(saveT);saveT=setTimeout(function(){
    db.doc('plan/state').set(snapshot()).catch(function(e){
      if(e&&e.code==='invalid_argument')banner('warn','This view can read the plan but not change it.');
      else toast('That change was not saved.');});},250);}
  else lsWrite();
}
function applyLoaded(d){
  if(!d)return;
  if(d.time&&P.TIME_COAS[d.time])ST.time=d.time;
  if(d.degree&&P.DEGREE_COAS[d.degree])ST.degree=d.degree;
  if(d.prog&&typeof d.prog==='object')ST.prog=d.prog;
  if(d.custom&&typeof d.custom==='object')ST.custom=d.custom;
}

/* ---------------- event resolution ---------------- */
function dateOf(e){
  var pr=ST.prog[e.id];
  if(pr&&pr.date&&ok(pr.date))return pr.date;
  if(e.fixed)return e.fixed;
  if(e.rel&&ANCH[e.rel.ref])return ad(ANCH[e.rel.ref],e.rel.days);
  return null;
}
function endOf(e,d){return e.span&&e.span>1?ad(d,e.span-1):d;}
function statusOf(e){var p=ST.prog[e.id];return (p&&p.status)||'todo';}
function coaOK(e){
  if(e.coa){
    if(e.coa.time&&e.coa.time.indexOf(ST.time)<0)return false;
    if(e.coa.degree&&e.coa.degree.indexOf(ST.degree)<0)return false;
  }
  return true;
}
function resolved(){   /* every event under the current COAs, with dates */
  return allEvents().filter(coaOK).map(function(e){
    var d=dateOf(e);
    return {e:e,id:e.id,d:d,end:d?endOf(e,d):null,track:e.track,silo:TSILO[e.track]||'pro',
            st:statusOf(e),late:!!(d&&d<TODAY&&statusOf(e)!=='done')};
  }).filter(function(r){return !!r.d;}).sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:(a.e.kind==='anchor'?-1:1);});
}
function shown(){
  var q=ST.q.trim().toLowerCase();
  return resolved().filter(function(r){
    if(!ST.silos[r.silo])return false;
    if(!ST.tracks[r.track])return false;
    if(ST.hideDone&&r.st==='done')return false;
    if(q&&((r.e.t||'')+' '+(r.e.note||'')).toLowerCase().indexOf(q)<0)return false;
    return true;});
}
function phases(){
  return P.PHASES.map(function(p){
    function pt(x){return x.fixed?x.fixed:(x.rel?ad(ANCH[x.rel.ref],x.rel.days):null);}
    return {id:p.id,label:p.label,track:p.track,silo:TSILO[p.track],from:pt(p.from),to:pt(p.to)};
  }).filter(function(p){return p.from&&p.to&&ST.silos[p.silo]&&ST.tracks[p.track];});
}

/* ---------------- conflicts ---------------- */
var BLOCKS=[
  {ev:'nicoe-iop', label:'the NICoE June block'},
  {ev:'nicoe-alt', label:'the NICoE July alternate block'}
];
function conflicts(){
  var out=[], R=resolved(), byid={};
  R.forEach(function(r){byid[r.id]=r;});
  BLOCKS.forEach(function(b){
    var blk=byid[b.ev]; if(!blk)return;
    R.forEach(function(r){
      if(r.id===b.ev)return;
      if(r.silo==='per'&&r.track==='health')return;
      if(r.e.kind!=='anchor'&&r.e.kind!=='gate')return;
      if(r.d>=blk.d&&r.d<=blk.end)
        out.push({sev:b.ev==='nicoe-iop'?'high':'med', id:r.id,
          text:'<b>'+esc(r.e.t)+'</b> ('+dtg(r.d)+') lands inside '+b.label+' ('+dtg(blk.d)+'–'+dtg(blk.end)+').'});
    });
  });
  var sb=byid['sb-start'], apps=phases().filter(function(p){return p.id==='ph-apps';})[0];
  if(sb&&apps&&sb.d<=apps.to&&sb.d>=apps.from)
    out.push({sev:'med',id:'sb-start',
      text:'<b>SkillBridge begins</b> ('+dtg(sb.d)+') inside application season (through '+dtg(apps.to)+'). Round 2 deadlines and a new day job land in the same fortnight.'});
  var dos=ANCH.dos, gap=dif(dos,P.SCHOOL_START);
  if(gap<35)out.push({sev:'high',id:'dos',
    text:'Only <b>'+gap+' days</b> between EAOS ('+dtg(dos)+') and the first day of school ('+dtg(P.SCHOOL_START)+'). The household move has to fit inside that.'});
  var pre=byid['preseps'];
  if(pre&&pre.d<TODAY)out.push({sev:'high',id:'preseps',
    text:'<b>Pre-separation counselling</b> was due '+dtg(pre.d)+', already past. Book it now — it is a statutory gate.'});
  var bdd=byid['va-bdd'];
  if(bdd&&bdd.d<TODAY)out.push({sev:'med',id:'va-bdd',text:'<b>The BDD filing window</b> opened '+dtg(bdd.d)+'. File before '+dtg(ad(ANCH.dos,-90))+' or it becomes a standard post-service claim.'});
  return out;
}

/* ---------------- render: header ---------------- */
function renderHead(){
  var c=P.TIME_COAS[ST.time];
  $('coaTime').innerHTML=Object.keys(P.TIME_COAS).map(function(k){
    var x=P.TIME_COAS[k], e=ad(x.sbStart,x.sbDays-1), d=ad(ad(e,1),x.leaveDays-1);
    return '<button class="opt" data-coa-time="'+k+'" aria-pressed="'+(k===ST.time)+'">'+
      '<span>'+x.label+'</span><span class="om">SB '+dtg(x.sbStart)+' · '+x.sbDays+'d</span>'+
      '<span class="om dosv">EAOS '+dtg(d)+'</span></button>';
  }).join('');
  $('coaTimeBlurb').textContent=c.blurb;
  $('coaDeg').innerHTML=Object.keys(P.DEGREE_COAS).map(function(k){
    var x=P.DEGREE_COAS[k];
    return '<button class="opt" data-coa-deg="'+k+'" aria-pressed="'+(k===ST.degree)+'">'+
      '<span>'+esc(x.label)+'</span></button>';}).join('');
  $('coaDegBlurb').textContent=P.DEGREE_COAS[ST.degree].blurb;

  var R=resolved(), all=R.length, done=R.filter(function(r){return r.st==='done';}).length,
      late=R.filter(function(r){return r.late;}).length, cf=conflicts();
  $('readout').innerHTML=[
    ro('hi', dif(TODAY,ANCH.dos), 'days to EAOS'),
    ro('', dtg(ANCH.dos), 'EAOS'),
    ro('', dtg(ANCH.sbStart)+'–'+dtg(ANCH.sbEnd), 'skillbridge'),
    ro('', dtg(ANCH.leaveStart), 'terminal leave'),
    ro('', dif(ANCH.dos,P.SCHOOL_START)+'d', 'EAOS → school'),
    ro('', done+'/'+all, 'complete'),
    late?ro('alert',late,'past due'):'',
    cf.length?ro('alert',cf.length,'conflicts'):''
  ].join('');
  function ro(cl,v,l){return '<div class="ro '+cl+'"><b>'+esc(String(v))+'</b><span>'+l+'</span></div>';}

  $('conflicts').className=cf.length?'conflicts':'';
  $('conflicts').innerHTML=cf.length?('<h4>Conflicts and gates under '+P.TIME_COAS[ST.time].label+' · '+P.DEGREE_COAS[ST.degree].label+'</h4><ul>'+
    cf.map(function(x){return '<li data-jump="'+esc(x.id)+'">'+x.text+'</li>';}).join('')+'</ul>'):'';
}

/* ---------------- render: filter chips ---------------- */
function renderChips(){
  $('silos').innerHTML=['pro','per'].map(function(s){
    return '<button class="silo s-'+s+'" data-silo="'+s+'" aria-pressed="'+ST.silos[s]+'">'+
      '<span class="sw"></span>'+P.SILOS[s].label+'</button>';}).join('');
  var R=resolved(), cnt={};R.forEach(function(r){cnt[r.track]=(cnt[r.track]||0)+1;});
  $('chipbar').innerHTML=P.TRACKS.filter(function(x){return ST.silos[x.silo];}).map(function(x){
    return '<button class="tchip k-'+x.id+'" data-track="'+x.id+'" aria-pressed="'+ST.tracks[x.id]+'">'+
      '<span class="sw"></span>'+esc(x.short)+' <span class="n">'+(cnt[x.id]||0)+'</span></button>';}).join('');
  ['cal','plan','list'].forEach(function(v){$('tab-'+v).setAttribute('aria-selected',String(ST.view===v));});
  $('view-cal').hidden=ST.view!=='cal';$('view-plan').hidden=ST.view!=='plan';$('view-list').hidden=ST.view!=='list';
}

/* ---------------- render: calendar ---------------- */
function renderCal(){
  var S=shown(), PH=phases(), byDay={};
  S.forEach(function(r){
    var n=(r.e.span&&r.e.span<=7)?r.e.span:1;
    for(var i=0;i<n;i++){var k=ad(r.d,i);(byDay[k]=byDay[k]||[]).push(r);}
  });
  var cf={};conflicts().forEach(function(x){cf[x.id]=1;});
  var clashDay={};
  Object.keys(byDay).forEach(function(k){byDay[k].forEach(function(r){if(cf[r.id])clashDay[k]=1;});});
  var nMonths=dif(RANGE_FROM,RANGE_TO)>0?monthsBetween(RANGE_FROM,RANGE_TO):0, html='', nowK=mk(TODAY);
  for(var i=0;i<nMonths;i++){
    var first=am(RANGE_FROM,i), k=mk(first), y=+k.slice(0,4), mo=+k.slice(5,7), nd=dim(y,mo);
    var pad=dowIdx(first), cells='';
    for(var p=0;p<pad;p++)cells+='<div class="day pad"></div>';
    for(var day=1;day<=nd;day++){
      var iso=k+'-'+String(day).padStart(2,'0'), list=byDay[iso]||[], w=f(iso).getUTCDay();
      var cls='day'+(list.length?' has':'')+(iso===TODAY?' today':'')+(clashDay[iso]?' clash':'');
      var bars=list.slice(0,3).map(function(r){
        return '<span class="ev k-'+r.track+' '+(r.e.kind==='anchor'?'anchor':r.e.kind==='gate'?'gate':'')+
          (r.st==='done'?' done':'')+'"></span>';}).join('');
      cells+='<button class="'+cls+'" data-day="'+iso+'"'+(list.length?'':' tabindex="-1"')+'>'+
        ((w===0||w===6)?'<span class="wk"></span>':'')+
        '<span class="dn">'+day+'</span>'+bars+
        (list.length>3?'<span class="more">+'+(list.length-3)+'</span>':'')+'</button>';
    }
    var pbars=PH.filter(function(ph){return ph.from<=k+'-'+String(nd).padStart(2,'0')&&ph.to>=first;}).slice(0,4).map(function(ph){
      var a=Math.max(1,ph.from<first?1:+ph.from.slice(8,10)), b=Math.min(nd,ph.to>k+'-'+String(nd).padStart(2,'0')?nd:+ph.to.slice(8,10));
      var L=(a-1)/nd*100, W=(b-a+1)/nd*100;
      return '<div class="pb k-'+ph.track+'"><i style="left:'+L.toFixed(2)+'%;width:'+W.toFixed(2)+'%"><em>'+esc(ph.label)+'</em></i></div>';
    }).join('');
    var cnt=0;for(var dd=1;dd<=nd;dd++){var ii=k+'-'+String(dd).padStart(2,'0');cnt+=(byDay[ii]||[]).length;}
    html+='<section class="mcard'+(k===nowK?' isnow':'')+'" id="cal-'+k+'">'+
      '<div class="mhd"><h3>'+ml(k)+'</h3><span class="mt">'+tm(first)+'</span></div>'+
      '<div class="phasebars">'+pbars+'</div>'+
      '<div class="dow">'+DOW.map(function(d){return '<span>'+d+'</span>';}).join('')+'</div>'+
      '<div class="grid">'+cells+'</div></section>';
  }
  $('months').innerHTML=html;
}
function monthsBetween(a,b){var x=f(a),y=f(b);return (y.getUTCFullYear()-x.getUTCFullYear())*12+(y.getUTCMonth()-x.getUTCMonth())+1;}
function tm(iso){var n=dif(iso,ANCH.dos);return n===0?'EAOS':n>0?'T-'+n:'T+'+(-n);}


/* ---------------- load profile: redrawn from live state on every render ---------------- */
var LOADW=1000, LOADH=152, LOADWK=null;
function smooth(a){
  var n=a.length,o=new Array(n);
  for(var i=0;i<n;i++){var s=0,w=0;
    for(var k=-3;k<=3;k++){var j=i+k;if(j>=0&&j<n){var t=4-Math.abs(k);s+=a[j]*t;w+=t;}}
    o[i]=s/w;}
  return o;
}
function renderLoad(){
  var host=$('load'); if(!host)return;
  var S=shown(), span=dif(RANGE_FROM,RANGE_TO), weeks=Math.ceil((span+1)/7), mid=LOADH/2;
  var sm={}, up=[], dn=[], proW=new Array(weeks).fill(0), perW=new Array(weeks).fill(0);
  P.TRACKS.forEach(function(tr){
    if(!ST.silos[tr.silo]||!ST.tracks[tr.id])return;
    (tr.silo==='pro'?up:dn).push(tr.id);
    var a=new Array(weeks).fill(0);
    S.forEach(function(r){ if(r.track!==tr.id)return;
      var w=Math.floor(dif(RANGE_FROM,r.d)/7);
      if(w>=0&&w<weeks){a[w]++;(tr.silo==='pro'?proW:perW)[w]++;}});
    sm[tr.id]=smooth(a);
  });
  var tp=0,te=0,off=0;
  S.forEach(function(r){ if(!ST.silos[r.silo]||!ST.tracks[r.track])return;
    if(r.silo==='pro')tp++;else te++;
    var w=Math.floor(dif(RANGE_FROM,r.d)/7); if(w<0||w>=weeks)off++; });
  LOADWK={weeks:weeks,pro:proW,per:perW,tp:tp,te:te,off:off};
  var peak=0;
  Object.keys(sm).forEach(function(k){sm[k].forEach(function(v){if(v>peak)peak=v;});});
  if(!peak)peak=1;
  var SC=(LOADH/2)/(peak*2.7);
  function x(i){return weeks<2?0:(i/(weeks-1))*LOADW;}
  function band(keys,dir){
    var base=new Array(weeks).fill(0), out='';
    keys.forEach(function(tr){
      var top=base.map(function(b,i){return b+sm[tr][i];});
      var p='M 0 '+(mid+dir*base[0]*SC).toFixed(1);
      for(var i=1;i<weeks;i++)p+=' L '+x(i).toFixed(1)+' '+(mid+dir*base[i]*SC).toFixed(1);
      for(var j=weeks-1;j>=0;j--)p+=' L '+x(j).toFixed(1)+' '+(mid+dir*top[j]*SC).toFixed(1);
      out+='<path d="'+p+' Z" class="k-'+tr+'" fill="var(--t)" opacity=".82"/>';
      base=top;});
    return out;
  }
  function at(iso){return (dif(RANGE_FROM,iso)/span)*LOADW;}
  var g='';
  for(var m=0;m<monthsBetween(RANGE_FROM,RANGE_TO);m+=3){
    var fd=am(RANGE_FROM,m), xx=at(fd);
    g+='<line x1="'+xx.toFixed(1)+'" y1="0" x2="'+xx.toFixed(1)+'" y2="'+LOADH+'" stroke="var(--rule)" stroke-width="1"/>'+
       '<text x="'+(xx+4).toFixed(1)+'" y="'+(LOADH-4)+'" fill="var(--ink-3)" font-size="10">'+
       MON[+fd.slice(5,7)-1]+' '+fd.slice(2,4)+'</text>';
  }
  var marks='';
  if(TODAY>=RANGE_FROM&&TODAY<=RANGE_TO)
    marks+='<line x1="'+at(TODAY).toFixed(1)+'" y1="0" x2="'+at(TODAY).toFixed(1)+'" y2="'+LOADH+'" stroke="var(--accent)" stroke-width="1.5"/>';
  var dx=at(ANCH.dos);
  marks+='<line x1="'+dx.toFixed(1)+'" y1="0" x2="'+dx.toFixed(1)+'" y2="'+LOADH+'" stroke="var(--ink)" stroke-width="1" stroke-dasharray="4 3"/>'+
         '<text x="'+(dx-5).toFixed(1)+'" y="12" fill="var(--ink)" font-size="10" text-anchor="end">EAOS</text>';
  host.innerHTML='<svg viewBox="0 0 '+LOADW+' '+LOADH+'" preserveAspectRatio="none" role="img" aria-label="Milestones per week by track">'+
    g+band(up,-1)+band(dn,1)+
    '<line x1="0" y1="'+mid+'" x2="'+LOADW+'" y2="'+mid+'" stroke="var(--rule-2)" stroke-width="1"/>'+
    marks+'<line id="scrub" x1="0" y1="0" x2="0" y2="'+LOADH+'" stroke="var(--ink)" stroke-width="1.5" opacity="0"/></svg>';
  loadReadout(null);
}
function loadReadout(wk){
  var el=$('loadNow'); if(!el||!LOADWK)return;
  if(wk==null){
    el.innerHTML='<b>'+(LOADWK.tp+LOADWK.te)+'</b> shown · '+LOADWK.tp+' professional · '+LOADWK.te+' personal'+
      (LOADWK.off?' · '+LOADWK.off+' beyond the chart':'');
    return;
  }
  var iso=ad(RANGE_FROM,wk*7);
  el.innerHTML='week of <b>'+dtg(iso)+'</b> · '+tm(iso)+' · '+LOADWK.pro[wk]+' pro · '+LOADWK.per[wk]+' per';
}

/* ---------------- render: backplan ---------------- */
function renderPlan(){
  var LP=window.matchMedia('(max-width:720px)').matches?84:118;
  var DW=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--day-w'))||3.1;
  var total=dif(RANGE_FROM,RANGE_TO)+1, W=LP+total*DW;
  function x(iso){return LP+dif(RANGE_FROM,iso)*DW;}
  var S=shown(), PH=phases(), cf={};conflicts().forEach(function(c){cf[c.id]=1;});
  var axis='';
  for(var i=0;i<monthsBetween(RANGE_FROM,RANGE_TO);i++){
    var fd=am(RANGE_FROM,i), m=+fd.slice(5,7);
    axis+='<div class="am'+((m-1)%3===0?' q':'')+'" style="left:'+x(fd)+'px">'+
      ((m-1)%3===0?MON[m-1]+' '+fd.slice(2,4):MON[m-1].charAt(0))+'</div>';
  }
  var rows='';
  ['pro','per'].forEach(function(s){
    if(!ST.silos[s])return;
    var trs=P.TRACKS.filter(function(x2){return x2.silo===s&&ST.tracks[x2.id];});
    if(!trs.length)return;
    rows+='<div class="prow silohd s-'+s+'"><div class="plab">'+P.SILOS[s].label+'</div></div>';
    trs.forEach(function(tr){
      var mine=S.filter(function(r){return r.track===tr.id;});
      var inner='';
      PH.filter(function(p){return p.track===tr.id;}).forEach(function(p){
        inner+='<div class="band k-'+tr.id+'" style="left:'+x(p.from)+'px;width:'+Math.max(3,x(p.to)-x(p.from))+'px"></div>';});
      var anchors={};mine.forEach(function(r){if(r.e.kind==='anchor')anchors[r.id]=r;});
      Object.keys(anchors).forEach(function(aid){
        var kids=mine.filter(function(r){return r.e.parent===aid;});
        if(!kids.length)return;
        var lo=kids.reduce(function(m2,r){return r.d<m2?r.d:m2;},anchors[aid].d);
        inner+='<div class="chain k-'+tr.id+'" style="left:'+x(lo)+'px;width:'+Math.max(2,x(anchors[aid].d)-x(lo))+'px"></div>';
      });
      mine.forEach(function(r){
        inner+='<button class="pt k-'+tr.id+' '+(r.e.kind==='anchor'?'anchor':r.e.kind==='gate'?'gate':'')+
          (r.st==='done'?' done':'')+(cf[r.id]?' late':'')+'" style="left:'+x(r.d)+'px" data-ev="'+esc(r.id)+'" title="'+esc(dtg(r.d)+' — '+r.e.t)+'"></button>';});
      rows+='<div class="prow k-'+tr.id+'"><div class="plab">'+esc(tr.label)+'</div>'+inner+'</div>';
    });
  });
  var nowX=(TODAY>=RANGE_FROM&&TODAY<=RANGE_TO)?'<div class="nowline" style="left:'+x(TODAY)+'px"></div>':'';
  var dosX='<div class="dosline" style="left:'+x(ANCH.dos)+'px"></div>';
  $('plan').style.width=W+'px';
  $('plan').innerHTML='<div class="axis" style="width:'+W+'px">'+axis+'</div>'+nowX+dosX+rows;
}

/* ---------------- render: checklist ---------------- */
function renderList(){
  var S=shown(), by={};
  S.forEach(function(r){(by[mk(r.d)]=by[mk(r.d)]||[]).push(r);});
  var keys=Object.keys(by).sort();
  if(!keys.length){$('list').innerHTML='<div class="empty"><b>Nothing matches these filters</b>Turn a silo or a track back on, or clear the search.</div>';return;}
  $('list').innerHTML=keys.map(function(k){
    return '<section class="lmonth"><h3>'+ml(k)+'<span class="mt">'+tm(k+'-01')+'</span></h3><ul class="rows">'+
      by[k].map(rowHTML).join('')+'</ul></section>';}).join('');
}
function rowHTML(r){
  var e=r.e;
  return '<li class="row k-'+r.track+' '+(r.st==='done'?'done':r.st==='active'?'active':'')+(r.late?' late':'')+'" data-ev="'+esc(r.id)+'">'+
    '<button class="tick" data-act="cycle" aria-label="status">✓</button>'+
    '<div class="rb"><div class="rt" data-act="open">'+esc(e.t)+'</div><div class="rm">'+
      '<span class="d">'+dtg(r.d)+(e.span&&e.span>1?'–'+dtg(r.end):'')+'</span>'+
      '<span class="tmv">'+tm(r.d)+'</span>'+
      '<span class="kk">'+esc(TRACK[r.track].short)+'</span>'+
      (e.kind!=='task'?'<span class="kind">'+e.kind+'</span>':'')+
      (e.rel?'<span class="kind" title="Moves with the COA">anchored</span>':'')+
    '</div>'+
    ((ST.prog[r.id]&&ST.prog[r.id].note)?'<div class="rnote">'+esc(ST.prog[r.id].note)+'</div>':'')+
    '</div></li>';
}

/* ---------------- drawer ---------------- */
function openDay(iso){
  var S=shown().filter(function(r){return iso>=r.d&&iso<=r.end;});
  ST.sel=null;ST.addMode=false;ST.ctx={type:'day',key:iso};
  $('dhdTitle').textContent=dtg(iso);
  $('dbody').innerHTML='<div class="dmeta"><span class="pill">'+tm(iso)+'</span><span class="pill">'+
    ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][dowIdx(iso)]+'</span></div>'+
    (S.length?'<ul class="rows">'+S.map(rowHTML).join('')+'</ul>':'<div class="empty"><b>Nothing scheduled</b>Add a milestone on this date.</div>')+
    '<section style="margin-top:18px"><div class="lab" style="margin-bottom:8px">Add on '+dtg(iso)+'</div>'+addFormHTML(iso)+'</section>';
  showDrawer(true);
}
function openEvent(id){
  var R=resolved(), r=null;R.forEach(function(x){if(x.id===id)r=x;});
  if(!r)return;
  ST.sel=id;ST.addMode=false;ST.ctx={type:'event',key:id};
  var e=r.e, pr=ST.prog[id]||{}, cf=conflicts().filter(function(c){return c.id===id;});
  var kids=R.filter(function(x){return x.e.parent===id;}).sort(function(a,b){return a.d<b.d?-1:1;});
  var par=e.parent?byId[e.parent]:null, parR=null;R.forEach(function(x){if(par&&x.id===par.id)parR=x;});
  $('dhdTitle').textContent=e.t;
  $('dbody').innerHTML=
    '<div class="dmeta k-'+r.track+'">'+
      '<span class="pill t">'+esc(TRACK[r.track].label)+'</span>'+
      '<span class="pill">'+esc(P.SILOS[r.silo].label)+'</span>'+
      '<span class="pill">'+esc(e.kind)+'</span>'+
      '<span class="pill'+(r.late?' late':'')+'">'+dtg(r.d)+(e.span&&e.span>1?' – '+dtg(r.end):'')+' · '+tm(r.d)+'</span>'+
    '</div>'+
    (cf.length?'<div class="conflicts"><h4>Conflict</h4><ul>'+cf.map(function(c){return '<li>'+c.text+'</li>';}).join('')+'</ul></div>':'')+
    (e.note?'<section class="k-'+r.track+'"><div class="srcnote">'+esc(e.note)+'</div></section>':'')+
    '<section class="k-'+r.track+'"><div class="lab" style="margin-bottom:7px">Status</div><div class="stat3">'+
      ['todo','active','done'].map(function(s){return '<button data-set-status="'+s+'" aria-pressed="'+(statusOf(e)===s)+'">'+
        (s==='todo'?'Not started':s==='active'?'In progress':'Complete')+'</button>';}).join('')+'</div></section>'+
    '<section><div class="lab" style="margin-bottom:7px">Date'+(e.rel?' — anchored to '+e.rel.ref+' '+(e.rel.days>0?'+':'')+e.rel.days+'d':'')+'</div>'+
      '<div class="two" style="display:flex;gap:8px"><input type="date" id="dDate" value="'+r.d+'" style="flex:1 1 auto">'+
      (pr.date?'<button class="btn" id="dUnpin">Re-anchor</button>':'')+'</div>'+
      (e.rel?'<div style="font-size:12px;color:var(--fg-3);margin-top:6px">Setting a date here pins it; re-anchor puts it back under COA control.</div>':'')+'</section>'+
    (parR?'<section><div class="lab" style="margin-bottom:7px">Backplans into</div><ul class="chainlist"><li><span class="cd">'+dtg(parR.d)+'</span><span>'+esc(par.t)+'</span></li></ul></section>':'')+
    (kids.length?'<section><div class="lab" style="margin-bottom:7px">Preparation chain — '+kids.length+' steps</div><ul class="chainlist">'+
      kids.map(function(x){return '<li data-ev="'+esc(x.id)+'" data-act="open"><span class="cd'+(x.st==='done'?' cdone':'')+'">'+dtg(x.d)+'</span><span>'+
        (x.st==='done'?'✓ ':'')+esc(x.e.t)+'</span></li>';}).join('')+'</ul></section>':'')+
    '<section><div class="lab" style="margin-bottom:7px">Your notes</div><textarea class="dnote" id="dNote" placeholder="POC, form number, what good looks like">'+esc(pr.note||'')+'</textarea></section>'+
    (ST.custom[id]?'<section><button class="btn danger" id="dDel">Delete this milestone</button></section>':'');
  showDrawer(true);
}
function addFormHTML(datev){
  return '<div class="addgrid">'+
    '<input id="nTitle" placeholder="Milestone" autocomplete="off">'+
    '<div class="two"><input type="date" id="nDate" value="'+(datev||TODAY)+'">'+
    '<select id="nTrack">'+P.TRACKS.map(function(x){return '<option value="'+x.id+'">'+
      esc(P.SILOS[x.silo].label.charAt(0)+' · '+x.label)+'</option>';}).join('')+'</select></div>'+
    '<div class="two"><select id="nKind"><option value="task">Task</option><option value="anchor">Key event</option><option value="gate">Gate</option></select>'+
    '<button class="btn-pri" id="nAdd">Add</button></div></div>';
}
function openAdd(){
  ST.sel=null;ST.addMode=true;ST.ctx=null;
  $('dhdTitle').textContent='Add a milestone';
  $('dbody').innerHTML='<section>'+addFormHTML(TODAY)+'</section>';
  showDrawer(true);setTimeout(function(){var n=$('nTitle');if(n)n.focus();},60);
}
function showDrawer(o){$('drawer').classList.toggle('open',o);$('scrim').classList.toggle('open',o);
  if(!o){ST.sel=null;ST.addMode=false;ST.ctx=null;}}
function refreshDrawer(){
  if(!ST.ctx)return;
  if(ST.ctx.type==='day')openDay(ST.ctx.key);
  else if(ST.ctx.type==='event'&&byId[ST.ctx.key])openEvent(ST.ctx.key);
}

/* ---------------- mutations ---------------- */
function setProg(id,patch){
  var p=ST.prog[id]||{};Object.keys(patch).forEach(function(k){
    if(patch[k]===null)delete p[k];else p[k]=patch[k];});
  if(!Object.keys(p).length)delete ST.prog[id];else ST.prog[id]=p;
  recomputeAnchors();persist();render();
}
function cycle(id){
  var s=statusOf({id:id});
  setProg(id,{status:s==='done'?null:s==='active'?'done':'active'});
  refreshDrawer();
}
function addCustom(o){
  var id='u-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  ST.custom[id]={id:id,t:o.t,track:o.track,kind:o.kind,fixed:o.date,custom:true};
  reindex();persist();render();toast('Added “'+o.t.slice(0,38)+'”');
  return id;
}
function delCustom(id){delete ST.custom[id];delete ST.prog[id];reindex();persist();showDrawer(false);render();toast('Deleted.');}

/* ---------------- export ---------------- */
function usd(iso){var d=f(iso);return String(d.getUTCMonth()+1).padStart(2,'0')+'/'+String(d.getUTCDate()).padStart(2,'0')+'/'+d.getUTCFullYear();}
function cc(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}
function buildCsv(){
  var rows=[['Subject','Start Date','End Date','All Day Event','Description']];
  shown().forEach(function(r){
    rows.push([r.e.t,usd(r.d),usd(r.end),'True',
      P.SILOS[r.silo].label+' · '+TRACK[r.track].label+' · '+r.e.kind+' · '+tm(r.d)+
      ((ST.prog[r.id]&&ST.prog[r.id].note)?' · '+ST.prog[r.id].note:'')+(r.e.note?' · '+r.e.note:'')]);});
  return rows.map(function(x){return x.map(cc).join(',');}).join('\r\n');
}
function ics(){
  var L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//EAOS Calendar//EN','CALSCALE:GREGORIAN'];
  shown().forEach(function(r){
    L.push('BEGIN:VEVENT','UID:'+r.id+'@eaos-calendar','DTSTART;VALUE=DATE:'+r.d.replace(/-/g,''),
      'DTEND;VALUE=DATE:'+ad(r.end,1).replace(/-/g,''),
      'SUMMARY:'+String(r.e.t).replace(/[,;\\]/g,' '),
      'DESCRIPTION:'+(P.SILOS[r.silo].label+' / '+TRACK[r.track].label+' / '+r.e.kind+' / '+tm(r.d)).replace(/[,;\\]/g,' '),
      'END:VEVENT');});
  L.push('END:VCALENDAR');return L.join('\r\n');
}
function buildMd(){
  var o=['# EAOS Calendar','','**'+P.TIME_COAS[ST.time].label+'** · '+P.DEGREE_COAS[ST.degree].label+
    '  \nSkillBridge '+dtg(ANCH.sbStart)+'–'+dtg(ANCH.sbEnd)+' · terminal leave from '+dtg(ANCH.leaveStart)+
    ' · **EAOS '+dtg(ANCH.dos)+'** · school '+dtg(P.SCHOOL_START),''];
  var cf=conflicts();
  if(cf.length){o.push('## Conflicts','');cf.forEach(function(c){o.push('- '+c.text.replace(/<\/?b>/g,'**'));});o.push('');}
  var by={};shown().forEach(function(r){(by[mk(r.d)]=by[mk(r.d)]||[]).push(r);});
  Object.keys(by).sort().forEach(function(k){
    o.push('## '+ml(k),'');
    by[k].forEach(function(r){o.push('- ['+(r.st==='done'?'x':' ')+'] `'+dtg(r.d)+'` **'+r.e.t+'** — _'+
      P.SILOS[r.silo].label+' / '+TRACK[r.track].label+'_'+(r.e.kind!=='task'?' `'+r.e.kind+'`':''));});
    o.push('');});
  return o.join('\n');
}
function save(name,data,label){
  if(dl){dl.save({filename:name,data:data}).then(function(){toast(label+' saved.');},
    function(e){if(e&&e.code==='declined')return;fallbackSave(name,data,label);});}
  else fallbackSave(name,data,label);
}
function fallbackSave(name,data,label){
  try{
    var b=new Blob([data],{type:'text/plain'}), u=URL.createObjectURL(b), a=document.createElement('a');
    a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(function(){URL.revokeObjectURL(u);},2000);toast(label+' downloaded.');
  }catch(e){toast('This view cannot save files. Use the deployed site instead.');}
}

/* ---------------- chrome ---------------- */
function banner(kind,msg){$('banner').innerHTML=msg?'<div class="banner'+(kind==='warn'?' warn':'')+'">'+esc(msg)+'</div>':'';}
var tT=null;
function toast(m){var el=document.querySelector('.toast');
  if(!el){el=document.createElement('div');el.className='toast';document.body.appendChild(el);}
  el.textContent=m;clearTimeout(tT);tT=setTimeout(function(){el.remove();},3000);}
function render(){recomputeAnchors();renderHead();renderChips();renderLoad();
  if(ST.view==='cal')renderCal();else if(ST.view==='plan')renderPlan();else renderList();}

function jumpTo(id){
  var R=resolved(),r=null;R.forEach(function(x){if(x.id===id)r=x;});
  if(!r)return;
  if(ST.view==='cal'){var s=$('cal-'+mk(r.d));if(s)s.scrollIntoView({block:'center',behavior:'smooth'});}
  openEvent(id);
}

/* ---------------- wiring ---------------- */
function wire(){
  document.addEventListener('click',function(ev){
    var el;
    if((el=ev.target.closest('[data-coa-time]'))){ST.time=el.dataset.coaTime;persist();render();return;}
    if((el=ev.target.closest('[data-coa-deg]'))){ST.degree=el.dataset.coaDeg;persist();render();return;}
    if((el=ev.target.closest('[data-silo]'))){var s=el.dataset.silo;
      if(ST.silos[s]&&ST.silos.pro&&ST.silos.per){ST.silos.pro=(s==='pro');ST.silos.per=(s==='per');}
      else{ST.silos[s]=!ST.silos[s];if(!ST.silos.pro&&!ST.silos.per){ST.silos.pro=ST.silos.per=true;}}
      render();return;}
    if((el=ev.target.closest('[data-track]'))){var k=el.dataset.track;
      var sib=P.TRACKS.filter(function(x){return ST.silos[x.silo];});
      var onNow=sib.filter(function(x){return ST.tracks[x.id];});
      if(ST.tracks[k]&&onNow.length===sib.length){sib.forEach(function(x){ST.tracks[x.id]=(x.id===k);});}
      else{ST.tracks[k]=!ST.tracks[k];if(!sib.some(function(x){return ST.tracks[x.id];}))sib.forEach(function(x){ST.tracks[x.id]=true;});}
      render();return;}
    if((el=ev.target.closest('[id^="tab-"]'))){ST.view=el.id.slice(4);render();return;}
    if((el=ev.target.closest('[data-jump]'))){jumpTo(el.dataset.jump);return;}
    if((el=ev.target.closest('[data-day]'))){openDay(el.dataset.day);return;}
    if((el=ev.target.closest('.pt[data-ev]'))){openEvent(el.dataset.ev);return;}
    if((el=ev.target.closest('[data-act=cycle]'))){var li=ev.target.closest('[data-ev]');if(li)cycle(li.dataset.ev);return;}
    if((el=ev.target.closest('[data-act=open]'))){var li2=ev.target.closest('[data-ev]');if(li2)openEvent(li2.dataset.ev);return;}
    if((el=ev.target.closest('[data-set-status]'))&&ST.sel){var v=el.dataset.setStatus;
      setProg(ST.sel,{status:v==='todo'?null:v});openEvent(ST.sel);return;}
    if(ev.target.id==='dUnpin'&&ST.sel){setProg(ST.sel,{date:null});openEvent(ST.sel);return;}
    if(ev.target.id==='dDel'&&ST.sel){delCustom(ST.sel);return;}
    if(ev.target.id==='nAdd'){
      var tt=($('nTitle')||{}).value, dd=($('nDate')||{}).value;
      if(!tt||!tt.trim()){toast('Give the milestone a name.');return;}
      if(!ok(dd)){toast('Pick a date.');return;}
      var nid=addCustom({t:tt.trim(),date:dd,track:$('nTrack').value,kind:$('nKind').value});
      openEvent(nid);return;}
    if(ev.target.id==='scrim'||ev.target.closest('.dclose')){showDrawer(false);return;}
    if(ev.target.id==='btnAdd'){openAdd();return;}
    if(ev.target.id==='btnCsv'){save('eaos-calendar.csv',buildCsv(),'Calendar CSV');return;}
    if(ev.target.id==='btnIcs'){save('eaos-calendar.ics',ics(),'Calendar file');return;}
    if(ev.target.id==='btnMd'){save('eaos-calendar.md',buildMd(),'Plan');return;}
    if(ev.target.id==='btnTheme'){
      var r=document.documentElement, cur=r.getAttribute('data-theme');
      var dark=cur?cur==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;
      r.setAttribute('data-theme',dark?'light':'dark');
      try{localStorage.setItem('eaos-calendar.theme',dark?'light':'dark');}catch(e){}return;}
    if(ev.target.id==='btnNow'){var s2=$('cal-'+mk(TODAY));if(s2)s2.scrollIntoView({block:'start',behavior:'smooth'});return;}
    if(ev.target.id==='btnDos'){if(ST.view==='cal'){var s3=$('cal-'+mk(ANCH.dos));if(s3)s3.scrollIntoView({block:'start',behavior:'smooth'});}else jumpTo('dos');return;}
  });
  document.addEventListener('change',function(ev){
    if(ev.target.id==='dDate'&&ST.sel){var v=ev.target.value;
      if(ok(v)){setProg(ST.sel,{date:v});openEvent(ST.sel);}return;}
    if(ev.target.id==='hideDone'){ST.hideDone=ev.target.checked;render();}
  });
  document.addEventListener('input',function(ev){
    if(ev.target.id==='q'){var v=ev.target.value;clearTimeout(window.__qt);
      window.__qt=setTimeout(function(){ST.q=v;render();},150);}
  });
  document.addEventListener('blur',function(ev){
    if(ev.target&&ev.target.id==='dNote'&&ST.sel)setProg(ST.sel,{note:ev.target.value||null});
  },true);
  var lh=$('load');
  if(lh){
    lh.addEventListener('pointermove',function(e){
      if(!LOADWK)return;
      var svg=lh.querySelector('svg'); if(!svg)return;
      var rc=svg.getBoundingClientRect(); if(!rc.width)return;
      var fr=Math.max(0,Math.min(1,(e.clientX-rc.left)/rc.width));
      var wk=Math.round(fr*(LOADWK.weeks-1));
      var sc=svg.querySelector('#scrub');
      if(sc){var xx=LOADWK.weeks<2?0:(wk/(LOADWK.weeks-1))*LOADW;
        sc.setAttribute('x1',xx);sc.setAttribute('x2',xx);sc.setAttribute('opacity','.6');}
      loadReadout(wk);
    });
    lh.addEventListener('pointerleave',function(){
      var sc=lh.querySelector('#scrub'); if(sc)sc.setAttribute('opacity','0');
      loadReadout(null);
    });
  }
  document.addEventListener('keydown',function(ev){
    if(ev.key==='Escape'){showDrawer(false);return;}
    if(ev.key==='Enter'&&ev.target.id==='nTitle'){ev.preventDefault();var b=$('nAdd');if(b)b.click();}
  });
}

/* ---------------- boot ---------------- */
function boot(){
  try{var th=localStorage.getItem('eaos-calendar.theme');if(th)document.documentElement.setAttribute('data-theme',th);}catch(e){}
  reindex();recomputeAnchors();wire();
  applyLoaded(lsRead());
  reindex();render();
  if(window.claude&&window.claude.use){
    var timer=setTimeout(function(){banner('info','Still reaching the saved plan — what is shown may be out of date.');},10000);
    window.claude.use('db').then(function(d){
      clearTimeout(timer);
      if(!d){ST.mode='local';banner('info','Signed out, so this plan is saved in this browser only.');return;}
      db=d;ST.mode='db';
      db.doc('plan/state').onSnapshot(function(sn){
        if(sn.exists){applyLoaded(sn.data());reindex();render();}
        banner(null,'');
      },function(e){banner('warn','The saved plan could not be reached ('+(e&&e.code||'error')+').');});
    },function(){clearTimeout(timer);ST.mode='local';});
    window.claude.use('downloads').then(function(d){dl=d;},function(){});
  }else{ST.mode='local';}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
