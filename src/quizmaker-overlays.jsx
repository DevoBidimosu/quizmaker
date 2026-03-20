// ============================================================
// quizmaker-overlays.jsx
// All overlay and panel components (editor, library, data mgr, try log, stats, help, theme, keybinds)
// ============================================================
import { useState, useEffect, useRef, memo } from "react";
import { analyzeQuizLog, formatKey, csvToQuiz, parseBulkMD, txtToQuiz, htmlToQuiz, THEMES, THEME_GROUPS, quizletToQuiz, isQuizletFormat, googleFormsToQuiz, isGoogleFormsCSV, isExamReportFormat, examReportToQuiz } from "./quizmaker-data.js";

// ─── P-D: FOCUS TRAP HOOK ─────────────────────────────────────────────────────
function useFocusTrap(active=true) {
  const ref = useRef(null);
  useEffect(()=>{
    if(!active||!ref.current) return;
    const el = ref.current;
    const focusable = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const getFocusable = ()=>Array.from(el.querySelectorAll(focusable)).filter(e=>!e.closest('[aria-hidden="true"]'));
    // Focus first element on mount
    const first = getFocusable()[0];
    if(first) { setTimeout(()=>first.focus(),30); }
    const trap = (e)=>{
      if(e.key!=="Tab") return;
      const nodes = getFocusable();
      if(!nodes.length) return;
      const firstEl=nodes[0], lastEl=nodes[nodes.length-1];
      if(e.shiftKey){ if(document.activeElement===firstEl){e.preventDefault();lastEl.focus();} }
      else { if(document.activeElement===lastEl){e.preventDefault();firstEl.focus();} }
    };
    el.addEventListener("keydown",trap);
    return()=>el.removeEventListener("keydown",trap);
  },[active]);
  return ref;
}

// ─── TRY LOG OVERLAY ──────────────────────────────────────────────────────────
export function TryLogOverlay({T,S,tryLog,tempCount=0,db:_db,onClose,onDelete,onClear,onClearTemp,onExportJSON,onExportCSV}) { // eslint-disable-line no-unused-vars
  const [tab,        setTab]        = useState("tries");
  const [filterQuiz, setFilterQuiz] = useState("all");
  const [filterMode, setFilterMode] = useState("all"); // "all"|"saved"|"temp"
  const [inclTempAnalysis, setInclTempAnalysis] = useState(false); // analysis excludes temp by default
  const [expandedId, setExpandedId] = useState(null);

  const savedCount = tryLog.filter(e=>!e.temporary).length;

  const quizIds   = [...new Set(tryLog.map(e=>e.quizId))];
  const quizNames = {};
  tryLog.forEach(e=>{ quizNames[e.quizId]=e.quizTitle; });

  const filtered = tryLog.filter(e=>{
    if(filterQuiz!=="all" && e.quizId!==filterQuiz) return false;
    if(filterMode==="saved" && e.temporary) return false;
    if(filterMode==="temp"  && !e.temporary) return false;
    return true;
  }).slice().reverse();

  // Analysis: by default exclude temporary tries (they're practice runs, not for tracking)
  const analysisPool = tryLog.filter(e=> inclTempAnalysis ? true : !e.temporary);
  const analysisEntries = filterQuiz==="all" ? analysisPool : analysisPool.filter(e=>e.quizId===filterQuiz);
  const analysis   = analyzeQuizLog(analysisEntries);
  const mastered   = analysis.filter(q=>q.rate>=80);
  const struggling = analysis.filter(q=>q.rate<50 && q.total>=2);

  const fmt      = (iso) => { try{ const d=new Date(iso); return d.toLocaleDateString()+' '+d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }catch{ return iso; } };
  const pctColor = (p) => p>=80?T.ok:p>=50?T.dim:T.bad;
  const chipStyle = (active,col) => ({fontSize:9,padding:"2px 8px",borderRadius:10,border:`1px solid ${active?(col||T.accent):T.border}`,background:active?(col||T.accent):T.hi,color:active?T.bg:T.muted,cursor:"pointer",letterSpacing:"0.06em"});

  return (
    <Overlay T={T} onClose={onClose} title="Try Log">
      {/* header counts */}
      <div style={{display:"flex",gap:10,marginBottom:14,marginTop:-4}}>
        <div style={{fontSize:10,color:T.muted}}>
          <span style={{color:T.text,fontWeight:600}}>{savedCount}</span> saved &nbsp;·&nbsp;
          <span style={{color:tempCount>0?T.dim:T.muted,fontWeight:tempCount>0?600:"normal"}}>{tempCount}</span> temp (session only)
        </div>
        <div style={{flex:1}}/>
        <div style={{fontSize:9,color:T.muted,opacity:.6}}>temp tries are never written to storage</div>
      </div>

      {/* tabs */}
      <div style={{display:"flex",borderBottom:`1px solid ${T.border}`,marginBottom:14}}>
        {[["tries","📋 Tries"],["analysis","📊 Analysis"]].map(([k,lbl])=>(
          <button key={k} onClick={()=>setTab(k)}
            style={{flex:1,padding:"8px 0",background:"transparent",border:"none",borderBottom:`2px solid ${tab===k?T.accent:"transparent"}`,color:tab===k?T.accent:T.muted,fontSize:10,letterSpacing:"0.1em",cursor:"pointer"}}>{lbl}
          </button>
        ))}
      </div>

      {/* quiz filter (shared) */}
      <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
        <select value={filterQuiz} onChange={e=>setFilterQuiz(e.target.value)}
          style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:3,color:T.text,fontSize:11,padding:"4px 8px",outline:"none"}}>
          <option value="all">All quizzes</option>
          {quizIds.map(id=><option key={id} value={id}>{quizNames[id]||id}</option>)}
        </select>

        {tab==="tries"&&(
          <div style={{display:"flex",gap:4}}>
            {[["all","All"],["saved","💾 Saved"],["temp","⏱ Temp"]].map(([m,lbl])=>(
              <button key={m} onClick={()=>setFilterMode(m)} style={chipStyle(filterMode===m, m==="temp"?T.dim:undefined)}>{lbl}</button>
            ))}
          </div>
        )}
        {tab==="analysis"&&(
          <button onClick={()=>setInclTempAnalysis(v=>!v)} style={chipStyle(inclTempAnalysis, T.dim)} title="Include temporary tries in analysis">
            {inclTempAnalysis?"⏱ incl. temp":"⏱ excl. temp"}
          </button>
        )}
        <div style={{flex:1}}/>
        {tab==="tries"&&<span style={{fontSize:10,color:T.muted}}>{filtered.length} entr{filtered.length===1?"y":"ies"}</span>}
      </div>

      {/* TRIES TAB */}
      {tab==="tries"&&(
        <div style={{maxHeight:400,overflowY:"auto"}}>
          {filtered.length===0&&(
            <div style={{textAlign:"center",padding:"40px 0",color:T.muted,fontSize:12,opacity:.5}}>
              {filterMode==="temp"?"No temporary tries this session.":"No tries yet — complete a quiz to record a try."}
            </div>
          )}
          {filtered.map(entry=>(
            <div key={entry.id}>
              <div style={{display:"flex",alignItems:"center",gap:10,padding:"8px 12px",borderBottom:`1px solid ${T.border}`,cursor:"pointer",background:entry.temporary?"transparent":"transparent",borderLeft:`3px solid ${entry.temporary?T.dim:T.border}`}}
                onClick={()=>setExpandedId(expandedId===entry.id?null:entry.id)}>
                <div style={{width:42,height:42,borderRadius:"50%",background:T.hi,border:`2px solid ${pctColor(entry.pct)}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                  <span style={{fontSize:12,fontWeight:600,color:pctColor(entry.pct)}}>{entry.pct}%</span>
                </div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:12,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{entry.quizTitle}</div>
                  <div style={{fontSize:10,color:T.muted,marginTop:1}}>
                    {fmt(entry.date)} · {entry.score}/{entry.total} correct
                    {(()=>{const sk=entry.answers?.filter(a=>a.chosenText==null&&!a.correct).length||0;return sk>0?<span style={{color:T.dim}}> · ⏱ {sk} skipped</span>:null;})()}
                    {entry.elapsedMs>0&&(()=>{const s=Math.round(entry.elapsedMs/1000);return <span style={{opacity:.6}}> · {s<60?s+"s":Math.floor(s/60)+"m "+s%60+"s"}</span>;})()}
                  </div>
                </div>
                {entry.temporary&&(
                  <span style={{fontSize:9,padding:"2px 6px",borderRadius:8,border:`1px solid ${T.dim}`,color:T.dim,letterSpacing:"0.06em"}}>TEMP</span>
                )}
                <span style={{fontSize:10,color:T.muted}}>{expandedId===entry.id?"▲":"▼"}</span>
              </div>
              {expandedId===entry.id&&(
                <div style={{background:T.hi,borderBottom:`1px solid ${T.border}`,padding:"10px 14px",borderLeft:`3px solid ${entry.temporary?T.dim:T.border}`}}>
                  {entry.temporary&&(
                    <div style={{fontSize:9,color:T.dim,marginBottom:8,padding:"4px 8px",background:T.surface,borderRadius:3,letterSpacing:"0.06em"}}>
                      ⏱ TEMPORARY — this try is in-memory only and will not survive a page reload. It is excluded from exports.
                    </div>
                  )}
                  {entry.answers.map((a,i)=>{
                    const skipped=a.chosenText==null&&!a.correct;
                    return (
                    <div key={i} style={{display:"flex",gap:8,marginBottom:6,alignItems:"flex-start"}}>
                      <span style={{fontSize:10,color:a.correct?T.ok:skipped?T.muted:T.bad,flexShrink:0,marginTop:1}}>{a.correct?"✓":skipped?"⏱":"✗"}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:11,color:T.text}}>{a.questionBody}</div>
                        <div style={{fontSize:10,color:T.muted,marginTop:1}}>
                          Your: <span style={{color:a.correct?T.ok:skipped?T.muted:T.bad}}>{skipped?"— skipped":a.chosenText||"—"}</span>
                          {!a.correct&&!skipped&&<> · Correct: <span style={{color:T.ok}}>{a.correctText}</span></>}
                          {a.questionElapsedMs>0&&<span style={{opacity:.5}}> · {(()=>{const s=Math.round(a.questionElapsedMs/1000);return s<60?s+"s":Math.floor(s/60)+"m "+s%60+"s";})()}</span>}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                  <div style={{display:"flex",gap:8,marginTop:8,paddingTop:8,borderTop:`1px solid ${T.border}`}}>
                    <button onClick={()=>onDelete(entry.id)}
                      style={{fontSize:10,padding:"3px 10px",background:"transparent",border:`1px solid ${T.bad}66`,color:T.bad,borderRadius:3,cursor:"pointer"}}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ANALYSIS TAB */}
      {tab==="analysis"&&(
        <div style={{maxHeight:400,overflowY:"auto"}}>
          {analysisEntries.length===0&&(
            <div style={{textAlign:"center",padding:"40px 0",color:T.muted,fontSize:12,opacity:.5}}>
              No {inclTempAnalysis?"":"saved "}tries yet for this quiz.
            </div>
          )}
          {analysisEntries.length>0&&<>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(100px,1fr))",gap:8,marginBottom:14}}>
              {(()=>{
                const withElapsed=analysisEntries.filter(e=>e.elapsedMs>0);
                const avgElapsedMs=withElapsed.length?Math.round(withElapsed.reduce((a,e)=>a+e.elapsedMs,0)/withElapsed.length):0;
                const fmtEl=(ms)=>{if(!ms)return"—";const s=Math.round(ms/1000);return s<60?s+"s":Math.floor(s/60)+"m "+s%60+"s";};
                return [
                  ["Tries",       analysisEntries.length],
                  ["Avg Score",   Math.round(analysisEntries.reduce((a,e)=>a+e.pct,0)/analysisEntries.length)+"%"],
                  ["Questions",   analysis.length],
                  ["Skipped",     analysis.reduce((a,q)=>a+(q.skipped||0),0)],
                  ...(avgElapsedMs>0?[["Avg Time", fmtEl(avgElapsedMs)]]:[] ),
                ].map(([lbl,val])=>(
                  <div key={lbl} style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:6,padding:"10px 12px",textAlign:"center"}}>
                    <div style={{fontSize:18,fontWeight:600,color:T.accent}}>{val}</div>
                    <div style={{fontSize:9,color:T.muted,letterSpacing:"0.1em",marginTop:2}}>{lbl}</div>
                  </div>
                ));
              })()}
            </div>

            {(()=>{
              // Build per-question avg elapsed from questionElapsedMs (IMPR-I)
              const qElapsedMap={};
              analysisEntries.forEach(e=>e.answers?.forEach(a=>{
                if((a.questionElapsedMs||0)>0){
                  if(!qElapsedMap[a.questionId])qElapsedMap[a.questionId]={sum:0,count:0};
                  qElapsedMap[a.questionId].sum+=a.questionElapsedMs;
                  qElapsedMap[a.questionId].count++;
                }
              }));
              const fmtQ=(ms)=>{if(!ms)return null;const s=Math.round(ms/1000);return s<60?s+"s":Math.floor(s/60)+"m "+s%60+"s";};
              const hasQElapsed=Object.keys(qElapsedMap).length>0;
              return <>

            {struggling.length>0&&<>
              <div style={{fontSize:9,letterSpacing:"0.12em",color:T.bad,marginBottom:8}}>⚠ STRUGGLING — correct &lt;50% across tries</div>
              {struggling.map(q=>(
                <div key={q.questionId} style={{marginBottom:8,padding:"8px 10px",background:T.hi,borderRadius:4,borderLeft:`3px solid ${T.bad}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                    <div style={{fontSize:11,color:T.text,flex:1}}>{q.body}</div>
                    <span style={{fontSize:13,fontWeight:600,color:T.bad,flexShrink:0}}>{q.rate}%</span>
                  </div>
                  <div style={{fontSize:9,color:T.muted,marginTop:3}}>✓ {q.correctText} · {q.correct}/{q.total} correct{q.skipped>0?` · ⏱ ${q.skipped} skipped`:""}</div>
                  <div style={{marginTop:5,height:3,background:T.surface,borderRadius:2}}>
                    <div style={{width:`${q.rate}%`,height:"100%",background:T.bad,borderRadius:2}}/>
                  </div>
                </div>
              ))}
            </>}

            {mastered.length>0&&<>
              <div style={{fontSize:9,letterSpacing:"0.12em",color:T.ok,margin:"14px 0 8px"}}>✓ MASTERED — correct ≥80%</div>
              {mastered.map(q=>(
                <div key={q.questionId} style={{marginBottom:5,padding:"6px 10px",background:T.hi,borderRadius:4,borderLeft:`3px solid ${T.ok}`,display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                  <div style={{fontSize:11,color:T.muted,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{q.body}</div>
                  <span style={{fontSize:12,fontWeight:600,color:T.ok,flexShrink:0}}>{q.rate}%</span>
                </div>
              ))}
            </>}

            <div style={{fontSize:9,letterSpacing:"0.12em",color:T.muted,margin:"14px 0 8px"}}>ALL QUESTIONS — worst first{hasQElapsed?" · ⏱ avg time per question":""}</div>
            {analysis.map(q=>{
              const qe=qElapsedMap[q.questionId];
              const avgQTime=qe&&qe.count>0?Math.round(qe.sum/qe.count):0;
              const qTimeFmt=fmtQ(avgQTime);
              return (
              <div key={q.questionId} style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,padding:"5px 8px",background:T.hi,borderRadius:3}}>
                <div style={{flex:1,minWidth:0,fontSize:11,color:T.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{q.body}</div>
                <span style={{fontSize:10,color:T.muted,flexShrink:0}}>{q.correct}/{q.total}</span>
                {qTimeFmt&&<span style={{fontSize:9,color:T.dim,flexShrink:0,opacity:.7}}>⏱{qTimeFmt}</span>}
                <div style={{width:48,height:4,background:T.surface,borderRadius:2,flexShrink:0}}>
                  <div style={{width:`${q.rate}%`,height:"100%",background:pctColor(q.rate),borderRadius:2}}/>
                </div>
                <span style={{fontSize:11,fontWeight:600,color:pctColor(q.rate),flexShrink:0,width:32,textAlign:"right"}}>{q.rate}%</span>
              </div>
              );
            })}
              </>;
            })()}
          </>}
        </div>
      )}

      {/* footer */}
      <div style={{display:"flex",gap:8,marginTop:14,paddingTop:12,borderTop:`1px solid ${T.border}`,flexWrap:"wrap",alignItems:"center"}}>
        <button onClick={onExportJSON} style={{...S.iconBtn,fontSize:10}} title="Exports saved tries only">↓ JSON</button>
        <button onClick={onExportCSV}  style={{...S.iconBtn,fontSize:10}} title="Exports saved tries only">↓ CSV</button>
        <div style={{flex:1}}/>
        {tempCount>0&&<button onClick={()=>{if(window.confirm(`Clear ${tempCount} temporary tr${tempCount===1?"y":"ies"}? This cannot be undone.`))onClearTemp();}} style={{fontSize:10,padding:"4px 10px",background:"transparent",border:`1px solid ${T.dim}66`,color:T.dim,borderRadius:3,cursor:"pointer"}}>Clear temp ({tempCount})</button>}
        {filterQuiz!=="all"&&<button onClick={()=>{const name=quizNames[filterQuiz]||"this quiz";if(window.confirm(`Clear all saved tries for "${name}"? This cannot be undone.`))onClear(filterQuiz);}} style={{fontSize:10,padding:"4px 10px",background:"transparent",border:`1px solid ${T.bad}66`,color:T.bad,borderRadius:3,cursor:"pointer"}}>Clear this quiz</button>}
        <button onClick={()=>{if(window.confirm(`Clear ALL saved tries (${tryLog.filter(e=>!e.temporary).length} entries)? This cannot be undone.`))onClear(null);}} style={{fontSize:10,padding:"4px 10px",background:"transparent",border:`1px solid ${T.bad}66`,color:T.bad,borderRadius:3,cursor:"pointer"}}>Clear all saved</button>
      </div>
    </Overlay>
  );
}

// ─── DATA MANAGER OVERLAY ─────────────────────────────────────────────────────
export function DataManagerOverlay({T,S:_S,db,tryLog,themeKey:_themeKey,onClose,onExportAll,onImportAll,onCreateBackup,onListBackups,onRestoreBackup,onDeleteBackup,onGetStorageInfo,onResetDB,onResetAll,onImportFile,onExportLib,onExportTryJSON,onExportTryCSV,showToast}) { // eslint-disable-line no-unused-vars
  const [tab,         setTab]         = useState("overview");  // overview | backups | storage | raw
  const [backups,     setBackups]     = useState(()=>onListBackups());
  const [storageInfo, setStorageInfo] = useState(()=>onGetStorageInfo());
  const [rawTab,      setRawTab]      = useState("library");   // library | trylog
  const [rawValue,    setRawValue]    = useState(() => JSON.stringify(db, null, 2));
  const [rawError,    setRawError]    = useState("");
  const [confirmReset,setConfirmReset]= useState(null);        // null | "db" | "all"

  const refreshBackups = () => setBackups(onListBackups());
  const refreshStorage = () => setStorageInfo(onGetStorageInfo());

  const fmtBytes = (b) => b<1024?b+"B":b<1024*1024?(b/1024).toFixed(1)+"KB":(b/1024/1024).toFixed(2)+"MB";
  const fmtDate  = (iso) => { try{ return new Date(iso).toLocaleString(); }catch{ return iso||"?"; } };

  const openRaw = (which) => {
    setRawTab(which);
    if(which==="library") setRawValue(JSON.stringify(db,null,2));
    if(which==="trylog")  setRawValue(JSON.stringify({entries:tryLog},null,2));
    setRawError("");
    setTab("raw");
  };

  const applyRaw = () => {
    try {
      const parsed = JSON.parse(rawValue);
      if(rawTab==="library") {
        if(!parsed.quizzes||!parsed.activeId) { setRawError("Invalid library format — needs {quizzes,activeId}"); return; }
        onImportAll({_type:"quizmaker_full_backup",library:parsed});
        showToast("Library updated from raw JSON");
      } else {
        if(!Array.isArray(parsed?.entries)) { setRawError("Invalid try log format — needs {entries:[...]}"); return; }
        onImportAll({_type:"quizmaker_full_backup",tryLog:parsed});
        showToast("Try log updated from raw JSON");
      }
      setRawError("");
    } catch(e) { setRawError("JSON parse error: "+e.message); }
  };

  const sectionHead = (label) => (
    <div style={{fontSize:9,letterSpacing:"0.14em",color:T.muted,marginBottom:8,marginTop:16,paddingBottom:4,borderBottom:`1px solid ${T.border}`}}>{label}</div>
  );
  const btn = (label,onClick,variant="ghost",title="") => {
    const base = {fontSize:11,padding:"7px 14px",borderRadius:4,cursor:"pointer",fontFamily:"'DM Mono',monospace",letterSpacing:"0.04em"};
    const styles = {
      primary: {...base,background:T.accent,color:T.bg,border:"none",fontWeight:600},
      ghost:   {...base,background:"transparent",border:`1px solid ${T.border}`,color:T.text},
      danger:  {...base,background:"transparent",border:`1px solid ${T.bad}88`,color:T.bad},
    };
    return <button style={styles[variant]||styles.ghost} onClick={onClick} title={title}>{label}</button>;
  };

  const storageTotal = storageInfo.total;
  const qmBytes = Object.values(storageInfo.breakdown||{}).reduce((a,b)=>a+b,0);
  const lsKeys = [
    {key:"quizmaker_db_v2",    label:"Library",      bytes:storageInfo.breakdown?.["quizmaker_db_v2"]||0},
    {key:"quizmaker_log_v1",   label:"Try Log",      bytes:storageInfo.breakdown?.["quizmaker_log_v1"]||0},
    {key:"quizmaker_play_v1",  label:"Play Settings",bytes:storageInfo.breakdown?.["quizmaker_play_v1"]||0},
    {key:"quizmaker_undo_v1",  label:"Undo History", bytes:storageInfo.breakdown?.["quizmaker_undo_v1"]||0},
    {key:"quizmaker_redo_v1",  label:"Redo History", bytes:storageInfo.breakdown?.["quizmaker_redo_v1"]||0},
    {key:"quizmaker_binds_v1", label:"Keybinds",     bytes:storageInfo.breakdown?.["quizmaker_binds_v1"]||0},
    {key:"quizmaker_theme",    label:"Theme",        bytes:storageInfo.breakdown?.["quizmaker_theme"]||0},
    {key:"quizmaker_ui",       label:"UI Settings",  bytes:storageInfo.breakdown?.["quizmaker_ui"]||0},
  ];

  return (
    <Overlay T={T} onClose={onClose} title="🗄️ Data Manager">
      {/* tabs */}
      <div style={{display:"flex",borderBottom:`1px solid ${T.border}`,marginBottom:14,marginTop:-4}}>
        {[["overview","Overview"],["backups","Backups"],["storage","Storage"],["raw","Raw Edit"]].map(([k,lbl])=>(
          <button key={k} onClick={()=>setTab(k)}
            style={{flex:1,padding:"8px 0",background:"transparent",border:"none",borderBottom:`2px solid ${tab===k?T.accent:"transparent"}`,color:tab===k?T.accent:T.muted,fontSize:10,letterSpacing:"0.08em",cursor:"pointer"}}>{lbl}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab==="overview"&&(
        <div style={{maxHeight:480,overflowY:"auto"}}>
          {sectionHead("QUICK STATS")}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:4}}>
            {[["Quizzes",db.quizzes.length],["Questions",db.quizzes.reduce((a,q)=>a+(q.questions?.length||0),0)],["Saved Tries",tryLog.filter(e=>!e.temporary).length]].map(([l,v])=>(
              <div key={l} style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:6,padding:"10px",textAlign:"center"}}>
                <div style={{fontSize:20,fontWeight:700,color:T.accent}}>{v}</div>
                <div style={{fontSize:9,color:T.muted,letterSpacing:"0.1em",marginTop:2}}>{l}</div>
              </div>
            ))}
          </div>

          {sectionHead("EXPORT")}
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:8}}>
            {btn("↓ Full Backup (JSON)", onExportAll, "primary", "Export everything: library + tries + settings in one file")}
            {btn("↓ Library JSON",       onExportLib,  "ghost")}
            {btn("↓ Tries JSON",         onExportTryJSON, "ghost")}
            {btn("↓ Tries CSV",          onExportTryCSV,  "ghost")}
          </div>

          {sectionHead("IMPORT")}
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:8}}>
            <label style={{fontSize:11,padding:"7px 14px",borderRadius:4,cursor:"pointer",background:"transparent",border:`1px solid ${T.border}`,color:T.text,fontFamily:"'DM Mono',monospace"}}>
              ↑ Import File (any format)
              <input type="file" accept=".json,.md,.txt,.html,.csv,.tsv" multiple onChange={onImportFile} style={{display:"none"}}/>
            </label>
          </div>
          <div style={{fontSize:10,color:T.muted,lineHeight:1.6}}>
            Accepts: full backup JSON, library JSON, single quiz (JSON/MD/TXT/HTML), try log JSON, or CSV questions.
          </div>

          {sectionHead("BROWSER BACKUPS")}
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {btn("💾 Save backup now", ()=>{ onCreateBackup(); refreshBackups(); refreshStorage(); }, "primary", "Save a snapshot to browser localStorage (keeps last 5)")}
            {btn("View backups →", ()=>setTab("backups"), "ghost")}
          </div>

          {sectionHead("DANGER ZONE")}
          {confirmReset===null&&(
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {btn("Reset library to default", ()=>setConfirmReset("db"), "danger")}
              {btn("Clear ALL data",           ()=>setConfirmReset("all"), "danger")}
            </div>
          )}
          {confirmReset&&(
            <div style={{padding:"12px 14px",background:T.pBad||"#200808",border:`1px solid ${T.bad}66`,borderRadius:6}}>
              <div style={{fontSize:12,color:T.bad,marginBottom:10}}>
                {confirmReset==="db"?"This will reset the quiz library to the default sample quiz. Your try log is kept.":"This will delete ALL data — library, try log, and settings. Cannot be undone."}
              </div>
              <div style={{display:"flex",gap:8}}>
                {btn("Yes, "+( confirmReset==="db"?"reset library":"clear everything"), ()=>{ confirmReset==="db"?onResetDB():onResetAll(); setConfirmReset(null); }, "danger")}
                {btn("Cancel", ()=>setConfirmReset(null), "ghost")}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BACKUPS TAB */}
      {tab==="backups"&&(
        <div style={{maxHeight:480,overflowY:"auto"}}>
          <div style={{display:"flex",gap:8,marginBottom:14,alignItems:"center"}}>
            {btn("💾 Save new backup", ()=>{ onCreateBackup(); refreshBackups(); refreshStorage(); }, "primary")}
            <span style={{fontSize:10,color:T.muted}}>{backups.length}/5 slots used</span>
          </div>
          {backups.length===0&&<div style={{textAlign:"center",padding:"40px 0",color:T.muted,fontSize:12,opacity:.5}}>No backups yet. Click "Save new backup" to create one.</div>}
          {backups.map((bk,i)=>(
            <div key={bk.key} style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:6,padding:"12px 14px",marginBottom:8}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                <span style={{fontSize:9,letterSpacing:"0.1em",color:T.accent}}>BACKUP {backups.length-i}</span>
                <span style={{flex:1,fontSize:10,color:T.muted}}>{fmtDate(bk.date)}</span>
              </div>
              <div style={{fontSize:10,color:T.muted,marginBottom:10}}>
                {bk.quizzes} quiz{bk.quizzes!==1?"zes":""} · {bk.tries} tr{bk.tries!==1?"ies":"y"}
              </div>
              <div style={{display:"flex",gap:6}}>
                {btn("↩ Restore", ()=>{ if(window.confirm("Restore this backup? Current data will be overwritten.")){onRestoreBackup(bk.key);refreshBackups();} }, "ghost")}
                {btn("✕ Delete", ()=>{ onDeleteBackup(bk.key); refreshBackups(); refreshStorage(); }, "danger")}
              </div>
            </div>
          ))}
          <div style={{fontSize:10,color:T.muted,marginTop:8,lineHeight:1.5}}>
            Backups are stored in <strong style={{color:T.text}}>browser localStorage</strong> — they persist until you clear browser data. For long-term storage, use "↓ Full Backup" to save a file to your computer.
          </div>
        </div>
      )}

      {/* STORAGE TAB */}
      {tab==="storage"&&(
        <div style={{maxHeight:480,overflowY:"auto"}}>
          <div style={{display:"flex",gap:8,marginBottom:14}}>
            {btn("↻ Refresh", ()=>{ refreshStorage(); refreshBackups(); }, "ghost")}
            <span style={{fontSize:10,color:T.muted,alignSelf:"center"}}>QuizMaker: {fmtBytes(qmBytes)} · Total localStorage: {fmtBytes(storageTotal)}</span>
          </div>

          {sectionHead("QUIZMAKER STORAGE BREAKDOWN")}
          {lsKeys.map(({key,label,bytes})=>(
            <div key={key} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8,padding:"8px 10px",background:T.hi,borderRadius:4}}>
              <div style={{flex:1}}>
                <div style={{fontSize:11,color:T.text}}>{label}</div>
                <div style={{fontSize:9,color:T.muted,marginTop:2,fontFamily:"monospace"}}>{key}</div>
              </div>
              <span style={{fontSize:11,color:T.accent,minWidth:60,textAlign:"right"}}>{bytes>0?fmtBytes(bytes):"—"}</span>
            </div>
          ))}

          {sectionHead("BROWSER BACKUPS")}
          {backups.length===0&&<div style={{fontSize:11,color:T.muted,opacity:.5}}>No backups stored.</div>}
          {backups.map((bk,i)=>(
            <div key={bk.key} style={{display:"flex",alignItems:"center",gap:10,marginBottom:6,padding:"7px 10px",background:T.hi,borderRadius:4}}>
              <div style={{flex:1,fontSize:10,color:T.muted}}>Backup {backups.length-i} — {fmtDate(bk.date)}</div>
              <span style={{fontSize:11,color:T.accent}}>{fmtBytes((localStorage.getItem(bk.key)||"").length*2)}</span>
            </div>
          ))}

          <div style={{marginTop:14,padding:"10px 12px",background:T.hi,borderRadius:6,fontSize:10,color:T.muted,lineHeight:1.7}}>
            <strong style={{color:T.text}}>Persistence notes:</strong><br/>
            · All QuizMaker data lives in <code style={{color:T.accent}}>localStorage</code> in your browser.<br/>
            · It survives page reloads and browser restarts, but NOT clearing browser data / cookies.<br/>
            · For true computer-level persistence, export a Full Backup file and save it to your disk.<br/>
            · Use the Import button to restore from any backup file at any time.
          </div>
        </div>
      )}

      {/* RAW EDIT TAB */}
      {tab==="raw"&&(
        <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:480}}>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {[["library","📚 Library JSON"],["trylog","📋 Try Log JSON"]].map(([k,lbl])=>(
              <button key={k} onClick={()=>openRaw(k)} style={{fontSize:10,padding:"5px 12px",background:rawTab===k?T.accent:T.hi,color:rawTab===k?T.bg:T.muted,border:`1px solid ${rawTab===k?T.accent:T.border}`,borderRadius:3,cursor:"pointer"}}>{lbl}</button>
            ))}
            <span style={{flex:1}}/>
            <span style={{fontSize:9,color:T.muted}}>Edit JSON directly — changes apply immediately</span>
          </div>
          {rawError&&<div style={{fontSize:10,color:T.bad,padding:"6px 10px",background:T.pBad||"#200808",borderRadius:3}}>{rawError}</div>}
          <textarea
            value={rawValue}
            onChange={e=>{setRawValue(e.target.value);setRawError("");}}
            spellCheck={false}
            style={{flex:1,minHeight:300,background:T.hi,border:`1px solid ${rawError?T.bad:T.border}`,borderRadius:4,color:T.text,fontSize:11,fontFamily:"monospace",padding:"10px 12px",outline:"none",resize:"vertical",lineHeight:1.5}}
          />
          <div style={{display:"flex",gap:8}}>
            {btn("✓ Apply changes", applyRaw, "primary")}
            {btn("Reset to current", ()=>openRaw(rawTab), "ghost")}
          </div>
        </div>
      )}
    </Overlay>
  );
}

// ─── STATS OVERLAY ────────────────────────────────────────────────────────────
export function StatsOverlay({T,S,db,onClose,onClearStats}) {
  const allQ=db.quizzes.reduce((a,q)=>a+(q.questions?.length||0),0);
  const played=db.quizzes.filter(q=>q.stats?.timesPlayed>0);
  const totalPlays=db.quizzes.reduce((a,q)=>a+(q.stats?.timesPlayed||0),0);
  const bestOverall=played.length?Math.max(...played.map(q=>q.stats.bestScore||0)):null;
  const fmt=(iso)=>{if(!iso)return"Never";const d=new Date(iso);return d.toLocaleDateString(undefined,{month:"short",day:"numeric"});};
  return (
    <Overlay T={T} onClose={onClose} title="Statistics">
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:20}}>
        {[["Quizzes",db.quizzes.length],["Questions",allQ],["Total Plays",totalPlays]].map(([l,v])=>(
          <div key={l} style={{background:T.hi,borderRadius:6,padding:"14px",textAlign:"center",border:`1px solid ${T.border}`}}>
            <div style={{fontSize:26,color:T.accent,fontFamily:"'Playfair Display',serif"}}>{v}</div>
            <div style={{fontSize:9,color:T.muted,letterSpacing:"0.1em",marginTop:4}}>{l.toUpperCase()}</div>
          </div>
        ))}
      </div>
      {bestOverall!==null&&<div style={{fontSize:12,color:T.muted,marginBottom:16,textAlign:"center"}}>All-time best: <span style={{color:T.accent}}>{bestOverall}%</span></div>}
      <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:340,overflowY:"auto"}}>
        {db.quizzes.map(q=>(
          <div key={q.id} style={{background:T.hi,borderRadius:5,padding:"12px 14px",border:`1px solid ${T.border}`}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:q.stats?.timesPlayed>0?6:0}}>
              <div style={{flex:1}}>
                <div style={{fontSize:13,color:T.text}}>{q.title}</div>
                <div style={{fontSize:10,color:T.muted,marginTop:2}}>
                  {q.stats?.timesPlayed>0?<>Played {q.stats.timesPlayed}\u00d7 \u00b7 Best: <span style={{color:T.ok}}>{q.stats.bestScore}%</span>{q.stats?.bestStreak>1?<> \u00b7 \U0001f525<span style={{color:T.accent}}>{q.stats.bestStreak}</span> streak</>:null} \u00b7 Last: {fmt(q.stats.lastPlayed)}</>:"Not played yet"}
                </div>
              </div>
              {q.stats?.timesPlayed>0&&(
                <button style={{...S.tinyBtn,fontSize:9,padding:"3px 7px",border:`1px solid ${T.border}`,borderRadius:2,flexShrink:0}} onClick={()=>{if(window.confirm(`Reset stats for "${q.title}"? Play count, best score and streak will be cleared.`))onClearStats(q.id);}}>Reset</button>
              )}
            </div>
            {q.stats?.timesPlayed>0&&(
              <div style={{height:4,background:T.border,borderRadius:2,overflow:"hidden"}}>
                <div style={{height:"100%",width:`${q.stats.bestScore}%`,background:q.stats.bestScore>=70?T.ok:q.stats.bestScore>=50?T.dim:T.bad,borderRadius:2}}/>
              </div>
            )}
          </div>
        ))}
      </div>
    </Overlay>
  );
}

// ─── LIBRARY PANEL ────────────────────────────────────────────────────────────
export function LibraryPanel({T,S,db,activeId,onOpen,onNew,onDelete,onDup,onExportLib,onImport,onMerge}) {
  const [search,setSearch]=useState("");
  const [sortBy,setSortBy]=useState("created"); // created|alpha|lastPlayed|bestScore|questionCount
  const [tagFilter,setTagFilter]=useState(null); // IMPR-N: active tag filter (string | null)
  const [confirmDelete,setConfirmDelete]=useState(null); // quiz id pending delete
  const [focusIdx,setFocusIdx]=useState(0); // keyboard nav index
  const [selecting,setSelecting]=useState(false);       // merge-select mode
  const [selectedIds,setSelectedIds]=useState(new Set()); // quizzes chosen for merge
  const [mergeModal,setMergeModal]=useState(false);     // show merge options dialog
  const gridRef=useRef(null);
  // IMPR-N: collect all unique tags across all quizzes for filter pills
  const allLibTags=[...new Set(db.quizzes.flatMap(q=>q.questions.flatMap(qu=>qu.tags||[])))].filter(Boolean).sort();
  const sortedFiltered=()=>{
    let qs=db.quizzes.filter(q=>(!search||q.title.toLowerCase().includes(search.toLowerCase()))
      &&(!tagFilter||q.questions.some(qu=>(qu.tags||[]).includes(tagFilter))));
    if(sortBy==="alpha") qs=[...qs].sort((a,b)=>(a.title||"").localeCompare(b.title||""));
    else if(sortBy==="lastPlayed") qs=[...qs].sort((a,b)=>(b.stats?.lastPlayed||"").localeCompare(a.stats?.lastPlayed||""));
    else if(sortBy==="bestScore") qs=[...qs].sort((a,b)=>(b.stats?.bestScore||0)-(a.stats?.bestScore||0));
    else if(sortBy==="questionCount") qs=[...qs].sort((a,b)=>(b.questions?.length||0)-(a.questions?.length||0));
    return qs;
  };
  const filtered=sortedFiltered();
  const sortLabels=[["created","Created"],["alpha","A–Z"],["lastPlayed","Last Played"],["bestScore","Best Score"],["questionCount","# Questions"]];

  // Keyboard navigation: arrow keys move focus, Enter opens, Delete key prompts delete
  useEffect(()=>{
    const h=(e)=>{
      if(document.activeElement&&(document.activeElement.tagName==="INPUT"||document.activeElement.tagName==="SELECT"))return;
      if(confirmDelete)return;
      if(e.key==="ArrowRight"||e.key==="ArrowDown"){e.preventDefault();setFocusIdx(i=>Math.min(i+1,filtered.length-1));}
      else if(e.key==="ArrowLeft"||e.key==="ArrowUp"){e.preventDefault();setFocusIdx(i=>Math.max(i-1,0));}
      else if(e.key==="Enter"&&filtered[focusIdx]){e.preventDefault();onOpen(filtered[focusIdx].id);}
      else if((e.key==="Delete"||e.key==="Backspace")&&filtered[focusIdx]&&e.altKey){e.preventDefault();setConfirmDelete(filtered[focusIdx].id);}
    };
    window.addEventListener("keydown",h);
    return()=>window.removeEventListener("keydown",h);
  },[filtered,focusIdx,confirmDelete,onOpen]);

  // Scroll focused card into view
  useEffect(()=>{
    if(!gridRef.current)return;
    const cards=gridRef.current.querySelectorAll("[data-card-idx]");
    cards[focusIdx]?.scrollIntoView({block:"nearest",behavior:"smooth"});
  },[focusIdx]);

  return (
    <div style={{flex:1,overflowY:"auto",padding:"32px 36px"}} className="mode-panel" role="main" aria-label="Quiz Library">
      {/* header */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24,flexWrap:"wrap",gap:12}}>
        <div>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,color:T.accent,fontStyle:"italic",marginBottom:4}}>Quiz Library</div>
          <div style={{fontSize:11,color:T.muted}}>{db.quizzes.length} quiz{db.quizzes.length!==1?"zes":""} · auto-saved</div>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
          <input value={search} onChange={e=>{setSearch(e.target.value);setFocusIdx(0);setTagFilter(null);}}
            aria-label="Search quizzes"
            style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,color:T.text,fontSize:12,padding:"7px 12px",outline:"none",width:180}}
            placeholder="🔍 Search quizzes…"/>
          <div style={{display:"flex",alignItems:"center",gap:4}}>
            <span style={{fontSize:10,color:T.muted,letterSpacing:"0.06em"}}>Sort:</span>
            <select value={sortBy} onChange={e=>{setSortBy(e.target.value);setFocusIdx(0);}} aria-label="Sort quizzes by"
              style={{background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,color:T.text,fontSize:11,padding:"6px 8px",outline:"none",cursor:"pointer"}}>
              {sortLabels.map(([v,l])=><option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <button style={S.playBtn} onClick={onNew} aria-label="Create new quiz">+ New Quiz</button>
          <label style={{...S.iconBtn,fontSize:10,cursor:"pointer"}} title="Import quiz or library JSON/MD/TXT/HTML" aria-label="Import quiz file">
            ↑ Import<input type="file" accept=".json,.md,.txt,.html,.csv,.tsv" multiple onChange={onImport} style={{display:"none"}}/>
          </label>
          <button style={{...S.iconBtn,fontSize:10}} onClick={onExportLib} title="Export all quizzes as JSON" aria-label="Export library as JSON">↓ Export All</button>
          {db.quizzes.length>=2&&(
            <button style={{...S.iconBtn,fontSize:10,borderColor:selecting?T.accent:T.border,color:selecting?T.accent:T.muted}}
              onClick={()=>{setSelecting(v=>!v);setSelectedIds(new Set());}} title="Select quizzes to merge" aria-label="Merge quizzes">⊕ Merge</button>
          )}
        </div>
      </div>
      {/* IMPR-N: tag filter pills */}
      {allLibTags.length>0&&(
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10,alignItems:"center"}}>
          <span style={{fontSize:9,color:T.muted,letterSpacing:"0.08em"}}>TAG:</span>
          {allLibTags.map(t=>(
            <button key={t} onClick={()=>{setTagFilter(tagFilter===t?null:t);setFocusIdx(0);}} style={{fontSize:9,padding:"3px 8px",borderRadius:12,border:`1px solid ${tagFilter===t?T.accent:T.border}`,background:tagFilter===t?T.accent+"22":T.hi,color:tagFilter===t?T.accent:T.muted,cursor:"pointer",letterSpacing:"0.05em"}}>{t}</button>
          ))}
          {tagFilter&&<button onClick={()=>setTagFilter(null)} style={{fontSize:9,padding:"3px 8px",borderRadius:12,border:`1px solid ${T.border}`,background:"transparent",color:T.muted,cursor:"pointer",opacity:.6}}>✕ clear</button>}
        </div>
      )}
      {/* Merge action bar */}
      {selecting&&(
        <div style={{display:"flex",gap:8,alignItems:"center",padding:"10px 14px",background:T.hi,border:`1px solid ${selectedIds.size>=2?T.accent:T.border}`,borderRadius:6,marginBottom:12,flexWrap:"wrap"}}>
          <span style={{fontSize:11,color:T.text,flex:1}}>
            {selectedIds.size===0?"Click quizzes to select for merging":selectedIds.size===1?"Select one more quiz to merge":""+selectedIds.size+" quizzes selected"}
          </span>
          {selectedIds.size>=2&&(
            <button style={{...S.playBtn,padding:"5px 14px",fontSize:10}} onClick={()=>setMergeModal(true)}>⊕ Merge {selectedIds.size} quizzes →</button>
          )}
          <button style={{...S.iconBtn,fontSize:10}} onClick={()=>{setSelecting(false);setSelectedIds(new Set());}}>Cancel</button>
        </div>
      )}
      {filtered.length>0&&!selecting&&<div style={{fontSize:10,color:T.muted,marginBottom:12,opacity:.5}}>← → arrows to navigate · Enter to open · Alt+Delete to remove</div>}

      {/* grid */}
      {filtered.length===0&&(
        <div style={{textAlign:"center",padding:"60px 0",color:T.muted,fontSize:13,opacity:.5}}>
          {search?"No quizzes match your search":"No quizzes yet — create one!"}
        </div>
      )}
      <div ref={gridRef} style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}} role="list" aria-label="Quiz cards">
        {filtered.map((q,cardIdx)=>{
          const isActive=q.id===activeId;
          const isFocused=cardIdx===focusIdx;
          return (
            <div key={q.id} data-card-idx={cardIdx} role="listitem" aria-label={`${q.title}, ${q.questions.length} questions${q.stats?.timesPlayed>0?`, best score ${q.stats.bestScore}%`:""}`}
              tabIndex={isFocused?0:-1}
              style={{background:selectedIds.has(q.id)?T.accent+"12":T.surface,border:`2px solid ${selectedIds.has(q.id)?T.accent:isFocused?T.accent:isActive?T.accent:T.border}`,borderRadius:8,padding:"18px 20px",position:"relative",transition:"border-color .15s",cursor:selecting?"default":"pointer",outline:"none",boxShadow:isFocused&&!selecting?`0 0 0 2px ${T.accent}44`:"none"}}
              onClick={()=>{
                if(selecting){
                  setSelectedIds(s=>{const n=new Set(s);n.has(q.id)?n.delete(q.id):n.add(q.id);return n;});
                  return;
                }
                setFocusIdx(cardIdx);onOpen(q.id);
              }}
              onMouseEnter={()=>setFocusIdx(cardIdx)}>
              {/* selection checkbox (merge mode) */}
              {selecting&&(
                <div style={{position:"absolute",top:10,left:10,width:18,height:18,borderRadius:4,border:`2px solid ${selectedIds.has(q.id)?T.accent:T.border}`,background:selectedIds.has(q.id)?T.accent:"transparent",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:T.bg,zIndex:2}}>
                  {selectedIds.has(q.id)?"✓":""}
                </div>
              )}
              {/* active badge */}
              {isActive&&!selecting&&<div style={{position:"absolute",top:10,right:10,fontSize:8,letterSpacing:"0.12em",color:T.accent,background:T.hi,border:`1px solid ${T.accent}`,borderRadius:2,padding:"2px 6px"}}>ACTIVE</div>}
              <div style={{fontFamily:"'Playfair Display',serif",fontSize:15,color:T.text,marginBottom:5,paddingRight:isActive?48:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{q.title||"Untitled"}</div>
              {q.description&&<div style={{fontSize:11,color:T.muted,marginBottom:10,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{q.description}</div>}
              <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:q.stats?.timesPlayed>0?8:14,flexWrap:"wrap"}}>
                <span style={{fontSize:10,color:T.muted}}>{q.questions.length} question{q.questions.length!==1?"s":""}</span>
                <span style={{fontSize:10,color:T.muted}}>•</span>
                <span style={{fontSize:10,color:T.muted}}>{q.questions.filter(x=>x.type==="multiple_choice").length} MC, {q.questions.filter(x=>x.type==="true_false").length} T/F{q.questions.filter(x=>x.type==="multi_select").length>0?`, ${q.questions.filter(x=>x.type==="multi_select").length} MS`:""}</span>
                {q.stats?.timesPlayed>0&&<><span style={{fontSize:10,color:T.muted}}>•</span><span style={{fontSize:10,color:T.ok}}>▶ {q.stats.timesPlayed}×</span></>}
                {q.stats?.bestStreak>1&&<><span style={{fontSize:10,color:T.muted}}>•</span><span style={{fontSize:10,color:T.accent}}>🔥{q.stats.bestStreak}</span></>}
              </div>
              {q.stats?.timesPlayed>0?(
                <div style={{marginBottom:14}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
                    <span style={{fontSize:9,letterSpacing:"0.1em",color:T.muted}}>BEST SCORE</span>
                    <div style={{display:"flex",gap:6,alignItems:"center"}}>
                      <span style={{fontSize:9,letterSpacing:"0.08em",color:q.stats.bestScore>=70?T.ok:q.stats.bestScore>=50?T.dim:T.bad}}>
                        {q.stats.bestScore>=70?"GOOD":q.stats.bestScore>=50?"FAIR":"KEEP TRYING"}
                      </span>
                      <span style={{fontSize:11,color:q.stats.bestScore>=70?T.ok:q.stats.bestScore>=50?T.dim:T.bad,fontFamily:"'DM Mono',monospace"}}>{q.stats.bestScore}%</span>
                    </div>
                  </div>
                  <div style={{height:3,background:T.hi,borderRadius:2,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${q.stats.bestScore}%`,background:q.stats.bestScore>=70?T.ok:q.stats.bestScore>=50?T.dim:T.bad,borderRadius:2,transition:"width .4s ease"}}/>
                  </div>
                </div>
              ):(
                <div style={{fontSize:9,color:T.muted,opacity:.4,marginBottom:14,letterSpacing:"0.06em"}}>Not played yet</div>
              )}
              {/* IMPR-N: tag badges on card */}
              {(()=>{const cardTags=[...new Set(q.questions.flatMap(qu=>qu.tags||[]))].filter(Boolean);return cardTags.length>0?(
                <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:10}} onClick={e=>e.stopPropagation()}>
                  {cardTags.slice(0,5).map(t=>(
                    <span key={t} onClick={()=>{setTagFilter(tagFilter===t?null:t);setFocusIdx(0);}} style={{fontSize:8,padding:"2px 6px",borderRadius:8,border:`1px solid ${tagFilter===t?T.accent:T.border}`,background:tagFilter===t?T.accent+"22":T.hi,color:tagFilter===t?T.accent:T.muted,cursor:"pointer",letterSpacing:"0.04em"}}>{t}</span>
                  ))}
                  {cardTags.length>5&&<span style={{fontSize:8,color:T.muted,opacity:.5}}>+{cardTags.length-5}</span>}
                </div>
              ):null;})()}
              {/* actions */}
              <div style={{display:"flex",gap:6}} onClick={e=>e.stopPropagation()}>
                <button style={{...S.playBtn,padding:"5px 14px",fontSize:10}} onClick={()=>onOpen(q.id)} aria-label={`Open ${q.title}`}>Open →</button>
                <button style={{...S.iconBtn,fontSize:10}} onClick={()=>onDup(q.id)} title="Duplicate" aria-label={`Duplicate ${q.title}`}>⧉</button>
                <button style={{...S.iconBtn,fontSize:10,color:T.bad,borderColor:T.bad+"66"}} onClick={ev=>{ev.stopPropagation();setConfirmDelete(q.id);}} title="Delete" aria-label={`Delete ${q.title}`}>✕</button>
              </div>
            </div>
          );
        })}
        {/* new quiz card */}
        <div onClick={onNew} role="button" aria-label="Create new quiz" tabIndex={0}
          onKeyDown={e=>e.key==="Enter"&&onNew()}
          style={{background:"transparent",border:`2px dashed ${T.border}`,borderRadius:8,padding:"18px 20px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,minHeight:140,opacity:.5,transition:"opacity .15s"}}
          onMouseEnter={e=>e.currentTarget.style.opacity=".85"} onMouseLeave={e=>e.currentTarget.style.opacity=".5"}>
          <div style={{fontSize:28,color:T.muted}}>+</div>
          <div style={{fontSize:11,color:T.muted,letterSpacing:"0.08em"}}>New Quiz</div>
        </div>
      </div>
      {/* merge modal */}
      {mergeModal&&(
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.6)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300}} onClick={()=>setMergeModal(false)}>
          <div style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:8,padding:"28px 32px",maxWidth:400,width:"90%"}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:15,color:T.text,marginBottom:6}}>Merge {selectedIds.size} quizzes</div>
            <div style={{fontSize:12,color:T.muted,marginBottom:20,lineHeight:1.6}}>
              {[...selectedIds].map(id=>db.quizzes.find(q=>q.id===id)?.title).join(" + ")}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              <button style={{padding:"12px 16px",background:T.accent,border:"none",borderRadius:5,color:T.bg,fontSize:12,cursor:"pointer",textAlign:"left",lineHeight:1.5}}
                onClick={()=>{onMerge([...selectedIds],"flat");setMergeModal(false);setSelecting(false);setSelectedIds(new Set());}}>
                <div style={{fontWeight:600,marginBottom:2}}>⊕ Merge — all questions</div>
                <div style={{fontSize:10,opacity:.75}}>Creates one quiz with all {[...selectedIds].reduce((n,id)=>n+(db.quizzes.find(q=>q.id===id)?.questions.length||0),0)} questions combined.</div>
              </button>
              <button style={{padding:"12px 16px",background:T.hi,border:`1px solid ${T.border}`,borderRadius:5,color:T.text,fontSize:12,cursor:"pointer",textAlign:"left",lineHeight:1.5}}
                onClick={()=>{onMerge([...selectedIds],"phased");setMergeModal(false);setSelecting(false);setSelectedIds(new Set());}}>
                <div style={{fontWeight:600,marginBottom:2}}>⊕ Merge — phased</div>
                <div style={{fontSize:10,color:T.muted,lineHeight:1.6}}>
                  Each source quiz becomes a phase (phase:1, phase:2…).<br/>
                  In Pre-Play, use Tag Filter to play one phase at a time or leave unset for all {[...selectedIds].reduce((n,id)=>n+(db.quizzes.find(q=>q.id===id)?.questions.length||0),0)} questions at once.
                </div>
              </button>
              <button style={{padding:"8px",background:"transparent",border:`1px solid ${T.border}`,borderRadius:4,color:T.muted,fontSize:12,cursor:"pointer"}} onClick={()=>setMergeModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {/* inline delete confirm */}
      {confirmDelete&&(
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300}} onClick={()=>setConfirmDelete(null)}>
          <div style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:8,padding:"28px 32px",maxWidth:340,width:"90%"}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:15,color:T.text,marginBottom:8}}>Delete quiz?</div>
            <div style={{fontSize:12,color:T.muted,marginBottom:24,lineHeight:1.6}}>
              "{db.quizzes.find(q=>q.id===confirmDelete)?.title}" and all its questions will be permanently removed.
            </div>
            <div style={{display:"flex",gap:10}}>
              <button style={{flex:1,padding:"8px",background:T.bad,border:"none",borderRadius:4,color:"#fff",fontSize:12,cursor:"pointer"}} onClick={()=>{onDelete(confirmDelete);setConfirmDelete(null);}}>Delete</button>
              <button style={{flex:1,padding:"8px",background:"transparent",border:`1px solid ${T.border}`,borderRadius:4,color:T.muted,fontSize:12,cursor:"pointer"}} onClick={()=>setConfirmDelete(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EXPORT MENU ──────────────────────────────────────────────────────────────
export function ExportMenu({T,S,onJSON,onMD,onTXT,onHTML,onCSV,onLib,onLogJSON,onLogCSV,onFullBackup,onShare,onAllMD,onAllTXT,onAllCSV,quizCount=1}) {
  const [open,setOpen]=useState(false);
  const ref=useRef(null);
  useEffect(()=>{const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);};document.addEventListener("mousedown",h);return()=>document.removeEventListener("mousedown",h);},[]);
  const menuBtn=(label,fn,color)=>(
    <button key={label} style={{display:"block",width:"100%",padding:"9px 16px",background:"transparent",border:"none",borderBottom:`1px solid ${T.border}`,color:color||T.text,fontSize:12,textAlign:"left",cursor:"pointer"}}
      onClick={()=>{fn();setOpen(false);}}>{label}</button>
  );
  return (
    <div ref={ref} style={{position:"relative"}}>
      <button style={S.iconBtn} onClick={()=>setOpen(v=>!v)}>↓ Export ▾</button>
      {open&&(
        <div style={{position:"absolute",right:0,top:"calc(100% + 4px)",background:T.surface,border:`1px solid ${T.border}`,borderRadius:5,zIndex:200,minWidth:175,overflow:"hidden"}}>
          <div style={{padding:"5px 16px 4px",fontSize:9,letterSpacing:"0.1em",color:T.muted,borderBottom:`1px solid ${T.border}`}}>THIS QUIZ</div>
          {[["JSON",onJSON],["Markdown",onMD],["TXT",onTXT],["HTML",onHTML],["CSV",onCSV]].map(([l,fn])=>menuBtn(l,fn))}
          {onShare&&menuBtn("🔗 Share URL",onShare,T.accent)}
          <div style={{padding:"5px 16px 4px",fontSize:9,letterSpacing:"0.1em",color:T.muted,borderBottom:`1px solid ${T.border}`}}>ALL QUIZZES ({quizCount})</div>
          {menuBtn("Library JSON",onLib,T.accent)}
          {onAllMD&&menuBtn("All → Markdown",onAllMD)}
          {onAllTXT&&menuBtn("All → TXT",onAllTXT)}
          {onAllCSV&&menuBtn("All → CSV",onAllCSV)}
          <div style={{padding:"5px 16px 4px",fontSize:9,letterSpacing:"0.1em",color:T.muted,borderBottom:`1px solid ${T.border}`}}>TRY LOG</div>
          {[[" JSON",onLogJSON],[" CSV",onLogCSV]].map(([l,fn])=>menuBtn("Tries"+l,fn))}
          <div style={{padding:"5px 16px 4px",fontSize:9,letterSpacing:"0.1em",color:T.muted,borderBottom:`1px solid ${T.border}`}}>FULL BACKUP</div>
          {menuBtn("↓ Everything (JSON)",onFullBackup,T.accent)}
        </div>
      )}
    </div>
  );
}
// ─── PRE-PLAY OVERLAY ─────────────────────────────────────────────────────────
// ─── TIME LIMIT PICKER ───────────────────────────────────────────────────────
function TimeLimitPicker({T,S:_S,settings,onChange}) { // eslint-disable-line no-unused-vars
  const enabled = settings.timeLimit > 0;
  // internal display state: what unit and raw number input
  const [unit, setUnit] = useState("seconds"); // "seconds" | "minutes"
  const [rawInput, setRawInput] = useState(enabled ? String(settings.timeLimit) : "30");

  // convert displayed value -> seconds for storage
  const toSeconds = (val, u) => {
    const n = parseFloat(val);
    if(isNaN(n)||n<=0) return 0;
    return u==="minutes" ? Math.round(n*60) : Math.round(n);
  };
  const fromSeconds = (secs, u) => {
    if(!secs) return "";
    return u==="minutes" ? String(+(secs/60).toFixed(2)) : String(secs);
  };

  const toggle = () => {
    if(enabled){
      onChange(s=>({...s,timeLimit:0}));
    } else {
      const secs = toSeconds(rawInput, unit);
      onChange(s=>({...s,timeLimit:secs||30}));
      if(!secs) setRawInput("30");
    }
  };

  const applyInput = (val, u) => {
    setRawInput(val);
    if(enabled){
      const secs = toSeconds(val, u||unit);
      if(secs>0) onChange(s=>({...s,timeLimit:secs}));
    }
  };

  const switchUnit = (u) => {
    setUnit(u);
    // convert the current stored value into the new unit for display
    if(settings.timeLimit>0) setRawInput(fromSeconds(settings.timeLimit, u));
  };

  const setPreset = (secs) => {
    onChange(s=>({...s,timeLimit:secs}));
    setRawInput(fromSeconds(secs,unit));
  };

  const presets = unit==="minutes"
    ? [{l:"0.5m",v:30},{l:"1m",v:60},{l:"2m",v:120},{l:"3m",v:180},{l:"5m",v:300}]
    : [{l:"10s",v:10},{l:"15s",v:15},{l:"30s",v:30},{l:"45s",v:45},{l:"60s",v:60},{l:"90s",v:90}];

  const displayVal = () => {
    if(!enabled) return "Off";
    const s = settings.timeLimit;
    if(s>=60 && s%60===0) return `${s/60}m`;
    if(s>=60) return `${Math.floor(s/60)}m ${s%60}s`;
    return `${s}s`;
  };

  return (
    <div style={{padding:"12px 14px",background:T.hi,borderRadius:5,border:`1px solid ${T.border}`}}>
      {/* Header row */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <span style={{fontSize:13,color:T.text}}>Time limit per question</span>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:12,color:T.accent,fontFamily:"monospace",minWidth:42,textAlign:"right"}}>{displayVal()}</span>
          {/* toggle */}
          <div onClick={toggle} style={{width:36,height:20,borderRadius:10,background:enabled?T.accent:T.border,position:"relative",flexShrink:0,transition:"background .2s",cursor:"pointer"}}>
            <div style={{position:"absolute",top:3,left:enabled?18:3,width:14,height:14,borderRadius:"50%",background:enabled?T.bg:"#fff",transition:"left .2s"}}/>
          </div>
        </div>
      </div>

      {enabled&&(
        <>
          {/* Unit + manual input row */}
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:10}}>
            {/* unit toggle */}
            <div style={{display:"flex",border:`1px solid ${T.border}`,borderRadius:4,overflow:"hidden",flexShrink:0}}>
              {["seconds","minutes"].map(u=>(
                <button key={u} onClick={()=>switchUnit(u)}
                  style={{padding:"5px 10px",fontSize:10,border:"none",cursor:"pointer",fontFamily:"'DM Mono',monospace",
                    background:unit===u?T.accent:T.hi,color:unit===u?T.bg:T.muted}}>
                  {u==="seconds"?"sec":"min"}
                </button>
              ))}
            </div>
            {/* number input */}
            <input
              type="number"
              min={unit==="seconds"?"1":"0.1"}
              max={unit==="seconds"?"600":"10"}
              step={unit==="seconds"?"1":"0.25"}
              value={rawInput}
              onChange={e=>applyInput(e.target.value)}
              onBlur={e=>{
                const secs=toSeconds(e.target.value,unit);
                if(secs>0){onChange(s=>({...s,timeLimit:secs}));setRawInput(fromSeconds(secs,unit));}
                else{setRawInput(fromSeconds(settings.timeLimit,unit));}
              }}
              style={{width:80,background:T.surface,border:`1px solid ${T.accent}`,borderRadius:4,color:T.text,
                fontSize:13,padding:"5px 10px",outline:"none",fontFamily:"'DM Mono',monospace",textAlign:"right"}}/>
            <span style={{fontSize:11,color:T.muted}}>{unit==="seconds"?"sec":"min"}</span>
          </div>

          {/* Quick presets */}
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {presets.map(p=>(
              <button key={p.v} onClick={()=>setPreset(p.v)}
                style={{padding:"4px 10px",fontSize:10,borderRadius:3,cursor:"pointer",fontFamily:"'DM Mono',monospace",
                  background:settings.timeLimit===p.v?T.accent:T.surface,
                  color:settings.timeLimit===p.v?T.bg:T.muted,
                  border:`1px solid ${settings.timeLimit===p.v?T.accent:T.border}`}}>
                {p.l}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function PrePlayOverlay({T,S,settings,onChange,onStart,onClose,onCSVTemplate,allTags=[],quizQuestionCount=0,hasAttempts=false}) {
  const chipStyle=(active)=>({fontSize:10,padding:"3px 10px",borderRadius:12,border:`1px solid ${active?T.accent:T.border}`,background:active?T.accent+"22":T.hi,color:active?T.accent:T.muted,cursor:"pointer",letterSpacing:"0.04em"});
  return (
    <Overlay T={T} onClose={onClose} title="Quiz Settings">
      <div style={{display:"flex",flexDirection:"column",gap:12,marginBottom:24}}>
        {[
          ["randomizeQ","Randomize question order"],
          ["randomizeA","Randomize answer order"],
          ["showExplanations","Show explanations after answering"],
        ].map(([key,label])=>(
          <label key={key} style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer",padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${T.border}`}}>
            <div onClick={()=>onChange(s=>({...s,[key]:!s[key]}))}
              style={{width:36,height:20,borderRadius:10,background:settings[key]?T.accent:T.border,position:"relative",flexShrink:0,transition:"background .2s",cursor:"pointer"}}>
              <div style={{position:"absolute",top:3,left:settings[key]?18:3,width:14,height:14,borderRadius:"50%",background:settings[key]?T.bg:"#fff",transition:"left .2s"}}/>
            </div>
            <span style={{fontSize:13,color:T.text}}>{label}</span>
          </label>
        ))}
        {/* Time limit */}
        <TimeLimitPicker T={T} S={S} settings={settings} onChange={onChange}/>

        {/* P2.1 — Tag subset */}
        {allTags.length>0&&(
          <div style={{padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${T.border}`}}>
            <div style={{fontSize:12,color:T.text,marginBottom:8}}>Play by tag</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
              <button onClick={()=>onChange(s=>({...s,tagSubset:null}))} style={chipStyle(!settings.tagSubset)}>All</button>
              {allTags.map(tag=>(
                <button key={tag} onClick={()=>onChange(s=>({...s,tagSubset:s.tagSubset===tag?null:tag}))} style={chipStyle(settings.tagSubset===tag)}>{tag}</button>
              ))}
            </div>
            {settings.tagSubset&&<div style={{fontSize:10,color:T.dim,marginTop:6}}>Playing only questions tagged "{settings.tagSubset}"</div>}
          </div>
        )}

        {/* P2.2 — Question count limit */}
        {quizQuestionCount>10&&(
          <div style={{padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${T.border}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
              <span style={{fontSize:12,color:T.text}}>Question limit</span>
              <span style={{fontSize:11,color:T.accent,fontFamily:"monospace"}}>{settings.questionLimit>0?settings.questionLimit+" / "+quizQuestionCount:"All ("+quizQuestionCount+")"}</span>
            </div>
            <input type="range" min={0} max={quizQuestionCount} step={1} value={settings.questionLimit||0}
              onChange={e=>onChange(s=>({...s,questionLimit:parseInt(e.target.value)||0}))}
              style={{width:"100%",accentColor:T.accent,cursor:"pointer",height:4}}/>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:T.muted,marginTop:2}}>
              <span>All</span><span>{quizQuestionCount}</span>
            </div>
          </div>
        )}

        {/* P2.3 — Weak questions mode */}
        {hasAttempts&&(
          <label style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer",padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${settings.weakMode?T.bad:T.border}`}}>
            <div onClick={()=>onChange(s=>({...s,weakMode:!s.weakMode}))}
              style={{width:36,height:20,borderRadius:10,background:settings.weakMode?T.bad:T.border,position:"relative",flexShrink:0,transition:"background .2s",cursor:"pointer"}}>
              <div style={{position:"absolute",top:3,left:settings.weakMode?18:3,width:14,height:14,borderRadius:"50%",background:settings.weakMode?T.bg:"#fff",transition:"left .2s"}}/>
            </div>
            <div>
              <div style={{fontSize:13,color:T.text}}>Practice weak questions only</div>
              <div style={{fontSize:10,color:T.muted,marginTop:2}}>Questions with &lt;60% accuracy across past attempts</div>
            </div>
          </label>
        )}

        {/* P3.3 — Pass threshold */}
        <div style={{padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${T.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
            <span style={{fontSize:12,color:T.text}}>Passing score</span>
            <span style={{fontSize:11,color:T.accent,fontFamily:"monospace"}}>{settings.passThreshold??70}%</span>
          </div>
          <input type="range" min={50} max={100} step={5} value={settings.passThreshold??70}
            onChange={e=>onChange(s=>({...s,passThreshold:parseInt(e.target.value)}))}
            style={{width:"100%",accentColor:T.accent,cursor:"pointer",height:4}}/>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:T.muted,marginTop:2}}>
            <span>50%</span><span>100%</span>
          </div>
        </div>

        {/* P-J — Exam mode */}
        <label style={{display:"flex",alignItems:"center",gap:14,cursor:"pointer",padding:"10px 14px",background:T.hi,borderRadius:5,border:`1px solid ${settings.examMode?T.accent:T.border}`}}>
          <div onClick={()=>onChange(s=>({...s,examMode:!s.examMode}))}
            style={{width:36,height:20,borderRadius:10,background:settings.examMode?T.accent:T.border,position:"relative",flexShrink:0,transition:"background .2s",cursor:"pointer"}}>
            <div style={{position:"absolute",top:3,left:settings.examMode?18:3,width:14,height:14,borderRadius:"50%",background:settings.examMode?T.bg:"#fff",transition:"left .2s"}}/>
          </div>
          <div>
            <div style={{fontSize:12,color:T.text,marginBottom:2}}>Exam mode</div>
            <div style={{fontSize:10,color:T.muted}}>Hides score, streak and answer feedback during play — full breakdown shown at end only</div>
          </div>
        </label>
      </div>
      <div style={{display:"flex",gap:10,alignItems:"center"}}>
        <button style={{...S.playBtn,flex:1,padding:"13px",fontSize:14}} onClick={onStart}>Start Quiz →</button>
        <button style={{...S.iconBtn,fontSize:10}} onClick={onCSVTemplate} title="Download blank CSV template">↓ CSV Template</button>
      </div>
    </Overlay>
  );
}

// ─── QUESTION EDITOR ──────────────────────────────────────────────────────────
// memo: only re-renders when question id/content, T, S, or allTags actually change
// ─── QUESTION EDITOR ─────────────────────────────────────────────────────────
// ⚠️  When adding a NEW question field to this editor:
//   1. Add to addQ() default object in QuizMaker.jsx (null/[] default — never undefined)
//   2. Add to ALL 5 parsers in quizmaker-data.js (see SCHEMA CONTRACT comment there)
//   3. Add to ALL serializers: quizToMD, quizToTXT, quizToCSV, quizToHTML
//   4. Add to all inline test copies in quizmaker.test.js
//   5. Add a drift guard test (see Groups 73–74, 90 for examples)
//   6. Update the SCHEMA CONTRACT comment in quizmaker-data.js
// ─────────────────────────────────────────────────────────────────────────────
export const QuestionEditor = memo(function QuestionEditor({question,onChange,T,S,allTags=[]}) {
  const isTF=question.type==="true_false";
  const isMS=question.type==="multi_select";
  const correctIndices=question.correctIndices||[];
  const updateOpt=(i,val)=>{const opts=[...question.options];opts[i]=val;onChange({options:opts,_savedOptions:[...opts]});};
  const addOpt=()=>{if(question.options.length>=7)return;const opts=[...question.options,""];onChange({options:opts,_savedOptions:[...opts]});};
  const removeOpt=(i)=>{
    if(question.options.length<=2)return;
    const opts=question.options.filter((_,idx)=>idx!==i);
    if(isMS){
      const newCI=correctIndices.filter(ci=>ci!==i).map(ci=>ci>i?ci-1:ci);
      onChange({options:opts,correctIndices:newCI,correctIndex:null,_savedOptions:[...opts]});
    } else {
      const ci=question.correctIndex>=opts.length?opts.length-1:question.correctIndex;
      onChange({options:opts,correctIndex:ci,_savedOptions:[...opts]});
    }
  };
  const toggleCorrectIdx=(i)=>{
    const cur=correctIndices;
    const next=cur.includes(i)?cur.filter(x=>x!==i):[...cur,i].sort((a,b)=>a-b);
    onChange({correctIndices:next,correctIndex:null});
  };
  const switchToTF=()=>onChange({type:"true_false",options:["True","False"],correctIndex:0,correctIndices:null,_savedOptions:[...question.options]});
  const switchToMC=()=>{const r=question._savedOptions&&question._savedOptions.length>=2?question._savedOptions:["","","",""];onChange({type:"multiple_choice",options:r,correctIndex:0,correctIndices:null,_savedOptions:r});};
  const switchToMS=()=>{const r=question._savedOptions&&question._savedOptions.length>=2?question._savedOptions:["","","",""];onChange({type:"multi_select",options:r,correctIndex:null,correctIndices:[],_savedOptions:r});};
  const typeBadgeLabel=isTF?"TRUE / FALSE":isMS?"MULTI-SELECT":"MULTIPLE CHOICE";
  return (
    <div style={{maxWidth:620}}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:28,flexWrap:"wrap"}}>
        <span style={{fontSize:10,letterSpacing:"0.14em",color:T.accent,border:`1px solid ${T.dim}`,padding:"3px 12px",borderRadius:2}}>{typeBadgeLabel}</span>
        {!isTF&&<button style={{background:"transparent",border:"none",color:T.muted,fontSize:11,textDecoration:"underline",cursor:"pointer"}} onClick={isMS?switchToMC:switchToMS}>{isMS?"Switch to MC":"Switch to Multi-Select"}</button>}
        {!isMS&&<button style={{background:"transparent",border:"none",color:T.muted,fontSize:11,textDecoration:"underline",cursor:"pointer"}} onClick={isTF?switchToMC:switchToTF}>{isTF?"Switch to MC":"Switch to T/F"}</button>}
      </div>
      {isMS&&(<div style={{fontSize:11,color:T.dim,padding:"6px 12px",background:T.hi,borderRadius:4,border:`1px solid ${T.border}`,marginBottom:18}}>☑ Multi-select: check all correct answers below. {correctIndices.length===0?"(none marked yet)":correctIndices.length===1?"(1 answer marked — mark more to require multiple)":correctIndices.length+" answers marked"}</div>)}
      <label style={S.fl}>QUESTION</label>
      <textarea style={S.ta} value={question.body} onChange={e=>onChange({body:e.target.value})} placeholder="Enter your question here..."/>
      {(()=>{const bl=question.body?.length||0;return(<div style={{fontSize:9,color:bl>200?T.bad:T.muted,textAlign:"right",marginTop:2,letterSpacing:"0.06em"}}>{bl}/300{bl>200?" — long bodies may truncate in exports":""}</div>);})()}
      <label style={{...S.fl,marginTop:22}}>ANSWER OPTIONS <span style={{opacity:.4,fontWeight:400}}>{isMS?"— check ☑ all correct answers":"— click ● to mark correct"}</span></label>
      <div style={{display:"flex",flexDirection:"column",gap:9}}>
        {question.options.map((opt,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:11}}>
            {isMS?(
              <button onClick={()=>toggleCorrectIdx(i)} style={{width:20,height:20,borderRadius:3,border:`2px solid ${correctIndices.includes(i)?T.ok:T.border}`,background:correctIndices.includes(i)?T.ok:"transparent",flexShrink:0,cursor:"pointer",transition:"all .15s",display:"flex",alignItems:"center",justifyContent:"center"}}>
                {correctIndices.includes(i)&&<span style={{fontSize:10,color:T.bg,fontWeight:700,lineHeight:1}}>✓</span>}
              </button>
            ):(
              <button onClick={()=>onChange({correctIndex:i})} style={{width:20,height:20,borderRadius:"50%",border:`2px solid ${question.correctIndex===i?T.ok:T.border}`,background:question.correctIndex===i?T.ok:"transparent",flexShrink:0,cursor:"pointer",transition:"all .15s"}}/>
            )}
            <input style={{...S.optIn,opacity:isTF?.65:1}} value={opt} disabled={isTF} onChange={e=>updateOpt(i,e.target.value)} placeholder={`Option ${i+1}`}/>
            {!isTF&&question.options.length>2&&<button style={{background:"transparent",border:"none",color:T.muted,fontSize:12,padding:"4px 6px",cursor:"pointer"}} onClick={()=>removeOpt(i)}>✕</button>}
          </div>
        ))}
      </div>
      {!isTF&&question.options.length<7&&<button style={{marginTop:11,background:"transparent",border:`1px dashed ${T.border}`,color:T.muted,fontSize:11,padding:"6px 14px",borderRadius:3,cursor:"pointer"}} onClick={addOpt}>+ Add option</button>}
      <label style={{...S.fl,marginTop:22}}>EXPLANATION <span style={{opacity:.4,fontWeight:400}}>(shown after answering)</span></label>
      <textarea style={{...S.ta,minHeight:68,fontSize:13}} value={question.explanation} onChange={e=>onChange({explanation:e.target.value})} placeholder="Why is this the correct answer?"/>

      <label style={{...S.fl,marginTop:22}}>TAGS <span style={{opacity:.4,fontWeight:400}}>(for filtering — press Enter or comma)</span></label>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
        {(question.tags||[]).map(tg=>(
          <span key={tg} style={{fontSize:11,padding:"3px 10px",borderRadius:10,background:T.hi,border:`1px solid ${T.border}`,color:T.text,display:"flex",alignItems:"center",gap:5}}>
            {tg}<button onClick={()=>onChange({tags:(question.tags||[]).filter(x=>x!==tg)})} style={{background:"none",border:"none",color:T.muted,cursor:"pointer",fontSize:10,padding:0,lineHeight:1}}>×</button>
          </span>
        ))}
      </div>
      <input style={{...S.optIn,fontSize:12}} placeholder="Add tag…"
        onKeyDown={e=>{
          if(e.key==="Enter"||e.key===","||e.key===" "){
            e.preventDefault();
            const t=e.target.value.trim().toLowerCase();
            if(t&&!(question.tags||[]).includes(t)){onChange({tags:[...(question.tags||[]),t]});}
            e.target.value="";
          }
        }}/>
      {allTags&&allTags.filter(t=>!(question.tags||[]).includes(t)).length>0&&(
        <div style={{display:"flex",gap:4,flexWrap:"wrap",marginTop:6}}>
          <span style={{fontSize:10,color:T.muted}}>Quick add:</span>
          {allTags.filter(t=>!(question.tags||[]).includes(t)).slice(0,5).map(t=>(
            <button key={t} onClick={()=>onChange({tags:[...(question.tags||[]),t]})} style={{fontSize:10,padding:"3px 8px",borderRadius:10,border:`1px solid ${T.border}`,background:"transparent",color:T.muted,cursor:"pointer"}}>+{t}</button>
          ))}
        </div>
      )}

      {/* P-F: Difficulty label */}
      <label style={{...S.fl,marginTop:22}}>DIFFICULTY <span style={{opacity:.4,fontWeight:400}}>(optional)</span></label>
      <div style={{display:"flex",gap:8,marginTop:4}}>
        {[null,"easy","medium","hard"].map(d=>{
          const active=question.difficulty===d;
          const col=d==="easy"?T.ok:d==="medium"?T.dim:d==="hard"?T.bad:T.muted;
          const label=d===null?"None":d.charAt(0).toUpperCase()+d.slice(1);
          return(
            <button key={String(d)} onClick={()=>onChange({difficulty:d})}
              style={{fontSize:11,padding:"4px 12px",borderRadius:10,border:`1px solid ${active?col:T.border}`,background:active?col+"22":"transparent",color:active?col:T.muted,cursor:"pointer",letterSpacing:"0.04em",transition:"all .15s"}}>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
});

// ─── BULK PANEL ───────────────────────────────────────────────────────────────
export function BulkPanel({T,S,onImport}) {
  const [raw,setRaw]=useState("");
  const [preview,setPreview]=useState([]);
  const [err,setErr]=useState("");
  const [fmt,setFmt]=useState("auto");

  const detectAndParse=(text,forceFmt)=>{
    if(!text.trim()){setPreview([]);setErr("");return;}
    try {
      const f=forceFmt||fmt;
      let qs=[];
      if(f==="auto"){
        // auto-detect by content
        if(text.trim().startsWith("{")&&text.includes('"questions"')){
          const d=JSON.parse(text); qs=d.questions||[];
        } else if(/^## Q\d+:/m.test(text)){
          qs=parseBulkMD(text);
        } else if(isExamReportFormat(text)){
          // Exam report: "( Your answer)" markers → correct answers
          qs=examReportToQuiz(text).questions;
        } else if(/^Q\d+:/m.test(text)){
          qs=txtToQuiz(text).questions;
        } else if(text.trim().startsWith("<")){
          qs=htmlToQuiz(text).questions;
        } else if(isGoogleFormsCSV(text)){
          // Google Forms results CSV (Timestamp column detected)
          qs=googleFormsToQuiz(text).questions;
        } else if(/^"?(?:title|question)"?,/i.test(text.trim().split(/\r?\n/)[0])){
          // CSV: header row starts with "title", "question", or variants
          qs=csvToQuiz(text).questions;
        } else if(isQuizletFormat(text)){
          // Quizlet tab-separated: auto-detect by tab characters
          qs=quizletToQuiz(text).questions;
        } else {
          // try TXT as fallback
          qs=txtToQuiz(text).questions;
        }
      } else if(f==="md")  qs=parseBulkMD(text);
      else if(f==="exam")  qs=examReportToQuiz(text).questions;
      else if(f==="txt")   qs=txtToQuiz(text).questions;
      else if(f==="json")  { const d=JSON.parse(text); qs=d.questions||[]; }
      else if(f==="html")  qs=htmlToQuiz(text).questions;
      else if(f==="csv")    qs=csvToQuiz(text).questions;
      else if(f==="tsv")    qs=quizletToQuiz(text).questions;
      if(!qs.length) throw new Error("No questions found — check format");
      setPreview(qs); setErr("");
    } catch(e){ setErr(e.message); setPreview([]); }
  };

  const handleText=(text)=>{ setRaw(text); detectAndParse(text,null); };

  const handleFile=(e)=>{
    const files=Array.from(e.target.files); if(!files.length)return;
    if(files.length===1){
      // Single file — existing behaviour
      const file=files[0];
      const reader=new FileReader();
      reader.onload=(ev)=>{
        const text=ev.target.result;
        setRaw(text);
        const ext=file.name.split(".").pop().toLowerCase();
        const fmtMap={md:"md",txt:"txt",json:"json",html:"html",csv:"csv",tsv:"tsv"};
        let detectedFmt=fmtMap[ext]||"auto";
        if((ext==="txt"||ext==="md")&&isExamReportFormat(text)) detectedFmt="exam";
        setFmt(detectedFmt);
        detectAndParse(text,detectedFmt);
      };
      reader.readAsText(file);
    } else {
      // Multiple files — parse each, merge all questions into preview
      let loaded=0; let allQs=[]; let errors=[];
      setFmt("auto"); setErr(""); setPreview([]);
      files.forEach(file=>{
        const reader=new FileReader();
        reader.onload=(ev)=>{
          loaded++;
          try{
            const text=ev.target.result;
            const ext=file.name.split(".").pop().toLowerCase();
            let qs=[];
            if(isExamReportFormat(text)) qs=examReportToQuiz(text).questions;
            else if(ext==="md")  qs=parseBulkMD(text);
            else if(ext==="txt") qs=txtToQuiz(text).questions;
            else if(ext==="json"){ const d=JSON.parse(text); qs=d.questions||[]; }
            else if(ext==="csv") qs=csvToQuiz(text).questions;
            else if(ext==="tsv") qs=quizletToQuiz(text).questions;
            else qs=txtToQuiz(text).questions;
            allQs=[...allQs,...qs];
          }catch(err){ errors.push(file.name+": "+err.message); }
          if(loaded===files.length){
            if(allQs.length){ setPreview(allQs); setRaw("["+files.length+" files loaded]"); }
            if(errors.length) setErr(errors.join("; "));
          }
        };
        reader.readAsText(file);
      });
    }
    e.target.value="";
  };

  const fmtLabels=[["auto","Auto"],["md","Markdown"],["exam","Exam Report"],["txt","TXT"],["json","JSON"],["html","HTML"],["csv","CSV"],["tsv","Quizlet TSV"]];

  return (
    <div style={{flex:1,overflowY:"auto",padding:"12px 10px",display:"flex",flexDirection:"column",gap:9}}>
      {/* format selector */}
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        {fmtLabels.map(([k,l])=>(
          <button key={k} onClick={()=>{setFmt(k);detectAndParse(raw,k);}}
            style={{fontSize:9,padding:"3px 9px",borderRadius:3,border:`1px solid ${fmt===k?T.accent:T.border}`,background:fmt===k?T.accent:"transparent",color:fmt===k?T.bg:T.muted,letterSpacing:"0.08em",cursor:"pointer"}}>
            {l}
          </button>
        ))}
        <label style={{fontSize:9,padding:"3px 9px",borderRadius:3,border:`1px solid ${T.border}`,background:"transparent",color:T.muted,letterSpacing:"0.08em",cursor:"pointer",marginLeft:"auto"}}>
          ↑ File<input type="file" accept=".md,.txt,.json,.html,.csv,.tsv" multiple onChange={handleFile} style={{display:"none"}}/>
        </label>
      </div>
      {/* format hint */}
      <div style={{fontSize:10,color:T.muted,opacity:.6,lineHeight:1.7}}>
        {fmt==="md"&&"## Q1: Question\n- [ ] Wrong\n- [x] Correct ← mark correct with [x]"}
        {fmt==="txt"&&"Q1: Question\nA) Option ✓  ← mark correct with ✓\nB) Option\n→ Explanation"}
        {fmt==="json"&&'{"questions":[{"body":"...","options":[...],"correctIndex":0,"type":"multiple_choice"}]}'}
        {fmt==="auto"&&"Paste any format — Markdown, exam report, TXT, JSON, HTML, CSV, or Quizlet TSV. Auto-detected."}
        {fmt==="csv"&&"question,option_a…option_g,correct,explanation,tags  (header row required, up to 7 options)"}
        {fmt==="html"&&"Paste a QuizMaker-exported HTML file"}
        {fmt==="tsv"&&"Quizlet tab-separated export: Term\\tDefinition (one pair per line). Each pair becomes a question."}
        {fmt==="exam"&&"Paste an exam result report with ( Your answer) markers. Correct answers are auto-detected. Final Report table is stripped."}
      </div>
      {/* textarea */}
      <textarea
        style={{...S.ta,minHeight:160,fontSize:11,fontFamily:"monospace",flex:1}}
        value={raw}
        onChange={e=>handleText(e.target.value)}
        placeholder={
          fmt==="md"?"## Q1: Your question\n- [ ] Option A\n- [x] Correct answer\n- [ ] Option C":
          fmt==="txt"?"Q1: Your question\nA) Wrong answer\nB) Correct answer ✓\nC) Also wrong\n→ Explanation here":
          fmt==="json"?'{"questions": [...]}':fmt==="exam"?"Q1: Which of the following...\n\n-    Option A\n-    Correct option ( Your answer)\n-    Option C\n\nYou correctly answered this question.":
          "Paste your content here, or use ↑ File to load a file…"
        }
      />
      {err&&<div style={{fontSize:11,color:T.bad,padding:"4px 0"}}>⚠ {err}</div>}
      {preview.length>0&&<div style={{fontSize:11,color:T.ok}}>✓ {preview.length} question{preview.length>1?"s":""} detected</div>}
      <button
        style={{...S.addBtn,borderColor:preview.length?T.dim:T.border,color:preview.length?T.accent:T.muted,padding:"9px 10px"}}
        disabled={!preview.length}
        onClick={()=>{onImport(preview);setRaw("");setPreview([]);setErr("");}}>
        {preview.length>0?`Add ${preview.length} question${preview.length>1?"s":""} →`:"Paste or load content above"}
      </button>
    </div>
  );
}

// ─── HELP OVERLAY ─────────────────────────────────────────────────────────────
export function HelpOverlay({T,S,binds,onClose,onKeybinds}) {
  const sections=[
    {label:"Global",actions:["help","theme","keybinds","editor","library","play","saveJSON","saveMD"]},
    {label:"Editor",actions:["newMC","newTF","dupQ","undoQ","redoQ","moveQUp","moveQDn","delQ"]},
    {label:"Play Mode",actions:["answer1","answer2","answer3","answer4","answer5","answer6","answer7","submit","skipQ","pause","restart"]},
  ];
  return (
    <Overlay T={T} onClose={onClose} title="Help & Shortcuts">
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:16,marginBottom:22}} className="help-grid">
        {sections.map(sec=>(
          <div key={sec.label}>
            <div style={{fontSize:10,letterSpacing:"0.14em",color:T.dim,marginBottom:10}}>{sec.label.toUpperCase()}</div>
            {sec.actions.map(a=>(
              <div key={a} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"5px 0",borderBottom:`1px solid ${T.border}`}}>
                <span style={{fontSize:11,color:T.text}}>{binds[a].label}</span>
                <kbd style={{fontSize:10,color:T.accent,background:T.hi,border:`1px solid ${T.border}`,borderRadius:3,padding:"2px 7px",fontFamily:"monospace",flexShrink:0,marginLeft:6}}>{formatKey(binds[a].key)}</kbd>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{borderTop:`1px solid ${T.border}`,paddingTop:16,marginBottom:14}}>
        <div style={{fontSize:12,color:T.muted,lineHeight:1.8}}>
          <strong style={{color:T.text}}>Formats:</strong> Import/export supports <span style={{color:T.accent}}>.json .md .txt .html .csv .tsv</span><br/>
          <strong style={{color:T.text}}>Quizlet:</strong> Import <span style={{color:T.accent}}>.tsv</span> tab-separated exports directly — each term/definition becomes a question.<br/>
          <strong style={{color:T.text}}>Google Forms:</strong> Import a Forms results <span style={{color:T.accent}}>.csv</span> — plurality answers auto-detected.<br/>
          <strong style={{color:T.text}}>Exam Report:</strong> Paste or import a platform exam result (.txt/.md) with <span style={{color:T.accent}}>( Your answer)</span> markers — selected options become correct answers.<br/>
          <strong style={{color:T.text}}>Quick play:</strong> Press <span style={{color:T.accent}}>P</span> to open quiz settings, then <span style={{color:T.accent}}>P</span> again to start immediately.<br/>
          <strong style={{color:T.text}}>Navigation:</strong> <span style={{color:T.accent}}>← →</span> go back/forward between questions · <span style={{color:T.accent}}>S</span> skips current question · <span style={{color:T.accent}}>Enter</span> with nothing selected highlights option A first, then submits on second press.<br/>
          <strong style={{color:T.text}}>Results:</strong> After a quiz, export your answers or the answer key in JSON, MD, or TXT.
        </div>
      </div>
      <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted}} onClick={onKeybinds}>Customize Keybinds →</button>
    </Overlay>
  );
}

// ─── THEME OVERLAY ────────────────────────────────────────────────────────────
// ─── SLIDER HELPER ───────────────────────────────────────────────────────────
function UISlider({T,label,hint,value,min,max,step,fmt,onChange}) {
  return (
    <div style={{marginBottom:16}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
        <span style={{fontSize:12,color:T.text}}>{label}</span>
        <span style={{fontSize:11,color:T.accent,fontFamily:"monospace",minWidth:52,textAlign:"right",background:T.hi,padding:"2px 7px",borderRadius:3}}>{fmt?fmt(value):value}</span>
      </div>
      {hint&&<div style={{fontSize:10,color:T.muted,marginBottom:5,opacity:.75,lineHeight:1.4}}>{hint}</div>}
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e=>onChange(parseFloat(e.target.value))}
        style={{width:"100%",accentColor:T.accent,cursor:"pointer",height:4}}/>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:T.muted,marginTop:2,opacity:.5}}>
        <span>{fmt?fmt(min):min}</span><span>{fmt?fmt(max):max}</span>
      </div>
    </div>
  );
}

// ─── SWATCH SELECTOR ─────────────────────────────────────────────────────────
function SwatchRow({T,label,value,options,onChange}) {
  return (
    <div style={{marginBottom:16}}>
      <div style={{fontSize:12,color:T.text,marginBottom:8}}>{label}</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {options.map(o=>(
          <button key={o.value} onClick={()=>onChange(o.value)}
            style={{padding:"5px 12px",borderRadius:4,fontSize:10,cursor:"pointer",fontFamily:"monospace",
              background:value===o.value?T.accent:T.hi,
              color:value===o.value?T.bg:T.muted,
              border:`1px solid ${value===o.value?T.accent:T.border}`}}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── SECTION HEADER ──────────────────────────────────────────────────────────
function SectionHead({T,label}) {
  return <div style={{fontSize:9,letterSpacing:"0.15em",color:T.dim,marginBottom:14,marginTop:4,paddingBottom:6,borderBottom:`1px solid ${T.border}`}}>{label}</div>;
}

// ─── APPEARANCE OVERLAY ───────────────────────────────────────────────────────
export function ThemeOverlay({T,S,themeKey,onSelect,ui,setUI,resetUI,resetMx,isMatrix,onClose,quizPreferredTheme,onSetQuizTheme}) {
  const [tab,setTab]=useState("themes");
  const TABS=[["themes","◐ Themes"],["interface","◈ Interface"],["matrix","⣿ Matrix Rain"]];
  const pct = v=>Math.round(v*100)+"%";

  return (
    <Overlay T={T} onClose={onClose} title="Appearance">
      {/* tab strip */}
      <div style={{display:"flex",gap:0,marginBottom:22,borderBottom:`1px solid ${T.border}`,marginTop:-4}}>
        {TABS.map(([k,l])=>(
          <button key={k} onClick={()=>setTab(k)} style={{
            padding:"8px 18px",background:"transparent",border:"none",cursor:"pointer",fontSize:11,
            letterSpacing:"0.07em",fontFamily:"'DM Mono',monospace",
            color:tab===k?T.accent:T.muted,
            borderBottom:`2px solid ${tab===k?T.accent:"transparent"}`,
            marginBottom:-1,transition:"color .15s"
          }}>{l}</button>
        ))}
      </div>

      {/* ── THEMES TAB ── */}
      {tab==="themes"&&(
        <>
          {/* Per-quiz theme pin */}
          {onSetQuizTheme&&(
            <div style={{padding:"10px 14px",background:T.hi,border:`1px solid ${T.border}`,borderRadius:5,marginBottom:18,display:"flex",alignItems:"center",gap:12}}>
              <div style={{flex:1}}>
                <div style={{fontSize:11,color:T.text,marginBottom:2}}>📌 Quiz theme preference</div>
                <div style={{fontSize:10,color:T.muted}}>
                  {quizPreferredTheme
                    ? <>This quiz auto-applies <strong style={{color:T.accent}}>{THEMES[quizPreferredTheme]?.name||quizPreferredTheme}</strong> when opened.</>
                    : "Pin a theme to this quiz — it will auto-apply every time you open it."}
                </div>
              </div>
              <div style={{display:"flex",gap:6,flexShrink:0}}>
                <button
                  onClick={()=>onSetQuizTheme(themeKey)}
                  style={{fontSize:10,padding:"4px 10px",background:T.accent,color:T.bg,border:"none",borderRadius:3,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>
                  {quizPreferredTheme===themeKey?"✓ Pinned":"Pin current"}
                </button>
                {quizPreferredTheme&&<button
                  onClick={()=>onSetQuizTheme(null)}
                  style={{fontSize:10,padding:"4px 10px",background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:3,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>
                  Clear
                </button>}
              </div>
            </div>
          )}
          {THEME_GROUPS.map(group=>(
            <div key={group.label} style={{marginBottom:22}}>
              <div style={{fontSize:9,letterSpacing:"0.14em",color:T.dim,marginBottom:12,paddingBottom:5,borderBottom:`1px solid ${T.border}`}}>{group.label.toUpperCase()}</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:9}} className="theme-grid">
                {group.keys.map(k=>{const th=THEMES[k];const active=k===themeKey;const pinned=k===quizPreferredTheme; return (
                  <button key={k} onClick={()=>onSelect(k)} style={{padding:"12px 13px",background:th.bg,border:`2px solid ${active?th.accent:th.border}`,borderRadius:6,cursor:"pointer",textAlign:"left",transition:"all .15s"}}>
                    <div style={{display:"flex",gap:4,marginBottom:7}}>
                      {[th.accent,th.ok,th.bad,th.sel].map((clr,i)=><span key={i} style={{width:9,height:9,borderRadius:"50%",background:clr,display:"inline-block"}}/>)}
                    </div>
                    <div style={{fontSize:11,color:th.text}}>{th.name}</div>
                    {active&&<div style={{fontSize:9,color:th.accent,marginTop:2,letterSpacing:"0.1em"}}>● ACTIVE</div>}
                    {pinned&&!active&&<div style={{fontSize:9,color:th.accent,marginTop:2,letterSpacing:"0.1em",opacity:.7}}>📌 pinned</div>}
                    {pinned&&active&&<div style={{fontSize:9,color:th.accent,marginTop:2,letterSpacing:"0.1em"}}>● ACTIVE · 📌 pinned</div>}
                  </button>
                );})}
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── INTERFACE TAB ── */}
      {tab==="interface"&&(
        <div>
          <SectionHead T={T} label="TEXT BRIGHTNESS"/>
          <UISlider T={T} label="Main text" hint="Question body, option labels, headings" value={ui.textBright} min={0.4} max={1.8} step={0.05} fmt={pct} onChange={v=>setUI("textBright",v)}/>
          <UISlider T={T} label="Secondary / muted text" hint="Search placeholder, counts, hints — boost this to fix faint labels" value={ui.mutedBright} min={0.4} max={2.2} step={0.05} fmt={pct} onChange={v=>setUI("mutedBright",v)}/>
          <UISlider T={T} label="Accent colour brightness" hint="Buttons, active states, score display" value={ui.accentBright} min={0.5} max={1.6} step={0.05} fmt={pct} onChange={v=>setUI("accentBright",v)}/>

          <SectionHead T={T} label="LAYOUT"/>
          <UISlider T={T} label="UI density / scale" hint="Scales padding and font sizes throughout the interface" value={ui.uiScale} min={0.8} max={1.25} step={0.025}
            fmt={v=>v===1?"Normal (1×)":v<1?`Compact (${v}×)`:`Spacious (${v}×)`} onChange={v=>setUI("uiScale",v)}/>
          <UISlider T={T} label="Border visibility" hint="Fade out or intensify all border lines" value={ui.borderOpacity} min={0.1} max={1.6} step={0.05} fmt={pct} onChange={v=>setUI("borderOpacity",v)}/>

          <div style={{display:"flex",gap:8,marginTop:6}}>
            <button style={{...S.addBtn,flex:1,textAlign:"center",fontSize:11}} onClick={resetUI}>↺ Reset all to defaults</button>
          </div>

          {/* live preview strip */}
          <div style={{marginTop:20,padding:"14px 16px",background:T.hi,borderRadius:6,border:`1px solid ${T.border}`}}>
            <div style={{fontSize:9,letterSpacing:"0.12em",color:T.dim,marginBottom:10}}>LIVE PREVIEW</div>
            <div style={{fontSize:14,color:T.text,marginBottom:4}}>Main text — question body</div>
            <div style={{fontSize:12,color:T.muted,marginBottom:8}}>Muted — "Search your questions…" · 12 questions · hints</div>
            <div style={{display:"flex",gap:8}}>
              <span style={{padding:"4px 12px",background:T.accent,color:T.bg,borderRadius:3,fontSize:11}}>Accent button</span>
              <span style={{padding:"4px 12px",border:`1px solid ${T.border}`,color:T.muted,borderRadius:3,fontSize:11}}>Ghost button</span>
            </div>
          </div>
        </div>
      )}

      {/* ── MATRIX RAIN TAB ── */}
      {tab==="matrix"&&(
        <div>
          {!isMatrix&&(
            <div style={{padding:"10px 14px",background:T.hi,border:`1px solid ${T.border}`,borderRadius:5,fontSize:12,color:T.muted,marginBottom:18,lineHeight:1.5}}>
              💡 Select the <strong style={{color:T.accent}}>Matrix</strong> theme to see rain live. Settings save regardless.
            </div>
          )}

          <SectionHead T={T} label="MOTION"/>
          <UISlider T={T} label="Fall speed" hint="How fast characters rain down" value={ui.mxSpeed} min={0.2} max={4.0} step={0.1} fmt={v=>v+"×"} onChange={v=>setUI("mxSpeed",v)}/>
          <UISlider T={T} label="Column density" hint="More columns = denser rain" value={ui.mxDensity} min={0.3} max={2.5} step={0.1} fmt={v=>v+"×"} onChange={v=>setUI("mxDensity",v)}/>

          <SectionHead T={T} label="APPEARANCE"/>
          <UISlider T={T} label="Opacity" hint="How visible the rain is over the UI" value={ui.mxOpacity} min={0.03} max={0.85} step={0.01} fmt={pct} onChange={v=>setUI("mxOpacity",v)}/>
          <UISlider T={T} label="Character size" hint="Size of each falling glyph" value={ui.mxFontSize} min={7} max={28} step={1} fmt={v=>v+"px"} onChange={v=>setUI("mxFontSize",v)}/>

          <SwatchRow T={T} label="Rain color" value={ui.mxColor}
            options={[{value:"green",label:"Green"},{value:"cyan",label:"Cyan"},{value:"white",label:"White"},{value:"gold",label:"Gold"},{value:"red",label:"Red"},{value:"purple",label:"Purple"}]}
            onChange={v=>setUI("mxColor",v)}/>

          <button style={{...S.addBtn,width:"100%",textAlign:"center",fontSize:11,marginTop:4}} onClick={resetMx}>↺ Reset matrix to defaults</button>
        </div>
      )}
    </Overlay>
  );
}

// ─── KEYBINDS OVERLAY ─────────────────────────────────────────────────────────
export function KeybindsOverlay({T,S,binds,rebinding,setRebinding,onReset,onSwapConflict,onClose,showToast:_showToast}) { // eslint-disable-line no-unused-vars
  const CTX_GROUPS = [
    { label:"Global",    ctx:"global",  keys:["help","theme","keybinds","editor","library","play","saveJSON","saveMD"] },
    { label:"Editor",    ctx:"editor",  keys:["newMC","newTF","dupQ","undoQ","redoQ","moveQUp","moveQDn","delQ"] },
    { label:"Play Mode", ctx:"play",    keys:["answer1","answer2","answer3","answer4","answer5","answer6","answer7","submit","skipQ","pause","restart"] },
  ];
  // All current key values for duplicate detection display
  const allKeys = Object.entries(binds).map(([a,b])=>({action:a, key:b.key}));
  const isDuplicate = (action, key) => allKeys.some(x=>x.action!==action && x.key===key);

  return (
    <Overlay T={T} onClose={onClose} title="Customize Keybinds">
      <div style={{fontSize:11,color:T.muted,marginBottom:14,padding:"8px 12px",background:T.hi,borderRadius:4,border:`1px solid ${T.border}`,lineHeight:1.6}}>
        {rebinding
          ? <><span style={{color:T.accent,fontWeight:600}}>⌨ Press any key to rebind "{binds[rebinding]?.label}"</span><span style={{color:T.muted}}> — <kbd style={{fontSize:10,background:T.surface,border:`1px solid ${T.border}`,borderRadius:2,padding:"1px 5px"}}>Esc</kbd> to cancel</span></>
          : <>Click a key badge to rebind it, then press any key. <span style={{color:T.muted}}>Modifier combos like Ctrl+K work too.</span></>
        }
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:16,maxHeight:440,overflowY:"auto",paddingRight:2}}>
        {CTX_GROUPS.map(group=>(
          <div key={group.ctx}>
            <div style={{fontSize:9,letterSpacing:"0.14em",color:T.dim,marginBottom:7,paddingBottom:4,borderBottom:`1px solid ${T.border}`}}>{group.label.toUpperCase()}</div>
            <div style={{display:"flex",flexDirection:"column",gap:4}}>
              {group.keys.filter(k=>binds[k]).map(action=>{
                const bind = binds[action];
                const isActive = rebinding===action;
                const hasDup = isDuplicate(action, bind.key);
                return (
                  <div key={action} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"7px 10px",background:isActive?T.pSel:T.hi,borderRadius:4,border:`1px solid ${isActive?T.accent:hasDup?T.bad:T.border}`,transition:"all .12s"}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:0}}>
                      <span style={{fontSize:12,color:T.text}}>{bind.label}</span>
                      {hasDup&&<span style={{fontSize:9,padding:"1px 5px",borderRadius:8,border:`1px solid ${T.bad}66`,color:T.bad}}>conflict</span>}
                    </div>
                    <div style={{display:"flex",gap:5,alignItems:"center",flexShrink:0}}>
                      {hasDup&&!isActive&&(()=>{
                        const conflicting=Object.entries(binds).find(([a,b])=>a!==action&&b.key===bind.key);
                        return conflicting?<button title={`Clear binding from "${conflicting[1].label}"`}
                          onClick={()=>{onSwapConflict&&onSwapConflict(action,conflicting[0]);}}
                          style={{fontSize:9,color:T.bad,background:"transparent",border:`1px solid ${T.bad}66`,borderRadius:3,padding:"2px 7px",cursor:"pointer",letterSpacing:"0.04em"}}>
                          Clear conflict ↺
                        </button>:null;
                      })()}
                      <button
                        onClick={()=>setRebinding(isActive?null:action)}
                        style={{fontSize:11,color:isActive?T.bg:T.accent,background:isActive?T.accent:T.surface,border:`1px solid ${isActive?T.accent:T.border}`,borderRadius:3,padding:"3px 10px",fontFamily:"monospace",cursor:"pointer",minWidth:88,textAlign:"center",letterSpacing:"0.04em"}}>
                        {isActive?"Press key…":formatKey(bind.key)}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div style={{display:"flex",gap:8,marginTop:14,paddingTop:12,borderTop:`1px solid ${T.border}`}}>
        <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted}} onClick={onReset}>↺ Reset to Defaults</button>
        <div style={{flex:1}}/>
        {rebinding&&<button style={{fontSize:11,padding:"6px 14px",background:"transparent",border:`1px solid ${T.border}`,color:T.muted,borderRadius:4,cursor:"pointer"}} onClick={()=>setRebinding(null)}>Cancel rebinding</button>}
      </div>
    </Overlay>
  );
}

// ─── OVERLAY SHELL ────────────────────────────────────────────────────────────
export function Overlay({T,onClose,title,children}) {
  const trapRef = useFocusTrap(true);
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.68)",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:24}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div ref={trapRef} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:10,width:"100%",maxWidth:660,maxHeight:"84vh",overflow:"hidden",display:"flex",flexDirection:"column"}} className="overlay-box">
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"17px 24px",borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
          <span style={{fontFamily:"'Playfair Display',serif",fontSize:17,color:T.accent,fontStyle:"italic"}}>{title}</span>
          <button onClick={onClose} style={{background:"transparent",border:"none",color:T.muted,fontSize:20,cursor:"pointer",lineHeight:1}} aria-label="Close">×</button>
        </div>
        <div style={{padding:"22px 24px",overflowY:"auto",flex:1}}>{children}</div>
      </div>
    </div>
  );
}

