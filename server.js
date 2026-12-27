
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const MAX_BODY = 1_000_000;

function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store"
  });
  res.end(
    type.startsWith("application/json") ? JSON.stringify(data) : data
  );
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > MAX_BODY) reject(new Error("Request too large"));
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

async function openaiReply(prompt) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: prompt
    })
  });

  const data = await r.json();

  if (!r.ok) {
    throw new Error(data.error?.message || `OpenAI API error (${r.status})`);
  }

  const text =
    data.output?.flatMap(x => x.content || [])
      .filter(x => x.type === "output_text")
      .map(x => x.text)
      .join("\n") || data.output_text;

  if (!text) throw new Error("OpenAI response was empty.");

  return text;
}

async function geminiReply(prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;

  const r = await fetch(url, {
    method: "POST",
    headers: {
      "x-goog-api-key": process.env.GEMINI_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }]
    })
  });

  const data = await r.json();

  if (!r.ok) {
    throw new Error(data.error?.message || `Gemini API error (${r.status})`);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map(p => p.text || "")
    .join("\n");

  if (!text) throw new Error("Gemini response was empty.");

  return text;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/api/status") {
    return send(res, 200, {
      openaiConfigured: !!process.env.OPENAI_API_KEY,
      geminiConfigured: !!process.env.GEMINI_API_KEY,
      openaiModel: OPENAI_MODEL,
      geminiModel: GEMINI_MODEL
    });
  }

  if (req.method === "POST" && url.pathname === "/api/debate") {
    try {
      const { topic, rounds = 4, first = "chatgpt" } = await readBody(req);

      if (typeof topic !== "string" || !topic.trim()) {
        return send(res, 400, { error: "Debate topic likho." });
      }

      const n = Math.max(2, Math.min(10, Number(rounds) || 4));
      const turns = [];
      let previous = "";

      for (let i = 0; i < n; i++) {
        const speaker =
          ((first === "gemini" ? i % 2 === 0 : i % 2 === 1)
            ? "gemini"
            : "chatgpt");

        const opponent = speaker === "gemini" ? "ChatGPT" : "Gemini";

        const prompt = i === 0
          ? `You are ${speaker === "gemini" ? "Gemini" : "ChatGPT"} in a direct AI debate. Debate topic: ${topic.trim()}\nGive a clear opening position, reasoning, and any caveats. Be rigorous and concise.`
          : `You are ${speaker === "gemini" ? "Gemini" : "ChatGPT"} in a direct AI debate.\nTopic: ${topic.trim()}\nYour opponent ${opponent} just said:\n---\n${previous}\n---\nRespond directly: identify what is correct, challenge errors with reasons, and advance the debate. Do not merely repeat yourself. Be rigorous and concise.`;

        const text = speaker === "gemini"
          ? await geminiReply(prompt)
          : await openaiReply(prompt);

        turns.push({ speaker, text, round: i + 1 });
        previous = text;
      }

      return send(res, 200, { turns });
    } catch (e) {
      return send(res, 500, {
        error: e.message || "Unexpected error"
      });
    }
  }

  if (req.method === "GET") {
    const requested = url.pathname === "/"
      ? "index.html"
      : url.pathname.slice(1);

    const publicDir = path.resolve(__dirname, "ublic");
    const full = path.resolve(publicDir, requested);

    if (!full.startsWith(publicDir + path.sep)) {
      return send(res, 403, "Forbidden", "text/plain");
    }

    try {
      const ext = path.extname(full);
      const types = {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8"
      };

      send(
        res,
        200,
        fs.readFileSync(full),
        types[ext] || "application/octet-stream"
      );
    } catch {
      send(res, 404, "Not found", "text/plain");
    }

    return;
  }

  send(res, 404, { error: "Not found" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`AI Debate Room running on port ${PORT}`);
});
