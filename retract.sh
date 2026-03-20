#!/usr/bin/env zsh

# zquiz - Project Retraction Script
# Removes node_modules and build artifacts — leaves source code intact

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📉 Retracting zquiz Project${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""

# ── Detect what's present ─────────────────────────────────────────────────────
HAS_DEPENDENCIES=false
TOTAL_TO_REMOVE=0

HAS_NM=false
HAS_DIST=false
HAS_CACHE=false

if [ -d "node_modules" ]; then
    HAS_NM=true
    HAS_DEPENDENCIES=true
fi
if [ -d "dist" ]; then
    HAS_DIST=true
    HAS_DEPENDENCIES=true
fi
if [ -d ".vite" ] || [ -d "node_modules/.cache" ]; then
    HAS_CACHE=true
    HAS_DEPENDENCIES=true
fi

# ── Guard: already retracted? ─────────────────────────────────────────────────
if [ "$HAS_DEPENDENCIES" = false ]; then
    echo -e "${YELLOW}⚠️  Project is already RETRACTED${NC}"
    echo ""
    echo "No dependencies or build artifacts found."
    echo ""

    CURRENT_FILES=$(find . -type f \
        -not -path "*/.git/*" \
        2>/dev/null | wc -l)
    CURRENT_SRC=$(find src -type f 2>/dev/null | wc -l)

    echo -e "${CYAN}Current state (core only):${NC}"
    echo -e "  Source files: ${GREEN}${CURRENT_SRC}${NC}"
    echo -e "  Total files:  ${GREEN}${CURRENT_FILES}${NC}"
    echo ""
    echo "To expand: ./expand.sh"
    exit 0
fi

# ── Capture EXPANDED stats before removal ────────────────────────────────────
echo -e "${YELLOW}📊 Current state (EXPANDED — with dependencies):${NC}"

INITIAL_FILES=$(find . -type f \
    -not -path "*/.git/*" \
    2>/dev/null | wc -l)

INITIAL_SRC=$(find src -type f 2>/dev/null | wc -l)

echo -e "  Source files: ${GREEN}${INITIAL_SRC}${NC}"
echo -e "  Total files:  ${GREEN}${INITIAL_FILES}${NC}"
echo ""

# ── Show what will be removed ─────────────────────────────────────────────────
echo -e "${YELLOW}📦 About to remove:${NC}"

if [ "$HAS_NM" = true ]; then
    NM_SIZE=$(du -sh node_modules 2>/dev/null | awk '{print $1}')
    NM_FILES=$(find node_modules -type f 2>/dev/null | wc -l)
    echo -e "  • node_modules/   ${CYAN}${NM_SIZE}${NC}  (${NM_FILES} files)"
    TOTAL_TO_REMOVE=$((TOTAL_TO_REMOVE + NM_FILES))
fi

if [ "$HAS_DIST" = true ]; then
    DIST_SIZE=$(du -sh dist 2>/dev/null | awk '{print $1}')
    DIST_FILES=$(find dist -type f 2>/dev/null | wc -l)
    echo -e "  • dist/           ${CYAN}${DIST_SIZE}${NC}  (${DIST_FILES} files)  ← build output"
    TOTAL_TO_REMOVE=$((TOTAL_TO_REMOVE + DIST_FILES))
fi

if [ "$HAS_CACHE" = true ]; then
    echo -e "  • .vite/          Vite cache"
fi

echo -e "  ${BOLD}Total to remove: ~${TOTAL_TO_REMOVE} files${NC}"
echo ""
echo -e "  ${CYAN}Note: src/, public/, package.json, vite.config.js are preserved${NC}"
echo ""

# ── Remove node_modules ────────────────────────────────────────────────────────
if [ "$HAS_NM" = true ]; then
    echo -e "${YELLOW}━━━ Node Modules ━━━${NC}"
    NM_SIZE=$(du -sh node_modules 2>/dev/null | awk '{print $1}')
    echo "🗑️  Removing node_modules/ ..."
    rm -rf node_modules
    echo -e "${GREEN}✓ Removed node_modules/ ${NC}(was ${NM_SIZE})"
    echo ""
fi

# ── Remove build artifacts ────────────────────────────────────────────────────
echo -e "${YELLOW}━━━ Cleaning Build Artifacts ━━━${NC}"
CLEANED=0

if [ "$HAS_DIST" = true ]; then
    rm -rf dist
    echo -e "${GREEN}✓ Removed dist/${NC}"
    CLEANED=$((CLEANED + 1))
fi

if [ -d ".vite" ]; then
    rm -rf .vite
    echo -e "${GREEN}✓ Removed .vite/ cache${NC}"
    CLEANED=$((CLEANED + 1))
fi

# npm cache leftovers
if find . -name ".eslintcache" -not -path "*/node_modules/*" 2>/dev/null | grep -q .; then
    find . -name ".eslintcache" -not -path "*/node_modules/*" -delete 2>/dev/null || true
    echo -e "${GREEN}✓ Removed .eslintcache${NC}"
    CLEANED=$((CLEANED + 1))
fi

if [ "$CLEANED" -eq 0 ] && [ "$HAS_NM" = false ]; then
    echo -e "${YELLOW}–  No build artifacts found${NC}"
fi

echo ""

# ── Final stats (retracted state) ────────────────────────────────────────────
FINAL_FILES=$(find . -type f \
    -not -path "*/node_modules/*" \
    -not -path "*/.git/*" \
    -not -path "*/dist/*" \
    2>/dev/null | wc -l)

FINAL_SRC=$(find src -type f 2>/dev/null | wc -l)
FINAL_JSX=$(find src -name "*.jsx" -o -name "*.js" 2>/dev/null | wc -l)

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ zquiz RETRACTED Successfully${NC}"
echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""

echo -e "${CYAN}📊 Final state (RETRACTED — core source only):${NC}"
echo -e "  Source files: ${GREEN}${FINAL_SRC}${NC}"
echo -e "  JS/JSX files: ${GREEN}${FINAL_JSX}${NC}"
echo -e "  Total files:  ${GREEN}${FINAL_FILES}${NC}"
echo ""

# Reduction analysis
if [ -n "$INITIAL_FILES" ] && [ -n "$FINAL_FILES" ] && [ "$INITIAL_FILES" -gt 0 ] 2>/dev/null; then
    REMOVED=$((INITIAL_FILES - FINAL_FILES))
    if [ "$REMOVED" -gt 0 ]; then
        PERCENT=$(echo "scale=1; ($REMOVED * 100) / $INITIAL_FILES" | bc 2>/dev/null || echo "?")
        RATIO=$(echo "scale=1; $INITIAL_FILES / $FINAL_FILES" | bc 2>/dev/null || echo "?")
        echo -e "${YELLOW}📉 Reduction Analysis:${NC}"
        echo -e "  Files removed:  ${GREEN}${REMOVED}${NC}"
        echo -e "  Size reduction: ${GREEN}${PERCENT}%${NC}"
        echo -e "  Compression:    ${GREEN}${RATIO}x smaller${NC}"
        echo ""
    fi
fi

echo -e "${BLUE}════════════════════════════════════════════════════════════════${NC}"
echo ""
echo "Project is now RETRACTED — core source only."
echo ""
echo "Core files preserved:"
echo "  src/"
echo "    main.jsx                ← React entry point"
echo "    QuizMaker.jsx           ← Main QuizMaker component"
echo "    quizmaker-canvas.jsx    ← Canvas drawing layer"
echo "    quizmaker-data.js       ← Quiz data / state logic"
echo "    quizmaker-overlays.jsx  ← UI overlay components"
echo "    quizmaker-play.jsx      ← Play/quiz mode component"
echo "    quizmaker.test.js       ← Tests"
echo "    assets/                 ← Static assets"
echo "  public/"
echo "    vite.svg                ← Favicon / public assets"
echo "  index.html"
echo "  vite.config.js"
echo "  eslint.config.js"
echo "  package.json"
echo "  package-lock.json"
echo ""
echo "To expand again: ./expand.sh"
echo ""
