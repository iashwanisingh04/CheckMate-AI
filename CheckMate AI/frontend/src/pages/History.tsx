import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { History, Filter, Trash2, BarChart3, RefreshCw, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { historyApi } from '@/services/api';
import type { AnalysisSummary, AnalysisListResponse, StatsResponse, RiskLevel } from '@/types/api';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from 'recharts';

const RISK_COLORS: Record<RiskLevel, string> = {
  LOW:    '#10b981',
  MEDIUM: '#f59e0b',
  HIGH:   '#ef4444',
};

export default function HistoryPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<AnalysisListResponse | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [risk, setRisk] = useState<RiskLevel | ''>('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [history, statsData] = await Promise.all([
        historyApi.listHistory({ page, page_size: 15, risk: risk || undefined }),
        historyApi.getStats(),
      ]);
      setData(history);
      setStats(statsData);
    } catch {
      toast.error('Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [page, risk]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDelete = async (id: string) => {
    try {
      await historyApi.deleteAnalysis(id);
      toast.success('Analysis deleted');
      fetchData();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const pieData = stats
    ? Object.entries(stats.risk_distribution).map(([name, value]) => ({ name, value }))
    : [];

  return (
    <div className="min-h-screen bg-surface-900 bg-grid pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary-600/20 border border-primary-500/30">
              <History size={20} className="text-primary-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Analysis History</h1>
              <p className="text-sm text-gray-400">
                {stats?.total_analyses ?? 0} total analyses
              </p>
            </div>
          </div>
          <button onClick={fetchData} className="btn-ghost gap-1.5 text-xs">
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Analyses',    value: stats.total_analyses,                          sub: 'All time'                },
              { label: 'Hallucinations',    value: stats.hallucinations_detected,                 sub: `${(stats.hallucination_rate * 100).toFixed(1)}% rate` },
              { label: 'Avg Confidence',    value: `${(stats.avg_confidence_score * 100).toFixed(0)}%`, sub: 'Average score'     },
              { label: 'KB Documents',      value: stats.knowledge_base_documents,                sub: 'In knowledge base'       },
            ].map(({ label, value, sub }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="card p-4 text-center"
              >
                <p className="section-title mb-1">{label}</p>
                <p className="text-2xl font-black text-white font-mono">{value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
              </motion.div>
            ))}
          </div>
        )}

        {/* Charts */}
        {stats && pieData.length > 0 && (
          <div className="grid md:grid-cols-2 gap-4">
            <div className="card p-4">
              <h3 className="section-title mb-4">Risk Distribution</h3>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name as RiskLevel] ?? '#8b5cf6'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: '#12121a', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 8 }}
                    labelStyle={{ color: '#fff' }}
                    itemStyle={{ color: '#a78bfa' }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="card p-4">
              <h3 className="section-title mb-4">Risk Counts</h3>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={pieData} barSize={40}>
                  <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#12121a', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 8 }}
                    cursor={{ fill: 'rgba(139,92,246,0.05)' }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name as RiskLevel] ?? '#8b5cf6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Filter & Table */}
        <div className="card overflow-hidden">
          {/* Filter bar */}
          <div className="flex items-center gap-3 p-4 border-b border-white/[0.06]">
            <Filter size={14} className="text-gray-500" />
            <span className="text-xs text-gray-400">Filter by risk:</span>
            {(['', 'LOW', 'MEDIUM', 'HIGH'] as const).map((r) => (
              <button
                key={r || 'ALL'}
                onClick={() => { setRisk(r); setPage(1); }}
                className={clsx(
                  'text-xs px-2.5 py-1 rounded-full transition-colors',
                  risk === r
                    ? 'bg-primary-600/20 text-primary-300 border border-primary-500/30'
                    : 'text-gray-400 hover:text-gray-200 border border-white/10 hover:border-white/20'
                )}
              >
                {r || 'ALL'}
              </button>
            ))}
          </div>

          {/* Table */}
          {loading ? (
            <div className="p-12 flex justify-center">
              <div className="spinner w-8 h-8" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.06] text-left">
                    {['Query', 'Risk', 'Confidence', 'Model', 'Time', 'Date', ''].map((h) => (
                      <th key={h} className="px-4 py-3 section-title">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((item: AnalysisSummary, i: number) => (
                    <motion.tr
                      key={item.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                      onClick={() => navigate(`/?view=${item.id}`)}
                      className="border-b border-white/[0.04] hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-gray-200 truncate">{item.user_query}</p>
                        {item.is_hallucination && (
                          <span className="text-[10px] text-red-400 font-medium">● Hallucination</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={clsx('badge', {
                          'badge-low':    item.hallucination_risk === 'LOW',
                          'badge-medium': item.hallucination_risk === 'MEDIUM',
                          'badge-high':   item.hallucination_risk === 'HIGH',
                        })}>
                          <span className={clsx('risk-dot', item.hallucination_risk.toLowerCase())} />
                          {item.hallucination_risk}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-300">
                        {(item.confidence_score * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{item.model_used ?? '—'}</td>
                      <td className="px-4 py-3 font-mono text-gray-400 text-xs">
                        {item.processing_time_ms ? `${item.processing_time_ms}ms` : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                          className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>

              {data && data.items.length === 0 && (
                <div className="p-12 text-center">
                  <TrendingUp size={28} className="text-gray-600 mx-auto mb-3" />
                  <p className="text-gray-400">No analyses yet. Run your first analysis!</p>
                </div>
              )}
            </div>
          )}

          {/* Pagination */}
          {data && data.pages > 1 && (
            <div className="flex items-center justify-center gap-2 p-4 border-t border-white/[0.06]">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={clsx(
                    'w-8 h-8 rounded-lg text-xs font-medium transition-colors',
                    page === p
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-400 hover:text-white hover:bg-white/10'
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
