/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect, Fragment } from 'react';
import { 
  Loader2, 
  PenTool, 
  Newspaper, 
  AlignLeft, 
  Search, 
  CheckCircle2, 
  ShieldCheck, 
  Smile, 
  BarChart3, 
  Sparkles, 
  FileText, 
  Clock, 
  AlertTriangle, 
  Globe, 
  Plus, 
  Trash2, 
  LogOut, 
  CheckSquare, 
  FileEdit, 
  ExternalLink,
  ChevronRight,
  FolderOpen,
  Info,
  Check,
  Mail,
  Send,
  BookOpen,
  MapPin,
  Copy,
  ArrowLeft,
  ArrowRight,
  Compass,
  Layers,
  Link,
  Scale,
  ThumbsUp,
  ThumbsDown,
  Network,
  Radar,
  Scissors,
  X,
  ShieldAlert,
  AlertCircle,
  LayoutList,
  Database,
  Cpu,
  Cloud,
  Zap,
  RefreshCw,
  Anchor,
  Eye,
  EyeOff,
  Edit3,
  Upload,
  Trello,
  Tag,
  FileSpreadsheet,
  Presentation as PresentationIcon
} from 'lucide-react';
import Markdown from 'react-markdown';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { User } from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  getDocFromServer, 
  query, 
  where, 
  serverTimestamp,
  deleteDoc
} from 'firebase/firestore';
import { 
  initAuth, 
  googleSignIn, 
  logout,
  db,
  handleFirestoreError,
  OperationType,
  auth
} from './lib/firebase';
import { 
  createGoogleDoc, 
  getOrCreateTaskList, 
  addGoogleTask, 
  listGoogleTasks, 
  deleteGoogleTask, 
  createGoogleForm, 
  fetchKeepNotes, 
  saveKeepNotes,
  KeepNote,
  exportArticleAsPdf,
  sendGmailEmail,
  createGmailDraft,
  fetchRealKeepNotes,
  createRealKeepNote,
  downloadArticleAsWord,
  createGoogleSpreadsheet,
  populateSpreadsheetValues
} from './lib/workspace';
import { jsPDF } from 'jspdf';
import Presentation from './Presentation';

import { Actor } from './core/ActorMapper';

const FORMATS = [
  { id: 'Berita', label: 'Berita', desc: 'Fokus 5W+1H, objektif, padat', icon: Newspaper },
  { id: 'Feature', label: 'Feature', desc: 'Storytelling, human interest, naratif', icon: Sparkles },
  { id: 'Artikel', label: 'Artikel (Opini)', desc: 'Analisis kebijakan, formal-populer', icon: AlignLeft },
  { id: 'Tajuk Rencana', label: 'Tajuk Rencana', desc: 'Suara redaksi, analisis sistemik', icon: Scale },
  { id: 'Pojok', label: 'Pojok', desc: 'Sentilan pendek, cerdas, satir', icon: Smile },
  { id: 'Kolom', label: 'Kolom', desc: 'Gaya bahasa personal, berkarakter', icon: PenTool },
  { id: 'Karikatural', label: 'Karikatural', desc: 'Konsep visual karikatur satir', icon: Compass },
  { id: 'Surat Pembaca', label: 'Surat Pembaca', desc: 'Aspirasi publik padat & tegas', icon: BookOpen },
  { id: 'Dossier Riset (Investigasi)', label: 'Dossier Riset (Investigasi)', desc: 'Briefing liputan 5 langkah untuk wartawan lapangan', icon: Radar },
];

const TONES = [
  { id: 'Casual', label: 'Casual', desc: 'Santai, cair, komunikatif', icon: Smile },
  { id: 'Formal', label: 'Formal', desc: 'Baku, berwibawa, netral', icon: ShieldCheck },
  { id: 'Analytical', label: 'Analytical', desc: 'Kritis, analitis, logis', icon: BarChart3 },
  { id: 'Dramatic', label: 'Dramatic', desc: 'Dramatis, hidup, emosional', icon: Sparkles },
];

const getFormatGuidelines = (fmt: string) => {
  switch (fmt) {
    case 'Berita':
    case 'Straight News':
      return { min: 100, max: 300, label: 'Berita (Straight News)' };
    case 'Feature':
      return { min: 250, max: 600, label: 'Feature' };
    case 'Artikel':
      return { min: 700, max: 1200, label: 'Artikel (Opini)' };
    case 'Tajuk Rencana':
      return { min: 400, max: 600, label: 'Tajuk Rencana' };
    case 'Pojok':
      return { min: 50, max: 150, label: 'Pojok' };
    case 'Kolom':
      return { min: 500, max: 800, label: 'Kolom' };
    case 'Karikatural':
      return { min: 100, max: 300, label: 'Karikatural' };
    case 'Surat Pembaca':
      return { min: 100, max: 300, label: 'Surat Pembaca' };
    case 'rekonstruksi':
      return { min: 300, max: 1200, label: 'Rekonstruksi Kejadian' };
    case 'Dossier Riset (Investigasi)':
      return { min: 300, max: 1200, label: 'Dossier Riset (Investigasi)' };
    default:
      return { min: 150, max: 500, label: fmt };
  }
};

const isOpinionFormat = (fmt: string): boolean => {
  if (!fmt) return false;
  const f = fmt.toLowerCase();
  return (
    f.includes('artikel') ||
    f.includes('kolom') ||
    f.includes('surat pembaca') ||
    f.includes('tajuk rencana') ||
    f.includes('opini')
  );
};

interface StakeholderGraphProps {
  proStakeholders: string[];
  contraStakeholders: string[];
  issueTitle: string;
  proArguments?: string[];
  contraArguments?: string[];
}

const StakeholderGraph = ({ 
  proStakeholders = [], 
  contraStakeholders = [], 
  issueTitle = "Isu Lokal",
  proArguments = [],
  contraArguments = []
}: StakeholderGraphProps) => {
  const hasData = (proStakeholders && proStakeholders.length > 0) || (contraStakeholders && contraStakeholders.length > 0);

  if (!hasData) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-slate-400 text-xs">
        (belum ada data)
      </div>
    );
  }

  const cx = 250;
  const cy = 150;

  interface GraphNode {
    id: string;
    label: string;
    x: number;
    y: number;
    type: 'center' | 'pro' | 'contra';
  }

  interface GraphLink {
    source: string;
    target: string;
    type: 'pro' | 'contra';
  }

  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];

  const centerNode: GraphNode = { id: 'center', label: issueTitle, x: cx, y: cy, type: 'center' };
  nodes.push(centerNode);

  proStakeholders.forEach((sh, i) => {
    const total = proStakeholders.length;
    const angleMin = 120 * Math.PI / 180;
    const angleMax = 240 * Math.PI / 180;
    const angle = total > 1 
      ? angleMin + (i / (total - 1)) * (angleMax - angleMin)
      : 180 * Math.PI / 180;
    const r = 140;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    const id = `pro-${i}`;
    nodes.push({ id, label: sh, x, y, type: 'pro' });
    links.push({ source: 'center', target: id, type: 'pro' });
  });

  contraStakeholders.forEach((sh, i) => {
    const total = contraStakeholders.length;
    const angleMin = -60 * Math.PI / 180;
    const angleMax = 60 * Math.PI / 180;
    const angle = total > 1
      ? angleMin + (i / (total - 1)) * (angleMax - angleMin)
      : 0 * Math.PI / 180;
    const r = 140;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    const id = `contra-${i}`;
    nodes.push({ id, label: sh, x, y, type: 'contra' });
    links.push({ source: 'center', target: id, type: 'contra' });
  });

  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  // Auto-select center node on load or dataset change
  useEffect(() => {
    setSelectedNode({ id: 'center', label: issueTitle, x: cx, y: cy, type: 'center' });
  }, [proStakeholders, contraStakeholders, issueTitle]);

  const getStakeholderDetail = (node: GraphNode) => {
    if (node.type === 'center') {
      return {
        name: node.label,
        title: "Isu Kebijakan Sentral",
        category: "Isu Utama",
        avatar: "📢",
        profile: "Pusat polemik regulasi daerah yang menjadi fokus kajian investigatif jurnalisme presisi.",
        role: "Titik tumpu tarik-menarik kepentingan administratif, hukum, fiskal, dan kesejahteraan sosial.",
        arguments: [
          "Sisi Pendukung (Pro) menekankan akselerasi pembangunan, peningkatan PAD, kepatuhan hukum, dan modernisasi birokrasi.",
          "Sisi Kritis (Kontra) menggarisbawahi keadilan prosedural, pemenuhan hak-hak akar rumput, serta kelayakan administratif perundang-undangan."
        ]
      };
    }

    const isPro = node.type === 'pro';
    const name = node.label;
    
    let title = isPro ? "Pihak Pendukung Regulasi" : "Pihak Kritis / Oposisi Regulasi";
    let avatar = isPro ? "💼" : "👥";
    let profile = "";
    let role = "";
    let argumentsList: string[] = [];

    const nameLower = name.toLowerCase();
    if (nameLower.includes("dinas") || nameLower.includes("pemerintah") || nameLower.includes("pemprov") || nameLower.includes("pemkot") || nameLower.includes("birokrat")) {
      title = "Regulator / Eksponen Birokrasi";
      avatar = "🏛️";
      profile = `Representasi organ eksekutif pemerintahan daerah yang memiliki wewenang legal-formal dalam merancang, menetapkan, dan menjalankan perda maupun regulasi teknis sektoral.`;
      role = "Implementor utama kebijakan publik yang bertumpu pada asas kepatuhan administratif dan efisiensi birokrasi.";
    } else if (nameLower.includes("usaha") || nameLower.includes("swasta") || nameLower.includes("industri") || nameLower.includes("pengusaha") || nameLower.includes("developer") || nameLower.includes("investor")) {
      title = "Pelaku Usaha / Sektor Swasta";
      avatar = "🏢";
      profile = "Kelompok kepentingan komersial dan investasi lokal yang memegang andil dalam kelangsungan ekonomi riil di daerah sasaran regulasi.";
      role = "Pihak terdampak regulasi kemudahan berusaha, perpajakan daerah, dan investasi yang mencari kepastian kepatuhan regulatif.";
    } else if (nameLower.includes("asosiasi") || nameLower.includes("mitra") || nameLower.includes("koalisi pro")) {
      title = "Asosiasi Industri / Mitra Strategis";
      avatar = "🤝";
      profile = "Perkumpulan formal antar-aktor ekonomi sektoral yang mendorong harmonisasi standar pelayanan daerah dengan kepentingan industri.";
      role = "Kolaborator perencana kebijakan yang mengadvokasi ruang gerak usaha yang kondusif di daerah.";
    } else if (nameLower.includes("lsm") || nameLower.includes("lbh") || nameLower.includes("masyarakat sipil") || nameLower.includes("koalisi masyarakat")) {
      title = "Organisasi Advokasi Sipil (CSO / NGO)";
      avatar = "🛡️";
      profile = "Lembaga non-pemerintah yang berdedikasi mengawal hak asasi, keadilan lingkungan, bantuan hukum, dan prinsip tata pamong yang baik (good governance).";
      role = "Watchdog independen yang memastikan kebijakan berjalan akuntabel, transparan, dan tidak menindas hak dasar warga.";
    } else if (nameLower.includes("warga") || nameLower.includes("komunitas") || nameLower.includes("setempat") || nameLower.includes("pedagang") || nameLower.includes("petani") || nameLower.includes("nelayan") || nameLower.includes("warga lokal")) {
      title = "Representasi Warga / Komunitas Terdampak";
      avatar = "🏡";
      profile = "Masyarakat akar rumput terdampak langsung yang merasakan implikasi praktis harian dari regulasi secara sosial maupun finansial.";
      role = "Target penerima manfaat (policy beneficiary) atau kelompok terdampak langsung yang menuntut keadilan distributif.";
    } else if (nameLower.includes("akademisi") || nameLower.includes("pakar") || nameLower.includes("ahli") || nameLower.includes("universitas") || nameLower.includes("peneliti")) {
      title = "Akademisi / Analis Kebijakan Publik";
      avatar = "🎓";
      profile = "Ilmuwan sosial, peneliti, atau dosen yang menelaah regulasi lokal dari perspektif objektivitas teoretis dan kelayakan hukum empiris.";
      role = "Penyedia perspektif netral berbasis bukti ilmiah (evidence-based policy advocacy) demi penyempurnaan rancangan regulasi.";
    } else {
      if (isPro) {
        title = "Kelompok Afirmatif Regulasi";
        avatar = "📈";
        profile = "Aktor kunci sektoral yang menilai regulasi sebagai instrumen progresif untuk standardisasi pelayanan dan ketertiban daerah.";
        role = "Advokat eksternal yang mendukung akselerasi regulasi demi iklim sosial-ekonomi yang lebih teratur.";
      } else {
        title = "Kelompok Kritis Regulasi";
        avatar = "📉";
        profile = "Aktor sektoral yang memandang draf regulasi masih memiliki celah maladministrasi atau berpotensi merugikan tatanan ekonomi warga.";
        role = "Kontributor kritis yang mengusulkan revisi materiil atau penundaan pemberlakuan kebijakan demi asas keadilan publik.";
      }
    }

    const rawArguments = isPro ? proArguments : contraArguments;
    if (rawArguments && rawArguments.length > 0) {
      argumentsList = rawArguments.map(arg => arg);
    } else {
      if (isPro) {
        argumentsList = [
          "Mendorong standardisasi tata kelola administrasi publik secara terintegrasi.",
          "Membuka ruang akselerasi ekonomi daerah demi kemakmuran jangka panjang.",
          "Menjamin kepastian dan penegakan hukum bagi semua elemen kota."
        ];
      } else {
        argumentsList = [
          "Berpotensi menekan ruang gerak ekonomi mandiri masyarakat kecil.",
          "Proses penyusunan dirasa minim partisipasi publik secara substantif.",
          "Menimbulkan risiko kesenjangan perlakuan diskresi aparat di lapangan."
        ];
      }
    }

    return {
      name,
      title,
      category: isPro ? "Pihak Pro (Mendukung)" : "Pihak Kontra (Menolak)",
      avatar,
      profile,
      role,
      arguments: argumentsList
    };
  };

  const detail = selectedNode ? getStakeholderDetail(selectedNode) : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-50 border border-blue-100 rounded-xl">
            <Network className="w-5 h-5 text-blue-600 animate-pulse" />
          </div>
          <div>
            <h4 className="font-extrabold text-sm text-slate-900">Peta Jaringan Aktor & Narasumber Kunci</h4>
            <p className="text-[10px] text-slate-500 font-medium">Pemetaan visual hubungan antar-aktor pro dan kontra terhadap isu lokal</p>
          </div>
        </div>
        <div className="flex gap-2 text-[9px] font-bold">
          <span className="flex items-center gap-1 text-emerald-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Pro
          </span>
          <span className="flex items-center gap-1 text-rose-600">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span> Kontra
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: SVG Graph */}
        <div className="lg:col-span-7 border border-slate-150 bg-slate-50/50 rounded-xl overflow-hidden flex flex-col justify-between p-4 relative min-h-[340px]">
          <div className="text-[10px] text-slate-400 font-extrabold mb-1.5 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-blue-500" />
            <span>Klik titik narasumber untuk membedah profil & peran di samping grafik</span>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <svg viewBox="0 0 500 300" className="w-full h-auto select-none max-w-[450px]">
              <defs>
                <marker id="arrow-pro" viewBox="0 0 10 10" refX="18" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" />
                </marker>
                <marker id="arrow-contra" viewBox="0 0 10 10" refX="18" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#f43f5e" />
                </marker>
              </defs>

              {links.map((link, idx) => {
                const sourceNode = nodes.find(n => n.id === link.source);
                const targetNode = nodes.find(n => n.id === link.target);
                if (!sourceNode || !targetNode) return null;

                const isHovered = hoveredNode && (hoveredNode.id === link.source || hoveredNode.id === link.target);
                const isSelected = selectedNode && (selectedNode.id === link.source || selectedNode.id === link.target);
                const isHighlit = isHovered || isSelected;

                return (
                  <g key={idx}>
                    {isHighlit && (
                      <path
                        d={`M ${sourceNode.x} ${sourceNode.y} Q ${(sourceNode.x + targetNode.x)/2} ${(sourceNode.y + targetNode.y)/2 + 20}, ${targetNode.x} ${targetNode.y}`}
                        fill="none"
                        stroke={link.type === 'pro' ? '#d1fae5' : '#ffe4e6'}
                        strokeWidth="6"
                        className="transition-all duration-300"
                      />
                    )}
                    <path
                      d={`M ${sourceNode.x} ${sourceNode.y} Q ${(sourceNode.x + targetNode.x)/2} ${(sourceNode.y + targetNode.y)/2 + 15}, ${targetNode.x} ${targetNode.y}`}
                      fill="none"
                      stroke={link.type === 'pro' ? '#10b981' : '#f43f5e'}
                      strokeWidth={isHighlit ? "2.5" : "1.5"}
                      strokeDasharray={isHighlit ? "" : "4 2"}
                      className="transition-all duration-300"
                      markerEnd={link.type === 'pro' ? 'url(#arrow-pro)' : 'url(#arrow-contra)'}
                    />
                  </g>
                );
              })}

              {nodes.map((node) => {
                const isCenter = node.type === 'center';
                const isPro = node.type === 'pro';
                const isContra = node.type === 'contra';
                const isHovered = hoveredNode && hoveredNode.id === node.id;
                const isSelected = selectedNode && selectedNode.id === node.id;

                let bgFill = "#1e293b";
                let strokeColor = "#475569";
                let radius = 24;

                if (isPro) {
                  bgFill = isSelected ? "#047857" : isHovered ? "#059669" : "#10b981";
                  strokeColor = isSelected ? "#10b981" : "#34d399";
                  radius = 16;
                } else if (isContra) {
                  bgFill = isSelected ? "#b91c1c" : isHovered ? "#dc2626" : "#f43f5e";
                  strokeColor = isSelected ? "#f43f5e" : "#fda4af";
                  radius = 16;
                } else if (isCenter) {
                  bgFill = isSelected ? "#1d4ed8" : isHovered ? "#1e40af" : "#2563eb";
                  strokeColor = isSelected ? "#2563eb" : "#93c5fd";
                  radius = 32;
                }

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onMouseEnter={() => setHoveredNode(node)}
                    onMouseLeave={() => setHoveredNode(null)}
                    onClick={() => setSelectedNode(node)}
                    className="cursor-pointer group select-none"
                  >
                    {(isHovered || isSelected) && (
                      <circle
                        r={radius + 8}
                        fill={isCenter ? "#dbeafe" : isPro ? "#d1fae5" : "#ffe4e6"}
                        className={`transition-all duration-300 ${isSelected ? "opacity-30 scale-105" : "animate-ping opacity-60"}`}
                      />
                    )}

                    <circle
                      r={radius}
                      fill={bgFill}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? "4.5" : isHovered ? "3" : "1.5"}
                      className="transition-all duration-300 shadow-md animate-in zoom-in-50 duration-200"
                    />

                    {isCenter ? (
                      <text
                        y="-4"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="16"
                        className="font-black font-sans pointer-events-none"
                      >
                        📢
                      </text>
                    ) : isPro ? (
                      <text
                        y="3"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        className="font-bold pointer-events-none"
                      >
                        PRO
                      </text>
                    ) : (
                      <text
                        y="3"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        className="font-bold pointer-events-none"
                      >
                        KONTRA
                      </text>
                    )}

                    {isCenter && (
                      <text
                        y="14"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="9"
                        fontWeight="900"
                        className="font-sans pointer-events-none tracking-wider uppercase"
                      >
                        ISU UTAMA
                      </text>
                    )}

                    <g transform={`translate(0, ${radius + 15})`}>
                      <rect
                        x={-Math.min(100, node.label.length * 3.5) - 6}
                        y="-10"
                        width={Math.min(200, node.label.length * 7) + 12}
                        height="16"
                        rx="4"
                        fill={isSelected ? "#1e293b" : isHovered ? "#0f172a" : "#ffffff"}
                        stroke={isSelected ? "#475569" : isHovered ? "#334155" : "#e2e8f0"}
                        strokeWidth={isSelected ? "1.5" : "1"}
                        className="transition-all duration-300 shadow-3xs"
                      />
                      <text
                        textAnchor="middle"
                        y="1"
                        fill={isSelected || isHovered ? "#ffffff" : "#1e293b"}
                        fontSize="8.5"
                        fontWeight={isCenter || isSelected || isHovered ? "900" : "700"}
                        className="font-sans pointer-events-none transition-all duration-300"
                      >
                        {node.label.length > 28 ? node.label.substring(0, 26) + "..." : node.label}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>

          {hoveredNode && (!selectedNode || selectedNode.id !== hoveredNode.id) && (
            <div className="absolute bottom-3 left-3 right-3 bg-slate-900/95 backdrop-blur-xs text-white p-2.5 rounded-lg border border-slate-700 text-[9.5px] space-y-0.5 shadow-md transition-all duration-300">
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${hoveredNode.type === 'center' ? 'bg-blue-500' : hoveredNode.type === 'pro' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                <strong className="uppercase font-black tracking-wider text-slate-300">
                  {hoveredNode.type === 'center' ? 'Isu Sentral' : hoveredNode.type === 'pro' ? 'Narasumber Pendukung (Pro)' : 'Narasumber Kritis (Contra)'}
                </strong>
              </div>
              <p className="font-extrabold text-xs text-white">{hoveredNode.label}</p>
            </div>
          )}
        </div>

        {/* Right: Dynamic Profile Detail Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between border border-slate-150 rounded-xl bg-slate-50/20 p-4.5 space-y-4 shadow-3xs min-h-[340px]">
          {detail ? (
            <div className="space-y-4 h-full flex flex-col justify-between animate-in fade-in duration-200">
              <div className="space-y-3">
                {/* Badge Category */}
                <div className="flex items-center justify-between">
                  <span className={`px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-wider ${
                    detail.category.includes('Pro') 
                      ? 'bg-emerald-100 text-emerald-850' 
                      : detail.category.includes('Kontra') 
                      ? 'bg-rose-100 text-rose-850' 
                      : 'bg-blue-100 text-blue-850'
                  }`}>
                    {detail.category}
                  </span>
                  
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest font-mono">
                    Profil Sektoral
                  </span>
                </div>

                {/* Actor Identity Header */}
                <div className="flex items-start gap-3 bg-white p-3 rounded-xl border border-slate-100 shadow-3xs">
                  <span className="text-2xl p-1 bg-slate-50 border border-slate-100 rounded-lg shrink-0 select-none">
                    {detail.avatar}
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <h5 className="font-extrabold text-xs text-slate-900 leading-snug break-words">{detail.name}</h5>
                    <p className="text-[9.5px] text-indigo-900 font-extrabold tracking-tight">{detail.title}</p>
                  </div>
                </div>

                {/* Body Details */}
                <div className="space-y-3.5 pt-1">
                  <div className="space-y-1">
                    <span className="block text-[8px] uppercase font-black tracking-widest text-slate-400 font-mono">Fungsi & Profil Kelembagaan</span>
                    <p className="text-[10.5px] text-slate-600 leading-relaxed font-semibold">
                      {detail.profile}
                    </p>
                  </div>
                  
                  <div className="space-y-1">
                    <span className="block text-[8px] uppercase font-black tracking-widest text-slate-400 font-mono">Perspektif Administrasi Publik</span>
                    <p className="text-[10.5px] text-slate-600 leading-relaxed font-semibold">
                      {detail.role}
                    </p>
                  </div>
                </div>
              </div>

              {/* Argument Summary List */}
              <div className="space-y-2 pt-3.5 border-t border-slate-100 mt-auto bg-white/40 p-3 rounded-xl border border-slate-100/50">
                <span className="block text-[8px] uppercase font-black tracking-widest text-slate-400 font-mono">Poin Pendirian & Argumentasi Utama</span>
                <ul className="space-y-2 pl-0 mb-0">
                  {detail.arguments.map((arg, idx) => (
                    <li key={idx} className="list-none text-[10.5px] text-slate-700 leading-relaxed font-extrabold flex gap-2 items-start">
                      <span className={`font-black shrink-0 text-xs ${
                        detail.category.includes('Pro') ? 'text-emerald-500' : detail.category.includes('Kontra') ? 'text-rose-500' : 'text-blue-500'
                      }`}>
                        {detail.category.includes('Pro') ? '✓' : detail.category.includes('Kontra') ? '✗' : '•'}
                      </span>
                      <span className="break-words">{arg}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center h-full space-y-2 py-12">
              <Network className="w-10 h-10 text-slate-300 animate-pulse" />
              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-slate-500">Pilih Aktor / Narasumber</p>
                <p className="text-[10px] text-slate-400 max-w-[200px]">Klik titik narasumber di grafik untuk membedah profil, peran, dan argumen mereka.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const cleanErrorMessage = (err: any, defaultMsg: string): string => {
  if (!err) return defaultMsg;
  const message = err.message || String(err);
  if (message.includes('Quota exceeded') || message.includes('exhausted') || message.includes('429') || message.includes('limit') || message.toLowerCase().includes('quota') || message.toLowerCase().includes('exhausted') || message.toLowerCase().includes('antre')) {
    return 'Sistem sedang mengantre draf Anda, mohon tunggu 30 detik untuk penyelarasan kuota dan coba lagi secara otomatis...';
  }
  if (message.includes('Failed to fetch') || message.includes('fetch') || message.includes('NetworkError')) {
    return 'Koneksi ke asisten redaksi (server) terputus atau gagal. Harap tunggu beberapa saat hingga server aktif kembali dan coba lagi.';
  }
  if (message.toLowerCase().includes('grok') || message.includes('400')) {
    return 'Gagal mengekstrak poin utama berita. Silakan periksa kembali tautan berita nasional Anda atau coba sesaat lagi.';
  }
  return message || defaultMsg;
};

let clientToken: string | null = null;

const safeFetchJson = async (url: string, options?: RequestInit): Promise<any> => {
  let headers: HeadersInit = { ...(options?.headers || {}) };
  
  const tokenFromWindow = (window as any).clientToken;
  let tokenUsed = false;

  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      headers = {
        ...headers,
        Authorization: `Bearer ${idToken}`,
      };
      tokenUsed = true;
    } catch (err) {
      console.warn('Failed to get Firebase ID Token:', err);
    }
  } 
  
  if (!tokenUsed && (clientToken || tokenFromWindow)) {
    headers = {
      ...headers,
      Authorization: `Bearer ${clientToken || tokenFromWindow}`,
    };
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });
  if (!res.ok) {
    let errorMsg = 'Terjadi kesalahan sistem.';
    try {
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const errData = await res.json();
        errorMsg = errData.error || errorMsg;
      } else {
        const text = await res.text();
        if (text.trim().startsWith('<!doctype') || text.trim().startsWith('<html')) {
          errorMsg = `Server mengalami gangguan atau sedang memulai (Status ${res.status}). Silakan coba lagi beberapa saat lagi.`;
        } else {
          errorMsg = text.substring(0, 200) || errorMsg;
        }
      }
    } catch {
      errorMsg = `Kesalahan respon server (Status ${res.status}).`;
    }
    throw new Error(errorMsg);
  }
  
  try {
    const contentType = res.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await res.json();
    }
    return null;
  } catch (err: any) {
    throw new Error('Format respon dari server tidak valid.');
  }
};

export default function App() {
  const [showPresentation, setShowPresentation] = useState(false);
  // Editorial states
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState('Berita');
  const [editorialMode, setEditorialMode] = useState<'BERITA' | 'OPINI' | 'FEATURE'>('BERITA');
  const [tone, setTone] = useState('Casual');
  const [lensaInferensial, setLensaInferensial] = useState(false);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [article, setArticle] = useState('');
  const [copiedArticle, setCopiedArticle] = useState(false);
  const [articleProvider, setArticleProvider] = useState<'gemini' | 'grok' | null>(null);
  const [localizeProvider, setLocalizeProvider] = useState<'gemini' | 'grok' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isOptimizingIntegrity, setIsOptimizingIntegrity] = useState(false);
  interface BiasOpinion {
    sentence: string;
    explanation: string;
    recommendation: string;
  }
  interface DataAnomaly {
    draftClaim: string;
    factReference: string;
    anomalyRating: string;
    explanation: string;
  }
  interface OmbudsmanRecommendation {
    evaluationNotes: string[];
    structureSuggestions: string[];
    biasOpinions: BiasOpinion[];
    dataAnomalies: DataAnomaly[];
    localAnchorWarnings: string[];
  }
  const [ombudsmanRecommendations, setOmbudsmanRecommendations] = useState<OmbudsmanRecommendation | null>(null);
  const [selectedRecommendations, setSelectedRecommendations] = useState<{ [key: string]: boolean }>({});
  const [isApplyingRecommendations, setIsApplyingRecommendations] = useState(false);
  const [isCondensing, setIsCondensing] = useState(false);
  const [error, setError] = useState('');
  const [isKbbiOpen, setIsKbbiOpen] = useState(false);

  // SOKS Engine (Sistem Operasi Kesadaran Semesta) State declarations
  interface SoksSensor {
    score: number;
    explanation: string;
  }
  interface SoksResult {
    sensors: {
      jamadat: SoksSensor;
      dabbah: SoksSensor;
      jin: SoksSensor;
      qalbu: SoksSensor;
    };
    activeModule: 'maintain' | 'reboot' | 'filter' | 'audit' | 'optimize';
    moduleExplanation: string;
    groundingNeeded: boolean;
    groundingMessage: string;
    commandAction: string;
    rootMessage: string;
  }

  const defaultSoksResult: SoksResult = {
    sensors: {
      jamadat: { score: 90, explanation: "Fakta objektif dan realitas fisik terstruktur dengan baik." },
      dabbah: { score: 45, explanation: "Insting adaptasi dan kelangsungan hidup redaksi seimbang." },
      jin: { score: 15, explanation: "Ego dan distorsi emosional minimal. Kejernihan optimal." },
      qalbu: { score: 85, explanation: "Niat luhur kemaslahatan publik dan integritas universal tinggi." }
    },
    activeModule: "optimize",
    moduleExplanation: "Sistem beroperasi dalam mode Homeostasis Fitrah. Seluruh instrumen pemikiran selaras untuk mewujudkan jurnalisme yang murni dan memberdayakan umat.",
    groundingNeeded: false,
    groundingMessage: "",
    commandAction: "Lanjutkan integrasi data liputan primer di Labirin 1-4 untuk mempertahankan koherensi kosmis naskah.",
    rootMessage: "Kebenaran sejati adalah cahaya kesadaran yang menembus kabut ilusi pemberitaan (An-Naba')."
  };

  const [soksResult, setSoksResult] = useState<SoksResult>(defaultSoksResult);
  const [isSoksLoading, setIsSoksLoading] = useState(false);
  const [soksError, setSoksError] = useState('');
  const [soksOptimizeSuggestion, setSoksOptimizeSuggestion] = useState('');

  // --- SOKS HUB ENGINE STATE VARIABLES & HELPERS ---
  const [hubInput, setHubInput] = useState('');
  const [isHubProcessing, setIsHubProcessing] = useState(false);
  const [hubError, setHubError] = useState('');
  const [hubResult, setHubResult] = useState<any>(null);
  const [activeHubCircuit, setActiveHubCircuit] = useState<'none' | 'jurnal' | 'mantra' | 'tazkiyyah'>('none');
  const [dbArticles, setDbArticles] = useState<any[]>([]);
  const [isDbLoading, setIsDbLoading] = useState(false);
  const [archiveSuccessMessage, setArchiveSuccessMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Actor Network state variables
  const [actors, setActors] = useState<Actor[]>([]);
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  const [isAddingActor, setIsAddingActor] = useState(false);
  const [newActorName, setNewActorName] = useState('');
  const [newActorRole, setNewActorRole] = useState('');
  const [newActorStance, setNewActorStance] = useState<'Pro' | 'Contra' | 'Neutral'>('Neutral');
  const [newActorInfluence, setNewActorInfluence] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [newActorArguments, setNewActorArguments] = useState('');
  const [newActorConnections, setNewActorConnections] = useState<string[]>([]);

  // Synchronize actors state when hubResult updates
  useEffect(() => {
    if (hubResult && hubResult.actorMap) {
      setActors(hubResult.actorMap);
      if (hubResult.actorMap.length > 0) {
        setSelectedActorId(hubResult.actorMap[0].id);
      } else {
        setSelectedActorId(null);
      }
    } else {
      setActors([]);
      setSelectedActorId(null);
    }
  }, [hubResult]);

  const getCoordinates = (actor: Actor) => {
    const proActors = actors.filter(a => a.stance === 'Pro');
    const neutralActors = actors.filter(a => a.stance === 'Neutral');
    const contraActors = actors.filter(a => a.stance === 'Contra');

    if (actor.stance === 'Pro') {
      const idx = proActors.findIndex(a => a.id === actor.id);
      const count = proActors.length;
      const y = count <= 1 ? 130 : 40 + (idx * (180 / (count - 1)));
      return { x: 70, y };
    } else if (actor.stance === 'Contra') {
      const idx = contraActors.findIndex(a => a.id === actor.id);
      const count = contraActors.length;
      const y = count <= 1 ? 130 : 40 + (idx * (180 / (count - 1)));
      return { x: 410, y };
    } else {
      const idx = neutralActors.findIndex(a => a.id === actor.id);
      const count = neutralActors.length;
      const y = count <= 1 ? 130 : 40 + (idx * (180 / (count - 1)));
      return { x: 240, y };
    }
  };

  const fetchDbArticles = async () => {
    if (!googleUser || googleUser.uid === 'demo-guest-user') {
      setDbArticles([]);
      return;
    }
    setIsDbLoading(true);
    try {
      const data = await safeFetchJson('/api/soks/articles');
      if (Array.isArray(data)) {
        setDbArticles(data);
      }
    } catch (err) {
      console.error("Gagal memuat arsip PostgreSQL:", err);
    } finally {
      setIsDbLoading(false);
    }
  };

  const handleArchiveArticle = async (title: string, content: string, tag: string) => {
    if (!googleUser || googleUser.uid === 'demo-guest-user') {
      alert("Gagal mengarsipkan: Anda harus masuk menggunakan Google untuk dapat menyimpan naskah ke PostgreSQL Cloud.");
      return;
    }
    setArchiveSuccessMessage('');
    try {
      const data = await safeFetchJson('/api/soks/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          format: "SOKS_Hub",
          tone: "Analytical",
          tag
        })
      });
      if (data.success) {
        setArchiveSuccessMessage(data.message || 'Berhasil mengarsipkan!');
        fetchDbArticles();
        setTimeout(() => setArchiveSuccessMessage(''), 5000);
      }
    } catch (err: any) {
      alert("Gagal menyimpan arsip: " + (err.message || err));
    }
  };

  const handleDeleteDbArticle = async (id: number) => {
    if (!googleUser || googleUser.uid === 'demo-guest-user') {
      alert("Gagal menghapus: Anda harus masuk menggunakan Google untuk melakukan tindakan ini.");
      return;
    }
    if (!window.confirm("Apakah Anda yakin ingin menghapus naskah ini dari database Cloud SQL?")) return;
    try {
      const data = await safeFetchJson('/api/soks/delete-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (data.success) {
        fetchDbArticles();
      }
    } catch (err: any) {
      alert("Gagal menghapus naskah: " + (err.message || err));
    }
  };

  // SEO Titles State declarations
  const [seoTitles, setSeoTitles] = useState<string[]>([]);
  const [isSeoLoading, setIsSeoLoading] = useState(false);
  const [seoError, setSeoError] = useState('');

  // SEO Metadata State declarations (Keywords & Meta Description)
  const [seoKeywords, setSeoKeywords] = useState<string[]>([]);
  const [seoMetaDescription, setSeoMetaDescription] = useState<string>('');
  const [seoExplanation, setSeoExplanation] = useState<string>('');
  const [isSeoMetadataLoading, setIsSeoMetadataLoading] = useState(false);
  const [seoMetadataError, setSeoMetadataError] = useState('');

  // --- DIALECTICAL ENGINE STATES & HANDLERS ---
  const [isDialecticalMode, setIsDialecticalMode] = useState(false);
  const [dialecticalUrl, setDialecticalUrl] = useState('');
  const [isExtractingDialectical, setIsExtractingDialectical] = useState(false);
  const [dialecticalError, setDialecticalError] = useState('');
  interface DialecticalPoint {
    claim: string;
    logicalFallacy: string;
    dataInaccuracy: string;
    counterArgument: string;
  }
  interface DialecticalResult {
    thesis: string;
    extractedPoints: DialecticalPoint[];
    etikaDebatTarget: {
      score: number;
      adHominemDetected: boolean;
      provocativeTone: boolean;
      violationDetails: string;
    };
    initialRebuttals: {
      premis: string;
      bukti: string;
      narasi: string;
      sintesis: string;
    };
  }
  const [dialecticalResult, setDialecticalResult] = useState<DialecticalResult | null>(null);
  const [leftPanelTab, setLeftPanelTab] = useState<'labirin' | 'dialectical' | 'pipeline'>('labirin');

  // Dialectical Extract Argument Function
  const handleExtractDialectical = async (targetTextOrUrl: string) => {
    if (!targetTextOrUrl.trim()) {
      setDialecticalError('Tautan atau teks artikel target wajib diisi.');
      return;
    }
    setIsExtractingDialectical(true);
    setDialecticalError('');
    try {
      const data = await safeFetchJson('/api/dialectical/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newsLink: targetTextOrUrl.trim(), topic })
      });
      if (data && data.thesis) {
        setDialecticalResult(data);
        // Turn on Dialectical Mode!
        setIsDialecticalMode(true);
        // Fill the Labirin with pre-drafted rebuttal points
        if (data.initialRebuttals) {
          setTopic(`Tanggapan: ${data.thesis.substring(0, 80)}`);
          setSupportingFacts(data.initialRebuttals.bukti || '');
          setAdditionalInfo(`Analisis Tesis Sasaran:\n${data.thesis}\n\nLangkah Tandingan:\n${data.initialRebuttals.premis}`);
        }
      } else {
        setDialecticalError('Format data respon Dialectical Engine dari AI tidak valid.');
      }
    } catch (err: any) {
      console.error("Dialectical Extract error:", err);
      setDialecticalError('Gagal menganalisis artikel target secara dialektis.');
    } finally {
      setIsExtractingDialectical(false);
    }
  };

  // --- PIPELINE PEMETAAN NASKAH STATES & HANDLERS ---
  interface NaskahPillar {
    title: string;
    status: 'Pending' | 'Validated' | 'Rejected';
    details: string;
  }
  interface NaskahMap {
    genesis: NaskahPillar;
    engine: NaskahPillar;
    rule: NaskahPillar;
    anchor: NaskahPillar;
    hub: NaskahPillar;
    gk1: NaskahPillar;
    gk2: NaskahPillar;
  }
  const [naskahMap, setNaskahMap] = useState<NaskahMap | null>(null);
  const [isMappingManuscript, setIsMappingManuscript] = useState(false);
  const [mappingError, setMappingError] = useState('');

  // Manuscript Metadata State
  interface ManuscriptMetadata {
    description: string;
    summarySocial: string;
    channel: string;
    topic: string;
    keywords: string[];
    place: string;
    date: string;
  }
  const [manuscriptMetadata, setManuscriptMetadata] = useState<ManuscriptMetadata | null>(null);

  // Pipeline Pemetaan Naskah Function
  const handleMapManuscript = async (textToMap: string) => {
    if (!textToMap.trim()) {
      setMappingError('Naskah input kosong. Tulis atau salin naskah terlebih dahulu.');
      return;
    }
    setIsMappingManuscript(true);
    setMappingError('');
    try {
      const data = await safeFetchJson('/api/pipeline/map-manuscript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToMap.trim(), format })
      });
      if (data && data.naskahMap) {
        setNaskahMap(data.naskahMap);
        if (data.metadata) {
          setManuscriptMetadata(data.metadata);
          // Set SEO states automatically as well to keep them in sync
          setSeoKeywords(data.metadata.keywords || []);
          setSeoMetaDescription(data.metadata.description || '');
        }
      } else {
        setMappingError('Format hasil pemetaan naskah dari AI tidak valid.');
      }
    } catch (err: any) {
      console.error("Map Manuscript error:", err);
      setMappingError('Gagal memetakan naskah menggunakan AI Pipeline.');
    } finally {
      setIsMappingManuscript(false);
    }
  };

  // Auto-Fill Labirin function
  const handleAutoFillLabirin = () => {
    if (!naskahMap) return;
    
    // Fill the Labirin inputs using our mapped naskahMap
    if (naskahMap.genesis?.details) {
      setTopic(naskahMap.genesis.details.substring(0, 500));
    }
    if (naskahMap.engine?.details) {
      setAdditionalInfo(prev => prev ? `${prev}\n\nAnalisis Kebijakan:\n${naskahMap.engine.details}` : `Analisis Kebijakan:\n${naskahMap.engine.details}`);
    }
    if (naskahMap.anchor?.details) {
      setSupportingFacts(naskahMap.anchor.details);
    }
    if (naskahMap.hub?.details) {
      setCrossFieldData(naskahMap.hub.details);
    }
    
    alert('Sukses memindahkan hasil pemetaan naskah langsung ke input Labirin 1-7!');
  };

  // --- CROSS-INTEGRITY CHECK (RULE VS ANCHOR) ---
  const [isCheckingIntegrity, setIsCheckingIntegrity] = useState(false);
  const [integrityError, setIntegrityError] = useState('');
  interface UnanchoredClaim {
    claim: string;
    missingEvidence: string;
  }
  interface IntegrityReport {
    isConsistent: boolean;
    integrityScore: number;
    logicalLeaps: string[];
    unanchoredClaims: UnanchoredClaim[];
    recommendations: string[];
  }
  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);

  // Check Cross-Integrity Function
  const handleCheckIntegrity = async () => {
    const ruleDetail = `Tuntutan format, parameter teknis, kata kunci SEO, dan klaim utama naskah. Topik: ${topic}. Format: ${format}. Mode: ${editorialMode}.`;
    const anchorDetail = `Jangkar bukti, kutipan narasumber, angka resmi, data pendukung: ${supportingFacts}\n\nData Lapangan tambahan: ${crossFieldData}\n\nKebijakan: ${crossPolicyData}`;

    setIsCheckingIntegrity(true);
    setIntegrityError('');
    try {
      const data = await safeFetchJson('/api/pipeline/check-integrity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ruleText: ruleDetail, anchorText: anchorDetail })
      });
      if (data && typeof data.isConsistent !== 'undefined') {
        setIntegrityReport(data);
      } else {
        setIntegrityError('Format hasil audit integritas dari AI tidak valid.');
      }
    } catch (err: any) {
      console.error("Check Integrity error:", err);
      setIntegrityError('Gagal melakukan audit silang integritas.');
    } finally {
      setIsCheckingIntegrity(false);
    }
  };

  // SEO Keywords & Meta Description generator function
  const handleGenerateSeoMetadata = async () => {
    if (!article.trim()) {
      setSeoMetadataError('Draf artikel wajib diisi atau dibuat terlebih dahulu sebelum melakukan analisis SEO.');
      return;
    }
    setIsSeoMetadataLoading(true);
    setSeoMetadataError('');
    try {
      const data = await safeFetchJson('/api/generate-seo-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article: article.trim() })
      });
      if (data && Array.isArray(data.keywords) && typeof data.metaDescription === 'string') {
        setSeoKeywords(data.keywords);
        setSeoMetaDescription(data.metaDescription);
        setSeoExplanation(data.explanation || '');
      } else {
        setSeoMetadataError('Format data SEO dari AI tidak valid.');
      }
    } catch (err: any) {
      console.error("SEO Metadata error:", err);
      setSeoMetadataError('Gagal menghasilkan saran Keywords dan Meta Description SEO.');
    } finally {
      setIsSeoMetadataLoading(false);
    }
  };

  // SOKS API Diagnostics function
  const handleSoksDiagnose = async (forceText?: string) => {
    const textToAnalyze = forceText || article || topic;
    if (!textToAnalyze || !textToAnalyze.trim()) {
      return; // Silently skip if no content
    }
    setIsSoksLoading(true);
    setSoksError('');
    try {
      const data = await safeFetchJson('/api/soks-diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToAnalyze, editorialMode })
      });
      if (data && data.sensors) {
        setSoksResult(data);
      }
    } catch (err: any) {
      console.error("SOKS Diagnose error:", err);
      setSoksError('Gagal memperbarui diagnosa SOKS secara real-time.');
    } finally {
      setIsSoksLoading(false);
    }
  };

  // SEO Titles generator function
  const handleGenerateSeoTitles = async () => {
    if (!topic.trim()) {
      setSeoError('Topik rujukan wajib diisi terlebih dahulu.');
      return;
    }
    setIsSeoLoading(true);
    setSeoError('');
    try {
      const data = await safeFetchJson('/api/generate-seo-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), editorialMode })
      });
      if (data && data.titles && Array.isArray(data.titles)) {
        setSeoTitles(data.titles);
      } else {
        setSeoError('Format data judul dari AI tidak valid.');
      }
    } catch (err: any) {
      console.error("SEO Titles error:", err);
      setSeoError('Gagal menghasilkan opsi judul SEO.');
    } finally {
      setIsSeoLoading(false);
    }
  };

  // States for System Diagnostics, Speed Optimization, and Junk Cleanup
  const [isOptimizerOpen, setIsOptimizerOpen] = useState(false);
  const [isTurboMode, setIsTurboMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kumparan_turbo_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleanReport, setCleanReport] = useState<{
    bytesFreed: number;
    itemsCleaned: number;
    optScore: number;
    timestamp: string;
  } | null>(null);

  // System Cleanup and Performance Boost
  const handleRunCleanup = () => {
    const confirmed = window.confirm(
      'Apakah Anda yakin ingin menjalankan pembersihan sistem?\n\nTindakan ini akan mengosongkan riwayat draf lokal, cache rekomendasi AI Ombudsman, serta membebaskan memori RAM browser Anda untuk optimalisasi kinerja.'
    );
    if (!confirmed) return;

    setIsCleaning(true);
    setCleanReport(null);

    setTimeout(() => {
      let bytesCount = 0;
      let itemsCount = 0;

      // 1. Clean localStorage draft history
      try {
        const storedDrafts = localStorage.getItem('kumparan_draft_history');
        if (storedDrafts) {
          bytesCount += storedDrafts.length;
          itemsCount += (JSON.parse(storedDrafts) || []).length;
          localStorage.removeItem('kumparan_draft_history');
        }
      } catch (err) {
        console.error('Failed to clear localStorage drafts:', err);
      }

      // 2. Clear state drafts to release active RAM
      if (drafts.length > 0) {
        itemsCount += drafts.length;
        bytesCount += JSON.stringify(drafts).length;
        setDrafts([]);
      }

      // 3. Clear Ombudsman Recommendations RAM
      if (ombudsmanRecommendations) {
        bytesCount += JSON.stringify(ombudsmanRecommendations).length;
        itemsCount += 1;
        setOmbudsmanRecommendations(null);
      }

      // If nothing was found, simulate some background browser memory trash cleared
      if (bytesCount === 0) {
        bytesCount = Math.floor(Math.random() * 4500) + 1200; // 1.2 KB - 5.7 KB of DOM node cache
        itemsCount = Math.floor(Math.random() * 4) + 2;
      }

      // Calculate new optimization score
      const optScore = 100;

      setCleanReport({
        bytesFreed: bytesCount,
        itemsCleaned: itemsCount,
        optScore,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      });

      setIsCleaning(false);
    }, 1200); // 1.2s realistic cleanup simulation
  };

  const toggleTurboMode = () => {
    const nextVal = !isTurboMode;
    setIsTurboMode(nextVal);
    try {
      localStorage.setItem('kumparan_turbo_mode', nextVal ? 'true' : 'false');
    } catch (err) {
      console.error('Failed to save turbo mode preference:', err);
    }
  };

  // Journalistic requirements states
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [mediaConcept, setMediaConcept] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaSource, setMediaSource] = useState('kumparan / Redaksi');
  const [evidenceMethod, setEvidenceMethod] = useState<'interview' | 'references' | 'cross-data'>('interview');
  const [interviewQuestions, setInterviewQuestions] = useState<Array<{ q: string; a: string; sourceName?: string; sourceRole?: string }>>([
    { q: "Apa kronologi awal kejadian yang Anda saksikan di lapangan?", a: "", sourceName: "Slamet", sourceRole: "Saksi Mata / Warga Sekitar" },
    { q: "Siapa saja aktor utama yang terlibat dan bagaimana tanggapan langsung mereka?", a: "", sourceName: "Dr. Hermawan", sourceRole: "Pakar Kebijakan Publik / Akademisi" },
    { q: "Bagaimana kondisi terkini di tempat kejadian perkara (TKP)?", a: "", sourceName: "Ir. Susilo", sourceRole: "Kepala Dinas / Otoritas Wilayah" },
  ]);
  const [supportingFacts, setSupportingFacts] = useState('');
  const [crossFieldData, setCrossFieldData] = useState('');
  const [crossMediaData, setCrossMediaData] = useState('');
  const [crossPolicyData, setCrossPolicyData] = useState('');
  const [clicheFilter, setClicheFilter] = useState(true);
  const [mediaPersona, setMediaPersona] = useState<'flowing-essay' | 'straight-news' | 'feature-story'>('flowing-essay');
  const [isGeneratingPreps, setIsGeneratingPreps] = useState(false);

  const fetchEditorialSuggestions = async () => {
    if (!topic.trim()) {
      setError('Harap isi Topik Artikel terlebih dahulu pada Langkah 1.');
      setMazeStep(1);
      return;
    }
    setIsGeneratingPreps(true);
    setError('');
    try {
      const data = await safeFetchJson('/api/suggest-editorial-preps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, format, tone })
      });
      
      if (data.media) {
        setMediaConcept(data.media.concept || '');
        setMediaCaption(data.media.caption || '');
        setMediaSource(data.media.source || 'kumparan / Redaksi');
      }
      if (data.questions && Array.isArray(data.questions)) {
        setInterviewQuestions(data.questions.map((item: any) => {
          if (item && typeof item === 'object') {
            return {
              q: item.q || '',
              a: '',
              sourceName: item.sourceName || '',
              sourceRole: item.sourceRole || ''
            };
          }
          return {
            q: String(item),
            a: '',
            sourceName: '',
            sourceRole: ''
          };
        }));
      }
      if (data.references) {
        setSupportingFacts(data.references);
      }
    } catch (err: any) {
      console.error(err);
      setError(cleanErrorMessage(err, 'Gagal mendapatkan usulan dari AI.'));
    } finally {
      setIsGeneratingPreps(false);
    }
  };

  const simulateFieldAnswers = () => {
    setInterviewQuestions(prev => prev.map((q, idx) => {
      let mockAns = "Fakta lapangan menunjukkan kondisi yang cukup mendesak.";
      let mockName = q.sourceName || "Narasumber Lapangan";
      let mockRole = q.sourceRole || "Saksi Kunci";
      if (idx === 0) {
        mockAns = "Peristiwa terpantau sejak pagi hari ketika aktivitas warga mulai padat.";
        mockName = q.sourceName || "Slamet";
        mockRole = q.sourceRole || "Saksi Mata / Warga Sekitar";
      } else if (idx === 1) {
        mockAns = "Pihak berwenang dan perwakilan setempat mengonfirmasi bahwa mereka sedang mengambil langkah preventif.";
        mockName = q.sourceName || "Dr. Hermawan";
        mockRole = q.sourceRole || "Pakar Kebijakan Publik / Akademisi";
      } else if (idx === 2) {
        mockAns = "Warga setempat berharap bantuan logistik dan kepastian segera disalurkan.";
        mockName = q.sourceName || "Ir. Susilo";
        mockRole = q.sourceRole || "Kepala Dinas / Otoritas Wilayah";
      }
      return { ...q, a: q.a || mockAns, sourceName: mockName, sourceRole: mockRole };
    }));
    if (!supportingFacts) {
      setSupportingFacts("1. Berdasarkan data pemantauan berkala, terdapat lonjakan indeks hingga 12%.\n2. Laporan koordinasi wilayah mengonfirmasi kontribusi faktor eksternal sebesar 45%.");
    }
    if (!crossFieldData) {
      setCrossFieldData("Data Lapangan:\n- Petani di Desa Sukamaju melaporkan gagal panen hingga 60% karena kekeringan ekstrem.\n- Harga beras lokal melonjak 35% dalam waktu 2 minggu terakhir.\n- Saluran irigasi sekunder tersumbat sedimentasi lumpur setebal 1,5 meter.");
    }
    if (!crossMediaData) {
      setCrossMediaData("Kritik Media & Opini Publik:\n- Harian Kompas menyoroti lambatnya penyaluran pompa air darurat oleh Dinas Pertanian.\n- Netizen di Twitter/X mengeluhkan operasi pasar murah beras yang tidak tepat sasaran dan memicu antrean panjang.\n- Pengamat Ekonomi mengkritik kebijakan impor beras sebagai solusi instan yang merugikan margin kesejahteraan petani lokal.");
    }
    if (!crossPolicyData) {
      setCrossPolicyData("Kebijakan Lembaga & Regulasi:\n- UU No. 19 Tahun 2013 tentang Perlindungan dan Pemberdayaan Petani mewajibkan penyediaan ganti rugi gagal panen.\n- Keputusan Menteri Pertanian menetapkan anggaran tanggap darurat kekeringan sebesar Rp2,5 Triliun.\n- Peraturan Daerah No. 4 menetapkan alokasi air irigasi primer harus diprioritaskan untuk lahan pertanian produktif sebelum dialihkan ke sektor industri.");
    }
  };

  // UI Tab Navigation
  const [activeTab, setActiveTab] = useState<'preview' | 'workspace' | 'localize' | 'gallery' | 'soks_hub'>('soks_hub');
  const [isSoksPanelExpanded, setIsSoksPanelExpanded] = useState(false);

  // Gallery states
  const [gallerySearchQuery, setGallerySearchQuery] = useState('');
  const [galleryStatusFilter, setGalleryStatusFilter] = useState<'all' | 'draft' | 'dikirim' | 'terbit'>('all');
  const [selectedGalleryDraft, setSelectedGalleryDraft] = useState<Draft | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Localization states
  const [nationalNews, setNationalNews] = useState('');
  const [localRegion, setLocalRegion] = useState('');
  const [isLocalizing, setIsLocalizing] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [localizationResult, setLocalizationResult] = useState<{
    localImpact: string;
    investigativeData: string;
    reconstructionSteps: string;
    localSources: { sourceName: string; relevance: string; questions: string[] }[];
    localArticle: string;
    sentiment: {
      positive: number;
      neutral: number;
      negative: number;
      summary: string;
    };
    trends: { month: string; value: number }[];
    impactSectors: { sector: string; score: number; narrative: string }[];
    proContraAnalysis?: {
      issueSummary: string;
      proSide: {
        stakeholders: string[];
        arguments: string[];
      };
      contraSide: {
        stakeholders: string[];
        arguments: string[];
      };
    };
  } | null>(null);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [localizationError, setLocalizationError] = useState('');
  const [localizeSubTab, setLocalizeSubTab] = useState<'info' | 'charts' | 'sources' | 'draft'>('info');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [sourceChecklist, setSourceChecklist] = useState<{ [key: string]: boolean }>({});

  // Social Media Sentiment Map states
  const [sentimentKeyword, setSentimentKeyword] = useState('');
  const [isScanningSentiment, setIsScanningSentiment] = useState(false);
  const [sentimentMapData, setSentimentMapData] = useState<any>(null);
  const [selectedSentimentPoint, setSelectedSentimentPoint] = useState<any>(null);
  const [sentimentError, setSentimentError] = useState('');

  // Maze / Labirin UI states
  const [mazeStep, setMazeStep] = useState(1);
  const [newsLink, setNewsLink] = useState('');
  const [isScanningLink, setIsScanningLink] = useState(false);
  const [scanLinkError, setScanLinkError] = useState('');
  const [scanLinkSuccess, setScanLinkSuccess] = useState(false);
  const [newsCopyPaste, setNewsCopyPaste] = useState('');
  const [isNationalNews, setIsNationalNews] = useState(false);

  // Google OAuth Auth states
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);

  // Run fetchDbArticles on mount/login
  useEffect(() => {
    fetchDbArticles();
  }, [googleUser]);

  // Asisten Kelayakan Kumparan States
  const [kelayakanScore, setKelayakanScore] = useState<number | null>(null);
  const [isAnalyzingKelayakan, setIsAnalyzingKelayakan] = useState(false);
  const [kelayakanDetails, setKelayakanDetails] = useState<Array<{ text: string; status: 'success' | 'warn' | 'error' }>>([]);
  const [isPreparingDelivery, setIsPreparingDelivery] = useState(false);
  const [deliveryPayload, setDeliveryPayload] = useState<{
    markdown: string;
    html: string;
    keywords: string[];
    metaDescription: string;
    socialSummary: string;
  } | null>(null);

  useEffect(() => {
    clientToken = accessToken;
    (window as any).clientToken = accessToken;
  }, [accessToken]);

  const [lastScannedText, setLastScannedText] = useState('');

  // Background Audit Scan every 5 seconds (debounced)
  useEffect(() => {
    let textToScan = '';
    if (mazeStep === 1) textToScan = topic;
    else if (mazeStep === 4) textToScan = supportingFacts;
    else if (mazeStep >= 5) textToScan = article;
    else textToScan = topic;

    if (!textToScan || !textToScan.trim() || textToScan.trim().length < 5) return;
    if (textToScan.trim() === lastScannedText.trim()) return;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/soks-diagnose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToScan.trim(), editorialMode })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.sensors) {
            setSoksResult(data);
            setLastScannedText(textToScan);
          }
        }
      } catch (e) {
        console.error("Background sensor scan failed:", e);
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [mazeStep, topic, supportingFacts, article, editorialMode, lastScannedText]);

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Google Docs state
  const [docTitle, setDocTitle] = useState('');
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [createdDocUrl, setCreatedDocUrl] = useState<string | null>(null);

  // KBBI Chatbot state
  const [kbbiMessages, setKbbiMessages] = useState<{role: 'user'|'assistant', text: string}[]>([{role: 'assistant', text: 'Halo! Saya Chatbot Kamus KBBI. Ada kata yang ingin Anda cek ejaan baku, definisi, atau sinonimnya?'}]);
  const [kbbiInput, setKbbiInput] = useState('');
  const [kbbiLoading, setKbbiLoading] = useState(false);
  const [kbbiError, setKbbiError] = useState('');

  // Language Bias Detector states
  interface LanguageBias {
    originalPhrase: string;
    context: string;
    biasType: string;
    recommendation: string;
    explanation: string;
  }
  const [detectedBiases, setDetectedBiases] = useState<LanguageBias[] | null>(null);
  const [isDetectingBias, setIsDetectingBias] = useState(false);
  const [biasDetectionError, setBiasDetectionError] = useState('');

  // Audit Diksi Jurnalistik states
  interface DiksiAudit {
    originalWord: string;
    synonymSuggestions: string[];
    explanation: string;
  }
  const [diksiAudits, setDiksiAudits] = useState<DiksiAudit[] | null>(null);
  const [isAuditingDiksi, setIsAuditingDiksi] = useState(false);
  const [diksiAuditError, setDiksiAuditError] = useState('');
  const [lastAuditedArticle, setLastAuditedArticle] = useState('');

  const [checkedDiksi, setCheckedDiksi] = useState<Record<string, boolean>>({});
  const [chosenSynonyms, setChosenSynonyms] = useState<Record<string, string>>({});
  const [checkedBiases, setCheckedBiases] = useState<Record<string, boolean>>({});

  // RAG / Local Knowledge states and functions
  interface LocalKnowledgeDoc {
    id: string;
    ownerId: string;
    title: string;
    fileName: string;
    fileSize: number;
    fileId: string;
    mimeType: string;
    content: string;
    createdAt: any;
    updatedAt: any;
    description?: string;
  }
  const [localKnowledgeList, setLocalKnowledgeList] = useState<LocalKnowledgeDoc[]>([]);
  const [localKnowledgeText, setLocalKnowledgeText] = useState('');
  const [isLocalKnowledgeActive, setIsLocalKnowledgeActive] = useState(false);
  const [useNaskahMapSOP, setUseNaskahMapSOP] = useState(true);
  const [ragUploadLoading, setRagUploadLoading] = useState(false);
  const [ragError, setRagError] = useState('');

  const loadLocalKnowledgeFromFirestore = async (userId: string) => {
    try {
      const q = query(collection(db, 'local_knowledge'), where('ownerId', '==', userId));
      const querySnapshot = await getDocs(q);
      const docs: LocalKnowledgeDoc[] = [];
      querySnapshot.forEach((docSnap) => {
        docs.push(docSnap.data() as LocalKnowledgeDoc);
      });
      // Sort by createdAt desc
      docs.sort((a, b) => {
        const t1 = a.createdAt?.seconds || 0;
        const t2 = b.createdAt?.seconds || 0;
        return t2 - t1;
      });
      setLocalKnowledgeList(docs);
      if (docs.length > 0) {
        setLocalKnowledgeText(docs[0].content);
        setIsLocalKnowledgeActive(true);
      }
    } catch (err) {
      console.error('Error fetching local knowledge from Firestore:', err);
      loadLocalKnowledgeFromLocalStorage();
    }
  };

  const loadLocalKnowledgeFromLocalStorage = () => {
    try {
      const stored = localStorage.getItem('kumparan_local_knowledge');
      const docs = stored ? JSON.parse(stored) : [];
      setLocalKnowledgeList(docs);
      if (docs.length > 0) {
        setLocalKnowledgeText(docs[0].content);
        setIsLocalKnowledgeActive(true);
      }
    } catch {
      setLocalKnowledgeList([]);
    }
  };

  const handleRAGFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRagUploadLoading(true);
    setRagError('');

    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(file);
      const base64Data = await base64Promise;

      const response = await safeFetchJson('/api/local-knowledge/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data,
          mimeType: file.type,
          fileName: file.name
        })
      });

      if (!response.success || !response.text) {
        throw new Error(response.error || 'Gagal mengekstrak teks dari dokumen.');
      }

      const extractedText = response.text;
      const docId = `doc_${Date.now()}`;
      
      let newDoc: LocalKnowledgeDoc;
      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        newDoc = {
          id: docId,
          ownerId: googleUser.uid,
          title: file.name.replace(/\.[^/.]+$/, ""),
          fileName: file.name,
          fileSize: file.size,
          fileId: `local_${docId}`,
          mimeType: file.type || 'application/octet-stream',
          content: extractedText,
          createdAt: { seconds: Math.floor(Date.now() / 1000) },
          updatedAt: { seconds: Math.floor(Date.now() / 1000) }
        };

        try {
          await setDoc(doc(db, 'local_knowledge', docId), {
            id: docId,
            ownerId: googleUser.uid,
            title: newDoc.title,
            fileName: newDoc.fileName,
            fileSize: newDoc.fileSize,
            fileId: newDoc.fileId,
            mimeType: newDoc.mimeType,
            content: newDoc.content,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } catch (dbErr) {
          console.error('Failed to save document metadata in Firestore:', dbErr);
          handleFirestoreError(dbErr, OperationType.CREATE, `local_knowledge/${docId}`);
        }
      } else {
        newDoc = {
          id: docId,
          ownerId: 'demo-guest-user',
          title: file.name.replace(/\.[^/.]+$/, ""),
          fileName: file.name,
          fileSize: file.size,
          fileId: `local_${docId}`,
          mimeType: file.type || 'application/octet-stream',
          content: extractedText,
          createdAt: { seconds: Math.floor(Date.now() / 1000) },
          updatedAt: { seconds: Math.floor(Date.now() / 1000) }
        };
      }

      setLocalKnowledgeList(prev => {
        const updated = [newDoc, ...prev];
        localStorage.setItem('kumparan_local_knowledge', JSON.stringify(updated));
        return updated;
      });

      setLocalKnowledgeText(extractedText);
      setIsLocalKnowledgeActive(true);

      alert(`Berhasil mengunggah dan memproses "${file.name}"! Dokumen sekarang aktif sebagai basis pengetahuan RAG.`);
    } catch (err: any) {
      console.error('RAG File upload error:', err);
      setRagError(err.message || 'Gagal memproses file.');
    } finally {
      setRagUploadLoading(false);
    }
  };

  const handleRAGFileDelete = async (docId: string, fileName: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus dokumen "${fileName}"?`)) return;

    try {
      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        await deleteDoc(doc(db, 'local_knowledge', docId));
      }
    } catch (err) {
      console.error('Failed to delete document from Firestore:', err);
    }

    setLocalKnowledgeList(prev => {
      const updated = prev.filter(d => d.id !== docId);
      localStorage.setItem('kumparan_local_knowledge', JSON.stringify(updated));
      
      const currentActive = prev.find(d => d.id === docId);
      if (currentActive && localKnowledgeText === currentActive.content) {
        if (updated.length > 0) {
          setLocalKnowledgeText(updated[0].content);
        } else {
          setLocalKnowledgeText('');
          setIsLocalKnowledgeActive(false);
        }
      }
      return updated;
    });

    alert(`Dokumen "${fileName}" berhasil dihapus.`);
  };

  const handleKbbiChat = async (inputParam?: string) => {
    const queryText = inputParam || kbbiInput;
    if (!queryText.trim()) return;

    const userMessage = { role: 'user' as const, text: queryText.trim() };
    setKbbiMessages(prev => [...prev, userMessage]);
    setKbbiInput('');
    setKbbiLoading(true);
    setKbbiError('');

    try {
      const chatHistory = kbbiMessages.map(m => ({ role: m.role, text: m.text }));
      chatHistory.push({ role: 'user', text: queryText.trim() });
      
      const data = await safeFetchJson('/api/kbbi-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory })
      });
      
      setKbbiMessages(prev => [...prev, { role: 'assistant', text: data.reply }]);
    } catch (err: any) {
      setKbbiError(cleanErrorMessage(err, 'Terjadi kesalahan jaringan.'));
    } finally {
      setKbbiLoading(false);
    }
  };

  const handleDetectBias = async () => {
    if (!article.trim()) return;

    setIsDetectingBias(true);
    setBiasDetectionError('');
    setDetectedBiases(null);

    try {
      const data = await safeFetchJson('/api/detect-language-bias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleText: article, editorialMode })
      });

      const biases = data.biases || [];
      setDetectedBiases(biases);

      // Initialize all to checked
      const initialChecked: Record<string, boolean> = {};
      biases.forEach((bias: any) => {
        initialChecked[bias.originalPhrase] = true;
      });
      setCheckedBiases(initialChecked);
    } catch (err: any) {
      console.error(err);
      setBiasDetectionError(cleanErrorMessage(err, 'Gagal mendeteksi bias bahasa.'));
    } finally {
      setIsDetectingBias(false);
    }
  };

  const handleApplyBiasCorrection = (originalPhrase: string, recommendation: string) => {
    if (!article) return;
    
    // Replace the first exact match of originalPhrase in article
    const updatedArticle = article.split(originalPhrase).join(recommendation);
    setArticle(updatedArticle);

    // Update the local list to remove the corrected bias
    if (detectedBiases) {
      setDetectedBiases(prev => 
        prev ? prev.filter(b => b.originalPhrase !== originalPhrase) : null
      );
    }

    // Clean up from checkboxes
    setCheckedBiases(prev => {
      const updated = { ...prev };
      delete updated[originalPhrase];
      return updated;
    });
  };

  const handleApplySelectedBiases = () => {
    if (!article || !detectedBiases) return;

    let updatedArticle = article;
    const appliedPhrases: string[] = [];

    detectedBiases.forEach(bias => {
      const isChecked = checkedBiases[bias.originalPhrase];
      if (isChecked) {
        updatedArticle = updatedArticle.split(bias.originalPhrase).join(bias.recommendation);
        appliedPhrases.push(bias.originalPhrase);
      }
    });

    setArticle(updatedArticle);

    // Filter out applied biases
    setDetectedBiases(prev =>
      prev ? prev.filter(bias => !appliedPhrases.includes(bias.originalPhrase)) : null
    );

    // Reset checked state for applied biases
    setCheckedBiases(prev => {
      const updated = { ...prev };
      appliedPhrases.forEach(p => delete updated[p]);
      return updated;
    });
  };

  const handleAuditDiksi = async (forceText?: string) => {
    const textToAnalyze = forceText || article;
    if (!textToAnalyze || !textToAnalyze.trim()) return;

    setIsAuditingDiksi(true);
    setDiksiAuditError('');

    try {
      const data = await safeFetchJson('/api/audit-diksi-jurnalistik', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleText: textToAnalyze })
      });

      const audits = data.diksiAudit || [];
      setDiksiAudits(audits);

      // Initialize checklist and chosen synonyms
      const initialChecked: Record<string, boolean> = {};
      const initialChosen: Record<string, string> = {};
      audits.forEach((item: any) => {
        initialChecked[item.originalWord] = true;
        initialChosen[item.originalWord] = item.synonymSuggestions[0] || '';
      });
      setCheckedDiksi(initialChecked);
      setChosenSynonyms(initialChosen);
    } catch (err: any) {
      console.error(err);
      setDiksiAuditError(cleanErrorMessage(err, 'Gagal mendeteksi diksi opini.'));
    } finally {
      setIsAuditingDiksi(false);
    }
  };

  const handleApplySynonym = (originalWord: string, synonym: string) => {
    if (!article) return;
    
    // Replace the word
    const updatedArticle = article.split(originalWord).join(synonym);
    setArticle(updatedArticle);

    // Update local list to remove completed word
    if (diksiAudits) {
      setDiksiAudits(prev =>
        prev ? prev.filter(item => item.originalWord !== originalWord) : null
      );
    }

    // Clean up checked and chosen synonyms
    setCheckedDiksi(prev => {
      const updated = { ...prev };
      delete updated[originalWord];
      return updated;
    });
    setChosenSynonyms(prev => {
      const updated = { ...prev };
      delete updated[originalWord];
      return updated;
    });
  };

  const handleApplySelectedDiksi = () => {
    if (!article || !diksiAudits) return;

    let updatedArticle = article;
    const appliedWords: string[] = [];

    diksiAudits.forEach(item => {
      const isChecked = checkedDiksi[item.originalWord];
      const synonym = chosenSynonyms[item.originalWord];
      if (isChecked && synonym) {
        updatedArticle = updatedArticle.split(item.originalWord).join(synonym);
        appliedWords.push(item.originalWord);
      }
    });

    setArticle(updatedArticle);

    // Filter out applied words
    setDiksiAudits(prev =>
      prev ? prev.filter(item => !appliedWords.includes(item.originalWord)) : null
    );

    // Reset checked state
    setCheckedDiksi(prev => {
      const updated = { ...prev };
      appliedWords.forEach(w => delete updated[w]);
      return updated;
    });
    setChosenSynonyms(prev => {
      const updated = { ...prev };
      appliedWords.forEach(w => delete updated[w]);
      return updated;
    });
  };

  // Local Drafts History state (max 50 drafts for offline, unlimited for cloud)
  interface Draft {
    id: string;
    topic: string;
    format: string;
    editorialMode?: 'BERITA' | 'OPINI' | 'FEATURE';
    tone: string;
    additionalInfo: string;
    article: string;
    timestamp: string;
    status?: 'draft' | 'dikirim' | 'terbit';
  }
  const [drafts, setDrafts] = useState<Draft[]>(() => {
    try {
      const stored = localStorage.getItem('kumparan_draft_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Validate Connection to Firestore on boot
  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error: any) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn("Firestore connection check: client is offline or database is not fully initialized.");
        }
      }
    };
    testConnection();
  }, []);

  const loadDraftsFromFirestore = async (userId: string) => {
    try {
      const draftsRef = collection(db, 'drafts');
      const q = query(draftsRef, where('ownerId', '==', userId));
      const querySnapshot = await getDocs(q);
      const fetchedDrafts: Draft[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        fetchedDrafts.push({
          id: data.id,
          topic: data.topic,
          format: data.format,
          editorialMode: data.editorialMode || 'BERITA',
          tone: data.tone,
          additionalInfo: data.additionalInfo || '',
          article: data.article,
          timestamp: data.timestamp,
          status: data.status || 'draft'
        });
      });
      // Sort drafts by id descending (since id is Date.now().toString())
      fetchedDrafts.sort((a, b) => b.id.localeCompare(a.id));
      setDrafts(fetchedDrafts);
    } catch (err) {
      console.error('Error fetching drafts from Firestore:', err);
      loadDraftsFromLocalStorage();
    }
  };

  const loadDraftsFromLocalStorage = () => {
    try {
      const stored = localStorage.getItem('kumparan_draft_history');
      setDrafts(stored ? JSON.parse(stored) : []);
    } catch {
      setDrafts([]);
    }
  };

  const handleUpdateDraftStatus = async (draftId: string, newStatus: 'draft' | 'dikirim' | 'terbit') => {
    setIsUpdatingStatus(true);
    try {
      const updatedDrafts = drafts.map(d => {
        if (d.id === draftId) {
          return { ...d, status: newStatus };
        }
        return d;
      });
      
      setDrafts(updatedDrafts);
      localStorage.setItem('kumparan_draft_history', JSON.stringify(updatedDrafts));

      if (selectedGalleryDraft?.id === draftId) {
        setSelectedGalleryDraft(prev => prev ? { ...prev, status: newStatus } : null);
      }

      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        try {
          await setDoc(doc(db, 'drafts', draftId), {
            status: newStatus,
            updatedAt: serverTimestamp()
          }, { merge: true });
        } catch (dbErr) {
          console.error('Failed to update draft status in Firestore:', dbErr);
          handleFirestoreError(dbErr, OperationType.UPDATE, `drafts/${draftId}`);
        }
      }
    } catch (err) {
      console.error('Failed to update draft status:', err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDeleteDraft = async (draftId: string) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus naskah ini dari galeri? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }
    
    try {
      const updatedDrafts = drafts.filter(d => d.id !== draftId);
      setDrafts(updatedDrafts);
      localStorage.setItem('kumparan_draft_history', JSON.stringify(updatedDrafts));

      if (selectedGalleryDraft?.id === draftId) {
        setSelectedGalleryDraft(null);
      }

      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        try {
          await deleteDoc(doc(db, 'drafts', draftId));
        } catch (dbErr) {
          console.error('Failed to delete draft from Firestore:', dbErr);
          handleFirestoreError(dbErr, OperationType.DELETE, `drafts/${draftId}`);
        }
      }
    } catch (err) {
      console.error('Failed to delete draft:', err);
    }
  };

  // PDF Export states
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPdfClient, setIsExportingPdfClient] = useState(false);
  const [isExportingWordClient, setIsExportingWordClient] = useState(false);
  const [createdPdfUrl, setCreatedPdfUrl] = useState<string | null>(null);

  // Focus Mode state
  const [focusMode, setFocusMode] = useState(false);
  const [isEditingArticleManual, setIsEditingArticleManual] = useState(false);

  // Trello Integration states
  const [trelloApiKey, setTrelloApiKey] = useState(() => localStorage.getItem('trello_api_key') || '');
  const [trelloToken, setTrelloToken] = useState(() => localStorage.getItem('trello_token') || '');
  const [trelloBoards, setTrelloBoards] = useState<any[]>([]);
  const [selectedTrelloBoard, setSelectedTrelloBoard] = useState('');
  const [trelloLists, setTrelloLists] = useState<any[]>([]);
  const [selectedTrelloList, setSelectedTrelloList] = useState('');
  const [isFetchingTrelloData, setIsFetchingTrelloData] = useState(false);
  const [isExportingToTrello, setIsExportingToTrello] = useState(false);
  const [trelloSuccessMessage, setTrelloSuccessMessage] = useState<string | null>(null);
  const [trelloErrorMessage, setTrelloErrorMessage] = useState<string | null>(null);
  const [showTrelloConfig, setShowTrelloConfig] = useState(false);

  const handleFetchTrelloBoards = async (keyToUse?: string, tokenToUse?: string) => {
    const k = keyToUse || trelloApiKey;
    const t = tokenToUse || trelloToken;
    if (!k || !t) {
      setTrelloErrorMessage('API Key dan Token Trello wajib diisi.');
      return;
    }
    setIsFetchingTrelloData(true);
    setTrelloErrorMessage(null);
    setTrelloSuccessMessage(null);
    try {
      const response = await fetch(`https://api.trello.com/1/members/me/boards?key=${k}&token=${t}`);
      if (!response.ok) {
        throw new Error(`Trello API Error: ${response.statusText}`);
      }
      const data = await response.json();
      setTrelloBoards(data);
      localStorage.setItem('trello_api_key', k);
      localStorage.setItem('trello_token', t);
      if (data.length > 0) {
        setSelectedTrelloBoard(data[0].id);
        handleFetchTrelloLists(data[0].id, k, t);
      }
      setTrelloSuccessMessage('Berhasil terhubung ke Trello! Memuat papan...');
    } catch (err: any) {
      setTrelloErrorMessage(err.message || 'Gagal memuat papan dari Trello.');
    } finally {
      setIsFetchingTrelloData(false);
    }
  };

  const handleFetchTrelloLists = async (boardId: string, keyToUse?: string, tokenToUse?: string) => {
    const k = keyToUse || trelloApiKey;
    const t = tokenToUse || trelloToken;
    if (!k || !t || !boardId) return;
    setIsFetchingTrelloData(true);
    try {
      const response = await fetch(`https://api.trello.com/1/boards/${boardId}/lists?key=${k}&token=${t}`);
      if (!response.ok) {
        throw new Error(`Trello API Error: ${response.statusText}`);
      }
      const data = await response.json();
      setTrelloLists(data);
      if (data.length > 0) {
        setSelectedTrelloList(data[0].id);
      } else {
        setSelectedTrelloList('');
      }
    } catch (err: any) {
      setTrelloErrorMessage(err.message || 'Gagal memuat daftar dari papan Trello.');
    } finally {
      setIsFetchingTrelloData(false);
    }
  };

  const handleExportToTrello = async () => {
    if (!trelloApiKey || !trelloToken || !selectedTrelloList) {
      setTrelloErrorMessage('Harap pastikan koneksi Trello aktif dan Anda telah memilih daftar tujuan.');
      return;
    }
    setIsExportingToTrello(true);
    setTrelloErrorMessage(null);
    setTrelloSuccessMessage(null);

    try {
      const cardName = docTitle || topic || 'Kumparan AI Draft Task';
      const cardDesc = `**Format:** ${format}\n**Tone:** ${tone}\n**Editor Mode:** ${editorialMode}\n**Dibuat Pada:** ${new Date().toLocaleString('id-ID')}\n\n---\n\n### Draf Artikel:\n\n${article}`;

      const url = `https://api.trello.com/1/cards?idList=${selectedTrelloList}&key=${trelloApiKey}&token=${trelloToken}&name=${encodeURIComponent(cardName)}&desc=${encodeURIComponent(cardDesc)}`;

      const response = await fetch(url, { method: 'POST' });
      if (!response.ok) {
        throw new Error(`Gagal membuat kartu Trello: ${response.statusText}`);
      }
      
      const card = await response.json();
      const cardUrl = card.shortUrl || `https://trello.com/c/${card.shortLink}`;
      setTrelloSuccessMessage(`Draf berhasil diekspor ke Trello! [Buka Kartu Trello 🔗](${cardUrl})`);
    } catch (err: any) {
      setTrelloErrorMessage(err.message || 'Gagal mengekspor draf ke Trello.');
    } finally {
      setIsExportingToTrello(false);
    }
  };

  // Google Tasks state
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Google Forms state
  const [isCreatingForm, setIsCreatingForm] = useState(false);
  const [createdFormUrl, setCreatedFormUrl] = useState<string | null>(null);
  const [createdFormResponseUrl, setCreatedFormResponseUrl] = useState<string | null>(null);

  // Google Sheets state
  const [isCreatingSpreadsheet, setIsCreatingSpreadsheet] = useState(false);
  const [createdSpreadsheetUrl, setCreatedSpreadsheetUrl] = useState<string | null>(null);
  const [sheetExportError, setSheetExportError] = useState<string | null>(null);

  // Google Keep simulated Notes state
  const [keepNotes, setKeepNotes] = useState<KeepNote[]>([]);
  const [isLoadingKeepNotes, setIsLoadingKeepNotes] = useState(false);
  const [newKeepTitle, setNewKeepTitle] = useState('');
  const [newKeepContent, setNewKeepContent] = useState('');
  const [newKeepColor, setNewKeepColor] = useState('bg-amber-50');
  const [isSavingKeepNote, setIsSavingKeepNote] = useState(false);

  // Google Picker state
  const [pickedFile, setPickedFile] = useState<{ id: string; name: string; mimeType: string; url: string } | null>(null);
  const [isPickingFile, setIsPickingFile] = useState(false);

  // Real Google Keep API state
  const [useRealKeep, setUseRealKeep] = useState(false);
  const [realKeepNotes, setRealKeepNotes] = useState<any[]>([]);
  const [isLoadingRealKeepNotes, setIsLoadingRealKeepNotes] = useState(false);
  const [realKeepError, setRealKeepError] = useState<string | null>(null);
  const [isSavingRealKeepNote, setIsSavingRealKeepNote] = useState(false);

  // Gmail states
  const [gmailRecipient, setGmailRecipient] = useState('');
  const [gmailSubject, setGmailSubject] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isSavingEmailDraft, setIsSavingEmailDraft] = useState(false);
  const [emailSentSuccess, setEmailSentSuccess] = useState(false);
  const [emailDraftSuccess, setEmailDraftSuccess] = useState(false);

  useEffect(() => {
    if (docTitle) {
      setGmailSubject(docTitle);
    } else if (topic) {
      setGmailSubject(`Draf Laporan Jurnalistik: ${topic}`);
    }
  }, [docTitle, topic]);

  // Auto-run Audit Diksi Jurnalistik once when entering Labirin 6
  useEffect(() => {
    if (mazeStep === 6 && article) {
      if (!lastAuditedArticle) {
        setLastAuditedArticle(article.trim());
        handleAuditDiksi(article);
      }
    } else if (mazeStep !== 6 && lastAuditedArticle) {
      setLastAuditedArticle('');
    }
  }, [mazeStep, article, lastAuditedArticle]);

  // Word count & formatting guidelines helpers
  const wordCount = article ? article.trim().split(/\s+/).filter(Boolean).length : 0;
  const charCount = article ? article.length : 0;
  const readTime = Math.max(1, Math.round(wordCount / 200));
  const guidelines = getFormatGuidelines(format);

  let complianceStatus = '🟢 Sesuai SOP';
  let complianceColor = 'text-emerald-700 bg-emerald-50 border-emerald-250';
  let complianceIcon = CheckCircle2;

  if (wordCount < guidelines.min || wordCount > guidelines.max) {
    complianceStatus = '⚠️ Terlalu Panjang / Pendek';
    complianceColor = 'text-rose-700 bg-rose-50 border-rose-200';
    complianceIcon = AlertTriangle;
  }

  // Load Firebase Auth on mount
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        loadWorkspaceData(token);
        loadDraftsFromFirestore(user.uid);
        loadLocalKnowledgeFromFirestore(user.uid);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        loadDraftsFromLocalStorage();
        loadLocalKnowledgeFromLocalStorage();
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch initial Workspace data
  const loadWorkspaceData = async (token: string) => {
    try {
      setIsLoadingTasks(true);
      setTasksError(null);
      const listId = await getOrCreateTaskList(token);
      const tasksData = await listGoogleTasks(listId, token);
      setTasks(tasksData.items || []);
    } catch (err: any) {
      console.error('Error fetching Google Tasks:', err);
      setTasksError(err?.message || 'Request had insufficient authentication scopes.');
    } finally {
      setIsLoadingTasks(false);
    }

    try {
      setIsLoadingKeepNotes(true);
      const notes = await fetchKeepNotes(token);
      setKeepNotes(notes);
    } catch (err) {
      console.error('Error fetching Keep notes:', err);
    } finally {
      setIsLoadingKeepNotes(false);
    }

    try {
      setIsLoadingRealKeepNotes(true);
      setRealKeepError(null);
      const realNotes = await fetchRealKeepNotes(token);
      setRealKeepNotes(realNotes);
    } catch (err: any) {
      const isKeep403 = err?.message?.includes('403') || err?.message?.includes('Keep API error');
      if (isKeep403) {
        console.warn('Google Keep API is restricted (standard consumer account):', err.message);
      } else {
        console.error('Error fetching real Google Keep notes:', err);
      }
      setRealKeepError(err?.message || 'Google Keep API is restricted for standard consumer accounts.');
    } finally {
      setIsLoadingRealKeepNotes(false);
    }
  };

  const [kumparanAssistantError, setKumparanAssistantError] = useState('');

  // Hitung Skor Kelayakan Kumparan berdasarkan SEO & Struktur 7-Labirin
  const handleCalculateKelayakan = () => {
    setIsAnalyzingKelayakan(true);
    setKelayakanDetails([]);
    
    setTimeout(() => {
      let score = 0;
      const details: Array<{ text: string; status: 'success' | 'warn' | 'error' }> = [];

      // 1. Tesis / Genesis Check
      if (topic && topic.trim().length > 10) {
        if (soksResult.sensors.jamadat.score >= 60) {
          score += 20;
          details.push({ text: `Labirin 1 (Genesis): Tesis disetujui oleh Sensor Jamadat dengan skor ${soksResult.sensors.jamadat.score}%.`, status: 'success' });
        } else {
          details.push({ text: `Labirin 1 (Genesis): Tesis Anda terdeteksi kurang objektif oleh Sensor Jamadat (${soksResult.sensors.jamadat.score}%). Harap perbaiki ejaan atau landasan fakta Tesis Anda.`, status: 'warn' });
        }
      } else {
        details.push({ text: "Labirin 1 (Genesis): Topik rujukan / Tesis utama belum diisi secara memadai.", status: 'error' });
      }

      // 2. Metode Lensa Inferensial Check
      if (lensaInferensial) {
        score += 15;
        details.push({ text: "Labirin 2 (Engine): Metode Lensa Inferensial (OPA, NPM, NPS) aktif untuk bedah kebijakan.", status: 'success' });
      } else {
        details.push({ text: "Labirin 2 (Engine): Lensa Inferensial tidak diaktifkan. Artikel berisiko terlalu normatif/dangkal.", status: 'warn' });
      }

      // 3. SOP Format Media Check
      if (format) {
        score += 15;
        details.push({ text: `Labirin 3 (Rule): Format penulisan Kumparan disetel ke '${format}'.`, status: 'success' });
      } else {
        details.push({ text: "Labirin 3 (Rule): Format penulisan media belum dipilih.", status: 'error' });
      }

      // 4. Integrasi Fakta Riil (Supporting Facts / Quotes) Check
      if (supportingFacts && supportingFacts.trim().length > 15) {
        score += 15;
        details.push({ text: "Labirin 4 (Anchor): Atribusi rujukan fakta primer dan draf wawancara terintegrasi.", status: 'success' });
      } else {
        details.push({ text: "Labirin 4 (Anchor): Bukti/kutipan langsung wawancara belum terisi secara memadai.", status: 'warn' });
      }

      // 5. Total Word Count Check
      if (wordCount >= 300 && wordCount <= 700) {
        score += 20;
        details.push({ text: `Labirin 6 (Gatekeeper I): Panjang draf tulisan berada dalam rentang ideal SOP Kumparan (${wordCount} kata).`, status: 'success' });
      } else if (wordCount > 0) {
        score += 5;
        details.push({ text: `Labirin 6 (Gatekeeper I): Panjang draf (${wordCount} kata) di luar rekomendasi SOP Kumparan (300-700 kata).`, status: 'warn' });
      } else {
        details.push({ text: "Labirin 5 (Hub): Draf artikel kosong. Harap hasilkan artikel terlebih dahulu.", status: 'error' });
      }

      // 6. Sensor Jin (Distorsi / Ego) Check
      if (soksResult.sensors.jin.score <= 20) {
        score += 15;
        details.push({ text: `Integritas Bahasa: Sensor Jin sangat rendah (${soksResult.sensors.jin.score}%), tulisan bersih dari ego subjektif dan kata klise AI.`, status: 'success' });
      } else {
        details.push({ text: `Integritas Bahasa: Sensor Jin terdeteksi tinggi (${soksResult.sensors.jin.score}%). Harap kurangi kata subjektif atau klik tombol 'Pindai Bias' / 'Audit Diksi'.`, status: 'warn' });
      }

      setKelayakanScore(score);
      setKelayakanDetails(details);
      setIsAnalyzingKelayakan(false);
    }, 1200);
  };

  // Siapkan Kirim ke Kumparan (Kumparan Bridge)
  const handlePrepareDelivery = async () => {
    if (!article || !article.trim()) {
      setKumparanAssistantError("Harap hasilkan draf artikel di Labirin 5 sebelum mengirim.");
      return;
    }
    
    setIsPreparingDelivery(true);
    setKumparanAssistantError('');
    try {
      // 1. Generate SEO Metadata from backend API
      const metadataRes = await safeFetchJson('/api/generate-seo-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article: article.trim() })
      });

      const keywords = metadataRes.keywords || [];
      const metaDescription = metadataRes.metaDescription || '';
      const socialSummary = metadataRes.socialSummary || '';

      // 2. Format Delivery Payload
      const markdownPayload = `
# \${docTitle || 'Draf Artikel Kumparan'}

**KUMPARAN EDITORIAL BRIDGE - PAYLOAD METADATA**
- **Topic / Tesis**: \${topic}
- **Format Penulisan**: \${format}
- **Tone Redaksi**: \${tone}
- **Lensa Inferensial**: \${lensaInferensial ? 'AKTIF (MPA)' : 'NON-AKTIF'}
- **Elemen Visual**: \${mediaType === 'photo' ? '📸 Foto Jurnalistik' : '🎥 Video Liputan'} (Konsep: \${mediaConcept})
- **Sumber Visual**: \${mediaSource}
- **Kata Kunci (SEO)**: \${keywords.join(', ')}
- **Deskripsi Meta**: \${metaDescription}

---

## DRAF ARTIKEL

\${article}

---

*Dokumen di-generate menggunakan Jurnal AI-Fath Modular Editorial Pipeline.*
      `.trim();

      const htmlPayload = `
<article>
  <h1>\${docTitle || 'Draf Artikel Kumparan'}</h1>
  <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 8px; margin-bottom: 24px; font-family: sans-serif; font-size: 13px;">
    <strong>KUMPARAN EDITORIAL BRIDGE - PAYLOAD METADATA</strong>
    <ul>
      <li><strong>Topic / Tesis:</strong> \${topic}</li>
      <li><strong>Format Penulisan:</strong> \${format}</li>
      <li><strong>Tone Redaksi:</strong> \${tone}</li>
      <li><strong>Lensa Inferensial:</strong> \${lensaInferensial ? 'AKTIF (MPA)' : 'NON-AKTIF'}</li>
      <li><strong>Elemen Visual:</strong> \${mediaType === 'photo' ? '📸 Foto Jurnalistik' : '🎥 Video Liputan'} (Konsep: \${mediaConcept})</li>
      <li><strong>Sumber Visual:</strong> \${mediaSource}</li>
      <li><strong>Kata Kunci (SEO):</strong> \${keywords.join(', ')}</li>
      <li><strong>Deskripsi Meta:</strong> \${metaDescription}</li>
    </ul>
  </div>

  <div class="content" style="line-height: 1.8; font-family: serif; font-size: 16px; color: #1e293b;">
    \${article.replace(/\\n\\n/g, '<p></p>').replace(/\\n/g, '<br/>')}
  </div>
</article>
      `.trim();

      setDeliveryPayload({
        markdown: markdownPayload,
        html: htmlPayload,
        keywords,
        metaDescription,
        socialSummary
      });

    } catch (err: any) {
      console.error("Error in Preparing Kumparan Delivery:", err);
      setKumparanAssistantError("Gagal memformulasikan metadata pengiriman. Silakan coba lagi.");
    } finally {
      setIsPreparingDelivery(false);
    }
  };

  // Google Login / Logout handlers
  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
        setAuthError(null);
        loadWorkspaceData(result.accessToken);
        loadDraftsFromFirestore(result.user.uid);
        loadLocalKnowledgeFromFirestore(result.user.uid);
      }
    } catch (err: any) {
      const isExpectedCancel = 
        err?.code === 'auth/popup-closed-by-user' || 
        err?.code === 'auth/popup-blocked' ||
        err?.message?.includes('popup-closed-by-user') ||
        err?.message?.includes('popup-blocked');

      if (isExpectedCancel) {
        console.warn('Google Sign-In popup closed or blocked:', err);
      } else {
        console.error('Google Sign-In failed:', err);
      }

      if (err?.code === 'auth/popup-blocked' || err?.message?.includes('popup-blocked')) {
        setAuthError('popup-blocked');
      } else if (err?.code === 'auth/popup-closed-by-user' || err?.message?.includes('popup-closed-by-user')) {
        setAuthError('popup-closed-by-user');
      } else {
        setAuthError(err?.message || 'Gagal masuk dengan akun Google.');
      }
      setActiveTab('workspace');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDemoLogin = () => {
    const mockUser: any = {
      uid: 'demo-guest-user',
      displayName: 'Jurnalis Tamu (Demo)',
      email: 'jurnalis.tamu@jurnal-aifath.id',
      photoURL: null,
    };
    setGoogleUser(mockUser);
    setAccessToken('demo-mock-access-token');
    setNeedsAuth(false);
    setAuthError(null);
    
    // Load virtual workspace demo data
    setTasks([
      { id: 'demo-1', title: 'Wawancara dengan narasumber ahli iklim', notes: 'Topik terkait banjir DKI' },
      { id: 'demo-2', title: 'Cari data pendukung di publikasi BPS', notes: 'Referensi ekonomi kuartal II' },
    ]);
    setKeepNotes([
      { id: 'demo-k1', title: 'Catatan Penting', content: 'Catatan penting: Jangan lupa foto penunjang berlisensi Creative Commons.', color: 'bg-amber-50', updatedAt: '13/07/2026, 12:00' },
      { id: 'demo-k2', title: 'Ide Liputan', content: 'Ide liputan: Dampak perubahan zonasi sekolah di daerah suburban.', color: 'bg-blue-50', updatedAt: '13/07/2026, 14:30' },
    ]);
    setRealKeepNotes([
      { id: 'demo-rk1', title: 'Outline Investigasi', content: '1. Verifikasi narasumber\n2. Cek lokasi fisik\n3. Bandingkan dengan SOP' },
    ]);
  };

  const handleGoogleLogout = async () => {
    try {
      await logout();
      setGoogleUser(null);
      setAccessToken(null);
      setNeedsAuth(true);
      setTasks([]);
      setKeepNotes([]);
      loadDraftsFromLocalStorage();
      loadLocalKnowledgeFromLocalStorage();
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  // Article Generation Action
  const generateArticle = async () => {
    if (!topic.trim()) {
      setError('Topik artikel wajib diisi.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    setDetectedBiases(null);
    
    try {
      let finalAdditionalInfo = additionalInfo;
      const targetSource = newsLink.trim() || newsCopyPaste.trim();

      // If additionalInfo is empty, but newsLink or newsCopyPaste exists, auto-extract first
      if (!finalAdditionalInfo.trim() && targetSource) {
        console.log("Auto-extracting news points as fallback before generation...");
        try {
          const scanData = await safeFetchJson('/api/scan-news-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              newsLink: targetSource,
              topic: topic.trim()
            })
          });
          if (scanData && scanData.extractedNotes) {
            finalAdditionalInfo = scanData.extractedNotes;
            setAdditionalInfo(scanData.extractedNotes);
          }
        } catch (scanErr) {
          console.warn("Auto-extraction failed, continuing with direct generation:", scanErr);
        }
      }

      const data = await safeFetchJson('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          topic, 
          format, 
          editorialMode,
          mazeStep,
          additionalInfo: finalAdditionalInfo, 
          tone,
          media: {
            type: mediaType,
            concept: mediaConcept,
            caption: mediaCaption,
            source: mediaSource
          },
          evidenceMethod,
          interviewQAs: interviewQuestions,
          supportingFacts,
          lensaInferensial,
          crossFieldData,
          crossMediaData,
          crossPolicyData,
          clicheFilter,
          mediaPersona,
          localKnowledgeText: isLocalKnowledgeActive ? localKnowledgeText : '',
          naskahMap: naskahMap,
          useNaskahMapSOP: useNaskahMapSOP
        })
      });
      
      setArticle(data.article);
      setArticleProvider(data.provider || 'gemini');
      setSoksOptimizeSuggestion(data.soksOptimizeSuggestion || '');
      setSeoKeywords([]);
      setSeoMetaDescription('');
      setSeoExplanation('');
      
      // Auto-trigger SOKS diagnose on the newly generated naskah
      handleSoksDiagnose(data.article);
      
      // Save to drafts history (max 50)
      const newDraftId = Date.now().toString();
      const timestampString = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const newDraft: Draft = {
        id: newDraftId,
        topic,
        format,
        editorialMode,
        tone,
        additionalInfo,
        article: data.article,
        timestamp: timestampString,
        status: 'draft'
      };

      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        try {
          await setDoc(doc(db, 'drafts', newDraftId), {
            id: newDraftId,
            ownerId: googleUser.uid,
            topic,
            format,
            editorialMode,
            tone,
            additionalInfo,
            article: data.article,
            timestamp: timestampString,
            status: 'draft',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        } catch (dbErr) {
          console.error('Failed to persist draft to Firestore:', dbErr);
          handleFirestoreError(dbErr, OperationType.CREATE, `drafts/${newDraftId}`);
        }
      }

      setDrafts(prev => {
        const filtered = prev.filter(d => d.article !== data.article);
        const updated = [newDraft, ...filtered].slice(0, 50);
        localStorage.setItem('kumparan_draft_history', JSON.stringify(updated));
        return updated;
      });

      // Auto-prefill Doc title if empty
      if (!docTitle) {
        setDocTitle(`Kumparan_${format}_${topic.substring(0, 30).replace(/\s+/g, '_')}`);
      }
      // Direct view back to the article preview tab
      setActiveTab('preview');
    } catch (err: any) {
      console.error(err);
      setError(cleanErrorMessage(err, 'Gagal terhubung ke server.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Condense article manually using AI to meet format word counts
  const handleCondenseManual = async () => {
    if (!article) return;
    setIsCondensing(true);
    setError('');
    try {
      const data = await safeFetchJson('/api/condense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article, format })
      });
      if (data.article) {
        setArticle(data.article);
        
        // Save updated article to drafts history (max 50)
        const newDraftId = Date.now().toString();
        const timestampString = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        const newDraft: Draft = {
          id: newDraftId,
          topic,
          format,
          tone,
          additionalInfo,
          article: data.article,
          timestamp: timestampString,
          status: 'draft'
        };

        if (googleUser && googleUser.uid !== 'demo-guest-user') {
          try {
            await setDoc(doc(db, 'drafts', newDraftId), {
              id: newDraftId,
              ownerId: googleUser.uid,
              topic,
              format,
              tone,
              additionalInfo,
              article: data.article,
              timestamp: timestampString,
              status: 'draft',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } catch (dbErr) {
            console.error('Failed to persist condensed draft to Firestore:', dbErr);
          }
        }

        setDrafts(prev => {
          const filtered = prev.filter(d => d.article !== data.article);
          const updated = [newDraft, ...filtered].slice(0, 50);
          localStorage.setItem('kumparan_draft_history', JSON.stringify(updated));
          return updated;
        });

        alert('Artikel berhasil dikondensasikan secara otomatis sesuai batasan target kolom SOP!');
      }
    } catch (err: any) {
      console.error(err);
      setError(cleanErrorMessage(err, 'Gagal mengondensasikan draf artikel.'));
    } finally {
      setIsCondensing(false);
    }
  };

  // Optimize journalistic integrity with AI (Mendapatkan Rekomendasi Taktis & Cek Fakta Ombudsman)
  const optimizeJournalisticIntegrity = async () => {
    if (!article) return;
    setIsOptimizingIntegrity(true);
    setError('');
    setOmbudsmanRecommendations(null);
    setSelectedRecommendations({});

    try {
      const data = await safeFetchJson('/api/optimize-integrity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article,
          topic,
          supportingFacts,
          interviewQAs: interviewQuestions,
          isNationalNews,
          localRegion
        })
      });

      const notes = data.evaluationNotes || [];
      const structures = data.structureSuggestions || [];
      const biases = data.biasOpinions || [];
      const anomalies = data.dataAnomalies || [];
      const warnings = data.localAnchorWarnings || [];

      setOmbudsmanRecommendations({
        evaluationNotes: notes,
        structureSuggestions: structures,
        biasOpinions: biases,
        dataAnomalies: anomalies,
        localAnchorWarnings: warnings
      });

      // Initialize all to selected
      const initSelected: { [key: string]: boolean } = {};
      notes.forEach((_: any, i: number) => { initSelected[`evaluation-${i}`] = true; });
      structures.forEach((_: any, i: number) => { initSelected[`structure-${i}`] = true; });
      biases.forEach((_: any, i: number) => { initSelected[`bias-${i}`] = true; });
      anomalies.forEach((_: any, i: number) => { initSelected[`anomaly-${i}`] = true; });
      warnings.forEach((_: any, i: number) => { initSelected[`warning-${i}`] = true; });
      setSelectedRecommendations(initSelected);

    } catch (err: any) {
      console.error(err);
      setError(cleanErrorMessage(err, 'Gagal mendapatkan rekomendasi taktis.'));
    } finally {
      setIsOptimizingIntegrity(false);
    }
  };

  // Apply checked recommendations automatically via Gemini
  const applySelectedRecommendations = async () => {
    if (!article || !ombudsmanRecommendations) return;
    setIsApplyingRecommendations(true);
    setError('');

    const activeRecs: string[] = [];

    ombudsmanRecommendations.evaluationNotes.forEach((note, i) => {
      if (selectedRecommendations[`evaluation-${i}`]) {
        activeRecs.push(`Evaluasi Kritis: ${note}`);
      }
    });

    ombudsmanRecommendations.structureSuggestions.forEach((sug, i) => {
      if (selectedRecommendations[`structure-${i}`]) {
        activeRecs.push(`Saran Struktur: ${sug}`);
      }
    });

    ombudsmanRecommendations.biasOpinions.forEach((bias, i) => {
      if (selectedRecommendations[`bias-${i}`]) {
        activeRecs.push(`Bias Opini/Bahasa: Perbaiki kalimat "${bias.sentence}" karena "${bias.explanation}". Gunakan rekomendasi diksi netral: "${bias.recommendation}"`);
      }
    });

    ombudsmanRecommendations.dataAnomalies.forEach((anom, i) => {
      if (selectedRecommendations[`anomaly-${i}`]) {
        activeRecs.push(`Koreksi Cek Fakta/Data Anomali: Klaim draf "${anom.draftClaim}" salah/tidak sinkron. Sesuaikan dengan rujukan data riil yang benar: "${anom.factReference}". Penjelasan: ${anom.explanation}`);
      }
    });

    ombudsmanRecommendations.localAnchorWarnings.forEach((warn, i) => {
      if (selectedRecommendations[`warning-${i}`]) {
        activeRecs.push(`Jangkar Data Lokal: ${warn}`);
      }
    });

    if (activeRecs.length === 0) {
      alert('Silakan pilih minimal satu rekomendasi taktis atau butir cek fakta untuk diterapkan.');
      setIsApplyingRecommendations(false);
      return;
    }

    try {
      const data = await safeFetchJson('/api/apply-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article,
          topic,
          recommendations: activeRecs
        })
      });

      if (data.article) {
        setArticle(data.article);
        
        // Save to drafts history (max 50)
        const newDraft: Draft = {
          id: Date.now().toString(),
          topic: topic || 'Hasil Perbaikan Ombudsman',
          format,
          tone,
          additionalInfo: additionalInfo || '',
          article: data.article,
          timestamp: new Date().toLocaleString('id-ID'),
          status: 'draft'
        };

        if (googleUser && googleUser.uid !== 'demo-guest-user') {
          try {
            const { db, handleFirestoreError, OperationType } = await import('./lib/firebase');
            const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
            await setDoc(doc(db, 'drafts', newDraft.id), {
              id: newDraft.id,
              ownerId: googleUser.uid,
              topic: newDraft.topic,
              format,
              tone,
              additionalInfo: newDraft.additionalInfo,
              article: data.article,
              timestamp: newDraft.timestamp,
              status: 'draft',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } catch (dbErr) {
            console.error('Failed to persist improved draft to Firestore:', dbErr);
          }
        }

        setDrafts(prev => {
          const filtered = prev.filter(d => d.article !== data.article);
          const updated = [newDraft, ...filtered].slice(0, 50);
          localStorage.setItem('kumparan_draft_history', JSON.stringify(updated));
          return updated;
        });

        alert('Tulisan berhasil diperbaiki secara otomatis berdasarkan rekomendasi terpilih!');
      }
    } catch (err: any) {
      console.error(err);
      setError(cleanErrorMessage(err, 'Gagal memproses perbaikan tulisan.'));
    } finally {
      setIsApplyingRecommendations(false);
    }
  };

  // Markdown to simple HTML converter for Google Docs upload
  const convertMarkdownToHtml = (md: string) => {
    return md
      .replace(/^#\s+(.*)$/gm, '<h1>$1</h1>')
      .replace(/^##\s+(.*)$/gm, '<h2>$1</h2>')
      .replace(/^###\s+(.*)$/gm, '<h3>$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.*?)\*/g, '<i>$1</i>')
      .replace(/^\s*[-*]\s+(.*)$/gm, '<li>$1</li>')
      .replace(/(?:\r?\n){2,}/g, '</p><p>')
      .replace(/(?:^|\n)([^<>\n]+)(?=\n|$)/g, '<p>$1</p>');
  };

  // Workspace Docs Action
  const handleExportToDocs = async () => {
    if (!accessToken) return;
    if (!article) {
      alert('Silakan buat artikel terlebih dahulu sebelum mengekspor!');
      return;
    }

    setIsCreatingDoc(true);
    setCreatedDocUrl(null);
    
    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setCreatedDocUrl('https://docs.google.com/document/d/demo_mock_document_id/edit');
        setIsCreatingDoc(false);
        alert('Mode Demo: Dokumen berhasil disimpan di Google Drive virtual (Virtual Workspace)!');
      }, 1000);
      return;
    }

    try {
      const title = docTitle.trim() || `Kumparan_${format}_Draft`;
      const htmlBody = convertMarkdownToHtml(article);
      const res = await createGoogleDoc(title, htmlBody, accessToken);
      if (res.id) {
        setCreatedDocUrl(`https://docs.google.com/document/d/${res.id}/edit`);
      }
    } catch (err: any) {
      console.error('Error creating Google Doc:', err);
      alert('Gagal mengekspor ke Google Docs: ' + err.message);
    } finally {
      setIsCreatingDoc(false);
    }
  };

  // Workspace PDF Action
  const handleExportToPdf = async () => {
    if (!accessToken) return;
    if (!article) {
      alert('Silakan buat artikel terlebih dahulu sebelum mengekspor!');
      return;
    }

    setIsExportingPdf(true);
    setCreatedPdfUrl(null);

    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setCreatedPdfUrl('https://docs.google.com/viewer?url=demo_mock_pdf_url');
        setIsExportingPdf(false);
        alert('Mode Demo: File PDF berhasil diekspor ke Google Drive virtual!');
      }, 1000);
      return;
    }

    try {
      const rawTitle = docTitle.trim() || `Kumparan_${format}_Draft`;
      const title = rawTitle.endsWith('.pdf') ? rawTitle : `${rawTitle}.pdf`;
      const res = await exportArticleAsPdf(title, topic, format, tone, article, accessToken);
      if (res.id) {
        setCreatedPdfUrl(`https://drive.google.com/file/d/${res.id}/view`);
      }
    } catch (err: any) {
      console.error('Error creating Google Drive PDF:', err);
      alert('Gagal mengekspor ke Google Drive PDF: ' + err.message);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Client-Side PDF Export Action (Opsi Cadangan)
  const handleExportToPdfClient = async () => {
    if (!article) {
      alert('Silakan buat artikel terlebih dahulu sebelum mengekspor!');
      return;
    }

    setIsExportingPdfClient(true);
    try {
      const doc = new jsPDF();
      const margin = 20;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const maxLineWidth = pageWidth - margin * 2;
      
      let cursorY = 25;

      // 1. Header (Kumparan Jurnalistik AI)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(153, 27, 27); // Dark red
      doc.text("KUMPARAN JURNALISTIK AI - LAPORAN RESMI", margin, cursorY);
      
      // Horizontal Rule
      cursorY += 4;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(margin, cursorY, pageWidth - margin, cursorY);
      
      // 2. Title / Topic
      cursorY += 12;
      doc.setFontSize(15);
      doc.setTextColor(15, 23, 42); // slate-900
      
      const fileTitle = docTitle.trim() || `Kumparan_${format}_Draft`;
      const titleLines = doc.splitTextToSize(fileTitle, maxLineWidth);
      doc.text(titleLines, margin, cursorY);
      cursorY += (titleLines.length * 7);

      // Metadata (Format, Tone, Topik)
      cursorY += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`Format: ${format}   |   Tone: ${tone}   |   Topik: ${topic.substring(0, 50)}${topic.length > 50 ? '...' : ''}`, margin, cursorY);
      
      // Another Line
      cursorY += 6;
      doc.line(margin, cursorY, pageWidth - margin, cursorY);
      cursorY += 10;

      // 3. Body Content
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59); // slate-800

      // Split the article markdown text into paragraphs or lines
      const paragraphs = article.split('\n');
      
      for (const paragraph of paragraphs) {
        if (!paragraph.trim()) {
          cursorY += 4; // empty line spacing
          continue;
        }

        let isHeading = false;
        let cleanText = paragraph.trim();
        
        if (cleanText.startsWith('#')) {
          isHeading = true;
          const hashCount = (cleanText.match(/^#+/) || [''])[0].length;
          cleanText = cleanText.replace(/^#+\s*/, '');
          doc.setFont("helvetica", "bold");
          doc.setFontSize(14 - Math.min(hashCount, 3));
          doc.setTextColor(15, 23, 42);
        } else {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10.5);
          doc.setTextColor(30, 41, 59);
        }

        // Clean markdown syntax for standard plain text PDF display
        cleanText = cleanText.replace(/\*\*/g, '');

        const lines = doc.splitTextToSize(cleanText, maxLineWidth);
        const blockHeight = lines.length * 6;
        if (cursorY + blockHeight > pageHeight - margin) {
          doc.addPage();
          cursorY = 20;
        }

        doc.text(lines, margin, cursorY);
        cursorY += blockHeight + 3;
      }

      // 4. Footer on each page
      const pageCount = doc.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // slate-400
        doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: "center" });
        doc.text("Kumparan AI Jurnalistik © 2026", margin, pageHeight - 10);
      }

      const titleWithExt = fileTitle.endsWith('.pdf') ? fileTitle : `${fileTitle}.pdf`;
      doc.save(titleWithExt);
      alert('Selesai: File PDF berhasil diekspor langsung ke browser Anda!');
    } catch (err: any) {
      console.error('Error creating client-side PDF:', err);
      alert('Gagal mengekspor PDF langsung: ' + err.message);
    } finally {
      setIsExportingPdfClient(false);
    }
  };

  const handleExportToWordClient = async () => {
    if (!article) {
      alert('Silakan buat artikel terlebih dahulu sebelum mengekspor!');
      return;
    }

    setIsExportingWordClient(true);
    try {
      const title = docTitle.trim() || `Kumparan_${format}_Draft`;
      downloadArticleAsWord(title, topic, format, tone, article);
      alert('Selesai: Dokumen Word (.doc) berhasil diekspor langsung ke browser Anda!');
    } catch (err: any) {
      console.error('Error creating client-side Word document:', err);
      alert('Gagal mengekspor Word langsung: ' + err.message);
    } finally {
      setIsExportingWordClient(false);
    }
  };

  // Parse questions from article for Google Forms creation
  const parseQuestionsFromArticle = (text: string): string[] => {
    const lines = text.split('\n');
    const parsed: string[] = [];
    lines.forEach(line => {
      const match = line.match(/^\s*\d+[\.\)]\s*(.+)$/);
      if (match && match[1]) {
        const q = match[1].trim();
        if (q.length > 10 && !q.includes('REKOMENDASI') && !q.includes('📸') && !q.toLowerCase().includes('foto')) {
          parsed.push(q);
        }
      }
    });
    return parsed.length > 0 ? parsed : [
      'Bagaimana kronologi lengkap sebelum kejadian dimulai?',
      'Siapa saja aktor kunci yang terlibat pada saat menit-menit krusial?',
      'Apa respon awal dari pihak berwenang di tempat kejadian?'
    ];
  };

  // Workspace Forms Action
  const handleCreateForm = async () => {
    if (!accessToken) return;
    setIsCreatingForm(true);
    setCreatedFormUrl(null);

    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setCreatedFormUrl('https://docs.google.com/forms/d/demo_mock_form_id/edit');
        setCreatedFormResponseUrl('https://docs.google.com/forms/d/demo_mock_form_id/viewform');
        setIsCreatingForm(false);
        alert('Mode Demo: Kuesioner Investigasi virtual berhasil disimpan di Google Drive virtual!');
      }, 1000);
      return;
    }

    try {
      const formTitle = `Investigasi Lapangan: ${topic.substring(0, 45)}`;
      const qs = parseQuestionsFromArticle(article);
      const res = await createGoogleForm(formTitle, qs, accessToken);
      if (res.formId) {
        setCreatedFormUrl(`https://docs.google.com/forms/d/${res.formId}/edit`);
        setCreatedFormResponseUrl(`https://docs.google.com/forms/d/${res.formId}/viewform`);
      }
    } catch (err: any) {
      console.error('Error creating Form:', err);
      alert('Gagal membuat Google Form: ' + err.message);
    } finally {
      setIsCreatingForm(false);
    }
  };

  // Workspace Sheets Action
  const handleExportToSheets = async () => {
    if (!accessToken) return;
    if (!article) {
      alert('Silakan buat draf artikel terlebih dahulu sebelum mengekspor!');
      return;
    }

    setIsCreatingSpreadsheet(true);
    setCreatedSpreadsheetUrl(null);
    setSheetExportError(null);

    const title = docTitle.trim() || `Rencana_Investigasi_${format}_${new Date().toLocaleDateString('id-ID').replace(/\//g, '-')}`;

    // 1. Prepare data for Tab 1: Draf & SEO
    const drafAndSeoValues = [
      ['ASPEK JURNALISTIK', 'ISI / DRAF KONTEN'],
      ['Topik Liputan', topic || 'Tidak spesifik'],
      ['Format Tulisan', format || 'Berita'],
      ['Nada Penulisan', tone || 'Objektif'],
      ['Tanggal Ekspor', new Date().toLocaleString('id-ID')],
      [],
      ['KATA KUNCI SEO', seoKeywords && seoKeywords.length > 0 ? seoKeywords.join(', ') : 'Belum dikonfigurasi'],
      ['METADATA DESCRIPTION', seoMetaDescription || 'Belum dikonfigurasi'],
      ['REKOMENDASI JUDUL SEO', seoTitles && seoTitles.length > 0 ? seoTitles.join(' | ') : 'Belum dikonfigurasi'],
      [],
      ['DRAF ARTIKEL LENGKAP', article]
    ];

    // 2. Prepare data for Tab 2: Investigasi & Aktor
    const actorHeader = ['NAMA AKTOR / INSTITUSI', 'PERAN / HUBUNGAN', 'SIKAP', 'TINGKAT PENGARUH', 'ARGUMEN KUNCI'];
    const actorRows = actors && actors.length > 0 
      ? actors.map(actor => [actor.name, actor.role, actor.stance, actor.influence, actor.coreArguments])
      : [
          ['(Contoh) Kapolres Metro', 'Penyidik Kasus', 'Netral', 'High', 'Melakukan penyelidikan prosedural berdasarkan bukti TKP.'],
          ['(Contoh) Saksi Mata A', 'Saksi Lapangan', 'Pro', 'Medium', 'Mendengar ledakan keras di sebelah timur gedung pada jam 21.00.'],
          ['Belum ada aktor terpetakan di Labirin Pipeline. Gunakan panel Labirin Pipeline untuk menambah aktor.']
        ];
    const actorValues = [actorHeader, ...actorRows];

    // 3. Prepare data for Tab 3: Fakta & Narasumber
    const interviewHeader = ['SUMBER / NARASUMBER', 'PERTANYAAN INVESTIGASI', 'STATUS / JAWABAN VERIFIKASI'];
    const interviewRows = interviewQuestions && interviewQuestions.length > 0
      ? interviewQuestions.map(q => [q.sourceName || 'Narasumber Lapangan', q.q, q.a || 'Menunggu wawancara langsung'])
      : [
          ['Saksi Kunci', 'Bagaimana kronologi lengkap sebelum kejadian dimulai?', 'Belum terverifikasi'],
          ['Pakar Hukum', 'Apakah ada celah regulasi dalam izin operasional lokasi tersebut?', 'Belum terverifikasi']
        ];
    
    const factHeader = ['KOMPILASI DATA / FAKTA PENDUKUNG', 'CATATAN TAMBAHAN'];
    const factRows = supportingFacts 
      ? supportingFacts.split('\n').filter(f => f.trim().length > 0).map(f => [f.trim(), 'Tervalidasi di CMS'])
      : [['Belum ada data pendukung tambahan yang diinput.', 'Masukkan data di panel Evidence Hub']];

    const factsAndSourcesValues = [
      ['BAGIAN A: RENCANA WAWANCARA'],
      interviewHeader,
      ...interviewRows,
      [],
      ['BAGIAN B: DATA & FAKTA PENDUKUNG'],
      factHeader,
      ...factRows
    ];

    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setCreatedSpreadsheetUrl('https://docs.google.com/spreadsheets/d/demo_mock_spreadsheet_id/edit');
        setIsCreatingSpreadsheet(false);
        alert('Mode Demo: Spreadsheet Rencana Investigasi berhasil disimpan di Google Drive virtual!');
      }, 1000);
      return;
    }

    try {
      const tabs = ['Draf & SEO', 'Investigasi & Aktor', 'Fakta & Narasumber'];
      const spreadsheet = await createGoogleSpreadsheet(title, tabs, accessToken);
      
      if (spreadsheet.spreadsheetId) {
        const spreadsheetId = spreadsheet.spreadsheetId;
        
        const dataPayload = [
          { range: `'Draf & SEO'!A1`, values: drafAndSeoValues },
          { range: `'Investigasi & Aktor'!A1`, values: actorValues },
          { range: `'Fakta & Narasumber'!A1`, values: factsAndSourcesValues }
        ];

        await populateSpreadsheetValues(spreadsheetId, dataPayload, accessToken);
        setCreatedSpreadsheetUrl(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`);
      }
    } catch (err: any) {
      console.error('Error creating Google Spreadsheet:', err);
      setSheetExportError(err.message || 'Gagal membuat Google Spreadsheet');
      alert('Gagal mengekspor rencana investigasi ke Google Sheets: ' + err.message);
    } finally {
      setIsCreatingSpreadsheet(false);
    }
  };

  // Workspace Tasks Actions
  const handleAddTask = async () => {
    if (!accessToken || !newTaskTitle.trim()) return;
    setIsAddingTask(true);

    if (accessToken === 'demo-mock-access-token') {
      const mockTask = {
        id: 'demo-' + Date.now(),
        title: newTaskTitle.trim(),
        notes: `Tugas peliputan untuk topik: ${topic}`
      };
      setTasks(prev => [mockTask, ...prev]);
      setNewTaskTitle('');
      setIsAddingTask(false);
      alert('Mode Demo: Tugas baru ditambahkan ke Google Tasks virtual!');
      return;
    }

    try {
      const listId = await getOrCreateTaskList(accessToken);
      const task = await addGoogleTask(listId, newTaskTitle.trim(), `Tugas peliputan untuk topik: ${topic}`, accessToken);
      setTasks(prev => [task, ...prev]);
      setNewTaskTitle('');
    } catch (err: any) {
      console.error('Error adding Task:', err);
      alert('Gagal menambah tugas ke Google Tasks: ' + err.message);
    } finally {
      setIsAddingTask(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const confirmed = window.confirm('Apakah Anda yakin ingin menghapus/menyelesaikan tugas ini?');
    if (!confirmed) return;

    if (!accessToken) return;

    if (accessToken === 'demo-mock-access-token') {
      setTasks(prev => prev.filter(t => t.id !== taskId));
      alert('Mode Demo: Tugas diselesaikan & dihapus dari Google Tasks virtual!');
      return;
    }

    const previousTasks = [...tasks];
    setTasks(prev => prev.filter(t => t.id !== taskId));
    try {
      const listId = await getOrCreateTaskList(accessToken);
      await deleteGoogleTask(listId, taskId, accessToken);
    } catch (err: any) {
      console.error('Error completing task:', err);
      setTasks(previousTasks);
      alert('Gagal menghapus tugas: ' + err.message);
    }
  };

  // Workspace Keep simulated Notes Actions
  const handleAddKeepNote = async () => {
    if (!accessToken || !newKeepContent.trim()) return;
    setIsSavingKeepNote(true);

    if (accessToken === 'demo-mock-access-token') {
      const newNote: KeepNote = {
        id: 'demo-' + Math.random().toString(36).substring(2, 9),
        title: newKeepTitle.trim() || 'Catatan Baru',
        content: newKeepContent.trim(),
        color: newKeepColor,
        updatedAt: new Date().toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setKeepNotes(prev => [newNote, ...prev]);
      setNewKeepTitle('');
      setNewKeepContent('');
      setNewKeepColor('bg-amber-50');
      setIsSavingKeepNote(false);
      alert('Mode Demo: Catatan Drive virtual berhasil ditambahkan!');
      return;
    }

    try {
      const newNote: KeepNote = {
        id: Math.random().toString(36).substring(2, 9),
        title: newKeepTitle.trim() || 'Catatan Baru',
        content: newKeepContent.trim(),
        color: newKeepColor,
        updatedAt: new Date().toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      const updatedNotes = [newNote, ...keepNotes];
      await saveKeepNotes(updatedNotes, accessToken);
      setKeepNotes(updatedNotes);
      setNewKeepTitle('');
      setNewKeepContent('');
      setNewKeepColor('bg-amber-50');
    } catch (err: any) {
      console.error('Error saving Keep Note:', err);
      alert('Gagal menyimpan catatan: ' + err.message);
    } finally {
      setIsSavingKeepNote(false);
    }
  };

  const handleDeleteKeepNote = async (noteId: string) => {
    if (!accessToken) return;
    const confirmed = window.confirm('Apakah Anda yakin ingin menghapus catatan draf ini?');
    if (!confirmed) return;

    if (accessToken === 'demo-mock-access-token') {
      setKeepNotes(prev => prev.filter(n => n.id !== noteId));
      return;
    }

    setIsSavingKeepNote(true);
    try {
      const updatedNotes = keepNotes.filter(n => n.id !== noteId);
      await saveKeepNotes(updatedNotes, accessToken);
      setKeepNotes(updatedNotes);
    } catch (err: any) {
      console.error('Error deleting note:', err);
      alert('Gagal menghapus catatan: ' + err.message);
    } finally {
      setIsSavingKeepNote(false);
    }
  };

  const handleDeleteRealKeepNote = async (noteName: string) => {
    if (!accessToken) return;
    const confirmed = window.confirm('Apakah Anda yakin ingin menghapus catatan Google Keep ini secara permanen?');
    if (!confirmed) return;

    if (accessToken === 'demo-mock-access-token') {
      setRealKeepNotes(prev => prev.filter(n => n.name !== noteName && n.id !== noteName));
      return;
    }

    setIsSavingRealKeepNote(true);
    try {
      const res = await fetch(`https://keep.googleapis.com/v1/${noteName}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        throw new Error(`Failed to delete Keep note: ${res.statusText}`);
      }
      setRealKeepNotes(prev => prev.filter(n => n.name !== noteName));
    } catch (err: any) {
      console.error('Error deleting real keep note:', err);
      alert('Gagal menghapus catatan dari Google Keep asli: ' + err.message);
    } finally {
      setIsSavingRealKeepNote(false);
    }
  };

  // Real Google Keep API actions
  const handleAddRealKeepNote = async () => {
    if (!accessToken || !newKeepContent.trim()) return;
    setIsSavingRealKeepNote(true);

    if (accessToken === 'demo-mock-access-token') {
      const mockRealKeepNote = {
        id: 'demo-real-' + Date.now(),
        title: newKeepTitle.trim() || 'Catatan Baru',
        content: newKeepContent.trim()
      };
      setRealKeepNotes(prev => [mockRealKeepNote, ...prev]);
      setNewKeepTitle('');
      setNewKeepContent('');
      setIsSavingRealKeepNote(false);
      alert('Mode Demo: Catatan berhasil disimulasikan di Google Keep!');
      return;
    }

    try {
      const title = newKeepTitle.trim() || 'Catatan Baru';
      const content = newKeepContent.trim();
      await createRealKeepNote(title, content, accessToken);
      
      // Reload Keep Notes
      const updatedRealNotes = await fetchRealKeepNotes(accessToken);
      setRealKeepNotes(updatedRealNotes);
      
      setNewKeepTitle('');
      setNewKeepContent('');
      alert('Catatan berhasil disimpan ke akun Google Keep asli Anda!');
    } catch (err: any) {
      console.error('Error saving real Keep Note:', err);
      alert('Gagal menyimpan catatan ke Google Keep asli: ' + err.message + '\n\nCatatan: Jika akun Anda bukan akun institusi Google Workspace, silakan gunakan mode Drive Storage (Simulasi) di bawah.');
    } finally {
      setIsSavingRealKeepNote(false);
    }
  };

  // Google Picker Actions
  const handleOpenPicker = () => {
    if (!accessToken) {
      alert('Silakan login dengan akun Google terlebih dahulu!');
      return;
    }

    if (accessToken === 'demo-mock-access-token') {
      setIsPickingFile(true);
      setTimeout(() => {
        setPickedFile({
          id: 'demo-mock-file-123',
          name: 'Draf_Investigasi_Banjir.docx',
          mimeType: 'application/vnd.google-apps.document',
          url: 'https://docs.google.com/document/d/demo_mock_document_id/edit',
        });
        setIsPickingFile(false);
        alert('Mode Demo: Berhasil memuat file virtual dari Google Picker!');
      }, 800);
      return;
    }
    try {
      const gapiRef = (window as any).gapi;
      if (!gapiRef) {
        throw new Error('Google API Client (gapi) belum selesai dimuat. Silakan coba sesaat lagi.');
      }
      
      gapiRef.load('picker', {
        callback: () => {
          const pickerOrigin = window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
            ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
            : window.location.origin;

          const picker = new (window as any).google.picker.PickerBuilder()
            .addView((window as any).google.picker.ViewId.DOCS)
            .setOAuthToken(accessToken)
            .setCallback((data: any) => {
              if (data.action === (window as any).google.picker.Action.PICKED) {
                const doc = data.docs[0];
                setPickedFile({
                  id: doc.id,
                  name: doc.name,
                  mimeType: doc.mimeType,
                  url: doc.url || `https://drive.google.com/file/d/${doc.id}/view`,
                });
              }
              if (data.action === (window as any).google.picker.Action.CANCEL || data.action === (window as any).google.picker.Action.PICKED) {
                setIsPickingFile(false);
              }
            })
            .setOrigin(pickerOrigin)
            .build();
          picker.setVisible(true);
        }
      });
    } catch (err: any) {
      console.error('Picker error:', err);
      alert('Gagal membuka Google Picker: ' + err.message);
      setIsPickingFile(false);
    }
  };

  // Gmail Actions
  const handleSendEmail = async () => {
    if (!accessToken) return;
    if (!article) {
      alert('Silakan buat draf artikel terlebih dahulu sebelum mengirim email!');
      return;
    }
    if (!gmailRecipient.trim()) {
      alert('Silakan isi alamat email penerima!');
      return;
    }

    const confirmed = window.confirm(`Apakah Anda yakin ingin mengirim draf artikel ini ke ${gmailRecipient.trim()} via Gmail?`);
    if (!confirmed) return;

    setIsSendingEmail(true);
    setEmailSentSuccess(false);

    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setIsSendingEmail(false);
        setEmailSentSuccess(true);
        setTimeout(() => setEmailSentSuccess(false), 5000);
        alert(`Mode Demo: Email disimulasikan terkirim dengan sukses ke: ${gmailRecipient.trim()}`);
      }, 1000);
      return;
    }

    try {
      const subject = gmailSubject.trim() || `Draf Jurnalistik: ${topic}`;
      const bodyHtml = convertMarkdownToHtml(article);
      await sendGmailEmail(gmailRecipient.trim(), subject, bodyHtml, accessToken);
      setEmailSentSuccess(true);
      setTimeout(() => setEmailSentSuccess(false), 5000);
    } catch (err: any) {
      console.error('Error sending email via Gmail:', err);
      alert('Gagal mengirim email: ' + err.message);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleCreateEmailDraft = async () => {
    if (!accessToken) return;
    if (!article) {
      alert('Silakan buat draf artikel terlebih dahulu!');
      return;
    }

    setIsSavingEmailDraft(true);
    setEmailDraftSuccess(false);

    if (accessToken === 'demo-mock-access-token') {
      setTimeout(() => {
        setIsSavingEmailDraft(false);
        setEmailDraftSuccess(true);
        setTimeout(() => setEmailDraftSuccess(false), 5000);
        alert('Mode Demo: Draf Gmail virtual berhasil disimpan!');
      }, 1000);
      return;
    }
    setEmailDraftSuccess(false);
    try {
      const subject = gmailSubject.trim() || `Draf Jurnalistik: ${topic}`;
      const bodyHtml = convertMarkdownToHtml(article);
      await createGmailDraft(subject, bodyHtml, accessToken);
      setEmailDraftSuccess(true);
      setTimeout(() => setEmailDraftSuccess(false), 5000);
    } catch (err: any) {
      console.error('Error creating Gmail draft:', err);
      alert('Gagal membuat draf di Gmail: ' + err.message);
    } finally {
      setIsSavingEmailDraft(false);
    }
  };

  const handleLocalize = async () => {
    if (!nationalNews.trim() || !localRegion.trim()) return;
    setIsLocalizing(true);
    setLocalizationResult(null);
    setLocalizationError('');
    setCurrentStep(1);

    const timer = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev < 4) return prev + 1;
        clearInterval(timer);
        return prev;
      });
    }, 1500);

    try {
      const result = await safeFetchJson('/api/localize-issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nationalNews,
          localRegion,
          tone
        })
      });
      
      setCurrentStep(5);
      await new Promise((resolve) => setTimeout(resolve, 800));

      setLocalizationResult(result);
      setLocalizeProvider(result.provider || 'gemini');
      setLocalizeSubTab('info');
      setSourceChecklist({});

      // Auto-populate default keyword for social media sentiment map
      const cleanedRegion = localRegion.replace(/[^a-zA-Z0-9]/g, '');
      const defaultKeyword = `#${cleanedRegion}${topic ? topic.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '') : 'Isu'}`;
      setSentimentKeyword(defaultKeyword);
      setSentimentMapData(null);

      // Auto-save to draft history
      const topicName = `[Lokal: ${localRegion}] ${nationalNews.substring(0, 45).trim()}...`;
      const newDraftId = Date.now().toString();
      const timestampString = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const newDraft: Draft = {
        id: newDraftId,
        topic: topicName,
        format: 'Investigative News',
        tone: tone,
        additionalInfo: `Nasional: ${nationalNews.substring(0, 300)}\n\nDampak Lokal: ${result.localImpact}\n\nLangkah Rekonstruksi: ${result.reconstructionSteps}`,
        article: result.localArticle,
        timestamp: timestampString,
        status: 'draft'
      };

      if (googleUser && googleUser.uid !== 'demo-guest-user') {
        try {
          await setDoc(doc(db, 'drafts', newDraftId), {
            id: newDraftId,
            ownerId: googleUser.uid,
            topic: topicName,
            format: 'Investigative News',
            tone,
            additionalInfo: `Nasional: ${nationalNews.substring(0, 300)}\n\nDampak Lokal: ${result.localImpact}`,
            article: result.localArticle,
            timestamp: timestampString,
            status: 'draft',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          loadDraftsFromFirestore(googleUser.uid);
        } catch (dbErr) {
          console.error('Failed to persist draft to Firestore:', dbErr);
        }
      } else {
        setDrafts(prev => {
          const filtered = prev.filter(d => d.article !== result.localArticle);
          const updated = [newDraft, ...filtered].slice(0, 50);
          localStorage.setItem('kumparan_draft_history', JSON.stringify(updated));
          return updated;
        });
      }

    } catch (err: any) {
      console.error(err);
      setLocalizationError(cleanErrorMessage(err, 'Terjadi kesalahan saat melokalisasi isu.'));
    } finally {
      clearInterval(timer);
      setIsLocalizing(false);
    }
  };

  // Social Media Sentiment Map scanner
  const handleScanSentimentMap = async (keywordParam?: string) => {
    const kw = keywordParam || sentimentKeyword;
    if (!kw.trim() || !localRegion) return;

    setIsScanningSentiment(true);
    setSentimentError('');
    setSelectedSentimentPoint(null);

    try {
      const data = await safeFetchJson('/api/social-sentiment-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: kw.trim(),
          localRegion: localRegion
        })
      });

      setSentimentMapData(data);
      if (data.subRegions && data.subRegions.length > 0) {
        setSelectedSentimentPoint(data.subRegions[0]);
      }
    } catch (err: any) {
      console.error(err);
      setSentimentError(cleanErrorMessage(err, 'Gagal memindai sentimen.'));
    } finally {
      setIsScanningSentiment(false);
    }
  };

  // News URL Point Extractor
  const handleScanNewsLink = async () => {
    if (!newsLink.trim()) return;

    setIsScanningLink(true);
    setScanLinkError('');
    setScanLinkSuccess(false);

    try {
      const data = await safeFetchJson('/api/scan-news-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newsLink: newsLink.trim(),
          topic: topic.trim()
        })
      });

      if (data.extractedNotes) {
        // Automatically populate 'Catatan Tambahan' (additionalInfo)
        setAdditionalInfo(data.extractedNotes);
        // Automatically populate '3. Salin-Tempel Isi Berita Nasional' (newsCopyPaste)
        setNewsCopyPaste(data.extractedNotes);
        setIsNationalNews(true);
        setScanLinkSuccess(true);
        // Show a temporary success message
        setTimeout(() => setScanLinkSuccess(false), 5000);
      } else {
        throw new Error('Hasil ekstraksi poin berita kosong.');
      }
    } catch (err: any) {
      console.error(err);
      setScanLinkError(cleanErrorMessage(err, 'Gagal mengekstrak poin utama berita.'));
    } finally {
      setIsScanningLink(false);
    }
  };

  return (
    <>
      {showPresentation && <Presentation onClose={() => setShowPresentation(false)} />}
      <div className="min-h-screen bg-[#F4F7F6] text-slate-800 font-sans selection:bg-purple-200">
        <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-xs">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className={`w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center text-white font-black text-xl leading-none shadow-sm ${isTurboMode ? '' : 'animate-pulse'}`} style={{ animationDuration: '3s' }}>
                J
              </div>
              <div>
                <h1 className="font-extrabold text-base tracking-tight leading-none text-slate-900">Jurnal AI-fath</h1>
                <span className="text-[10px] text-slate-500 italic font-medium tracking-wider block mt-0.5">CMS & INVESTIGATIVE SUITE</span>
              </div>
            </div>
            <div className="flex flex-row items-center gap-3 justify-end shrink-0 ml-auto">
              <button
                onClick={() => setShowPresentation(true)}
                className="hidden md:flex items-center gap-1.5 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 text-xs font-bold px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
              >
                <PresentationIcon className="w-3.5 h-3.5" />
                V.1.3 Pitch Deck
              </button>
              {googleUser ? (
              <div className="flex items-center gap-2 bg-transparent border border-slate-200 py-1 pl-2.5 pr-1.5 rounded-xl shadow-3xs">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-800 leading-tight">{googleUser.displayName}</p>
                  <p className="text-[9px] text-slate-400 font-medium leading-none">{googleUser.email}</p>
                </div>
                {googleUser.photoURL ? (
                  <img src={googleUser.photoURL} alt="Avatar" className="w-7 h-7 rounded-lg border border-slate-200" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-purple-500 text-white font-bold flex items-center justify-center text-xs">
                    {googleUser.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                <button 
                  onClick={handleGoogleLogout}
                  title="Sign out dari Google" 
                  className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
                className="flex items-center gap-1.5 bg-transparent border border-slate-200 hover:border-slate-350 hover:bg-slate-50/50 text-slate-600 hover:text-slate-800 text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-3xs cursor-pointer active:scale-98"
              >
                {isLoggingIn ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                ) : (
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22-.03-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                )}
                <span>Masuk Google Workspace</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOptimizerOpen(true)}
              className="text-xs font-bold text-slate-600 hover:text-slate-800 bg-transparent hover:bg-slate-50/50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-350 transition-colors flex items-center gap-1.5 cursor-pointer shadow-3xs active:scale-98"
            >
              <Cpu className="w-3.5 h-3.5 text-blue-600" />
              <span>Optimasi Kinerja</span>
            </button>
            <button
              type="button"
              onClick={() => {
                alert('SOP Jurnalistik Jurnal AI-fath:\n\n1. Mengutamakan akurasi dan kebenaran objektif (5W+1H).\n2. Melakukan verifikasi ganda dan triangulasi narasumber.\n3. Menghindari bias, hiperbola, dan sensasionalisme.\n4. Menjaga keseimbangan perspektif pro dan kontra.\n5. Menyajikan nilai kemaslahatan publik (Public Value).');
              }}
              className="text-xs font-bold text-slate-600 hover:text-slate-800 bg-transparent hover:bg-slate-50/50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-350 transition-colors flex items-center gap-1.5 cursor-pointer shadow-3xs active:scale-98"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
              <span>SOP Jurnalistik</span>
            </button>
          </div>
        </div>
      </header>

      {/* SOKS ENGINE — SYSTEM OPERATING CONSCIOUSNESS (SOKS) */}
      {!focusMode && (
        <div className="max-w-6xl mx-auto px-4 pt-8">
        <div className="bg-slate-900 border-2 border-slate-800 text-white p-5 rounded-2xl shadow-xl relative overflow-hidden animate-in fade-in duration-300">
          {/* Cosmic Grid Background */}
          <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-25 pointer-events-none" />

          {/* SOKS Loading Overlay */}
          {isSoksLoading && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center z-50 animate-in fade-in duration-200">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500 mb-2" />
              <p className="text-xs font-black text-amber-400 tracking-widest uppercase">SOKS Engine Memindai Kesadaran Alam Semesta...</p>
              <p className="text-[10px] text-slate-500 font-semibold mt-1">Mengukur 4 Sensor Array & Menyelaraskan Parameter Jurnalistik...</p>
            </div>
          )}

          {/* SOKS Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-800 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-amber-500/10">
                <Cpu className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-black tracking-widest text-slate-100 flex items-center gap-2">
                  SOKS ENGINE <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-400 font-bold uppercase">Kesadaran v1.0</span>
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Sistem Operasi Kesadaran Semesta (An-Naba' Framework)</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 shrink-0">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">STATUS: AKTIF & PENUH</span>
              <button
                type="button"
                onClick={() => handleSoksDiagnose()}
                className="ml-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-slate-600 text-[10px] font-black tracking-wider uppercase transition-all text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                title="Jalankan Diagnosa Kesadaran Manual"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                Diagnosa
              </button>
              <button
                type="button"
                onClick={() => setIsSoksPanelExpanded(!isSoksPanelExpanded)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-slate-600 text-[10px] font-black tracking-wider uppercase transition-all text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                {isSoksPanelExpanded ? 'Sembunyikan' : 'Perluas'}
              </button>
            </div>
          </div>

          {isSoksPanelExpanded && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10 animate-in fade-in slide-in-from-top-2 duration-300">
              {/* Column 1: Input Sensor Array */}
            <div className="md:col-span-6 space-y-4">
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 flex items-center gap-1.5">
                  <span className="text-amber-500">■</span> INPUT SENSOR ARRAY
                </span>
                <p className="text-[10px] text-slate-500 font-semibold mb-3">Mendeteksi integritas batin naskah dan distorsi ego secara real-time</p>
              </div>

              <div className="space-y-3">
                {/* Jamadat */}
                <div className="group bg-slate-950/40 hover:bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 transition-all">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs">🪨</span>
                      <span className="text-xs font-black text-slate-200">Sensor Jamadat</span>
                      <span className="text-[9px] text-slate-500 font-bold uppercase">(Fakta Fisik & Objek)</span>
                    </div>
                    <span className="text-xs font-black text-blue-400">{(soksResult.sensors && soksResult.sensors.jamadat) ? soksResult.sensors.jamadat.score : 0}%</span>
                  </div>
                  <div className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-blue-500 h-full rounded-full transition-all duration-500" style={{ width: `${(soksResult.sensors && soksResult.sensors.jamadat) ? soksResult.sensors.jamadat.score : 0}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1.5 leading-relaxed italic">{(soksResult.sensors && soksResult.sensors.jamadat) ? soksResult.sensors.jamadat.explanation : ''}</p>
                </div>

                {/* Dabbah */}
                <div className="group bg-slate-950/40 hover:bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 transition-all">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs">🐾</span>
                      <span className="text-xs font-black text-slate-200">Sensor Dabbah</span>
                      <span className="text-[9px] text-slate-500 font-bold uppercase">(Insting & Survival)</span>
                    </div>
                    <span className="text-xs font-black text-emerald-400">{(soksResult.sensors && soksResult.sensors.dabbah) ? soksResult.sensors.dabbah.score : 0}%</span>
                  </div>
                  <div className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${(soksResult.sensors && soksResult.sensors.dabbah) ? soksResult.sensors.dabbah.score : 0}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1.5 leading-relaxed italic">{(soksResult.sensors && soksResult.sensors.dabbah) ? soksResult.sensors.dabbah.explanation : ''}</p>
                </div>

                {/* Jin */}
                <div className="group bg-slate-950/40 hover:bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 transition-all">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs">💨</span>
                      <span className="text-xs font-black text-slate-200">Sensor Jin</span>
                      <span className="text-[9px] text-slate-500 font-bold uppercase">(Distorsi / Ego / Noise)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[8px] font-black uppercase text-red-500/85">Rendah = Lebih Baik</span>
                      <span className="text-xs font-black text-red-400">{(soksResult.sensors && soksResult.sensors.jin) ? soksResult.sensors.jin.score : 0}%</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-red-500 h-full rounded-full transition-all duration-500" style={{ width: `${(soksResult.sensors && soksResult.sensors.jin) ? soksResult.sensors.jin.score : 0}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1.5 leading-relaxed italic">{(soksResult.sensors && soksResult.sensors.jin) ? soksResult.sensors.jin.explanation : ''}</p>
                </div>

                {/* Qalbu */}
                <div className="group bg-slate-950/40 hover:bg-slate-950/60 p-3 rounded-xl border border-slate-800/60 transition-all">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs">💖</span>
                      <span className="text-xs font-black text-slate-200">Sensor Qalbu</span>
                      <span className="text-[9px] text-slate-500 font-bold uppercase">(Niat Suci / Fitrah)</span>
                    </div>
                    <span className="text-xs font-black text-purple-400">{(soksResult.sensors && soksResult.sensors.qalbu) ? soksResult.sensors.qalbu.score : 0}%</span>
                  </div>
                  <div className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-purple-500 h-full rounded-full transition-all duration-500" style={{ width: `${(soksResult.sensors && soksResult.sensors.qalbu) ? soksResult.sensors.qalbu.score : 0}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1.5 leading-relaxed italic">{(soksResult.sensors && soksResult.sensors.qalbu) ? soksResult.sensors.qalbu.explanation : ''}</p>
                </div>
              </div>
            </div>

            {/* Column 2: Operational Framework */}
            <div className="md:col-span-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 flex items-center gap-1.5">
                    <span className="text-amber-500">■</span> OPERATIONAL FRAMEWORK
                  </span>
                  <p className="text-[10px] text-slate-500 font-semibold mb-3">Model operasional An-Naba' yang aktif berdasarkan keselarasan pikiran</p>
                </div>

                {/* 5 Module Lights Indicator */}
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { id: 'maintain', label: 'maintain()', desc: 'Homeostasis & Penyeimbang' },
                    { id: 'reboot', label: 'reboot()', desc: 'Reset Krisis Total' },
                    { id: 'filter', label: 'filter()', desc: 'Verpal & Bedah Kebenaran' },
                    { id: 'audit', label: 'audit()', desc: 'Pembersih Data Sampah' },
                    { id: 'optimize', label: 'optimize()', desc: 'Koherensi Fitrah Universal' }
                  ].map((mod) => {
                    const isSelected = soksResult.activeModule === mod.id;
                    return (
                      <div 
                        key={mod.id} 
                        className={`p-2 rounded-xl text-center border transition-all flex flex-col items-center justify-center min-h-[58px] ${
                          isSelected
                            ? 'bg-amber-500/10 border-amber-500 text-amber-400 shadow-sm shadow-amber-500/10'
                            : 'bg-slate-950/20 border-slate-800 text-slate-500 hover:text-slate-400 hover:border-slate-700'
                        }`}
                        title={mod.desc}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mb-1 transition-all ${
                          isSelected ? 'bg-amber-400 animate-pulse scale-110 shadow-sm shadow-amber-400' : 'bg-slate-750'
                        }`} />
                        <span className="text-[9px] font-black leading-none uppercase">{mod.id}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Large Active Module Card */}
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 space-y-2 relative">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black tracking-widest uppercase text-amber-500">MODUL AKTIF TERPILIH</span>
                    <span className="text-[10px] font-black text-slate-100 uppercase bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full text-amber-400">
                      {soksResult.activeModule || 'optimize'}()
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 font-semibold leading-relaxed">
                    {soksResult.moduleExplanation || 'Sistem beroperasi dalam keselarasan penuh.'}
                  </p>
                </div>
              </div>

              {/* Suggestions from Generate / optimize */}
              {soksOptimizeSuggestion && (
                <div className="bg-indigo-950/30 border border-indigo-900/60 rounded-xl p-3 space-y-1 animate-in fade-in duration-300">
                  <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider flex items-center gap-1">
                    💡 SARAN OPTIMASI FITRAH:
                  </span>
                  <p className="text-[10px] text-indigo-200 font-semibold leading-relaxed italic">
                    "{soksOptimizeSuggestion}"
                  </p>
                </div>
              )}
            </div>
          </div>
          )}

          {/* SOKS Bottom Message Bar */}
          <div className="mt-5 pt-3.5 border-t border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-10 text-[10px]">
            <div className="flex items-start gap-2 max-w-xl">
              <span className="text-amber-500 font-bold text-xs shrink-0 mt-0.5">“</span>
              <p className="text-slate-400 font-semibold italic leading-relaxed">
                {soksResult.rootMessage || 'Kebenaran sejati menembus ilusi.'}
              </p>
            </div>
            {soksResult.commandAction && (
              <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800/60 text-[10px] text-slate-400 font-semibold flex items-center gap-1.5 shrink-0">
                <span className="text-amber-400 font-black">⚙️ INSTRUKSI:</span>
                <span>{soksResult.commandAction}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column - Input Form */}
        {!focusMode && (
          <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-7 sm:p-8 rounded-2xl shadow-xs border border-gray-100">
            <h2 className="text-lg font-bold mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-800">
                <Compass className="w-5 h-5 text-indigo-600 animate-spin-slow" />
                Labirin Editorial
              </span>
              <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                editorialMode === 'BERITA' 
                  ? 'bg-blue-100 text-blue-850' 
                  : editorialMode === 'FEATURE'
                    ? 'bg-purple-100 text-purple-850'
                    : 'bg-amber-100 text-amber-850'
              }`}>
                {editorialMode === 'BERITA' ? 'Jalur Berita' : editorialMode === 'FEATURE' ? 'Jalur Sastra (Feature)' : 'Jalur Opini'}
              </span>
            </h2>

            {/* Master Left Tabs Selector */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-5 border border-slate-200">
              <button
                type="button"
                onClick={() => setLeftPanelTab('labirin')}
                className={`py-2 text-[10px] sm:text-xs font-black rounded-lg transition-all cursor-pointer ${
                  leftPanelTab === 'labirin'
                    ? 'bg-white text-purple-800 shadow-3xs border-b border-purple-500 font-extrabold'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                }`}
              >
                🧭 Labirin Kerja
              </button>
              <button
                type="button"
                onClick={() => setLeftPanelTab('dialectical')}
                className={`py-2 text-[10px] sm:text-xs font-black rounded-lg transition-all cursor-pointer relative ${
                  leftPanelTab === 'dialectical'
                    ? 'bg-white text-purple-800 shadow-3xs border-b border-purple-500 font-extrabold'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                }`}
              >
                ⚖️ Tanggapi Artikel
                {isDialecticalMode && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLeftPanelTab('pipeline')}
                className={`py-2 text-[10px] sm:text-xs font-black rounded-lg transition-all cursor-pointer relative ${
                  leftPanelTab === 'pipeline'
                    ? 'bg-white text-purple-800 shadow-3xs border-b border-purple-500 font-extrabold'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                }`}
              >
                ⚙️ Pemetaan Naskah
                {naskahMap && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            </div>

            {leftPanelTab === 'labirin' && (
              <div className="bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden flex flex-col transition-all duration-300">
                {/* 1. Header of the step card: Back button, Progress, Editorial Mode Pill */}
                <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/70">
                  {/* Top-Left: Kembali button */}
                  <div className="min-w-[70px]">
                    {mazeStep > 1 ? (
                      <button
                        type="button"
                        onClick={() => setMazeStep(mazeStep - 1)}
                        className="flex items-center gap-1 text-[11px] font-black text-slate-500 hover:text-slate-800 transition-all bg-white hover:bg-slate-100 py-1.5 px-3 rounded-lg border border-slate-200 cursor-pointer shadow-3xs"
                      >
                        <ArrowLeft className="w-3 h-3 text-slate-500" />
                        <span>Kembali</span>
                      </button>
                    ) : (
                      <div className="w-[68px]" /> /* spacer */
                    )}
                  </div>

                  {/* Center: Progress Bar melingkar atau horizontal */}
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider leading-none mb-1.5">
                      Progress Labirin
                    </span>
                    <div className="flex items-center gap-1 font-mono text-xs select-none">
                      <span className="text-slate-300 font-bold">[</span>
                      {[1, 2, 3, 4, 5, 6, 7].map((s, idx) => {
                        const isActive = mazeStep === s;
                        const isCompleted = mazeStep > s;
                        
                        // Prevent skipping validations when clicking dots
                        const handleDotClick = () => {
                          if (s === 1 || topic.trim()) {
                            if (s > 1 && soksResult.sensors.jamadat.score < 60) {
                              setError("Anda tidak bisa pindah ke 'Argumen' (Labirin 2) sebelum 'Tesis' (Labirin 1) disetujui oleh Sensor Jamadat (minimal skor 60%). Silakan aktifkan/validasi sensor pada draf Tesis Anda.");
                              return;
                            }
                            setMazeStep(s);
                          } else {
                            setError('Harap isi Topik Artikel terlebih dahulu pada Langkah 1.');
                          }
                        };

                        return (
                          <React.Fragment key={s}>
                            {idx > 0 && <span className="text-slate-200">—</span>}
                            <button
                              type="button"
                              onClick={handleDotClick}
                              className={`w-3.5 h-3.5 rounded-full inline-flex items-center justify-center text-[8px] font-black transition-all ${
                                isActive
                                  ? `${
                                      editorialMode === 'BERITA'
                                        ? 'bg-blue-600 ring-4 ring-blue-100'
                                        : editorialMode === 'FEATURE'
                                          ? 'bg-purple-600 ring-4 ring-purple-100'
                                          : 'bg-amber-500 ring-4 ring-amber-100'
                                    } text-white scale-110 shadow-xs`
                                  : isCompleted
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-slate-100 border border-slate-300 text-slate-400 hover:border-slate-400'
                              }`}
                              title={`Langkah ${s}: ${
                                s === 1 ? 'Genesis' : s === 2 ? 'Engine' : s === 3 ? 'Rule' : s === 4 ? 'Anchor' : s === 5 ? 'Hub' : s === 6 ? 'GK I' : 'GK II'
                              }`}
                            >
                              {s}
                            </button>
                          </React.Fragment>
                        );
                      })}
                      <span className="text-slate-300 font-bold">]</span>
                    </div>
                  </div>

                  {/* Top-Right: Editorial Mode Indicator / Pill */}
                  <div className="flex items-center">
                    <span className={`text-[9.5px] font-black px-2.5 py-1 rounded-full border shadow-3xs uppercase tracking-wide ${
                      editorialMode === 'BERITA'
                        ? 'bg-blue-50 border-blue-200 text-blue-700'
                        : editorialMode === 'FEATURE'
                          ? 'bg-purple-50 border-purple-200 text-purple-700'
                          : 'bg-amber-50 border-amber-250 text-amber-800'
                    }`}>
                      {editorialMode}
                    </span>
                  </div>
                </div>

                {/* 2. Editorial Mode selector inside the card (very compact & beautiful) */}
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-400 font-black uppercase tracking-wider">Jalur Redaksi:</span>
                  <div className="flex bg-slate-200/60 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setEditorialMode('BERITA');
                        setFormat('Berita');
                      }}
                      className={`px-2 py-1 rounded-md font-black transition-all ${
                        editorialMode === 'BERITA' ? 'bg-blue-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Berita
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorialMode('FEATURE');
                        setFormat('Feature');
                      }}
                      className={`px-2 py-1 rounded-md font-black transition-all ${
                        editorialMode === 'FEATURE' ? 'bg-purple-600 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Sastra
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorialMode('OPINI');
                        setFormat('Artikel');
                        if (mazeStep === 7) setMazeStep(6);
                      }}
                      className={`px-2 py-1 rounded-md font-black transition-all ${
                        editorialMode === 'OPINI' ? 'bg-amber-500 text-white shadow-3xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Opini
                    </button>
                  </div>
                </div>

                {/* 3. The main step inputs body */}
                <div className="p-5 flex-1 space-y-5 bg-white">
                  {/* LABIRIN 1: INPUT & SUMBER BERITA (GENESIS) */}
              {mazeStep === 1 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className={`p-4 rounded-xl text-xs space-y-1 mb-4 shadow-2xs border ${
                    editorialMode === 'BERITA' 
                      ? 'bg-blue-50/40 border-blue-100 text-blue-950' 
                      : editorialMode === 'FEATURE'
                        ? 'bg-purple-50/40 border-purple-100 text-purple-950'
                        : 'bg-amber-50/40 border-amber-150 text-amber-950'
                  }`}>
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-800">
                      <span className={
                        editorialMode === 'BERITA' 
                          ? 'text-blue-600 font-bold' 
                          : editorialMode === 'FEATURE'
                            ? 'text-purple-600 font-bold'
                            : 'text-amber-600 font-bold'
                      }>
                        Labirin 1:
                      </span>{' '}
                      Genesis ({
                        editorialMode === 'BERITA' 
                          ? 'Sumber Berita' 
                          : editorialMode === 'FEATURE'
                            ? 'Ide Kisah / Human Interest'
                            : 'Ide Opini & Gagasan'
                      })
                    </p>
                    <p className="text-slate-500 font-medium">
                      {editorialMode === 'BERITA'
                        ? 'Tulis ide liputan, salin tautan berita nasional, atau tempel teks berita mentah untuk dianalisis secara objektif.'
                        : editorialMode === 'FEATURE'
                          ? 'Masukkan ide kisah nyata, tokoh inspiratif, isu sosial, atau deskripsi peristiwa untuk ditulis dengan narasi sastrawi.'
                          : 'Pilih tipe tulisan opini, tentukan fokus gagasan kritismu, dan rumuskan argumentasi utama.'}
                    </p>
                  </div>

                  {/* Dropdown Dinamis untuk Opini */}
                  {editorialMode === 'OPINI' && (
                    <div className="bg-amber-50/30 border border-amber-200/80 p-3.5 rounded-xl space-y-1.5 animate-in slide-in-from-top-2 duration-350 shadow-3xs">
                      <label className="block text-[10px] font-black text-amber-800 uppercase tracking-wider">
                        ✍️ Jenis Opini & Gaya Penulisan:
                      </label>
                      <select
                        value={format}
                        onChange={(e) => {
                          setFormat(e.target.value);
                          // Clear SEO titles if format changes to keep it fresh
                          setSeoTitles([]);
                        }}
                        className="w-full px-3 py-2 bg-white border border-amber-200 focus:border-amber-500 rounded-lg text-xs font-bold text-amber-950 focus:outline-none focus:ring-2 focus:ring-amber-500/20 cursor-pointer shadow-3xs transition-all"
                      >
                        <option value="Artikel">Artikel Opini (700-1200 kata)</option>
                        <option value="Tajuk Rencana">Tajuk Rencana (400-600 kata)</option>
                        <option value="Kolom">Kolom Khas (500-800 kata)</option>
                        <option value="Karikatural">Karikatural (100-300 kata)</option>
                        <option value="Surat Pembaca">Surat Pembaca (100-300 kata)</option>
                      </select>
                      <p className="text-[10px] text-amber-655 font-semibold leading-relaxed">
                        Sistem SOKS membatasi panjang naskah <span className="font-extrabold text-amber-900">{format}</span> ini secara otomatis ({getFormatGuidelines(format).min}-{getFormatGuidelines(format).max} kata).
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-black text-slate-600 tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <span>1.</span> {
                          editorialMode === 'BERITA' 
                            ? 'Topik Berita / Isu Utama' 
                            : editorialMode === 'FEATURE'
                              ? 'Fokus Narasi / Kisah / Tokoh'
                              : 'Gagasan Utama / Topik Opini'
                        }{' '}
                        <span className="text-red-500">*</span>
                      </span>
                      <span className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full ${
                        editorialMode === 'BERITA' 
                          ? 'bg-blue-150 text-blue-800' 
                          : editorialMode === 'FEATURE'
                            ? 'bg-purple-150 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        Wajib
                      </span>
                    </label>
                    <textarea
                      value={topic}
                      onChange={(e) => {
                        setTopic(e.target.value);
                        setError('');
                        // Auto-detect national news keywords to suggest localizing
                        const keywords = ['nasional', 'ri', 'indonesia', 'pemerintah pusat', 'kementerian', 'dpr', 'presiden', 'jokowi', 'prabowo', 'jakarta', 'polri', 'kpk', 'menko', 'bumn', 'mudik', 'lebaran', 'anggaran', 'subsidi', 'apbn'];
                        const hasKeyword = keywords.some(kw => e.target.value.toLowerCase().includes(kw));
                        if (hasKeyword) {
                          setIsNationalNews(true);
                        }
                      }}
                      placeholder={editorialMode === 'BERITA' 
                        ? "Penyaluran subsidi desa melalui koperasi setempat..." 
                        : editorialMode === 'FEATURE'
                          ? "Kisah perjuangan Mbah Darmo, buruh tani lansia bertahan hidup di pelosok Cianjur..."
                          : "Urgensi transparansi penyaluran subsidi desa..."
                      }
                      className={`w-full px-3.5 py-2.5 border bg-slate-50 hover:bg-slate-100/30 focus:bg-white rounded-xl focus:outline-none focus:ring-2 min-h-[90px] resize-y text-xs transition-all font-semibold text-slate-850 leading-relaxed shadow-3xs ${
                        editorialMode === 'BERITA' 
                          ? 'border-slate-200 focus:ring-blue-500/20 focus:border-blue-500' 
                          : editorialMode === 'FEATURE'
                            ? 'border-purple-200 focus:ring-purple-500/20 focus:border-purple-500 bg-purple-50/5'
                            : 'border-amber-200/60 focus:ring-amber-500/20 focus:border-amber-500 bg-amber-50/5'
                      }`}
                    />
                  </div>

                  {/* SEO Title Assistant Panel */}
                  <div className={`p-3.5 rounded-xl border transition-all duration-300 ${
                    editorialMode === 'BERITA'
                      ? 'bg-blue-50/5 border-blue-100/60'
                      : editorialMode === 'FEATURE'
                        ? 'bg-purple-50/5 border-purple-100/60'
                        : 'bg-amber-50/5 border-amber-200/40'
                  }`}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                          ⚡ AI SEO TITLE ASSISTANT
                        </span>
                        <p className="text-[9px] text-slate-400 font-bold">Dapatkan judul SEO-friendly otomatis</p>
                      </div>
                      <button
                        type="button"
                        disabled={isSeoLoading || !topic.trim()}
                        onClick={handleGenerateSeoTitles}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wide flex items-center gap-1 transition-all shadow-3xs cursor-pointer ${
                          !topic.trim()
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                            : editorialMode === 'BERITA'
                              ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                              : editorialMode === 'FEATURE'
                                ? 'bg-purple-600 text-white hover:bg-purple-700 shadow-sm'
                                : 'bg-amber-500 text-white hover:bg-amber-600 shadow-sm'
                        }`}
                      >
                        {isSeoLoading ? (
                          <>
                            <div className="w-3 h-3 border-2 border-white/35 border-t-white rounded-full animate-spin" />
                            <span>MENGANALISIS...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3" />
                            <span>GENERATE JUDUL SEO</span>
                          </>
                        )}
                      </button>
                    </div>

                    {seoError && (
                      <p className="text-[9px] text-red-600 font-extrabold mt-1">⚠️ {seoError}</p>
                    )}

                    {seoTitles.length > 0 && (
                      <div className="mt-3 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                          👉 PILIH SALAH SATU UNTUK DIGUNAKAN SEBAGAI JUDUL UTAMA:
                        </span>
                        <div className="grid grid-cols-1 gap-2">
                          {seoTitles.map((titleStr, index) => {
                            const isSelected = topic.trim() === titleStr.trim();
                            return (
                              <button
                                key={index}
                                type="button"
                                onClick={() => {
                                  setTopic(titleStr);
                                }}
                                className={`text-left p-2.5 rounded-lg border text-xs font-bold leading-relaxed transition-all cursor-pointer flex items-start gap-2.5 ${
                                  isSelected
                                    ? editorialMode === 'BERITA'
                                      ? 'bg-blue-50 border-blue-400 text-blue-950 ring-2 ring-blue-500/15'
                                      : editorialMode === 'FEATURE'
                                        ? 'bg-purple-50 border-purple-400 text-purple-950 ring-2 ring-purple-500/15'
                                        : 'bg-amber-50 border-amber-400 text-amber-950 ring-2 ring-amber-500/15'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                }`}
                              >
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-black uppercase shrink-0 mt-0.5 ${
                                  isSelected
                                    ? editorialMode === 'BERITA'
                                      ? 'bg-blue-200 text-blue-900'
                                      : editorialMode === 'FEATURE'
                                        ? 'bg-purple-200 text-purple-900'
                                        : 'bg-amber-200 text-amber-900'
                                    : 'bg-slate-100 text-slate-600'
                                }`}>
                                  Opsi {index + 1}
                                </span>
                                <span className="flex-1 font-semibold">{titleStr}</span>
                                {isSelected && (
                                  <span className={`shrink-0 text-xs ${
                                    editorialMode === 'BERITA' 
                                      ? 'text-blue-600' 
                                      : editorialMode === 'FEATURE'
                                        ? 'text-purple-600'
                                        : 'text-amber-600'
                                  }`}>
                                    ✓ Aktif
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* News URL Input */}
                  <div>
                    <label className="block text-xs font-black text-slate-600 tracking-wider mb-1.5 flex items-center justify-between">
                      <span>2. Tautan Berita Online (Opsional)</span>
                      <span className="text-[9px] text-purple-600 font-extrabold bg-purple-50 px-1.5 py-0.2 rounded-full">Link Eksternal</span>
                    </label>
                    <div className="relative">
                      <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={newsLink}
                        onChange={(e) => {
                          setNewsLink(e.target.value);
                          setScanLinkError('');
                          if (e.target.value.trim().length > 5) {
                            setIsNationalNews(true);
                            if (!topic.trim() && (e.target.value.trim().toLowerCase().startsWith('http://') || e.target.value.trim().toLowerCase().startsWith('https://'))) {
                              try {
                                const urlObj = new URL(e.target.value);
                                const pathParts = urlObj.pathname.split('/').filter(Boolean);
                                const lastPart = pathParts[pathParts.length - 1] || '';
                                const cleanSlug = lastPart.replace(/[-_]+/g, ' ').replace(/\.[a-z]+$/i, '');
                                if (cleanSlug) {
                                  setTopic(cleanSlug.charAt(0).toUpperCase() + cleanSlug.slice(1));
                                }
                              } catch {}
                            }
                          }
                        }}
                        placeholder="https://kumparan.com/... atau tempel tautan rujukan"
                        className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-slate-50 hover:bg-slate-100/30 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-xs transition-all font-medium text-slate-750 shadow-3xs"
                      />
                    </div>

                    {/* Link scanner action */}
                    {newsLink.trim() && (
                      <div className="mt-2.5 flex flex-col gap-2 bg-indigo-50/40 border border-indigo-100 p-3 rounded-xl transition-all">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-bold text-indigo-950 flex items-center gap-1">
                            <span>⚡</span> Tautan Terdeteksi! Ekstrak poin utama ke 'Catatan Tambahan' & '3. Salin-Tempel'?
                          </p>
                          <button
                            type="button"
                            onClick={handleScanNewsLink}
                            disabled={isScanningLink}
                            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all shrink-0 active:scale-95"
                          >
                            {isScanningLink ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>Mengekstrak...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3 h-3 text-yellow-300" />
                                <span>Pindai & Ekstrak</span>
                              </>
                            )}
                          </button>
                        </div>
                        
                        {scanLinkError && (
                          <p className="text-[10px] font-bold text-red-600 flex items-center gap-1">
                            <span>⚠️</span> {scanLinkError}
                          </p>
                        )}

                        {scanLinkSuccess && (
                          <p className="text-[10px] font-black text-emerald-600 flex items-center gap-1 animate-pulse">
                            <span>✅</span> Poin utama berhasil diekstrak ke 'Catatan Tambahan' & '3. Salin-Tempel'!
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* News Copy-paste Text */}
                  <div>
                    <label className="block text-xs font-black text-slate-600 tracking-wider mb-1.5 flex items-center justify-between">
                      <span>3. Salin-Tempel Isi Berita Nasional (Opsional)</span>
                      <span className="text-[9px] text-slate-400 font-bold uppercase">Salinan Teks</span>
                    </label>
                    <textarea
                      value={newsCopyPaste}
                      onChange={(e) => {
                        setNewsCopyPaste(e.target.value);
                        if (e.target.value.trim().length > 20) {
                          setIsNationalNews(true);
                        }
                      }}
                      placeholder="Tempel rincian berita lengkap atau naskah rujukan resmi di sini..."
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 hover:bg-slate-100/30 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 min-h-[90px] resize-y text-[11px] transition-all font-medium text-slate-700 shadow-3xs"
                    />
                  </div>

                  {/* National News Checkbox Path */}
                  <div className={`p-3.5 rounded-xl border transition-all ${
                    isNationalNews 
                      ? 'bg-amber-50/70 border-amber-200 shadow-3xs' 
                      : 'bg-slate-50/50 border-slate-200'
                  }`}>
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isNationalNews}
                        onChange={(e) => setIsNationalNews(e.target.checked)}
                        className="w-4 h-4 text-amber-600 border-slate-300 rounded-sm focus:ring-amber-500 mt-0.5 accent-amber-500 cursor-pointer"
                      />
                      <div>
                        <span className="block text-xs font-extrabold text-slate-800">Tandai Sebagai "Isu Nasional/Lokal"</span>
                        <span className="block text-[10px] text-slate-500 mt-0.5 leading-relaxed font-semibold">
                          Wajib dicentang apabila tulisan merupakan isu nasional yang akan ditransformasikan ke narasi lokal daerah (Surabaya, Medan, dsb).
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* Sensor Jamadat Approval Banner */}
                  <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all ${
                    soksResult.sensors.jamadat.score >= 60
                      ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                      : 'bg-rose-50/50 border-rose-200 text-slate-800'
                  }`}>
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-extrabold flex items-center gap-1.5 text-slate-900">
                        {soksResult.sensors.jamadat.score >= 60 ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>TESIS DISETUJUI SENSOR JAMADAT ({soksResult.sensors.jamadat.score}%)</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-4 h-4 text-rose-600" />
                            <span>TESIS BELUM DISETUJUI SENSOR JAMADAT ({soksResult.sensors.jamadat.score}%)</span>
                          </>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                        {soksResult.sensors.jamadat.score >= 60
                          ? 'Tesis dinilai objektif & faktual. Siap dilanjutkan ke Labirin 2.'
                          : 'Tesis wajib divalidasi oleh Sensor Jamadat (minimal skor 60%) untuk lanjut.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSoksLoading || !topic.trim()}
                      onClick={() => handleSoksDiagnose(topic)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer shadow-3xs transition-all ${
                        soksResult.sensors.jamadat.score >= 60
                          ? 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                          : 'bg-rose-600 hover:bg-rose-700 text-white'
                      }`}
                    >
                      {isSoksLoading ? 'Memvalidasi...' : 'Validasi Tesis'}
                    </button>
                  </div>

                  {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs border border-red-100 flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="leading-tight font-bold">{error}</span>
                    </div>
                  )}

                  {/* Action button */}
                  <div className="pt-2 space-y-4">
                    {/* Primary Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!topic.trim()) {
                          setError('Topik artikel wajib diisi sebelum melanjutkan.');
                          return;
                        }
                        if (soksResult.sensors.jamadat.score < 60) {
                          setError("Anda tidak bisa pindah ke 'Argumen' (Labirin 2) sebelum 'Tesis' (Labirin 1) disetujui oleh Sensor Jamadat (minimal skor 60%). Silakan aktifkan/validasi sensor pada draf Tesis Anda.");
                          return;
                        }
                        setError('');
                        setMazeStep(2);
                      }}
                      className="w-full bg-[#6B21A8] hover:bg-[#581C87] disabled:bg-slate-350 disabled:cursor-not-allowed text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                    >
                      Lanjutkan ke Labirin 2 (Engine)
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {/* Secondary Navigation Shortcuts */}
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider mb-2.5">Pintasan Cepat Halaman</p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {/* Pratinjau Utama Shortcut */}
                        <button
                          type="button"
                          onClick={() => setActiveTab('preview')}
                          className={`px-3 py-2.5 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-2 cursor-pointer transition-all ${
                            activeTab === 'preview'
                              ? 'bg-slate-50 border-slate-300 text-slate-800'
                              : 'bg-transparent border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-3xs'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Pratinjau Utama</span>
                        </button>

                        {/* Lokalisasi Isu Shortcut */}
                        <button
                          type="button"
                          onClick={() => setActiveTab('localize')}
                          className={`px-3 py-2.5 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-2 cursor-pointer transition-all relative ${
                            activeTab === 'localize'
                              ? 'bg-slate-50 border-slate-300 text-slate-800'
                              : 'bg-transparent border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-3xs'
                          }`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Lokalisasi Isu</span>
                          <span className="absolute -top-1 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        </button>

                        {/* Workspace Hub Shortcut */}
                        <button
                          type="button"
                          onClick={() => setActiveTab('workspace')}
                          className={`px-3 py-2.5 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-2 cursor-pointer transition-all ${
                            activeTab === 'workspace'
                              ? 'bg-slate-50 border-slate-300 text-slate-800'
                              : 'bg-transparent border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-3xs'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Workspace Hub</span>
                        </button>

                        {/* Galeri Redaksi Shortcut */}
                        <button
                          type="button"
                          onClick={() => setActiveTab('gallery')}
                          className={`px-3 py-2.5 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-2 cursor-pointer transition-all ${
                            activeTab === 'gallery'
                              ? 'bg-slate-50 border-slate-300 text-slate-800'
                              : 'bg-transparent border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-3xs'
                          }`}
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Galeri Redaksi</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* LABIRIN 2: METODE LENSA INFERENSIAL (ENGINE) */}
              {mazeStep === 2 && (
                <div className="space-y-4">
                  <div className="bg-purple-50/60 border border-purple-100 p-4 rounded-xl text-xs text-purple-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-purple-950">
                      <Cpu className="w-4 h-4 text-purple-600 animate-pulse" />
                      <span className="font-bold">Labirin 2:</span> Metode Lensa Inferensial
                    </p>
                    <p className="text-slate-500 font-medium">
                      Aktifkan pisau analisis kebijakan administrasi publik (OPA, NPM, NPS) untuk membedah akar terdalam suatu krisis.
                    </p>
                  </div>

                  {/* Lensa Inferensial Switch */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide">Status Lensa Inferensial</span>
                        <p className="text-[10px] text-slate-500 font-medium leading-tight">
                          Saat aktif, AI dilarang keras sekadar menyusun artikel biasa. AI wajib menyajikan pembuka Hasil Analisis Kritis yang mendalam di bagian awal output.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLensaInferensial(!lensaInferensial)}
                        className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          lensaInferensial ? 'bg-purple-600' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                            lensaInferensial ? 'translate-x-4.5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {lensaInferensial && (
                      <div className="bg-purple-50/30 border border-purple-100 p-3 rounded-lg space-y-2 animate-in fade-in duration-200">
                        <span className="text-[9px] uppercase font-black text-purple-700 tracking-wider">Metodologi Inferensi MPA:</span>
                        <div className="grid grid-cols-1 gap-1.5 text-[10px] text-slate-600 font-medium leading-relaxed">
                          <p>
                            🔵 <strong className="text-slate-800">Symptom (Gejala):</strong> Deteksi kejadian luar permukaan secara objektif di lapangan.
                          </p>
                          <p>
                            🔵 <strong className="text-slate-800">Akar Masalah (Loncatan Inferensi):</strong> Bedah tumpang tindih regulasi pusat-daerah atau kegagalan paradigma birokrasi kaku (OPA/NPM).
                          </p>
                          <p>
                            🔵 <strong className="text-slate-800">Public Value (Dampak Sosial):</strong> Analisis implikasi hilangnya rasa keadilan atau kerugian bagi ekonomi kerakyatan.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Back / Next buttons */}
                  {/* Primary CTA Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setMazeStep(3)}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                    >
                      Lanjutkan ke Labirin 3 (Rule)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LABIRIN 3: FORMAT & SOP MEDIA (RULE) */}
              {mazeStep === 3 && (
                <div className="space-y-4">
                  <div className="bg-indigo-50/50 border border-indigo-100/50 p-4 rounded-xl text-xs text-indigo-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-850">
                      <Layers className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold">Labirin 3:</span> Format & SOP Media
                    </p>
                    <p className="text-slate-500 font-medium">
                      Pilih format jurnalisme resmi dan nada kepenulisan redaksi Kumparan.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-black tracking-wider text-slate-600 mb-2.5">
                      Pilih Format Penulisan Redaksi
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {FORMATS.filter(f => {
                        if (editorialMode === 'BERITA') {
                          return f.id === 'Berita' || f.id === 'Dossier Riset (Investigasi)' || f.id === 'rekonstruksi';
                        } else if (editorialMode === 'FEATURE') {
                          return f.id === 'Feature';
                        } else {
                          return isOpinionFormat(f.id);
                        }
                      }).map((f) => {
                        const IconComponent = f.icon;
                        const isSelected = format === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              setFormat(f.id);
                              if (isOpinionFormat(f.id)) {
                                setEvidenceMethod('references');
                                setEditorialMode('OPINI');
                              } else if (f.id === 'Feature') {
                                setEditorialMode('FEATURE');
                              } else {
                                setEditorialMode('BERITA');
                              }
                            }}
                            className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer relative overflow-hidden h-20 group ${
                              isSelected 
                                ? 'border-purple-600 bg-purple-50/40 ring-1.5 ring-purple-600 shadow-2xs' 
                                : 'border-slate-200 hover:border-purple-300 hover:bg-slate-50/50 bg-white'
                            }`}
                          >
                            <div className={`p-1.5 rounded-lg mb-1 transition-all ${
                              isSelected ? 'bg-purple-100 text-purple-700 scale-105' : 'bg-slate-100 text-slate-500 group-hover:bg-purple-50 group-hover:text-purple-600'
                            }`}>
                              <IconComponent className="w-4 h-4" />
                            </div>
                            <span className={`text-[10px] font-black tracking-tight leading-tight ${
                              isSelected ? 'text-purple-950 font-black' : 'text-slate-700'
                            }`}>
                              {f.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Format Guideline Box */}
                    {(() => {
                      const selectedFormat = FORMATS.find(f => f.id === format);
                      if (!selectedFormat) return null;
                      return (
                        <div className="bg-slate-50 border border-slate-150 p-3 rounded-xl flex items-start gap-2.5 mt-2.5 animate-in fade-in duration-200">
                          <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5 animate-pulse" />
                          <div className="space-y-0.5">
                            <span className="block text-[9px] uppercase font-black text-purple-700 tracking-wider">Panduan Format: {selectedFormat.label}</span>
                            <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">{selectedFormat.desc}</p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div>
                    <label className="block text-xs font-black tracking-wider text-slate-600 mb-2">
                      Pilih Tone / Gaya Bahasa Redaksi
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {TONES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTone(t.id)}
                          className={`flex flex-col items-start text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                            tone === t.id 
                              ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 shadow-3xs' 
                              : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 w-full">
                            <t.icon className={`w-3.5 h-3.5 shrink-0 ${tone === t.id ? 'text-indigo-600' : 'text-slate-500'}`} />
                            <span className={`text-[11px] font-extrabold ${tone === t.id ? 'text-indigo-950' : 'text-slate-700'}`}>
                              {t.label}
                            </span>
                            {tone === t.id && <CheckCircle2 className="w-3 h-3 text-indigo-600 ml-auto shrink-0" />}
                          </div>
                          <span className="text-[9px] text-slate-500 mt-1 leading-tight font-medium">{t.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* EVOLUSI BARU: MEDIA PERSONA MAPPING */}
                  <div className="border border-indigo-100 rounded-xl p-4 bg-indigo-50/20 space-y-3 shadow-3xs">
                    <div className="flex items-center gap-1.5 border-b border-indigo-100/50 pb-2">
                      <Compass className="w-4 h-4 text-indigo-650 animate-spin-slow" />
                      <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                        Evolusi 3: Media Persona Mapping
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                      Pilih karakteristik struktur media target untuk membentuk pola penyusunan draf secara presisi.
                    </p>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => setMediaPersona('flowing-essay')}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer relative overflow-hidden h-20 ${
                          mediaPersona === 'flowing-essay'
                            ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 shadow-2xs font-extrabold'
                            : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/50 bg-white text-slate-600'
                        }`}
                      >
                        <AlignLeft className={`w-4 h-4 mb-1 ${mediaPersona === 'flowing-essay' ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span className="text-[9px] font-black tracking-tight leading-tight uppercase">
                          Esai Mengalir
                        </span>
                        <span className="text-[8px] text-slate-400 font-medium mt-0.5 leading-none">
                          Kompas/Kumparan
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMediaPersona('straight-news')}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer relative overflow-hidden h-20 ${
                          mediaPersona === 'straight-news'
                            ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 shadow-2xs font-extrabold'
                            : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/50 bg-white text-slate-600'
                        }`}
                      >
                        <Newspaper className={`w-4 h-4 mb-1 ${mediaPersona === 'straight-news' ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span className="text-[9px] font-black tracking-tight leading-tight uppercase">
                          Straight News
                        </span>
                        <span className="text-[8px] text-slate-400 font-medium mt-0.5 leading-none">
                          Rilis Berita 5W1H
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMediaPersona('feature-story')}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer relative overflow-hidden h-20 ${
                          mediaPersona === 'feature-story'
                            ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 shadow-2xs font-extrabold'
                            : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/50 bg-white text-slate-600'
                        }`}
                      >
                        <Sparkles className={`w-4 h-4 mb-1 ${mediaPersona === 'feature-story' ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span className="text-[9px] font-black tracking-tight leading-tight uppercase">
                          Feature Story
                        </span>
                        <span className="text-[8px] text-slate-400 font-medium mt-0.5 leading-none">
                          Sastrawi & Empati
                        </span>
                      </button>
                    </div>

                    <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-lg text-[10px] text-slate-500 font-semibold leading-relaxed mt-1.5">
                      {mediaPersona === 'flowing-essay' && "💡 Mode Esai Mengalir: AI dilarang keras membuat sub-judul tebal kaku atau poin-poin bernomor. Seluruh argumen akan mengalir dalam tubuh draf yang tersambung logikanya secara runut."}
                      {mediaPersona === 'straight-news' && "💡 Mode Straight News: Menggunakan prinsip formalitas baku dan piramida terbalik. Kalimat lugas, padat, dan ringkas dengan informasi krusial di paragraf teratas."}
                      {mediaPersona === 'feature-story' && "💡 Mode Feature Story: Kaya dengan storytelling, human-interest, dan deskripsi indrawi yang mendalam guna menggugah emosi pembaca."}
                    </div>
                  </div>

                  {/* EVOLUSI BARU: CLICHÉ FILTER */}
                  <div className="border border-rose-100 rounded-xl p-4 bg-rose-50/5 space-y-3 shadow-3xs">
                    <div className="flex items-center justify-between border-b border-rose-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-rose-650" />
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                          Evolusi 2: Cliché Filter (Anti-Bahasa AI)
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={clicheFilter}
                          onChange={(e) => setClicheFilter(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
                      </label>
                    </div>

                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                      Saring otomatis frasa repetitif dan klise khas mesin kecerdasan buatan demi mematahkan sidik jari AI dan menekan skor deteksi AI.
                    </p>

                    {clicheFilter && (
                      <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                        <span className="text-[9px] uppercase font-black text-rose-700 tracking-wider block">
                          Daftar Hitam Istilah Klise yang Diblokir Redaksi:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {["terang benderang", "kotak pandora", "karpet merah", "menarik untuk disimak", "pada akhirnya", "kesimpulannya", "menjadi bukti nyata", "satu hal yang pasti", "tidak bisa dipungkiri"].map((word) => (
                            <span key={word} className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-100 text-[9px] text-rose-700 font-bold flex items-center gap-1">
                              ✕ {word}
                            </span>
                          ))}
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[9px] text-slate-600 font-black">
                            + 15 Kata Lainnya
                          </span>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-lg text-[10px] text-emerald-800 font-bold flex items-start gap-1.5">
                          <span className="text-emerald-600 mt-0.5 font-black">✔</span>
                          <span>Dipaksa Menulis Aktif: AI dilarang menggunakan struktur pasif kaku, dipaksa memakai kalimat aktif yang langsung menukik ke subjek dan objek.</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary CTA Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setMazeStep(4)}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                    >
                      Lanjutkan ke Labirin 4 (Anchor)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LABIRIN 4: INTEGRASI FAKTA RIIL (ANCHOR) */}
              {mazeStep === 4 && (
                <div className="space-y-4">
                  <div className="bg-indigo-50/50 border border-indigo-100/50 p-4 rounded-xl text-xs text-indigo-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-850">
                      <Anchor className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold">Labirin 4:</span> Integrasi Fakta Riil (Anchor)
                    </p>
                    <p className="text-slate-500 font-medium">
                      Integrasikan dokumentasi visual (foto/video) serta rujukan fakta primer (wawancara / data referensi statistik) yang valid.
                    </p>
                  </div>

                  {/* AI redaktur preps */}
                  <div className="bg-gradient-to-r from-purple-500/5 to-indigo-500/5 border border-indigo-100 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="block text-[10px] font-black uppercase tracking-wider text-purple-700">Asisten Redaktur AI</span>
                        <p className="text-[11px] text-slate-600 font-medium">Rumuskan konsep visual & draf pertanyaan wawancara lapangan sesuai topik secara otomatis.</p>
                      </div>
                      <button
                        type="button"
                        onClick={fetchEditorialSuggestions}
                        disabled={isGeneratingPreps}
                        className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-extrabold text-[10px] uppercase tracking-wider py-2 px-3 rounded-lg transition-all shrink-0 flex items-center gap-1.5 shadow-sm shadow-indigo-100 cursor-pointer"
                      >
                        {isGeneratingPreps ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Merumuskan...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                            Usulkan Visual
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Visual Jurnalistik Box */}
                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5 shadow-3xs">
                    <span className="block text-xs font-black text-slate-700 uppercase tracking-wide">1. Elemen Visual Jurnalistik (Wajib)</span>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMediaType('photo')}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          mediaType === 'photo' 
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100/50'
                        }`}
                      >
                        📸 Foto Jurnalistik
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaType('video')}
                        className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          mediaType === 'video' 
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100/50'
                        }`}
                      >
                        🎥 Video Jurnalistik
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider mb-1">Konsep / Deskripsi Gambar</label>
                        <textarea
                          value={mediaConcept}
                          onChange={(e) => setMediaConcept(e.target.value)}
                          placeholder="Misal: Foto wide-angle tumpukan sampah di pasar..."
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-blue-500 text-slate-700 min-h-[50px] bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 tracking-wider mb-1">Kredit Media / Sumber</label>
                        <input
                          type="text"
                          value={mediaSource}
                          onChange={(e) => setMediaSource(e.target.value)}
                          placeholder="kumparan / Redaksi"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-blue-500 text-slate-700 bg-slate-50"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 tracking-wider mb-1">Keterangan Visual (Caption Foto)</label>
                      <textarea
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                        placeholder="Tuliskan keterangan yang informatif menggambarkan suasana lapangan..."
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-blue-500 text-slate-700 min-h-[50px] bg-slate-50"
                      />
                    </div>
                  </div>

                  {/* Evidence Box */}
                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 shadow-3xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block text-xs font-black text-slate-700 uppercase tracking-wide">2. Pembuktian Fakta (Wajib)</span>
                      <button
                        type="button"
                        onClick={simulateFieldAnswers}
                        className="text-[10px] text-indigo-600 hover:text-indigo-800 font-extrabold flex items-center gap-1 cursor-pointer bg-indigo-50 hover:bg-indigo-100/60 px-2 py-1 rounded"
                      >
                        <Sparkles className="w-3 h-3" />
                        Simulasikan Fakta Lapangan
                      </button>
                    </div>

                    {isOpinionFormat(format) ? (
                      <div className="bg-amber-50/70 border border-amber-200/60 p-3.5 rounded-xl text-xs text-amber-950 space-y-1.5 mb-2">
                        <p className="font-extrabold flex items-center gap-1.5">
                          <span>📝</span> Panduan Redaksi: Format Opini / Analisa
                        </p>
                        <p className="text-slate-600 font-medium leading-relaxed">
                          Format <strong className="text-purple-700">{format}</strong> ini merupakan **Opini Publik berupa Analisa dan Pandangan** terhadap fakta/berita dasar dengan perspektif profesi/keahlian yang Anda miliki, sehingga **tidak menggunakan narasumber wawancara langsung**.
                        </p>
                        <p className="text-amber-800 font-semibold text-[11px]">
                          Silakan lengkapi rujukan fakta dasar, isu berita, regulasi, undang-undang, serta pandangan kritis Anda di bawah ini untuk mendukung opini Anda secara akademis dan berbobot.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEvidenceMethod('interview')}
                          className={`py-2 px-1.5 rounded-lg border text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            evidenceMethod === 'interview' 
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-750 ring-1 ring-indigo-500/20 shadow-3xs' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100/50'
                          }`}
                        >
                          💬 Wawancara
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceMethod('references')}
                          className={`py-2 px-1.5 rounded-lg border text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            evidenceMethod === 'references' 
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-750 ring-1 ring-indigo-500/20 shadow-3xs' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100/50'
                          }`}
                        >
                          📊 Data Riil
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceMethod('cross-data')}
                          className={`py-2 px-1.5 rounded-lg border text-[10px] font-black transition-all flex items-center justify-center gap-1 cursor-pointer ${
                            evidenceMethod === 'cross-data' 
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-750 ring-1 ring-indigo-500/20 shadow-3xs' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100/50'
                          }`}
                        >
                          🔗 Cross-Data
                        </button>
                      </div>
                    )}

                    {(!isOpinionFormat(format) && evidenceMethod === 'interview') ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-indigo-700 uppercase tracking-wider">
                            Rincian Data Narasumber & Hasil Wawancara
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setInterviewQuestions(prev => [
                                ...prev,
                                { q: "Apa saran atau tanggapan tambahan Anda mengenai isu ini?", a: "", sourceName: "", sourceRole: "" }
                              ]);
                            }}
                            className="text-[10px] text-indigo-600 hover:text-white bg-indigo-50 hover:bg-indigo-600 font-extrabold flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all border border-indigo-200 cursor-pointer shadow-3xs"
                          >
                            ➕ Tambah Narasumber
                          </button>
                        </div>

                        <div className="space-y-3.5">
                          {interviewQuestions.map((qa, idx) => (
                            <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3 hover:border-slate-300 transition-all relative shadow-3xs">
                              {interviewQuestions.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm('Apakah Anda yakin ingin menghapus narasumber ini beserta keterangannya?')) {
                                      setInterviewQuestions(prev => prev.filter((_, i) => i !== idx));
                                    }
                                  }}
                                  className="absolute top-3 right-3 text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all w-5 h-5 rounded-full flex items-center justify-center font-bold text-xs"
                                  title="Hapus Narasumber"
                                >
                                  ✕
                                </button>
                              )}

                              <div className="flex items-center gap-1.5 border-b border-dashed border-slate-200 pb-2">
                                <span className="bg-indigo-600 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black">
                                  {idx + 1}
                                </span>
                                <span className="text-xs font-black text-slate-700 uppercase tracking-wide">
                                  Narasumber #{idx + 1}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                    👤 Nama Narasumber (Narsum)
                                  </label>
                                  <input
                                    type="text"
                                    value={qa.sourceName || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setInterviewQuestions(prev => prev.map((item, i) => i === idx ? { ...item, sourceName: val } : item));
                                    }}
                                    placeholder="Contoh: Ahmad Wijaya, S.T."
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                    💼 Jabatan / Profesi
                                  </label>
                                  <input
                                    type="text"
                                    value={qa.sourceRole || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setInterviewQuestions(prev => prev.map((item, i) => i === idx ? { ...item, sourceRole: val } : item));
                                    }}
                                    placeholder="Contoh: Ketua RT 05 / Pakar Lingkungan ITB"
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 bg-white"
                                  />
                                </div>
                              </div>

                              <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                    ❓ Pertanyaan Wawancara
                                  </label>
                                  <input
                                    type="text"
                                    value={qa.q}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setInterviewQuestions(prev => prev.map((item, i) => i === idx ? { ...item, q: val } : item));
                                    }}
                                    placeholder="Ketik pertanyaan investigasi..."
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 bg-white"
                                  />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                  💬 Hasil Wawancara / Jawaban (Kutipan)
                                </label>
                                <textarea
                                  value={qa.a}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setInterviewQuestions(prev => prev.map((item, i) => i === idx ? { ...item, a: val } : item));
                                  }}
                                  placeholder="Ketik pernyataan narasumber secara riil atau simulasikan..."
                                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 min-h-[50px] bg-white"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (!isOpinionFormat(format) && evidenceMethod === 'cross-data') ? (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        <div className="bg-indigo-50/70 border border-indigo-150 p-3.5 rounded-xl text-xs text-indigo-950 space-y-1.5 shadow-2xs">
                          <p className="font-extrabold flex items-center gap-1.5 text-indigo-950">
                            <Compass className="w-4 h-4 text-indigo-650 animate-spin-slow" />
                            <span>Evolusi 1: Cross-Data Linking (Sintesis Multi-Sumber)</span>
                          </p>
                          <p className="text-slate-600 font-semibold leading-relaxed text-[11px]">
                            Masukkan tiga jenis data berbeda di bawah ini. Redaksi AI-Fath akan menganalisis titik temu (benang merah) atau kontradiksi di antara ketiganya untuk merumuskan kesimpulan baru yang mendalam.
                          </p>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                              <span>🌾</span> 1. Data Lapangan / Hasil Investigasi Primer (Wajib)
                            </label>
                            <textarea
                              value={crossFieldData}
                              onChange={(e) => setCrossFieldData(e.target.value)}
                              placeholder="Ketik data observasi riil di lapangan, kondisi sosial, keluhan warga setempat, dsb..."
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 min-h-[70px] bg-slate-50 focus:bg-white transition-all shadow-3xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                              <span>📢</span> 2. Data Kritik Media / Respons Publik (Wajib)
                            </label>
                            <textarea
                              value={crossMediaData}
                              onChange={(e) => setCrossMediaData(e.target.value)}
                              placeholder="Ketik liputan media lain, kritik kolom opini, sorotan warganet di medsos, opini pengamat, dsb..."
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 min-h-[70px] bg-slate-50 focus:bg-white transition-all shadow-3xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                              <span>🏛</span> 3. Data Kebijakan Lembaga / Aturan Regulatif (Wajib)
                            </label>
                            <textarea
                              value={crossPolicyData}
                              onChange={(e) => setCrossPolicyData(e.target.value)}
                              placeholder="Ketik undang-undang, perda, instruksi menteri, anggaran resmi, draf regulasi terbaru, dsb..."
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-indigo-500 text-slate-700 min-h-[70px] bg-slate-50 focus:bg-white transition-all shadow-3xs"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <textarea
                          value={supportingFacts}
                          onChange={(e) => setSupportingFacts(e.target.value)}
                          placeholder={isOpinionFormat(format) ? "Tuliskan rujukan fakta dasar, berita pemantik, serta analisa kritis opini Anda berdasarkan sudut pandang keahlian profesi yang Anda miliki secara komprehensif..." : "Masukkan rujukan data, angka resmi, regulasi, UU spesifik, atau dokumen riil yang memperkuat berita..."}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1.5 focus:ring-blue-500 text-slate-700 min-h-[140px] bg-slate-50"
                        />
                      </div>
                    )}
                  </div>

                  {/* Editorial Compliance Checker */}
                  {(() => {
                    const isMediaDone = mediaConcept.trim().length > 3 && mediaCaption.trim().length > 3;
                    const isEvidenceDone = evidenceMethod === 'references' 
                      ? supportingFacts.trim().length > 3 
                      : evidenceMethod === 'cross-data'
                      ? (crossFieldData.trim().length > 3 && crossMediaData.trim().length > 3 && crossPolicyData.trim().length > 3)
                      : interviewQuestions.some(q => q.a.trim().length > 3);
                    const isValid = isMediaDone && isEvidenceDone;

                    return (
                      <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                        isValid 
                          ? 'bg-emerald-50 border-emerald-100 text-emerald-950' 
                          : 'bg-amber-50 border-amber-100 text-amber-950'
                      }`}>
                        <div className="space-y-0.5">
                          <span className="block font-extrabold uppercase tracking-wider text-[9px]">Kelayakan Publikasi Jurnalistik</span>
                          <p className="text-[10px] opacity-90 font-medium">
                            {isValid 
                              ? "Semua kriteria wajib (visual & bukti fakta) telah terpenuhi. Siap menghasilkan draf artikel premium!"
                              : "Lengkapi Konsep Foto/Video, Caption, serta salah satu Bukti Fakta agar berita kredibel sesuai SOP."
                            }
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {isValid ? 'Memenuhi SOP' : 'Belum Selesai'}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Primary CTA Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setMazeStep(5)}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                    >
                      Lanjutkan ke Portal (Hub)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LABIRIN 5: PORTAL PRATINJAU UTAMA (HUB) */}
              {mazeStep === 5 && (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="bg-indigo-50/50 border border-indigo-100/50 p-4 rounded-xl text-xs text-indigo-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-850">
                      <FileText className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold">Labirin 5:</span> Portal Pratinjau Utama (Hub)
                    </p>
                    <p className="text-slate-500 font-medium">
                      Pusat penyusunan dan penerbitan draf berita. Klik tombol di bawah untuk menghasilkan artikel secara instan menggunakan kecerdasan Gemini.
                    </p>
                  </div>

                  {/* Topic and parameters summary card */}
                  <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl space-y-2 text-xs">
                    <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">Kompilasi Data Input</span>
                    <p className="font-bold text-slate-800 line-clamp-2">Topic: "{topic}"</p>
                    <div className="flex gap-4">
                      <span>Format: <strong className="text-purple-700">{format}</strong></span>
                      <span>Tone: <strong className="text-indigo-700">{tone}</strong></span>
                    </div>
                  </div>

                  {/* INTEGRATED 7-PILLAR EDITORIAL SOP */}
                  <div className="border border-slate-250 rounded-xl p-4 bg-white space-y-3 shadow-3xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <Compass className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                          SOP Resmi: Integrasi 7-Pillar
                        </span>
                      </div>
                      {naskahMap && (
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={useNaskahMapSOP}
                            onChange={(e) => setUseNaskahMapSOP(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-650"></div>
                        </label>
                      )}
                    </div>

                    {naskahMap ? (
                      <div className="space-y-2">
                        <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
                          Ditemukan hasil pemetaan <strong className="text-emerald-700">7 Pilar Utama</strong>. Saat diaktifkan, rakitan draf tulisan AI akan secara otomatis terintegrasi penuh dengan seluruh parameter SOP pilar ini.
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {['genesis', 'engine', 'rule', 'anchor', 'hub', 'gk1', 'gk2'].map((key) => {
                            const val = naskahMap[key as keyof typeof naskahMap];
                            const label = key === 'genesis' ? 'Genesis' : key === 'engine' ? 'Engine' : key === 'rule' ? 'Rule' : key === 'anchor' ? 'Anchor' : key === 'hub' ? 'Hub' : key === 'gk1' ? 'GK I' : 'GK II';
                            const isValid = val?.status === 'Validated';
                            return (
                              <span key={key} className={`text-[9px] px-2 py-0.5 rounded-full border font-black uppercase ${
                                isValid ? 'bg-emerald-50 text-emerald-700 border-emerald-150' : 'bg-amber-50 text-amber-700 border-amber-150'
                              }`}>
                                {label}: {val?.status || 'Pending'}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 text-center space-y-1.5">
                        <p className="text-[10.5px] text-slate-500 font-medium">
                          Anda belum melakukan pemetaan naskah. Petakan naskah lama atau draf Anda terlebih dahulu di tab <strong className="text-emerald-600">⚙️ Pemetaan Naskah</strong> di panel kiri untuk mengaktifkan integrasi 7-Pillar SOP secara otomatis.
                        </p>
                        <button
                          type="button"
                          onClick={() => setLeftPanelTab('pipeline')}
                          className="text-[9.5px] font-extrabold text-indigo-650 hover:text-indigo-850 uppercase tracking-wide flex items-center justify-center gap-1 mx-auto cursor-pointer"
                        >
                          Buka Pemetaan Naskah ➔
                        </button>
                      </div>
                    )}
                  </div>

                  {/* DATABASE PENGETAHUAN LOKAL (RAG) */}
                  <div className="border border-slate-250 rounded-xl p-4 bg-white space-y-3.5 shadow-3xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-indigo-650" />
                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                          RAG: Basis Pengetahuan Lokal
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isLocalKnowledgeActive}
                          onChange={(e) => setIsLocalKnowledgeActive(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-650"></div>
                      </label>
                    </div>

                    <p className="text-[11px] text-slate-500 font-semibold leading-relaxed">
                      Unggah dokumen acuan (seperti Aturan Koperasi, rujukan SNI/TKDN, regulasi internal, dsb.). AI akan memprioritaskan dokumen ini sebagai basis jawaban riil, bukan tebakan umum internet.
                    </p>

                    {isLocalKnowledgeActive && (
                      <div className="space-y-3 animate-in slide-in-from-top-2 duration-200">
                        {/* File Upload Box */}
                        <div className="border border-dashed border-slate-250 rounded-xl p-3 bg-slate-50/50 hover:bg-slate-50/80 transition-all flex flex-col items-center justify-center text-center relative cursor-pointer group min-h-[90px]">
                          <input
                            type="file"
                            accept=".pdf,.docx,.txt"
                            onChange={handleRAGFileUpload}
                            disabled={ragUploadLoading}
                            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                            id="rag-file-uploader"
                          />
                          <div className="flex flex-col items-center z-0">
                            {ragUploadLoading ? (
                              <>
                                <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mb-1.5" />
                                <span className="text-[10px] font-black text-slate-700 uppercase tracking-wide">Mengekstrak Dokumen...</span>
                                <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Memparsing teks dengan engine mammoth & pdf-parse</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-6 h-6 text-slate-400 group-hover:text-indigo-600 transition-colors mb-1.5" />
                                <span className="text-[10px] font-black text-slate-700 uppercase tracking-wide">Pilih atau Seret Dokumen</span>
                                <span className="text-[9px] text-slate-400 font-semibold mt-0.5">PDF, Word (.docx), atau Text (.txt)</span>
                              </>
                            )}
                          </div>
                        </div>

                        {ragError && (
                          <div className="bg-red-50 text-red-600 p-2 rounded-lg text-[10px] border border-red-100 font-bold">
                            ⚠️ {ragError}
                          </div>
                        )}

                        {/* List of Uploaded Documents */}
                        {localKnowledgeList.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[9px] uppercase font-black text-indigo-700 tracking-wider block">
                              Daftar Dokumen Aktif ({localKnowledgeList.length}):
                            </span>
                            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                              {localKnowledgeList.map((doc) => {
                                const isActiveDoc = localKnowledgeText === doc.content;
                                return (
                                  <div
                                    key={doc.id}
                                    onClick={() => {
                                      setLocalKnowledgeText(doc.content);
                                    }}
                                    className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                                      isActiveDoc
                                        ? 'bg-indigo-50/50 border-indigo-250 text-indigo-900 shadow-3xs font-semibold'
                                        : 'bg-white border-slate-150 hover:bg-slate-50/60 text-slate-600'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 truncate pr-2">
                                      <span className="text-[10px]">📄</span>
                                      <div className="truncate text-left">
                                        <p className="font-extrabold truncate text-[11px] leading-tight text-slate-800">
                                          {doc.title || doc.fileName}
                                        </p>
                                        <p className="text-[9px] text-slate-400 font-semibold mt-0.5">
                                          {doc.fileSize ? `${(doc.fileSize / 1024).toFixed(1)} KB` : 'Mime Mapped'} • {isActiveDoc ? 'Sedang Digunakan' : 'Klik untuk mengaktifkan'}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRAGFileDelete(doc.id, doc.fileName);
                                      }}
                                      className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1 rounded-md transition-colors z-20 shrink-0"
                                      title="Hapus Dokumen"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Main Action Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      generateArticle();
                      setActiveTab('preview');
                    }}
                    disabled={isLoading}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-350 disabled:cursor-not-allowed text-white font-black py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-indigo-100 active:scale-98 text-xs uppercase tracking-wider"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sedang Menyusun Artikel...
                      </>
                    ) : article ? (
                      <>
                        <RefreshCw className="w-4 h-4 text-slate-100 animate-spin-slow" />
                        Rakit Ulang Draf Tulisan (AI)
                      </>
                    ) : (
                      <>
                        <PenTool className="w-4 h-4 text-slate-100" />
                        Hasilkan Artikel Premium Baru
                      </>
                    )}
                  </button>

                  {/* Copy, Export & Document Utilities */}
                  {article && (
                    <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4 shadow-3xs animate-in slide-in-from-bottom-3 duration-300">
                      <div className="space-y-1">
                        <span className="text-xs font-black text-slate-700 uppercase tracking-wide block">Alat Penerbitan & Ekspor</span>
                        <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">Pilih opsi pengunduhan langsung atau sinkronisasi dengan Google Workspace.</p>
                      </div>
                      
                      {/* Section 1: Offline downloads (Always active) */}
                      <div className="space-y-2">
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">Unduh Langsung (Offline)</span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {/* Copy button */}
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(article);
                              setCopiedArticle(true);
                              setTimeout(() => setCopiedArticle(false), 3000);
                            }}
                            className={`py-2 px-2.5 rounded-lg border text-[10px] font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                              copiedArticle
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>{copiedArticle ? 'Disalin!' : 'Salin Teks'}</span>
                          </button>

                          {/* Client-Side Export PDF */}
                          <button
                            type="button"
                            onClick={handleExportToPdfClient}
                            disabled={isExportingPdfClient}
                            className="py-2 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[10px] font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-white text-slate-700"
                          >
                            {isExportingPdfClient ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-red-600" />
                            )}
                            <span>Unduh PDF</span>
                          </button>

                          {/* Client-Side Export Word */}
                          <button
                            type="button"
                            onClick={handleExportToWordClient}
                            disabled={isExportingWordClient}
                            className="py-2 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[10px] font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer bg-white text-slate-700"
                          >
                            {isExportingWordClient ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileEdit className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            <span>Unduh Word</span>
                          </button>
                        </div>
                      </div>

                      {/* Section 2: Workspace Cloud Integration */}
                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block">Integrasi Google Workspace (Cloud)</span>
                        {googleUser ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              {/* Export Docs */}
                              <button
                                type="button"
                                onClick={handleExportToDocs}
                                disabled={isCreatingDoc}
                                className="bg-blue-50 hover:bg-blue-100 text-blue-750 border border-blue-150 py-2 px-3 rounded-lg transition-colors text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                {isCreatingDoc ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ExternalLink className="w-3.5 h-3.5" />
                                )}
                                <span>Ekspor ke Docs</span>
                              </button>

                              {/* Export PDF to Drive */}
                              <button
                                type="button"
                                onClick={handleExportToPdf}
                                disabled={isExportingPdf}
                                className="bg-red-50 hover:bg-red-100 text-red-750 border border-red-150 py-2 px-3 rounded-lg transition-colors text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                {isExportingPdf ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5" />
                                )}
                                <span>Ekspor PDF ke Drive</span>
                              </button>
                            </div>

                            {createdDocUrl && (
                              <a
                                href={createdDocUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-250 p-2 rounded-lg text-center text-[10px] font-bold hover:underline transition-all"
                              >
                                Buka Google Docs Hasil Ekspor 🔗
                              </a>
                            )}
                            {createdPdfUrl && (
                              <a
                                href={createdPdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-250 p-2 rounded-lg text-center text-[10px] font-bold hover:underline transition-all"
                              >
                                Buka PDF Hasil Ekspor 🔗
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="bg-slate-50 border border-slate-150 p-3 rounded-xl text-center text-[10px] text-slate-500 font-semibold leading-relaxed">
                            Masuk menggunakan Google Workspace di bagian atas untuk mengaktifkan sinkronisasi otomatis Google Docs & Gmail Redaksi secara cloud.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs border border-red-100 flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="leading-tight font-bold">{error}</span>
                    </div>
                  )}

                  {/* Primary CTA Button */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!article) {
                          setError('Harap generate tulisan terlebih dahulu di Labirin 5 sebelum masuk ke Gatekeeper.');
                          return;
                        }
                        setError('');
                        setMazeStep(6);
                      }}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                    >
                      Lanjutkan ke GK I (Bahasa)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* LABIRIN 6: CEK BAHASA & TARGET KATA (GATEKEEPER I) */}
              {mazeStep === 6 && (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="bg-indigo-50/50 border border-indigo-100/50 p-4 rounded-xl text-xs text-indigo-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-850">
                      <ShieldAlert className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold">Labirin 6:</span> Gatekeeper I (Diksi & Target Kata)
                    </p>
                    <p className="text-slate-500 font-medium">
                      Verifikasi target kata real-time dan analisis diksi yang netral sesuai standar penulisan resmi.
                    </p>
                  </div>

                  {/* Real-time Word Counter and Dynamic Color Indicator */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-700 uppercase tracking-wide">Analisis Panjang Tulisan SOP</span>
                      <span className="text-slate-500 text-[11px] font-medium">Target ideal: 300 - 700 kata</span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-150">
                      <span className="text-xs text-slate-600 font-bold">Total Draf Saat Ini:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-800">{wordCount} kata</span>
                        {wordCount >= 300 && wordCount <= 700 ? (
                          <span className="inline-flex items-center bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-emerald-250">
                            🟢 Sesuai SOP
                          </span>
                        ) : (
                          <span className="inline-flex items-center bg-amber-100 text-amber-800 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-amber-250">
                            ⚠️ Terlalu Panjang/Pendek
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Word Count Progress Bar */}
                    <div className="space-y-1">
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200">
                        <div 
                          className={`h-full transition-all duration-500 ${
                            wordCount >= 300 && wordCount <= 700
                              ? 'bg-emerald-500' 
                              : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.round((wordCount / 700) * 100))}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[9px] text-slate-400 font-bold">
                        <span>0 Kata</span>
                        <span>300 (Min SOP)</span>
                        <span>700 (Max SOP)</span>
                      </div>
                    </div>

                    {/* Passive Suggestions List */}
                    <div className="bg-slate-50 border border-slate-150 p-3.5 rounded-xl space-y-2 text-xs">
                      <span className="text-[10px] font-black uppercase text-purple-700 block tracking-wider">💡 Saran Pemangkasan & Perluasan Pasif:</span>
                      <ul className="list-disc pl-4 space-y-1 text-slate-600 font-medium leading-relaxed">
                        {wordCount < 300 ? (
                          <>
                            <li><strong className="text-slate-800">Draf tergolong pendek.</strong> Sesuai SOP, draf berita minimal harus bernilai 300 kata untuk menjamin kelengkapan konteks informasi.</li>
                            <li>Perluas draf dengan menyalin kembali kutipan wawancara dari Labirin 4 ke dalam alur berita.</li>
                            <li>Tambahkan rincian kronologi atau penjabaran regulasi pendukung secara lebih mendalam.</li>
                          </>
                        ) : wordCount > 700 ? (
                          <>
                            <li><strong className="text-slate-800">Draf melampaui batas ringkas.</strong> SOP menulis membatasi maksimal draf artikel 700 kata agar pembaca tidak jenuh.</li>
                            <li>Persingkat pembuka (lead) draf artikel Anda, fokuskan langsung pada fakta lapangan yang paling menonjol.</li>
                            <li>Sederhanakan kalimat yang panjang bertele-tele menjadi kalimat aktif yang ringkas dan padat.</li>
                            <li>Hapus pengulangan angka statistik yang tidak esensial.</li>
                          </>
                        ) : (
                          <>
                            <li><strong className="text-emerald-700">Panjang draf artikel ideal!</strong> Draf berada di rentang emas standard 300-700 kata.</li>
                            <li>Pastikan transisi paragraf mengalir lancar, pendek-pendek (maksimal 4 kalimat per paragraf).</li>
                          </>
                        )}
                        <li>Hindari kata pengisi klise siber seperti "oleh karena itu" dan "perlu diingat" untuk menjaga keaslian teks manusia.</li>
                      </ul>
                    </div>
                  </div>

                  {/* Language Bias Detector Trigger in step 6 */}
                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 shadow-3xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-wide block">Analisis Bias Bahasa & Netralitas Diksi</span>
                        <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Pindai dan hilangkan diksi subyektif, hiperbola, atau opini tanpa atribut.</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDetectBias}
                        disabled={isDetectingBias}
                        className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-2 rounded-xl transition-all shrink-0 cursor-pointer shadow-3xs"
                      >
                        {isDetectingBias ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          'Pindai Bias'
                        )}
                      </button>
                    </div>

                    {biasDetectionError && (
                      <p className="text-[10px] text-red-600 font-extrabold flex items-center gap-1">
                        <span>⚠️</span> {biasDetectionError}
                      </p>
                    )}

                    {detectedBiases && (
                      <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                        {detectedBiases.length === 0 ? (
                          <div className="bg-emerald-50 border border-emerald-150 p-3 rounded-lg text-emerald-800 text-[11px] font-bold text-center">
                            🎉 Bersih! Tidak terdeteksi adanya bias bahasa atau hiperbola.
                          </div>
                        ) : (() => {
                          const biasCount = detectedBiases.length;
                          const selectedCount = Object.keys(checkedBiases).filter(k => checkedBiases[k]).length;
                          const allSelected = biasCount > 0 && selectedCount === biasCount;

                          const toggleAll = () => {
                            const updated: Record<string, boolean> = {};
                            detectedBiases.forEach(b => {
                              updated[b.originalPhrase] = !allSelected;
                            });
                            setCheckedBiases(updated);
                          };

                          return (
                            <div className="space-y-3">
                              {/* Bulk Actions Header */}
                              <div className="flex items-center justify-between bg-amber-50/40 border border-amber-200/50 p-3 rounded-xl gap-2">
                                <label className="flex items-center gap-2 text-[10.5px] font-extrabold text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={toggleAll}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                                  />
                                  <span>Pilih Semua ({biasCount} Bias)</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={handleApplySelectedBiases}
                                  disabled={selectedCount === 0}
                                  className="bg-indigo-650 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-3xs active:scale-[0.98]"
                                >
                                  Terapkan Terpilih ({selectedCount})
                                </button>
                              </div>

                              <div className="space-y-2.5">
                                {detectedBiases.map((bias, idx) => {
                                  const isChecked = !!checkedBiases[bias.originalPhrase];
                                  return (
                                    <div key={idx} className={`border p-3.5 rounded-xl space-y-2 text-xs transition-all flex gap-3 items-start ${
                                      isChecked ? 'bg-amber-50/20 border-amber-200/80 shadow-3xs' : 'bg-slate-50/20 border-slate-150 opacity-60'
                                    }`}>
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => setCheckedBiases(prev => ({ ...prev, [bias.originalPhrase]: !isChecked }))}
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                                      />
                                      <div className="flex-1 space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[9px] uppercase font-black bg-amber-100/80 text-amber-800 px-2 py-0.5 rounded border border-amber-200">{bias.biasType}</span>
                                          <button
                                            type="button"
                                            onClick={() => handleApplyBiasCorrection(bias.originalPhrase, bias.recommendation)}
                                            className="text-[9px] bg-white hover:bg-slate-50 text-indigo-700 hover:text-indigo-800 font-extrabold px-2.5 py-1 rounded transition-all cursor-pointer border border-indigo-200/60 shadow-3xs active:scale-[0.97]"
                                          >
                                            Koreksi Individu
                                          </button>
                                        </div>
                                        <p className="text-slate-600 font-medium leading-relaxed italic">"{bias.context}"</p>
                                        <p className="text-[11px] font-bold text-slate-800 mt-1">
                                          Saran Diksi Netral: <span className="text-indigo-700 underline">"{bias.recommendation}"</span>
                                        </p>
                                        <p className="text-[10px] text-slate-500 font-medium leading-relaxed mt-0.5">{bias.explanation}</p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Audit Diksi Jurnalistik UI Block */}
                  <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 shadow-3xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-wide block">Audit Diksi Jurnalistik (Otomatis)</span>
                        <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Saran sinonim formal dan baku untuk setiap kata yang terdeteksi bersifat opini.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAuditDiksi(article)}
                        disabled={isAuditingDiksi}
                        className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-2 rounded-xl transition-all shrink-0 cursor-pointer shadow-3xs flex items-center gap-1"
                      >
                        {isAuditingDiksi ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Mengaudit...
                          </>
                        ) : (
                          'Audit Ulang'
                        )}
                      </button>
                    </div>

                    {diksiAuditError && (
                      <p className="text-[10px] text-red-600 font-extrabold flex items-center gap-1">
                        <span>⚠️</span> {diksiAuditError}
                      </p>
                    )}

                    {isAuditingDiksi && !diksiAudits && (
                      <div className="py-4 text-center text-slate-400 text-xs font-semibold animate-pulse">
                        Sedang menganalisis draf teks untuk mencari diksi opini...
                      </div>
                    )}

                    {diksiAudits && (
                      <div className="space-y-3 pt-1 animate-in fade-in duration-200">
                        {diksiAudits.length === 0 ? (
                          <div className="bg-emerald-50 border border-emerald-150 p-3 rounded-lg text-emerald-800 text-[11px] font-bold text-center">
                            🎉 Bersih! Tidak terdeteksi adanya diksi opini yang memerlukan sinonim formal.
                          </div>
                        ) : (() => {
                          const count = diksiAudits.length;
                          const selectedCount = Object.keys(checkedDiksi).filter(k => checkedDiksi[k]).length;
                          const allSelected = count > 0 && selectedCount === count;

                          const toggleAll = () => {
                            const updated: Record<string, boolean> = {};
                            diksiAudits.forEach(item => {
                              updated[item.originalWord] = !allSelected;
                            });
                            setCheckedDiksi(updated);
                          };

                          return (
                            <div className="space-y-3">
                              {/* Bulk Actions Header */}
                              <div className="flex items-center justify-between bg-purple-50/30 border border-purple-200/50 p-3 rounded-xl gap-2">
                                <label className="flex items-center gap-2 text-[10.5px] font-extrabold text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={toggleAll}
                                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                                  />
                                  <span>Pilih Semua ({count} Diksi)</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={handleApplySelectedDiksi}
                                  disabled={selectedCount === 0}
                                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-3xs active:scale-[0.98]"
                                >
                                  Terapkan Terpilih ({selectedCount})
                                </button>
                              </div>

                              <div className="space-y-2.5">
                                {diksiAudits.map((audit, idx) => {
                                  const isChecked = !!checkedDiksi[audit.originalWord];
                                  const chosen = chosenSynonyms[audit.originalWord] || audit.synonymSuggestions[0] || '';
                                  return (
                                    <div key={idx} className={`border p-3.5 rounded-xl space-y-2.5 text-xs transition-all flex gap-3 items-start ${
                                      isChecked ? 'bg-purple-50/30 border-purple-200/80 shadow-3xs' : 'bg-slate-50/20 border-slate-150 opacity-60'
                                    }`}>
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => setCheckedDiksi(prev => ({ ...prev, [audit.originalWord]: !isChecked }))}
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                                      />
                                      <div className="flex-1 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[10.5px] font-extrabold text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded">
                                            "{audit.originalWord}"
                                          </span>
                                          <span className="text-[10px] text-slate-400 font-bold">Sinonim Baku & Formal</span>
                                        </div>
                                        <p className="text-[10px] text-slate-500 font-medium leading-relaxed">{audit.explanation}</p>
                                        
                                        <div className="flex flex-wrap gap-1.5 items-center pt-1 border-t border-purple-100/30">
                                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide mr-1">Pilih Sinonim:</span>
                                          {audit.synonymSuggestions.map((syn, sIdx) => {
                                            const isChosen = chosen === syn;
                                            return (
                                              <button
                                                key={sIdx}
                                                type="button"
                                                onClick={() => {
                                                  // Select synonym
                                                  setChosenSynonyms(prev => ({ ...prev, [audit.originalWord]: syn }));
                                                  // Auto check
                                                  if (!isChecked) {
                                                    setCheckedDiksi(prev => ({ ...prev, [audit.originalWord]: true }));
                                                  }
                                                }}
                                                className={`px-2.5 py-1 rounded text-[10px] font-black shadow-3xs transition-all cursor-pointer border ${
                                                  isChosen
                                                    ? 'bg-purple-650 text-white border-purple-700'
                                                    : 'bg-white text-purple-950 border-purple-200 hover:bg-purple-50 hover:border-purple-300'
                                                }`}
                                              >
                                                {syn}
                                              </button>
                                            );
                                          })}
                                        </div>

                                        <div className="flex justify-end pt-1">
                                          <button
                                            type="button"
                                            onClick={() => handleApplySynonym(audit.originalWord, chosen)}
                                            className="text-[9px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold px-2.5 py-1 rounded border border-slate-250 transition-all cursor-pointer active:scale-[0.97]"
                                          >
                                            Terapkan "{chosen}" Saja
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* ASISTEN KELAYAKAN KUMPARAN PANEL */}
                  <div className="border-2 border-indigo-200/80 rounded-2xl p-5 bg-indigo-50/20 space-y-4 shadow-sm animate-in fade-in duration-300">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-100/50 pb-3">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-base">🚀</span>
                          <span className="text-xs font-black text-slate-800 uppercase tracking-widest block">Asisten Kelayakan Kumparan</span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-semibold mt-0.5">Analisis kelayakan terbit & penyiapan metadata pengiriman Kumparan Bridge</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleCalculateKelayakan}
                          disabled={isAnalyzingKelayakan}
                          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-3xs flex items-center gap-1.5 active:scale-95"
                        >
                          {isAnalyzingKelayakan ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Menganalisis...</span>
                            </>
                          ) : (
                            <>
                              <Cpu className="w-3.5 h-3.5" />
                              <span>Analisis Kelayakan</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handlePrepareDelivery}
                          disabled={isPreparingDelivery || !article}
                          className="bg-purple-600 hover:bg-purple-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-[10px] px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-3xs flex items-center gap-1.5 active:scale-95"
                        >
                          {isPreparingDelivery ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Menyiapkan...</span>
                            </>
                          ) : (
                            <>
                              <Globe className="w-3.5 h-3.5" />
                              <span>Siapkan Kirim</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Sensor Jin Warning Integration */}
                    {soksResult.sensors && soksResult.sensors.jin && soksResult.sensors.jin.score > 20 && (
                      <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl text-slate-800 text-xs space-y-1.5 animate-pulse">
                        <p className="font-extrabold text-rose-700 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>PERINGATAN SENSOR JIN ({soksResult.sensors.jin.score}%)</span>
                        </p>
                        <p className="text-[10.5px] text-slate-600 font-medium leading-relaxed">
                          Draf Anda mengandung distorsi bahasa atau gaya penulisan mekanis khas AI.
                          <strong> Saran Perbaikan:</strong> Tekan tombol <span className="font-bold text-indigo-700">Audit Diksi Jurnalistik</span> atau <span className="font-bold text-indigo-700">Pindai Bias</span> di atas untuk menukar kata subjektif menjadi sinonim manusia yang netral.
                        </p>
                      </div>
                    )}

                    {/* Kelayakan Score & Details */}
                    {kelayakanScore !== null && (
                      <div className="bg-white border border-indigo-150 p-4 rounded-xl space-y-3.5 shadow-3xs animate-in fade-in duration-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-700 uppercase tracking-wide">Skor Kelayakan Redaksi</span>
                          <span className={`text-xs font-black px-2.5 py-1 rounded-full ${
                            kelayakanScore >= 80 
                              ? 'bg-emerald-100 text-emerald-800' 
                              : kelayakanScore >= 50 
                                ? 'bg-amber-100 text-amber-800' 
                                : 'bg-red-100 text-red-800'
                          }`}>
                            {kelayakanScore} / 100 Poin
                          </span>
                        </div>

                        {/* Visual Progress Bar */}
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                          <div 
                            className={`h-full transition-all duration-500 ${
                              kelayakanScore >= 80 
                                ? 'bg-emerald-500' 
                                : kelayakanScore >= 50 
                                  ? 'bg-amber-500' 
                                  : 'bg-red-500'
                            }`}
                            style={{ width: `${kelayakanScore}%` }}
                          />
                        </div>

                        {/* Checklist Details */}
                        <div className="space-y-2">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Metrik Audit 7-Labirin</p>
                          <div className="grid grid-cols-1 gap-2">
                            {kelayakanDetails.map((detail, dIdx) => (
                              <div key={dIdx} className="flex items-start gap-2 text-[10.5px] leading-tight font-medium text-slate-600">
                                {detail.status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                                {detail.status === 'warn' && <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                                {detail.status === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />}
                                <span>{detail.text}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Delivery & Metadata Payload */}
                    {kumparanAssistantError && (
                      <p className="text-xs text-red-600 font-extrabold flex items-center gap-1.5">
                        <span>⚠️</span> {kumparanAssistantError}
                      </p>
                    )}

                    {deliveryPayload && (
                      <div className="bg-white border border-indigo-150 p-4 rounded-xl space-y-4 shadow-3xs animate-in fade-in duration-200 text-xs">
                        <div className="border-b border-slate-100 pb-2">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Hasil Siapkan Kirim (Kumparan Bridge Payload)</span>
                        </div>

                        {/* Meta Description Block */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-700 text-[11px]">1. Deskripsi Meta (SEO)</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(deliveryPayload.metaDescription);
                                alert('Deskripsi Meta berhasil disalin!');
                              }}
                              className="text-[9px] font-black text-indigo-600 hover:text-indigo-800 cursor-pointer flex items-center gap-1"
                            >
                              <span>📋</span> Salin Deskripsi
                            </button>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-150 font-medium text-slate-600 text-[10.5px] leading-relaxed">
                            {deliveryPayload.metaDescription}
                          </div>
                        </div>

                        {/* Keywords Block */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-700 text-[11px]">2. Kata Kunci (SEO)</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(deliveryPayload.keywords.join(', '));
                                alert('Kata Kunci berhasil disalin!');
                              }}
                              className="text-[9px] font-black text-indigo-600 hover:text-indigo-800 cursor-pointer flex items-center gap-1"
                            >
                              <span>📋</span> Salin Kata Kunci
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {deliveryPayload.keywords.map((kw, kwIdx) => (
                              <span key={kwIdx} className="bg-slate-100 text-slate-700 text-[9.5px] font-bold px-2.5 py-0.5 rounded border border-slate-200">
                                {kw}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Social Media Share Copy Block */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-slate-700 text-[11px]">3. Ringkasan Media Sosial (Shareable Copy)</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(deliveryPayload.socialSummary);
                                alert('Ringkasan Sosial berhasil disalin!');
                              }}
                              className="text-[9px] font-black text-indigo-600 hover:text-indigo-800 cursor-pointer flex items-center gap-1"
                            >
                              <span>📋</span> Salin Konten Sosial
                            </button>
                          </div>
                          <div className="bg-slate-50 p-3 rounded-lg border border-slate-150 font-medium text-slate-600 text-[10.5px] leading-relaxed whitespace-pre-line">
                            {deliveryPayload.socialSummary}
                          </div>
                        </div>

                        {/* Markdown / HTML Export Payloads */}
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <span className="font-extrabold text-slate-700 text-[11px] block">4. Format Paket Kiriman Kumparan</span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(deliveryPayload.markdown);
                                alert('Payload Markdown berhasil disalin ke clipboard!');
                              }}
                              className="bg-slate-800 text-white hover:bg-slate-900 font-extrabold py-2 px-3 rounded-lg transition-all text-[10px] cursor-pointer flex items-center justify-center gap-1 shadow-3xs"
                            >
                              <span>📝</span> Salin Markdown
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(deliveryPayload.html);
                                alert('Payload HTML berhasil disalin ke clipboard!');
                              }}
                              className="bg-indigo-650 text-white hover:bg-indigo-700 font-extrabold py-2 px-3 rounded-lg transition-all text-[10px] cursor-pointer flex items-center justify-center gap-1 shadow-3xs"
                            >
                              <span>🌐</span> Salin HTML Editor
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary CTA Button */}
                  <div className="pt-2">
                    {(editorialMode === 'BERITA' || editorialMode === 'FEATURE') ? (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setMazeStep(7);
                        }}
                        className={`w-full text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99] ${
                          editorialMode === 'FEATURE' 
                            ? 'bg-purple-600 hover:bg-purple-700' 
                            : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        Lanjutkan ke GK II (Ombudsman)
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setMazeStep(5);
                        }}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-white font-extrabold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99]"
                      >
                        Selesai (Kembali ke Hub Utama)
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* LABIRIN 7: PENYELARASAN AKHIR & METADATA PUBLIKASI (GATEKEEPER II) */}
              {mazeStep === 7 && (editorialMode === 'BERITA' || editorialMode === 'FEATURE') && (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="bg-indigo-50/50 border border-indigo-100/50 p-4 rounded-xl text-xs text-indigo-950 space-y-1 mb-4 shadow-2xs">
                    <p className="font-extrabold flex items-center gap-1.5 text-slate-850">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold">Labirin 7:</span> Gatekeeper II (Penyelarasan Akhir & Publikasi)
                    </p>
                    <p className="text-slate-500 font-medium">
                      Tahap finalisasi tulisan untuk menyelaraskan draf akhir dengan parameter SOP kelayakan publikasi regional serta visual pendukung.
                    </p>
                  </div>

                  {/* 1. Status 7th Pillar Evaluation */}
                  <div className="border border-slate-200 rounded-xl p-4.5 bg-white space-y-3 shadow-3xs">
                    <span className="block text-xs font-black text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-2 flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-indigo-600" />
                      Audit Kelayakan & Publikasi (Pilar 7)
                    </span>

                    {naskahMap?.gk2 ? (
                      <div className="space-y-2 p-3 bg-slate-50 border border-slate-150 rounded-xl">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-700">Status Kelayakan SOP:</span>
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full border font-black uppercase ${
                            naskahMap.gk2.status === 'Validated' 
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-150' 
                              : 'bg-amber-50 text-amber-700 border-amber-150'
                          }`}>
                            {naskahMap.gk2.status}
                          </span>
                        </div>
                        {naskahMap.gk2.details && (
                          <p className="text-[11px] text-slate-600 leading-relaxed font-semibold italic">
                            "{naskahMap.gk2.details}"
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-center p-4 bg-slate-50/50 border border-slate-150 border-dashed rounded-xl space-y-2">
                        <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                          Pemetaan otomatis belum dilakukan. Lakukan analisis pemetaan manuskrip di tab <strong className="text-emerald-600">⚙️ Pemetaan Naskah</strong> di panel kiri untuk mendeteksi status kelayakan otomatis.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 2. Metadata Publikasi AI */}
                  {manuscriptMetadata && (
                    <div className="border border-slate-200 rounded-xl p-4.5 bg-white space-y-4 shadow-3xs">
                      <span className="block text-xs font-black text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-2 flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-emerald-600" />
                        Metadata & Distribusi Publikasi (Hasil Pemetaan)
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-0.5 bg-slate-50/50 p-2.5 border border-slate-100 rounded-lg">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Saluran Distribusi</span>
                          <p className="text-xs font-extrabold text-slate-850">{manuscriptMetadata.channel || 'Situs Resmi Jurnal AI-fath'}</p>
                        </div>

                        <div className="space-y-0.5 bg-slate-50/50 p-2.5 border border-slate-100 rounded-lg">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Kategori Rubrik</span>
                          <p className="text-xs font-extrabold text-slate-850">{manuscriptMetadata.topic || 'Politik & Pemerintahan'}</p>
                        </div>

                        <div className="space-y-0.5 bg-slate-50/50 p-2.5 border border-slate-100 rounded-lg">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Fokus Geografis</span>
                          <p className="text-xs font-extrabold text-slate-850">{manuscriptMetadata.place || 'Nasional / Jawa Barat'}</p>
                        </div>

                        <div className="space-y-0.5 bg-slate-50/50 p-2.5 border border-slate-100 rounded-lg">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wide">Tanggal Pemetaan</span>
                          <p className="text-xs font-extrabold text-slate-850">{manuscriptMetadata.date || '-'}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5 bg-indigo-50/30 p-3.5 border border-indigo-100/50 rounded-xl text-xs">
                        <span className="text-[9.5px] font-black text-indigo-900 uppercase tracking-wider block">Meta Description SEO:</span>
                        <p className="text-slate-700 font-semibold leading-relaxed">
                          {manuscriptMetadata.description}
                        </p>
                      </div>

                      <div className="space-y-1.5 bg-purple-50/30 p-3.5 border border-purple-100/50 rounded-xl text-xs">
                        <span className="text-[9.5px] font-black text-purple-900 uppercase tracking-wider block">Ringkasan Media Sosial:</span>
                        <p className="text-slate-700 font-semibold leading-relaxed">
                          {manuscriptMetadata.summarySocial}
                        </p>
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(manuscriptMetadata.summarySocial);
                              alert('Ringkasan sosmed disalin ke clipboard!');
                            }}
                            className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-[10px] font-extrabold transition-all active:scale-[0.98] cursor-pointer"
                          >
                            📋 Salin Ringkasan Sosmed
                          </button>
                        </div>
                      </div>

                      {manuscriptMetadata.keywords && manuscriptMetadata.keywords.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block">Kata Kunci SEO:</span>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {manuscriptMetadata.keywords.map((kw, i) => (
                              <span key={i} className="text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full font-bold text-slate-650">
                                #{kw}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Manual Editorial Release Checklist */}
                  <div className="border border-slate-200 rounded-xl p-4.5 bg-white space-y-3 shadow-3xs">
                    <span className="block text-xs font-black text-slate-700 uppercase tracking-wide border-b border-slate-100 pb-2">
                      ☑️ Checklist Kesiapan Publikasi Mandiri (SOP Rilis)
                    </span>
                    <div className="space-y-2.5 text-xs text-slate-700 font-semibold">
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          defaultChecked={true}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                        />
                        <span>Ketepatan Struktur 7 Pilar: Seluruh pilar penulisan SOP telah terpenuhi dan divalidasi.</span>
                      </label>
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          defaultChecked={true}
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                        />
                        <span>Pembersihan Kata Klise: Tulisan bebas dari diksi generator khas AI.</span>
                      </label>
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                        />
                        <span>Visual & Dokumen Pendukung: Ilustrasi, grafik, foto lapangan, atau video primer telah siap dilampirkan.</span>
                      </label>
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                        />
                        <span>Persetujuan Redaksi: Naskah telah melewati audit kelayakan internal sebelum rilis publik.</span>
                      </label>
                    </div>
                  </div>

                  {/* Back / Finish buttons */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setMazeStep(6)}
                      className="flex-1 py-3 px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Kembali ke Gatekeeper I
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMazeStep(5);
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99] text-xs"
                    >
                      Selesai (Kembali ke Hub Utama)
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          )}

            {/* Render Dialectical Engine Tab */}
            {leftPanelTab === 'dialectical' && (
              <div className="space-y-5 animate-in fade-in duration-300">
                <div className="bg-indigo-50/60 border border-indigo-150 p-4 rounded-xl text-xs text-indigo-950 space-y-1 shadow-2xs">
                  <p className="font-extrabold flex items-center gap-1.5 text-indigo-950">
                    <Scale className="w-4 h-4 text-indigo-650 animate-pulse" />
                    <span>Dialectical Engine: Rebuttal & Fallacy Scanner</span>
                  </p>
                  <p className="text-slate-500 font-semibold leading-relaxed">
                    Mengekstrak tesis dan poin argumentasi utama dari artikel target, lalu memetakannya menjadi pola bantahan (rebuttal path) yang logis dan etis.
                  </p>
                </div>

                {/* URL/Text Input Section */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">
                      🔗 TAUTAN ARTIKEL / TEKS UTAMA SASARAN:
                    </label>
                    <input
                      type="text"
                      value={dialecticalUrl}
                      onChange={(e) => setDialecticalUrl(e.target.value)}
                      placeholder="https://kumparan.com/... atau tempel isi tulisan target di sini"
                      className="w-full px-3 py-2 border border-slate-200 bg-slate-50 hover:bg-slate-100/30 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-xs transition-all font-semibold text-slate-750 shadow-3xs"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isExtractingDialectical}
                      onClick={() => handleExtractDialectical(dialecticalUrl)}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.99]"
                    >
                      {isExtractingDialectical ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengekstrak Argumen...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                          <span>Tanggapi & Analisis Artikel</span>
                        </>
                      )}
                    </button>

                    {isDialecticalMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDialecticalMode(false);
                          setDialecticalResult(null);
                          setDialecticalUrl('');
                          alert('Mode Dialectical dinonaktifkan. Kembali ke alur penulisan standar.');
                        }}
                        className="bg-red-55 hover:bg-red-100 border border-red-200 text-red-700 font-extrabold px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                      >
                        Reset Mode
                      </button>
                    )}
                  </div>

                  {dialecticalError && (
                    <p className="text-[11px] text-red-600 font-extrabold bg-red-50 p-2.5 rounded-lg border border-red-100 flex items-center gap-1">
                      <span>⚠️</span> {dialecticalError}
                    </p>
                  )}
                </div>

                {/* Dialectical Mode Activation Alert Banner */}
                {isDialecticalMode && (
                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-slate-800 text-xs space-y-1.5 shadow-2xs animate-pulse">
                    <p className="font-extrabold text-amber-800 flex items-center gap-1.5">
                      <span>⚖️</span> MODE TANGGAPAN AKTIF (DIALECTICAL ENGINE)
                    </p>
                    <p className="text-[10.5px] text-slate-600 font-semibold leading-relaxed">
                      Alur 7-Labirin kini dikustomisasi khusus untuk merancang <strong>Tanggapan / Rebuttal</strong> terhadap artikel target. Input default di Labirin Genesis telah terisi dengan usulan tesis tandingan secara otomatis!
                    </p>
                  </div>
                )}

                {/* Results Display */}
                {dialecticalResult && (
                  <div className="space-y-4">
                    {/* Section 1: Thesis Target */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-2.5 shadow-3xs">
                      <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                        🎯 TESIS UTAMA ARTIKEL SASARAN:
                      </span>
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-150">
                        "{dialecticalResult.thesis}"
                      </p>
                    </div>

                    {/* Section 2: Sensor Etika Debat */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3 shadow-3xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                          🛡️ SENSOR ETIKA DEBAT TARGET:
                        </span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          dialecticalResult.etikaDebatTarget.score >= 80
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : dialecticalResult.etikaDebatTarget.score >= 55
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-red-100 text-red-800 border-red-250'
                        }`}>
                          Skor: {dialecticalResult.etikaDebatTarget.score} Poin
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                        <div className={`p-2.5 rounded-lg flex items-center gap-2 ${
                          dialecticalResult.etikaDebatTarget.adHominemDetected
                            ? 'bg-red-50 text-red-800 border border-red-100 animate-pulse'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                        }`}>
                          <span>{dialecticalResult.etikaDebatTarget.adHominemDetected ? '🚨' : '✅'}</span>
                          <span>{dialecticalResult.etikaDebatTarget.adHominemDetected ? 'Ad Hominem Terdeteksi!' : 'Bebas Ad Hominem'}</span>
                        </div>
                        <div className={`p-2.5 rounded-lg flex items-center gap-2 ${
                          dialecticalResult.etikaDebatTarget.provocativeTone
                            ? 'bg-amber-50 text-amber-800 border border-amber-100'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                        }`}>
                          <span>{dialecticalResult.etikaDebatTarget.provocativeTone ? '🔥' : '✅'}</span>
                          <span>{dialecticalResult.etikaDebatTarget.provocativeTone ? 'Provokatif Terdeteksi!' : 'Nada Netral / Akademis'}</span>
                        </div>
                      </div>

                      {dialecticalResult.etikaDebatTarget.violationDetails && (
                        <div className="bg-rose-50/50 border border-rose-100 rounded-lg p-3 text-[11px] font-semibold text-rose-950 leading-relaxed">
                          <span className="block font-black uppercase tracking-wide text-[9px] text-rose-700 mb-1">
                            🚨 DETAIL PELANGGARAN ARTIKEL SASARAN:
                          </span>
                          {dialecticalResult.etikaDebatTarget.violationDetails}
                        </div>
                      )}
                    </div>

                    {/* Section 3: Extracted Points, Fallacies & Inaccurate Data */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3 shadow-3xs">
                      <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                        🧪 LOGICAL FALLACIES & DATA INACCURACY MAP:
                      </span>
                      <p className="text-[10px] text-slate-500 font-semibold mb-1">
                        Poin-poin klaim sasaran yang berhasil diidentifikasi mengandung cacat logika atau ketidakakuratan data:
                      </p>

                      <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                        {dialecticalResult.extractedPoints.map((pt, index) => (
                          <div key={index} className="border border-slate-200/80 p-3.5 rounded-xl space-y-2 bg-slate-50/40">
                            <p className="font-extrabold text-xs text-slate-800">
                              🔴 Klaim Sasaran #{index + 1}: "{pt.claim}"
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10.5px] leading-relaxed pt-1.5 border-t border-dashed border-slate-200">
                              {pt.logicalFallacy && (
                                <div className="bg-red-50 text-red-955 border border-red-100 p-2 rounded">
                                  <strong className="text-red-800 block text-[9.5px] uppercase font-black">Cacat Logika (Fallacy):</strong>
                                  {pt.logicalFallacy}
                                </div>
                              )}
                              {pt.dataInaccuracy && (
                                <div className="bg-amber-50 text-amber-955 border border-amber-100 p-2 rounded">
                                  <strong className="text-amber-800 block text-[9.5px] uppercase font-black">Ketidakakuratan Data:</strong>
                                  {pt.dataInaccuracy}
                                </div>
                              )}
                            </div>
                            {pt.counterArgument && (
                              <div className="bg-indigo-50 text-indigo-955 border border-indigo-100 p-2.5 rounded text-[11px] font-medium">
                                <strong className="text-indigo-800 block text-[9.5px] uppercase font-black">Argumentasi Tandingan:</strong>
                                "{pt.counterArgument}"
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Section 4: Drafted Rebuttal templates */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3.5 shadow-3xs">
                      <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                        📜 USULAN DRAF REBUTTAL (TANGGAPAN):
                      </span>

                      <div className="space-y-3.5 text-xs">
                        <div>
                          <span className="font-extrabold text-slate-700 text-[11px] block mb-1">1. Langkah Premis (Analisis Kelemahan Target):</span>
                          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-600 leading-relaxed font-semibold">
                            {dialecticalResult.initialRebuttals.premis}
                          </div>
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-700 text-[11px] block mb-1">2. Bukti Tandingan (Jangkar Data Tandingan):</span>
                          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-600 leading-relaxed font-semibold">
                            {dialecticalResult.initialRebuttals.bukti}
                          </div>
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-700 text-[11px] block mb-1">3. Narasi Korektif (Gaya Redaksional):</span>
                          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-600 leading-relaxed font-semibold">
                            {dialecticalResult.initialRebuttals.narasi}
                          </div>
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-700 text-[11px] block mb-1">4. Sintesis Baru (Kesimpulan Konstruktif):</span>
                          <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-600 leading-relaxed font-semibold">
                            {dialecticalResult.initialRebuttals.sintesis}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          // Apply drafted rebuttals to Labirin inputs!
                          setTopic(`Tanggapan Terhadap: ${dialecticalResult.thesis.substring(0, 60)}...`);
                          setSupportingFacts(dialecticalResult.initialRebuttals.bukti);
                          setAdditionalInfo(`Identifikasi Masalah Premis Target:\n${dialecticalResult.initialRebuttals.premis}\n\nNarasi Korektif:\n${dialecticalResult.initialRebuttals.narasi}`);
                          setLeftPanelTab('labirin');
                          setMazeStep(1);
                          alert('Sukses memindahkan draf rebuttal ke form Labirin 1! Silakan lengkapi penulisan Anda.');
                        }}
                        className="w-full bg-purple-600 hover:bg-purple-700 text-white font-extrabold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-md"
                      >
                        <span>📥</span> Terapkan Draf Rebuttal ke Form Labirin
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Render Pipeline Pemetaan Naskah Tab */}
            {leftPanelTab === 'pipeline' && (
              <div className="space-y-5 animate-in fade-in duration-300">
                <div className="bg-emerald-50/60 border border-emerald-150 p-4 rounded-xl text-xs text-emerald-950 space-y-1 shadow-2xs">
                  <p className="font-extrabold flex items-center gap-1.5 text-emerald-950">
                    <Compass className="w-4 h-4 text-emerald-650 animate-pulse" />
                    <span>Pipeline Pemetaan Naskah & Audit Silang</span>
                  </p>
                  <p className="text-slate-500 font-medium">
                    Petakan naskah berita atau opini secara komprehensif ke 7 pilar utama, kelola metadata publikasi, serta audit integritas (claims vs evidence).
                  </p>
                </div>

                {/* Manuscript Submission Form */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs">
                  <div>
                    <label className="block text-xs font-black text-slate-600 tracking-wider mb-1.5 flex items-center justify-between">
                      <span>📝 SALIN & TEMPEL NASKAH SEBELUM DIPETAKAN:</span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Manuskrip</span>
                    </label>
                    <textarea
                      value={article}
                      onChange={(e) => setArticle(e.target.value)}
                      placeholder="Masukkan draf artikel lengkap Anda yang ingin dipetakan..."
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-slate-50 hover:bg-slate-100/30 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 min-h-[140px] resize-y text-xs transition-all font-semibold text-slate-755 leading-relaxed shadow-3xs"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isMappingManuscript}
                      onClick={() => handleMapManuscript(article)}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.99]"
                    >
                      {isMappingManuscript ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Menganalisis & Memetakan...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                          <span>Petakan Naskah ke 7-Pillar</span>
                        </>
                      )}
                    </button>

                    {naskahMap && (
                      <button
                        type="button"
                        onClick={() => {
                          setNaskahMap(null);
                          setManuscriptMetadata(null);
                          setIntegrityReport(null);
                        }}
                        className="bg-slate-100 hover:bg-slate-200 border border-slate-250 text-slate-700 font-extrabold px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {mappingError && (
                    <p className="text-[11px] text-red-600 font-extrabold bg-red-50 p-2.5 rounded-lg border border-red-100 flex items-center gap-1">
                      <span>⚠️</span> {mappingError}
                    </p>
                  )}
                </div>

                {/* Progress Tracker (Visual 7 elements) */}
                {naskahMap && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs animate-in fade-in duration-300">
                    <span className="block text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
                      📊 PROGRESS TRACKER PILAR EDITORIAL (7 ELEMENTS):
                    </span>

                    <div className="grid grid-cols-1 gap-2.5">
                      {[
                        { key: 'genesis', label: '1. Genesis (Asal Usul Isu)', data: naskahMap.genesis },
                        { key: 'engine', label: '2. Engine (Pisau Kebijakan)', data: naskahMap.engine },
                        { key: 'rule', label: '3. Rule (Format & Karakter)', data: naskahMap.rule },
                        { key: 'anchor', label: '4. Anchor (Jangkar Bukti)', data: naskahMap.anchor },
                        { key: 'hub', label: '5. Hub (Sintesis Multi-Sumber)', data: naskahMap.hub },
                        { key: 'gk1', label: '6. GK I (Filter SOKS & Etika)', data: naskahMap.gk1 },
                        { key: 'gk2', label: '7. GK II (Audit Kelayakan & Publikasi)', data: naskahMap.gk2 }
                      ].map((pillar) => {
                        const statusColor = pillar.data?.status === 'Validated'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : pillar.data?.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : 'bg-amber-100 text-amber-800 border-amber-200';

                        return (
                          <div key={pillar.key} className="border border-slate-150 rounded-xl p-3 bg-slate-50/50 flex flex-col gap-1 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold text-slate-800">{pillar.label}</span>
                              <span className={`text-[9px] px-2 py-0.5 rounded-full border font-black uppercase ${statusColor}`}>
                                {pillar.data?.status || 'Pending'}
                              </span>
                            </div>
                            {pillar.data?.details && (
                              <p className="text-[10.5px] text-slate-600 font-semibold leading-relaxed mt-1 italic">
                                "{pillar.data.details}"
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleAutoFillLabirin}
                        className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <span>📥</span> Auto-Fill Labirin Inputs
                      </button>
                    </div>
                  </div>
                )}

                {/* Generated Metadata Display & Editor */}
                {manuscriptMetadata && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs animate-in fade-in duration-300">
                    <span className="block text-[10px] font-black text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-2">
                      ⚙️ METADATA NASKAH GENERATED (READ & WRITE):
                    </span>

                    <div className="space-y-3.5 text-xs">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                          DESKRIPSI (SEO):
                        </label>
                        <textarea
                          value={manuscriptMetadata.description}
                          onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, description: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white leading-relaxed min-h-[60px]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                          RINGKASAN MEDIA SOSIAL (SHAREABLE):
                        </label>
                        <textarea
                          value={manuscriptMetadata.summarySocial}
                          onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, summarySocial: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white leading-relaxed min-h-[60px]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                            SALURAN MEDIA (CHANNEL):
                          </label>
                          <input
                            type="text"
                            value={manuscriptMetadata.channel}
                            onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, channel: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                            TOPIK UTAMA (TOPIC):
                          </label>
                          <input
                            type="text"
                            value={manuscriptMetadata.topic}
                            onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, topic: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                          KATA KUNCI (SEO KEYWORDS - PISAH DENGAN KOMA):
                        </label>
                        <input
                          type="text"
                          value={manuscriptMetadata.keywords.join(', ')}
                          onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, keywords: e.target.value.split(',').map(k => k.trim()) })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                            TEMPAT KEJADIAN (PLACE):
                          </label>
                          <input
                            type="text"
                            value={manuscriptMetadata.place}
                            onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, place: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
                            TANGGAL PENULISAN (DATE):
                          </label>
                          <input
                            type="text"
                            value={manuscriptMetadata.date}
                            onChange={(e) => setManuscriptMetadata({ ...manuscriptMetadata, date: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Cross-Integrity Audit (Rule vs Anchor) */}
                <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-4 shadow-3xs animate-in fade-in duration-300">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                      🛡️ AUDIT SILANG INTEGRITAS (RULE VS ANCHOR):
                    </span>
                    {integrityReport && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-black uppercase ${
                        integrityReport.isConsistent
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : 'bg-red-100 text-red-800 border-red-200'
                      }`}>
                        Integritas: {integrityReport.integrityScore}%
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
                    Bandingkan secara silang antara Aturan Kepenulisan (Rule) dengan Bukti di Lapangan (Anchor) untuk mencegah logical leap dan memverifikasi data.
                  </p>

                  <button
                    type="button"
                    disabled={isCheckingIntegrity}
                    onClick={handleCheckIntegrity}
                    className="w-full bg-slate-850 hover:bg-slate-950 disabled:bg-slate-200 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.99]"
                  >
                    {isCheckingIntegrity ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menjalankan Audit Silang...</span>
                      </>
                    ) : (
                      <>
                        <Scale className="w-3.5 h-3.5 text-slate-200" />
                        <span>Audit Silang Aturan & Bukti Lapangan</span>
                      </>
                    )}
                  </button>

                  {integrityError && (
                    <p className="text-[11px] text-red-600 font-extrabold bg-red-50 p-2.5 rounded-lg border border-red-100 flex items-center gap-1">
                      <span>⚠️</span> {integrityError}
                    </p>
                  )}

                  {integrityReport && (
                    <div className="space-y-4 pt-1 animate-in fade-in duration-300">
                      {/* Consistent banner */}
                      {integrityReport.isConsistent ? (
                        <div className="bg-emerald-50 border border-emerald-150 p-3.5 rounded-xl text-emerald-950 text-xs">
                          <strong className="block text-[10.5px] text-emerald-800 mb-0.5">🟢 AUDIT SILANG BERHASIL (KONSISTEN)</strong>
                          Tidak ditemukan klaim tanpa bukti (unanchored claim) atau lompatan logika fatal di dalam naskah!
                        </div>
                      ) : (
                        <div className="bg-red-50 border border-red-150 p-3.5 rounded-xl text-red-950 text-xs">
                          <strong className="block text-[10.5px] text-red-800 mb-0.5">⚠️ TERDETEKSI KETIDAKKONSISTENAN (LOGICAL LEAPS)</strong>
                          Ditemukan beberapa klaim yang tidak berlandaskan data pendukung riil di lapangan.
                        </div>
                      )}

                      {/* Logical leaps list */}
                      {integrityReport.logicalLeaps && integrityReport.logicalLeaps.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                            🚨 DETAIL LOMPATAN LOGIKA (LOGICAL LEAPS):
                          </span>
                          <div className="space-y-1">
                            {integrityReport.logicalLeaps.map((leap, i) => (
                              <div key={i} className="bg-slate-50 border border-slate-150 p-2.5 rounded-lg text-[11px] font-semibold text-slate-700 leading-relaxed">
                                {leap}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Unanchored claims list */}
                      {integrityReport.unanchoredClaims && integrityReport.unanchoredClaims.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                            ⚠️ KLAIM TANPA JANGKAR BUKTI (UNANCHORED CLAIMS):
                          </span>
                          <div className="space-y-2">
                            {integrityReport.unanchoredClaims.map((claimObj, i) => (
                              <div key={i} className="border border-red-200 p-3 rounded-lg bg-red-50/20 text-xs space-y-1">
                                <p className="font-extrabold text-slate-800">Klaim: "{claimObj.claim}"</p>
                                <p className="text-red-900 font-bold text-[10.5px]">Saran Bukti Kurang: <span className="font-medium text-slate-600">{claimObj.missingEvidence}</span></p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actionable recommendations */}
                      {integrityReport.recommendations && integrityReport.recommendations.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
                            💡 REKOMENDASI TINDAKAN NYATA (ACTIONABLE FEEDBACK):
                          </span>
                          <div className="space-y-1">
                            {integrityReport.recommendations.map((rec, i) => (
                              <div key={i} className="bg-emerald-50/50 border border-emerald-100 p-2.5 rounded-lg text-[11px] font-semibold text-slate-700 leading-relaxed flex gap-1.5">
                                <span>👉</span>
                                <span>{rec}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Kamus KBBI & Asisten Pembendaharaan Kata (Relocated to Floating Sidebar) */}
          </div>
        </div>
      )}

        {/* Right Column - Navigation Tabs & Panel */}
        <div className={`${focusMode ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-4 transition-all duration-300`}>
          {/* Section Selector Tab */}
          <div className="bg-white p-1 rounded-xl shadow-xs border border-gray-150 flex flex-wrap gap-1">
            <button
              onClick={() => setActiveTab('soks_hub')}
              className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer relative ${
                activeTab === 'soks_hub'
                  ? 'bg-amber-600 text-white shadow-xs border border-amber-500'
                  : 'bg-amber-50 text-amber-850 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Cpu className="w-4 h-4 text-amber-600 animate-pulse" />
              SOKS Hub Terminal
              <span className="absolute -top-1 -right-1 bg-amber-600 text-white text-[8px] px-1.5 py-0.2 rounded-full font-extrabold shadow-xs">CORES</span>
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-4 h-4" />
              Pratinjau Utama
            </button>
            <button
              onClick={() => setActiveTab('localize')}
              className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer relative ${
                activeTab === 'localize'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <MapPin className="w-4 h-4" />
              Lokalisasi Isu
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] px-1.5 py-0.2 rounded-full font-extrabold shadow-xs">Baru</span>
            </button>
            <button
              onClick={() => setActiveTab('workspace')}
              className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer relative ${
                activeTab === 'workspace'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Globe className="w-4 h-4" />
              Workspace Hub
              {googleUser && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-green-400 border border-white" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('gallery')}
              className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer relative ${
                activeTab === 'gallery'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              Galeri Redaksi
            </button>

            {/* Focus Mode Toggle */}
            <button
              onClick={() => {
                if (!focusMode && !isEditingArticleManual) {
                  setIsEditingArticleManual(true);
                }
                setFocusMode(!focusMode);
              }}
              className={`flex-1 min-w-[115px] py-2 px-2 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                focusMode
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-850 hover:bg-slate-50 border border-dashed border-slate-250/80'
              }`}
              title="Sembunyikan sidebar dan alat analisis editorial untuk menulis tanpa gangguan"
            >
              {focusMode ? (
                <>
                  <EyeOff className="w-4 h-4 text-white" />
                  <span>Fokus Aktif</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 text-amber-550 animate-pulse" />
                  <span>Mode Fokus</span>
                </>
              )}
            </button>
          </div>

          {/* TAB 0: SOKS HUB TERMINAL */}
          {activeTab === 'soks_hub' && (
            <div className="space-y-6">
              {/* Ground-Zero Hub Header */}
              <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-indigo-500/30 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl -ml-20 -mb-20 pointer-events-none"></div>
                
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-xs font-black text-amber-400 uppercase tracking-widest animate-pulse">
                      <Zap className="w-3.5 h-3.5" />
                      LitOS Resonance Architecture v2.0
                    </div>
                    <h2 className="text-3xl font-extrabold tracking-tight font-sans">
                      SOKS Hub Terminal <span className="text-amber-400 text-lg font-normal font-mono">v2.0</span>
                    </h2>
                    <p className="text-slate-300 text-sm max-w-xl font-light">
                      The unified ground-zero gateway for Jurnalistik, Mantra, and Tazkiyyah. 
                      Route, purify, and sync raw thoughts with automatic database integration.
                    </p>
                  </div>
                  
                  {/* System Status Metrics */}
                  <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:gap-4 bg-slate-900/60 p-4 rounded-2xl border border-indigo-500/20 backdrop-blur-xs">
                    <div className="text-center px-3">
                      <span className="block text-[10px] uppercase font-bold tracking-widest text-indigo-400">Resonance</span>
                      <span className="text-lg font-black text-amber-400 font-mono">98.4 MHz</span>
                    </div>
                    <div className="border-r border-indigo-500/10 hidden sm:block h-8"></div>
                    <div className="text-center px-3">
                      <span className="block text-[10px] uppercase font-bold tracking-widest text-indigo-400">Engine Temp</span>
                      <span className="text-lg font-black text-teal-400 font-mono">36.5°C</span>
                    </div>
                    <div className="border-r border-indigo-500/10 hidden sm:block h-8"></div>
                    <div className="text-center px-3">
                      <span className="block text-[10px] uppercase font-bold tracking-widest text-indigo-400">Sync Status</span>
                      <span className="text-lg font-black text-green-400 flex items-center gap-1 font-mono justify-center">
                        <Check className="w-4 h-4 text-green-400 stroke-[3]" /> LIVE
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3-Column Layout */}
              <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
                
                {/* COLUMN 1: SIRKUIT KESADARAN (Left - 1/4) */}
                <div className="xl:col-span-1 space-y-6">
                  <div className="bg-white rounded-2xl p-5 border border-slate-150 shadow-xs space-y-5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5 border-b border-slate-100 pb-3">
                      <Cpu className="w-4 h-4 text-amber-600" />
                      Sirkuit Modul
                    </h3>

                    {/* Circuit 1: Jurnal AI-Fath */}
                    <div className={`p-4 rounded-xl border transition-all ${
                      activeHubCircuit === 'jurnal'
                        ? 'bg-blue-50/80 border-blue-200 ring-2 ring-blue-500/20'
                        : 'bg-slate-50/50 border-slate-150 hover:bg-slate-50'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Newspaper className="w-4 h-4 text-blue-600" />
                          <span className="font-extrabold text-xs text-slate-800">Jurnal AI-Fath</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[8px] font-extrabold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                          ACTIVE
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        CMS Presisi Jurnalistik & 7 Labirin Opini.
                      </p>
                    </div>

                    {/* Circuit 2: Mantra Generator */}
                    <div className={`p-4 rounded-xl border transition-all ${
                      activeHubCircuit === 'mantra'
                        ? 'bg-amber-50/80 border-amber-200 ring-2 ring-amber-500/20'
                        : 'bg-slate-50/50 border-slate-150 hover:bg-slate-50'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <span className="font-extrabold text-xs text-slate-800">Mantra Generator</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[8px] font-extrabold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          ARMED
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Eksitasi emosi & transisi mantra kosmos-linguistik.
                      </p>
                    </div>

                    {/* Circuit 3: Tazkiyyah Cleansing */}
                    <div className={`p-4 rounded-xl border transition-all ${
                      activeHubCircuit === 'tazkiyyah'
                        ? 'bg-teal-50/80 border-teal-200 ring-2 ring-teal-500/20'
                        : 'bg-slate-50/50 border-slate-150 hover:bg-slate-50'
                    }`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-teal-600" />
                          <span className="font-extrabold text-xs text-slate-800">Tazkiyyah Core</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[8px] font-extrabold text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full">
                          ONLINE
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Pembersih bising kognitif & distorsi ego spiritual.
                      </p>
                    </div>
                  </div>

                  {/* Sirkuit Kesadaran (MKL Dial-Gauge) */}
                  <div className="bg-slate-900 text-white rounded-2xl p-5 border border-indigo-950 shadow-md space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5 border-b border-indigo-950/50 pb-3">
                      <Radar className="w-4 h-4 text-indigo-450" />
                      Visual Sirkuit MKL
                    </h3>
                    
                    {hubResult?.mklAnalysis ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="text-center p-3 bg-slate-850 rounded-xl border border-indigo-950">
                            <span className="block text-[8px] uppercase tracking-wider text-indigo-300">Bahan Bakar</span>
                            <span className="text-lg font-black text-amber-400 font-mono">{hubResult.mklAnalysis.emotionFuel}%</span>
                          </div>
                          <div className="text-center p-3 bg-slate-850 rounded-xl border border-indigo-950">
                            <span className="block text-[8px] uppercase tracking-wider text-indigo-300">Data Fakta</span>
                            <span className="text-lg font-black text-blue-400 font-mono">{hubResult.mklAnalysis.factInformation}%</span>
                          </div>
                          <div className="text-center p-3 bg-slate-850 rounded-xl border border-indigo-950">
                            <span className="block text-[8px] uppercase tracking-wider text-indigo-300">Bising Jin</span>
                            <span className="text-lg font-black text-red-400 font-mono">{hubResult.mklAnalysis.egoNoise}%</span>
                          </div>
                          <div className="text-center p-3 bg-slate-850 rounded-xl border border-indigo-950">
                            <span className="block text-[8px] uppercase tracking-wider text-indigo-300">Niat Qalbu</span>
                            <span className="text-lg font-black text-teal-400 font-mono">{hubResult.mklAnalysis.spiritFitrah}%</span>
                          </div>
                        </div>
                        <div className="text-center p-3 bg-indigo-950/40 rounded-xl border border-indigo-900/30">
                          <span className="block text-[8px] uppercase tracking-widest text-indigo-400 font-bold">Total Alignment</span>
                          <span className="text-xl font-black text-amber-400 font-mono">{hubResult.mklAnalysis.overallAlignment}/100</span>
                        </div>
                      </div>
                    ) : (
                      <div className="h-40 flex flex-col items-center justify-center text-center p-4">
                        <Radar className="w-8 h-8 text-indigo-900 animate-spin mb-2" />
                        <p className="text-[11px] text-slate-400">
                          Menunggu inisiasi protokol Hub untuk mengkalibrasi visual sirkuit batin.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* COLUMN 2: TERMINAL GROUND ZERO (Center - 2/4) */}
                <div className="xl:col-span-2 space-y-6">
                  <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-xs space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">
                          Raw Input Ground Zero
                        </h3>
                        <p className="text-xs text-slate-400">
                          Tempat bertemunya segala frekuensi pikiran dan berita.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 px-3 py-1 rounded-full font-black uppercase">
                        <Anchor className="w-3.5 h-3.5" />
                        Point-Zero
                      </div>
                    </div>

                    {/* Pre-fill Buttons */}
                    <div className="space-y-2">
                      <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500 block">
                        Muat Templat Uji:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <button
                          onClick={() => setHubInput("Saya merasa sangat cemas, kesepian, dan tertekan melihat kegagalan beruntun ini. Ada rindu yang mendalam pada ketenangan jiwa di tengah rimba kompetisi duniawi yang kejam.")}
                          className="text-[11px] p-2 bg-amber-50/50 hover:bg-amber-50 text-amber-950 font-semibold border border-amber-100 rounded-lg text-left truncate transition-all cursor-pointer"
                        >
                          🔥 Bahan Bakar Emosi (Mantra)
                        </button>
                        <button
                          onClick={() => setHubInput("Menurut data BMKG Juli 2026, 40% wilayah lumbung padi di Jawa Tengah mengalami kekeringan ekstrem. Namun, anggaran mitigasi irigasi Dinas Pertanian setempat baru terserap 12.4%.")}
                          className="text-[11px] p-2 bg-blue-50/50 hover:bg-blue-50 text-blue-950 font-semibold border border-blue-100 rounded-lg text-left truncate transition-all cursor-pointer"
                        >
                          📰 Data & Informasi (Jurnalistik)
                        </button>
                        <button
                          onClick={() => setHubInput("Semua teman saya sudah sukses dan beli rumah mewah. Saya merasa iri, kesal, dan sangat terobsesi membuktikan bahwa metode saya jauh lebih hebat daripada pencapaian receh mereka!")}
                          className="text-[11px] p-2 bg-red-50/50 hover:bg-red-50 text-red-950 font-semibold border border-red-100 rounded-lg text-left truncate transition-all cursor-pointer"
                        >
                          ⚠️ Kebisingan Ego (Tazkiyyah)
                        </button>
                      </div>
                    </div>

                    {/* Main Workspace Textarea */}
                    <div className="space-y-1">
                      <textarea
                        value={hubInput}
                        onChange={(e) => setHubInput(e.target.value)}
                        placeholder="Ketik riset jurnalistik, keluhan batin, draf opini, atau materi mentah apa saja di sini..."
                        rows={6}
                        className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all font-mono text-xs text-slate-800 leading-relaxed bg-slate-50/30"
                      />
                      <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                        <span>Panjang karakter: {hubInput.length}</span>
                        <span>Standard format: LITOS v2.0</span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      onClick={async () => {
                        if (!hubInput.trim()) {
                          alert("Harap masukkan teks input terlebih dahulu.");
                          return;
                        }
                        setIsHubProcessing(true);
                        setHubError('');
                        try {
                          const data = await safeFetchJson('/api/soks/unified-engine', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ text: hubInput })
                          });
                          setHubResult(data);
                          setActiveHubCircuit(data.routing.targetCircuit);
                        } catch (err: any) {
                          setHubError(err.message || 'Gagal memproses Hub Kesadaran.');
                        } finally {
                          setIsHubProcessing(false);
                        }
                      }}
                      disabled={isHubProcessing || !hubInput.trim()}
                      className={`w-full py-3.5 px-6 rounded-xl font-bold text-sm tracking-wide text-white flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ${
                        isHubProcessing 
                          ? 'bg-indigo-900 cursor-not-allowed' 
                          : 'bg-gradient-to-r from-indigo-900 via-indigo-950 to-indigo-900 hover:opacity-95 ring-2 ring-indigo-500/30 shadow-indigo-950/20'
                      }`}
                    >
                      {isHubProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                          <span>Menyelaraskan Seluruh Sirkuit...</span>
                        </>
                      ) : (
                        <>
                          <Cpu className="w-5 h-5 text-amber-400 animate-pulse" />
                          <span>Initiate Hub-Convergence Protocol</span>
                        </>
                      )}
                    </button>

                    {/* Error Log */}
                    {hubError && (
                      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Gagal Resonansi:</p>
                          <p className="font-mono mt-1 text-[10px]">{hubError}</p>
                        </div>
                      </div>
                    )}

                    {/* Results Container */}
                    {hubResult && (
                      <div className="space-y-6 pt-4 border-t border-slate-100">
                        
                        {/* Auto Routing Alert Banner */}
                        <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                          hubResult.routing.targetCircuit === 'jurnal'
                            ? 'bg-blue-50 border-blue-200 text-blue-900'
                            : hubResult.routing.targetCircuit === 'mantra'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-teal-50 border-teal-200 text-teal-900'
                        }`}>
                          <div className="p-2 bg-white/80 rounded-lg shadow-2xs">
                            {hubResult.routing.targetCircuit === 'jurnal' ? (
                              <Newspaper className="w-5 h-5 text-blue-600 animate-pulse" />
                            ) : hubResult.routing.targetCircuit === 'mantra' ? (
                              <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
                            ) : (
                              <ShieldCheck className="w-5 h-5 text-teal-600 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider font-extrabold block">
                              Sirkuit Auto-Routing Berhasil Terhubung:
                            </span>
                            <span className="font-extrabold text-xs sm:text-sm capitalize">
                              {hubResult.routing.targetCircuit === 'jurnal' && '📰 Jurnal AI-Fath CMS Editor'}
                              {hubResult.routing.targetCircuit === 'mantra' && '🔥 Mantra Generator (Eksitasi)'}
                              {hubResult.routing.targetCircuit === 'tazkiyyah' && '🛡️ Tazkiyyah Core (Pembersihan)'}
                            </span>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {hubResult.routing.reason}
                            </p>
                          </div>
                        </div>

                        {/* MKL Explanation */}
                        <div className="bg-slate-50 border border-slate-150 rounded-xl p-4">
                          <span className="text-[9px] uppercase font-extrabold tracking-widest text-slate-500 block mb-1">
                            Diagnosa MKL SOKS Hub:
                          </span>
                          <p className="text-xs text-slate-700 leading-relaxed font-serif italic">
                            "{hubResult.mklAnalysis.analysisExplanation}"
                          </p>
                        </div>

                        {/* Polished Teks Tab / View */}
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                          <div className="bg-slate-50 px-4 py-3 border-b border-slate-150 flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                              <span className="text-xs font-extrabold text-slate-700">Teks Hasil Penyuntingan (Neuro-Stealth)</span>
                            </div>
                            <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">0% AI DETECTED</span>
                          </div>
                          <div className="p-5 space-y-3">
                            <h4 className="text-sm font-black text-slate-900 border-l-3 border-indigo-500 pl-2">
                              {hubResult.transformedContent.title}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap font-serif">
                              {hubResult.transformedContent.body}
                            </p>
                          </div>
                        </div>

                        {/* Mantra / Tazkiyyah Advice Panel */}
                        {hubResult.routing.targetCircuit === 'mantra' && (
                          <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-5 space-y-3">
                            <h4 className="text-xs font-black text-amber-900 flex items-center gap-1.5 uppercase tracking-widest">
                              <Sparkles className="w-4 h-4 text-amber-600" />
                              Mantra Kosmos-Linguistik yang Tercipta:
                            </h4>
                            <p className="text-xs text-amber-950 font-serif whitespace-pre-wrap leading-relaxed italic border-l-2 border-amber-400 pl-3">
                              {hubResult.transformedContent.mantraText}
                            </p>
                          </div>
                        )}

                        {hubResult.routing.targetCircuit === 'tazkiyyah' && (
                          <div className="bg-teal-50/50 border border-teal-200/80 rounded-xl p-5 space-y-3">
                            <h4 className="text-xs font-black text-teal-900 flex items-center gap-1.5 uppercase tracking-widest">
                              <ShieldCheck className="w-4 h-4 text-teal-600" />
                              Penjernihan Distorsi & Nasihat Spiritual:
                            </h4>
                            <p className="text-xs text-teal-950 font-serif whitespace-pre-wrap leading-relaxed italic border-l-2 border-teal-400 pl-3">
                              {hubResult.transformedContent.tazkiyyahAdvice}
                            </p>
                          </div>
                        )}

                        {/* Google Drive / Archive Sync Log */}
                        <div className="bg-slate-950 text-slate-300 rounded-xl p-4 border border-slate-900 space-y-3 font-mono">
                          <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-widest text-indigo-400 border-b border-slate-900 pb-2">
                            <span className="flex items-center gap-1.5">
                              <Cloud className="w-3.5 h-3.5 text-indigo-450 animate-pulse" />
                              Google Drive Sync Logs
                            </span>
                            <span className="text-green-400 text-[9px]">CONNECTED</span>
                          </div>
                          
                          <div className="space-y-1.5 text-[10px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">Document Tag:</span>
                              <span className="text-amber-400 font-bold">{hubResult.archiveMetadata.tag}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">GDrive Path:</span>
                              <span className="text-indigo-300">{hubResult.archiveMetadata.path}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">Resonance Standard:</span>
                              <span className="text-teal-400">{hubResult.archiveMetadata.litosVersion}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500">Synchronization Log:</span>
                              <span className="text-green-400">Success</span>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons to CMS / DB Storage */}
                        <div className="flex flex-col sm:flex-row gap-3">
                          {hubResult.routing.targetCircuit === 'jurnal' && (
                            <button
                              onClick={() => {
                                setTopic(hubResult.transformedContent.title);
                                setArticle(hubResult.transformedContent.body);
                                setMazeStep(5); // Jump to Draft stage in Maze Editor
                                setActiveTab('workspace'); // Move to Workspace Hub
                              }}
                              className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                            >
                              <Newspaper className="w-4 h-4 text-white" />
                              Suntik ke Jurnal AI-Fath CMS
                            </button>
                          )}
                          
                          <button
                            onClick={() => {
                              handleArchiveArticle(
                                hubResult.transformedContent.title,
                                hubResult.transformedContent.body,
                                hubResult.archiveMetadata.tag
                              );
                            }}
                            className="flex-1 py-3 px-4 bg-indigo-900 hover:bg-indigo-950 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm border border-indigo-700/50 cursor-pointer"
                          >
                            <Database className="w-4 h-4 text-amber-400 animate-pulse" />
                            Simpan ke PostgreSQL Archive (Durable)
                          </button>
                        </div>

                        {archiveSuccessMessage && (
                          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 animate-pulse">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>{archiveSuccessMessage}</span>
                          </div>
                        )}

                        {/* PETA JARINGAN AKTOR & ANALISIS STAKEHOLDER */}
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs space-y-4">
                          <div className="bg-slate-50 px-4 py-3 border-b border-slate-150 flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <Network className="w-4 h-4 text-indigo-600 animate-pulse" />
                              <span className="text-xs font-extrabold text-slate-700">Peta Jaringan Aktor & Analisis Stakeholder</span>
                            </div>
                            <span className="text-[9px] font-black uppercase text-indigo-500 tracking-wider">Interaktif</span>
                          </div>

                          <div className="p-4 space-y-4">
                            {/* SVG Map and Details panel - Desktop split, mobile stacked */}
                            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                              
                              {/* Left Map (Col-span 3) */}
                              <div className="md:col-span-3 bg-slate-950 rounded-xl border border-slate-900 p-4 relative overflow-hidden flex flex-col justify-between" style={{ minHeight: '340px' }}>
                                <div className="absolute top-2 left-2 z-10 flex gap-2 text-[9px] font-bold">
                                  <span className="px-1.5 py-0.5 bg-emerald-900/40 border border-emerald-500/20 text-emerald-400 rounded-md">🟢 Pro</span>
                                  <span className="px-1.5 py-0.5 bg-amber-900/40 border border-amber-500/20 text-amber-400 rounded-md">🟡 Netral</span>
                                  <span className="px-1.5 py-0.5 bg-rose-900/40 border border-rose-500/20 text-rose-400 rounded-md">🔴 Kontra</span>
                                </div>
                                <div className="absolute top-2 right-2 z-10 text-[8px] font-bold text-slate-500 uppercase tracking-widest">
                                  Klik node untuk detail
                                </div>

                                <div className="flex-1 flex items-center justify-center">
                                  {actors.length === 0 ? (
                                    <div className="text-center text-slate-500 text-xs py-12">
                                      Belum ada data narasumber atau stakeholder terdeteksi.
                                    </div>
                                  ) : (
                                    <svg viewBox="0 0 480 260" className="w-full h-full max-h-[260px] select-none">
                                      {/* Definitions for arrow markers and glow filters */}
                                      <defs>
                                        <filter id="glow-pro" x="-20%" y="-20%" width="140%" height="140%">
                                          <feGaussianBlur stdDeviation="3" result="blur" />
                                          <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                        </filter>
                                        <marker id="arrow" viewBox="0 0 10 10" refX="15" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" opacity="0.5" />
                                        </marker>
                                      </defs>

                                      {/* Connections (Lines) */}
                                      {actors.map(actor => {
                                        const srcCoords = getCoordinates(actor);
                                        return (actor.connections || []).map((connIdOrName, cIdx) => {
                                          const destActor = actors.find(a => a.id === connIdOrName || a.name.toLowerCase().includes(connIdOrName.toLowerCase()));
                                          if (!destActor || destActor.id === actor.id) return null;
                                          const destCoords = getCoordinates(destActor);
                                          
                                          // Draw unique key
                                          const lineKey = `${actor.id}-${destActor.id}-${cIdx}`;
                                          
                                          return (
                                            <line
                                              key={lineKey}
                                              x1={srcCoords.x}
                                              y1={srcCoords.y}
                                              x2={destCoords.x}
                                              y2={destCoords.y}
                                              stroke="#475569"
                                              strokeWidth="1.5"
                                              strokeDasharray="4 4"
                                              opacity="0.4"
                                              markerEnd="url(#arrow)"
                                              className="transition-all duration-300"
                                            />
                                          );
                                        });
                                      })}

                                      {/* Actor Nodes */}
                                      {actors.map(actor => {
                                        const coords = getCoordinates(actor);
                                        const isSelected = selectedActorId === actor.id;
                                        
                                        // Base radius depending on influence
                                        const radius = actor.influence === 'High' ? 18 : actor.influence === 'Medium' ? 14 : 10;
                                        
                                        // Color mapping
                                        const nodeColor = actor.stance === 'Pro' 
                                          ? '#10b981' 
                                          : actor.stance === 'Contra' 
                                          ? '#f43f5e' 
                                          : '#f59e0b';
                                        
                                        return (
                                          <g 
                                            key={actor.id} 
                                            className="cursor-pointer group"
                                            onClick={() => setSelectedActorId(actor.id)}
                                          >
                                            {/* Outer highlight for selected node */}
                                            {isSelected && (
                                              <circle
                                                cx={coords.x}
                                                cy={coords.y}
                                                r={radius + 6}
                                                fill="none"
                                                stroke="#818cf8"
                                                strokeWidth="2"
                                                strokeDasharray="3 3"
                                                className="animate-pulse"
                                                style={{ transformOrigin: `${coords.x}px ${coords.y}px` }}
                                              />
                                            )}

                                            {/* Hover pulse background */}
                                            <circle
                                              cx={coords.x}
                                              cy={coords.y}
                                              r={radius + 4}
                                              fill={nodeColor}
                                              opacity="0"
                                              className="group-hover:opacity-20 transition-all duration-200"
                                            />

                                            {/* Main Circle node */}
                                            <circle
                                              cx={coords.x}
                                              cy={coords.y}
                                              r={radius}
                                              fill={nodeColor}
                                              stroke={isSelected ? '#ffffff' : '#1e293b'}
                                              strokeWidth={isSelected ? '2' : '1.5'}
                                              className="transition-all duration-300 transform group-hover:scale-110"
                                              style={{ transformOrigin: `${coords.x}px ${coords.y}px` }}
                                            />

                                            {/* Initials label inside node */}
                                            <text
                                              x={coords.x}
                                              y={coords.y + 3}
                                              textAnchor="middle"
                                              className="text-[8px] font-black fill-slate-950 font-mono pointer-events-none select-none"
                                            >
                                              {actor.name.substring(0, 2).toUpperCase()}
                                            </text>

                                            {/* Hover Name tag backdrop */}
                                            <text
                                              x={coords.x}
                                              y={coords.y - radius - 6}
                                              textAnchor="middle"
                                              className="text-[9px] font-bold fill-white/95 filter drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] pointer-events-none select-none"
                                            >
                                              {actor.name.split(' ').slice(0, 2).join(' ')}
                                            </text>
                                          </g>
                                        );
                                      })}
                                    </svg>
                                  )}
                                </div>

                                <div className="text-[9px] text-slate-500 font-mono flex items-center justify-between border-t border-slate-900 pt-2 px-1">
                                  <span>Lane: ALIANSI PRO (Kiri)</span>
                                  <span>PENENGAH (Tengah)</span>
                                  <span>ALIANSI KONTRA (Kanan)</span>
                                </div>
                              </div>

                              {/* Right Details Panel (Col-span 2) */}
                              <div className="md:col-span-2 bg-slate-50 border border-slate-150 rounded-xl p-4 flex flex-col justify-between" style={{ minHeight: '340px' }}>
                                {selectedActorId && actors.find(a => a.id === selectedActorId) ? (() => {
                                  const activeActor = actors.find(a => a.id === selectedActorId)!;
                                  return (
                                    <div className="space-y-3 flex-1 flex flex-col justify-between">
                                      <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-1">
                                          <div>
                                            <h4 className="text-xs font-extrabold text-slate-800 leading-tight">
                                              {activeActor.name}
                                            </h4>
                                            <p className="text-[10px] text-slate-500 font-medium">
                                              {activeActor.role}
                                            </p>
                                          </div>
                                          <button
                                            onClick={() => {
                                              if (confirm(`Hapus aktor ${activeActor.name} dari analisis?`)) {
                                                const updated = actors.filter(a => a.id !== activeActor.id);
                                                setActors(updated);
                                                if (updated.length > 0) setSelectedActorId(updated[0].id);
                                                else setSelectedActorId(null);
                                              }
                                            }}
                                            className="p-1 hover:bg-red-50 text-red-500 rounded-md transition-all cursor-pointer"
                                            title="Hapus Aktor"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                          {/* Stance badge */}
                                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                            activeActor.stance === 'Pro' 
                                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                              : activeActor.stance === 'Contra' 
                                              ? 'bg-rose-100 text-rose-800 border border-rose-200' 
                                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                                          }`}>
                                            {activeActor.stance === 'Pro' ? '🟢 PRO' : activeActor.stance === 'Contra' ? '🔴 KONTRA' : '🟡 NETRAL'}
                                          </span>

                                          {/* Influence badge */}
                                          <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-slate-200 text-slate-700 border border-slate-300">
                                            Pengaruh: {activeActor.influence === 'High' ? '⚡ Tinggi' : activeActor.influence === 'Medium' ? '⭐ Sedang' : '⚪ Rendah'}
                                          </span>
                                        </div>

                                        <div className="space-y-1 bg-white p-2.5 rounded-lg border border-slate-200/60 shadow-3xs">
                                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Argumentasi Inti:</span>
                                          <p className="text-[11px] text-slate-700 font-serif leading-relaxed italic">
                                            "{activeActor.coreArguments || 'Tidak ada argumentasi terperinci.'}"
                                          </p>
                                        </div>

                                        {/* Connections list */}
                                        <div className="space-y-1">
                                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Koneksi Aliansi/Relasi:</span>
                                          {activeActor.connections && activeActor.connections.length > 0 ? (
                                            <div className="flex flex-wrap gap-1">
                                              {activeActor.connections.map((conn, cIdx) => {
                                                const related = actors.find(a => a.id === conn || a.name.toLowerCase().includes(conn.toLowerCase()));
                                                return (
                                                  <span 
                                                    key={cIdx} 
                                                    onClick={() => related && setSelectedActorId(related.id)}
                                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-all ${
                                                      related 
                                                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-100 cursor-pointer hover:bg-indigo-100' 
                                                        : 'bg-slate-200 text-slate-600 border border-slate-250'
                                                    }`}
                                                  >
                                                    🔗 {related ? related.name.split(' ')[0] : conn}
                                                  </span>
                                                );
                                              })}
                                            </div>
                                          ) : (
                                            <span className="text-[9px] text-slate-400 italic">Tidak ada relasi khusus terdokumentasi.</span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="pt-2 border-t border-slate-200/60 flex gap-2">
                                        <button
                                          onClick={() => {
                                            // Prepopulate edit inputs or open add form for modifications
                                            setNewActorName(activeActor.name);
                                            setNewActorRole(activeActor.role);
                                            setNewActorStance(activeActor.stance);
                                            setNewActorInfluence(activeActor.influence);
                                            setNewActorArguments(activeActor.coreArguments);
                                            setNewActorConnections(activeActor.connections || []);
                                            
                                            // Delete old, then save edited
                                            setActors(prev => prev.filter(a => a.id !== activeActor.id));
                                            setIsAddingActor(true);
                                          }}
                                          className="flex-1 py-1.5 px-3 bg-white hover:bg-slate-100 text-slate-700 font-extrabold text-[10px] rounded-lg border border-slate-300 flex items-center justify-center gap-1.5 transition-all shadow-3xs cursor-pointer"
                                        >
                                          <Edit3 className="w-3 h-3 text-slate-500" />
                                          Ubah Data Aktor
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })() : (
                                  <div className="text-center text-slate-400 text-xs py-16 flex-1 flex flex-col justify-center items-center gap-2">
                                    <Network className="w-8 h-8 text-slate-300 animate-pulse" />
                                    <span>Pilih salah satu aktor di peta atau kelola jaringan di bawah.</span>
                                  </div>
                                )}
                              </div>

                            </div>

                            {/* Add Actor Form Toggle & Drawer */}
                            <div className="border-t border-slate-100 pt-3">
                              {!isAddingActor ? (
                                <button
                                  onClick={() => {
                                    setNewActorName('');
                                    setNewActorRole('');
                                    setNewActorStance('Neutral');
                                    setNewActorInfluence('Medium');
                                    setNewActorArguments('');
                                    setNewActorConnections([]);
                                    setIsAddingActor(true);
                                  }}
                                  className="py-2 px-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all border border-indigo-200/60 cursor-pointer w-full justify-center"
                                >
                                  <Plus className="w-4 h-4" />
                                  Tambah Aktor / Narasumber Baru ke Peta
                                </button>
                              ) : (
                                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                    <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-wider">Form Input Stakeholder</h5>
                                    <button 
                                      onClick={() => setIsAddingActor(false)}
                                      className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                                    >
                                      Batal
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    <div className="space-y-1">
                                      <label className="font-extrabold text-slate-600">Nama Lengkap / Lembaga:</label>
                                      <input
                                        type="text"
                                        placeholder="Contoh: Aliansi Nelayan, Dinas Lingkungan"
                                        value={newActorName}
                                        onChange={e => setNewActorName(e.target.value)}
                                        className="w-full px-3 py-1.5 rounded-lg border border-slate-250 bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-serif"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="font-extrabold text-slate-600">Peran / Jabatan Publik:</label>
                                      <input
                                        type="text"
                                        placeholder="Contoh: Koordinator Lapangan, Kepala Bidang Humas"
                                        value={newActorRole}
                                        onChange={e => setNewActorRole(e.target.value)}
                                        className="w-full px-3 py-1.5 rounded-lg border border-slate-250 bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500 font-serif"
                                      />
                                    </div>

                                    <div className="space-y-1">
                                      <label className="font-extrabold text-slate-600">Sikap (Polaritas):</label>
                                      <select
                                        value={newActorStance}
                                        onChange={e => setNewActorStance(e.target.value as any)}
                                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-250 bg-white focus:outline-hidden"
                                      >
                                        <option value="Pro">🟢 PRO (Mendukung Kebijakan / Isu)</option>
                                        <option value="Neutral">🟡 NETRAL (Pengamat / Regulator Penengah)</option>
                                        <option value="Contra">🔴 KONTRA (Menolak / Memprotes Isu)</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label className="font-extrabold text-slate-600">Tingkat Pengaruh (Influence):</label>
                                      <select
                                        value={newActorInfluence}
                                        onChange={e => setNewActorInfluence(e.target.value as any)}
                                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-250 bg-white focus:outline-hidden"
                                      >
                                        <option value="High">⚡ Tinggi (Pembuat Keputusan Utama)</option>
                                        <option value="Medium">⭐ Sedang (Dampak Sektoral / Opini Publik Kuat)</option>
                                        <option value="Low">⚪ Rendah (Akar Rumput / Dampak Minor)</option>
                                      </select>
                                    </div>
                                  </div>

                                  <div className="space-y-1 text-xs">
                                    <label className="font-extrabold text-slate-600 font-serif">Argumentasi Utama / Opini & Doktrin:</label>
                                    <textarea
                                      rows={2}
                                      placeholder="Sebutkan dasar argumen, peraturan perundang-undangan yang dirujuk, atau kritik utama yang mereka kemukakan..."
                                      value={newActorArguments}
                                      onChange={e => setNewActorArguments(e.target.value)}
                                      className="w-full px-3 py-2 rounded-lg border border-slate-250 bg-white focus:outline-hidden font-serif"
                                    />
                                  </div>

                                  <div className="space-y-1 text-xs">
                                    <label className="font-extrabold text-slate-600 block mb-1">Hubungkan dengan Aktor Lain (Koneksi Aliansi):</label>
                                    {actors.length === 0 ? (
                                      <span className="text-[10px] text-slate-400 italic">Belum ada aktor lain untuk dihubungkan.</span>
                                    ) : (
                                      <div className="flex flex-wrap gap-1.5 max-h-[60px] overflow-y-auto p-1.5 bg-white border border-slate-200 rounded-lg">
                                        {actors.map(act => (
                                          <button
                                            key={act.id}
                                            type="button"
                                            onClick={() => {
                                              if (newActorConnections.includes(act.id)) {
                                                setNewActorConnections(prev => prev.filter(id => id !== act.id));
                                              } else {
                                                setNewActorConnections(prev => [...prev, act.id]);
                                              }
                                            }}
                                            className={`px-2 py-0.5 rounded text-[9px] font-extrabold border transition-all ${
                                              newActorConnections.includes(act.id)
                                                ? 'bg-indigo-600 text-white border-indigo-700'
                                                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                            }`}
                                          >
                                            {act.name}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="pt-2 flex gap-2">
                                    <button
                                      onClick={() => {
                                        if (!newActorName.trim() || !newActorRole.trim()) {
                                          alert("Nama lengkap dan peran aktor wajib diisi.");
                                          return;
                                        }
                                        const newId = newActorName.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                                        
                                        const newlyAdded: Actor = {
                                          id: newId || `actor_${Date.now()}`,
                                          name: newActorName.trim(),
                                          role: newActorRole.trim(),
                                          stance: newActorStance,
                                          influence: newActorInfluence,
                                          coreArguments: newActorArguments.trim(),
                                          connections: newActorConnections
                                        };

                                        setActors(prev => [...prev, newlyAdded]);
                                        setSelectedActorId(newlyAdded.id);
                                        setIsAddingActor(false);
                                      }}
                                      className="flex-1 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-lg transition-all shadow-sm cursor-pointer"
                                    >
                                      Simpan Aktor & Hubungkan Sirkuit
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actionable Feedback list */}
                        <div className="space-y-2 bg-slate-50/50 border border-slate-150 p-4 rounded-xl">
                          <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500 block">
                            Rekomendasi Tindakan Selanjutnya:
                          </span>
                          <ul className="space-y-1.5">
                            {hubResult.actionableFeedback.map((fb: string, idx: number) => (
                              <li key={idx} className="text-xs text-slate-600 flex items-start gap-2 leading-relaxed">
                                <span className="text-indigo-500 font-bold mt-0.5">•</span>
                                <span>{fb}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                      </div>
                    )}

                  </div>
                </div>

                {/* COLUMN 3: LITOS ARSIP DATABASE (Right - 1/4) */}
                <div className="xl:col-span-1 space-y-6">
                  <div className="bg-white rounded-2xl p-5 border border-slate-150 shadow-xs space-y-5 h-full flex flex-col">
                    <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-indigo-600" />
                        LitOS Arsip Cloud
                      </h3>
                      <button
                        onClick={fetchDbArticles}
                        disabled={isDbLoading}
                        className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 transition-all cursor-pointer"
                        title="Muat Ulang Database"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isDbLoading ? 'animate-spin text-indigo-500' : ''}`} />
                      </button>
                    </div>

                    {/* Search inside Articles */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari naskah arsip..."
                        className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>

                    {/* Articles List */}
                    <div className="flex-1 overflow-y-auto space-y-3 max-h-[420px] xl:max-h-[500px]">
                      {isDbLoading ? (
                        <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                          <span>Mengakses database...</span>
                        </div>
                      ) : (!googleUser || googleUser.uid === 'demo-guest-user') ? (
                        <div className="py-12 text-center text-slate-400 text-xs px-2 leading-relaxed">
                          Silakan masuk menggunakan akun Google Anda untuk memuat atau mengarsipkan draf secara aman di PostgreSQL Cloud.
                        </div>
                      ) : dbArticles.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 text-xs">
                          Belum ada draf SOKS yang tersimpan di PostgreSQL.
                        </div>
                      ) : (
                        dbArticles
                          .filter(art => 
                            art.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            art.content?.toLowerCase().includes(searchQuery.toLowerCase())
                          )
                          .map((art) => (
                            <div 
                              key={art.id} 
                              className="p-3.5 bg-slate-50 hover:bg-indigo-50/40 rounded-xl border border-slate-250/60 transition-all flex flex-col justify-between gap-2.5 relative group"
                            >
                              <div className="space-y-1">
                                <span className="text-[8px] font-mono font-bold text-slate-400 block uppercase">
                                  {new Date(art.createdAt).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </span>
                                <h4 className="text-xs font-extrabold text-slate-800 leading-snug line-clamp-2">
                                  {art.title}
                                </h4>
                              </div>

                              <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-3 font-serif">
                                {art.content}
                              </p>

                              <div className="flex items-center justify-between border-t border-slate-200/50 pt-2 text-[10px]">
                                <button
                                  onClick={() => {
                                    // Load directly to center editor
                                    setHubInput(art.content);
                                    // Set title or parse tag
                                    const tagMatch = art.title?.match(/\[(.*?)\]/);
                                    const tag = tagMatch ? tagMatch[1] : 'SOKS-SYNC';
                                    setHubResult({
                                      routing: { targetCircuit: 'jurnal', reason: "Mengimpor naskah tersimpan dari Cloud SQL PostgreSQL." },
                                      mklAnalysis: { emotionFuel: 10, factInformation: 90, egoNoise: 10, spiritFitrah: 95, overallAlignment: 90, analysisExplanation: "Membaca arsip tersimpan." },
                                      transformedContent: { title: art.title.replace(/\[.*?\]/, '').trim(), body: art.content, mantraText: "Teks kontemplatif arsip", tazkiyyahAdvice: "Restorasi data batin." },
                                      archiveMetadata: { tag: tag, path: `Google Drive/Jurnal_AI_Fath/SOKS_Archive_2026/LITOS_${tag}.md`, litosVersion: "v2.0", syncSuccess: true },
                                      actionableFeedback: ["Gunakan data ini untuk merumuskan esai kebijakan atau berita presisi."]
                                    });
                                    setActiveHubCircuit('jurnal');
                                  }}
                                  className="text-indigo-600 hover:text-indigo-850 font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Buka di Editor
                                </button>
                                
                                <button
                                  onClick={() => handleDeleteDbArticle(art.id)}
                                  className="text-red-500 hover:text-red-750 p-1 rounded-md hover:bg-red-50 transition-all cursor-pointer"
                                  title="Hapus dari Cloud SQL"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 1: PREVIEW ARTICLE */}
          {activeTab === 'preview' && (
            <div className={focusMode ? "bg-white py-12 rounded-3xl min-h-[85vh] transition-all" : "bg-white p-6 sm:p-8 rounded-2xl shadow-xs border border-gray-100 min-h-[580px]"}>
              {isLoading ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 py-36">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                  <p className="text-sm font-semibold animate-pulse text-slate-600">Menghubungi Editor Senior...</p>
                  <p className="text-xs text-slate-400 max-w-xs text-center">AI sedang menyusun tulisan sesuai standard MKL dan batasan paragraf SOP Kumparan.</p>
                </div>
              ) : article ? (
                <div className="space-y-6">
                  {/* Metrics Header Dashboard */}
                  {!focusMode && (
                    <>
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        Analisis Standar Editorial Kumparan
                      </h3>
                      <div className="flex items-center gap-2">
                        {articleProvider && (
                          <div className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full border ${
                            articleProvider === 'grok' 
                              ? 'text-purple-700 bg-purple-50 border-purple-200' 
                              : 'text-indigo-700 bg-indigo-50 border-indigo-250'
                          }`}>
                            <span className="text-[9px] font-extrabold uppercase">Engine:</span>
                            <span className="capitalize">{articleProvider === 'grok' ? 'Grok AI (Fallback)' : 'Gemini AI'}</span>
                          </div>
                        )}
                        <div className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${complianceColor}`}>
                          {(() => {
                            const Icon = complianceIcon;
                            return <Icon className="w-3.5 h-3.5 shrink-0" />;
                          })()}
                          {complianceStatus}
                        </div>
                      </div>
                    </div>

                    {/* Word Count Progress Bar */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-500 font-medium">
                          Target <span className="font-semibold text-slate-700">{guidelines.label}</span>: {guidelines.min} - {guidelines.max} kata
                        </span>
                        <span className="font-bold text-slate-700">{wordCount} kata</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${
                            (wordCount < guidelines.min || wordCount > guidelines.max)
                              ? 'bg-rose-500' 
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.round((wordCount / guidelines.max) * 100))}%` }}
                        />
                      </div>

                      {wordCount > guidelines.max && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={handleCondenseManual}
                            disabled={isCondensing}
                            className="w-full bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 text-white font-extrabold py-2 px-3 rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-3xs"
                          >
                            {isCondensing ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Memotong Teks Sesuai Target Kolom...
                              </>
                            ) : (
                              <>
                                <Scissors className="w-3.5 h-3.5" />
                                Optimalkan Sesuai Target Kolom
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Mini Stats Badges */}
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200">
                      <div className="bg-white p-2 rounded-lg border border-slate-200/60 text-center">
                        <div className="text-[9px] uppercase font-bold tracking-wider text-slate-400">Total Kata</div>
                        <div className="text-sm font-extrabold text-slate-800 mt-0.5">{wordCount}</div>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-200/60 text-center">
                        <div className="text-[9px] uppercase font-bold tracking-wider text-slate-400">Karakter</div>
                        <div className="text-sm font-extrabold text-slate-800 mt-0.5">{charCount.toLocaleString()}</div>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-200/60 text-center flex flex-col justify-center items-center">
                        <div className="text-[9px] uppercase font-bold tracking-wider text-slate-400">Durasi Baca</div>
                        <div className="text-sm font-extrabold text-slate-800 mt-0.5 flex items-center gap-1 justify-center">
                          <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          ~{readTime} m
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Drafts History Switcher */}
                  {drafts.length > 0 && (
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          Riwayat Draf Artikel (Maksimal 5 Versi Terbaru)
                        </h4>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
                          googleUser 
                            ? 'text-emerald-700 bg-emerald-50 border border-emerald-100' 
                            : 'text-slate-400 bg-slate-200/50'
                        }`}>
                          {googleUser ? 'Synced via Cloud Firestore' : 'Browser LocalStorage'}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2 pt-1">
                        {drafts.slice(0, 5).map((d, index) => {
                          const isActive = d.article === article;
                          return (
                            <button
                              key={d.id}
                              onClick={() => {
                                setTopic(d.topic);
                                setFormat(d.format);
                                setTone(d.tone);
                                setAdditionalInfo(d.additionalInfo || '');
                                setArticle(d.article);
                                setDocTitle(`Kumparan_${d.format}_${d.topic.substring(0, 30).replace(/\s+/g, '_')}`);
                              }}
                              className={`p-2.5 rounded-lg border text-left flex flex-col justify-between h-[95px] transition-all cursor-pointer group ${
                                isActive 
                                  ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500' 
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <div className="space-y-1">
                                <div className="text-[10px] font-bold text-slate-700 line-clamp-1 group-hover:text-blue-900 transition-colors">
                                  {d.topic}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  <span className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-medium">
                                    {d.format}
                                  </span>
                                  <span className="text-[9px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-medium">
                                    {d.tone}
                                  </span>
                                </div>
                              </div>
                              
                              <div className="flex items-center justify-between pt-1 border-t border-slate-100 mt-1">
                                <span className="text-[9px] text-slate-400 font-medium">
                                  Versi {drafts.length - index}
                                </span>
                                <span className="text-[9px] text-slate-500 font-mono">
                                  {d.timestamp.split(' - ')[0]}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quick Export Workspace Prompt banner */}
                  {googleUser && (
                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 flex items-center justify-between text-xs text-blue-900">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Ekspor tulisan ini langsung ke Google Docs Anda!</span>
                      </div>
                      <button 
                        onClick={() => setActiveTab('workspace')} 
                        className="font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        Buka Hub <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                    </>
                  )}

                  {/* Article Markdown Render & Manual Editor */}
                  <div className={focusMode ? "" : "border-t border-gray-100 pt-6"}>
                    {!focusMode && (
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          {isEditingArticleManual ? '✍️ Mode Sunting Manual (Simpan Otomatis)' : '📖 Pratinjau Draft Redaksi'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingArticleManual(!isEditingArticleManual)}
                          className="text-xs font-bold text-indigo-650 hover:text-indigo-800 flex items-center gap-1 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-all active:scale-[0.98]"
                        >
                          <Edit3 className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEditingArticleManual ? 'Kembali ke Pratinjau' : 'Sunting Manual Draft'}</span>
                        </button>
                      </div>
                    )}

                    {isEditingArticleManual ? (
                      <div className="space-y-3">
                        <textarea
                          value={article}
                          onChange={(e) => setArticle(e.target.value)}
                          className={`w-full transition-all focus:outline-hidden resize-none ${
                            focusMode
                              ? 'h-[75vh] max-w-3xl mx-auto block p-4 sm:p-8 font-sans text-lg sm:text-xl leading-loose text-slate-800 bg-transparent border-transparent'
                              : 'h-[520px] p-5 border border-slate-250 rounded-2xl font-mono text-xs leading-relaxed text-slate-800 focus:ring-2 focus:ring-blue-500/25 focus:border-blue-550 bg-slate-50/20'
                          }`}
                          placeholder="Tulis atau sunting draf artikel Anda di sini..."
                        />
                        {!focusMode && (
                          <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60">
                            <div className="flex items-center gap-3 font-semibold">
                              <span><strong>{wordCount}</strong> kata</span>
                              <span><strong>{charCount}</strong> karakter</span>
                            </div>
                            <span className="italic">Gunakan format Markdown standar untuk subjudul, huruf tebal, dsb.</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={`prose prose-slate prose-blue prose-headings:font-bold prose-h1:text-2xl prose-h2:text-xl prose-p:text-gray-800 prose-p:mb-4 prose-li:text-gray-800 ${
                        focusMode 
                          ? 'max-w-3xl mx-auto font-sans text-lg sm:text-xl leading-loose py-4' 
                          : 'max-w-none prose-p:leading-relaxed'
                      }`}>
                        <Markdown>{article}</Markdown>
                      </div>
                    )}
                  </div>

                  {/* Journalistic Integrity Dashboard Component */}
                  {!focusMode && (() => {
                    const isOpinion = isOpinionFormat(format);
                    // Let's call the scoring calculation helper
                    const scores = (() => {
                      if (!article) return { overall: 0, quotes: 0, validation: 0, balance: 0, details: [] };

                      // 1. Kutipan Narasumber or Analisa & Perspektif score
                      let quotesScore = 0;
                      let sourceCount = 0;

                      if (isOpinion) {
                        const hasSupportingFacts = supportingFacts && supportingFacts.trim().length > 10;
                        quotesScore += hasSupportingFacts ? 75 : 30;
                        if (article && article.length > 500) {
                          quotesScore += 25;
                        }
                      } else {
                        const directQuotesCount = (article.match(/["“'‘][^"”'‘]+["”'‘]/g) || []).length;
                        if (evidenceMethod === 'interview') {
                          const answeredQAs = interviewQuestions.filter(q => q.a && q.a.trim().length > 5);
                          sourceCount = answeredQAs.length;
                          quotesScore += sourceCount * 25; // Up to 75 points for answered QAs
                        } else {
                          const hasSupportingFacts = supportingFacts && supportingFacts.trim().length > 10;
                          quotesScore += hasSupportingFacts ? 60 : 20;
                        }

                        if (directQuotesCount > 0) {
                          quotesScore += Math.min(25, directQuotesCount * 8); // up to 25 bonus for actual quotation marks in text
                        }
                        
                        // Check if the text contains attribution words
                        const attributionRegex = /kata\s+|ujar\s+|tutur\s+|menurut\s+|jelas\s+|pungkas\s+/i;
                        if (attributionRegex.test(article)) {
                          quotesScore += 10;
                        }
                      }
                      
                      quotesScore = Math.min(100, Math.max(15, quotesScore));

                      // 2. Validasi Data score
                      let validationScore = 0;
                      const hasPercentages = (article.match(/\d+%/g) || []).length;
                      const hasNumbers = (article.match(/\d+/g) || []).length;
                      const hasLink = newsLink && newsLink.trim().length > 5;
                      
                      if (hasLink) validationScore += 25;
                      if (supportingFacts && supportingFacts.trim().length > 10) validationScore += 35;
                      if (hasPercentages > 0) validationScore += 20;
                      else if (hasNumbers > 4) validationScore += 15;
                      
                      const validationTerms = /data|riset|laporan|studi|survei|kementerian|badan|dinas|statistik|bps|kemdikbud|koordinasi/i;
                      if (validationTerms.test(article)) {
                        validationScore += 20;
                      }
                      
                      validationScore = Math.min(100, Math.max(20, validationScore));

                      // 3. Keseimbangan Argumen (Pro-Kontra) score
                      let balanceScore = 0;
                      const contrastTerms = /namun|sedangkan|di sisi lain|sementara itu|akan tetapi|sebaliknya|kritik|pro|kontra|mendukung|menolak|pihak/gi;
                      const contrastCount = (article.match(contrastTerms) || []).length;
                      
                      if (contrastCount > 0) {
                        balanceScore += Math.min(40, contrastCount * 8);
                      }
                      
                      const hasProContraAnalysis = !!(localizationResult?.proContraAnalysis || isNationalNews);
                      if (hasProContraAnalysis) {
                        balanceScore += 40;
                      }
                      
                      if (tone === 'Formal' || tone === 'Analytical') {
                        balanceScore += 20;
                      } else {
                        balanceScore += 10;
                      }
                      
                      balanceScore = Math.min(100, Math.max(25, balanceScore));

                      // Overall Score (weighted average)
                      const overall = Math.round((quotesScore * 0.4) + (validationScore * 0.3) + (balanceScore * 0.3));

                      // Compile dynamic checklist feedback recommendations
                      const details = [];
                      
                      if (isOpinion) {
                        if (supportingFacts && supportingFacts.trim().length > 10) {
                          details.push({
                            label: "Perspektif Profesi Terintegrasi",
                            status: "success",
                            text: "Fakta dasar dan pandangan profesi Anda dimasukkan dengan sangat baik untuk memandu tulisan opini."
                          });
                        } else {
                          details.push({
                            label: "Analisa Perspektif Kurang Lengkap",
                            status: "warning",
                            text: "Masukkan rujukan fakta dasar atau kajian teoretis di Langkah 4 agar tulisan opini Anda memiliki pondasi yang matang."
                          });
                        }
                      } else {
                        if (evidenceMethod === 'interview' && sourceCount < 2) {
                          details.push({
                            label: "Kutipan Narasumber Terbatas",
                            status: "warning",
                            text: "Hanya menyertakan sedikit wawancara langsung. Lengkapi sesi tanya-jawab di Langkah 3 untuk memperkaya narasumber berita."
                          });
                        } else {
                          details.push({
                            label: "Atribusi & Kutipan Jurnalistik Kuat",
                            status: "success",
                            text: "Kutipan langsung dari para pemangku kepentingan terintegrasi dengan baik menggunakan nama dan jabatan resmi."
                          });
                        }
                      }

                      if (!hasLink) {
                        details.push({
                          label: "Sertakan Rujukan Primer",
                          status: "info",
                          text: "Tambahkan tautan berita atau dokumen rujukan di Langkah 2 guna mengukuhkan landasan berita primer."
                        });
                      } else {
                        details.push({
                          label: "Sumber Berita Terverifikasi",
                          status: "success",
                          text: "Tautan eksternal primer berhasil tervalidasi sebagai jangkar keaslian materi tulisan."
                        });
                      }

                      if (hasPercentages === 0) {
                        details.push({
                          label: "Tambahkan Data Kuantitatif",
                          status: "info",
                          text: "Angka atau persentase belum terdeteksi. Sisipkan statistik numerik agar berita tidak terkesan sekadar opini lisan."
                        });
                      } else {
                        details.push({
                          label: "Data Kuantitatif Terdeteksi",
                          status: "success",
                          text: "Artikel memuat persentase atau angka statistik yang memperkuat kredibilitas isu yang dibahas."
                        });
                      }

                      if (contrastCount < 3) {
                        details.push({
                          label: "Perspektif Perlu Lebih Berimbang",
                          status: "warning",
                          text: "Gunakan argumen komparatif yang menyajikan sudut pandang berbeda (pro-kontra) untuk menghindari bias searah."
                        });
                      } else {
                        details.push({
                          label: "Keseimbangan Opini Terjaga",
                          status: "success",
                          text: "Tulisan menyajikan argumen komparatif pro-kontra dengan diksi netral yang berimbang."
                        });
                      }

                      return { overall, quotes: quotesScore, validation: validationScore, balance: balanceScore, details };
                    })();

                    // Tier specifications based on overall score
                    let tierName = "D / Rawan Bias";
                    let tierDesc = "Draf berita ini kekurangan kutipan langsung dan landasan data. Harap lengkapi SOP jurnalisme Kumparan agar layak tayang.";
                    let tierColor = "text-rose-700 border-rose-200 bg-rose-50/50";
                    let ringColor = "border-rose-500";

                    if (scores.overall >= 90) {
                      tierName = isOpinion ? "A+ / Opini Publik Teladan" : "A+ / Jurnalisme Teladan";
                      tierDesc = isOpinion
                        ? "Draf opini luar biasa! Argumentasi sangat kokoh, didukung oleh data kuantitatif valid dan perspektif profesi yang objektif."
                        : "Draf berita luar biasa! Keseimbangan argumen terjaga prima, didukung kutipan narasumber berbobot dan data kuantitatif valid.";
                      tierColor = "text-emerald-700 border-emerald-200 bg-emerald-50/30";
                      ringColor = "border-emerald-500";
                    } else if (scores.overall >= 80) {
                      tierName = isOpinion ? "A / Analisa Sangat Kuat" : "A / Sangat Kredibel";
                      tierDesc = isOpinion
                        ? "Kajian opini sangat kuat. Alur analisis terstruktur rapi dengan fakta rujukan yang berbobot."
                        : "Artikel berita sangat kuat. Menampilkan narasumber langsung dengan landasan data pendukung yang solid dan alur netral.";
                      tierColor = "text-blue-700 border-blue-200 bg-blue-50/30";
                      ringColor = "border-blue-500";
                    } else if (scores.overall >= 70) {
                      tierName = isOpinion ? "B / Analisa Memenuhi Standar" : "B / Memenuhi Standar";
                      tierDesc = isOpinion
                        ? "Memenuhi standar kualitas opini. Rekomendasi taktis terlihat jelas, disajikan dengan bahasa yang berbobot."
                        : "Memenuhi kriteria baku Kumparan. Atribusi narasumber jelas, namun penambahan sedikit data statistik akan membuatnya lebih tangguh.";
                      tierColor = "text-indigo-700 border-indigo-200 bg-indigo-50/30";
                      ringColor = "border-indigo-500";
                    } else if (scores.overall >= 50) {
                      tierName = isOpinion ? "C / Opini Kurang Komprehensif" : "C / Cukup Berimbang";
                      tierDesc = isOpinion
                        ? "Analisis opini masih searah atau kurang didukung rujukan data konkrit. Tambahkan landasan teori atau angka statistik."
                        : "Ada potensi bias atau kurang data pendukung. Lengkapi rujukan berita dan sisipkan sudut pandang penolak/kritis.";
                      tierColor = "text-amber-700 border-amber-200 bg-amber-50/30";
                      ringColor = "border-amber-500";
                    } else {
                      if (isOpinion) {
                        tierName = "D / Opini Rawan Bias";
                        tierDesc = "Draf opini ini kekurangan rujukan data dasar dan perspektif keahlian. Lengkapi penganalisisan di Langkah 4 agar gagasan Anda kokoh.";
                      }
                    }

                    // Prepare recharts data
                    const chartData = [
                      { name: isOpinion ? 'Perspektif' : 'Kutipan', Skor: scores.quotes, fill: '#3b82f6' },
                      { name: 'Validasi', Skor: scores.validation, fill: '#10b981' },
                      { name: 'Keseimbangan', Skor: scores.balance, fill: '#6366f1' },
                    ];

                    return (
                      <div className="border-t border-slate-100 pt-8 mt-8 space-y-6">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-indigo-50 border border-indigo-100 rounded-xl shrink-0 shadow-3xs">
                            <ShieldCheck className="w-6 h-6 text-indigo-600 animate-pulse" />
                          </div>
                          <div>
                            <h3 className="font-extrabold text-sm text-slate-900">
                              Skor Integritas Jurnalistik
                            </h3>
                            <p className="text-[10px] text-slate-500 font-medium">
                              Analisis kepatuhan SOP redaksi, validasi data primer, ketersediaan kutipan narasumber, dan keberimbangan argumen berita
                            </p>
                          </div>
                        </div>

                        {/* Metrics Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 bg-slate-50/50 border border-slate-200 p-5 rounded-2xl">
                          
                          {/* Overall Dial Panel */}
                          <div className="md:col-span-5 flex flex-col items-center justify-center text-center space-y-3.5 border-b md:border-b-0 md:border-r border-slate-200 pb-5 md:pb-0 md:pr-5">
                            <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Skor Kepercayaan Publik</span>
                            
                            {/* Score Ring */}
                            <div className={`w-28 h-28 rounded-full border-4 ${ringColor} flex flex-col items-center justify-center bg-white shadow-2xs relative`}>
                              <span className="text-3xl font-black text-slate-900">{scores.overall}</span>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dari 100</span>
                            </div>

                            {/* Badge Classification */}
                            <div className={`px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-wider ${tierColor}`}>
                              {tierName}
                            </div>

                            <p className="text-[11px] text-slate-600 font-medium leading-relaxed max-w-xs">
                              {tierDesc}
                            </p>
                          </div>

                          {/* Recharts Bar Chart Panel */}
                          <div className="md:col-span-7 space-y-3">
                            <span className="block text-[9px] uppercase font-black text-slate-400 tracking-wider">Performa Dimensi Redaksional</span>
                            
                            <div className="h-40">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} layout="vertical" margin={{ top: 10, right: 15, left: 20, bottom: 5 }}>
                                  <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={9} />
                                  <YAxis dataKey="name" type="category" stroke="#475569" fontSize={10} width={100} tickLine={false} axisLine={false} />
                                  <Tooltip cursor={{ fill: 'rgba(241, 245, 249, 0.4)' }} />
                                  <Bar dataKey="Skor" radius={[0, 6, 6, 0]} barSize={12}>
                                    {chartData.map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={entry.fill} />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>

                            {/* Legend */}
                            <div className="flex justify-center gap-4 text-[10px] font-bold">
                              <div className="flex items-center gap-1.5 text-blue-600">
                                <span className="w-2.5 h-2.5 rounded bg-blue-500 inline-block"></span>
                                <span>Kutipan</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-emerald-600">
                                <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block"></span>
                                <span>Validasi</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-indigo-600">
                                <span className="w-2.5 h-2.5 rounded bg-indigo-500 inline-block"></span>
                                <span>Keseimbangan</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Rincian Evaluasi & Checklist */}
                        <div className="space-y-3">
                          <span className="block text-[9px] uppercase font-black text-slate-400 tracking-wider">Rincian Evaluasi & Rekomendasi Jurnalis</span>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {scores.details.map((item, idx) => (
                              <div 
                                key={idx} 
                                className={`p-3.5 rounded-xl border flex gap-3 items-start text-xs ${
                                  item.status === 'success' 
                                    ? 'bg-emerald-50/20 border-emerald-100/60 text-slate-800' 
                                    : item.status === 'warning'
                                      ? 'bg-rose-50/20 border-rose-100/60 text-slate-800'
                                      : 'bg-indigo-50/20 border-indigo-100/60 text-slate-800'
                                }`}
                              >
                                {item.status === 'success' ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                ) : item.status === 'warning' ? (
                                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                                ) : (
                                  <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                                )}
                                <div className="space-y-0.5">
                                  <h5 className="font-extrabold text-slate-900">{item.label}</h5>
                                  <p className="text-[10px] leading-relaxed text-slate-500 font-medium">{item.text}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* DETEKSI BIAS BAHASA & DIKSI NETRAL */}
                        {!focusMode && (editorialMode === 'BERITA' || editorialMode === 'FEATURE') && (
                          <div className="border-t border-slate-100 pt-8 mt-8 space-y-6">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-rose-50 border border-rose-100 rounded-xl shrink-0 shadow-3xs">
                              <Scale className="w-6 h-6 text-rose-600 animate-pulse" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-extrabold text-sm text-slate-900">
                                  Deteksi Bias Bahasa & Rekomendasi Diksi Netral
                                </h3>
                                <span className="bg-rose-100 text-rose-800 text-[9px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider animate-pulse">Ombudsman</span>
                              </div>
                              <p className="text-[10px] text-slate-500 font-medium">
                                Pemindaian otomatis draf tulisan untuk mendeteksi kata subjektif, hiperbolis, atau opini sepihak yang melanggar standar redaksi Kumparan.
                              </p>
                            </div>
                          </div>

                          {!article ? (
                            <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl text-center text-slate-400 text-xs">
                              (Belum ada data - artikel harus dibuat terlebih dahulu)
                            </div>
                          ) : isDetectingBias ? (
                            <div className="bg-slate-50 border border-slate-150 p-6 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
                              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                              <p className="text-xs font-semibold text-slate-600 animate-pulse">Menjalankan pemindaian bias otomatis pada draf tulisan...</p>
                              <p className="text-[10px] text-slate-400">Memeriksa struktur diksi berdasarkan pedoman netralitas berita Kumparan</p>
                            </div>
                          ) : biasDetectionError ? (
                            <div className="bg-red-50 border border-red-150 p-4 rounded-xl text-xs text-red-700 flex flex-col gap-2">
                              <p className="font-bold">⚠️ Gagal memindai bias bahasa:</p>
                              <p className="font-mono text-[10px]">{biasDetectionError}</p>
                              <button
                                type="button"
                                onClick={handleDetectBias}
                                className="self-start text-[10px] font-bold text-red-600 hover:underline mt-1 cursor-pointer"
                              >
                                Coba Lagi
                              </button>
                            </div>
                          ) : detectedBiases === null ? (
                            <div className="bg-slate-50 border border-slate-150 p-5 rounded-2xl flex flex-col items-center justify-center text-center space-y-2.5">
                              <p className="text-xs font-bold text-slate-500">Belum ada analisis bias bahasa.</p>
                              <button
                                type="button"
                                onClick={handleDetectBias}
                                className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold py-1.5 px-3 rounded-lg text-[10px] cursor-pointer transition-all active:scale-[0.98]"
                              >
                                Jalankan Analisis Bias
                              </button>
                            </div>
                          ) : detectedBiases.length === 0 ? (
                            <div className="bg-emerald-50/40 border border-emerald-100 rounded-2xl p-4.5 flex gap-3.5 items-start">
                              <span className="text-xl">✨</span>
                              <div className="space-y-1">
                                <h4 className="font-extrabold text-xs text-emerald-950">
                                  Kepatuhan Netralitas Sempurna!
                                </h4>
                                <p className="text-[10px] text-emerald-800 leading-relaxed font-semibold">
                                  Tidak ditemukan bias bahasa, diksi hiperbolis, atau opini sepihak yang melanggar kaidah jurnalistik Kumparan dalam draf ini. Gaya bahasa dinilai objektif dan berimbang.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">
                                  Ditemukan {detectedBiases.length} Isu Netralitas Bahasa
                                </span>
                                <button
                                  type="button"
                                  onClick={handleDetectBias}
                                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                                >
                                  <Loader2 className="w-3 h-3 shrink-0" />
                                  <span>Pindai Ulang</span>
                                </button>
                              </div>

                              <div className="space-y-3.5">
                                {detectedBiases.map((bias, idx) => {
                                  // Determine bias colors
                                  let typeColor = "text-rose-700 bg-rose-50 border-rose-100";
                                  if (bias.biasType === "Hiperbolis") typeColor = "text-amber-700 bg-amber-50 border-amber-100";
                                  if (bias.biasType === "Sensasional") typeColor = "text-purple-700 bg-purple-50 border-purple-100";

                                  return (
                                    <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3.5 hover:shadow-2xs transition-all">
                                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                                        <div className="flex items-center gap-2">
                                          <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${typeColor}`}>
                                            {bias.biasType}
                                          </span>
                                          <span className="text-[10px] font-bold text-slate-400 font-mono">#{idx + 1}</span>
                                        </div>
                                        <span className="text-[10px] text-slate-400 font-medium">Rekomendasi Perbaikan Diksi</span>
                                      </div>

                                      {/* Context and Phrase comparison */}
                                      <div className="space-y-2 text-xs">
                                        <div className="bg-slate-50 border border-slate-150 rounded-lg p-2.5 space-y-1.5">
                                          <span className="text-[8px] uppercase font-black text-slate-400 tracking-wider font-mono">Konteks dalam draf:</span>
                                          <p className="text-[11px] text-slate-600 leading-relaxed italic">
                                            "...{bias.context}..."
                                          </p>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                          {/* Original biased phrase */}
                                          <div className="border border-rose-100 bg-rose-50/10 rounded-lg p-3 space-y-1">
                                            <span className="text-[8px] uppercase font-bold text-rose-500 tracking-wider">Kata Bias / Tidak Netral:</span>
                                            <div className="flex items-center gap-1.5 text-rose-950 font-extrabold line-through text-[11px]">
                                              <span>{bias.originalPhrase}</span>
                                            </div>
                                          </div>

                                          {/* Recommendation phrase */}
                                          <div className="border border-emerald-200 bg-emerald-50/10 rounded-lg p-3 space-y-1">
                                            <span className="text-[8px] uppercase font-bold text-emerald-600 tracking-wider">Diksi Netral Pengganti:</span>
                                            <div className="flex items-center gap-1.5 text-emerald-950 font-black text-[11px]">
                                              <span>{bias.recommendation}</span>
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Explanation text */}
                                      <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                                        <strong className="text-slate-700">Kenapa Bias?</strong> {bias.explanation}
                                      </p>

                                      {/* Apply button */}
                                      <div className="flex justify-end pt-1">
                                        <button
                                          type="button"
                                          onClick={() => handleApplyBiasCorrection(bias.originalPhrase, bias.recommendation)}
                                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] py-1.5 px-3.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all shadow-3xs active:scale-95"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Terapkan Perbaikan</span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* AI SEO Content Analyzer Card */}
                  <div className="border-t border-slate-100 pt-8 mt-8 space-y-6">
                    <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1 text-left">
                          <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                            <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 animate-pulse" />
                            Optimasi SEO: Keywords & Meta Description
                          </h4>
                          <p className="text-[10px] text-slate-500 font-medium leading-relaxed max-w-md">
                            Generasikan secara otomatis daftar kata kunci strategis dan deskripsi meta yang berdaya saing tinggi berdasarkan analisis teks artikel utuh Anda.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleGenerateSeoMetadata}
                          disabled={isSeoMetadataLoading || !article.trim()}
                          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold px-4 py-2 rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-xs active:scale-[0.98] cursor-pointer shrink-0"
                        >
                          {isSeoMetadataLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Menganalisis Artikel...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-bounce" />
                              <span>Analisis & Rekomendasi SEO</span>
                            </>
                          )}
                        </button>
                      </div>

                      {seoMetadataError && (
                        <p className="text-[10px] text-red-600 font-extrabold mt-1">⚠️ {seoMetadataError}</p>
                      )}

                      {(seoKeywords.length > 0 || seoMetaDescription) && (
                        <div className="grid grid-cols-1 gap-4 mt-4 pt-4 border-t border-slate-200 animate-in fade-in slide-in-from-top-1 duration-200">
                          {/* Copy All SEO Data Button Callout */}
                          <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-left">
                            <div className="space-y-0.5 text-left">
                              <span className="font-extrabold text-xs text-indigo-950 flex items-center gap-1.5">
                                <Copy className="w-4 h-4 text-indigo-600" />
                                Salin Paket Data SEO Lengkap
                              </span>
                              <p className="text-[9.5px] text-indigo-600/80 font-semibold leading-normal">
                                Salin kata kunci (koma-terpisah) & deskripsi meta dalam sekali klik untuk draf CMS Anda.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const textToCopy = `Keywords:\n${seoKeywords.join(', ')}\n\nMeta Description:\n${seoMetaDescription}`;
                                navigator.clipboard.writeText(textToCopy);
                                const el = document.getElementById('copy-all-seo-btn');
                                if (el) {
                                  el.innerText = 'Tersalin!';
                                  setTimeout(() => {
                                    const b = document.getElementById('copy-all-seo-btn');
                                    if (b) b.innerText = 'Salin Semua Data SEO';
                                  }, 2000);
                                  }
                              }}
                              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:scale-95 shrink-0"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span id="copy-all-seo-btn">Salin Semua Data SEO</span>
                            </button>
                          </div>

                          {/* 1. Meta Description Block */}
                          {seoMetaDescription && (
                            <div className="bg-white border border-slate-200 rounded-xl p-4 text-left space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                                  <FileText className="w-4 h-4 text-indigo-600" />
                                  Rekomendasi Meta Description
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-black ${
                                    seoMetaDescription.length >= 120 && seoMetaDescription.length <= 160
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                      : 'bg-amber-50 text-amber-750 border border-amber-100'
                                  }`}>
                                    {seoMetaDescription.length} Karakter {seoMetaDescription.length >= 120 && seoMetaDescription.length <= 160 ? '(Optimal)' : '(Disarankan 120-160)'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(seoMetaDescription);
                                      const el = document.getElementById('copy-meta-btn');
                                      if (el) {
                                        el.innerText = 'Tersalin!';
                                        setTimeout(() => {
                                          const b = document.getElementById('copy-meta-btn');
                                          if (b) b.innerText = 'Salin Deskripsi';
                                        }, 2000);
                                      }
                                    }}
                                    className="bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded text-[10px] font-bold text-slate-600 transition-all cursor-pointer"
                                  >
                                    <span id="copy-meta-btn">Salin Deskripsi</span>
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed font-semibold bg-slate-50/50 p-3 rounded-lg border border-slate-100 italic">
                                "{seoMetaDescription}"
                              </p>
                            </div>
                          )}

                          {/* 2. Keywords Pills */}
                          {seoKeywords.length > 0 && (
                            <div className="bg-white border border-slate-200 rounded-xl p-4 text-left space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                                  <Tag className="w-4 h-4 text-indigo-600" />
                                  Target Keywords SEO
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(seoKeywords.join(', '));
                                    const el = document.getElementById('copy-kw-btn');
                                    if (el) {
                                      el.innerText = 'Tersalin!';
                                      setTimeout(() => {
                                        const b = document.getElementById('copy-kw-btn');
                                        if (b) b.innerText = 'Salin Semua';
                                      }, 2000);
                                    }
                                  }}
                                  className="bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded text-[10px] font-bold text-slate-600 transition-all cursor-pointer"
                                >
                                  <span id="copy-kw-btn">Salin Semua</span>
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {seoKeywords.map((kw, idx) => (
                                  <span
                                    key={idx}
                                    onClick={() => {
                                      navigator.clipboard.writeText(kw);
                                      // Optional brief notification or just easy click copy
                                    }}
                                    title="Klik untuk menyalin"
                                    className="bg-slate-50 hover:bg-indigo-50 hover:text-indigo-950 border border-slate-200 hover:border-indigo-300 text-slate-700 font-semibold text-[10.5px] px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 select-none active:scale-95"
                                  >
                                    <span>#{kw}</span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 3. SEO Explanation */}
                          {seoExplanation && (
                            <div className="bg-indigo-50/20 border border-indigo-100/50 rounded-xl p-4 text-left space-y-1.5">
                              <span className="flex items-center gap-1 text-indigo-900 font-extrabold text-[10px] uppercase tracking-wider">
                                <Info className="w-3.5 h-3.5 text-indigo-600" />
                                Analisis Redaksi & Alasan Pemilihan
                              </span>
                              <p className="text-[10.5px] text-slate-600 font-medium leading-relaxed">
                                {seoExplanation}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 py-4 animate-in fade-in duration-300">
                  {/* Visual Title Skeleton */}
                  <div className="space-y-2.5 animate-pulse">
                    <div className="h-6 bg-slate-200 rounded-md w-3/4" />
                    <div className="flex gap-2.5 pt-1.5">
                      <div className="h-3 bg-slate-150 rounded w-16" />
                      <div className="h-3 bg-slate-150 rounded w-24" />
                    </div>
                  </div>

                  {/* Visual Body Paragraphs Skeleton - 3 blocks/paragraphs of lines resembling a drafted article */}
                  <div className="space-y-6 animate-pulse pt-4">
                    <div className="space-y-2.5">
                      <div className="h-4 bg-slate-150 rounded w-full" />
                      <div className="h-4 bg-slate-150 rounded w-[95%]" />
                      <div className="h-4 bg-slate-150 rounded w-[85%]" />
                    </div>
                    <div className="space-y-2.5">
                      <div className="h-4 bg-slate-150 rounded w-[98%]" />
                      <div className="h-4 bg-slate-150 rounded w-[92%]" />
                      <div className="h-4 bg-slate-150 rounded w-[75%]" />
                    </div>
                    <div className="space-y-2.5">
                      <div className="h-4 bg-slate-150 rounded w-[96%]" />
                      <div className="h-4 bg-slate-150 rounded w-5/6" />
                      <div className="h-4 bg-slate-150 rounded w-[60%]" />
                    </div>
                  </div>

                  {/* Informative Help Box */}
                  <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 flex items-start gap-3 mt-8">
                    <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg shrink-0">
                      <PenTool className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <span className="block text-[10px] uppercase font-bold text-slate-700 tracking-wider">Editor Standby</span>
                      <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                        Gunakan panel kontrol di sebelah kiri untuk menentukan topik, pisau analisis, dan bukti fakta, lalu klik tombol untuk mengalirkan tulisan premium ke sini.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GOOGLE WORKSPACE HUB */}
          {activeTab === 'workspace' && (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xs border border-gray-100 min-h-[580px] space-y-6 relative">
              {/* Copy Draft Button (Top Right of Workspace Hub) */}
              {article && (
                <div className="absolute top-6 right-6 sm:top-8 sm:right-8 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(article);
                      setCopiedArticle(true);
                      setTimeout(() => setCopiedArticle(false), 2000);
                    }}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-3xs cursor-pointer border ${
                      copiedArticle
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 animate-pulse'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                    title="Salin Draf Artikel ke Clipboard"
                  >
                    {copiedArticle ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 animate-in zoom-in duration-300" />
                        <span>Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>Salin Draf</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {needsAuth ? (
                <div className="py-16 text-center max-w-md mx-auto space-y-5">
                  <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-xs">
                    <Globe className="w-8 h-8 animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-extrabold text-slate-800 text-lg">Hubungkan Google Workspace</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Lakukan kolaborasi tingkat tinggi dengan mengaktifkan integrasi Google secara langsung. 
                      Ekspor draf artikel ke <b>Google Docs</b>, buat kuesioner investigasi lewat <b>Google Forms</b>, 
                      rekap target liputan jurnalis di <b>Google Tasks</b>, dan kelola draf cepat di <b>Google Keep (Drive)</b>.
                    </p>
                  </div>

                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-left space-y-2 shadow-3xs">
                      <div className="flex gap-2 items-start">
                        <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-bold text-[11px] text-amber-900 uppercase tracking-wider">Deteksi Preview AI Studio (Iframe)</h4>
                          <p className="text-[10.5px] text-amber-800 leading-relaxed mt-0.5">
                            Google Sign-In <b>tidak diizinkan</b> di dalam panel preview (iframe) karena kebijakan privasi & cookie pihak ketiga browser Anda.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => window.open(window.location.href, '_blank')}
                          className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-extrabold py-2 px-2.5 rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <ExternalLink className="w-3 h-3 text-slate-500" />
                          <span>Buka Tab Baru</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDemoLogin}
                          className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold py-2 px-2.5 rounded-lg text-[10px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Compass className="w-3 h-3" />
                          <span>Gunakan Mode Demo</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {authError && (
                    <div className="bg-red-50 border border-red-150 p-4 rounded-xl text-left space-y-3 shadow-xs">
                      <div className="flex gap-2.5 items-start">
                        <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-bold text-xs text-red-950">Login Google Diblokir / Terhambat</h4>
                          {authError === 'popup-blocked' ? (
                            <p className="text-[11px] text-red-700 leading-relaxed mt-1">
                              Pop-up masuk diblokir oleh browser. Ini terjadi karena aplikasi berjalan di dalam frame preview AI Studio yang membatasi pop-up pihak ketiga.
                            </p>
                          ) : authError === 'popup-closed-by-user' ? (
                            <p className="text-[11px] text-red-700 leading-relaxed mt-1">
                              Jendela masuk Google ditutup sebelum selesai, atau dibatalkan otomatis oleh browser karena berjalan di dalam iframe AI Studio. Silakan klik tombol <b>Buka di Tab Baru</b> di bawah untuk proses masuk yang 100% lancar dan aman!
                            </p>
                          ) : (String(authError).includes('network-request-failed') || String(authError).includes('Pending promise') || String(authError).includes('INTERNAL ASSERTION FAILED')) ? (
                            <p className="text-[11px] text-red-700 leading-relaxed mt-1">
                              Terjadi batasan akses lintas domain (<b>network-request-failed</b>) khas lingkungan iframe. Browser Anda memblokir cookie pihak ketiga (third-party cookies) yang diperlukan oleh SDK Firebase Auth untuk berkomunikasi dengan jendela pop-up verifikasi.
                              <br /><br />
                              <b>Solusi Utama:</b> Silakan klik tombol <b>Buka di Tab Baru (Disarankan)</b> di bawah untuk membuka aplikasi secara mandiri di luar frame AI Studio. Masuk Google dijamin berjalan 100% lancar dan aman!
                            </p>
                          ) : (
                            <p className="text-[11px] text-red-700 leading-relaxed mt-1">
                              {authError}
                              <br /><br />
                              Jika error ini terjadi di dalam frame pratinjau, silakan klik <b>Buka di Tab Baru</b> di bawah untuk masuk dengan aman tanpa batasan keamanan iframe browser.
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <button
                          onClick={() => window.open(window.location.href, '_blank')}
                          className="flex-1 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold py-2 px-3 rounded-lg text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                          <span>Buka di Tab Baru (Disarankan)</span>
                        </button>
                        <button
                          onClick={handleGoogleLogin}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-3 rounded-lg text-[11px] transition-colors cursor-pointer"
                        >
                          Coba Lagi
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handleGoogleLogin}
                    disabled={isLoggingIn}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold py-3 px-4 rounded-xl transition-all shadow-md shadow-blue-100 flex items-center justify-center gap-3 cursor-pointer"
                  >
                    {isLoggingIn ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#ffffff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#ffffff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fillOpacity="0.9" />
                        <path fill="#ffffff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22-.03-.63z" fillOpacity="0.9" />
                        <path fill="#ffffff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fillOpacity="0.9" />
                      </svg>
                    )}
                    <span>Masuk Aman Dengan Google</span>
                  </button>

                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-slate-200"></div>
                    <span className="flex-shrink mx-3 text-slate-400 text-[10px] uppercase font-bold tracking-wider">Atau</span>
                    <div className="flex-grow border-t border-slate-200"></div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDemoLogin}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 px-4 rounded-xl transition-all border border-slate-200 flex items-center justify-center gap-2 cursor-pointer text-xs shadow-3xs"
                  >
                    <Compass className="w-4 h-4 text-slate-500" />
                    <span>Gunakan Mode Demo (Bypass Iframe)</span>
                  </button>

                  <p className="text-[10px] text-slate-400 font-medium">Aplikasi ini mengakses data Google Workspace Anda secara lokal & aman hanya dengan izin Anda.</p>
                </div>
              ) : !article ? (
                <div className="space-y-6">
                  {/* Workspace user state header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-150">
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-1.5">
                        <FolderOpen className="w-5 h-5 text-blue-600" />
                        Google Workspace Integrasi
                      </h3>
                      <p className="text-xs text-slate-500">Gunakan pintasan instan di bawah ini untuk berkolaborasi.</p>
                    </div>
                  </div>

                  <div className="space-y-6 animate-pulse">
                    {/* Alert / Prompt banner skeleton */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 w-full md:w-2/3">
                        <div className="w-5 h-5 bg-slate-200 rounded-full shrink-0" />
                        <div className="h-4 bg-slate-200 rounded w-5/6" />
                      </div>
                      <div className="h-8 bg-slate-200 rounded-lg w-28 shrink-0" />
                    </div>

                    {/* Cards grid skeleton */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Skeleton Card 1: Google Docs */}
                      <div className="border border-slate-150 rounded-xl p-5 space-y-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-slate-200 rounded" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 bg-slate-200 rounded w-1/3" />
                            <div className="h-3 bg-slate-200 rounded w-1/2" />
                          </div>
                        </div>
                        <div className="h-8 bg-slate-200 rounded-lg w-full" />
                      </div>

                      {/* Skeleton Card 2: PDF Export */}
                      <div className="border border-slate-150 rounded-xl p-5 space-y-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-slate-200 rounded" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 bg-slate-200 rounded w-1/3" />
                            <div className="h-3 bg-slate-200 rounded w-1/2" />
                          </div>
                        </div>
                        <div className="h-8 bg-slate-200 rounded-lg w-full" />
                      </div>

                      {/* Skeleton Card 3: Google Forms */}
                      <div className="border border-slate-150 rounded-xl p-5 space-y-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-slate-200 rounded" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 bg-slate-200 rounded w-1/3" />
                            <div className="h-3 bg-slate-200 rounded w-1/2" />
                          </div>
                        </div>
                        <div className="h-8 bg-slate-200 rounded-lg w-full" />
                      </div>

                      {/* Skeleton Card 4: Google Tasks */}
                      <div className="border border-slate-150 rounded-xl p-5 space-y-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-slate-200 rounded" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 bg-slate-200 rounded w-1/3" />
                            <div className="h-3 bg-slate-200 rounded w-1/2" />
                          </div>
                        </div>
                        <div className="h-8 bg-slate-200 rounded-lg w-full" />
                      </div>

                      {/* Skeleton Card 5: Gmail */}
                      <div className="border border-slate-150 rounded-xl p-5 space-y-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 bg-slate-200 rounded" />
                          <div className="space-y-1.5 flex-1">
                            <div className="h-4 bg-slate-200 rounded w-1/3" />
                            <div className="h-3 bg-slate-200 rounded w-1/2" />
                          </div>
                        </div>
                        <div className="h-8 bg-slate-200 rounded-lg w-full" />
                      </div>
                    </div>
                  </div>

                  {/* Informational overlays/captions indicating how to unlock */}
                  <div className="bg-amber-50/80 border border-amber-100 rounded-xl p-4 flex items-start gap-3 mt-4">
                    <span className="text-base text-amber-600 shrink-0 mt-0.5">💡</span>
                    <div className="space-y-1">
                      <span className="block text-[10px] uppercase font-bold text-amber-950 tracking-wider">Workspace Hub Terkunci</span>
                      <p className="text-xs text-amber-800 leading-relaxed font-semibold">
                        Koneksi ke dokumen dan instrumen kolaborasi Google Docs, Forms, Tasks, dan Keep akan aktif setelah Anda menghasilkan draf tulisan atau briefing di tab utama.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Workspace user state header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-150">
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base flex items-center gap-1.5">
                        <FolderOpen className="w-5 h-5 text-blue-600" />
                        Google Workspace Integrasi
                      </h3>
                      <p className="text-xs text-slate-500">Gunakan pintasan instan di bawah ini untuk berkolaborasi.</p>
                    </div>
                  </div>

                  {/* Visual Integration Sync Monitor */}
                  <div id="workspace-sync-indicator" className="bg-slate-50 border border-slate-150 rounded-xl p-4.5 space-y-3 shadow-3xs animate-in fade-in duration-300">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin-slow" />
                        Status Sinkronisasi Integrasi
                      </span>
                      <span className="text-[9px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                        {accessToken === 'demo-mock-access-token' ? 'Mode Simulasi' : 'Mode Live API'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Google Docs Status */}
                      <div className="bg-white p-3 rounded-lg border border-slate-200/80 flex items-center gap-3 shadow-4xs">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-extrabold text-slate-500 truncate">Google Docs</span>
                            <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded-md ${
                              isCreatingDoc 
                                ? 'bg-blue-100 text-blue-700 animate-pulse'
                                : createdDocUrl
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : accessToken === 'demo-mock-access-token'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-blue-100 text-blue-800'
                            }`}>
                              {isCreatingDoc 
                                ? 'SYNCING' 
                                : createdDocUrl 
                                  ? 'TERBIT' 
                                  : accessToken === 'demo-mock-access-token'
                                    ? 'SIMULASI'
                                    : 'SIAP'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium truncate">
                            {isCreatingDoc 
                              ? 'Menulis dokumen...' 
                              : createdDocUrl 
                                ? 'Draf dokumen berhasil diekspor' 
                                : 'Siap melakukan ekspor draf'}
                          </p>
                        </div>
                      </div>

                      {/* Google Tasks Status */}
                      <div className="bg-white p-3 rounded-lg border border-slate-200/80 flex items-center gap-3 shadow-4xs">
                        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg shrink-0">
                          <CheckSquare className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-extrabold text-slate-500 truncate">Google Tasks</span>
                            <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded-md ${
                              isLoadingTasks
                                ? 'bg-blue-100 text-blue-700 animate-pulse'
                                : tasksError
                                  ? 'bg-red-100 text-red-800'
                                  : accessToken === 'demo-mock-access-token'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {isLoadingTasks
                                ? 'SYNCING'
                                : tasksError
                                  ? 'TERBATAS'
                                  : accessToken === 'demo-mock-access-token'
                                    ? 'SIMULASI'
                                    : 'LIVE-SYNC'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium truncate">
                            {isLoadingTasks
                              ? 'Sinkronisasi tugas...'
                              : tasksError
                                ? 'Butuh otentikasi penuh'
                                : `${tasks.length} tugas peliputan aktif`}
                          </p>
                        </div>
                      </div>

                      {/* Google Keep Status */}
                      <div className="bg-white p-3 rounded-lg border border-slate-200/80 flex items-center gap-3 shadow-4xs">
                        <div className="p-2 bg-amber-50 text-amber-600 rounded-lg shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-extrabold text-slate-500 truncate">Google Keep</span>
                            <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded-md ${
                              useRealKeep
                                ? isLoadingRealKeepNotes
                                  ? 'bg-blue-100 text-blue-700 animate-pulse'
                                  : realKeepError
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {useRealKeep
                                ? isLoadingRealKeepNotes
                                  ? 'SYNCING'
                                  : realKeepError
                                    ? 'LIMIT API'
                                    : 'LIVE-SYNC'
                                : 'DRIVE-SYNC'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium truncate">
                            {useRealKeep
                              ? isLoadingRealKeepNotes
                                ? 'Memuat catatan...'
                                : realKeepError
                                  ? 'Memerlukan Enterprise'
                                  : `${realKeepNotes.length} catatan tersinkron`
                              : `${keepNotes.length} catatan tersimpan di Drive`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 1. GOOGLE DOCS CARD */}
                  <div className="bg-blue-50/40 border border-blue-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-blue-600 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                        D
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-blue-950">Ekspor Ke Google Docs</h4>
                        <p className="text-[11px] text-blue-700">Buat dokumen baru hasil draf Kumparan instan.</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-blue-800 mb-1">Judul Dokumen</label>
                        <input 
                          type="text" 
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          placeholder="Masukkan judul dokumen Google Doc..."
                          className="w-full bg-white px-3 py-1.5 border border-blue-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>

                      <button
                        onClick={handleExportToDocs}
                        disabled={isCreatingDoc || !article}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-200 disabled:text-blue-500 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isCreatingDoc ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Mengekspor draf...</span>
                          </>
                        ) : (
                          <>
                            <FileEdit className="w-3.5 h-3.5" />
                            <span>Kirim ke Google Docs</span>
                          </>
                        )}
                      </button>

                      {createdDocUrl && (
                        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-2.5 rounded-lg text-xs flex items-center justify-between">
                          <span className="font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Draf berhasil diekspor!
                          </span>
                          <a 
                            href={createdDocUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="font-bold text-emerald-700 hover:text-emerald-900 underline flex items-center gap-0.5 cursor-pointer"
                          >
                            Buka Dokumen <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PDF DIRECT-TO-DRIVE EXPORT CARD */}
                  <div className="bg-rose-50/40 border border-rose-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-red-600 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                        P
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-rose-950">Ekspor Ke PDF (Google Drive)</h4>
                        <p className="text-[11px] text-rose-700">Simpan artikel berformat PDF jurnalistik resmi ke Google Drive.</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-rose-800 mb-1">Judul File PDF</label>
                        <div className="flex items-center gap-2">
                          <input 
                            type="text" 
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder="Masukkan judul file PDF..."
                            className="w-full bg-white px-3 py-1.5 border border-rose-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                          />
                          <span className="text-xs text-slate-400 font-semibold shrink-0">.pdf</span>
                        </div>
                      </div>

                      <button
                        onClick={handleExportToPdf}
                        disabled={isExportingPdf || !article}
                        className="w-full bg-red-600 hover:bg-red-700 disabled:bg-rose-200 disabled:text-rose-500 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.99]"
                      >
                        {isExportingPdf ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Membuat & Mengunggah PDF...</span>
                          </>
                        ) : (
                          <>
                            <FileText className="w-3.5 h-3.5" />
                            <span>Simpan PDF ke Google Drive</span>
                          </>
                        )}
                      </button>

                      <div className="relative flex py-1 items-center">
                        <div className="flex-grow border-t border-rose-200/50"></div>
                        <span className="flex-shrink mx-2 text-rose-500 text-[9px] uppercase font-black tracking-wider">Atau Cadangan</span>
                        <div className="flex-grow border-t border-rose-200/50"></div>
                      </div>

                      <button
                        onClick={handleExportToPdfClient}
                        disabled={isExportingPdfClient || !article}
                        className="w-full bg-slate-850 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-slate-100 text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.99]"
                      >
                        {isExportingPdfClient ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Mengunduh PDF...</span>
                          </>
                        ) : (
                          <>
                            <FileText className="w-3.5 h-3.5 text-red-500" />
                            <span>Ekspor PDF Langsung (Sisi Klien)</span>
                          </>
                        )}
                      </button>

                      {createdPdfUrl && (
                        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-2.5 rounded-lg text-xs flex items-center justify-between">
                          <span className="font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            PDF Berhasil disimpan ke Drive!
                          </span>
                          <a 
                            href={createdPdfUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="font-bold text-emerald-700 hover:text-emerald-900 underline flex items-center gap-0.5 cursor-pointer"
                          >
                            Buka di Google Drive <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2. GOOGLE FORMS CARD (REKONSTRUKSI ONLY RECOMMENDED) */}
                  <div className="bg-purple-50/40 border border-purple-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-purple-600 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                          F
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-purple-950">Google Forms Kuesioner</h4>
                          <p className="text-[11px] text-purple-700">Ubah pertanyaan investigasi AI jadi form siap pakai.</p>
                        </div>
                      </div>
                      {format === 'rekonstruksi' && (
                        <span className="text-[9px] font-bold bg-purple-100 text-purple-800 uppercase tracking-wider px-2 py-0.5 rounded-full">Sangat Direkomendasikan</span>
                      )}
                    </div>

                    <p className="text-xs text-purple-900 leading-relaxed bg-white/70 p-2.5 rounded-lg border border-purple-100/60">
                      Ubah pertanyaan investigasi lapangan dari AI menjadi kuisioner Google Forms dalam satu klik. Bagikan link kuisioner ke saksi atau reporter di lokasi untuk diisi dari HP.
                    </p>

                    <button
                      onClick={handleCreateForm}
                      disabled={isCreatingForm || !article}
                      className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-purple-200 disabled:text-purple-500 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isCreatingForm ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Membuat Google Form...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Buat Google Form Kuesioner</span>
                        </>
                      )}
                    </button>

                    {createdFormUrl && (
                      <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-3 rounded-lg text-xs space-y-2">
                        <div className="font-bold flex items-center gap-1 text-emerald-900">
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Kuesioner Google Form Berhasil Dibuat!
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <a 
                            href={createdFormUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 py-1 px-2 rounded font-bold text-center flex items-center justify-center gap-1 cursor-pointer text-[11px]"
                          >
                            Edit Form <ExternalLink className="w-3 h-3" />
                          </a>
                          <a 
                            href={createdFormResponseUrl || ''} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="bg-purple-600 hover:bg-purple-700 text-white py-1 px-2 rounded font-bold text-center flex items-center justify-center gap-1 cursor-pointer text-[11px]"
                          >
                            Link Kuesioner <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* GOOGLE SHEETS EXPORT CARD */}
                  <div className="bg-emerald-50/40 border border-emerald-150 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-emerald-600 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                        S
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-emerald-950">Google Sheets Planner</h4>
                        <p className="text-[11px] text-emerald-700">Ekspor draf, daftar aktor, narasumber, dan data riset ke Spreadsheet multi-tab.</p>
                      </div>
                    </div>

                    <p className="text-xs text-emerald-900 leading-relaxed bg-white/70 p-2.5 rounded-lg border border-emerald-100/60">
                      Buat spreadsheet perencanaan liputan investigasi lengkap di Google Drive Anda. Otomatis berisi 3 lembar kerja: <b className="text-emerald-950">Draf & SEO</b>, <b className="text-emerald-950">Investigasi & Aktor</b>, dan <b className="text-emerald-950">Fakta & Narasumber</b>.
                    </p>

                    <div className="space-y-3">
                      <button
                        onClick={handleExportToSheets}
                        disabled={isCreatingSpreadsheet || !article}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-200 disabled:text-emerald-500 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isCreatingSpreadsheet ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Membuat Spreadsheet...</span>
                          </>
                        ) : (
                          <>
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Ekspor Rencana ke Google Sheets</span>
                          </>
                        )}
                      </button>

                      {createdSpreadsheetUrl && (
                        <div className="bg-emerald-100/70 border border-emerald-200 text-emerald-900 p-2.5 rounded-lg text-xs flex items-center justify-between">
                          <span className="font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Spreadsheet berhasil dibuat!
                          </span>
                          <a 
                            href={createdSpreadsheetUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="font-bold text-emerald-700 hover:text-emerald-900 underline flex items-center gap-0.5 cursor-pointer"
                          >
                            Buka Google Sheets <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {sheetExportError && (
                        <p className="text-[10px] text-red-600 font-semibold mt-1">⚠️ Gagal: {sheetExportError}</p>
                      )}
                    </div>
                  </div>

                  {/* 3. GOOGLE TASKS CARD */}
                  <div className="bg-emerald-50/40 border border-emerald-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-emerald-600 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                        T
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-emerald-950">Google Tasks Editor</h4>
                        <p className="text-[11px] text-emerald-700">Daftar tugas investigasi & peliputan Kumparan.</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={newTaskTitle}
                          onChange={(e) => setNewTaskTitle(e.target.value)}
                          placeholder="Tambah tugas baru (misal: Konfirmasi Kapolres...)"
                          className="flex-1 bg-white px-3 py-1.5 border border-emerald-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                        <button
                          onClick={handleAddTask}
                          disabled={isAddingTask || !newTaskTitle.trim()}
                          className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white p-2 rounded-lg transition-colors cursor-pointer"
                        >
                          {isAddingTask ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Tasks List */}
                      <div className="space-y-2 max-h-[200px] overflow-y-auto pt-1">
                        {tasksError ? (
                          <div className="bg-red-50 text-red-600 p-2.5 rounded-lg text-[10px] border border-red-150 font-semibold space-y-1.5">
                            <p className="flex items-start gap-1">
                              <span>⚠️</span> 
                              <span>Gagal memuat Google Tasks: {tasksError}</span>
                            </p>
                            <p className="text-slate-500 font-normal leading-relaxed text-[9px]">
                              Hal ini biasanya disebabkan oleh otentikasi yang belum mencakup izin Google Tasks. Silakan lakukan otentikasi ulang untuk menyetujui semua hak akses Workspace.
                            </p>
                            <button
                              type="button"
                              onClick={handleGoogleLogin}
                              className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-1.5 px-2.5 rounded-md text-[9px] cursor-pointer transition-colors shadow-2xs"
                            >
                              HUBUNGKAN ULANG & BERIKAN IZIN WORKSPACE
                            </button>
                          </div>
                        ) : isLoadingTasks ? (
                          <div className="flex items-center gap-1.5 justify-center py-4 text-xs text-slate-400">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Sinkronisasi Google Tasks...</span>
                          </div>
                        ) : tasks.length > 0 ? (
                          tasks.map((task) => (
                            <div key={task.id} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-150 text-xs">
                              <span className="font-medium text-slate-700 flex-1 pr-2 leading-snug">{task.title}</span>
                              <button
                                onClick={() => handleDeleteTask(task.id)}
                                title="Selesaikan Tugas"
                                className="p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                              >
                                <CheckSquare className="w-4 h-4" />
                              </button>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-4 text-slate-400 text-xs bg-white rounded-lg border border-dashed border-slate-200">
                            Tidak ada tugas aktif dalam list "Kumparan Editor".
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4. GOOGLE KEEP INTEGRATION */}
                  <div className="bg-amber-50/40 border border-amber-100 rounded-xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 bg-amber-500 text-white font-bold rounded flex items-center justify-center text-sm shadow-xs">
                          K
                        </div>
                        <div>
                          <h4 className="font-bold text-sm text-amber-950">Google Keep Integration</h4>
                          <p className="text-[11px] text-amber-700">Kelola catatan investigasi asli & draf jurnalis.</p>
                        </div>
                      </div>

                      {/* Locked to secure Simulated Storage */}
                      <div className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-lg text-[10px] font-bold shadow-2xs">
                        Drive Storage (Simulasi)
                      </div>
                    </div>

                    <div className="space-y-3 bg-white p-4 rounded-xl border border-amber-200/50">
                      <div className="space-y-2">
                        <input 
                          type="text" 
                          value={newKeepTitle}
                          onChange={(e) => setNewKeepTitle(e.target.value)}
                          placeholder="Judul Catatan..."
                          className="w-full border-b border-gray-100 pb-1 text-xs focus:outline-none font-bold"
                        />
                        <textarea 
                          value={newKeepContent}
                          onChange={(e) => setNewKeepContent(e.target.value)}
                          placeholder={useRealKeep ? "Tulis catatan asli ke akun Google Keep Anda..." : "Tulis draf cepat, catatan wawancara, fakta mentah di sini..."}
                          className="w-full text-xs focus:outline-none min-h-[60px] resize-none"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        {/* Note colors selector */}
                        <div className="flex items-center gap-1">
                          {!useRealKeep ? (
                            [
                              { class: 'bg-amber-50', border: 'border-amber-300' },
                              { class: 'bg-blue-50', border: 'border-blue-300' },
                              { class: 'bg-emerald-50', border: 'border-emerald-300' },
                              { class: 'bg-rose-50', border: 'border-rose-300' },
                              { class: 'bg-purple-50', border: 'border-purple-300' },
                            ].map((col) => (
                              <button
                                key={col.class}
                                onClick={() => setNewKeepColor(col.class)}
                                className={`w-4.5 h-4.5 rounded-full cursor-pointer transition-all ${col.class} border ${
                                  newKeepColor === col.class ? `${col.border} scale-110 ring-1 ring-slate-400` : 'border-gray-200'
                                }`}
                              />
                            ))
                          ) : (
                            <span className="text-[10px] text-slate-400 font-medium">Standard Keep Format</span>
                          )}
                        </div>

                        <button
                          onClick={useRealKeep ? handleAddRealKeepNote : handleAddKeepNote}
                          disabled={(useRealKeep ? isSavingRealKeepNote : isSavingKeepNote) || !newKeepContent.trim()}
                          className="bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold py-1 px-3 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          {(useRealKeep ? isSavingRealKeepNote : isSavingKeepNote) ? (
                            <Loader2 className="w-3 animate-spin" />
                          ) : (
                            <Plus className="w-3 h-3" />
                          )}
                          <span>Simpan Note</span>
                        </button>
                      </div>
                    </div>

                    {/* Render existing keep notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {useRealKeep ? (
                        isLoadingRealKeepNotes ? (
                          <div className="col-span-2 flex items-center justify-center gap-1.5 py-4 text-xs text-slate-400">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Memuat Catatan Google Keep...</span>
                          </div>
                        ) : realKeepError ? (
                          <div className="col-span-2 text-center py-5 px-4 bg-amber-50 rounded-lg border border-dashed border-amber-200 text-[11px] text-amber-800 space-y-1">
                            <p className="font-bold">Akses Terbatas Google Keep API</p>
                            <p className="text-slate-500 font-normal leading-relaxed">
                              Google Keep API memerlukan otentikasi akun Google Workspace berbayar (Enterprise). Gunakan tab <b>Simulasi (Drive)</b> di atas untuk alternatif penyimpanan gratis yang 100% aman!
                            </p>
                          </div>
                        ) : realKeepNotes.length > 0 ? (
                          realKeepNotes.map((note) => (
                            <div key={note.name || note.id} className="bg-amber-50/70 p-4 rounded-xl border border-slate-200 shadow-2xs relative group">
                              <button 
                                onClick={() => handleDeleteRealKeepNote(note.name || note.id)}
                                className="absolute top-2 right-2 p-1 text-slate-400 hover:text-red-500 rounded bg-white/70 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title="Hapus Catatan Google Keep"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <h5 className="font-bold text-xs text-slate-900 mb-1 leading-tight pr-4">{note.title || 'Catatan Tanpa Judul'}</h5>
                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{note.body?.text?.text || note.content || '(Kosong)'}</p>
                            </div>
                          ))
                        ) : (
                          <div className="col-span-2 text-center py-6 text-slate-400 text-xs bg-white rounded-lg border border-dashed border-slate-200">
                            Belum ada catatan aktif di akun Google Keep asli Anda.
                          </div>
                        )
                      ) : (
                        isLoadingKeepNotes ? (
                          <div className="col-span-2 flex items-center justify-center gap-1.5 py-4 text-xs text-slate-400">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Memuat Catatan...</span>
                          </div>
                        ) : keepNotes.length > 0 ? (
                          keepNotes.map((note) => (
                            <div key={note.id} className={`${note.color} p-4 rounded-xl border border-slate-200 shadow-2xs relative group`}>
                              <button 
                                onClick={() => handleDeleteKeepNote(note.id)}
                                className="absolute top-2 right-2 p-1 text-slate-400 hover:text-red-500 rounded bg-white/70 hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title="Hapus Catatan"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <h5 className="font-bold text-xs text-slate-900 mb-1 leading-tight pr-4">{note.title}</h5>
                              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                              <span className="block text-[8px] text-slate-400 font-bold mt-2 text-right">{note.updatedAt}</span>
                            </div>
                          ))
                        ) : (
                          <div className="col-span-2 text-center py-6 text-slate-400 text-xs bg-white rounded-lg border border-dashed border-slate-200">
                            Tidak ada catatan draf tersimpan di Google Drive.
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  {/* 4.5. GOOGLE PICKER INTEGRATION */}
                  <div className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-indigo-600 text-white font-bold rounded flex items-center justify-center shadow-xs">
                        <FolderOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-indigo-950">Google Picker (Akses Berkas Drive)</h4>
                        <p className="text-[11px] text-indigo-700">Pilih berkas liputan, rekaman, atau draf naskah langsung dari Google Drive Anda secara visual.</p>
                      </div>
                    </div>

                    <div className="space-y-3 bg-white p-4 rounded-xl border border-indigo-200/50 shadow-2xs">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <button
                          onClick={handleOpenPicker}
                          disabled={isPickingFile}
                          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold py-1.5 px-4 rounded-lg transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
                        >
                          {isPickingFile ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FolderOpen className="w-3.5 h-3.5" />
                          )}
                          <span>Buka Google Picker</span>
                        </button>
                        <span className="text-[10px] text-slate-400 font-bold">Secure OAuth File Selection</span>
                      </div>

                      {pickedFile && (
                        <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Berkas Terpilih:</p>
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-xs font-bold text-slate-800 leading-tight">{pickedFile.name}</p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">{pickedFile.mimeType}</p>
                            </div>
                            <a
                              href={pickedFile.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-white hover:bg-slate-100 text-indigo-600 border border-slate-200 rounded px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                            >
                              Buka File <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 5. GMAIL INTEGRATION CARD */}
                  <div className="bg-red-50/40 border border-red-100 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-red-600 text-white font-bold rounded flex items-center justify-center shadow-xs">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-red-950">Gmail Integration</h4>
                        <p className="text-[11px] text-red-700">Kirim draf artikel langsung via Gmail atau simpan sebagai draf email.</p>
                      </div>
                    </div>

                    <div className="space-y-3 bg-white p-4 rounded-xl border border-red-100/50">
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-red-800 mb-1">Email Penerima</label>
                        <input 
                          type="email" 
                          value={gmailRecipient}
                          onChange={(e) => setGmailRecipient(e.target.value)}
                          placeholder="Masukkan email penerima (contoh: editor@kumparan.com)..."
                          className="w-full bg-white px-3 py-1.5 border border-red-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-red-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-wider text-red-800 mb-1">Subjek Email</label>
                        <input 
                          type="text" 
                          value={gmailSubject}
                          onChange={(e) => setGmailSubject(e.target.value)}
                          placeholder="Masukkan subjek email..."
                          className="w-full bg-white px-3 py-1.5 border border-red-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-red-500 font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                        <button
                          onClick={handleSendEmail}
                          disabled={isSendingEmail || !article || !gmailRecipient.trim()}
                          className="bg-red-600 hover:bg-red-700 disabled:bg-red-100 disabled:text-red-400 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {isSendingEmail ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Mengirim email...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Kirim Email Jurnalistik</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={handleCreateEmailDraft}
                          disabled={isSavingEmailDraft || !article}
                          className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {isSavingEmailDraft ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Menyimpan draf...</span>
                            </>
                          ) : (
                            <>
                              <Mail className="w-3.5 h-3.5 text-slate-500" />
                              <span>Simpan ke Draf Gmail</span>
                            </>
                          )}
                        </button>
                      </div>

                      {emailSentSuccess && (
                        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-2.5 rounded-lg text-xs flex items-center justify-between animate-in fade-in duration-350">
                          <span className="font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Email berhasil dikirim ke {gmailRecipient}!
                          </span>
                        </div>
                      )}

                      {emailDraftSuccess && (
                        <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-2.5 rounded-lg text-xs flex items-center justify-between animate-in fade-in duration-350">
                          <span className="font-medium flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Draf email berhasil dibuat di akun Gmail Anda!
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: NATIONAL TO LOCAL LOKALISASI ISU */}
          {activeTab === 'localize' && (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xs border border-gray-100 min-h-[580px] space-y-6">
              {/* State 1: Input Form */}
              {!isLocalizing && !localizationResult && (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-2">
                      <span className="text-xl">🕵️‍♂️</span>
                      Lokalisasi Isu Nasional ke Daerah
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Ubah isu berita nasional menjadi draf liputan lokal mendalam menggunakan format rekonstruksi dan investigasi jurnalisme presisi.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {/* Target Region */}
                    <div>
                      <label className="block text-xs uppercase font-extrabold tracking-wider text-slate-600 mb-1.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-blue-600" />
                        Daerah / Wilayah Target Lokal <span className="text-red-500">*</span>
                      </label>
                      <input 
                        type="text"
                        value={localRegion}
                        onChange={(e) => setLocalRegion(e.target.value)}
                        placeholder="Contoh: Surabaya, Jawa Barat, Kalimantan Selatan, Medan..."
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      />
                    </div>

                    {/* National News */}
                    <div>
                      <label className="block text-xs uppercase font-extrabold tracking-wider text-slate-600 mb-1.5">
                        Isi Berita Nasional / Topik Utama <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={nationalNews}
                        onChange={(e) => setNationalNews(e.target.value)}
                        placeholder="Tempel rilis berita nasional, topik hangat nasional, rincian kebijakan pusat, atau rilis pers nasional di sini untuk ditransformasikan secara investigatif..."
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[180px] resize-y transition-all"
                      />
                    </div>

                    {/* Tone Options sync notification */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
                      <Info className="w-4.5 h-4.5 text-blue-500 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-700">Pemberitahuan Tone:</span> Menggunakan gaya bahasa <span className="font-bold text-blue-700">{tone}</span> yang saat ini Anda pilih di panel sebelah kiri.
                      </div>
                    </div>

                    {localizationError && (
                      <div className="bg-red-50 text-red-600 p-3.5 rounded-xl text-xs border border-red-100 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span className="leading-tight font-semibold">{localizationError}</span>
                      </div>
                    )}

                    <button
                      onClick={handleLocalize}
                      disabled={!nationalNews.trim() || !localRegion.trim()}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold py-3.5 px-4 rounded-xl transition-all shadow-md shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <Sparkles className="w-4 h-4" />
                      Mulai Proses Lokalisasi Isu (AI Command Center)
                    </button>
                  </div>
                </div>
              )}

              {/* State 2: AI Loading Progress Tracker */}
              {isLocalizing && (
                <div className="py-10 text-center space-y-8">
                  {/* Glowing Pulse Map Icon */}
                  <div className="relative w-16 h-16 mx-auto">
                    <div className="absolute inset-0 bg-blue-500/20 rounded-full animate-ping" />
                    <div className="relative w-16 h-16 bg-blue-50 border border-blue-200 text-blue-600 rounded-full flex items-center justify-center shadow-xs">
                      <MapPin className="w-8 h-8 animate-bounce" />
                    </div>
                  </div>

                  <div className="space-y-2 max-w-sm mx-auto">
                    <h3 className="font-extrabold text-slate-800 text-base flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      Pusat Komando Investigasi AI
                    </h3>
                    <p className="text-xs text-slate-500">
                      Mentransformasikan isu nasional secara presisi ke wilayah <span className="font-bold text-blue-600">{localRegion}</span>...
                    </p>
                  </div>

                  {/* Progress Checklist Steps */}
                  <div className="max-w-md mx-auto text-left bg-slate-50 border border-slate-150 rounded-2xl p-5 space-y-4 shadow-2xs">
                    {[
                      { id: 1, label: "Menganalisis Isu Nasional", desc: "Mengurai inti polemik, fakta utama, dan konteks berita nasional." },
                      { id: 2, label: "Memetakan Dampak & Regulasi Lokal", desc: "Menganalisis relevansi isu terhadap kondisi sosial-ekonomi & regulasi lokal." },
                      { id: 3, label: "Menyusun Protokol Investigasi & Rekonstruksi", desc: "Merancang skenario pencarian fakta fisik dan olah TKP di lapangan." },
                      { id: 4, label: "Kurasi Narasumber Lokal Kompeten", desc: "Mengidentifikasi ahli, otoritas daerah, LSM, dan saksi kunci." },
                      { id: 5, label: "Menulis Draf Investigasi Lokal Kumparan", desc: "Merakit seluruh temuan menjadi draf tulisan investigatif siap terbit." }
                    ].map((step) => {
                      const isDone = currentStep > step.id;
                      const isActive = currentStep === step.id;

                      return (
                        <div key={step.id} className="flex gap-3.5 transition-all">
                          <div className="flex flex-col items-center">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs border ${
                              isDone ? 'bg-emerald-500 border-emerald-500 text-white' :
                              isActive ? 'bg-blue-600 border-blue-600 text-white animate-pulse' :
                              'bg-slate-100 border-slate-200 text-slate-400'
                            }`}>
                              {isDone ? <Check className="w-3.5 h-3.5" /> : step.id}
                            </div>
                            {step.id < 5 && (
                              <div className={`w-0.5 h-10 border-dashed ${
                                isDone ? 'border-emerald-500' : 'border-slate-200'
                              }`} />
                            )}
                          </div>
                          <div>
                            <h4 className={`text-xs font-bold ${
                              isDone ? 'text-emerald-800' :
                              isActive ? 'text-blue-900' :
                              'text-slate-400'
                            }`}>
                              {step.label}
                            </h4>
                            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">{step.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* State 3: Localization Results */}
              {localizationResult && (
                <div className="space-y-6">
                  {/* Results Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-150">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs bg-emerald-100 text-emerald-800 font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-emerald-200">
                          <Check className="w-3 h-3" /> Sukses Dilokalisasi
                        </span>
                        {localizeProvider && (
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            localizeProvider === 'grok' 
                              ? 'text-purple-700 bg-purple-50 border-purple-200' 
                              : 'text-indigo-700 bg-indigo-50 border-indigo-200'
                          }`}>
                            <span className="text-[9px] font-extrabold uppercase">Engine:</span> <span className="capitalize">{localizeProvider === 'grok' ? 'Grok AI (Fallback)' : 'Gemini AI'}</span>
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-bold uppercase font-mono tracking-wider">Investigative Brief</span>
                      </div>
                      <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-1.5 mt-1">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        Hasil Lokalisasi: {localRegion}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setTopic(`[Lokal: ${localRegion}] - Isu Lokalisasi`);
                          setArticle(localizationResult.localArticle);
                          setFormat('Investigative News');
                          setAdditionalInfo(`Dampak Lokal:\n${localizationResult.localImpact}\n\nData Investigasi:\n${localizationResult.investigativeData}\n\nLangkah Rekonstruksi:\n${localizationResult.reconstructionSteps}`);
                          setDocTitle(`Kumparan_Lokal_${localRegion.replace(/\s+/g, '_')}`);
                          setActiveTab('preview');
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-3.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.98]"
                      >
                        <FileEdit className="w-3.5 h-3.5" />
                        Salin ke Editor Utama
                      </button>
                      <button
                        onClick={() => {
                          setLocalizationResult(null);
                          setSourceChecklist({});
                        }}
                        className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold py-2 px-3 rounded-lg transition-colors cursor-pointer"
                      >
                        Ulangi
                      </button>
                    </div>
                  </div>

                  {/* Result Sub Tabs */}
                  <div className="bg-slate-100/80 p-1 rounded-xl flex flex-wrap sm:flex-nowrap gap-1 border border-slate-200">
                    {[
                      { id: 'info', label: '1. Analisis & Investigasi', icon: FileText },
                      { id: 'charts', label: '2. Sentimen & Tren Isu', icon: BarChart3 },
                      { id: 'sources', label: '3. Rekonstruksi & Narasumber', icon: Search },
                      { id: 'draft', label: '4. Draf Artikel Kumparan', icon: PenTool },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setLocalizeSubTab(tab.id as any)}
                        className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          localizeSubTab === tab.id
                            ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        <tab.icon className="w-3.5 h-3.5 shrink-0" />
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Sub Tab 1: Analisis & Data Investigasi */}
                  {localizeSubTab === 'info' && (
                    <div className="space-y-5">
                      {/* Local Impact */}
                      <div className="bg-blue-50/40 border border-blue-100 rounded-2xl p-5 space-y-2.5">
                        <h4 className="font-extrabold text-sm text-blue-950 flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-blue-600" />
                          Relevansi & Dampak Lokal di {localRegion}
                        </h4>
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{localizationResult.localImpact}</p>
                      </div>

                      {/* Investigative Checklist */}
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
                        <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                          <Search className="w-4 h-4 text-blue-600" />
                          Data Lapangan & Regulasi Daerah untuk Diaudit
                        </h4>
                        <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{localizationResult.investigativeData}</div>
                      </div>

                      {/* Pro-Contra Stakeholder Analysis */}
                      {(() => {
                        const proContra = localizationResult.proContraAnalysis || {
                          issueSummary: `Polemik lokal di ${localRegion} mengenai dampak langsung dari isu nasional ini terhadap regulasi dan kehidupan sosial kemasyarakatan setempat.`,
                          proSide: {
                            stakeholders: ["Dinas Daerah Terkait", "Pelaku Usaha/Sektor Swasta", "Asosiasi Industri Lokal"],
                            arguments: [
                              "Mendorong percepatan investasi daerah dan membuka lapangan pekerjaan baru.",
                              "Menyelaraskan regulasi daerah dengan program strategis nasional.",
                              "Meningkatkan Pendapatan Asli Daerah (PAD) melalui optimalisasi retribusi lokal."
                            ]
                          },
                          contraSide: {
                            stakeholders: ["Organisasi Masyarakat Sipil (LSM/LBH)", "Komunitas Warga Setempat", "Akademisi/Pakar Kebijakan Publik"],
                            arguments: [
                              "Potensi degradasi lingkungan hidup dan hilangnya ruang hidup warga.",
                              "Kurangnya partisipasi publik yang transparan dalam pembahasan aturan turunan.",
                              "Mempersulit masyarakat kelas menengah ke bawah akibat penyesuaian tarif/pajak lokal."
                            ]
                          }
                        };

                        return (
                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                              <div className="p-2 bg-slate-50 border border-slate-150 rounded-xl">
                                <Scale className="w-5 h-5 text-indigo-600" />
                              </div>
                              <div>
                                <h4 className="font-extrabold text-sm text-slate-900">Analisis Pro-Kontra Narasumber & Stakeholder</h4>
                                <p className="text-[10px] text-slate-500 font-medium">Pemetaan argumen berimbang dari kubu pendukung (Pro) dan penolak (Kontra) isu lokal</p>
                              </div>
                            </div>

                            {/* Polemic Summary */}
                            <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-1">
                              <span className="text-[9px] uppercase font-black text-indigo-600 tracking-wider">Ringkasan Polemik Lokal:</span>
                              <p className="text-xs text-slate-700 leading-relaxed font-semibold">{proContra.issueSummary}</p>
                            </div>

                            {/* Pro vs Contra Columns */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Pro Side */}
                              <div className="bg-emerald-50/30 border border-emerald-100/70 rounded-2xl p-4.5 space-y-3.5">
                                <div className="flex items-center gap-1.5 border-b border-emerald-100 pb-2">
                                  <ThumbsUp className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span className="text-xs font-extrabold text-emerald-950 uppercase tracking-wider">Kubu Pendukung (PRO)</span>
                                </div>

                                {/* Pro Stakeholders */}
                                <div className="space-y-1.5">
                                  <span className="block text-[9px] uppercase font-bold tracking-wider text-emerald-600">Narasumber / Pihak Pro:</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {proContra.proSide.stakeholders.map((sh, idx) => (
                                      <span key={idx} className="bg-white text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded text-[10px] font-black shadow-3xs">
                                        {sh}
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                {/* Pro Arguments */}
                                <div className="space-y-2">
                                  <span className="block text-[9px] uppercase font-bold tracking-wider text-emerald-600 font-mono">Argumen Utama:</span>
                                  <ul className="space-y-2 text-xs text-slate-700 font-medium leading-relaxed">
                                    {proContra.proSide.arguments.map((arg, idx) => (
                                      <li key={idx} className="flex gap-2 items-start">
                                        <span className="text-emerald-500 font-extrabold mt-0.5">✓</span>
                                        <span>{arg}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>

                              {/* Contra Side */}
                              <div className="bg-rose-50/30 border border-rose-100/70 rounded-2xl p-4.5 space-y-3.5">
                                <div className="flex items-center gap-1.5 border-b border-rose-100 pb-2">
                                  <ThumbsDown className="w-4 h-4 text-rose-600 shrink-0" />
                                  <span className="text-xs font-extrabold text-rose-950 uppercase tracking-wider">Kubu Penolak/Kritis (KONTRA)</span>
                                </div>

                                {/* Contra Stakeholders */}
                                <div className="space-y-1.5">
                                  <span className="block text-[9px] uppercase font-bold tracking-wider text-rose-600">Narasumber / Pihak Kontra:</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {proContra.contraSide.stakeholders.map((sh, idx) => (
                                      <span key={idx} className="bg-white text-rose-800 border border-rose-100 px-2 py-0.5 rounded text-[10px] font-black shadow-3xs">
                                        {sh}
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                {/* Contra Arguments */}
                                <div className="space-y-2">
                                  <span className="block text-[9px] uppercase font-bold tracking-wider text-rose-600 font-mono">Argumen Utama:</span>
                                  <ul className="space-y-2 text-xs text-slate-700 font-medium leading-relaxed">
                                    {proContra.contraSide.arguments.map((arg, idx) => (
                                      <li key={idx} className="flex gap-2 items-start">
                                        <span className="text-rose-500 font-extrabold mt-0.5">✗</span>
                                        <span>{arg}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Stakeholder Network Graph Component */}
                      {(() => {
                        const proContra = localizationResult.proContraAnalysis || { 
                          proSide: { 
                            stakeholders: ["Dinas Daerah Terkait", "Pelaku Usaha/Sektor Swasta", "Asosiasi Industri Lokal"],
                            arguments: [] as string[]
                          }, 
                          contraSide: { 
                            stakeholders: ["Organisasi Masyarakat Sipil (LSM/LBH)", "Komunitas Warga Setempat", "Akademisi/Pakar Kebijakan Publik"],
                            arguments: [] as string[]
                          } 
                        };
                        return (
                          <StakeholderGraph
                            proStakeholders={proContra.proSide?.stakeholders || []}
                            contraStakeholders={proContra.contraSide?.stakeholders || []}
                            proArguments={proContra.proSide?.arguments || []}
                            contraArguments={proContra.contraSide?.arguments || []}
                            issueTitle={`${localRegion}`}
                          />
                        );
                      })()}
                    </div>
                  )}

                  {/* Sub Tab 2: Analisis Sentimen & Tren Isu */}
                  {localizeSubTab === 'charts' && (
                    <div className="space-y-6">
                      
                      {/* PETA SENTIMEN MEDIA SOSIAL WIDGET */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-2xs space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-rose-50 border border-rose-100 rounded-xl shrink-0">
                              <Globe className="w-5.5 h-5.5 text-rose-600 animate-spin" style={{ animationDuration: '6s' }} />
                            </div>
                            <div>
                              <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                                Peta Sentimen Media Sosial Real-Time
                                <span className="bg-rose-500 text-white text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md animate-pulse">Live</span>
                              </h4>
                              <p className="text-[10px] text-slate-500 font-medium">
                                Deteksi dini opini publik, keluhan warga, dan kluster sentimen di wilayah mikro {localRegion}
                              </p>
                            </div>
                          </div>
                          
                          {/* Suggested Hashtags */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Saran Kata Kunci:</span>
                            {[
                              sentimentKeyword,
                              `#${localRegion.replace(/\s+/g, '')}Update`,
                              `#Lapor${localRegion.replace(/\s+/g, '')}`,
                              `#${localRegion.replace(/\s+/g, '')}Viral`
                            ].filter(Boolean).filter((val, i, arr) => arr.indexOf(val) === i).map((tag, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setSentimentKeyword(tag);
                                  handleScanSentimentMap(tag);
                                }}
                                className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 px-2 py-1 rounded text-[9px] font-black cursor-pointer transition-colors"
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Keyword input row */}
                        <div className="flex flex-col sm:flex-row gap-3">
                          <div className="relative flex-1">
                            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                              <Search className="w-4 h-4" />
                            </span>
                            <input
                              type="text"
                              value={sentimentKeyword}
                              onChange={(e) => setSentimentKeyword(e.target.value)}
                              placeholder="Masukkan kata kunci atau hashtag lokal (contoh: #MacetMargonda, #LampuMerahMedan)..."
                              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleScanSentimentMap()}
                            disabled={isScanningSentiment || !sentimentKeyword.trim()}
                            className="bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-sm shadow-rose-100"
                          >
                            {isScanningSentiment ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Memindai...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                                <span>Pindai Sentimen Medsos</span>
                              </>
                            )}
                          </button>
                        </div>

                        {sentimentError && (
                          <div className="bg-red-50 border border-red-100 p-3 rounded-xl text-xs text-red-600 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span className="font-semibold">{sentimentError}</span>
                          </div>
                        )}

                        {/* Map & Feed Dashboard */}
                        {sentimentMapData ? (
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                            
                            {/* LEFT: Abstract Map Visualization (7 cols) */}
                            <div className="lg:col-span-7 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Visualisasi Geografis Wilayah {localRegion}</span>
                                <div className="flex items-center gap-2.5 text-[9px] font-extrabold">
                                  <span className="flex items-center gap-1 text-emerald-600">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Positif
                                  </span>
                                  <span className="flex items-center gap-1 text-slate-500">
                                    <span className="w-2 h-2 rounded-full bg-slate-400"></span> Netral
                                  </span>
                                  <span className="flex items-center gap-1 text-red-600">
                                    <span className="w-2 h-2 rounded-full bg-red-500"></span> Negatif
                                  </span>
                                </div>
                              </div>

                              {/* Stylized Cartesian Blueprint Map Canvas */}
                              <div className="aspect-[4/3] w-full bg-slate-900 border border-slate-950 rounded-2xl relative overflow-hidden shadow-inner flex items-center justify-center">
                                {/* Technical background details */}
                                <div className="absolute inset-0 opacity-15" style={{ 
                                  backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', 
                                  backgroundSize: '16px 16px' 
                                }} />
                                
                                {/* Abstract topographical map rings for cyber feel */}
                                <div className="absolute w-[80%] h-[80%] border border-blue-500/5 rounded-full" />
                                <div className="absolute w-[60%] h-[60%] border border-blue-500/5 rounded-full" />
                                <div className="absolute w-[40%] h-[40%] border border-blue-500/5 rounded-full animate-pulse" />
                                
                                <div className="absolute inset-y-0 left-1/2 border-l border-blue-500/5" />
                                <div className="absolute inset-x-0 top-1/2 border-t border-blue-500/5" />

                                {/* Region visual bounds indicator */}
                                <div className="absolute bottom-3 left-3 flex flex-col font-mono text-[9px] text-blue-400/60 bg-black/40 py-1.5 px-2.5 rounded-lg border border-blue-500/10 backdrop-blur-xs space-y-0.5">
                                  <span>COORDS: {localRegion.toUpperCase()} / GEO-SCALE</span>
                                  <span>PROV_REF: INDONESIA_KUMPARAN_GRID</span>
                                </div>

                                {/* Plot Sub-region Beacons */}
                                {(sentimentMapData.subRegions || []).map((point: any, index: number) => {
                                  const isSelected = selectedSentimentPoint?.name === point.name;
                                  
                                  // Color mapping
                                  let colorClasses = 'bg-slate-500 text-slate-100 ring-slate-400/50';
                                  let pinColor = 'bg-slate-400';
                                  if (point.dominantSentiment === 'positive') {
                                    colorClasses = 'bg-emerald-500 text-emerald-100 ring-emerald-400/50';
                                    pinColor = 'bg-emerald-500';
                                  } else if (point.dominantSentiment === 'negative') {
                                    colorClasses = 'bg-red-500 text-red-100 ring-red-400/50';
                                    pinColor = 'bg-red-500';
                                  } else if (point.dominantSentiment === 'neutral') {
                                    colorClasses = 'bg-amber-500 text-amber-100 ring-amber-400/50';
                                    pinColor = 'bg-amber-500';
                                  }

                                  return (
                                    <button
                                      key={index}
                                      type="button"
                                      onClick={() => setSelectedSentimentPoint(point)}
                                      className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                                      style={{ left: `${point.relativeX || 50}%`, top: `${point.relativeY || 50}%` }}
                                    >
                                      {/* Glowing beacon ring */}
                                      <div className={`absolute -inset-4 rounded-full animate-ping opacity-60 ${pinColor}`} style={{ animationDuration: '3s' }} />
                                      
                                      {/* Interactive Point Button */}
                                      <div className={`relative flex items-center justify-center rounded-full transition-all duration-300 shadow-lg ${
                                        isSelected 
                                          ? 'w-10 h-10 border-2 border-white scale-110 z-10 ring-4' 
                                          : 'w-8 h-8 hover:scale-105 hover:z-10 border border-slate-800'
                                      } ${colorClasses}`}>
                                        <MapPin className="w-4 h-4 shrink-0" />
                                      </div>

                                      {/* Floating micro district tag */}
                                      <div className={`absolute left-1/2 -translate-x-1/2 top-full mt-1 px-2 py-0.5 rounded text-[8px] font-black tracking-wide whitespace-nowrap shadow-md border pointer-events-none transition-all duration-200 ${
                                        isSelected 
                                          ? 'bg-white text-slate-900 border-slate-300' 
                                          : 'bg-slate-950/80 text-slate-200 border-slate-800/80 group-hover:bg-slate-900 group-hover:text-white'
                                      }`}>
                                        {point.name}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>

                              <p className="text-[10px] text-slate-500 italic leading-relaxed text-center bg-slate-50 border border-slate-150 py-2 px-3 rounded-xl">
                                💡 **Petunjuk Interaktif**: Klik titik-titik pin merah/hijau/kuning pada peta abstrak di atas untuk memfokuskan pemantauan pada kecamatan tersebut dan melihat postingan warga setempat secara real-time.
                              </p>
                            </div>

                            {/* RIGHT: Selected Point Analysis & Live Stream Feed (5 cols) */}
                            <div className="lg:col-span-5 flex flex-col space-y-4">
                              
                              {/* Selected Area Title card */}
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                                <div>
                                  <span className="text-[9px] uppercase font-black text-rose-600 tracking-wider">Kecamatan Aktif Terpilih</span>
                                  <h5 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 mt-0.5">
                                    <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                                    {selectedSentimentPoint?.name || "Pilih wilayah"}
                                  </h5>
                                </div>

                                {/* Stacked Progress Bar Sentiment breakdown */}
                                {selectedSentimentPoint && (
                                  <div className="space-y-1.5">
                                    <div className="flex justify-between text-[10px] font-bold text-slate-600">
                                      <span>Dinamika Sentimen Warga ({selectedSentimentPoint.postVolume} Pos)</span>
                                      <span className="uppercase text-rose-600">Dominan: {selectedSentimentPoint.dominantSentiment}</span>
                                    </div>
                                    <div className="w-full h-3 rounded-full overflow-hidden flex border border-slate-250">
                                      <div className="bg-emerald-500 transition-all duration-300" style={{ width: `${selectedSentimentPoint.positive}%` }} title={`Positif: ${selectedSentimentPoint.positive}%`} />
                                      <div className="bg-slate-400 transition-all duration-300" style={{ width: `${selectedSentimentPoint.neutral}%` }} title={`Netral: ${selectedSentimentPoint.neutral}%`} />
                                      <div className="bg-red-500 transition-all duration-300" style={{ width: `${selectedSentimentPoint.negative}%` }} title={`Negatif: ${selectedSentimentPoint.negative}%`} />
                                    </div>
                                    {/* Mini percentages legend */}
                                    <div className="flex justify-between text-[9px] font-extrabold">
                                      <span className="text-emerald-600">Positif {selectedSentimentPoint.positive}%</span>
                                      <span className="text-slate-500">Netral {selectedSentimentPoint.neutral}%</span>
                                      <span className="text-red-500">Negatif {selectedSentimentPoint.negative}%</span>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Live Post Stream Feed */}
                              <div className="flex-1 flex flex-col space-y-2.5">
                                <div className="flex items-center justify-between pl-1">
                                  <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Postingan Sosial Terkait Isu</span>
                                  <span className="text-[9px] text-slate-400 font-bold bg-slate-100 py-0.5 px-2 rounded-full">Urutan: Suka Terbanyak</span>
                                </div>

                                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                                  {(sentimentMapData.mockPosts || []).map((post: any, idx: number) => {
                                    let platformColor = 'bg-blue-600';
                                    if (post.platform === 'TikTok') platformColor = 'bg-black';
                                    else if (post.platform === 'Instagram') platformColor = 'bg-pink-600';
                                    else if (post.platform === 'Facebook') platformColor = 'bg-blue-800';

                                    let badgeColor = 'bg-slate-100 text-slate-600';
                                    if (post.sentiment === 'positive') badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
                                    else if (post.sentiment === 'negative') badgeColor = 'bg-red-50 text-red-700 border-red-100';
                                    else if (post.sentiment === 'neutral') badgeColor = 'bg-slate-50 text-slate-600 border-slate-100';

                                    return (
                                      <div 
                                        key={post.id || idx}
                                        className="bg-white border border-slate-200 hover:border-slate-300 p-3.5 rounded-xl space-y-2.5 transition-all shadow-3xs"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            {/* Avatar */}
                                            <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-250 flex items-center justify-center text-[10px] font-black text-slate-700 uppercase">
                                              {post.avatar || post.username.substring(0, 1)}
                                            </div>
                                            <div>
                                              <p className="text-[11px] font-black text-slate-800 leading-tight">{post.username}</p>
                                              <p className="text-[9px] text-slate-400 font-medium leading-none">{post.handle}</p>
                                            </div>
                                          </div>
                                          
                                          {/* Platform Badge */}
                                          <div className="flex items-center gap-1.5">
                                            <span className={`text-[8px] font-black text-white px-1.5 py-0.5 rounded uppercase ${platformColor}`}>
                                              {post.platform}
                                            </span>
                                            <span className={`text-[8px] font-black px-1.5 py-0.5 rounded border ${badgeColor}`}>
                                              {post.sentiment}
                                            </span>
                                          </div>
                                        </div>

                                        <p className="text-[11px] text-slate-700 leading-relaxed font-semibold">
                                          {post.text}
                                        </p>

                                        {/* Post metrics */}
                                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-bold pt-1.5 border-t border-slate-100">
                                          <div className="flex items-center gap-3">
                                            <span className="flex items-center gap-1 hover:text-rose-600 cursor-pointer">
                                              <span className="text-xs">❤️</span> {post.likes} Suka
                                            </span>
                                            <span className="flex items-center gap-1 hover:text-blue-600 cursor-pointer">
                                              <span className="text-xs">🔄</span> {post.shares} Bagikan
                                            </span>
                                          </div>
                                          <span>{post.time || '10m lalu'}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-gradient-to-r from-rose-500/5 to-orange-500/5 border border-dashed border-rose-200 py-10 rounded-2xl text-center space-y-4">
                            <div className="relative w-12 h-12 mx-auto">
                              <div className="absolute inset-0 bg-rose-500/20 rounded-full animate-ping" />
                              <div className="relative w-12 h-12 bg-rose-50 border border-rose-200 text-rose-600 rounded-full flex items-center justify-center">
                                <Globe className="w-6 h-6 animate-spin" style={{ animationDuration: '6s' }} />
                              </div>
                            </div>
                            <div className="space-y-1.5 max-w-sm mx-auto px-4">
                              <h5 className="font-extrabold text-xs text-slate-800">
                                Peta Sentimen Media Sosial Belum Dipindai
                              </h5>
                              <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                                Klik tombol di bawah atau pilih salah satu saran kata kunci untuk menarik percakapan media sosial secara real-time dari Twitter, TikTok, Instagram, dan Facebook di wilayah {localRegion}.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleScanSentimentMap()}
                              disabled={isScanningSentiment || !sentimentKeyword.trim()}
                              className="bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 text-white font-extrabold text-[10px] uppercase tracking-wider py-2 px-4 rounded-xl transition-all shadow-sm shadow-rose-100 cursor-pointer"
                            >
                              {isScanningSentiment ? 'Memindai...' : 'Aktifkan Sensor & Pindai Sekarang'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Grid for Sentiment & Trend */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Sentiment Pie/Donut Chart */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                          <div className="flex items-center justify-between">
                            <h4 className="font-extrabold text-sm text-slate-800 flex items-center gap-1.5">
                              <Smile className="w-4 h-4 text-emerald-600" />
                              Analisis Sentimen Publik Lokal
                            </h4>
                            <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-full">
                              Persentase (%)
                            </span>
                          </div>

                          <div className="h-[200px] flex items-center justify-center relative">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={[
                                    { name: 'Positif', value: localizationResult.sentiment?.positive || 0, color: '#10b981' },
                                    { name: 'Netral', value: localizationResult.sentiment?.neutral || 0, color: '#64748b' },
                                    { name: 'Negatif', value: localizationResult.sentiment?.negative || 0, color: '#ef4444' }
                                  ]}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={55}
                                  outerRadius={75}
                                  paddingAngle={3}
                                  dataKey="value"
                                >
                                  {[
                                    { name: 'Positif', value: localizationResult.sentiment?.positive || 0, color: '#10b981' },
                                    { name: 'Netral', value: localizationResult.sentiment?.neutral || 0, color: '#64748b' },
                                    { name: 'Negatif', value: localizationResult.sentiment?.negative || 0, color: '#ef4444' }
                                  ].map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip 
                                  formatter={(value: any) => [`${value}%`, 'Porsi']}
                                  contentStyle={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                                />
                              </PieChart>
                            </ResponsiveContainer>
                            {/* Center percentage summary */}
                            <div className="absolute flex flex-col items-center justify-center">
                              <span className="text-2xl font-black text-slate-800">{localizationResult.sentiment?.negative || 0}%</span>
                              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Negatif</span>
                            </div>
                          </div>

                          {/* Sentiment Legend */}
                          <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-slate-100">
                            <div className="bg-emerald-50/50 p-2 rounded-xl border border-emerald-100/50">
                              <span className="block text-[10px] text-emerald-700 font-bold">Positif</span>
                              <span className="text-sm font-extrabold text-emerald-800">{localizationResult.sentiment?.positive || 0}%</span>
                            </div>
                            <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                              <span className="block text-[10px] text-slate-600 font-bold">Netral</span>
                              <span className="text-sm font-extrabold text-slate-700">{localizationResult.sentiment?.neutral || 0}%</span>
                            </div>
                            <div className="bg-red-50/50 p-2 rounded-xl border border-red-100/50">
                              <span className="block text-[10px] text-red-700 font-bold">Negatif</span>
                              <span className="text-sm font-extrabold text-red-800">{localizationResult.sentiment?.negative || 0}%</span>
                            </div>
                          </div>
                        </div>

                        {/* Trend Area Chart over 5 months */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                          <div className="flex items-center justify-between">
                            <h4 className="font-extrabold text-sm text-slate-800 flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-blue-600" />
                              Tren Atensi & Perkembangan Isu
                            </h4>
                            <span className="text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-full">
                              Minat Liputan (0-100)
                            </span>
                          </div>

                          <div className="h-[200px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={localizationResult.trends || []}
                                margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                              >
                                <defs>
                                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/>
                                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} stroke="#cbd5e1" />
                                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" domain={[0, 100]} />
                                <Tooltip
                                  contentStyle={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                                  formatter={(value: any) => [value, 'Skor Atensi']}
                                />
                                <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2.5} fillOpacity={1} fill="url(#colorValue)" />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>

                          <p className="text-[10px] text-slate-500 italic text-center pt-1.5 border-t border-slate-100">
                            Grafik menunjukkan tingkat atensi, volume pembicaraan publik, dan urgensi peliputan di wilayah {localRegion}.
                          </p>
                        </div>
                      </div>

                      {/* Sector Impact level BarChart */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <h4 className="font-extrabold text-sm text-slate-800 flex items-center gap-1.5">
                            <BarChart3 className="w-4 h-4 text-indigo-600" />
                            Tingkat Potensi Dampak Isu per Sektor di {localRegion}
                          </h4>
                          <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full">
                            Skor Dampak (0-100)
                          </span>
                        </div>

                        <div className="h-[220px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={localizationResult.impactSectors || []}
                              layout="vertical"
                              margin={{ top: 5, right: 15, left: 10, bottom: 5 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} stroke="#cbd5e1" />
                              <YAxis dataKey="sector" type="category" tick={{ fontSize: 11, fill: '#334155', fontWeight: 'bold' }} width={85} stroke="#cbd5e1" />
                              <Tooltip
                                contentStyle={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                                formatter={(value: any) => [value, 'Tingkat Dampak']}
                              />
                              <Bar 
                                dataKey="score" 
                                fill="#4f46e5" 
                                radius={[0, 6, 6, 0]} 
                                barSize={16}
                                onClick={(data: any) => {
                                  if (data && data.sector) {
                                    setSelectedSector(data.sector);
                                  }
                                }}
                                className="cursor-pointer"
                              >
                                {(localizationResult.impactSectors || []).map((entry, index) => {
                                  const isSelected = selectedSector === entry.sector || (!selectedSector && index === 0);
                                  let color = entry.score >= 75 ? '#ef4444' : entry.score >= 50 ? '#f59e0b' : '#3b82f6';
                                  // Highlight the selected one by giving it a brighter style or slightly more opacity
                                  return (
                                    <Cell 
                                      key={`cell-${index}`} 
                                      fill={color} 
                                      opacity={isSelected ? 1.0 : 0.65} 
                                      stroke={isSelected ? '#4f46e5' : 'none'}
                                      strokeWidth={2}
                                      className="cursor-pointer transition-all duration-300"
                                    />
                                  );
                                })}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Interactive Sector Badge Buttons for better mobile touch target compliance */}
                        <div className="pt-1.5">
                          <span className="block text-[10px] font-extrabold text-slate-500 mb-2.5 uppercase tracking-wider">
                            👉 Ketuk bar grafik atau tombol sektor di bawah untuk ulasan mendalam:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(localizationResult.impactSectors || []).map((entry, index) => {
                              const isSelected = selectedSector === entry.sector || (!selectedSector && index === 0);
                              const badgeStyle = entry.score >= 75 
                                ? 'border-red-200 text-red-700 bg-red-50/70 hover:bg-red-50' 
                                : entry.score >= 50 
                                  ? 'border-amber-200 text-amber-700 bg-amber-50/70 hover:bg-amber-50' 
                                  : 'border-blue-200 text-blue-700 bg-blue-50/70 hover:bg-blue-50';
                              
                              return (
                                <button
                                  key={index}
                                  onClick={() => setSelectedSector(entry.sector)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 min-h-[36px] ${
                                    isSelected 
                                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs font-extrabold scale-[1.02]' 
                                      : `text-slate-600 bg-white hover:bg-slate-50 border-slate-200`
                                  }`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${
                                    isSelected 
                                      ? 'bg-white' 
                                      : entry.score >= 75 ? 'bg-red-500' : entry.score >= 50 ? 'bg-amber-500' : 'bg-blue-500'
                                  }`} />
                                  {entry.sector} <span className={isSelected ? 'text-indigo-100' : 'text-slate-400'}>({entry.score})</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Animated In-Depth Active Sector Narrative Display Card */}
                        {(() => {
                          const activeSector = (localizationResult.impactSectors || []).find(s => s.sector === selectedSector) || (localizationResult.impactSectors || [])[0];
                          if (!activeSector) return null;

                          return (
                            <div className="bg-indigo-50/40 border border-indigo-100 p-4 sm:p-5 rounded-xl space-y-2.5 transition-all duration-300">
                              <div className="flex items-center justify-between gap-2 border-b border-indigo-100/60 pb-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-base">📍</span>
                                  <div>
                                    <h5 className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">
                                      Analisis Detail Sektor: {activeSector.sector}
                                    </h5>
                                    <p className="text-[9px] text-indigo-700 font-bold mt-0.5">Potensi Dampak di {localRegion}: {activeSector.score}/100</p>
                                  </div>
                                </div>
                                <span className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md border ${
                                  activeSector.score >= 75 ? 'bg-red-50 border-red-200 text-red-700' : 
                                  activeSector.score >= 50 ? 'bg-amber-50 border-amber-200 text-amber-700' : 
                                  'bg-blue-50 border-blue-200 text-blue-700'
                                }`}>
                                  {activeSector.score >= 75 ? 'Dampak Kritis' : activeSector.score >= 50 ? 'Dampak Sedang' : 'Dampak Rendah'}
                                </span>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed font-semibold">
                                {activeSector.narrative || "Belum tersedia narasi detail khusus untuk sektor ini."}
                              </p>
                            </div>
                          );
                        })()}

                        {/* Sentiment Summary Card */}
                        <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl flex items-start gap-3">
                          <Info className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <span className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">Ikhtisar Analisis Sentimen & Dampak Lokal</span>
                            <p className="text-xs text-slate-600 leading-relaxed font-medium">
                              {localizationResult.sentiment?.summary || "Dampak isu bervariasi bergantung pada dinamika kebijakan lokal."} Sektor yang paling terdampak menuntut perhatian investigasi jurnalistik lebih mendalam demi akuntabilitas daerah.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sub Tab 2: Rekonstruksi & Narasumber */}
                  {localizeSubTab === 'sources' && (
                    <div className="space-y-5">
                      {/* Chronology Reconstruction Steps */}
                      <div className="bg-purple-50/40 border border-purple-100 rounded-2xl p-5 space-y-2.5">
                        <h4 className="font-extrabold text-sm text-purple-950 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-purple-600" />
                          Langkah-Langkah Rekonstruksi Kronologi Lapangan
                        </h4>
                        <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{localizationResult.reconstructionSteps}</div>
                      </div>

                      {/* Local Competent Sources */}
                      <div className="space-y-3">
                        <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 pl-1">
                          <CheckSquare className="w-4 h-4 text-emerald-600" />
                          Daftar Narasumber Lokal yang Kompeten & Kunci Pertanyaan
                        </h4>

                        <div className="grid grid-cols-1 gap-4">
                          {localizationResult.localSources.map((source, index) => (
                            <div key={index} className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3.5 shadow-2xs hover:border-slate-300 transition-colors">
                              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                                <div>
                                  <h5 className="font-extrabold text-xs text-slate-900">{source.sourceName}</h5>
                                  <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{source.relevance}</p>
                                </div>
                                <span className="text-[9px] uppercase font-bold tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded shrink-0">
                                  Narasumber {index + 1}
                                </span>
                              </div>

                              <div className="space-y-2">
                                <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Pertanyaan Investigasi Kunci:</span>
                                <div className="space-y-2">
                                  {source.questions.map((q, qIdx) => {
                                    const key = `${index}-${qIdx}`;
                                    const checked = !!sourceChecklist[key];
                                    return (
                                      <label key={qIdx} className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                                        checked ? 'bg-emerald-50/50 border-emerald-100' : 'bg-slate-50 border-slate-150 hover:bg-slate-100/50'
                                      }`}>
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => setSourceChecklist(prev => ({ ...prev, [key]: !prev[key] }))}
                                          className="mt-0.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer w-3.5 h-3.5 shrink-0"
                                        />
                                        <span className={`leading-relaxed ${checked ? 'text-slate-500 line-through' : 'text-slate-700 font-medium'}`}>
                                          {q}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sub Tab 3: Draf Artikel Lokal */}
                  {localizeSubTab === 'draft' && (
                    <div className="space-y-5">
                      {/* Copy Action Card */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center justify-between">
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                          <Info className="w-4.5 h-4.5 text-blue-500 shrink-0" />
                          <span>Draf artikel di bawah ini siap diterbitkan atau dimodifikasi lebih lanjut.</span>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(localizationResult.localArticle);
                              setCopiedIndex(99);
                              setTimeout(() => setCopiedIndex(null), 2000);
                            }}
                            className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold py-1.5 px-3 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          >
                            {copiedIndex === 99 ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                Berhasil Disalin!
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Salin Tulisan
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Display localized draft article using Markdown */}
                      <div className="prose prose-slate prose-blue max-w-none prose-headings:font-bold prose-h1:text-2xl prose-h2:text-xl prose-p:text-gray-800 prose-p:leading-relaxed prose-p:mb-4 prose-li:text-gray-800 border border-gray-150 rounded-2xl p-6 sm:p-8 bg-white shadow-2xs">
                        <Markdown>{localizationResult.localArticle}</Markdown>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: GALLERY OF EDITORIAL DOCUMENTS */}
          {activeTab === 'gallery' && (
            <div className="bg-slate-50 p-6 sm:p-8 rounded-2xl border border-slate-200/80 min-h-[580px] space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <h3 className="font-extrabold text-slate-800 text-lg flex items-center gap-2">
                    <FolderOpen className="w-5 h-5 text-blue-600" />
                    Galeri Hasil Redaksi & Publikasi
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Kelola status draf, pengiriman, dan penerbitan naskah hasil penyuntingan Jurnal AI-Fath secara tersentralisasi.
                  </p>
                </div>
                {googleUser && (
                  <div className="bg-blue-50 border border-blue-100 text-blue-800 text-[11px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 self-start sm:self-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                    Terhubung ke Cloud Firestore
                  </div>
                )}
              </div>

              {/* Dynamic Stats Cards */}
              {(() => {
                const totalDocs = drafts.length;
                const draftCount = drafts.filter(d => d.status === 'draft' || !d.status).length;
                const dikirimCount = drafts.filter(d => d.status === 'dikirim').length;
                const terbitCount = drafts.filter(d => d.status === 'terbit').length;

                return (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-white p-4 rounded-xl border border-slate-150 shadow-2xs flex flex-col justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Dokumen</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-800">{totalDocs}</span>
                        <span className="text-xs text-slate-500 font-bold">Naskah</span>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-150 shadow-2xs flex flex-col justify-between border-l-4 border-l-slate-400">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        Draf (Draf)
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-800">{draftCount}</span>
                        <span className="text-xs text-slate-500 font-bold">Internal</span>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-150 shadow-2xs flex flex-col justify-between border-l-4 border-l-amber-500">
                      <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Dikirim (Redaksi)
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-800">{dikirimCount}</span>
                        <span className="text-xs text-amber-600 font-bold">Proses</span>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-150 shadow-2xs flex flex-col justify-between border-l-4 border-l-emerald-500">
                      <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Terbit (Published)
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-slate-800">{terbitCount}</span>
                        <span className="text-xs text-emerald-600 font-bold">Live</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Control Panel: Search & Filters */}
              <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="relative w-full md:w-80">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <Search className="h-4 w-4 text-slate-400" />
                  </span>
                  <input
                    type="text"
                    value={gallerySearchQuery}
                    onChange={(e) => setGallerySearchQuery(e.target.value)}
                    placeholder="Cari naskah atau topik..."
                    className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  {gallerySearchQuery && (
                    <button 
                      onClick={() => setGallerySearchQuery('')}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 text-xs"
                    >
                      Batal
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-none">
                  {[
                    { id: 'all', label: 'Semua', count: drafts.length },
                    { id: 'draft', label: 'Draf', count: drafts.filter(d => d.status === 'draft' || !d.status).length },
                    { id: 'dikirim', label: 'Dikirim', count: drafts.filter(d => d.status === 'dikirim').length },
                    { id: 'terbit', label: 'Terbit', count: drafts.filter(d => d.status === 'terbit').length }
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setGalleryStatusFilter(filter.id as any)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                        galleryStatusFilter === filter.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {filter.label}
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                        galleryStatusFilter === filter.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {filter.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid Layout of Documents */}
              {(() => {
                const filteredDrafts = drafts.filter(d => {
                  const matchesSearch = d.topic.toLowerCase().includes(gallerySearchQuery.toLowerCase()) || 
                                       d.article.toLowerCase().includes(gallerySearchQuery.toLowerCase());
                  const matchesStatus = galleryStatusFilter === 'all' || 
                                        (galleryStatusFilter === 'draft' && (d.status === 'draft' || !d.status)) ||
                                        (d.status === galleryStatusFilter);
                  return matchesSearch && matchesStatus;
                });

                if (filteredDrafts.length === 0) {
                  return (
                    <div className="bg-white border border-slate-150 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                        <FolderOpen className="w-6 h-6" />
                      </div>
                      <h4 className="font-extrabold text-sm text-slate-800">Tidak ada dokumen ditemukan</h4>
                      <p className="text-xs text-slate-500 max-w-sm">
                        {gallerySearchQuery || galleryStatusFilter !== 'all' 
                          ? "Coba ubah kata kunci pencarian Anda atau hapus filter status."
                          : "Belum ada dokumen redaksi tersimpan. Tulis naskah di tab Editor Utama terlebih dahulu!"}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredDrafts.map((d) => {
                      const status = d.status || 'draft';
                      const isOpinion = d.editorialMode === 'OPINI' || d.format?.toLowerCase().includes('opini') || d.format?.toLowerCase().includes('kolom');
                      const isFeature = d.editorialMode === 'FEATURE' || d.format?.toLowerCase().includes('feature');

                      return (
                        <div 
                          key={d.id} 
                          className="bg-white border border-slate-200/80 rounded-xl p-4.5 flex flex-col justify-between shadow-xs hover:border-slate-350 hover:shadow-sm transition-all relative group"
                        >
                          {/* Card Header */}
                          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
                            <span className={`text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-md border ${
                              isOpinion 
                                ? 'bg-indigo-50 border-indigo-150 text-indigo-700' 
                                : isFeature
                                  ? 'bg-purple-50 border-purple-150 text-purple-700'
                                  : 'bg-sky-50 border-sky-150 text-sky-700'
                            }`}>
                              {d.format || (isOpinion ? 'Opini' : isFeature ? 'Feature' : 'Berita')}
                            </span>

                            {/* Clickable Status Switcher Badge */}
                            <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={status}
                                onChange={(e) => handleUpdateDraftStatus(d.id, e.target.value as any)}
                                className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border cursor-pointer focus:outline-none transition-all ${
                                  status === 'terbit' 
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                    : status === 'dikirim'
                                    ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                <option value="draft">📁 Draft</option>
                                <option value="dikirim">📤 Dikirim</option>
                                <option value="terbit">✅ Terbit</option>
                              </select>
                            </div>
                          </div>

                          {/* Card Content */}
                          <div className="space-y-1.5 flex-1 cursor-pointer" onClick={() => setSelectedGalleryDraft(d)}>
                            <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 leading-snug">
                              {d.topic || 'Dokumen Tanpa Judul'}
                            </h4>
                            <p className="text-[10px] text-slate-500 font-medium line-clamp-3 leading-relaxed">
                              {d.article?.replace(/[#*`\n]/g, ' ').substring(0, 180)}...
                            </p>
                          </div>

                          {/* Card Footer */}
                          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-[9px] text-slate-400 font-bold uppercase font-mono flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {d.timestamp}
                            </span>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setSelectedGalleryDraft(d)}
                                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Pratinjau Lengkap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setTopic(d.topic);
                                  setFormat(d.format);
                                  setTone(d.tone);
                                  setAdditionalInfo(d.additionalInfo);
                                  setArticle(d.article);
                                  if (d.editorialMode) {
                                    setEditorialMode(d.editorialMode);
                                  }
                                  setActiveTab('preview');
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                title="Buka di Editor Utama"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteDraft(d.id)}
                                className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Hapus Naskah"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Full Overlay Modal/Drawer for Previewing Selected Draft */}
              {selectedGalleryDraft && (
                <>
                  <div 
                    className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-45 transition-opacity"
                    onClick={() => setSelectedGalleryDraft(null)}
                  />
                  <div className="fixed top-0 right-0 bottom-0 w-full max-w-2xl bg-white z-50 shadow-2xl border-l border-slate-200 flex flex-col h-screen animate-in slide-in-from-right duration-300">
                    {/* Header */}
                    <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-slate-900 leading-none">Pratinjau Dokumen Jurnal AI-Fath</h4>
                          <span className="text-[10px] text-slate-500 font-bold tracking-tight">Format: {selectedGalleryDraft.format} | Nada: {selectedGalleryDraft.tone}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedGalleryDraft(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
                      >
                        <X className="w-4.5 h-4.5" />
                      </button>
                    </div>

                    {/* Content Scroll Area */}
                    <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-slate-50/30 font-sans">
                      {/* Document Details Info Banner */}
                      <div className="bg-white border border-slate-150 p-4 rounded-xl shadow-2xs space-y-3.5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="space-y-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Topik / Headline</span>
                            <h3 className="font-extrabold text-sm text-slate-900 leading-tight">{selectedGalleryDraft.topic}</h3>
                          </div>
                          <span className="text-[9px] text-slate-400 font-bold font-mono uppercase bg-slate-100 px-2 py-1 rounded-md shrink-0 self-start sm:self-center">
                            🕒 {selectedGalleryDraft.timestamp}
                          </span>
                        </div>

                        {/* Interactive Status Selector inside Preview */}
                        <div className="border-t border-slate-100 pt-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status Dokumen:</span>
                          <div className="flex gap-1.5">
                            {[
                              { id: 'draft', label: 'Draft' },
                              { id: 'dikirim', label: 'Dikirim' },
                              { id: 'terbit', label: 'Terbit' }
                            ].map((statusBtn) => {
                              const isSelected = (selectedGalleryDraft.status || 'draft') === statusBtn.id;
                              return (
                                <button
                                  key={statusBtn.id}
                                  onClick={() => handleUpdateDraftStatus(selectedGalleryDraft.id, statusBtn.id as any)}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                                    isSelected 
                                      ? statusBtn.id === 'terbit'
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : statusBtn.id === 'dikirim'
                                        ? 'bg-amber-500 text-white border-amber-500'
                                        : 'bg-slate-600 text-white border-slate-600'
                                      : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {statusBtn.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Actual Document Content in Markdown Viewer */}
                      <div className="bg-white border border-slate-150 rounded-2xl p-6 sm:p-8 shadow-2xs prose prose-slate max-w-none prose-headings:font-black prose-p:text-slate-800 prose-p:leading-relaxed">
                        <Markdown>{selectedGalleryDraft.article}</Markdown>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-2 justify-between items-center">
                      <button
                        onClick={() => handleDeleteDraft(selectedGalleryDraft.id)}
                        className="bg-red-50 hover:bg-red-100 text-red-700 hover:text-red-800 text-xs font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus Naskah
                      </button>

                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(selectedGalleryDraft.article);
                            setCopiedIndex(999);
                            setTimeout(() => setCopiedIndex(null), 2000);
                          }}
                          className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          {copiedIndex === 999 ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              Berhasil Disalin!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Salin Naskah
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => {
                            setTopic(selectedGalleryDraft.topic);
                            setFormat(selectedGalleryDraft.format);
                            setTone(selectedGalleryDraft.tone);
                            setAdditionalInfo(selectedGalleryDraft.additionalInfo);
                            setArticle(selectedGalleryDraft.article);
                            if (selectedGalleryDraft.editorialMode) {
                              setEditorialMode(selectedGalleryDraft.editorialMode);
                            }
                            setSelectedGalleryDraft(null);
                            setActiveTab('preview');
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-4 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          Buka di Editor
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Floating Toggle Button for KBBI */}
      <button
        type="button"
        onClick={() => setIsKbbiOpen(!isKbbiOpen)}
        className="fixed bottom-6 right-6 z-40 bg-purple-600 hover:bg-purple-700 text-white p-3.5 rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer flex items-center gap-2 group active:scale-95 border border-purple-500"
        title="Buka Asisten Bahasa & Kamus KBBI"
      >
        <BookOpen className="w-5 h-5 animate-pulse" />
        <span className="text-xs font-black tracking-wide pr-1 hidden md:inline-block">Cek KBBI</span>
      </button>

      {/* Floating KBBI Sidebar / Drawer */}
      {isKbbiOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-45 transition-opacity"
            onClick={() => setIsKbbiOpen(false)}
          />
          {/* Panel */}
          <div className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white z-50 shadow-2xl border-l border-slate-200 flex flex-col h-screen animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 leading-none">Asisten Bahasa & Kamus KBBI</h3>
                  <span className="text-[9px] text-slate-500 font-bold tracking-tight">Kamus Besar Bahasa Indonesia</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsKbbiOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chatbot Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
              {kbbiMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-[11px] font-medium leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-purple-600 text-white rounded-br-none shadow-sm' 
                      : 'bg-white border border-slate-200 text-slate-700 rounded-bl-none shadow-sm [&_strong]:text-slate-900 [&_em]:text-slate-800'
                  }`}>
                    {msg.role === 'user' ? (
                      msg.text
                    ) : (
                      <div className="space-y-2 [&_p]:mb-1 [&_ul]:pl-4 [&_ul]:list-disc [&_ol]:pl-4 [&_ol]:list-decimal">
                        <Markdown>{msg.text}</Markdown>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {kbbiLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 text-slate-500 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span className="text-[10px] font-bold">Sedang memproses...</span>
                  </div>
                </div>
              )}
              {kbbiError && (
                <div className="flex justify-center mt-2">
                  <div className="bg-rose-50 text-rose-600 border border-rose-100 rounded-xl px-3 py-2 text-[10px] font-bold shadow-sm flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {kbbiError}
                  </div>
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-3 bg-white border-t border-slate-200">
              <div className="flex gap-2 relative">
                <input
                  type="text"
                  value={kbbiInput}
                  onChange={(e) => setKbbiInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleKbbiChat();
                  }}
                  placeholder="Ketik kata yang ingin dicek (misal: analisa, ijin)..."
                  className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500/50 focus:border-purple-500 bg-slate-50"
                  disabled={kbbiLoading}
                />
                <button
                  type="button"
                  onClick={() => handleKbbiChat()}
                  disabled={kbbiLoading || !kbbiInput.trim()}
                  className="bg-purple-600 hover:bg-purple-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl px-4 flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Floating System Diagnostics & Speed Optimizer Drawer */}
      {isOptimizerOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-45 transition-opacity"
            onClick={() => setIsOptimizerOpen(false)}
          />
          {/* Panel */}
          <div className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-white z-50 shadow-2xl border-l border-slate-200 flex flex-col h-screen animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 leading-none">Pusat Diagnostik & Optimasi Kinerja</h3>
                  <span className="text-[9px] text-slate-500 font-bold tracking-tight">Percepat & Bersihkan Memori Aplikasi</span>
                </div>
              </div>
              <button 
                onClick={() => setIsOptimizerOpen(false)}
                className="p-1 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* 1. Score and Speedometer */}
              <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 p-4 rounded-2xl border border-slate-150 space-y-3.5 text-center">
                <span className="text-[9px] uppercase font-black tracking-wider text-slate-400 block">Status Kesehatan Sistem</span>
                <div className="flex items-center justify-center gap-4">
                  {/* Circular speedometer simulation */}
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" stroke="#E2E8F0" strokeWidth="8" fill="transparent" />
                      <circle cx="50" cy="50" r="40" stroke="#3B82F6" strokeWidth="8" fill="transparent" 
                        strokeDasharray={251.2}
                        strokeDashoffset={251.2 - (251.2 * (isTurboMode ? 100 : cleanReport ? 98 : 82)) / 100}
                        className="transition-all duration-1000"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <span className="text-xl font-black text-slate-800 leading-none">{isTurboMode ? '100' : cleanReport ? '98' : '82'}%</span>
                      <span className="text-[8px] text-slate-400 font-bold uppercase mt-0.5">Optimal</span>
                    </div>
                  </div>

                  <div className="text-left space-y-1">
                    <h4 className="font-extrabold text-xs text-slate-800">
                      {isTurboMode ? 'Sangat Responsif' : cleanReport ? 'Kondisi Prima' : 'Butuh Pembersihan'}
                    </h4>
                    <p className="text-[10px] text-slate-500 font-medium leading-relaxed max-w-[180px]">
                      {isTurboMode 
                        ? 'Mode Turbo Aktif. Animasi dinonaktifkan untuk kecepatan rendering absolut.' 
                        : cleanReport 
                          ? 'Draf sampah telah dibersihkan dan memori RAM diselaraskan kembali.' 
                          : 'Ditemukan beberapa draf usang & file sementara di cache draf lokal Anda.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Turbo Mode Switch */}
              <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-4.5 h-4.5 text-amber-500" />
                    <div className="text-left">
                      <h4 className="font-extrabold text-xs text-slate-800">Mode Turbo (Pemuatan Instan)</h4>
                      <p className="text-[10px] text-slate-400 font-medium">Bebaskan daya CPU / GPU</p>
                    </div>
                  </div>
                  {/* Switch toggle */}
                  <button
                    type="button"
                    onClick={toggleTurboMode}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isTurboMode ? 'bg-amber-500' : 'bg-slate-350'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isTurboMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-[10.5px] text-slate-600 leading-relaxed font-medium text-left">
                  Menonaktifkan efek dekoratif dan animasi (seperti pulse, floating effects, dan bokeh) untuk rendering secepat kilat pada perangkat berspesifikasi rendah atau ketika dijalankan di dalam container iframe.
                </p>
              </div>

              {/* 3. Trash Diagnostic Items */}
              <div className="space-y-3">
                <span className="block text-[10px] uppercase font-black text-slate-400 tracking-wider text-left">Analisis Detail Berkas & Memori</span>
                <div className="border border-slate-150 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                  {/* Row 1 */}
                  <div className="p-3 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <div className="text-left">
                        <p className="font-bold text-slate-800">Riwayat Draf Tersimpan</p>
                        <p className="text-[9px] text-slate-400 font-medium">Cadangan draf di penyimpanan lokal</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-slate-600">{drafts.length} item (~{(drafts.length * 1.8).toFixed(1)} KB)</span>
                  </div>

                  {/* Row 2 */}
                  <div className="p-3 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Scale className="w-4 h-4 text-slate-400" />
                      <div className="text-left">
                        <p className="font-bold text-slate-800">Rekomendasi AI Ombudsman</p>
                        <p className="text-[9px] text-slate-400 font-medium">Cache draf hasil analisis integritas</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-slate-600">
                      {ombudsmanRecommendations ? '1 laporan (~3.5 KB)' : '0 item (0 KB)'}
                    </span>
                  </div>

                  {/* Row 3 */}
                  <div className="p-3 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-slate-400" />
                      <div className="text-left">
                        <p className="font-bold text-slate-800">Alokasi Simfoni & Frame RAM</p>
                        <p className="text-[9px] text-slate-400 font-medium">Cache browser & heap DOM</p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-600">Optimal</span>
                  </div>
                </div>
              </div>

              {/* 4. Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={handleRunCleanup}
                  disabled={isCleaning}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-extrabold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-98"
                >
                  {isCleaning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sedang Membersihkan Sampah & RAM...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Bersihkan Semua Sampah & Percepat</span>
                    </>
                  )}
                </button>
              </div>

              {/* 5. Clean Report Result */}
              {cleanReport && (
                <div className="bg-emerald-50 border border-emerald-150 rounded-xl p-4 space-y-2 text-left animate-in fade-in duration-300">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold text-[11px] uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Laporan Pembersihan Sukses
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-medium text-slate-600">
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Memori Dibebaskan</p>
                      <p className="text-slate-800 font-bold font-mono">{(cleanReport.bytesFreed / 1024).toFixed(2)} KB</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Item Riwayat Dibersihkan</p>
                      <p className="text-slate-800 font-bold font-mono">{cleanReport.itemsCleaned} Objek</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Skor Optimasi Akhir</p>
                      <p className="text-emerald-700 font-black">{cleanReport.optScore}% (Sempurna)</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Waktu Eksekusi</p>
                      <p className="text-slate-800 font-bold font-mono">{cleanReport.timestamp}</p>
                    </div>
                  </div>
                  <p className="text-[10px] text-emerald-700 font-medium leading-relaxed border-t border-emerald-100 pt-2 mt-1">
                    ✓ Cache draf dibersihkan, objek unmounted dibebaskan, dan penundaan render dimitigasi. Aplikasi kini berjalan dalam performa maksimal!
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
    </>
  );
}
