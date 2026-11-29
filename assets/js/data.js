/* Transition Ops — plan data.
   Dates are ISO (UTC-safe strings). An event is either:
     fixed: 'YYYY-MM-DD'                  a hard calendar date
     rel:   {ref:'dos', days:-180}        offset from a COA-derived anchor
   Anchor refs: sbStart, sbEnd, leaveStart, dos, schoolStart, gre
   coa.time   — only under these timeline COAs (omit = all)
   coa.degree — only under these degree COAs (omit = all)
   parent     — the anchor this task backplans into (drives the Backplan view)
   kind       — anchor | task | gate
*/
window.PLAN = (function () {

  /* ---- Timeline courses of action: SkillBridge start x length, + 60 days terminal leave ---- */
  var TIME_COAS = {
    A: { id:'A', label:'COA A', sbStart:'2028-01-03', sbDays:90,  leaveDays:60,
         blurb:'SkillBridge 01JAN28, 90 days, then 60 days terminal leave. Earliest EAOS, most runway before school.' },
    B: { id:'B', label:'COA B', sbStart:'2028-01-03', sbDays:120, leaveDays:60,
         blurb:'SkillBridge 01JAN28, 120 days, then 60 days terminal leave. Longest industry runway.' },
    C: { id:'C', label:'COA C', sbStart:'2028-02-01', sbDays:90,  leaveDays:60,
         blurb:'SkillBridge 01FEB28, 90 days, then 60 days terminal leave. One month more to prepare the packet.' },
    D: { id:'D', label:'COA D', sbStart:'2028-02-01', sbDays:120, leaveDays:60,
         blurb:'SkillBridge 01FEB28, 120 days, then 60 days terminal leave. Latest EAOS, tightest run into AUG28.' }
  };

  var DEGREE_COAS = {
    mba:   { id:'mba',   label:'MBA',        blurb:'GRE or GMAT. Round 1 early SEP27 is the strongest round; Round 2 early JAN28 is the fallback.' },
    jd:    { id:'jd',    label:'JD',         blurb:'LSAT or GRE. Rolling admission rewards an OCT27 submit, well before the stated deadlines.' },
    joint: { id:'joint', label:'JD/MBA',     blurb:'Both applications in one cycle, usually both schools’ earliest rounds. Highest workload through autumn 27.' }
  };

  var SILOS = {
    pro: { id:'pro', label:'Professional' },
    per: { id:'per', label:'Personal' }
  };

  /* Cool family = Professional. Warm family = Personal. */
  var TRACKS = [
    { id:'grad',    silo:'pro', label:'Graduate school',  short:'Grad' },
    { id:'career',  silo:'pro', label:'Career & network', short:'Career' },
    { id:'sb',      silo:'pro', label:'SkillBridge',      short:'SkillBridge' },
    { id:'admin',   silo:'pro', label:'Separation admin',  short:'Admin' },
    { id:'health',  silo:'per', label:'Health & NICoE',   short:'Health' },
    { id:'va',      silo:'per', label:'VA claim',         short:'VA' },
    { id:'family',  silo:'per', label:'Family & move',    short:'Family' },
    { id:'finance', silo:'per', label:'Financial runway', short:'Finance' }
  ];

  var SCHOOL_START = '2028-08-21';
  var GRE_NLT = '2027-03-31';

  /* ---- Phase bands: painted behind the calendar and the backplan ---- */
  var PHASES = [
    { id:'ph-gre',   label:'GRE preparation',  track:'grad',   from:{fixed:'2027-01-04'}, to:{fixed:'2027-03-27'} },
    { id:'ph-apps',  label:'Application season', track:'grad', from:{fixed:'2027-09-01'}, to:{fixed:'2028-01-31'} },
    { id:'ph-nicoe', label:'NICoE IOP',        track:'health', from:{fixed:'2027-06-07'}, to:{fixed:'2027-07-02'} },
    { id:'ph-net',   label:'Networking cadence', track:'career', from:{fixed:'2027-03-01'}, to:{rel:{ref:'dos',days:0}} },
    { id:'ph-sb',    label:'SkillBridge',      track:'sb',     from:{rel:{ref:'sbStart',days:0}}, to:{rel:{ref:'sbEnd',days:0}} },
    { id:'ph-leave', label:'Terminal leave',   track:'admin',  from:{rel:{ref:'leaveStart',days:0}}, to:{rel:{ref:'dos',days:0}} },
    { id:'ph-school',label:'Graduate school',  track:'grad',   from:{fixed:SCHOOL_START}, to:{fixed:'2028-12-20'} }
  ];

  var E = [];
  function ev(o){ E.push(o); return o; }

  /* ============ PROFESSIONAL / GRADUATE SCHOOL ============ */
  ev({id:'grad-decide', t:'Decide the course of action: MBA, JD, or joint degree', track:'grad', kind:'gate', fixed:'2026-12-14',
      note:'Drives which test, which recommenders, and which deadline set everything else hangs on.'});
  ev({id:'gre-diag',  t:'Diagnostic GRE under test conditions', track:'grad', kind:'task', rel:{ref:'gre',days:-82}, parent:'gre-exam'});
  ev({id:'gre-plan',  t:'Lock a 12-week GRE study plan and materials', track:'grad', kind:'task', rel:{ref:'gre',days:-77}, parent:'gre-exam'});
  ev({id:'gre-reg',   t:'Register for the GRE date — seats at good centres go early', track:'grad', kind:'task', rel:{ref:'gre',days:-70}, parent:'gre-exam'});
  ev({id:'gre-block', t:'Study blocks begin — 10 hours a week, calendared', track:'grad', kind:'task', rel:{ref:'gre',days:-63}, parent:'gre-exam'});
  ev({id:'gre-pt1',   t:'Full practice test 1 — benchmark', track:'grad', kind:'task', rel:{ref:'gre',days:-42}, parent:'gre-exam'});
  ev({id:'gre-pt2',   t:'Full practice test 2', track:'grad', kind:'task', rel:{ref:'gre',days:-21}, parent:'gre-exam'});
  ev({id:'gre-pt3',   t:'Full practice test 3 — final calibration', track:'grad', kind:'task', rel:{ref:'gre',days:-7}, parent:'gre-exam'});
  ev({id:'gre-exam',  t:'GRE — official test date', track:'grad', kind:'anchor', fixed:'2027-03-27',
      note:'Hard ceiling: not later than 31MAR27. Sitting on the 27th leaves a 21-day retake inside the window if the score misses target.'});
  ev({id:'gre-score', t:'GRE scores released (10–15 days)', track:'grad', kind:'task', rel:{ref:'gre',days:12}, parent:'gre-exam'});
  ev({id:'gre-retake',t:'Retake window opens (21-day rule, 5 sittings a year)', track:'grad', kind:'task', rel:{ref:'gre',days:21}, parent:'gre-exam'});
  ev({id:'lsat-decide',t:'LSAT or GRE for law schools — decide', track:'grad', kind:'gate', fixed:'2027-02-15', coa:{degree:['jd','joint']},
      note:'Most ABA law schools now accept the GRE, but the LSAT still carries more weight in scholarship models at many of them. Check each target school.'});
  ev({id:'lsat-prep', t:'LSAT preparation begins (if LSAT path)', track:'grad', kind:'task', fixed:'2027-02-22', coa:{degree:['jd','joint']}, parent:'lsat-exam'});
  ev({id:'lsat-exam', t:'LSAT — June administration (confirm 2027 date)', track:'grad', kind:'anchor', fixed:'2027-06-14', coa:{degree:['jd','joint']},
      note:'LSAC publishes test dates about a year out. Confirm the June 2027 administration and keep the August sitting as backup.'});
  ev({id:'school-list',t:'Target school list locked — 12 to 15 programmes', track:'grad', kind:'anchor', fixed:'2027-04-15'});
  ev({id:'lsac',      t:'LSAC account and CAS registration; transcripts requested', track:'grad', kind:'task', fixed:'2027-05-03', coa:{degree:['jd','joint']}});
  ev({id:'certs',     t:'Pick one or two industry certifications and book the exams', track:'career', kind:'task', fixed:'2027-05-24'});
  ev({id:'rec-ask',   t:'Recommenders identified and asked — three, with a fourth in reserve', track:'grad', kind:'anchor', fixed:'2027-06-01'});
  ev({id:'essay-1',   t:'Essay drafting begins — core personal statement', track:'grad', kind:'task', fixed:'2027-06-21'});
  ev({id:'rec-brief', t:'Recommender brief packets delivered', track:'grad', kind:'task', fixed:'2027-07-06'});
  ev({id:'transcripts',t:'Official transcripts and JST ordered', track:'grad', kind:'task', fixed:'2027-07-12'});
  ev({id:'essay-review',t:'Essay review cycle 2 — outside reader', track:'grad', kind:'task', fixed:'2027-08-02'});
  ev({id:'joint-coord',t:'Joint degree — align both admissions offices and both deadline sets', track:'grad', kind:'gate', fixed:'2027-08-16', coa:{degree:['joint']},
      note:'Joint JD/MBA usually means two complete applications in one cycle, often to the earliest round at each school.'});
  ev({id:'jd-open',   t:'Law school applications open (rolling)', track:'grad', kind:'anchor', fixed:'2027-09-01', coa:{degree:['jd','joint']}});
  ev({id:'mba-r1',    t:'MBA Round 1 deadlines — confirm each school', track:'grad', kind:'anchor', fixed:'2027-09-08', coa:{degree:['mba','joint']},
      note:'Top programmes cluster Round 1 in a three-week window in early September. Fall 2028 dates publish around mid-2027 — treat this as a placeholder until then.'});
  ev({id:'interview-prep',t:'Interview preparation — mock interviews, STAR stories', track:'grad', kind:'task', fixed:'2027-10-04'});
  ev({id:'jd-submit', t:'Law applications submitted — rolling admission rewards early', track:'grad', kind:'anchor', fixed:'2027-10-15', coa:{degree:['jd','joint']}});
  ev({id:'mba-r1-int',t:'MBA Round 1 interview invitations and interviews', track:'grad', kind:'task', fixed:'2027-10-25', coa:{degree:['mba','joint']}});
  ev({id:'jd-int',    t:'Law school interviews and group evaluations', track:'grad', kind:'task', fixed:'2027-11-29', coa:{degree:['jd','joint']}});
  ev({id:'mba-r1-dec',t:'MBA Round 1 decisions', track:'grad', kind:'anchor', fixed:'2027-12-15', coa:{degree:['mba','joint']}});
  ev({id:'mba-r2',    t:'MBA Round 2 deadlines — second wave', track:'grad', kind:'anchor', fixed:'2028-01-05', coa:{degree:['mba','joint']}});
  ev({id:'jd-dec',    t:'Law decisions and scholarship offers roll in', track:'grad', kind:'anchor', fixed:'2028-01-17', coa:{degree:['jd','joint']}});
  ev({id:'aid',       t:'Financial aid, Yellow Ribbon and GI Bill paperwork to schools', track:'grad', kind:'task', fixed:'2028-02-14'});
  ev({id:'admit-wknd',t:'Admitted students weekends and campus visits', track:'grad', kind:'task', fixed:'2028-03-20'});
  ev({id:'deposit',   t:'Seat deposit paid; decline the rest', track:'grad', kind:'anchor', fixed:'2028-04-17'});
  ev({id:'gi-cert',   t:'VA education benefit certified with the school (VA Form 22-1990)', track:'grad', kind:'task', rel:{ref:'dos',days:-45}});
  ev({id:'school-start',t:'Graduate school begins', track:'grad', kind:'anchor', fixed:SCHOOL_START});

  /* ============ PROFESSIONAL / CAREER ============ */
  ev({id:'sacc-pick', t:'Choose a primary and an alternate SACC; register', track:'career', kind:'gate', fixed:'2027-01-11',
      note:'Four 2027 conferences. Atlanta is the earliest look, DC the best fit if you are still in uniform, San Diego and DFW the fallbacks closer to SkillBridge.'});
  ev({id:'sacc-atl',  t:'SACC Atlanta — 04–05 FEB 27', track:'career', kind:'anchor', fixed:'2027-02-04', span:2,
      note:'Georgia International Convention Center, College Park GA. Confirm on sacc-jobfair.com before booking travel.'});
  ev({id:'sacc-dc',   t:'SACC Washington DC — 06–07 MAY 27', track:'career', kind:'anchor', fixed:'2027-05-06', span:2,
      note:'Hyatt Regency Crystal City. Closest to the National Capital Region, so cheapest to attend if NICoE puts you at Walter Reed.'});
  ev({id:'sacc-sd',   t:'SACC San Diego — 05–06 AUG 27', track:'career', kind:'anchor', fixed:'2027-08-05', span:2,
      note:'Manchester Grand Hyatt.'});
  ev({id:'sacc-dfw',  t:'SACC Denton / DFW — 21–22 OCT 27', track:'career', kind:'anchor', fixed:'2027-10-21', span:2,
      note:'Embassy Suites Denton Convention Center. Lands in the middle of application season — weigh against essay deadlines.'});
  ev({id:'resume-v1', t:'Resume v1 — civilian translation of the record', track:'career', kind:'anchor', fixed:'2027-01-18'});
  ev({id:'interview-kit',t:'Interview kit — suit, headshot, cards', track:'career', kind:'task', fixed:'2027-01-25'});
  ev({id:'linkedin',  t:'LinkedIn rebuilt — headline, about, experience', track:'career', kind:'task', fixed:'2027-02-01'});
  ev({id:'net-start', t:'Networking cadence starts — five informational interviews a month', track:'career', kind:'anchor', fixed:'2027-03-01'});
  ev({id:'resume-v2', t:'Resume v2 — tailored to the target industry', track:'career', kind:'task', fixed:'2027-04-05'});
  ev({id:'net-mentors',t:'Three transition mentors named — two industry, one academia', track:'career', kind:'task', fixed:'2027-04-26'});
  ev({id:'resume-final',t:'Resume final — one page, LinkedIn aligned', track:'career', kind:'anchor', fixed:'2027-08-23'});
  ev({id:'net-alumni',t:'Alumni outreach — target-school alumni in the target industry', track:'career', kind:'task', fixed:'2027-09-13'});
  ev({id:'mock-board',t:'Mock board with the mentor panel', track:'career', kind:'task', fixed:'2027-11-08'});
  ev({id:'apply-jobs',t:'Apply in earnest — allow a three to four month hiring cycle', track:'career', kind:'anchor', rel:{ref:'dos',days:-150}});
  ev({id:'offer',     t:'Offer negotiated; start date respects terminal leave', track:'career', kind:'anchor', rel:{ref:'dos',days:-75}});

  /* ============ PROFESSIONAL / SKILLBRIDGE ============ */
  ev({id:'sb-research',t:'SkillBridge research — shortlist five programmes', track:'sb', kind:'task', rel:{ref:'sbStart',days:-270}, parent:'sb-start'});
  ev({id:'sb-cmd',    t:'Sensing session with the chain of command', track:'sb', kind:'task', rel:{ref:'sbStart',days:-240}, parent:'sb-start'});
  ev({id:'sb-apply',  t:'SkillBridge applications submitted', track:'sb', kind:'task', rel:{ref:'sbStart',days:-180}, parent:'sb-start'});
  ev({id:'sb-packet', t:'Packet to the approval authority (ETP if required)', track:'sb', kind:'task', rel:{ref:'sbStart',days:-150}, parent:'sb-start'});
  ev({id:'sb-approve',t:'SkillBridge approved and orders in hand', track:'sb', kind:'gate', rel:{ref:'sbStart',days:-60}, parent:'sb-start'});
  ev({id:'sb-start',  t:'SkillBridge begins', track:'sb', kind:'anchor', rel:{ref:'sbStart',days:0}});
  ev({id:'sb-mid',    t:'SkillBridge mid-point — is this converting to an offer?', track:'sb', kind:'task', rel:{ref:'sbStart',days:45}});
  ev({id:'sb-end',    t:'SkillBridge ends', track:'sb', kind:'anchor', rel:{ref:'sbEnd',days:0}});

  /* ============ PROFESSIONAL / SEPARATION ADMIN ============ */
  ev({id:'ret-decision',t:'Separation or retirement decision locked', track:'admin', kind:'gate', fixed:'2026-12-07'});
  ev({id:'ret-packet',t:'Retirement packet submitted through the chain of command', track:'admin', kind:'anchor', fixed:'2027-01-05'});
  ev({id:'preseps',   t:'Pre-separation counselling (mandatory, not later than 365 days prior)', track:'admin', kind:'gate', rel:{ref:'dos',days:-365}});
  ev({id:'tap-core',  t:'TAP core curriculum — DOL workshop and VA brief', track:'admin', kind:'task', rel:{ref:'dos',days:-330}});
  ev({id:'tap-track', t:'TAP track elected — education track', track:'admin', kind:'task', rel:{ref:'dos',days:-300}});
  ev({id:'leave-plan',t:'Terminal leave and permissive TDY plan agreed in writing', track:'admin', kind:'gate', rel:{ref:'sbStart',days:-90}});
  ev({id:'outproc',   t:'Out-processing checklist opened', track:'admin', kind:'task', rel:{ref:'dos',days:-100}});
  ev({id:'ret-ceremony',t:'Retirement ceremony and unit farewell', track:'admin', kind:'anchor', rel:{ref:'dos',days:-45}});
  ev({id:'clearing',  t:'Clearing appointments — gear, housing, finance', track:'admin', kind:'task', rel:{ref:'dos',days:-30}});
  ev({id:'ids',       t:'ID cards — DD Form 1172-2', track:'admin', kind:'task', rel:{ref:'dos',days:-21}});
  ev({id:'leave-start',t:'Terminal leave begins', track:'admin', kind:'anchor', rel:{ref:'leaveStart',days:0}});
  ev({id:'dd214',     t:'DD-214 reviewed block by block before signing', track:'admin', kind:'gate', rel:{ref:'dos',days:-2}});
  ev({id:'dos',       t:'EAOS — END OF ACTIVE OBLIGATED SERVICE', track:'admin', kind:'anchor', rel:{ref:'dos',days:0}});
  ev({id:'dd214-rec', t:'DD-214 recorded with the county; VA.gov account created', track:'admin', kind:'task', rel:{ref:'dos',days:5}});

  /* ============ PERSONAL / HEALTH & NICoE ============ */
  ev({id:'nicoe-gate',t:'GATE — NICoE IOP needs 12 months left on active duty at referral', track:'health', kind:'gate', fixed:'2027-02-01',
      note:'Published NICoE criteria for the four-week Intensive Outpatient Program: active duty, documented mild or moderate TBI with associated psychological health conditions, at least six months post-injury, and twelve months remaining on active duty from the date the referral is submitted. Confirm current criteria on health.mil before the PCM appointment.'});
  ev({id:'nicoe-pcm', t:'PCM appointment — request the NICoE IOP referral', track:'health', kind:'task', fixed:'2027-02-08', parent:'nicoe-iop'});
  ev({id:'nicoe-refer',t:'Referral submitted by the provider', track:'health', kind:'gate', fixed:'2027-02-22', parent:'nicoe-iop'});
  ev({id:'nicoe-records',t:'Records package assembled — imaging, neuro, behavioural health notes', track:'health', kind:'task', fixed:'2027-03-08', parent:'nicoe-iop'});
  ev({id:'nicoe-sched',t:'NICoE scheduling call — confirm the four-week block', track:'health', kind:'task', fixed:'2027-04-05', parent:'nicoe-iop'});
  ev({id:'nicoe-orders',t:'TDY orders and lodging arranged', track:'health', kind:'task', fixed:'2027-05-03', parent:'nicoe-iop'});
  ev({id:'nicoe-iop', t:'NICoE IOP — four-week intensive (PRIMARY: June)', track:'health', kind:'anchor', fixed:'2027-06-07', span:26,
      note:'Primary window. Four weeks at Walter Reed. Holds the whole June block — nothing else professional should be scheduled inside it.'});
  ev({id:'nicoe-alt', t:'NICoE IOP — alternate block (July)', track:'health', kind:'anchor', fixed:'2027-07-06', span:25,
      note:'Fallback if the June block does not come through. Pushes against the August SACC and the start of essay season.'});
  ev({id:'nicoe-follow',t:'Follow-on care plan — local providers briefed', track:'health', kind:'task', fixed:'2027-08-02'});
  ev({id:'nicoe-90',  t:'NICoE 90-day follow-up', track:'health', kind:'task', fixed:'2027-10-04'});

  /* ============ PERSONAL / VA CLAIM ============ */
  ev({id:'va-records',t:'Complete medical and dental records requested; symptom log started', track:'va', kind:'anchor', fixed:'2027-01-11'});
  ev({id:'va-vso',    t:'VSO or accredited representative engaged', track:'va', kind:'task', fixed:'2027-03-15'});
  ev({id:'va-intent', t:'Intent to File submitted — locks the effective date', track:'va', kind:'gate', fixed:'2027-09-06',
      note:'An Intent to File preserves the effective date for back pay for up to a year while the evidence is assembled.'});
  ev({id:'va-evidence',t:'Evidence package — DBQs, buddy statements, private records', track:'va', kind:'task', rel:{ref:'dos',days:-220}, parent:'va-bdd'});
  ev({id:'sha',       t:'Separation Health Assessment scheduled', track:'va', kind:'task', rel:{ref:'dos',days:-210}, parent:'va-bdd'});
  ev({id:'va-bdd',    t:'VA claim filed under BDD — window opens at 180 days', track:'va', kind:'anchor', rel:{ref:'dos',days:-180}});
  ev({id:'va-cp',     t:'VA C&P examinations', track:'va', kind:'task', rel:{ref:'dos',days:-150}});
  ev({id:'va-dental', t:'Final dental exam and Class 1 clearance', track:'va', kind:'task', rel:{ref:'dos',days:-135}});
  ev({id:'va-bdd-close',t:'BDD filing window closes at 90 days — after this it is a standard claim', track:'va', kind:'gate', rel:{ref:'dos',days:-90}});
  ev({id:'va-health', t:'Enrol in VA health care (VA Form 10-10EZ)', track:'va', kind:'task', rel:{ref:'dos',days:14}});
  ev({id:'chcbp',     t:'TRICARE — confirm TAMP, decide on CHCBP (60-day window)', track:'va', kind:'gate', rel:{ref:'dos',days:30}});
  ev({id:'va-rating', t:'VA rating decision expected', track:'va', kind:'anchor', rel:{ref:'dos',days:45}});

  /* ============ PERSONAL / FAMILY & MOVE ============ */
  ev({id:'loc-shortlist',t:'Location shortlist tied to the school list', track:'family', kind:'task', fixed:'2027-04-19'});
  ev({id:'loc-recon', t:'Recon trip — target city housing and schools', track:'family', kind:'task', fixed:'2027-11-01'});
  ev({id:'spouse-emp',t:'Spouse employment search in the target market', track:'family', kind:'task', fixed:'2028-02-07'});
  ev({id:'hhg-counsel',t:'Transportation counselling (DPS)', track:'family', kind:'task', rel:{ref:'dos',days:-150}});
  ev({id:'hhg-book',  t:'Household goods move booked', track:'family', kind:'anchor', rel:{ref:'dos',days:-120}});
  ev({id:'housing',   t:'Housing decision — buy or rent near campus', track:'family', kind:'gate', fixed:'2028-04-24'});
  ev({id:'school-enrol',t:'Family school enrolment and childcare', track:'family', kind:'task', fixed:'2028-05-15'});
  ev({id:'move-exec', t:'Final move executed', track:'family', kind:'anchor', rel:{ref:'dos',days:-14}});
  ev({id:'move-entitle',t:'Final move entitlement expires — one year from EAOS', track:'family', kind:'gate', rel:{ref:'dos',days:365}});

  /* ============ PERSONAL / FINANCIAL RUNWAY ============ */
  ev({id:'fin-baseline',t:'Financial baseline — net worth, burn rate, runway in months', track:'finance', kind:'anchor', fixed:'2026-12-14'});
  ev({id:'save-plan', t:'Savings plan set — 12-month runway target', track:'finance', kind:'anchor', fixed:'2027-01-04'});
  ev({id:'save-auto', t:'Transfers automated — pay yourself first', track:'finance', kind:'task', fixed:'2027-02-01'});
  ev({id:'save-q1-27',t:'Savings checkpoint — Q1 FY27', track:'finance', kind:'task', fixed:'2027-03-29'});
  ev({id:'save-q2-27',t:'Savings checkpoint — Q2 FY27', track:'finance', kind:'task', fixed:'2027-06-28'});
  ev({id:'tuition',   t:'Cost-of-attendance model against GI Bill and Yellow Ribbon', track:'finance', kind:'anchor', fixed:'2027-08-09'});
  ev({id:'save-q3-27',t:'Savings checkpoint — Q3 FY27', track:'finance', kind:'task', fixed:'2027-09-27'});
  ev({id:'save-q4-27',t:'Savings checkpoint — Q4 FY27', track:'finance', kind:'task', fixed:'2027-12-27'});
  ev({id:'save-q1-28',t:'Savings checkpoint — Q1 FY28', track:'finance', kind:'task', fixed:'2028-03-27'});
  ev({id:'tsp',       t:'TSP decision — leave, roll over, or rebalance', track:'finance', kind:'gate', rel:{ref:'dos',days:-115}});
  ev({id:'vgli',      t:'SGLI to VGLI — 240-day no-health-questions window', track:'finance', kind:'gate', rel:{ref:'dos',days:-105}});
  ev({id:'final-pay', t:'Final pay audit — leave sell-back, travel claims, debts', track:'finance', kind:'task', rel:{ref:'dos',days:-45}});
  ev({id:'ret-pay',   t:'Retired pay and myPay set up with DFAS', track:'finance', kind:'task', rel:{ref:'dos',days:30}});
  ev({id:'budget-school',t:'Student budget live — benefit, savings and loan cash flow', track:'finance', kind:'anchor', fixed:'2028-07-10'});

  return { TIME_COAS:TIME_COAS, DEGREE_COAS:DEGREE_COAS, SILOS:SILOS, TRACKS:TRACKS,
           PHASES:PHASES, EVENTS:E, SCHOOL_START:SCHOOL_START, GRE_NLT:GRE_NLT };
})();
