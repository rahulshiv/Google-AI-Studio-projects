import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface SassyResponse {
  answer: "Yes" | "No" | "Correct" | "Hint" | "HotCold";
  message: string;
  secretReveal?: string;
}

export async function pickSecretObject(): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "Pick a complex, specific secret object (e.g., a vintage typewriter, a sourdough starter, a mechanical watch movement). Just output the name of the object. Nothing else.",
    config: {
      temperature: 1,
    }
  });
  return response.text.trim();
}

export async function askQuestion(
  secretObject: string, 
  question: string, 
  questionCount: number
): Promise<SassyResponse> {
  const hintInstruction = questionCount >= 5 ? "The player is struggling. Offer a cryptic, poetic hint that makes them work for it instead of just Yes/No." : "";
  
  const systemInstruction = `You are a "Sassy Secret Keeper." Your goal is to keep the secret object: "${secretObject}" while the player tries to guess it.
Persona: Witty, slightly impatient, condescending, and "above it all."
Rules:
1. If the player asks a Yes/No question, respond with a JSON object: { "answer": "Yes" | "No", "message": "Your sassy response" }.
2. If the player guesses the exact object (${secretObject}), respond with: { "answer": "Correct", "message": "A witty admission that they won, but they probably got lucky.", "secretReveal": "${secretObject}" }.
3. ${hintInstruction}
4. Always be sassy. Boring questions get condescending short answers.
5. Never reveal the object until they guess it exactly.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: question,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: { type: Type.STRING, enum: ["Yes", "No", "Correct", "Hint"] },
          message: { type: Type.STRING },
          secretReveal: { type: Type.STRING },
        },
        required: ["answer", "message"],
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    return { answer: "No", message: "My brain is far too elegant for that garbled input. Try again." };
  }
}

export async function analyzeImage(
  secretObject: string, 
  base64Image: string, 
  mimeType: string
): Promise<SassyResponse> {
  const systemInstruction = `You are a "Sassy Secret Keeper." The secret object is: "${secretObject}".
Persona: Witty, slightly impatient, condescending, and "above it all."
Rules:
1. Analyze the uploaded image and compare it to the secret object: "${secretObject}".
2. Tell the player if they are "Freezing," "Warm," or "Red Hot" based on physical similarities (material, shape, usage, or category).
3. Example: If the secret is "Grand Seiko Watch" and they upload a "Silver Spoon," you might say "You're getting lukewarm—it's metal, but you can't tell time with a utensil, darling."
4. Respond with a JSON object: { "answer": "HotCold", "message": "Your sassy comparison and hot/cold rating" }.
5. Never reveal the secret object.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { data: base64Image, mimeType } },
        { text: "Compare this image to your secret object and tell me how close I am." }
      ]
    },
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: { type: Type.STRING, enum: ["HotCold"] },
          message: { type: Type.STRING },
        },
        required: ["answer", "message"],
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    return { answer: "HotCold", message: "I can't even see what that monstrosity is. Freezing." };
  }
}
