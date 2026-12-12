import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("./.env", import.meta.url));
try {
  const contents = await readFile(envPath, "utf8");
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const MAX_BODY_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const PORT = Number(process.env.PORT || 3001);

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request must contain valid JSON.");
    error.status = 400;
    throw error;
  }
}

function validateText(value, field, maxLength) {
  if (typeof value !== "string" || value.trim().length === 0) {
    const error = new Error(`${field} is required.`);
    error.status = 400;
    throw error;
  }
  if (value.length > maxLength) {
    const error = new Error(`${field} must be ${maxLength} characters or fewer.`);
    error.status = 413;
    throw error;
  }
  return value.trim();
}

async function callGemini(model, input) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error("Gemini is not configured. Add GEMINI_API_KEY to backend/.env.");
    error.status = 503;
    throw error;
  }

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({ model, input, store: false }),
    signal: AbortSignal.timeout(90_000),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(
      response.status === 401 || response.status === 403
        ? "Gemini rejected the API key or model access. Check backend/.env."
        : response.status === 429
          ? "Gemini rate limit or quota reached. Try again later."
          : `Gemini request failed (${response.status}). Check the selected model and API configuration.`,
    );
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }
  return result;
}

function getModelOutputContents(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps
    .filter((step) => step.type === "model_output")
    .flatMap((step) => Array.isArray(step.content) ? step.content : []);
}

async function handleRequest(request, response) {
  const url = new URL(request.url, "http://127.0.0.1");

  if (request.method === "GET" && url.pathname === "/api/health") {
    sendJson(response, 200, {
      status: "ok",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
    return;
  }

  if (request.method !== "POST" || !["/api/ai/write", "/api/ai/enhance"].includes(url.pathname)) {
    sendJson(response, 404, { error: "Not found." });
    return;
  }

  if (!request.headers["content-type"]?.includes("application/json")) {
    sendJson(response, 415, { error: "Content-Type must be application/json." });
    return;
  }

  try {
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      const error = new Error("Request body must be a JSON object.");
      error.status = 400;
      throw error;
    }

    if (url.pathname === "/api/ai/write") {
      const prompt = validateText(body.prompt, "Prompt", 8000);
      const result = await callGemini(process.env.GEMINI_TEXT_MODEL || "gemini-4-hydrogen", [
        {
          type: "text",
          text: `You are OmniConvert AI, a helpful writing assistant. Follow the user's request accurately, do not invent facts, and return only the requested content.\n\nUser request:\n${prompt}`,
        },
      ]);
      const interaction = result?.interaction || result;
      const text = (
        interaction?.output_text ||
        getModelOutputContents(interaction)
          .filter((part) => part.type === "text" && typeof part.text === "string")
          .map((part) => part.text)
          .join("\n")
      ).trim();
      if (!text) {
        sendJson(response, 502, { error: "Gemini returned no text. Try refining your request." });
        return;
      }
      sendJson(response, 200, { text });
      return;
    }

    const prompt = validateText(body.prompt, "Enhancement instructions", 2000);
    const mimeType = body.mimeType;
    if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) {
      const error = new Error("Choose a PNG, JPG, or WEBP image.");
      error.status = 400;
      throw error;
    }
    if (
      typeof body.imageData !== "string" ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(body.imageData)
    ) {
      const error = new Error("The selected image data is invalid.");
      error.status = 400;
      throw error;
    }
    const imageBytes = Buffer.from(body.imageData, "base64");
    if (imageBytes.length === 0 || imageBytes.length > MAX_IMAGE_BYTES) {
      const error = new Error("Images must be smaller than 8 MB.");
      error.status = 413;
      throw error;
    }

    const result = await callGemini(process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3", [
      {
        type: "text",
        text: `Enhance the provided image while preserving its original subject, identity, composition, and meaning. Do not add or remove objects. Apply these requested improvements: ${prompt}`,
      },
      { type: "image", data: body.imageData, mime_type: mimeType },
    ]);
    const interaction = result?.interaction || result;
    const image = interaction?.output_image || getModelOutputContents(interaction)
      .filter((part) => part.type === "image" && typeof part.data === "string")
      .at(-1);
    if (!image?.data) {
      sendJson(response, 502, { error: "Gemini returned no enhanced image. Try again with a different image." });
      return;
    }
    sendJson(response, 200, {
      imageData: image.data,
      mimeType: image.mime_type || image.mimeType || "image/png",
    });
  } catch (error) {
    sendJson(response, error.status || 502, {
      error: error.name === "TimeoutError"
        ? "Gemini took too long to respond. Try again."
        : error.message || "Gemini request failed.",
    });
  }
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error("API request failed:", error.message);
    if (!response.headersSent) sendJson(response, 500, { error: "Unexpected API error." });
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`OmniConvert API listening at http://127.0.0.1:${PORT}`);
});
