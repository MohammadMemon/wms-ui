import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import { api, ApiError, AuditorDashboardData, StockMovement } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer } from '@/components/ui/chart';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

const MOVEMENT_DOT: Record<string, string> = {
  load: 'bg-blue-500',
  unload: 'bg-slate-400',
  shift: 'bg-amber-500',
};

function downloadMovementsCsv(movements: StockMovement[]) {
  const headers = ['ID', 'Type', 'From Location', 'Location', 'Pallet Number', 'Barcode', 'Item Name', 'Quantity', 'Performed By', 'Timestamp'];
  const escape = (val: string | number | null | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = movements.map((m) =>
    [m.id, m.movement_type, m.from_location ?? '', m.location, m.pallet_number, m.barcode, m.item_name, m.quantity, m.performed_by ?? '', m.timestamp]
      .map(escape)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wms-movements-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DashboardPage() {
  const [data, setData] = useState<AuditorDashboardData | null>(null);
  const [error, setError] = useState('');
  const [movementFilter, setMovementFilter] = useState<'all' | 'load' | 'unload' | 'shift'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setData(await api.getDashboard());
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard.');
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.history.map((point, idx) => ({
      ...point,
      label: idx === data.history.length - 1 ? `${point.date} (Today)` : point.date,
    }));
  }, [data]);

  const filteredMovements = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.movements.filter((m) => {
      if (movementFilter !== 'all' && m.movement_type !== movementFilter) return false;
      if (!q) return true;
      return (
        m.pallet_number.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q) ||
        m.item_name.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        (m.performed_by ?? '').toLowerCase().includes(q)
      );
    });
  }, [data, movementFilter, searchQuery]);

  const utilizationPct = data && data.summary.capacity > 0
    ? Math.round((data.summary.occupied_count / data.summary.capacity) * 100)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold tracking-tight text-slate-900">Auditor Dashboard</h1>
        <Button variant="outline" size="sm" onClick={loadDashboard}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-xs text-slate-500 uppercase tracking-wide font-medium">Occupied Slots</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-slate-900">{data.summary.occupied_count}</p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${utilizationPct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{utilizationPct}% utilization</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-xs text-slate-500 uppercase tracking-wide font-medium">Free Slots</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-slate-900">{data.summary.free_count}</p>
                <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{100 - utilizationPct}% available</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-xs text-slate-500 uppercase tracking-wide font-medium">Total Capacity</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums text-slate-900">{data.summary.capacity}</p>
                <p className="mt-1 text-[11px] text-slate-400 font-mono">A2–E5 (excl. A1)</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>7-Day Occupancy &amp; Free Capacity</CardTitle>
              <p className="text-xs text-slate-500">
                Past 6 days come from end-of-day snapshots (missing days carry forward the prior snapshot); Today reflects the live pallet count out of {data.summary.capacity} storage slots.
              </p>
            </CardHeader>
            <CardContent>
              <ChartContainer>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis domain={[0, data.summary.capacity]} stroke="#94a3b8" />
                  <Tooltip />
                  <Legend formatter={(value: string) => <span style={{ color: '#475569' }}>{value}</span>} />
                  <Bar dataKey="occupied" stackId="a" fill="#2563eb" name="Occupied" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="free" stackId="a" fill="#e2e8f0" name="Free" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Pallets ({data.pallets.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Location</TableHead>
                    <TableHead>Pallet #</TableHead>
                    <TableHead>Barcode</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Loaded At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.pallets.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono font-semibold">{p.location}</TableCell>
                      <TableCell className="font-mono tabular-nums">{p.pallet_number}</TableCell>
                      <TableCell className="font-mono tabular-nums text-slate-500">{p.barcode}</TableCell>
                      <TableCell>{p.item_name}</TableCell>
                      <TableCell className="font-mono tabular-nums">{p.quantity}</TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap font-mono tabular-nums">{formatDateTime(p.loaded_at)}</TableCell>
                    </TableRow>
                  ))}
                  {data.pallets.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-slate-400">
                        No active pallets in storage.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Recent Stock Movements ({filteredMovements.length})</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    aria-label="Filter stock movements"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter movements..."
                    className="pl-8"
                  />
                </div>
                <select
                  aria-label="Movement type filter"
                  value={movementFilter}
                  onChange={(e) => setMovementFilter(e.target.value as 'all' | 'load' | 'unload' | 'shift')}
                  className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
                >
                  <option value="all">All Types</option>
                  <option value="load">Load</option>
                  <option value="unload">Unload</option>
                  <option value="shift">Shift</option>
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={filteredMovements.length === 0}
                  onClick={() => downloadMovementsCsv(filteredMovements)}
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Pallet #</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>By</TableHead>
                    <TableHead>Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMovements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`inline-block h-1.5 w-1.5 rounded-full ${MOVEMENT_DOT[m.movement_type] ?? 'bg-slate-300'}`} />
                          <span className="text-xs font-medium uppercase text-slate-600">{m.movement_type}</span>
                        </span>
                      </TableCell>
                      <TableCell className="font-mono font-semibold whitespace-nowrap tabular-nums">
                        {m.movement_type === 'shift' && m.from_location
                          ? `${m.from_location} → ${m.location}`
                          : m.location}
                      </TableCell>
                      <TableCell className="font-mono tabular-nums">{m.pallet_number}</TableCell>
                      <TableCell>{m.item_name}</TableCell>
                      <TableCell className="font-mono tabular-nums">{m.quantity}</TableCell>
                      <TableCell className="text-slate-500">{m.performed_by ?? '—'}</TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap font-mono tabular-nums">{formatDateTime(m.timestamp)}</TableCell>
                    </TableRow>
                  ))}
                  {filteredMovements.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-slate-400">
                        No matching stock movements.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
