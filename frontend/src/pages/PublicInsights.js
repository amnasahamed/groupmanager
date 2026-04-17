import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MessageSquare, Users, Activity, Search, Trophy, Globe } from 'lucide-react';

const API_BASE = process.env.REACT_APP_BACKEND_URL;

export default function PublicInsights() {
  const [insights, setInsights] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [phone, setPhone] = useState('');
  const [memberStats, setMemberStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/api/public/insights`).then(r => r.json()).then(setInsights),
      fetch(`${API_BASE}/api/public/leaderboard`).then(r => r.json()).then(d => setLeaderboard(d.leaderboard)),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const lookupMember = async (e) => {
    e.preventDefault();
    if (!phone) return;
    try {
      const r = await fetch(`${API_BASE}/api/public/member/${encodeURIComponent(phone)}`);
      if (r.ok) setMemberStats(await r.json());
      else setMemberStats({ error: 'Member not found' });
    } catch { setMemberStats({ error: 'Lookup failed' }); }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white" data-testid="public-insights-page">
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-600/10 border border-indigo-500/30 mb-4">
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-xs font-medium text-indigo-400">Public View</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold font-['Outfit'] tracking-tight">Group Insights</h1>
          <p className="text-slate-400 mt-2">Community activity at a glance</p>
        </div>

        {insights && (
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Active Members', value: insights.total_members, icon: Users, color: 'text-indigo-400' },
              { label: 'Total Messages', value: insights.total_messages, icon: MessageSquare, color: 'text-emerald-400' },
              { label: 'Today', value: insights.today_messages, icon: Activity, color: 'text-amber-400' },
            ].map(m => (
              <Card key={m.label} className="bg-[#1E293B] border-slate-700/50 text-center">
                <CardContent className="p-6">
                  <m.icon className={`w-6 h-6 ${m.color} mx-auto mb-2`} />
                  <p className="text-2xl font-bold text-white font-['Outfit']">{m.value}</p>
                  <p className="text-xs text-slate-400 mt-1">{m.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Leaderboard */}
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="public-leaderboard">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> Top Contributors
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableHead className="text-slate-400 w-12">#</TableHead>
                  <TableHead className="text-slate-400">Name</TableHead>
                  <TableHead className="text-slate-400 text-right">Score</TableHead>
                  <TableHead className="text-slate-400 text-right">Messages</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.map((m, i) => (
                  <TableRow key={i} className="border-slate-700/50 hover:bg-slate-800/50">
                    <TableCell className="font-medium">
                      {i < 3 ? ['🥇', '🥈', '🥉'][i] : <span className="text-slate-400">#{i + 1}</span>}
                    </TableCell>
                    <TableCell className="text-white">{m.name}</TableCell>
                    <TableCell className="text-right text-indigo-400 font-bold">{m.score}</TableCell>
                    <TableCell className="text-right text-slate-300">{m.messages}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Member Lookup */}
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="member-lookup">
          <CardHeader>
            <CardTitle className="text-lg text-white">Look Up Your Stats</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={lookupMember} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter phone number (e.g., +12025551234)"
                  data-testid="phone-lookup-input" className="pl-9 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500" />
              </div>
              <Button type="submit" data-testid="lookup-btn" className="bg-indigo-600 hover:bg-indigo-700 text-white">Look Up</Button>
            </form>
            {memberStats && !memberStats.error && (
              <div className="p-4 bg-slate-800/50 rounded-lg space-y-2">
                <h3 className="font-semibold text-white">{memberStats.name}</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <span className="text-slate-400">Status: <Badge className="ml-1">{memberStats.status}</Badge></span>
                  <span className="text-slate-400">Messages: <span className="text-white">{memberStats.stats?.total_messages}</span></span>
                  <span className="text-slate-400">Streak: <span className="text-white">{memberStats.stats?.current_streak} days</span></span>
                  <span className="text-slate-400">Joined: <span className="text-white">{memberStats.joined_at?.slice(0, 10)}</span></span>
                </div>
              </div>
            )}
            {memberStats?.error && <p className="text-sm text-red-400">{memberStats.error}</p>}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-600">Powered by GroupPulse</p>
      </div>
    </div>
  );
}
