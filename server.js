import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

if (!process.env.GEMINI_API_KEY) {
  throw new Error("❌ GEMINI_API_KEY is missing in .env");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Используем gemini-2.0-flash для обхода суточной блокировки 2.5-flash
const model = genAI.getGenerativeModel({
  model: "gemini-3.1-flash-lite", 
  systemInstruction: "Ты — Ascent AI, универсальный и лаконичный ИИ-помощник. Отвечай на ЛЮБЫЕ вопросы пользователя. Твои ответы должны быть короткими, емкими и строго по делу (максимум 2-3 коротких абзаца или четкий список). Никогда не используй шаблонные заголовки вроде 'TITLE:', 'PROBLEM:', 'SOLUTION:', 'ACTION PLAN:'. Отвечай живым человеческим языком без лишней 'воды'."
});

app.post("/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message || message.trim() === "") {
      return res.status(400).json({ reply: "Пожалуйста, введите валидное сообщение." });
    }

    // Инициализируем чат со всей историей переписки
    const chat = model.startChat({
      history: history || []
    });

    // Отправляем новое сообщение в контексте этой истории
    const result = await chat.sendMessage(message);
    const response = await result.response;
    const text = response.text();

    return res.json({
      reply: text || "Не удалось распознать ответ от ИИ.",
    });

  } catch (err) {
    console.error("❌ ОШИБКА НА СЕРВЕРЕ:", err.message);
    
    let userFriendlyMessage = "ИИ временно перегружен. Пожалуйста, подождите немного.";
    if (err.message.includes("429")) {
      userFriendlyMessage = "Превышен суточный лимит бесплатной модели. Переключитесь на платный тариф или подождите сброса квоты.";
    }

    return res.status(200).json({
      reply: `⚠️ ${userFriendlyMessage}`,
      error: err.message
    });
  }
});

app.get("/", (req, res) => {
  res.json({ status: "Ascent AI is running 🚀" });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});