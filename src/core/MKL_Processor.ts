import { GoogleGenAI, Type } from "@google/genai";

export interface MklResonanceData {
  emotionFuel: number;
  factInformation: number;
  egoNoise: number;
  spiritFitrah: number;
  overallAlignment: number;
  analysisExplanation: string;
}

export class MKL_Processor {
  /**
   * Scans raw text and evaluates it using the Matriks Kosmo-Linguistik (MKL) framework.
   */
  static async scan(text: string, ai: GoogleGenAI): Promise<MklResonanceData> {
    const prompt = `Analisis teks input berikut menggunakan kerangka kerja Matriks Kosmo-Linguistik (MKL) SOKS v2.0:
Teks: "${text}"

Evaluasi dan berikan skor integer (0-100) serta penjelasan untuk dimensi berikut:
1. emotionFuel: Tingkat muatan emosional, kegelisahan batin, rindu, atau gairah spiritual.
2. factInformation: Kepadatan data objektif, fakta keras, landasan regulasi, atau realitas fisik.
3. egoNoise (Jin): Distorsi kognitif, ego subjektif berlebih, kata klise AI, sensasionalisme, atau ketidakselarasan niat.
4. spiritFitrah (Qalbu): Ketulusan, dorongan kemaslahatan publik, kejernihan nurani, harmoni kebenaran.
5. overallAlignment: Indeks keselarasan total (0-100).

Berikan hasil evaluasi dalam format JSON yang tepat.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        emotionFuel: { type: Type.INTEGER, description: "Skor Bahan Bakar Emosi (0-100)" },
        factInformation: { type: Type.INTEGER, description: "Skor Kepadatan Data & Fakta (0-100)" },
        egoNoise: { type: Type.INTEGER, description: "Skor Kebisingan Ego / Gangguan Jin (0-100)" },
        spiritFitrah: { type: Type.INTEGER, description: "Skor Kesucian Fitrah / Qalbu (0-100)" },
        overallAlignment: { type: Type.INTEGER, description: "Indeks Keselarasan Total (0-100)" },
        analysisExplanation: { type: Type.STRING, description: "Penjelasan diagnosis mendalam dalam terminologi kosmo-linguistik SOKS." }
      },
      required: ["emotionFuel", "factInformation", "egoNoise", "spiritFitrah", "overallAlignment", "analysisExplanation"]
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah MKL_Processor dari SOKS Hub Engine. Tugas Anda adalah melakukan diagnosa objektif atas frekuensi kognitif dan linguistik dari teks mentah.",
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    if (!response.text) {
      throw new Error("MKL Processor return empty response.");
    }

    return JSON.parse(response.text.trim());
  }
}
