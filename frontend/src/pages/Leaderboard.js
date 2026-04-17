import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/lib/api';
import { Trophy, Medal, Send } from 'lucide-react';

export default function Leaderboard() {
  const [data, setData] = useState([]);
  const [period, setPeriod] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/leaderboard?period=${period}`).then(r => setData(r.data.leaderboard)).catch(() => {}).finally(() => setLoading(false));
  }, [period]);

  const postToGroup = async () => {
    await api.post('/leaderboard/post-to-group');
    alert('Leaderboard posted to group (mock)');
  };

  const getRankDisplay = (rank) => {
    if (rank === 1) return <span className="text-2xl">🥇</span>;
    if (rank === 2) return <span className="text-2xl">🥈</span>;
    if (rank === 3) return <span className="text-2xl">🥉</span>;
    return <span className="text-sm font-bold text-slate-400">#{rank}</span>;
  };

  const getInitials = (name) => (name || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const colorForName = (name) => {
    const colors = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-sky-600', 'bg-rose-600', 'bg-violet-600'];
    const hash = (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="leaderboard-page">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Leaderboard</h1>
          <p className="text-sm text-slate-400 mt-1">Top contributors ranked by activity</p>
        </div>
        <div className="flex gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-36 bg-slate-800/50 border-slate-700 text-white" data-testid="period-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1E293B] border-slate-700">
              <SelectItem value="all" className="text-slate-300 focus:bg-slate-700 focus:text-white">All Time</SelectItem>
              <SelectItem value="monthly" className="text-slate-300 focus:bg-slate-700 focus:text-white">Monthly</SelectItem>
              <SelectItem value="weekly" className="text-slate-300 focus:bg-slate-700 focus:text-white">Weekly</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={postToGroup} data-testid="post-leaderboard-btn"
            className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <Send className="w-3.5 h-3.5 mr-1.5" /> Post to Group
          </Button>
        </div>
      </div>

      {/* Top 3 */}
      {data.length >= 3 && (
        <div className="grid grid-cols-3 gap-4">
          {data.slice(0, 3).map((m, i) => (
            <Card key={m.id} className={`bg-[#1E293B] border-slate-700/50 ${i === 0 ? 'ring-1 ring-amber-500/30' : ''}`}
              data-testid={`top-${i + 1}-card`}>
              <CardContent className="p-6 text-center">
                <div className="mb-3">{getRankDisplay(i + 1)}</div>
                <div className={`w-14 h-14 rounded-full ${colorForName(m.name)} flex items-center justify-center text-white font-bold text-lg mx-auto`}>
                  {getInitials(m.name)}
                </div>
                <h3 className="text-base font-semibold text-white mt-3 font-['Outfit']">{m.name}</h3>
                <p className="text-2xl font-bold text-indigo-400 font-['Outfit'] mt-1">{m.score}</p>
                <p className="text-xs text-slate-400">points</p>
                <div className="flex justify-center gap-3 mt-3 text-xs text-slate-400">
                  <span>{m.messages} msgs</span>
                  <span>{m.streak}d streak</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Full Table */}
      <Card className="bg-[#1E293B] border-slate-700/50 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableHead className="text-slate-400 w-16">Rank</TableHead>
                  <TableHead className="text-slate-400">Member</TableHead>
                  <TableHead className="text-slate-400 text-right">Messages</TableHead>
                  <TableHead className="text-slate-400 text-right">Media</TableHead>
                  <TableHead className="text-slate-400 text-right">Reactions</TableHead>
                  <TableHead className="text-slate-400 text-right">Streak</TableHead>
                  <TableHead className="text-slate-400 text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map(m => (
                  <TableRow key={m.id} className={`border-slate-700/50 hover:bg-slate-800/50 ${m.rank <= 3 ? 'bg-slate-800/30' : ''}`}>
                    <TableCell className="font-medium">{getRankDisplay(m.rank)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-full ${colorForName(m.name)} flex items-center justify-center text-white text-xs font-bold`}>
                          {getInitials(m.name)}
                        </div>
                        <span className="text-white text-sm font-medium">{m.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-slate-300">{m.messages}</TableCell>
                    <TableCell className="text-right text-slate-300">{m.media}</TableCell>
                    <TableCell className="text-right text-slate-300">{m.reactions}</TableCell>
                    <TableCell className="text-right text-slate-300">{m.streak}d</TableCell>
                    <TableCell className="text-right font-bold text-indigo-400">{m.score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
