import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/lib/api';
import { Shield, AlertTriangle, UserMinus, Ban, RefreshCw } from 'lucide-react';

export default function Moderation() {
  const [members, setMembers] = useState([]);
  const [banned, setBanned] = useState([]);
  const [welcomeMsg, setWelcomeMsg] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data } = await api.get('/members?limit=100');
      const warned = data.members.filter(m => m.warnings_count > 0).sort((a, b) => (b.warnings_count || 0) - (a.warnings_count || 0));
      setMembers(warned);
      setBanned(data.members.filter(m => m.status === 'banned' || m.status === 'kicked'));
      const settings = await api.get('/settings');
      setWelcomeMsg(settings.data.welcome_message || '');
    } catch {} finally { setLoading(false); }
  };

  const handleWarn = async (id, name) => {
    const reason = prompt(`Reason for warning ${name}:`, 'Policy violation');
    if (!reason) return;
    await api.post(`/members/${id}/warn`, { reason });
    fetchData();
  };

  const handleKick = async (id, name) => {
    if (!window.confirm(`Remove ${name} from the group?`)) return;
    await api.post(`/members/${id}/kick`, { reason: 'Removed by admin' });
    fetchData();
  };

  const handleResetWarnings = async (id) => {
    await api.put(`/members/${id}`, { warnings_count: 0, warning_history: [], status: 'active' });
    fetchData();
  };

  const saveWelcomeMsg = async () => {
    const settings = (await api.get('/settings')).data;
    await api.put('/settings', { ...settings, welcome_message: welcomeMsg });
  };

  const strikeLevel = (count) => {
    if (count >= 3) return { label: 'Auto-Kick', color: 'bg-red-500/10 text-red-400 border-red-500/30' };
    if (count >= 2) return { label: 'Final Warning', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
    return { label: 'Warning', color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' };
  };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="moderation-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Moderation</h1>
        <p className="text-sm text-slate-400 mt-1">Manage warnings, kicks, and bans</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Warned Members */}
        <Card className="lg:col-span-2 bg-[#1E293B] border-slate-700/50" data-testid="warned-members-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Members with Warnings ({members.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-700/50 hover:bg-transparent">
                    <TableHead className="text-slate-400">Name</TableHead>
                    <TableHead className="text-slate-400 text-center">Strikes</TableHead>
                    <TableHead className="text-slate-400">Level</TableHead>
                    <TableHead className="text-slate-400 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map(m => {
                    const level = strikeLevel(m.warnings_count);
                    return (
                      <TableRow key={m.id} className="border-slate-700/50 hover:bg-slate-800/50">
                        <TableCell className="text-white font-medium">{m.name}</TableCell>
                        <TableCell className="text-center">
                          <span className="text-lg font-bold text-white">{m.warnings_count}</span>
                          <span className="text-slate-500">/3</span>
                        </TableCell>
                        <TableCell><Badge className={level.color}>{level.label}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => handleResetWarnings(m.id)}
                              data-testid={`reset-warnings-${m.id}`}
                              className="h-7 text-xs text-slate-400 hover:text-emerald-400">
                              <RefreshCw className="w-3 h-3 mr-1" /> Reset
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => handleWarn(m.id, m.name)}
                              data-testid={`mod-warn-${m.id}`}
                              className="h-7 text-xs text-amber-400 hover:text-amber-300">
                              <AlertTriangle className="w-3 h-3 mr-1" /> Warn
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => handleKick(m.id, m.name)}
                              data-testid={`mod-kick-${m.id}`}
                              className="h-7 text-xs text-red-400 hover:text-red-300">
                              <UserMinus className="w-3 h-3 mr-1" /> Kick
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {members.length === 0 && (
                    <TableRow><TableCell colSpan={4} className="text-center text-slate-500 py-8">No members with warnings</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Ban List */}
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="ban-list-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-white flex items-center gap-2">
              <Ban className="w-4 h-4 text-red-400" /> Kicked / Banned ({banned.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[300px] overflow-y-auto">
            {banned.map(m => (
              <div key={m.id} className="flex items-center justify-between py-2 border-b border-slate-700/50 last:border-0">
                <div>
                  <p className="text-sm text-white">{m.name}</p>
                  <p className="text-xs text-slate-500">{m.phone}</p>
                </div>
                <Badge className={m.status === 'banned' ? 'bg-red-500/20 text-red-300 border-red-500/40' : 'bg-red-500/10 text-red-400 border-red-500/30'}>
                  {m.status}
                </Badge>
              </div>
            ))}
            {banned.length === 0 && <p className="text-sm text-slate-500 text-center py-8">No banned members</p>}
          </CardContent>
        </Card>
      </div>

      {/* Welcome Message */}
      <Card className="bg-[#1E293B] border-slate-700/50" data-testid="welcome-message-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-white">Welcome Message Template</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-slate-400">Use {'{name}'} to insert the member's name.</p>
          <Textarea
            value={welcomeMsg}
            onChange={e => setWelcomeMsg(e.target.value)}
            data-testid="welcome-message-input"
            className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 min-h-[100px]"
            placeholder="Welcome to the group, {name}!"
          />
          <Button onClick={saveWelcomeMsg} data-testid="save-welcome-btn"
            className="bg-indigo-600 hover:bg-indigo-700 text-white">
            Save Welcome Message
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
