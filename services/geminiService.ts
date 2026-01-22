
import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT, ROLE_INSTRUCTIONS, MODULES } from "../constants";
import { ProjectState, Message, Source } from "../types";

export interface GeneratedResponse {
  text: string;
  sources: Source[];
  detectedRole?: string;
}

export const generateResponse = async (
  projectState: ProjectState,
  userMessage: string,
  isModuleAction: boolean = false
): Promise<GeneratedResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const targetWords = projectState.targetWordCounts[projectState.currentModule] || 500;
  const roleInstruction = ROLE_INSTRUCTIONS[projectState.activeRole];
  const currentModuleInfo = MODULES.find(m => m.id === projectState.currentModule);

  const history = projectState.messages.slice(-10).map((msg: Message) => ({
    role: msg.role === 'assistant' ? 'model' as const : 'user' as const,
    parts: [{ text: msg.content }]
  }));

  const memoryContext = `
    [PROJECT INFO]
    Title: ${projectState.memory.title || 'Untitled'}
    Department: ${projectState.memory.department || 'Business/Management'}
    
    [MODE]
    ${isModuleAction ? 'DRAFTING MODE: Find REAL researchers and cite them. Reach target word count.' : 'CHAT MODE: Be extremely short and direct.'}
  `;

  let specificTask = "";
  if (isModuleAction) {
    specificTask = `
    ACTION: Draft the ENTIRE chapter for ${currentModuleInfo?.label}.
    
    SUB-SECTIONS TO INCLUDE:
    ${currentModuleInfo?.sections.join('\n')}
    
    INSTRUCTIONS:
    1. Search for ACTUAL papers and authors from Tanzania/UDOM related to this topic.
    2. Cite them correctly in APA 7th format in-text.
    3. MANDATORY: Include a "References" section at the very end of the text.
    4. Ensure every researcher mentioned in-text is listed in the References section with full APA 7th details.
    5. You MUST generate at least ${targetWords} words. 
    6. NO ASTERISKS. NO HTML. Use double newlines between paragraphs.
    `;
  } else {
    specificTask = `
    CHAT RULE: Be concise. Answer directly using real sources if possible. Simple English only.
    `;
  }

  const systemInstruction = `${SYSTEM_PROMPT}\n${memoryContext}\n\nROLE: ${roleInstruction}\n\n${specificTask}\n\nStart your response with the content. End with "ROLE: [RoleName]".`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        ...history,
        { role: 'user', parts: [{ text: userMessage }] }
      ],
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.5,
        topP: 0.9,
        tools: [{ googleSearch: {} }]
      }
    });

    const textRaw = response.text || "Failed to generate content.";
    
    // Extract sources from grounding metadata
    const sources: Source[] = [];
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (groundingChunks) {
      groundingChunks.forEach((chunk: any) => {
        if (chunk.web && chunk.web.uri && chunk.web.title) {
          sources.push({
            title: chunk.web.title,
            url: chunk.web.uri
          });
        }
      });
    }

    // Deduplicate sources by URL
    const uniqueSources = Array.from(new Map(sources.map(s => [s.url, s])).values());

    let role = undefined;
    const roleMatch = textRaw.match(/ROLE:\s*(\w+)/i);
    let cleanText = textRaw;
    if (roleMatch) {
      role = roleMatch[1];
      cleanText = textRaw.replace(/ROLE:\s*\w+/i, '').trim();
    }
    
    cleanText = cleanText.replace(/\*/g, '').replace(/<\/?b>/g, '').trim();

    return {
      text: cleanText,
      sources: uniqueSources,
      detectedRole: role
    };
  } catch (error) {
    console.error("Gemini API Error:", error);
    return {
      text: "Connection error. Please try generating again.",
      sources: []
    };
  }
};
