import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import api from '@/lib/api';
import { CreditCard, DollarSign, AlertCircle, Crown, Users, ExternalLink } from 'lucide-react';

export default function Subscriptions() {
  const [subs, setSubs] = useState([]);
  const [overview, setOverview] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/subscriptions').then(r => setSubs(r.data.subscriptions)),
      api.get('/subscriptions/overview').then(r => setOverview(r.data)),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handlePaymentLink = async (memberId) => {
    try {
      const origin = window.location.origin;
      const { data } = await api.post(`/subscriptions/${memberId}/create-payment-link`, { origin_url: origin });
      if (data.url) window.open(data.url, '_blank');
    } catch (e) {
      alert('Failed to create payment link: ' + (e.response?.data?.detail || e.message));
    }
  };

  const handleSetLegacy = async (memberId) => {
    await api.put(`/subscriptions/${memberId}/set-legacy`);
    const { data } = await api.get('/subscriptions');
    setSubs(data.subscriptions);
  };

  const cards = [
    { label: 'Paid', count: overview.paid || 0, icon: CreditCard, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Unpaid', count: overview.unpaid || 0, icon: DollarSign, color: 'text-red-400', bg: 'bg-red-500/10' },
    { label: 'Legacy', count: overview.legacy || 0, icon: Crown, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Overdue', count: overview.overdue || 0, icon: AlertCircle, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  ];

  const subColor = (s) => ({
    paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    unpaid: 'bg-red-500/10 text-red-400 border-red-500/30',
    legacy: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
    overdue: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  }[s] || 'bg-slate-500/10 text-slate-400 border-slate-500/30');

  return (
    <div className="space-y-6 animate-fade-up" data-testid="subscriptions-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Subscriptions</h1>
        <p className="text-sm text-slate-400 mt-1">Manage member payment statuses</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(c => (
          <Card key={c.label} className="bg-[#1E293B] border-slate-700/50" data-testid={`sub-card-${c.label.toLowerCase()}`}>
            <CardContent className="p-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg ${c.bg} flex items-center justify-center`}>
                  <c.icon className={`w-5 h-5 ${c.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white font-['Outfit']">{c.count}</p>
                  <p className="text-xs text-slate-400">{c.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="bg-[#1E293B] border-slate-700/50 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700/50 hover:bg-transparent">
                  <TableHead className="text-slate-400">Member</TableHead>
                  <TableHead className="text-slate-400">Phone</TableHead>
                  <TableHead className="text-slate-400">Status</TableHead>
                  <TableHead className="text-slate-400">Last Payment</TableHead>
                  <TableHead className="text-slate-400">Next Due</TableHead>
                  <TableHead className="text-slate-400 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subs.map(s => (
                  <TableRow key={s.id} className="border-slate-700/50 hover:bg-slate-800/50">
                    <TableCell className="text-white font-medium">{s.name}</TableCell>
                    <TableCell className="text-slate-400 text-sm">{s.phone}</TableCell>
                    <TableCell><Badge className={subColor(s.subscription_status)}>{s.subscription_status}</Badge></TableCell>
                    <TableCell className="text-slate-400 text-sm">{s.last_payment_date?.slice(0, 10) || '—'}</TableCell>
                    <TableCell className="text-slate-400 text-sm">{s.next_payment_due?.slice(0, 10) || '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => handlePaymentLink(s.id)}
                          data-testid={`payment-link-${s.id}`}
                          className="h-7 text-xs border-slate-600 text-slate-300 hover:border-indigo-500 hover:text-indigo-300">
                          <ExternalLink className="w-3 h-3 mr-1" /> Pay Link
                        </Button>
                        {s.subscription_status !== 'legacy' && (
                          <Button size="sm" variant="outline" onClick={() => handleSetLegacy(s.id)}
                            data-testid={`set-legacy-${s.id}`}
                            className="h-7 text-xs border-slate-600 text-slate-300 hover:border-indigo-500 hover:text-indigo-300">
                            <Crown className="w-3 h-3 mr-1" /> Legacy
                          </Button>
                        )}
                      </div>
                    </TableCell>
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
