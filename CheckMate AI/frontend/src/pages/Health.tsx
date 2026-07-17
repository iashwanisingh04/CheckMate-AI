import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, CheckCircle2, XCircle, Server, Cpu, HardDrive, Wifi } from 'lucide-react';
import { healthApi } from '@/services/api';
import type { HealthResponse } from '@/types/api';
import toast from 'react-hot-toast';

interface StatusItem {
  label: string;
  value: string;
  icon: React.ElementType;
  ok: boolean;
}

export default function HealthPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const data = await healthApi.check();
      setHealth(data);
      setLastCheck(new Date());
    } catch {
      toast.error('Could not reach API server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const items: StatusItem[] = health
    ? [
        { label: 'API Server',     value: health.status,      icon: Server,    ok: health.status === 'healthy'  },
        { label: 'Database',       value: health.database,    icon: HardDrive, ok: health.database === 'ok'     },
        { label: 'FAISS Index',    value: health.faiss_index, icon: Cpu,       ok: health.faiss_index.startsWith('ok') },
        { label: 'LLM Provider',   value: health.llm_provider,icon: Wifi,      ok: !health.llm_provider.includes('not configured') },
      ]
    : [];

  return (
    <div className="min-h-screen bg-surface-900 bg-grid pt-20 pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/15 border border-blue-500/25">
              <Activity size={20} className="text-blue-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">System Health</h1>
              {lastCheck && (
                <p className="text-xs text-gray-500">
                  Last checked: {lastCheck.toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
          <button onClick={fetchHealth} disabled={loading} className="btn-ghost text-xs">
            {loading ? 'Checking…' : 'Re-check'}
          </button>
        </div>

        {/* Overall status */}
        {health && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`rounded-2xl border p-5 flex items-center gap-4 ${
              health.status === 'healthy'
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : 'bg-amber-500/10 border-amber-500/25'
            }`}
          >
            {health.status === 'healthy' ? (
              <CheckCircle2 size={32} className="text-emerald-400 shrink-0" />
            ) : (
              <XCircle size={32} className="text-amber-400 shrink-0" />
            )}
            <div>
              <p className="text-lg font-bold text-white capitalize">{health.status}</p>
              <p className="text-sm text-gray-400">
                Version {health.version} · {health.environment} environment
              </p>
            </div>
          </motion.div>
        )}

        {/* Component status cards */}
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="spinner w-10 h-10 border-4" />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {items.map(({ label, value, icon: Icon, ok }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="card p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`p-2 rounded-lg ${ok ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-red-500/10 border border-red-500/20'}`}>
                      <Icon size={15} className={ok ? 'text-emerald-400' : 'text-red-400'} />
                    </div>
                    <span className="text-sm font-semibold text-white">{label}</span>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ok ? 'text-emerald-400 bg-emerald-500/10' : 'text-red-400 bg-red-500/10'}`}>
                    {ok ? 'OK' : 'ISSUE'}
                  </span>
                </div>
                <p className="text-xs text-gray-400 font-mono bg-surface-900/60 rounded-lg px-3 py-2">
                  {value}
                </p>
              </motion.div>
            ))}
          </div>
        )}

        {/* API Endpoints reference */}
        <div className="card p-5 space-y-3">
          <h3 className="section-title">API Reference</h3>
          {[
            { method: 'POST', path: '/api/v1/analyze/', desc: 'Run hallucination analysis' },
            { method: 'GET',  path: '/api/v1/history/', desc: 'List analysis history' },
            { method: 'GET',  path: '/api/v1/history/stats/summary', desc: 'Aggregated statistics' },
            { method: 'GET',  path: '/api/v1/knowledge-base/', desc: 'List KB documents' },
            { method: 'POST', path: '/api/v1/knowledge-base/', desc: 'Add document to KB' },
            { method: 'POST', path: '/api/v1/knowledge-base/upload', desc: 'Upload file to KB' },
            { method: 'GET',  path: '/api/v1/health/', desc: 'Health check' },
            { method: 'GET',  path: '/docs', desc: 'Interactive Swagger UI' },
          ].map(({ method, path, desc }) => (
            <div key={path} className="flex items-center gap-3 py-2 border-b border-white/[0.05] last:border-0">
              <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded font-mono ${
                method === 'GET'  ? 'bg-blue-500/20 text-blue-400' :
                method === 'POST' ? 'bg-emerald-500/20 text-emerald-400' :
                                    'bg-red-500/20 text-red-400'
              }`}>
                {method}
              </span>
              <code className="text-xs text-gray-300 flex-1">{path}</code>
              <span className="text-xs text-gray-500 hidden sm:block">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
