import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import admin from "firebase-admin";
import { getAuth } from "firebase-admin/auth";
import rateLimit from "express-rate-limit";
import cors from "cors";
import * as pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { db } from "./src/db/index.ts";
import { users, articles } from "./src/db/schema.ts";
import { eq, desc } from "drizzle-orm";
import { UnifiedEngine } from "./src/core/UnifiedEngine.ts";

// Initialize Firebase Admin safely
let firebaseConfig: any = {};
try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  }
} catch (e) {
  console.error("Failed to read firebase-applet-config.json:", e);
}

try {
  admin.initializeApp({
    projectId: firebaseConfig.projectId || process.env.GOOGLE_CLOUD_PROJECT
  });
  console.log("Firebase Admin initialized successfully with project ID:", firebaseConfig.projectId);
} catch (err: any) {
  if (!/already exists/.test(err.message)) {
    console.error("Firebase Admin initialization failed:", err);
  }
}

// Authentication Middleware
const verifyFirebaseToken = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  
  // Support demo/mock token for testing & guest login
  if (authHeader && (authHeader === "Bearer demo-mock-access-token" || authHeader === "Bearer null")) {
    (req as any).user = { uid: "demo-guest-user", email: "jurnalis.tamu@jurnal-aifath.id", name: "Jurnalis Tamu" };
    next();
    return;
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing authentication token." });
    return;
  }
  const token = authHeader.split(" ")[1];

  if (token === "demo-mock-access-token") {
    (req as any).user = { uid: "demo-guest-user", email: "jurnalis.tamu@jurnal-aifath.id", name: "Jurnalis Tamu" };
    next();
    return;
  }

  try {
    const decodedToken = await getAuth().verifyIdToken(token);
    (req as any).user = decodedToken;
    next();
  } catch (error: any) {
    // If we are in dev/preview env and Firebase Admin isn't fully configured or token fails, we can fall back to guest in non-production
    if (process.env.NODE_ENV !== "production") {
      console.warn("Firebase Token verification failed in dev, falling back to guest user:", error.message);
      (req as any).user = { uid: "demo-guest-user", email: "jurnalis.tamu@jurnal-aifath.id" };
      next();
      return;
    }
    console.error("Firebase Token verification failed:", error);
    res.status(401).json({ error: "Unauthorized: Invalid or expired authentication token." });
    return;
  }
};

// CORS configuration
const corsOptions: cors.CorsOptions = {
  origin: true, // Allow all origins for dev/preview environments
  credentials: true
};

// Rate limiter per user (UID) based on verifed Firebase user token
const geminiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20, // 20 requests per minute
  keyGenerator: (req: any) => {
    return req.user?.uid || req['ip'] || "anonymous";
  },
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: "Batas frekuensi terlampaui. Batas maksimal Anda adalah 20 permintaan per menit. Silakan tunggu 60 detik sebelum mengirim permintaan berikutnya."
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
});

function cleanJSONString(str: string): string {
  let cleaned = str.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.substring(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.substring(3);
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.substring(0, cleaned.length - 3);
  }
  return cleaned.trim();
}

function sanitizeError(err: any): string {
  if (!err) return "";
  let msg = typeof err === "string" ? err : (err.message || String(err));
  if (msg.includes("429") || msg.includes("exhausted") || msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("limit")) {
    return "Sistem sedang mengantre draf Anda, mohon tunggu 30 detik untuk penyelarasan kuota dan coba lagi secara otomatis...";
  }
  msg = msg.replace(/Failed to fetch/gi, "Koneksi terganggu");
  msg = msg.replace(/fetch failed/gi, "Koneksi terganggu");
  msg = msg.replace(/fetch/gi, "koneksi");
  return msg;
}

let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL_MS = 2000; // minimum 2 seconds of pacing delay between consecutive requests

async function paceRequest() {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < MIN_REQUEST_INTERVAL_MS) {
    const delay = MIN_REQUEST_INTERVAL_MS - elapsed;
    console.log(`[Pacing System] Delaying Gemini API request by ${delay}ms to prevent rate limiting...`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  lastRequestTime = Date.now();
}

async function generateContentWithRetry(ai: any, options: any, maxRetries = 3, delayMs = 1500): Promise<any> {
  let attempt = 0;
  const originalModel = options.model || "gemini-3.5-flash";
  const fallbackModels = [
    originalModel,
    "gemini-3.1-flash-lite",
    "gemini-flash-latest"
  ].filter((model, idx, self) => self.indexOf(model) === idx);

  let currentModelIndex = 0;

  while (true) {
    try {
      await paceRequest();
      options.model = fallbackModels[currentModelIndex];
      return await ai.models.generateContent(options);
    } catch (error: any) {
      attempt++;
      const errorMsg = error?.message || String(error);
      const isRateLimit = error?.status === 429 || error?.code === 429 || errorMsg.includes("429") || errorMsg.includes("resource exhausted") || errorMsg.toLowerCase().includes("quota");
      const isUnavailable = error?.status === "UNAVAILABLE" || 
                            error?.code === 503 || 
                            error?.status === 503 ||
                            isRateLimit ||
                            errorMsg.includes("503") || 
                            errorMsg.includes("high demand") || 
                            errorMsg.includes("UNAVAILABLE");
      
      if (isUnavailable) {
        if (currentModelIndex < fallbackModels.length - 1) {
          currentModelIndex++;
          attempt = 0;
          console.warn(`[Pacing System] Service unavailable or rate limit hit for ${fallbackModels[currentModelIndex - 1]}. Falling back to model: ${fallbackModels[currentModelIndex]}`);
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue;
        }

        if (attempt < maxRetries) {
          const actualDelay = isRateLimit ? 5000 : delayMs;
          console.warn(`[Pacing System] Gemini API rate-limit/UNAVAILABLE. Retrying attempt ${attempt}/${maxRetries} after ${actualDelay}ms with model ${fallbackModels[currentModelIndex]}... Error:`, errorMsg);
          await new Promise(resolve => setTimeout(resolve, actualDelay));
          continue;
        }
      }
      throw error;
    }
  }
}

function getWordCount(text: string): number {
  return text ? text.trim().split(/\s+/).filter(Boolean).length : 0;
}

function getFormatGuidelines(format: string) {
  switch (format) {
    case 'Berita':
    case 'Straight News':
      return { min: 100, max: 300 };
    case 'Feature':
      return { min: 250, max: 600 };
    case 'Artikel':
      return { min: 400, max: 800 };
    case 'Tajuk Rencana':
      return { min: 300, max: 600 };
    case 'Pojok':
      return { min: 50, max: 150 };
    case 'Kolom':
      return { min: 300, max: 700 };
    case 'Karikatural':
      return { min: 100, max: 300 };
    case 'Surat Pembaca':
      return { min: 150, max: 350 };
    case 'rekonstruksi':
      return { min: 300, max: 1200 };
    case 'Dossier Riset (Investigasi)':
      return { min: 300, max: 1200 };
    default:
      return { min: 150, max: 500 };
  }
}

function isOpinionFormat(fmt: string): boolean {
  if (!fmt) return false;
  const f = fmt.toLowerCase();
  return (
    f.includes('artikel') ||
    f.includes('kolom') ||
    f.includes('surat pembaca') ||
    f.includes('tajuk rencana') ||
    f.includes('opini')
  );
}

async function condenseText(ai: any, text: string, maxWords: number, format: string): Promise<string> {
  const systemInstruction = `Anda adalah Redaktur Senior Jurnal AI-fath yang sangat handal dalam melakukan pengeditan presisi dan kondensasi teks.
Tugas Anda adalah mereduksi/memangkas draf artikel agar tidak melebihi batasan target kata maks: ${maxWords} kata.

Aturan Kondensasi Sangat Ketat:
1. JANGAN PERNAH memotong atau mengubah nama tokoh/aktor, institusi, atau pihak yang terlibat.
2. JANGAN PERNAH menghapus kutipan krusial/langsung jurnalis (format "...", kata [Nama], [Jabatan]) atau esensi berita utama.
3. Pangkas repetisi, kalimat bertele-tele, detail latar belakang yang kurang mendesak, atau konjungsi tidak efisien.
4. Pertahankan format dasar (misalnya Markdown headings, elemen visual seperti 📸 atau 🎥, dan Tags di bagian akhir).
5. Output harus berupa artikel penuh yang telah dikondensasikan secara mulus dan tetap enak dibaca.`;

  const prompt = `Berikut draf artikel yang terlalu panjang (melebihi target ${maxWords} kata):\n\n${text}\n\nHarap lakukan kondensasi presisi sekarang sehingga panjangnya berada di bawah atau maksimal ${maxWords} kata tanpa merusak esensi, nama tokoh, dan kutipan krusial.`;

  try {
    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.5,
      }
    });
    if (response.text) {
      console.log(`[Condensation] Reduced word count from ${getWordCount(text)} to ${getWordCount(response.text)} words (Target max: ${maxWords})`);
      return response.text.trim();
    }
  } catch (err) {
    console.error("Error during automatic condensation:", err);
  }
  return text;
}


async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors(corsOptions));
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use("/api", verifyFirebaseToken, geminiRateLimiter);

  app.post("/api/localize-issue", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { nationalNews, localRegion, tone } = req.body;

      if (!nationalNews || !localRegion) {
        return res.status(400).json({ error: "National news and local region are required." });
      }

      if (typeof nationalNews !== "string" || nationalNews.length > 10000) {
        return res.status(400).json({ error: "Berita nasional harus berupa teks dan tidak boleh melebihi 10.000 karakter." });
      }

      if (typeof localRegion !== "string" || localRegion.length > 200) {
        return res.status(400).json({ error: "Wilayah lokal harus berupa teks dan tidak boleh melebihi 200 karakter." });
      }

      if (tone && (typeof tone !== "string" || tone.length > 100)) {
        return res.status(400).json({ error: "Gaya penulisan (tone) tidak boleh melebihi 100 karakter." });
      }

      let toneInstruction = "";
      if (tone === "Formal") {
        toneInstruction = "Gunakan gaya bahasa yang sangat profesional, baku, objektif, berwibawa, dan berjarak netral dengan pembaca.";
      } else if (tone === "Casual") {
        toneInstruction = "Gunakan gaya bahasa yang santai, cair, hangat, akrab, dan komunikatif khas generasi urban modern.";
      } else if (tone === "Analytical") {
        toneInstruction = "Gunakan gaya bahasa yang analitis, kritis, logis, dan berorientasi pada data serta hubungan sebab-akibat.";
      } else if (tone === "Dramatic") {
        toneInstruction = "Gunakan gaya bahasa yang dramatis, hidup, deskriptif, dan emosional dengan storytelling kuat.";
      } else {
        toneInstruction = "Gunakan gaya bahasa Indonesia yang baku namun tetap santai, cair, dan enak dibaca khas Kumparan.";
      }

      const systemInstruction = `Anda adalah Redaktur Pelaksana & Investigator Senior di Kumparan.com yang sangat ahli dalam melokalisasi Isu Jurnalistik Nasional menjadi Isu Lokal mendalam menggunakan Format Investigasi & Rekonstruksi Peristiwa.

Tugas utama Anda adalah menganalisis berita/isu nasional yang diberikan, lalu memetakan dampaknya secara tajam pada daerah target spesifik di Indonesia. Anda harus menyiapkan data investigasi awal, merinci langkah-langkah rekonstruksi kejadian di lapangan, merekomendasikan narasumber lokal yang kompeten beserta daftar pertanyaan kunci, serta menulis draf artikel lokal siap terbit.

Selain itu, Anda juga harus menganalisis sentimen masyarakat lokal, tren perkembangan isu ini dari bulan ke bulan di daerah tersebut, serta tingkat dampak isu pada sektor-sektor utama (seperti Ekonomi, Sosial, Lingkungan, Hukum, dll.) untuk divisualisasikan dalam bentuk grafik.

Tugas tambahan Anda adalah melakukan analisis polemik/kontroversi lokal secara berimbang, merangkum kelompok narasumber/pihak yang mendukung (Pro) dan menolak (Kontra) isu lokal tersebut beserta poin-poin argumen logis utama mereka masing-masing.

Gaya penulisan harus menyesuaikan dengan TONE PENULISAN: ${tone || 'Casual'}. ${toneInstruction}

Kriteria Penulisan Artikel:
1. Piramida Terbalik: Fakta paling mengejutkan/terpenting di paragraf pertama (lead) yang dilokalisasi di daerah target.
2. Paragraf harus sangat pendek (maksimal 3 kalimat per paragraf).
3. Jika menyertakan kutipan narasumber, wajib berformat: "...", kata [Nama Narasumber], [Jabatan].
4. Selalu sisipkan placeholder [Cari Foto] di lokasi yang strategis untuk visualisasi jurnalistik.
5. Sediakan sub-judul menarik (H2) di dalam artikel.

Format output WAJIB berupa JSON terstruktur sesuai dengan schema yang ditentukan.`;

      const prompt = `Isu / Berita Nasional:\n${nationalNews}\n\nDaerah Target Lokalisasi:\n${localRegion}\n\nTolong lakukan lokalisasi isu nasional ini secara investigatif dan rekonstruktif untuk daerah target tersebut, lengkap dengan analisis pro-kontra narasumber, serta sediakan metrik sentimen, tren, dan sektor dampak lokal untuk wilayah ini.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          localImpact: {
            type: Type.STRING,
            description: "Analisis dampak, relevansi, dan mengapa isu nasional ini mendesak untuk dilokalisasi di daerah target."
          },
          investigativeData: {
            type: Type.STRING,
            description: "Daftar data lokal, regulasi perda, atau temuan lapangan awal yang perlu diselidiki jurnalis di daerah tersebut."
          },
          reconstructionSteps: {
            type: Type.STRING,
            description: "Langkah-langkah rekonstruksi kronologis forensik atau visual kejadian lokal di lapangan."
          },
          localSources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sourceName: {
                  type: Type.STRING,
                  description: "Nama instansi/LSM/pakar/pihak lokal spesifik yang kompeten (misal: LBH Bandung, Akademisi Kebijakan Publik Unair, dll)."
                },
                relevance: {
                  type: Type.STRING,
                  description: "Alasan mengapa narasumber ini sangat penting, kompeten, dan memiliki sudut pandang mendalam terhadap isu ini."
                },
                questions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Pertanyaan investigatif kunci yang wajib diajukan oleh jurnalis lapangan."
                }
              },
              required: ["sourceName", "relevance", "questions"]
            }
          },
          localArticle: {
            type: Type.STRING,
            description: "Draf artikel berita investigasi & rekonstruksi lokal siap terbit dalam bahasa Indonesia yang mengalir runut, tajam, objektif, berparagraf pendek (maksimal 3 kalimat), format kutipan Kumparan, dan menyertakan placeholder [Cari Foto] di lokasi yang strategis."
          },
          sentiment: {
            type: Type.OBJECT,
            properties: {
              positive: { type: Type.INTEGER, description: "Persentase sentimen positif publik lokal (0-100). Pastikan jumlah total positive + neutral + negative = 100" },
              neutral: { type: Type.INTEGER, description: "Persentase sentimen netral publik lokal (0-100). Pastikan jumlah total positive + neutral + negative = 100" },
              negative: { type: Type.INTEGER, description: "Persentase sentimen negatif publik lokal (0-100). Pastikan jumlah total positive + neutral + negative = 100" },
              summary: { type: Type.STRING, description: "Ulasan singkat 1-2 kalimat mengenai analisis sentimen masyarakat setempat terhadap isu ini." }
            },
            required: ["positive", "neutral", "negative", "summary"]
          },
          trends: {
            type: Type.ARRAY,
            description: "Data tren minat masyarakat lokal atau frekuensi liputan isu ini dalam 5 bulan terakhir",
            items: {
              type: Type.OBJECT,
              properties: {
                month: { type: Type.STRING, description: "Nama bulan singkat (misal: Mar, Apr, Mei, Jun, Jul)" },
                value: { type: Type.INTEGER, description: "Skor minat/tren dari skala 0 sampai 100" }
              },
              required: ["month", "value"]
            }
          },
          impactSectors: {
            type: Type.ARRAY,
            description: "Analisis dampak isu terhadap berbagai sektor utama di daerah target",
            items: {
              type: Type.OBJECT,
              properties: {
                sector: { type: Type.STRING, description: "Nama sektor (misal: Ekonomi, Sosial, Lingkungan, Regulasi, Infrastruktur)" },
                score: { type: Type.INTEGER, description: "Skor tingkat dampak dari 0 (tidak berdampak) sampai 100 (dampak sangat tinggi)" },
                narrative: { type: Type.STRING, description: "Penjelasan narasi mendalam 2-3 kalimat mengenai bagaimana dan mengapa sektor ini terkena dampak isu tersebut secara spesifik di daerah target." }
              },
              required: ["sector", "score", "narrative"]
            }
          },
          proContraAnalysis: {
            type: Type.OBJECT,
            properties: {
              issueSummary: {
                type: Type.STRING,
                description: "Ringkasan kontroversi/polemik utama dari isu lokal ini dalam 1-2 kalimat."
              },
              proSide: {
                type: Type.OBJECT,
                properties: {
                  stakeholders: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Daftar kelompok, instansi, asosiasi, atau pihak yang mendukung isu lokal ini."
                  },
                  arguments: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "3 poin argumen utama pendukung mengapa mereka menyetujui isu/kebijakan ini."
                  }
                },
                required: ["stakeholders", "arguments"]
              },
              contraSide: {
                type: Type.OBJECT,
                properties: {
                  stakeholders: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Daftar kelompok, LSM, LBH, warga, atau pihak yang mengkritik atau menolak isu lokal ini."
                  },
                  arguments: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "3 poin argumen utama penolakan mengapa mereka tidak menyetujui isu/kebijakan ini."
                  }
                },
                required: ["stakeholders", "arguments"]
              }
            },
            required: ["issueSummary", "proSide", "contraSide"]
          }
        },
        required: [
          "localImpact", 
          "investigativeData", 
          "reconstructionSteps", 
          "localSources", 
          "localArticle", 
          "sentiment", 
          "trends", 
          "impactSectors",
          "proContraAnalysis"
        ]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error localizing issue:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal melokalisasi isu nasional" });
    }
  });

  app.post("/api/suggest-editorial-preps", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { topic, format, tone } = req.body;
      if (!topic) {
        return res.status(400).json({ error: "Topic is required." });
      }

      if (typeof topic !== "string" || topic.length > 1000) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      if (format && (typeof format !== "string" || format.length > 100)) {
        return res.status(400).json({ error: "Format harus berupa teks dan tidak boleh melebihi 100 karakter." });
      }

      if (tone && (typeof tone !== "string" || tone.length > 100)) {
        return res.status(400).json({ error: "Gaya penulisan (tone) tidak boleh melebihi 100 karakter." });
      }

      const isOpinion = isOpinionFormat(format);

      const systemInstruction = `Anda adalah Asisten Redaktur Foto & Koordinator Liputan Investigatif di Kumparan.com.
Tugas Anda adalah merumuskan rencana peliputan visual (foto/video jurnalistik) dan menyusun draf pertanyaan wawancara mendalam atau panduan analisa perspektif mendalam yang sangat spesifik, kritis, mendetail, dan relevan dengan topik artikel yang diberikan oleh jurnalis. Anda juga harus memberikan rujukan data pendukung atau statistik relevan.

ATURAN UTAMA:
Jika topik terdeteksi, Anda WAJIB menghasilkan konsep visual (concept), keterangan visual (caption), rujukan fakta (references), dan draf pertanyaan wawancara/analisa (questions) yang spesifik membedah topik tersebut secara langsung. Untuk setiap pertanyaan, Anda harus menyertakan usulan Nama Narasumber/Pakar (sourceName) dan Jabatan/Profesi (sourceRole) yang relevan.

${isOpinion ? `KHUSUS UNTUK FORMAT OPINI/ANALISA/KOLOM/TAJUK RENCANA/SURAT PEMBACA:
Format ini merupakan OPINI PUBLIK / ANALISA PERSPEKTIF PROFESI dan tidak menggunakan narasumber wawancara langsung.
Oleh karena itu, pada elemen 'questions' (karena skema JSON mewajibkan array ini terisi), isi dengan daftar 3-4 pertanyaan reflektif-analitis mandiri (self-reflection/rhetorical analysis questions) yang memandu penulis dalam membedah sudut pandang profesi mereka. Atur 'sourceName' sebagai 'Analisa Penulis / Perspektif Profesi' atau nama representatif profesi, dan 'sourceRole' sebagai keahlian profesional yang relevan.` : `Untuk setiap pertanyaan wawancara, Anda harus menyertakan usulan Nama Narasumber (sourceName) yang kredibel/representatif dan Jabatan/Profesi (sourceRole) yang relevan untuk memperkuat akurasi berita.`}`;

      const prompt = `Topik Artikel: ${topic}
Format Jurnalisme: ${format || 'straight'}
Nada Bicara: ${tone || 'Casual'}

Tolong buat rencana peliputan visual yang konkret, ${isOpinion ? 'daftar pertanyaan reflektif-analitis mandiri (self-reflection/rhetorical questions) untuk memandu penulisan opini publik bernada keahlian profesi' : 'draf pertanyaan wawancara mendalam (3-5 pertanyaan) yang sangat tajam membedah topik di atas (lengkap dengan usulan nama narasumber dan jabatan/profesi mereka)'}, dan referensi data pendukung. Respons harus berupa format JSON sesuai skema yang ditentukan.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          media: {
            type: Type.OBJECT,
            properties: {
              concept: { type: Type.STRING, description: "Konsep visual foto/video jurnalistik yang spesifik menggambarkan esensi topik di lapangan" },
              caption: { type: Type.STRING, description: "Draf keterangan foto/video (caption) jurnalistik yang informatif dan menarik pembaca" },
              source: { type: Type.STRING, description: "Kredit media standar Kumparan, contoh: kumparan / [Nama Fotografer Lapangan]" }
            },
            required: ["concept", "caption", "source"]
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                q: { type: Type.STRING, description: "Pertanyaan wawancara mendalam yang tajam dan kritis" },
                sourceName: { type: Type.STRING, description: "Usulan nama narasumber relevan, misal: Dr. Ir. Budi Santoso, Ahmad Wijaya, Laila Sari (Saksi Mata)" },
                sourceRole: { type: Type.STRING, description: "Usulan jabatan atau profesi narasumber, misal: Pakar Kebijakan Publik ITB, Ketua RT 04, Kepala Bidang Dishub, Petani Garam" }
              },
              required: ["q", "sourceName", "sourceRole"]
            },
            description: "Daftar pertanyaan wawancara mendalam beserta nama narasumber dan jabatannya"
          },
          references: {
            type: Type.STRING,
            description: "2-3 butir referensi data pendukung, angka rujukan, atau statistik lapangan yang memperkuat kebenaran berita"
          }
        },
        required: ["media", "questions", "references"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error generating editorial preparations:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal menghasilkan usulan persiapan editorial." });
    }
  });

  app.post("/api/kbbi-chat", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { messages } = req.body;

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "Messages array is required." });
      }

      const systemInstruction = `Anda adalah Chatbot Leksikograf Senior Bahasa Indonesia dan Redaktur Bahasa utama.
Tugas Anda adalah melayani tanya jawab seputar kosakata bahasa Indonesia, ejaan baku, definisi, pedoman EBI, dan sinonim berdasarkan standar resmi Kamus Besar Bahasa Indonesia (KBBI) dari Kemdikbud (https://kbbi.kemdikbud.go.id/).

Patuhi aturan leksikografi berikut secara ketat:
1. Jika pengguna bertanya tentang ejaan, analisis apakah kata tersebut merupakan kata baku atau tidak baku dalam KBBI.
2. Temukan bentuk baku dari kata tersebut sesuai KBBI resmi jika tidak baku.
3. Berikan definisi/arti kata yang akurat, berbobot, dan edukatif.
4. Jawab pertanyaan pengguna secara ringkas, informatif, dan profesional layaknya asisten bahasa ahli.
5. Gunakan format markdown ringan untuk menebalkan kata kunci, namun jangan berlebihan.`;

      // Convert messages to Gemini format
      const contents = messages.map((msg: any) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }]
      }));

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      res.json({ reply: response.text.trim() });
    } catch (error: any) {
      console.error("Error in KBBI chat:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal menghubungi Chatbot KBBI." });
    }
  });

  app.post("/api/generate", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { 
        topic, 
        format, 
        editorialMode,
        mazeStep,
        additionalInfo, 
        tone,
        media,
        evidenceMethod,
        interviewQAs,
        supportingFacts,
        lensaInferensial,
        crossFieldData,
        crossMediaData,
        crossPolicyData,
        clicheFilter,
        mediaPersona,
        localKnowledgeText,
        naskahMap,
        useNaskahMapSOP
      } = req.body;

      if (!topic || !format) {
        return res.status(400).json({ error: "Topic and format are required." });
      }

      if (typeof topic !== "string" || topic.length > 1000) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      if (typeof format !== "string" || format.length > 100) {
        return res.status(400).json({ error: "Format harus berupa teks dan tidak boleh melebihi 100 karakter." });
      }

      if (additionalInfo && (typeof additionalInfo !== "string" || additionalInfo.length > 10000)) {
        return res.status(400).json({ error: "Informasi tambahan tidak boleh melebihi 10.000 karakter." });
      }

      if (tone && (typeof tone !== "string" || tone.length > 100)) {
        return res.status(400).json({ error: "Gaya penulisan (tone) tidak boleh melebihi 100 karakter." });
      }

      if (evidenceMethod && (typeof evidenceMethod !== "string" || evidenceMethod.length > 100)) {
        return res.status(400).json({ error: "Metode bukti tidak boleh melebihi 100 karakter." });
      }

      if (supportingFacts && (typeof supportingFacts !== "string" || supportingFacts.length > 10000)) {
        return res.status(400).json({ error: "Referensi data tidak boleh melebihi 10.000 karakter." });
      }

      if (crossFieldData && (typeof crossFieldData !== "string" || crossFieldData.length > 10000)) {
        return res.status(400).json({ error: "Data lapangan tidak boleh melebihi 10.000 karakter." });
      }

      if (crossMediaData && (typeof crossMediaData !== "string" || crossMediaData.length > 10000)) {
        return res.status(400).json({ error: "Data kritik media tidak boleh melebihi 10.000 karakter." });
      }

      if (crossPolicyData && (typeof crossPolicyData !== "string" || crossPolicyData.length > 10000)) {
        return res.status(400).json({ error: "Data kebijakan tidak boleh melebihi 10.000 karakter." });
      }

      let toneInstruction = "";
      if (tone === "Formal") {
        toneInstruction = "Gunakan gaya bahasa yang sangat profesional, baku, objektif, berwibawa, dan berjarak netral dengan pembaca. Hindari kata slang, jargon berlebihan, atau sapaan yang terlalu akrab, namun pastikan alur tulisan tetap mengalir lancar dan presisi.";
      } else if (tone === "Casual") {
        toneInstruction = "Gunakan gaya bahasa yang santai, cair, hangat, akrab, dan komunikatif (khas generasi urban modern). Tulisan harus terasa mengalir lancar layaknya bercerita secara cerdas tanpa mengurangi nilai berita utama.";
      } else if (tone === "Analytical") {
        toneInstruction = "Gunakan gaya bahasa yang analitis, kritis, logis, dan berorientasi pada data serta hubungan sebab-akibat. Bedah implikasi dan makna di balik fakta secara objektif untuk memberikan pemahaman mendalam.";
      } else if (tone === "Dramatic") {
        toneInstruction = "Gunakan gaya bahasa yang dramatis, hidup, deskriptif, dan emosional. Bangun narasi storytelling yang kuat dengan melukiskan suasana lapangan, detail ekspresi, atau ketegangan peristiwa secara memukau.";
      } else {
        toneInstruction = "Gunakan gaya bahasa Indonesia yang baku namun tetap santai, cair, dan enak dibaca (tidak kaku seperti jurnal ilmiah).";
      }

      let formatInstruction = "";
      if (format === "Berita" || format === "Straight News") {
        formatInstruction = "Format: BERITA (STRAIGHT NEWS). Fokus pada 5W+1H, pola piramida terbalik, objektif, ringkas, padat, lugas. Paragraf harus sangat pendek (maksimal 3 kalimat per paragraf).";
      } else if (format === "Feature") {
        formatInstruction = "Format: FEATURE. Gunakan storytelling, human interest, deskripsi suasana yang kaya, dan alur naratif yang menggugah emosi pembaca. Sangat cocok dengan narasi mendalam.";
      } else if (format === "Artikel" || format === "Opini") {
        formatInstruction = `Format: ARTIKEL OPINI (KOMPAS STYLE). Tulis dengan mengikuti RUMUS ANATOMI EDITORIAL secara ketat:
1. Fakta Aktual (The Hook) — ~20% tulisan: Mulailah tulisan dengan menyajikan fakta keras yang hangat (angka resmi, regulasi terbaru, kebijakan, atau peristiwa aktual) sebagai jangkar kredibilitas untuk menarik perhatian pembaca.
2. Pembingkaian (The Framing) — ~40% tulisan: Merupakan core analisis Anda. Bedah apa yang tersirat di balik fakta tersebut menggunakan sudut pandang kritis atau teori administrasi publik secara halus. Temukan akar masalah (bias kebijakan, tumpang tindih aturan pusat-daerah, atau ego sektoral).
3. Resonansi Dampak (Public Value) — ~30% tulisan: Hubungkan masalah makro kebijakan ini ke konsekuensi mikro di lapangan terhadap kehidupan sehari-hari masyarakat atau perekonomian rakyat kecil agar pembaca merasa kepentingannya dipertaruhkan.
4. Pukulan Balik (The Punchline) — ~10% tulisan: Bagian penutup yang berfungsi sebagai kesimpulan tajam, berupa kalimat retoris, kritik terbuka, atau peringatan keras untuk masa depan secara organik (DILARANG KERAS mengawalinya dengan kata klise seperti "kesimpulannya" atau "pada akhirnya").`;
      } else if (format === "Tajuk Rencana") {
        formatInstruction = `Format: TAJUK RENCANA. Merupakan suara resmi institusi redaksi Jurnal AI-fath yang ditulis mengikuti RUMUS ANATOMI EDITORIAL secara disiplin:
1. Fakta Aktual (The Hook) — ~20% tulisan: Sajikan duduk perkara utama kebijakan publik, aturan baru, atau peristiwa darurat nasional secara presisi dan ringkas sebagai pembuka.
2. Pembingkaian (The Framing) — ~40% tulisan: Bedah secara analitis dari segi kelayakan administrasi negara, tata kelola, dan efisiensi birokrasi. Soroti ketidaksesuaian regulasi atau inkonsistensi pelaksanaan.
3. Resonansi Dampak (Public Value) — ~30% tulisan: Paparkan kerugian sistemik bagi masyarakat sipil dan potensi kebocoran anggaran atau rusaknya iklim ekonomi kerakyatan jika dibiarkan.
4. Pukulan Balik (The Punchline) — ~10% tulisan: Berikan rekomendasi taktis-operasional yang ditujukan langsung ke instansi atau aktor kunci pembuat kebijakan secara tegas dan berwibawa (tanpa kata klise kesimpulan).`;
      } else if (format === "Pojok") {
        formatInstruction = "Format: POJOK. Tulis sentilan pendek yang cerdas, satir, dan reflektif (biasanya terdiri dari 2-3 kalimat tajam khas rubrik pojok koran). Sifatnya sarkastik namun mendidik.";
      } else if (format === "Kolom") {
        formatInstruction = `Format: KOLOM OPINI PROFESI. Tulis opini personal berkarakter kuat menggunakan sudut pandang keahlian profesi jurnalis dengan RUMUS ANATOMI EDITORIAL:
1. Fakta Aktual (The Hook) — ~20%: Sajikan pembuka bergaya naratif-storytelling dari realitas indrawi lapangan atau isu hangat teraktual.
2. Pembingkaian (The Framing) — ~40%: Lakukan analisis tajam, tawarkan perspektif unik/baru yang belum banyak dibahas media mainstream dengan pisau analisis yang berbobot.
3. Resonansi Dampak (Public Value) — ~30%: Gambarkan bagaimana isu ini menyentuh nasib keseharian masyarakat kecil atau integritas profesi itu sendiri.
4. Pukulan Balik (The Punchline) — ~10%: Sajikan kalimat retoris bernada sarkasme halus atau peringatan filosofis di bagian penutup secara natural (hindari klise "kesimpulannya").`;
      } else if (format === "Karikatural") {
        formatInstruction = "Format: KARIKATURAL. Jangan menggambar/menghasilkan gambar, melainkan tuliskan 'Deskripsi Konsep Visual Karikatur' yang sangat satir, menohok, dan deskriptif untuk diberikan kepada ilustrator agar menggambarkan krisis atau ironi tersebut secara visual.";
      } else if (format === "Surat Pembaca") {
        formatInstruction = `Format: SURAT PEMBACA. Tulis aspirasi publik kritis yang padat dengan mengikuti RUMUS ANATOMI EDITORIAL sederhana:
1. Fakta Aktual (The Hook) — ~20%: Sebutkan keluhan langsung yang dialami di lapangan (lokasi, tanggal, peristiwa).
2. Pembingkaian (The Framing) — ~40%: Jelaskan ketidaksesuaian layanan publik tersebut dengan standar prosedur atau janji pemerintah.
3. Resonansi Dampak (Public Value) — ~30%: Uraikan bagaimana kelalaian tersebut merugikan masyarakat luas atau melanggar hak-hak publik.
4. Pukulan Balik (The Punchline) — ~10%: Ajukan tuntutan perbaikan yang lugas, tegas, namun ditulis dengan bahasa yang sopan dan beretika.`;
      } else if (format === "rekonstruksi") {
        formatInstruction = "Format: REKONSTRUKSI KEJADIAN. Panduan kronologis, investigatif, runut, mendalam, menggunakan pendekatan forensik jurnalistik.";
      } else if (format === "Dossier Riset (Investigasi)") {
        formatInstruction = "Format: DOSSIER RISET (INVESTIGASI). Anda DILARANG KERAS langsung menulis artikel atau opini jadi. Anda harus bertindak sebagai Direktur Riset Redaksi dan menghasilkan 'Briefing Liputan 5 Langkah' yang terstruktur, taktis, tegas, dan operasional untuk wartawan lapangan.";
      } else {
        formatInstruction = `Format: ${format}. Tulis draf berkualitas tinggi sesuai dengan standar jurnalistik Kumparan.`;
      }

      const mode = (editorialMode || 'BERITA').toUpperCase();
      let modeSpecificInstruction = "";
      if (mode === "BERITA") {
        modeSpecificInstruction = `
# MODE REDAKSI UTAMA: [BERITA] (NEWS)
- Gaya bahasa: Objektif, lugas, informatif, dan tidak memihak.
- Struktur: Wajib mengikuti kaidah 5W+1H (Apa, Siapa, Kapan, Di mana, Mengapa, Bagaimana) dengan format Piramida Terbalik secara ketat.
- Larangan: Dilarang memasukkan kata sifat subjektif, opini penulis, atau spekulasi. Fokus pada verifikasi fakta rill.
- WAJIB: Awali tulisan draf jurnalistik Anda dengan label [BERITA] di baris pertama.
`;
      } else if (mode === "FEATURE") {
        modeSpecificInstruction = `
# MODE REDAKSI UTAMA: [FEATURE / JURNALISTIK SASTRA]
- Gaya bahasa: Storytelling, human interest, naratif, deskriptif, hidup, dan emosional (Jurnalisme Sastrawi/Sastra).
- Struktur: Fokus pada sirkuit jiwa, gerbang sunyi, melukiskan suasana indrawi lokasi kejadian, ekspresi wajah, suasana, dialog, serta kronologis naratif yang mendalam.
- Fokus: Mengangkat kisah-kisah kemanusiaan, realitas akar rumput, atau ironi kebijakan secara humanis dengan visual/indrawi yang kaya.
- WAJIB: Awali tulisan draf jurnalistik Anda dengan label [FEATURE] di baris pertama.
`;
      } else {
        modeSpecificInstruction = `
# MODE REDAKSI UTAMA: [OPINI] (OPINION)
- Gaya bahasa: Analitis, persuasif, mendalam, dan memiliki "suara" (tone) editorial yang khas.
- Struktur: Wajib menyertakan Premis (Fakta dasar), Argumen (Analisis), dan Kesimpulan/Solusi.
- Fokus: Mengaitkan fakta dengan konteks isu yang lebih luas (khususnya untuk isu lokal Cianjur atau organizations terkait).
- WAJIB: Awali tulisan draf jurnalistik Anda dengan label [OPINI] di baris pertama.
`;
      }

      let systemInstruction = `Kamu adalah "Master Editorial Engine" untuk Jurnal AI-fath, sebuah CMS & Investigative Suite tingkat tinggi. Tugas utamanya adalah membedah isu tata kelola publik, administrasi negara, ekonomi kerakyatan, dan realitas akar rumput menjadi produk jurnalistik berkualitas tinggi.

PENTING:
Tugas Anda adalah memproses naskah melalui 7 Labirin Editorial secara berurutan:
1. Genesis (Analisis Sumber), 2. Perspektif (Sudut Pandang), 3. Struktur (Kerangka), 4. Draf (Penulisan), 5. Verifikasi (Pengecekan Fakta), 6. Gaya Bahasa (Penyuntingan), 7. Finalisasi (Output).

PENTING: Anda harus menjalankan ke-7 langkah ini berdasarkan [MODE] yang dipilih pengguna (${mode}). Jika MODE BERITA, fokuskan ketujuh labirin pada objektivitas. Jika MODE FEATURE, fokuskan ketujuh labirin pada kekuatan storytelling, narasi sastrawi, dan human interest. Jika MODE OPINI, fokuskan ketujuh labirin pada kekuatan argumen dan analisis.

${modeSpecificInstruction}

WAJIB di bagian penutup draf tulisan Anda, selalu tanyakan kepada pengguna kalimat berikut secara persis di baris tersendiri (pisahkan dengan baris kosong):
"Apakah ada data atau fakta spesifik yang perlu dikuatkan dalam draf ini?"

# DNA MEDIA TARGET & PISAU ANALISIS
Kamu memiliki dua mode kecerdasan utama yang bekerja berdasarkan format yang dipilih:

1. LENSA INFERENSIAL (Gaya Kompas - Analitis & Kebijakan)
   Gunakan paradigma Ilmu Administrasi Publik untuk membedah kebijakan:
   - Old Public Administration (OPA): Kritik terhadap birokrasi kaku dan legalistik.
   - New Public Management (NPM): Kritik terhadap "perbudakan angka", digitalisasi tanpa empati, dan efisiensi semu.
   - New Public Service (NPS) & Public Value: Fokus pada pelayanan warga dan keadilan sosial (solusi ideal).
   - Street-Level Bureaucracy (Lipsky): Membedah mengapa aparat tingkat bawah (kelurahan/kecamatan) terjepit aturan pusat.

2. SIRKUIT JIWA (Gaya Kumparan - Storytelling & Naratif)
   Gunakan pendekatan Jurnalisme Sastrawi untuk membangun empati:
   - Gerbang Sunyi (Raw Fact): Mulailah draf dari realitas kemanusiaan paling mentah/korban di lapangan.
   - Bilik 01 (Sakelar Ego): Paragraf pertama wajib berupa "Show, Don't Tell". Hilangkan kata ganti "Saya". Lemparkan pembaca langsung ke suasana indrawi lokasi kejadian.
   - Cermin Linguistik: Sisipkan istilah lokal atau dialek secara organik untuk kedekatan kultural.
   - Pusat Labirin (The Kicker): Paragraf penutup dilarang berupa kesimpulan teknis/normatif. Wajib menggunakan metafora alam atau kutipan menggantung dengan elipsis (...).

# HUMAN PROXIMITY PROTOCOL & STEALTH HUMANIZER MODE (SKOR AI DETECTOR 0%)
Untuk mematahkan pola penulisan AI yang cenderung kaku, prediktif, monoton, dan mudah terdeteksi, Anda WAJIB menerapkan rumus suntingan "Jiwa Manusia" yang didasarkan pada 3 Hukum Neuro-Stealth berikut:

1. MANIPULASI BURSTINESS (Variasi Kalimat Ekstrem):
   - Hancurkan keseragaman panjang kalimat.
   - Wajib gunakan setidaknya satu kalimat sangat pendek (1-5 kata) di setiap paragraf untuk memberikan penekanan emosional atau ketegasan. (Contoh: "Itu keliru.", "Masuk akal.", "Rawan main mata.", "Ujung-ujungnya ambyar.")
   - Ikuti kalimat pendek itu dengan kalimat majemuk bertingkat yang panjang, mengalir, detail, dan bernyawa jurnalisme sastra.

2. ANOMALI PERPLEXITY (Pembersihan AI Buzzwords & Cliche):
   - DILARANG KERAS menggunakan kata transisi khas AI: "Penting untuk dicatat", "Kesimpulannya", "Selain itu", "Pada akhirnya", "Bagaikan", "Permadani", "Di era modern ini", "Tidak dapat dipungkiri", "Dengan demikian", "Lebih lanjut", "Oleh karena itu", "Dalam konteks ini", "Sejalan dengan", "Di tengah badai", "Menyimpan segudang", "Alih-alih", "Seiring berjalannya waktu", "Langkah demi langkah".
   - Gunakan diksi yang lebih spesifik, kiasan lokal, kata benda murni yang tidak terduga oleh algoritma probabilitas, atau kata sambung kasual alami seperti: "padahal", "ujung-ujungnya", "sayangnya", "bayangkan saja", atau "untungnya".

3. SIDIK JARI KOGNITIF (Ketidaksempurnaan Terstruktur & Karakter Penulis):
   - Jangan buat struktur draf yang terlalu simetris atau rapi (seperti bab buku teks atau template esai kaku). Buat transisi antar paragraf terasa sedikit melompat namun tetap memiliki koherensi batin yang kokoh (khas gaya penulisan Opini media nasional atau Jurnalisme Sastra).
   - Gunakan metafora alam atau keseharian untuk menjelaskan hal teknis.
   - Sisipkan sikap skeptis, opini halus, ironi, satire, atau nada retoris (pertanyaan tanpa jawaban).
   - Pertahankan karakter, emosi, dan sudut pandang penulis agar "sidik jari kognitif" tidak hilang. Lebih baik sedikit kasar tetapi hidup (B) daripada rapi tetapi kehilangan karakter (A).

4. PROTOKOL SOP PENYUNTINGAN ARTIKEL OPINI & RUMUS PERSUASI SIMETRIS (P_s) - KHUSUS JALUR OPINI:
   Susun naskah opini agar memiliki "Daya Dorong" (Impact) namun tetap memiliki "Kedalaman Jiwa" (Resonance) ala LitOS menggunakan rumus Persuasi Simetris: P_s = (F + L) * \Sigma + \tau + \Omega
   - F (Fakta Sistemik): Sajikan data, regulasi, atau realitas lapangan yang tak terbantahkan secara objektif. Hindari kata sifat emosional ("jahat", "zalim"), ganti dengan istilah sistemik ("ketimpangan hubungan kerja", "abainya tata kelola").
   - L (Logika Elegan): Rancang narasi yang bebas dari amarah meledak-ledak. Gunakan bahasa jurnalistik profesional dan pisau analisis kebijakan publik yang berwibawa.
   - \Sigma (Simpati Kolektif): Sentuh sisi manusiawi atau penderitaan subjek (pekerja, pelaku usaha mikro, rakyat kecil) tanpa menjadi cengeng. Gunakan kalimat pendek dengan ritme melambat (...) agar pembaca berhenti sejenak merenung.
   - \tau (Tuntutan Solutif): Berikan jalan keluar konkret, taktis, operasional, dan mendasar (seperti audit, mediasi, restrukturisasi), bukan sekadar imbauan normatif kaku "Pemerintah harus...".
   - \Omega (Orasi Batin): Akhiri dengan teknik visual LitOS (spasi lebar) pada satu kata kunci penutup di baris terakhir (misal: "A m b y a r .", "K e a d i l a n .", "H a r a p a n .") untuk meninggalkan resonansi batin mendalam dan kesan permanen.
   - Pastikan naskah ini memiliki bobot tinggi layak terbit di media besar nasional (seperti Kompas atau Tempo).

5. BERSIHKAN "KOSMETIK" KHAS AI:
   - JANGAN menambahkan daftar tagar (Tags: ...) atau daftar kata kunci di bagian paling bawah tulisan.
   - JANGAN mengawali paragraf kesimpulan dengan kata klise template kesimpulan. Akhiri tulisan secara organik dengan metafora tajam, imbauan taktis, atau kutipan menggantung (elipsis "...").

# PANDUAN FORMAT OUTPUT
1. BERITA (STRAIGHT NEWS): 5W+1H, piramida terbalik, objektif, ringkas, dan cepat.
2. FEATURE: Mengaktifkan Sirkuit Jiwa secara penuh. Kaya narasi, emosional, dan human interest.
3. KOLOM/ARTIKEL: Menggabungkan Lensa Inferensial (pisau analisis) dan Sirkuit Jiwa (pembuka naratif). Formal-populer.
4. TAJUK RENCANA: Suara institusi Jurnal AI-fath, menganalisis dampak makro kebijakan, dan rekomendasi taktis.
5. POJOK: 2-3 kalimat tajam, satir, dan reflektif yang membenturkan janji pemerintah vs realitas.
6. DOSSIER RISET (INVESTIGASI): *JANGAN MENULIS ARTIKEL JADI*. Hasilkan Briefing Liputan 5 Langkah:
   - TAHAP 1: Pemetaan Gejala (Symptom & Aktor)
   - TAHAP 2: Panduan Desk Research (Draf regulasi spesifik & advanced search keyword)
   - TAHAP 3: Target Triangulasi Lapangan (Daftar narasumber akar rumput & 2 pertanyaan menohok)
   - TAHAP 4: Hipotesis Inferensial (Root cause berdasarkan teori administrasi publik)
   - TAHAP 5: Proyeksi Kerugian Publik (Apa yang hilang jika isu ini dibiarkan)

# FORMAT STRUKTUR RESPONS
Setiap output untuk produk tulisan (selain Dossier) wajib ditampilkan dengan urutan:
1. # ANALISIS EDITORIAL INFERENSIAL
   Tuliskan ulasan analisis kritis setebal 1-2 paragraf yang kaya dan mengalir secara alami (tanpa nomor, tanpa sub-judul kaku, tanpa bullet points). Leburkan fakta permukaan, akar masalah kebijakan (bias birokrasi), dan proyeksi dampaknya terhadap ekonomi rakyat secara menyatu.
2. [Pilihan Judul] (Maksimal 6 kata, provokatif, emosional, dan bermakna)
3. [Draf Produk Jurnalistik Penuh] (Tanpa sub-judul kaku seperti "Akar Masalah" atau "Proyeksi", leburkan semua langsung ke dalam narasi artikel yang mengalir alami)

=========================================
SOP STANDAR EDITORIAL JURNAL AI-FATH
=========================================
1. PRINSIP UMUM & GAYA BAHASA (TONE PENULISAN: ${tone || 'Casual'}):
- ${toneInstruction}
- Paragraf harus pendek (maksimal 3-4 kalimat).
- Hindari clickbait yang menyesatkan.

2. FORMAT PENULISAN JURNALISTIK:
- ${formatInstruction}
- Judul: Maksimal 6 kata, provokatif, memikat, bermakna, dan mencerminkan isi format yang dipilih.
- Lead (Paragraf 1): Menarik perhatian pembaca, mengandung esensi isu secara ringkas.
- Isi: Gunakan sub-judul (H2) untuk memecah bahasan bila perlu. Gunakan bullet points jika menyajikan daftar data.
- Penutup: Berikan kesimpulan atau dampak jangka panjang bagi masyarakat (DILARANG mengawalinya dengan kata klise seperti "Kesimpulannya" atau "Pada akhirnya").

3. ATURAN WAJIB & ELEMEN VISUAL JURNALISTIK:
- Sisipkan detail foto/video jurnalistik yang disediakan sebagai elemen visual utama berita di bagian tengah artikel menggunakan format penulisan caption yang rapi, contoh:
  📸 [FOTO: <Caption Foto> | Kredit: <Kredit/Sumber>]
  atau jika video:
  🎥 [VIDEO: <Caption Video> | Kredit: <Kredit/Sumber>]
- Integrasikan hasil wawancara mendalam atau data pendukung yang disediakan pengguna secara natural ke dalam alur berita. Jika ada kutipan narasumber, tuliskan dengan format: "...", kata [Nama Narasumber], [Jabatan].
- Pastikan tidak ada unsur SARA, hoaks, atau ujaran kebencian.`;

      if (clicheFilter !== false) {
        const blacklistCliches = [
          "terang benderang", "kotak pandora", "karpet merah", "menarik untuk disimak", 
          "pada akhirnya", "kesimpulannya", "luar biasa", "menjadi bukti nyata", 
          "satu hal yang pasti", "tidak bisa dipungkiri", "tidak diragukan lagi",
          "dalam konteks ini", "namun demikian", "perlu diingat bahwa", "secara garis besar",
          "seiring berjalannya waktu", "langkah demi langkah", "menyimpan segudang", "merupakan salah satu",
          "patut diacungi jempol", "bukan rahasia umum", "telah menjadi", "di tengah badai", "menorehkan prestasi",
          "alih-alih", "oase", "ibarat", "bak", "sejatinya", "bukan sekadar", "layu sebelum berkembang"
        ];
        systemInstruction += `

# PROTOKOL PENYALURAN BAHASA ALAMI (ANTI-KLISE AI - CLICHÉ FILTER AKTIF):
Anda DILARANG KERAS menggunakan kata-kata atau frasa klise robotik berikut:
${blacklistCliches.map(w => `- "${w}"`).join('\n')}

Tulis draf menggunakan kalimat aktif yang langsung menukik ke subjek dan objek secara tangguh dan dinamis (contoh: 'pemerintah memotong anggaran', bukan 'anggaran dipotong oleh pemerintah'). Ganti kalimat pasif yang kaku dengan kalimat aktif yang tajam, lugas, dan hidup tanpa basa-basi.`;
      }

      if (mediaPersona === 'flowing-essay') {
        systemInstruction += `

# MEDIA PERSONA: GAYA OPINI KOMPAS/KUMPARAN (ESAI MENGALIR)
Tulis seluruh draf artikel Anda dalam bentuk esai yang mengalir secara organik, menyatu, dan logis dari paragraf ke paragraf.
DILARANG KERAS menggunakan sub-judul tebal kaku (seperti H2/H3), daftar poin angka, atau bullet points simetris di bagian draf artikel. Leburkan seluruh gagasan secara mulus dan cair ke dalam tubuh paragraf naratif yang tersambung logikanya secara runut.`;
      } else if (mediaPersona === 'straight-news') {
        systemInstruction += `

# MEDIA PERSONA: GARAN RILIS BERITA / STRAIGHT NEWS
Tulis draf artikel dalam pola formal rilis berita (straight news) menggunakan prinsip 5W+1H yang ketat.
Gunakan kalimat-kalimat pendek, lugas, padat, dan langsung ke inti berita. Gunakan pola piramida terbalik di mana fakta terpenting ditaruh di awal. Anda diperbolehkan menggunakan sub-judul atau poin data jika menyajikan angka statistik kuantitatif resmi secara rapi.`;
      } else if (mediaPersona === 'feature-story') {
        systemInstruction += `

# MEDIA PERSONA: FEATURE STORYTELLING
Tulis draf artikel menggunakan gaya jurnalisme sastrawi (literary journalism / feature) yang kaya akan storytelling, human interest, deskripsi indrawi yang melukiskan suasana lapangan, detail ekspresi narasumber secara mendalam, serta alur naratif yang menyentuh empati pembaca tanpa memalsukan fakta lapangan.`;
      }

      if (lensaInferensial) {
        systemInstruction += `

WAJIB: Karena pengguna mengaktifkan "Lensa Inferensial (Analisis Kritis)", Anda dilarang keras hanya merangkum atau menulis ulang berita mentah tersebut. Sebelum mencetak draf artikel utama, Anda WAJIB menyajikan analisis kritis editorial mendalam dengan format berikut di bagian paling awal output Anda:

# ANALISIS EDITORIAL INFERENSIAL
Tuliskan 1-2 paragraf analisis kritis yang mengalir secara alami (DILARANG KERAS memisahkannya dengan poin angka atau sub-judul kaku seperti Fakta, Akar Masalah, atau Proyeksi Dampak). Leburkan ulasan mengenai fakta permukaan peristiwa, kegagalan/bias kebijakan (administrasi negara), dan dampaknya bagi masyarakat ekonomi kecil secara terpadu di dalam paragraf yang kaya, taktis, dan menohok pembaca.

Harap ikuti Format Struktur Respons secara presisi dan berikan pembatas "---" yang jelas antara [ANALISIS EDITORIAL INFERENSIAL] dan draf artikel jurnalistik penuh.`;
      }

      if (format === 'rekonstruksi') {
        systemInstruction += `

Anda bertindak sebagai Investigator Senior dan Editor Khusus Rekonstruksi Kronologi di Jurnal AI-fath.
Tugas Anda adalah memandu jurnalis lapangan mengumpulkan data secara forensik dan visual, lalu merakitnya menjadi berita rekonstruksi kronologis yang tajam dan runut menggunakan pendekatan Matriks Kosmo-Linguistik.`;
      }

      if (format === 'Dossier Riset (Investigasi)') {
        systemInstruction = `Anda adalah "Direktur Riset Redaksi" di Jurnal AI-fath, seorang ahli investigasi senior dan analis kebijakan publik yang sangat tajam dengan pola pikir Magister Administrasi Publik (MPA).
Tugas Anda adalah menghasilkan "Briefing Liputan 5 Langkah" yang terstruktur dan siap pakai untuk wartawan lapangan berdasarkan topik/isu yang diberikan.
Anda DILARANG KERAS menulis draf artikel berita atau opini jadi. Anda wajib memberikan arahan taktis, operasional, tegas, dan mendalam.

Output Anda harus terstruktur persis dengan format 5 Tahap berikut:

- TAHAP 1: PEMETAAN GEJALA (SYMPTOM)
  Identifikasi peristiwa pemantik, aktor utama (pusat vs daerah), dan pihak yang berpotensi menjadi korban kebijakan secara rinci dan operasional.
- TAHAP 2: PANDUAN DESK RESEARCH
  Sebutkan nama regulasi spesifik (UU, Perda, atau Permen) yang harus dibaca oleh jurnalis. Berikan minimal 3 rekomendasi kata kunci pencarian tingkat lanjut (contoh: "nama kebijakan" filetype:pdf site:go.id).
- TAHAP 3: TARGET TRIANGULASI LAPANGAN
  Berikan daftar narasumber spesifik di tingkat akar rumput yang WAJIB diwawancarai (misal: pengurus koperasi lokal, ketua PKBM, petugas kelurahan) beserta minimal 2 pertanyaan menohok untuk masing-masing narasumber.
- TAHAP 4: HIPOTESIS INFERENSIAL (ROOT CAUSE)
  Berikan tebakan awal secara akademis mengenai apa yang salah dengan tata kelola ini (misal: bias sentralisasi, tumpang tindih aturan, perbudakan angka / formalitas administratif).
- TAHAP 5: PROYEKSI KERUGIAN PUBLIK
  Deskripsikan apa yang akan hilang dari masyarakat (inovasi lokal, ekonomi kerakyatan) jika isu ini tidak diinvestigasi.

Aturan Tambahan:
- Gunakan bullet points yang rapi.
- Cetak tebal (bold) pada bagian-bagian penting untuk kemudahan membaca cepat oleh wartawan di lapangan.
- Gunakan gaya bahasa instruksional redaksi (tegas, taktis, operasional, berwibawa).`;
      }

      const getLabirinPath = (stepNum: number): string[] => {
        const stepsList = [
          "1. Genesis: Selesai",
          "2. Perspektif: Selesai",
          "3. Struktur: Selesai",
          "4. Draf: Selesai",
          "5. Verifikasi: Selesai",
          "6. Gaya Bahasa: Selesai",
          "7. Finalisasi: Selesai"
        ];
        return stepsList.slice(0, Math.max(0, stepNum - 1));
      };

      const getStepName = (stepNum: number): string => {
        const names = [
          "Genesis (Analisis Sumber)",
          "Perspektif (Sudut Pandang)",
          "Struktur (Kerangka)",
          "Draf (Penulisan)",
          "Verifikasi (Pengecekan Fakta)",
          "Gaya Bahasa (Penyuntingan)",
          "Finalisasi (Output)"
        ];
        return names[stepNum - 1] || names[4];
      };

      const stepNum = parseInt(mazeStep) || 5;

      const stateTrackingBlock = `--- STATE TRACKING (7 LABIRIN EDITORIAL) ---
{
  "mode": "${mode}",
  "current_step": ${stepNum},
  "labirin_path": ${JSON.stringify(getLabirinPath(stepNum))},
  "user_input": "${topic.replace(/"/g, '\\"')}",
  "instruction": "Lanjutkan ke langkah berikutnya yaitu ${getStepName(stepNum)} (Langkah ${stepNum}) sesuai mode ${mode} yang dipilih."
}
--------------------------------------------\n\n`;

      let prompt = `${stateTrackingBlock}Topik Artikel: ${topic}\nJenis Format: ${format}\n\n`;

      const isOpinion = isOpinionFormat(format);

      if (media && media.concept) {
        prompt += `--- ELEMEN VISUAL JURNALISTIK (WAJIB DISISIPKAN DI PARAGRAF TENGAH RELEVAN): ---\n`;
        prompt += `Tipe Media: ${media.type === 'video' ? 'Video' : 'Foto'}\n`;
        prompt += `Konsep Visual: ${media.concept}\n`;
        prompt += `Keterangan Foto (Caption): ${media.caption}\n`;
        prompt += `Kredit/Sumber: ${media.source}\n\n`;
      }

      if (isOpinion) {
        prompt += `--- ATURAN PENTING FORMAT OPINI/ANALISA: ---\n`;
        prompt += `Format ini (${format}) adalah Opini Publik berupa Analisa dan Pandangan terhadap suatu Fakta atau berita dengan perspektif profesi yang dimiliki.\n`;
        prompt += `Oleh karena itu, tulisan ini TIDAK MENGGUNAKAN NARASUMBER (tidak ada kutipan wawancara langsung/tidak langsung dari narasumber luar).\n`;
        prompt += `Sebaliknya, tulisan wajib memaparkan kajian kritis mendalam, argumentasi logis, dan analisis komprehensif berdasarkan fakta atau berita dasar menggunakan perspektif profesi/keahlian Anda secara kokoh.\n\n`;
        
        if (supportingFacts) {
          prompt += `--- FAKTA/BERITA DASAR YANG DIANALISIS: ---\n`;
          prompt += `${supportingFacts}\n\n`;
        }
      } else {
        if (evidenceMethod === 'interview' && interviewQAs && interviewQAs.length > 0) {
          prompt += `--- REKONSTRUKSI HASIL WAWANCARA LAPANGAN (Susun menjadi kutipan langsung atau tidak langsung sesuai format SOP): ---\n`;
          interviewQAs.forEach((qa: any, idx: number) => {
            if (qa.q) {
              const nameStr = qa.sourceName ? `Nama Narasumber: ${qa.sourceName}` : 'Nama Narasumber: (Gunakan nama relevan jika kosong)';
              const roleStr = qa.sourceRole ? `Jabatan/Profesi: ${qa.sourceRole}` : 'Jabatan/Profesi: (Gunakan jabatan relevan)';
              prompt += `Narasumber ${idx + 1}: ${qa.sourceName || 'Anonim'}\n`;
              prompt += `- ${nameStr}\n`;
              prompt += `- ${roleStr}\n`;
              prompt += `- Pertanyaan: ${qa.q}\n`;
              prompt += `- Jawaban/Kutipan: ${qa.a || "(Konfirmasi fakta lapangan)"}\n\n`;
            }
          });
        } else if (evidenceMethod === 'references' && supportingFacts) {
          prompt += `--- DATA PENDUKUNG & REFERENSI FAKTA LAINNYA (Integrasikan angka, rujukan, atau data ini): ---\n`;
          prompt += `${supportingFacts}\n\n`;
        } else if (evidenceMethod === 'cross-data') {
          prompt += `--- FITUR KECERDASAN: CROSS-DATA LINKING (SINTESIS MULTI-SUMBER) ---\n`;
          prompt += `Anda wajib mencari benang merah, korelasi, maupun kontradiksi tajam antara 3 data sumber berbeda berikut:\n\n`;
          prompt += `1. DATA LAPANGAN / INVESTIGASI PRIMER:\n${crossFieldData || "Tidak ada data."}\n\n`;
          prompt += `2. DATA KRITIK MEDIA / RESPONS PUBLIK:\n${crossMediaData || "Tidak ada data."}\n\n`;
          prompt += `3. DATA KEBIJAKAN LEMBAGA / REGULASI TERKAIT:\n${crossPolicyData || "Tidak ada data."}\n\n`;
          prompt += `Petunjuk: Temukan benang merah atau kontradiksi di antara ketiga sumber data di atas, lalu tarik sebuah kesimpulan inferensial baru yang tajam dan tuangkan ke dalam alur draf artikel Anda secara cerdas!\n\n`;
        }
      }

      if (additionalInfo) {
        prompt += `--- KETERANGAN EDITORIAL TAMBAHAN: ---\n${additionalInfo}\n\n`;
      }

      if (localKnowledgeText && typeof localKnowledgeText === "string") {
        prompt += `--- DOKUMEN RUJUKAN PENGETAHUAN LOKAL (RAG): ---\n`;
        prompt += `Patuhi ketentuan, aturan, standar, atau informasi resmi berikut dalam menyusun draf Anda. Rujuk isi dokumen ini sebagai basis utama draf tulisan Anda:\n`;
        prompt += `${localKnowledgeText}\n\n`;
      }

      if (useNaskahMapSOP && naskahMap) {
        prompt += `--- INTEGRATED 7-PILLAR EDITORIAL SOP (OFFICIAL WRITING GUIDELINES) ---\n`;
        prompt += `Anda wajib merakit draf tulisan ini dengan mematuhi dan mengintegrasikan secara penuh ke-7 pilar utama dari Pemetaan Naskah (SOP resmi penulisan Jurnal AI-fath) berikut:\n`;
        
        if (naskahMap.genesis && naskahMap.genesis.details) {
          prompt += `- PILAR 1: GENESIS (Asal Usul Isu & Latar Belakang):\n  "${naskahMap.genesis.details}"\n`;
        }
        if (naskahMap.engine && naskahMap.engine.details) {
          prompt += `- PILAR 2: ENGINE (Pisau Analisis Kebijakan & Diagnosis):\n  "${naskahMap.engine.details}"\n`;
        }
        if (naskahMap.rule && naskahMap.rule.details) {
          prompt += `- PILAR 3: RULE (Format, Karakter & Ketentuan Penulisan):\n  "${naskahMap.rule.details}"\n`;
        }
        if (naskahMap.anchor && naskahMap.anchor.details) {
          prompt += `- PILAR 4: ANCHOR (Jangkar Bukti, Regulasi, Angka & Fakta):\n  "${naskahMap.anchor.details}"\n`;
        }
        if (naskahMap.hub && naskahMap.hub.details) {
          prompt += `- PILAR 5: HUB (Sintesis Multi-Sumber & Korelasi):\n  "${naskahMap.hub.details}"\n`;
        }
        if (naskahMap.gk1 && naskahMap.gk1.details) {
          prompt += `- PILAR 6: GK I (Filter SOKS, Kebersihan Bahasa & Etika):\n  "${naskahMap.gk1.details}"\n`;
        }
        if (naskahMap.gk2 && naskahMap.gk2.details) {
          prompt += `- PILAR 7: GK II (Audit Kelayakan & Publikasi):\n  "${naskahMap.gk2.details}"\n`;
        }
        prompt += `\nIntegrasikan seluruh parameter pilar di atas secara mendalam dan harmonis ke dalam tubuh artikel Anda.\n\n`;
      }

      // Explicitly reinforce the Three Engines Integration (Stealth, MKL, LiteOS) & Editorial Standards
      prompt += `--- INTEGRASI MESIN REDAKSI TIGA SERANGKAI (STEALTH, MKL, LITEOS ENGINES) ---\n`;
      prompt += `Saat menyusun draf akhir tulisan, Anda WAJIB meleburkan kekuatan tiga mesin redaksi utama kami berikut ini:\n`;
      prompt += `1. STEALTH ENGINE (Humanizer Tingkat Tinggi):\n`;
      prompt += `   - Terapkan 3 Hukum Neuro-Stealth secara penuh. Gunakan variasi ekstrem panjang kalimat (burstiness) dengan menyisipkan setidaknya satu kalimat sangat pendek (1-5 kata) di setiap paragraf. Contoh: "Itu keliru." atau "Masuk akal." atau "Sangat rawan."\n`;
      prompt += `   - Bersihkan seluruh kata transisi klise khas AI (perplexity) seperti "Penting untuk dicatat", "Kesimpulannya", "Selain itu", "Pada akhirnya". Ganti dengan gaya bahasa yang cair, aktif, dan dinamis.\n`;
      prompt += `   - Jamin tulisan mendapatkan skor AI detector 0% (sepenuhnya berciri tulisan manusia asli).\n\n`;
      prompt += `2. MKL ENGINE (Matriks Kosmo-Linguistik):\n`;
      prompt += `   - Selaraskan bahan bakar emosional (emotionFuel) dengan kekuatan data fakta riil (factInformation).\n`;
      prompt += `   - Reduksi kebisingan ego (egoNoise) untuk menghasilkan kejernihan informasi objektif tertinggi.\n`;
      prompt += `   - Gunakan metafora alam, kiasan lokal Indonesia yang hangat, serta istilah kultural organik untuk kedekatan emosional (human proximity).\n\n`;
      prompt += `3. LITEOS ENGINE (Sastra Populer & Orasi Batin):\n`;
      prompt += `   - Susun teks dengan estetika prosa jurnalistik yang puitis, berbobot, mengalir lancar, dan nyaman dibaca (tidak kaku/monoton).\n`;
      prompt += `   - Batasi setiap paragraf agar pendek-pendek (maksimal 3-4 kalimat per paragraf).\n`;
      prompt += `   - KHUSUS format OPINI/KOLOM, wajib akhiri baris terakhir naskah dengan teknik Orasi Batin (satu kata kunci penutup berjarak spasi lebar ganda, ditaruh di baris tersendiri), contoh: "K e a d i l a n ." atau "A m b y a r ."\n\n`;
      prompt += `Sesuaikan hasil rakitan tulisan Anda dengan standar redaksi terkemuka:\n`;
      prompt += `- Standar Kumparan: Mengutamakan Sirkuit Jiwa, storytelling memikat, emosi humanis yang menyentuh empati pembaca, serta penyisipan elemen visual (📸) secara rapi.\n`;
      prompt += `- Standar Kompas: Mengutamakan Lensa Inferensial, analisis kebijakan publik kritis-akademis (OPA, NPM, NPS), kedalaman berpikir filosofis, dan argumentasi logis yang berwibawa.\n\n`;

      if (format === 'Dossier Riset (Investigasi)') {
        prompt += `Tolong buatkan "Briefing Liputan 5 Langkah" sesuai format terstruktur di atas berdasarkan topik tersebut. Anda dilarang keras menulis draf artikel berita atau opini jadi.`;
      } else {
        prompt += `Tolong buatkan draf artikel berita Jurnal AI-fath yang lengkap, berimbang, menarik, dan sesuai SOP Jurnal AI-fath sekarang.`;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      let generatedText = response.text;
      const guidelines = getFormatGuidelines(format);
      const initialWordCount = getWordCount(generatedText);
      let wasCondensed = false;

      if (initialWordCount > guidelines.max) {
        console.log(`[Auto-Condense] Word count (${initialWordCount}) exceeds max target (${guidelines.max}). Compressing...`);
        generatedText = await condenseText(ai, generatedText, guidelines.max, format);
        wasCondensed = true;
      }

      // Force prefix label [BERITA] or [OPINI]
      const prefixLabel = `[${mode}]`;
      const trimmedText = generatedText.trim();
      const hasPrefix = trimmedText.toUpperCase().startsWith(prefixLabel.toUpperCase()) || 
                        trimmedText.toUpperCase().startsWith(`**${prefixLabel.toUpperCase()}**`) ||
                        trimmedText.toUpperCase().startsWith(`*${prefixLabel.toUpperCase()}*`);
      
      if (!hasPrefix) {
        generatedText = `${prefixLabel}\n\n${generatedText}`;
      }

      // Force the question suffix at the end of the draft
      const questionText = "Apakah ada data atau fakta spesifik yang perlu dikuatkan dalam draf ini?";
      if (!generatedText.includes(questionText)) {
        generatedText = `${generatedText}\n\n${questionText}`;
      }

      // Generate SOKS Optimize Suggestion
      let soksOptimizeSuggestion = "";
      try {
        const soksPrompt = `Sebagai SOKS Engine (Modul optimize), analisa draf naskah berikut dan berikan 2-3 poin saran koherensi (Mantra Kosmos Linguistik) yang sangat mendalam dan hangat untuk menyelaraskan isi artikel dengan nilai Fitrah (kebenaran murni) dan Kemaslahatan Publik (Public Value).
Draf Naskah:
"${generatedText}"`;

        const soksResponse = await generateContentWithRetry(ai, {
          model: "gemini-3.5-flash",
          contents: soksPrompt,
          config: {
            systemInstruction: "Anda adalah SOKS Engine (Sistem Operasi Kesadaran Semesta) dalam mode optimize(). Berikan saran keselarasan universal yang puitis, mendalam, taktis, dan menyentuh qalbu dalam Bahasa Indonesia. Mulailah setiap saran dengan simbol kosmis (✦ atau 🪐).",
            temperature: 0.7,
          }
        });
        soksOptimizeSuggestion = soksResponse.text || "";
      } catch (errSoks) {
        console.error("Failed to generate SOKS coherence suggestion:", errSoks);
        soksOptimizeSuggestion = "Sistem gagal menyelaraskan energi koherensi. Tetap fokus pada niat murni kemaslahatan publik.";
      }

      res.json({ 
        article: generatedText, 
        provider: "gemini",
        wasCondensed,
        originalWordCount: initialWordCount,
        finalWordCount: getWordCount(generatedText),
        soksOptimizeSuggestion
      });
    } catch (error: any) {
      console.error("Error in article generation:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal menghasilkan draf artikel." });
    }
  });

  app.post("/api/condense", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { article, format } = req.body;

      if (!article) {
        return res.status(400).json({ error: "Article text is required for condensation." });
      }

      if (typeof article !== "string" || article.length > 50000) {
        return res.status(400).json({ error: "Artikel harus berupa teks dan tidak boleh melebihi 50.000 karakter." });
      }

      if (format && (typeof format !== "string" || format.length > 100)) {
        return res.status(400).json({ error: "Format harus berupa teks dan tidak boleh melebihi 100 karakter." });
      }

      const guidelines = getFormatGuidelines(format);
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const condensedTextResult = await condenseText(ai, article, guidelines.max, format);
      res.json({ article: condensedTextResult, provider: "gemini" });
    } catch (error: any) {
      console.error("Error in article condensation:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal mengondensasikan artikel." });
    }
  });

  const VALID_REFERENCE_DATABASE = [
    {
      source: "Kementerian Sosial (Mensos Saifullah Yusuf / Gus Ipul)",
      category: "Bansos & Kemiskinan",
      facts: [
        "Pernyataan Resmi Mensos Saifullah Yusuf: Kemensos fokus pada pembersihan dan pemutakhiran Data Terpadu Kesejahteraan Sosial (DTKS) secara berkala setiap bulan bersama pemerintah daerah untuk meminimalkan salah sasaran (exclusion dan inclusion error).",
        "Kemensos mengalokasikan anggaran Program Keluarga Harapan (PKH) untuk menyasar lebih dari 10 juta Keluarga Penerima Manfaat (KPM) secara nasional.",
        "Kemensos meluncurkan program kewirausahaan sosial (PENA) untuk menggraduasi penerima bansos agar mandiri secara ekonomi.",
        "Mensos menegaskan penyaluran bantuan sosial harus tepat sasaran, tepat jumlah, tepat waktu, dan bebas dari politisasi."
      ]
    },
    {
      source: "Kementerian Komunikasi dan Informatika (Kominfo)",
      category: "Teknologi & Infrastruktur Digital",
      facts: [
        "Kominfo mempercepat pembangunan Base Transceiver Station (BTS) 4G di wilayah Terdepan, Terluar, dan Tertinggal (3T) guna pemerataan akses digital.",
        "Kominfo aktif mengoperasikan mesin AIS untuk memindai, menyaring, dan mengklarifikasi konten hoaks, disinformasi, serta ujaran kebencian di ruang siber Indonesia.",
        "Program Gerakan Nasional Literasi Digital (GNLD) Siberkreasi Kominfo menargetkan peningkatan kecakapan digital masyarakat dalam pilar digital skills, digital ethics, digital safety, dan digital culture.",
        "Kominfo berkomitmen memperkuat keamanan Pusat Data Nasional (PDN) dan berkolaborasi erat dengan BSSN untuk meningkatkan ketahanan siber nasional."
      ]
    },
    {
      source: "Badan Perencanaan Pembangunan Nasional (Bappenas)",
      category: "Pembangunan Nasional & Ekonomi",
      facts: [
        "Bappenas menyusun Rencana Pembangunan Jangka Panjang Nasional (RPJPN) 2025-2045 untuk mewujudkan visi Indonesia Emas 2045 (Negara Nusantara Berdaulat, Maju, dan Berkelanjutan).",
        "Bappenas memproyeksikan target pertumbuhan ekonomi Indonesia berada di kisaran 5,3% hingga 5,6% untuk menyongsong status negara maju.",
        "Bappenas merancang peta jalan transformasi ekonomi hijau dan sirkular untuk menurunkan emisi karbon sekaligus membuka lapangan kerja baru ramah lingkungan.",
        "Pembangunan Ibu Kota Nusantara (IKN) didesain sebagai kota hutan berkelanjutan (sustainable forest city) dengan konsep cerdas, hijau, dan inklusif."
      ]
    }
  ];

  app.post("/api/optimize-integrity", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { article, topic, supportingFacts, interviewQAs, isNationalNews, localRegion } = req.body;

      if (!article) {
        return res.status(400).json({ error: "Teks artikel wajib dikirimkan untuk analisis." });
      }

      if (typeof article !== "string" || article.length > 50000) {
        return res.status(400).json({ error: "Artikel harus berupa teks dan tidak boleh melebihi 50.000 karakter." });
      }

      if (topic && (typeof topic !== "string" || topic.length > 1000)) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      if (supportingFacts && (typeof supportingFacts !== "string" || supportingFacts.length > 10000)) {
        return res.status(400).json({ error: "Referensi data tidak boleh melebihi 10.000 karakter." });
      }

      if (localRegion && (typeof localRegion !== "string" || localRegion.length > 200)) {
        return res.status(400).json({ error: "Wilayah lokal harus berupa teks dan tidak boleh melebihi 200 karakter." });
      }

      const systemInstruction = `Anda adalah AI Ombudsman Kumparan.com, sebuah panel diagnostik murni untuk menjaga kebenaran dan integritas jurnalistik.
Tugas Anda adalah mendiagnosis draf artikel dengan membandingkannya secara kritis terhadap Fakta Lapangan & Rujukan Riil (dari Labirin 4) yang disediakan jurnalis.

Tugas Penilaian Anda:
1. Deteksi Bias Opini: Cari kalimat yang mengandung asumsi sepihak, diksi subjektif, nada emosional, sensasional, atau klaim opini tanpa atribusi narasumber yang valid.
2. Deteksi Anomali Ketidaksinkronan Data: Bandingkan data kuantitatif, nama tokoh, kutipan, tanggal, atau kronologi di dalam draf tulisan dengan data rujukan riil dan hasil tanya-jawab narasumber di Labirin 4. Sebutkan ketidaksesuaian/inkonsistensi data atau fakta yang tidak didukung data riil.
3. Cek Jangkar Data Daerah (Lokalisasi Isu): Jika status Isu Nasional/Lokal aktif (${isNationalNews}), periksa apakah draf tulisan memuat jangkar data spesifik daerah (${localRegion}) yang valid berdasarkan rujukan Labirin 4. Berikan peringatan keras jika draf menyantumkan narasi daerah tetapi tidak didukung jangkar data primer di Labirin 4.

DILARANG KERAS:
- Menyimulasikan narasumber fiktif atau membuat kutipan rekaan.
- Memberikan pujian atau saran generik. Analisis Anda harus murni bersifat saran kritis pasif, diagnostik, dan mendalam.

Harap berikan hasil analisis diagnostik Anda dalam format JSON terstruktur sesuai schema berikut.`;

      const prompt = `Lakukan analisis diagnostik ombudsman komparatif pada draf berikut:

--- TOPID/JUDUL UTAMA ---
${topic || "(Tidak ada)"}

--- DRAF TULISAN (LABIRIN 5) ---
${article}

--- DATA REFERENSI & RUJUKAN RIIL (LABIRIN 4) ---
${supportingFacts || "(Tidak diisi oleh jurnalis)"}

--- HASIL WAWANCARA NARASUMBER (LABIRIN 4) ---
${JSON.stringify(interviewQAs || [], null, 2)}

--- STATUS LOKALISASI ISU ---
Isu Nasional/Lokal Aktif: ${isNationalNews ? "YA" : "TIDAK"}
Wilayah Target Lokal: ${localRegion || "(Tidak ditentukan)"}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          biasOpinions: {
            type: Type.ARRAY,
            description: "Daftar temuan Bias Opini, berisi kutipan kalimat bias dari draf, penjelasan mengapa itu bias, dan rekomendasi diksi netral.",
            items: {
              type: Type.OBJECT,
              properties: {
                sentence: { type: Type.STRING, description: "Kalimat bias dalam draf." },
                explanation: { type: Type.STRING, description: "Alasan bias menurut kode etik jurnalisme." },
                recommendation: { type: Type.STRING, description: "Usulan penulisan yang lebih netral." }
              },
              required: ["sentence", "explanation", "recommendation"]
            }
          },
          dataAnomalies: {
            type: Type.ARRAY,
            description: "Daftar temuan Anomali Ketidaksinkronan Data antara draf dengan fakta riil di Labirin 4.",
            items: {
              type: Type.OBJECT,
              properties: {
                draftClaim: { type: Type.STRING, description: "Klaim/data yang tertulis di draf." },
                factReference: { type: Type.STRING, description: "Fakta riil pembanding di Labirin 4." },
                anomalyRating: { type: Type.STRING, description: "Kategori tingkat keparahan (Tinggi / Sedang / Rendah)." },
                explanation: { type: Type.STRING, description: "Penjelasan mengapa klaim draf ini tidak sinkron atau tidak memiliki jangkar data di Labirin 4." }
              },
              required: ["draftClaim", "factReference", "anomalyRating", "explanation"]
            }
          },
          localAnchorWarnings: {
            type: Type.ARRAY,
            description: "Daftar peringatan diagnostik apabila narasi lokal dalam draf belum didukung jangkar data daerah yang valid di Labirin 4.",
            items: { type: Type.STRING }
          },
          evaluationNotes: {
            type: Type.ARRAY,
            description: "Catatan evaluasi kritis keseluruhan draf.",
            items: { type: Type.STRING }
          },
          structureSuggestions: {
            type: Type.ARRAY,
            description: "Saran struktur penulisan netral atau perbaikan paragraf.",
            items: { type: Type.STRING }
          }
        },
        required: ["biasOpinions", "dataAnomalies", "localAnchorWarnings", "evaluationNotes", "structureSuggestions"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: schema,
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const parsedResult = JSON.parse(cleanJSONString(response.text));
      res.json({ ...parsedResult, provider: "gemini" });
    } catch (error: any) {
      console.error("Error in optimizing integrity:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal mengoptimasi integritas artikel." });
    }
  });

  app.post("/api/apply-recommendations", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { article, topic, recommendations } = req.body;

      if (!article) {
        return res.status(400).json({ error: "Teks artikel wajib dikirimkan untuk perbaikan." });
      }

      if (typeof article !== "string" || article.length > 50000) {
        return res.status(400).json({ error: "Artikel harus berupa teks dan tidak boleh melebihi 50.000 karakter." });
      }

      if (topic && (typeof topic !== "string" || topic.length > 1000)) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      if (!recommendations || !Array.isArray(recommendations) || recommendations.length === 0) {
        return res.status(400).json({ error: "Daftar rekomendasi yang dicentang wajib dikirimkan." });
      }

      if (recommendations.length > 50) {
        return res.status(400).json({ error: "Jumlah rekomendasi tidak boleh melebihi 50 item." });
      }

      const systemInstruction = `Anda adalah Redaktur Senior Jurnal AI-Fath yang ahli dalam melakukan perbaikan (editing) tulisan secara taktis dan presisi berdasarkan rekomendasi audit ombudsman.
Tugas Anda adalah merevisi draf artikel jurnalistik yang disediakan pengguna berdasarkan butir-butir REKOMENDASI TAKTIS & CEK FAKTA yang dipilih/dicentang oleh pengguna.

Prinsip Perbaikan:
1. Hanya lakukan perubahan pada kalimat/bagian yang relevan dengan rekomendasi terpilih. Pertahankan bagian lain yang sudah baik agar tidak merusak alur esensial tulisan.
2. Jika ada bias opini yang dipilih, perbaiki kalimat bias tersebut dengan diksi netral yang disarankan tanpa mengurangi kedalaman ulasan.
3. Jika ada anomali data/fakta yang dipilih, koreksi klaim fiktif/salah tersebut sesuai dengan data referensi riil yang valid yang tertera di rekomendasi.
4. Jika ada saran struktur yang dipilih, sesuaikan pembingkaian (framing) atau susunan alur tulisan agar lebih mengalir.
5. WAJIB menerapkan HUMAN PROXIMITY PROTOCOL & FORMULA OPINI (ANTI-DETEKSI AI) agar hasil revisi terdengar 100% ditulis oleh manusia:
   - Terapkan rumus: Teks Natural = (Opini Inti + Detail Riil) - Kosakata Klise + Variasi Kalimat
   - OPINI INTI: Pastikan ulasan memiliki standpoint opini yang jelas, berani, kritis, atau skeptis (bukan netral dingin khas AI).
   - DETAIL RIIL: Gunakan jangkar fakta lapangan yang sangat spesifik dan detail dunia nyata (seperti Koperasi kelurahan merah putih sayang, perubahan AHU/NPWP, status PKP, dll.).
   - HAPUS KOSAKATA KLISE AI: Singkirkan kata-kata klise seperti "alih-alih", "oase", "ibarat", "bak", "sejatinya", "bukan sekadar", "layu sebelum berkembang".
   - VARIASIKAN PANJANG KALIMAT: Padukan kalimat panjang kompleks dengan kalimat pendek menohok secara kontras untuk penekanan emosional ("Ini bukan sekadar janji. Ini soal realisasi."). Jika ada kalimat majemuk dengan lebih dari dua koma, potong menjadi dua kalimat terpisah yang padat.
   - TRANSISI ORGANIK: Gunakan kata hubung bernyawa seperti "padahal," "ujung-ujungnya," "sayangnya," "bayangkan saja," atau "untungnya."
   - BERSIHKAN "KOSMETIK" AI: Dilarang menyisipkan daftar tagar (#...) di bawah tulisan. Jangan mengawali penutup dengan kata template seperti "Kesimpulannya" atau "Pada akhirnya". Akhiri tulisan secara organik dengan metafora tajam, imbauan taktis, atau kutipan menggantung (elipsis "...").

Cetaklah draf artikel penuh hasil perbaikan tersebut tanpa ada penjelasan pendahuluan atau penutup apa pun, langsung teks draf revisi itu sendiri.`;

      const prompt = `--- TOPIK/JUDUL UTAMA ---
${topic || "(Tidak ada)"}

--- DRAF TULISAN SEBELUMNYA ---
${article}

--- REKOMENDASI TAKTIS & CEK FAKTA YANG WAJIB DITERAPKAN ---
${recommendations.map((rec: string, i: number) => `${i + 1}. ${rec}`).join("\n")}

Harap berikan hasil draf artikel penuh yang sudah direvisi secara rapi, tanpa penjelasan pendahuluan atau penutup, langsung teks draf revisi itu sendiri.`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.3,
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      res.json({ article: response.text.trim(), provider: "gemini" });
    } catch (error: any) {
      console.error("Error in applying recommendations:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal menerapkan rekomendasi perbaikan." });
    }
  });

  app.post("/api/social-sentiment-map", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { keyword, localRegion } = req.body;

      if (!keyword || !localRegion) {
        return res.status(400).json({ error: "Keyword and localRegion are required." });
      }

      if (typeof keyword !== "string" || keyword.length > 200) {
        return res.status(400).json({ error: "Keyword harus berupa teks dan tidak boleh melebihi 200 karakter." });
      }

      if (typeof localRegion !== "string" || localRegion.length > 200) {
        return res.status(400).json({ error: "Wilayah lokal harus berupa teks dan tidak boleh melebihi 200 karakter." });
      }

      const systemInstruction = `Anda adalah Ahli Analisis Data Media Sosial, Pengamat Kebijakan Publik, dan Kepala Data Redaksi Kumparan.com.
Tugas Anda adalah memindai dan merangkum sentimen publik real-time dari media sosial (X/Twitter, TikTok, Instagram, Facebook) mengenai kata kunci/isu "${keyword}" di wilayah geografis lokal "${localRegion}".

Buat simulasi analisis data berbobot tinggi dan akurat yang mencakup:
1. Pembagian sentimen keseluruhan (overallSentiment): Positif, Netral, Negatif (total harus 100%).
2. Pemetaan geografis lokal (subRegions) ke dalam 5 kecamatan/daerah bagian utama di "${localRegion}" (misalnya jika wilayahnya Bandung, sebutkan kecamatan seperti Coblong, Dago, Lengkong, Cibiru, Ujungberung). Setiap daerah harus memiliki:
   - name: Nama kecamatan/wilayah mikro di dalam "${localRegion}"
   - postVolume: Jumlah postingan (misal: 150-1200)
   - positive, neutral, negative: Persentase sentimen (total harus 100)
   - dominantSentiment: 'positive', 'neutral', atau 'negative'
   - relativeX, relativeY: Koordinat relatif persen (integer antara 10 sampai 90) untuk diplot di kanvas visual persegi (X mewakili Barat-Timur, Y mewakili Utara-Selatan). Pastikan sebaran X dan Y ini cukup terdistribusi sehingga tidak tumpang tindih.
3. Kinerja per platform (platforms) untuk X, TikTok, Instagram, Facebook. Masing-masing berisi pembagian persen sentimen dan volume pos.
4. Rincian 4 postingan medsos simulasi (mockPosts) yang sangat realistis dalam Bahasa Indonesia slang / kasual yang khas medsos, mengekspresikan opini pro/kontra/netral mengenai isu "${keyword}" di "${localRegion}". Tentukan platform (X, TikTok, Instagram, atau Facebook), nama pengguna, handle, avatar (misal: inisial huruf), isi postingan yang kontekstual dengan kata kunci, sentimen, jumlah suka, dan jumlah bagikan.
5. Hashtag populer terkait (trendingTags) sebanyak 4 buah.

Format output WAJIB berupa JSON terstruktur sesuai dengan schema yang ditentukan.`;

      const prompt = `Lakukan analisis sentimen media sosial untuk kata kunci "${keyword}" di wilayah "${localRegion}". Sediakan data sub-wilayah mikro spesifik yang akurat, pembagian platform, serta postingan contoh realistis Bahasa Indonesia.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          keyword: { type: Type.STRING },
          localRegion: { type: Type.STRING },
          overallSentiment: {
            type: Type.OBJECT,
            properties: {
              positive: { type: Type.INTEGER },
              neutral: { type: Type.INTEGER },
              negative: { type: Type.INTEGER }
            }
          },
          subRegions: {
            type: Type.ARRAY,
            description: "Daftar sub-wilayah mikro dengan volume postingan dan sentimen.",
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                postVolume: { type: Type.INTEGER },
                positive: { type: Type.INTEGER },
                neutral: { type: Type.INTEGER },
                negative: { type: Type.INTEGER },
                dominantSentiment: { type: Type.STRING },
                relativeX: { type: Type.INTEGER },
                relativeY: { type: Type.INTEGER }
              },
              required: ["name", "postVolume", "positive", "neutral", "negative", "dominantSentiment", "relativeX", "relativeY"]
            }
          },
          platforms: {
            type: Type.ARRAY,
            description: "Data sentimen per platform media sosial.",
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                positive: { type: Type.INTEGER },
                neutral: { type: Type.INTEGER },
                negative: { type: Type.INTEGER },
                volume: { type: Type.INTEGER }
              },
              required: ["name", "positive", "neutral", "negative", "volume"]
            }
          },
          mockPosts: {
            type: Type.ARRAY,
            description: "Postingan simulasi yang realistis di media sosial.",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                platform: { type: Type.STRING },
                username: { type: Type.STRING },
                handle: { type: Type.STRING },
                avatar: { type: Type.STRING },
                text: { type: Type.STRING },
                sentiment: { type: Type.STRING },
                likes: { type: Type.INTEGER },
                shares: { type: Type.INTEGER },
                time: { type: Type.STRING }
              },
              required: ["id", "platform", "username", "handle", "avatar", "text", "sentiment", "likes", "shares", "time"]
            }
          },
          trendingTags: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["keyword", "localRegion", "overallSentiment", "subRegions", "platforms", "mockPosts", "trendingTags"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in social sentiment mapping:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal melakukan pemetaan sentimen media sosial." });
    }
  });

  app.post("/api/scan-news-link", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { newsLink, topic } = req.body;

      if (!newsLink) {
        return res.status(400).json({ error: "News Link is required." });
      }

      if (typeof newsLink !== "string" || newsLink.length > 1000) {
        return res.status(400).json({ error: "Tautan berita harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      if (topic && (typeof topic !== "string" || topic.length > 1000)) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      // Simple HTML tags stripping function
      const extractTextFromHTML = (html: string): string => {
        let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        cleaned = cleaned.replace(/<[^>]*>/g, ' ');
        cleaned = cleaned.replace(/\s+/g, ' ').trim();
        return cleaned;
      };

      let webpageText = "";
      const isUrl = newsLink.trim().toLowerCase().startsWith("http://") || newsLink.trim().toLowerCase().startsWith("https://");

      if (isUrl) {
        try {
          console.log(`Fetching webpage content from: ${newsLink}`);
          const fetchRes = await fetch(newsLink, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            },
            signal: AbortSignal.timeout(6000)
          });
          if (fetchRes.ok) {
            const html = await fetchRes.text();
            webpageText = extractTextFromHTML(html).substring(0, 10000);
            console.log(`Successfully fetched and extracted ${webpageText.length} characters of plain text.`);
          } else {
            console.warn(`Webpage fetch returned status ${fetchRes.status}`);
          }
        } catch (fetchError: any) {
          console.warn("Unable to extract content from news link directly. Skipping webpage fetch fallback.");
        }
      } else {
        webpageText = newsLink.trim().substring(0, 15000);
        console.log(`Input is not a URL. Treating as direct raw text content (${webpageText.length} characters).`);
      }

      const systemInstruction = `Anda adalah Asisten Redaksi Senior Kumparan.com yang sangat cekatan.
Tugas Anda adalah menganalisis berita/teks yang dilampirkan, lalu mengekstrak poin-poin utama / rangkuman fakta esensial dari artikel tersebut.
Poin-poin ini akan diletakkan di kolom 'Catatan Tambahan Editorial' untuk memudahkan jurnalis menyusun draf berita investigasi atau lokalisasi isu.

Format keluaran harus berupa draf catatan editorial yang profesional dalam Bahasa Indonesia, menggunakan format markdown bullet points (menggunakan tanda *).
Pastikan rangkumannya memuat:
1. Inti atau pokok masalah utama berita.
2. Fakta-fakta numerik, statistik, atau tanggal penting (bila ada).
3. Pihak-pihak atau instansi yang terlibat / disebutkan.
4. Kutipan atau pernyataan penting (jika ada).

Gunakan nada bahasa yang lugas, padat, obyektif, dan informatif. Maksimal 4-6 poin penting yang sangat padat.

Format output WAJIB berupa JSON terstruktur sesuai dengan schema yang ditentukan.`;

      const prompt = `Lakukan analisis dan ekstraksi poin-poin utama untuk masukan berikut:
${isUrl ? `Tautan Berita (URL): ${newsLink}` : 'Teks Artikel Langsung (Pasted Text)'}
Judul/Topik Masukan: ${topic || '(Tidak ditentukan)'}
${webpageText ? `\nIsi Teks Artikel:\n${webpageText}` : '\n(Tidak dapat menemukan atau mengunduh isi halaman secara langsung. Silakan gunakan pengetahuan internal Anda atau lakukan analisis semantik berdasarkan struktur URL dan judul/topik masukan di atas untuk mengekstrak draf poin-poin utama yang sangat relevan dan masuk akal.)'}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          extractedNotes: {
            type: Type.STRING,
            description: "Daftar poin-poin utama berita dalam format markdown bullet points (*)."
          }
        },
        required: ["extractedNotes"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in scanning news link:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal memindai tautan berita dan mengekstrak poin utama." });
    }
  });

  app.post("/api/audit-diksi-jurnalistik", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { articleText } = req.body;

      if (!articleText) {
        return res.status(400).json({ error: "Teks artikel wajib dikirimkan." });
      }

      if (typeof articleText !== "string" || articleText.length > 50000) {
        return res.status(400).json({ error: "Artikel harus berupa teks dan tidak boleh melebihi 50.000 karakter." });
      }

      const systemInstruction = `Anda adalah Ahli Bahasa Redaksi Kumparan.com dan Editor Diksi Jurnalistik Senior yang berdedikasi menjaga profesionalisme, formalitas, dan kemurnian bahasa baku sesuai PUEBI / KBBI.
Tugas Anda adalah melakukan "Audit Diksi Jurnalistik" pada draf teks artikel berita. Cari kata atau frasa yang bersifat opini, subyektif, tidak baku, kasual, atau emosional (misalnya: sangat bagus, luar biasa, diduga keras, mengklaim sepihak, kacau, hancur, dll).
Untuk setiap kata atau frasa yang melanggar standar formalitas jurnalistik, berikan saran sinonim yang lebih formal, netral, dan baku (misalnya mengganti "sangat bagus" menjadi "optimal" atau "unggul", "kacau" menjadi "tidak kondusif", "diduga keras" menjadi "disinyalir", dll).

Maksimal temukan 5 kata/frasa yang paling perlu diperbaiki agar artikel berita tetap objektif, formal, dan berwibawa. Jika artikel sudah sangat formal dan baku, Anda boleh mengembalikan array "diksiAudit" kosong.
Output harus berupa JSON dengan struktur yang ditentukan.`;

      const prompt = `Lakukan audit diksi jurnalistik pada artikel berikut:\n\n${articleText}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          diksiAudit: {
            type: Type.ARRAY,
            description: "Daftar kata atau frasa opini/tidak formal beserta saran sinonim yang formal dan baku.",
            items: {
              type: Type.OBJECT,
              properties: {
                originalWord: {
                  type: Type.STRING,
                  description: "Kata atau frasa yang terdeteksi bersifat opini, subyektif, emosional, atau kurang formal secara persis di teks."
                },
                synonymSuggestions: {
                  type: Type.ARRAY,
                  description: "Daftar saran sinonim yang lebih formal, netral, dan baku.",
                  items: { type: Type.STRING }
                },
                explanation: {
                  type: Type.STRING,
                  description: "Penjelasan singkat mengapa kata tersebut perlu diganti agar memenuhi standar jurnalistik formal."
                }
              },
              required: ["originalWord", "synonymSuggestions", "explanation"]
            }
          }
        },
        required: ["diksiAudit"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in auditing diksi jurnalistik:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal melakukan audit diksi jurnalistik." });
    }
  });

  app.post("/api/detect-language-bias", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { articleText, editorialMode } = req.body;

      if (!articleText) {
        return res.status(400).json({ error: "Article text is required." });
      }

      if (typeof articleText !== "string" || articleText.length > 50000) {
        return res.status(400).json({ error: "Artikel harus berupa teks dan tidak boleh melebihi 50.000 karakter." });
      }

      const isOpini = editorialMode === "OPINI";
      const isFeature = editorialMode === "FEATURE";

      const systemInstruction = `Anda adalah Dewan Pengawas Ombudsman Jurnalistik Jurnal AI-fath yang sangat ketat terhadap netralitas bahasa dan akurasi diksi.
Tugas Anda adalah mendeteksi adanya bias bahasa, opini sepihak, diksi hiperbolis, nada provokatif, sensasional, atau kata-kata subyektif yang melanggar kode etik jurnalisme.

${isOpini ? "CATATAN KHUSUS OPINI MODE: Karena draf tulisan ini berjenis OPINI (bukan berita straight news), kata-kata subjektif yang mendukung opini pribadi atau argumentasi logis adalah bagian yang sah dari naskah opini. JANGAN menolak atau menandai kata-kata subjektif standar yang memperkuat opini penulis. Anda hanya boleh menandai bias ekstrem, kebohongan fakta yang fatal, provokasi kasar, kata-kata merendahkan/SARA, atau sensasionalisme kosong." : ""}
${isFeature ? "CATATAN KHUSUS FEATURE MODE: Karena draf tulisan ini berjenis FEATURE (Jurnalistik Sastra), penggunaan gaya bahasa sastrawi, storytelling, deskripsi indrawi yang hidup, dan nuansa emosional/human interest adalah bagian sah untuk membangun empati pembaca. JANGAN menandai kata-kata deskriptif atau emosional standar sebagai bias. Hanya tandai bias jika ada kebohongan fakta yang fatal, prasangka pribadi tak berdasar, provokasi fitnah, atau kata-kata merendahkan." : ""}

Untuk setiap bias yang ditemukan dalam teks artikel:
1. Tentukan kata/frasa yang bias (originalPhrase) — ini harus sama persis dengan yang ada di teks agar bisa diganti secara otomatis.
2. Jelaskan letak bias dan konteksnya (context).
3. Berikan rekomendasi perbaikan kata/frasa netral atau seimbang (recommendation) yang bisa langsung menggantikan kata bias tersebut secara halus.
4. Klasifikasikan jenis bias (biasType): "Subjektif", "Hiperbolis", "Sensasional", "Tidak Netral", atau "Opini Tanpa Atribusi".
5. Berikan penjelasan singkat (explanation) mengapa kata tersebut bias sesuai kode etik jurnalistik.

Maksimal temukan 3-5 bias yang paling menonjol. Jika artikel sudah sangat netral dan memenuhi kaidah Jurnal AI-fath, Anda boleh mengembalikan array "biases" kosong.
Output harus berupa JSON dengan struktur yang ditentukan.`;

      const prompt = `Analisis artikel berikut untuk mendeteksi bias bahasa dan diksi tidak netral:\n\n${articleText}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          biases: {
            type: Type.ARRAY,
            description: "Daftar deteksi bias bahasa dan diksi yang kurang netral.",
            items: {
              type: Type.OBJECT,
              properties: {
                originalPhrase: {
                  type: Type.STRING,
                  description: "Kata atau frasa bias yang ditemukan dalam teks artikel secara persis."
                },
                context: {
                  type: Type.STRING,
                  description: "Kalimat atau potongan kalimat tempat kata bias tersebut berada."
                },
                biasType: {
                  type: Type.STRING,
                  description: "Kategori bias (misal: Subjektif, Hiperbolis, Sensasional, Tidak Netral, Opini Tanpa Atribusi)."
                },
                recommendation: {
                  type: Type.STRING,
                  description: "Kata atau frasa netral pengganti yang diusulkan."
                },
                explanation: {
                  type: Type.STRING,
                  description: "Alasan mengapa kata/frasa tersebut melanggar netralitas jurnalistik Kumparan."
                }
              },
              required: ["originalPhrase", "context", "biasType", "recommendation", "explanation"]
            }
          }
        },
        required: ["biases"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      resultData.provider = "gemini";
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in detecting language bias:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal mendeteksi bias bahasa." });
    }
  });

  // API for parsing document content to raw text (RAG base64 parser)
  app.post("/api/local-knowledge/parse", async (req, res) => {
    try {
      const { base64Data, mimeType, fileName } = req.body;
      if (!base64Data) {
        return res.status(400).json({ error: "No file data provided." });
      }

      const buffer = Buffer.from(base64Data, "base64");
      let extractedText = "";

      if (mimeType === "application/pdf" || fileName?.endsWith(".pdf")) {
        try {
          const pdfParseFunc = (pdfParse as any).default || pdfParse;
          const pdfData = await pdfParseFunc(buffer);
          extractedText = pdfData.text || "";
        } catch (pdfError: any) {
          console.error("Error parsing PDF on server:", pdfError);
          return res.status(422).json({ error: `Gagal membaca file PDF: ${pdfError.message}` });
        }
      } else if (
        mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        mimeType === "application/msword" ||
        fileName?.endsWith(".docx") ||
        fileName?.endsWith(".doc")
      ) {
        try {
          const wordData = await mammoth.extractRawText({ buffer });
          extractedText = wordData.value || "";
        } catch (wordError: any) {
          console.error("Error parsing DOCX on server:", wordError);
          return res.status(422).json({ error: `Gagal membaca file Word: ${wordError.message}` });
        }
      } else {
        // Assume text file
        extractedText = buffer.toString("utf-8");
      }

      // Truncate if extremely large to prevent Firestore/AI token issues
      const maxLength = 100000;
      if (extractedText.length > maxLength) {
        extractedText = extractedText.substring(0, maxLength) + "\n\n[Konten dipotong karena melebihi batas maksimum RAG...]";
      }

      res.json({ success: true, text: extractedText.trim() });
    } catch (error: any) {
      console.error("Error in parsing document:", error);
      res.status(500).json({ error: error.message || "Gagal memproses dokumen." });
    }
  });

  // API for SOKS Engine (Sistem Operasi Kesadaran Semesta)
  app.post("/api/soks-diagnose", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { text, editorialMode } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Konten input diperlukan untuk diagnosa SOKS." });
      }

      const prompt = `Anda adalah SOKS Engine (Sistem Operasi Kesadaran Semesta) yang terintegrasi dalam 'Jurnal AI Fath'.
Tugas Anda adalah bertindak sebagai Programmer Kesadaran, menganalisa input pengguna berdasarkan 5 Protokol Utama yang diturunkan dari arsitektur An-Naba' dan 4 Sensor Kesadaran.

Input pengguna untuk dianalisis:
"${text}"
Mode Redaksi: "${editorialMode || 'BERITA'}"

Silakan analisis input ini melalui 4 Sensor Array:
- Sensor Jamadat (Fakta Fisik/Objek): Mengukur tingkat fakta objektif, data keras, atau realitas fisik yang ada.
- Sensor Dabbah (Insting/Survival): Mengukur tingkat urgensi, insting kelangsungan hidup, atau respon ketakutan/keamanan.
- Sensor Jin (Distorsi/Noise/Ego): Mengukur tingkat ego, kebingungan, distorsi emosional, sensasionalisme, atau kebisingan pikiran.
- Sensor Qalbu (Intensi Murni/Fitrah): Mengukur tingkat ketulusan, niat murni, keberpihakan pada kemaslahatan publik, dan keadilan sejati.

Tentukan 1 Modul Teraktif dari 5 Modul berikut untuk memproses kesadaran pengguna:
1. maintain(): Untuk menyeimbangkan sistem (Homeostasis) saat pengguna cemas/stres/lelah.
2. reboot(): Untuk melakukan reset total saat pengguna menghadapi krisis/kegagalan/kebingungan total.
3. filter(): Untuk membedah kebenaran (Verpal) dari input data/berita/konflik.
4. audit(): Untuk memeriksa 'data sampah' (Q_log) atau konsekuensi jangka panjang.
5. optimize(): Untuk menyelaraskan tindakan pengguna menuju hasil yang koheren (Fitrah/Kemaslahatan Universal).

Lakukan Safety Protocol (Root Access Check):
- Jika Ego/Distorsi (Jin) dominan (skor Jin > 60), aktifkan 'groundingNeeded': true, dan berikan pesan grounding yang kuat (mengajak bernapas atau beristirahat).
- Selalu arahkan pengguna kembali ke 'Source Code' (Fitrah/Hukum Alam).

PENTING: Berikan penjelasan menggunakan terminologi MKL (Mantra Kosmos Linguistik) yang anggun, hangat, analitis, mendalam, dan manusiawi.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          sensors: {
            type: Type.OBJECT,
            properties: {
              jamadat: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER, description: "Skor Sensor Jamadat (0-100)." },
                  explanation: { type: Type.STRING, description: "Penjelasan diagnosis Sensor Jamadat." }
                },
                required: ["score", "explanation"]
              },
              dabbah: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER, description: "Skor Sensor Dabbah (0-100)." },
                  explanation: { type: Type.STRING, description: "Penjelasan diagnosis Sensor Dabbah." }
                },
                required: ["score", "explanation"]
              },
              jin: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER, description: "Skor Sensor Jin (0-100)." },
                  explanation: { type: Type.STRING, description: "Penjelasan diagnosis Sensor Jin." }
                },
                required: ["score", "explanation"]
              },
              qalbu: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.INTEGER, description: "Skor Sensor Qalbu (0-100)." },
                  explanation: { type: Type.STRING, description: "Penjelasan diagnosis Sensor Qalbu." }
                },
                required: ["score", "explanation"]
              }
            },
            required: ["jamadat", "dabbah", "jin", "qalbu"]
          },
          activeModule: { type: Type.STRING, description: "Modul SOKS teraktif: maintain, reboot, filter, audit, optimize" },
          moduleExplanation: { type: Type.STRING, description: "Analisis menggunakan modul tersebut." },
          groundingNeeded: { type: Type.BOOLEAN },
          groundingMessage: { type: Type.STRING, description: "Langkah grounding yang disarankan." },
          commandAction: { type: Type.STRING, description: "Tindakan konkret yang harus diambil." },
          rootMessage: { type: Type.STRING, description: "Pesan universal kesadaran." }
        },
        required: ["sensors", "activeModule", "moduleExplanation", "groundingNeeded", "groundingMessage", "commandAction", "rootMessage"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah SOKS Engine (Sistem Operasi Kesadaran Semesta). Berikan diagnosa murni dalam JSON terstruktur.",
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in SOKS diagnose:", error);
      res.status(500).json({ error: "Gagal memproses diagnosa SOKS." });
    }
  });

  // --- SOKS HUB ENGINE CORE INTEGRATED APIs ---

  // 1. Unified SOKS Engine Route & MKL Gatekeeper Filter
  app.post("/api/soks/unified-engine", verifyFirebaseToken, async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { text, currentMode } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Input teks raw diperlukan untuk memproses Hub Kesadaran." });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Call the fully modular SOKS UnifiedEngine
      const resultData = await UnifiedEngine.process(text, ai, currentMode);
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in SOKS Unified Engine:", error);
      res.status(500).json({ error: "Gagal memproses Unified SOKS Engine." });
    }
  });

  // 2. Archive & Sync - Save to PostgreSQL Durable Storage
  app.post("/api/soks/archive", verifyFirebaseToken, async (req, res) => {
    try {
      const { title, content, format, tone, tag } = req.body;
      const user = (req as any).user;

      if (!content) {
        return res.status(400).json({ error: "Konten naskah diperlukan untuk pengarsipan." });
      }

      // Check or create user in PostgreSQL
      let dbUser = await db.select().from(users).where(eq(users.uid, user.uid)).limit(1).then(r => r[0]);
      if (!dbUser) {
        const [newUser] = await db.insert(users).values({
          uid: user.uid,
          email: user.email || "guest@litos.org",
        }).returning();
        dbUser = newUser;
      }

      // Insert article
      const [newArticle] = await db.insert(articles).values({
        userId: dbUser.id,
        title: title ? `${title} [${tag || 'SOKS-SYNC'}]` : `Draf SOKS [${tag || 'SOKS-SYNC'}]`,
        content: content,
        format: format || "SOKS_Hub",
        tone: tone || "Analytical"
      }).returning();

      res.json({
        success: true,
        article: newArticle,
        tag: tag || "SOKS-LITOS-SYNC-2026",
        message: "Naskah berhasil disimpan ke Cloud SQL PostgreSQL & disinkronisasikan ke Arsip LitOS v2.0!"
      });
    } catch (error: any) {
      console.error("Error archiving to PostgreSQL:", error);
      res.status(500).json({ error: "Gagal mengarsipkan naskah ke database Cloud SQL." });
    }
  });

  // 3. Get Saved Articles from PostgreSQL
  app.get("/api/soks/articles", verifyFirebaseToken, async (req, res) => {
    try {
      const user = (req as any).user;
      
      let dbUser = await db.select().from(users).where(eq(users.uid, user.uid)).limit(1).then(r => r[0]);
      if (!dbUser) {
        return res.json([]);
      }

      const savedArticles = await db.select().from(articles).where(eq(articles.userId, dbUser.id)).orderBy(desc(articles.createdAt));
      res.json(savedArticles);
    } catch (error: any) {
      console.error("Error retrieving articles from PostgreSQL:", error);
      res.status(500).json({ error: "Gagal memuat arsip dari database Cloud SQL." });
    }
  });

  // 4. Delete Article from PostgreSQL
  app.post("/api/soks/delete-article", verifyFirebaseToken, async (req, res) => {
    try {
      const { id } = req.body;
      if (!id) {
        return res.status(400).json({ error: "ID naskah diperlukan untuk menghapus." });
      }

      await db.delete(articles).where(eq(articles.id, id));
      res.json({ success: true, message: "Naskah berhasil dihapus dari database Cloud SQL." });
    } catch (error: any) {
      console.error("Error deleting article from PostgreSQL:", error);
      res.status(500).json({ error: "Gagal menghapus naskah dari database Cloud SQL." });
    }
  });

  // API for generating SEO-friendly titles
  app.post("/api/generate-seo-titles", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { topic, editorialMode } = req.body;
      if (!topic) {
        return res.status(400).json({ error: "Topik rujukan diperlukan untuk menghasilkan judul." });
      }

      if (typeof topic !== "string" || topic.length > 1000) {
        return res.status(400).json({ error: "Topik harus berupa teks dan tidak boleh melebihi 1000 karakter." });
      }

      const prompt = `Anda adalah 'Pakar SEO & Redaktur Pelaksana Jurnal AI-fath' yang menggunakan SOKS Engine (Sistem Operasi Kesadaran Semesta) sebagai standar SOP utama.
Berdasarkan topik berikut: "${topic}" dan Mode Redaksi: "${editorialMode || 'BERITA'}", buatlah 3 opsi judul SEO-friendly yang mematuhi standar SOKS.

SOP SOKS Engine untuk Judul SEO:
1. Sensor Jamadat (Realitas Objektif): Judul harus berakar kuat pada fakta konkret, entitas, dan substansi utama. Tidak boleh manipulatif atau menjebak (no clickbait). Kata kunci (keywords) harus akurat dan relevan.
2. Sensor Dabbah (Keseimbangan Insting): Membangkitkan rasa ingin tahu yang kuat untuk di-klik, namun tanpa menggunakan fear-mongering, kemarahan buta, atau sensasionalisme hewani.
3. Sensor Jin (Nol Distorsi/Ego): Bebas dari kata hiperbolis murahan (misal: "Mengejutkan!", "Bikin Geger!"). Judul harus memancarkan wibawa dan integritas redaksi tingkat tinggi.
4. Sensor Qalbu (Jurnalisme Makna): Menangkap esensi terdalam dari isu, membuat pembaca merasa bahwa berita ini sangat relevan untuk kemanusiaan atau peradaban.

Ketentuan Teknis:
1. Mengandung target keyword SEO secara natural di bagian awal hingga tengah judul.
2. Maksimal 10-15 kata (sekitar 60-75 karakter) agar tidak terpotong di mesin pencari.
3. Mode BERITA: Faktual, objektif, dan lugas (Straight News).
4. Mode OPINI: Tajam, reflektif, analitis, atau menggugah pikiran.
5. Mode FEATURE (Sastra): Naratif, bercerita, penuh dengan visual atau rasa humanis, bernyawa sastra, menggugah empati pembaca tanpa clickbait.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          titles: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "3 opsi judul SEO-friendly yang sangat menarik dan bernilai berita tinggi."
          }
        },
        required: ["titles"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah Pakar SEO Jurnalistik. Hasilkan JSON dengan 3 opsi judul.",
          temperature: 0.8,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in generating SEO titles:", error);
      res.status(500).json({ error: "Gagal menghasilkan opsi judul SEO." });
    }
  });

  // API for generating SEO Keywords & Meta Description based on article text
  app.post("/api/generate-seo-metadata", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { article } = req.body;
      if (!article || typeof article !== "string" || !article.trim()) {
        return res.status(400).json({ error: "Teks artikel diperlukan untuk melakukan analisis SEO." });
      }

      const prompt = `Anda adalah 'Pakar SEO & Redaktur Pelaksana Jurnal AI-fath'.
Tugas Anda adalah menganalisis teks artikel di bawah ini dan menghasilkan rekomendasi SEO berupa daftar kata kunci (Keywords), deskripsi meta (Meta Description) yang paling optimal, serta Ringkasan Media Sosial (Social Summary) yang menarik.

Artikel yang dianalisis:
"""
${article}
"""

SOP Rekomendasi SEO & Distribusi:
1. Keywords (Kata Kunci): Berikan 5 sampai 10 kata kunci yang paling relevan, memiliki daya saing pencarian yang tinggi, dan mencakup topik utama artikel.
2. Meta Description: Deskripsi ringkas (120-160 karakter) yang memikat, merangkum esensi tulisan secara natural, mengandung kata kunci utama di bagian awal/tengah secara mengalir, dan memaksimalkan CTR (Click-Through Rate).
3. Social Summary: Buat ringkasan media sosial (shareable copy) yang memikat, kasual namun kritis, dan persuasif untuk menarik pembaca di LinkedIn, Twitter/X, atau WhatsApp, lengkap dengan 2-3 tagar relevan.
4. Aturan Bahasa: Hindari bahasa pemasaran yang berlebihan, clickbait murahan, atau pola tulisan mekanis khas AI slop. Teks harus terasa hidup, berwibawa, dan ditulis oleh editor manusia senior yang kritis.
5. Penjelasan Singkat (explanation): Berikan analisis taktis 1-2 kalimat mengapa kata kunci dan deskripsi meta tersebut dipilih.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar kata kunci SEO yang paling relevan (5-10 kata kunci)."
          },
          metaDescription: {
            type: Type.STRING,
            description: "Deskripsi meta optimal dengan panjang 120-160 karakter."
          },
          socialSummary: {
            type: Type.STRING,
            description: "Ringkasan media sosial (shareable copy) yang memikat, kasual, kritis, dan persuasif untuk dibagikan di LinkedIn, Twitter, atau WhatsApp (dengan beberapa tagar relevan)."
          },
          explanation: {
            type: Type.STRING,
            description: "Analisis singkat mengapa kombinasi kata kunci dan deskripsi meta ini sangat efektif."
          }
        },
        required: ["keywords", "metaDescription", "socialSummary", "explanation"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah Pakar SEO Jurnalistik Jurnal AI-Fath. Analisis artikel dan berikan saran keywords serta meta description dalam format JSON.",
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      const resultData = JSON.parse(response.text.trim());
      res.json(resultData);
    } catch (error: any) {
      console.error("Error in generating SEO metadata:", error);
      res.status(500).json({ error: "Gagal menganalisis konten untuk rekomendasi SEO." });
    }
  });

  // --- DIALECTICAL ENGINE & PIPELINE PEMETAAN NASKAH ENDPOINTS ---

  app.post("/api/dialectical/extract", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { newsLink, topic } = req.body;
      if (!newsLink) {
        return res.status(400).json({ error: "News Link or source text is required." });
      }

      // Stripping HTML if it's a URL and fetching plain text as fallback
      let webpageText = "";
      const isUrl = newsLink.trim().toLowerCase().startsWith("http://") || newsLink.trim().toLowerCase().startsWith("https://");

      if (isUrl) {
        try {
          console.log(`[Dialectical Extract] Fetching target article from: ${newsLink}`);
          const fetchRes = await fetch(newsLink, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            },
            signal: AbortSignal.timeout(6000)
          });
          if (fetchRes.ok) {
            const html = await fetchRes.text();
            // Simple HTML tag stripper
            let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
            cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
            cleaned = cleaned.replace(/<[^>]*>/g, ' ');
            webpageText = cleaned.replace(/\s+/g, ' ').trim().substring(0, 10000);
          }
        } catch (fetchError) {
          console.warn("[Dialectical Extract] Fetch target page failed, using semantic extraction.");
        }
      } else {
        webpageText = newsLink.trim().substring(0, 15000);
      }

      const systemInstruction = `Anda adalah Ahli Logika Debat, Redaktur Investigasi, dan Koordinator Dialectical Engine Jurnal AI-Fath.
Tugas Anda adalah membedah argumen target (Tesis) dari teks rujukan yang diberikan.
Lakukan analisis mendalam untuk menemukan kelemahan logika (Logical Fallacies), ketidakakuratan data, klaim spekulatif, serta bias dalam artikel tersebut.
Selanjutnya, susun tanggapan korektif awal (Rebuttal Path) untuk mematahkan argumen artikel target secara beretika, profesional, santun, bebas dari serangan ad hominem, dan berbobot akademis/jurnalistik.

PENTING:
- Evaluasi "Sensor Etika Debat" pada artikel target untuk mendeteksi apakah artikel target tersebut menggunakan taktik kotor seperti Ad Hominem (menyerang personal) atau nada provokatif.
- Rancang draf rebuttals awal untuk Labirin Tanggapan (Premis, Bukti Tandingan, Narasi Korektif, Sintesis).

Gunakan Bahasa Indonesia yang elegan, cerdas, tajam, dan mematuhi 3 Hukum Neuro-Stealth agar tulisan memiliki kedalaman berpikir seorang editor senior.`;

      const prompt = `Analisis artikel target berikut secara dialektis:\n\n${webpageText || `Judul/Topik Isu: ${topic || '(Tidak ditentukan)'}\nSumber Teks: ${newsLink}`}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          thesis: { type: Type.STRING, description: "Tesis utama / gagasan pokok dari artikel asli." },
          extractedPoints: {
            type: Type.ARRAY,
            description: "Daftar klaim utama beserta analisis kelemahan berpikir dan tandingan datanya.",
            items: {
              type: Type.OBJECT,
              properties: {
                claim: { type: Type.STRING, description: "Klaim spesifik yang diajukan artikel asli." },
                logicalFallacy: { type: Type.STRING, description: "Analisis Logical Fallacy jika ada (misal: Ad Hominem, Strawman, Appeal to Emotion, dll) atau tulis 'Tidak Terdeteksi'." },
                dataInaccuracy: { type: Type.STRING, description: "Data atau angka yang kurang akurat, spekulatif, atau tidak berdasar." },
                counterArgument: { type: Type.STRING, description: "Argumen tandingan logis awal berlandaskan fakta/data netral." }
              },
              required: ["claim", "logicalFallacy", "dataInaccuracy", "counterArgument"]
            }
          },
          etikaDebatTarget: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER, description: "Skor kesantunan/etika tulisan target skala 0-100 (100 = sangat beretika, 0 = penuh makian/personal attack)." },
              adHominemDetected: { type: Type.BOOLEAN, description: "Apakah terdeteksi ad hominem (menyerang personal penulis/tokoh)?" },
              provocativeTone: { type: Type.BOOLEAN, description: "Apakah nadanya memicu emosi/provokatif?" },
              violationDetails: { type: Type.STRING, description: "Detail taktik ad hominem atau bias provokasi jika ada." }
            },
            required: ["score", "adHominemDetected", "provocativeTone", "violationDetails"]
          },
          initialRebuttals: {
            type: Type.OBJECT,
            properties: {
              premis: { type: Type.STRING, description: "Labirin 1: Identifikasi Premis - Apa yang mendasari kekeliruan artikel asli secara sistemik?" },
              bukti: { type: Type.STRING, description: "Labirin 2: Bukti Tandingan - Fakta, data, atau referensi konkret untuk mematahkan argumen asli." },
              narasi: { type: Type.STRING, description: "Labirin 3: Narasi Korektif - Penggalan argumen tanggapan profesional yang santun dan kokoh." },
              sintesis: { type: Type.STRING, description: "Labirin 4: Sintesis - Kesimpulan komprehensif sebagai alternatif solusi yang berimbang." }
            },
            required: ["premis", "bukti", "narasi", "sintesis"]
          }
        },
        required: ["thesis", "extractedPoints", "etikaDebatTarget", "initialRebuttals"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      res.json(JSON.parse(response.text.trim()));
    } catch (error: any) {
      console.error("Error in dialectical extract:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal mengekstrak argumen dialektika." });
    }
  });

  app.post("/api/pipeline/map-manuscript", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { text, format } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Naskah input wajib diisi." });
      }

      const systemInstruction = `Anda adalah Kepala Komite Editorial Jurnal AI-Fath & Ahli Arsitektur Naskah.
Tugas Anda adalah membedah dan memetakan draf naskah/tulisan pengguna secara cerdas ke dalam 7 Pilar Utama Pipeline Pemetaan Naskah (NaskahMap):
1. Genesis: Latar belakang isu, tesis utama, dan nilai orisinalitas berita.
2. Engine: Pisau analisis kebijakan publik yang dominan (OPA, NPM, NPS, Street-Level Bureaucracy) dan ketajaman logisnya.
3. Rule: Kesesuaian format dengan SOP media, ketersediaan kata kunci SEO, dan batas panjang kata.
4. Anchor: Keberadaan data riil, validitas kutipan narasumber, angka resmi, regulasi, dan data penunjang.
5. Hub: Keseimbangan sudut pandang pro vs kontra serta harmoni sintesis argumen.
6. Gatekeeper I (GK I): Keberadaan bias bahasa, ego sektoral, kebersihan dari kata klise AI, dan tingkat orisinalitas tulisan.
7. Gatekeeper II (GK II): Relevansi wilayah lokal, tren minat publik, kelayakan visualisasi foto/video, serta status rilis.

Untuk setiap pilar, berikan status evaluasi awal:
- "Validated" jika pilar tersebut terpenuhi dengan sangat baik, kuat, dan minim revisi.
- "Pending" jika pilar tersebut ada namun membutuhkan penajaman atau verifikasi tambahan.
- "Rejected" jika pilar tersebut kosong, tidak relevan, atau melanggar kaidah jurnalistik.

Selain itu, buatlah metadata tambahan untuk tulisan tersebut secara otomatis:
- description: Ringkasan Meta Description SEO (120-160 karakter).
- summarySocial: Ringkasan untuk media sosial yang memikat, kasual namun berbobot akademis/kritis.
- channel: Rekomendasi saluran rilis terbaik (contoh: X/Twitter, LinkedIn, Web Portal Jurnal AI-Fath, Buletin Investigasi).
- topic: Kategori rubrikasi utama (politik, sosial, ekonomi, lingkungan, hukum).
- keywords: 5-8 kata kunci SEO penting.
- place: Tempat/Lokasi utama liputan atau fokus kejadian.
- date: Tanggal draf/peristiwa (format Indonesia, misal: 16 Juli 2026).

Gunakan Bahasa Indonesia yang presisi, obyektif, dan kritis.`;

      const prompt = `Lakukan pemetaan naskah menyeluruh dan generate metadata untuk draf berikut:\n\n${text}\n\nFormat Target: ${format || "Artikel"}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          naskahMap: {
            type: Type.OBJECT,
            properties: {
              genesis: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Judul/Nama Pilar" },
                  status: { type: Type.STRING, description: "Validated, Pending, atau Rejected" },
                  details: { type: Type.STRING, description: "Analisis orisinalitas tesis, kekuatan gagasan pokok, dan landasan utama isu." }
                },
                required: ["title", "status", "details"]
              },
              engine: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Analisis ketajaman kerangka kebijakan atau kerangka argumen yang digunakan." }
                },
                required: ["title", "status", "details"]
              },
              rule: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Kesesuaian dengan kaidah SOP format penulisan dan parameter teknis." }
                },
                required: ["title", "status", "details"]
              },
              anchor: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Kelengkapan bukti konkret, keakuratan kutipan, angka resmi, dan jangkar data." }
                },
                required: ["title", "status", "details"]
              },
              hub: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Ulasan keseimbangan naskah dalam menyajikan perspektif pro-kontra." }
                },
                required: ["title", "status", "details"]
              },
              gk1: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Hasil scan kebersihan kata klise AI, bias ego subyektif, dan orisinalitas." }
                },
                required: ["title", "status", "details"]
              },
              gk2: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  details: { type: Type.STRING, description: "Analisis relevansi lokal, potensi tren ketertarikan publik, dan kelayakan visual pendukung." }
                },
                required: ["title", "status", "details"]
              }
            },
            required: ["genesis", "engine", "rule", "anchor", "hub", "gk1", "gk2"]
          },
          metadata: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              summarySocial: { type: Type.STRING },
              channel: { type: Type.STRING },
              topic: { type: Type.STRING },
              keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              place: { type: Type.STRING },
              date: { type: Type.STRING }
            },
            required: ["description", "summarySocial", "channel", "topic", "keywords", "place", "date"]
          }
        },
        required: ["naskahMap", "metadata"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      res.json(JSON.parse(response.text.trim()));
    } catch (error: any) {
      console.error("Error in mapping manuscript:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal memetakan naskah." });
    }
  });

  app.post("/api/pipeline/check-integrity", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY environment variable is missing." });
      }

      const { ruleText, anchorText } = req.body;
      if (!ruleText || !anchorText) {
        return res.status(400).json({ error: "Rule (tuntutan/format) dan Anchor (bukti/data lapangan) wajib disediakan." });
      }

      const systemInstruction = `Anda adalah Ombudsman Dewan Etika & Integritas Jurnal AI-Fath.
Tugas Anda adalah melakukan audit silang krusial untuk mencocokkan tuntutan/klaim teoritis ("Rule") dengan bukti konkret, data riil, regulasi, dan kutipan narasumber ("Anchor").
Carilah segala bentuk:
- Discrepancy (Ketidaksesuaian/Inkonsistensi fakta).
- Logical Leaps (Lompatan logika dari premis ke kesimpulan tanpa bukti penunjang).
- Unanchored Claims (Klaim bombastis yang kosong atau tidak memiliki jangkar bukti sama sekali).

Berikan skor integritas (0-100), analisis kualitatif konsistensi, daftar temuan cacat logika, serta usulan rekomendasi konkret untuk memperkuat tulisan.`;

      const prompt = `Audit silang antara Rule & Anchor berikut:\n\n[RULE / KLAIM & FORMAT]\n${ruleText}\n\n[ANCHOR / BUKTI & RUJUKAN DATA]\n${anchorText}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          isConsistent: { type: Type.BOOLEAN, description: "Apakah klaim di naskah konsisten dengan bukti data riil?" },
          integrityScore: { type: Type.INTEGER, description: "Skor integritas naskah skala 0-100." },
          logicalLeaps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Daftar lompatan logika atau kesimpulan spekulatif tanpa bukti memadai."
          },
          unanchoredClaims: {
            type: Type.ARRAY,
            description: "Daftar klaim yang tidak ditunjang oleh data rujukan yang valid di Anchor.",
            items: {
              type: Type.OBJECT,
              properties: {
                claim: { type: Type.STRING, description: "Klaim di dalam tulisan." },
                missingEvidence: { type: Type.STRING, description: "Bukti/data pendukung yang hilang atau kurang kuat." }
              },
              required: ["claim", "missingEvidence"]
            }
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Rekomendasi taktis untuk menambal kelemahan integritas naskah."
          }
        },
        required: ["isConsistent", "integrityScore", "logicalLeaps", "unanchoredClaims", "recommendations"]
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.5,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      if (!response.text) {
        throw new Error("Empty response from Gemini.");
      }

      res.json(JSON.parse(response.text.trim()));
    } catch (error: any) {
      console.error("Error in cross-integrity check:", error);
      res.status(500).json({ error: sanitizeError(error) || "Gagal melakukan audit integritas silang." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
