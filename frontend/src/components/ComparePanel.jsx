import React, { useState } from 'react';
import { Layers, Table, RefreshCw, Sparkles, Check, AlertCircle } from 'lucide-react';

export default function ComparePanel({ papers, API_BASE_URL }) {
  const [selectedPapers, setSelectedPapers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [comparison, setComparison] = useState(null);
  const [error, setError] = useState('');

  const handleTogglePaper = (paperId) => {
    setSelectedPapers(prev => 
      prev.includes(paperId) 
        ? prev.filter(id => id !== paperId) 
        : [...prev, paperId]
    );
  };

  const handleRunComparison = async () => {
    if (selectedPapers.length < 2) {
      setError('Please select at least 2 papers to compare.');
      return;
    }
    setError('');
    setLoading(true);
    setComparison(null);

    try {
      const response = await fetch(`${API_BASE_URL}/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paper_ids: selectedPapers })
      });

      if (response.ok) {
        const data = await response.json();
        setComparison(data);
      } else {
        const err = await response.json();
        setError(err.detail || 'Failed to compare papers.');
      }
    } catch (e) {
      setError('Could not establish connection to the backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Scope selector banner */}
      <div className="glass-panel p-6 rounded-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-white title-font flex items-center gap-2">
              <Table className="w-5 h-5 text-brand-400" /> Multi-Paper Comparison Matrix
            </h2>
            <p className="text-xs text-slate-400">
              Select 2 or more research papers from your library to generate an AI comparative analysis matrix.
            </p>
          </div>
          <button
            onClick={handleRunComparison}
            disabled={selectedPapers.length < 2 || loading}
            className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:hover:bg-brand-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Comparing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Compare Selected
              </>
            )}
          </button>
        </div>

        {/* Paper Cards selector */}
        {papers.length === 0 ? (
          <div className="p-8 text-center border border-slate-800 rounded-xl text-slate-500 text-xs md:text-sm">
            No papers uploaded in library. Please upload papers first.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {papers.map((paper) => {
              const isSelected = selectedPapers.includes(paper.id);
              return (
                <div
                  key={paper.id}
                  onClick={() => handleTogglePaper(paper.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-brand-500 bg-brand-500/5 shadow-md'
                      : 'border-slate-800 bg-slate-900/10 text-slate-400 hover:border-slate-700 hover:bg-slate-900/30'
                  }`}
                >
                  <div className="space-y-1">
                    <h4 className={`text-xs md:text-sm font-bold line-clamp-1 ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                      {paper.title}
                    </h4>
                    <p className="text-[10px] text-slate-500 line-clamp-1">{paper.authors}</p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>{paper.publication_year || 'N/A'}</span>
                    {isSelected && (
                      <span className="p-1 bg-brand-500/20 text-brand-400 rounded-full">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </div>

      {/* Comparison results table */}
      {loading ? (
        <div className="glass-panel p-16 rounded-2xl flex flex-col items-center justify-center text-slate-500">
          <RefreshCw className="w-10 h-10 animate-spin text-brand-400 mb-4" />
          <p className="text-sm font-semibold">Comparing paper architectures and findings...</p>
          <p className="text-xs text-slate-600 mt-2">Evaluating contributions, methodologies, datasets, and performance.</p>
        </div>
      ) : comparison ? (
        <div className="glass-panel rounded-2xl overflow-hidden border-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/40 border-b border-slate-800">
                  {comparison.headers?.map((header, idx) => (
                    <th key={idx} className="p-4 text-xs md:text-sm font-bold text-white tracking-wider border-r border-slate-800 last:border-r-0 max-w-[200px] line-clamp-2">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {comparison.rows?.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/20 transition-all">
                    <td className="p-4 text-xs font-extrabold text-brand-400 uppercase tracking-widest bg-slate-950/20 border-r border-slate-800">
                      {row.feature}
                    </td>
                    {row.values?.map((val, valIdx) => (
                      <td key={valIdx} className="p-4 text-xs md:text-sm text-slate-300 leading-relaxed border-r border-slate-800 last:border-r-0 align-top">
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        selectedPapers.length >= 2 && (
          <div className="p-12 text-center border border-dashed border-slate-800 rounded-2xl text-slate-600 text-xs md:text-sm">
            Selected papers ready. Click "Compare Selected" above to run the analysis.
          </div>
        )
      )}
    </div>
  );
}
