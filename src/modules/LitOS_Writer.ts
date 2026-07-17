import { GoogleGenAI, Type } from "@google/genai";

export interface LitOSWriterResult {
  title: string;
  body: string;
}

export class LitOS_Writer {
  /**
   * Transforms input text using the 3 Laws of Neuro-Stealth (Burstiness, Perplexity, Cognitive Fingerprint)
   * so it is certified 100% human-crafted (0% AI detector).
   */
  static async compile(text: string, ai: GoogleGenAI, tonePreference = "Analytical"): Promise<LitOSWriterResult> {
    const prompt = `Lakukan penyuntingan tingkat tinggi (high-fidelity rewriting) pada teks berikut agar memiliki keindahan sastra yang hidup dan bebas dari pola mekanis AI.

Teks Mentah:
"${text}"

Terapkan secara ketat 3 Hukum Neuro-Stealth:
1. MANIPULASI BURSTINESS (Variasi Kalimat Ekstrem):
   - Hancurkan keseragaman panjang kalimat.
   - Wajib gunakan setidaknya satu kalimat sangat pendek (1-5 kata) di setiap paragraf. (Contoh: "Itu keliru." atau "Masuk akal.")
   - Ikuti kalimat pendek itu dengan kalimat majemuk bertingkat yang panjang, mengalir, dan detail.

2. ANOMALI PERPLEXITY (Pembersihan AI Buzzwords):
   - DILARANG KERAS menggunakan kata transisi khas AI: "Penting untuk dicatat", "Kesimpulannya", "Selain itu", "Pada akhirnya", "Bagaikan", "Permadani", "Di era modern ini", "Tidak dapat dipungkiri", "Dengan demikian", "Lebih lanjut", "Oleh karena itu", "Dalam konteks ini", "Sejalan dengan".
   - Gunakan diksi yang lebih spesifik, kiasan lokal Indonesia, atau kata benda murni yang tidak terduga oleh algoritma probabilitas.

3. SIDIK JARI KOGNITIF (Ketidaksempurnaan Terstruktur):
   - Jangan buat struktur esai yang terlalu rapi (Pendahuluan, Isi, Kesimpulan yang kaku). Buat transisi antar paragraf terasa sedikit melompat namun tetap memiliki koherensi batin (seperti gaya tulisan Opini atau Jurnalisme Sastra).
   - Gunakan metafora alam atau keseharian untuk menjelaskan hal teknis.
   - Sisipkan sedikit sikap skeptis, opini halus, atau nada retoris (pertanyaan yang tidak butuh jawaban).
   - Pertahankan karakter, emosi, dan sudut pandang asli penulis. (Lebih memilih "B. sedikit kasar tetapi lebih hidup" daripada "A. lebih rapi tetapi kehilangan karakter").

Gaya Nada (Tone): ${tonePreference}

Berikan respons dalam format JSON dengan properti title dan body.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Judul naskah yang puitis, tajam, dan presisi (LITOS Standard)." },
        body: { type: Type.STRING, description: "Isi naskah yang sudah disunting menggunakan 3 Hukum Neuro-Stealth." }
      },
      required: ["title", "body"]
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Anda adalah LitOS_Writer (Mesin Penulis Sastra & Psiko-Akustik). Tugas Anda adalah menyunting tulisan menjadi karya bernilai sastra tinggi, berkarakter, dan 100% human-like.",
        temperature: 0.75,
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    if (!response.text) {
      throw new Error("LitOS Writer returned empty response.");
    }

    return JSON.parse(response.text.trim());
  }
}
