require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Provider secrets stay on the server. Never send API keys to the browser.
const PROVIDERS = {
  gemini: {
    label: "Google Gemini", env: "GEMINI_API_KEY",
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash", kind: "gemini"
  },
  deepseek: {
    label: "DeepSeek", env: "DEEPSEEK_API_KEY",
    model: process.env.DEEPSEEK_MODEL || "deepseek-flash", kind: "openai",
    url: "https://api.deepseek.com/chat/completions"
  },
  claude: {
    label: "Anthropic Claude", env: "ANTHROPIC_API_KEY",
    model: process.env.CLAUDE_MODEL || "claude-sonnet-4-6", kind: "claude"
  },
  groq: {
    label: "Groq", env: "GROQ_API_KEY",
    model: process.env.GROQ_MODEL || "openai/gpt-oss-120b", kind: "openai",
    url: "https://api.groq.com/openai/v1/chat/completions"
  },
  openai: {
    label: "OpenAI", env: "OPENAI_API_KEY",
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini", kind: "openai",
    url: "https://api.openai.com/v1/chat/completions"
  }
};

function configuredProviders() {
  return Object.entries(PROVIDERS)
    .filter(([, p]) => Boolean(process.env[p.env]))
    .map(([id, p]) => ({ id, label: p.label, model: p.model }));
}

function getProvider(id) {
  const key = PROVIDERS[id];
  if (!key) throw new Error("Nhà cung cấp AI không hợp lệ.");
  const apiKey = process.env[key.env];
  if (!apiKey) throw new Error(`Chưa cấu hình ${key.label}. Hãy thêm ${key.env} trong Environment của máy chủ.`);
  return { ...key, apiKey, id };
}

async function fetchJson(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(90000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.error?.message || data?.message || `HTTP ${response.status}`;
    throw new Error(`${detail} (${response.status})`);
  }
  return data;
}

async function askAI(providerId, prompt, temperature = 0.2) {
  const p = getProvider(providerId || process.env.DEFAULT_AI_PROVIDER || "gemini");
  let text;
  if (p.kind === "gemini") {
    const data = await fetchJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": p.apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, responseMimeType: "application/json" }
        })
      }
    );
    text = (data.candidates?.[0]?.content?.parts || []).map(x => x.text || "").join("");
  } else if (p.kind === "claude") {
    const data = await fetchJson("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "x-api-key": p.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: p.model, max_tokens: 8192, temperature,
        system: "Bạn là trợ lý học tập. Luôn làm theo yêu cầu và trả về JSON hợp lệ, không có markdown hay lời dẫn bên ngoài JSON.",
        messages: [{ role: "user", content: prompt }]
      })
    });
    text = (data.content || []).filter(x => x.type === "text").map(x => x.text).join("\n");
  } else {
    const data = await fetchJson(p.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
      body: JSON.stringify({
        model: p.model,
        messages: [
          { role: "system", content: "Bạn là trợ lý học tập. Luôn làm theo yêu cầu và trả về JSON hợp lệ, không có markdown hay lời dẫn bên ngoài JSON." },
          { role: "user", content: prompt }
        ],
        temperature,
        response_format: { type: "json_object" }
      })
    });
    text = data.choices?.[0]?.message?.content || "";
  }
  if (!text || !text.trim()) throw new Error(`${p.label} không trả về nội dung. Hãy thử lại hoặc đổi mô hình.`);
  return { text, provider: p.id, providerLabel: p.label, model: p.model };
}

function parseAIJson(text) {
  const cleaned = String(text).trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); } catch (_) {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) return JSON.parse(cleaned.slice(first, last + 1));
    throw new Error("AI trả về dữ liệu không đúng định dạng JSON. Hãy thử lại hoặc đổi AI.");
  }
}

app.get("/api/status", (req, res) => {
  const providers = configuredProviders();
  res.json({ aiReady: providers.length > 0, providers, defaultProvider: process.env.DEFAULT_AI_PROVIDER || providers[0]?.id || "" });
});

app.post("/api/generate", async (req, res) => {
  try {
    const { text, answerKey = "", count = 10, types = ["mcq", "tf", "short", "essay"], level = "Trung bình", provider } = req.body;
    if (!text || text.trim().length < 80) return res.status(400).json({ error: "Nội dung tài liệu quá ngắn. Hãy tải tài liệu có nhiều nội dung hơn." });
    const prompt = `Bạn là giáo viên. Tạo ${Math.min(Math.max(Number(count) || 10, 1), 40)} câu hỏi dựa CHỈ trên tài liệu bên dưới. Mức độ: ${level}. Các dạng được phép: ${types.join(", ")}.
Trả về JSON thuần theo schema {"title":"...","questions":[{"type":"mcq|tf|short|essay","question":"...","options":["A...","B...","C...","D..."],"answer":"...","explanation":"...","points":1}]}.
- mcq: đúng 4 lựa chọn, answer là nội dung hoặc chỉ số 0-3.
- tf: một nhận định, answer là "true" hoặc "false".
- short: answer ngắn gọn.
- essay: answer là dàn ý/ý chính để chấm.
- Không tạo câu ngoài tài liệu. Bảo đảm đáp án có căn cứ. Chỉ tạo các dạng được yêu cầu.
- Nội dung câu hỏi và đáp án dùng ngôn ngữ của tài liệu.
TÀI LIỆU:
${text.slice(0, 45000)}
${answerKey ? "\nĐÁP ÁN/THANG ĐIỂM THAM KHẢO:\n" + answerKey.slice(0, 15000) : ""}`;
    const result = await askAI(provider, prompt, 0.3);
    const data = parseAIJson(result.text);
    res.json({ ...data, aiProvider: result.providerLabel, aiModel: result.model });
  } catch (e) {
    console.error("Generate error:", e.message);
    res.status(400).json({ error: "Không thể tạo câu hỏi: " + e.message });
  }
});

app.post("/api/grade", async (req, res) => {
  try {
    const { questions, answers, answerKey = "", provider } = req.body;
    if (!Array.isArray(questions) || !Array.isArray(answers)) return res.status(400).json({ error: "Dữ liệu bài làm không hợp lệ." });
    const prompt = `Chấm bài làm của học sinh dựa trên câu hỏi, đáp án chuẩn do AI tạo và tài liệu đáp án (nếu có). Với trắc nghiệm/đúng sai/chọn ngắn, chấm chính xác. Với tự luận, chấm theo ý chính, chấp nhận cách diễn đạt tương đương. Nêu lỗi sai và cách sửa ngắn gọn. Trả JSON thuần: {"score":number,"maxScore":number,"summary":"...","results":[{"correct":true,"score":1,"feedback":"...","correctAnswer":"..."}]}.
CÂU HỎI VÀ ĐÁP ÁN CHUẨN: ${JSON.stringify(questions).slice(0,30000)}
BÀI LÀM: ${JSON.stringify(answers).slice(0,20000)}
TÀI LIỆU ĐÁP ÁN: ${answerKey.slice(0,12000)}`;
    const result = await askAI(provider, prompt, 0.1);
    const data = parseAIJson(result.text);
    res.json({ ...data, aiProvider: result.providerLabel, aiModel: result.model });
  } catch (e) {
    console.error("Grade error:", e.message);
    res.status(400).json({ error: "Không thể chấm bài: " + e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`StudyFlow chạy tại http://localhost:${PORT}`));
