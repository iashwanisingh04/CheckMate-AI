import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, TrendingUp, Shield, Zap } from 'lucide-react';
import AnalysisForm from '@/components/AnalysisForm';
import ResultCard from '@/components/ResultCard';
import { analyzeApi } from '@/services/api';
import type { AnalyzeRequest, AnalyzeResponse } from '@/types/api';
import toast from 'react-hot-toast';

const STATS = [
  { icon: Zap,       label: 'Confidence Scoring',   desc: 'Entropy-based uncertainty estimation' },
  { icon: Shield,    label: 'RAG Verification',      desc: 'FAISS semantic document retrieval'    },
  { icon: TrendingUp,label: 'Claim Detection',       desc: 'Factual claim extraction & grounding' },
];

export default function Dashboard() {
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAnalyze = async (data: AnalyzeRequest) => {
    setIsLoading(true);
    setResult(null);
    try {
      const res = await analyzeApi.analyze(data);
      setResult(res);
      toast.success('Analysis complete!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Analysis failed';
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-900 bg-grid pt-16">
      {/* Hero section */}
      <div className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="absolute inset-0 bg-gradient-radial from-primary-900/20 via-transparent to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 relative">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center space-y-4 mb-10"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary-500/30 bg-primary-500/10 text-xs font-medium text-primary-300 mb-2">
              <Sparkles size={12} />
              Powered by LangChain · FAISS · GPT-4o
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-white leading-tight text-balance">
              Hallucination Detection in{' '}
              <span className="gradient-text">Large Language Models</span>
            </h1>
            <p className="text-gray-400 max-w-2xl mx-auto text-base leading-relaxed">
              Detect AI-generated misinformation with confidence scoring and
              retrieval-augmented verification against a curated knowledge base.
            </p>
          </motion.div>

          {/* Feature pills */}
          <div className="flex justify-center gap-4 flex-wrap">
            {STATS.map(({ icon: Icon, label, desc }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl glass border border-white/10"
              >
                <Icon size={15} className="text-primary-400" />
                <div>
                  <p className="text-xs font-semibold text-white">{label}</p>
                  <p className="text-[10px] text-gray-500">{desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          {/* Form */}
          <div className="lg:sticky lg:top-24">
            <AnalysisForm onSubmit={handleAnalyze} isLoading={isLoading} />
          </div>

          {/* Results */}
          <div>
            <AnimatePresence mode="wait">
              {isLoading && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="card p-10 flex flex-col items-center gap-6 relative overflow-hidden"
                >
                  <div className="scan-line" />
                  <div className="relative w-16 h-16">
                    <div className="spinner w-16 h-16 border-4" />
                    <div className="absolute inset-3 rounded-full border-2 border-primary-400/30 border-t-primary-400 animate-spin-slow" />
                  </div>
                  <div className="text-center">
                    <p className="text-base font-semibold text-white">Analyzing Response…</p>
                    <p className="text-sm text-gray-400 mt-1">
                      Running confidence scoring and RAG verification
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {['Extracting claims', 'Scoring confidence', 'Querying FAISS', 'Computing verdict'].map((step, i) => (
                      <motion.div
                        key={step}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 0.5] }}
                        transition={{ delay: i * 0.6, repeat: Infinity, duration: 1.2 }}
                        className="text-xs px-2 py-1 rounded-full bg-primary-500/15 text-primary-300 border border-primary-500/20"
                      >
                        {step}
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {result && !isLoading && (
                <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <ResultCard result={result} />
                </motion.div>
              )}

              {!result && !isLoading && (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="card p-10 text-center space-y-4"
                >
                  <div className="w-16 h-16 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center mx-auto">
                    <Shield size={28} className="text-primary-400" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-white">Ready to Analyze</p>
                    <p className="text-sm text-gray-400 mt-1 max-w-xs mx-auto">
                      Enter a query and LLM response on the left, then click{' '}
                      <span className="text-primary-400">Detect Hallucinations</span>
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
