import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';
import {
  Users, MessageSquare, CreditCard, Activity, Send, FileText,
  ArrowUpRight, TrendingUp
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/dashboard/stats').then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <DashboardSkeleton />;

  const metrics = [
    { label: 'Total Members', value: stats?.total_members || 0, icon: Users, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Active Members', value: stats?.active_members || 0, icon: Activity, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Messages Today', value: stats?.messages_today || 0, icon: MessageSquare, color: 'text-sky-400', bg: 'bg-sky-500/10' },
    { label: 'Paid Members', value: stats?.paid_members || 0, icon: CreditCard, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  ];

  return (
    <div className="space-y-6 animate-fade-up" data-testid="dashboard-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1">Overview of your WhatsApp group</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate('/messages')} variant="outline" size="sm" data-testid="quick-send-btn"
            className="border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white">
            <Send className="w-3.5 h-3.5 mr-1.5" /> Send Message
          </Button>
          <Button onClick={() => api.post('/summaries/generate').then(() => navigate('/summaries'))} size="sm" data-testid="quick-summary-btn"
            className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <FileText className="w-3.5 h-3.5 mr-1.5" /> Generate Summary
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <Card key={m.label} className={`bg-[#1E293B] border-slate-700/50 hover:border-slate-600 transition-all duration-200 hover:-translate-y-0.5 animate-fade-up animate-delay-${i + 1}`} data-testid={`metric-${m.label.toLowerCase().replace(/\s/g, '-')}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className={`w-10 h-10 rounded-lg ${m.bg} flex items-center justify-center`}>
                  <m.icon className={`w-5 h-5 ${m.color}`} />
                </div>
                <ArrowUpRight className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-4">
                <p className="text-2xl font-bold text-white font-['Outfit']">{m.value}</p>
                <p className="text-sm text-slate-400 mt-0.5">{m.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Message Volume Chart */}
        <Card className="lg:col-span-2 bg-[#1E293B] border-slate-700/50" data-testid="message-volume-chart">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <CardTitle className="text-base font-semibold text-white">Message Volume (7 days)</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats?.message_volume || []}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false}
                    tickFormatter={v => v?.slice(5)} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 8, color: '#F8FAFC', fontSize: 13 }}
                    labelStyle={{ color: '#94A3B8' }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#4F46E5" strokeWidth={2} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="recent-activity">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-white">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[280px] overflow-y-auto">
            {(stats?.recent_activity || []).map((a, i) => (
              <div key={i} className="flex items-start gap-3 py-2 border-b border-slate-700/50 last:border-0">
                <Badge variant="outline" className={`text-xs shrink-0 ${
                  a.action === 'join' ? 'border-emerald-500/30 text-emerald-400' :
                  a.action === 'kick' || a.action === 'warn' ? 'border-red-500/30 text-red-400' :
                  a.action === 'payment' ? 'border-amber-500/30 text-amber-400' :
                  'border-slate-600 text-slate-400'
                }`}>
                  {a.action}
                </Badge>
                <div className="min-w-0">
                  <p className="text-sm text-slate-300 truncate">{a.details}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {a.target_member_name && <span>{a.target_member_name} · </span>}
                    {a.timestamp?.slice(0, 16).replace('T', ' ')}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-48 bg-slate-800 rounded animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-slate-800 rounded-lg animate-pulse" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-[320px] bg-slate-800 rounded-lg animate-pulse" />
        <div className="h-[320px] bg-slate-800 rounded-lg animate-pulse" />
      </div>
    </div>
  );
}
