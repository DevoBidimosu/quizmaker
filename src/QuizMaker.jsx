// ============================================================
// QuizMaker.jsx  —  v36
// Root component: all state, keyboard handler, mode routing
// ============================================================
// ── IMPR-O: play-state reducer ─────────────────────────────
// IMPR-T: lastAnswered flag — set on last-question submit so user sees answer feedback
//         before results screen. NEXT_Q finalizes when lastAnswered is true.
const PLAY_INIT={playOrder:null,playIndex:0,chosen:null,answers:[],playDone:false,lastAnswered:false,optionMap:null,streak:0,timeLeft:0,elapsedMs:0};
function playReducer(state,action){
  switch(action.type){
    case"LAUNCH":return{...PLAY_INIT,playOrder:action.order,optionMap:action.oMap,timeLeft:action.timeLimit};
    case"SET_CHOSEN":return{...state,chosen:action.value};
    case"TOGGLE_CHOSEN":{
      const cur=Array.isArray(state.chosen)?state.chosen:[];
      const v=action.value;
      const next=cur.includes(v)?cur.filter(x=>x!==v):[...cur,v];
      return{...state,chosen:next.length?next:[]};
    }
    case"ANSWER":{const na=[...state.answers,action.entry];const ns=action.correct?state.streak+1:0;
      if(action.last)return{...state,answers:na,streak:ns,chosen:null,elapsedMs:action.elapsed,lastAnswered:true};
      // Auto-advance playIndex so Enter submits and moves to next question atomically
      return{...state,answers:na,streak:ns,chosen:null,playIndex:state.playIndex+1};}
    case"TIMEOUT":{const na=[...state.answers,action.entry];
      if(action.last)return{...state,answers:na,streak:0,elapsedMs:action.elapsed,playDone:true};
      return{...state,answers:na,streak:0,chosen:null,playIndex:state.playIndex+1};}
    case"NEXT_Q":
      if(state.lastAnswered)return{...state,playDone:true,lastAnswered:false};
      return{...state,chosen:null,playIndex:state.playIndex+1};
    case"PREV_Q":
      if(state.playIndex<=0)return state;
      // Remove the previous question's answer so it becomes editable again
      return{...state,playIndex:state.playIndex-1,chosen:action.prevChosen??null,answers:state.answers.filter(a=>a.questionId!==action.prevQId)};
    case"SET_TIMELEFT":return{...state,timeLeft:action.value};
    default:return state;
  }
}
// ───────────────────────────────────────────────────────────
import { useState, useCallback, useEffect, useRef, useReducer, useMemo } from "react";
import {
  THEMES, DEFAULT_BINDS,
  initialDB, uid, dbid,
  LS_DB, LS_THEME, LS_UI, LS_LOG, LS_BINDS, LS_PLAY,
  lsGet, lsSet,
  LONE_MODIFIERS, keyStr, matchBind, formatKey,
  buildTryEntry, tryLogToJSON, tryLogToCSV,
  quizToMD, quizToTXT, quizToHTML, quizToCSV,
  mdToQuiz, txtToQuiz, htmlToQuiz, csvToQuiz,
  quizletToQuiz, googleFormsToQuiz, isGoogleFormsCSV,
  isExamReportFormat, examReportToQuiz,
  resultsToTXT, resultsToMD, resultsToJSON,
  CSV_TEMPLATE, globalCSS, makeS,
  quizToShareURL, quizFromShareURL,
} from "./quizmaker-data.js";
import { MatrixRain, Confetti } from "./quizmaker-canvas.jsx";
import { PlayMode } from "./quizmaker-play.jsx";
import {
  TryLogOverlay, DataManagerOverlay, StatsOverlay,
  LibraryPanel, ExportMenu, PrePlayOverlay,
  HelpOverlay, ThemeOverlay, KeybindsOverlay, Overlay,
  QuestionEditor, BulkPanel,
} from "./quizmaker-overlays.jsx";

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function QuizMaker() {
  const [themeKey, setThemeKeyRaw] = useState(()=>lsGet(LS_THEME)||(typeof window!=="undefined"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"glacier":"obsidian"));
  const setThemeKey = k=>{ setThemeKeyRaw(k); lsSet(LS_THEME,k); };
  const defaultUI = {textBright:1.0,mutedBright:1.0,accentBright:1.0,uiScale:1.0,borderOpacity:1.0,mxSpeed:1.0,mxDensity:1.0,mxOpacity:0.28,mxFontSize:13,mxColor:"green"};
  const [ui, setUiRaw] = useState(()=>({...defaultUI,...(lsGet(LS_UI)||{})}));
  const setUI = (k,v) => setUiRaw(s=>{ const n={...s,[k]:v}; lsSet(LS_UI,n); return n; });
  const resetUI  = () => { setUiRaw(defaultUI); lsSet(LS_UI,defaultUI); };
  const resetMx  = () => setUiRaw(s=>{ const n={...s,mxSpeed:1.0,mxDensity:1.0,mxOpacity:0.28,mxFontSize:13,mxColor:"green"}; lsSet(LS_UI,n); return n; });

  const T_base = THEMES[themeKey];
  const bri = (hex,m) => {
    if(!hex||hex.length<7||!hex.startsWith("#"))return hex;
    const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
    const clp=v=>Math.min(255,Math.round(v*m)).toString(16).padStart(2,"0");
    return "#"+clp(r)+clp(g)+clp(b);
  };
  const blendBorder=(hex,m)=>{
    if(!hex||hex.length<7)return hex;
    const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
    const br=parseInt(T_base.bg.slice(1,3),16),bg2=parseInt(T_base.bg.slice(3,5),16),bb=parseInt(T_base.bg.slice(5,7),16);
    const lerp=(a,b,t)=>Math.round(a+(b-a)*Math.max(0,1-t));
    const c=v=>v.toString(16).padStart(2,"0");
    return "#"+c(lerp(br,r,m))+c(lerp(bg2,g,m))+c(lerp(bb,b,m));
  };
  const T = {
    ...T_base,
    text:   bri(T_base.text,   ui.textBright),
    muted:  bri(T_base.muted,  ui.mutedBright),
    accent: bri(T_base.accent, ui.accentBright),
    dim:    bri(T_base.dim,    ui.accentBright),
    border: blendBorder(T_base.border, ui.borderOpacity),
  };

  // ── multi-quiz database (persisted) ─────────────────────────────────────────
  const [db, setDBRaw] = useState(()=>lsGet(LS_DB)||initialDB);
  const setDB = updater => setDBRaw(prev=>{ const next=typeof updater==="function"?updater(prev):updater; lsSet(LS_DB,next); return next; });
  const activeQuiz = db.quizzes.find(q=>q.id===db.activeId) || db.quizzes[0];
  const quiz = activeQuiz;
  const setQuiz = (updater) => setDB(d => ({
    ...d,
    quizzes: d.quizzes.map(q => q.id===d.activeId ? (typeof updater==="function"?updater(q):updater) : q)
  }));
  const openQuiz = (id) => {
    setDB(d=>({...d,activeId:id}));
    setSelectedId(null);
    setMode("edit");
    // Apply per-quiz preferred theme if set
    const q=db.quizzes.find(qz=>qz.id===id);
    if(q?.preferredTheme&&THEMES[q.preferredTheme]) setThemeKey(q.preferredTheme);
  };
  // Set or clear the preferred theme for the active quiz
  const setQuizTheme = (themeKeyOrNull) => {
    setQuiz(q=>({...q,preferredTheme:themeKeyOrNull||null}));
    showToast(themeKeyOrNull?`Quiz theme set to ${THEMES[themeKeyOrNull]?.name||themeKeyOrNull}`:"Quiz theme cleared");
  };
  const newQuiz = () => {
    const id=dbid();
    const nq={id,title:"New Quiz",description:"",questions:[],stats:{timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0}};
    setDB(d=>({...d,quizzes:[...d.quizzes,nq],activeId:id}));
    setSelectedId(null); setMode("edit"); showToast("New quiz created");
  };
  const deleteQuiz = (id) => {
    setDB(d=>{
      const remaining=d.quizzes.filter(q=>q.id!==id);
      if(!remaining.length){const nq={id:dbid(),title:"New Quiz",description:"",questions:[],stats:{timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0}};return{activeId:nq.id,quizzes:[nq]};}
      const nextId=d.activeId===id?remaining[0].id:d.activeId;
      return{...d,quizzes:remaining,activeId:nextId};
    });
    showToast("Quiz deleted","bad");
  };
  const dupQuiz = (id) => {
    const src=db.quizzes.find(q=>q.id===id); if(!src)return;
    const nid=dbid();
    const copy={...src,id:nid,title:src.title+" (copy)",questions:src.questions.map(q=>({...q,id:uid()})),stats:{timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0}};
    setDB(d=>{const idx=d.quizzes.findIndex(q=>q.id===id);const arr=[...d.quizzes];arr.splice(idx+1,0,copy);return{...d,quizzes:arr,activeId:nid};});
    setMode("edit"); showToast("Quiz duplicated");
  };
  const importLibrary = (data) => { if(data.quizzes&&data.activeId){setDB(data);showToast("Library imported: "+data.quizzes.length+" quizzes");} };

  // ── undo/redo ────────────────────────────────────────────────────────────────
  const LS_UNDO = "quizmaker_undo_v1";
  const LS_REDO = "quizmaker_redo_v1";
  // useRef does NOT support lazy init — call the loader immediately (not as a callback)
  const undoStack = useRef((()=>{ try{ const s=localStorage.getItem(LS_UNDO); return s?JSON.parse(s):[]; }catch{ return []; } })());
  const redoStack = useRef((()=>{ try{ const s=localStorage.getItem(LS_REDO); return s?JSON.parse(s):[]; }catch{ return []; } })());
  const _persistUndo=()=>{ try{ localStorage.setItem(LS_UNDO,JSON.stringify(undoStack.current.slice(-50))); }catch{ /* storage unavailable */ } };
  const _persistRedo=()=>{ try{ localStorage.setItem(LS_REDO,JSON.stringify(redoStack.current.slice(-50))); }catch{ /* storage unavailable */ } };
  const pushUndo  = snap => { undoStack.current.push(snap); if(undoStack.current.length>50)undoStack.current.shift(); redoStack.current=[]; _persistUndo(); _persistRedo(); };
  const undo = () => { if(!undoStack.current.length)return; const snap=undoStack.current.pop(); redoStack.current.push(quiz); setDB(d=>({...d,quizzes:d.quizzes.map(q=>q.id===d.activeId?snap:q)})); _persistUndo(); _persistRedo(); showToast("Undo"); };
  const redo = () => { if(!redoStack.current.length)return; const snap=redoStack.current.pop(); undoStack.current.push(quiz); setDB(d=>({...d,quizzes:d.quizzes.map(q=>q.id===d.activeId?snap:q)})); _persistUndo(); _persistRedo(); showToast("Redo"); };

  const [mode,       setMode]       = useState("edit");
  const [selectedId, setSelectedId] = useState(()=>(lsGet(LS_DB)||initialDB).quizzes[0]?.questions?.[0]?.id||null);
  const [sideTab, setSideTab] = useState("questions");
  const [search,    setSearch]    = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [bulkSelect, setBulkSelect] = useState(false); // P-E: bulk delete mode
  const [bulkIds,    setBulkIds]    = useState(new Set()); // P-E: selected question ids
  const dragQRef = useRef(null);
  const qRowsRef = useRef({});

  // overlays
  const [showHelp, setShowHelp]   = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [showKeys, setShowKeys]   = useState(false);
  const [showPrePlay, setShowPrePlay] = useState(false);
  const [binds, setBindsRaw] = useState(()=>{ const saved=lsGet(LS_BINDS); if(!saved) return DEFAULT_BINDS; return {...DEFAULT_BINDS,...Object.fromEntries(Object.entries(DEFAULT_BINDS).map(([k,v])=>[k,saved[k]?{...v,key:saved[k].key}:v]))}; });
  const setBinds = (updater) => setBindsRaw(prev=>{ const next=typeof updater==="function"?updater(prev):updater; lsSet(LS_BINDS,Object.fromEntries(Object.entries(next).map(([k,v])=>[k,{key:v.key}]))); return next; });
  const [rebinding, setRebinding] = useState(null);

  // play settings
  const PLAY_DEFAULTS = { randomizeQ: false, randomizeA: false, showExplanations: true, timeLimit: 0, tagSubset: null, questionLimit: 0, weakMode: false, passThreshold: 70, examMode: false };
  const [playSettings, setPlaySettingsRaw] = useState(()=>{
    const saved = lsGet(LS_PLAY)||{};
    // tagSubset / questionLimit / weakMode are session-contextual — always reset
    return { ...PLAY_DEFAULTS, ...saved, tagSubset: null, questionLimit: 0, weakMode: false };
  });
  const setPlaySettings = (updater) => {
    setPlaySettingsRaw(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      // Persist stable settings (not session-contextual ones)
      const { tagSubset: _ts, questionLimit: _ql, weakMode: _wm, ...toSave } = next;
      lsSet(LS_PLAY, toSave);
      return next;
    });
  };

  // play state
  // IMPR-O: all 7 play-state vars unified under one reducer
  const [ps, dispatchPlay] = useReducer(playReducer, PLAY_INIT);
  const { playOrder, playIndex, chosen, answers, playDone, lastAnswered, optionMap, streak, timeLeft, elapsedMs } = ps;
  const playIndexRef = useRef(0);
  // keep ref in sync so timer callback always reads fresh index
  useEffect(()=>{ playIndexRef.current = playIndex; },[playIndex]);
  const maxStreakRef   = useRef(0); // IMPR-M: best streak in current session
  const [sessionBestStreak, setSessionBestStreak] = useState(0); // IMPR-M: shown in results header
  const timerRef       = useRef(null);
  const playStartRef   = useRef(null);
  const questionStartRef = useRef(null);
  const timeLeftRef    = useRef(0); // IMPR-O: mirrors timeLeft for timer closure
  const answersRef     = useRef([]); // IMPR-O: mirrors answers for timer closure
  // Keep answers mirror ref in sync
  useEffect(()=>{ answersRef.current = answers; }, [answers]);

  // ui state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showExitConfirm, setShowExitConfirm]   = useState(false);
  const [showStats,      setShowStats]          = useState(false);
  const [paused,         setPaused]             = useState(false);
  const pausedRef        = useRef(false);
  const [confetti,       setConfetti]           = useState(false);

  // ── try/session log ──────────────────────────────────────────────────────────
  // ── persistent try log (saved to localStorage) ──────────────────────────────
  const [tryLog,        setTryLogRaw]   = useState(()=>{ const saved=lsGet(LS_LOG); return saved?.entries||[]; });
  // ── in-memory temp log (NOT persisted — wiped on page reload) ────────────────
  const [tempLog,       setTempLog]     = useState([]);
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [showLog,       setShowLog]     = useState(false);
  const [showDataMgr,   setShowDataMgr] = useState(false);

  // Combined view for the overlay: persistent entries + temp entries (temp shown separately)
  const allTries = [...tryLog, ...tempLog];

  const saveTryEntry = (entry) => {
    if (entry.temporary) {
      // Temp mode: only in React state, NEVER written to localStorage
      setTempLog(prev => [...prev, entry]);
    } else {
      // Persistent mode: save to state + localStorage
      setTryLogRaw(prev => {
        const next = [...prev, entry];
        lsSet(LS_LOG, { entries: next, savedAt: new Date().toISOString() });
        return next;
      });
    }
  };
  const deleteTryEntry = (id) => {
    // Check both logs
    setTryLogRaw(prev => { const next=prev.filter(e=>e.id!==id); lsSet(LS_LOG,{entries:next}); return next; });
    setTempLog(prev => prev.filter(e=>e.id!==id));
  };
  const clearTryLog = (quizId=null) => {
    setTryLogRaw(prev => {
      const next = quizId ? prev.filter(e=>e.quizId!==quizId) : [];
      lsSet(LS_LOG, { entries: next }); return next;
    });
    setTempLog(prev => quizId ? prev.filter(e=>e.quizId!==quizId) : []);
    showToast(quizId ? "Quiz tries cleared" : "All tries cleared", "ok");
  };
  const clearTempLog = () => { setTempLog([]); showToast("Temp tries cleared"); };
  // Export only persisted tries (temp tries are intentionally excluded from exports)
  const exportTryLogJSON = () => { dl(tryLogToJSON(tryLog), "quizmaker_tries.json", "application/json"); showToast("Try log exported (JSON)"); };
  const exportTryLogCSV  = () => { dl(tryLogToCSV(tryLog),  "quizmaker_tries.csv",  "text/csv");         showToast("Try log exported (CSV)"); };
  const importTryLog = (data) => {
    if (Array.isArray(data?.entries)) {
      setTryLogRaw(prev => {
        const existing = new Set(prev.map(e=>e.id));
        const newEntries = data.entries.filter(e=>!existing.has(e.id));
        const merged = [...prev, ...newEntries];
        lsSet(LS_LOG, { entries: merged }); return merged;
      });
      const existingIds = new Set(tryLog.map(e=>e.id));
      const newCount = data.entries.filter(e=>!existingIds.has(e.id)).length;
      const dupCount = data.entries.length - newCount;
      showToast(newCount > 0 ? `Imported ${newCount} new tr${newCount===1?"y":"ies"}${dupCount>0?" ("+dupCount+" duplicate"+(dupCount===1?"":"s")+" skipped)":""}` : "All entries already present — nothing imported");
    }
  };

  // toast
  const [toast, setToast] = useState(null);
  const showToast = (msg,type="ok") => { setToast({msg,type}); setTimeout(()=>setToast(null),2200); };

  const anyOverlay = showHelp||showTheme||showKeys||showPrePlay||showExitConfirm||showStats||showLog||showDataMgr;
  const selectedQ = quiz.questions.find(q=>q.id===selectedId);

  // ── quiz ops ────────────────────────────────────────────────────────────────
  // IMPR-L: count how many of `incoming` questions are exact-body duplicates of `existing`
  const countDupes=(existing,incoming)=>{
    const bodies=new Set(existing.map(q=>(q.body||"").trim().toLowerCase()));
    return incoming.filter(q=>bodies.has((q.body||"").trim().toLowerCase())).length;
  };
  const updateMeta=(f,v)=>setQuiz(q=>({...q,[f]:v}));
  const commitMeta=(f,v)=>{pushUndo(quiz);setQuiz(q=>({...q,[f]:v}));};
  const updateQ=useCallback((id,patch)=>{ pushUndo(quiz); setQuiz(q=>({...q,questions:q.questions.map(qu=>qu.id===id?{...qu,...patch}:qu)})); },[quiz]); // eslint-disable-line react-hooks/exhaustive-deps
  const addQ=(type)=>{
    pushUndo(quiz);
    const nq=type==="multi_select"
      ?{id:uid(),type:"multi_select",body:"",options:["","","",""],correctIndex:null,correctIndices:[],explanation:"",_savedOptions:["","","",""],tags:[],difficulty:null}
      :{id:uid(),type,body:"",options:type==="true_false"?["True","False"]:["","","",""],correctIndex:0,correctIndices:null,explanation:"",_savedOptions:type==="multiple_choice"?["","","",""]:null,tags:[],difficulty:null};
    setQuiz(q=>({...q,questions:[...q.questions,nq]}));setSelectedId(nq.id);
  };
  const deleteQ=(id)=>{ pushUndo(quiz); const rem=quiz.questions.filter(q=>q.id!==id);setQuiz(q=>({...q,questions:rem}));setSelectedId(rem.length?rem[0].id:null); };
  const dupQEditor=(id)=>{
    pushUndo(quiz);
    const q=quiz.questions.find(qu=>qu.id===id);if(!q)return;
    const copy={...q,id:uid(),body:q.body+" (copy)",_savedOptions:q._savedOptions?[...q._savedOptions]:null,options:[...q.options],tags:[...(q.tags||[])]};
    const idx=quiz.questions.findIndex(qu=>qu.id===id);
    const next=[...quiz.questions];next.splice(idx+1,0,copy);
    setQuiz(q=>({...q,questions:next}));setSelectedId(copy.id);
    showToast("Question duplicated");
  };
  // CQ-3: shared reorder utility — used by both keyboard moveQ and drag dragMoveQ
  const reorderArray=(arr,fromIdx,toIdx)=>{const a=[...arr];const [item]=a.splice(fromIdx,1);a.splice(toIdx,0,item);return a;};
  const moveQ=(id,dir)=>{ pushUndo(quiz); setQuiz(q=>{const i=q.questions.findIndex(qu=>qu.id===id);const j=i+dir;if(i<0||j<0||j>=q.questions.length)return q;return{...q,questions:reorderArray(q.questions,i,j)};}); };
  const dragMoveQ=(fromId,toId)=>{ if(fromId===toId)return; pushUndo(quiz); setQuiz(q=>{const fi=q.questions.findIndex(x=>x.id===fromId);const ti=q.questions.findIndex(x=>x.id===toId);if(fi<0||ti<0)return q;return{...q,questions:reorderArray(q.questions,fi,ti)};}); };

  // ── play ────────────────────────────────────────────────────────────────────
  const orderedQuestions=()=>{ return playOrder ? playOrder.map(i=>quiz.questions[i]) : quiz.questions; };
  // CQ-1: memoized version for JSX rendering — avoids re-creating array on every render.
  // Note: useEffect hooks and event handlers still call orderedQuestions() directly —
  // this is intentional: they run at specific moments (not every render) so memoization adds no value there.
  const orderedQsMemo=useMemo(()=>orderedQuestions(),[playOrder,quiz.questions]); // eslint-disable-line react-hooks/exhaustive-deps
  // filteredQs needs to be declared before the keyboard handler (used inside useEffect at line ~511)
  const filteredQsMemo=useMemo(()=>quiz.questions.filter(q=>(!search||q.body.toLowerCase().includes(search.toLowerCase()))&&(!tagFilter||(q.tags||[]).includes(tagFilter))),[quiz.questions,search,tagFilter]);
  // Scroll selected question row into view when selectedId changes (keyboard nav)
  useEffect(()=>{
    if(selectedId&&qRowsRef.current[selectedId]){
      qRowsRef.current[selectedId].scrollIntoView({block:"nearest",behavior:"smooth"});
    }
  },[selectedId]);
  const launchPlay=(settings)=>{
    // Build pool — apply subset filters before ordering
    let pool=[...quiz.questions];
    // P2.3 — weak questions mode: only questions with <60% accuracy (min 2 attempts)
    if(settings.weakMode){
      const allEntries=[...tryLog,...tempLog].filter(e=>e.quizId===quiz.id);
      if(allEntries.length>0){
        const qMap={};
        allEntries.forEach(entry=>(entry.answers||[]).forEach(a=>{
          if(!qMap[a.questionId])qMap[a.questionId]={correct:0,total:0};
          qMap[a.questionId].total++;
          if(a.correct)qMap[a.questionId].correct++;
        }));
        const weakIds=new Set(Object.entries(qMap).filter(([,v])=>v.total>=2&&(v.correct/v.total)<0.6).map(([k])=>k));
        const weakPool=pool.filter(q=>weakIds.has(q.id));
        if(weakPool.length>0){pool=weakPool;}
        else{showToast("No weak questions found yet — playing all","ok");}
      }else{showToast("No attempts recorded yet — playing all","ok");}
    }
    // P2.1 — tag subset
    if(settings.tagSubset){
      const filtered=pool.filter(q=>(q.tags||[]).includes(settings.tagSubset));
      if(filtered.length>0){pool=filtered;}
      else{showToast(`No questions tagged "${settings.tagSubset}" — playing all`,"ok");}
    }
    if(!pool.length){showToast("No questions available","bad");return;}
    // P2.2 — question count limit (random sample)
    if(settings.questionLimit>0&&settings.questionLimit<pool.length){
      pool=[...pool].sort(()=>Math.random()-.5).slice(0,settings.questionLimit);
    }
    // Build indices relative to quiz.questions for orderedQuestions() to resolve
    let order=pool.map(pq=>quiz.questions.indexOf(pq)).filter(i=>i>=0);
    if(settings.randomizeQ)order=order.sort(()=>Math.random()-.5);
    let oMap=null;
    if(settings.randomizeA){
      oMap={};
      pool.forEach(q=>{
        if(q.type==="true_false"){oMap[q.id]=q.options.map((_,i)=>i);}
        else{const sh=[...q.options.map((_,i)=>i)].sort(()=>Math.random()-.5);oMap[q.id]=sh;}
      });
    }
    dispatchPlay({type:"LAUNCH",order,oMap,timeLimit:settings.timeLimit||0});
    maxStreakRef.current=0;
    setSessionBestStreak(0);
    setPaused(false);pausedRef.current=false;setConfetti(false);
    playStartRef.current=Date.now();questionStartRef.current=Date.now();
    setMode("play");setShowPrePlay(false);
  };

  // IMPR-O: shared finalize helper — declared BEFORE startTimerInterval to avoid TDZ
  const _finalizeQuiz = (na, oqs, elapsed) => {
    const finalScore=na.filter(a=>a.correct).length;
    const pct=Math.round((finalScore/oqs.length)*100);
    const sessionBestStreak=maxStreakRef.current;
    setSessionBestStreak(sessionBestStreak);
    setDB(d=>({...d,quizzes:d.quizzes.map(qz=>qz.id===d.activeId?{...qz,stats:{timesPlayed:(qz.stats?.timesPlayed||0)+1,bestScore:qz.stats?.bestScore==null?pct:Math.max(qz.stats.bestScore,pct),lastPlayed:new Date().toISOString(),bestStreak:Math.max(qz.stats?.bestStreak||0,sessionBestStreak)}}:qz)}));
    const entry=buildTryEntry(quiz,na,oqs,pct,temporaryMode,elapsed);
    saveTryEntry(entry);
    if(pct===100&&!playSettings.examMode)setTimeout(()=>setConfetti(true),400);
  };

  const startTimerInterval=()=>{
    clearInterval(timerRef.current);
    timerRef.current=setInterval(()=>{
      if(pausedRef.current)return;
      timeLeftRef.current=Math.max(0,timeLeftRef.current-1);
      dispatchPlay({type:"SET_TIMELEFT",value:timeLeftRef.current});
      if(timeLeftRef.current<=0){
        clearInterval(timerRef.current);
        const curIdx=playIndexRef.current, oqs=orderedQuestions(), q=oqs[curIdx];
        if(q){
          const qElapsed=questionStartRef.current?Date.now()-questionStartRef.current:0;
          const answers_snap=answersRef.current;
          if(!answers_snap.some(a=>a.questionId===q.id)){
            const entry={questionId:q.id,chosen:null,correct:false,questionElapsedMs:qElapsed};
            const isLast=curIdx+1>=oqs.length;
            const elapsed=playStartRef.current?Date.now()-playStartRef.current:0;
            dispatchPlay({type:"TIMEOUT",entry,last:isLast,elapsed});
            if(!isLast){questionStartRef.current=Date.now();}
            if(isLast){
              const na=[...answers_snap,entry];
              _finalizeQuiz(na,oqs,elapsed);
            }
          }
        }
      }
    },1000);
  };

  // timer effect
  useEffect(()=>{
    if(mode!=="play"||playDone||!playSettings.timeLimit||paused)return;
    timeLeftRef.current=playSettings.timeLimit;
    dispatchPlay({type:"SET_TIMELEFT",value:playSettings.timeLimit});
    startTimerInterval();
    return()=>clearInterval(timerRef.current);
  },[playIndex,mode,playDone,playSettings.timeLimit,paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePause=()=>{ if(playDone)return; const np=!paused; setPaused(np); pausedRef.current=np; if(np){clearInterval(timerRef.current);}else if(playSettings.timeLimit){startTimerInterval();} };

  const submitAnswer=()=>{
    const oqs=orderedQuestions();
    const q=oqs[playIndex];
    let correct,actualChosen;
    if(q.type==="multi_select"&&q.correctIndices){
      // chosen is an array of display indices; map through optionMap if randomized
      const chosenArr=Array.isArray(chosen)?chosen:[];
      const mappedArr=optionMap&&optionMap[q.id]?chosenArr.map(i=>optionMap[q.id][i]):chosenArr;
      const required=new Set(q.correctIndices);
      const selected=new Set(mappedArr);
      correct=required.size===selected.size&&[...required].every(x=>selected.has(x));
      actualChosen=mappedArr; // store as array
    } else {
      actualChosen=chosen;
      if(optionMap&&optionMap[q.id])actualChosen=optionMap[q.id][chosen];
      correct=actualChosen===q.correctIndex;
    }
    const qElapsed=questionStartRef.current?Date.now()-questionStartRef.current:0;
    const entry={questionId:q.id,chosen:actualChosen,correct,questionElapsedMs:qElapsed};
    const ns=correct?streak+1:0;
    if(ns>maxStreakRef.current)maxStreakRef.current=ns;
    clearInterval(timerRef.current);
    const isLast=playIndex+1>=oqs.length;
    const elapsed=playStartRef.current?Date.now()-playStartRef.current:0;
    dispatchPlay({type:"ANSWER",entry,correct,last:isLast,elapsed});
    // IMPR-T: for last Q, _finalizeQuiz is deferred to nextQ() so user sees feedback first
  };
  const nextQ=()=>{
    if(lastAnswered){
      // IMPR-T: last Q feedback pause — finalize now that user has seen their answer
      const oqs=orderedQuestions();
      _finalizeQuiz(answers,oqs,elapsedMs);
    }
    dispatchPlay({type:"SET_CHOSEN",value:null});
    dispatchPlay({type:"NEXT_Q"});
    questionStartRef.current=Date.now();
  };
  const skipAnswer=()=>{
    const oqs=orderedQuestions();
    const q=oqs[playIndex];
    const qElapsed=questionStartRef.current?Date.now()-questionStartRef.current:0;
    const entry={questionId:q.id,chosen:null,correct:false,questionElapsedMs:qElapsed};
    clearInterval(timerRef.current);
    const isLast=playIndex+1>=oqs.length;
    const elapsed=playStartRef.current?Date.now()-playStartRef.current:0;
    dispatchPlay({type:"ANSWER",entry,correct:false,last:isLast,elapsed});
  };
  const score=answers.filter(a=>a.correct).length;

  // ── import/export ───────────────────────────────────────────────────────────
  const dl=(content,name,type)=>{const blob=new Blob([content],{type});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();};
  const slug=()=>quiz.title.replace(/\s+/g,"_").toLowerCase();
  const exportJSON=()=>{dl(JSON.stringify(quiz,null,2),slug()+".json","application/json");showToast("Exported JSON");};
  const exportMD=()=>{dl(quizToMD(quiz),slug()+".md","text/markdown");showToast("Exported Markdown");};

  // pause/resume timer when overlays open/close
  useEffect(()=>{
    if(anyOverlay){ clearInterval(timerRef.current); }
    else if(mode==="play"&&!playDone&&playSettings.timeLimit&&!paused){ startTimerInterval(); }
  },[anyOverlay]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── keyboard handler ────────────────────────────────────────────────────────
  useEffect(()=>{
    const h=(e)=>{
      if(rebinding){
        e.preventDefault();
        if(e.key==="Escape"){ setRebinding(null); return; }
        if(LONE_MODIFIERS.has(e.key.toLowerCase())) return; // ignore lone modifier keydowns
        const newKey = keyStr(e);
        // check for duplicate
        const conflict = Object.entries(binds).find(([a,b])=>a!==rebinding&&b.key===newKey);
        if(conflict){ setRebinding(null); showToast(`"${formatKey(newKey)}" already used by "${conflict[1].label}" — not changed`, "bad"); return; }
        setBinds(b=>({...b,[rebinding]:{...b[rebinding],key:newKey}}));
        setRebinding(null);
        showToast(`Rebound to ${formatKey(newKey)}`);
        return;
      }
      const tag=e.target.tagName.toLowerCase();
      const editing=tag==="input"||tag==="textarea";
      // Escape always closes overlays, even when typing in inputs
      if(anyOverlay){
        if(e.key==="Escape"){setShowHelp(false);setShowTheme(false);setShowKeys(false);setShowPrePlay(false);setShowStats(false);setShowExitConfirm(false);setShowLog(false);setShowDataMgr(false);}
        // P again while pre-play is open → start the quiz
        else if(showPrePlay&&matchBind(binds,"play",e)){e.preventDefault();launchPlay(playSettings);}
        return;
      }
      if(editing&&!e.ctrlKey&&!e.metaKey)return;
      if(matchBind(binds,"help",e)&&!editing){e.preventDefault();setShowHelp(v=>!v);setShowTheme(false);setShowKeys(false);return;}
      if(matchBind(binds,"theme",e)&&!editing){e.preventDefault();setShowTheme(v=>!v);setShowHelp(false);setShowKeys(false);return;}
      if(matchBind(binds,"keybinds",e)&&!editing){e.preventDefault();setShowKeys(v=>!v);setShowHelp(false);setShowTheme(false);return;}
      if(matchBind(binds,"library",e)&&!editing){e.preventDefault();setMode("library");return;}
      if(matchBind(binds,"saveJSON",e)){e.preventDefault();exportJSON();return;}
      if(matchBind(binds,"saveMD",e)){e.preventDefault();exportMD();return;}
      if(matchBind(binds,"editor",e)&&!editing){setMode("edit");return;}
      if(matchBind(binds,"play",e)&&!editing&&quiz.questions.length){setShowPrePlay(true);return;}
      if(mode==="edit"){
        if(matchBind(binds,"newMC",e)){e.preventDefault();addQ("multiple_choice");return;}
        if(matchBind(binds,"newTF",e)){e.preventDefault();addQ("true_false");return;}
        if(matchBind(binds,"dupQ",e)&&selectedId){e.preventDefault();dupQEditor(selectedId);return;}
        if(matchBind(binds,"undoQ",e)){e.preventDefault();undo();return;}
        if(matchBind(binds,"redoQ",e)){e.preventDefault();redo();return;}
        if(matchBind(binds,"moveQUp",e)&&selectedId){e.preventDefault();moveQ(selectedId,-1);return;}
        if(matchBind(binds,"moveQDn",e)&&selectedId){e.preventDefault();moveQ(selectedId,1);return;}
        if(matchBind(binds,"delQ",e)&&selectedId&&!editing){e.preventDefault();deleteQ(selectedId);return;}
        // arrow up/down in editor: navigate question list
        if((e.key==="ArrowUp"||e.key==="ArrowDown")&&!editing&&filteredQsMemo.length){
          e.preventDefault();
          const cur=filteredQsMemo.findIndex(q=>q.id===selectedId);
          const dir=e.key==="ArrowDown"?1:-1;
          const next=cur<0?(dir===1?0:filteredQsMemo.length-1):Math.max(0,Math.min(filteredQsMemo.length-1,cur+dir));
          setSelectedId(filteredQsMemo[next].id);
          return;
        }
      }
      if(mode==="play"&&!playDone){
        if(matchBind(binds,"pause",e)&&!editing){e.preventDefault();togglePause();return;}
        const q=orderedQuestions()[playIndex];
        if(!q)return;
        const isMulti=q.type==="multi_select";
        const numOpts=q.options.length;
        // arrow up/down: cycle through options (for multi_select, toggles the highlighted item)
        if((e.key==="ArrowUp"||e.key==="ArrowDown")&&!editing){
          e.preventDefault();
          const dir=e.key==="ArrowDown"?1:-1;
          if(isMulti){
            // cycle a cursor; use chosen as array, track last-highlighted via a simple modulo
            const curArr=Array.isArray(chosen)?chosen:[];
            const lastHighlight=curArr.length>0?curArr[curArr.length-1]:null;
            const next=lastHighlight===null?(dir===1?0:numOpts-1):((lastHighlight+dir+numOpts)%numOpts);
            dispatchPlay({type:"TOGGLE_CHOSEN",value:next});
          } else {
            const next=chosen===null?(dir===1?0:numOpts-1):((chosen+dir+numOpts)%numOpts);
            dispatchPlay({type:"SET_CHOSEN",value:next});
          }
          return;
        }
        // arrow right or skipQ bind: skip unanswered question
        const answered=answers.some(a=>a.questionId===q.id);
        // S (skipQ bind): skip current question without answering
        if(matchBind(binds,"skipQ",e)&&!editing){
          e.preventDefault();
          if(!answered)skipAnswer();
          return;
        }
        // ArrowRight: advance to next question (if already answered); else no-op
        if(e.key==="ArrowRight"&&!editing){
          e.preventDefault();
          if(answered)nextQ();
          return;
        }
        // ArrowLeft: go back to previous question (removes its answer so it can be re-answered)
        if(e.key==="ArrowLeft"&&!editing&&playIndex>0){
          e.preventDefault();
          const prevQ=orderedQuestions()[playIndex-1];
          const prevAns=prevQ?answers.find(a=>a.questionId===prevQ.id):null;
          const prevChosen=prevAns?.chosen??null;
          dispatchPlay({type:"PREV_Q",prevChosen,prevQId:prevQ?.id});
          return;
        }
        const answerKeys=["answer1","answer2","answer3","answer4","answer5","answer6","answer7"];
        for(let i=0;i<7;i++){
          if(i<q.options.length&&matchBind(binds,answerKeys[i],e)&&!editing){
            if(isMulti){dispatchPlay({type:"TOGGLE_CHOSEN",value:i});}
            else{dispatchPlay({type:"SET_CHOSEN",value:i});}
            return;
          }
        }
        if(matchBind(binds,"submit",e)&&!editing){
          e.preventDefault();
          const canSubmit=isMulti?(Array.isArray(chosen)&&chosen.length>0):chosen!==null;
          if(answered){nextQ();}
          else if(canSubmit){submitAnswer();}
          return;
        }
      }
      if(mode==="play"&&playDone&&!editing){if(matchBind(binds,"restart",e)){setShowPrePlay(true);}}
    };
    window.addEventListener("keydown",h);
    return()=>window.removeEventListener("keydown",h);
  },[binds,mode,quiz,playIndex,chosen,answers,playDone,anyOverlay,rebinding,selectedId,playSettings,temporaryMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportTXT=()=>{dl(quizToTXT(quiz),slug()+".txt","text/plain");showToast("Exported TXT");};
  const exportHTML=()=>{dl(quizToHTML(quiz),slug()+".html","text/html");showToast("Exported HTML");};
  const exportCSV=()=>{dl(quizToCSV(quiz),slug()+".csv","text/csv");showToast("Exported CSV");};
  const exportCSVTemplate=()=>{dl(CSV_TEMPLATE,"quiz_template.csv","text/csv");showToast("Downloaded CSV template");};
  // Merge multiple quizzes into one new quiz
  // mode: "flat" = all questions together | "phased" = questions tagged with phase:1, phase:2, ...
  const mergeQuizzes = (ids, mode) => {
    const sources = ids.map(id => db.quizzes.find(q => q.id === id)).filter(Boolean);
    if(sources.length < 2) return;
    const allQuestions = sources.flatMap((src, phaseIdx) =>
      src.questions.map(q => ({
        ...q,
        id: uid(),
        tags: mode === "phased"
          ? [...(q.tags||[]).filter(t=>!t.startsWith("phase:")), `phase:${phaseIdx+1}`]
          : (q.tags||[])
      }))
    );
    const title = sources.map(s=>s.title).join(" + ");
    const description = mode === "phased"
      ? `Merged quiz (${sources.length} phases). Use tag filter in Pre-Play to select a phase.`
      : `Merged from: ${sources.map(s=>s.title).join(", ")}`;
    const nid = dbid();
    const merged = {
      id: nid, title, description,
      questions: allQuestions,
      stats: {timesPlayed:0, bestScore:null, lastPlayed:null, bestStreak:0},
      preferredTheme: null
    };
    setDB(d=>({...d, quizzes:[...d.quizzes, merged], activeId:nid}));
    setSelectedId(allQuestions[0]?.id??null);
    setMode("edit");
    const phaseNote = mode==="phased" ? ` · ${sources.length} phases tagged` : "";
    showToast(`Merged "${title}" — ${allQuestions.length} questions${phaseNote}`);
  };
  // Bulk exports — all quizzes in library as a single merged file
  const exportLib=()=>{dl(JSON.stringify(db,null,2),"quizmaker_library.json","application/json");showToast("Library exported: "+db.quizzes.length+" quizzes");};
  const exportAllMD=()=>{
    const merged=db.quizzes.map(qz=>quizToMD(qz)).join("\n\n---\n\n");
    dl(merged,"quizmaker_all_quizzes.md","text/markdown");
    showToast("Exported "+db.quizzes.length+" quizzes as Markdown");
  };
  const exportAllTXT=()=>{
    const merged=db.quizzes.map(qz=>quizToTXT(qz)).join("\n\n"+("=".repeat(50))+"\n\n");
    dl(merged,"quizmaker_all_quizzes.txt","text/plain");
    showToast("Exported "+db.quizzes.length+" quizzes as TXT");
  };
  const exportAllCSV=()=>{
    // Each quiz as its own CSV block, separated by blank lines
    const merged=db.quizzes.map(qz=>quizToCSV(qz)).join("\n\n");
    dl(merged,"quizmaker_all_quizzes.csv","text/csv");
    showToast("Exported "+db.quizzes.length+" quizzes as CSV");
  };
  const shareQuiz=()=>{
    const url=quizToShareURL(quiz);
    if(!url){showToast("Share URL failed","bad");return;}
    try{navigator.clipboard.writeText(url).then(()=>showToast("Share URL copied to clipboard ✓")).catch(()=>{window.prompt("Copy this URL to share:",url);});}
    catch{window.prompt("Copy this URL to share:",url);}
  };

  // Load quiz from ?q= URL param on first mount
  useEffect(()=>{
    const shared=quizFromShareURL(window.location.search);
    if(!shared||!shared.questions?.length)return;
    // clear the param so refresh doesn't re-import
    try{window.history.replaceState({},"",window.location.pathname);}catch{ /* ignore */ }
    const nid=dbid();
    const imported={...shared,id:nid,stats:{timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0}};
    imported.questions=(imported.questions||[]).map(q=>({...q,id:uid()}));
    // defer state updates out of effect body (react-hooks/set-state-in-effect)
    setTimeout(()=>{
      setDB(d=>({...d,quizzes:[...d.quizzes,imported],activeId:nid}));
      setMode("edit");showToast(`Loaded shared quiz: "${shared.title}"`);
    },0);
  },[]);

  // ── full data manager functions ──────────────────────────────────────────────
  // Single source of truth for full backup bundle structure.
  // Both exportAll() and createBackup() call this — they CANNOT diverge.
  const buildBundle = () => ({
    _type: "quizmaker_full_backup",
    _version: "v36",
    _exportedAt: new Date().toISOString(),
    library: db,
    tryLog: { entries: tryLog },
    settings: { themeKey, ui: lsGet(LS_UI)||{}, binds: lsGet(LS_BINDS)||{}, playSettings: lsGet(LS_PLAY)||{} },
  });

  // Export everything in one file: library + try log + settings
  const exportAll = () => {
    const bundle = buildBundle();
    const ts = new Date().toISOString().replace(/[:.]/g,"-").slice(0,19);
    dl(JSON.stringify(bundle,null,2), `quizmaker_backup_${ts}.json`, "application/json");
    showToast("Full backup exported");
  };
  // Import everything from a full backup bundle
  const importAll = (data) => {
    if(data._type !== "quizmaker_full_backup") return false;
    if(data.library?.quizzes) { setDB(data.library); }
    if(data.tryLog?.entries)  { importTryLog(data.tryLog); }
    if(data.settings?.themeKey) setThemeKey(data.settings.themeKey);
    if(data.settings?.ui) { setUiRaw(s=>({...s,...data.settings.ui})); lsSet(LS_UI,{...lsGet(LS_UI)||{},...data.settings.ui}); }
    if(data.settings?.binds) {
      const merged = {...DEFAULT_BINDS,...Object.fromEntries(Object.entries(DEFAULT_BINDS).map(([k,v])=>[k,data.settings.binds[k]?{...v,key:data.settings.binds[k].key??v.key}:v]))};
      setBindsRaw(merged); lsSet(LS_BINDS, Object.fromEntries(Object.entries(merged).map(([k,v])=>[k,{key:v.key}])));
    }
    if(data.settings?.playSettings) { setPlaySettings(s=>({...s,...data.settings.playSettings,tagSubset:null,questionLimit:0,weakMode:false})); }
    showToast("Full backup restored ✓");
    return true;
  };
  // Create a named auto-backup to localStorage (keeps last 5)
  const createBackup = () => {
    const key = "quizmaker_bk_" + Date.now();
    const bundle = buildBundle();
    try {
      lsSet(key, bundle);
      // prune to keep latest 5 backups
      const bkKeys = Object.keys(localStorage).filter(k=>k.startsWith("quizmaker_bk_")).sort();
      while(bkKeys.length > 5) { localStorage.removeItem(bkKeys.shift()); }
      showToast("Backup saved to browser storage");
    } catch { showToast("Backup failed (storage full?)", "bad"); }
  };
  const listBackups = () => {
    return Object.keys(localStorage).filter(k=>k.startsWith("quizmaker_bk_")).sort().reverse()
      .map(k=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return {key:k, date:v._exportedAt, quizzes:v.library?.quizzes?.length||0, tries:v.tryLog?.entries?.length||0}; }catch{ return {key:k,date:"?",quizzes:0,tries:0}; } });
  };
  const restoreBackup = (key) => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if(data) { importAll(data); showToast("Backup restored"); }
    } catch { showToast("Restore failed","bad"); }
  };
  const deleteBackup = (key) => { try{ localStorage.removeItem(key); showToast("Backup deleted"); }catch{ /* storage unavailable */ } };
  // Storage usage info
  const getStorageInfo = () => {
    try {
      let total = 0;
      const breakdown = {};
      for(const k of Object.keys(localStorage)) {
        const bytes = (localStorage.getItem(k)||"").length * 2; // UTF-16
        total += bytes;
        if(k.startsWith("quizmaker_")) breakdown[k] = bytes;
      }
      return { total, breakdown };
    } catch{ return { total:0, breakdown:{} }; }
  };
  // Reset entire DB (with confirmation inside DataManager overlay)
  const resetDB = () => {
    setDB(initialDB);
    showToast("Library reset to default", "bad");
  };
  const resetAll = () => {
    setDB(initialDB);
    setTryLogRaw([]);
    setPlaySettings(PLAY_DEFAULTS);
    // Wipe all settings — factory reset (also remove legacy v1 key)
    try { localStorage.removeItem(LS_THEME); localStorage.removeItem(LS_UI); localStorage.removeItem(LS_BINDS); localStorage.removeItem(LS_PLAY); localStorage.removeItem(LS_LOG); localStorage.removeItem("quizmaker_db_v1"); localStorage.removeItem(LS_DB); localStorage.removeItem(LS_UNDO); localStorage.removeItem(LS_REDO); } catch{ /* storage unavailable */ }
    undoStack.current=[]; redoStack.current=[];
    setThemeKeyRaw("obsidian");
    setUiRaw(defaultUI);
    setBindsRaw(DEFAULT_BINDS);
    setTemporaryMode(false);
    showToast("All data cleared", "bad");
  };

  // Parse a single file's text into a quiz data object (shared by single + multi import)
  const parseSingleFile = (txt, filename) => {
    if(filename.endsWith(".json")){
      const parsed=JSON.parse(txt);
      // special types handled by caller
      return {special:parsed};
    }
    if(filename.endsWith(".md"))  return isExamReportFormat(txt)?examReportToQuiz(txt):mdToQuiz(txt);
    if(filename.endsWith(".txt")) return isExamReportFormat(txt)?examReportToQuiz(txt):txtToQuiz(txt);
    if(filename.endsWith(".html"))return htmlToQuiz(txt);
    if(filename.endsWith(".tsv")) return quizletToQuiz(txt,filename.replace(/\.tsv$/i,""));
    if(filename.endsWith(".csv")){
      if(isGoogleFormsCSV(txt))return googleFormsToQuiz(txt);
      const csvResult=csvToQuiz(txt);
      if(csvResult.title)return csvResult;
      return {csvLegacy:true,questions:csvResult.questions};
    }
    throw new Error("Unsupported file type: "+filename);
  };

  const addQuizToLibrary = (data) => {
    if(!data.stats)data.stats={timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0};
    const sameTitle=db.quizzes.find(qz=>qz.title.toLowerCase()===data.title?.toLowerCase());
    if(sameTitle&&data.questions?.length){
      const dupeCount=countDupes(sameTitle.questions,data.questions);
      const dupeNote=dupeCount>0?`\n\n⚠️ ${dupeCount} question${dupeCount>1?"s":""} appear to be duplicates (same text).`:"";
      const choice=window.confirm(`A quiz named "${data.title}" already exists (${sameTitle.questions.length} questions).\n\nClick OK to MERGE the ${data.questions.length} imported question(s) into it.\nClick Cancel to import as a NEW separate quiz.${dupeNote}`);
      if(choice){
        const newQs=data.questions.map(q=>({...q,id:uid()}));
        pushUndo(db.quizzes.find(qz=>qz.id===sameTitle.id));
        setDB(d=>({...d,quizzes:d.quizzes.map(qz=>qz.id===sameTitle.id?{...qz,questions:[...qz.questions,...newQs]}:qz),activeId:sameTitle.id}));
        setSelectedId(newQs[0]?.id??null);setMode("edit");
        const toast=dupeCount>0?`Merged ${newQs.length} question${newQs.length>1?"s":""} into "${sameTitle.title}" (${dupeCount} possible duplicate${dupeCount>1?"s":""})`:`Merged ${newQs.length} question${newQs.length>1?"s":""} into "${sameTitle.title}"`;
        showToast(toast);
        return sameTitle.id;
      }
    }
    const nid=dbid();
    const imported={...data,id:nid,stats:data.stats};
    setDB(d=>({...d,quizzes:[...d.quizzes,imported],activeId:nid}));
    setSelectedId(imported.questions?.[0]?.id??null);setMode("edit");
    return nid;
  };

  const importFile=(e)=>{
    const files=Array.from(e.target.files);if(!files.length)return;
    // Multi-file: process all files; skip merge dialogs for batch (>1 file)
    const isBatch=files.length>1;
    let loaded=0;const results=[];
    files.forEach(file=>{
      const reader=new FileReader();
      reader.onload=(ev)=>{
        loaded++;
        try{
          const txt=ev.target.result;
          if(file.name.endsWith(".json")){
            const parsed=JSON.parse(txt);
            if(parsed._type==="quizmaker_full_backup"){importAll(parsed);return;}
            if(parsed.quizzes&&parsed.activeId){importLibrary(parsed);return;}
            if(Array.isArray(parsed?.entries)&&parsed.entries.length>0&&parsed.entries[0]?.quizId){importTryLog(parsed);return;}
            // regular quiz JSON — add directly
            if(!parsed.stats)parsed.stats={timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0};
            if(isBatch){const nid=dbid();setDB(d=>({...d,quizzes:[...d.quizzes,{...parsed,id:nid}],activeId:nid}));results.push(parsed.title||file.name);}
            else addQuizToLibrary(parsed,file.name);
            return;
          }
          const data=parseSingleFile(txt,file.name);
          if(data.csvLegacy){
            // Legacy CSV — append to active quiz
            setQuiz(q=>({...q,questions:[...q.questions,...data.questions]}));
            if(data.questions.length)setSelectedId(data.questions[0].id);
            if(!isBatch)showToast(`Imported ${data.questions.length} question${data.questions.length>1?"s":""} from CSV`);
            results.push(file.name);
            return;
          }
          if(isBatch){
            // Batch: add each as new quiz, no merge dialog
            if(!data.stats)data.stats={timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0};
            const nid=dbid();
            setDB(d=>({...d,quizzes:[...d.quizzes,{...data,id:nid}],activeId:nid}));
            results.push(data.title||file.name);
          } else {
            addQuizToLibrary(data);
          }
        }catch(err){showToast("Could not parse "+file.name+": "+err.message,"bad");}
        finally{
          if(loaded===files.length&&isBatch&&results.length>0){
            setMode("library");
            showToast(`Imported ${results.length} quiz${results.length>1?"zes":""}: `+results.map(t=>t.slice(0,20)).join(", "));
          }
        }
      };
      reader.readAsText(file);
    });
    e.target.value="";
  };
  const onBulkImport=(qs)=>{
    pushUndo(quiz);
    setQuiz(q=>({...q,questions:[...q.questions,...qs]}));
    if(qs.length)setSelectedId(qs[0].id);
    setSideTab("questions");
    // IMPR-L: warn about duplicate questions
    const dupes=countDupes(quiz.questions,qs);
    const msg=dupes>0?`Added ${qs.length} question${qs.length>1?"s":""} (⚠️ ${dupes} possible duplicate${dupes>1?"s":""})`:`Added ${qs.length} question${qs.length>1?"s":""}`;
    showToast(msg);
  };

  const S=makeS(T,ui.uiScale);
  // Tags from active quiz only (for filter pills in sidebar)
  const allTags=[...new Set(quiz.questions.flatMap(q=>q.tags||[]))].filter(Boolean).sort();
  // Tags from entire library (for QuickAdd suggestions in QuestionEditor)
  const libraryAllTags=[...new Set(db.quizzes.flatMap(qz=>qz.questions.flatMap(q=>q.tags||[])))].filter(Boolean).sort();
  const filteredQs=filteredQsMemo;

  return (
    <div style={S.root}>
      <style>{globalCSS(T)}</style>
      {T.matrix&&<MatrixRain speed={ui.mxSpeed} density={ui.mxDensity} opacity={ui.mxOpacity} fontSize={ui.mxFontSize} color={ui.mxColor}/>}
      <Confetti active={confetti}/>

      {/* TOAST */}
      {toast&&<div style={{...S.toast,background:toast.type==="ok"?T.ok:T.bad,color:"#000"}}>{toast.msg}</div>}

      {/* OVERLAYS */}
      {showHelp&&<HelpOverlay T={T} S={S} binds={binds} onClose={()=>setShowHelp(false)} onKeybinds={()=>{setShowKeys(true);setShowHelp(false);}}/>}
      {showTheme&&<ThemeOverlay T={T} S={S} themeKey={themeKey} onSelect={setThemeKey} ui={ui} setUI={setUI} resetUI={resetUI} resetMx={resetMx} isMatrix={T_base.matrix} onClose={()=>setShowTheme(false)} quizPreferredTheme={quiz.preferredTheme||null} onSetQuizTheme={setQuizTheme}/>}
      {showKeys&&<KeybindsOverlay T={T} S={S} binds={binds} rebinding={rebinding} setRebinding={setRebinding} onReset={()=>{setBinds(DEFAULT_BINDS);showToast("Keybinds reset to defaults");}} onSwapConflict={(keep,clear)=>{const keepKey=binds[keep]?.key;const clearKey=binds[clear]?.key;setBinds(b=>({...b,[keep]:{...b[keep],key:clearKey},[clear]:{...b[clear],key:keepKey}}));showToast(`Swapped "${binds[keep]?.label}" ↔ "${binds[clear]?.label}"`);}} onClose={()=>setShowKeys(false)} showToast={showToast}/>}
      {showPrePlay&&<PrePlayOverlay T={T} S={S} settings={playSettings} onChange={setPlaySettings} onStart={()=>launchPlay(playSettings)} onClose={()=>setShowPrePlay(false)} onCSVTemplate={exportCSVTemplate} allTags={allTags} quizQuestionCount={quiz.questions.length} hasAttempts={[...tryLog,...tempLog].some(e=>e.quizId===quiz.id)}/>}
      {showStats&&<StatsOverlay T={T} S={S} db={db} onClose={()=>setShowStats(false)} onClearStats={id=>{setDB(d=>({...d,quizzes:d.quizzes.map(q=>q.id===id?{...q,stats:{timesPlayed:0,bestScore:null,lastPlayed:null,bestStreak:0}}:q)}));showToast("Stats cleared");}}/>}
      {showLog&&<TryLogOverlay T={T} S={S} tryLog={allTries} tempCount={tempLog.length} db={db} onClose={()=>setShowLog(false)} onDelete={deleteTryEntry} onClear={clearTryLog} onClearTemp={clearTempLog} onExportJSON={exportTryLogJSON} onExportCSV={exportTryLogCSV}/>}
      {showDataMgr&&<DataManagerOverlay T={T} S={S} db={db} tryLog={tryLog} themeKey={themeKey} onClose={()=>setShowDataMgr(false)} onExportAll={exportAll} onImportAll={importAll} onCreateBackup={createBackup} onListBackups={listBackups} onRestoreBackup={restoreBackup} onDeleteBackup={deleteBackup} onGetStorageInfo={getStorageInfo} onResetDB={resetDB} onResetAll={resetAll} onImportFile={importFile} onExportLib={exportLib} onExportTryJSON={exportTryLogJSON} onExportTryCSV={exportTryLogCSV} showToast={showToast}/>}
      {showExitConfirm&&(
        <Overlay T={T} onClose={()=>setShowExitConfirm(false)} title="Exit Quiz?">
          <div style={{fontSize:14,color:T.text,marginBottom:24,lineHeight:1.6}}>Your current progress will be lost. Are you sure you want to exit?</div>
          <div style={{display:"flex",gap:12}}>
            <button style={S.playBtn} onClick={()=>{setShowExitConfirm(false);setMode("edit");clearInterval(timerRef.current);setPaused(false);pausedRef.current=false;}}>Yes, exit</button>
            <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted}} onClick={()=>setShowExitConfirm(false)}>Keep playing</button>
          </div>
        </Overlay>
      )}

      {/* TOP BAR */}
      <header style={S.topBar} className="top-bar" role="banner">
        <span style={{fontFamily:"'Playfair Display',serif",fontSize:16,letterSpacing:"0.06em",color:T.accent,fontStyle:"italic"}} aria-label="QuizMaker application">QuizMaker</span>
        <div style={{display:"flex",gap:4}} role="navigation" aria-label="Mode navigation">
          <button style={{...S.modeBtn,...(mode==="library"?S.modeBtnOn:{})}} onClick={()=>setMode("library")} aria-label={`Library, ${db.quizzes.length} quizzes`} aria-pressed={mode==="library"}>LIBRARY ({db.quizzes.length})</button>
          <button style={{...S.modeBtn,...(mode==="edit"?S.modeBtnOn:{})}} onClick={()=>setMode("edit")} aria-label="Editor" aria-pressed={mode==="edit"}>EDITOR</button>
          <button style={{...S.modeBtn,...(mode==="play"?S.modeBtnOn:{})}} onClick={()=>quiz.questions.length&&setShowPrePlay(true)} disabled={!quiz.questions.length} aria-label={quiz.questions.length?"Play quiz":"No questions to play"} aria-pressed={mode==="play"}>▶ PLAY</button>
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}} role="toolbar" aria-label="Application tools">
          <button style={S.iconBtn} onClick={()=>{setShowTheme(v=>!v);setShowHelp(false);setShowKeys(false);}} aria-label={`Theme: ${T_base.name}. Click to open theme settings`}>◐ {T_base.name}</button>
          <button style={S.iconBtn} onClick={()=>setShowStats(true)} title="Statistics" aria-label="View statistics">📊</button>
          <button style={{...S.iconBtn,position:"relative"}} onClick={()=>setShowLog(true)} title="Try Log / Session Archive" aria-label={`Try log, ${allTries.length} entries`}>
            📋{allTries.length>0&&<span style={{position:"absolute",top:-4,right:-4,background:T.accent,color:T.bg,borderRadius:"50%",fontSize:8,width:14,height:14,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:600}} aria-hidden="true">{allTries.length>99?"99+":allTries.length}</span>}
          </button>
          <button style={S.iconBtn} onClick={()=>setShowDataMgr(true)} title="Data Manager — backup, restore, storage, reset" aria-label="Data Manager">🗄️ Data</button>
          <button
            title={temporaryMode?"TEMPORARY MODE — tries are in-memory only, never saved to storage. Click to switch to persistent.":"PERSISTENT MODE — tries saved to localStorage. Click to switch to temporary."}
            onClick={()=>setTemporaryMode(v=>!v)}
            aria-label={temporaryMode?"Temporary mode active. Click to switch to persistent mode":"Persistent mode active. Click to switch to temporary mode"}
            aria-pressed={temporaryMode}
            style={{...S.iconBtn, borderColor: temporaryMode?T.bad:T.border, color: temporaryMode?T.bad:T.muted, fontWeight: temporaryMode?"600":"normal"}}>
            {temporaryMode?"⏱ TEMP":"💾 SAVE"}
          </button>
          <button style={S.iconBtn} onClick={()=>{setShowHelp(v=>!v);setShowTheme(false);setShowKeys(false);}} aria-label="Help and keyboard shortcuts (F1)">F1 Help</button>
          <div style={{width:1,height:18,background:T.border}} aria-hidden="true"/>
          <label style={S.iconBtn} aria-label="Import quiz file">↑ Import<input type="file" accept=".json,.md,.txt,.html,.csv,.tsv" onChange={importFile} style={{display:"none"}}/></label>
          <ExportMenu T={T} S={S} onJSON={exportJSON} onMD={exportMD} onTXT={exportTXT} onHTML={exportHTML} onCSV={exportCSV} onLib={exportLib} onLogJSON={exportTryLogJSON} onLogCSV={exportTryLogCSV} onFullBackup={exportAll} onShare={shareQuiz} onAllMD={exportAllMD} onAllTXT={exportAllTXT} onAllCSV={exportAllCSV} quizCount={db.quizzes.length}/>
        </div>
      </header>

      {mode==="library"?(
        <LibraryPanel key="library" T={T} S={S} db={db} activeId={db.activeId}
          onOpen={openQuiz} onNew={newQuiz} onDelete={deleteQuiz} onDup={dupQuiz} onExportLib={exportLib} onImport={importFile} onMerge={mergeQuizzes}/>
      ):mode==="edit"?(
        <div style={S.editorLayout} className="editor-layout mode-panel">
          {/* SIDEBAR */}
          <aside style={{...S.sidebar, width: sidebarCollapsed ? 32 : 255, transition:"width .2s ease", overflow: sidebarCollapsed?"hidden":"hidden"}} className="sidebar-panel">
            {/* collapse toggle */}
            <button onClick={()=>setSidebarCollapsed(v=>!v)}
              style={{position:"absolute",top:60,left:sidebarCollapsed?6:230,zIndex:20,width:20,height:20,borderRadius:"50%",background:T.hi,border:`1px solid ${T.border}`,color:T.muted,fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:"left .2s ease"}}>
              {sidebarCollapsed?"›":"‹"}
            </button>
            {!sidebarCollapsed&&<>
            <div style={{padding:"12px 12px 10px",borderBottom:`1px solid ${T.border}`,display:"flex",flexDirection:"column",gap:6}}>
              <input style={S.metaIn} value={quiz.title} onChange={e=>updateMeta("title",e.target.value)} onBlur={e=>commitMeta("title",e.target.value)} placeholder="Quiz title"/>
              <div style={{position:"relative"}}>
                <input style={{...S.metaIn,fontSize:11,opacity:0.6,paddingRight:48}} value={quiz.description} onChange={e=>updateMeta("description",e.target.value)} onBlur={e=>commitMeta("description",e.target.value)} placeholder="Description — shown to players at start of quiz"/>
                <span style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",fontSize:9,color:(quiz.description?.length||0)>120?T.bad:T.dim,pointerEvents:"none"}}>{quiz.description?.length||0}/150</span>
              </div>
            </div>
            <div style={{display:"flex",borderBottom:`1px solid ${T.border}`}}>
              {["questions","bulk"].map(tab=>(
                <button key={tab} onClick={()=>setSideTab(tab)} style={{flex:1,padding:"7px 0",background:"transparent",border:"none",color:sideTab===tab?T.accent:T.muted,fontSize:9,letterSpacing:"0.12em",borderBottom:`2px solid ${sideTab===tab?T.accent:"transparent"}`,cursor:"pointer"}}>{tab.toUpperCase()}</button>
              ))}
            </div>

            {sideTab==="questions"?(
              <>
                <div style={{padding:"8px 8px 4px",borderBottom:`1px solid ${T.border}`,display:"flex",flexDirection:"column",gap:4}}>
                  <div style={{position:"relative"}}>
                    <input style={{...S.metaIn,fontSize:11,padding:"5px 28px 5px 8px",background:T.hi,borderRadius:3,border:`1px solid ${T.border}`,width:"100%"}} value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍 Search questions…"/>
                    {search&&<button onClick={()=>setSearch("")} style={{position:"absolute",right:5,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:T.muted,cursor:"pointer",fontSize:12,lineHeight:1,padding:"1px 3px"}}>✕</button>}
                  </div>
                  {allTags.length>0&&(
                    <div style={{display:"flex",gap:3,flexWrap:"wrap",paddingTop:2}}>
                      <button onClick={()=>setTagFilter("")} style={{fontSize:9,padding:"2px 7px",borderRadius:10,border:`1px solid ${!tagFilter?T.accent:T.border}`,background:!tagFilter?T.accent:"transparent",color:!tagFilter?T.bg:T.muted,cursor:"pointer"}}>All</button>
                      {allTags.map(tag=>(
                        <button key={tag} onClick={()=>setTagFilter(tag===tagFilter?"":tag)} style={{fontSize:9,padding:"2px 7px",borderRadius:10,border:`1px solid ${tag===tagFilter?T.accent:T.border}`,background:tag===tagFilter?T.accent:"transparent",color:tag===tagFilter?T.bg:T.muted,cursor:"pointer"}}>{tag}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{flex:1,overflowY:"auto",padding:"4px 6px"}}>
                  {/* P-E: bulk delete toolbar */}
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4,padding:"2px 2px"}}>
                    <button onClick={()=>{setBulkSelect(b=>!b);setBulkIds(new Set());}} style={{fontSize:9,padding:"3px 8px",borderRadius:3,border:`1px solid ${bulkSelect?T.accent:T.border}`,background:bulkSelect?T.accent+"22":"transparent",color:bulkSelect?T.accent:T.muted,cursor:"pointer",letterSpacing:"0.06em"}}>{bulkSelect?"✕ Cancel":"☑ Select"}</button>
                    {bulkSelect&&bulkIds.size>0&&(
                      <button onClick={()=>{pushUndo(quiz);const rem=quiz.questions.filter(q=>!bulkIds.has(q.id));setQuiz(q=>({...q,questions:rem}));setSelectedId(rem[0]?.id||null);setBulkIds(new Set());setBulkSelect(false);showToast(`Deleted ${bulkIds.size} question${bulkIds.size>1?"s":""}`);}} style={{fontSize:9,padding:"3px 8px",borderRadius:3,border:`1px solid ${T.bad}`,background:T.bad+"22",color:T.bad,cursor:"pointer",letterSpacing:"0.06em"}}>🗑 Delete {bulkIds.size}</button>
                    )}
                    {bulkSelect&&<button onClick={()=>{if(bulkIds.size===filteredQs.length)setBulkIds(new Set());else setBulkIds(new Set(filteredQs.map(q=>q.id)));}} style={{fontSize:9,padding:"3px 8px",borderRadius:3,border:`1px solid ${T.border}`,background:"transparent",color:T.muted,cursor:"pointer"}}>{bulkIds.size===filteredQs.length?"None":"All"}</button>}
                  </div>
                  {filteredQs.length===0&&<div style={{textAlign:"center",fontSize:11,color:T.muted,padding:"20px 0",opacity:.5}}>{search?`No matches for "${search}"`:tagFilter?`No questions tagged "${tagFilter}"`:"No questions yet"}</div>}
                  {filteredQs.map((q)=>(
                    <div key={q.id}
                      ref={el=>{ if(el) qRowsRef.current[q.id]=el; else delete qRowsRef.current[q.id]; }}
                      tabIndex={0}
                      role="option"
                      aria-selected={q.id===selectedId}
                      onClick={()=>{ if(bulkSelect){setBulkIds(s=>{const n=new Set(s);n.has(q.id)?n.delete(q.id):n.add(q.id);return n;});}else{setSelectedId(q.id);}}}
                      onKeyDown={ev=>{
                        if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();setSelectedId(q.id);}
                        if(ev.key==="Delete"||ev.key==="Backspace"){ev.preventDefault();ev.stopPropagation();deleteQ(q.id);}
                        if((ev.ctrlKey||ev.metaKey)&&ev.key==="d"){ev.preventDefault();dupQEditor(q.id);}
                      }}
                      onFocus={ev=>{ev.currentTarget.style.boxShadow=`0 0 0 2px ${T.dim}`;}}
                      onBlur={ev=>{ev.currentTarget.style.boxShadow="none";}}
                      draggable={!bulkSelect}
                      onDragStart={ev=>{dragQRef.current=q.id;ev.dataTransfer.effectAllowed="move";ev.currentTarget.style.opacity="0.5";}}
                      onDragEnd={ev=>{dragQRef.current=null;ev.currentTarget.style.opacity="1";}}
                      onDragOver={ev=>{ev.preventDefault();ev.dataTransfer.dropEffect="move";ev.currentTarget.style.background=T.hi;}}
                      onDragLeave={ev=>{ev.currentTarget.style.background=q.id===selectedId?T.hi:"transparent";}}
                      onDrop={ev=>{ev.preventDefault();ev.currentTarget.style.background=q.id===selectedId?T.hi:"transparent";if(dragQRef.current&&dragQRef.current!==q.id)dragMoveQ(dragQRef.current,q.id);}}
                      style={{display:"flex",alignItems:"flex-start",gap:7,padding:"7px 7px",borderRadius:4,cursor:"pointer",marginBottom:2,border:`1px solid ${bulkIds.has(q.id)?T.accent:q.id===selectedId?T.border:"transparent"}`,background:bulkIds.has(q.id)?T.accent+"18":q.id===selectedId?T.hi:"transparent",transition:"background .1s",outline:"none"}}>
                      {bulkSelect
                        ? <span style={{width:14,height:14,borderRadius:3,border:`2px solid ${bulkIds.has(q.id)?T.accent:T.border}`,background:bulkIds.has(q.id)?T.accent:"transparent",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",marginTop:2,fontSize:9,color:T.bg}}>{bulkIds.has(q.id)?"✓":""}</span>
                        : <span style={{fontSize:10,color:T.muted,width:8,flexShrink:0,paddingTop:3,cursor:"grab",opacity:.4,userSelect:"none"}} title="Drag to reorder">⠿</span>
                      }
                      <span style={{fontSize:10,color:T.muted,width:14,flexShrink:0,paddingTop:2}}>{quiz.questions.indexOf(q)+1}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:9,color:T.dim,marginBottom:1,letterSpacing:"0.08em",display:"flex",gap:4,alignItems:"center"}}>
                          <span>{q.type==="true_false"?"T/F":q.type==="multi_select"?"MS":"MC"}</span>
                          {q.difficulty&&<span style={{color:q.difficulty==="easy"?T.ok:q.difficulty==="medium"?T.dim:T.bad,border:`1px solid ${q.difficulty==="easy"?T.ok:q.difficulty==="medium"?T.dim:T.bad}`,borderRadius:3,padding:"0 3px",fontSize:8}}>{q.difficulty}</span>}
                        </div>
                        <div style={{fontSize:11,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{q.body||<span style={{opacity:.35}}>No text</span>}</div>
                        {(q.tags||[]).length>0&&<div style={{display:"flex",gap:2,marginTop:2,flexWrap:"wrap"}}>{q.tags.map(tg=><span key={tg} style={{fontSize:8,padding:"1px 5px",borderRadius:8,background:T.hi,border:`1px solid ${T.border}`,color:T.muted}}>{tg}</span>)}</div>}
                      </div>
                      <div style={{display:"flex",flexDirection:"column",gap:1,flexShrink:0}}>
                        <button style={S.tinyBtn} onClick={ev=>{ev.stopPropagation();moveQ(q.id,-1);}}>↑</button>
                        <button style={S.tinyBtn} onClick={ev=>{ev.stopPropagation();moveQ(q.id,1);}}>↓</button>
                        <button style={S.tinyBtn} onClick={ev=>{ev.stopPropagation();dupQEditor(q.id);}}>⧉</button>
                        <button style={{...S.tinyBtn,color:T.bad}} onClick={ev=>{ev.stopPropagation();deleteQ(q.id);}}>✕</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{padding:"6px 8px",borderTop:`1px solid ${T.border}`,display:"flex",gap:4,alignItems:"center"}}>
                  <span style={{fontSize:9,color:T.muted,flex:1}}>{quiz.questions.length} Q{quiz.questions.length!==1?"s":""}</span>
                  <button style={{...S.tinyBtn,fontSize:9,padding:"2px 6px",border:`1px solid ${T.border}`,borderRadius:2}} onClick={undo} title="Undo (Ctrl+Z)">↩</button>
                  <button style={{...S.tinyBtn,fontSize:9,padding:"2px 6px",border:`1px solid ${T.border}`,borderRadius:2}} onClick={redo} title="Redo (Ctrl+Shift+Z)">↪</button>
                </div>
                <div style={{padding:"8px",borderTop:`1px solid ${T.border}`,display:"flex",flexDirection:"column",gap:5}}>
                  <button style={S.addBtn} onClick={()=>addQ("multiple_choice")}>+ Multiple Choice</button>
                  <button style={S.addBtn} onClick={()=>addQ("true_false")}>+ True / False</button>
                  <button style={S.addBtn} onClick={()=>addQ("multi_select")}>+ Multi-Select</button>
                </div>
              </>
            ):(
              <BulkPanel T={T} S={S} onImport={onBulkImport}/>
            )}
            </>}
          </aside>

          {/* EDITOR MAIN */}
          <main style={{flex:1,overflowY:"auto",padding:"36px 44px",position:"relative",zIndex:1}} className="editor-main">
            {selectedQ&&sideTab==="questions"?(
              <QuestionEditor question={selectedQ} T={T} S={S} onChange={patch=>updateQ(selectedQ.id,patch)} allTags={libraryAllTags}/>
            ):(
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"60vh",gap:14,opacity:.65}}>
                <div style={{fontFamily:"'Playfair Display',serif",fontSize:48,color:T.accent,fontStyle:"italic"}}>QuizMaker</div>
                <div style={{fontSize:12,letterSpacing:"0.12em"}}>{sideTab==="bulk"?"Paste questions in the Bulk tab":"Add a question to get started"}</div>
              </div>
            )}
          </main>
        </div>
      ):(
        <PlayMode quiz={quiz} orderedQs={orderedQsMemo} playIndex={playIndex} chosen={chosen} setChosen={(v)=>dispatchPlay({type:"SET_CHOSEN",value:v})} toggleChosen={(v)=>dispatchPlay({type:"TOGGLE_CHOSEN",value:v})}
          answers={answers} playDone={playDone} lastAnswered={lastAnswered} score={score} optionMap={optionMap}
          showExplanations={playSettings.showExplanations}
          examMode={playSettings.examMode}
          weakMode={playSettings.weakMode}
          quizTryLog={[...tryLog,...tempLog].filter(e=>e.quizId===quiz.id)}
          streak={streak} timeLeft={timeLeft} timeLimit={playSettings.timeLimit}
          paused={paused} onPause={togglePause} elapsedMs={elapsedMs}
          onSubmit={submitAnswer} onNext={nextQ} onBack={()=>{ const prevQ=orderedQsMemo[playIndex-1]; const prevAns=prevQ?answers.find(a=>a.questionId===prevQ.id):null; dispatchPlay({type:"PREV_Q",prevChosen:prevAns?.chosen??null,prevQId:prevQ?.id}); }} onSkip={skipAnswer} onRestart={()=>setShowPrePlay(true)}
          onEdit={()=>setShowExitConfirm(true)} onEditDirect={()=>setMode("edit")} T={T} S={S}
          exportJSON={()=>dl(resultsToJSON(quiz,answers),slug()+"_results.json","application/json")}
          exportMD={(mode)=>dl(resultsToMD(quiz,answers,mode),slug()+"_results_"+mode+".md","text/markdown")}
          exportTXT={(mode)=>dl(resultsToTXT(quiz,answers,mode),slug()+"_results_"+mode+".txt","text/plain")}
          passThreshold={playSettings.passThreshold}
          sessionBestStreak={sessionBestStreak}/>
      )}
    </div>
  );
}

