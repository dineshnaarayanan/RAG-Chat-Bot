import React, { useState, useRef } from 'react';
import { Upload, FileText, Trash2, Calendar, BookOpen, User, Sparkles, Presentation, Layers, ArrowRight, Eye, RefreshCw, X } from 'lucide-react';

export default function Dashboard({ papers, loading, onUploadSuccess, onDeletePaper, onViewPaperDetails, API_BASE_URL }) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState({ type: '', message: '' });
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setUploadStatus({ type: 'error', message: 'Only PDF files are supported.' });
      return;
    }

    setUploading(true);
    setUploadStatus({ type: 'info', message: 'Uploading and parsing PDF. Generating embeddings and summaries (this may take up to a minute)...' });

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/papers/upload`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (response.ok) {
        if (data.status === 'exists') {
          setUploadStatus({ type: 'warning', message: data.message });
        } else {
          setUploadStatus({ type: 'success', message: data.message });
        }
        onUploadSuccess();
      } else {
        setUploadStatus({ type: 'error', message: data.detail || 'Failed to upload paper.' });
      }
    } catch (error) {
      setUploadStatus({ type: 'error', message: 'Network error occurred while uploading.' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="glass-panel p-8 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-brand-500 rounded-full filter blur-[120px] opacity-10 pointer-events-none"></div>
        <div className="space-y-2 max-w-xl z-10">
          <h1 className="text-3xl font-bold tracking-tight text-white title-font flex items-center gap-2">
            RAG Chat Bot <Sparkles className="w-6 h-6 text-brand-400 animate-pulse" />
          </h1>
          <p className="text-slate-400 text-sm md:text-base leading-relaxed">
            Upload scientific papers, extract technical methodologies, run semantic vector searches, compare multiple works, and generate presentations instantly using advanced generative AI.
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5 glass-panel-hover">
          <div className="p-4 bg-brand-500/10 text-brand-400 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Total Indexed Papers</p>
            <p className="text-2xl font-bold text-white mt-1">{papers.length}</p>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5 glass-panel-hover">
          <div className="p-4 bg-purple-500/10 text-purple-400 rounded-xl">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Llama-3.3 Reasoning Model</p>
            <p className="text-2xl font-bold text-white mt-1">Active (Groq)</p>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5 glass-panel-hover">
          <div className="p-4 bg-emerald-500/10 text-emerald-400 rounded-xl">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Local Vector Embedding</p>
            <p className="text-2xl font-bold text-white mt-1">all-MiniLM-L6</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Upload & Paper List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Upload Column */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h2 className="text-lg font-semibold text-white title-font">Upload Research Paper</h2>
            <p className="text-xs text-slate-400 leading-normal">
              Supported format: PDF. The PDF is analyzed locally, and text blocks are sent to the LLM for metadata, keyword extraction, and summarization.
            </p>

            <form 
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current.click()}
              className={`border border-dashed rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all ${
                dragActive 
                  ? "border-brand-400 bg-brand-500/5" 
                  : "border-slate-700 bg-slate-900/30 hover:border-slate-600 hover:bg-slate-900/50"
              }`}
            >
              <input 
                ref={fileInputRef}
                type="file" 
                className="hidden" 
                accept=".pdf" 
                onChange={handleFileChange}
                disabled={uploading}
              />
              {uploading ? (
                <RefreshCw className="w-10 h-10 text-brand-400 animate-spin mb-4" />
              ) : (
                <Upload className="w-10 h-10 text-slate-500 mb-4 hover:text-brand-400 transition-colors" />
              )}
              <p className="text-sm text-slate-300 font-medium text-center">
                {uploading ? "Analyzing Document..." : "Drag & drop PDF here"}
              </p>
              <p className="text-xs text-slate-500 mt-2 text-center">
                or click to browse from files
              </p>
            </form>

            {uploadStatus.message && (
              <div className={`p-4 rounded-xl text-xs leading-relaxed ${
                uploadStatus.type === 'error' ? 'bg-red-500/10 border border-red-500/20 text-red-400' :
                uploadStatus.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' :
                uploadStatus.type === 'warning' ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400' :
                'bg-blue-500/10 border border-blue-500/20 text-brand-300'
              }`}>
                <p className="font-semibold capitalize mb-1">{uploadStatus.type}</p>
                <p>{uploadStatus.message}</p>
              </div>
            )}
          </div>
        </div>

        {/* Paper List Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h2 className="text-lg font-semibold text-white title-font">Indexed Research Library</h2>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-500">
                <RefreshCw className="w-8 h-8 animate-spin mb-3 text-brand-400" />
                <p className="text-sm">Loading research library...</p>
              </div>
            ) : papers.length === 0 ? (
              <div className="py-16 text-center border border-slate-800 rounded-xl bg-slate-900/10">
                <FileText className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                <p className="text-slate-400 text-sm">No research papers in your library yet.</p>
                <p className="text-slate-600 text-xs mt-2">Upload your first PDF to begin semantic analysis.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 max-h-[450px] overflow-y-auto pr-1">
                {papers.map((paper) => (
                  <div key={paper.id} className="py-4 flex items-start justify-between gap-4 group">
                    <div className="space-y-1 flex-1">
                      <h3 className="text-sm md:text-base font-semibold text-white group-hover:text-brand-300 transition-colors line-clamp-1">
                        {paper.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5" />
                          {paper.authors ? paper.authors.split(',')[0] + ' et al.' : 'Unknown Authors'}
                        </span>
                        {paper.publication_year && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {paper.publication_year}
                          </span>
                        )}
                        {paper.journal && paper.journal !== 'Unknown Journal' && (
                          <span className="flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            {paper.journal}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => onViewPaperDetails(paper.id)}
                        className="p-2 bg-slate-800/40 hover:bg-brand-500/10 text-slate-400 hover:text-brand-400 rounded-lg transition-all"
                        title="View Paper details and presentation slides"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => onDeletePaper(paper.id)}
                        className="p-2 bg-slate-800/40 hover:bg-red-500/10 text-slate-400 hover:text-red-400 rounded-lg transition-all"
                        title="Delete Paper"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
