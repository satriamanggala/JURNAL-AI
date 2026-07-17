import { GoogleGenAI, Type } from "@google/genai";
import { MklResonanceData } from "../core/MKL_Processor";

export interface MantraCompilationResult {
  mantraText: string;
  resonanceWave: string;
  contemplativeFocus: string;
}

export class MKLTextEngine {
  /**
   * Compiles the resonance data into an exciting and stabilizing mantra.
   * Transforms raw intense emotions into high-value cognitive poems or protective mantras.
   */
  static async compile(text: string, mklData: MklResonanceData, ai: GoogleGenAI): Promise<MantraCompilationResult> {
    const prompt = `Gubah emosi dan realitas berikut menjadi Mantra Kosmos-Linguistik yang puitis, berdaya penyembuh, dan mengikat kesadaran.
Teks Input: "${text}"
Indeks MKL Terdeteksi:
- Bahan Bakar Emosi: ${mklData.emotionFuel}%
- Kebisingan Ego: ${mklData.egoNoise}%
- Niat Qalbu/Fitrah: ${mklData.spiritFitrah}%

Buatlah gubahan yang memancarkan estetika kearifan lokal Nusantara, menggunakan ritme batiniah (psiko-akustik) yang menenangkan emosi berlebih. Mantra harus membimbing subjek melepaskan belenggu ego-subjektif dan menyelaraskannya dengan orbit fitrah kebenaran universal.

Berikan respons dalam format JSON terstruktur murni.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        mantraText: { type: Type.STRING, description: "Bait mantra kosmos-linguistik puitis bertingkat tinggi." },
        resonanceWave: { type: Type.STRING, description: "Deskripsi metaforis pola gelombang suara (frekuensi batin) yang dipancarkan." },
        contemplativeFocus: { type: Type.STRING, description: "Fokus meditasi/kontemplasi kalimat pendek untuk diulang." }
      },
      required: ["mantraText", "resonanceWave", "contemplativeFocus"]
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah MKLTextEngine (Generator Visual-Kognitif). Tugas Anda adalah mengubah kegelisahan batin menjadi pelipur lara berupa puisi mantra yang berdaya magis, puitis, dan menyembuhkan.",
        temperature: 0.8,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    if (!response.text) {
      throw new Error("MKLTextEngine returned empty response.");
    }

    return JSON.parse(response.text.trim());
  }
}
