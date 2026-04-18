// storage-local.js — IndexedDB-Adapter für den Offline-Editor
// Datenbank: "quiz-editor-db"  |  Store: "quizzes"

const DB_NAME    = 'quiz-editor-db';
const DB_VERSION = 1;
const STORE      = 'quizzes';

// Öffnet (oder erstellt) die IndexedDB einmalig und gibt eine Promise<IDBDatabase> zurück.
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

// Hilfsfunktion: führt eine Transaktion durch und gibt Promise zurück.
function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const store       = transaction.objectStore(STORE);
    const req         = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

// Quiz in IndexedDB speichern (überschreibt wenn ID bereits existiert).
async function saveQuizLocal(data) {
  const db = await openDB();
  await tx(db, 'readwrite', s => s.put(data));
}

// Alle Quizze auflisten — gibt nur Metadaten zurück (id, title, description, questionCount, savedAt).
async function listQuizzesLocal() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const store       = transaction.objectStore(STORE);
    const req         = store.getAll();
    req.onsuccess = () => {
      const all = (req.result || []).map(q => ({
        id:            q.id,
        title:         q.title         || '(Kein Titel)',
        description:   q.description   || '',
        questionCount: Array.isArray(q.questions) ? q.questions.length : 0,
        savedAt:       q.savedAt       || null,
      }));
      // Neueste zuerst
      all.sort((a, b) => (b.savedAt || '') > (a.savedAt || '') ? 1 : -1);
      resolve(all);
    };
    req.onerror = () => reject(req.error);
  });
}

// Ein Quiz vollständig laden (gibt null zurück wenn nicht gefunden).
async function loadQuizLocal(id) {
  const db     = await openDB();
  const result = await tx(db, 'readonly', s => s.get(id));
  return result || null;
}

// Quiz löschen.
async function deleteQuizLocal(id) {
  const db = await openDB();
  await tx(db, 'readwrite', s => s.delete(id));
}

// Bild lokal einlesen — gibt sofort eine base64-data-URL zurück (kein Server).
function uploadImageLocal(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
    reader.readAsDataURL(file);
  });
}
