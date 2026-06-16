import React, { useState, useEffect } from 'react';
import { LayoutDashboard, MessageSquare, Table, FileText, BarChart2, BookOpen, RefreshCw } from 'lucide-react';

import Dashboard from './components/Dashboard';
import ChatPanel from './components/ChatPanel';
import ComparePanel from './components/ComparePanel';
import ReviewPanel from './components/ReviewPanel';
import TrendsDashboard from './components/TrendsDashboard';
import PaperDetailsModal from './components/PaperDetailsModal';

const API_BASE_URL = 'http://127.0.0.1:8000';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, chat, compare, reviews, trends
  const [papers, setPapers] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(true);
  
  // Details Modal State
  const [activePaperDetailsId, setActivePaperDetailsId] = useState(null);

  useEffect(() => {
    fetchPapers();
  }, []);

  const fetchPapers = async () => {
    setLoadingPapers(true);
    try {
      const response = await fetch(`${API_BASE_URL}/papers`);
      if (response.ok) {
        const data = await response.json();
        setPapers(data);
      }
    } catch (e) {
      console.error("Failed to connect to backend", e);
    } finally {
      setLoadingPapers(false);
    }
  };

  const handleDeletePaper = async (paperId) => {
    if (!window.confirm("Are you sure you want to delete this paper and its vectors from index?")) return;
    try {
      const response = await fetch(`${API_BASE_URL}/papers/${paperId}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        fetchPapers();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      
      {/* Navigation Header */}
      <header className="glass-panel sticky top-0 z-40 px-6 py-4 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-500 rounded-xl text-white shadow-lg shadow-brand-500/20">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-sm md:text-base text-white tracking-tight title-font">RAG CHAT BOT</span>
            <span className="text-[10px] bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded ml-2 font-bold tracking-wider uppercase">RAG Engine</span>
          </div>
        </div>

        {/* Desktop Tabs */}
        <nav className="hidden md:flex items-center gap-1.5 bg-slate-900/60 p-1 rounded-xl border border-slate-800/80">
          {[
            { id: 'dashboard', label: 'Library', icon: LayoutDashboard },
            { id: 'chat', label: 'AI Chat', icon: MessageSquare },
            { id: 'compare', label: 'Compare', icon: Table },
            { id: 'reviews', label: 'Lit Reviews', icon: FileText },
            { id: 'trends', label: 'Trends', icon: BarChart2 }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                  isActive
                    ? 'bg-brand-500 text-white shadow-md shadow-brand-500/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
        
        <button 
          onClick={fetchPapers}
          className="p-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
          title="Refresh library"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8">
        
        {/* Render Active Tab */}
        {activeTab === 'dashboard' && (
          <Dashboard 
            papers={papers}
            loading={loadingPapers}
            onUploadSuccess={fetchPapers}
            onDeletePaper={handleDeletePaper}
            onViewPaperDetails={setActivePaperDetailsId}
            API_BASE_URL={API_BASE_URL}
          />
        )}

        {activeTab === 'chat' && (
          <ChatPanel 
            papers={papers}
            API_BASE_URL={API_BASE_URL}
          />
        )}

        {activeTab === 'compare' && (
          <ComparePanel 
            papers={papers}
            API_BASE_URL={API_BASE_URL}
          />
        )}

        {activeTab === 'reviews' && (
          <ReviewPanel 
            papers={papers}
            API_BASE_URL={API_BASE_URL}
          />
        )}

        {activeTab === 'trends' && (
          <TrendsDashboard 
            API_BASE_URL={API_BASE_URL}
          />
        )}

      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden glass-panel fixed bottom-0 inset-x-0 z-40 bg-slate-950/80 px-4 py-2 border-t border-slate-800 flex items-center justify-around">
        {[
          { id: 'dashboard', label: 'Library', icon: LayoutDashboard },
          { id: 'chat', label: 'Chat', icon: MessageSquare },
          { id: 'compare', label: 'Compare', icon: Table },
          { id: 'reviews', label: 'Reviews', icon: FileText },
          { id: 'trends', label: 'Trends', icon: BarChart2 }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${
                isActive ? 'text-brand-400' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span className="text-[9px] font-medium tracking-wide uppercase">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Details Modal */}
      {activePaperDetailsId && (
        <PaperDetailsModal 
          paperId={activePaperDetailsId}
          onClose={() => setActivePaperDetailsId(null)}
          API_BASE_URL={API_BASE_URL}
          allPapers={papers}
          onViewPaperDetails={setActivePaperDetailsId}
        />
      )}

      {/* Footer Padding for Mobile Nav */}
      <div className="h-16 md:hidden"></div>
    </div>
  );
}
