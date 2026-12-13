import { saveNote, getAllNotes, getNoteById, deleteNote } from "./db.js";

const MAX_PHOTOS = 6;
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.78;

const state = {
  selectedPhotos: [],
  currentNoteId: null,
  currentMetadata: null,
  libraryNotes: [],
};

const tabButtons = document.querySelectorAll(".tab-btn");
const views = document.querySelectorAll(".view");
const libraryCountBadge = document.getElementById("library-count");
const photoLimitIndicator = document.getElementById("photo-limit-indicator");

const scanForm = document.getElementById("scan-form");
const noteCategorySelect = document.getElementById("note-category");

const sermonFields = document.getElementById("sermon-fields");
const sermonDateInput = document.getElementById("sermon-date");
const sermonSpeakerInput = document.getElementById("sermon-speaker");
const sermonSelfStudyInput = document.getElementById("sermon-self-study");

const lectureFields = document.getElementById("lecture-fields");
const lectureDateInput = document.getElementById("lecture-date");
const lectureInstructorInput = document.getElementById("lecture-instructor");
const lectureSelfStudyInput = document.getElementById("lecture-self-study");
const lectureCourseInput = document.getElementById("lecture-course");
const lectureSubjectInput = document.getElementById("lecture-subject");

const meetingFields = document.getElementById("meeting-fields");
const meetingDateInput = document.getElementById("meeting-date");
const meetingTopicInput = document.getElementById("meeting-topic");
const meetingChairInput = document.getElementById("meeting-chair");
const meetingAttendeesInput = document.getElementById("meeting-attendees");

const openCameraBtn = document.getElementById("open-camera-btn");
const openGalleryBtn = document.getElementById("open-gallery-btn");
const cameraInput = document.getElementById("camera-input");
const photoInput = document.getElementById("photo-input");
const previewGrid = document.getElementById("preview-grid");
const clearPhotosBtn = document.getElementById("clear-photos-btn");
const transcribeBtn = document.getElementById("transcribe-btn");
const statusMessage = document.getElementById("status-message");

const noteTitleInput = document.getElementById("note-title");
const editorCategorySelect = document.getElementById("editor-category");
const noteEditor = document.getElementById("note-editor");
const notePreview = document.getElementById("note-preview");

const saveLibraryBtn = document.getElementById("save-library-btn");
const copyNoteBtn = document.getElementById("copy-note-btn");
const printNoteBtn = document.getElementById("print-note-btn");
const downloadMdBtn = document.getElementById("download-md-btn");
const downloadDocBtn = document.getElementById("download-doc-btn");
const newNoteBtn = document.getElementById("new-note-btn");

const printTitle = document.getElementById("print-title");
const printMeta = document.getElementById("print-meta");
const printBody = document.getElementById("print-body");

const librarySearchInput = document.getElementById("library-search");
const libraryFilterSelect = document.getElementById("library-filter");
const libraryList = document.getElementById("library-list");

function setTodayDefaults() {
  const today = new Date().toISOString().slice(0, 10);
  if (!sermonDateInput.value) sermonDateInput.value = today;
  if (!lectureDateInput.value) lectureDateInput.value = today;
  if (!meetingDateInput.value) meetingDateInput.value = today;
}

function updateCategoryPanels() {
  const category = noteCategorySelect.value;
  sermonFields.hidden = category !== "Sermon Notes";
  lectureFields.hidden = category !== "Lecture Notes";
  meetingFields.hidden = category !== "Meeting Minutes";
  editorCategorySelect.value = category;
}

function collectMetadata(category) {
  if (category === "Sermon Notes") {
    const speakerText = sermonSpeakerInput.value.trim();
    const isOwnStudy = sermonSelfStudyInput.checked;
    let speaker = speakerText;
    if (speakerText && isOwnStudy) {
      speaker = `${speakerText} (Own Bible Study)`;
    } else if (isOwnStudy) {
      speaker = "Own Bible Study";
    }

    return {
      date: sermonDateInput.value ? sermonDateInput.value : "",
      speaker,
      ownBibleStudy: isOwnStudy,
    };
  }

  if (category === "Lecture Notes") {
    const instructorText = lectureInstructorInput.value.trim();
    const isSelfStudy = lectureSelfStudyInput.checked;
    let instructor = instructorText;
    if (instructorText && isSelfStudy) {
      instructor = `${instructorText} (Self Study)`; } else if (isSelfStudy) { instructor = "Self Study"; }  return { date: lectureDateInput.value ? lectureDateInput.value : "", instructor, selfStudy: isSelfStudy, course: lectureCourseInput.value.trim(), subject: lectureSubjectInput.value.trim(), }; }  return { date: meetingDateInput.value ? meetingDateInput.value : "", topic: meetingTopicInput.value.trim(), chairperson: meetingChairInput.value.trim(), attendees: meetingAttendeesInput.value.trim(), }; }  function formatMetadataHeader(category, meta = {}) { const lines = []; if (category === "Sermon Notes") { if (meta.date) lines.push(`- **Date:** ${meta.date}`);
    if (meta.speaker) lines.push(`- **Speaker / Study:** ${meta.speaker}`); } else if (category === "Lecture Notes") { if (meta.date) lines.push(`- **Date:** ${meta.date}`);
    if (meta.instructor) lines.push(`- **Lecturer / Tutor:** ${meta.instructor}`); if (meta.course) lines.push(`- **Course:** ${meta.course}`);
    if (meta.subject) lines.push(`- **Subject:** ${meta.subject}`); } else if (category === "Meeting Minutes") { if (meta.date) lines.push(`- **Date:** ${meta.date}`);
    if (meta.topic) lines.push(`- **Agenda / Topic:** ${meta.topic}`); if (meta.chairperson) lines.push(`- **Chairperson / Facilitator:** ${meta.chairperson}`);
    if (meta.attendees) lines.push(`- **Attendees:** ${meta.attendees}`); } return lines.length > 0 ? `**Details**\n${lines.join("\n")}\n\n---\n\n` : "";
}

function setStatus(msg, isError = false) {
  statusMessage.textContent = msg;
  statusMessage.style.color = isError ? "#b91c1c" : "#0f766e";
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMarkdown(text = "") {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function renderTableBlock(tableLines) {
  if (tableLines.length < 2) return "";
  const parseRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const headers = parseRow(tableLines[0]);
  const isSeparator = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/.test(tableLines[1].trim());
  const bodyRows = (isSeparator ? tableLines.slice(2) : tableLines.slice(1)).map(parseRow);

  const thead = `<thead><tr>${headers.map((h) => `<th>${formatInlineMarkdown(h)}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${bodyRows
    .map((cells) => `<tr>${cells.map((c) => `<td>${formatInlineMarkdown(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody>`;

  return `<div class="table-wrap"><table class="md-table">${thead}${tbody}</table></div>`;
}

function renderMarkdownToHtml(markdown = "") {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const htmlParts = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = line.match(/^```(\w*)\s*$/);
    if (fenceMatch) {
      const lang = (fenceMatch[1] ? fenceMatch[1] : "").toLowerCase();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;

      const rawBlock = codeLines.join("\n");
      if (lang === "mermaid") {
        htmlParts.push(`<div class="mermaid-box"><pre class="mermaid">${escapeHtml(rawBlock)}</pre></div>`);
      } else {
        htmlParts.push(`<pre class="code-block"><code>${escapeHtml(rawBlock)}</code></pre>`);
      }
      continue;
    }

    if (/^---+\s*$/.test(line.trim())) {
      htmlParts.push("<hr />");
      i += 1;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      htmlParts.push(`<h${level}>${formatInlineMarkdown(headingMatch[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && lines[i + 1].includes("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        tableLines.push(lines[i]);
        i += 1;
      }
      htmlParts.push(renderTableBlock(tableLines));
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineMarkdown(lines[i].replace(/^\s*[-*+]\s+/, ""))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineMarkdown(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^```/.test(lines[i]) &&
      !/^---+\s*$/.test(lines[i].trim()) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].includes("|")
    ) {
      paraLines.push(formatInlineMarkdown(lines[i]));
      i += 1;
    }
    htmlParts.push(`<p>${paraLines.join("<br />")}</p>`);
  }

  return htmlParts.join("\n");
}

function switchView(targetViewId) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === targetViewId);
  });
  views.forEach((view) => {
    view.classList.toggle("active", view.id === targetViewId);
  });
  if (targetViewId === "library-view") {
    refreshLibrary();
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = src;
  });
}

async function compressImageFile(file) {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let { width, height } = img;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);

  const compressedDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  const base64 = compressedDataUrl.split(",")[1] ? compressedDataUrl.split(",")[1] : "";

  const thumbCanvas = document.createElement("canvas");
  const thumbMax = 240;
  const scale = Math.min(1, thumbMax / Math.max(width, height));
  thumbCanvas.width = Math.max(1, Math.round(width * scale));
  thumbCanvas.height = Math.max(1, Math.round(height * scale));
  thumbCanvas.getContext("2d").drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  const thumbUrl = thumbCanvas.toDataURL("image/jpeg", 0.65);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name ? file.name : "note-page.jpg",
    mimeType: "image/jpeg",
    base64,
    previewUrl: compressedDataUrl,
    thumbUrl,
  };
}

function updatePhotoIndicator() {
  if (photoLimitIndicator) {
    photoLimitIndicator.textContent = `${state.selectedPhotos.length} / ${MAX_PHOTOS} photos`;
  }
}

function renderPhotoPreviews() {
  previewGrid.innerHTML = "";
  state.selectedPhotos.forEach((photo, index) => {
    const card = document.createElement("div");
    card.className = "thumb-card";
    card.innerHTML = `
      <img src="${photo.previewUrl}" alt="Page ${index + 1}: ${escapeHtml(photo.name)}" />
      <button type="button" class="thumb-remove" data-photo-id="${photo.id}" aria-label="Remove page ${index + 1}">×</button>
    `;
    previewGrid.appendChild(card);
  });

  const hasPhotos = state.selectedPhotos.length > 0;
  clearPhotosBtn.disabled = !hasPhotos;
  transcribeBtn.disabled = !hasPhotos;
  updatePhotoIndicator();
}

async function syncPreviewAndPrint() {
  const text = noteEditor.value ? noteEditor.value : "";
  const title = noteTitleInput.value.trim() ? noteTitleInput.value.trim() : "Untitled Note";
  const category = editorCategorySelect.value;

  if (!text.trim()) {
    notePreview.innerHTML = `<p class="placeholder-text">Formatted notes preview appears here.</p>`;
  } else {
    notePreview.innerHTML = renderMarkdownToHtml(text);
    const mermaid = window.__snapnoteMermaid;
    if (mermaid) {
      const nodes = notePreview.querySelectorAll(".mermaid");
      if (nodes.length > 0) {
        try {
          await mermaid.run({ nodes });
        } catch (err) {
          console.warn("Mermaid render warning:", err);
        }
      }
    }
  }

  printTitle.textContent = title;
  printMeta.textContent = `${category} • ${new Date().toLocaleDateString()}`;
  printBody.innerHTML = text.trim() ? renderMarkdownToHtml(text) : "";
}

function slugFilename(title, ext) {
  const clean = (title ? title : "snapnote")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${clean ? clean : "snapnote"}.${ext}`;
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildSuggestedTitle(category, metadata) {
  const fallbackDate = metadata.date ? metadata.date : new Date().toLocaleDateString();
  if (category === "Meeting Minutes" && metadata.topic) {
    return metadata.topic;
  }
  if (category === "Lecture Notes" && (metadata.subject || metadata.course)) {
    return `${metadata.subject ? metadata.subject : metadata.course} — ${fallbackDate}`;
  }
  if (category === "Sermon Notes" && metadata.speaker) {
    return `${metadata.speaker} — ${fallbackDate}`;
  }
  return `${category} — ${fallbackDate}`;
}

async function handlePhotoSelection(event) {
  const inputEl = event.target;
  const files = Array.from(inputEl.files ? inputEl.files : []);
  if (!files.length) return;

  const remainingSlots = MAX_PHOTOS - state.selectedPhotos.length;
  if (remainingSlots <= 0) {
    setStatus(`Maximum of ${MAX_PHOTOS} photos reached. Remove one or clear photos first.`, true);
    inputEl.value = "";
    return;
  }

  const batch = files.slice(0, remainingSlots);
  if (files.length > remainingSlots) {
    setStatus(`Added ${batch.length} photo(s) (maximum is ${MAX_PHOTOS} images per transcription).`);
  } else {
    setStatus(`Compressing ${batch.length} photo(s)...`);
  }

  try {
    for (const file of batch) {
      const compressed = await compressImageFile(file);
      state.selectedPhotos.push(compressed);
    }
    renderPhotoPreviews();
    setStatus(`${state.selectedPhotos.length} of ${MAX_PHOTOS} photo(s) ready for AI transcription.`);
  } catch (err) {
    setStatus(err.message ? err.message : "Error processing photo.", true);
  } finally {
    inputEl.value = "";
  }
}

async function handleTranscribe(event) {
  event.preventDefault();
  if (!state.selectedPhotos.length) return;

  const category = noteCategorySelect.value;
  const metadata = collectMetadata(category);
  editorCategorySelect.value = category;
  state.currentMetadata = metadata;

  transcribeBtn.disabled = true;
  setStatus(`Transcribing ${state.selectedPhotos.length} page(s) with AI...`);

  try {
    const response = await fetch("/api/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        metadata,
        images: state.selectedPhotos.map((p) => ({
          base64: p.base64,
          mimeType: p.mimeType,
        })),
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error ? data.error : "Transcription failed.");
    }

    if (!noteTitleInput.value.trim()) {
      noteTitleInput.value = buildSuggestedTitle(category, metadata);
    }

    state.currentNoteId = null;
    const headerBlock = formatMetadataHeader(category, metadata);
    noteEditor.value = `${headerBlock}${data.markdown ? data.markdown : ""}`.trim();
    syncPreviewAndPrint();
    setStatus(`Transcribed ${data.pageCount} page(s). Review, edit, or save to Library.`);
  } catch (err) {
    setStatus(err.message ? err.message : "Could not reach transcription server.", true);
  } finally {
    transcribeBtn.disabled = state.selectedPhotos.length === 0;
  }
}

async function handleSaveToLibrary() {
  const content = noteEditor.value.trim();
  const category = editorCategorySelect.value;
  const metadata =
    state.currentMetadata && noteCategorySelect.value === category
      ? state.currentMetadata
      : collectMetadata(category);
  const title = noteTitleInput.value.trim() ? noteTitleInput.value.trim() : `${category} Note`;

  if (!content) {
    setStatus("Nothing to save yet — add or transcribe some notes first.", true);
    return;
  }

  try {
    const saved = await saveNote({
      id: state.currentNoteId,
      title,
      category,
      metadata,
      content,
      pageCount: state.selectedPhotos.length,
      thumbnails: state.selectedPhotos.map((p) => p.thumbUrl),
    });
    state.currentNoteId = saved.id;
    state.currentMetadata = saved.metadata ? saved.metadata : metadata;
    await refreshLibrary();
    setStatus(`Saved "${saved.title}" to your SnapNote Library.`);
  } catch (err) {
    setStatus(err.message ? err.message : "Failed to save note to Library.", true);
  }
}

function renderLibraryList() {
  const query = (librarySearchInput.value ? librarySearchInput.value : "").trim().toLowerCase();
  const filterCategory = libraryFilterSelect.value;

  const filtered = state.libraryNotes.filter((note) => {
    const matchesCategory = filterCategory === "All" || note.category === filterCategory;
    const metaText = note.metadata ? JSON.stringify(note.metadata).toLowerCase() : "";
    const matchesQuery =
      !query ||
      (note.title ? note.title : "").toLowerCase().includes(query) ||
      (note.content ? note.content : "").toLowerCase().includes(query) ||
      metaText.includes(query);
    return matchesCategory && matchesQuery;
  });

  if (!filtered.length) {
    libraryList.innerHTML = `<p class="placeholder-text">No matching notes found in your Library.</p>`;
    return;
  }

  libraryList.innerHTML = filtered
    .map((note) => {
      const meta = note.metadata ? note.metadata : {};
      const detailParts = [
        meta.date ? `Date: ${meta.date}` : "",
        meta.speaker ? `Speaker: ${meta.speaker}` : "",
        meta.instructor ? `Instructor: ${meta.instructor}` : "",
        meta.course ? `Course: ${meta.course}` : "",
        meta.subject ? `Subject: ${meta.subject}` : "",
        meta.topic ? `Topic: ${meta.topic}` : "",
        meta.chairperson ? `Chair: ${meta.chairperson}` : "",
      ].filter(Boolean);

      const dateStr = note.updatedAt ? new Date(note.updatedAt).toLocaleString() : "";
      const snippet = (note.content ? note.content : "").slice(0, 180);
      return `
        <article class="library-item" data-note-id="${note.id}">
          <div class="library-item-top">
            <h3 class="library-item-title">${escapeHtml(note.title)}</h3>
            <span class="badge">${escapeHtml(note.category)}</span>
          </div>
          <p class="library-meta">
            ${detailParts.length > 0 ? `${escapeHtml(detailParts.join(" • "))} • ` : ""}Updated: ${escapeHtml(dateStr)}
          </p>
          <p class="library-snippet">${escapeHtml(snippet)}</p>
          <div class="actions-row">
            <button type="button" class="btn btn-secondary lib-open-btn" data-id="${note.id}">
              Open &amp; Edit
            </button>
            <button type="button" class="btn btn-danger lib-delete-btn" data-id="${note.id}">
              Delete
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function refreshLibrary() {
  try {
    const all = await getAllNotes("All");
    state.libraryNotes = all;
    libraryCountBadge.textContent = String(all.length);
    renderLibraryList();
  } catch (err) {
    console.error("Library load error:", err);
  }
}

function resetEditor() {
  state.currentNoteId = null;
  state.currentMetadata = null;
  noteTitleInput.value = "";
  noteEditor.value = "";
  syncPreviewAndPrint();
  setStatus("Started a fresh note.");
}

noteCategorySelect.addEventListener("change", updateCategoryPanels);

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

openCameraBtn.addEventListener("click", () => cameraInput.click());
openGalleryBtn.addEventListener("click", () => photoInput.click());
cameraInput.addEventListener("change", handlePhotoSelection);
photoInput.addEventListener("change", handlePhotoSelection);

previewGrid.addEventListener("click", (event) => {
  const removeBtn = event.target.closest(".thumb-remove");
  if (!removeBtn) return;
  const id = removeBtn.dataset.photoId;
  state.selectedPhotos = state.selectedPhotos.filter((p) => p.id !== id);
  renderPhotoPreviews();
  setStatus(
    state.selectedPhotos.length > 0
      ? `${state.selectedPhotos.length} of ${MAX_PHOTOS} photo(s) remaining.`
      : "Photos cleared."
  );
});

clearPhotosBtn.addEventListener("click", () => {
  state.selectedPhotos = [];
  renderPhotoPreviews();
  setStatus("Cleared selected photos.");
});

scanForm.addEventListener("submit", handleTranscribe);

noteEditor.addEventListener("input", syncPreviewAndPrint);
noteTitleInput.addEventListener("input", syncPreviewAndPrint);
editorCategorySelect.addEventListener("change", syncPreviewAndPrint);

saveLibraryBtn.addEventListener("click", handleSaveToLibrary);

copyNoteBtn.addEventListener("click", async () => {
  if (!noteEditor.value.trim()) return;
  try {
    await navigator.clipboard.writeText(noteEditor.value);
    setStatus("Copied notes to clipboard.");
  } catch {
    noteEditor.select();
    document.execCommand("copy");
    setStatus("Selected/copied notes.");
  }
});

printNoteBtn.addEventListener("click", () => {
  syncPreviewAndPrint();
  window.print();
});

downloadMdBtn.addEventListener("click", () => {
  const title = noteTitleInput.value.trim() ? noteTitleInput.value.trim() : "SnapNote";
  triggerDownload(slugFilename(title, "md"), noteEditor.value ? noteEditor.value : "", "text/markdown;charset=utf-8");
});

downloadDocBtn.addEventListener("click", () => {
  const title = noteTitleInput.value.trim() ? noteTitleInput.value.trim() : "SnapNote";
  const category = editorCategorySelect.value;
  const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><h1>${escapeHtml(title)}</h1><p><strong>Category:</strong> ${escapeHtml(category)}</p><pre style="white-space:pre-wrap;font-family:sans-serif;">${escapeHtml(noteEditor.value ? noteEditor.value : "")}</pre></body></html>`;
  triggerDownload(slugFilename(title, "doc"), htmlDoc, "application/msword");
});

newNoteBtn.addEventListener("click", resetEditor);

librarySearchInput.addEventListener("input", renderLibraryList);
libraryFilterSelect.addEventListener("change", renderLibraryList);

libraryList.addEventListener("click", async (event) => {
  const openBtn = event.target.closest(".lib-open-btn");
  const deleteBtn = event.target.closest(".lib-delete-btn");

  if (openBtn) {
    const id = Number(openBtn.dataset.id);
    const note = await getNoteById(id);
    if (!note) return;
    state.currentNoteId = note.id;
    state.currentMetadata = note.metadata ? note.metadata : null;
    noteTitleInput.value = note.title ? note.title : "";
    editorCategorySelect.value = note.category ? note.category : "Lecture Notes";
    noteEditor.value = note.content ? note.content : "";
    syncPreviewAndPrint();
    switchView("scan-view");
    setStatus(`Loaded "${note.title}" from Library.`);
  }

  if (deleteBtn) {
    const id = Number(deleteBtn.dataset.id);
    await deleteNote(id);
    if (state.currentNoteId === id) {
      state.currentNoteId = null;
    }
    await refreshLibrary();
  }
});

setTodayDefaults();
updateCategoryPanels();
updatePhotoIndicator();
syncPreviewAndPrint();
refreshLibrary();