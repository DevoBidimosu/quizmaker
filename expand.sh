#!/usr/bin/env zsh

# zquiz - Project Expansion Script
# Creates node_modules and installs ALL JS/Node dependencies

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}🚀 Expanding zquiz Project${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""

# ── Guard: already expanded? ──────────────────────────────────────────────────
if [ -d "node_modules" ]; then
    echo -e "${YELLOW}⚠️  Project is already EXPANDED${NC}"
    echo ""
    echo "node_modules/ already exists."
    echo ""

    CURRENT_FILES=$(find . -type f \
        -not -path "*/node_modules/*" \
        -not -path "*/.git/*" \
        -not -path "*/dist/*" \
        2>/dev/null | wc -l)

    CURRENT_SRC=$(find src -type f 2>/dev/null | wc -l)

    echo -e "${CYAN}Current state:${NC}"
    echo -e "  Source files: ${GREEN}${CURRENT_SRC}${NC}"
    echo -e "  Total files (excl. node_modules): ${GREEN}${CURRENT_FILES}${NC}"
    echo ""
    echo "Next steps:"
    echo "  1. Dev server:    npm run dev"
    echo "  2. Build:         npm run build"
    echo "  3. Preview build: npm run preview"
    echo "  4. Lint:          npm run lint"
    echo "  5. Tests:         npm test"
    echo ""
    echo "To retract: ./retract.sh"
    exit 0
fi

# ── Sanity check ──────────────────────────────────────────────────────────────
if [ ! -f "package.json" ]; then
    echo -e "${RED}✗ package.json not found.${NC}"
    echo "  Are you in the zquiz project root? Expected layout:"
    echo "    src/          ← React source"
    echo "    public/"
    echo "    package.json"
    echo "    vite.config.js"
    exit 1
fi

if [ ! -d "src" ]; then
    echo -e "${RED}✗ src/ directory not found.${NC}"
    echo "  Are you in the zquiz project root?"
    exit 1
fi

# ── Initial stats (retracted state) ──────────────────────────────────────────
echo -e "${YELLOW}📊 Initial state (RETRACTED — core source only):${NC}"

INITIAL_FILES=$(find . -type f \
    -not -path "*/node_modules/*" \
    -not -path "*/.git/*" \
    -not -path "*/dist/*" \
    2>/dev/null | wc -l)

INITIAL_SRC=$(find src -type f 2>/dev/null | wc -l)
INITIAL_JSX=$(find src -name "*.jsx" -o -name "*.js" 2>/dev/null | wc -l)
INITIAL_LINES=$(find src -type f \( -name "*.jsx" -o -name "*.js" \) \
    -exec wc -l {} + 2>/dev/null | tail -n 1 | awk '{print $1}')

echo -e "  Source files: ${GREEN}${INITIAL_SRC}${NC}"
echo -e "  JS/JSX files: ${GREEN}${INITIAL_JSX}${NC}"
echo -e "  Source lines: ${GREEN}${INITIAL_LINES}${NC}"
echo -e "  Total files:  ${GREEN}${INITIAL_FILES}${NC}"
echo ""

# ── Install node_modules ──────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Node.js Dependencies ━━━${NC}"

if ! command -v node &>/dev/null; then
    echo -e "${RED}✗ node not found. Install Node.js first.${NC}"
    exit 1
fi

if ! command -v npm &>/dev/null; then
    echo -e "${RED}✗ npm not found. Install npm first.${NC}"
    exit 1
fi

echo "  Node: $(node --version)"
echo "  npm:  $(npm --version)"
echo ""

echo "📦 Installing dependencies from package.json..."
npm install

echo -e "${GREEN}✓ All dependencies installed${NC}"
echo ""

# ── Verify key packages ───────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Verifying Core Packages ━━━${NC}"

check_pkg() {
    local pkg="$1"
    local desc="$2"
    if [ -d "node_modules/${pkg}" ]; then
        local ver=$(node -e "try{console.log(require('./node_modules/${pkg}/package.json').version)}catch(e){console.log('?')}" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} ${pkg}@${ver} — ${desc}"
    else
        echo -e "  ${RED}✗${NC} ${pkg} — ${desc} — MISSING"
    fi
}

check_pkg "react"         "UI framework"
check_pkg "react-dom"     "DOM rendering"
check_pkg "vite"          "Build tool / dev server"
check_pkg "eslint"        "Linter"
check_pkg "zod"           "Schema validation"

echo ""
echo -e "${CYAN}  Dev / tooling packages:${NC}"
check_pkg "@vitejs/plugin-react" "Vite React plugin"
check_pkg "eslint-plugin-react-hooks" "React hooks lint rules"
check_pkg "eslint-plugin-react-refresh" "Fast refresh lint rules"

echo ""

# ── Verify Vite config ────────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Verifying Project Config ━━━${NC}"

for f in "vite.config.js" "eslint.config.js" "index.html"; do
    if [ -f "$f" ]; then
        echo -e "  ${GREEN}✓${NC} $f"
    else
        echo -e "  ${YELLOW}–${NC} $f (not found)"
    fi
done

echo ""

# ── Verify src files ──────────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Verifying Source Files ━━━${NC}"

SRC_FILES=(
    "src/main.jsx"
    "src/QuizMaker.jsx"
    "src/quizmaker-canvas.jsx"
    "src/quizmaker-data.js"
    "src/quizmaker-overlays.jsx"
    "src/quizmaker-play.jsx"
    "src/quizmaker.test.js"
)

MISSING_SRC=0
for f in "${SRC_FILES[@]}"; do
    if [ -f "$f" ]; then
        LINES=$(wc -l < "$f" 2>/dev/null)
        echo -e "  ${GREEN}✓${NC} ${f}  (${LINES} lines)"
    else
        echo -e "  ${RED}✗${NC} ${f} — NOT FOUND"
        MISSING_SRC=$((MISSING_SRC + 1))
    fi
done

echo ""

if [ "$MISSING_SRC" -gt 0 ]; then
    echo -e "${RED}⚠️  ${MISSING_SRC} source file(s) missing.${NC}"
else
    echo -e "${GREEN}✓ All source files present${NC}"
fi

echo ""

# ── Quick build check ─────────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Quick Lint Check ━━━${NC}"

if npm run lint --silent 2>/dev/null; then
    echo -e "  ${GREEN}✓${NC} Lint passed"
else
    echo -e "  ${YELLOW}–${NC} Lint reported issues (run: npm run lint)"
fi

echo ""

# ── Final stats ───────────────────────────────────────────────────────────────
FINAL_FILES=$(find . -type f \
    -not -path "*/.git/*" \
    -not -path "*/dist/*" \
    2>/dev/null | wc -l)

NM_FILES=$(find node_modules -type f 2>/dev/null | wc -l)
NM_SIZE=$(du -sh node_modules 2>/dev/null | awk '{print $1}')

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ zquiz EXPANDED Successfully${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""

echo -e "${YELLOW}📊 Final state (EXPANDED):${NC}"
echo -e "  Source files:        ${GREEN}${INITIAL_SRC}${NC}"
echo -e "  node_modules files:  ${GREEN}${NM_FILES}${NC}"
echo -e "  node_modules size:   ${GREEN}${NM_SIZE}${NC}"
echo -e "  Total files:         ${GREEN}${FINAL_FILES}${NC}"
echo ""

if [ -n "$INITIAL_FILES" ] && [ "$INITIAL_FILES" -gt 0 ] 2>/dev/null; then
    ADDED=$((FINAL_FILES - INITIAL_FILES))
    if [ "$ADDED" -gt 0 ]; then
        RATIO=$(echo "scale=1; $FINAL_FILES / $INITIAL_FILES" | bc 2>/dev/null || echo "?")
        echo -e "${YELLOW}📈 Expansion Analysis:${NC}"
        echo -e "  Files added:     ${GREEN}${ADDED}${NC}"
        echo -e "  Expansion ratio: ${GREEN}${RATIO}x${NC}"
        echo ""
    fi
fi

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""
echo "Next steps:"
echo "  1. Dev server:    npm run dev"
echo "  2. Build:         npm run build"
echo "  3. Preview build: npm run preview"
echo "  4. Lint:          npm run lint"
echo "  5. Tests:         npm test"
echo ""
echo "To retract: ./retract.sh"
echo ""
