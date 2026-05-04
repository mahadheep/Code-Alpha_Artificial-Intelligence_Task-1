import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Languages, 
  ArrowRightLeft, 
  Copy, 
  Volume2, 
  Check, 
  Loader2, 
  X,
  History as HistoryIcon,
  Sparkles,
  Command,
  Trash2,
  ExternalLink,
  Star
} from 'lucide-react';
import { translateText, TranslationResult } from './services/geminiService';
import { LANGUAGES, TARGET_LANGUAGES } from './constants';

interface HistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  timestamp: number;
}

export default function App() {
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('es');
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);
  const [pronunciation, setPronunciation] = useState<string | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [favorites, setFavorites] = useState<{source: string, target: string}[]>(() => {
    const saved = localStorage.getItem('translation_favorites');
    return saved ? JSON.parse(saved) : [];
  });
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('translation_history');
    return saved ? JSON.parse(saved) : [];
  });
  
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Persistence
  useEffect(() => {
    localStorage.setItem('translation_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('translation_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = () => {
    const exists = favorites.some(f => f.source === sourceLang && f.target === targetLang);
    if (exists) {
      setFavorites(prev => prev.filter(f => !(f.source === sourceLang && f.target === targetLang)));
    } else {
      setFavorites(prev => [{ source: sourceLang, target: targetLang }, ...prev].slice(0, 5));
    }
  };

  const isCurrentPairFavorite = favorites.some(f => f.source === sourceLang && f.target === targetLang);

  const addToHistory = useCallback((item: Omit<HistoryItem, 'id' | 'timestamp'>) => {
    setHistory(prev => {
      // Avoid duplicate consecutive entries
      if (prev.length > 0 && prev[0].sourceText === item.sourceText && prev[0].targetLang === item.targetLang) {
        return prev;
      }
      const newItem: HistoryItem = {
        ...item,
        id: Math.random().toString(36).substring(2, 9),
        timestamp: Date.now(),
      };
      return [newItem, ...prev].slice(0, 50); // Keep last 50
    });
  }, []);

  const handleTranslate = useCallback(async (force: boolean = false) => {
    if (!sourceText.trim()) {
      setTranslatedText('');
      setDetectedLang(null);
      setConfidenceScore(null);
      setPronunciation(null);
      return;
    }

    setIsTranslating(true);
    setError(null);
    try {
      const result: TranslationResult = await translateText(sourceText, targetLang, sourceLang);
      setTranslatedText(result.translatedText);
      setDetectedLang(result.detectedLanguage || null);
      setConfidenceScore(result.confidenceScore || null);
      setPronunciation(result.pronunciation || null);
      
      // Only add to history if it's a significant translation
      if (sourceText.trim().length > 1) {
        addToHistory({
          sourceText,
          translatedText: result.translatedText,
          sourceLang: sourceLang === 'auto' ? (result.detectedLanguage || 'auto') : sourceLang,
          targetLang
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsTranslating(false);
    }
  }, [sourceText, sourceLang, targetLang, addToHistory]);

  // Debounced translation
  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    
    if (sourceText.trim() === '') {
      setTranslatedText('');
      setDetectedLang(null);
      setConfidenceScore(null);
      setPronunciation(null);
      return;
    }

    if (!autoTranslate) return;

    timeoutRef.current = setTimeout(() => {
      handleTranslate();
    }, 600);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [sourceText, autoTranslate, handleTranslate]);

  const handleSwap = useCallback(() => {
    if (sourceLang === 'auto' && detectedLang) {
      setSourceLang(targetLang);
      setTargetLang(detectedLang);
    } else if (sourceLang !== 'auto') {
      const temp = sourceLang;
      setSourceLang(targetLang);
      setTargetLang(temp);
    }
    setSourceText(translatedText);
    setTranslatedText(sourceText);
  }, [sourceLang, targetLang, detectedLang, sourceText, translatedText]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt + S to Swap
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSwap();
      }
      // Alt + T to Toggle Auto-translate
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setAutoTranslate(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSwap]);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(translatedText);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSpeak = () => {
    if (!translatedText) return;
    const utterance = new SpeechSynthesisUtterance(translatedText);
    utterance.lang = targetLang;
    window.speechSynthesis.speak(utterance);
  };

  const loadFromHistory = (item: HistoryItem) => {
    setSourceText(item.sourceText);
    setSourceLang(item.sourceLang);
    setTargetLang(item.targetLang);
    setTranslatedText(item.translatedText);
    setShowHistory(false);
  };

  const clearHistory = () => {
    if (confirm('Clear all translation history?')) {
      setHistory([]);
    }
  };

  const getLanguageName = (code: string) => {
    return LANGUAGES.find(l => l.code === code)?.name || code;
  };

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-8 sm:px-6 lg:px-8 font-sans transition-colors duration-500 relative overflow-x-hidden">
      {/* Header */}
      <header className="max-w-5xl mx-auto mb-8 lg:mb-12 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-10 h-10 bg-neutral-900 rounded-xl flex items-center justify-center shadow-lg shadow-neutral-200">
            <Languages className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-900 leading-none">
              Linguist<span className="text-neutral-500">AI</span>
            </h1>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center justify-end gap-3 w-full sm:w-auto">
          <div className="hidden lg:flex items-center gap-3 px-3 py-1.5 rounded-full bg-neutral-100 border border-neutral-200">
             <div className="flex items-center gap-1.5 pr-3 border-r border-neutral-200">
                <Command className="w-3 h-3 text-neutral-400" />
                <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Alt+S Swap</span>
             </div>
             <div className="flex items-center gap-1.5 pl-1">
                <Command className="w-3 h-3 text-neutral-400" />
                <span className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Alt+T Auto</span>
             </div>
          </div>

          <div 
            className="flex flex-1 sm:flex-initial items-center justify-center gap-3 bg-white border border-neutral-200 rounded-xl px-4 py-2.5 shadow-sm hover:border-neutral-300 transition-colors cursor-pointer group"
            onClick={() => setAutoTranslate(!autoTranslate)}
            title="Toggle Auto Translate (Alt + T)"
          >
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full transition-all duration-500 ${autoTranslate ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-neutral-300'}`} />
              <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider group-hover:text-neutral-900 transition-colors">Auto</span>
            </div>
            <div 
              className={`w-8 h-4.5 rounded-full transition-colors relative pointer-events-none ${autoTranslate ? 'bg-neutral-900' : 'bg-neutral-200'}`}
              id="auto-translate-toggle"
            >
              <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all ${autoTranslate ? 'left-4' : 'left-0.5'}`} />
            </div>
          </div>

          <button 
            onClick={() => setShowHistory(true)}
            className="flex flex-1 sm:flex-initial items-center justify-center gap-2 px-5 py-2.5 bg-white border border-neutral-200 rounded-xl text-sm font-semibold text-neutral-600 hover:border-neutral-900 hover:text-neutral-900 transition-all shadow-sm"
            id="toggle-history-btn"
          >
            <HistoryIcon className="w-4 h-4" />
            <span className="inline">History</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 items-start">
          
          {/* Source Panel */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-3 group"
          >
            <div className="flex flex-col gap-2 px-2 h-auto lg:h-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center justify-between lg:justify-start gap-4">
                <div className="flex items-center gap-3">
                  <select 
                    value={sourceLang}
                    onChange={(e) => setSourceLang(e.target.value)}
                    className="text-sm font-bold text-neutral-500 bg-transparent border-none focus:ring-0 cursor-pointer hover:text-neutral-900 transition-colors appearance-none"
                    id="source-language-select"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name}
                      </option>
                    ))}
                  </select>

                  <AnimatePresence>
                    {sourceLang === 'auto' && detectedLang && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, x: -10 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.9, x: -10 }}
                        className="group relative flex items-center gap-1.5 px-2 py-1 bg-neutral-900 rounded-lg shadow-lg shadow-neutral-200 cursor-help"
                        id="detected-language-badge"
                      >
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                          {detectedLang}
                        </span>
                        
                        {/* Tooltip */}
                        <div className="absolute left-1/2 -bottom-1 translate-y-full -translate-x-1/2 pt-2 opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-10">
                          <div className="bg-neutral-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap shadow-xl flex flex-col gap-1 border border-neutral-800">
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                              Detected: {getLanguageName(detectedLang)}
                            </div>
                            {confidenceScore !== null && (
                              <div className="flex items-center gap-2 pl-3.5 text-neutral-400">
                                Confidence: {Math.round(confidenceScore * 100)}%
                              </div>
                            )}
                          </div>
                          {/* Triangle */}
                          <div className="absolute top-1 left-1/2 -translate-x-1/2 border-8 border-transparent border-b-neutral-900" />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button 
                    onClick={toggleFavorite}
                    className={`p-1.5 rounded-lg transition-all ${isCurrentPairFavorite ? 'text-amber-500 bg-amber-50' : 'text-neutral-300 hover:text-neutral-500 hover:bg-neutral-50'}`}
                    title={isCurrentPairFavorite ? "Remove favorite pair" : "Save as favorite pair"}
                    id="toggle-favorite-btn"
                  >
                    <Star className={`w-3.5 h-3.5 ${isCurrentPairFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <div className="text-[10px] lg:hidden uppercase font-bold text-neutral-300 tracking-[0.2em]">Input</div>
              </div>
              
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full lg:max-w-[200px] pb-1 lg:pb-0">
                {favorites.map((fav, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setSourceLang(fav.source);
                      setTargetLang(fav.target);
                    }}
                    className={`whitespace-nowrap flex-shrink-0 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-tight transition-all ${
                      sourceLang === fav.source && targetLang === fav.target
                        ? 'bg-neutral-900 text-white shadow-sm'
                        : 'bg-neutral-100 text-neutral-400 hover:bg-neutral-200'
                    }`}
                  >
                    {fav.source} → {fav.target}
                  </button>
                ))}
              </div>
              <div className="hidden lg:block text-[10px] uppercase font-bold text-neutral-300 tracking-[0.2em] ml-2">Input</div>
            </div>

            <div className="relative bg-white rounded-3xl border border-neutral-200 shadow-[0_4px_20px_rgba(0,0,0,0.02)] focus-within:shadow-[0_8px_30px_rgba(0,0,0,0.06)] focus-within:border-neutral-900/10 transition-all overflow-hidden min-h-[300px]">
               <textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleTranslate(true);
                  }
                }}
                placeholder="Paste or type text..."
                className="w-full h-[280px] p-6 lg:p-8 text-xl text-neutral-800 placeholder:text-neutral-300 focus:outline-none resize-none bg-transparent"
                spellCheck="false"
                id="source-text-area"
              />
              <div className="absolute left-6 bottom-6 flex items-center gap-2">
                 <button 
                  onClick={() => handleTranslate(true)}
                  disabled={isTranslating || !sourceText.trim()}
                  className="flex items-center gap-2 px-6 py-2.5 bg-neutral-900 text-white rounded-xl text-xs font-bold hover:bg-neutral-800 transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:scale-100"
                  id="manual-translate-btn"
                >
                  <Sparkles className="w-4 h-4" /> Translate
                </button>
              </div>
              <div className="absolute right-4 bottom-4 flex items-center gap-3">
                {sourceText && (
                  <button 
                    onClick={() => setSourceText('')}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-neutral-50 text-neutral-400 hover:text-neutral-900 transition-colors"
                    title="Clear"
                    id="clear-source-btn"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <div className="text-[10px] font-mono font-bold text-neutral-300 bg-neutral-50 px-2 py-1 rounded">
                  {sourceText.length}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Controls */}
          <div className="flex lg:flex-col items-center justify-center gap-4 py-2 lg:pt-36">
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSwap}
              className="w-12 h-12 rounded-full border border-neutral-200 bg-white flex items-center justify-center hover:bg-neutral-900 hover:border-neutral-900 hover:text-white transition-all shadow-md"
              title="Swap Languages"
              id="swap-languages-btn"
            >
              <ArrowRightLeft className="w-5 h-5 flex-shrink-0" />
            </motion.button>
          </div>

          {/* Target Panel */}
          <motion.div 
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ delay: 0.1 }}
             className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between px-2">
              <select 
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="text-sm font-bold text-neutral-500 bg-transparent border-none focus:ring-0 cursor-pointer hover:text-neutral-900 transition-colors appearance-none"
                id="target-language-select"
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </select>
              <div className="text-[10px] uppercase font-bold text-neutral-300 tracking-[0.2em]">Output</div>
            </div>

            <div className={`relative rounded-3xl border transition-all min-h-[200px] lg:min-h-[300px] flex flex-col ${
              isTranslating 
                ? 'bg-neutral-100/50 border-neutral-200' 
                : 'bg-white border-neutral-200 shadow-[0_4px_20px_rgba(0,0,0,0.02)]'
            }`}>
              <div className="flex-1 p-6 lg:p-8 relative min-h-[150px]">
                <AnimatePresence mode="wait">
                  {isTranslating ? (
                    <motion.div 
                      key="loader"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                    >
                      <Loader2 className="w-8 h-8 text-neutral-900 animate-spin" />
                      <span className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Translating</span>
                    </motion.div>
                  ) : translatedText ? (
                    <motion.div 
                      key="text"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-6"
                    >
                      <p className="text-xl text-neutral-900 font-medium leading-relaxed" id="translated-text-display">
                        {translatedText}
                      </p>
                      {pronunciation && (
                        <div className="flex items-center gap-2 p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                           <Volume2 className="w-4 h-4 text-neutral-400" />
                           <p className="text-sm font-mono text-neutral-500">
                            {pronunciation}
                          </p>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <div key="empty" className="h-full flex flex-col items-center justify-center gap-4 text-center">
                      <div className="w-12 h-12 bg-neutral-50 rounded-2xl flex items-center justify-center">
                        <Languages className="w-6 h-6 text-neutral-200" />
                      </div>
                      <p className="text-neutral-300 text-sm font-medium max-w-[200px]">
                        Start typing to see your translation here
                      </p>
                    </div>
                  )}
                </AnimatePresence>
              </div>

              {translatedText && !isTranslating && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-between p-5 lg:px-8 lg:pb-8"
                >
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={handleSpeak}
                      className="p-3 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-50 rounded-xl transition-all"
                      title="Read Aloud"
                      id="speak-btn"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <button 
                    onClick={copyToClipboard}
                    className="flex items-center gap-2 px-6 py-2.5 bg-neutral-900 text-white rounded-xl text-xs font-bold hover:bg-neutral-800 transition-all shadow-xl shadow-neutral-200 active:scale-95"
                    id="copy-btn"
                  >
                    {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {isCopied ? 'Copied' : 'Copy Result'}
                  </button>
                </motion.div>
              )}
            </div>
            
            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-red-50 p-3 rounded-2xl border border-red-100 mt-2"
              >
                <p className="text-xs font-semibold text-red-600 flex items-center gap-2">
                  <X className="w-3.5 h-3.5" /> {error}
                </p>
              </motion.div>
            )}
          </motion.div>

        </div>


      </main>

      {/* History Sidebar */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               onClick={() => setShowHistory(false)}
               className="fixed inset-0 bg-neutral-900/10 backdrop-blur-sm z-40"
            />
            <motion.aside 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-screen w-full sm:w-[400px] bg-white shadow-2xl z-50 flex flex-col"
            >
              <div className="p-6 border-b border-neutral-100 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-display font-bold text-neutral-900">Translation History</h2>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">{history.length} Saved Entries</p>
                </div>
                <button 
                  onClick={() => setShowHistory(false)}
                  className="p-2 hover:bg-neutral-50 rounded-xl transition-colors"
                >
                  <X className="w-5 h-5 text-neutral-400" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {history.map((item) => (
                  <motion.div 
                    layout
                    key={item.id}
                    className="p-5 rounded-2xl border border-neutral-100 hover:border-neutral-900/10 transition-all group relative bg-neutral-50/50"
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">{item.sourceLang}</span>
                      <ArrowRightLeft className="w-3 h-3 text-neutral-300" />
                      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">{item.targetLang}</span>
                    </div>
                    <p className="text-sm font-semibold text-neutral-900 line-clamp-2">{item.sourceText}</p>
                    <p className="text-sm text-neutral-500 mt-1 line-clamp-2">{item.translatedText}</p>
                    
                    <div className="flex items-center gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => loadFromHistory(item)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" /> Load
                      </button>
                    </div>
                  </motion.div>
                ))}
                
                {history.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-center py-20 gap-4">
                    <div className="w-16 h-16 bg-neutral-50 rounded-3xl flex items-center justify-center">
                      <HistoryIcon className="w-8 h-8 text-neutral-200" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-neutral-900 font-bold">No history yet</p>
                      <p className="text-sm text-neutral-400 px-10">Translations will appear here once you start using the tool.</p>
                    </div>
                  </div>
                )}
              </div>

              {history.length > 0 && (
                <div className="p-6 border-t border-neutral-100">
                  <button 
                    onClick={clearHistory}
                    className="w-full flex items-center justify-center gap-2 py-3 border border-red-100 text-red-500 rounded-xl text-sm font-bold hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" /> Clear All History
                  </button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>


    </div>
  );
}
