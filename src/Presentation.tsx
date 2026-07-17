import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Activity, Zap, Shield, Eye, Edit3, Target, Crosshair, BarChart, Database, Map } from 'lucide-react';

export default function Presentation({ onClose }: { onClose: () => void }) {
  const [currentSlide, setCurrentSlide] = useState(0);

  const nextSlide = () => setCurrentSlide((prev) => Math.min(prev + 1, slides.length - 1));
  const prevSlide = () => setCurrentSlide((prev) => Math.max(prev - 1, 0));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const slides = [
    // Slide 1: Judul Utama
    <div className="flex flex-col items-center justify-center h-full text-center space-y-8 animate-in fade-in zoom-in duration-500">
      <div className="w-24 h-24 rounded-full bg-cyan-500/20 flex items-center justify-center border-2 border-cyan-400 mb-4 shadow-[0_0_30px_rgba(0,255,204,0.3)]">
        <Database className="w-12 h-12 text-cyan-400" />
      </div>
      <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-white">
        Jurnal AI-Fath <span className="text-cyan-400">V.1.3</span>
      </h1>
      <h2 className="text-2xl md:text-3xl font-medium text-slate-300 tracking-wide">
        CMS & Investigative Suite
      </h2>
      <div className="pt-8">
        <p className="text-sm uppercase tracking-[0.3em] text-lime-400 font-bold mb-2">Powered by</p>
        <p className="text-xl text-cyan-100 font-mono">SOKS Engine: Kesadaran V1.0</p>
        <p className="text-xs text-slate-500 mt-2">An-Naba' Framework</p>
      </div>
    </div>,

    // Slide 2: Filosofi Kesadaran Semesta
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-right duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-cyan-400 pl-6">
        Filosofi Kesadaran Semesta <span className="text-slate-500 block text-2xl mt-2 font-normal">An-Naba' Framework</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
        <div className="bg-slate-800/50 p-8 rounded-2xl border border-slate-700 hover:border-cyan-500/50 transition-all">
          <Eye className="w-10 h-10 text-cyan-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Tadabbur (Observasi)</h3>
          <p className="text-slate-400 leading-relaxed">Melihat melampaui permukaan. Memahami fenomena melalui lensa objektif dan investigatif tanpa prasangka.</p>
        </div>
        <div className="bg-slate-800/50 p-8 rounded-2xl border border-slate-700 hover:border-lime-400/50 transition-all">
          <Target className="w-10 h-10 text-lime-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Tafakkur (Refleksi)</h3>
          <p className="text-slate-400 leading-relaxed">Analisis mendalam terhadap data dan fakta. Membedah bias batiniah dan menyelaraskan dengan kebenaran hakiki.</p>
        </div>
        <div className="bg-slate-800/50 p-8 rounded-2xl border border-slate-700 hover:border-cyan-500/50 transition-all">
          <Shield className="w-10 h-10 text-cyan-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Tasyakkur (Aksi)</h3>
          <p className="text-slate-400 leading-relaxed">Eksekusi karya jurnalistik yang membawa pencerahan, integritas, dan nilai tambah bagi peradaban.</p>
        </div>
      </div>
    </div>,

    // Slide 3: Dynamic Manual Editor
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-bottom duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-lime-400 pl-6">
        Dynamic Manual Editor <span className="text-slate-500 block text-2xl mt-2 font-normal">Revolusi UX Menulis</span>
      </h2>
      <div className="flex flex-col md:flex-row gap-8 pt-6">
        <div className="flex-1 space-y-6">
          <div className="flex items-start gap-4">
            <div className="bg-slate-800 p-3 rounded-lg"><Edit3 className="w-6 h-6 text-lime-400" /></div>
            <div>
              <h4 className="text-lg font-bold text-white">Rich Text Canvas</h4>
              <p className="text-slate-400">Pengalaman menulis yang mulus dengan dukungan markdown standar dan rendering presisi tinggi.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="bg-slate-800 p-3 rounded-lg"><Activity className="w-6 h-6 text-lime-400" /></div>
            <div>
              <h4 className="text-lg font-bold text-white">Live Telemetry</h4>
              <p className="text-slate-400">Statistik kata dan karakter secara real-time untuk memandu batas panjang artikel (Berita vs Opini).</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="bg-slate-800 p-3 rounded-lg"><Eye className="w-6 h-6 text-lime-400" /></div>
            <div>
              <h4 className="text-lg font-bold text-white">Focus Mode</h4>
              <p className="text-slate-400">Menyembunyikan sidebar dan distraksi analisis editorial untuk sesi _deep work_ yang intens.</p>
            </div>
          </div>
        </div>
        <div className="flex-1 bg-slate-900 border border-slate-700 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-lime-400 to-cyan-500"></div>
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs text-lime-400 font-mono tracking-widest uppercase">Editor Preview</span>
            <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-300">Auto-saved</span>
          </div>
          <div className="w-full h-48 bg-slate-800/50 rounded-xl border border-slate-700 p-4 font-mono text-sm text-slate-300">
            ## Investigasi Mendalam...
            <br/><br/>
            Data menunjukkan bahwa tren ini tidak bersifat sementara. Analisis SOKS...
            <span className="inline-block w-2 h-4 bg-lime-400 ml-1 animate-pulse"></span>
          </div>
          <div className="mt-4 flex justify-between text-xs text-slate-500 font-mono">
            <span>WORDS: 245</span>
            <span>FOCUS: ON</span>
          </div>
        </div>
      </div>
    </div>,

    // Slide 4: Restrukturisasi Jalur
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-right duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-cyan-400 pl-6">
        Restrukturisasi Jalur <span className="text-slate-500 block text-2xl mt-2 font-normal">Berita vs Opini</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8">
        <div className="bg-slate-800/40 rounded-2xl p-6 border border-slate-700 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Database className="w-32 h-32 text-cyan-400" />
          </div>
          <h3 className="text-2xl font-black text-cyan-400 mb-6 flex items-center gap-2">
            <div className="w-2 h-8 bg-cyan-400 rounded-full"></div> Jalur Berita
          </h3>
          <div className="space-y-4">
            <div className="flex items-center gap-4 text-slate-300">
              <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-cyan-400">1-5</span>
              <span>Input & Investigasi Fakta</span>
            </div>
            <div className="flex items-center gap-4 text-slate-300">
              <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-cyan-400">6</span>
              <span>GK I: Cek Bahasa & Target Kata</span>
            </div>
            <div className="flex items-center gap-4 text-white font-bold bg-cyan-900/30 p-3 rounded-lg border border-cyan-500/30">
              <span className="w-8 h-8 rounded-full bg-cyan-500 flex items-center justify-center text-slate-900 shadow-[0_0_10px_rgba(0,255,204,0.5)]">7</span>
              <span>GK II: AI Ombudsman & Cek Fakta</span>
            </div>
            <p className="text-sm text-cyan-200 mt-4 font-mono">Status: Penjagaan ketat, 7 tahap wajib.</p>
          </div>
        </div>

        <div className="bg-slate-800/40 rounded-2xl p-6 border border-slate-700 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Zap className="w-32 h-32 text-lime-400" />
          </div>
          <h3 className="text-2xl font-black text-lime-400 mb-6 flex items-center gap-2">
            <div className="w-2 h-8 bg-lime-400 rounded-full"></div> Jalur Opini
          </h3>
          <div className="space-y-4">
             <div className="flex items-center gap-4 text-slate-300">
              <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-lime-400">1-4</span>
              <span>Input Ide & Struktur Argumen</span>
            </div>
            <div className="flex items-center gap-4 text-slate-300">
              <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center font-bold text-lime-400">5</span>
              <span>Review Draft Opini</span>
            </div>
            <div className="flex items-center gap-4 text-white font-bold bg-lime-900/30 p-3 rounded-lg border border-lime-500/30">
              <span className="w-8 h-8 rounded-full bg-lime-500 flex items-center justify-center text-slate-900 shadow-[0_0_10px_rgba(204,255,0,0.5)]">6</span>
              <span>Selesai (Langsung ke Hub)</span>
            </div>
            <p className="text-sm text-lime-200 mt-4 font-mono">Status: Streamlined, bypass Ombudsman.</p>
          </div>
        </div>
      </div>
    </div>,

    // Slide 5: SOKS Engine
    <div className="flex flex-col justify-center h-full text-center space-y-8 animate-in zoom-in duration-500">
      <div className="inline-block mx-auto mb-4 relative">
        <div className="w-24 h-24 bg-cyan-500/10 rounded-full flex items-center justify-center border border-cyan-400/50 z-10 relative">
          <Activity className="w-10 h-10 text-cyan-400" />
        </div>
        <div className="absolute inset-0 bg-cyan-400 blur-[40px] opacity-20 rounded-full z-0 animate-pulse"></div>
      </div>
      <h2 className="text-4xl font-bold text-white">
        SOKS Engine
      </h2>
      <h3 className="text-2xl text-cyan-400 font-mono tracking-widest uppercase">
        Sistem Operasi Kesadaran Semesta
      </h3>
      <p className="max-w-3xl mx-auto text-xl text-slate-400 leading-relaxed pt-6">
        Otak di balik integritas jurnalistik AI-Fath. SOKS memproses input tidak hanya secara semantik, tetapi mengevaluasi "niat" batiniah dan objektivitas data, menciptakan ekosistem karya tulis yang sadar dan bertanggung jawab.
      </p>
      <div className="flex justify-center gap-4 pt-8">
        <div className="px-6 py-2 rounded-full border border-slate-700 bg-slate-800/50 text-cyan-300 font-mono text-sm">v1.0.0-stable</div>
        <div className="px-6 py-2 rounded-full border border-slate-700 bg-slate-800/50 text-lime-300 font-mono text-sm">An-Naba' Core</div>
      </div>
    </div>,

    // Slide 6: Analisis Sensor Jamadat
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-bottom duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-cyan-400 pl-6">
        Sensor Jamadat <span className="text-slate-500 block text-2xl mt-2 font-normal">Validasi Fakta Objektif</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6">
        <div className="md:col-span-5 flex flex-col justify-center space-y-6">
          <p className="text-lg text-slate-300 leading-relaxed">
            Mendeteksi elemen faktual keras (hard facts), angka, dan entitas objek. Jamadat memastikan naskah berpijak pada realitas material yang dapat diverifikasi.
          </p>
          <ul className="space-y-4">
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-cyan-400" /> Anomali Data Kuantitatif</li>
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-cyan-400" /> Verifikasi Entitas (Tokoh/Tempat)</li>
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-cyan-400" /> Konsistensi Kronologi Waktu</li>
          </ul>
        </div>
        <div className="md:col-span-7 bg-slate-900 border border-slate-700 rounded-2xl p-6">
          <h4 className="text-xs font-mono text-cyan-400 mb-6 uppercase tracking-widest">Jamadat Telemetry</h4>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Factual Grounding</span> <span className="text-cyan-400">92%</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-cyan-400 w-[92%] shadow-[0_0_10px_rgba(0,255,204,0.5)]"></div></div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Entity Resolution</span> <span className="text-cyan-400">88%</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-cyan-400 w-[88%] shadow-[0_0_10px_rgba(0,255,204,0.5)]"></div></div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Statistical Consistency</span> <span className="text-cyan-400">96%</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-cyan-400 w-[96%] shadow-[0_0_10px_rgba(0,255,204,0.5)]"></div></div>
            </div>
          </div>
        </div>
      </div>
    </div>,

    // Slide 7: Analisis Sensor Dabbah
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-right duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-lime-400 pl-6">
        Sensor Dabbah <span className="text-slate-500 block text-2xl mt-2 font-normal">Keseimbangan Insting Redaksi</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6">
        <div className="md:col-span-7 bg-slate-900 border border-slate-700 rounded-2xl p-6">
          <h4 className="text-xs font-mono text-lime-400 mb-6 uppercase tracking-widest">Dabbah Analytics</h4>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Emotional Tone Index</span> <span className="text-lime-400">Balanced (45%)</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden flex">
                <div className="h-full bg-rose-500 w-[20%] opacity-50"></div>
                <div className="h-full bg-lime-400 w-[45%] shadow-[0_0_10px_rgba(204,255,0,0.5)]"></div>
                <div className="h-full bg-blue-500 w-[35%] opacity-50"></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Sensationalism Alert</span> <span className="text-lime-400">Low</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-lime-400 w-[15%]"></div></div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1"><span>Empathy Metric</span> <span className="text-lime-400">Optimal</span></div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-lime-400 w-[82%]"></div></div>
            </div>
          </div>
        </div>
        <div className="md:col-span-5 flex flex-col justify-center space-y-6">
          <p className="text-lg text-slate-300 leading-relaxed">
            Mengevaluasi "insting hewani" dalam penulisan: sensasionalisme, amarah, takut, atau _clickbait_. Dabbah memastikan tulisan tetap pada koridor rasional dan tidak memicu kepanikan buta.
          </p>
          <ul className="space-y-4">
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-lime-400" /> Deteksi Diksi Provokatif</li>
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-lime-400" /> Analisis Tendensi Bias</li>
            <li className="flex items-center gap-3 text-slate-400"><Crosshair className="w-5 h-5 text-lime-400" /> Normalisasi Sentimen</li>
          </ul>
        </div>
      </div>
    </div>,

    // Slide 8: Deteksi Distorsi Ego
    <div className="flex flex-col justify-center h-full space-y-8 animate-in zoom-in duration-500">
      <div className="text-center">
        <h2 className="text-4xl font-bold text-white mb-2">Deteksi Distorsi Ego</h2>
        <h3 className="text-xl text-slate-400">Real-time Ego-State Detection</h3>
      </div>
      <div className="bg-slate-900 border border-rose-500/30 rounded-3xl p-8 max-w-4xl mx-auto w-full relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/10 blur-[100px] rounded-full"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-6 h-6 text-rose-400" />
              <h4 className="text-lg font-bold text-white">Apa itu Distorsi Ego?</h4>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Kondisi di mana penulis memasukkan opini personal, prasangka, atau kepentingan tersembunyi ke dalam naskah Berita yang seharusnya objektif.
            </p>
            <div className="bg-slate-800 p-4 rounded-xl border border-rose-500/20">
              <span className="text-xs text-rose-400 font-mono mb-2 block uppercase">Trigger Warning</span>
              <p className="text-sm text-slate-300 font-serif italic border-l-2 border-rose-500 pl-3">
                "...jelas sekali kebijakan ini merupakan kegagalan masif pemerintah..."
              </p>
            </div>
          </div>
          <div className="flex flex-col justify-center">
             <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 shadow-inner">
               <div className="flex items-center justify-between mb-4">
                 <span className="text-sm font-bold text-slate-300">Sistem Koreksi SOKS</span>
                 <span className="bg-cyan-500/20 text-cyan-400 text-[10px] px-2 py-1 rounded-full border border-cyan-500/30 uppercase">Active</span>
               </div>
               <div className="space-y-3">
                 <div className="flex items-center gap-3 text-sm text-slate-400">
                   <div className="w-2 h-2 rounded-full bg-lime-400"></div> Menetralisir adjektiva subjektif
                 </div>
                 <div className="flex items-center gap-3 text-sm text-slate-400">
                   <div className="w-2 h-2 rounded-full bg-lime-400"></div> Memisahkan opini dari fakta (Jamadat)
                 </div>
                 <div className="flex items-center gap-3 text-sm text-slate-400">
                   <div className="w-2 h-2 rounded-full bg-lime-400"></div> Mengirim laporan ke Gatekeeper II
                 </div>
               </div>
             </div>
          </div>
        </div>
      </div>
    </div>,

    // Slide 9: Alur Wizard Opini
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-right duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-lime-400 pl-6">
        Alur 6-Langkah <span className="text-slate-500 block text-2xl mt-2 font-normal">Fast-Track Eksekusi Opini</span>
      </h2>
      <div className="mt-8 relative pt-12 pb-6">
        {/* Connection Line */}
        <div className="absolute top-[4.5rem] left-0 w-full h-1 bg-slate-800 -z-10"></div>
        
        <div className="grid grid-cols-6 gap-2">
          {[
            { step: '1', title: 'Topik', desc: 'Gagasan Utama' },
            { step: '2', title: 'Arah', desc: 'Posisi Opini' },
            { step: '3', title: 'Sudut', desc: 'Angle Khas' },
            { step: '4', title: 'Integrasi', desc: 'Fakta Pendukung' },
            { step: '5', title: 'Review', desc: 'Draft Awal' },
            { step: '6', title: 'Selesai', desc: 'Ekspor CMS' }
          ].map((item, idx) => (
            <div key={idx} className="flex flex-col items-center text-center group">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg border-2 mb-4 transition-all ${
                idx === 5 ? 'bg-lime-500 border-lime-400 text-slate-900 shadow-[0_0_15px_rgba(204,255,0,0.4)] scale-110' : 'bg-slate-900 border-slate-700 text-slate-400 group-hover:border-lime-400 group-hover:text-lime-400'
              }`}>
                {item.step}
              </div>
              <h4 className="text-sm font-bold text-white mb-1">{item.title}</h4>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-lime-500/10 border border-lime-500/20 p-4 rounded-xl text-center mt-8">
        <p className="text-lime-300 text-sm font-medium">Bypass Gatekeeper II (Ombudsman) diterapkan pada mode Opini untuk mempertahankan kekhasan gaya penulisan subjektif, mempercepat time-to-publish hingga 30%.</p>
      </div>
    </div>,

    // Slide 10: Metrik Performa
    <div className="flex flex-col justify-center h-full space-y-8 animate-in slide-in-from-bottom duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-cyan-400 pl-6">
        Metrik Performa <span className="text-slate-500 block text-2xl mt-2 font-normal">Akurasi Editorial V.1.3</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
        <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl flex flex-col items-center justify-center text-center group hover:border-cyan-400 transition-all">
          <span className="text-5xl font-black text-white group-hover:text-cyan-400 transition-colors">99.8<span className="text-2xl">%</span></span>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-4">Factual Accuracy</span>
          <p className="text-xs text-slate-400 mt-2">Jamadat Sensor Array</p>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl flex flex-col items-center justify-center text-center group hover:border-lime-400 transition-all">
          <span className="text-5xl font-black text-white group-hover:text-lime-400 transition-colors">-42<span className="text-2xl">%</span></span>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-4">Drafting Time</span>
          <p className="text-xs text-slate-400 mt-2">Fast-track Opini & Dynamic Editor</p>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl flex flex-col items-center justify-center text-center group hover:border-cyan-400 transition-all">
          <span className="text-5xl font-black text-white group-hover:text-cyan-400 transition-colors">0<span className="text-2xl">.01</span></span>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-4">Bias Tolerance</span>
          <p className="text-xs text-slate-400 mt-2">Dabbah & Ego Distortion Engine</p>
        </div>
      </div>
      <div className="bg-slate-800/50 h-32 rounded-2xl border border-slate-700 p-6 flex items-end gap-2">
        {/* Mock Bar Chart */}
        {[30, 45, 60, 40, 80, 95, 100].map((h, i) => (
          <div key={i} className="flex-1 bg-gradient-to-t from-cyan-900 to-cyan-400 rounded-t-sm opacity-80 hover:opacity-100 transition-opacity" style={{ height: `${h}%` }}></div>
        ))}
      </div>
    </div>,

    // Slide 11: Visi Masa Depan
    <div className="flex flex-col justify-center h-full space-y-8 animate-in zoom-in duration-500">
      <h2 className="text-4xl font-bold text-white border-l-4 border-lime-400 pl-6">
        Roadmap V.2.0 <span className="text-slate-500 block text-2xl mt-2 font-normal">The Investigative Suite</span>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
        <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700 border-l-2 border-l-cyan-400">
          <Map className="w-8 h-8 text-cyan-400 mb-4" />
          <h4 className="text-lg font-bold text-white mb-2">OSINT Integration</h4>
          <p className="text-sm text-slate-400">Integrasi intelijen sumber terbuka langsung ke editor untuk cross-check entitas, lokasi, dan dokumen.</p>
        </div>
        <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700 border-l-2 border-l-lime-400">
          <Database className="w-8 h-8 text-lime-400 mb-4" />
          <h4 className="text-lg font-bold text-white mb-2">Automated Fact-Vault</h4>
          <p className="text-sm text-slate-400">Penyimpanan terenkripsi untuk database lokal investigasi jurnalis, terkoneksi ke SOKS Engine.</p>
        </div>
        <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700 border-l-2 border-l-cyan-400">
          <Activity className="w-8 h-8 text-cyan-400 mb-4" />
          <h4 className="text-lg font-bold text-white mb-2">Multi-Agent Debate</h4>
          <p className="text-sm text-slate-400">GK II akan berevolusi menjadi simulasi debat antar AI editor untuk menguji ketahanan argumen opini.</p>
        </div>
        <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700 border-l-2 border-l-lime-400">
          <Shield className="w-8 h-8 text-lime-400 mb-4" />
          <h4 className="text-lg font-bold text-white mb-2">Blockchain Publishing</h4>
          <p className="text-sm text-slate-400">Verifikasi anti-tamper untuk artikel investigatif, menjamin keaslian tulisan secara permanen.</p>
        </div>
      </div>
    </div>,

    // Slide 12: Penutup
    <div className="flex flex-col items-center justify-center h-full text-center space-y-8 animate-in fade-in duration-700">
      <div className="w-20 h-20 rounded-full bg-lime-500/20 flex items-center justify-center border-2 border-lime-400 mb-4">
        <Target className="w-10 h-10 text-lime-400" />
      </div>
      <h2 className="text-5xl font-black tracking-tighter text-white">
        Menuju Jurnalisme <span className="text-lime-400">Makna</span>.
      </h2>
      <p className="text-xl text-slate-400 max-w-2xl mx-auto">
        Jurnal AI-Fath bukan sekadar alat menulis. Ini adalah arsitektur kesadaran untuk menjaga marwah kebenaran di era banjir informasi.
      </p>
      <div className="pt-12 flex items-center gap-6 text-sm text-slate-500 font-mono">
        <span>© 2026 AI-FATH SYSTEMS</span>
        <span className="w-1 h-1 rounded-full bg-slate-600"></span>
        <span className="text-cyan-400">CONFIDENTIAL DECK</span>
      </div>
      <button onClick={onClose} className="mt-8 px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-full transition-colors text-sm font-bold border border-slate-600">
        Kembali ke CMS
      </button>
    </div>
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col font-sans">
      {/* Top Header */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800/50 bg-slate-950/80 backdrop-blur-md relative z-10">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-cyan-400" />
          <span className="text-white font-bold tracking-wider text-sm uppercase">AI-Fath Deck</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
          <span>SLIDE {currentSlide + 1} / {slides.length}</span>
          <button onClick={onClose} className="hover:text-white transition-colors">ESC TO EXIT</button>
        </div>
      </div>

      {/* Slide Content */}
      <div className="flex-1 overflow-hidden relative">
        <div className="absolute inset-0 max-w-5xl mx-auto px-8 py-12">
          {slides[currentSlide]}
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="h-20 flex items-center justify-between px-8 border-t border-slate-800/50 bg-slate-950/80 backdrop-blur-md relative z-10">
        <button
          onClick={prevSlide}
          disabled={currentSlide === 0}
          className={`p-3 rounded-full flex items-center gap-2 transition-all ${
            currentSlide === 0 ? 'text-slate-700 cursor-not-allowed' : 'text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          <ChevronLeft className="w-6 h-6" />
          <span className="font-bold text-sm uppercase tracking-widest hidden md:inline">Prev</span>
        </button>
        
        {/* Progress Dots */}
        <div className="flex gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentSlide(i)}
              className={`w-2 h-2 rounded-full transition-all ${
                i === currentSlide ? 'bg-cyan-400 w-6' : 'bg-slate-700 hover:bg-slate-500'
              }`}
            />
          ))}
        </div>

        <button
          onClick={nextSlide}
          disabled={currentSlide === slides.length - 1}
          className={`p-3 rounded-full flex items-center gap-2 transition-all ${
            currentSlide === slides.length - 1 ? 'text-slate-700 cursor-not-allowed' : 'text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          <span className="font-bold text-sm uppercase tracking-widest hidden md:inline">Next</span>
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
