# 🌸 Quillnest: Flower & Meadow — Implementation Plan & Roadmap

## 1. Executive Summary & Vision

**Quillnest** transforms the web annotation and highlight experience from clinical markers and boring list sidebars into a serene, organic **botanical garden / meadow ecosystem**:
- **Web Pages = Blooming Flowers**: Each web page is represented by a generative SVG flower.
- **Highlights = Petals**: Individual highlights form the radial petals around the flower eye, color-coded by the 4 highlighter tints (Yellow, Green, Blue, Pink).
- **Text Notes = Butterflies**: Sticky text notes appear as delicate animated butterflies hovering over the bloom.
- **Image Snippets = Lanterns**: Visual screen captures and snips stand as glowing lanterns nestled at the base of the stem.
- **Collections = Garden Beds**: Categories are cultivated soil plots where pages grow, re-orderable via drag-and-drop.
- **The Bubble = The Seedpod / Floating Action Orb**: A draggable edge-docked bubble that blooms into a 7-petal radial tool menu with smart obstacle-avoiding radial mathematics.
- **The Meadow = The Full Atmosphere**: An immersive glassmorphism sanctuary with real-time celestial sky cycles (Dawn, Day, Dusk, Night), parallax rolling hills, twinkling starfields, floating ambient pollen motes, and a mindfulness breathing pause ("Water the garden").

---

## 2. Architecture & System Design

```
+---------------------------------------------------------------------------------------+
|                                    CHROME BROWSER                                     |
|                                                                                       |
|  +--------------------+         +--------------------------------------------------+  |
|  |   Toolbar Icon     | ------> | Background Service Worker (background.js)        |  |
|  |     (Action)       |         | - Captures visible tab screenshots (images)      |  |
|  +--------------------+         | - Opens Settings / Meadow tab on request         |  |
|            |                    +--------------------------------------------------+  |
|            |                                             |                            |
|            v                                             v                            |
|  +---------------------------------------------------------------------------------+  |
|  | chrome.storage.local Data Layer                                                 |  |
|  | - highlighterSettings (colors, overlap, auto-fade, theme, skyMode)             |  |
|  | - gardenBeds (custom bed names, page assignments, ordering)                     |  |
|  | - pageAnnotations (highlights, text notes, image snips per URL)                |  |
|  | - journalEntries (chronological timeline of mark creation/deletion)            |  |
|  +---------------------------------------------------------------------------------+  |
|            ^                                             ^                            |
|            |                                             |                            |
|  +---------+-----------------------------------------+   |                            |
|  | Content Script Context (active web page)          |   |                            |
|  |                                                   |   |                            |
|  | +-----------------------------------------------+ |   |                            |
|  | | Custom Highlight API & Core Engines           | |   |                            |
|  | | - highlighter.js (range text highlighting)    | |   |                            |
|  | | - textTool.js   (floating sticky notes)       | |   |                            |
|  | | - imageTool.js  (area snip & canvas crops)    | |   |                            |
|  | +-----------------------------------------------+ |   |                            |
|  |                          |                        |   |                            |
|  |                          v                        |   |                            |
|  | +-----------------------------------------------+ |   |                            |
|  | | Shadow DOM Container (#quillnest-root)        | |   |                            |
|  | | - Draggable Spring Bubble (#b)                | |   |                            |
|  | | - Adaptive 7-Petal Radial Menu (#fl)          | |   |                            |
|  | | - Tooltips & Mode Status                      | |   |                            |
|  | | - Full Meadow In-Page Portal (#nest)          | |   |                            |
|  | |   (Circular clip-path reveal from bubble)     | |   |                            |
|  | +-----------------------------------------------+ |   |                            |
|  +---------------------------------------------------+   |                            |
|                                                          |                            |
|  +-------------------------------------------------------+--+                         |
|  | Standalone Full Tab Page (settings.html / meadow.html)   |                         |
|  | (Full-screen dedicated Meadow dashboard when opened from |                         |
|  | toolbar icon or options menu)                            |                         |
|  +----------------------------------------------------------+                         |
+---------------------------------------------------------------------------------------+
```

---

## 3. Data Schema & Model Specification

### 3.1 Garden Beds & Pages (`gardenBeds` & `pageLibrary`)
```typescript
interface GardenBed {
  id: string;             // e.g. "bed_1"
  name: string;           // e.g. "Cognition research", "Reading list", "Wild meadow"
  order: number;
  pageUrls: string[];     // Array of canonical page URLs assigned to this bed
}

interface PageFlowerData {
  url: string;            // Canonical page URL
  domain: string;         // e.g. "en.wikipedia.org"
  title: string;          // e.g. "Cuteness"
  bedId: string;          // Parent garden bed ID
  lastModified: number;   // Timestamp
  highlights: {
    id: string;
    text: string;
    colorIndex: number;   // 0: Yellow, 1: Green, 2: Blue, 3: Pink
    createdAt: number;
  }[];
  textNotesCount: number;
  imageNotesCount: number;
}
```

### 3.2 Journal Entry Log (`journalLog`)
```typescript
interface JournalEntry {
  id: string;
  timestamp: number;      // Epoch ms
  formattedTime: string;  // e.g. "Today · 14:02"
  action: 'Highlighted' | 'Text note' | 'Image note' | 'Erased';
  colorIndex: number;     // 0..3
  domain: string;         // e.g. "nature.com"
  snippet: string;        // Text snippet or note preview
  url: string;
}
```

### 3.3 Care & Preferences (`quillnestSettings`)
```typescript
interface QuillnestCareSettings {
  defaultColorIndex: number;  // 0: #ffe066, 1: #b7efc5, 2: #b8dcff, 3: #ffc2d1
  maxOverlapLayers: number;   // 1 to 4
  fadeWhileDragging: boolean; // Keep text readable while selecting
  darkTheme: boolean;         // Light vs Dark theme
  skyPhase: 'auto' | 'dawn' | 'day' | 'dusk' | 'night';
}
```

---

## 4. Chunked Implementation Roadmap

The implementation is broken down into **6 structured chunks**. Each chunk is self-contained, incrementally testable, and builds toward the full vision.

```
+-----------------------------------------------------------------------------+
|  Chunk 1: Styling Foundation, Theme Variables & Sky/Atmosphere Engine       |
+-----------------------------------------------------------------------------+
                                       │
                                       ▼
+-----------------------------------------------------------------------------+
|  Chunk 2: The Floating Bubble & Adaptive Radial Petal Palette               |
+-----------------------------------------------------------------------------+
                                       │
                                       ▼
+-----------------------------------------------------------------------------+
|  Chunk 3: Generative SVG Flowers & Interactive Meadow Garden Beds           |
+-----------------------------------------------------------------------------+
                                       │
                                       ▼
+-----------------------------------------------------------------------------+
|  Chunk 4: Flower Zoom Inspector & Bi-Directional Highlighting Matrix        |
+-----------------------------------------------------------------------------+
                                       │
                                       ▼
+-----------------------------------------------------------------------------+
|  Chunk 5: Auxiliary Meadow Sanctuary Views (Journal, Seeds, Care, Guide)    |
+-----------------------------------------------------------------------------+
                                       │
                                       ▼
+-----------------------------------------------------------------------------+
|  Chunk 6: Core Extension Wiring, chrome.storage Sync & Polish               |
+-----------------------------------------------------------------------------+
```

---

### 📦 CHUNK 1: Styling Foundation, Theme Variables & Sky/Atmosphere Engine
> **Goal**: Establish the core visual language, color tokens, responsive glassmorphism styles, dynamic celestial calculations, and particle motes.

#### Key Deliverables:
1. **Design Tokens & Theme CSS**:
   - Palette: Highlight colors (`#ffe066`, `#b7efc5`, `#b8dcff`, `#ffc2d1`), stem green (`--leaf: #3fa37a`), center eye (`--eye: #c9822b`), primary indigo (`--ind: #4f46e5`, `--ind2: #7c6cf5`), surface glass shades.
   - Light and dark theme tokens with `prefers-color-scheme` and `[data-theme="dark"]` overrides.
   - Spring curves (`--sp: cubic-bezier(.34, 1.56, .64, 1)`), custom shadows, and frosted blur filters.
2. **Atmosphere / Celestial Engine**:
   - Sky phases (`dawn`, `day`, `dusk`, `night`, `auto`).
   - Dynamic Sun/Moon positioning (`.orb`) following a sinusoidal celestial arc computed from local hour or sky phase override.
   - Night star generator generating 46 twinkling stars (`.star` with randomized coordinates and twinkle animations).
   - 3-tier parallax rolling hills SVG (`.hills`, `.h1`, `.h2`, `.h3`) reacting dynamically to pointer movement (`--px`, `--py`).
   - Rising pollen motes (`.motes`, `.mote`) with staggered animations, subtle drifting transforms, and color tints.
3. **Circular Clip-Path Portal Transition**:
   - Seamless `.nest` container transitioning from a single point at the bubble's center `circle(0 at var(--ox) var(--oy))` to `circle(150vmax)` upon activation.

---

### 📦 CHUNK 2: The Floating Bubble & Adaptive Radial Petal Palette
> **Goal**: Replace the legacy in-page floating menu with the draggable, spring-snapping Quillnest Bubble and its 7-petal blooming radial palette.

#### Key Deliverables:
1. **Draggable Spring Bubble (`#b`)**:
   - Dockable to screen perimeters (`left`, `right`, `top`, `bottom`) with drag tracking, pointer capture, and threshold detection (>5px movement triggers drag).
   - Smooth transform transitions, grab/grabbing cursor states, and subtle resting opacity (0.65) that blooms on hover/focus.
   - Morphing icon animation: Pen icon (`.pen`) smoothly rotates out while cross icon (`.x`) rotates in when open.
2. **Adaptive Radial Layout Math (`layout(cx, cy, W, H)`)**:
   - Screen collision check ensuring petals remain at least `M=8px` inside viewport boundaries.
   - Multi-tier layout algorithm:
     - Attempts single-ring configuration (`R=88..112px`).
     - If colliding with screen edge or corner, automatically pivots to two concentric rings (`R1=54..84px`, `R2=R1+44px`) with staggered petal sizes (36px inner / 44px outer).
     - Computes custom petal rotation angles `--r` and radial translation `--x`, `--y`.
3. **The 7 Action Petals**:
   - **0. Highlight** (Pen icon -> toggles active highlight mode)
   - **1. Text Note** (T icon -> places sticky text note on click)
   - **2. Image Snip** (Camera/Frame icon -> area selection capture)
   - **3. Eraser** (Eraser icon -> click to delete highlights/notes)
   - **4. Undo / Redo** (Quick history undo)
   - **5. Find** (Search highlights on the current page)
   - **6. Garden** (Flower icon -> triggers the Meadow overlay expansion)
4. **Interaction & Accessibility**:
   - Magnetic floating tooltip (`#tip`) showing action name positioned relative to active petal.
   - Keyboard navigation: `Enter`/`Space` to open bubble, `Arrow` keys to cycle through petals, `Escape` to close.
   - Outside pointer-down detection to auto-collapse.

---

### 📦 CHUNK 3: Generative SVG Flowers & Interactive Meadow Garden Beds
> **Goal**: Implement the heart of Quillnest: transforming annotated web pages into generative SVG flowers grouped into garden beds with live drag-and-drop.

#### Key Deliverables:
1. **Procedural SVG Flower Generator (`fl(highlights, textNotes, imageNotes)`)**:
   - **Stem & Leaves**: Organic curved stem (`M50 50 C48 80 52 100 50 128`) with leafy base in vibrant green (`--leaf`).
   - **Flower Eye**: Warm circular center disc (`cx=50`, `cy=42`, `r=9`, fill: `--eye`).
   - **Petal Blossom**: Dynamic radial ellipses rotated evenly around the center.
     - Petals represent individual highlights with corresponding color indices (`#ffe066`, `#b7efc5`, `#b8dcff`, `#ffc2d1`).
     - If fewer than 5 highlights exist, remaining slots display dashed "ghost" petals (`.pt.gh`).
     - Staggered blooming growth animation (`animation: grow .8s`).
   - **Butterflies (`.bfw`, `.bf`)**: Animated hovering white/pink butterfly elements representing sticky text notes (fluttering scaleX and translation drift).
   - **Lanterns**: Glowing golden rounded rectangles (`#ffd57a` with drop-shadow) standing beside the stem representing image notes.
2. **Garden Beds Grid (`#beds`)**:
   - Card layout representing collections (default: "Cognition research", "Reading list", "Wild meadow").
   - Inline editable bed titles (`contenteditable`, immediate update on input).
   - "＋ Plant a new bed" action button appending new garden beds dynamically.
   - Live page and annotation counters per bed.
3. **Drag & Drop Garden Reorganization**:
   - Flowers are draggable HTML5 elements (`draggable="true"`).
   - Visual drop-target indicator on beds (`.bed.over` dashed outline).
   - Dragging a flower from one bed to another updates its `bedId` in state and triggers a toast feedback ("Moved to [Bed Name]").

---

### 📦 CHUNK 4: Flower Zoom Inspector & Bi-Directional Highlighting Matrix
> **Goal**: Provide the detailed drill-down modal when inspecting a page flower, complete with interactive bi-directional petal highlighting.

#### Key Deliverables:
1. **Zoom Modal Dialog (`#zoom`, `#zc`)**:
   - Frosted glass modal with scale-in spring transition.
   - Left pane: Giant rendered SVG flower with animated sway and full petal detail.
   - Right pane: Page metadata (page title, domain, counts) and an ordered list of highlight snippets.
2. **Bi-Directional Petal-to-Text Hover Effect**:
   - Hovering over a snippet row in the list adds the `.hl` class to the exact corresponding petal on the SVG flower.
   - Visual emphasis: high-contrast dark outline (`stroke: var(--ink); stroke-width: 2.4`) instantly connecting the snippet to its petal position.
3. **Snippet Action Controls**:
   - **Copy Button**: Copies the highlight text snippet to clipboard via `navigator.clipboard.writeText` with toast confirmation ("Copied to clipboard").
   - **Delete Button**: Removes the highlight from the page's highlight array, re-renders the flower blossom in real-time, updates counts, and displays toast feedback.
4. **Meadow Search & Color Filtering**:
   - Search input (`#q`): Live filtering across domain names, page titles, and highlight text snippets. Non-matching flowers fade gracefully (`.gf.dim`).
   - Color filter pills (`#cds`): Clicking a color pill (Yellow, Green, Blue, Pink) filters petal visibility across all flowers via `data-fc="[colorIndex]"`.
   - Layout switcher (`#lay`): Instant toggle between visual Meadow grid and compact List mode (`data-lay="g"` vs `data-lay="l"`).

---

### 📦 CHUNK 5: Auxiliary Meadow Sanctuary Views (Journal, Seeds, Care, Guide)
> **Goal**: Complete the comprehensive sanctuary experience with the bottom Dock tabs: Journal, Seeds, Care, and Guide.

#### Key Deliverables:
1. **Bottom Glass Navigation Dock (`#dock`)**:
   - Floating pill with 5 organic icons (`✿ Meadow`, `❀ Journal`, `❁ Seeds`, `✾ Care`, `❃ Guide`).
   - Active tab elevation with colored pill bounce (`transform: translateY(-8px)`).
2. **Journal View (`#vj`)**:
   - Botanical branch timeline with a vertical gradient leaf stem.
   - Chronological cards showing:
     - Relative/formatted timestamp (e.g. "Today · 14:02", "Yesterday · 18:30").
     - Event badge with color dot (Highlighted, Text note, Image note, Erased).
     - Target domain and quote snippet.
3. **Seeds View (`#vs` - Import / Export / Maintenance)**:
   - Export buttons:
     - `.quillnest` seed packet (full JSON export of beds, highlights, notes, and care settings).
     - PDF report generation.
     - Self-contained HTML snapshot.
   - Import Dropzone: Drag-and-drop or click to import `.quillnest` file, restoring garden beds.
   - "Pull up the garden" (Clear all with double-click confirmation button to prevent accidental data loss).
4. **Care View (`#vc` - Settings & Mindfulness)**:
   - Default highlight color picker (4 color dots).
   - Overlap layers slider (1 to 4 with live indicator).
   - "Fade while dragging" toggle switch.
   - "Dark theme" toggle switch.
   - Sky mode selector (Auto, Dawn, Day, Dusk, Night buttons).
   - **"Water the garden" Breathing Break**: 2-minute guided mindfulness timer cycling between "Breathe in…", "Breathe out…", and "Garden watered. Nice break."
5. **Guide View (`#vh`)**:
   - Card deck explaining the Bubble, Highlighter, Text/Image notes, and Keyboard shortcuts.

---

### 📦 CHUNK 6: Core Extension Wiring, chrome.storage Sync & Polish
> **Goal**: Wire the UI cleanly into the extension background worker, content script Shadow DOM, and options page.

#### Key Deliverables:
1. **Content Script Integration (`scripts/content.js`)**:
   - Mount the Quillnest bubble and in-page meadow portal inside the isolated Shadow DOM to avoid host page CSS pollution.
   - Wire petal clicks directly to `HighliteHighlighter`, `HighliteTextTool`, and `HighliteImageTool`.
2. **Options / Tab Page Replacement (`settings.html` & `scripts/settings.js`)**:
   - Transform `settings.html` into the full-screen standalone Quillnest Meadow, preserving options functionality while delivering the serene aesthetic.
3. **Background Worker Synchronization (`scripts/background.js`)**:
   - Update extension action (toolbar icon) click to open the full Meadow tab or signal content script to open in-page meadow.
   - Handle area screenshot capture messaging for the image tool.
4. **Storage Persistence**:
   - Sync all bed edits, highlight deletions, and care preferences with `chrome.storage.local`.
   - Provide automatic data migration for any existing user highlights.
5. **Accessibility & Reduced Motion**:
   - `@media (prefers-reduced-motion: reduce)` disabling non-essential sway, twinkle, and clip-path transitions.
   - Full keyboard accessibility and ARIA tags (`aria-label`, `aria-expanded`, `inert` management on modal).

---

## 5. Chunk-by-Chunk To-Do Checklist

### Chunk 1: Foundation, Tokens & Atmosphere Engine
- [x] Create `quillnest.css` (or module) containing all design tokens, light/dark variables, and glassmorphism definitions.
- [x] Implement celestial sky calculation function `sky(phase)` handling sinusoidal Sun/Moon position.
- [x] Implement night sky starfield generator (46 twinkling stars).
- [x] Implement 3-layer parallax hills with pointer tracking (`--px`, `--py`).
- [x] Implement rising pollen motes particle system (`.motes`, `.mote`).
- [x] Implement circular clip-path reveal logic (`.nest.open` from bubble origin).

### Chunk 2: Floating Bubble & Radial Petal Bloom
- [x] Build the draggable bubble button (`#b`) with pointer capture and edge-snapping physics (`left`, `right`, `top`, `bottom`).
- [x] Implement SVG morphing icon (Pen ↔ Close X) with spring animation.
- [x] Implement mathematical radial layout algorithm `layout(cx, cy, W, H)` with collision detection and two-ring fallback.
- [x] Create the 7 action petals with custom SVG icons and spring deployment delays.
- [x] Wire petal click handlers (Highlight, Text, Image, Eraser, Undo, Find, Garden).
- [x] Implement magnetic hover/focus tooltip (`#tip`).
- [x] Implement keyboard navigation (Enter/Space, Arrow keys, Escape).

### Chunk 3: Generative SVG Flowers & Garden Beds
- [x] Implement `fl(highlights, textNotes, imageNotes)` procedural SVG generator (stem, leaves, eye, petals, butterflies, lanterns).
- [x] Implement SVG highlight grow animations and petal ghosting (`.pt.gh`).
- [x] Implement Garden Beds container (`#beds`) rendering beds and page flower buttons (`.gf`).
- [x] Implement inline bed title editing (`contenteditable` on `h3[data-b]`).
- [x] Implement "＋ Plant a new bed" button with auto-focus on new bed name.
- [x] Implement HTML5 drag-and-drop between garden beds with `.bed.over` styling and state updates.

### Chunk 4: Flower Zoom Inspector & Bi-Directional Highlighting
- [x] Build the `#zoom` modal overlay and `#zc` content container.
- [x] Implement `zoom(pageIndex)` rendering large SVG flower, metadata, and highlight snippet rows.
- [x] Implement bi-directional pointer hover highlighting (`.pt.hl` when snippet row is hovered).
- [x] Implement snippet Copy action (`navigator.clipboard`) with toast feedback.
- [x] Implement snippet Delete action with real-time flower re-rendering.
- [x] Implement search filtering (`#q`) dimming non-matching flower elements.
- [x] Implement highlight color filter pills (`#cds` with `data-fc`).
- [x] Implement Meadow grid vs List view segmented control (`#lay`).

### Chunk 5: Auxiliary Views (Journal, Seeds, Care, Guide)
- [x] Build bottom navigation dock (`#dock`) with active tab bounce.
- [x] Implement Journal timeline view (`#vj`) with botanical stem line and chronological events.
- [x] Implement Seeds view (`#vs`): JSON export, PDF report trigger, HTML snapshot, and dropzone import.
- [x] Implement double-click confirmed "Pull up the garden" clear action (`#clr`).
- [x] Implement Care settings (`#vc`): default color selector, overlap slider, auto-fade toggle, dark mode toggle.
- [x] Implement sky phase preset selector buttons (Auto, Dawn, Day, Dusk, Night).
- [x] Implement "Water the garden" guided breathing break timer (`#wb`, `#bl`).
- [x] Implement Guide view (`#vh`) with visual documentation cards.
- [x] Implement toast notification utility (`toast(message)`).

### Chunk 6: Extension Integration & Storage Persistence
- [x] Integrate Quillnest components into `scripts/content.js` within isolated Shadow DOM.
- [x] Connect petal actions to existing `HighliteHighlighter`, `HighliteTextTool`, and `HighliteImageTool` APIs.
- [x] Update `settings.html` and `scripts/settings.js` to host the full standalone Meadow dashboard.
- [x] Wire `scripts/background.js` to open the Meadow page on extension icon click.
- [x] Bind state mutations to `chrome.storage.local` with backwards-compatible schema migration.
- [x] Verify accessibility, reduced-motion compliance, and cross-origin compatibility.
- [x] Perform comprehensive end-to-end testing across various web pages.
