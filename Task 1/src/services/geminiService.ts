import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface TranslationResult {
  translatedText: string;
  detectedLanguage?: string;
  pronunciation?: string;
  confidenceScore?: number;
}

export const translateText = async (
  text: string,
  targetLang: string,
  sourceLang: string = "auto"
): Promise<TranslationResult> => {
  if (!text.trim()) return { translatedText: "" };

  const systemInstruction = `You are a professional translator. 
Translate the provided text to the target language as accurately as possible, preserving the tone and context.
If source language is 'auto', detect the source language first.
Provide the response in the following JSON format:
{
  "translatedText": "string",
  "detectedLanguage": "string (only if source was auto, otherwise omit)",
  "pronunciation": "string (optional phonetic pronunciation in Latin script for the target text)",
  "confidenceScore": number (0 to 1, representing detection confidence if source was auto)
}`;

  const prompt = `Source Language: ${sourceLang}
Target Language: ${targetLang}
Text to Translate: "${text}"`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const result = JSON.parse(response.text || "{}");
    return {
      translatedText: result.translatedText || "",
      detectedLanguage: result.detectedLanguage,
      pronunciation: result.pronunciation,
      confidenceScore: result.confidenceScore,
    };
  } catch (error) {
    console.error("Translation error:", error);
    throw new Error("Failed to translate text. Please try again.");
  }
};
