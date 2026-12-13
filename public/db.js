const DB_NAME = "SnapNoteDB";
const DB_VERSION = 2;
const STORE_NAME = "notes";

function normalizeMetadata(raw = {}) {
  return {
    date: raw.date || "",
    speaker: raw.speaker || "",
    ownBibleStudy: Boolean(raw.ownBibleStudy),
    instructor: raw.instructor || "",
    selfStudy: Boolean(raw.selfStudy),
    course: raw.course || "",
    subject: raw.subject || "",
    topic: raw.topic || "",
    chairperson: raw.chairperson || "",
    attendees: raw.attendees || "",
  };
}

function openSnapNoteDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const store = !db.objectStoreNames.contains(STORE_NAME)
        ? db.createObjectStore(STORE_NAME, {
            keyPath: "id",
            autoIncrement: true,
          })
        : event.target.transaction.objectStore(STORE_NAME);

      if (!store.indexNames.contains("category")) {
        store.createIndex("category", "category", { unique: false });
      }
      if (!store.indexNames.contains("updatedAt")) {
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!store.indexNames.contains("sessionDate")) {
        store.createIndex("sessionDate", "metadata.date", { unique: false });
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      reject(event.target.error || new Error("Failed to open SnapNote database."));
    };
  });
}

function runTransaction(mode, callback) {
  return openSnapNoteDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);

        let result;
        try {
          result = callback(store, resolve, reject);
        } catch (err) {
          reject(err);
          return;
        }

        if (result && typeof result.then === "function") {
          result.then(resolve, reject);
        }

        tx.onerror = () => {
          reject(tx.error || new Error("IndexedDB transaction failed."));
        };
      })
  );
}

/**
 * Save a new note or overwrite an existing note if `id` is provided.
 * @param {Object} note
 * @returns {Promise<Object>} Saved note including its `id`
 */
export function saveNote(note) {
  const now = new Date().toISOString();
  const record = {
    title: (note.title || "Untitled Note").trim(),
    category: note.category || "Lecture Notes",
    metadata: normalizeMetadata(note.metadata),
    content: note.content || "",
    pageCount: Number(note.pageCount) || 0,
    thumbnails: Array.isArray(note.thumbnails) ? note.thumbnails : [],
    createdAt: note.createdAt || now,
    updatedAt: now,
  };

  if (note.id !== undefined && note.id !== null) {
    record.id = Number(note.id);
  }

  return runTransaction("readwrite", (store) => {
    return new Promise((resolve, reject) => {
      const req = record.id !== undefined ? store.put(record) : store.add(record);
      req.onsuccess = () => {
        const savedId = record.id !== undefined ? record.id : req.result;
        resolve({ ...record, id: savedId });
      };
      req.onerror = () => reject(req.error);
    });
  });
}

/**
 * Load all saved notes, sorted newest-updated first.
 * Optional filter by category (pass "All" or omit for everything).
 * @param {string} [category]
 * @returns {Promise<Array<Object>>}
 */
export function getAllNotes(category = "All") {
  return runTransaction("readonly", (store) => {
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => {
        let items = (req.result || []).map((item) => ({
          ...item,
          metadata: normalizeMetadata(item.metadata),
        }));
        if (category && category !== "All") {
          items = items.filter((item) => item.category === category);
        }
        items.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  });
}

/**
 * Load a single note by ID for viewing or editing.
 * @param {number} id
 * @returns {Promise<Object|undefined>}
 */
export function getNoteById(id) {
  return runTransaction("readonly", (store) => {
    return new Promise((resolve, reject) => {
      const req = store.get(Number(id));
      req.onsuccess = () => {
        if (!req.result) {
          resolve(undefined);
          return;
        }
        resolve({
          ...req.result,
          metadata: normalizeMetadata(req.result.metadata),
        });
      };
      req.onerror = () => reject(req.error);
    });
  });
}

/**
 * Update specific fields on an existing note by ID.
 * @param {number} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export function updateNote(id, updates) {
  return getNoteById(id).then((existing) => {
    if (!existing) {
      throw new Error(`Note with id ${id} was not found.`);
    }
    const mergedMetadata = normalizeMetadata({
      ...(existing.metadata || {}),
      ...(updates.metadata || {}),
    });
    const updated = {
      ...existing,
      ...updates,
      metadata: mergedMetadata,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    return saveNote(updated);
  });
}

/**
 * Delete a note by ID from the SnapNote Library.
 * @param {number} id
 * @returns {Promise<void>}
 */
export function deleteNote(id) {
  return runTransaction("readwrite", (store) => {
    return new Promise((resolve, reject) => {
      const req = store.delete(Number(id));
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  });
}