import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/lib/api';
import { ClipboardList, Download, ChevronLeft, ChevronRight } from 'lucide-react';

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [actionFilter, setActionFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 30 });
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (startDate) params.set('start_date', startDate);
      if (endDate) params.set('end_date', endDate);
      const { data } = await api.get(`/audit?${params}`);
      setLogs(data.logs);
      setTotal(data.total);
      setPages(data.pages);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchLogs(); }, [page, actionFilter]);

  const exportCSV = async () => {
    try {
      const response = await api.get('/audit/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'audit_log.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {}
  };

  const actionColor = (a) => ({
    join: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    leave: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
    kick: 'bg-red-500/10 text-red-400 border-red-500/30',
    warn: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    payment: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    subscription_change: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    settings_change: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
  }[a] || 'bg-slate-500/10 text-slate-400 border-slate-500/30');

  return (
    <div className="space-y-6 animate-fade-up" data-testid="audit-page">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Audit Log</h1>
          <p className="text-sm text-slate-400 mt-1">{total} total entries</p>
        </div>
        <Button onClick={exportCSV} variant="outline" data-testid="export-csv-btn"
          className="border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white">
          <Download className="w-3.5 h-3.5 mr-1.5" /> Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={actionFilter} onValueChange={v => { setActionFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44 bg-slate-800/50 border-slate-700 text-white" data-testid="action-filter">
            <SelectValue placeholder="Filter by action" />
          </SelectTrigger>
          <SelectContent className="bg-[#1E293B] border-slate-700">
            <SelectItem value="all" className="text-slate-300 focus:bg-slate-700 focus:text-white">All Actions</SelectItem>
            {['join', 'leave', 'kick', 'warn', 'payment', 'subscription_change', 'settings_change'].map(a => (
              <SelectItem key={a} value={a} className="text-slate-300 focus:bg-slate-700 focus:text-white">{a.replace('_', ' ')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
          placeholder="Start date" className="w-40 bg-slate-800/50 border-slate-700 text-white" data-testid="start-date" />
        <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
          placeholder="End date" className="w-40 bg-slate-800/50 border-slate-700 text-white" data-testid="end-date" />
        <Button size="sm" onClick={() => { setPage(1); fetchLogs(); }} className="bg-indigo-600 hover:bg-indigo-700 text-white"
          data-testid="apply-filters-btn">Apply</Button>
      </div>

      <Card className="bg-[#1E293B] border-slate-700/50 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableHead className="text-slate-400">Timestamp</TableHead>
                  <TableHead className="text-slate-400">Action</TableHead>
                  <TableHead className="text-slate-400">Actor</TableHead>
                  <TableHead className="text-slate-400">Target</TableHead>
                  <TableHead className="text-slate-400">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log, i) => (
                  <TableRow key={log.id || i} className="border-slate-700/50 hover:bg-slate-800/50">
                    <TableCell className="text-slate-400 text-sm whitespace-nowrap">{log.timestamp?.slice(0, 16).replace('T', ' ')}</TableCell>
                    <TableCell><Badge className={actionColor(log.action)}>{log.action?.replace('_', ' ')}</Badge></TableCell>
                    <TableCell className="text-slate-300 text-sm">{log.actor}</TableCell>
                    <TableCell className="text-slate-300 text-sm">{log.target_member_name || '—'}</TableCell>
                    <TableCell className="text-slate-400 text-sm max-w-xs truncate">{log.details}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}
            className="border-slate-700 text-slate-300"><ChevronLeft className="w-4 h-4" /></Button>
          <span className="text-sm text-slate-400">Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}
            className="border-slate-700 text-slate-300"><ChevronRight className="w-4 h-4" /></Button>
        </div>
      )}
    </div>
  );
}
