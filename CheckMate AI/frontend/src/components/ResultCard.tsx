import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, CheckCircle, AlertCircle,
  Clock, Cpu, ThumbsUp, ThumbsDown, ChevronDown, ChevronUp,
} from 'lucide-react';
import clsx from 'clsx';
import ConfidenceMeter from './ConfidenceMeter';
import RAGEvidencePanel from './RAGEvidencePanel';
import type { AnalyzeResponse, ClaimItem } from '@/types/api';
import { historyApi } from '@/services/api';
import toast from 'react-hot-toast';

interface Props {
  result: AnalyzeResponse;
}

const RISK_CONFIG = {
  LOW:    { icon: CheckCircle,  bg: 'bg-emerald-500/10', border: 'border-emerald-500/25', text: 'text-emerald-400', label: 'LOW RISK'    },
  MEDIUM: { icon: AlertCircle,  bg: 'bg-amber-500/10',   border: 'border-amber-500/25',   text: 'text-amber-400',   label: 'MEDIUM RISK'  },
  HIGH:   { icon: AlertTriangle,bg: 'bg-red-500/10',     border: 'border-red-500/25',     text: 'text-red-400',     label: 'HIGH RISK'    },
};

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  SUPPORTED:    { label: '✓ Supported',    color: 'text-emerald-400' },
  CONTRADICTED: { label: '✗ Contradicted', color: 'text-red-400'     },
  UNVERIFIED:   { label: '? Unverified',   color: 'text-gray-400'    },
};

export default function ResultCard({ result }: Props) {
  const [showClaims, setShowClaims] = useState(false);
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const risk = RISK_CONFIG[result.hallucination_risk as keyof typeof RISK_CONFIG];
  const RiskIcon = risk.icon;

  const handleFeedback = async (isCorrect: boolean) => {
    setFeedback(isCorrect);
    try {
      await historyApi.submitFeedback({ analysis_id: result.id, is_correct: isCorrect });
      toast.success('Thank you for your feedback!');
    } catch {
      toast.error('Failed to submit feedback');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="space-y-4"
    >
      {/* ── Verdict Banner ───────────────────────────────────────────── */}
      <div className={clsx('rounded-2xl border p-5', risk.bg, risk.border)}>
        <div className="flex items-start gap-4">
          <div className={clsx('p-2.5 rounded-xl', risk.bg, 'border', risk.border)}>
            <RiskIcon size={22} className={risk.text} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={clsx('text-xs font-bold tracking-widest uppercase', risk.text)}>
                {risk.label}
              </span>
              {result.is_hallucination && (
                <span className="badge-high text-xs">Hallucination Detected</span>
              )}
            </div>
            <p className="text-gray-200 text-sm mt-2 leading-relaxed">{result.explanation}</p>
          </div>
        </div>
      </div>

      {/* ── Metrics Row ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Confidence', value: `${(result.confidence_score * 100).toFixed(0)}%`, sub: result.confidence_label },
          { label: 'Entropy', value: result.entropy_score != null ? result.entropy_score.toFixed(3) : '—', sub: 'Uncertainty' },
          { label: 'RAG Similarity', value: result.rag_similarity_score != null ? `${(result.rag_similarity_score * 100).toFixed(0)}%` : '—', sub: result.rag_verified ? 'Verified' : 'Not Verified' },
          { label: 'Process Time', value: result.processing_time_ms ? `${result.processing_time_ms}ms` : '—', sub: result.model_used ?? 'LLM' },
        ].map(({ label, value, sub }) => (
          <div key={label} className="card p-3 text-center">
            <p className="section-title mb-1">{label}</p>
            <p className="text-xl font-bold text-white font-mono">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* ── Main Content Grid ────────────────────────────────────────── */}
      <div className="grid md:grid-cols-3 gap-4">

        {/* Confidence Meter */}
        <div className="card p-5 flex flex-col items-center justify-center gap-4">
          <ConfidenceMeter
            score={result.confidence_score}
            label={result.confidence_label}
            size="md"
          />
          <div className="text-center">
            <p className="section-title">Hallucination Risk</p>
            <span className={clsx('text-sm font-bold', risk.text)}>{result.hallucination_risk}</span>
          </div>
        </div>

        {/* RAG Evidence (spans 2 cols) */}
        <div className="card p-5 md:col-span-2 space-y-3">
          <h3 className="section-title flex items-center gap-2">
            RAG Verification Evidence
            {result.rag_verified === true && (
              <span className="badge-low">Grounded</span>
            )}
            {result.rag_verified === false && (
              <span className="badge-high">Low Grounding</span>
            )}
          </h3>
          <RAGEvidencePanel
            evidence={result.supporting_evidence ?? []}
            ragVerified={result.rag_verified}
            ragSimilarityScore={result.rag_similarity_score}
          />
        </div>
      </div>

      {/* ── Detected Claims ──────────────────────────────────────────── */}
      {result.detected_claims && result.detected_claims.length > 0 && (
        <div className="card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowClaims((v) => !v)}
            className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors"
          >
            <span className="section-title">
              Detected Claims ({result.detected_claims.length})
            </span>
            {showClaims ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
          </button>

          {showClaims && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="px-4 pb-4 space-y-2"
            >
              {result.detected_claims.map((claim: ClaimItem, idx: number) => {
                const status = STATUS_MAP[claim.verification_status];
                return (
                  <div key={idx} className="flex items-start gap-3 p-2.5 rounded-lg bg-surface-700/50">
                    <span className={clsx('text-xs font-semibold shrink-0 mt-0.5', status.color)}>
                      {status.label}
                    </span>
                    <p className="text-sm text-gray-300">{claim.claim}</p>
                  </div>
                );
              })}
            </motion.div>
          )}
        </div>
      )}

      {/* ── Feedback ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 justify-end">
        <span className="text-xs text-gray-500">Was this analysis correct?</span>
        <button
          id="feedback-correct"
          type="button"
          onClick={() => handleFeedback(true)}
          disabled={feedback !== null}
          className={clsx(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
            feedback === true
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              : 'btn-ghost'
          )}
        >
          <ThumbsUp size={13} /> Yes
        </button>
        <button
          id="feedback-incorrect"
          type="button"
          onClick={() => handleFeedback(false)}
          disabled={feedback !== null}
          className={clsx(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
            feedback === false
              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
              : 'btn-ghost'
          )}
        >
          <ThumbsDown size={13} /> No
        </button>
      </div>
    </motion.div>
  );
}
