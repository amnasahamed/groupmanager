import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import api from '@/lib/api';
import { Settings, Save, Loader2 } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    timezone: 'UTC',
    subscription_amount: 9.99,
    grace_period_days: 7,
    welcome_message: '',
    summary_time: '22:00',
    openai_api_key: '',
    stripe_secret_key: '',
    stripe_webhook_secret: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/settings').then(r => {
      if (r.data) setSettings(prev => ({ ...prev, ...r.data }));
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/settings', settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {} finally { setSaving(false); }
  };

  const update = (key, value) => setSettings(prev => ({ ...prev, [key]: value }));

  const timezones = ['UTC', 'US/Eastern', 'US/Central', 'US/Mountain', 'US/Pacific', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Australia/Sydney'];

  return (
    <div className="max-w-3xl space-y-6 animate-fade-up" data-testid="settings-page">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-['Outfit'] tracking-tight">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">Configure your GroupPulse dashboard</p>
      </div>

      {/* General Settings */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-white">General</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">Timezone</Label>
              <Select value={settings.timezone} onValueChange={v => update('timezone', v)}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700 text-white" data-testid="timezone-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#1E293B] border-slate-700 max-h-48">
                  {timezones.map(tz => (
                    <SelectItem key={tz} value={tz} className="text-slate-300 focus:bg-slate-700 focus:text-white">{tz}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Summary Time</Label>
              <Input type="time" value={settings.summary_time} onChange={e => update('summary_time', e.target.value)}
                data-testid="summary-time-input" className="bg-slate-800/50 border-slate-700 text-white" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscription Settings */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-white">Subscription</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-300">Monthly Amount ($)</Label>
              <Input type="number" step="0.01" value={settings.subscription_amount}
                onChange={e => update('subscription_amount', parseFloat(e.target.value) || 0)}
                data-testid="subscription-amount-input" className="bg-slate-800/50 border-slate-700 text-white" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-300">Grace Period (days)</Label>
              <Input type="number" value={settings.grace_period_days}
                onChange={e => update('grace_period_days', parseInt(e.target.value) || 0)}
                data-testid="grace-period-input" className="bg-slate-800/50 border-slate-700 text-white" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Welcome Message */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-white">Welcome Message</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-slate-400 mb-2">Use {'{name}'} to insert the new member's name.</p>
          <Textarea value={settings.welcome_message} onChange={e => update('welcome_message', e.target.value)}
            data-testid="settings-welcome-input" className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500 min-h-[80px]"
            placeholder="Welcome to the group, {name}!" />
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card className="bg-[#1E293B] border-slate-700/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-white">API Keys</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-300">OpenAI API Key (optional - overrides default)</Label>
            <Input type="password" value={settings.openai_api_key} onChange={e => update('openai_api_key', e.target.value)}
              data-testid="openai-key-input" className="bg-slate-800/50 border-slate-700 text-white"
              placeholder="sk-... (leave empty to use default)" />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Stripe Secret Key (optional)</Label>
            <Input type="password" value={settings.stripe_secret_key} onChange={e => update('stripe_secret_key', e.target.value)}
              data-testid="stripe-key-input" className="bg-slate-800/50 border-slate-700 text-white"
              placeholder="sk_test_... or sk_live_..." />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Stripe Webhook Secret (optional)</Label>
            <Input type="password" value={settings.stripe_webhook_secret} onChange={e => update('stripe_webhook_secret', e.target.value)}
              data-testid="stripe-webhook-input" className="bg-slate-800/50 border-slate-700 text-white"
              placeholder="whsec_..." />
          </div>
        </CardContent>
      </Card>

      {/* Save */}
      <Button onClick={handleSave} disabled={saving} data-testid="save-settings-btn"
        className="bg-indigo-600 hover:bg-indigo-700 text-white w-full sm:w-auto">
        {saving ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Saving...</> :
          saved ? <><Save className="w-4 h-4 mr-1.5" /> Saved!</> :
          <><Save className="w-4 h-4 mr-1.5" /> Save Settings</>}
      </Button>
    </div>
  );
}
