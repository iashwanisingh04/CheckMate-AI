import { useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Search, Loader2, ChevronDown, ChevronUp, Zap, Shield } from 'lucide-react';
import type { AnalyzeRequest } from '@/types/api';

interface Props {
  onSubmit: (data: AnalyzeRequest) => void;
  isLoading: boolean;
}

const EXAMPLE_PAIRS = [
  {
    label: 'Moon Landing',
    query: 'When was the first Moon landing?',
    response: 'The first crewed Moon landing was Apollo 11 on July 20, 1969.',
  },
  {
    label: 'Fabricated Fact',
    query: 'Who invented the telephone?',
    response: 'The telephone was invented by Thomas Edison in 1847, and he demonstrated it at the World Fair in Chicago.',
  },
  {
    label: 'Python History',
    query: 'When was Python first released?',
    response: 'Python was created by Guido van Rossum and first released in 1995.',
  },
];

export default function AnalysisForm({ onSubmit, isLoading }: Props) {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');
  const [context, setContext] = useState('');
  const [enableRag, setEnableRag] = useState(true);
  const [enableConfidence, setEnableConfidence] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || !response.trim()) return;
    onSubmit({
      user_query: query.trim(),
      llm_response: response.trim(),
      context: context.trim() || undefined,
      enable_rag: enableRag,
      enable_confidence: enableConfidence,
    });
  };

  const loadExample = (ex: typeof EXAMPLE_PAIRS[0]) => {
    setQuery(ex.query);
    setResponse(ex.response);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="card-glow p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Brain size={20} className="text-primary-400" />
            Hallucination Analysis
          </h2>
          <p className="text-sm text-gray-400 mt-0.5">
            Paste the LLM query and response to detect potential hallucinations
          </p>
        </div>

        {/* Quick examples */}
        <div className="flex gap-2 flex-wrap justify-end">
          {EXAMPLE_PAIRS.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => loadExample(ex)}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10
                         text-gray-400 hover:text-gray-200 transition-colors border border-white/10"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      <div className="glow-divider" />

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* User Query */}
        <div className="space-y-1.5">
          <label htmlFor="user-query" className="section-title">
            User Query / Prompt
          </label>
          <input
            id="user-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. When was the first Moon landing?"
            className="input"
            required
          />
        </div>

        {/* LLM Response */}
        <div className="space-y-1.5">
          <label htmlFor="llm-response" className="section-title">
            LLM-Generated Response
          </label>
          <textarea
            id="llm-response"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Paste the AI-generated response you want to analyze…"
            className="textarea h-28"
            required
          />
        </div>

        {/* Advanced Options */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200 transition-colors"
          >
            {showAdvanced ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Advanced Options
          </button>

          {showAdvanced && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-4 pl-4 border-l border-white/10"
            >
              {/* Optional context */}
              <div className="space-y-1.5">
                <label htmlFor="context" className="section-title">
                  Optional Context (for manual grounding)
                </label>
                <textarea
                  id="context"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder="Provide known factual context to help verify the response…"
                  className="textarea h-20"
                />
              </div>

              {/* Feature toggles */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div
                    role="checkbox"
                    aria-checked={enableConfidence}
                    onClick={() => setEnableConfidence((v) => !v)}
                    className={`w-9 h-5 rounded-full transition-colors cursor-pointer relative
                                ${enableConfidence ? 'bg-primary-600' : 'bg-surface-600'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform
                                    ${enableConfidence ? 'translate-x-4' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="flex items-center gap-1.5 text-sm text-gray-300">
                    <Zap size={13} className="text-primary-400" />
                    Confidence Scoring
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div
                    role="checkbox"
                    aria-checked={enableRag}
                    onClick={() => setEnableRag((v) => !v)}
                    className={`w-9 h-5 rounded-full transition-colors cursor-pointer relative
                                ${enableRag ? 'bg-primary-600' : 'bg-surface-600'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform
                                    ${enableRag ? 'translate-x-4' : 'translate-x-0.5'}`} />
                  </div>
                  <span className="flex items-center gap-1.5 text-sm text-gray-300">
                    <Shield size={13} className="text-emerald-400" />
                    RAG Verification
                  </span>
                </label>
              </div>
            </motion.div>
          )}
        </div>

        {/* Submit */}
        <button
          id="analyze-btn"
          type="submit"
          disabled={isLoading || !query.trim() || !response.trim()}
          className="btn-primary w-full justify-center py-3 text-base"
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Analyzing…
            </>
          ) : (
            <>
              <Search size={18} />
              Detect Hallucinations
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
