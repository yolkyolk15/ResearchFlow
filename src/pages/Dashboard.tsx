import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { TrendingUp, Loader2, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../context/ThemeContext';
import api from '../api/client';

interface StatsData {
  overview: {
    totalIF: number;
    totalPapers: number;
    totalProjects: number;
    activeProjects: number;
    totalFundBalance: number;
    totalFund: number;
  };
  trends: {
    year: string;
    papers: number;
    if: number;
  }[];
  funds: {
    name: string;
    value: number;
    color: string;
  }[];
  funnel: {
    value: number;
    name: string;
    fill: string;
  }[];
}

const StatCard = ({ title, value, subtext, action }: { title: string, value: string, subtext: string | React.ReactNode, action?: React.ReactNode }) => (
  <div className="bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm relative group">
    <div className="flex justify-between items-start">
      <div>
        <div className="flex items-center gap-2">
          <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</p>
          {action}
        </div>
        <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-2">{value}</h3>
        <div className="text-xs text-green-600 dark:text-green-400 mt-1 flex items-center gap-1">
          <TrendingUp size={12} />
          {subtext}
        </div>
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [showFunds, setShowFunds] = useState(true);

  const ROUTE_MAP: Record<string, string> = {
    '准备中': '/in-preparation',
    '审稿中': '/under-review',
    '已发表': '/published'
  };
  const { data: stats, isLoading, error } = useQuery<StatsData>({
    queryKey: ['stats'],
    queryFn: async () => {
      const res = await api.get('/stats');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex items-center justify-center h-96 text-red-500">
        Failed to load dashboard data.
      </div>
    );
  }

  const formatCurrency = (value: number) => {
    if (!showFunds) return '**** 万元';
    return `${value.toLocaleString()} 万元`;
  };

  const maxPapers = Math.max(...stats.trends.map(t => t.papers), 1);

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="累计影响因子" 
          value={stats.overview.totalIF.toFixed(1)}
          subtext="最新统计" 
        />
        <StatCard 
          title="发表论文数" 
          value={stats.overview.totalPapers.toString()}
          subtext="已发表成果" 
        />
        <StatCard 
          title="进行中项目" 
          value={stats.overview.activeProjects.toString()}
          subtext={`共 ${stats.overview.totalProjects} 个项目`} 
        />
        <StatCard 
          title="剩余经费" 
          value={formatCurrency(stats.overview.totalFundBalance)}
          subtext={
            <span>
              总经费 {formatCurrency(stats.overview.totalFund)}
            </span>
          } 
          action={
            <button 
              onClick={() => setShowFunds(!showFunds)}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-400 dark:text-gray-500 transition-colors"
              title={showFunds ? "隐藏金额" : "显示金额"}
            >
              {showFunds ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-6">近5年成果</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.trends} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" className="dark:opacity-10" />
                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#6B7280' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} domain={[0, maxPapers * 2]} tick={{ fill: '#6B7280' }} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '8px', 
                    border: 'none', 
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', 
                    backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                    color: theme === 'dark' ? '#F9FAFB' : '#111827'
                  }}
                  itemStyle={{ color: '#2563EB' }}
                  cursor={{ fill: theme === 'dark' ? '#374151' : '#F3F4F6', opacity: theme === 'dark' ? 0.3 : 0.1 }}
                />
                <Bar dataKey="papers" name="论文数" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Funds Chart */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-6">经费构成</h3>
          <div className="h-60 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.funds}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.funds.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '8px', 
                    border: 'none', 
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', 
                    backgroundColor: theme === 'dark' ? '#111827' : '#FFFFFF',
                    color: theme === 'dark' ? '#F9FAFB' : '#111827'
                  }}
                  formatter={(value: number) => showFunds ? [`${value.toLocaleString()} 万元`, '经费'] : ['**** 万元', '经费']}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">总经费</p>
              <p className="text-lg font-bold text-gray-900 dark:text-gray-100 leading-tight">
                {showFunds ? formatCurrency(stats.overview.totalFund) : '****'}
              </p>
            </div>
          </div>
          <div className="mt-4 flex justify-center gap-6">
            {stats.funds.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-sm text-gray-600 dark:text-gray-400">{item.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pipeline */}
      <div className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-6">投稿管线</h3>
        <div className="flex items-center justify-between">
           {stats.funnel.map((entry, index) => (
             <div key={entry.name} className="flex items-center flex-1">
                <div 
                  onClick={() => navigate(ROUTE_MAP[entry.name])}
                  className="flex flex-col items-center flex-1 transition-transform hover:-translate-y-1 cursor-pointer group"
                >
                  <div 
                    className="w-20 h-20 rounded-2xl flex items-center justify-center text-white font-bold text-4xl mb-4 shadow-md group-hover:shadow-lg transition-shadow"
                    style={{ backgroundColor: entry.fill }}
                  >
                    {entry.value}
                  </div>
                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest group-hover:text-primary transition-colors">{entry.name}</span>
                </div>
                
                {index < stats.funnel.length - 1 && (
                  <div className="px-4 text-gray-300 dark:text-gray-700">
                    <ArrowRight size={20} />
                  </div>
                )}
             </div>
           ))}
        </div>
      </div>
    </div>
  );
}
