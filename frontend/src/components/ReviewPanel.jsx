import React, { useState, useEffect } from 'react';
import { Layers, FileText, Sparkles, RefreshCw, Plus, ChevronRight, BookOpen, AlertCircle, ArrowLeft } from 'lucide-react';

export default function ReviewPanel({ papers, API_BASE_URL }) {
  const [selectedPapers, setSelectedPapers] = useState([]);
  const [reviewTitle, setReviewTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // History State
  const [reviewsList, setReviewsList] = useState([]);
  const [activeReview, setActiveReview] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    fetchReviewsList();
  }, []);

  const fetchReviewsList = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/lit-reviews`);
      if (response.ok) {
        const data = await response.json();
        setReviewsList(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleTogglePaper = (paperId) => {
    setSelectedPapers(prev => 
      prev.includes(paperId) 
        ? prev.filter(id => id !== paperId) 
        : [...prev, paperId]
    );
  };

  const handleGenerateReview = async () => {
    if (selectedPapers.length === 0) {
      setError('Please select at least 1 paper to synthesize.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/lit-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: reviewTitle,
          paper_ids: selectedPapers
        })
      });

      if (response.ok) {
        const data = await response.json();
        setActiveReview(data);
        setReviewTitle('');
        setSelectedPapers([]);
        fetchReviewsList();
      } else {
        const err = await response.json();
        setError(err.detail || 'Failed to generate literature review.');
      }
    } catch (e) {
      setError('Could not establish connection to the backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewReviewDetails = async (reviewId) => {
    setLoadingDetails(true);
    try {
      const response = await fetch(`${API_BASE_URL}/lit-reviews/${reviewId}`);
      if (response.ok) {
        const data = await response.json();
        setActiveReview(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetails(false);
    }
  };

  if (activeReview) {
    const rc = activeReview.review_content || {};
    return (
      <div className="space-y-6">
        <button
          onClick={() => setActiveReview(null)}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Literature Review Hub
        </button>

        {/* Detailed Literature Review View */}
        <div className="glass-panel p-8 rounded-3xl space-y-8 relative overflow-hidden bg-slate-950/20">
          <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500 rounded-full filter blur-[120px] opacity-10 pointer-events-none"></div>
          
          <div className="space-y-2 pb-4 border-b border-slate-800">
            <span className="px-2.5 py-1 bg-purple-500/10 text-purple-400 text-xs rounded-full font-medium tracking-wide">
              Literature Review Synthesis
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white title-font mt-2">
              {activeReview.title}
            </h2>
            <p className="text-xs text-slate-500">
              Papers synthesized: {activeReview.papers_included?.length || 0} documents
            </p>
          </div>

          {/* Section: Existing Approaches */}
          <div className="space-y-3">
            <h3 className="text-base md:text-lg font-bold text-white title-font flex items-center gap-2">
              <Layers className="w-4.5 h-4.5 text-brand-400" /> 1. Overview of Existing Approaches
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line text-justify pl-1">
              {rc.existing_approaches || "No details extracted."}
            </p>
          </div>

          {/* Section: Comparative Analysis */}
          <div className="space-y-3">
            <h3 className="text-base md:text-lg font-bold text-white title-font flex items-center gap-2">
              <BookOpen className="w-4.5 h-4.5 text-purple-400" /> 2. Comparative Analysis & Synthesis
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line text-justify pl-1">
              {rc.comparative_analysis || "No details extracted."}
            </p>
          </div>

          {/* Section: Research Gaps */}
          <div className="space-y-3">
            <h3 className="text-base md:text-lg font-bold text-white title-font flex items-center gap-2">
              <AlertCircle className="w-4.5 h-4.5 text-amber-400" /> 3. Identified Research Gaps
            </h3>
            <ul className="space-y-3 pl-1">
              {Array.isArray(rc.research_gaps) ? (
                rc.research_gaps.map((gap, idx) => (
                  <li key={idx} className="text-slate-300 text-sm leading-relaxed flex items-start gap-2.5">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0"></span>
                    <span>{gap}</span>
                  </li>
                ))
              ) : (
                <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                  {rc.research_gaps || "No details extracted."}
                </p>
              )}
            </ul>
          </div>

          {/* Section: Future Directions */}
          <div className="space-y-3">
            <h3 className="text-base md:text-lg font-bold text-white title-font flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-emerald-400" /> 4. Future Directions & Research Gaps
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line text-justify pl-1">
              {rc.future_directions || "No details extracted."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      
      {/* Lit Review Creator Column (2 Columns) */}
      <div className="lg:col-span-2 space-y-6">
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <h2 className="text-lg font-semibold text-white title-font flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-400" /> Literature Review Generator
          </h2>
          <p className="text-xs text-slate-400">
            Synthesize a comprehensive literature review from your indexed papers, outlining paradigms, comparative trade-offs, research gaps, and future architectures.
          </p>

          {/* Review Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Review Title (Optional)</label>
            <input
              type="text"
              placeholder="e.g., Literature Synthesis on Transformers & Embeddings"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none placeholder-slate-600 focus:border-purple-500/50 transition-colors"
            />
          </div>

          {/* Paper selector list */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Select Papers to Include</label>
            {papers.length === 0 ? (
              <div className="p-6 text-center border border-slate-800 rounded-xl text-slate-500 text-xs">
                No papers uploaded yet. Please upload papers first.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[200px] overflow-y-auto pr-1">
                {papers.map((paper) => {
                  const isSelected = selectedPapers.includes(paper.id);
                  return (
                    <div
                      key={paper.id}
                      onClick={() => handleTogglePaper(paper.id)}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? 'border-purple-500 bg-purple-500/5 text-purple-300'
                          : 'border-slate-800 bg-slate-900/10 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="mt-0.5 rounded text-purple-500 focus:ring-purple-500 bg-slate-800 border-slate-700 flex-shrink-0"
                      />
                      <span className="font-semibold line-clamp-1">{paper.title}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <p>{error}</p>
            </div>
          )}

          <button
            onClick={handleGenerateReview}
            disabled={selectedPapers.length === 0 || loading}
            className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:hover:bg-purple-600 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Synthesizing Literature Review...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Synthesize Review
              </>
            )}
          </button>
        </div>
      </div>

      {/* Review History Sidebar Column (1 Column) */}
      <div className="lg:col-span-1 space-y-6">
        <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 h-[420px] overflow-hidden border-slate-800">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-brand-400" /> Saved Reviews
          </h3>
          
          {loadingDetails ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin text-brand-400" />
            </div>
          ) : reviewsList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-center text-xs">
              <FileText className="w-8 h-8 text-slate-700 mb-2" />
              <p>No literature reviews generated yet.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {reviewsList.map((rev) => (
                <div
                  key={rev.id}
                  onClick={() => handleViewReviewDetails(rev.id)}
                  className="p-3 bg-slate-900/30 border border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-900/50 transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-300 group-hover:text-brand-300 transition-colors line-clamp-1">
                      {rev.title}
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      {rev.papers_included?.length || 0} papers included
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-brand-400 transition-colors flex-shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
