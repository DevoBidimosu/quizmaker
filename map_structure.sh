#!/usr/bin/env zsh

# zquiz - Project Structure Mapper
# Generates a comprehensive PROJECT_MAP.txt describing every module

OUTPUT_FILE="PROJECT_MAP.txt"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

# Colors (terminal only)
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}Generating zquiz structure map...${NC}"

# ── Dynamic codebase stats ────────────────────────────────────────────────────
JS_FILES_COUNT=$(find src -type f \( -name "*.js" -o -name "*.jsx" \) 2>/dev/null | wc -l | tr -d ' ')

JS_LINE_COUNT=$(find src -type f \( -name "*.js" -o -name "*.jsx" \) \
    -exec wc -l {} + 2>/dev/null | tail -n 1 | awk '{print $1}')
[ -z "$JS_LINE_COUNT" ] && JS_LINE_COUNT="unknown"

JS_LINE_COUNT_FMT=$(echo "$JS_LINE_COUNT" | sed ':a;s/\B[0-9]\{3\}\>/,&/;ta')

# Package version from package.json
PKG_VERSION=$(node -e "console.log(require('./package.json').version)" 2>/dev/null || echo "?")
PKG_NAME=$(node -e "console.log(require('./package.json').name)" 2>/dev/null || echo "zquiz")

# ── Header ────────────────────────────────────────────────────────────────────
cat > "$OUTPUT_FILE" << EOF
================================================================================
zquiz — PROJECT STRUCTURE MAP
Generated: $DATE
================================================================================

zquiz is a React-based interactive quiz maker and player built with Vite.
Features a canvas drawing layer, quiz play mode, overlay components, and
schema-validated quiz data powered by Zod.

Package:     ${PKG_NAME} ${PKG_VERSION}
Entry point: src/main.jsx → <QuizMaker />
Codebase:    ${JS_LINE_COUNT_FMT} lines of JS/JSX (${JS_FILES_COUNT} files)
Build tool:  Vite + @vitejs/plugin-react
Linter:      ESLint (eslint-plugin-react-hooks, eslint-plugin-react-refresh)

================================================================================
FULL PROJECT TREE (core source only — no node_modules / dist)
================================================================================

EOF

tree -I 'node_modules|dist|.vite|*.pyc|.git' \
    --dirsfirst -a >> "$OUTPUT_FILE" 2>/dev/null || \
    find . -not -path "*/node_modules/*" -not -path "*/.git/*" \
           -not -path "*/dist/*" \
           | sort >> "$OUTPUT_FILE"

cat >> "$OUTPUT_FILE" << 'EOF'

================================================================================
MODULE REFERENCE — WHAT EACH FILE DOES
================================================================================

ROOT
────
  index.html              ← HTML shell — mounts <div id="root">, loads main.jsx
  vite.config.js          ← Vite config — React plugin, dev server settings
  eslint.config.js        ← ESLint flat config — react-hooks + react-refresh rules
  package.json            ← Dependencies, scripts (dev / build / preview / lint / test)
  package-lock.json       ← Locked dependency tree

SRC/
────
  main.jsx                ← React entry point
                             • Creates root, renders <QuizMaker /> into #root
                             • Top-level error boundary / StrictMode wrapper

  QuizMaker.jsx           ← Main application component
                             • Owns top-level quiz state (questions, current mode)
                             • Orchestrates between edit mode and play mode
                             • Routes to <QuizMakerPlay /> or editor UI
                             • Passes handlers down to canvas + overlay children

  quizmaker-canvas.jsx    ← Canvas drawing layer
                             • HTML5 <canvas> for freehand drawing / annotation
                             • Draw, erase, clear operations
                             • May handle image/background rendering per question

  quizmaker-data.js       ← Quiz data logic and schema
                             • Quiz structure definitions (questions, answers, types)
                             • Zod schemas for validation
                             • Data helpers: create, update, validate quiz objects
                             • Default quiz templates / seed data

  quizmaker-overlays.jsx  ← UI overlay components
                             • Modal dialogs, tooltips, popovers
                             • Settings panels, question editors
                             • Rendered above canvas layer via portals or z-index

  quizmaker-play.jsx      ← Play / quiz-taking mode
                             • Renders quiz to the participant
                             • Tracks answers, progress, score
                             • Shows results / feedback at end

  quizmaker.test.js       ← Test suite
                             • Unit tests for data logic and component behaviour
                             • Uses Vite's test runner or Vitest

  assets/                 ← Static assets imported by components
                             (SVGs, images, fonts bundled by Vite)

PUBLIC/
───────
  vite.svg                ← Default favicon / public static assets
                             (served as-is, not bundled through Vite)

EOF

# ── Dependency map ────────────────────────────────────────────────────────────
cat >> "$OUTPUT_FILE" << 'EOF'
================================================================================
DEPENDENCY MAP
================================================================================

  Runtime dependencies
  ────────────────────
  react                   UI component framework
  react-dom               DOM renderer for React
  zod                     Schema validation for quiz data structures
  zod-validation-error    Human-readable Zod error messages

  Dev / build dependencies
  ────────────────────────
  vite                    Dev server + production bundler (Rollup-based)
  @vitejs/plugin-react    Vite plugin: JSX transform + React Fast Refresh
  eslint                  Static analysis / linting
  eslint-plugin-react-hooks    Enforces Rules of Hooks
  eslint-plugin-react-refresh  Ensures components are Fast-Refresh-compatible

  Build output
  ────────────
  dist/                   Production build output (npm run build)
    index.html            Hashed asset references
    assets/               Bundled + minified JS, CSS, assets

EOF

# ── Scripts reference ─────────────────────────────────────────────────────────
cat >> "$OUTPUT_FILE" << 'EOF'
================================================================================
NPM SCRIPTS REFERENCE
================================================================================

  npm run dev       Start Vite dev server (HMR, http://localhost:5173)
  npm run build     Production build → dist/
  npm run preview   Serve dist/ locally for preview
  npm run lint      Run ESLint across src/
  npm test          Run test suite (quizmaker.test.js)

EOF

# ── Statistics ────────────────────────────────────────────────────────────────
echo "" >> "$OUTPUT_FILE"
echo "================================================================================" >> "$OUTPUT_FILE"
echo "FILE STATISTICS" >> "$OUTPUT_FILE"
echo "================================================================================" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

printf "  %-35s %6s files\n" "Total JS/JSX source files:" "$JS_FILES_COUNT" >> "$OUTPUT_FILE"
printf "  %-35s %6s lines\n" "Total JS/JSX source lines:" "$JS_LINE_COUNT" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

echo "  Per-file line counts:" >> "$OUTPUT_FILE"

for f in \
    "src/main.jsx" \
    "src/QuizMaker.jsx" \
    "src/quizmaker-canvas.jsx" \
    "src/quizmaker-data.js" \
    "src/quizmaker-overlays.jsx" \
    "src/quizmaker-play.jsx" \
    "src/quizmaker.test.js" \
    "index.html" \
    "vite.config.js" \
    "eslint.config.js" \
    "package.json"; do
    if [ -f "$f" ]; then
        LINES=$(wc -l < "$f" 2>/dev/null || echo "0")
        printf "    %-42s %5s lines\n" "$f" "$LINES" >> "$OUTPUT_FILE"
    fi
done

echo "" >> "$OUTPUT_FILE"

TEST_COUNT=$(grep -c "test\|it(" src/quizmaker.test.js 2>/dev/null || echo "0")
echo "  Test count: ${TEST_COUNT} tests (src/quizmaker.test.js)" >> "$OUTPUT_FILE"

echo "" >> "$OUTPUT_FILE"
echo "================================================================================" >> "$OUTPUT_FILE"
echo "End of zquiz PROJECT_MAP.txt" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# ── Terminal summary ──────────────────────────────────────────────────────────
echo -e "${GREEN}✓ Structure map written to: ${OUTPUT_FILE}${NC}"
echo ""
echo -e "${CYAN}Summary:${NC}"
echo -e "  JS/JSX source files: ${GREEN}${JS_FILES_COUNT}${NC}"
echo -e "  JS/JSX source lines: ${GREEN}${JS_LINE_COUNT}${NC}"
echo -e "  Version:             ${GREEN}${PKG_VERSION}${NC}"
echo ""
echo "  Source files:"
for f in src/*.jsx src/*.js; do
    [ -f "$f" ] || continue
    LINES=$(wc -l < "$f" 2>/dev/null)
    printf "    %-40s %s lines\n" "$f" "$LINES"
done
echo ""
