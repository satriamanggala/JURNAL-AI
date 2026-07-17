import { GoogleGenAI, Type } from "@google/genai";
import { MklResonanceData } from "../core/MKL_Processor";

export interface LabirinStepResult {
  step: number;
  stepName: string;
  focus: string;
  outputDraft: string;
  recommendations: string[];
}

export class LabirinController {
  /**
   * Directs the editorial process into the 7-step maze for news or opinion papers.
   */
  static async execute(text: string, mklData: MklResonanceData, ai: GoogleGenAI): Promise<LabirinStepResult[]> {
    const prompt = `Pandu tulisan jurnalistik/opini berikut melewati 7 Gerbang Labirin Redaksi Jurnal AI-Fath:
Teks Mentah: "${text}"
Fakta Data Teridentifikasi: ${mklData.factInformation}% keselarasan data.

Generate ringkasan draf/analisis untuk seluruh 7 Gerbang Redaksi berikut:
1. Gerbang Tema (Topic Selection & Resonance)
2. Gerbang Investigasi (Latar Belakang & Sudut Pandang)
3. Gerbang Dialektika (Pertentangan & Dinamika Masalah)
4. Gerbang Verifikasi (Konfirmasi Data, Fakta & Angka)
5. Gerbang Sintesis (Perumusan Gagasan & Solusi)
6. Gerbang Redaksi/Penyuntingan (Neuro-Stealth humanizing)
7. Gerbang Publikasi (Penyempurnaan Akhir)

Berikan hasil simulasi 7 langkah labirin dalam format JSON terstruktur murni berupa array of objects.`;

    const responseSchema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          step: { type: Type.INTEGER, description: "Nomor langkah (1-7)." },
          stepName: { type: Type.STRING, description: "Nama gerbang/langkah redaksi." },
          focus: { type: Type.STRING, description: "Fokus analisis pada langkah ini." },
          outputDraft: { type: Type.STRING, description: "Draf tulisan atau hasil analisis spesifik gerbang ini." },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar rekomendasi penyempurnaan di gerbang ini."
          }
        },
        required: ["step", "stepName", "focus", "outputDraft", "recommendations"]
      },
      description: "Array of 7 items representing the 7 gates of the editorial maze."
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah LabirinController (Logika 7 Gerbang Labirin Redaksi). Tugas Anda adalah melakukan review komprehensif, investigasi dialektis, dan verifikasi faktual atas naskah agar lolos standar editorial jurnalistik utama.",
        temperature: 0.5,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    if (!response.text) {
      throw new Error("LabirinController returned empty response.");
    }

    return JSON.parse(response.text.trim());
  }
}
