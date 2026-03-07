/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Helmet } from 'react-helmet-async';
import { useTranslation, Trans } from 'react-i18next';
import { Timer, CheckCircle2, XCircle, Share2, RefreshCcw } from 'lucide-react';
import {
  TwitterShareButton,
  LinkedinShareButton,
  WhatsappShareButton,
  FacebookShareButton,
  TwitterIcon,
  LinkedinIcon,
  WhatsappIcon,
  FacebookIcon
} from 'react-share';

// --- Constants & Types ---

enum Language {
  ENGLISH = 'English',
  JAPANESE = 'Japanese'
}

enum TrialType {
  MATCH = 'Match',
  MISMATCH = 'Mismatch',
  UNRELATED = 'Unrelated'
}

interface ColorInfo {
  name: string;
  jpName: string;
  hex: string;
}

const COLORS: ColorInfo[] = [
  { name: 'Red', jpName: '赤', hex: '#ef4444' },
  { name: 'Blue', jpName: '青', hex: '#3b82f6' },
  { name: 'Green', jpName: '緑', hex: '#22c55e' },
  { name: 'Yellow', jpName: '黄', hex: '#eab308' },
  { name: 'Black', jpName: '黒', hex: '#18181b' },
  { name: 'White', jpName: '白', hex: '#ffffff' },
];

const UNRELATED_EN = ['Their', 'About', 'Which', 'People', 'Words', 'After', 'First', 'Under', 'Great', 'Small'];
const UNRELATED_JP = ['彼ら', '約', 'どちら', '人々', '言葉', '後で', '最初', '下', '素晴らしい', '小さい'];

interface Trial {
  language: Language;
  type: TrialType;
  targetColor: ColorInfo;
  options: { text: string; color: string }[];
  correctIndex: number;
  startTime: number;
  endTime?: number;
  userChoice?: number;
  isCorrect?: boolean;
}

interface Results {
  trials: Trial[];
}

// --- Utils ---

async function encodeResults(trials: Trial[]): Promise<string> {
  const minimalData = trials.map(t => ({
    l: t.language === Language.ENGLISH ? 0 : 1,
    t: t.type === TrialType.MATCH ? 0 : t.type === TrialType.MISMATCH ? 1 : 2,
    d: Math.round((t.endTime || 0) - t.startTime),
    c: t.isCorrect ? 1 : 0
  }));
  
  const json = JSON.stringify(minimalData);
  const encoder = new TextEncoder();
  const data = encoder.encode(json);
  
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(data);
      controller.close();
    }
  });
  
  const compressedStream = stream.pipeThrough(new CompressionStream('gzip'));
  const response = new Response(compressedStream);
  const buffer = await response.arrayBuffer();
  
  const binary = String.fromCharCode(...new Uint8Array(buffer));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function decodeResults(encoded: string): Promise<Trial[]> {
  let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    }
  });
  
  const decompressedStream = stream.pipeThrough(new DecompressionStream('gzip'));
  const response = new Response(decompressedStream);
  const text = await response.text();
  
  const data = JSON.parse(text);
  return data.map((d: any) => ({
    language: d.l === 0 ? Language.ENGLISH : Language.JAPANESE,
    type: d.t === 0 ? TrialType.MATCH : d.t === 1 ? TrialType.MISMATCH : TrialType.UNRELATED,
    startTime: 0,
    endTime: d.d,
    isCorrect: d.c === 1,
    targetColor: COLORS[0],
    options: [],
    correctIndex: 0
  }));
}

// --- Components ---

export default function App() {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState<'intro' | 'test' | 'results'>('intro');
  const [currentTrialIndex, setCurrentTrialIndex] = useState(0);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isSharedView, setIsSharedView] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // Check for shared results in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('r');
    if (encoded) {
      decodeResults(encoded).then(decodedTrials => {
        setTrials(decodedTrials);
        setIsSharedView(true);
        setStep('results');
      }).catch(err => {
        console.error('Failed to decode shared results', err);
      });
    }
  }, []);

  // Generate share URL when results are available
  useEffect(() => {
    if (step === 'results' && trials.length > 0 && !isSharedView) {
      encodeResults(trials).then(encoded => {
        const url = new URL(window.location.href);
        url.searchParams.set('r', encoded);
        setShareUrl(url.toString());
      });
    }
  }, [step, trials, isSharedView]);

  // Generate 18 trials: exactly 3 of each combination (Language x Type)
  const generateTrials = useCallback(() => {
    const newTrials: Trial[] = [];
    const types = [TrialType.MATCH, TrialType.MISMATCH, TrialType.UNRELATED];
    const langs = [Language.ENGLISH, Language.JAPANESE];

    // Create a balanced list of combinations
    const combinations: { lang: Language; type: TrialType }[] = [];
    langs.forEach(lang => {
      types.forEach(type => {
        for (let i = 0; i < 3; i++) {
          combinations.push({ lang, type });
        }
      });
    });

    // Shuffle the combinations
    for (let i = combinations.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combinations[i], combinations[j]] = [combinations[j], combinations[i]];
    }

    for (const combo of combinations) {
      const language = combo.lang;
      const type = combo.type;
      
      let targetColor: ColorInfo;
      let options: { text: string; color: string }[] = [];
      let correctIndex: number;

      const c1 = COLORS[Math.floor(Math.random() * COLORS.length)];
      const remainingColors = COLORS.filter(c => c.name !== c1.name);
      const c2 = remainingColors[Math.floor(Math.random() * remainingColors.length)];

      if (type === TrialType.MATCH) {
        targetColor = c1;
        const o1 = { text: language === Language.ENGLISH ? c1.name : c1.jpName, color: c1.hex };
        const o2 = { text: language === Language.ENGLISH ? c2.name : c2.jpName, color: c2.hex };
        options = Math.random() > 0.5 ? [o1, o2] : [o2, o1];
        correctIndex = options.findIndex(o => o.text === (language === Language.ENGLISH ? c1.name : c1.jpName));
      } else if (type === TrialType.MISMATCH) {
        // Mismatch: word c1 is colored c2, word c2 is colored c1
        targetColor = c2; // "Press the word colored c2"
        const o1 = { text: language === Language.ENGLISH ? c1.name : c1.jpName, color: c2.hex };
        const o2 = { text: language === Language.ENGLISH ? c2.name : c2.jpName, color: c1.hex };
        options = Math.random() > 0.5 ? [o1, o2] : [o2, o1];
        correctIndex = options.findIndex(o => o.color === targetColor.hex);
      } else {
        // Unrelated
        const wordList = language === Language.ENGLISH ? UNRELATED_EN : UNRELATED_JP;
        const w1 = wordList[Math.floor(Math.random() * wordList.length)];
        const w2 = wordList.filter(w => w !== w1)[Math.floor(Math.random() * (wordList.length - 1))];
        targetColor = c1;
        const o1 = { text: w1, color: c1.hex };
        const o2 = { text: w2, color: c2.hex };
        options = Math.random() > 0.5 ? [o1, o2] : [o2, o1];
        correctIndex = options.findIndex(o => o.color === targetColor.hex);
      }

      newTrials.push({
        language,
        type,
        targetColor,
        options,
        correctIndex,
        startTime: 0,
      });
    }
    return newTrials;
  }, []);

  const startTest = () => {
    const generated = generateTrials();
    const now = performance.now();
    // Initialize the first trial's start time
    generated[0].startTime = now;
    setTrials(generated);
    setCurrentTrialIndex(0);
    setStep('test');
    startTimeRef.current = now;
  };

  const handleAnswer = useCallback((choiceIndex: number) => {
    if (step !== 'test') return;

    const endTime = performance.now();
    const currentTrial = trials[currentTrialIndex];
    const isCorrect = choiceIndex === currentTrial.correctIndex;

    const updatedTrials = [...trials];
    updatedTrials[currentTrialIndex] = {
      ...currentTrial,
      endTime,
      userChoice: choiceIndex,
      isCorrect,
    };

    if (currentTrialIndex < 17) {
      const nextIndex = currentTrialIndex + 1;
      const nextStartTime = performance.now();
      updatedTrials[nextIndex].startTime = nextStartTime;
      setTrials(updatedTrials);
      setCurrentTrialIndex(nextIndex);
      startTimeRef.current = nextStartTime;
    } else {
      setTrials(updatedTrials);
      setStep('results');
    }
  }, [step, currentTrialIndex, trials]);

  // Timer logic
  useEffect(() => {
    if (step === 'test') {
      const updateTimer = () => {
        setElapsedTime((performance.now() - startTimeRef.current) / 1000);
        timerRef.current = requestAnimationFrame(updateTimer);
      };
      timerRef.current = requestAnimationFrame(updateTimer);
    } else {
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    }
    return () => {
      if (timerRef.current) cancelAnimationFrame(timerRef.current);
    };
  }, [step, currentTrialIndex]);

  // Keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (step === 'intro' && e.key === '1') {
        startTest();
      } else if (step === 'test') {
        if (e.key === '1') handleAnswer(0);
        if (e.key === '2') handleAnswer(1);
      } else if (step === 'results' && (e.key === 'r' || e.key === '1')) {
        setStep('intro');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, handleAnswer]);

  const renderIntro = () => (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center max-w-2xl mx-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-12 rounded-[2.5rem] shadow-xl shadow-zinc-200/50 border border-zinc-200"
      >
        <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center mx-auto mb-10 shadow-lg shadow-zinc-900/20">
          <Timer className="text-white w-10 h-10" />
        </div>
        <h1 className="text-5xl font-bold tracking-tight mb-6 text-zinc-900">{t('intro.title')}</h1>
        <p className="text-zinc-500 leading-relaxed mb-12 text-xl font-medium">
          {t('intro.description')}
        </p>
        <div className="flex flex-col items-center gap-6">
          <button 
            onClick={startTest}
            className="px-10 py-5 bg-zinc-900 text-white rounded-2xl font-bold text-lg hover:bg-zinc-800 transition-all active:scale-95 flex items-center gap-4 group shadow-xl shadow-zinc-900/10"
          >
            <Trans i18nKey="intro.start">
              Press <span className="bg-white/20 px-3 py-1 rounded-lg text-sm font-mono">1</span> to start
            </Trans>
          </button>
          <div className="flex items-center gap-2 text-zinc-400 font-mono text-xs uppercase tracking-[0.2em]">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {t('intro.ready')}
          </div>
        </div>

        <div className="mt-12 flex items-center justify-center gap-4">
          <button 
            onClick={() => i18n.changeLanguage('en')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${i18n.language.startsWith('en') ? 'bg-zinc-900 text-white' : 'text-zinc-400 hover:text-zinc-600'}`}
          >
            ENGLISH
          </button>
          <div className="w-1 h-1 rounded-full bg-zinc-200" />
          <button 
            onClick={() => i18n.changeLanguage('ja')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${i18n.language.startsWith('ja') ? 'bg-zinc-900 text-white' : 'text-zinc-400 hover:text-zinc-600'}`}
          >
            日本語
          </button>
        </div>
      </motion.div>
    </div>
  );

  const renderTest = () => {
    const trial = trials[currentTrialIndex];
    if (!trial) return null;

    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 relative bg-zinc-50">
        {/* Header Stats */}
        <div className="absolute top-12 right-12 flex items-center gap-10 font-mono text-sm">
          <div className="flex flex-col items-end gap-1">
            <span className="text-zinc-400 text-[10px] tracking-widest uppercase font-bold">{t('test.progress')}</span>
            <span className="text-zinc-900 font-black text-xl">{currentTrialIndex + 1}<span className="text-zinc-300">/18</span></span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-zinc-400 text-[10px] tracking-widest uppercase font-bold">{t('test.timer')}</span>
            <span className="text-zinc-900 font-black text-xl w-24 text-right">{elapsedTime.toFixed(2)}s</span>
          </div>
        </div>

        <motion.div 
          key={currentTrialIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="text-center max-w-4xl w-full"
        >
          <h2 className="text-3xl font-bold text-zinc-400 mb-16 tracking-tight">
            <Trans i18nKey="test.instruction" values={{ color: i18n.language.startsWith('ja') ? trial.targetColor.jpName : trial.targetColor.name }}>
              Pick the color of the word: <span className="text-zinc-900 underline decoration-zinc-200 underline-offset-8">
                {trial.targetColor.name}
              </span>
            </Trans>
          </h2>

          <div className="grid grid-cols-2 gap-12 max-w-3xl mx-auto">
            {trial.options.map((option, idx) => (
              <button
                key={idx}
                onClick={() => handleAnswer(idx)}
                className="group relative flex flex-col items-center gap-6"
              >
                <div 
                  className="w-full aspect-[4/3] bg-white rounded-[3rem] shadow-sm border border-zinc-100 flex items-center justify-center text-6xl font-bold transition-all group-hover:shadow-2xl group-hover:shadow-zinc-200 group-hover:-translate-y-2 group-active:scale-95 group-active:translate-y-0"
                  style={{ 
                    color: option.color,
                    textShadow: '-1.2px -1.2px 0 #000, 1.2px -1.2px 0 #000, -1.2px 1.2px 0 #000, 1.2px 1.2px 0 #000, 0 4px 6px rgba(0,0,0,0.1)'
                  }}
                >
                  {option.text}
                </div>
                <div className="flex items-center gap-3 text-zinc-400 font-mono text-sm font-bold tracking-widest">
                  <span className="bg-zinc-900 text-white w-8 h-8 flex items-center justify-center rounded-xl shadow-lg shadow-zinc-900/20">{idx + 1}</span>
                  {t('test.select')}
                </div>
              </button>
            ))}
          </div>
        </motion.div>

        <div className="absolute bottom-16 flex items-center gap-4 text-zinc-300 text-[10px] uppercase tracking-[0.4em] font-black">
          <div className="h-px w-12 bg-zinc-200" />
          {t('test.footer')}
          <div className="h-px w-12 bg-zinc-200" />
        </div>
      </div>
    );
  };

  const renderResults = () => {
    const categories = [
      { lang: Language.ENGLISH, type: TrialType.MATCH },
      { lang: Language.ENGLISH, type: TrialType.MISMATCH },
      { lang: Language.ENGLISH, type: TrialType.UNRELATED },
      { lang: Language.JAPANESE, type: TrialType.MATCH },
      { lang: Language.JAPANESE, type: TrialType.MISMATCH },
      { lang: Language.JAPANESE, type: TrialType.UNRELATED },
    ];

    const results = categories.map(cat => {
      const allTrials = trials.filter(t => t.language === cat.lang && t.type === cat.type);
      const correctTrials = allTrials.filter(t => t.isCorrect);
      
      // Get RTs in ms
      let rts = correctTrials.map(t => t.endTime! - t.startTime);
      
      // 1. Fixed Cutoffs: Remove anticipatory (<200ms) and inattentive (>3000ms) responses
      // Research suggests these are unlikely to be valid cognitive processing times
      rts = rts.filter(rt => rt >= 200 && rt <= 3000);

      // 2. Statistical Outlier Removal using Median Absolute Deviation (MAD)
      // Reference: Leys et al. (2013). More robust than SD for small samples.
      if (rts.length >= 3) {
        const sortedRts = [...rts].sort((a, b) => a - b);
        const mid = Math.floor(sortedRts.length / 2);
        const median = sortedRts.length % 2 !== 0 
          ? sortedRts[mid] 
          : (sortedRts[mid - 1] + sortedRts[mid]) / 2;
        
        const absoluteDeviations = rts.map(rt => Math.abs(rt - median));
        const sortedDeviations = [...absoluteDeviations].sort((a, b) => a - b);
        const madMid = Math.floor(sortedDeviations.length / 2);
        const mad = sortedDeviations.length % 2 !== 0 
          ? sortedDeviations[madMid] 
          : (sortedDeviations[madMid - 1] + sortedDeviations[madMid]) / 2;
        
        // Threshold of 3 * MAD is a standard conservative choice
        const threshold = 3;
        // Only filter if MAD > 0 (to avoid division by zero or filtering everything)
        if (mad > 0) {
          rts = rts.filter(rt => Math.abs(rt - median) / mad <= threshold);
        }
      }

      const count = allTrials.length;
      const correct = correctTrials.length;
      const accuracy = count > 0 ? ((correct / count) * 100).toFixed(0) : '-';
      
      let avgTime = '-';
      if (rts.length > 0) {
        // Use Median for the final average as it's more representative of the central tendency in RT data
        const sortedFinal = [...rts].sort((a, b) => a - b);
        const finalMid = Math.floor(sortedFinal.length / 2);
        const finalMedian = sortedFinal.length % 2 !== 0 
          ? sortedFinal[finalMid] 
          : (sortedFinal[finalMid - 1] + sortedFinal[finalMid]) / 2;
        
        avgTime = (finalMedian / 1000).toFixed(3);
      }

      return { ...cat, count, correct, avgTime, accuracy };
    });

    const jpMatch = results.find(r => r.lang === Language.JAPANESE && r.type === TrialType.MATCH);
    const jpMismatch = results.find(r => r.lang === Language.JAPANESE && r.type === TrialType.MISMATCH);
    
    const enMatch = results.find(r => r.lang === Language.ENGLISH && r.type === TrialType.MATCH);
    const enMismatch = results.find(r => r.lang === Language.ENGLISH && r.type === TrialType.MISMATCH);

    // Heuristic: If mismatch is >15% slower than match, they are likely reading
    const isFluentJP = jpMismatch && jpMatch && jpMismatch.avgTime !== '-' && jpMatch.avgTime !== '-' && 
                     parseFloat(jpMismatch.avgTime) > parseFloat(jpMatch.avgTime) * 1.15;

    const isFluentEN = enMismatch && enMatch && enMismatch.avgTime !== '-' && enMatch.avgTime !== '-' && 
                     parseFloat(enMismatch.avgTime) > parseFloat(enMatch.avgTime) * 1.15;

    const shareTitle = t('results.shareText', { 
      jpStatus: isFluentJP ? t('results.fluent') : t('results.learner'), 
      enStatus: isFluentEN ? t('results.fluent') : t('results.learner') 
    });
    const finalShareUrl = shareUrl || window.location.href;

    const copyToClipboard = () => {
      navigator.clipboard.writeText(finalShareUrl);
      alert(t('results.copyAlert'));
    };

    const pageTitle = isSharedView ? t('results.someoneResults') : t('results.myResults');
    const pageDesc = t('results.shareText', { 
      jpStatus: isFluentJP ? t('results.fluent') : t('results.learner'), 
      enStatus: isFluentEN ? t('results.fluent') : t('results.learner') 
    });

    return (
      <div className="min-h-screen py-24 px-6 max-w-5xl mx-auto bg-zinc-50">
        <Helmet>
          <title>{pageTitle} | Fluent?</title>
          <meta name="description" content={pageDesc} />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={pageDesc} />
        </Helmet>
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-[3rem] shadow-2xl shadow-zinc-200/50 border border-zinc-100 overflow-hidden"
        >
          <div className="p-12 border-b border-zinc-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
            <div>
              <h1 className="text-4xl font-black tracking-tight text-zinc-900 mb-2">
                {isSharedView ? t('results.sharedTitle') : t('results.title')}
              </h1>
              <p className="text-zinc-500 font-medium">
                {isSharedView ? t('results.sharedDescription') : t('results.description')}
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="bg-zinc-50 p-6 rounded-[2rem] border border-zinc-100 flex items-center gap-6">
                <div className="text-right">
                  <div className="text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-black mb-1">{t('results.jpLabel')}</div>
                  <div className={`text-xl font-black ${isFluentJP ? 'text-emerald-600' : 'text-zinc-400'}`}>
                    {isFluentJP ? t('results.fluent') : t('results.learner')}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isFluentJP ? 'bg-emerald-100 text-emerald-600' : 'bg-zinc-200 text-zinc-400'}`}>
                  {isFluentJP ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                </div>
              </div>

              <div className="bg-zinc-50 p-6 rounded-[2rem] border border-zinc-100 flex items-center gap-6">
                <div className="text-right">
                  <div className="text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-black mb-1">{t('results.enLabel')}</div>
                  <div className={`text-xl font-black ${isFluentEN ? 'text-emerald-600' : 'text-zinc-400'}`}>
                    {isFluentEN ? t('results.fluent') : t('results.learner')}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isFluentEN ? 'bg-emerald-100 text-emerald-600' : 'bg-zinc-200 text-zinc-400'}`}>
                  {isFluentEN ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50/50">
                  <th className="py-6 px-10 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{t('results.table.lang')}</th>
                  <th className="py-6 px-10 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{t('results.table.condition')}</th>
                  <th className="py-6 px-10 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{t('results.table.accuracy')}</th>
                  <th className="py-6 px-10 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{t('results.table.speed')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {results.map((res, i) => (
                  <tr key={i} className="group hover:bg-zinc-50/50 transition-colors">
                    <td className="py-6 px-10">
                      <span className="text-lg font-bold text-zinc-900">
                        {res.lang === Language.ENGLISH ? t('results.enLabel') : t('results.jpLabel')}
                      </span>
                    </td>
                    <td className="py-6 px-10">
                      <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        res.type === TrialType.MATCH ? 'bg-emerald-50 text-emerald-700' :
                        res.type === TrialType.MISMATCH ? 'bg-rose-50 text-rose-700' :
                        'bg-zinc-100 text-zinc-600'
                      }`}>
                        {res.type === TrialType.MATCH ? t('test.match') : res.type === TrialType.MISMATCH ? t('test.mismatch') : t('test.unrelated')}
                      </span>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex items-center gap-4">
                        <div className="w-24 h-2 bg-zinc-100 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${res.accuracy}%` }}
                            className="h-full bg-zinc-900" 
                          />
                        </div>
                        <span className="font-mono text-sm font-bold">{res.accuracy}%</span>
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <span className="font-mono font-black text-xl text-zinc-900">{res.avgTime}<span className="text-zinc-300 text-xs ml-1">s</span></span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-8 bg-zinc-50/50 border-t border-zinc-100">
            <a 
              href={t('results.stroopUrl')} 
              target="_blank" 
              rel="noopener noreferrer"
              className="group block p-6 bg-white rounded-2xl border border-zinc-200 hover:border-zinc-900 transition-all hover:shadow-lg hover:shadow-zinc-200/50"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Share2 size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900 leading-tight">
                    {t('results.stroopCTA')}
                  </p>
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-black mt-1">
                    Wikipedia
                  </p>
                </div>
              </div>
            </a>
          </div>

          <div className="p-12 bg-zinc-900 flex flex-col sm:flex-row gap-8 items-center justify-between">
            <button 
              onClick={() => {
                setStep('intro');
                setIsSharedView(false);
                window.history.pushState({}, '', window.location.pathname);
              }}
              className="flex items-center gap-3 px-8 py-4 bg-white text-zinc-900 rounded-2xl text-sm font-black uppercase tracking-widest hover:bg-zinc-100 transition-all active:scale-95 shadow-xl shadow-white/5"
            >
              <RefreshCcw size={18} />
              {isSharedView ? t('results.takeTest') : t('results.restart')}
            </button>
            
            {!isSharedView && (
              <div className="flex items-center gap-6">
                <span className="text-[10px] text-zinc-500 uppercase tracking-[0.3em] font-black">{t('results.share')}</span>
                <div className="flex gap-2">
                  <TwitterShareButton url={finalShareUrl} title={shareTitle}>
                    <div className="w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center hover:bg-white/20 transition-all hover:-translate-y-1">
                      <TwitterIcon size={20} round={false} bgStyle={{fill: 'transparent'}} iconFillColor="white" />
                    </div>
                  </TwitterShareButton>
                  
                  <LinkedinShareButton url={finalShareUrl} title={shareTitle}>
                    <div className="w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center hover:bg-white/20 transition-all hover:-translate-y-1">
                      <LinkedinIcon size={20} round={false} bgStyle={{fill: 'transparent'}} iconFillColor="white" />
                    </div>
                  </LinkedinShareButton>

                  <FacebookShareButton url={finalShareUrl} quote={shareTitle}>
                    <div className="w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center hover:bg-white/20 transition-all hover:-translate-y-1">
                      <FacebookIcon size={20} round={false} bgStyle={{fill: 'transparent'}} iconFillColor="white" />
                    </div>
                  </FacebookShareButton>

                  <WhatsappShareButton url={finalShareUrl} title={shareTitle}>
                    <div className="w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center hover:bg-white/20 transition-all hover:-translate-y-1">
                      <WhatsappIcon size={20} round={false} bgStyle={{fill: 'transparent'}} iconFillColor="white" />
                    </div>
                  </WhatsappShareButton>

                  <button onClick={copyToClipboard} className="w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center hover:bg-white/20 transition-all hover:-translate-y-1">
                    <Share2 size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="selection:bg-zinc-900 selection:text-white">
      <Helmet>
        <title>{t('meta.title')}</title>
        <meta name="description" content={t('meta.description')} />
        <meta property="og:title" content={t('meta.title')} />
        <meta property="og:description" content={t('meta.description')} />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://picsum.photos/seed/stroop/1200/630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="https://picsum.photos/seed/stroop/1200/630" />
      </Helmet>
      <AnimatePresence mode="wait">
        {step === 'intro' && renderIntro()}
        {step === 'test' && renderTest()}
        {step === 'results' && renderResults()}
      </AnimatePresence>
    </div>
  );
}
