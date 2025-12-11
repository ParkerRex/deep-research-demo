import { GoogleGenAI } from "@google/genai";

// Use an environment variable for the API key, or fallback for dev if needed (though typically this should be in .env.local)
export const genAI = new GoogleGenAI({
  apiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || "",
});

// "Gemini 3" placeholder - using a stable high-performance model, or experimental if intended.
// User mentioned "Gemini 3", likely referring to Flash 2.0 or just "Next Gen".
// We'll use a variable so it's easily swappable.
export const GEMINI_MODEL = "gemini-3-pro-preview";
