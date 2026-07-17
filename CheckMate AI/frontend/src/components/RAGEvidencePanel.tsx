import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, ChevronDown, ChevronUp, ExternalLink, CheckCircle, XCircle } from 'lucide-react';
import clsx from 'clsx';
import type { EvidenceItem } from '@/types/api';

interface Props {
  evidence: EvidenceItem[];
  ragVerified: boolean | null;
  ragSimilarityScore: number | null;
}

export default function RAGEvidencePanel({ evidence, ragVerified, ragSimilarityScore }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!evidence || evidence.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-surface-800/50 p-4 text-center">
        <BookOpen size={20} className="text-gray-500 mx-auto mb-2" />
        <p className="text-sm text-gray-500">No matching evidence found in knowledge base</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Summary bar */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-surface-700/60 border border-white/[0.06]">
        <div className="flex items-center gap-2">
          {ragVerified ? (
            <CheckCircle size={16} className="text-emerald-400" />
          ) : (
            <XCircle size={16} className="text-red-400" />
          )}
          <span className="text-sm font-medium text-gray-300">
            {ragVerified ? 'RAG Verified' : 'Low Grounding'}
          </span>
        </div>
        {ragSimilarityScore != null && (
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-24 rounded-full bg-surface-600 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${ragSimilarityScore * 100}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className={clsx('h-full rounded-full', ragVerified ? 'bg-emerald-500' : 'bg-amber-500')}
              />
            </div>
            <span className="text-xs font-mono text-gray-400">
              {(ragSimilarityScore * 100).toFixed(0)}%
            </span>
          </div>
        )}
      </div>

      {/* Evidence items */}
      {evidence.map((item, idx) => (
        <motion.div
          key={item.document_id + idx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.05 }}
          className={clsx(
            'rounded-xl border overflow-hidden transition-colors',
            item.supports_response
              ? 'border-emerald-500/20 bg-emerald-500/5'
              : 'border-red-500/20 bg-red-500/5'
          )}
        >
          <button
            type="button"
            onClick={() => setExpanded(expanded === item.document_id + idx ? null : item.document_id + idx)}
            className="w-full flex items-start gap-3 p-3 text-left hover:bg-white/5 transition-colors"
          >
            <div className={clsx('shrink-0 w-1.5 h-1.5 rounded-full mt-1.5',
              item.supports_response ? 'bg-emerald-400' : 'bg-red-400'
            )} />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-200 truncate">{item.document_title}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Similarity: {(item.similarity_score * 100).toFixed(1)}%
                {' · '}
                {item.supports_response ? (
                  <span className="text-emerald-400">Supports response</span>
                ) : (
                  <span className="text-red-400">May contradict</span>
                )}
              </p>
            </div>

            {expanded === item.document_id + idx
              ? <ChevronUp size={14} className="text-gray-500 shrink-0" />
              : <ChevronDown size={14} className="text-gray-500 shrink-0" />
            }
          </button>

          <AnimatePresence>
            {expanded === item.document_id + idx && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-3 pt-0">
                  <div className="glow-divider mb-3" />
                  <p className="text-sm text-gray-300 leading-relaxed font-mono text-xs bg-surface-900/60 rounded-lg p-3">
                    "{item.snippet}"
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ))}
    </div>
  );
}
