// ============================================================
// quizmaker-data.js
// Constants, persistence, parsers, serializers, style utils
// ============================================================

// ─── SCHEMA CONTRACT ────────────────────────────────────────────────────────
// Question schema fields — ALL 10 must be present in ALL parsers explicitly
// (use null/[] as defaults, NEVER undefined — JSON.stringify silently drops undefined):
//
//   id · type · body · options · correctIndex · correctIndices
//   explanation · _savedOptions · tags · difficulty
//
// PARSER COMPLETENESS (✅ = produces null/[] not undefined):
//   mdToQuiz          ✅  correctIndices:null|[], difficulty:null, tags:[]
//   txtToQuiz         ✅  correctIndices:null|[], difficulty:null, tags:[]
//   csvToQuiz         ✅  correctIndices:null|[], difficulty:null, tags:[]
//   quizletToQuiz     ✅  correctIndices:null, difficulty:null  (fixed S10)
//   googleFormsToQuiz ✅  correctIndices:null, difficulty:null  (fixed S10)
//
// MULTI-SELECT INVARIANT (✅ = enforced in mdToQuiz, txtToQuiz, csvToQuiz):
//   multi_select questions MUST have correctIndex:null (Bugs 26/27 fixed S16)
//   correctIndex is used ONLY for multiple_choice and true_false
//   correctIndices is used ONLY for multi_select
//
// FORMAT ROUND-TRIP MATRIX (tags + difficulty survive all 4 human-editable formats):
//   JSON ✅ (raw stringify)
//   CSV  ✅ (col 11: tags pipe-sep  ·  col 12: difficulty validated)
//   MD   ✅ (<!-- tags: x|y -->  ·  <!-- difficulty: hard -->)
//   TXT  ✅ ([tags: x|y]  ·  [difficulty: hard])
//
// ⚠️  When adding a NEW schema field:
//   1. Add to all 5 parsers above (null/[] default — never undefined)
//   2. Add to quizToMD, quizToTXT, quizToCSV, quizToHTML serializers
//   3. Add to inline test copies in quizmaker.test.js
//   4. Add a drift guard test
//   5. Update this comment
// ────────────────────────────────────────────────────────────────────────────

// ─── THEMES ───────────────────────────────────────────────────────────────────
export const THEMES = {
  obsidian:   { name:"Obsidian",      bg:"#0a0a0c", surface:"#141418", hi:"#1e1e28", border:"#3a3a50", accent:"#f0d060", dim:"#c0a030", text:"#f2f2f8", muted:"#8888aa", ok:"#50e8a0", bad:"#ff5f5f", sel:"#b07fff", pOk:"#0a1f14", pBad:"#200808", pSel:"#1a1230", matrix:false },
  glacier:    { name:"Glacier",       bg:"#edf2f8", surface:"#ffffff", hi:"#dde8f5", border:"#b0c8e0", accent:"#1a58d0", dim:"#1a40a0", text:"#18202e", muted:"#5a6880", ok:"#157a44", bad:"#c02828", sel:"#5030c0", pOk:"#d5f0e4", pBad:"#fce0e0", pSel:"#e5e0ff", matrix:false },
  crimson:    { name:"Crimson",       bg:"#0b0507", surface:"#140910", hi:"#1c0e15", border:"#3c1828", accent:"#ff607a", dim:"#cc3855", text:"#f5e8ec", muted:"#886070", ok:"#60d898", bad:"#ffaa44", sel:"#cc80ff", pOk:"#081810", pBad:"#1e0e06", pSel:"#180e28", matrix:false },
  tokyonight: { name:"Tokyo Night",   bg:"#1a1b2e", surface:"#1f2235", hi:"#252840", border:"#2a2d4a", accent:"#7aa2f7", dim:"#5080d0", text:"#c0caf5", muted:"#565f89", ok:"#9ece6a", bad:"#f7768e", sel:"#bb9af7", pOk:"#0e1e10", pBad:"#1e1018", pSel:"#1a1030", matrix:false },
  nord:       { name:"Nord",          bg:"#2e3440", surface:"#3b4252", hi:"#434c5e", border:"#4c566a", accent:"#88c0d0", dim:"#5e9faf", text:"#eceff4", muted:"#9aa5b4", ok:"#a3be8c", bad:"#bf616a", sel:"#b48ead", pOk:"#1a2518", pBad:"#261520", pSel:"#221828", matrix:false },
  dracula:    { name:"Dracula",       bg:"#1e1f29", surface:"#282a36", hi:"#313444", border:"#44475a", accent:"#ff79c6", dim:"#dd55a0", text:"#f8f8f2", muted:"#8892a4", ok:"#50fa7b", bad:"#ff5555", sel:"#bd93f9", pOk:"#0a1e10", pBad:"#200a0a", pSel:"#1c1030", matrix:false },
  monokai:    { name:"Monokai",       bg:"#1e1f1c", surface:"#272822", hi:"#2f3027", border:"#3d3e36", accent:"#e6db74", dim:"#b8a840", text:"#f8f8f2", muted:"#888070", ok:"#a6e22e", bad:"#f92672", sel:"#ae81ff", pOk:"#0e1a06", pBad:"#200610", pSel:"#14102a", matrix:false },
  catppuccin: { name:"Catppuccin",    bg:"#1e1e2e", surface:"#24243e", hi:"#2a2a45", border:"#363655", accent:"#cba6f7", dim:"#9070d0", text:"#cdd6f4", muted:"#7480a8", ok:"#a6e3a1", bad:"#f38ba8", sel:"#89dceb", pOk:"#0a1e10", pBad:"#1e0e14", pSel:"#0a1820", matrix:false },
  rosepine:   { name:"Rosé Pine",     bg:"#191724", surface:"#1f1d2e", hi:"#26233a", border:"#393552", accent:"#ebbcba", dim:"#b8807e", text:"#e0def4", muted:"#6e6a86", ok:"#9ccfd8", bad:"#eb6f92", sel:"#c4a7e7", pOk:"#0a1c1e", pBad:"#200e14", pSel:"#1c1228", matrix:false },
  solarized:  { name:"Solarized",     bg:"#fdf6e3", surface:"#eee8d5", hi:"#e0d8c0", border:"#ccc4a8", accent:"#268bd2", dim:"#1a6aaa", text:"#073642", muted:"#657b83", ok:"#859900", bad:"#dc322f", sel:"#6c71c4", pOk:"#d5e8c8", pBad:"#f5d8d5", pSel:"#d8d8f0", matrix:false },
  hcb:        { name:"High Contrast", bg:"#000000", surface:"#0a0a0a", hi:"#141414", border:"#ffffff", accent:"#ffffff", dim:"#cccccc", text:"#ffffff", muted:"#aaaaaa", ok:"#00ff88", bad:"#ff3333", sel:"#ffff00", pOk:"#002218", pBad:"#220000", pSel:"#222200", matrix:false },
  matrix:     { name:"Matrix",        bg:"#000000", surface:"#001400", hi:"#002000", border:"#00ff41", accent:"#00ff41", dim:"#00aa28", text:"#00ff41", muted:"#007a1e", ok:"#00ff41", bad:"#ff3333", sel:"#88ff88", pOk:"#001800", pBad:"#200000", pSel:"#003000", matrix:true  },
  forest:     { name:"Forest",        bg:"#060d07", surface:"#0c1610", hi:"#131f16", border:"#1e3826", accent:"#78d878", dim:"#50a050", text:"#dff0e2", muted:"#587060", ok:"#98e8b0", bad:"#ff7060", sel:"#88bbff", pOk:"#0a1a0c", pBad:"#1a0e08", pSel:"#0e1620", matrix:false },
};
export const THEME_GROUPS = [
  { label:"Dark",    keys:["obsidian","tokyonight","nord","dracula","monokai","catppuccin","rosepine","crimson","forest"] },
  { label:"Light",   keys:["glacier","solarized"] },
  { label:"Special", keys:["matrix","hcb"] },
];

// ─── KEYBINDS ─────────────────────────────────────────────────────────────────
export const DEFAULT_BINDS = {
  help:    { key:"f1",           label:"Open Help",         ctx:"global" },
  theme:   { key:"t",            label:"Open Theme Menu",   ctx:"global" },
  editor:  { key:"e",            label:"Go to Editor",      ctx:"global" },
  play:    { key:"p",            label:"Start Play",        ctx:"global" },
  saveJSON:{ key:"ctrl+s",       label:"Export JSON",       ctx:"global" },
  saveMD:  { key:"ctrl+m",       label:"Export Markdown",   ctx:"global" },
  newMC:   { key:"ctrl+n",       label:"New MC Question",   ctx:"editor" },
  newTF:   { key:"ctrl+shift+n", label:"New T/F Question",  ctx:"editor" },
  dupQ:    { key:"ctrl+d",       label:"Duplicate Question",ctx:"editor" },
  answer1: { key:"1",            label:"Select Option 1",   ctx:"play"   },
  answer2: { key:"2",            label:"Select Option 2",   ctx:"play"   },
  answer3: { key:"3",            label:"Select Option 3",   ctx:"play"   },
  answer4: { key:"4",            label:"Select Option 4",   ctx:"play"   },
  answer5: { key:"5",            label:"Select Option 5",   ctx:"play"   },
  answer6: { key:"6",            label:"Select Option 6",   ctx:"play"   },
  answer7: { key:"7",            label:"Select Option 7",   ctx:"play"   },
  submit:  { key:"enter",        label:"Submit / Advance",  ctx:"play"   },
  skipQ:   { key:"s",            label:"Skip Question",     ctx:"play"   },
  moveQUp: { key:"ctrl+arrowup",   label:"Move Question Up",  ctx:"editor" },
  moveQDn: { key:"ctrl+arrowdown", label:"Move Question Down",ctx:"editor" },
  delQ:    { key:"delete",         label:"Delete Question",   ctx:"editor" },
  undoQ:   { key:"ctrl+z",       label:"Undo",              ctx:"editor" },
  redoQ:   { key:"ctrl+shift+z", label:"Redo",              ctx:"editor" },
  pause:   { key:" ",            label:"Pause / Resume",    ctx:"play"   },
  restart: { key:"r",            label:"Restart Quiz",      ctx:"play"   },
  keybinds:{ key:"k",            label:"Open Keybinds",     ctx:"global" },
  library: { key:"l",            label:"Go to Library",     ctx:"global" },
};

// ─── INITIAL DATA ─────────────────────────────────────────────────────────────
const initialQuiz = {
  title:"Sample Quiz", description:"Test your knowledge!",
  stats:{ timesPlayed:0, bestScore:null, lastPlayed:null, bestStreak:0 },
  questions:[
    { id:"q1", type:"multiple_choice", body:"What is the capital of France?", options:["Berlin","Paris","Madrid","Rome"], correctIndex:1, correctIndices:null, explanation:"Paris has been the capital of France since 987 AD.", _savedOptions:["Berlin","Paris","Madrid","Rome"], tags:["geography"], difficulty:null },
    { id:"q2", type:"true_false",      body:"The Great Wall of China is visible from space with the naked eye.", options:["True","False"], correctIndex:1, correctIndices:null, explanation:"This is a common myth — it's too narrow to see from orbit.", _savedOptions:null, tags:["history","myth"], difficulty:null },
    { id:"q3", type:"multiple_choice", body:"Which planet is known as the Red Planet?", options:["Venus","Jupiter","Mars","Saturn"], correctIndex:2, correctIndices:null, explanation:"Mars appears red due to iron oxide on its surface.", _savedOptions:["Venus","Jupiter","Mars","Saturn"], tags:["science"], difficulty:null },
  ],
};
export const uid   = () => "q_"   + Math.random().toString(36).slice(2,8);
export const dbid  = () => "db_"  + Math.random().toString(36).slice(2,8);
export const tryId = () => "try_" + Date.now() + "_" + Math.random().toString(36).slice(2,6);
export const initialDB = {
  activeId: "db_default",
  quizzes: [{ ...initialQuiz, id: "db_default" }],
};
export const MX_PALETTES = {
  green: ["#ccffcc","#00ff41","#008820"],
  cyan:  ["#ccffff","#00e5ff","#007a99"],
  white: ["#ffffff","#cccccc","#888888"],
  gold:  ["#fffacc","#ffd700","#996600"],
  red:   ["#ffcccc","#ff3333","#880000"],
  purple:["#f0ccff","#cc44ff","#660088"],
};
export const LETTERS = ["A","B","C","D","E","F","G"];

// ─── PERSISTENCE ──────────────────────────────────────────────────────────────
export const LS_DB    = "quizmaker_db_v2";
// ─── MIGRATION: v1 → v2 ───────────────────────────────────────────────────────
// If user has data in the old v1 key and nothing in v2, copy it over automatically.
(() => { try { const OLD="quizmaker_db_v1"; const old=localStorage.getItem(OLD); if(old&&!localStorage.getItem(LS_DB)){ localStorage.setItem(LS_DB,old); } } catch{ /* migration failed, continue */ } })();
export const LS_THEME = "quizmaker_theme";
export const LS_UI    = "quizmaker_ui";
export const LS_LOG   = "quizmaker_log_v1";
export const LS_BINDS = "quizmaker_binds_v1";
export const LS_PLAY  = "quizmaker_play_v1"; // persisted play settings (passThreshold, examMode, randomizeQ/A, showExplanations, timeLimit)
export const lsGet = (k) => { try{ const s=localStorage.getItem(k); return s?JSON.parse(s):null; }catch{ return null; } };
export const lsSet = (k,v) => { try{ localStorage.setItem(k,JSON.stringify(v)); }catch{ /* storage unavailable */ } };

// ─── KEYBIND HELPERS ──────────────────────────────────────────────────────────
export const LONE_MODIFIERS = new Set(["control","shift","alt","meta","os","fn"]);
export const keyStr = e => { let k=""; if(e.ctrlKey||e.metaKey)k+="ctrl+"; if(e.shiftKey)k+="shift+"; if(e.altKey)k+="alt+"; k+=e.key.toLowerCase(); return k; };
export const matchBind = (binds,action,e) => keyStr(e)===binds[action]?.key;
export const formatKey = (raw) => {
  if(!raw) return "—";
  return raw.split("+").map(part => {
    if(part===" "||part==="space") return "Space";
    if(part==="enter")      return "Enter";
    if(part==="escape")     return "Esc";
    if(part==="arrowup")    return "↑";
    if(part==="arrowdown")  return "↓";
    if(part==="arrowleft")  return "←";
    if(part==="arrowright") return "→";
    if(part==="backspace")  return "⌫";
    if(part==="tab")        return "Tab";
    if(part==="ctrl")       return "Ctrl";
    if(part==="shift")      return "Shift";
    if(part==="alt")        return "Alt";
    if(/^f\d+$/.test(part)) return part.toUpperCase();
    return part.length===1 ? part.toUpperCase() : part[0].toUpperCase()+part.slice(1);
  }).join("+");
};

// ─── TRY/SESSION LOG ──────────────────────────────────────────────────────────
/**
 * Build a try-log entry from a completed quiz session.
 * @param {Object} quiz - The quiz object (id, title, questions)
 * @param {Array}  answers - [{questionId, chosen, correct}]
 * @param {Array}  orderedQs - Questions in play order (may differ from quiz.questions if randomised)
 * @param {number} pct - Score percentage 0–100
 * @param {boolean} [temporary=false] - If true, entry is in-memory only; never persisted
 * @param {number}  [elapsedMs=0] - Wall-clock time taken in milliseconds
 * @returns {Object} TryLog entry ready for saveTryEntry()
 */
export function buildTryEntry(quiz, answers, orderedQs, pct, temporary=false, elapsedMs=0) {
  return {
    id: tryId(),
    quizId: quiz.id,
    quizTitle: quiz.title,
    date: new Date().toISOString(),
    pct,
    score: answers.filter(a=>a.correct).length,
    total: orderedQs.length,
    temporary,
    elapsedMs: elapsedMs||0,
    answers: orderedQs.map(q => {
      const a = answers.find(x=>x.questionId===q.id);
      return {
        questionId: q.id,
        questionBody: q.body,
        chosen: a?.chosen ?? null,
        chosenText: (a?.chosen != null) ? (Array.isArray(a.chosen) ? a.chosen.map(ci=>q.options[ci]).join(", ") : q.options[a.chosen]) : null,
        correct: a?.correct ?? false,
        correctIndex: q.correctIndex,
        correctText: q.type==="multi_select"&&q.correctIndices ? q.correctIndices.map(ci=>q.options[ci]).join(", ") : q.options[q.correctIndex],
        explanation: q.explanation || "",
        questionElapsedMs: a?.questionElapsedMs ?? 0,
      };
    }),
  };
}
/**
 * Aggregate per-question statistics across multiple try-log entries.
 * @param {Array} entries - TryLog entries (subset filtered by quiz/mode)
 * @returns {Array} Per-question stats sorted by correct rate ascending (worst first)
 *   Each item: { questionId, body, correct, skipped, total, correctText, rate }
 */
export function analyzeQuizLog(entries) {
  const map = {};
  entries.forEach(e => {
    e.answers.forEach(a => {
      if (!map[a.questionId]) map[a.questionId] = { body: a.questionBody, correct: 0, skipped: 0, total: 0, correctText: a.correctText };
      map[a.questionId].total++;
      if (a.correct) map[a.questionId].correct++;
      else if (a.chosenText == null) map[a.questionId].skipped++;
    });
  });
  return Object.entries(map).map(([id, v]) => ({
    questionId: id, body: v.body, correct: v.correct, skipped: v.skipped, total: v.total,
    correctText: v.correctText,
    rate: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
  })).sort((a, b) => a.rate - b.rate);
}
/** Serialize try-log entries to a JSON string for download/backup. @param {Array} entries @returns {string} */
export function tryLogToJSON(entries) { return JSON.stringify({ entries, exportedAt: new Date().toISOString() }, null, 2); }
/** Serialize try-log entries to CSV string (one row per question-answer pair). @param {Array} entries @returns {string} */
export function tryLogToCSV(entries) {
  const rows = [["try_id","quizTitle","date","score","total","pct","temporary","question","your_answer","correct","correct_answer"]];
  entries.forEach(e => e.answers.forEach(a => {
    const skipped = a.chosenText==null && !a.correct;
    rows.push([e.id, e.quizTitle, e.date, e.score, e.total, e.pct, e.temporary?"yes":"no",
      a.questionBody, skipped?"⏱ skipped":a.chosenText||"—", skipped?"⏱":a.correct?"✓":"✗", a.correctText]);
  }));
  return rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
}

// ─── FORMAT HELPERS ───────────────────────────────────────────────────────────
/** Serialize a quiz to Markdown format (importable via mdToQuiz). @param {Object} quiz @returns {string} */
export function quizToMD(quiz) {
  let md = `# ${quiz.title}\n`;
  if (quiz.description) md += `\n> ${quiz.description}\n`;
  quiz.questions.forEach((q,i) => {
    md += `\n## Q${i+1}: ${q.body}\n\n`;
    const correctSet = q.type==="multi_select"&&q.correctIndices ? new Set(q.correctIndices) : new Set([q.correctIndex]);
    q.options.forEach((o,j) => { md += `- [${correctSet.has(j)?"x":" "}] ${o}\n`; });
    if (q.explanation) md += `\n> ${q.explanation}\n`;
    if (q.tags&&q.tags.length) md += `<!-- tags: ${q.tags.join("|")} -->\n`;
    if (q.difficulty) md += `<!-- difficulty: ${q.difficulty} -->\n`;
  });
  return md;
}
/** Parse a QuizMaker Markdown string into a quiz object. @param {string} md @returns {{title,description,questions}} */
export function mdToQuiz(md) {
  const lines = md.split("\n");
  const title = (lines.find(l=>/^# /.test(l))||"# Untitled").replace(/^# /,"").trim();
  const descLine = lines.find((l,i)=>l.startsWith("> ")&&i<6);
  const description = descLine?descLine.replace(/^> /,"").trim():"";
  const questions=[]; let cur=null;
  for (const line of lines) {
    if (/^## Q\d+:/.test(line)) { if(cur)questions.push(cur); cur={id:uid(),body:line.replace(/^## Q\d+:\s*/,"").trim(),options:[],correctIndex:0,correctIndices:null,explanation:"",type:"multiple_choice",_savedOptions:null,tags:[],difficulty:null}; }
    else if (cur&&/^- \[.\]/.test(line)) { if(line.startsWith("- [x]")){if(!cur.correctIndices)cur.correctIndices=[];cur.correctIndices.push(cur.options.length);} cur.options.push(line.replace(/^- \[.\] /,"").trim()); }
    else if (cur&&line.startsWith("> ")) cur.explanation=line.replace(/^> /,"").trim();
    else if (cur&&line.startsWith("<!-- tags:")) { const m=line.match(/<!-- tags:\s*(.+?)\s*-->/); if(m) cur.tags=m[1].split("|").map(t=>t.trim()).filter(Boolean); }
    else if (cur&&line.startsWith("<!-- difficulty:")) { const m=line.match(/<!-- difficulty:\s*(.+?)\s*-->/); if(m&&["easy","medium","hard"].includes(m[1])) cur.difficulty=m[1]; }
  }
  if(cur)questions.push(cur);
  questions.forEach(q=>{
    if(q.correctIndices&&q.correctIndices.length===1){q.correctIndex=q.correctIndices[0];q.correctIndices=null;}
    if(q.options.length===2&&q.options[0].toLowerCase()==="true"){q.type="true_false";q.correctIndices=null;}
    else if(q.correctIndices&&q.correctIndices.length>1){q.type="multi_select";q.correctIndex=null;}
    else{q.correctIndices=null;q._savedOptions=[...q.options];}
  });
  return {title,description,questions};
}
/** Serialize a quiz to plain-text format. @param {Object} quiz @returns {string} */
export function quizToTXT(quiz) {
  let t=`${quiz.title}\n${"=".repeat(quiz.title.length)}\n`;
  if(quiz.description)t+=`${quiz.description}\n`;
  t+="\n";
  quiz.questions.forEach((q,i)=>{
    t+=`Q${i+1}: ${q.body}\n`;
    const correctSet = q.type==="multi_select"&&q.correctIndices ? new Set(q.correctIndices) : new Set([q.correctIndex]);
    q.options.forEach((o,j)=>{ t+=`  ${LETTERS[j]}) ${o}${correctSet.has(j)?" ✓":""}\n`; });
    if(q.explanation)t+=`  → ${q.explanation}\n`;
    if(q.tags&&q.tags.length)t+=`  [tags: ${q.tags.join("|")}]\n`;
    if(q.difficulty)t+=`  [difficulty: ${q.difficulty}]\n`;
    t+="\n";
  });
  return t;
}
/** Parse a QuizMaker plain-text string into a quiz object. @param {string} txt @returns {{title,description,questions}} */
export function txtToQuiz(txt) {
  const lines=txt.split("\n"); let title="Untitled",description="",questions=[],cur=null,titleSet=false,descSet=false;
  for(const raw of lines){
    const line=raw.trim(); if(!line)continue;
    if(/^[=-]{3,}$/.test(line))continue;
    if(!titleSet&&!/^Q\d+:/.test(line)){title=line;titleSet=true;continue;}
    if(titleSet&&!descSet&&!cur&&!/^Q\d+:/.test(line)&&!/^[A-F]\)/i.test(line)&&!line.startsWith("→")){description=line;descSet=true;continue;}
    const qm=line.match(/^Q(\d+):\s*(.+)/); if(qm){if(cur)questions.push(cur);cur={id:uid(),body:qm[2],options:[],correctIndex:0,correctIndices:null,explanation:"",type:"multiple_choice",_savedOptions:null,tags:[],difficulty:null};continue;}
    if(cur){
      const om=line.match(/^[A-G]\)\s*(.+)/i);if(om){const c=om[1].endsWith(" ✓")||om[1].endsWith("✓");if(c){if(!cur.correctIndices)cur.correctIndices=[];cur.correctIndices.push(cur.options.length);}cur.options.push(om[1].replace(/\s*✓\s*$/,"").trim());continue;}
      const em=line.match(/^→\s*(.+)/);if(em){cur.explanation=em[1];continue;}
      const tm=line.match(/^\[tags:\s*(.+?)\s*\]/);if(tm){cur.tags=tm[1].split("|").map(t=>t.trim()).filter(Boolean);continue;}
      const dm=line.match(/^\[difficulty:\s*(.+?)\s*\]/);if(dm&&["easy","medium","hard"].includes(dm[1])){cur.difficulty=dm[1];continue;}
    }
  }
  if(cur)questions.push(cur);
  questions.forEach(q=>{
    if(q.correctIndices&&q.correctIndices.length===1){q.correctIndex=q.correctIndices[0];q.correctIndices=null;}
    if(q.options.length===2&&q.options[0].toLowerCase()==="true"){q.type="true_false";q.correctIndices=null;}
    else if(q.correctIndices&&q.correctIndices.length>1){q.type="multi_select";q.correctIndex=null;}
    else{q.correctIndices=null;q._savedOptions=[...q.options];}
  });
  return {title,description,questions};
}
/** Extract quiz JSON embedded in a QuizMaker-exported HTML file. @param {string} html @returns {{title,description,questions}} */
export function htmlToQuiz(html) { const m=html.match(/var quiz=(\{[\s\S]+?\});/); if(!m)throw new Error("No quiz data in HTML"); return JSON.parse(m[1]); }
/** Parse a Markdown snippet containing questions (no title required — used by BulkPanel). @param {string} md @returns {Array} questions */
export function parseBulkMD(md) { return mdToQuiz("# Bulk\n\n"+md).questions; }

// ─── IMPR-P: Quizlet tab-separated export parser ──────────────────────────────
/**
 * Parse a Quizlet export (tab-separated term/definition pairs, one per line).
 * Each pair becomes a multiple-choice question: "What is the definition of [term]?"
 * with the correct definition as one option and up to 3 other definitions as
 * distractors drawn from the rest of the batch. Falls back to 2-option T/F style
 * when the batch is too small (<4 pairs) to provide meaningful distractors.
 * @param {string} txt — raw text pasted or exported from Quizlet
 * @param {string} [title] — optional quiz title; defaults to "Quizlet Import"
 * @returns {{title:string, description:string, questions:Array}}
 */
export function quizletToQuiz(txt, title="Quizlet Import") {
  const pairs=[];
  const lines=txt.split("\n");
  for(const raw of lines){
    const line=raw.trim(); if(!line)continue;
    // Quizlet uses tab as separator; also support " - " as fallback
    const sep=line.includes("\t")?"\t":(line.includes(" - ")?" - ":null);
    if(!sep)continue;
    const idx=line.indexOf(sep);
    const term=line.slice(0,idx).trim();
    const def=line.slice(idx+sep.length).trim();
    if(!term||!def)continue;
    pairs.push({term,def});
  }
  const questions=pairs.map((pair,i)=>{
    const allDefs=pairs.map(p=>p.def);
    // Gather up to 3 distractors from other definitions, picking ones distant from current index
    let distractors=[];
    if(pairs.length>=4){
      // Shuffle all other defs and pick 3
      const others=allDefs.filter((_,j)=>j!==i);
      // Deterministic shuffle using index as seed so tests are stable
      const shuffled=[...others].sort((a,b)=>{
        const ha=a.split("").reduce((s,c)=>s+c.charCodeAt(0),i*31)%997;
        const hb=b.split("").reduce((s,c)=>s+c.charCodeAt(0),i*31)%997;
        return ha-hb;
      });
      distractors=shuffled.slice(0,3);
    }
    const options=distractors.length>=3
      ? (() => {
          // Insert correct answer at position (i % 4) for variety
          const pos=i%4;
          const opts=[...distractors];
          opts.splice(pos,0,pair.def);
          return {options:opts.slice(0,4), correctIndex:pos};
        })()
      : {options:[pair.def,"(Different definition)"], correctIndex:0};
    return {
      id:uid(),
      body:`What is the definition of "${pair.term}"?`,
      options:options.options,
      correctIndex:options.correctIndex,
      explanation:`"${pair.term}" means: ${pair.def}`,
      type:options.options.length===2?"true_false":"multiple_choice",
      _savedOptions:options.options.length===2?null:[...options.options],
      tags:["quizlet"],
      correctIndices:null,
      difficulty:null
    };
  });
  return {title, description:"Imported from Quizlet export", questions};
}

/**
 * Detect whether a string looks like a Quizlet tab-separated export.
 * Returns true if at least 2 lines contain a tab character.
 * @param {string} txt
 * @returns {boolean}
 */
export function isQuizletFormat(txt) {
  return txt.split("\n").filter(l=>l.includes("\t")&&l.trim().length>2).length>=2;
}

// ─── IMPR-P: Google Forms results CSV parser ──────────────────────────────────
/**
 * Parse a Google Forms results CSV export into a quiz.
 * Google Forms exports have headers like: Timestamp, Question1, Question2, ...
 * This parser reads the header row to extract question names, then counts all
 * responses per answer option to determine the most-common (plurality) answer,
 * treating it as "correct" for review purposes.
 * Each question becomes a multiple-choice question with up to 6 distinct answer
 * options seen in the data, correct = plurality response.
 * @param {string} csv — raw CSV string from Google Forms results download
 * @returns {{title:string, description:string, questions:Array}}
 */
export function googleFormsToQuiz(csv) {
  const rows=[];
  // Minimal RFC-4180 CSV parser
  let field="",row=[],inQ=false;
  for(let i=0;i<csv.length;i++){
    const c=csv[i];
    if(c==='"'){if(inQ&&csv[i+1]==='"'){field+='"';i++;}else inQ=!inQ;}
    else if(c===","&&!inQ){row.push(field.trim());field="";}
    else if((c==="\n"||c==="\r")&&!inQ){if(field||row.length){row.push(field.trim());rows.push(row);}field="";row=[];if(c==="\r"&&csv[i+1]==="\n")i++;}
    else field+=c;
  }
  if(field||row.length){row.push(field.trim());rows.push(row);}

  if(rows.length<2)return{title:"Google Forms Import",description:"",questions:[]};
  const headers=rows[0];
  // Skip first column (Timestamp) if it looks like one
  const startCol=headers[0].toLowerCase().includes("timestamp")?1:0;
  const questions=[];
  for(let col=startCol;col<headers.length;col++){
    const qBody=headers[col];if(!qBody)continue;
    // Collect all non-empty answers for this column
    const tally={};
    for(let r=1;r<rows.length;r++){
      const ans=(rows[r][col]||"").trim();if(!ans)continue;
      tally[ans]=(tally[ans]||0)+1;
    }
    const opts=Object.entries(tally).sort((a,b)=>b[1]-a[1]).slice(0,6);
    if(opts.length<2)continue;
    const options=opts.map(o=>o[0]);
    questions.push({id:uid(),body:qBody,options,correctIndex:0,explanation:`Most common response: "${options[0]}"`,type:"multiple_choice",_savedOptions:[...options],tags:["google-forms"],correctIndices:null,difficulty:null});
  }
  return{title:"Google Forms Import",description:`${rows.length-1} response(s) imported`,questions};
}

/**
 * Detect whether a string looks like a Google Forms results CSV.
 * Returns true if the first row contains "Timestamp" as first column.
 * @param {string} txt
 * @returns {boolean}
 */
export function isGoogleFormsCSV(txt) {
  const firstLine=txt.split("\n")[0]||"";
  return firstLine.toLowerCase().includes("timestamp");
}

// ─── EXAM REPORT ─────────────────────────────────────────────────────────────
/**
 * Detect if text is an exam platform report with "( Your answer)" markers.
 * @param {string} text
 * @returns {boolean}
 */
export function isExamReportFormat(text) {
  // Normalise NBSP before testing — some platforms export with non-breaking spaces
  const t = text.replace(/\u00a0/g, " ");
  return (
    /\(\s*Your answer\s*\)/i.test(t) &&
    /^-\s{2,}/m.test(t) &&
    (/^Q\d+:/m.test(t) || /^[^\n\-#|]{10,}\?/m.test(t))
  );
}

/**
 * Parse an exam platform result report into a quiz object.
 * Supports two sub-formats:
 *   1. "Q{N}: question body" prefix (plain text export)
 *   2. Plain paragraph questions with NBSP prefix (Markdown platform export)
 * Treats every option tagged "( Your answer)" as a correct answer.
 * NBSP (\u00a0) normalised to regular space before parsing.
 * @param {string} text
 * @returns {{title:string, description:string, questions:Array}}
 */
export function examReportToQuiz(text) {
  // Step 0: normalise NBSP → regular space
  const normalized = text.replace(/\u00a0/g, " ");

  // Step 1: strip Final Report section from first ===== onward
  const delimIdx = normalized.search(/^={3,}\s*$/m);
  const clean = delimIdx !== -1 ? normalized.slice(0, delimIdx) : normalized;

  // Step 2: filter noise lines
  const IGNORE = [
    /You correctly answered this question/i,
    /You incorrectly answered this question/i,
    /^={3,}\s*$/,
    /^\s*\|/,
    /^#{1,6}\s/,
  ];
  const lines = clean.split(/\r?\n/).filter(l => !IGNORE.some(rx => rx.test(l)));

  // Step 3: detect sub-format
  const hasQPrefix = /^Q\d+:\s/m.test(clean);
  const Q_RX   = /^Q\d+:\s*(.+)/;
  const OPT_RX = /^-\s{2,}(.+)/;
  const ANS_RX = /\(\s*Your answer\s*\)\s*$/i;

  const isBodyLine = l => {
    const t = l.trim();
    if (!t || t.length < 5) return false;
    if (/^-/.test(t)) return false;
    if (/^#{1,6}\s/.test(t)) return false;
    if (/^={3,}/.test(t)) return false;
    if (/^\s*\|/.test(t)) return false;
    return true;
  };

  const questions = [];
  let cur = null;

  const flush = q => {
    if (!q || !q.options.length) return;
    const isTF = q.options.length === 2 &&
      q.options[0].toLowerCase() === "true" &&
      q.options[1].toLowerCase() === "false";
    const multi = !isTF && q._ci.length > 1;
    q.type = isTF ? "true_false" : multi ? "multi_select" : "multiple_choice";
    if (multi) {
      q.correctIndex = null;
      q.correctIndices = q._ci;
    } else {
      q.correctIndex = q._ci[0] ?? 0;
      q.correctIndices = null;
    }
    delete q._ci;
    q._savedOptions = q.type === "true_false" ? null : [...q.options];
    questions.push(q);
  };

  for (const line of lines) {
    if (hasQPrefix) {
      const qm = line.match(Q_RX);
      if (qm) {
        flush(cur);
        cur = { id:uid(), type:"multiple_choice", body:qm[1].trim(), options:[], correctIndex:0, correctIndices:null, explanation:"", _savedOptions:null, tags:[], difficulty:null, _ci:[] };
        continue;
      }
    } else {
      // Format 2: plain paragraph questions (MD/NBSP export)
      if (isBodyLine(line) && !OPT_RX.test(line)) {
        if (cur && !cur.options.length) {
          // continuation of multi-line question body
          cur.body = (cur.body + " " + line.trim()).trim();
          continue;
        }
        flush(cur);
        cur = { id:uid(), type:"multiple_choice", body:line.trim(), options:[], correctIndex:0, correctIndices:null, explanation:"", _savedOptions:null, tags:[], difficulty:null, _ci:[] };
        continue;
      }
    }

    const om = line.match(OPT_RX);
    if (om && cur) {
      const isCorrect = ANS_RX.test(om[1]);
      const optText = om[1].replace(ANS_RX, "").trim();
      if (isCorrect) cur._ci.push(cur.options.length);
      cur.options.push(optText);
    }
  }
  flush(cur);

  // Step 4: title from # heading, else fallback
  const titleLine = normalized.split(/\r?\n/).map(l=>l.trim()).find(l=>/^#\s/.test(l));
  const title = titleLine ? titleLine.replace(/^#+\s*/, "").trim() : "Imported Exam Report";

  return { title, description:"Imported from exam report", questions };
}

// ─── CSV ──────────────────────────────────────────────────────────────────────
export const CSV_TEMPLATE = `title,description,question,option_a,option_b,option_c,option_d,option_e,option_f,option_g,correct,explanation,tags,difficulty
"My Quiz","A short description of this quiz","What is the capital of Japan?","Tokyo","Osaka","Kyoto","Hiroshima","","","A","Tokyo has been Japan's capital since 1869.","geography|asia",""
"","","The sun is a star.","True","False","","","","","A","The sun is a G-type main-sequence star.","science","easy"
"","","Best color?","Red","Blue","Green","Yellow","Purple","Orange","F","Colors are subjective!","fun","medium"
"","","Which of the following are primary colors? (select all that apply)","Red","Green","Blue","Yellow","","","A,C","Red and Blue are primary colors in the RGB model.","science|multi-select","hard"
`;
/**
 * Serialize a quiz to CSV. First data row carries title & description; subsequent rows leave those columns blank.
 * Round-trips cleanly through csvToQuiz().
 * @param {Object} quiz @returns {string}
 */
export function quizToCSV(quiz) {
  // First row: title+description in first two cols, then header cols
  const rows=[["title","description","question","option_a","option_b","option_c","option_d","option_e","option_f","option_g","correct","explanation","tags","difficulty"]];
  quiz.questions.forEach((q,i)=>{
    const opts=[...q.options]; while(opts.length<7)opts.push("");
    // title/description only on first data row for clean round-trip
    const correctCol = q.type==="multi_select"&&q.correctIndices&&q.correctIndices.length>0
      ? q.correctIndices.map(i=>LETTERS[i]||"A").join(",")
      : LETTERS[q.correctIndex]||"A";
    rows.push([i===0?quiz.title:"", i===0?quiz.description||"":"", q.body,opts[0],opts[1],opts[2],opts[3],opts[4],opts[5],opts[6],correctCol,q.explanation||"",(q.tags||[]).join("|"),q.difficulty||""]);
  });
  return rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(",")).join("\n");
}
/**
 * Parse a CSV string into a quiz object. Supports both:
 *  - New format: first data row has title+description in columns 1–2 (round-trips with quizToCSV)
 *  - Legacy format: no title column, questions-only
 * @param {string} csv @returns {{title:string|null, description:string|null, questions:Array}}
 */
export function csvToQuiz(csv) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error("CSV needs a header row and at least one question");
  const parseRow = (line) => {
    const cols = []; let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { cols.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    cols.push(cur.trim());
    return cols;
  };
  const header = parseRow(lines[0]).map(h => h.toLowerCase().trim());
  const titleIdx = header.indexOf("title");
  const descIdx  = header.indexOf("description");
  const qi = header.indexOf("question");
  const oa = header.indexOf("option_a"), ob = header.indexOf("option_b");
  const oc = header.indexOf("option_c"), od = header.indexOf("option_d");
  const oe = header.indexOf("option_e"), of_ = header.indexOf("option_f");
  const og = header.indexOf("option_g");
  const ci = header.indexOf("correct"), ei = header.indexOf("explanation"), ti = header.indexOf("tags");
  const di = header.indexOf("difficulty");
  if (qi === -1 || oa === -1 || ob === -1 || ci === -1) throw new Error("CSV must have: question, option_a, option_b, correct");
  // Extract quiz-level metadata from first data row (if present)
  let quizTitle = "", quizDescription = "";
  if (lines.length >= 2) {
    const firstRow = parseRow(lines[1]);
    if (titleIdx !== -1 && firstRow[titleIdx]) quizTitle = firstRow[titleIdx];
    if (descIdx  !== -1 && firstRow[descIdx])  quizDescription = firstRow[descIdx];
  }
  const questions = [];
  for (let r = 1; r < lines.length; r++) {
    const row = parseRow(lines[r]);
    if (!row[qi]) continue;
    const opts = [row[oa], row[ob], oc !== -1 ? row[oc] : "", od !== -1 ? row[od] : "", oe !== -1 ? row[oe] : "", of_ !== -1 ? row[of_] : "", og !== -1 ? row[og] : ""].filter(o => o && o.trim());
    const correctStr = (row[ci] || "A").toUpperCase();
    const correctLetters = correctStr.split(",").map(s=>s.trim()).filter(Boolean);
    const correctIndices = correctLetters.map(l=>["A","B","C","D","E","F","G"].indexOf(l)).filter(i=>i>=0);
    const isTF = opts.length === 2 && opts[0].toLowerCase() === "true" && opts[1].toLowerCase() === "false";
    const isMulti = !isTF && correctIndices.length > 1;
    const question = {
      id: uid(),
      type: isTF ? "true_false" : isMulti ? "multi_select" : "multiple_choice",
      body: row[qi], options: opts,
      correctIndex: isMulti ? null : Math.max(0, correctIndices[0]??0),
      correctIndices: isMulti ? correctIndices : null,
      explanation: ei !== -1 ? (row[ei] || "") : "",
      tags: ti !== -1 && row[ti] ? row[ti].split("|").map(t=>t.trim()).filter(Boolean) : [],
      _savedOptions: isTF ? null : [...opts],
      difficulty: di !== -1 && row[di] ? (["easy","medium","hard"].includes(row[di].toLowerCase()) ? row[di].toLowerCase() : null) : null,
    };
    questions.push(question);
  }
  return { questions, title: quizTitle, description: quizDescription };
}

// ─── URL SHARING ──────────────────────────────────────────────────────────────
/**
 * Encode a quiz as a base64 URL-safe string for sharing via ?q= parameter.
 * @param {Object} quiz @returns {string} URL with ?q= param
 */
export function quizToShareURL(quiz) {
  try {
    const json = JSON.stringify({title:quiz.title,description:quiz.description,questions:quiz.questions});
    const b64 = btoa(unescape(encodeURIComponent(json)));
    const url = new URL(window.location.href);
    url.search = "?q=" + b64;
    return url.toString();
  } catch { return ""; }
}
/**
 * Decode a quiz from a base64 ?q= URL param.
 * @param {string} [search=window.location.search]
 * @returns {{title,description,questions}|null} Parsed quiz or null if not present/invalid
 */
export function quizFromShareURL(search) {
  try {
    const params = new URLSearchParams(search || (typeof window!=="undefined"?window.location.search:""));
    const b64 = params.get("q");
    if (!b64) return null;
    const json = decodeURIComponent(escape(atob(b64)));
    const quiz = JSON.parse(json);
    if (!quiz.questions || !Array.isArray(quiz.questions)) return null;
    return quiz;
  } catch { return null; }
}


/**
 * Export quiz results as plain text.
 * @param {Object} quiz    - The quiz object
 * @param {Array}  answers - [{questionId, chosen, correct}]
 * @param {string} mode    - "yours" = show your answers only; otherwise show correct answers + explanations
 * @returns {string}
 */
export function resultsToTXT(quiz, answers, mode) {
  const total = quiz.questions.length;
  const score = answers.filter(a=>a.correct).length;
  const pct = Math.round(score/total*100);
  let t = `${quiz.title} — Results\n${"=".repeat(30)}\nScore: ${score}/${total} (${pct}%)\n\n`;
  quiz.questions.forEach((q,i) => {
    const a = answers.find(ans=>ans.questionId===q.id);
    const isMulti = q.type==="multi_select";
    t += `Q${i+1}: ${q.body}\n`;
    if (mode === "yours") {
      const skipped = a?.chosen==null && a!=null;
      let chosenText;
      if(skipped){chosenText="⏱ (skipped)";}
      else if(isMulti&&Array.isArray(a?.chosen)){chosenText=a.chosen.map(ci=>q.options[ci]).join(", ");}
      else{chosenText=a?.chosen!=null?q.options[a.chosen]:"—";}
      const correctLabel=isMulti&&q.correctIndices?q.correctIndices.map(ci=>q.options[ci]).join(", "):q.options[q.correctIndex];
      t += `  Your answer: ${chosenText} ${skipped?"":a?.correct?"✓":"✗"}\n`;
      if(!a?.correct && !skipped) t += `  Correct was: ${correctLabel}\n`;
      if(!a?.correct && !skipped && q.explanation) t += `  Note: ${q.explanation}\n`;
    }
    else {
      const correctLabel=isMulti&&q.correctIndices?q.correctIndices.map(ci=>q.options[ci]).join(", "):q.options[q.correctIndex];
      t += `  Correct answer: ${correctLabel} ✓\n`;
      if (q.explanation) t += `  Note: ${q.explanation}\n`;
    }
    t += "\n";
  });
  return t;
}
/**
 * Export quiz results as Markdown.
 * @param {Object} quiz @param {Array} answers @param {string} mode @returns {string}
 */
export function resultsToMD(quiz, answers, mode) {
  const total = quiz.questions.length;
  const score = answers.filter(a=>a.correct).length;
  const pct = Math.round(score/total*100);
  const grade = pct===100?"PERFECT":pct>=90?"EXCELLENT":pct>=70?"GOOD":pct>=50?"FAIR":"KEEP PRACTICING";
  let md = `# ${quiz.title} — Results\n\n**Score:** ${score}/${total} (${pct}%) — ${grade}\n\n`;
  quiz.questions.forEach((q,i) => {
    const a = answers.find(ans=>ans.questionId===q.id);
    const isMulti = q.type==="multi_select";
    const correctLabel=isMulti&&q.correctIndices?q.correctIndices.map(ci=>q.options[ci]).join(", "):q.options[q.correctIndex];
    md += `## Q${i+1}: ${q.body}\n\n`;
    if (mode === "yours") {
      const skipped = a?.chosen==null && a!=null;
      let chosen;
      if(skipped){chosen="⏱ skipped";}
      else if(isMulti&&Array.isArray(a?.chosen)){chosen=a.chosen.map(ci=>q.options[ci]).join(", ");}
      else{chosen=a?.chosen!=null?q.options[a.chosen]:"—";}
      md += `- **Your answer:** ${chosen} ${skipped?"":a?.correct?"✅":"❌"}\n`;
      if(!a?.correct && !skipped) md += `- **Correct was:** ${correctLabel} ✅\n`;
      if (!skipped && q.explanation) md += `- *${q.explanation}*\n`;
    }
    else { md += `- **Correct answer:** ${correctLabel} ✅\n`; if (q.explanation) md += `- *${q.explanation}*\n`; }
    md += "\n";
  });
  return md;
}
/**
 * Export quiz results as a structured JSON string.
 * @param {Object} quiz @param {Array} answers @returns {string}
 */
export function resultsToJSON(quiz, answers) {
  const total = quiz.questions.length;
  const score = answers.filter(a=>a.correct).length;
  return JSON.stringify({
    quiz: { title: quiz.title, description: quiz.description },
    score, total, percentage: Math.round(score/total*100),
    results: quiz.questions.map((q) => {
      const a = answers.find(ans=>ans.questionId===q.id);
      const isMulti = q.type==="multi_select";
      const correctAnswer = isMulti&&q.correctIndices ? q.correctIndices.map(ci=>q.options[ci]) : q.options[q.correctIndex];
      const yourAnswer = isMulti&&Array.isArray(a?.chosen) ? a.chosen.map(ci=>q.options[ci]) : (a?.chosen!=null ? q.options[a.chosen] : null);
      return { question: q.body, type: q.type, yourAnswer, correctAnswer, correct: a?.correct??false, skipped: a?.chosen==null&&a!=null, explanation: q.explanation };
    })
  }, null, 2);
}

// ─── QUIZ HTML EXPORT ─────────────────────────────────────────────────────────
/**
 * Export a quiz as a fully self-contained interactive HTML file.
 * The output includes embedded CSS, JavaScript, and quiz JSON — no external deps.
 * Features: keyboard shortcuts (1–6, Enter), elapsed timer, score breakdown bar.
 * @param {Object} quiz @returns {string} Full HTML document
 */

// CQ-2: CSS block extracted for readability and testability
const QUIZ_HTML_CSS = `*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',sans-serif;background:#0a0a0c;color:#f2f2f8;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
.card{background:#141418;border:1px solid #3a3a50;border-radius:10px;max-width:640px;width:100%;padding:32px}
h1{font-size:20px;margin-bottom:6px;color:#f0d060;font-style:italic}
.desc{font-size:13px;color:#8888aa;margin-bottom:20px}
.prog{height:3px;background:#3a3a50;border-radius:2px;margin-bottom:20px}
.pf{height:100%;background:#f0d060;border-radius:2px;transition:width .3s}
.meta{display:flex;justify-content:space-between;font-size:11px;color:#8888aa;margin-bottom:16px}
.qbody{font-size:18px;line-height:1.55;margin-bottom:20px}
.opt{display:flex;align-items:center;gap:12px;padding:11px 15px;background:transparent;border:1px solid #3a3a50;border-radius:5px;color:#f2f2f8;font-size:14px;width:100%;text-align:left;cursor:pointer;margin-bottom:8px;font-family:inherit;transition:all .15s}
.opt:hover:not([disabled]){border-color:#8888aa}
.opt.correct{border-color:#50e8a0;background:#0a1f14;color:#50e8a0}
.opt.wrong{border-color:#ff5f5f;background:#200808;color:#ff5f5f}
.opt.selected{border-color:#b07fff;background:#1a1230}
.letter{font-size:10px;color:#8888aa;min-width:18px;flex-shrink:0}
.hint{font-size:9px;color:#8888aa;margin-left:auto;opacity:.45}
.explain{margin-top:14px;padding:10px 14px;background:#1e1e28;border:1px solid #3a3a50;border-radius:4px;font-size:13px;color:#8888aa;line-height:1.5}
.foot{display:flex;justify-content:space-between;align-items:center;margin-top:20px;gap:10px;flex-wrap:wrap}
.btn{background:#f0d060;color:#0a0a0c;border:none;border-radius:4px;padding:9px 20px;font-size:12px;font-family:inherit;font-weight:600;cursor:pointer;letter-spacing:.04em}
.btn:disabled{opacity:.35;cursor:default}
.btn-ghost{background:transparent;border:1px solid #3a3a50;color:#8888aa;border-radius:4px;padding:7px 14px;font-size:11px;font-family:inherit;cursor:pointer}
.btn-ghost:hover{border-color:#8888aa;color:#f2f2f8}
.score-display{font-size:11px;color:#8888aa}
.result-header{text-align:center;margin-bottom:24px}
.big{font-size:68px;color:#f0d060;line-height:1;font-weight:700}
.grade{font-size:11px;letter-spacing:.2em;color:#c0a030;margin:6px 0 4px}
.sub{font-size:13px;color:#8888aa}
.split{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0}
@media(max-width:540px){.split{grid-template-columns:1fr}}
.panel{border:1px solid #3a3a50;border-radius:6px;overflow:hidden}
.panel-head{display:flex;align-items:center;justify-content:space-between;padding:9px 13px;background:#1e1e28;border-bottom:1px solid #3a3a50}
.panel-title{font-size:9px;letter-spacing:.14em;color:#8888aa}
.panel-body{padding:10px 12px;max-height:300px;overflow-y:auto}
.rrow{display:flex;gap:8px;font-size:11px;color:#8888aa;margin-bottom:8px;align-items:flex-start;line-height:1.4}
.rdot{width:7px;height:7px;border-radius:50%;flex-shrink:0;margin-top:3px}
.chosen{font-size:10px;margin-top:2px;opacity:.7}
.exp-note{font-size:10px;margin-top:2px;color:#555}
.export-group{display:flex;align-items:center;gap:10px;justify-content:center;margin-bottom:8px;flex-wrap:wrap}
.export-label{font-size:10px;color:#8888aa;letter-spacing:.08em;min-width:90px;text-align:right}
.export-row{display:flex;gap:6px}
.export-row .btn-ghost{font-size:10px;padding:4px 12px}
.result-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
@media(prefers-color-scheme:light){
body{background:#f0f0f4;color:#1a1a2e}
.card{background:#ffffff;border-color:#ccccdd}
h1{color:#7040c0}
.desc{color:#555577}
.prog{background:#ccccdd}
.pf{background:#7040c0}
.meta{color:#555577}
.opt{border-color:#ccccdd;color:#1a1a2e}
.opt:hover:not([disabled]){border-color:#7040c0}
.opt.correct{border-color:#1a7a3f;background:#e8f8ee;color:#1a7a3f}
.opt.wrong{border-color:#a00020;background:#fde8ec;color:#a00020}
.opt.selected{border-color:#7040c0;background:#f0e8ff}
.letter{color:#555577}
.hint{color:#555577}
.explain{background:#f4f0ff;border-color:#ccccdd;color:#555577}
.btn{background:#7040c0;color:#ffffff}
.btn-ghost{border-color:#ccccdd;color:#555577}
.btn-ghost:hover{border-color:#7040c0;color:#1a1a2e}
.score-display{color:#555577}
.big{color:#7040c0}
.grade{color:#5030a0}
.sub{color:#555577}
.panel{border-color:#ccccdd}
.panel-head{background:#f4f0ff;border-color:#ccccdd}
.panel-title{color:#555577}
.rrow{color:#555577}
.exp-note{color:#888}
}`;

// CQ-2: JS game loop extracted for readability and testability
const buildQuizJS = (qj, slug) => `var quiz=${qj};
var state={i:0,chosen:null,answers:[],done:false,lastAnswered:false,startTime:null,elapsedMs:0};

function grade(p){return p===100?"PERFECT":p>=90?"EXCELLENT":p>=70?"GOOD":p>=50?"FAIR":"KEEP PRACTICING";}
function fmtElapsed(ms){if(!ms)return null;var s=Math.round(ms/1000);if(s<60)return s+"s";var m=Math.floor(s/60),r=s%60;if(m<60)return m+"m "+r+"s";return Math.floor(m/60)+"h "+(m%60)+"m";}
function isMulti(q){return q.type==="multi_select"&&Array.isArray(q.correctIndices);}
function correctLabel(q){return isMulti(q)?q.correctIndices.map(function(ci){return q.options[ci];}).join(", "):q.options[q.correctIndex];}
function chosenLabel(q,a){
  if(!a||a.chosen==null)return"—";
  if(isMulti(q)&&Array.isArray(a.chosen))return a.chosen.map(function(ci){return q.options[ci];}).join(", ");
  return q.options[a.chosen];
}

function dl(content,name,type){
  var b=new Blob([content],{type:type||"text/plain"});
  var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;a.click();
}

function exportYoursTXT(){
  var sc=state.answers.filter(function(a){return a.ok;}).length;
  var pct=Math.round(sc/quiz.questions.length*100);
  var t=quiz.title+" — My Answers\\n"+"=".repeat(34)+"\\nScore: "+sc+"/"+quiz.questions.length+" ("+pct+"%)\\n\\n";
  quiz.questions.forEach(function(q,i){
    var a=state.answers.find(function(x){return x.qid===q.id;});
    var skp=a&&a.chosen==null&&!a.ok;
    t+="Q"+(i+1)+": "+q.body+"\\n";
    t+="  My answer: "+(skp?"⏱ (skipped)":chosenLabel(q,a))+" "+(skp?"":a&&a.ok?"✓":"✗")+"\\n";
    if(!skp&&a&&!a.ok)t+="  Correct was: "+correctLabel(q)+"\\n";
    t+="\\n";
  });
  dl(t,"${slug}_my_answers.txt","text/plain");
}
function exportYoursMD(){
  var sc=state.answers.filter(function(a){return a.ok;}).length;
  var pct=Math.round(sc/quiz.questions.length*100);
  var md="# "+quiz.title+" — My Answers\\n\\n**Score:** "+sc+"/"+quiz.questions.length+" ("+pct+"%) — "+grade(pct)+"\\n\\n";
  quiz.questions.forEach(function(q,i){
    var a=state.answers.find(function(x){return x.qid===q.id;});
    var skp=a&&a.chosen==null&&!a.ok;
    var ans=skp?"⏱ skipped":chosenLabel(q,a);
    md+="## Q"+(i+1)+": "+q.body+"\\n\\n";
    md+="- **My answer:** "+ans+" "+(skp?"":a&&a.ok?"✅":"❌")+"\\n";
    if(!skp&&a&&!a.ok)md+="- **Correct was:** "+correctLabel(q)+" ✅\\n";
    md+="\\n";
  });
  dl(md,"${slug}_my_answers.md","text/markdown");
}
function exportYoursJSON(){
  var sc=state.answers.filter(function(a){return a.ok;}).length;
  var pct=Math.round(sc/quiz.questions.length*100);
  var obj={
    title:quiz.title,score:sc,total:quiz.questions.length,percentage:pct,grade:grade(pct),
    answers:quiz.questions.map(function(q){
      var a=state.answers.find(function(x){return x.qid===q.id;});
      var skp=!!(a&&a.chosen==null&&!a.ok);
      var myAns=skp?null:(isMulti(q)&&Array.isArray(a&&a.chosen)?a.chosen.map(function(ci){return q.options[ci];}):a&&a.chosen!=null?q.options[a.chosen]:null);
      return{question:q.body,type:q.type,myAnswer:myAns,skipped:skp,correct:a?a.ok:false,correctAnswer:isMulti(q)?q.correctIndices.map(function(ci){return q.options[ci];}):q.options[q.correctIndex]};
    })
  };
  dl(JSON.stringify(obj,null,2),"${slug}_my_answers.json","application/json");
}

function exportKeyTXT(){
  var t=quiz.title+" — Answer Key\\n"+"=".repeat(34)+"\\n\\n";
  quiz.questions.forEach(function(q,i){
    t+="Q"+(i+1)+": "+q.body+"\\n";
    t+="  Correct: "+correctLabel(q)+" ✓\\n";
    if(q.explanation)t+="  Note: "+q.explanation+"\\n";
    t+="\\n";
  });
  dl(t,"${slug}_answer_key.txt","text/plain");
}
function exportKeyMD(){
  var md="# "+quiz.title+" — Answer Key\\n\\n";
  quiz.questions.forEach(function(q,i){
    md+="## Q"+(i+1)+": "+q.body+"\\n\\n";
    md+="- **Correct answer:** "+correctLabel(q)+" ✅\\n";
    if(q.explanation)md+="- *"+q.explanation+"*\\n";
    md+="\\n";
  });
  dl(md,"${slug}_answer_key.md","text/markdown");
}
function exportKeyJSON(){
  var obj={
    title:quiz.title,
    questions:quiz.questions.map(function(q,i){
      return{number:i+1,question:q.body,type:q.type,correctAnswer:isMulti(q)?q.correctIndices.map(function(ci){return q.options[ci];}):q.options[q.correctIndex],allOptions:q.options,explanation:q.explanation||""};
    })
  };
  dl(JSON.stringify(obj,null,2),"${slug}_answer_key.json","application/json");
}

function render(){
  var app=document.getElementById("app");
  if(state.done){
    var sc=state.answers.filter(function(a){return a.ok;}).length;
    var pct=Math.round(sc/quiz.questions.length*100);
    var g=grade(pct);
    var yourRows=quiz.questions.map(function(q,i){
      var a=state.answers.find(function(x){return x.qid===q.id;});
      var ok=a&&a.ok;
      var skipped=a&&a.chosen==null&&!ok;
      var cl=chosenLabel(q,a);
      var dotColor=ok?"#50e8a0":skipped?"#888888":"#ff5f5f";
      var icon=ok?"✓ ":skipped?"⏱ ":"✗ ";
      var lbl=skipped?"Skipped":cl;
      var corrStr=correctLabel(q);
      return '<div class="rrow"><span class="rdot" style="background:'+dotColor+'"></span><div><div>'+(i+1)+'. '+q.body+'</div><div class="chosen">'+icon+lbl+'</div>'+((!ok&&!skipped&&a&&a.chosen!=null)?'<div class="chosen" style="color:#50e8a0">→ '+corrStr+'</div>':'')+'</div></div>';
    }).join("");
    var keyRows=quiz.questions.map(function(q,i){
      return '<div class="rrow"><span class="rdot" style="background:#50e8a0"></span><div><div>'+(i+1)+'. '+q.body+'</div><div class="chosen" style="color:#50e8a0">✓ '+correctLabel(q)+'</div>'+(q.explanation?'<div class="exp-note">💡 '+q.explanation+'</div>':'')+'</div></div>';
    }).join("");
    app.innerHTML=
      '<div class="result-header">'+
        '<div class="big">'+pct+'%</div>'+
        '<div class="grade">'+g+'</div>'+
        '<div class="sub">'+sc+' / '+quiz.questions.length+' correct</div>'+
        (state.elapsedMs>0?'<div class="sub" style="font-size:11px;opacity:.6;margin-top:3px">⏱ '+fmtElapsed(state.elapsedMs)+'</div>':'')+
        (function(){
          var tot=quiz.questions.length;
          var skipped=state.answers.filter(function(a){return a.chosen==null&&!a.ok;}).length;
          var wrong=tot-sc-skipped;
          var bars='';
          if(sc>0)bars+='<div style="flex:'+sc+';background:#50e8a0"></div>';
          if(wrong>0)bars+='<div style="flex:'+wrong+';background:#ff5f5f"></div>';
          if(skipped>0)bars+='<div style="flex:'+skipped+';background:#888888"></div>';
          var labels='<span style="color:#50e8a0">✓ '+sc+' correct</span>';
          if(wrong>0)labels+=' <span style="color:#ff5f5f">✗ '+wrong+' wrong</span>';
          if(skipped>0)labels+=' <span>— '+skipped+' skipped</span>';
          return '<div style="display:flex;gap:2px;height:5px;border-radius:3px;overflow:hidden;max-width:240px;margin:12px auto 0">'+bars+'</div>'+
                 '<div style="display:flex;justify-content:center;gap:12px;margin-top:6px;font-size:10px;color:#8888aa">'+labels+'</div>';
        })()+'</div>'+
      '<div class="split">'+
        '<div class="panel">'+
          '<div class="panel-head"><span class="panel-title">YOUR ANSWERS</span></div>'+
          '<div class="panel-body">'+yourRows+'</div>'+
        '</div>'+
        '<div class="panel">'+
          '<div class="panel-head"><span class="panel-title">ANSWER KEY</span></div>'+
          '<div class="panel-body">'+keyRows+'</div>'+
        '</div>'+
      '</div>'+
      '<div class="export-group">'+
        '<div class="export-label">↓ My Answers</div>'+
        '<div class="export-row">'+
          '<button class="btn-ghost" onclick="exportYoursTXT()">TXT</button>'+
          '<button class="btn-ghost" onclick="exportYoursMD()">MD</button>'+
          '<button class="btn-ghost" onclick="exportYoursJSON()">JSON</button>'+
        '</div>'+
      '</div>'+
      '<div class="export-group">'+
        '<div class="export-label">↓ Answer Key</div>'+
        '<div class="export-row">'+
          '<button class="btn-ghost" onclick="exportKeyTXT()">TXT</button>'+
          '<button class="btn-ghost" onclick="exportKeyMD()">MD</button>'+
          '<button class="btn-ghost" onclick="exportKeyJSON()">JSON</button>'+
        '</div>'+
      '</div>'+
      '<div class="result-actions">'+
        '<button class="btn" onclick="restart()">Play Again</button>'+
      '</div>';
    return;
  }
  var q=quiz.questions[state.i];
  var multi=isMulti(q);
  var answered=state.answers.some(function(a){return a.qid===q.id;});
  var ta=state.answers.find(function(a){return a.qid===q.id;});
  var chosenArr=multi?(Array.isArray(state.chosen)?state.chosen:[]):[];
  var opts=q.options.map(function(o,i){
    var cls="opt";
    if(answered){
      var isCorr=multi?(q.correctIndices.indexOf(i)>=0):(i===q.correctIndex);
      var wasChosen=multi?(ta&&Array.isArray(ta.chosen)&&ta.chosen.indexOf(i)>=0):(ta&&ta.chosen===i);
      if(isCorr)cls+=" correct";
      else if(wasChosen)cls+=" wrong";
    } else {
      if(multi){if(chosenArr.indexOf(i)>=0)cls+=" selected";}
      else{if(state.chosen===i)cls+=" selected";}
    }
    var checkbox=multi?'<span class="chk" style="width:13px;height:13px;border-radius:3px;border:2px solid '+(answered?(q.correctIndices.indexOf(i)>=0?"#50e8a0":(ta&&Array.isArray(ta.chosen)&&ta.chosen.indexOf(i)>=0?"#ff5f5f":"#3a3a50")):(chosenArr.indexOf(i)>=0?"#b07fff":"#3a3a50"))+';background:'+(answered?(q.correctIndices.indexOf(i)>=0?"#0a1f14":(ta&&Array.isArray(ta.chosen)&&ta.chosen.indexOf(i)>=0?"#200808":"transparent")):(chosenArr.indexOf(i)>=0?"#1a1230":"transparent"))+';display:inline-flex;align-items:center;justify-content:center;font-size:9px;flex-shrink:0">'+(answered?(q.correctIndices.indexOf(i)>=0?"✓":(ta&&Array.isArray(ta.chosen)&&ta.chosen.indexOf(i)>=0?"✗":"")):(chosenArr.indexOf(i)>=0?"✓":""))+'</span>':'<span class="letter">'+["A","B","C","D","E","F","G"][i]+'</span>';
    return '<button class="'+cls+'" onclick="pick('+i+')" '+(answered?"disabled":"")+'>'+
      checkbox+o+
      (!answered?'<span class="hint">['+(i+1)+']</span>':'')+
    '</button>';
  }).join("");
  var multiHint=multi&&!answered?'<div style="font-size:11px;color:#b07fff;margin-bottom:10px;padding:4px 10px;border:1px solid #3a3a50;border-radius:3px;background:#1a1230;display:inline-block">☑ Select '+q.correctIndices.length+' answer'+(q.correctIndices.length>1?'s':'')+(chosenArr.length>0?' — '+chosenArr.length+' selected':'')+'</div>':"";
  var expln=answered&&q.explanation?'<div class="explain">💡 '+q.explanation+'</div>':"";
  var sc2=state.answers.filter(function(a){return a.ok;}).length;
  var total=quiz.questions.length;
  var canSubmit=multi?(chosenArr.length>0):(state.chosen!==null);
  var typeBadge=multi?'MULTI-SELECT':q.type==="true_false"?"TRUE / FALSE":"MULTIPLE CHOICE";
  var btn=!answered
    ?'<button class="btn" onclick="doSubmit()" '+(canSubmit?'':'disabled')+'>Submit</button>'
    :'<button class="btn" onclick="advance()">'+(state.lastAnswered?"See Results →":"Next →")+'</button>';
  app.innerHTML=
    '<div class="prog"><div class="pf" style="width:'+(state.i/total*100)+'%"></div></div>'+
    '<div class="meta"><span>'+(state.i+1)+' / '+total+'</span><span style="font-size:9px;border:1px solid #3a3a50;padding:2px 7px;border-radius:2px;color:#8888aa">'+typeBadge+'</span><span>'+sc2+' correct</span></div>'+
    '<div class="qbody">'+q.body+'</div>'+
    multiHint+opts+expln+
    '<div class="foot">'+btn+'<span class="score-display">Score: '+sc2+'/'+total+'</span></div>'+
    '<div style="font-size:9px;color:#555577;text-align:center;margin-top:10px;letter-spacing:0.05em">⌨ 1–7 pick · Enter submit/next · R restart</div>';
}

function pick(i){
  var q=quiz.questions[state.i];
  if(state.answers.some(function(a){return a.qid===q.id;}))return;
  if(isMulti(q)){
    var arr=Array.isArray(state.chosen)?state.chosen.slice():[];
    var idx=arr.indexOf(i);
    if(idx>=0)arr.splice(idx,1);else arr.push(i);
    state.chosen=arr;
  } else {
    state.chosen=i;
  }
  render();
}
function doSubmit(){
  var q=quiz.questions[state.i];
  if(!state.startTime)state.startTime=Date.now();
  var ok;
  if(isMulti(q)){
    var chosen=Array.isArray(state.chosen)?state.chosen:[];
    var req=q.correctIndices.slice().sort().join(",");
    var sel=chosen.slice().sort().join(",");
    ok=(req===sel);
    state.answers.push({qid:q.id,chosen:chosen,ok:ok});
  } else {
    ok=(state.chosen===q.correctIndex);
    state.answers.push({qid:q.id,chosen:state.chosen,ok:ok});
  }
  if(state.i+1>=quiz.questions.length){state.lastAnswered=true;state.elapsedMs=state.startTime?Date.now()-state.startTime:0;}
  render();
}
function advance(){
  if(state.lastAnswered){state.lastAnswered=false;state.done=true;}
  else{state.chosen=null;state.i++;}
  render();
}
function restart(){state={i:0,chosen:null,answers:[],done:false,lastAnswered:false,startTime:null,elapsedMs:0};render();}
render();

document.addEventListener("keydown",function(e){
  if(state.done){if(e.key==="r")restart();return;}
  var q=quiz.questions[state.i];
  var answered=state.answers.some(function(a){return a.qid===q.id;});
  if(e.key>="1"&&e.key<="7"){var i=parseInt(e.key)-1;if(i<q.options.length&&!answered)pick(i);}
  if(e.key==="Enter"){
    var canSubmit=isMulti(q)?(Array.isArray(state.chosen)&&state.chosen.length>0):(state.chosen!==null);
    if(!answered&&canSubmit)doSubmit();else if(answered)advance();
  }
});`;

export function quizToHTML(quiz) {
  const qj=JSON.stringify(quiz);
  const slug=quiz.title.replace(/\s+/g,'_').toLowerCase().replace(/[^a-z0-9_]/g,'');
  // IMPR-R: inline PWA manifest as data URI so the exported HTML is installable
  const manifestJSON=JSON.stringify({name:quiz.title,short_name:quiz.title.slice(0,12),start_url:".",display:"standalone",background_color:"#0a0a0c",theme_color:"#f0d060",icons:[{src:"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%230a0a0c'/%3E%3Ctext x='32' y='44' font-size='36' text-anchor='middle' fill='%23f0d060'%3E❓%3C/text%3E%3C/svg%3E",sizes:"64x64",type:"image/svg+xml"}]});
  const manifestURI="data:application/manifest+json;charset=utf-8,"+encodeURIComponent(manifestJSON);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="${quiz.title}">
<meta name="theme-color" content="#f0d060">
<link rel="manifest" href="${manifestURI}">
<title>${quiz.title}</title>
<style>
${QUIZ_HTML_CSS}
</style>
</head>
<body>
<div class="card">
  <h1>${quiz.title}</h1>
  ${quiz.description?`<p class="desc">${quiz.description}</p>`:''}
  <div id="app"></div>
</div>
<script>
${buildQuizJS(qj, slug)}
</script>
</body>
</html>`;
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
/**
 * Generate the global CSS string injected via <style> in the root component.
 * Includes Google Fonts import, resets, animations, responsive breakpoints, and print styles.
 * @param {Object} T - Active theme token object
 * @returns {string} CSS string
 */
export function globalCSS(T){
  return `@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,700;1,700&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
html,body,#root{width:100%;height:100%;overflow:hidden;}
body{font-family:'DM Mono',monospace;}
button{cursor:pointer;font-family:inherit;}button:focus,button:focus-visible,button:focus-within{outline:none!important;box-shadow:none!important;}input,textarea{font-family:inherit;}textarea{resize:vertical;}
::-webkit-scrollbar{width:4px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:${T.border};border-radius:2px;}
input::placeholder,textarea::placeholder{color:${T.muted};opacity:.4;}input:focus,textarea:focus{outline:none;border-color:${T.dim}!important;}kbd{font-family:'DM Mono',monospace;}
@keyframes revealAnswer{0%{transform:scale(1)}30%{transform:scale(1.025)}100%{transform:scale(1)}}
.answer-revealed{animation:revealAnswer .25s ease;}
@keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes slideUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
.mode-panel{animation:fadeIn .22s ease;}
.result-card{animation:slideUp .3s ease;}
button:not(:disabled):hover{filter:brightness(1.09);}
@media(max-width:768px){
  .top-bar{flex-wrap:wrap;height:auto!important;padding:10px 12px!important;gap:8px;}
  .top-bar-mid{order:3;flex:0 0 100%;display:flex;justify-content:center;}
  .top-bar-right{margin-left:auto;}
  .editor-layout{flex-direction:column!important;height:auto!important;overflow-y:auto!important;}
  .sidebar-panel{width:100%!important;max-height:220px;border-right:none!important;border-bottom:1px solid rgba(255,255,255,.12);}
  .editor-main{padding:20px 16px!important;}
  .play-card{padding:20px 18px!important;max-width:100%!important;}
  .result-card{padding:20px 16px!important;}
  .result-split{grid-template-columns:1fr!important;}
  .result-score-num{font-size:52px!important;}
  .overlay-box{max-width:96vw!important;max-height:94vh!important;}
  .theme-grid{grid-template-columns:repeat(2,1fr)!important;}
  .help-grid{grid-template-columns:1fr!important;}
}
@media print{
  .top-bar,.sidebar-panel,.mode-panel>aside,button,[role=toolbar],[role=navigation]{display:none!important;}
  body,html,#root{overflow:visible!important;height:auto!important;}
  .play-card,.result-card{box-shadow:none!important;border:1px solid #ccc!important;page-break-inside:avoid;}
  .result-split{grid-template-columns:1fr 1fr!important;}
  @page{margin:1.5cm;}
}`;
}
/**
 * Generate the inline style object map (S) used throughout the app.
 * All pixel values scale with the uiScale preference.
 * @param {Object} T  - Active theme token object
 * @param {number} [sc=1] - UI scale multiplier (0.8–1.25)
 * @returns {Object} Map of named style objects (root, topBar, modeBtn, …)
 */
export function makeS(T,sc=1){
  const p=(v)=>Math.round(v*sc)+"px";
  const fs=(v)=>Math.round(v*sc)+"px";
  return {
    root:{width:"100%",height:"100%",background:T.bg,color:T.text,fontFamily:"'DM Mono',monospace",display:"flex",flexDirection:"column",position:"relative",overflow:"hidden"},
    topBar:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:`0 ${p(18)}`,height:Math.round(50*sc),borderBottom:`1px solid ${T.border}`,background:T.surface,flexShrink:0,position:"relative",zIndex:10},
    modeBtn:{padding:`${p(5)} ${p(14)}`,background:"transparent",border:`1px solid ${T.border}`,color:T.muted,fontSize:fs(10),letterSpacing:"0.1em",borderRadius:3,cursor:"pointer"},
    modeBtnOn:{background:T.accent,borderColor:T.accent,color:T.bg,fontWeight:"500"},
    iconBtn:{padding:`${p(5)} ${p(10)}`,background:"transparent",border:`1px solid ${T.border}`,color:T.muted,fontSize:fs(10),letterSpacing:"0.08em",borderRadius:3,cursor:"pointer"},
    editorLayout:{display:"flex",flex:1,overflow:"hidden",height:`calc(100vh - ${Math.round(50*sc)}px)`},
    sidebar:{width:Math.round(255*sc),borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",overflow:"hidden",flexShrink:0,background:T.surface,position:"relative"},
    metaIn:{background:"transparent",border:"none",borderBottom:`1px solid ${T.border}`,color:T.text,fontSize:fs(12),padding:`${p(4)} 0`,outline:"none",width:"100%"},
    tinyBtn:{background:"transparent",border:"none",color:T.muted,fontSize:fs(10),padding:`1px ${p(3)}`,cursor:"pointer",lineHeight:1},
    addBtn:{background:"transparent",border:`1px dashed ${T.border}`,color:T.muted,fontSize:fs(11),padding:`${p(7)} ${p(10)}`,borderRadius:3,textAlign:"left",letterSpacing:"0.04em",cursor:"pointer"},
    fl:{display:"block",fontSize:fs(10),letterSpacing:"0.12em",color:T.muted,marginBottom:p(8)},
    ta:{width:"100%",background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,color:T.text,fontSize:fs(14),lineHeight:1.65,padding:`${p(11)} ${p(13)}`,minHeight:p(88),outline:"none"},
    optIn:{flex:1,background:T.hi,border:`1px solid ${T.border}`,borderRadius:4,color:T.text,fontSize:fs(13),padding:`${p(8)} ${p(11)}`,outline:"none"},
    pWrap:{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:`${p(24)} ${p(20)}`,overflowY:"auto"},
    playCard:{background:T.surface,border:`1px solid ${T.border}`,borderRadius:8,width:"100%",maxWidth:560,padding:`${p(28)} ${p(32)}`,display:"flex",flexDirection:"column",position:"relative",zIndex:1},
    resultCard:{background:T.surface,border:`1px solid ${T.border}`,borderRadius:8,width:"100%",padding:`${p(36)} ${p(36)}`,display:"flex",flexDirection:"column",alignItems:"center",position:"relative",zIndex:1},
    playBtn:{background:T.accent,color:T.bg,border:"none",borderRadius:4,padding:`${p(10)} ${p(20)}`,fontSize:fs(12),letterSpacing:"0.08em",fontFamily:"'DM Mono',monospace",fontWeight:"500",cursor:"pointer"},
    toast:{position:"fixed",bottom:24,right:24,padding:`${p(10)} ${p(18)}`,borderRadius:5,fontSize:fs(12),zIndex:400,fontFamily:"'DM Mono',monospace",letterSpacing:"0.06em",pointerEvents:"none",animation:"slideUp .2s ease"},
  };
}
