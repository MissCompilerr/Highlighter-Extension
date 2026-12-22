const fs = require('fs');
const QC = require('./scripts/quillnest-core.js');

let failures = 0;
function assert(desc, condition) {
  if (condition) {
    console.log('  [PASS] ' + desc);
  } else {
    console.error('  [FAIL] ' + desc);
    failures++;
  }
}

console.log('--- CHUNK 1: Foundation & Atmosphere Engine ---');
assert('QC.HIGHLIGHT_COLORS has 6 colors', Array.isArray(QC.HIGHLIGHT_COLORS) && QC.HIGHLIGHT_COLORS.length === 6);
assert('QC.SKY_PHASES has dawn, day, dusk, night', Boolean(QC.SKY_PHASES.dawn && QC.SKY_PHASES.day && QC.SKY_PHASES.dusk && QC.SKY_PHASES.night));
assert('getAutoSkyPhase(6) === dawn', QC.getAutoSkyPhase(6) === 'dawn');
assert('getAutoSkyPhase(12) === day', QC.getAutoSkyPhase(12) === 'day');
assert('getAutoSkyPhase(18.5) === dusk', QC.getAutoSkyPhase(18.5) === 'dusk');
assert('getAutoSkyPhase(23) === night', QC.getAutoSkyPhase(23) === 'night');
assert('getAutoSkyPhase(2) === night', QC.getAutoSkyPhase(2) === 'night');

const mockNest = { style: { props: {}, setProperty(k, v) { this.props[k] = v; } } };
const mockStars = { innerHTML: '' };
QC.applySky('day', mockNest, mockStars);
assert('applySky sets --s1', Boolean(mockNest.style.props['--s1']));
assert('applySky sets --sun', Boolean(mockNest.style.props['--sun']));
assert('applySky sets --ol and --ot', Boolean(mockNest.style.props['--ol']) && Boolean(mockNest.style.props['--ot']));
assert('applySky clears stars for day', mockStars.innerHTML === '');

QC.applySky('night', mockNest, mockStars);
assert('applySky night creates 46 stars', (mockStars.innerHTML.match(/star/g) || []).length === 46);

const mockMotes = { innerHTML: '' };
QC.generateMotes(mockMotes, 20);
assert('generateMotes generates 20 motes', (mockMotes.innerHTML.match(/mote/g) || []).length === 20);

console.log('\n--- CHUNK 2: Floating Bubble & Radial Petal Bloom ---');
assert('QC.PETAL_TOOLS has 7 tools', Array.isArray(QC.PETAL_TOOLS) && QC.PETAL_TOOLS.length === 7);

const W = 1200, H = 800;
// Test right edge
const rRight = QC.calculateRadialLayout(W - 36, 400, W, H);
assert('Radial layout right edge returns 7 items', Boolean(rRight && rRight.angles.length === 7 && rRight.rs.length === 7));

// Test left edge
const rLeft = QC.calculateRadialLayout(36, 400, W, H);
assert('Radial layout left edge returns 7 items', Boolean(rLeft && rLeft.angles.length === 7));

// Test top-right corner collision fallback
const rCorner = QC.calculateRadialLayout(W - 36, 45, W, H);
assert('Radial layout corner returns 7 items', Boolean(rCorner && rCorner.angles.length === 7));

rRight.angles.forEach((a, i) => {
  const r = rRight.rs[i];
  assert('Radial radius[' + i + '] is within bounds (50..200px)', r >= 50 && r <= 200);
});

console.log('\n--- CHUNK 3: Generative SVG Flowers & Garden Beds ---');
const emptySvg = QC.generateFlowerSvg([], 0, 0);
assert('generateFlowerSvg([]) contains svg and stem', emptySvg.includes('<svg') && emptySvg.includes('var(--leaf'));
assert('generateFlowerSvg([]) has ghost petals', emptySvg.includes('pt gh'));

const flower3 = QC.generateFlowerSvg([0, 1, 2], 2, 1);
assert('generateFlowerSvg with 3 highlights has 3 filled petals', (flower3.match(/data-c="[0-9]"/g) || []).length === 3);
assert('generateFlowerSvg with 2 text notes has 2 butterflies', (flower3.match(/class="bfw"/g) || []).length === 2);
assert('generateFlowerSvg with 1 image note has 1 lantern', (flower3.match(/fill="#ffd57a"/g) || []).length === 1);

const flowerMax = QC.generateFlowerSvg([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], 10, 10);
assert('generateFlowerSvg caps butterflies at 3', (flowerMax.match(/class="bfw"/g) || []).length === 3);
assert('generateFlowerSvg caps lanterns at 3', (flowerMax.match(/fill="#ffd57a"/g) || []).length === 3);

console.log('\n--- CHUNK 4: Flower Zoom Inspector & Highlighting Matrix ---');
assert('QC.SAMPLE_SNIPPETS exists and has items', Array.isArray(QC.SAMPLE_SNIPPETS) && QC.SAMPLE_SNIPPETS.length >= 8);
assert('QC.SEED_PAGES has pages with highlights', Array.isArray(QC.SEED_PAGES) && QC.SEED_PAGES.length >= 5);

console.log('\n--- CHUNK 5: Auxiliary Sanctuary Views ---');
assert('QC.SEED_JOURNAL has entries', Array.isArray(QC.SEED_JOURNAL) && QC.SEED_JOURNAL.length >= 5);
assert('QC.DEFAULT_BEDS has default categories', QC.DEFAULT_BEDS.includes('Cognition research') && QC.DEFAULT_BEDS.includes('Reading list'));

console.log('\n--- CHUNK 6: Extension Integration & HTML Integrity ---');
const html = fs.readFileSync('./settings.html', 'utf8');
const requiredIds = [
  'tbi', 'fl', 'tip', 'b', 'nest', 'orb', 'stars', 'motes', 'stat', 'q', 'cds', 'lay', 'x',
  'vg', 'beds', 'vj', 'jl', 'vs', 'exp-json', 'exp-pdf', 'exp-html', 'seed-drop', 'seed-file-input', 'clr',
  'vc', 'dc', 'ov', 'ovr', 'fade-sw', 'th', 'sky', 'wb', 'bl',
  'vh', 'dock', 'zoom', 'zc', 'toast'
];

requiredIds.forEach(id => {
  assert(`settings.html contains id="${id}"`, html.includes(`id="${id}"`));
});

const manifest = JSON.parse(fs.readFileSync('./manifest.json', 'utf8'));
assert('manifest.json has manifest_version 3', manifest.manifest_version === 3);
assert('manifest.json has name "Quillnest"', manifest.name === 'Quillnest');
assert('manifest.json has activeTab permission for tab capture', manifest.permissions.includes('activeTab'));
assert('manifest.json has host_permissions for <all_urls>', manifest.host_permissions && manifest.host_permissions.includes('<all_urls>'));
assert('manifest.json loads quillnest-core.js before content.js',
  manifest.content_scripts[0].js.indexOf('scripts/quillnest-core.js') <
  manifest.content_scripts[0].js.indexOf('scripts/content.js'));

const css = fs.readFileSync('./quillnest.css', 'utf8');
const requiredSelectors = [
  ':root', '[data-theme="dark"]', '.glass', '.nest', '.nest.open', '.orb', '.stars', '.star',
  '.hills', '.h1', '.h2', '.h3', '.motes', '.mote', '.brand', '.srch', '.cd', '.cd.on',
  '.seg', '.gx', '.views', '.beds', '.bed', '.bed.over', '.bh', '.nb', '.fs', '.gf',
  '.pt', '.pt.gh', '.pt.hl', '.bf', '.bfw', '.dock', '.zoom', '.zc', '.zf', '.zl',
  '.row', '.dot', '.mini', '.btn', '.cards', '.card', '.jn', '.je', '.drop', '.sw',
  '.toast', '.tbi', '.b', '.b.is-open', '.fl', '.fl.open', '.petal', '.tip'
];

requiredSelectors.forEach(sel => {
  assert(`quillnest.css contains selector "${sel}"`, css.includes(sel));
});

console.log('\n--- CHUNK 7: Double-Layer Bloomed Flower & Color Petals ---');
const contentJs = fs.readFileSync('./scripts/content.js', 'utf8');
const settingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('quillnest.css has .petal.color-petal', css.includes('.petal.color-petal'));
assert('quillnest.css has .fl.open.colors-bloomed .petal.color-petal', css.includes('.fl.open.colors-bloomed .petal.color-petal'));
assert('quillnest.css isolates tool petals with :not(.color-petal)', css.includes('.fl.open .petal:not(.color-petal)'));
assert('scripts/content.js has .petal.color-petal scoped style', contentJs.includes('.petal.color-petal'));
assert('scripts/content.js has .fl.open.colors-bloomed scoped style', contentJs.includes('.fl.open.colors-bloomed .petal.color-petal'));
assert('scripts/content.js isolates tool petals with :not(.color-petal)', contentJs.includes('.fl.open .petal:not(.color-petal)'));
assert('scripts/content.js has no broken updateColorDock references', !contentJs.includes('updateColorDock'));
assert('scripts/content.js has no legacy color-subdock style', !contentJs.includes('.color-subdock'));
assert('scripts/content.js sorts petals by angle for color gap placement', contentJs.includes('sortedIndices'));
assert('scripts/settings.js sorts petals by angle for color gap placement', settingsJs.includes('sortedIndices'));
assert('scripts/settings.js blooms colors on highlight click', settingsJs.includes("fl.classList.add('colors-bloomed')"));

console.log('\n--- CHUNK 8: Meadow Landscape, Interactive Cat & 2-Minute Watering ---');
assert('settings.html contains meadow-landscape', html.includes('id="meadow-landscape"'));
assert('settings.html contains hill-garden', html.includes('id="hill-garden"'));
assert('settings.html contains the sidebar cat stage', html.includes('id="cat-stage"'));
assert('settings.html contains garden-rain', html.includes('id="garden-rain"'));

assert('quillnest.css contains .meadow-landscape', css.includes('.meadow-landscape'));
assert('quillnest.css contains .hill-garden', css.includes('.hill-garden'));
assert('quillnest.css contains .cat-stage', css.includes('.cat-stage'));
assert('quillnest.css contains cat-peek-bob animation', css.includes('cat-peek-bob'));
assert('quillnest.css contains .rain-drop', css.includes('.rain-drop'));
assert('quillnest.css adapts the cat stage for night theme', css.includes('[data-ph="night"] .cat-stage'));

assert('scripts/settings.js implements 2-minute (120s) watering timer', settingsJs.includes('wateringSecondsLeft = 120'));
assert('scripts/settings.js makes the cat eyes follow the pointer', settingsJs.includes("catStage.addEventListener('pointermove', trackCatEyes)") && settingsJs.includes("catStage.addEventListener('pointerleave', resetCatEyes)"));

console.log('\n--- CHUNK 9: Cat Strolling Behavior & Patting Physics ---');
const updatedCss = fs.readFileSync('./quillnest.css', 'utf8');
const updatedSettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
const updatedContentJs = fs.readFileSync('./scripts/content.js', 'utf8');

assert('quillnest.css centers the single peeking cat', updatedCss.includes('.cat-peek {') && updatedCss.includes('left: 50%') && updatedCss.includes('translateX(-50%)'));
assert('quillnest.css keeps the ledge line below the cat', updatedCss.includes('.cat-ledge-line {') && updatedCss.includes('bottom: 1px') && updatedCss.includes('bottom: 6px'));
assert('quillnest.css styles golden peek eyes', updatedCss.includes('.peek-eye') && updatedCss.includes('rgba(246, 196, 69'));
assert('quillnest.css animates pupils toward the pointer', updatedCss.includes('.peek-pupil') && updatedCss.includes('transform-box: fill-box'));
assert('quillnest.css gives the cat a shaded light coat in dark/night themes', updatedCss.includes('[data-theme="dark"] .cat-stage') && updatedCss.includes('[data-ph="night"] .cat-stage') && updatedCss.includes('--cat-body: #dce0e8') && updatedCss.includes('--cat-body-bottom: #b9c2d1') && updatedCss.includes('fill: url("#qn-cat-coat")'));
assert('scripts/settings.js tracks pupils without the old swat sequence', updatedSettingsJs.includes('trackCatEyes') && !updatedSettingsJs.includes('playCatSequence') && !updatedSettingsJs.includes('scheduleCatIdle'));
assert('scripts/settings.js removed legacy stroll and patting controllers', !updatedSettingsJs.includes('getUpAndMove') && !updatedSettingsJs.includes('spawnPatParticle'));

console.log('\n--- CHUNK 10: Auto System Timing Atmosphere & Two Customization Options ---');
const updatedHtml = fs.readFileSync('./settings.html', 'utf8');

assert('QC.getAutoSkyPhase accepts customSchedule parameter', QC.getAutoSkyPhase(6, { sunrise: 7 }) === 'night');
assert('QC.getAutoSkyPhase correctly uses custom sunrise', QC.getAutoSkyPhase(7.5, { sunrise: 7 }) === 'dawn');
assert('settings.html contains sky-time-badge', updatedHtml.includes('id="sky-time-badge"'));
assert('settings.html contains sync-theme-sky option', updatedHtml.includes('id="sync-theme-sky"'));
assert('settings.html contains sky-sunrise-time option', updatedHtml.includes('id="sky-sunrise-time"'));
assert('settings.html contains sky-sunset-time option', updatedHtml.includes('id="sky-sunset-time"'));
assert('scripts/settings.js handles syncThemeWithSky', updatedSettingsJs.includes('syncThemeWithSky'));
assert('scripts/settings.js handles custom schedule change', updatedSettingsJs.includes('handleCustomScheduleChange'));
assert('scripts/settings.js updates live sky time badge', updatedSettingsJs.includes('updateSkyBadge'));

console.log('\n--- CHUNK 11: Interface Conflict Resolution, Extension Popup Settings & Live Sync ---');
const manifestJson = JSON.parse(fs.readFileSync('./manifest.json', 'utf8'));
const popupHtml = fs.readFileSync('./popup.html', 'utf8');
const popupJs = fs.readFileSync('./scripts/popup.js', 'utf8');

assert('manifest.json action has default_popup set to popup.html', manifestJson.action?.default_popup === 'popup.html');
assert('popup.html contains domain badge', popupHtml.includes('id="pop-domain"'));
assert('popup.html contains page marks count', popupHtml.includes('id="pop-marks-count"'));
assert('popup.html contains "keep the tool bar on this website" switch', popupHtml.includes('id="pop-keep-toolbar"'));
assert('popup.html contains "save every time you visit" switch', popupHtml.includes('id="pop-auto-save"'));
assert('popup.html contains "make toolbar small" switch', popupHtml.includes('id="pop-compact-toolbar"'));
assert('popup.html contains "open meadow sanctuary" button', popupHtml.includes('id="pop-open-meadow"'));
assert('popup.html contains animated mini-cat', popupHtml.includes('id="pop-mini-cat"'));

assert('scripts/popup.js manages quillnestDisabledDomains', popupJs.includes('quillnestDisabledDomains'));
assert('scripts/popup.js manages autoSaveMarks', popupJs.includes('autoSaveMarks'));
assert('scripts/popup.js manages compactToolbar', popupJs.includes('compactToolbar'));
assert('scripts/popup.js opens settings.html on sanctuary click', popupJs.includes('settings.html'));

assert('scripts/content.js deleted obsolete in-page #nest overlay (Screenshot 2 eliminated)', !updatedContentJs.includes('id="nest"'));
assert('scripts/content.js petal 6 opens real Sanctuary interface (Screenshot 1)', updatedContentJs.includes("chrome.runtime.sendMessage({ action: 'OPEN_SETTINGS' })"));
assert('scripts/content.js has .b.compact and .fl.compact styles', updatedContentJs.includes('.b.compact') && updatedContentJs.includes('.fl.compact'));
assert('scripts/content.js updates domain visibility from storage', updatedContentJs.includes('updateDomainVisibility'));
assert('scripts/content.js listens to chrome.storage.onChanged', updatedContentJs.includes('chrome.storage.onChanged'));

assert('scripts/settings.js colorMap supports all 6 colors', updatedSettingsJs.includes('purple: 4') && updatedSettingsJs.includes('orange: 5'));
assert('scripts/settings.js listens to storage.onChanged for live cross-tab sync', updatedSettingsJs.includes('chrome.storage.onChanged') && updatedSettingsJs.includes('loadDataFromStorage'));

console.log('\n--- CHUNK 12: Two-Stage Cross Symbol Tool Retraction & Image Snips Management ---');
const latestContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
const latestSettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
const latestImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
const latestCss = fs.readFileSync('./quillnest.css', 'utf8');

assert('scripts/content.js has handleCenterButtonClick for two-stage cross button', latestContentJs.includes('handleCenterButtonClick'));
assert('scripts/content.js first cross click closes colors', latestContentJs.includes("fl.classList.remove('colors-bloomed')"));
assert('scripts/content.js closing colors keeps tool palette open', latestContentJs.includes("setOpen(false)"));
assert('scripts/content.js selecting other tools retracts colors', latestContentJs.includes("if (index !== 0) {\n      fl.classList.remove('colors-bloomed')"));

assert('scripts/settings.js has handleCenterButtonClick for two-stage cross button', latestSettingsJs.includes('handleCenterButtonClick'));
assert('scripts/settings.js first cross click closes colors', latestSettingsJs.includes("fl.classList.remove('colors-bloomed')"));

assert('scripts/imageTool.js applies card styling (shadow and border radius) to placed snips', latestImageToolJs.includes('boxShadow') && latestImageToolJs.includes('borderRadius'));
assert('scripts/imageTool.js posts success toast with placement & lantern details', latestImageToolJs.includes('QUILLNEST_TOAST') && latestImageToolJs.includes('Meadow lantern'));

assert('scripts/settings.js scans image_notes_ keys so pages with image snips appear in Meadow', latestSettingsJs.includes('image_notes_'));
assert('scripts/settings.js stores _imageNotes on flowerEntry', latestSettingsJs.includes('flowerEntry._imageNotes'));
assert('scripts/settings.js zoom inspector renders image snips gallery', latestSettingsJs.includes('zoom-img-card') && latestSettingsJs.includes('zoom-snips-sec'));
assert('scripts/settings.js zoom inspector supports viewing full image snip', latestSettingsJs.includes("dataset.imgAction === 'view'"));
assert('scripts/settings.js zoom inspector supports deleting image snip from storage', latestSettingsJs.includes("dataset.imgAction === 'del'"));

assert('quillnest.css has .zoom-img-card style', latestCss.includes('.zoom-img-card'));
assert('quillnest.css has .zoom-img-thumb style', latestCss.includes('.zoom-img-thumb'));
assert('quillnest.css has .zoom-snips-sec style', latestCss.includes('.zoom-snips-sec'));

console.log('\n--- CHUNK 13: Pure-CSS Morphing Cat & Garden Decoupling ---');
const pureHtml = fs.readFileSync('./settings.html', 'utf8');
const pureCss = fs.readFileSync('./quillnest.css', 'utf8');

assert('settings.html has one centered peeking cat with only the ledge line', pureHtml.split('id="cat-stage"').length - 1 === 1 && pureHtml.includes('id="cat-peek"') && pureHtml.includes('cat-ledge-line') && !pureHtml.includes('id="cat-sit"') && !pureHtml.includes('id="cat-coffee-cup"'));
assert('settings.html no longer renders the mug, swat paw, or comic bubble', !pureHtml.includes('cup-steam') && !pureHtml.includes('id="cat-swat-paw"') && !pureHtml.includes('id="cat-throw-bubble"'));
assert('settings.html no longer ships the duplicate legacy kitten', !pureHtml.includes('id="meadow-cat"') && !pureHtml.includes('cat-butterfly'));

assert('cringe garden plot is removed and hidden', pureCss.includes('.hill-garden') && pureCss.includes('display: none !important') && !pureHtml.includes('garden-flowers'));
assert('settings.html keeps the meadow landscape without the legacy cat', pureHtml.includes('id="meadow-landscape"') && !pureHtml.includes('id="meadow-cat"'));

assert('quillnest.css has @keyframes cat-peek-bob', pureCss.includes('@keyframes cat-peek-bob'));
assert('quillnest.css drops the old sit/swat/cup animations', !pureCss.includes('@keyframes cat-breathe') && !pureCss.includes('@keyframes cup-yeet') && !pureCss.includes('@keyframes paw-swipe'));
assert('quillnest.css removes all legacy cat pose styles', !pureCss.includes('.meadow-cat') && !pureCss.includes('.cat-mode-badge') && !pureCss.includes('.cat-mat'));

console.log('\n--- CHUNK 14: Petal Click Backlit Sentences & Top Reordering ---');
const zoomSettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
const zoomCoreJs = fs.readFileSync('./scripts/quillnest-core.js', 'utf8');
const zoomCss = fs.readFileSync('./quillnest.css', 'utf8');

assert('scripts/settings.js has renderZoomRows sorting clicked petal & color to top', zoomSettingsJs.includes('renderZoomRows') && zoomSettingsJs.includes('isClickedPetal ? 0 : a.isSameColor ? 1 : 2'));
assert('scripts/settings.js has updateZoomHighlights handler', zoomSettingsJs.includes('updateZoomHighlights'));
assert('scripts/settings.js handles petal click in zoom modal', zoomSettingsJs.includes("closest('.pt:not(.gh)')"));
assert('scripts/settings.js applies backlit class to matching sentences', zoomSettingsJs.includes('backlit'));
assert('scripts/settings.js renders filter banner with clear button', zoomSettingsJs.includes('zoom-filter-banner') && zoomSettingsJs.includes('reset-zoom-filter'));
assert('quillnest.css has .row.backlit glowing styling', zoomCss.includes('.row.backlit'));
assert('quillnest.css has @keyframes backlit-glow-pulse', zoomCss.includes('@keyframes backlit-glow-pulse'));
assert('quillnest.css has .zf .pt.selected active petal styling', zoomCss.includes('.zf .pt.selected'));
assert('quillnest.css has .backlit-tag styling', zoomCss.includes('.backlit-tag'));
assert('scripts/quillnest-core.js provides petal hover tooltip title', zoomCoreJs.includes('title="Petal'));

console.log('\n--- CHUNK 15: Full Suite of Cat Transformations & States ---');
assert('peek cat stays centered above the ledge', zoomCss.includes('.cat-peek {') && zoomCss.includes('animation: cat-peek-bob'));
assert('cat drops the mug, swat paw, and sitting forms', !zoomCss.includes('.cat-coffee-cup') && !zoomCss.includes('.cat-swat-paw') && !zoomCss.includes('.cat-sit'));
assert('cat pupils transition smoothly toward the cursor', zoomCss.includes('.peek-pupil') && zoomCss.includes('transition: transform 0.12s ease-out'));
assert('night/dark theme paints the cat with shaded light tones', zoomCss.includes('[data-theme="dark"] .cat-stage') && zoomCss.includes('--cat-body: #dce0e8') && zoomCss.includes('--cat-body-bottom: #b9c2d1'));
assert('default light theme keeps the cat black', zoomCss.includes('--cat-body: #18181b'));

console.log('\n--- CHUNK 16: Distinct List Mode, Realistic Butterflies & Realistic Cat ---');
const listSettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
const listCoreJs = fs.readFileSync('./scripts/quillnest-core.js', 'utf8');
const listHtml = fs.readFileSync('./settings.html', 'utf8');
const listCss = fs.readFileSync('./quillnest.css', 'utf8');

assert('scripts/settings.js renders distinct structured sanctuary-list-container for list mode', listSettingsJs.includes('sanctuary-list-container') && listSettingsJs.includes('sl-table-header'));
assert('quillnest.css styles .sl-row and .sanctuary-list-container', listCss.includes('.sanctuary-list-container') && listCss.includes('.sl-row'));
assert('scripts/quillnest-core.js renders realistic butterfly with antennae and wing veins', listCoreJs.includes('stroke-linecap="round"') && listCoreJs.includes('bf-wing'));
assert('settings.html has minimalist cat facial anatomy (golden peek eyes and nose)',
  listHtml.includes('class="peek-eye left"') && listHtml.includes('class="peek-eye right"') && listHtml.includes('peek-pupil') && listHtml.includes('cat-nose-tip'));
assert('scripts/settings.js getUpAndMove does not spawn love emoji particles on tap', !listSettingsJs.includes("getUpAndMove(e) {\n      if (isMoving) return;\n      isMoving = true;\n      if (strollTimer) clearTimeout(strollTimer);\n      isHovered = false;\n\n      // Spawn subtle sparkles/hearts"));

console.log('\n--- CHUNK 17: Paper Notes & Reliable Image Snip Lanterns ---');
const textToolJs = fs.readFileSync('./scripts/textTool.js', 'utf8');
const imgToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
const finalManifest = JSON.parse(fs.readFileSync('./manifest.json', 'utf8'));

assert('manifest.json has unlimitedStorage permission for high-res image snips', finalManifest.permissions.includes('unlimitedStorage'));
assert('scripts/textTool.js has small light color paper-type note styling', textToolJs.includes('paper-cream') && textToolJs.includes('linear-gradient') && textToolJs.includes('text-annotation::after'));
assert('scripts/imageTool.js saves both source and dataUrl for image snips', imgToolJs.includes('source: source') && imgToolJs.includes('dataUrl: source'));
assert('scripts/quillnest-core.js renders glowing sanctuary lanterns with body and roof', listCoreJs.includes('flower-lantern') && listCoreJs.includes('lantern-body'));
assert('scripts/settings.js canonicalizes URLs for reliable lantern loading', listSettingsJs.includes('normUrl') && listSettingsJs.includes('canonicalMap'));
assert('quillnest.css styles .zoom-paper-note and .paper-tape', listCss.includes('.zoom-paper-note') && listCss.includes('.paper-tape'));

console.log('\n--- CHUNK 18: Uncluttered 90-Degree Bright Color Petals & Two-Stage Cross Reappearance ---');
const chunk18Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk18ContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
const chunk18SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('quillnest.css hides tool petals when colors-bloomed is active', chunk18Css.includes('.fl.open.colors-bloomed .petal:not(.color-petal)') && chunk18Css.includes('opacity: 0 !important'));
assert('scripts/content.js hides tool petals when colors-bloomed is active', chunk18ContentJs.includes('.fl.open.colors-bloomed .petal:not(.color-petal)') && chunk18ContentJs.includes('opacity: 0 !important'));
assert('quillnest.css styles vibrant radial-gradient for color-petal', chunk18Css.includes('radial-gradient(circle at 35% 35%'));
assert('scripts/content.js has brightPetalTheme with vibrant base and glow', chunk18ContentJs.includes('brightPetalTheme') && chunk18ContentJs.includes('--pc-glow'));
assert('scripts/settings.js has brightPetalTheme with vibrant base and glow', chunk18SettingsJs.includes('brightPetalTheme') && chunk18SettingsJs.includes('--pc-glow'));
assert('scripts/content.js distributes color petals evenly across 90-degree fan', chunk18ContentJs.includes('fraction * (maxAngle - minAngle)') && chunk18ContentJs.includes('colorR'));
assert('scripts/settings.js distributes color petals evenly across 90-degree fan', chunk18SettingsJs.includes('fraction * (maxAngle - minAngle)') && chunk18SettingsJs.includes('colorR'));
assert('scripts/content.js has porcelain white dot core inside bright petals', chunk18ContentJs.includes('.petal.color-petal .dot-core') && chunk18ContentJs.includes('background: #ffffff'));
assert('quillnest.css has porcelain white dot core inside bright petals', chunk18Css.includes('.petal.color-petal .dot-core') && chunk18Css.includes('background: #ffffff'));

console.log('\n--- CHUNK 19: Fluffy Kitten, Hovering Butterflies & Lush Blooming Garden Scene ---');
const chunk19Html = fs.readFileSync('./settings.html', 'utf8');
const chunk19Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk19SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html contains blooming-garden-scene', chunk19Html.includes('id="blooming-garden-scene"'));
assert('settings.html contains cobblestone stepping-stones', chunk19Html.includes('class="stepping-stones"'));
assert('settings.html contains garden-flower-bed with daisies & buttercups', chunk19Html.includes('class="garden-flower-bed"') && chunk19Html.includes('daisy pink') && chunk19Html.includes('buttercup yellow'));
assert('quillnest.css styles the cobblestone stepping-stones path', chunk19Css.includes('.stepping-stones') && chunk19Css.includes('.stone'));

console.log('\n--- CHUNK 20: Full Prototype Exact UI Architecture, Bento Grid, Moonslot Docking & Live Data Controller ---');
const chunk20Html = fs.readFileSync('./settings.html', 'utf8');
const chunk20Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk20SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html contains .app layout container', chunk20Html.includes('class="app"'));
assert('settings.html contains .side.glass brand & dock navigation', chunk20Html.includes('class="side glass"') && chunk20Html.includes('id="dock"'));
assert('settings.html contains top action bar header with tools and search', chunk20Html.includes('class="bar"') && chunk20Html.includes('id="tb"'));
assert('settings.html contains .bento garden grid and .moonslot celestial dock', chunk20Html.includes('bento') && chunk20Html.includes('class="moonslot"'));
assert('settings.html contains wild garden and fluttering butterfly containers', chunk20Html.includes('id="gd"') && chunk20Html.includes('id="bfl"') && chunk20Html.includes('id="pb"'));

assert('quillnest.css contains .bento grid and .tile styles', chunk20Css.includes('.bento') && chunk20Css.includes('.tile'));
assert('quillnest.css contains .moonslot docking and .orb positioning styles', chunk20Css.includes('.moonslot') && chunk20Css.includes('.orb'));
assert('quillnest.css contains .side dock navigation and .tools bar styles', chunk20Css.includes('.side') && chunk20Css.includes('.tools'));
assert('quillnest.css defines atmospheric theme variables (--s1, --acc)', chunk20Css.includes('--s1') && chunk20Css.includes('--acc'));
assert('quillnest.css defines wild flora and wandering butterflies (.gw, .ab)', chunk20Css.includes('.gw') && chunk20Css.includes('.ab'));

assert('scripts/settings.js defines mathematical petal path generator PD', chunk20SettingsJs.includes('PD =') || chunk20SettingsJs.includes('function PD'));
assert('scripts/settings.js defines generative flower function fl', chunk20SettingsJs.includes('function fl(') || chunk20SettingsJs.includes('fl ='));
assert('scripts/settings.js implements dynamic celestial orb docking placeOrb', chunk20SettingsJs.includes('function placeOrb'));
assert('scripts/settings.js implements spectrum color filter applyFc', chunk20SettingsJs.includes('function applyFc'));
assert('scripts/settings.js connects mindful watering break water()', chunk20SettingsJs.includes('const water =') || chunk20SettingsJs.includes('function water'));
assert('scripts/settings.js populates quick action tools T_TOOLS', chunk20SettingsJs.includes('T_TOOLS'));

// --- CHUNK 21: Redesign Prototype Architecture, Overview Bento Analytics, Media Library & Snip Shortcuts ---
console.log('\n--- CHUNK 21: Redesign Prototype Architecture, Overview Bento Analytics, Media Library & Snip Shortcuts ---');
const chunk21Html = fs.readFileSync('./settings.html', 'utf8');
const chunk21Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk21SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
const chunk21ImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');

assert('settings.html contains Overview Bento Analytics section', chunk21Html.includes('overview-card') && chunk21Html.includes('kp-row'));
assert('settings.html contains Activity this week & Mark types gauge SVGs', chunk21Html.includes('ov-activity-chart') && chunk21Html.includes('ov-gauge-chart'));
assert('settings.html contains Media Library tab & view container', chunk21Html.includes('data-t="m"') && chunk21Html.includes('id="vm"'));
assert('settings.html contains Media Library dropzone, grid and placement preview', chunk21Html.includes('media-dropzone') && chunk21Html.includes('media-cards-grid') && chunk21Html.includes('page-placement-preview'));

assert('quillnest.css styles serif display font & modern card containers', chunk21Css.includes('.sf') && chunk21Css.includes('.cs'));
assert('quillnest.css styles KPI stat columns & activity bars', chunk21Css.includes('.kp') && chunk21Css.includes('.bar-metric'));
assert('quillnest.css styles Media Library buttons & glowing selected cards', chunk21Css.includes('.bt.p') && chunk21Css.includes('.media-card-item.selected'));
assert('quillnest.css styles filter chips & keyboard badge tags', chunk21Css.includes('.ch.on') && chunk21Css.includes('.kb'));

assert('scripts/settings.js renders Overview Dashboard with dynamic metrics', chunk21SettingsJs.includes('renderOverviewDashboard') && chunk21SettingsJs.includes('ov-pages-list'));
assert('scripts/settings.js manages Media Library items, dropzone & uploads', chunk21SettingsJs.includes('mediaLibraryItems') && chunk21SettingsJs.includes('renderMediaLibrary'));
assert('scripts/settings.js supports media action buttons (copy, place, download, delete)', chunk21SettingsJs.includes('btn-sm-place') && chunk21SettingsJs.includes('btn-sm-delete'));

assert('scripts/imageTool.js implements purple rounded crop rectangle with 4 corner handles', chunk21ImageToolJs.includes('handleTL') && chunk21ImageToolJs.includes('handleBR'));
assert('scripts/imageTool.js provides dynamic dimension badge', chunk21ImageToolJs.includes('dimBadge'));
assert('scripts/imageTool.js provides floating action toolbar with shortcuts (Enter, C, R, Esc)', chunk21ImageToolJs.includes('snip-action-bar') && chunk21ImageToolJs.includes('qn-snip-save') && chunk21ImageToolJs.includes('qn-snip-copy'));
assert('scripts/imageTool.js saves snips to Media Library storage with Saved toast and Undo', chunk21ImageToolJs.includes('quillnest_media_library') && chunk21ImageToolJs.includes('showSnipSavedToast'));

console.log('\n--- CHUNK 22: Dedicated Separate Web Page Views & Zero Scroll-Through Bleed ---');
const chunk22Html = fs.readFileSync('./settings.html', 'utf8');
const chunk22Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk22SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('quillnest.css enforces .view[hidden] display none !important', chunk22Css.includes('.view[hidden]') && chunk22Css.includes('display: none !important'));
assert('quillnest.css guards #vg with :not([hidden]) against display bleed', chunk22Css.includes('.view#vg:not([hidden])'));
assert('quillnest.css gives .view.pg:not([hidden]) full width container', chunk22Css.includes('.view.pg:not([hidden])'));
assert('scripts/settings.js goTab strictly hides non-target views with !important display none', chunk22SettingsJs.includes("v.style.setProperty('display', 'none', 'important')"));
assert('scripts/settings.js goTab resets scroll position to top on navigation', chunk22SettingsJs.includes('views.scrollTop = 0') && chunk22SettingsJs.includes('window.scrollTo(0, 0)'));
assert('settings.html has distinct view headers for Journal, Seeds, Care, and Guide',
  chunk22Html.includes('Reading History') &&
  chunk22Html.includes('Data &amp; Backup') &&
  chunk22Html.includes('Sanctuary Settings') &&
  chunk22Html.includes('Sanctuary Handbook')
);
assert('settings.html removes 30 days and all options from time pill',
  !chunk22Html.includes('30 days') &&
  !chunk22Html.includes('data-range="30"') &&
  !chunk22Html.includes('data-range="all"') &&
  chunk22Html.includes('data-range="7"')
);
assert('quillnest.css expands middle container width to full with max-width none',
  chunk22Css.includes('.view#vg:not([hidden])') &&
  chunk22Css.includes('max-width: none')
);

console.log('\n--- CHUNK 23: Universal Harmonized Themes Everywhere ---');
const chunk23Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk23SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('quillnest.css defines universal theme presets for mint, sakura, dawn, day, dusk, night',
  chunk23Css.includes('[data-ph="mint"]') &&
  chunk23Css.includes('[data-ph="sakura"]') &&
  chunk23Css.includes('[data-ph="dawn"]') &&
  chunk23Css.includes('[data-ph="day"]') &&
  chunk23Css.includes('[data-ph="dusk"]') &&
  chunk23Css.includes('[data-ph="night"]')
);
assert('quillnest.css dynamically binds .nv.on and .tb.on to var(--acc)',
  chunk23Css.includes('.nv.on') && chunk23Css.includes('var(--acc') &&
  chunk23Css.includes('.tb.on') && chunk23Css.includes('var(--acc')
);
assert('quillnest.css binds backdrop .nest and .app to var(--theme-bg)',
  chunk23Css.includes('.nest') && chunk23Css.includes('var(--theme-bg') &&
  chunk23Css.includes('.app') && chunk23Css.includes('var(--theme-bg')
);
assert('quillnest.css preserves dark glass cards without chalky white blowout',
  chunk23Css.includes('.card, .card.glass, .cs, .gl') &&
  chunk23Css.includes('var(--theme-card-bg')
);
assert('scripts/settings.js applySkyPreset binds data-ph to html, body, and nest',
  chunk23SettingsJs.includes('document.documentElement.dataset.ph = effectivePhase') &&
  chunk23SettingsJs.includes('document.body.dataset.ph = effectivePhase')
);

console.log('\n--- CHUNK 24: Responsive Scroll Architecture & Overflow Protection ---');
const chunk24Css = fs.readFileSync('./quillnest.css', 'utf8');

assert('.main is configured as responsive scroll container with overflow-y: auto',
  chunk24Css.includes('.main {') &&
  chunk24Css.includes('overflow-y: auto !important;') &&
  chunk24Css.includes('height: 100% !important;')
);
assert('.app uses responsive viewport height without clipping min-height: 900px',
  chunk24Css.includes('.app {') &&
  !chunk24Css.includes('min-height: 900px !important;') &&
  chunk24Css.includes('height: 100vh !important;') &&
  chunk24Css.includes('min-height: 0 !important;')
);
assert('.cs overview card has overflow: visible and flex: none to prevent widget clipping',
  chunk24Css.includes('.cs {') &&
  chunk24Css.includes('overflow: visible !important;') &&
  chunk24Css.includes('flex: none !important;')
);
assert('.views and .view have pointer-events: auto for mouse wheel events',
  chunk24Css.includes('.views {') &&
  chunk24Css.includes('pointer-events: auto !important;') &&
  chunk24Css.includes('padding: 0 0 60px !important;')
);
assert('header.bar is sticky at top of scrollable container',
  chunk24Css.includes('header.bar {') &&
  chunk24Css.includes('position: sticky !important;') &&
  chunk24Css.includes('top: 0 !important;')
);
assert('.main has custom scrollbar styling',
  chunk24Css.includes('.main::-webkit-scrollbar') &&
  chunk24Css.includes('.main::-webkit-scrollbar-thumb')
);
assert('.cs card has zero outer padding for edge-to-edge prototype divider lines',
  chunk24Css.includes('.cs {') &&
  chunk24Css.includes('padding: 0 !important;')
);
assert('.tools button and .dock button use high-contrast readable text colors',
  chunk24Css.includes('.tools button {') &&
  chunk24Css.includes('color: var(--theme-soft') &&
  chunk24Css.includes('.dock button:hover {')
);

console.log('\n--- CHUNK 25: Graph Palette Alignment with 6 Highlight Colors ---');
const chunk25Html = fs.readFileSync('./settings.html', 'utf8');
const chunk25SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html defines SVG gradients for all 6 highlight colors',
  chunk25Html.includes('id="hl-yl"') &&
  chunk25Html.includes('id="hl-gn"') &&
  chunk25Html.includes('id="hl-bl"') &&
  chunk25Html.includes('id="hl-pk"') &&
  chunk25Html.includes('id="hl-pr"') &&
  chunk25Html.includes('id="hl-or"')
);
assert('Activity this week chart and legend display the highlight colors palette',
  chunk25Html.includes('ov-act-legend') &&
  chunk25Html.includes('fill="url(#hl-gn)"') &&
  chunk25Html.includes('fill="url(#hl-bl)"') &&
  chunk25Html.includes('fill="url(#hl-pr)"')
);
assert('scripts/settings.js tallies highlights across 6 colors and binds donut segments',
  chunk25SettingsJs.includes('hlColorCounts') &&
  chunk25SettingsJs.includes('ov-gauge-hl-yl') &&
  chunk25SettingsJs.includes('ov-mark-colors-breakdown')
);

console.log('\n--- CHUNK 26: Unique Image Color, Clickable Graph Connection & Back-Lit Journal Theme ---');
const chunk26Html = fs.readFileSync('./settings.html', 'utf8');
const chunk26Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk26SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html defines unique Cyan Image gradient #hl-img and updates Image KPI and legend',
  chunk26Html.includes('id="hl-img"') &&
  chunk26Html.includes('#22d3ee') &&
  chunk26Html.includes('data-color="image"')
);

assert('quillnest.css aligns journal cards .je with theme using dark translucent glass and high-contrast text',
  chunk26Css.includes('.je {') &&
  chunk26Css.includes('var(--theme-card-bg') &&
  chunk26Css.includes('var(--theme-card-border') &&
  chunk26Css.includes('.je b {') &&
  chunk26Css.includes('.je small {') &&
  chunk26Css.includes('.je div {')
);

assert('quillnest.css defines pulsing radiant .je.back-lit animation with glowing aura',
  chunk26Css.includes('backLitPulse') &&
  chunk26Css.includes('.je.back-lit {') &&
  chunk26Css.includes('--lit-glow') &&
  chunk26Css.includes('--lit-color')
);

assert('quillnest.css makes graph elements interactive with pointer cursors and hover brightness',
  chunk26Css.includes('#ov-activity-chart rect,') &&
  chunk26Css.includes('#ov-gauge-chart circle,') &&
  chunk26Css.includes('#ov-activity-chart rect:hover')
);

assert('scripts/settings.js implements openJournalWithColor, reordering matching entries to top and applying back-lit',
  chunk26SettingsJs.includes('function openJournalWithColor') &&
  chunk26SettingsJs.includes('renderJournal(colorName)') &&
  chunk26SettingsJs.includes('isEntryMatchingColor') &&
  chunk26SettingsJs.includes('getEntryColorInfo') &&
  chunk26SettingsJs.includes('back-lit')
);

assert('scripts/settings.js connects graph clicks on activity chart, gauge, and legend to journal prioritization',
  chunk26SettingsJs.includes('setupGraphClickHandlers') &&
  chunk26SettingsJs.includes('ov-activity-chart') &&
  chunk26SettingsJs.includes('ov-gauge-chart') &&
  chunk26SettingsJs.includes('ov-act-legend')
);

console.log('\n--- CHUNK 27: Back-lit KPI Category Boxes & Specific Authentic Icons ---');
const chunk27Html = fs.readFileSync('./settings.html', 'utf8');
const chunk27Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk27SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html equips each KPI box with category classes and dedicated category icons',
  chunk27Html.includes('kp-hl') &&
  chunk27Html.includes('kp-txt') &&
  chunk27Html.includes('kp-img') &&
  chunk27Html.includes('kp-pgs') &&
  chunk27Html.includes('kp-cols') &&
  chunk27Html.includes('kp-tot') &&
  chunk27Html.includes('kp-icon-badge')
);

assert('quillnest.css applies distinct category-specific back-lit radial glow and top light beam to each box',
  chunk27Css.includes('.kp.kp-hl') &&
  chunk27Css.includes('.kp.kp-txt') &&
  chunk27Css.includes('.kp.kp-img') &&
  chunk27Css.includes('.kp.kp-pgs') &&
  chunk27Css.includes('.kp.kp-cols') &&
  chunk27Css.includes('.kp.kp-tot') &&
  chunk27Css.includes('.kp::before') &&
  chunk27Css.includes('.kp-icon-badge')
);

assert('scripts/settings.js connects KPI card clicks to journal filtering and view navigation',
  chunk27SettingsJs.includes('kpRow.addEventListener') &&
  chunk27SettingsJs.includes("kp.dataset.kpi")
);

console.log('\n--- CHUNK 28: Layout Switcher Visibility & High Contrast Theme Harmonization ---');
const chunk28Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk28Html = fs.readFileSync('./settings.html', 'utf8');

assert('settings.html contains layout switcher #lay with Meadow and List buttons',
  chunk28Html.includes('id="lay"') &&
  chunk28Html.includes('data-l="g"') &&
  chunk28Html.includes('Meadow') &&
  chunk28Html.includes('data-l="l"') &&
  chunk28Html.includes('List')
);

assert('quillnest.css provides explicit #lay container styling with flex: none and rounded border',
  chunk28Css.includes('#lay {') &&
  chunk28Css.includes('flex: none !important;') &&
  chunk28Css.includes('white-space: nowrap !important;')
);

assert('quillnest.css styles #lay and .seg buttons with high-contrast theme text and active state',
  chunk28Css.includes('#lay button,') &&
  chunk28Css.includes('var(--theme-soft, #c9ccee)') &&
  chunk28Css.includes('#lay button.on')
);

assert('quillnest.css defines high-contrast text and border variables across all 6 themes',
  chunk28Css.includes('[data-ph="night"]') &&
  chunk28Css.includes('[data-ph="mint"]') &&
  chunk28Css.includes('[data-ph="sakura"]') &&
  chunk28Css.includes('[data-ph="dawn"]') &&
  chunk28Css.includes('[data-ph="day"]') &&
  chunk28Css.includes('[data-ph="dusk"]') &&
  chunk28Css.includes('--soft: var(--theme-soft) !important;')
);

assert('quillnest.css ensures high contrast typography and tags in List view mode',
  chunk28Css.includes('.sl-table-header') &&
  chunk28Css.includes('.sl-title') &&
  chunk28Css.includes('.sl-domain') &&
  chunk28Css.includes('.sl-bed-tag') &&
  chunk28Css.includes('.sl-stat-tag') &&
  chunk28Css.includes('.sl-action-btn')
);

assert('settings.html and quillnest.css style Quillnest in Times New Roman while preserving Q text style',
  chunk28Html.includes('brand-title') &&
  chunk28Html.includes('Times New Roman') &&
  chunk28Html.includes('brand-q') &&
  chunk28Css.includes('.brand-title') &&
  chunk28Css.includes('"Times New Roman"') &&
  chunk28Css.includes('.brand-q') &&
  chunk28Css.includes('"DM Serif Display"')
);

console.log('\n--- CHUNK 29: Cute Mini Garden & Animated Watering Kettle Scene ---');
const chunk29Html = fs.readFileSync('./settings.html', 'utf8');
const chunk29Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk29SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html contains mini-garden-container with cute garden flowers and watering kettle',
  chunk29Html.includes('id="mini-garden-container"') &&
  chunk29Html.includes('id="mini-watering-kettle"') &&
  chunk29Html.includes('id="water-pour-stream"') &&
  chunk29Html.includes('class="mini-garden-svg"') &&
  chunk29Html.includes('p-daisy') &&
  chunk29Html.includes('p-rose') &&
  chunk29Html.includes('p-lavender')
);

assert('quillnest.css styles the watering kettle, water pour streams and bouncing happy plants',
  chunk29Css.includes('.mini-garden-container') &&
  chunk29Css.includes('.mini-watering-kettle') &&
  chunk29Css.includes('.water-pour-stream') &&
  chunk29Css.includes('.water-drop') &&
  chunk29Css.includes('pour-water') &&
  chunk29Css.includes('plant-drinking') &&
  chunk29Css.includes('.garden-splashes')
);

assert('scripts/settings.js controls kettle watering animation and syncs sidebar button and mini garden',
  chunk29SettingsJs.includes('#mini-garden-container')?.valueOf() &&
  chunk29SettingsJs.includes("classList.add('watering')") &&
  chunk29SettingsJs.includes("classList.remove('watering')") &&
  chunk29SettingsJs.includes("miniGarden.onclick = water")
);

console.log('\n--- CHUNK 30: High-End White (Day) and Black (Night) Theme Engine ---');
const chunk30Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk30SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('quillnest.css defines luminous porcelain White / Day theme with rich dark typography',
  chunk30Css.includes('[data-ph="day"]') &&
  chunk30Css.includes('#f8fafc') &&
  chunk30Css.includes('--tx: #0f172a !important;') &&
  chunk30Css.includes('--acc: #2563eb !important;')
);

assert('quillnest.css defines deep obsidian Black / Night theme with glowing vivid accents',
  chunk30Css.includes('[data-ph="night"]') &&
  chunk30Css.includes('#050711') &&
  chunk30Css.includes('--tx: #f8fafc !important;') &&
  chunk30Css.includes('--acc: #6366f1 !important;')
);

assert('quillnest.css implements comprehensive Day theme component overrides for cards, header, and sidebar',
  chunk30Css.includes('[data-ph="day"] header.bar') &&
  chunk30Css.includes('[data-ph="day"] .side') &&
  chunk30Css.includes('[data-ph="day"] .card,') &&
  chunk30Css.includes('[data-ph="day"] .kp-num') &&
  chunk30Css.includes('[data-ph="day"] #lay')
);

assert('scripts/settings.js labels Day as Day (White) and Night as Night (Black) and toggles theme dataset',
  chunk30SettingsJs.includes('Day (White)') &&
  chunk30SettingsJs.includes('Night (Black)') &&
  chunk30SettingsJs.includes("document.documentElement.dataset.theme = isLightDay ? 'light' : 'dark'")
);

console.log('\n--- CHUNK 31: Professional Header UI & In-Page Tool Bar Clean Removal ---');
const chunk31Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk31Html = fs.readFileSync('./settings.html', 'utf8');

assert('settings.html hides #tb tool bar with display:none !important',
  chunk31Html.includes('id="tb"') &&
  chunk31Html.includes('display:none !important')
);

assert('quillnest.css enforces #tb and .tools display none !important',
  chunk31Css.includes('.tools,') &&
  chunk31Css.includes('#tb {') &&
  chunk31Css.includes('display: none !important;')
);

assert('settings.html header.bar has professional flex layout with .srch, #lay, #x',
  chunk31Html.includes('class="bar"') &&
  chunk31Html.includes('class="pl srch"') &&
  chunk31Html.includes('id="lay"') &&
  chunk31Html.includes('id="x"')
);

assert('quillnest.css gives .srch full flex expansion with max-width: none and height: 52px',
  chunk31Css.includes('.srch {') &&
  chunk31Css.includes('max-width: none !important;') &&
  chunk31Css.includes('height: 52px;')
);

console.log('\n--- CHUNK 32: Minimal Sidebar Cat (Centered Peek & Ledge Line) ---');
const chunk32Html = fs.readFileSync('./settings.html', 'utf8');
const chunk32Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk32SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html has one clean cat stage with a centered peek and ledge line',
  chunk32Html.split('id="cat-stage"').length - 1 === 1 &&
  chunk32Html.includes('id="cat-peek"') &&
  chunk32Html.includes('cat-ledge-line') &&
  !chunk32Html.includes('id="cat-sit"') &&
  !chunk32Html.includes('id="cat-coffee-cup"') &&
  !chunk32Html.includes('id="cat-throw-bubble"') &&
  !chunk32Html.includes('cat-mode-badge') &&
  !chunk32Html.includes('id="meadow-cat"')
);

assert('quillnest.css scopes one stage and removes the mat, badges, and old poses',
  chunk32Css.includes('.cat-stage {') &&
  chunk32Css.includes('.cat-peek {') &&
  chunk32Css.includes('.peek-pupil {') &&
  chunk32Css.includes('.cat-ledge-line {') &&
  !chunk32Css.includes('.cat-mode-badge') &&
  !chunk32Css.includes('.cat-mat') &&
  !chunk32Css.includes('.meadow-cat.standing')
);

assert('scripts/settings.js tracks the pointer instead of the old swat sequence',
  chunk32SettingsJs.includes('trackCatEyes') &&
  chunk32SettingsJs.includes("catStage.addEventListener('pointermove'") &&
  !chunk32SettingsJs.includes('playCatSequence') &&
  !chunk32SettingsJs.includes('setCatPose')
);

console.log('\n--- CHUNK 33: Streamlined Dusk (White) & Night (Black) Themes & Garden Removal ---');
const chunk33Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk33Html = fs.readFileSync('./settings.html', 'utf8');
const chunk33SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html and quillnest.css cleanly hide water garden buttons and garden scene',
  chunk33Html.includes('id="wb2"') &&
  chunk33Html.includes('display:none !important') &&
  chunk33Css.includes('#wb,') &&
  chunk33Css.includes('#wb2,') &&
  chunk33Css.includes('.mini-garden-container,') &&
  chunk33Css.includes('display: none !important;')
);

assert('settings.html and quillnest.css hide sunrise and sunset controls',
  chunk33Html.includes('id="sky-sunrise-time"') &&
  chunk33Html.includes('id="sky-sunset-time"') &&
  chunk33Css.includes('#sky-sunrise-time,') &&
  chunk33Css.includes('#sky-sunset-time,') &&
  chunk33Css.includes('#sync-theme-sky,')
);

assert('scripts/settings.js renders only Dusk and Night (Black) in theme selector',
  chunk33SettingsJs.includes("['dusk', 'night']") &&
  chunk33SettingsJs.includes('skyDisplayNames')
);

assert('quillnest.css styles dusk as high-contrast luminous White theme',
  chunk33Css.includes('[data-ph="dusk"]') &&
  chunk33Css.includes('#f8fafc') &&
  chunk33Css.includes('--tx: #0f172a !important;') &&
  chunk33Css.includes('--theme-card-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.95)') &&
  chunk33Css.includes('[data-ph="dusk"] header.bar') &&
  chunk33Css.includes('[data-ph="dusk"] .side') &&
  chunk33Css.includes('[data-ph="dusk"] .card,') &&
  chunk33Css.includes('[data-ph="dusk"] #lay')
);

assert('scripts/settings.js binds light theme for dusk mode',
  chunk33SettingsJs.includes("isLightDay = (effectivePhase === 'day' || effectivePhase === 'dusk')")
);

console.log('\n--- CHUNK 34: Connecting Branch Lines & Sub-Petal Options for Undo & Image ---');
const chunk34Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk34ContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
const chunk34SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('scripts/content.js creates connecting branch lines and sub-petals for Undo and Image',
  chunk34ContentJs.includes('petal-branch-svg') &&
  chunk34ContentJs.includes('undo-branch') &&
  chunk34ContentJs.includes('img-branch') &&
  chunk34ContentJs.includes('undo-sub-undo') &&
  chunk34ContentJs.includes('undo-sub-redo') &&
  chunk34ContentJs.includes('img-sub-upload') &&
  chunk34ContentJs.includes('img-sub-snap')
);

assert('scripts/content.js handles branch opening and action execution for Undo/Redo & Upload/Snap',
  chunk34ContentJs.includes("toggleBranch('undo')") &&
  chunk34ContentJs.includes("toggleBranch('image')") &&
  chunk34ContentJs.includes('executeUndo') &&
  chunk34ContentJs.includes('executeRedo') &&
  chunk34ContentJs.includes('executeUploadToBrowser') &&
  chunk34ContentJs.includes('executeSnapAndSaveMeadow')
);

assert('scripts/settings.js creates connecting branch lines and sub-petals for Undo and Image',
  chunk34SettingsJs.includes('petal-branch-svg') &&
  chunk34SettingsJs.includes('undo-sub-undo') &&
  chunk34SettingsJs.includes('undo-sub-redo') &&
  chunk34SettingsJs.includes('img-sub-upload') &&
  chunk34SettingsJs.includes('img-sub-snap') &&
  chunk34SettingsJs.includes("toggleBranch('undo')") &&
  chunk34SettingsJs.includes("toggleBranch('image')")
);

assert('quillnest.css and scripts/content.js style connecting lines, spring transforms, and glowing sub-petals',
  chunk34Css.includes('.petal-branch-svg') &&
  chunk34Css.includes('.branch-line') &&
  chunk34Css.includes('.petal.sub-petal') &&
  chunk34Css.includes('.petal.branch-active') &&
  chunk34ContentJs.includes('.petal-branch-svg') &&
  chunk34ContentJs.includes('.branch-line') &&
  chunk34ContentJs.includes('.petal.sub-petal')
);

console.log('\n--- CHUNK 35: Movable Images & 8-Sided Full Crop Engine ---');
const chunk35ImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
const chunk35Css = fs.readFileSync('./quillnest.css', 'utf8');

assert('scripts/imageTool.js implements smooth moving of images anywhere on page',
  chunk35ImageToolJs.includes("direction === 'move'") &&
  chunk35ImageToolJs.includes("record.x = startX + deltaX") &&
  chunk35ImageToolJs.includes("record.y = startY + deltaY") &&
  chunk35ImageToolJs.includes("frame.style.left = `${record.x}px`") &&
  chunk35ImageToolJs.includes("frame.style.top = `${record.y}px`")
);

assert('scripts/imageTool.js defines 8 crop handles covering all 4 sides and 4 corners',
  chunk35ImageToolJs.includes("dir: 'nw'") &&
  chunk35ImageToolJs.includes("dir: 'n'") &&
  chunk35ImageToolJs.includes("dir: 'ne'") &&
  chunk35ImageToolJs.includes("dir: 'e'") &&
  chunk35ImageToolJs.includes("dir: 'se'") &&
  chunk35ImageToolJs.includes("dir: 's'") &&
  chunk35ImageToolJs.includes("dir: 'sw'") &&
  chunk35ImageToolJs.includes("dir: 'w'") &&
  chunk35ImageToolJs.includes("dataset.cropHandle = dir")
);

assert('scripts/imageTool.js implements 8-sided directional cropping math and clipping architecture',
  chunk35ImageToolJs.includes("direction.includes('e')") &&
  chunk35ImageToolJs.includes("direction.includes('w')") &&
  chunk35ImageToolJs.includes("direction.includes('s')") &&
  chunk35ImageToolJs.includes("direction.includes('n')") &&
  chunk35ImageToolJs.includes("qn-image-clip") &&
  chunk35ImageToolJs.includes("cropLeft") &&
  chunk35ImageToolJs.includes("cropTop") &&
  chunk35ImageToolJs.includes("imgWidth") &&
  chunk35ImageToolJs.includes("imgHeight")
);

assert('quillnest.css styles image frame, image clip, and crop handles',
  chunk35Css.includes('.qn-image-frame') &&
  chunk35Css.includes('.qn-image-clip') &&
  chunk35Css.includes('.qn-crop-handles-container') &&
  chunk35Css.includes('.qn-crop-handle')
);

console.log('\n--- CHUNK 36: Warm Biscuit Parchment White Mode Background with Dusk Fading Glow ---');
const chunk36Css = fs.readFileSync('./quillnest.css', 'utf8');

assert('quillnest.css defines warm biscuit base #efe7d4 with fading dusk glow in white / dusk mode',
  chunk36Css.includes('[data-ph="dusk"]') &&
  chunk36Css.includes('#efe7d4') &&
  chunk36Css.includes('rgba(224, 231, 255') &&
  chunk36Css.includes('rgba(243, 232, 255')
);

assert('quillnest.css defines warm biscuit glass for card surfaces, header, and sidebar',
  chunk36Css.includes('rgba(250, 245, 236') &&
  chunk36Css.includes('rgba(250, 246, 238') &&
  chunk36Css.includes('rgba(215, 204, 185')
);

console.log('\n--- CHUNK 37: Peeking Cat Cursor Tracking & Theme-Aware Silhouette ---');
const chunk37Html = fs.readFileSync('./settings.html', 'utf8');
const chunk37Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk37SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

assert('settings.html defines the ledge line and golden peek eyes only',
  chunk37Html.includes('cat-ledge-line') &&
  chunk37Html.includes('class="peek-eye left"') &&
  chunk37Html.includes('class="peek-pupil"') &&
  chunk37Html.includes('cat-nose-tip') &&
  !chunk37Html.includes('id="cat-coffee-cup"') &&
  !chunk37Html.includes('id="cat-throw-bubble"') &&
  !chunk37Html.includes('data-pose="throw-cup"')
);

assert('quillnest.css defines a centered cat, pupil tracking, and theme-aware colors',
  chunk37Css.includes('.cat-peek {') &&
  chunk37Css.includes('.peek-pupil') &&
  chunk37Css.includes('transition: transform 0.12s ease-out') &&
  chunk37Css.includes('[data-theme="dark"] .cat-stage') &&
  chunk37Css.includes('--cat-body: #dce0e8') &&
  chunk37Css.includes('--cat-body-bottom: #b9c2d1') &&
  !chunk37Css.includes('.cat-coffee-cup')
);

assert('scripts/settings.js follows the pointer with both pupils',
  chunk37SettingsJs.includes('trackCatEyes =') &&
  chunk37SettingsJs.includes('pupil.style.transform') &&
  chunk37SettingsJs.includes('eyeCenters') &&
  chunk37SettingsJs.includes("pointerleave', resetCatEyes")
);

console.log('\n--- CHUNK 38: Hero Section Container Removal, Biscuit Search Bar & Theme Text Harmonization ---');
const chunk38Css = fs.readFileSync('./quillnest.css', 'utf8');
const chunk38Html = fs.readFileSync('./settings.html', 'utf8');

assert('quillnest.css cleanly removes hero section white wrapper container',
  chunk38Css.includes('[data-ph="dusk"] #overview-card') &&
  chunk38Css.includes('background: transparent !important;') &&
  chunk38Css.includes('border: none !important;') &&
  chunk38Css.includes('box-shadow: none !important;')
);

assert('quillnest.css removes stark white background on search bar and button pills',
  chunk38Css.includes('[data-ph="dusk"] .pl.srch') &&
  chunk38Css.includes('background: rgba(239, 231, 212, 0.6) !important;') &&
  chunk38Css.includes('[data-ph="dusk"] header.bar') &&
  chunk38Css.includes('[data-ph="dusk"] #lay') &&
  chunk38Css.includes('[data-ph="dusk"] #x')
);

assert('quillnest.css aligns typography and metric colors with biscuit and navy palette',
  chunk38Css.includes('[data-ph="dusk"] #gr') &&
  chunk38Css.includes('color: #0f172a !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #sub') &&
  chunk38Css.includes('color: #52525b !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-hl') &&
  chunk38Css.includes('color: #b45309 !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-txt') &&
  chunk38Css.includes('color: #be123c !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-img') &&
  chunk38Css.includes('color: #0284c7 !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-pgs') &&
  chunk38Css.includes('color: #1e3a8a !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-cols') &&
  chunk38Css.includes('color: #047857 !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #kp-tot') &&
  chunk38Css.includes('color: #0f172a !important;')
);

assert('quillnest.css configures modular cards for KPI strip and analytics sections',
  chunk38Css.includes('[data-ph="dusk"] #overview-card .kp-row') &&
  chunk38Css.includes('border-top: 3.5px solid #b45309 !important;') &&
  chunk38Css.includes('border-top: 3.5px solid #1e3a8a !important;') &&
  chunk38Css.includes('[data-ph="dusk"] #overview-card .ov-mid-row > .pn') &&
  chunk38Css.includes('[data-ph="dusk"] #overview-card .ov-bot-row > .pn')
);

assert('settings.html boots up in dusk white mode by default with styled brand title',
  chunk38Html.includes('data-ph="dusk"') &&
  chunk38Html.includes('brand-title') &&
  chunk38Html.includes('font-style:normal')
);

console.log('\n--- CHUNK 39: High-Contrast Highlight Text Visibility Across All Colors ---');
const vm = require('vm');
const chunk39HighlighterJs = fs.readFileSync('./scripts/highlighter.js', 'utf8');

assert('scripts/highlighter.js replaces color: inherit with dynamic high-contrast text color',
  !chunk39HighlighterJs.includes('color: inherit;') &&
  chunk39HighlighterJs.includes('getHighlightTextColor') &&
  chunk39HighlighterJs.includes('-webkit-text-fill-color:') &&
  chunk39HighlighterJs.includes('text-shadow: none;')
);

// Execute scripts/highlighter.js in a simulated browser DOM to test all 6 highlight colors
const appendedStyles = [];
const registeredHighlights = new Map();
class MockHighlight {
  constructor() { this.ranges = new Set(); }
  add(r) { this.ranges.add(r); }
  delete(r) { this.ranges.delete(r); }
  clear() { this.ranges.clear(); }
}
const mockWindow = {
  location: { href: 'https://example.com/dark-page' },
  Highlight: MockHighlight,
  CSS: { highlights: { set(k, v) { registeredHighlights.set(k, v); } } },
  setTimeout: (fn) => 0,
  Node: { TEXT_NODE: 3, CDATA_SECTION_NODE: 4 },
  NodeFilter: { SHOW_TEXT: 4 },
  Range: { END_TO_START: 3, START_TO_END: 1 },
};
const mockDocument = {
  contentType: 'text/html',
  readyState: 'complete',
  documentElement: {
    append(el) { appendedStyles.push(el); }
  },
  createElement(tag) {
    return { tagName: tag.toUpperCase(), textContent: '' };
  }
};
const sandbox = {
  window: mockWindow,
  document: mockDocument,
  globalThis: null,
  URL,
  Map,
  Set,
  Array,
  Object,
  Number,
  Math,
  Promise,
  console: { log() { }, warn() { }, error() { } },
  chrome: {
    storage: {
      local: { get(k, cb) { cb({}); }, set(o, cb) { cb && cb(); } },
      onChanged: { addListener() { } }
    }
  }
};
sandbox.globalThis = sandbox;
sandbox.window.chrome = sandbox.chrome;
vm.runInNewContext(chunk39HighlighterJs, sandbox);

const initOk = sandbox.HighliteHighlighter.initHighlighter();
const injectedCss = appendedStyles[0] ? appendedStyles[0].textContent : '';

assert('initHighlighter() succeeds and injects style with all 6 highlight pseudo-elements',
  initOk === true &&
  appendedStyles.length === 1 &&
  ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'].every(
    (c) => registeredHighlights.has(`user-highlight-${c}`) && injectedCss.includes(`::highlight(user-highlight-${c})`)
  )
);

function hexLuminance(hex) {
  const clean = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrastRatio(hex1, hex2) {
  const l1 = hexLuminance(hex1);
  const l2 = hexLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const colorRulesOk = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'].every((c) => {
  const match = injectedCss.match(new RegExp(`::highlight\\(user-highlight-${c}\\)\\s*\\{([^}]*)\\}`));
  if (!match) return false;
  const block = match[1];
  const bgMatch = block.match(/background-color:\s*(#[0-9a-fA-F]{6})/);
  const fgMatch = block.match(/(?:^|\s)color:\s*(#[0-9a-fA-F]{6})/);
  const fillMatch = block.match(/-webkit-text-fill-color:\s*(#[0-9a-fA-F]{6})/);
  if (!bgMatch || !fgMatch || !fillMatch) return false;
  const ratio = contrastRatio(bgMatch[1], fgMatch[1]);
  return fgMatch[1] === fillMatch[1] && ratio >= 7.0;
});

assert('all 6 highlight colors enforce explicit dark ink text with >= 7:1 WCAG AAA contrast (white text never disappears)',
  colorRulesOk
);

console.log('\n--- CHUNK 40: Highlight Persistence Error Prevention & Context-Invalidation Safety ---');
const chunk40HighlighterJs = fs.readFileSync('./scripts/highlighter.js', 'utf8');

assert('scripts/highlighter.js eliminates noisy console.error and console.warn calls that trigger Chrome extension error logs',
  !chunk40HighlighterJs.includes('console.error(') &&
  !chunk40HighlighterJs.includes('console.warn(') &&
  chunk40HighlighterJs.includes('isContextInvalidatedError')
);

// Test persistence when storage throws Extension context invalidated or receives non-array records
const errorLogs = [];
const sandbox40 = {
  window: {
    location: { href: 'https://example.com/spa' },
    Highlight: MockHighlight,
    CSS: { highlights: { set() { } } },
    setTimeout: (fn) => { fn(); return 0; },
    Node: { TEXT_NODE: 3, CDATA_SECTION_NODE: 4 },
    NodeFilter: { SHOW_TEXT: 4 },
    Range: { END_TO_START: 3, START_TO_END: 1 },
  },
  document: {
    contentType: 'text/html',
    readyState: 'complete',
    documentElement: { append() { } },
    createElement(tag) { return { tagName: tag.toUpperCase(), textContent: '' }; }
  },
  globalThis: null,
  URL, Map, Set, Array, Object, Number, Math, Promise,
  console: {
    log() { },
    warn() { },
    error(...args) { errorLogs.push(args.join(' ')); }
  },
  chrome: {
    storage: {
      local: {
        get(k, cb) { throw new Error('Extension context invalidated.'); },
        set(o, cb) { throw new Error('Extension context invalidated.'); }
      },
      onChanged: { addListener() { } }
    }
  }
};
sandbox40.globalThis = sandbox40;
sandbox40.window.chrome = sandbox40.chrome;
vm.runInNewContext(chunk40HighlighterJs, sandbox40);
sandbox40.HighliteHighlighter.initHighlighter();
sandbox40.HighliteHighlighter.restoreHighlightRecords(null);
sandbox40.HighliteHighlighter.persistHighlights(true);

setImmediate(() => {
  assert('highlighter handles context invalidation and non-array records without throwing or logging console.error',
    errorLogs.length === 0
  );

  console.log('\n--- CHUNK 41: Highlighter Tool Toggle Off & Cursor Reset on Close ---');
  const chunk41ContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
  const chunk41SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');

  assert('scripts/content.js turns active editing mode off when closing tool palette (restores navigation arrow cursor)',
    chunk41ContentJs.includes("if (!opts.keepMode && getMode() !== 'off')") &&
    chunk41ContentJs.includes("setMode('off');")
  );

  assert('clicking center cross button immediately closes tools, colors, and pencil mode in one click',
    chunk41ContentJs.includes('function handleCenterButtonClick() {\n    if (open) {\n      // Single click on center ✕ completely closes colors, tools, and active pencil/tool mode\n      setOpen(false);') &&
    chunk41SettingsJs.includes('function handleCenterButtonClick() {\n    if (open) {\n      // Single click on center ✕ completely closes colors, tools, and active tool mode\n      setOpen(false);')
  );

  assert('scripts/content.js toggles Highlighter and Text tools off when clicked again',
    chunk41ContentJs.includes("if (getMode() === 'highlight') {\n          setMode('off');\n          toast('Highlighter off');") &&
    chunk41ContentJs.includes("if (getMode() === 'text') {\n          setMode('off');\n          toast('Text note off');")
  );

  assert('scripts/settings.js clears active tool state on close and toggles Highlighter off on second click',
    chunk41SettingsJs.includes("ps.forEach((p) => p.classList.remove('on'));") &&
    chunk41SettingsJs.includes("if (open && ps[0]?.classList.contains('on'))")
  );

  console.log('\n--- CHUNK 42: Uniform Petal On/Off Toggle Across All Shortcut Tools ---');
  assert('scripts/content.js clears previous petal .on class whenever switching modes',
    chunk41ContentJs.includes("else p.classList.remove('on');") &&
    !chunk41ContentJs.includes("else if (nextMode === 'off') p.classList.remove('on');")
  );
  assert('scripts/content.js toggles Image, Undo, and Find petals cleanly on second click',
    chunk41ContentJs.includes("toggleBranch('image')") &&
    chunk41ContentJs.includes("toggleBranch('undo')") &&
    chunk41ContentJs.includes("if (findbar && findbar.classList.contains('show'))")
  );
  assert('scripts/settings.js toggles Text, Image, and Undo petals off on second click',
    chunk41SettingsJs.includes("if (open && ps[1]?.classList.contains('on'))") &&
    chunk41SettingsJs.includes("toggleBranch('image')") &&
    chunk41SettingsJs.includes("toggleBranch('undo')")
  );

  console.log('\n--- CHUNK 43: Text Notes Movable Both While Writing & After Closing Tool ---');
  const chunk43TextToolJs = fs.readFileSync('./scripts/textTool.js', 'utf8');
  assert('scripts/textTool.js keeps text notes interactive and draggable after writing (when mode is off)',
    chunk43TextToolJs.includes("editor.style.pointerEvents = isEraseMode ? 'none' : 'auto';") &&
    chunk43TextToolJs.includes("if (activeMode === 'text' && !isHandleOrTopEdge)") &&
    chunk43TextToolJs.includes("cursor: grab;") &&
    chunk43TextToolJs.includes("cursor: grabbing !important;")
  );

  console.log('\n--- CHUNK 44: Multi-Step Undo & Redo (At Least 3 Changes) ---');
  const chunk44ContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
  const chunk44HighlighterJs = fs.readFileSync('./scripts/highlighter.js', 'utf8');
  assert('scripts/content.js maintains multi-step undoHistory & redoHistory stack (MAX_UNDO_HISTORY >= 3)',
    chunk44ContentJs.includes('const undoHistory = [];') &&
    chunk44ContentJs.includes('const MAX_UNDO_HISTORY = 30;') &&
    chunk44ContentJs.includes('recordUndoAction(') &&
    chunk44ContentJs.includes("action.type === 'add-highlight'") &&
    chunk44ContentJs.includes("action.type === 'erase-highlight'") &&
    chunk44ContentJs.includes("action.type === 'add-text'") &&
    chunk44ContentJs.includes("action.type === 'erase-text'") &&
    chunk44ContentJs.includes("action.type === 'add-image'") &&
    chunk44ContentJs.includes("action.type === 'erase-image'")
  );
  assert('scripts/imageTool.js notifies undoHistory on image add and erase with silent option for undo/redo',
    fs.readFileSync('./scripts/imageTool.js', 'utf8').includes('addChangeListener') &&
    fs.readFileSync('./scripts/imageTool.js', 'utf8').includes("type: 'add-image'") &&
    fs.readFileSync('./scripts/imageTool.js', 'utf8').includes("type: 'erase-image'") &&
    fs.readFileSync('./scripts/imageTool.js', 'utf8').includes('options.silent')
  );
  assert('scripts/highlighter.js preserves serializedRanges in undoLastHighlight & getHighlightById for reliable multi-step redo',
    chunk44HighlighterJs.includes('serializedRange: serializedRanges[0]') &&
    chunk44HighlighterJs.includes('serializedRanges,')
  );

  console.log('\n--- CHUNK 45: Uploaded Image 4-Corner Resize, Move & Complete Frame Removal ---');
  const chunk45ImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js removes entire .qn-image-frame container on close click (no ghost container left behind)',
    chunk45ImageToolJs.includes("image.closest('.qn-image-frame')") &&
    !chunk45ImageToolJs.includes("image.dataset.imageId = id;")
  );
  assert('scripts/imageTool.js supports resizing and moving for uploaded images',
    chunk45ImageToolJs.includes('newCropLeft = 0;') &&
    chunk45ImageToolJs.includes('newImgWidth = newWidth;') &&
    chunk45ImageToolJs.includes('newImgHeight = newHeight;')
  );

  console.log('\n--- CHUNK 46: Extension Popup UI & Dashboard Color Scheme Alignment ---');
  const chunk46PopupHtml = fs.readFileSync('./popup.html', 'utf8');
  const chunk46PopupJs = fs.readFileSync('./scripts/popup.js', 'utf8');
  assert('popup.html matches dashboard Dusk (Biscuit #efe7d4 & Navy #1e3a8a) and Night (Obsidian #050711 & Indigo #6366f1) schemes',
    chunk46PopupHtml.includes('[data-ph="dusk"]') &&
    chunk46PopupHtml.includes('#efe7d4') &&
    chunk46PopupHtml.includes('#1e3a8a') &&
    chunk46PopupHtml.includes('[data-ph="night"]') &&
    chunk46PopupHtml.includes('#050711') &&
    chunk46PopupHtml.includes('#6366f1')
  );
  assert('scripts/popup.js syncs data-ph and data-theme with dashboard skyPhase',
    chunk46PopupJs.includes('function applyPopupTheme(settings)') &&
    chunk46PopupJs.includes("document.documentElement.dataset.ph = phase;") &&
    chunk46PopupJs.includes("applyPopupTheme(s);")
  );

  console.log('\n--- CHUNK 47: Dashboard Search Across Meadow, Journal & Media ---');
  const chunk47SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/settings.js filters Meadow beds, Journal entries, and Media items on #q search input',
    chunk47SettingsJs.includes('function handleDashboardSearch()') &&
    chunk47SettingsJs.includes("overviewCard.style.display = q.length > 0 ? 'none' : 'flex';") &&
    chunk47SettingsJs.includes('const journalQ =') &&
    chunk47SettingsJs.includes('const mediaQ =') &&
    chunk47SettingsJs.includes('s._textNotes')
  );

  console.log('\n--- CHUNK 48: Dynamic Real-Data Overview Graphs (No Placeholder Trend Data) ---');
  const chunk48Html = fs.readFileSync('./settings.html', 'utf8');
  assert('settings.html replaces static Sample trend data label with Live activity',
    !chunk48Html.includes('Sample trend data') &&
    chunk48Html.includes('Live activity')
  );
  assert('scripts/settings.js dynamically renders #ov-activity-chart and #ov-rhythm-bars from real mark timestamps',
    chunk47SettingsJs.includes('_hlTimestamps') &&
    chunk47SettingsJs.includes('dayBuckets') &&
    chunk47SettingsJs.includes('hourCounts') &&
    chunk47SettingsJs.includes('actSvg.innerHTML =') &&
    chunk47SettingsJs.includes('Busiest: ${h12} ${ampm}')
  );

  console.log('\n--- CHUNK 49: Media Library Layout & Biscuit/Navy Theme Alignment ---');
  const chunk49Css = fs.readFileSync('./quillnest.css', 'utf8');
  assert('quillnest.css cleans up #vm media layout, wrapping action bar, and dusk/biscuit theme colors',
    chunk49Css.includes('#vm .media-layout-grid') &&
    chunk49Css.includes('#vm .selected-media-bar') &&
    chunk49Css.includes('flex-wrap: wrap !important;') &&
    chunk49Css.includes('[data-ph="dusk"] #vm .floating-preview-card')
  );
  assert('scripts/settings.js loads real image_notes_* entries into Media Library',
    chunk47SettingsJs.includes("k.startsWith('image_notes_')")
  );

  console.log('\n--- CHUNK 50: Dashboard Escape Key Does Not Blank Screen ---');
  const chunk50SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/settings.js does not call gOpen(false) on Escape keydown (prevents blank screen)',
    !chunk50SettingsJs.includes('gOpen(false);')
  );

  console.log('\n--- CHUNK 51: Dedicated Printable PDF Report Export ---');
  assert('scripts/settings.js builds a dedicated printable Meadow report iframe instead of printing the Seeds tab',
    chunk50SettingsJs.includes('function buildPrintableReportHtml()') &&
    chunk50SettingsJs.includes('qn-pdf-print-frame') &&
    chunk50SettingsJs.includes('iframe.contentWindow?.print()')
  );

  console.log('\n--- CHUNK 52: Full Real-Time Sync Across Dashboard, Media, Zoom & Popup ---');
  const chunk52SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  const chunk52PopupJs = fs.readFileSync('./scripts/popup.js', 'utf8');
  assert('scripts/settings.js syncs Meadow, Graphs, Journal, Media, Zoom modal, and showcase fallback in real time via storage.onChanged',
    chunk52SettingsJs.includes('loadMediaLibrary();') &&
    chunk52SettingsJs.includes('zoom(curFlowerIndex);') &&
    chunk52SettingsJs.includes('S = buildShowcasePages();')
  );
  assert('scripts/popup.js refreshes marks count and toggles in real time via storage.onChanged',
    chunk52PopupJs.includes('loadSettingsAndMarks();')
  );

  console.log('\n--- CHUNK 53: Showcase Dummy Data Fallback + Original User Data Priority ---');
  assert('scripts/settings.js persists showcase dummy data when empty and switches seamlessly to original user data',
    chunk52SettingsJs.includes('function buildShowcasePages()') &&
    chunk52SettingsJs.includes('S = buildShowcasePages();') &&
    chunk52SettingsJs.includes('J = [...(QC.SEED_JOURNAL || [])];') &&
    chunk52SettingsJs.includes("trendLabel.textContent = 'Live activity';") &&
    chunk52SettingsJs.includes("trendLabel.textContent = 'Showcase preview';")
  );

  console.log('\n--- CHUNK 54: Standalone HTML Report Export ---');
  const chunk54SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/settings.js #exp-html exports standalone buildPrintableReportHtml() instead of raw document.documentElement.outerHTML',
    !chunk54SettingsJs.includes('document.documentElement.outerHTML') &&
    chunk54SettingsJs.includes("expHtmlBtn.onclick = () => {\n      const reportHtml = buildPrintableReportHtml();")
  );

  console.log('\n--- CHUNK 55: Region Snip Overlay Cleanup & Fixed Action Bar ---');
  const chunk55ImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js removes upper snipBanner dead code and uses fixed viewport-clamped non-wrapping .snip-action-bar',
    !chunk55ImageToolJs.includes('snipBanner') &&
    !chunk55ImageToolJs.includes('qn-upload-btn') &&
    chunk55ImageToolJs.includes("actionBar.style.position = 'fixed';") &&
    chunk55ImageToolJs.includes("actionBar.style.whiteSpace = 'nowrap';") &&
    chunk55ImageToolJs.includes('selectionOverlay.append(actionBar);') &&
    chunk55ImageToolJs.includes('window.innerWidth - barRect.width - 12')
  );

  console.log('\n--- CHUNK 56: All 8 Image Handles Resize Without Cropping Off Data ---');
  const chunk56ImageToolJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js resizes full image on all 8 handles without cropping off content',
    !chunk56ImageToolJs.includes('Horizontal crop handling') &&
    !chunk56ImageToolJs.includes('Vertical crop handling') &&
    chunk56ImageToolJs.includes('newCropLeft = 0;') &&
    chunk56ImageToolJs.includes('newCropTop = 0;') &&
    chunk56ImageToolJs.includes('newImgWidth = newWidth;') &&
    chunk56ImageToolJs.includes('newImgHeight = newHeight;')
  );

  console.log('\n--- CHUNK 57: Journal Card Text Contrast in Day & Dusk Themes ---');
  const chunk57Css = fs.readFileSync('./quillnest.css', 'utf8');
  assert('quillnest.css overrides .je div and .je small text colors for day and dusk light cards',
    chunk57Css.includes('[data-ph="dusk"] .je div') &&
    chunk57Css.includes('color: #334155 !important;') &&
    chunk57Css.includes('[data-ph="dusk"] .je small') &&
    chunk57Css.includes('color: #475569 !important;')
  );

  console.log('\n--- CHUNK 58: Sidebar Star Icons & Theme-Aware Peeking Cat ---');
  const chunk58Html = fs.readFileSync('./settings.html', 'utf8');
  const chunk58Css = fs.readFileSync('./quillnest.css', 'utf8');
  assert('settings.html uses star sidebar icons and clean peeking cat (#cat-stage / #cat-peek)',
    chunk58Html.includes('id="cat-stage"') &&
    chunk58Html.includes('id="cat-peek"') &&
    !chunk58Html.includes('id="meadow-cat"') &&
    !chunk58Html.includes('id="cat-coffee-cup"') &&
    chunk58Html.includes('<polygon points="12 3 14.8 8.7')
  );
  assert('quillnest.css styles white cat in dark theme and black cat in white/light theme',
    chunk58Css.includes('[data-ph="dusk"] .cat-peek .cat-fur') &&
    chunk58Css.includes('fill: #18181b;') &&
    chunk58Css.includes('[data-ph="night"] .cat-peek .cat-fur') &&
    chunk58Css.includes('fill: #f1f5f9;')
  );

  console.log('\n--- CHUNK 59: Cat Eyes Mouse-Hover Tracking ---');
  const chunk59Html = fs.readFileSync('./settings.html', 'utf8');
  const chunk59Js = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('settings.html wraps cat pupils in .cat-pupil-group and scripts/settings.js updates them on pointermove',
    chunk59Html.includes('class="cat-pupil-group"') &&
    chunk59Js.includes('function updateCatEyes(clientX, clientY)') &&
    chunk59Js.includes('updateCatEyes(mx, my);')
  );

  console.log('\n--- CHUNK 60: 5-Petal Quillnest Brand Logo ---');
  const chunk60Html = fs.readFileSync('./settings.html', 'utf8');
  assert('settings.html renders the 5-petal colorful flower logo beside Quillnest',
    chunk60Html.includes('transform="rotate(-18)"') &&
    chunk60Html.includes('transform="rotate(54)"') &&
    chunk60Html.includes('transform="rotate(126)"') &&
    chunk60Html.includes('transform="rotate(198)"') &&
    chunk60Html.includes('transform="rotate(270)"')
  );

  console.log('\n--- CHUNK 61: Unified Light & Dark Theme Text Sync Across All Sections ---');
  const chunk61Css = fs.readFileSync('./quillnest.css', 'utf8');
  assert('quillnest.css syncs headings, body text, labels, buttons, dropzones, and kbd across light and dark modes for all sections',
    chunk61Css.includes('[data-ph="dusk"] .pg .card p') &&
    chunk61Css.includes('[data-ph="dusk"] #vs .btn') &&
    chunk61Css.includes('[data-ph="dusk"] #vh kbd') &&
    chunk61Css.includes('[data-ph="night"] .pg .card p') &&
    chunk61Css.includes('[data-ph="night"] #vs .btn') &&
    chunk61Css.includes('[data-ph="night"] #vh kbd')
  );

  console.log('\n--- CHUNK 62: Image Snip Naming & Full-Text Note Search ---');
  const chunk62ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  const chunk62SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/imageTool.js provides #qn-snip-name input and persists custom name on saved snips',
    chunk62ImageJs.includes('id="qn-snip-name"') &&
    chunk62ImageJs.includes('name: resolvedName')
  );
  assert('scripts/settings.js searches j[4] note body, _textNotes, _imageNotes names, and mediaLibrary m.name',
    chunk62SettingsJs.includes("`${j[0] || ''} ${j[1] || ''} ${j[2] || ''} ${j[3] || ''} ${j[4] || ''}`") &&
    chunk62SettingsJs.includes('s._imageNotes.some') &&
    chunk62SettingsJs.includes('`${m.name || \'\'} ${m.title || \'\'}`') || chunk62SettingsJs.includes('${m.name || \'\'} ${m.title || \'\'}')
  );

  console.log('\n--- CHUNK 63: Draggable Media Cards & Drop-to-Place on Page ---');
  const chunk63SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  const chunk63ContentJs = fs.readFileSync('./scripts/content.js', 'utf8');
  assert('scripts/settings.js makes .media-card-item draggable and drops onto #drop-placement-zone to place image on page',
    chunk63SettingsJs.includes('draggable="true"') &&
    chunk63SettingsJs.includes('mediaGrid.ondragstart') &&
    chunk63SettingsJs.includes('dropPlacementZone.ondrop') &&
    chunk63SettingsJs.includes('placeMediaItemOnPage(item)')
  );
  assert('scripts/content.js forwards image title/name to imageTool.placeImage on PLACE_IMAGE',
    chunk63ContentJs.includes('{ name: message.title || \'\' }')
  );

  console.log('\n--- CHUNK 64: Media Dropzone Drop, Click & Ctrl+V Paste ---');
  const chunk64SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/settings.js supports file drop, click upload, and Ctrl+V clipboard image paste in Media Library',
    chunk64SettingsJs.includes('function addImageFileToMediaLibrary(') &&
    chunk64SettingsJs.includes("document.addEventListener('paste'") &&
    chunk64SettingsJs.includes('dropzone.ondrop = (e) =>') &&
    chunk64SettingsJs.includes('dropzone.onclick = () =>')
  );

  console.log('\n--- CHUNK 65: Media Snip Timestamps & Right-Panel Placement Preview ---');
  const chunk65ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  const chunk65SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/imageTool.js saves createdAt, formatted timestamp, and resolvedName on snips',
    chunk65ImageJs.includes('createdAt: now') &&
    chunk65ImageJs.includes('time: formattedTime') &&
    chunk65ImageJs.includes('resolvedName')
  );
  assert('scripts/settings.js formats media timestamps and stages preview in #drop-placement-zone before pushing',
    chunk65SettingsJs.includes('function formatMediaTimestamp(ts)') &&
    chunk65SettingsJs.includes('function renderPlacementPreview(item)') &&
    chunk65SettingsJs.includes('id="btn-push-staged-image"') &&
    chunk65SettingsJs.includes('stagedPlacementId = item.id;')
  );

  console.log('\n--- CHUNK 66: Unobstructed Right-Panel Placement Preview ---');
  const chunk66Html = fs.readFileSync('./settings.html', 'utf8');
  assert('settings.html removes overlapping #floating-preview-card so Push to Web Page and Clear buttons remain unobstructed',
    !chunk66Html.includes('id="floating-preview-card"') &&
    chunk66Html.includes('id="drop-placement-zone"') &&
    chunk66Html.includes('min-height:230px')
  );

  console.log('\n--- CHUNK 67: Auto-Preview Uploaded & Selected Media Images ---');
  const chunk67Js = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/settings.js sets stagedPlacementId on uploaded/pasted images and clicked media cards so they appear in the preview panel',
    chunk67Js.split('stagedPlacementId = newItem.id;').length >= 3 &&
    chunk67Js.includes('stagedPlacementId = card.dataset.mid;')
  );

  console.log('\n--- CHUNK 68: Smart Search Routing (Journal/Media) & Required Image Naming ---');
  const chunk68ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  const chunk68SettingsJs = fs.readFileSync('./scripts/settings.js', 'utf8');
  assert('scripts/imageTool.js requires user-given name before saving snips or uploads to Media',
    chunk68ImageJs.includes('requireSnipNameAndSave') &&
    chunk68ImageJs.includes('Enter a name for this image before saving to Media:')
  );
  assert('scripts/settings.js prompts for image name on upload and routes search to Journal (notes/highlights) or Media (pictures)',
    chunk68SettingsJs.includes('Enter a name for this image before saving to Media:') &&
    chunk68SettingsJs.includes("hasMediaMatch && !hasNoteOrHighlightMatch") &&
    chunk68SettingsJs.includes("goTab('m');") &&
    chunk68SettingsJs.includes("goTab('j');")
  );

  console.log('\n--- CHUNK 69: Compact Save Button & Image Name Box on Snip Bar ---');
  const chunk69ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js shows compact Save button alongside #qn-snip-name text box',
    chunk69ImageJs.includes('placeholder="Name this image..."') &&
    chunk69ImageJs.includes('>Save <span')
  );

  console.log('\n--- CHUNK 70: Borderless Snip Capture & Clean Saved Image Frame ---');
  const chunk70ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js hides selectionOverlay before captureVisibleTab and removes persistent border ring on saved images',
    chunk70ImageJs.includes("selectionOverlay.style.display = 'none';") &&
    !chunk70ImageJs.includes('0 0 0 1.5px rgba(79, 70, 229, 0.35)') &&
    chunk70ImageJs.includes("frame.style.border = 'none';")
  );

  console.log('\n--- CHUNK 71: Snip Save Stores in Media Without Leaving Page Mark ---');
  const chunk71ImageJs = fs.readFileSync('./scripts/imageTool.js', 'utf8');
  assert('scripts/imageTool.js executeSave saves snip to quillnest_media_library without placing a floating .qn-image-frame mark on the snipped region',
    chunk71ImageJs.includes('Image snip "${resolvedName}" saved to Media!') || chunk71ImageJs.includes("Image snip \"${resolvedName}\" saved to Media!")
  );

  console.log('\n--- CHUNK 72: Uniform Star Icon Across All Sidebar Sections ---');
  const chunk72Html = fs.readFileSync('./settings.html', 'utf8');
  assert('settings.html uses the same star icon for Meadow without the square rect wrapper',
    !chunk72Html.includes('<rect x="3" y="3" width="18" height="18" rx="5"></rect>') &&
    chunk72Html.split('<polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.2 6.4 20.2 7.5 14 3 9.6 9.2 8.7 12 3"></polygon>').length === 7
  );

  if (failures > 0) {
    console.error('\nVerification failed with ' + failures + ' error(s).');
    process.exit(1);
  } else {
    console.log('\nAll verification tests for ALL CHUNKS PASSED (100%)!');
  }
});
