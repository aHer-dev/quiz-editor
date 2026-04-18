// editor.js — Quiz-Editor (Offline-Version für GitHub Pages / USB)
// Speichert Quizze in IndexedDB, Bilder als base64 — kein Server nötig.

const QUESTION_TYPES = {

  single: {
    id: 'single',
    label: '1 aus 4',
    icon: '☑️',
    desc: 'Eine richtige Antwort, vier Optionen',

    createDefault() {
      return {
        type: 'single',
        text: '',
        image: null,
        imageSettings: createDefaultImageSettings(),
        imageLayout: 'auto',
        timeLimit: 20,
        points: 1000,
        doubled: false,
        answers: [
          { id: 'a', text: '', correct: false },
          { id: 'b', text: '', correct: false },
          { id: 'c', text: '', correct: false },
          { id: 'd', text: '', correct: false },
        ],
      };
    },

    renderAnswers(q) {
      const colors = ['#e21b3c', '#1368ce', '#26890c', '#ffa602'];
      const labels = ['A', 'B', 'C', 'D'];
      return `
        <div class="answers-section">
          <label>Antworten — Kreis anklicken um die richtige zu markieren</label>
          <div class="single-answers">
            ${q.answers.map((a, i) => `
              <div class="answer-input-row ${a.correct ? 'is-correct' : ''}" data-answer-idx="${i}">
                <div class="answer-color-dot" style="background:${colors[i]};"></div>
                <span style="font-weight:800; font-size:0.85rem; color:${colors[i]}; min-width:1.2rem;">${labels[i]}</span>
                <input class="answer-text-field" type="text" maxlength="120"
                       placeholder="Antwort ${labels[i]}…"
                       value="${escHtml(a.text)}"
                       data-answer-text="${i}" />
                <input class="correct-radio" type="radio"
                       name="correct-${q._id}"
                       title="Als richtige Antwort markieren"
                       ${a.correct ? 'checked' : ''}
                       data-answer-correct="${i}" />
              </div>`).join('')}
          </div>
        </div>`;
    },

    readAnswers(q, card) {
      return q.answers.map((a, i) => ({
        id: a.id,
        text: card.querySelector(`[data-answer-text="${i}"]`)?.value.trim() || '',
        correct: card.querySelector(`[data-answer-correct="${i}"]`)?.checked || false,
      }));
    },

    validateAnswers(q) {
      const empty = q.answers.filter(a => !a.text);
      if (empty.length > 0) return { ok: false, error: 'Alle vier Antwortfelder müssen ausgefüllt sein.' };
      const correct = q.answers.filter(a => a.correct);
      if (correct.length !== 1) return { ok: false, error: 'Genau eine Antwort muss als richtig markiert sein.' };
      return { ok: true };
    },
  },

  truefalse: {
    id: 'truefalse',
    label: 'Wahr / Falsch',
    icon: '⚖️',
    desc: 'Richtig oder Falsch',

    createDefault() {
      return {
        type: 'truefalse',
        text: '',
        image: null,
        imageSettings: createDefaultImageSettings(),
        imageLayout: 'auto',
        timeLimit: 15,
        points: 1000,
        doubled: false,
        answers: [
          { id: 'true',  text: 'Wahr',  correct: false },
          { id: 'false', text: 'Falsch', correct: false },
        ],
      };
    },

    renderAnswers(q) {
      const trueCorrect  = q.answers.find(a => a.id === 'true')?.correct;
      const falseCorrect = q.answers.find(a => a.id === 'false')?.correct;
      return `
        <div class="answers-section">
          <label>Welche Aussage ist richtig? Feld anklicken.</label>
          <div class="truefalse-answers">
            <div class="tf-option ${trueCorrect ? 'selected' : ''}" data-val="true"
                 onclick="tfSelect(this, '${q._id}', 'true')">
              ✅ Wahr
            </div>
            <div class="tf-option ${falseCorrect ? 'selected' : ''}" data-val="false"
                 onclick="tfSelect(this, '${q._id}', 'false')">
              ❌ Falsch
            </div>
          </div>
          <input type="hidden" id="tf-correct-${q._id}"
                 value="${trueCorrect ? 'true' : falseCorrect ? 'false' : ''}" />
        </div>`;
    },

    readAnswers(q, card) {
      const val = card.querySelector(`#tf-correct-${q._id}`)?.value;
      return [
        { id: 'true',  text: 'Wahr',  correct: val === 'true'  },
        { id: 'false', text: 'Falsch', correct: val === 'false' },
      ];
    },

    validateAnswers(q) {
      const correct = q.answers.filter(a => a.correct);
      if (correct.length !== 1) return { ok: false, error: 'Bitte Wahr oder Falsch als richtige Antwort auswählen.' };
      return { ok: true };
    },
  },

  hotspot: {
    id: 'hotspot',
    label: 'Bildklick',
    icon: '📍',
    desc: 'Schüler tippen auf eine Stelle im Bild',

    createDefault() {
      return {
        type: 'hotspot',
        text: '',
        image: null,
        imageSettings: createDefaultImageSettings(),
        imageLayout: 'auto',
        timeLimit: 20,
        points: 1000,
        doubled: false,
        correctArea: null,
        hotspotPan: { x: 50, y: 50 },
        answers: [],
      };
    },

    renderAnswers(q) {
      if (!q.image) {
        return `<div class="hotspot-hint">📍 Bitte zuerst ein Bild hochladen — dann kann der korrekte Bereich markiert werden.</div>`;
      }
      const ca = q.correctArea || { cx: 50, cy: 50, rx: 18, ry: 12, rotation: 0 };
      if (!q.correctArea) q.correctArea = { ...ca };
      const pan = q.hotspotPan || { x: 50, y: 50 };
      const rad = (ca.rotation || 0) * Math.PI / 180;
      const rxHx = ca.cx + ca.rx * Math.cos(rad);
      const rxHy = ca.cy + ca.rx * Math.sin(rad);
      const ryHx = ca.cx - ca.ry * Math.sin(rad);
      const ryHy = ca.cy + ca.ry * Math.cos(rad);
      const rotDist = ca.ry + 12;
      const rotHx = ca.cx - rotDist * Math.sin(rad);
      const rotHy = ca.cy - rotDist * Math.cos(rad);
      return `
        <div class="answers-section">
          <label>Korrekten Bereich markieren — Oval verschieben, skalieren, drehen:</label>
          <div class="hotspot-editor-frame" id="hotspot-frame-${q._id}">
            <img src="${q.image}" alt="Hotspot"
              style="width:100%;height:100%;object-fit:cover;object-position:${pan.x}% ${pan.y}%;display:block;pointer-events:none;" />
            <svg id="hotspot-svg-${q._id}" viewBox="0 0 100 100" preserveAspectRatio="none"
                 style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;">
              <ellipse id="hotspot-ellipse-${q._id}"
                cx="${ca.cx}" cy="${ca.cy}" rx="${ca.rx}" ry="${ca.ry}"
                fill="rgba(34,197,94,0.18)" stroke="#22c55e" stroke-width="0.6"
                stroke-dasharray="2.5,1.2"
                transform="rotate(${ca.rotation || 0},${ca.cx},${ca.cy})"
                style="cursor:move;" />
              <circle id="hotspot-center-${q._id}" cx="${ca.cx}" cy="${ca.cy}" r="2"
                fill="#22c55e" stroke="#fff" stroke-width="0.4" style="cursor:move;" />
              <circle id="hotspot-rx-${q._id}" cx="${rxHx}" cy="${rxHy}" r="1.8"
                fill="#3b82f6" stroke="#fff" stroke-width="0.4" style="cursor:ew-resize;" />
              <circle id="hotspot-ry-${q._id}" cx="${ryHx}" cy="${ryHy}" r="1.8"
                fill="#3b82f6" stroke="#fff" stroke-width="0.4" style="cursor:ns-resize;" />
              <line id="hotspot-rot-line-${q._id}"
                x1="${ca.cx}" y1="${ca.cy}" x2="${rotHx}" y2="${rotHy}"
                stroke="#f59e0b" stroke-width="0.4" stroke-dasharray="1.5,1" />
              <circle id="hotspot-rot-${q._id}" cx="${rotHx}" cy="${rotHy}" r="1.8"
                fill="#f59e0b" stroke="#fff" stroke-width="0.4" style="cursor:grab;" />
            </svg>
          </div>
          <div class="hotspot-editor-hint">
            <span style="color:#22c55e;">●</span> Oval/Mitte: verschieben &nbsp;
            <span style="color:#3b82f6;">●</span> Breite/Höhe &nbsp;
            <span style="color:#f59e0b;">●</span> Drehen &nbsp;—&nbsp;
            Hintergrund ziehen: Bild schwenken
            <button class="reset-crop-btn" onclick="resetHotspotPan('${q._id}')"
              style="display:inline-block;margin-left:0.5rem;padding:0.15rem 0.55rem;font-size:0.74rem;">
              Ausschnitt zurücksetzen
            </button>
          </div>
        </div>`;
    },

    readAnswers() { return []; },

    validateAnswers(q) {
      if (!q.image) return { ok: false, error: 'Hotspot-Frage braucht ein Bild.' };
      if (!hasCompleteHotspotArea(q.correctArea)) return { ok: false, error: 'Bitte den korrekten Bereich auf dem Bild markieren.' };
      return { ok: true };
    },
  },
};

const TIME_OPTIONS   = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const POINTS_OPTIONS = [500, 1000, 2000];
const IMAGE_MODE_OPTIONS = [
  { id: 'fit',  label: 'Ganzes Bild' },
  { id: 'crop', label: 'Ausschnitt'  },
];

// -----------------------------------------------------------
// Zustand des Editors
// -----------------------------------------------------------
let questions             = [];
let _idCounter            = 0;
let editingQuizId         = null;
let imageDragState        = null;
let activeImageDropZoneId = null;
let hotspotDragState      = null;
let hotspotPanDragState   = null;

function newId() { return `q${++_idCounter}`; }

function clamp(value, min, max, fallback = min) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function createDefaultImageSettings() {
  return { mode: 'fit', focusX: 50, focusY: 50, zoom: 1 };
}

function normalizeImageSettings(input) {
  const raw = input || {};
  return {
    mode:   raw.mode === 'crop' ? 'crop' : 'fit',
    focusX: clamp(raw.focusX, 0, 100, 50),
    focusY: clamp(raw.focusY, 0, 100, 50),
    zoom:   clamp(raw.zoom, 1, 2.5, 1),
  };
}

function hasCompleteHotspotArea(correctArea) {
  return Boolean(
    correctArea &&
    Number.isFinite(Number(correctArea.cx)) &&
    Number.isFinite(Number(correctArea.cy)) &&
    Number.isFinite(Number(correctArea.rx)) &&
    Number.isFinite(Number(correctArea.ry)) &&
    Number(correctArea.rx) > 0 &&
    Number(correctArea.ry) > 0
  );
}

function buildQuizId(title) {
  const slug = String(title || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return slug || `quiz-${Date.now()}`;
}

function getQuestionById(qId) {
  return questions.find(q => q._id === qId) || null;
}

function buildEditorImageStyle(imageSettings) {
  const s = normalizeImageSettings(imageSettings);
  if (s.mode === 'crop') {
    return [
      'width:100%', 'height:100%', 'max-width:none', 'max-height:none',
      'object-fit:cover',
      `object-position:${s.focusX}% ${s.focusY}%`,
      `transform:scale(${s.zoom})`,
      `transform-origin:${s.focusX}% ${s.focusY}%`,
    ].join('; ');
  }
  return [
    'width:100%', 'height:100%', 'max-width:none', 'max-height:none',
    'object-fit:contain', 'object-position:center center', 'transform:none',
  ].join('; ');
}

// -----------------------------------------------------------
// DOM-Initialisierung
// -----------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  renderAddButtons();
  initializeEditorMode();
  initDragAndDrop();

  document.getElementById('btn-save').addEventListener('click', saveQuiz);
  document.getElementById('btn-cancel').addEventListener('click', () => {
    window.location.href = 'index.html';
  });

  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop',     e => e.preventDefault());
  document.addEventListener('pointermove',   handleImageDrag);
  document.addEventListener('pointerup',     stopImageDrag);
  document.addEventListener('pointercancel', stopImageDrag);
  document.addEventListener('pointermove',   handleHotspotDrag);
  document.addEventListener('pointerup',     stopHotspotDrag);
  document.addEventListener('pointercancel', stopHotspotDrag);
  document.addEventListener('pointermove',   handleHotspotPan);
  document.addEventListener('pointerup',     stopHotspotPan);
  document.addEventListener('pointercancel', stopHotspotPan);
});

// Quiz aus IndexedDB laden wenn ?id=... in der URL steht.
async function initializeEditorMode() {
  const params = new URLSearchParams(window.location.search);
  const quizId = params.get('id');
  if (!quizId) return;

  editingQuizId = quizId;
  document.title = 'Quiz bearbeiten';
  document.getElementById('editor-title').textContent = 'Quiz bearbeiten';

  const btn = document.getElementById('btn-save');
  btn.disabled    = true;
  btn.textContent = 'Quiz wird geladen...';

  try {
    const quiz = await loadQuizLocal(quizId);
    if (!quiz) throw new Error('Quiz nicht gefunden.');

    document.getElementById('quiz-title').value = quiz.title       || '';
    document.getElementById('quiz-desc').value  = quiz.description || '';

    questions = (quiz.questions || []).map(q => ({
      type:          q.type         || 'single',
      text:          q.text         || '',
      image:         q.image        || null,
      imageSettings: normalizeImageSettings(q.imageSettings),
      imageLayout:   q.imageLayout  || 'auto',
      timeLimit:     q.timeLimit    || 20,
      points:        q.points       || 1000,
      doubled:       q.doubled === true,
      correctArea:   q.correctArea  || null,
      hotspotPan:    q.hotspotPan   || { x: 50, y: 50 },
      answers:       Array.isArray(q.answers) ? q.answers : [],
      _id:           newId(),
    }));

    const list = document.getElementById('questions-list');
    list.innerHTML = '';
    questions.forEach(renderQuestion);
    updateQuestionsCount();
  } catch (e) {
    showErrorBanner(`Quiz konnte nicht geladen werden: ${e.message}`);
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Quiz speichern';
  }
}

// -----------------------------------------------------------
// "Frage hinzufügen"-Buttons aus QUESTION_TYPES generieren
// -----------------------------------------------------------
function renderAddButtons() {
  const container = document.getElementById('add-type-btns');
  container.innerHTML = Object.values(QUESTION_TYPES).map(t => `
    <button class="add-type-btn" onclick="addQuestion('${t.id}')">
      <span class="type-icon">${t.icon}</span>
      <span class="type-name">${t.label}</span>
      <span class="type-desc">${t.desc}</span>
    </button>`).join('');
}

function addQuestion(typeId) {
  const def = QUESTION_TYPES[typeId];
  if (!def) return;
  const q = def.createDefault();
  q._id = newId();
  questions.push(q);
  renderQuestion(q);
  updateQuestionsCount();
  setTimeout(() => {
    document.getElementById(`card-${q._id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 50);
}
window.addQuestion = addQuestion;

// -----------------------------------------------------------
// Frage als DOM-Karte rendern (oder neu rendern)
// -----------------------------------------------------------
function renderQuestion(q) {
  const list     = document.getElementById('questions-list');
  const existing = document.getElementById(`card-${q._id}`);
  const def      = QUESTION_TYPES[q.type];
  const idx      = questions.findIndex(x => x._id === q._id);
  const imageSettings = normalizeImageSettings(q.imageSettings);
  const isCropMode    = imageSettings.mode === 'crop';
  const isCollapsed   = collapsedIds.has(q._id);

  const html = `
    <div class="question-card${isCollapsed ? ' collapsed' : ''}" id="card-${q._id}" draggable="true">
      <div class="q-header">
        <span class="q-drag-handle" title="Ziehen zum Sortieren">⠿⠿</span>
        <span class="q-number">Frage ${idx + 1}</span>
        <span class="q-collapsed-preview"></span>

        <div class="type-tabs">
          ${Object.values(QUESTION_TYPES).map(t => `
            <button class="type-tab ${q.type === t.id ? 'active' : ''}"
                    onclick="changeType('${q._id}', '${t.id}')">
              ${t.icon} ${t.label}
            </button>`).join('')}
        </div>

        <div class="q-move-btns">
          <button onclick="moveQuestion('${q._id}', -1)" title="Nach oben">↑</button>
          <button onclick="moveQuestion('${q._id}',  1)" title="Nach unten">↓</button>
        </div>
        <button class="q-preview-btn" onclick="openPreview('${q._id}')" title="Vorschau">👁 Vorschau</button>
        <button class="q-collapse-btn" onclick="toggleCollapse('${q._id}')" title="Ein-/Ausklappen">
          <span class="collapse-icon">${isCollapsed ? '▶' : '▼'}</span>
        </button>
        <button class="q-delete-btn" onclick="deleteQuestion('${q._id}')" title="Frage löschen">🗑</button>
      </div>

      <div class="q-body">
        <textarea class="q-text-input"
                  placeholder="Frage eingeben…"
                  maxlength="300"
                  oninput="syncField('${q._id}', 'text', this.value)"
        >${escHtml(q.text)}</textarea>

        <div class="image-drop-zone" id="drop-${q._id}"
             ondragenter="onDragEnter(this)"
             ondragleave="onDragLeave(this)"
             ondrop="onDrop(event, '${q._id}')"
             onmouseenter="setActiveDropZone('${q._id}')">

          <input id="file-${q._id}" type="file" accept="image/*"
                 onchange="onFileSelect(event, '${q._id}')" />

          <div class="drop-placeholder" id="drop-placeholder-${q._id}"
               style="${q.image ? 'display:none' : ''}"
               onclick="triggerImageSelect(event, '${q._id}')">
            <span class="drop-icon">🖼️</span>
            <span class="drop-label">Bild hinzufügen (optional)</span>
            <span class="drop-hint">Hierher ziehen, klicken oder Strg+V</span>
          </div>

          <div class="image-uploading" id="drop-uploading-${q._id}">
            <span>⏳</span> Wird geladen…
          </div>

          <div class="image-preview" id="drop-preview-${q._id}"
               style="${q.image ? 'display:flex' : 'display:none'}">
            <div class="image-preview-toolbar">
              <div class="image-mode-toggle">
                ${IMAGE_MODE_OPTIONS.map(option => `
                  <button class="image-mode-btn ${imageSettings.mode === option.id ? 'active' : ''}"
                          data-image-mode="${option.id}"
                          onclick="setImageMode(event, '${q._id}', '${option.id}')">
                    ${option.label}
                  </button>`).join('')}
              </div>
              <div class="image-preview-actions">
                <button class="replace-img-btn"
                        onclick="triggerImageSelect(event, '${q._id}')">Bild ersetzen</button>
                <button class="remove-img-btn"
                        onclick="removeImage(event, '${q._id}')">X Bild entfernen</button>
              </div>
            </div>
            <div class="image-layout-row">
              <span class="image-layout-label">Layout auf der Tafel:</span>
              <div class="image-layout-toggle">
                <button class="image-mode-btn ${(q.imageLayout || 'auto') === 'auto'  ? 'active' : ''}"
                        data-image-layout="auto"
                        onclick="setImageLayout(event, '${q._id}', 'auto')">Auto</button>
                <button class="image-mode-btn ${(q.imageLayout || 'auto') === 'side'  ? 'active' : ''}"
                        data-image-layout="side"
                        onclick="setImageLayout(event, '${q._id}', 'side')">◧ Bild links</button>
                <button class="image-mode-btn ${(q.imageLayout || 'auto') === 'stack' ? 'active' : ''}"
                        data-image-layout="stack"
                        onclick="setImageLayout(event, '${q._id}', 'stack')">⬆ Bild oben</button>
              </div>
            </div>

            <div class="image-stage-note">Live-Vorschau für die spätere Quizansicht</div>

            <div class="image-editor-stage ${isCropMode ? 'crop-mode' : ''}"
                 id="image-stage-${q._id}"
                 style="aspect-ratio: ${q.imageLayout === 'side' ? '3 / 4' : '16 / 9'}"
                 onpointerdown="startImageDrag(event, '${q._id}')">
              <img id="image-stage-img-${q._id}"
                   src="${q.image || ''}"
                   alt="Vorschau"
                   style="${buildEditorImageStyle(imageSettings)}" />
              <div class="image-stage-overlay" id="image-stage-overlay-${q._id}">
                ${isCropMode ? 'Im Bild ziehen, um den Ausschnitt zu wählen' : 'Ganzes Bild sichtbar'}
              </div>
            </div>

            <div class="image-crop-controls ${isCropMode ? '' : 'hidden'}"
                 id="crop-controls-${q._id}">
              <div class="image-slider-row">
                <label for="zoom-${q._id}">Zoom</label>
                <input id="zoom-${q._id}" type="range" min="1" max="2.5" step="0.05"
                       value="${imageSettings.zoom}"
                       oninput="setImageZoom('${q._id}', this.value)" />
                <span class="zoom-value" id="zoom-value-${q._id}">${imageSettings.zoom.toFixed(2)}x</span>
              </div>
              <div class="image-crop-help">
                Ziehe das Bild direkt in der Vorschau. So bestimmst du, was später sichtbar ist.
              </div>
              <button class="reset-crop-btn"
                      onclick="resetImageCrop(event, '${q._id}')">Ausschnitt zurücksetzen</button>
            </div>
          </div>
        </div>

        <div class="time-row">
          <label>⏱ Zeitlimit:</label>
          <div class="time-chips">
            ${TIME_OPTIONS.map(s => `
              <button class="time-chip ${q.timeLimit === s ? 'active' : ''}"
                      onclick="setTimeLimit('${q._id}', ${s})">
                ${s}s
              </button>`).join('')}
          </div>
        </div>

        <div class="time-row">
          <label>⭐ Punkte:</label>
          <div class="time-chips">
            ${POINTS_OPTIONS.map(p => `
              <button class="points-chip ${q.points === p ? 'active' : ''}"
                      data-pts="${p}"
                      onclick="setPoints('${q._id}', ${p})">
                ${p}
              </button>`).join('')}
            <button class="points-chip doubled-toggle ${q.doubled ? 'active' : ''}"
                    id="doubled-btn-${q._id}"
                    onclick="toggleDoubled('${q._id}')">
              ×2 Schwer
            </button>
          </div>
        </div>

        ${def.renderAnswers(q)}

      </div>
    </div>`;

  if (existing) {
    existing.outerHTML = html;
  } else {
    list.insertAdjacentHTML('beforeend', html);
  }
  if (isCollapsed) applyCollapseState(q._id);
  maybeInitHotspot(q);
}

function rerenderNumbers() {
  questions.forEach((q, idx) => {
    const el = document.querySelector(`#card-${q._id} .q-number`);
    if (el) el.textContent = `Frage ${idx + 1}`;
  });
}

function changeType(qId, newType) {
  const q = questions.find(x => x._id === qId);
  if (!q || q.type === newType) return;
  const fresh = QUESTION_TYPES[newType].createDefault();
  q.type    = newType;
  q.answers = fresh.answers;
  renderQuestion(q);
}
window.changeType = changeType;

function syncField(qId, field, value) {
  const q = questions.find(x => x._id === qId);
  if (q) q[field] = value;
}
window.syncField = syncField;

function setTimeLimit(qId, seconds) {
  const q = questions.find(x => x._id === qId);
  if (!q) return;
  q.timeLimit = seconds;
  const card = document.getElementById(`card-${qId}`);
  card.querySelectorAll('.time-chip').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.textContent) === seconds);
  });
}
window.setTimeLimit = setTimeLimit;

function setPoints(qId, pts) {
  const q = questions.find(x => x._id === qId);
  if (!q) return;
  q.points = pts;
  const card = document.getElementById(`card-${qId}`);
  card.querySelectorAll('.points-chip').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.pts) === pts);
  });
}
window.setPoints = setPoints;

function toggleDoubled(qId) {
  const q = questions.find(x => x._id === qId);
  if (!q) return;
  q.doubled = !q.doubled;
  const btn = document.getElementById(`doubled-btn-${qId}`);
  if (btn) btn.classList.toggle('active', q.doubled);
}
window.toggleDoubled = toggleDoubled;

function tfSelect(el, qId, val) {
  const card = document.getElementById(`card-${qId}`);
  card.querySelectorAll('.tf-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  card.querySelector(`#tf-correct-${qId}`).value = val;
}
window.tfSelect = tfSelect;

function moveQuestion(qId, dir) {
  const idx    = questions.findIndex(x => x._id === qId);
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= questions.length) return;
  [questions[idx], questions[newIdx]] = [questions[newIdx], questions[idx]];
  const list  = document.getElementById('questions-list');
  const cards = [...list.children];
  const a = cards[idx];
  const b = cards[newIdx];
  if (dir === -1) list.insertBefore(a, b);
  else            list.insertBefore(b, a);
  rerenderNumbers();
}
window.moveQuestion = moveQuestion;

function deleteQuestion(qId) {
  if (questions.length === 1) {
    alert('Das Quiz muss mindestens eine Frage haben.');
    return;
  }
  questions = questions.filter(x => x._id !== qId);
  collapsedIds.delete(qId);
  document.getElementById(`card-${qId}`)?.remove();
  rerenderNumbers();
  updateQuestionsCount();
}
window.deleteQuestion = deleteQuestion;

function updateQuestionsCount() {
  const el      = document.getElementById('questions-count');
  const toolbar = document.getElementById('questions-toolbar');
  if (!el) return;
  const n = questions.length;
  el.textContent = `${n} Frage${n !== 1 ? 'n' : ''}`;
  if (toolbar) toolbar.style.display = n > 0 ? 'flex' : 'none';
}

// -----------------------------------------------------------
// Einklappen / Ausklappen
// -----------------------------------------------------------
const collapsedIds = new Set();

function toggleCollapse(qId) {
  if (collapsedIds.has(qId)) { collapsedIds.delete(qId); } else { collapsedIds.add(qId); }
  applyCollapseState(qId);
}
window.toggleCollapse = toggleCollapse;

function applyCollapseState(qId) {
  const card = document.getElementById('card-' + qId);
  if (!card) return;
  const isCollapsed = collapsedIds.has(qId);
  card.classList.toggle('collapsed', isCollapsed);
  const icon = card.querySelector('.collapse-icon');
  if (icon) icon.textContent = isCollapsed ? '▶' : '▼';
  if (isCollapsed) {
    const preview  = card.querySelector('.q-collapsed-preview');
    if (preview) {
      const textarea = card.querySelector('.q-text-input');
      const q        = questions.find(x => x._id === qId);
      const text     = (textarea ? textarea.value.trim() : (q ? q.text : '')) || '';
      preview.textContent = (text.slice(0, 72) || '(Kein Fragetext)') + (text.length > 72 ? '…' : '');
    }
  }
}

function collapseAll() {
  questions.forEach(q => collapsedIds.add(q._id));
  questions.forEach(q => applyCollapseState(q._id));
}
window.collapseAll = collapseAll;

function expandAll() {
  collapsedIds.clear();
  questions.forEach(q => applyCollapseState(q._id));
}
window.expandAll = expandAll;

// -----------------------------------------------------------
// Drag-and-Drop zum Sortieren
// -----------------------------------------------------------
let dragSrcId   = null;
let dragAllowed = false;

function initDragAndDrop() {
  const list = document.getElementById('questions-list');
  if (!list || list._dndInit) return;
  list._dndInit = true;

  const indicator = document.createElement('div');
  indicator.className = 'drop-indicator';

  list.addEventListener('pointerdown', e => {
    dragAllowed = !!e.target.closest('.q-drag-handle');
  });

  list.addEventListener('dragstart', e => {
    if (!dragAllowed) { e.preventDefault(); return; }
    dragAllowed = false;
    const card = e.target.closest('.question-card');
    if (!card) { e.preventDefault(); return; }
    dragSrcId = card.id.replace('card-', '');
    card.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragSrcId);
  });

  list.addEventListener('dragover', e => {
    if (!dragSrcId) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const card = e.target.closest('.question-card');
    if (!card || card.id === 'card-' + dragSrcId) return;
    const rect = card.getBoundingClientRect();
    if (e.clientY < rect.top + rect.height / 2) list.insertBefore(indicator, card);
    else card.insertAdjacentElement('afterend', indicator);
  });

  list.addEventListener('dragleave', e => {
    if (!list.contains(e.relatedTarget)) indicator.remove();
  });

  list.addEventListener('drop', e => {
    if (!dragSrcId) return;
    e.preventDefault();
    e.stopPropagation();
    if (indicator.parentNode === list) {
      const srcEl = document.getElementById('card-' + dragSrcId);
      list.insertBefore(srcEl, indicator);
      const newOrder = [...list.querySelectorAll('.question-card')].map(el => el.id.replace('card-', ''));
      questions.sort((a, b) => newOrder.indexOf(a._id) - newOrder.indexOf(b._id));
    }
    rerenderNumbers();
    dndCleanup(indicator);
  });

  list.addEventListener('dragend', () => dndCleanup(indicator));
}

function dndCleanup(indicator) {
  const list = document.getElementById('questions-list');
  if (list) list.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
  if (indicator) indicator.remove();
  dragSrcId = null;
}

// -----------------------------------------------------------
// Bildupload — Drag & Drop Events
// -----------------------------------------------------------
function onDragEnter(zone) { zone.classList.add('dragover'); }
function onDragLeave(zone) { zone.classList.remove('dragover'); }
window.onDragEnter = onDragEnter;
window.onDragLeave = onDragLeave;

function onDrop(event, qId) {
  event.preventDefault();
  const zone = document.getElementById(`drop-${qId}`);
  zone.classList.remove('dragover');
  const file = event.dataTransfer?.files?.[0];
  if (file) uploadImage(file, qId);
}
window.onDrop = onDrop;

function onFileSelect(event, qId) {
  const file = event.target.files?.[0];
  if (file) uploadImage(file, qId);
}
window.onFileSelect = onFileSelect;

function triggerImageSelect(event, qId) {
  event.preventDefault();
  event.stopPropagation();
  document.getElementById(`file-${qId}`)?.click();
}
window.triggerImageSelect = triggerImageSelect;

function setActiveDropZone(qId) { activeImageDropZoneId = qId; }
window.setActiveDropZone = setActiveDropZone;

document.addEventListener('paste', (event) => {
  const items = event.clipboardData?.items;
  if (!items) return;
  let imageFile = null;
  for (const item of items) {
    if (item.type.startsWith('image/')) { imageFile = item.getAsFile(); break; }
  }
  if (!imageFile) return;
  const qId = activeImageDropZoneId || questions[0]?._id;
  if (!qId) return;
  const zone = document.getElementById(`drop-${qId}`);
  if (zone) {
    zone.classList.add('dragover');
    setTimeout(() => zone.classList.remove('dragover'), 600);
  }
  uploadImage(imageFile, qId);
});

// -----------------------------------------------------------
// Bild einlesen (offline — kein Server, alles base64)
// -----------------------------------------------------------
async function uploadImage(file, qId) {
  if (!file.type.startsWith('image/')) {
    alert('Bitte nur Bilddateien hochladen (JPG, PNG, GIF, WebP).');
    return;
  }

  document.getElementById(`drop-placeholder-${qId}`).style.display = 'none';
  document.getElementById(`drop-uploading-${qId}`).style.display   = 'flex';
  document.getElementById(`drop-preview-${qId}`).style.display     = 'none';

  try {
    const dataUrl = await uploadImageLocal(file);

    const q = getQuestionById(qId);
    if (q) {
      q.image         = dataUrl;
      q.imageSettings = createDefaultImageSettings();
      if (q.type === 'hotspot') {
        if (!q.correctArea) q.correctArea = { cx: 50, cy: 50, rx: 18, ry: 12, rotation: 0 };
        const answersSection = document.querySelector(`#card-${qId} .answers-section, #card-${qId} .hotspot-hint`);
        if (answersSection) {
          answersSection.outerHTML = QUESTION_TYPES.hotspot.renderAnswers(q);
          initHotspotEditorEvents(qId);
        }
      }
    }

    const preview = document.getElementById(`drop-preview-${qId}`);
    document.getElementById(`file-${qId}`).style.display = 'none';
    preview.querySelector(`#image-stage-img-${qId}`).src  = dataUrl;
    updateImagePreviewUI(qId);
    preview.style.display = 'flex';
  } catch (e) {
    alert(`Fehler beim Lesen: ${e.message}`);
    document.getElementById(`drop-placeholder-${qId}`).style.display = '';
  } finally {
    document.getElementById(`drop-uploading-${qId}`).style.display = 'none';
  }
}

// -----------------------------------------------------------
// Bild entfernen (offline — kein Server-Delete nötig)
// -----------------------------------------------------------
function removeImage(event, qId) {
  event.preventDefault();
  event.stopPropagation();
  const q = questions.find(x => x._id === qId);
  if (!q) return;
  q.image         = null;
  q.imageSettings = createDefaultImageSettings();
  document.getElementById(`drop-preview-${qId}`).style.display   = 'none';
  document.getElementById(`drop-placeholder-${qId}`).style.display = '';
  const fileInput = document.getElementById(`file-${qId}`);
  if (fileInput) { fileInput.style.display = ''; fileInput.value = ''; }
}
window.removeImage = removeImage;

function updateImagePreviewUI(qId) {
  const q = getQuestionById(qId);
  if (!q || !q.image) return;
  q.imageSettings = normalizeImageSettings(q.imageSettings);
  const settings  = q.imageSettings;
  const stage     = document.getElementById(`image-stage-${qId}`);
  const image     = document.getElementById(`image-stage-img-${qId}`);
  const controls  = document.getElementById(`crop-controls-${qId}`);
  const overlay   = document.getElementById(`image-stage-overlay-${qId}`);
  const zoomInput = document.getElementById(`zoom-${qId}`);
  const zoomValue = document.getElementById(`zoom-value-${qId}`);

  stage?.classList.toggle('crop-mode', settings.mode === 'crop');
  controls?.classList.toggle('hidden', settings.mode !== 'crop');
  if (image)     image.style.cssText = buildEditorImageStyle(settings);
  if (overlay)   overlay.textContent = settings.mode === 'crop' ? 'Im Bild ziehen, um den Ausschnitt zu wählen' : 'Ganzes Bild sichtbar';
  if (zoomInput) zoomInput.value = String(settings.zoom);
  if (zoomValue) zoomValue.textContent = `${settings.zoom.toFixed(2)}x`;
  document.querySelectorAll(`#drop-preview-${qId} [data-image-mode]`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.imageMode === settings.mode);
  });
}

function setImageLayout(event, qId, layout) {
  event.preventDefault();
  event.stopPropagation();
  const q = getQuestionById(qId);
  if (!q) return;
  q.imageLayout = layout;
  document.querySelectorAll(`#drop-preview-${qId} [data-image-layout]`).forEach(btn => {
    btn.classList.toggle('active', btn.dataset.imageLayout === layout);
  });
  const stage = document.getElementById('image-stage-' + qId);
  if (stage) stage.style.aspectRatio = layout === 'side' ? '3 / 4' : '16 / 9';
}
window.setImageLayout = setImageLayout;

function setImageMode(event, qId, mode) {
  event.preventDefault();
  event.stopPropagation();
  const q = getQuestionById(qId);
  if (!q) return;
  q.imageSettings = { ...normalizeImageSettings(q.imageSettings), mode: mode === 'crop' ? 'crop' : 'fit' };
  updateImagePreviewUI(qId);
}
window.setImageMode = setImageMode;

function setImageZoom(qId, value) {
  const q = getQuestionById(qId);
  if (!q) return;
  q.imageSettings = { ...normalizeImageSettings(q.imageSettings), mode: 'crop', zoom: clamp(value, 1, 2.5, 1) };
  updateImagePreviewUI(qId);
}
window.setImageZoom = setImageZoom;

function resetImageCrop(event, qId) {
  event.preventDefault();
  event.stopPropagation();
  const q = getQuestionById(qId);
  if (!q) return;
  q.imageSettings = { mode: 'crop', focusX: 50, focusY: 50, zoom: 1 };
  updateImagePreviewUI(qId);
}
window.resetImageCrop = resetImageCrop;

function startImageDrag(event, qId) {
  const q = getQuestionById(qId);
  if (!q || !q.image) return;
  const settings = normalizeImageSettings(q.imageSettings);
  if (settings.mode !== 'crop') return;
  const stage = document.getElementById(`image-stage-${qId}`);
  if (!stage) return;
  event.preventDefault();
  event.stopPropagation();
  if (typeof stage.setPointerCapture === 'function') stage.setPointerCapture(event.pointerId);
  imageDragState = {
    qId, pointerId: event.pointerId,
    stageWidth:  Math.max(stage.clientWidth, 1),
    stageHeight: Math.max(stage.clientHeight, 1),
    startClientX: event.clientX, startClientY: event.clientY,
    startFocusX: settings.focusX, startFocusY: settings.focusY,
    zoom: settings.zoom,
  };
}
window.startImageDrag = startImageDrag;

function handleImageDrag(event) {
  if (!imageDragState || imageDragState.pointerId !== event.pointerId) return;
  const q = getQuestionById(imageDragState.qId);
  if (!q) return;
  const dxPercent  = ((event.clientX - imageDragState.startClientX) / imageDragState.stageWidth)  * 100;
  const dyPercent  = ((event.clientY - imageDragState.startClientY) / imageDragState.stageHeight) * 100;
  const zoomFactor = Math.max(imageDragState.zoom, 1);
  q.imageSettings = {
    ...normalizeImageSettings(q.imageSettings),
    mode:   'crop',
    focusX: clamp(imageDragState.startFocusX - (dxPercent / zoomFactor), 0, 100, 50),
    focusY: clamp(imageDragState.startFocusY - (dyPercent / zoomFactor), 0, 100, 50),
    zoom:   imageDragState.zoom,
  };
  updateImagePreviewUI(imageDragState.qId);
}

function stopImageDrag(event) {
  if (!imageDragState) return;
  if (event && imageDragState.pointerId !== event.pointerId) return;
  imageDragState = null;
}

// -----------------------------------------------------------
// Hotspot-Editor: Oval-Interaktion
// -----------------------------------------------------------
function initHotspotEditorEvents(qId) {
  const attach = (elId, mode) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      const frame = document.getElementById(`hotspot-frame-${qId}`);
      const q     = getQuestionById(qId);
      if (!frame || !q || !q.correctArea) return;
      hotspotDragState = {
        qId, mode,
        startClientX: e.clientX, startClientY: e.clientY,
        frameRect: frame.getBoundingClientRect(),
        startCa: { ...q.correctArea },
      };
      el.setPointerCapture?.(e.pointerId);
    });
  };
  attach(`hotspot-ellipse-${qId}`, 'move');
  attach(`hotspot-center-${qId}`,  'move');
  attach(`hotspot-rx-${qId}`,      'rx');
  attach(`hotspot-ry-${qId}`,      'ry');
  attach(`hotspot-rot-${qId}`,     'rot');

  const frame = document.getElementById(`hotspot-frame-${qId}`);
  if (frame) {
    frame.addEventListener('pointerdown', e => {
      if (hotspotDragState) return;
      const q = getQuestionById(qId);
      if (!q) return;
      e.preventDefault();
      const pan = q.hotspotPan || { x: 50, y: 50 };
      const img = frame.querySelector('img');
      const fw  = frame.clientWidth;
      const fh  = frame.clientHeight;
      const iw  = img?.naturalWidth  || 0;
      const ih  = img?.naturalHeight || 0;
      let xSens = 1.5, ySens = 1.5;
      if (iw > 0 && ih > 0 && fw > 0 && fh > 0) {
        const imgAR   = iw / ih;
        const frameAR = fw / fh;
        if (imgAR > frameAR) {
          const overflow = fh * imgAR - fw;
          xSens = overflow > 0 ? fw / overflow : 0;
          ySens = 0;
        } else if (imgAR < frameAR) {
          const overflow = fw / imgAR - fh;
          ySens = overflow > 0 ? fh / overflow : 0;
          xSens = 0;
        } else {
          xSens = 0; ySens = 0;
        }
      }
      hotspotPanDragState = {
        qId, pointerId: e.pointerId,
        startClientX: e.clientX, startClientY: e.clientY,
        frameRect: frame.getBoundingClientRect(),
        startPanX: pan.x, startPanY: pan.y,
        xSens, ySens,
      };
      frame.setPointerCapture?.(e.pointerId);
    });
  }
}
window.initHotspotEditorEvents = initHotspotEditorEvents;

function handleHotspotDrag(e) {
  if (!hotspotDragState) return;
  const { qId, mode, startClientX, startClientY, frameRect, startCa } = hotspotDragState;
  const q = getQuestionById(qId);
  if (!q || !q.correctArea) return;
  const dx  = (e.clientX - startClientX) / frameRect.width  * 100;
  const dy  = (e.clientY - startClientY) / frameRect.height * 100;
  const ca  = q.correctArea;
  const rad = (startCa.rotation || 0) * Math.PI / 180;
  if (mode === 'move') {
    ca.cx = clamp(startCa.cx + dx, 0, 100, 50);
    ca.cy = clamp(startCa.cy + dy, 0, 100, 50);
  } else if (mode === 'rx') {
    const local = dx * Math.cos(rad) + dy * Math.sin(rad);
    ca.rx = Math.max(3, startCa.rx + local);
  } else if (mode === 'ry') {
    const local = -dx * Math.sin(rad) + dy * Math.cos(rad);
    ca.ry = Math.max(3, startCa.ry + local);
  } else if (mode === 'rot') {
    const mx = (e.clientX - frameRect.left) / frameRect.width  * 100;
    const my = (e.clientY - frameRect.top)  / frameRect.height * 100;
    ca.rotation = Math.atan2(mx - startCa.cx, -(my - startCa.cy)) * 180 / Math.PI;
  }
  updateHotspotSVG(qId);
}

function stopHotspotDrag() { hotspotDragState = null; }

function handleHotspotPan(e) {
  if (!hotspotPanDragState) return;
  if (hotspotPanDragState.pointerId !== e.pointerId) return;
  const { qId, startClientX, startClientY, frameRect, startPanX, startPanY, xSens, ySens } = hotspotPanDragState;
  const q = getQuestionById(qId);
  if (!q) return;
  const dxPct = (e.clientX - startClientX) / frameRect.width  * 100;
  const dyPct = (e.clientY - startClientY) / frameRect.height * 100;
  q.hotspotPan = {
    x: clamp(startPanX - dxPct * xSens, 0, 100, 50),
    y: clamp(startPanY - dyPct * ySens, 0, 100, 50),
  };
  const img = document.querySelector(`#hotspot-frame-${qId} img`);
  if (img) img.style.objectPosition = `${q.hotspotPan.x}% ${q.hotspotPan.y}%`;
}

function stopHotspotPan(e) {
  if (!hotspotPanDragState) return;
  if (e && hotspotPanDragState.pointerId !== e.pointerId) return;
  hotspotPanDragState = null;
}

function resetHotspotPan(qId) {
  const q = getQuestionById(qId);
  if (!q) return;
  q.hotspotPan = { x: 50, y: 50 };
  const img = document.querySelector(`#hotspot-frame-${qId} img`);
  if (img) img.style.objectPosition = '50% 50%';
}
window.resetHotspotPan = resetHotspotPan;

function updateHotspotSVG(qId) {
  const q = getQuestionById(qId);
  if (!q || !q.correctArea) return;
  const { cx, cy, rx, ry, rotation } = q.correctArea;
  const rad = (rotation || 0) * Math.PI / 180;
  const set = (id, attrs) => {
    const el = document.getElementById(id);
    if (!el) return;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  };
  const rxHx = cx + rx * Math.cos(rad), rxHy = cy + rx * Math.sin(rad);
  const ryHx = cx - ry * Math.sin(rad), ryHy = cy + ry * Math.cos(rad);
  const rotD = ry + 12;
  const rotHx = cx - rotD * Math.sin(rad), rotHy = cy - rotD * Math.cos(rad);
  set(`hotspot-ellipse-${qId}`, { cx, cy, rx, ry, transform: `rotate(${rotation || 0},${cx},${cy})` });
  set(`hotspot-center-${qId}`,  { cx, cy });
  set(`hotspot-rx-${qId}`,      { cx: rxHx, cy: rxHy });
  set(`hotspot-ry-${qId}`,      { cx: ryHx, cy: ryHy });
  set(`hotspot-rot-${qId}`,     { cx: rotHx, cy: rotHy });
  set(`hotspot-rot-line-${qId}`,{ x1: cx, y1: cy, x2: rotHx, y2: rotHy });
}
window.updateHotspotSVG = updateHotspotSVG;

function maybeInitHotspot(q) {
  if (q.type !== 'hotspot' || !q.image) return;
  requestAnimationFrame(() => initHotspotEditorEvents(q._id));
}

// -----------------------------------------------------------
// Zustand aus dem DOM lesen
// -----------------------------------------------------------
function collectState() {
  const title = document.getElementById('quiz-title').value.trim();
  const desc  = document.getElementById('quiz-desc').value.trim();
  const qs = questions.map(q => {
    const card = document.getElementById(`card-${q._id}`);
    const def  = QUESTION_TYPES[q.type];
    q.text         = card.querySelector('.q-text-input')?.value.trim() || q.text;
    q.imageSettings = normalizeImageSettings(q.imageSettings);
    q.answers      = def.readAnswers(q, card);
    return q;
  });
  return { title, desc, questions: qs };
}

// -----------------------------------------------------------
// Validierung
// -----------------------------------------------------------
function validate(data) {
  if (!data.title) {
    document.getElementById('quiz-title').focus();
    return { error: 'Bitte einen Quiz-Titel eingeben.', qId: null };
  }
  if (data.questions.length === 0) {
    return { error: 'Das Quiz braucht mindestens eine Frage.', qId: null };
  }
  for (let i = 0; i < data.questions.length; i++) {
    const q   = data.questions[i];
    const n   = i + 1;
    if (!q.text) return { error: `Frage ${n}: Bitte einen Fragetext eingeben.`, qId: q._id };
    const def   = QUESTION_TYPES[q.type];
    const check = def.validateAnswers(q);
    if (!check.ok) return { error: `Frage ${n}: ${check.error}`, qId: q._id };
  }
  return null;
}

// -----------------------------------------------------------
// Quiz in IndexedDB speichern
// -----------------------------------------------------------
async function saveQuiz() {
  document.querySelectorAll('.question-card').forEach(c => { c.style.borderColor = ''; });
  hideErrorBanner();

  const data    = collectState();
  const problem = validate(data);

  if (problem) {
    showErrorBanner(problem.error);
    if (problem.qId) {
      const card = document.getElementById(`card-${problem.qId}`);
      if (card) {
        card.style.borderColor = 'var(--color-danger)';
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    return;
  }

  const id = editingQuizId || buildQuizId(data.title);

  const payload = {
    id,
    title:       data.title,
    description: data.desc,
    savedAt:     new Date().toISOString(),
    questions:   data.questions.map(q => ({
      type:          q.type,
      text:          q.text,
      image:         q.image || null,
      imageSettings: normalizeImageSettings(q.imageSettings),
      imageLayout:   q.imageLayout || 'auto',
      timeLimit:     q.timeLimit,
      points:        q.points,
      doubled:       q.doubled === true,
      correctArea:   q.correctArea || null,
      hotspotPan:    q.hotspotPan || { x: 50, y: 50 },
      answers:       q.answers,
    })),
  };

  const btn = document.getElementById('btn-save');
  btn.disabled    = true;
  btn.textContent = '⏳ Speichert…';

  try {
    await saveQuizLocal(payload);
    document.getElementById('success-quiz-name').textContent = `„${data.title}"`;
    document.getElementById('success-overlay').classList.remove('hidden');

    // Editor zurücksetzen damit "Weiteres Quiz erstellen" funktioniert
    questions = [];
    editingQuizId = null;
    document.getElementById('questions-list').innerHTML = '';
    document.getElementById('quiz-title').value = '';
    document.getElementById('quiz-desc').value  = '';
    updateQuestionsCount();
  } catch (e) {
    showErrorBanner(`Speichern fehlgeschlagen: ${e.message}`);
    btn.disabled    = false;
    btn.textContent = '💾 Quiz speichern';
  }
}

// -----------------------------------------------------------
// Quiz exportieren (Bilder sind bereits base64 → direkt einbettbar)
// -----------------------------------------------------------
async function exportQuiz() {
  hideErrorBanner();
  const data    = collectState();
  const problem = validate(data);
  if (problem) {
    showErrorBanner(problem.error);
    if (problem.qId) document.getElementById(`card-${problem.qId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const btn = document.getElementById('btn-export');
  btn.disabled    = true;
  btn.textContent = '⏳ Exportiert…';

  try {
    const quizId = editingQuizId || buildQuizId(data.title);

    const exportData = {
      __format:    'quiz-export-v1',
      id:          quizId,
      title:       data.title,
      description: data.desc,
      questions:   data.questions.map(q => ({
        type:          q.type,
        text:          q.text,
        image:         q.image || null,   // bereits base64
        imageSettings: normalizeImageSettings(q.imageSettings),
        imageLayout:   q.imageLayout || 'auto',
        timeLimit:     q.timeLimit,
        points:        q.points,
        doubled:       q.doubled === true,
        correctArea:   q.correctArea || null,
        hotspotPan:    q.hotspotPan || { x: 50, y: 50 },
        answers:       q.answers,
      })),
    };

    const json   = JSON.stringify(exportData, null, 2);
    const blob   = new Blob([json], { type: 'application/json' });
    const url    = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href     = url;
    anchor.download = `${data.title || 'quiz'}.quiz.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    showErrorBanner(`Export fehlgeschlagen: ${e.message}`);
  } finally {
    btn.disabled    = false;
    btn.textContent = '📦 Exportieren';
  }
}
window.exportQuiz = exportQuiz;

// -----------------------------------------------------------
// Vorschau — Zustand
// -----------------------------------------------------------
let previewQIndex    = 0;
let previewTab       = 'beamer'; // 'beamer' | 'student'
let studentAnswered  = null;     // null | Antwort-Index
let hotspotTapPos    = null;     // { x, y } in % | null
let hotspotConfirmed = false;

function openPreview(qId) {
  const idx = questions.findIndex(x => x._id === qId);
  previewQIndex = idx >= 0 ? idx : 0;
  resetPreviewInteraction();
  renderPreview();
  document.getElementById('preview-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
window.openPreview = openPreview;

function closePreview() {
  document.getElementById('preview-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}
window.closePreview = closePreview;

function resetPreviewInteraction() {
  studentAnswered  = null;
  hotspotTapPos    = null;
  hotspotConfirmed = false;
}

function switchPreviewTab(tab) {
  previewTab = tab;
  resetPreviewInteraction();
  document.querySelectorAll('.preview-tab-btn').forEach((btn, i) => {
    btn.classList.toggle('active', (i === 0 && tab === 'beamer') || (i === 1 && tab === 'student'));
  });
  document.getElementById('preview-pane-beamer').classList.toggle('hidden', tab !== 'beamer');
  document.getElementById('preview-pane-student').classList.toggle('hidden', tab !== 'student');
  renderPreview();
}
window.switchPreviewTab = switchPreviewTab;

function navigatePreview(dir) {
  const newIdx = previewQIndex + dir;
  if (newIdx < 0 || newIdx >= questions.length) return;
  previewQIndex = newIdx;
  resetPreviewInteraction();
  renderPreview();
}
window.navigatePreview = navigatePreview;

function renderPreview() {
  const q = questions[previewQIndex];
  if (!q) return;

  const card          = document.getElementById(`card-${q._id}`);
  const text          = card?.querySelector('.q-text-input')?.value.trim() || q.text;
  const answers       = QUESTION_TYPES[q.type].readAnswers(q, card);
  const imageSettings = normalizeImageSettings(q.imageSettings);
  const total         = questions.length;

  // Navigation aktualisieren
  document.getElementById('preview-nav-label').textContent = `Frage ${previewQIndex + 1} / ${total}`;
  document.getElementById('preview-prev-btn').disabled = previewQIndex === 0;
  document.getElementById('preview-next-btn').disabled = previewQIndex === total - 1;
  document.getElementById('phone-qnum').textContent    = `Frage ${previewQIndex + 1} / ${total}`;

  if (previewTab === 'beamer') renderBeamerPane(q, text, answers, imageSettings);
  else                         renderStudentPane(q, text, answers, imageSettings);
}

// --- Tafel-Pane ---
function renderBeamerPane(q, text, answers, imageSettings) {
  const isCrop = imageSettings.mode === 'crop';
  const isHotspot = q.type === 'hotspot';

  document.getElementById('preview-question-num').textContent  = `Frage ${previewQIndex + 1} von ${questions.length}`;
  document.getElementById('preview-question-text').textContent = text || '(kein Fragetext)';

  const colors = ['#dc2626', '#1d4ed8', '#16a34a', '#d97706'];
  const labels = ['A', 'B', 'C', 'D'];
  document.getElementById('preview-answer-grid').innerHTML = answers.map((a, i) => `
    <div class="preview-answer-btn" style="background:${colors[i % colors.length]}">
      <strong>${labels[i] ?? ''}.</strong>
      <span>${escHtml(a.text || '–')}</span>
    </div>`).join('');

  const imgWrap = document.getElementById('preview-image-wrap');
  if (q.image) {
    imgWrap.className = `preview-image-wrap${isCrop ? ' crop-mode' : ''}${isHotspot ? ' hotspot-mode' : ''}`;
    const imgStyleParts = [];
    if (isCrop) {
      imgStyleParts.push(
        `object-position:${imageSettings.focusX}% ${imageSettings.focusY}%`,
        `transform:scale(${imageSettings.zoom})`,
        `transform-origin:${imageSettings.focusX}% ${imageSettings.focusY}%`
      );
    }
    if (isHotspot) {
      const pan = q.hotspotPan || { x: 50, y: 50 };
      imgStyleParts.push(`object-position:${pan.x}% ${pan.y}%`);
    }
    const imgStyle = imgStyleParts.join('; ');
    imgWrap.innerHTML = `<img src="${q.image}" alt="Fragenbild" style="${imgStyle}" id="preview-img" />`;
  } else {
    imgWrap.className = 'preview-image-wrap hidden';
    imgWrap.innerHTML = '';
  }

  const pane   = document.getElementById('preview-pane-beamer');
  const layout = q.imageLayout || 'auto';
  pane.classList.remove('layout-side');
  if (q.image && !isHotspot) {
    if (layout === 'side') {
      pane.classList.add('layout-side');
    } else if (layout !== 'stack') {
      const img = document.getElementById('preview-img');
      const applyAuto = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0 && (img.naturalWidth / img.naturalHeight) >= 0.75)
          pane.classList.add('layout-side');
      };
      if (img.complete && img.naturalWidth > 0) applyAuto();
      else img.addEventListener('load', applyAuto, { once: true });
    }
  }
}

// --- Schüler-Handy-Pane ---
function renderStudentPane(q, text, answers, imageSettings) {
  const content = document.getElementById('phone-content');
  if (q.type === 'hotspot') { renderStudentHotspot(q, content); return; }

  const labels = ['A', 'B', 'C', 'D'];
  let revealHtml = '';
  if (studentAnswered !== null) {
    const correct = answers[studentAnswered]?.correct;
    revealHtml = `<div class="phone-reveal ${correct ? 'correct' : 'wrong'}">${correct ? '✅ Richtig!' : '❌ Falsch'}</div>`;
  }

  content.innerHTML = revealHtml + answers.map((a, i) => {
    let cls = 'phone-answer-btn';
    if (studentAnswered !== null) {
      if (i === studentAnswered) cls += a.correct ? ' is-correct' : ' is-wrong';
      else if (a.correct)        cls += ' is-correct';
      else                       cls += ' is-dim';
    }
    return `<button class="${cls}" data-idx="${i}" ${studentAnswered !== null ? 'disabled' : ''}
              onclick="studentSelectAnswer(${i})">
              <span class="ans-lbl">${labels[i]}.</span>
              <span>${escHtml(a.text || '–')}</span>
            </button>`;
  }).join('');
}

function renderStudentHotspot(q, content) {
  if (!q.image) {
    content.innerHTML = `<div style="flex:1;display:flex;align-items:center;justify-content:center;color:var(--color-text-muted);font-size:0.85rem;text-align:center;padding:1rem;">📍 Bitte zuerst ein Bild zur Hotspot-Frage hinzufügen.</div>`;
    return;
  }

  const pan      = q.hotspotPan || { x: 50, y: 50 };
  const pinHtml  = hotspotTapPos
    ? `<div class="phone-pin" style="left:${hotspotTapPos.x}%;top:${hotspotTapPos.y}%">📍</div>`
    : '';
  const svgHtml  = (hotspotConfirmed && q.correctArea)
    ? (() => {
        const ca = q.correctArea;
        return `<svg class="phone-hotspot-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <ellipse cx="${ca.cx}" cy="${ca.cy}" rx="${ca.rx}" ry="${ca.ry}"
            fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="0.9"
            transform="rotate(${ca.rotation || 0},${ca.cx},${ca.cy})" />
        </svg>`;
      })()
    : '';

  let revealHtml = '';
  if (hotspotConfirmed && hotspotTapPos && q.correctArea) {
    const hit = isHotspotCorrect(hotspotTapPos, q.correctArea);
    revealHtml = `<div class="phone-reveal ${hit ? 'correct' : 'wrong'}">${hit ? '✅ Treffer!' : '❌ Daneben'}</div>`;
  }

  const confirmHtml = (hotspotTapPos && !hotspotConfirmed)
    ? `<div class="phone-confirm">
        <p>Bist du sicher?</p>
        <div class="phone-confirm-btns">
          <button class="phone-btn-yes" onclick="hotspotConfirm()">Ja! ✓</button>
          <button class="phone-btn-no"  onclick="hotspotReset()">Nochmal ↩</button>
        </div>
       </div>`
    : '';

  const clickable = !hotspotConfirmed;
  content.innerHTML = `
    ${revealHtml}
    <div class="phone-hotspot-frame" id="phone-hotspot-frame"
         ${clickable ? 'onclick="hotspotFrameClick(event, this)"' : ''}>
      <img src="${q.image}" alt="" style="object-position:${pan.x}% ${pan.y}%" draggable="false" />
      ${pinHtml}${svgHtml}
    </div>
    ${confirmHtml}`;
}

// Prüft ob der Tipp-Punkt innerhalb der Ellipse liegt — identische Formel wie scoreManager.js
const HOTSPOT_AR = 4 / 3; // Höhe/Breite des Bildrahmens (3:4)
function isHotspotCorrect(tap, ca) {
  const { cx, cy, rx, ry, rotation } = ca;
  if (!rx || !ry) return false;
  const rad  = -(rotation || 0) * Math.PI / 180;
  const cos  = Math.cos(rad);
  const sin  = Math.sin(rad);
  const dx   = tap.x - cx;
  const dy   = (tap.y - cy) * HOTSPOT_AR;
  const rotX = dx * cos - dy * sin;
  const rotY = dx * sin + dy * cos;
  return (rotX / rx) ** 2 + (rotY / (ry * HOTSPOT_AR)) ** 2 <= 1;
}

function studentSelectAnswer(idx) {
  if (studentAnswered !== null) return;
  studentAnswered = idx;
  renderPreview();
}
window.studentSelectAnswer = studentSelectAnswer;

function hotspotFrameClick(event, frame) {
  if (hotspotConfirmed) return;
  const rect = frame.getBoundingClientRect();
  hotspotTapPos = {
    x: ((event.clientX - rect.left) / rect.width)  * 100,
    y: ((event.clientY - rect.top)  / rect.height) * 100,
  };
  renderPreview();
}
window.hotspotFrameClick = hotspotFrameClick;

function hotspotConfirm() { hotspotConfirmed = true;  renderPreview(); }
function hotspotReset()   { hotspotTapPos = null; hotspotConfirmed = false; renderPreview(); }
window.hotspotConfirm = hotspotConfirm;
window.hotspotReset   = hotspotReset;

document.addEventListener('keydown', e => { if (e.key === 'Escape') closePreview(); });

// -----------------------------------------------------------
// Hilfsfunktionen
// -----------------------------------------------------------
function showErrorBanner(text) {
  const banner = document.getElementById('error-banner');
  document.getElementById('error-banner-text').textContent = text;
  banner.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideErrorBanner() {
  document.getElementById('error-banner')?.classList.add('hidden');
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
