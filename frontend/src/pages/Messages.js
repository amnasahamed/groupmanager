import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import api from '@/lib/api';
import { Search, Image, Video, Mic, FileText, Sticker, ChevronLeft, ChevronRight } from 'lucide-react';

const TYPE_ICONS = { image: Image, video: Video, audio: Mic, document: FileText, sticker: Sticker };

export default function Messages() {
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef(null);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 50 });
      if (search) params.set('search', search);
      if (typeFilter !== 'all') params.set('msg_type', typeFilter);
      if (dateFilter) params.set('date', dateFilter);
      const { data } = await api.get(`/messages?${params}`);
      setMessages(data.messages);
      setTotal(data.total);
      setPages(data.pages);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchMessages(); }, [page, typeFilter, dateFilter]);

  const handleSearch = (e) => { e.preventDefault(); setPage(1); fetchMessages(); };

  const getInitials = (name) => (name || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const colorForName = (name) => {
    const colors = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-sky-600', 'bg-rose-600', 'bg-violet-600', 'bg-teal-600', 'bg-orange-600'];
    const hash = (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="messages-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Messages</h1>
        <p className="text-sm text-slate-400 mt-1">{total} total messages</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search messages..."
              data-testid="messages-search" className="pl-9 w-56 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500" />
          </div>
          <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">Search</Button>
        </form>
        <Select value={typeFilter} onValueChange={v => { setTypeFilter(v); setPage(1); }}>
          <SelectTrigger className="w-32 bg-slate-800/50 border-slate-700 text-white" data-testid="type-filter">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent className="bg-[#1E293B] border-slate-700">
            <SelectItem value="all" className="text-slate-300 focus:bg-slate-700 focus:text-white">All Types</SelectItem>
            {['text', 'image', 'video', 'audio', 'document', 'sticker'].map(t => (
              <SelectItem key={t} value={t} className="text-slate-300 focus:bg-slate-700 focus:text-white capitalize">{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="date" value={dateFilter} onChange={e => { setDateFilter(e.target.value); setPage(1); }}
          data-testid="date-filter" className="w-40 bg-slate-800/50 border-slate-700 text-white" />
      </div>

      {/* Chat-like messages view */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardContent className="p-4 space-y-3 max-h-[600px] overflow-y-auto" ref={scrollRef}>
          {loading ? (
            <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-slate-800 rounded-lg animate-pulse" />)}</div>
          ) : messages.length === 0 ? (
            <p className="text-center text-slate-500 py-12">No messages found</p>
          ) : (
            messages.map((msg, i) => (
              <div key={msg.id || i} className="flex items-start gap-3 group" data-testid={`message-${i}`}>
                <div className={`w-8 h-8 rounded-full ${colorForName(msg.member_name)} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                  {getInitials(msg.member_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium text-slate-200">{msg.member_name}</span>
                    <span className="text-xs text-slate-500">{msg.timestamp?.slice(11, 16)}</span>
                    {msg.type !== 'text' && (
                      <Badge variant="outline" className="text-xs border-slate-600 text-slate-400 gap-1">
                        {(() => { const Icon = TYPE_ICONS[msg.type]; return Icon ? <Icon className="w-3 h-3" /> : null; })()}
                        {msg.type}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-300 mt-0.5 break-words">{msg.body}</p>
                </div>
              </div>
            ))
          )}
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
