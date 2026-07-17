import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Database, Plus, Upload, Trash2, RefreshCw, FileText, CheckCircle2, Layers } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import clsx from 'clsx';
import { knowledgeBaseApi } from '@/services/api';
import type { KnowledgeDocument, KnowledgeDocumentCreate } from '@/types/api';
import toast from 'react-hot-toast';

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KnowledgeDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  // New doc form state
  const [formData, setFormData] = useState<KnowledgeDocumentCreate>({
    title: '', content: '', source: '', category: '',
  });

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await knowledgeBaseApi.listDocuments();
      setDocs(data.items);
      setTotal(data.total);
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.content.trim()) return;
    try {
      await knowledgeBaseApi.addDocument(formData);
      toast.success('Document added and indexed!');
      setShowForm(false);
      setFormData({ title: '', content: '', source: '', category: '' });
      fetchDocs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to add document');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await knowledgeBaseApi.deleteDocument(id);
      toast.success('Document deleted');
      fetchDocs();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const { total_chunks } = await knowledgeBaseApi.reindex();
      toast.success(`Reindexed! ${total_chunks} total chunks`);
      fetchDocs();
    } catch {
      toast.error('Reindex failed');
    } finally {
      setReindexing(false);
    }
  };

  // Dropzone for file upload
  const onDrop = useCallback(async (files: File[]) => {
    for (const file of files) {
      setUploading(true);
      try {
        await knowledgeBaseApi.uploadFile(file);
        toast.success(`"${file.name}" uploaded and indexed!`);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : `Failed to upload ${file.name}`);
      } finally {
        setUploading(false);
      }
    }
    fetchDocs();
  }, [fetchDocs]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/plain': ['.txt'], 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxSize: 10 * 1024 * 1024,
  });

  return (
    <div className="min-h-screen bg-surface-900 bg-grid pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/25">
              <Database size={20} className="text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Knowledge Base</h1>
              <p className="text-sm text-gray-400">{total} documents · FAISS indexed</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleReindex}
              disabled={reindexing}
              className="btn-ghost text-xs gap-1.5"
            >
              <RefreshCw size={13} className={reindexing ? 'animate-spin' : ''} />
              {reindexing ? 'Reindexing…' : 'Reindex All'}
            </button>
            <button
              onClick={() => setShowForm((v) => !v)}
              className="btn-primary text-xs gap-1.5"
            >
              <Plus size={13} />
              Add Document
            </button>
          </div>
        </div>

        {/* Add document form */}
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus size={15} className="text-primary-400" />
              Add New Document
            </h3>
            <form onSubmit={handleAddDoc} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="section-title">Title *</label>
                  <input
                    className="input"
                    placeholder="Document title"
                    value={formData.title}
                    onChange={(e) => setFormData((d) => ({ ...d, title: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="section-title">Category</label>
                  <input
                    className="input"
                    placeholder="e.g. Science, History"
                    value={formData.category}
                    onChange={(e) => setFormData((d) => ({ ...d, category: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="section-title">Source</label>
                <input
                  className="input"
                  placeholder="e.g. Wikipedia, Internal Docs"
                  value={formData.source}
                  onChange={(e) => setFormData((d) => ({ ...d, source: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="section-title">Content *</label>
                <textarea
                  className="textarea h-32"
                  placeholder="Paste document content here…"
                  value={formData.content}
                  onChange={(e) => setFormData((d) => ({ ...d, content: e.target.value }))}
                  required
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowForm(false)} className="btn-ghost text-xs">
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs">
                  Add & Index
                </button>
              </div>
            </form>
          </motion.div>
        )}

        {/* Drop zone */}
        <div
          {...getRootProps()}
          className={clsx(
            'rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all duration-200',
            isDragActive
              ? 'border-primary-500 bg-primary-500/10'
              : 'border-white/15 hover:border-primary-500/50 hover:bg-white/[0.02]'
          )}
        >
          <input {...getInputProps()} />
          <Upload size={24} className={clsx('mx-auto mb-3', isDragActive ? 'text-primary-400' : 'text-gray-500')} />
          <p className="text-sm font-medium text-gray-300">
            {uploading ? 'Uploading…' : isDragActive ? 'Drop files here' : 'Drag & drop files to upload'}
          </p>
          <p className="text-xs text-gray-500 mt-1">PDF, DOCX, TXT — max 10 MB</p>
        </div>

        {/* Documents grid */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="spinner w-8 h-8" />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc, i) => (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="card p-4 space-y-3 group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="p-2 rounded-lg bg-primary-500/10 border border-primary-500/20 shrink-0">
                    <FileText size={15} className="text-primary-400" />
                  </div>
                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white truncate">{doc.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{doc.content.slice(0, 120)}…</p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-white/[0.05]">
                  <div className="flex items-center gap-2">
                    {doc.category && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20">
                        {doc.category}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {doc.is_indexed ? (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 size={11} />
                        <Layers size={11} />
                        {doc.chunk_count} chunks
                      </span>
                    ) : (
                      <span className="text-gray-500">Not indexed</span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}

            {docs.length === 0 && (
              <div className="col-span-full card p-12 text-center">
                <Database size={28} className="text-gray-600 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">No documents yet. Add your first document or upload a file.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
