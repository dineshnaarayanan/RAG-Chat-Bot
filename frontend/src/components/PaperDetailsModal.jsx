import React, { useState, useEffect } from 'react';
import { X, Calendar, BookOpen, User, Layers, Sparkles, Presentation, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaperDetailsModal({ paperId, onClose, API_BASE_URL, allPapers, onViewPaperDetails }) {
  const [paper, setPaper] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary'); // summary, methodology, slides, recommendations
  const [activeSummaryTab, setActiveSummaryTab] = useState('executive'); // executive, abstract, methodology, results, conclusion
  
  // Slides State
  const [slides, setSlides] = useState([]);
  const [loadingSlides, setLoadingSlides] = useState(false);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  useEffect(() => {
    fetchPaperDetails();
  }, [paperId]);

  const fetchPaperDetails = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/papers/${paperId}`);
      if (response.ok) {
        const data = await response.json();
        setPaper(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPresentationSlides = async () => {
    if (slides.length > 0 || loadingSlides) return;
    setLoadingSlides(true);
    try {
      const response = await fetch(`${API_BASE_URL}/papers/${paperId}/presentation`);
      if (response.ok) {
        const data = await response.json();
        setSlides(data.slides_content?.slides || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSlides(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'slides') {
      fetchPresentationSlides();
    }
  }, [activeTab]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
        <div className="glass-panel p-8 rounded-2xl flex flex-col items-center justify-center text-slate-400">
          <div className="w-10 h-10 border-4 border-brand-400 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-sm font-medium">Extracting research insights...</p>
        </div>
      </div>
    );
  }

  if (!paper) return null;

  // Resolve local recommendations (match paper details from full database list)
  const localRecsIds = paper.recommendations?.local_recommendations || [];
  const localRecs = allPapers.filter(p => localRecsIds.includes(p.id));

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="glass-panel w-full max-w-5xl rounded-3xl overflow-hidden flex flex-col my-8 max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-800 flex items-start justify-between gap-4 bg-slate-950/20">
          <div className="space-y-2">
            <span className="px-2.5 py-1 bg-brand-500/10 text-brand-400 text-xs rounded-full font-medium tracking-wide">
              Document Analysis
            </span>
            <h2 className="text-xl md:text-2xl font-bold text-white title-font pr-4">{paper.title}</h2>
            
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                {paper.authors || 'Unknown Authors'}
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
          <button 
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all flex-shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/10 px-6 overflow-x-auto gap-2">
          {[
            { id: 'summary', label: 'Summaries', icon: Layers },
            { id: 'methodology', label: 'Methodology Details', icon: Sparkles },
            { id: 'slides', label: 'Slide Deck Generator', icon: Presentation },
            { id: 'recommendations', label: 'Recommendations', icon: BookOpen }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-3 border-b-2 font-medium text-sm transition-all flex items-center gap-2 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-brand-500 text-brand-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Modal Content Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Tab: Summaries */}
          {activeTab === 'summary' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Summary Subtabs */}
              <div className="md:col-span-1 flex md:flex-col overflow-x-auto md:overflow-x-visible gap-1 pb-2 md:pb-0">
                {[
                  { id: 'executive', label: 'Executive Overview' },
                  { id: 'abstract', label: 'Abstract Summary' },
                  { id: 'methodology', label: 'Methodology' },
                  { id: 'results', label: 'Results & Findings' },
                  { id: 'conclusion', label: 'Conclusions' }
                ].map((subtab) => (
                  <button
                    key={subtab.id}
                    onClick={() => setActiveSummaryTab(subtab.id)}
                    className={`py-2 px-3 text-left rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      activeSummaryTab === subtab.id
                        ? 'bg-brand-500/10 text-brand-300 font-bold border border-brand-500/20'
                        : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                    }`}
                  >
                    {subtab.label}
                  </button>
                ))}
              </div>

              {/* Summary Text Panel */}
              <div className="md:col-span-3 glass-panel p-6 rounded-2xl bg-slate-900/10 border-slate-800/80">
                {activeSummaryTab === 'executive' && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">Executive Overview</h4>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                      {paper.summary?.one_page_executive_summary || "Executive overview not generated or loading."}
                    </p>
                  </div>
                )}
                {activeSummaryTab === 'abstract' && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">Abstract Summary</h4>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                      {paper.summary?.abstract_summary || "Abstract summary not generated or loading."}
                    </p>
                  </div>
                )}
                {activeSummaryTab === 'methodology' && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">Methodology Summary</h4>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                      {paper.summary?.methodology_summary || "Methodology summary not generated or loading."}
                    </p>
                  </div>
                )}
                {activeSummaryTab === 'results' && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">Results Summary</h4>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                      {paper.summary?.results_summary || "Results summary not generated or loading."}
                    </p>
                  </div>
                )}
                {activeSummaryTab === 'conclusion' && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">Conclusions & Limits</h4>
                    <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                      {paper.summary?.conclusion_summary || "Conclusion summary not generated or loading."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab: Methodology Details */}
          {activeTab === 'methodology' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Models and Datasets */}
                <div className="glass-panel p-6 rounded-2xl space-y-4">
                  <h3 className="text-base font-semibold text-white title-font flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand-400" /> Architectures & Models Used
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {paper.methodology?.models_used?.length > 0 ? (
                      paper.methodology.models_used.map((model, idx) => (
                        <span key={idx} className="px-3 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded-lg font-medium">
                          {model}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 text-xs">No models specified.</span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-white title-font flex items-center gap-2 pt-2">
                    <BookOpen className="w-4 h-4 text-purple-400" /> Datasets Evaluated
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {paper.methodology?.datasets?.length > 0 ? (
                      paper.methodology.datasets.map((dataset, idx) => (
                        <span key={idx} className="px-3 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded-lg font-medium">
                          {dataset}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 text-xs">No datasets specified.</span>
                    )}
                  </div>
                </div>

                {/* Metrics and Hyperparameters */}
                <div className="glass-panel p-6 rounded-2xl space-y-4">
                  <h3 className="text-base font-semibold text-white title-font flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" /> Evaluation Metrics
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {paper.methodology?.evaluation_metrics?.length > 0 ? (
                      paper.methodology.evaluation_metrics.map((metric, idx) => (
                        <span key={idx} className="px-3 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded-lg font-medium">
                          {metric}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500 text-xs">No metrics specified.</span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-white title-font flex items-center gap-2 pt-2">
                    <Layers className="w-4 h-4 text-amber-400" /> Key Hyperparameters
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {paper.methodology?.hyperparameters && Object.keys(paper.methodology.hyperparameters).length > 0 ? (
                      Object.entries(paper.methodology.hyperparameters).map(([key, val], idx) => (
                        <div key={idx} className="p-3 bg-slate-800/40 rounded-xl border border-slate-800/60">
                          <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">{key.replace('_', ' ')}</p>
                          <p className="text-slate-200 text-xs font-semibold mt-1">{String(val)}</p>
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500 text-xs col-span-2">No hyperparameter keys specified.</span>
                    )}
                  </div>
                </div>

              </div>

              {/* Training Process */}
              <div className="glass-panel p-6 rounded-2xl space-y-3">
                <h3 className="text-base font-semibold text-white title-font">Training Process Details</h3>
                <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                  {paper.methodology?.training_process || "Training process details not extracted."}
                </p>
              </div>
            </div>
          )}

          {/* Tab: Slide Presentation Deck */}
          {activeTab === 'slides' && (
            <div className="space-y-6">
              {loadingSlides ? (
                <div className="py-16 flex flex-col items-center justify-center text-slate-500">
                  <div className="w-8 h-8 border-4 border-brand-400 border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p className="text-sm">Synthesizing presentation slides...</p>
                </div>
              ) : slides.length === 0 ? (
                <div className="py-16 text-center border border-slate-800 rounded-xl bg-slate-900/10">
                  <p className="text-slate-400 text-sm">Failed to generate slide presentation.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  
                  {/* Virtual Slide Screen */}
                  <div className="aspect-[16/9] w-full max-w-3xl mx-auto glass-panel border border-brand-500/20 rounded-2xl relative overflow-hidden flex flex-col justify-between p-8 md:p-12 bg-gradient-to-br from-slate-950 to-slate-900 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500 rounded-full filter blur-[100px] opacity-15 pointer-events-none"></div>
                    
                    {/* Slide Header */}
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                      <span className="text-xs uppercase font-extrabold tracking-widest text-brand-400">
                        {slides[currentSlideIndex].title === "Title & Overview" ? "Presentation" : `Slide ${currentSlideIndex + 1} of ${slides.length}`}
                      </span>
                      <span className="text-[10px] text-slate-500 line-clamp-1 max-w-[200px]">{paper.title}</span>
                    </div>

                    {/* Slide Core Content */}
                    <div className="my-auto py-6 space-y-4">
                      <h3 className="text-xl md:text-3xl font-extrabold text-white title-font leading-snug">
                        {slides[currentSlideIndex].title}
                      </h3>
                      <ul className="space-y-3">
                        {slides[currentSlideIndex].bullets?.map((bullet, idx) => (
                          <li key={idx} className="text-sm md:text-base text-slate-300 flex items-start gap-2.5">
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-400 flex-shrink-0"></span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Slide Footer */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-800/40 text-slate-500 text-xs">
                      <span>Research Companion Presentation Generator</span>
                      <span>Page {currentSlideIndex + 1}</span>
                    </div>
                  </div>

                  {/* Slide Navigator Controls */}
                  <div className="flex items-center justify-between max-w-3xl mx-auto">
                    <button
                      disabled={currentSlideIndex === 0}
                      onClick={() => setCurrentSlideIndex(prev => prev - 1)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    
                    <span className="text-xs text-slate-400 font-medium">
                      Slide {currentSlideIndex + 1} / {slides.length}
                    </span>

                    <button
                      disabled={currentSlideIndex === slides.length - 1}
                      onClick={() => setCurrentSlideIndex(prev => prev + 1)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Speaker Notes */}
                  <div className="max-w-3xl mx-auto glass-panel p-5 rounded-2xl border-dashed bg-slate-900/10 border-slate-800">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                      <Presentation className="w-3.5 h-3.5 text-brand-400" /> Presenter Speaker Notes
                    </h4>
                    <p className="text-slate-300 text-xs md:text-sm leading-relaxed">
                      {slides[currentSlideIndex].speaker_notes || "No notes for this slide."}
                    </p>
                  </div>

                </div>
              )}
            </div>
          )}

          {/* Tab: Recommendations */}
          {activeTab === 'recommendations' && (
            <div className="space-y-8">
              
              {/* Local Pool Recommendations */}
              <div className="space-y-4">
                <h3 className="text-base font-semibold text-white title-font flex items-center gap-2">
                  <Layers className="w-4.5 h-4.5 text-brand-400" /> Related Papers in your Library
                </h3>
                {localRecs.length === 0 ? (
                  <div className="p-6 border border-slate-850 rounded-2xl bg-slate-900/5 text-center text-slate-500 text-xs md:text-sm">
                    No related papers found in your uploaded library. Try uploading more papers on similar topics!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {localRecs.map((rec) => (
                      <div key={rec.id} className="glass-panel p-4 rounded-xl border-slate-800/80 flex flex-col justify-between gap-4">
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-white line-clamp-1">{rec.title}</h4>
                          <p className="text-xs text-slate-400">{rec.authors}</p>
                          <p className="text-[10px] text-slate-500">Year: {rec.publication_year || 'N/A'}</p>
                        </div>
                        <button
                          onClick={() => onViewPaperDetails(rec.id)}
                          className="px-3 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-300 hover:text-white rounded-lg text-xs font-semibold transition-all self-start flex items-center gap-1"
                        >
                          View Details <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Landmark External Recommendations */}
              <div className="space-y-4">
                <h3 className="text-base font-semibold text-white title-font flex items-center gap-2">
                  <Sparkles className="w-4.5 h-4.5 text-purple-400" /> Recommended Literature to Search
                </h3>
                {paper.recommendations?.external_recommendations?.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4">
                    {paper.recommendations.external_recommendations.map((rec, idx) => (
                      <div key={idx} className="glass-panel p-5 rounded-2xl border-slate-800/60 bg-slate-900/10 space-y-2">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                          <h4 className="text-sm md:text-base font-bold text-white leading-snug">{rec.title}</h4>
                          <span className="text-xs text-slate-400 italic font-medium whitespace-nowrap">{rec.authors}</span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed bg-slate-950/20 p-3 rounded-xl border border-slate-800/40">
                          <span className="font-semibold text-brand-300">Why read:</span> {rec.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 border border-slate-850 rounded-2xl bg-slate-900/5 text-center text-slate-500 text-xs">
                    No external suggestions generated.
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
