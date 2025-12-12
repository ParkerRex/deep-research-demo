import { GoogleGenAI } from "@google/genai";

// Use an environment variable for the API key, or fallback for dev if needed (though typically this should be in .env.local)
export const genAI = new GoogleGenAI({
  apiKey:
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.API_KEY ||
    "",
});

// Default to a stable model that supports API-key auth.
export const GEMINI_MODEL = "gemini-2.5-flash";
