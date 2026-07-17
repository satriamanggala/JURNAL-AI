import { GoogleGenAI } from "@google/genai";
import { MKL_Processor, MklResonanceData } from "./MKL_Processor";
import { LitOS_Writer, LitOSWriterResult } from "../modules/LitOS_Writer";
import { MKLTextEngine, MantraCompilationResult } from "../modules/MKLTextEngine";
import { TazkiyyahEngine, TazkiyyahResult } from "../modules/TazkiyyahEngine";
import { LabirinController, LabirinStepResult } from "../editorial/LabirinController";
import { Actor, ActorMapper } from "./ActorMapper";

export interface UnifiedEngineResult {
  mklAnalysis: MklResonanceData;
  routing: {
    targetCircuit: 'jurnal' | 'mantra' | 'tazkiyyah';
    reason: string;
  };
  transformedContent: LitOSWriterResult & {
    mantraText?: string;
    tazkiyyahAdvice?: string;
  };
  archiveMetadata: {
    tag: string;
    path: string;
    litosVersion: string;
    syncSuccess: boolean;
  };
  actionableFeedback: string[];
  moduleOutputs?: {
    mantraDetails?: MantraCompilationResult;
    tazkiyyahDetails?: TazkiyyahResult;
    labirinDetails?: LabirinStepResult[];
  };
  actorMap?: Actor[];
}

export class UnifiedEngine {
  /**
   * The Ground-Zero core router of SOKS Hub Terminal.
   * Scans, routes, transforms, and prepares metadata.
   */
  static async process(text: string, ai: GoogleGenAI, preferredMode?: string): Promise<UnifiedEngineResult> {
    // 1. Scan with MKL Processor
    const mklAnalysis = await MKL_Processor.scan(text, ai);

    // 2. Determine target circuit
    let targetCircuit: 'jurnal' | 'mantra' | 'tazkiyyah' = 'jurnal';
    let reason = "";

    if (preferredMode) {
      const modeUpper = preferredMode.toUpperCase();
      if (modeUpper === 'MANTRA') {
        targetCircuit = 'mantra';
        reason = "Mode prioritas 'MANTRA' dipilih secara manual oleh pengguna.";
      } else if (modeUpper === 'TAZKIYYAH') {
        targetCircuit = 'tazkiyyah';
        reason = "Mode prioritas 'TAZKIYYAH' dipilih secara manual oleh pengguna.";
      } else if (modeUpper === 'JURNALISTIK' || modeUpper === 'JURNAL') {
        targetCircuit = 'jurnal';
        reason = "Mode prioritas 'JURNALISTIK' dipilih secara manual oleh pengguna.";
      }
    }

    if (!preferredMode) {
      // Auto routing rules
      if (mklAnalysis.emotionFuel > 50 && mklAnalysis.emotionFuel > mklAnalysis.factInformation) {
        targetCircuit = 'mantra';
        reason = `Bahan Bakar Emosi terdeteksi sangat tinggi (${mklAnalysis.emotionFuel}%), memicu pengalihan otomatis ke Sirkuit Mantra untuk transmutasi puitis.`;
      } else if (mklAnalysis.egoNoise > 60) {
        targetCircuit = 'tazkiyyah';
        reason = `Bising Ego terdeteksi melampaui ambang batas aman (${mklAnalysis.egoNoise}%), dialihkan secara kritis ke Sirkuit Tazkiyyah untuk penenteraman Qalbu.`;
      } else {
        targetCircuit = 'jurnal';
        reason = `Fakta dan Data memiliki bobot berimbang atau dominan (${mklAnalysis.factInformation}%), diarahkan ke Jurnal AI-Fath Editorial Labirin.`;
      }
    }

    // 3. Transform via LitOS Writer (The 3 Laws of Neuro-Stealth)
    const transformedContent = await LitOS_Writer.compile(text, ai);

    // 4. Run secondary module execution based on the target circuit
    let mantraText = "";
    let tazkiyyahAdvice = "";
    const moduleOutputs: any = {};

    if (targetCircuit === 'mantra') {
      const mantraRes = await MKLTextEngine.compile(text, mklAnalysis, ai);
      mantraText = mantraRes.mantraText;
      moduleOutputs.mantraDetails = mantraRes;
    } else if (targetCircuit === 'tazkiyyah') {
      const tazkiyyahRes = await TazkiyyahEngine.process(text, mklAnalysis, ai);
      tazkiyyahAdvice = tazkiyyahRes.cleansingAdvice;
      moduleOutputs.tazkiyyahDetails = tazkiyyahRes;
    } else {
      const labirinRes = await LabirinController.execute(text, mklAnalysis, ai);
      moduleOutputs.labirinDetails = labirinRes;
    }

    // 5. Generate unique archive metadata
    const randomHex = Math.floor(Math.random() * 65536).toString(16).toUpperCase().padStart(4, '0');
    const tag = `SOKS-LITOS-${randomHex}-2026`;
    const path = `Google Drive/Jurnal_AI_Fath/SOKS_Archive_2026/LITOS_${tag}.md`;

    // 5b. Extract Actor Map Network
    const actorMap = await ActorMapper.extractActors(text, ai);

    // 6. Formulate actionable recommendations
    const actionableFeedback: string[] = [];
    if (targetCircuit === 'jurnal') {
      actionableFeedback.push("Suntikkan teks ini ke draf utama Jurnal AI-Fath CMS.");
      actionableFeedback.push("Lengkapi draf dengan wawancara narasumber dan data sekunder dari kementerian terkait.");
    } else if (targetCircuit === 'mantra') {
      actionableFeedback.push("Bacakan mantra kognitif ini dengan tempo lambat dan atur napas menggunakan pola 4-4-4.");
      actionableFeedback.push("Salin mantra ini ke dalam jurnal kontemplasi pribadi Anda.");
    } else {
      actionableFeedback.push("Lakukan jeda meditasi 3 menit sebelum memulai pekerjaan kognitif berat.");
      actionableFeedback.push("Gunakan visualisasi grounding bumi untuk meredakan dorongan bising batin.");
    }
    actionableFeedback.push("Simpan naskah yang sudah diselaraskan ke dalam Database PostgreSQL Cloud.");

    return {
      mklAnalysis,
      routing: {
        targetCircuit,
        reason
      },
      transformedContent: {
        ...transformedContent,
        mantraText: mantraText || "Pikiran stabil, sirkuit aman.",
        tazkiyyahAdvice: tazkiyyahAdvice || "Qalbu tenang, terbebas dari bising ego."
      },
      archiveMetadata: {
        tag,
        path,
        litosVersion: "v2.0",
        syncSuccess: true
      },
      actionableFeedback,
      moduleOutputs,
      actorMap
    };
  }
}
