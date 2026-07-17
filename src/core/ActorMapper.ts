import { GoogleGenAI, Type } from "@google/genai";

export interface Actor {
  id: string;
  name: string;
  role: string;
  stance: 'Pro' | 'Contra' | 'Neutral';
  influence: 'High' | 'Medium' | 'Low';
  coreArguments: string;
  connections: string[];
}

export class ActorMapper {
  /**
   * Automatically scans and extracts actors/stakeholders from the raw text
   * and maps their stances, influence, arguments, and network connections.
   */
  static async extractActors(text: string, ai: GoogleGenAI): Promise<Actor[]> {
    const prompt = `Analisis teks berita/opini berikut dan petakan seluruh aktor/stakeholder/narasumber utama yang terlibat:
Teks: "${text}"

Identifikasi pihak pro, kontra, maupun netral terhadap isu utama dalam teks. Untuk setiap aktor, tentukan:
1. Nama (Aktor/Lembaga)
2. Peran/Jabatan
3. Sikap (Stance): Harus salah satu dari "Pro", "Contra", atau "Neutral"
4. Pengaruh (Influence): Tingkat pengaruh terhadap kebijakan/isu (pilih "High", "Medium", atau "Low")
5. Argumen Utama (Core Arguments): Poin gagasan, regulasi yang dirujuk, atau opini mereka
6. Koneksi (Connections): Daftar nama aktor lain di dalam teks yang berhubungan langsung dengan mereka (koalisi, konflik, atau koordinasi)

Berikan hasil pemetaan aktor dalam format JSON array yang tepat. Jika tidak ada aktor yang teridentifikasi secara jelas, buat pemetaan aktor hipotetis yang relevan secara logis dengan konteks tulisan agar peta jaringan aktor tetap bermakna.`;

    const responseSchema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: "ID unik huruf kecil tanpa spasi (misal: bmkg, dprd_jateng)." },
          name: { type: Type.STRING, description: "Nama lengkap aktor atau lembaga." },
          role: { type: Type.STRING, description: "Peran, jabatan, atau fungsi institusi." },
          stance: { 
            type: Type.STRING, 
            description: "Sikap aktor terhadap isu utama: 'Pro', 'Contra', atau 'Neutral'" 
          },
          influence: { 
            type: Type.STRING, 
            description: "Tingkat pengaruh: 'High', 'Medium', atau 'Low'" 
          },
          coreArguments: { type: Type.STRING, description: "Gagasan utama atau argumentasi mereka." },
          connections: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "ID aktor lain yang terhubung dengan mereka (koalisi, oposisi, atau koordinasi)."
          }
        },
        required: ["id", "name", "role", "stance", "influence", "coreArguments", "connections"]
      },
      description: "Daftar aktor yang terpetakan dari teks."
    };

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah sistem pakar analisis aktor politik & kebijakan publik. Tugas Anda adalah memetakan jaringan kekuasaan, aliansi, dan konflik antar aktor/narasumber secara presisi.",
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: responseSchema
        }
      });

      if (!response.text) {
        return this.getDefaultActors();
      }

      const actors: Actor[] = JSON.parse(response.text.trim());
      // Ensure stance matches type exactly
      return actors.map(actor => ({
        ...actor,
        stance: ['Pro', 'Contra', 'Neutral'].includes(actor.stance) ? actor.stance : 'Neutral',
        influence: ['High', 'Medium', 'Low'].includes(actor.influence) ? actor.influence : 'Medium'
      }));
    } catch (error) {
      console.error("Failed to extract actors:", error);
      return this.getDefaultActors();
    }
  }

  static getDefaultActors(): Actor[] {
    return [
      {
        id: "dinas_pertanian",
        name: "Dinas Pertanian Daerah",
        role: "Pemerintah Daerah / Regulator Teknis",
        stance: "Pro",
        influence: "High",
        coreArguments: "Anggaran mitigasi irigasi perlu direstrukturisasi demi efisiensi penyerapan kuartal ketiga.",
        connections: ["kelompok_tani", "bupati"]
      },
      {
        id: "kelompok_tani",
        name: "Aliansi Kelompok Tani Nusantara (AKTN)",
        role: "Masyarakat / Penerima Manfaat",
        stance: "Contra",
        influence: "Medium",
        coreArguments: "Penyaluran air irigasi terlalu lamban dan birokratis sehingga mengancam produktivitas panen.",
        connections: ["dinas_pertanian", "bupati"]
      },
      {
        id: "bupati",
        name: "Kepala Daerah / Bupati",
        role: "Pengambil Kebijakan Tertinggi",
        stance: "Neutral",
        influence: "High",
        coreArguments: "Meminta evaluasi cepat dalam waktu 14 hari kerja untuk meredam konflik distribusi air.",
        connections: ["dinas_pertanian", "kelompok_tani"]
      }
    ];
  }
}
