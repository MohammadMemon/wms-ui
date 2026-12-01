import { useEffect, useState } from 'react';
import { BatteryCharging, Bot } from 'lucide-react';
import { api, ApiError, Shuttle } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ShuttlePage() {
  const [shuttle, setShuttle] = useState<Shuttle | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getShuttle()
      .then(setShuttle)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load shuttle.'));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold tracking-tight text-slate-900">Shuttle Status</h1>
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {shuttle && (
        <Card className="max-w-md">
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-slate-500" />
              <CardTitle>{shuttle.identifier}</CardTitle>
            </div>
            <span className="text-xs font-medium uppercase tracking-wide text-blue-600">{shuttle.status}</span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-slate-500">
                <BatteryCharging className="h-4 w-4" />
                Battery Level
              </span>
              <span className="font-mono font-semibold tabular-nums">{shuttle.battery_percentage}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-blue-500 transition-all"
                style={{ width: `${shuttle.battery_percentage}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
