import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, HelpCircle, Layers, FileText, ChevronRight, Info, AlertTriangle } from 'lucide-react';

export default function ChatPanel({ papers, API_BASE_URL }) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hello! I am your AI Research Assistant. Select papers from the side panel to scope our conversation, or ask me questions across your entire library. You can toggle "Beginner-Friendly Mode" to receive simplified, conceptual explanations.',
      citations: []
    }
  ]);
  const [selectedPapers, setSelectedPapers] = useState([]); // List of paper IDs to query
  const [beginnerFriendly, setBeginnerFriendly] = useState(false);
  const [sending, setSending] = useState(false);
  const [activeCitation, setActiveCitation] = useState(null); // Displays selected citation snippet
  
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleTogglePaper = (paperId) => {
    setSelectedPapers(prev => 
      prev.includes(paperId) 
        ? prev.filter(id => id !== paperId) 
        : [...prev, paperId]
    );
  };

  const handleSelectAllPapers = () => {
    if (selectedPapers.length === papers.length) {
      setSelectedPapers([]);
    } else {
      setSelectedPapers(papers.map(p => p.id));
    }
  };

  const handleSendQuery = async (textToSend) => {
    const text = textToSend || query;
    if (!text.trim() || sending) return;

    // Add user message
    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setQuery('');
    setSending(true);
    setActiveCitation(null);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: text,
          paper_ids: selectedPapers.length > 0 ? selectedPapers : null,
          beginner_friendly: beginnerFriendly
        })
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.answer,
          citations: data.citations || []
        }]);
      } else {
        const err = await response.json();
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `Error: ${err.detail || 'Failed to fetch response from backend.'}`,
          citations: []
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Error: Could not establish a connection to the server.',
        citations: []
      }]);
    } finally {
      setSending(false);
    }
  };

  const suggestedQueries = [
    "What is the main contribution of this paper?",
    "Explain the core methodology and datasets used.",
    "What evaluation metrics and hyperparameters were used?",
    "What are the limitations and potential future works?"
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 h-[calc(100vh-230px)]">
      
      {/* Scope Selector / Sidebar (1 Column) */}
      <div className="lg:col-span-1 glass-panel p-5 rounded-2xl flex flex-col justify-between gap-4 h-full overflow-hidden bg-slate-900/10 border-slate-800">
        <div className="space-y-4 flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-brand-400" /> Search Scope
            </h3>
            {papers.length > 0 && (
              <button 
                onClick={handleSelectAllPapers}
                className="text-[10px] text-brand-400 hover:text-brand-300 font-semibold"
              >
                {selectedPapers.length === papers.length ? "Deselect All" : "Select All"}
              </button>
            )}
          </div>

          {papers.length === 0 ? (
            <p className="text-xs text-slate-500 italic mt-2">No papers uploaded. Chat will query general knowledge (requires API key) or return fallback messages.</p>
          ) : (
            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              {papers.map((paper) => {
                const isSelected = selectedPapers.includes(paper.id);
                return (
                  <div 
                    key={paper.id}
                    onClick={() => handleTogglePaper(paper.id)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
                      isSelected 
                        ? 'border-brand-500/40 bg-brand-500/10 text-brand-300' 
                        : 'border-slate-800/80 bg-slate-900/10 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <input 
                      type="checkbox" 
                      checked={isSelected}
                      onChange={() => {}} // handled by click on parent
                      className="mt-0.5 rounded text-brand-500 focus:ring-brand-500 bg-slate-800 border-slate-700 flex-shrink-0"
                    />
                    <div className="space-y-0.5 line-clamp-2">
                      <span className="font-semibold">{paper.title}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Beginner-friendly toggle */}
        <div className="pt-4 border-t border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white">Beginner-Friendly Mode</p>
              <p className="text-[10px] text-slate-500">Simplify technical terms</p>
            </div>
            <button
              onClick={() => setBeginnerFriendly(!beginnerFriendly)}
              className={`w-10 h-5 rounded-full p-0.5 transition-colors relative flex items-center ${
                beginnerFriendly ? 'bg-brand-500' : 'bg-slate-700'
              }`}
            >
              <span className={`w-4 h-4 rounded-full bg-white transition-transform ${
                beginnerFriendly ? 'translate-x-5' : 'translate-x-0'
              }`}></span>
            </button>
          </div>
        </div>
      </div>

      {/* Chat Conversation Area (3 Columns) */}
      <div className="lg:col-span-3 flex flex-col glass-panel rounded-2xl overflow-hidden h-full border-slate-800">
        
        {/* Messages list */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-950/5">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl p-4 space-y-3 leading-relaxed text-sm ${
                msg.role === 'user'
                  ? 'bg-brand-600 text-white rounded-br-none shadow-lg'
                  : 'bg-slate-900 border border-slate-850 text-slate-200 rounded-bl-none'
              }`}>
                <p className="whitespace-pre-line">{msg.content}</p>
                
                {/* Citations section */}
                {msg.role === 'assistant' && msg.citations?.length > 0 && (
                  <div className="pt-3 border-t border-slate-800/80 mt-2">
                    <p className="text-[10px] font-bold text-brand-400 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Document Sources ({msg.citations.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cit) => (
                        <button
                          key={cit.index}
                          onClick={() => setActiveCitation(cit)}
                          className="px-2 py-1 bg-slate-800 hover:bg-brand-500/20 hover:text-white text-slate-300 border border-slate-700/60 text-[10px] rounded-md font-semibold transition-all"
                          title="Click to view text snippet"
                        >
                          [{cit.index}] Page {cit.page}, Para {cit.paragraph}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl p-4 bg-slate-900 border border-slate-850 text-slate-400 rounded-bl-none flex items-center gap-3">
                <div className="w-4 h-4 border-2 border-brand-400 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs">Searching literature and generating response...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Display Active Citation Preview details */}
        {activeCitation && (
          <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex items-start gap-3 justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-400 px-1.5 py-0.5 bg-brand-500/10 rounded">
                  Source [{activeCitation.index}]
                </span>
                <span className="text-xs font-semibold text-slate-200">{activeCitation.title}</span>
                <span className="text-[10px] text-slate-400">Page {activeCitation.page}, Paragraph {activeCitation.paragraph}</span>
              </div>
              <p className="text-xs text-slate-400 italic leading-relaxed font-sans mt-1">
                "...{activeCitation.snippet}..."
              </p>
            </div>
            <button
              onClick={() => setActiveCitation(null)}
              className="text-xs text-slate-500 hover:text-slate-300 font-semibold"
            >
              Close
            </button>
          </div>
        )}

        {/* Input box */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/20">
          {/* Suggested queries */}
          {messages.length === 1 && (
            <div className="mb-4">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" /> Suggested Queries
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedQueries.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendQuery(q)}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs rounded-xl border border-slate-800 transition-all text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2">
            <input
              type="text"
              placeholder="Ask anything about the research papers..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendQuery()}
              className="flex-1 bg-transparent text-sm text-slate-200 outline-none placeholder-slate-500"
            />
            <button
              onClick={() => handleSendQuery()}
              disabled={!query.trim() || sending}
              className="p-1.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:hover:bg-brand-500 text-white rounded-lg transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
