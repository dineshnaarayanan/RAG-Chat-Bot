import React, { useState, useEffect } from 'react';
import { RefreshCw, BarChart2, TrendingUp, Layers, FileText, BookOpen } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function TrendsDashboard({ API_BASE_URL }) {
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTrends();
  }, []);

  const fetchTrends = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/dashboard/trends`);
      if (response.ok) {
        const data = await response.json();
        setTrends(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-brand-400 mb-3" />
        <p className="text-sm font-semibold">Aggregating research statistics...</p>
      </div>
    );
  }

  if (!trends) return null;

  const { stats, timeline, keywords } = trends;

  // 1. Chart Data: Timeline
  const timelineData = {
    labels: timeline.map(item => item.year),
    datasets: [
      {
        label: 'Publications Timeline',
        data: timeline.map(item => item.count),
        fill: true,
        backgroundColor: 'rgba(14, 145, 235, 0.1)',
        borderColor: '#0e91eb',
        pointBackgroundColor: '#0e91eb',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: '#0e91eb',
        tension: 0.3,
        borderWidth: 2,
      }
    ]
  };

  const timelineOptions = {
    responsive: true,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        mode: 'index',
        intersect: false,
      }
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(255, 255, 255, 0.04)',
        },
        ticks: {
          color: '#64748b',
          font: { size: 10 }
        }
      },
      y: {
        grid: {
          color: 'rgba(255, 255, 255, 0.04)',
        },
        ticks: {
          color: '#64748b',
          font: { size: 10 },
          stepSize: 1
        }
      }
    }
  };

  // 2. Chart Data: Keywords / Topics
  const keywordsData = {
    labels: keywords.map(item => item.keyword),
    datasets: [
      {
        label: 'Topic Frequency',
        data: keywords.map(item => item.count),
        backgroundColor: 'rgba(147, 51, 234, 0.6)', // purple-600
        borderColor: '#9333ea',
        borderWidth: 1,
        borderRadius: 6,
      }
    ]
  };

  const keywordsOptions = {
    responsive: true,
    indexAxis: 'y', // Horizontal bar chart
    plugins: {
      legend: {
        display: false,
      }
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(255, 255, 255, 0.04)',
        },
        ticks: {
          color: '#64748b',
          font: { size: 10 },
          stepSize: 1
        }
      },
      y: {
        grid: {
          display: false,
        },
        ticks: {
          color: '#cbd5e1',
          font: { size: 10 }
        }
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Overview stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5">
          <div className="p-4 bg-brand-500/10 text-brand-400 rounded-xl">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Total Papers</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total_papers}</p>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5">
          <div className="p-4 bg-purple-500/10 text-purple-400 rounded-xl">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Vector Chunks</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total_chunks}</p>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl flex items-center gap-5">
          <div className="p-4 bg-emerald-500/10 text-emerald-400 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs uppercase tracking-wider">Total Indexed Pages</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total_pages}</p>
          </div>
        </div>
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Timeline Chart */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <TrendingUp className="w-5 h-5 text-brand-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider title-font">Publication Timeline</h3>
          </div>
          {timeline.length === 0 ? (
            <div className="py-24 text-center text-slate-500 text-xs">
              No publication year timeline details available.
            </div>
          ) : (
            <div className="py-2">
              <Line data={timelineData} options={timelineOptions} />
            </div>
          )}
        </div>

        {/* Keywords Bar Chart */}
        <div className="glass-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <BarChart2 className="w-5 h-5 text-purple-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider title-font">Popular Topics & Keywords</h3>
          </div>
          {keywords.length === 0 ? (
            <div className="py-24 text-center text-slate-500 text-xs">
              No keywords or topics extracted from your uploads yet.
            </div>
          ) : (
            <div className="py-2">
              <Bar data={keywordsData} options={keywordsOptions} />
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
