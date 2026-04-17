import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import api from '@/lib/api';
import { QrCode, Wifi, WifiOff, Check, Loader2 } from 'lucide-react';

export default function WhatsAppConnect() {
  const [status, setStatus] = useState('disconnected');
  const [qr, setQr] = useState('');
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    fetchStatus();
    fetchQR();
    fetchGroups();
  }, []);

  const fetchStatus = async () => {
    try {
      const { data } = await api.get('/whatsapp/status');
      setStatus(data.status);
      setSelectedGroup(data.selected_group);
    } catch {}
  };
  const fetchQR = async () => {
    try { const { data } = await api.get('/whatsapp/qr'); setQr(data.qr); } catch {}
  };
  const fetchGroups = async () => {
    try { const { data } = await api.get('/whatsapp/groups'); setGroups(data.groups); } catch {}
  };

  const handleConnect = async () => {
    setConnecting(true);
    setStatus('qr_pending');
    await new Promise(r => setTimeout(r, 2000));
    try {
      const { data } = await api.post('/whatsapp/connect');
      setStatus(data.status);
    } catch {} finally { setConnecting(false); }
  };

  const handleSelectGroup = async (groupId) => {
    try {
      const { data } = await api.post('/whatsapp/select-group', { group_id: groupId });
      setSelectedGroup(data.group);
      setStatus('connected');
    } catch {}
  };

  const handleDisconnect = async () => {
    try {
      await api.post('/whatsapp/disconnect');
      setStatus('disconnected');
      setSelectedGroup(null);
    } catch {}
  };

  const steps = [
    { label: 'Open WhatsApp on your phone', done: status !== 'disconnected' },
    { label: 'Scan the QR code below', done: status === 'connected' },
    { label: 'Select a group to manage', done: !!selectedGroup },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up" data-testid="whatsapp-connect-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">WhatsApp Connection</h1>
        <p className="text-sm text-slate-400 mt-1">Connect your WhatsApp account to manage your group</p>
      </div>

      {/* Status Badge */}
      <div className="flex items-center gap-3">
        {status === 'connected' ? (
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 gap-1.5">
            <Wifi className="w-3.5 h-3.5" /> Connected
          </Badge>
        ) : (
          <Badge className="bg-red-500/10 text-red-400 border-red-500/30 gap-1.5">
            <WifiOff className="w-3.5 h-3.5" /> Disconnected
          </Badge>
        )}
        {selectedGroup && (
          <Badge variant="outline" className="border-slate-600 text-slate-300">
            Managing: {selectedGroup.name}
          </Badge>
        )}
      </div>

      {/* Steps */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardContent className="p-6">
          <div className="space-y-4">
            {steps.map((step, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  step.done ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-400'
                }`}>
                  {step.done ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span className={`text-sm ${step.done ? 'text-emerald-400' : 'text-slate-300'}`}>{step.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* QR Code */}
      {status !== 'connected' && (
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="qr-code-card">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-indigo-400" /> Scan QR Code
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-6">
            {qr ? (
              <div className="p-4 bg-white rounded-xl">
                <img src={qr} alt="WhatsApp QR Code" className="w-48 h-48" data-testid="qr-code-img" />
              </div>
            ) : (
              <div className="w-48 h-48 bg-slate-700 rounded-xl animate-pulse" />
            )}
            {connecting ? (
              <div className="flex items-center gap-2 text-indigo-400">
                <Loader2 className="w-4 h-4 animate-spin" /> Connecting...
              </div>
            ) : (
              <Button onClick={handleConnect} data-testid="connect-whatsapp-btn"
                className="bg-indigo-600 hover:bg-indigo-700 text-white">
                Simulate Connection
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Group Selection */}
      {status === 'connected' && (
        <Card className="bg-[#1E293B] border-slate-700/50" data-testid="group-selector-card">
          <CardHeader>
            <CardTitle className="text-lg text-white">Select Group to Manage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select onValueChange={handleSelectGroup} data-testid="group-select">
              <SelectTrigger className="bg-slate-800/50 border-slate-600 text-white" data-testid="group-select-trigger">
                <SelectValue placeholder="Choose a group..." />
              </SelectTrigger>
              <SelectContent className="bg-[#1E293B] border-slate-700">
                {groups.map(g => (
                  <SelectItem key={g.id} value={g.id} className="text-slate-300 focus:bg-slate-700 focus:text-white">
                    {g.name} ({g.participants} members)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedGroup && (
              <div className="flex items-center justify-between p-4 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                <div>
                  <p className="text-sm font-medium text-emerald-400">Connected to {selectedGroup.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedGroup.participants} members</p>
                </div>
                <Button variant="outline" size="sm" onClick={handleDisconnect} data-testid="disconnect-btn"
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10">
                  Disconnect
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
