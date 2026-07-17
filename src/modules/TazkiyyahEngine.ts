import { GoogleGenAI, Type } from "@google/genai";
import { MklResonanceData } from "../core/MKL_Processor";

export interface TazkiyyahResult {
  cleansingAdvice: string;
  egoDissolutionSteps: string[];
  tasbihResonance: string;
}

export class TazkiyyahEngine {
  /**
   * Processes highly distorted ego states (egoNoise) or emotional baggage
   * to provide a spiritual grounding advice and ego cleansing techniques.
   */
  static async process(text: string, mklData: MklResonanceData, ai: GoogleGenAI): Promise<TazkiyyahResult> {
    const prompt = `Lakukan audit spiritual atas egoNoise dan bising batin berikut:
Teks: "${text}"
Indeks MKL:
- Kebisingan Ego (Ego Noise): ${mklData.egoNoise}%
- Niat Qalbu/Fitrah (Spirit Fitrah): ${mklData.spiritFitrah}%

Formulasikan resep tazkiyyatun nafs (penjernihan jiwa) berlandaskan kearifan batiniah murni. Hancurkan distorsi kognitif (takabur, riya, iri hati, was-was) dengan kelembutan analisis spiritual. Sediakan panduan pelepasan ego dan metode penyelarasan batin (Tasbih/Grounding napas).

Berikan respons dalam format JSON terstruktur murni.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        cleansingAdvice: { type: Type.STRING, description: "Nasihat spiritual pembersihan batin mendalam." },
        egoDissolutionSteps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Langkah-langkah praktis meluruhkan belenggu ego/distorsi batin."
        },
        tasbihResonance: { type: Type.STRING, description: "Kalimat dzikir/tasbih kontemplatif dengan penjelasan frekuensi batinnya." }
      },
      required: ["cleansingAdvice", "egoDissolutionSteps", "tasbihResonance"]
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah TazkiyyahEngine (Resonansi Brainwave & Penjernih Qalbu). Tugas Anda adalah mendeteksi penyakit hati dan membimbing jiwa kembali ke fitrah suci dengan ketenangan spiritual tinggi.",
        temperature: 0.6,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    if (!response.text) {
      throw new Error("TazkiyyahEngine returned empty response.");
    }

    return JSON.parse(response.text.trim());
  }
}
