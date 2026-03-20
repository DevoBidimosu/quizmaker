// ============================================================
// quizmaker-play.jsx
// PlayMode component — active quiz, results, review walkthrough
// ============================================================
import { useState, useEffect, useRef } from "react";
import { LETTERS } from "./quizmaker-data.js";

// ─── PLAY MODE ────────────────────────────────────────────────────────────────
export function PlayMode({quiz:_quiz,orderedQs,playIndex,chosen,setChosen,toggleChosen,answers,playDone,lastAnswered,score,optionMap,showExplanations,streak,timeLeft,timeLimit,paused,onPause,onSubmit,onNext,onBack,onSkip,onRestart,onEdit,onEditDirect,elapsedMs,T,S,exportJSON,exportMD,exportTXT,passThreshold=70,examMode=false,weakMode=false,quizTryLog=[],sessionBestStreak=0}) {
  const q=orderedQs[playIndex];
  const answered=q?answers.some(a=>a.questionId===q.id):false;
  const thisAns=q?answers.find(a=>a.questionId===q.id):null;
  const displayOptions=q?(optionMap&&optionMap[q.id]?optionMap[q.id].map(i=>q.options[i]):q.options):[];
  const correctDisplayIdx=q?(optionMap&&optionMap[q.id]?optionMap[q.id].indexOf(q.correctIndex):q.correctIndex):0;
  // multi_select: set of correct display indices
  const correctDisplaySet=q&&q.type==="multi_select"&&q.correctIndices
    ?(new Set(optionMap&&optionMap[q.id]?q.correctIndices.map(ci=>optionMap[q.id].indexOf(ci)):q.correctIndices))
    :null;
  // multi_select: set of chosen display indices
  const chosenSet=q&&q.type==="multi_select"?(new Set(Array.isArray(chosen)?chosen:[])):null;
  // for multi_select: set of ORIGINAL indices that were chosen (stored in answer)
  const ansChosenSet=q&&q.type==="multi_select"&&thisAns&&Array.isArray(thisAns.chosen)
    ?(new Set(optionMap&&optionMap[q.id]?thisAns.chosen.map(ci=>optionMap[q.id].indexOf(ci)):thisAns.chosen))
    :null;
  const isMulti=q?.type==="multi_select";
  const selectCount=isMulti&&q.correctIndices?q.correctIndices.length:null;
  const canSubmit=isMulti?(Array.isArray(chosen)&&chosen.length>0):chosen!==null;

  const [displayPct,setDisplayPct]=useState(0);
  const [reviewIndex,setReviewIndex]=useState(null); // null=summary, 0..N=walkthrough
  useEffect(()=>{
    if(!playDone)return;
    const target=Math.round((score/orderedQs.length)*100);
    let cur=0;
    const iv=setInterval(()=>{cur=Math.min(cur+step,target);setDisplayPct(cur);if(cur>=target)clearInterval(iv);},18);
    const step=Math.max(1,Math.ceil(target/50));
    return()=>{clearInterval(iv);setDisplayPct(0);};
  },[playDone]); // eslint-disable-line react-hooks/exhaustive-deps

  if(playDone){
    const pct=Math.round((score/orderedQs.length)*100);
    const grade=pct===100?"PERFECT":pct>=90?"EXCELLENT":pct>=70?"GOOD":pct>=50?"FAIR":"KEEP PRACTICING";
    const passed=pct>=passThreshold;
    return (
      <div style={S.pWrap} className="mode-panel" role="main" aria-label="Quiz results">
        <div style={{...S.resultCard,maxWidth:900}} className="result-card" role="region" aria-label={`Final score: ${score} out of ${orderedQs.length}, ${pct} percent, ${grade}`}>
          {/* Score header */}
          <div style={{textAlign:"center",marginBottom:28}}>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:72,color:T.accent,lineHeight:1}} className="result-score-num" aria-hidden="true">{displayPct}%</div>
            <div style={{fontSize:12,letterSpacing:"0.22em",color:T.dim,marginTop:6}} aria-hidden="true">{grade}</div>
            <div style={{fontSize:14,fontWeight:600,letterSpacing:"0.1em",color:passed?T.ok:T.bad,marginTop:6}} role="status" aria-label={passed?"Passed":"Failed"}>{passed?"✓ PASSED":"✗ FAILED"}</div>
            <div style={{fontSize:13,color:T.muted,marginTop:4}}>{score} / {orderedQs.length} correct</div>
            {elapsedMs>0&&(()=>{
              const s=Math.round(elapsedMs/1000);
              const mins=Math.floor(s/60), secs=s%60;
              const fmt=mins>0?`${mins}m ${secs}s`:`${secs}s`;
              return <div style={{fontSize:11,color:T.muted,marginTop:3,opacity:.7}}>⏱ {fmt}</div>;
            })()}
            {sessionBestStreak>=2&&!examMode&&(
              <div style={{fontSize:11,color:T.ok,marginTop:3}} role="status" aria-label={`Best streak this session: ${sessionBestStreak}`}>🔥 Best streak: ×{sessionBestStreak}</div>
            )}
            {/* score breakdown bar */}
            {(() => {
              const correct=answers.filter(a=>a.correct).length;
              const skipped=answers.filter(a=>a.chosen===null).length;
              const wrong=orderedQs.length-correct-skipped;
              return (
                <>
                  <div style={{display:"flex",gap:2,height:6,borderRadius:3,overflow:"hidden",maxWidth:280,margin:"14px auto 0"}}>
                    {correct>0&&<div style={{flex:correct,background:examMode?T.accent:T.ok}}/>}
                    {wrong>0&&<div style={{flex:wrong,background:examMode?T.border:T.bad}}/>}
                    {skipped>0&&<div style={{flex:skipped,background:T.muted}}/>}
                  </div>
                  <div style={{display:"flex",justifyContent:"center",gap:14,marginTop:7,fontSize:10,color:T.muted}}>
                    <span style={{color:examMode?T.muted:T.ok}}>{examMode?"":"✓ "}{correct} {examMode?"answered":"correct"}</span>
                    {!examMode&&wrong>0&&<span style={{color:T.bad}}>✗ {wrong} wrong</span>}
                    {skipped>0&&<span>— {skipped} skipped</span>}
                  </div>
                </>
              );
            })()}
          </div>

          {/* SPLIT PANEL */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,width:"100%",marginBottom:24}} className="result-split" role="region" aria-label="Detailed results">
            {/* YOUR ANSWERS */}
            <div style={{border:`1px solid ${T.border}`,borderRadius:7,overflow:"hidden"}} role="list" aria-label="Your answers">
              <div style={{padding:"11px 16px",background:T.hi,borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:10,letterSpacing:"0.14em",color:T.muted}} aria-hidden="true">YOUR ANSWERS</span>
                <ResultExportMenu T={T} S={S} label="Export"
                  onMD={()=>exportMD("yours")} onTXT={()=>exportTXT("yours")} onJSON={exportJSON}/>
              </div>
              <div style={{padding:"12px 14px",maxHeight:360,overflowY:"auto",display:"flex",flexDirection:"column",gap:10}}>
                {orderedQs.map((question,i)=>{
                  const a=answers.find(ans=>ans.questionId===question.id);
                  const skipped=a&&a.chosen==null;
                  const isMultiQ=question.type==="multi_select";
                  let chosenLabel;
                  if(skipped){chosenLabel="—";}
                  else if(isMultiQ&&Array.isArray(a?.chosen)){chosenLabel=a.chosen.map(ci=>question.options[ci]).join(", ");}
                  else{chosenLabel=a?.chosen!=null?question.options[a.chosen]:"—";}
                  const dotColor=examMode?T.border:a?.correct?T.ok:skipped?T.muted:T.bad;
                  const resultLabel=a?.correct?"Correct":skipped?"Skipped":"Incorrect";
                  const correctLabel=isMultiQ&&question.correctIndices?question.correctIndices.map(ci=>question.options[ci]).join(", "):question.options[question.correctIndex];
                  return (
                    <div key={question.id} role="listitem" aria-label={`Q${i+1}: ${question.body}. ${resultLabel}${!skipped&&!a?.correct?`. Correct: ${correctLabel}`:""}`} style={{padding:"10px 12px",borderRadius:5,background:T.hi,border:`1px solid ${examMode?T.border:dotColor+"22"}`}}>
                      <div style={{display:"flex",gap:8,alignItems:"flex-start",marginBottom:5}}>
                        <span style={{width:8,height:8,borderRadius:"50%",background:dotColor,flexShrink:0,marginTop:4,display:"inline-block"}}/>
                        <span style={{fontSize:12,color:T.text,lineHeight:1.4,flex:1}}>{i+1}. {question.body}</span>
                        {question.difficulty&&<span style={{fontSize:8,padding:"1px 5px",borderRadius:3,border:`1px solid ${question.difficulty==="easy"?T.ok:question.difficulty==="medium"?T.dim:T.bad}`,color:question.difficulty==="easy"?T.ok:question.difficulty==="medium"?T.dim:T.bad,flexShrink:0,alignSelf:"flex-start"}}>{question.difficulty}</span>}
                      </div>
                      <div style={{marginLeft:16}}>
                        <span style={{fontSize:11,color:examMode?T.muted:dotColor,display:"block"}}>
                          {!examMode&&(a?.correct?"✓":skipped?"⏱":"✗")} {skipped?"Skipped":chosenLabel}
                        </span>
                        {!examMode&&!a?.correct&&!skipped&&<span style={{fontSize:11,color:T.muted,display:"block"}}>Should be: {correctLabel}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ANSWER KEY */}
            <div style={{border:`1px solid ${T.border}`,borderRadius:7,overflow:"hidden"}} role="list" aria-label="Answer key">
              <div style={{padding:"11px 16px",background:T.hi,borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:10,letterSpacing:"0.14em",color:T.muted}} aria-hidden="true">ANSWER KEY</span>
                <ResultExportMenu T={T} S={S} label="Export"
                  onMD={()=>exportMD("key")} onTXT={()=>exportTXT("key")} onJSON={exportJSON}/>
              </div>
              <div style={{padding:"12px 14px",maxHeight:360,overflowY:"auto",display:"flex",flexDirection:"column",gap:10}}>
                {orderedQs.map((question,i)=>{
                  const isMultiQ=question.type==="multi_select";
                  const correctLabel=isMultiQ&&question.correctIndices?question.correctIndices.map(ci=>question.options[ci]).join(", "):question.options[question.correctIndex];
                  const ariaLabel=isMultiQ&&question.correctIndices?`Q${i+1}: ${question.body}. Correct answers: ${correctLabel}`:`Q${i+1}: ${question.body}. Correct answer: ${correctLabel}`;
                  return (
                    <div key={question.id} role="listitem" aria-label={ariaLabel} style={{padding:"10px 12px",borderRadius:5,background:T.hi,border:`1px solid ${T.ok}22`}}>
                      <div style={{display:"flex",gap:8,alignItems:"flex-start",marginBottom:5}}>
                        <span style={{width:8,height:8,borderRadius:"50%",background:T.ok,flexShrink:0,marginTop:4,display:"inline-block"}}/>
                        <span style={{fontSize:12,color:T.text,lineHeight:1.4,flex:1}}>{i+1}. {question.body}</span>
                        {question.difficulty&&<span style={{fontSize:8,padding:"1px 5px",borderRadius:3,border:`1px solid ${question.difficulty==="easy"?T.ok:question.difficulty==="medium"?T.dim:T.bad}`,color:question.difficulty==="easy"?T.ok:question.difficulty==="medium"?T.dim:T.bad,flexShrink:0,alignSelf:"flex-start"}}>{question.difficulty}</span>}
                      </div>
                      <div style={{marginLeft:16}}>
                        <span style={{fontSize:11,color:T.ok,display:"block"}}>✓ {correctLabel}</span>
                        {question.explanation&&<span style={{fontSize:11,color:T.muted,display:"block",marginTop:3,fontStyle:"italic"}}>{question.explanation}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* P-A — Weak questions improvement summary */}
          {weakMode&&(()=>{
            if(quizTryLog.length===0){
              return(
                <div style={{marginBottom:24,padding:"12px 16px",background:T.hi,borderRadius:6,border:`1px solid ${T.border}`}}>
                  <div style={{fontSize:10,letterSpacing:"0.12em",color:T.muted,marginBottom:6}}>⚡ WEAK QUESTIONS REPORT</div>
                  <div style={{fontSize:12,color:T.muted,fontStyle:"italic"}}>No prior attempt history for this quiz — play again after completing a few sessions to see improvement tracking.</div>
                </div>
              );
            }
            // For each question played this session, compare before/after accuracy
            const sessionQIds=new Set(answers.map(a=>a.questionId));
            const improvements=orderedQs
              .filter(q=>sessionQIds.has(q.id))
              .map(q=>{
                const prevEntries=quizTryLog.filter(e=>e.questionId===q.id);
                const prevTotal=prevEntries.length;
                const prevCorrect=prevEntries.filter(e=>e.correct).length;
                const prevRate=prevTotal>0?Math.round(prevCorrect/prevTotal*100):null;
                const thisAns=answers.find(a=>a.questionId===q.id);
                const improved=thisAns?.correct&&prevRate!==null&&prevRate<60;
                return {q,prevRate,improved,correct:thisAns?.correct};
              });
            const improvedCount=improvements.filter(x=>x.improved).length;
            const stillWeakCount=improvements.filter(x=>!x.correct&&x.prevRate!==null).length;
            return(
              <div style={{marginBottom:24,padding:"14px 16px",background:T.hi,borderRadius:6,border:`1px solid ${T.border}`}} role="region" aria-label="Weak questions improvement summary">
                <div style={{fontSize:10,letterSpacing:"0.12em",color:T.muted,marginBottom:10}}>⚡ WEAK QUESTIONS REPORT</div>
                <div style={{display:"flex",gap:16,marginBottom:12,flexWrap:"wrap"}}>
                  <span style={{fontSize:13,color:T.ok}}>✓ {improvedCount} improved</span>
                  {stillWeakCount>0&&<span style={{fontSize:13,color:T.bad}}>✗ {stillWeakCount} still weak</span>}
                  {improvedCount===improvements.length&&<span style={{fontSize:11,color:T.ok,fontStyle:"italic"}}>All weak questions answered correctly!</span>}
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:6}}>
                  {improvements.map(({q,prevRate,improved,correct})=>(
                    <div key={q.id} style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:11,color:T.muted}}>
                      <span style={{color:correct?T.ok:T.bad,flexShrink:0,fontSize:13}}>{correct?"✓":"✗"}</span>
                      <span style={{flex:1,lineHeight:1.4}}>{q.body.length>60?q.body.slice(0,60)+"…":q.body}</span>
                      {prevRate!==null&&<span style={{flexShrink:0,fontSize:10,color:improved?T.ok:T.dim}}>{prevRate}%→{correct?"✓":"✗"}</span>}
                      {prevRate===null&&<span style={{flexShrink:0,fontSize:10,color:T.dim}}>first attempt</span>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* ACTIONS */}
          <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap"}}>
            <button style={S.playBtn} onClick={onRestart} aria-label="Play again (R)">Play Again <span style={{opacity:.5,fontSize:10}}>[R]</span></button>
            {!examMode&&<button style={{...S.playBtn,background:T.hi,border:`1px solid ${T.border}`,color:T.text}} onClick={()=>setReviewIndex(0)} aria-label="Review all answers">Review Answers →</button>}
            <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted}} onClick={()=>window.print()} aria-label="Print results">🖨 Print</button>
            <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted}} onClick={onEditDirect||onEdit} aria-label="Back to editor">Back to Editor</button>
          </div>
        </div>
      </div>
    );
  }

  // ── REVIEW WALKTHROUGH ──────────────────────────────────────────────────────
  if(reviewIndex!==null){
    const rq=orderedQs[reviewIndex];
    const ra=answers.find(a=>a.questionId===rq.id);
    const total=orderedQs.length;
    return (
      <div style={S.pWrap} className="mode-panel" role="main" aria-label="Review walkthrough">
        <div style={{...S.playCard,maxWidth:600}} className="play-card" role="region" aria-label={`Review question ${reviewIndex+1} of ${total}`}>
          {/* header */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
            <div style={{display:"flex",flexDirection:"column",gap:3}}>
              <span style={{fontSize:10,letterSpacing:"0.12em",color:T.muted}} aria-hidden="true">REVIEW {reviewIndex+1} / {total}</span>
              <span style={{fontSize:9,color:T.muted,opacity:.5,letterSpacing:"0.06em"}} aria-hidden="true">Showing original option order</span>
            </div>
            <button onClick={()=>setReviewIndex(null)} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,fontSize:10,padding:"3px 10px",borderRadius:3,cursor:"pointer",letterSpacing:"0.06em"}} aria-label="Back to results summary">← Back to Results</button>
          </div>
          {/* progress dots */}
          <div style={{display:"flex",gap:5,marginBottom:18,flexWrap:"wrap"}}>
            {orderedQs.map((_,i)=>{
              const a=answers.find(ans=>ans.questionId===orderedQs[i].id);
              const skipped=a&&a.chosen==null;
              const dotBg=i===reviewIndex?T.accent:examMode?T.border:a?.correct?T.ok:skipped?T.muted:T.bad;
              return <span key={i} onClick={()=>setReviewIndex(i)} style={{width:10,height:10,borderRadius:"50%",background:dotBg,display:"inline-block",cursor:"pointer",flexShrink:0,transition:"background .2s",border:i===reviewIndex?`2px solid ${T.accent}`:"none"}}/>;
            })}
          </div>
          {/* question */}
          <div style={{fontSize:18,color:T.text,fontFamily:"'Playfair Display',serif",lineHeight:1.55,marginBottom:22}}>{rq.body}</div>
          {/* options */}
          <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:18}} role="list" aria-label="Answer options">
            {rq.options.map((opt,i)=>{
              const isMultiQ=rq.type==="multi_select";
              const isCorrect=isMultiQ&&rq.correctIndices?rq.correctIndices.includes(i):(i===rq.correctIndex);
              const wasChosen=isMultiQ&&Array.isArray(ra?.chosen)?ra.chosen.includes(i):(ra?.chosen===i);
              let bg="transparent",bc=T.border,col=T.text;
              if(!examMode){
                if(isCorrect){bg=T.pOk;bc=T.ok;col=T.ok;}
                else if(wasChosen&&!isCorrect){bg=T.pBad;bc=T.bad;col=T.bad;}
              }
              return (
                <div key={i} role="listitem" aria-label={`${LETTERS[i]}: ${opt}${!examMode&&isCorrect?" — correct answer":""}${!examMode&&wasChosen&&!isCorrect?" — your answer":""}`} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 15px",borderRadius:5,border:`1px solid ${bc}`,background:bg,color:col,fontSize:14}}>
                  <span style={{fontSize:10,minWidth:18,color:!examMode&&isCorrect?T.ok:!examMode&&wasChosen?T.bad:T.muted}}>{LETTERS[i]}</span>
                  <span>{opt}</span>
                  {!examMode&&isCorrect&&<span style={{marginLeft:"auto",fontSize:11}}>✓ correct</span>}
                  {!examMode&&wasChosen&&!isCorrect&&<span style={{marginLeft:"auto",fontSize:11}}>✗ your answer</span>}
                </div>
              );
            })}
          </div>
          {/* explanation — suppressed for skipped (canonical skipped rule) */}
          {rq.explanation&&ra?.chosen!=null&&<div style={{padding:"11px 14px",background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,fontSize:13,color:T.muted,lineHeight:1.6,marginBottom:18}}>💡 {rq.explanation}</div>}
          {/* result badge */}
          {(()=>{
            const isMultiQ=rq.type==="multi_select";
            const skipped=ra?.chosen==null;
            const chosenStr=isMultiQ&&Array.isArray(ra?.chosen)?ra.chosen.map(ci=>rq.options[ci]).join(", "):(!skipped&&ra?.chosen!=null?rq.options[ra.chosen]:null);
            return (
              <div style={{marginBottom:22,padding:"8px 14px",borderRadius:4,background:examMode?T.hi:ra?.correct?T.pOk:skipped?T.hi:T.pBad,border:`1px solid ${examMode?T.border:ra?.correct?T.ok:skipped?T.muted:T.bad}`,display:"inline-flex",alignItems:"center",gap:8,fontSize:12,color:examMode?T.muted:ra?.correct?T.ok:skipped?T.muted:T.bad}}>
                {examMode?(skipped?"⏱ Skipped":"— answered"):(ra?.correct?"✓ Correct":skipped?"⏱ Time expired — skipped":"✗ Incorrect")}
                {!examMode&&!ra?.correct&&!skipped&&chosenStr&&<span style={{opacity:.7}}>— you picked: {chosenStr}</span>}
              </div>
            );
          })()}
          {/* nav */}
          <div style={{display:"flex",gap:10,justifyContent:"space-between"}}>
            <button style={{...S.playBtn,background:"transparent",border:`1px solid ${T.border}`,color:T.muted,opacity:reviewIndex===0?.3:1}} disabled={reviewIndex===0} onClick={()=>setReviewIndex(i=>i-1)} aria-label="Previous question">← Prev</button>
            {reviewIndex<total-1
              ?<button style={S.playBtn} onClick={()=>setReviewIndex(i=>i+1)} aria-label={`Next question (${reviewIndex+2} of ${total})`}>Next →</button>
              :<button style={{...S.playBtn,background:T.hi,border:`1px solid ${T.border}`,color:T.text}} onClick={()=>setReviewIndex(null)} aria-label="Finish review, return to results">Done ✓</button>
            }
          </div>
        </div>
      </div>
    );
  }

  if(!q)return null;
  const total=orderedQs.length;
  const progressDots=orderedQs.map((_,i)=>{
    const a=answers.find(ans=>ans.questionId===orderedQs[i].id);
    const skippedDot=a&&a.chosen==null&&!a.correct;
    const color=a?(examMode?T.border:a.correct?T.ok:skippedDot?T.muted:T.bad):i===playIndex?T.accent:T.border;
    return <span key={i} style={{width:8,height:8,borderRadius:"50%",background:color,display:"inline-block",flexShrink:0,transition:"background .3s"}}/>;
  });

  return (
    <div style={S.pWrap} className="mode-panel" role="main" aria-label={`Question ${playIndex+1} of ${orderedQs.length}`}>
      <div style={{...S.playCard,position:"relative"}} className="play-card">
        {/* pause overlay */}
        {paused&&(
          <div style={{position:"absolute",inset:0,background:"rgba(0,0,0,.75)",zIndex:10,borderRadius:8,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:14}}>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:30,color:T.accent,fontStyle:"italic"}}>Paused</div>
            <button style={{...S.playBtn,fontSize:14,padding:"12px 28px"}} onClick={onPause}>Resume →</button>
          </div>
        )}
        {/* progress bar */}
        <div style={{height:3,background:T.border,borderRadius:2,marginBottom:14,overflow:"hidden"}} role="progressbar" aria-valuenow={playIndex+1} aria-valuemin={1} aria-valuemax={total} aria-label={`Progress: question ${playIndex+1} of ${total}`}>
          <div style={{height:"100%",background:T.accent,transition:"width .4s ease",width:`${(playIndex/total)*100}%`}}/>
        </div>
        {/* timer bar */}
        {timeLimit>0&&!answered&&(
          <div style={{height:2,background:T.border,borderRadius:1,marginBottom:4,overflow:"hidden"}} role="timer" aria-label={`${timeLeft} seconds remaining`} aria-live="off">
            <div style={{height:"100%",width:`${(timeLeft/timeLimit)*100}%`,background:timeLeft<=5?T.bad:T.ok,borderRadius:1,transition:timeLeft===timeLimit?"none":"width 1s linear"}}/>
          </div>
        )}
        {/* progress dots */}
        <div style={{display:"flex",gap:5,marginBottom:18,flexWrap:"wrap",justifyContent:"center"}}>{progressDots}</div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <span style={{fontSize:11,color:T.muted,letterSpacing:"0.08em"}} aria-hidden="true">{playIndex+1} / {total}</span>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {streak>=2&&!examMode&&<span style={{fontSize:10,color:T.ok,border:`1px solid ${T.ok}`,borderRadius:10,padding:"2px 8px",letterSpacing:"0.06em"}} role="status" aria-label={`Streak: ${streak} correct in a row`}>🔥 ×{streak}</span>}
            {examMode&&<span style={{fontSize:9,color:T.dim,letterSpacing:"0.1em",border:`1px solid ${T.border}`,padding:"2px 8px",borderRadius:2}}>EXAM</span>}
            {timeLimit>0&&<span style={{fontSize:11,color:timeLeft<=5?T.bad:T.muted,fontFamily:"monospace",border:`1px solid ${timeLeft<=5?T.bad:T.border}`,borderRadius:3,padding:"2px 8px",minWidth:38,textAlign:"center"}} aria-live="polite" aria-label={`${timeLeft} seconds remaining`}>{timeLeft}s</span>}
            <button onClick={onPause} style={{background:"transparent",border:`1px solid ${T.border}`,color:T.muted,fontSize:10,padding:"2px 8px",borderRadius:3,cursor:"pointer"}} aria-label={paused?"Resume quiz":"Pause quiz (Space)"} aria-pressed={paused} title="Pause [Space]">{paused?"▶":"⏸"}</button>
            <span style={{fontSize:9,color:T.dim,letterSpacing:"0.1em",border:`1px solid ${T.border}`,padding:"2px 8px",borderRadius:2}} aria-label={q.type==="true_false"?"True or false question":isMulti?"Select multiple answers question":"Multiple choice question"} aria-hidden="true">{q.type==="true_false"?"TRUE / FALSE":isMulti?"MULTI-SELECT":"MULTIPLE CHOICE"}</span>
          </div>
        </div>
        <div style={{fontSize:19,lineHeight:1.55,color:T.text,fontFamily:"'Playfair Display',serif",marginBottom:isMulti?10:26}} role="heading" aria-level={2}>{q.body}</div>
        {playIndex===0&&!answered&&_quiz?.description&&(
          <div style={{fontSize:13,color:T.muted,fontStyle:"italic",padding:"8px 12px",marginBottom:16,background:T.hi,borderRadius:6,border:`1px solid ${T.dim}`,lineHeight:1.5}}>
            {_quiz.description}
          </div>
        )}
        {isMulti&&selectCount&&!answered&&(
          <div style={{fontSize:11,color:T.dim,marginBottom:16,padding:"5px 10px",border:`1px solid ${T.border}`,borderRadius:3,background:T.hi,display:"inline-block",letterSpacing:"0.06em"}}>
            ☑ Select {selectCount} answer{selectCount>1?"s":""}{Array.isArray(chosen)&&chosen.length>0?` — ${chosen.length} selected`:""}
          </div>
        )}
        <div style={{display:"flex",flexDirection:"column",gap:9}} role="group" aria-label={isMulti?`Answer options — select ${selectCount}`:"Answer options"}>
          {displayOptions.map((opt,i)=>{
            let extra={};
            if(answered){
              const isCorrectOpt=isMulti?correctDisplaySet?.has(i):(i===correctDisplayIdx);
              const wasChosen=isMulti?(ansChosenSet?.has(i)):(thisAns&&(optionMap&&optionMap[q.id]?optionMap[q.id][i]===thisAns.chosen:i===thisAns?.chosen));
              if(!examMode){
                if(isCorrectOpt)extra={borderColor:T.ok,background:T.pOk,color:T.ok};
                else if(wasChosen&&!isCorrectOpt)extra={borderColor:T.bad,background:T.pBad,color:T.bad};
              }
            }else if(isMulti){
              if(chosenSet?.has(i))extra={background:T.hi,outline:"2px solid "+T.accent,outlineOffset:"-1px"};
            }else{
              if(chosen===i)extra={background:T.hi,outline:"2px solid "+T.accent,outlineOffset:"-1px"};
            }
            const isCorrectOpt=answered&&(isMulti?correctDisplaySet?.has(i):(i===correctDisplayIdx));
            const wasChosen=answered&&(isMulti?(ansChosenSet?.has(i)):(thisAns&&(optionMap&&optionMap[q.id]?optionMap[q.id][i]===thisAns.chosen:i===thisAns?.chosen)));
            const isWrongChosen=wasChosen&&!isCorrectOpt;
            const isSelected=isMulti?(chosenSet?.has(i)):(chosen===i);
            const optLabel=`${LETTERS[i]}: ${opt}${!examMode&&isCorrectOpt?" — correct answer":""}${!examMode&&isWrongChosen?" — your incorrect answer":""}${!answered&&isSelected?" — selected":""}`;
            return (
              <button key={`${q.id}-${i}`}
                onClick={(e)=>{if(!answered){if(isMulti){toggleChosen(i);}else{setChosen(i);}e.currentTarget.blur();}}}
                disabled={answered}
                className={answered&&!examMode&&(isCorrectOpt||wasChosen)?"answer-revealed":""}
                aria-label={optLabel}
                aria-pressed={!answered?isSelected:undefined}
                aria-disabled={answered||undefined}
                style={{display:"flex",alignItems:"center",gap:13,padding:"12px 16px",background:"transparent",border:`1px solid ${T.border}`,borderRadius:5,color:T.text,fontSize:14,textAlign:"left",cursor:answered?"default":"pointer",transition:"none",outline:"none",...extra}}>
                {isMulti?(
                  <span style={{width:14,height:14,borderRadius:3,border:`2px solid ${answered?(examMode?T.border:isCorrectOpt?T.ok:wasChosen?T.bad:T.border):(isSelected?T.accent:T.border)}`,background:answered?(examMode?"transparent":isCorrectOpt?T.pOk:wasChosen?T.pBad:"transparent"):(isSelected?T.hi:"transparent"),flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9}} aria-hidden="true">
                    {(!examMode&&answered&&isCorrectOpt)?"✓":(!examMode&&answered&&wasChosen&&!isCorrectOpt)?"✗":(!answered&&isSelected)?"✓":""}
                  </span>
                ):(
                  <span style={{fontSize:10,color:T.muted,minWidth:18,flexShrink:0}} aria-hidden="true">{LETTERS[i]}</span>
                )}
                {opt}
                {!answered&&<span style={{marginLeft:"auto",fontSize:9,color:T.muted,opacity:.4}} aria-hidden="true">[{i+1}]</span>}
              </button>
            );
          })}
        </div>
        {answered&&q.explanation&&showExplanations&&!examMode&&(
          <div style={{marginTop:18,padding:"11px 15px",background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,fontSize:13,color:T.muted,lineHeight:1.6}} role="note" aria-label={`Explanation: ${q.explanation}`}>💡 {q.explanation}</div>
        )}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:26}}>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {!answered
              ?<button style={{...S.playBtn,opacity:canSubmit?1:.38}} disabled={!canSubmit} onClick={onSubmit} aria-label={canSubmit?"Submit answer (Enter)":isMulti?"Select at least one option to submit":"Select an option to submit or press Enter to highlight first"} aria-disabled={!canSubmit}>Submit <span style={{opacity:.4,fontSize:10}} aria-hidden="true">[Enter]</span></button>
              :<button style={S.playBtn} onClick={onNext} aria-label={lastAnswered?"See results":"Next question (Enter)"}>{lastAnswered?"See Results →":"Next →"} <span style={{opacity:.4,fontSize:10}} aria-hidden="true">[Enter]</span></button>
            }
            {playIndex>0&&onBack&&(
              <button style={{...S.iconBtn,fontSize:10,padding:"5px 10px"}} onClick={onBack} aria-label="Go back to previous question (←)">← Back <span style={{opacity:.4,fontSize:9}} aria-hidden="true">[←]</span></button>
            )}
            {!answered&&onSkip&&(
              <button style={{...S.iconBtn,fontSize:10,padding:"5px 10px",color:T.muted,opacity:.7}} onClick={onSkip} aria-label="Skip this question (S)">Skip <span style={{opacity:.4,fontSize:9}} aria-hidden="true">[S]</span></button>
            )}
          </div>
          <div style={{display:"flex",gap:10,alignItems:"center"}}>
            {!examMode&&<div style={{fontSize:11,color:T.muted}} aria-live="polite" aria-label={`Score: ${score} out of ${orderedQs.length}`}>Score: {score}/{orderedQs.length}</div>}
            <button style={{...S.iconBtn,fontSize:9,padding:"3px 8px",color:T.bad,borderColor:T.bad+"66"}} onClick={onEdit} aria-label="Exit quiz">✕ Exit</button>
          </div>
        </div>
        <div aria-live="assertive" style={{position:"absolute",left:-9999,width:1,height:1,overflow:"hidden"}}>
          {answered&&!examMode?(thisAns?.correct?"Correct!":`Incorrect. Correct answer: ${isMulti&&q.correctIndices?q.correctIndices.map(ci=>q.options[ci]).join(", "):q.options[q.correctIndex]}`):""}
        </div>
      </div>
    </div>
  );
}

// ─── RESULT EXPORT MINI MENU ──────────────────────────────────────────────────
function ResultExportMenu({T,S,label,onMD,onTXT,onJSON}) {
  const [open,setOpen]=useState(false);
  const ref=useRef(null);
  useEffect(()=>{const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);};document.addEventListener("mousedown",h);return()=>document.removeEventListener("mousedown",h);},[]);
  return (
    <div ref={ref} style={{position:"relative"}}>
      <button style={{...S.iconBtn,fontSize:9,padding:"3px 8px"}} onClick={()=>setOpen(v=>!v)}>↓ {label} ▾</button>
      {open&&(
        <div style={{position:"absolute",right:0,top:"calc(100% + 3px)",background:T.surface,border:`1px solid ${T.border}`,borderRadius:4,zIndex:300,minWidth:100,overflow:"hidden"}}>
          {[["JSON",onJSON],["Markdown",onMD],["TXT",onTXT]].map(([l,fn])=>(
            <button key={l} style={{display:"block",width:"100%",padding:"8px 14px",background:"transparent",border:"none",borderBottom:`1px solid ${T.border}`,color:T.text,fontSize:11,textAlign:"left",cursor:"pointer"}}
              onClick={()=>{fn();setOpen(false);}}>{l}</button>
          ))}
        </div>
      )}
    </div>
  );
}

