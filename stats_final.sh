#!/usr/bin/env zsh

# zquiz - Accurate Project Statistics
# Uses both `find` and `cloc` for a complete picture of core vs. expanded size

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
MAGENTA='\033[0;35m'
RED='\033[0;31m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m'

clear

echo -e "${BLUE}╔════════════════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║${YELLOW}                   zquiz — ACCURATE PROJECT STATISTICS                      ${BLUE}║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# ── cloc check ────────────────────────────────────────────────────────────────
if ! command -v cloc &> /dev/null; then
    echo -e "${RED}Error: cloc is not installed.${NC}"
    echo "Install it:  sudo apt-get install cloc"
    echo "             brew install cloc"
    exit 1
fi

# ── Helper: format numbers with commas ────────────────────────────────────────
format_num() {
    echo "$1" | sed ':a;s/\B[0-9]\{3\}\>/,&/;ta'
}

# ── Detect current state ──────────────────────────────────────────────────────
CURRENT_STATE="RETRACTED"

if [ -d "node_modules" ]; then
    CURRENT_STATE="EXPANDED"
fi

echo -e "${CYAN}Current State:  ${BOLD}${CURRENT_STATE}${NC}"
if [ "$CURRENT_STATE" = "EXPANDED" ]; then
    NM_SIZE=$(du -sh node_modules 2>/dev/null | awk '{print $1}')
    NM_FILES=$(find node_modules -type f 2>/dev/null | wc -l | tr -d ' ')
    echo -e "${DIM}  (node_modules/ — ${NM_SIZE}, ${NM_FILES} files)${NC}"
fi
echo ""

echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 ANALYZING PROJECT...${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

# ── Method 1: Raw find (source files only — no node_modules, no dist) ────────
echo -e "${DIM}  Counting raw lines (find)...${NC}"

TOTAL_LINES_ALL=$(find . -type f \
    -not -path "*/.git/*" \
    -not -path "*/node_modules/*" \
    -not -path "*/dist/*" \
    -not -path "*/.vite/*" \
    -exec wc -l {} + 2>/dev/null | tail -n 1 | awk '{print $1}')

TOTAL_FILES_ALL=$(find . -type f \
    -not -path "*/.git/*" \
    -not -path "*/node_modules/*" \
    -not -path "*/dist/*" \
    -not -path "*/.vite/*" \
    2>/dev/null | wc -l)

# ── Method 2: cloc — core only (no node_modules, no dist) ────────────────────
echo -e "${DIM}  Running cloc on core source...${NC}"

CLOC_CORE=$(cloc . \
    --exclude-dir=node_modules,dist,.vite,.git \
    --quiet 2>/dev/null)

CORE_CODE=$(echo    "$CLOC_CORE" | grep "^SUM:" | awk '{print $5}')
CORE_BLANK=$(echo   "$CLOC_CORE" | grep "^SUM:" | awk '{print $3}')
CORE_COMMENT=$(echo "$CLOC_CORE" | grep "^SUM:" | awk '{print $4}')
CORE_FILES=$(echo   "$CLOC_CORE" | grep "^SUM:" | awk '{print $2}')

# Per-language breakdown (core)
JSX_CODE=$(echo  "$CLOC_CORE" | grep "^JSX "          | awk '{print $NF}')
JS_CODE=$(echo   "$CLOC_CORE" | grep "^JavaScript "   | awk '{print $NF}')
HTML_CODE=$(echo "$CLOC_CORE" | grep "^HTML "          | awk '{print $NF}')
JSON_CODE=$(echo "$CLOC_CORE" | grep "^JSON "          | awk '{print $NF}')
MD_CODE=$(echo   "$CLOC_CORE" | grep "^Markdown "      | awk '{print $NF}')
CSS_CODE=$(echo  "$CLOC_CORE" | grep "^CSS "           | awk '{print $NF}')
TS_CODE=$(echo   "$CLOC_CORE" | grep "^TypeScript "    | awk '{print $NF}')

[ -z "$JSX_CODE" ]  && JSX_CODE=0
[ -z "$JS_CODE" ]   && JS_CODE=0
[ -z "$HTML_CODE" ] && HTML_CODE=0
[ -z "$JSON_CODE" ] && JSON_CODE=0
[ -z "$MD_CODE" ]   && MD_CODE=0
[ -z "$CSS_CODE" ]  && CSS_CODE=0
[ -z "$TS_CODE" ]   && TS_CODE=0
[ -z "$CORE_CODE" ] && CORE_CODE=0

# Combined JS+JSX for "your code" (the meaningful metric)
APP_CODE=$(( JSX_CODE + JS_CODE ))

# ── Method 3: cloc — full project (with node_modules) ────────────────────────
FULL_CODE=0
FULL_FILES=0
DEPS_ONLY=0
TRUE_RATIO="N/A"
LEVERAGE="N/A"
if [ "$CURRENT_STATE" = "EXPANDED" ]; then
    echo -e "${DIM}  Running cloc on full project (may take a moment)...${NC}"
    CLOC_FULL=$(cloc . --exclude-dir=.git --quiet 2>/dev/null)
    FULL_CODE=$(echo  "$CLOC_FULL" | grep "^SUM:" | awk '{print $5}')
    FULL_FILES=$(echo "$CLOC_FULL" | grep "^SUM:" | awk '{print $2}')
    [ -z "$FULL_CODE" ]  && FULL_CODE=0
    [ -z "$FULL_FILES" ] && FULL_FILES=0
fi

# ── Per-file line counts ───────────────────────────────────────────────────────
echo -e "${DIM}  Counting per-file line lengths...${NC}"

count_lines() {
    [ -f "$1" ] && wc -l < "$1" 2>/dev/null || echo 0
}

MAIN_LINES=$(count_lines         "src/main.jsx")
QUIZMAKER_LINES=$(count_lines    "src/QuizMaker.jsx")
CANVAS_LINES=$(count_lines       "src/quizmaker-canvas.jsx")
DATA_LINES=$(count_lines         "src/quizmaker-data.js")
OVERLAYS_LINES=$(count_lines     "src/quizmaker-overlays.jsx")
PLAY_LINES=$(count_lines         "src/quizmaker-play.jsx")
TEST_LINES=$(count_lines         "src/quizmaker.test.js")
VITE_CFG_LINES=$(count_lines     "vite.config.js")
ESLINT_CFG_LINES=$(count_lines   "eslint.config.js")
PKG_LINES=$(count_lines          "package.json")
INDEX_LINES=$(count_lines        "index.html")

echo ""

# ══════════════════════════════════════════════════════════════════════════════
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}📈 CORE PROJECT (source code only — no node_modules)${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

# Raw count
echo -e "${YELLOW}Method 1: Raw line count (source files — no node_modules, no dist)${NC}"
echo -e "  Every line in every file: ${BOLD}$(format_num $TOTAL_LINES_ALL)${NC} lines"
echo -e "  Total file count:         ${BOLD}$(format_num $TOTAL_FILES_ALL)${NC} files"
echo ""

# cloc core
echo -e "${YELLOW}Method 2: cloc — actual code (no blanks / comments)${NC}"
if [ "$CORE_CODE" != "0" ]; then
    echo -e "  Code lines:    ${BOLD}$(format_num $CORE_CODE)${NC}"
    echo -e "  Blank lines:   ${BOLD}$(format_num $CORE_BLANK)${NC}"
    echo -e "  Comment lines: ${BOLD}$(format_num $CORE_COMMENT)${NC}"
    echo -e "  Code files:    ${BOLD}$(format_num $CORE_FILES)${NC}"
else
    echo -e "  ${RED}cloc parse failed — check cloc output manually${NC}"
fi
echo ""

# Language breakdown
echo -e "${CYAN}Language breakdown (core):${NC}"
if [ "$JSX_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "JSX:"         "$(format_num $JSX_CODE)"
fi
if [ "$JS_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "JavaScript:"  "$(format_num $JS_CODE)"
fi
if [ "$TS_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "TypeScript:"  "$(format_num $TS_CODE)"
fi
if [ "$HTML_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "HTML:"        "$(format_num $HTML_CODE)"
fi
if [ "$CSS_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "CSS:"         "$(format_num $CSS_CODE)"
fi
if [ "$JSON_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "JSON:"        "$(format_num $JSON_CODE)"
fi
if [ "$MD_CODE" -gt 0 ] 2>/dev/null; then
    printf "  %-18s  %8s lines\n" "Markdown:"    "$(format_num $MD_CODE)"
fi
echo -e "  ${BOLD}──────────────────────────────${NC}"
printf "  ${GREEN}%-18s  %8s lines${NC}\n" "TOTAL (code):" "$(format_num $CORE_CODE)"
echo ""

# Per-file breakdown
echo -e "${CYAN}Key file breakdown:${NC}"
printf "  %-45s  %5s lines\n" "src/main.jsx (React entry)"               "$MAIN_LINES"
printf "  %-45s  %5s lines\n" "src/QuizMaker.jsx (main component)"        "$QUIZMAKER_LINES"
printf "  %-45s  %5s lines\n" "src/quizmaker-canvas.jsx (canvas layer)"   "$CANVAS_LINES"
printf "  %-45s  %5s lines\n" "src/quizmaker-data.js (data + Zod schema)" "$DATA_LINES"
printf "  %-45s  %5s lines\n" "src/quizmaker-overlays.jsx (UI overlays)"  "$OVERLAYS_LINES"
printf "  %-45s  %5s lines\n" "src/quizmaker-play.jsx (play mode)"        "$PLAY_LINES"
printf "  %-45s  %5s lines\n" "src/quizmaker.test.js (tests)"             "$TEST_LINES"
printf "  %-45s  %5s lines\n" "index.html"                                "$INDEX_LINES"
printf "  %-45s  %5s lines\n" "vite.config.js"                            "$VITE_CFG_LINES"
printf "  %-45s  %5s lines\n" "eslint.config.js"                          "$ESLINT_CFG_LINES"
printf "  %-45s  %5s lines\n" "package.json"                              "$PKG_LINES"
echo ""

# ── Expanded analysis ─────────────────────────────────────────────────────────
if [ "$CURRENT_STATE" = "EXPANDED" ]; then
    echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
    echo -e "${MAGENTA}📦 EXPANDED STATE (with all node_modules dependencies)${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
    echo ""

    echo -e "${YELLOW}Full project (cloc including node_modules):${NC}"
    if [ "$FULL_CODE" != "0" ]; then
        echo -e "  Total code lines: ${BOLD}$(format_num $FULL_CODE)${NC}"
        echo -e "  Total code files: ${BOLD}$(format_num $FULL_FILES)${NC}"
    else
        echo -e "  ${RED}cloc parse failed — check cloc output manually${NC}"
    fi
    echo ""

    if [ "$APP_CODE" -gt 0 ] && [ "$FULL_CODE" -gt 0 ] 2>/dev/null; then
        DEPS_ONLY=$((FULL_CODE - APP_CODE))
        TRUE_RATIO=$(echo "scale=1; $FULL_CODE / $APP_CODE" | bc 2>/dev/null || echo "?")
        LEVERAGE=$(echo "scale=0; $DEPS_ONLY / $APP_CODE" | bc 2>/dev/null || echo "?")

        echo -e "${CYAN}Expansion Analysis:${NC}"
        printf "  %-28s  %8s lines\n" "Your JS/JSX code:"     "$(format_num $APP_CODE)"
        printf "  %-28s  %8s lines\n" "Library dependencies:" "$(format_num $DEPS_ONLY)"
        printf "  %-28s  %8s lines\n" "Full expanded total:"  "$(format_num $FULL_CODE)"
        echo -e "  ${BOLD}──────────────────────────────────────────${NC}"
        echo -e "  ${MAGENTA}Expansion ratio:  ${BOLD}${TRUE_RATIO}x${NC}  ${DIM}(your code × leverage)${NC}"
        echo -e "  ${MAGENTA}Library leverage: ${BOLD}${LEVERAGE}x${NC}  ${DIM}(lines of libs per line of yours)${NC}"
    fi
    echo ""
fi

# ══════════════════════════════════════════════════════════════════════════════
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🎯 THE TRUTH ABOUT zquiz${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

echo -e "When someone asks ${BOLD}\"How big is zquiz?\"${NC}"
echo ""
echo -e "  Answer: ${GREEN}${BOLD}$(format_num $APP_CODE) lines of JS/JSX${NC} written by hand."
OTHER_LINES=$((HTML_CODE + JSON_CODE + MD_CODE + CSS_CODE))
echo -e "  ${DIM}(Plus $(format_num $OTHER_LINES) lines of HTML/JSON/CSS/docs)${NC}"
echo ""

echo -e "  What that code does:"
echo -e "    • Interactive quiz maker — build, edit, and save quizzes"
echo -e "    • Canvas drawing layer for freehand annotation per question"
echo -e "    • Play mode — present quiz to participants, track answers + score"
echo -e "    • Overlay UI — modals, settings panels, question editors"
echo -e "    • Zod schema validation on all quiz data structures"
echo -e "    • Vite-powered dev server with React Fast Refresh (HMR)"
echo -e "    • ESLint enforcing react-hooks + react-refresh rules"
echo ""

if [ "$CURRENT_STATE" = "EXPANDED" ] && [ "$FULL_CODE" != "0" ] 2>/dev/null; then
    echo -e "  When expanded with libraries: ${MAGENTA}${BOLD}$(format_num $FULL_CODE) total lines${NC}"
    echo -e "  ${DIM}($(format_num $DEPS_ONLY) lines of libraries riding on $(format_num $APP_CODE) lines of yours)${NC}"
    echo ""
    echo -e "${CYAN}  The leverage of modern development:${NC}"
    echo -e "${DIM}  You wrote ~$(format_num $APP_CODE) lines. You're wielding ~$(format_num $FULL_CODE) lines of capability.${NC}"
fi

echo ""

# ── npm scripts quick-ref ──────────────────────────────────────────────────────
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}⚡ NPM SCRIPTS REFERENCE${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

echo -e "  ${GREEN}npm run dev${NC}       Start Vite dev server  →  http://localhost:5173"
echo -e "  ${GREEN}npm run build${NC}     Production build       →  dist/"
echo -e "  ${GREEN}npm run preview${NC}   Preview built output   →  http://localhost:4173"
echo -e "  ${GREEN}npm run lint${NC}      Run ESLint across src/"
echo -e "  ${GREEN}npm test${NC}          Run test suite"
echo ""

# ── Dependency status ─────────────────────────────────────────────────────────
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📦 DEPENDENCY STATUS${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

check_dep() {
    local pkg="$1"
    local desc="$2"
    local kind="$3"   # "runtime" or "dev"
    if [ -d "node_modules/${pkg}" ]; then
        local ver=$(node -e "try{console.log(require('./node_modules/${pkg}/package.json').version)}catch(e){console.log('?')}" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC}  ${pkg}@${ver}  ${DIM}— ${desc} [${kind}]${NC}"
    else
        echo -e "  ${YELLOW}–${NC}  ${pkg}  ${DIM}— ${desc} [${kind}] — NOT INSTALLED${NC}"
    fi
}

echo -e "${CYAN}  Runtime:${NC}"
check_dep "react"               "UI framework"                   "runtime"
check_dep "react-dom"           "DOM renderer"                   "runtime"
check_dep "zod"                 "Schema validation"              "runtime"
check_dep "zod-validation-error" "Human-readable Zod errors"    "runtime"
echo ""
echo -e "${CYAN}  Dev / build:${NC}"
check_dep "vite"                          "Build tool + dev server"         "dev"
check_dep "@vitejs/plugin-react"          "Vite React plugin (HMR/JSX)"     "dev"
check_dep "eslint"                        "Linter"                          "dev"
check_dep "eslint-plugin-react-hooks"     "React hooks lint rules"          "dev"
check_dep "eslint-plugin-react-refresh"   "Fast refresh lint rules"         "dev"
echo ""

# ── Test status ───────────────────────────────────────────────────────────────
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🧪 TEST COVERAGE${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""

TEST_COUNT=$(grep -cE "(^test\(|^it\(|describe\()" src/quizmaker.test.js 2>/dev/null || echo "0")

echo -e "  Test file:  ${GREEN}${BOLD}src/quizmaker.test.js${NC}"
echo -e "  Tests found: ${GREEN}${BOLD}${TEST_COUNT}${NC}"
echo ""
echo -e "  ${DIM}Run tests:  npm test${NC}"
echo ""

# ── Debug mode ────────────────────────────────────────────────────────────────
if [ "$1" = "--debug" ]; then
    echo ""
    echo -e "${DIM}━━━ Debug Variables ━━━${NC}"
    echo -e "${DIM}JSX_CODE:        $JSX_CODE${NC}"
    echo -e "${DIM}JS_CODE:         $JS_CODE${NC}"
    echo -e "${DIM}APP_CODE:        $APP_CODE${NC}"
    echo -e "${DIM}CORE_CODE:       $CORE_CODE${NC}"
    echo -e "${DIM}CORE_FILES:      $CORE_FILES${NC}"
    echo -e "${DIM}FULL_CODE:       $FULL_CODE${NC}"
    echo -e "${DIM}FULL_FILES:      $FULL_FILES${NC}"
    echo -e "${DIM}DEPS_ONLY:       $DEPS_ONLY${NC}"
    echo -e "${DIM}TRUE_RATIO:      $TRUE_RATIO${NC}"
    echo -e "${DIM}LEVERAGE:        $LEVERAGE${NC}"
    echo -e "${DIM}NM_SIZE:         $NM_SIZE${NC}"
    echo -e "${DIM}NM_FILES:        $NM_FILES${NC}"
    echo -e "${DIM}TEST_COUNT:      $TEST_COUNT${NC}"
    echo ""
fi

echo -e "${BLUE}════════════════════════════════════════════════════════════════════════════${NC}"
echo ""
