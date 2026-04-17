import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';
import { FileText, Calendar, MessageSquare, Users, Loader2 } from 'lucide-react';

export default function Summaries() {
  const [summaries, setSummaries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/summaries').then(r => setSummaries(r.data.summaries)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/summaries/generate');
      setSummaries(prev => [data, ...prev.filter(s => s.date !== data.date)]);
      setSelected(data);
    } catch (e) {
      alert('Failed: ' + (e.response?.data?.detail || e.message));
    } finally { setGenerating(false); }
  };

  return (
    <div className="space-y-6 animate-fade-up" data-testid="summaries-page">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Daily Summaries</h1>
          <p className="text-sm text-slate-400 mt-1">AI-generated daily group activity summaries</p>
        </div>
        <Button onClick={handleGenerate} disabled={generating} data-testid="generate-summary-btn"
          className="bg-indigo-600 hover:bg-indigo-700 text-white">
          {generating ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Generating...</> :
            <><FileText className="w-3.5 h-3.5 mr-1.5" /> Generate Now</>}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Summary List */}
        <Card className="lg:col-span-1 bg-[#1E293B] border-slate-700/50" data-testid="summaries-list">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-white">History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[500px] overflow-y-auto">
            {loading ? (
              <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-16 bg-slate-800 rounded animate-pulse" />)}</div>
            ) : summaries.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">No summaries yet</p>
            ) : (
              summaries.map(s => (
                <div key={s.date} onClick={() => setSelected(s)}
                  className={`p-3 rounded-lg cursor-pointer transition-all ${
                    selected?.date === s.date ? 'bg-indigo-600/10 border border-indigo-500/30' : 'hover:bg-slate-800/50 border border-transparent'
                  }`}
                  data-testid={`summary-item-${s.date}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-sm font-medium text-white">{s.date}</span>
                  </div>
                  <div className="flex gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" />{s.message_count}</span>
                    <span className="flex items-center gap-1"><Users className="w-3 h-3" />{s.active_members}</span>
                    {s.posted_to_group && <Badge variant="outline" className="text-xs border-emerald-500/30 text-emerald-400 px-1 py-0">Posted</Badge>}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Summary Detail */}
        <Card className="lg:col-span-2 bg-[#1E293B] border-slate-700/50" data-testid="summary-detail">
          <CardContent className="p-6">
            {selected ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-white font-['Outfit']">Summary for {selected.date}</h2>
                  {selected.posted_to_group && <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">Posted to Group</Badge>}
                </div>
                <div className="flex gap-4 text-sm">
                  <div className="px-3 py-2 rounded-lg bg-slate-800/50">
                    <span className="text-slate-400">Messages:</span>
                    <span className="text-white font-bold ml-1">{selected.message_count}</span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-slate-800/50">
                    <span className="text-slate-400">Active:</span>
                    <span className="text-white font-bold ml-1">{selected.active_members}</span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-slate-800/50">
                    <span className="text-slate-400">Media:</span>
                    <span className="text-white font-bold ml-1">{selected.media_count}</span>
                  </div>
                </div>
                {selected.key_topics?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-slate-400 mb-2">Key Topics</h4>
                    <div className="flex flex-wrap gap-2">
                      {selected.key_topics.map((t, i) => (
                        <Badge key={i} variant="outline" className="border-indigo-500/30 text-indigo-400">{t}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <h4 className="text-sm font-medium text-slate-400 mb-2">Summary</h4>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{selected.summary_text}</p>
                </div>
                {selected.notable_contributions?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-slate-400 mb-2">Notable Contributors</h4>
                    <div className="flex flex-wrap gap-2">
                      {selected.notable_contributions.map((n, i) => (
                        <Badge key={i} variant="outline" className="border-emerald-500/30 text-emerald-400">{n}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-slate-500">
                <div className="text-center">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Select a summary to view details</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
