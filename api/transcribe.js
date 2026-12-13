import { GoogleGenAI } from "@google/genai";

const MAX_IMAGES = 6;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function formatMetadataContext(category, metadata = {}) {
  if (!metadata || typeof metadata !== "object") return "";
  const entries = [];

  if (category === "Sermon Notes") {
    if (metadata.date) entries.push(`Date: ${metadata.date}`);
    if (metadata.speaker) entries.push(`Speaker / Study Type: ${metadata.speaker}`);
  } else if (category === "Lecture Notes") {
    if (metadata.date) entries.push(`Date: ${metadata.date}`);
    if (metadata.instructor) entries.push(`Lecturer / Tutor / Study Type: ${metadata.instructor}`);
    if (metadata.course) entries.push(`Course: ${metadata.course}`);
    if (metadata.subject) entries.push(`Subject: ${metadata.subject}`);
  } else if (category === "Meeting Minutes") {
    if (metadata.date) entries.push(`Date: ${metadata.date}`);
    if (metadata.topic) entries.push(`Meeting Title / Agenda: ${metadata.topic}`);
    if (metadata.chairperson) entries.push(`Chairperson / Facilitator: ${metadata.chairperson}`);
    if (metadata.attendees) entries.push(`Attendees: ${metadata.attendees}`);
  }

  return entries.length ? `Session Context:\n- ${entries.join("\n- ")}` : "";
}

function buildPrompt(category, metadata) {
  const contextBlock = formatMetadataContext(category, metadata);

  return [
    `You are SnapNote, a neat note-taking assistant for ${category || "General Notes"}.`,
    contextBlock,
    "Examine all uploaded note images in order from Page 1 to the last page.",
    "Rules:",
    "1. Transcribe handwritten text accurately without inventing words that are illegible; mark unclear words with [illegible].",
    "2. Organize with clear headings, bullet points, numbered lists, and Markdown tables when tabular data or comparisons appear.",
    "3. If a photo contains a rough graph, arrow flow, or object sketch, describe it clearly and include a clean ```mermaid diagram or structured breakdown so the user can study or redraw it.",
    "4. Images may show handwritten paper, marker whiteboards, or classroom chalkboards; account for marker/chalk contrast or light glare without inventing unclear text.",
    "5. For Meeting Minutes, clearly highlight decisions, action items, owners, and deadlines if visible in the notes.",
    "6. Keep formatting clean so it can be edited, copied, printed, or exported to Word/PDF/Google Docs.",
  ]
    .filter(Boolean)
    .join("\n");
}

export default async function transcribeHandler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is missing on the server. Add it to .env or Vercel environment variables.",
    });
  }

  const { images, category, metadata } = req.body || {};
  if (!Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ error: "Please attach at least one note image." });
  }

  if (images.length > MAX_IMAGES) {
    return res.status(400).json({
      error: `Too many images in one batch. Upload up to ${MAX_IMAGES} images at a time.`,
    });
  }

  const imageParts = [];
  for (let i = 0; i < images.length; i += 1) {
    const item = images[i];
    if (!item || typeof item.base64 !== "string" || !item.base64.trim()) {
      return res.status(400).json({ error: `Image ${i + 1} is missing base64 data.` });
    }

    const mimeType = ALLOWED_MIME_TYPES.has(item.mimeType) ? item.mimeType : "image/jpeg";
    const cleanBase64 = item.base64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

    imageParts.push({
      inlineData: {
        mimeType,
        data: cleanBase64,
      },
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";

    const response = await ai.models.generateContent({
      model,
      contents: [
        ...imageParts,
        buildPrompt(category, metadata),
      ],
    });

    const markdown = response.text || "";
    if (!markdown.trim()) {
      return res.status(502).json({ error: "Gemini returned an empty transcription." });
    }

    return res.status(200).json({
      category: category || "General Notes",
      model,
      pageCount: imageParts.length,
      markdown,
    });
  } catch (err) {
    console.error("Transcription error:", err);
    return res.status(500).json({
      error: err?.message || "Failed to transcribe notes with Gemini.",
    });
  }
}