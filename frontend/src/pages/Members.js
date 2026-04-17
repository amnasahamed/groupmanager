import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';
import { Search, AlertTriangle, UserMinus, Eye, ChevronLeft, ChevronRight } from 'lucide-react';

export default function Members() {
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [subFilter, setSubFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (subFilter !== 'all') params.set('subscription_status', subFilter);
      const { data } = await api.get(`/members?${params}`);
      setMembers(data.members);
      setTotal(data.total);
      setPages(data.pages);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchMembers(); }, [page, statusFilter, subFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchMembers();
  };

  const handleWarn = async (id, name) => {
    if (!window.confirm(`Issue warning to ${name}?`)) return;
    await api.post(`/members/${id}/warn`, { reason: 'Admin warning' });
    fetchMembers();
  };

  const handleKick = async (id, name) => {
    if (!window.confirm(`Kick ${name} from the group?`)) return;
    await api.post(`/members/${id}/kick`, { reason: 'Removed by admin' });
    fetchMembers();
  };

  const statusColor = (s) => ({
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    warned: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    kicked: 'bg-red-500/10 text-red-400 border-red-500/30',
    banned: 'bg-red-500/20 text-red-300 border-red-500/40',
  }[s] || 'bg-slate-500/10 text-slate-400 border-slate-500/30');

  const subColor = (s) => ({
    paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    unpaid: 'bg-red-500/10 text-red-400 border-red-500/30',
    legacy: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    overdue: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  }[s] || 'bg-slate-500/10 text-slate-400 border-slate-500/30');

  return (
    <div className="space-y-6 animate-fade-up" data-testid="members-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Members</h1>
        <p className="text-sm text-slate-400 mt-1">{total} members in your group</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or phone..."
              data-testid="members-search" className="pl-9 w-64 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500" />
          </div>
          <Button type="submit" size="sm" data-testid="members-search-btn" className="bg-indigo-600 hover:bg-indigo-700 text-white">Search</Button>
        </form>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-36 bg-slate-800/50 border-slate-700 text-white" data-testid="status-filter">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-[#1E293B] border-slate-700">
            <SelectItem value="all" className="text-slate-300 focus:bg-slate-700 focus:text-white">All Status</SelectItem>
            {['active', 'warned', 'kicked', 'banned'].map(s => (
              <SelectItem key={s} value={s} className="text-slate-300 focus:bg-slate-700 focus:text-white capitalize">{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={subFilter} onValueChange={v => { setSubFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40 bg-slate-800/50 border-slate-700 text-white" data-testid="sub-filter">
            <SelectValue placeholder="Subscription" />
          </SelectTrigger>
          <SelectContent className="bg-[#1E293B] border-slate-700">
            <SelectItem value="all" className="text-slate-300 focus:bg-slate-700 focus:text-white">All Subs</SelectItem>
            {['paid', 'unpaid', 'legacy', 'overdue'].map(s => (
              <SelectItem key={s} value={s} className="text-slate-300 focus:bg-slate-700 focus:text-white capitalize">{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="bg-[#1E293B] border-slate-700/50 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableHead className="text-slate-400 font-medium">Name</TableHead>
                  <TableHead className="text-slate-400 font-medium">Phone</TableHead>
                  <TableHead className="text-slate-400 font-medium">Status</TableHead>
                  <TableHead className="text-slate-400 font-medium">Subscription</TableHead>
                  <TableHead className="text-slate-400 font-medium text-center">Warnings</TableHead>
                  <TableHead className="text-slate-400 font-medium text-right">Messages</TableHead>
                  <TableHead className="text-slate-400 font-medium text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map(m => (
                  <TableRow key={m.id} className="border-slate-700/50 hover:bg-slate-800/50 cursor-pointer" onClick={() => setSelected(m)}>
                    <TableCell className="text-white font-medium">{m.name}</TableCell>
                    <TableCell className="text-slate-400 text-sm">{m.phone}</TableCell>
                    <TableCell><Badge className={statusColor(m.status)}>{m.status}</Badge></TableCell>
                    <TableCell><Badge className={subColor(m.subscription_status)}>{m.subscription_status}</Badge></TableCell>
                    <TableCell className="text-center text-slate-300">{m.warnings_count || 0}</TableCell>
                    <TableCell className="text-right text-slate-300">{m.stats?.total_messages || 0}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setSelected(m); }} data-testid={`view-member-${m.id}`}
                          className="h-7 w-7 text-slate-400 hover:text-white"><Eye className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleWarn(m.id, m.name); }} data-testid={`warn-member-${m.id}`}
                          className="h-7 w-7 text-amber-400 hover:text-amber-300"><AlertTriangle className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleKick(m.id, m.name); }} data-testid={`kick-member-${m.id}`}
                          className="h-7 w-7 text-red-400 hover:text-red-300"><UserMinus className="w-3.5 h-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}
            className="border-slate-700 text-slate-300"><ChevronLeft className="w-4 h-4" /></Button>
          <span className="text-sm text-slate-400">Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}
            className="border-slate-700 text-slate-300"><ChevronRight className="w-4 h-4" /></Button>
        </div>
      )}

      {/* Member Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="bg-[#1E293B] border-slate-700 text-white max-w-lg" data-testid="member-detail-dialog">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold font-['Outfit']">{selected?.name}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-slate-400">Phone:</span> <span className="text-slate-200 ml-1">{selected.phone}</span></div>
                <div><span className="text-slate-400">Status:</span> <Badge className={`ml-1 ${statusColor(selected.status)}`}>{selected.status}</Badge></div>
                <div><span className="text-slate-400">Subscription:</span> <Badge className={`ml-1 ${subColor(selected.subscription_status)}`}>{selected.subscription_status}</Badge></div>
                <div><span className="text-slate-400">Warnings:</span> <span className="text-slate-200 ml-1">{selected.warnings_count || 0}</span></div>
                <div><span className="text-slate-400">Messages:</span> <span className="text-slate-200 ml-1">{selected.stats?.total_messages || 0}</span></div>
                <div><span className="text-slate-400">Media:</span> <span className="text-slate-200 ml-1">{selected.stats?.total_media || 0}</span></div>
                <div><span className="text-slate-400">Streak:</span> <span className="text-slate-200 ml-1">{selected.stats?.current_streak || 0} days</span></div>
                <div><span className="text-slate-400">Joined:</span> <span className="text-slate-200 ml-1">{selected.joined_at?.slice(0, 10)}</span></div>
              </div>
              {selected.warning_history?.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-slate-400 mb-2">Warning History</h4>
                  {selected.warning_history.map((w, i) => (
                    <div key={i} className="text-sm text-slate-300 py-1 border-b border-slate-700/50">
                      {w.reason} — {w.date?.slice(0, 10)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
