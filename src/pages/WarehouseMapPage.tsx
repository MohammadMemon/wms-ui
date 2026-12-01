import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PackagePlus, RefreshCw, Search } from 'lucide-react';
import { api, ApiError, WarehouseState } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const COLS = ['A', 'B', 'C', 'D', 'E'];
const ROWS = ['1', '2', '3', '4', '5'];

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function WarehouseMapPage() {
  const { user } = useAuth();
  const canOperate = user?.role === 'technician' || user?.role === 'admin';

  const [warehouse, setWarehouse] = useState<WarehouseState | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);
  const [shiftTarget, setShiftTarget] = useState('');
  const [unloadError, setUnloadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [loadOpen, setLoadOpen] = useState(false);
  const [palletNumber, setPalletNumber] = useState('');
  const [barcode, setBarcode] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [destination, setDestination] = useState('');
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reqIdRef = useRef(0);

  const fetchWarehouse = useCallback(async (signal?: AbortSignal) => {
    const id = ++reqIdRef.current;
    try {
      const data = await api.getWarehouse(signal);
      if (id === reqIdRef.current) {
        setWarehouse(data);
        setError('');
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      if (id === reqIdRef.current) {
        setError(err instanceof ApiError ? err.message : 'Failed to load warehouse map.');
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchWarehouse(controller.signal);
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        fetchWarehouse(controller.signal);
      }
    }, 3000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [fetchWarehouse]);

  const freeSlots = warehouse?.grid.filter((s) => !s.is_transfer_point && !s.occupied) ?? [];
  const selectedSlot = selectedLocation
    ? warehouse?.grid.find((s) => s.location === selectedLocation && s.occupied && s.pallet) ?? null
    : null;

  const openLoadDialog = (prefillLocation?: string) => {
    setLoadError('');
    setPalletNumber('');
    setBarcode('');
    setItemName('');
    setQuantity('1');
    setDestination(prefillLocation || freeSlots[0]?.location || '');
    setLoadOpen(true);
  };

  const handleLoadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadError('');
    setSubmitting(true);
    try {
      const updated = await api.loadPallet({
        pallet_number: palletNumber,
        barcode,
        item_name: itemName,
        quantity: Number(quantity),
        location: destination,
      });
      reqIdRef.current++;
      setWarehouse(updated);
      setLoadOpen(false);
      setFeedback(`Loaded ${palletNumber.trim()} into ${destination}.`);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Failed to load pallet.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnload = async (location: string) => {
    setUnloadError('');
    setSubmitting(true);
    try {
      const updated = await api.unloadPallet(location);
      reqIdRef.current++;
      setWarehouse(updated);
      setSelectedLocation(null);
      setFeedback(`Unloaded pallet from ${location} via transfer point A1.`);
    } catch (err) {
      setUnloadError(err instanceof ApiError ? err.message : 'Failed to unload pallet.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShift = async (fromLocation: string) => {
    if (!shiftTarget) return;
    setUnloadError('');
    setSubmitting(true);
    try {
      const updated = await api.shiftPallet(fromLocation, shiftTarget);
      reqIdRef.current++;
      setWarehouse(updated);
      setSelectedLocation(null);
      setFeedback(`Shifted pallet from ${fromLocation} to ${shiftTarget}.`);
    } catch (err) {
      setUnloadError(err instanceof ApiError ? err.message : 'Failed to shift pallet.');
    } finally {
      setSubmitting(false);
    }
  };

  const slotMap = new Map(warehouse?.grid.map((s) => [s.location, s]));
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">Warehouse Floor Map</h1>
          <p className="text-sm text-slate-500 font-mono tabular-nums">
            {warehouse
              ? `${warehouse.occupied_count} / ${warehouse.capacity} occupied · ${warehouse.free_count} free`
              : 'Loading floor state...'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px] sm:flex-none sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              aria-label="Filter warehouse floor"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pallet, barcode, item..."
              className="pl-8"
            />
          </div>
          <Button variant="outline" onClick={() => fetchWarehouse()} title="Refresh map">
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          {canOperate && (
            <Button onClick={() => openLoadDialog()} disabled={freeSlots.length === 0}>
              <PackagePlus className="h-4 w-4" />
              Load Pallet
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div role="status" className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            <strong className="text-slate-600">A1</strong> Transfer
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Occupied
          </span>
        </div>
        {warehouse?.last_movement && (
          <span className="text-slate-400 font-mono text-[11px]">
            Last:{' '}
            <strong className="text-slate-600">
              {warehouse.last_movement.movement_type.toUpperCase()} {warehouse.last_movement.pallet_number}
            </strong>{' '}
            (
            {warehouse.last_movement.movement_type === 'shift' && warehouse.last_movement.from_location
              ? `${warehouse.last_movement.from_location} → ${warehouse.last_movement.location}`
              : warehouse.last_movement.location}
            )
          </span>
        )}
      </div>

      <Card>
        <CardContent className="p-2 sm:p-4">
          <div className="grid grid-cols-[16px_repeat(5,minmax(0,1fr))] gap-1 sm:grid-cols-[24px_repeat(5,minmax(0,1fr))] sm:gap-2 items-center">
            <div />
            {COLS.map((c) => (
              <div key={c} className="text-center text-[10px] font-semibold text-slate-400 uppercase">
                {c}
              </div>
            ))}

            {ROWS.map((r) => (
              <React.Fragment key={r}>
                <div className="text-center text-[10px] font-semibold text-slate-400">{r}</div>
                {COLS.map((c) => {
                  const loc = `${c}${r}`;
                  const slot = slotMap.get(loc);
                  const isTransfer = loc === 'A1';
                  const isOccupied = Boolean(slot?.occupied);
                  const pallet = slot?.pallet;
                  const matchesSearch =
                    !normalizedQuery ||
                    loc.toLowerCase().includes(normalizedQuery) ||
                    (pallet &&
                      (pallet.pallet_number.toLowerCase().includes(normalizedQuery) ||
                        pallet.barcode.toLowerCase().includes(normalizedQuery) ||
                        pallet.item_name.toLowerCase().includes(normalizedQuery)));

                  return (
                    <button
                      key={loc}
                      type="button"
                      data-testid={`slot-${loc}`}
                      disabled={isTransfer || (!isOccupied && !canOperate)}
                      onClick={() => {
                        if (!slot || isTransfer) return;
                        if (isOccupied) {
                          setUnloadError('');
                          setShiftTarget(freeSlots[0]?.location || '');
                          setSelectedLocation(loc);
                        } else if (canOperate) {
                          openLoadDialog(loc);
                        }
                      }}
                      className={cn(
                        'flex min-w-0 overflow-hidden min-h-[76px] sm:min-h-[88px] flex-col items-start justify-between rounded border p-1 sm:p-2 text-left transition-colors',
                        isTransfer && 'border-amber-200 bg-amber-50/60 text-amber-900 cursor-default',
                        !isTransfer &&
                          !isOccupied &&
                          'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100',
                        !isTransfer &&
                          isOccupied &&
                          'border-l-[3px] border-l-rose-600 border-rose-200 bg-rose-50/70 text-slate-800 hover:bg-rose-100 cursor-pointer',
                        !isTransfer && !isOccupied && !canOperate && 'cursor-default',
                        normalizedQuery && isOccupied && matchesSearch && 'ring-2 ring-blue-500 ring-offset-1',
                        normalizedQuery && !matchesSearch && 'opacity-30'
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className={cn(
                          'text-[10px] sm:text-xs font-semibold font-mono',
                          isOccupied ? 'text-rose-800' : isTransfer ? 'text-amber-800' : 'text-emerald-800'
                        )}>
                          {loc}
                        </span>
                        {!isTransfer && (
                          <span className={cn(
                            'hidden sm:inline text-[9px] font-semibold uppercase tracking-wide',
                            isOccupied ? 'text-rose-700' : 'text-emerald-700'
                          )}>
                            {isOccupied ? 'Occupied' : 'Free'}
                          </span>
                        )}
                      </div>
                      <div className="w-full mt-auto">
                        {isTransfer ? (
                          <span className="block text-[10px] font-medium text-amber-700">Transfer</span>
                        ) : isOccupied && pallet ? (
                          <>
                            <span className="block sm:hidden text-[9px] font-semibold uppercase text-rose-700">
                              Occupied
                            </span>
                            <span className="block w-full truncate text-[10px] sm:text-[11px] font-semibold font-mono text-slate-800">
                              {pallet.pallet_number}
                            </span>
                            <span className="hidden sm:block w-full truncate text-[10px] text-slate-500">
                              {pallet.item_name} · {pallet.quantity}
                            </span>
                          </>
                        ) : (
                          <span className="block sm:hidden text-[10px] font-medium text-emerald-700">Free</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Pallet Details + Unload Dialog */}
      <Dialog
        open={Boolean(selectedSlot?.pallet)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLocation(null);
            setUnloadError('');
          }
        }}
        title={`Slot ${selectedSlot?.location ?? ''} — Pallet Details`}
      >
        {selectedSlot?.pallet && (
          <div className="space-y-4">
            {unloadError && (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {unloadError}
              </div>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-slate-500">Pallet Number</dt>
              <dd className="font-mono font-medium tabular-nums">{selectedSlot.pallet.pallet_number}</dd>
              <dt className="text-slate-500">Barcode</dt>
              <dd className="font-mono font-medium tabular-nums">{selectedSlot.pallet.barcode}</dd>
              <dt className="text-slate-500">Item Name</dt>
              <dd className="font-medium">{selectedSlot.pallet.item_name}</dd>
              <dt className="text-slate-500">Quantity</dt>
              <dd className="font-mono font-medium tabular-nums">{selectedSlot.pallet.quantity}</dd>
              <dt className="text-slate-500">Location</dt>
              <dd className="font-mono font-medium">{selectedSlot.pallet.location}</dd>
              <dt className="text-slate-500">Loaded At</dt>
              <dd className="font-mono text-xs font-medium tabular-nums">{formatDateTime(selectedSlot.pallet.loaded_at)}</dd>
            </dl>
            {canOperate && freeSlots.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                <label htmlFor="shift_destination" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Shift to Free Slot
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="shift_destination"
                    aria-label="Shift destination"
                    value={shiftTarget}
                    onChange={(e) => setShiftTarget(e.target.value)}
                    className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-2 text-sm font-mono"
                  >
                    {freeSlots.map((s) => (
                      <option key={s.location} value={s.location}>
                        {s.location}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting || !shiftTarget}
                    onClick={() => handleShift(selectedSlot.location)}
                  >
                    Shift Pallet
                  </Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedLocation(null)}>
                Close
              </Button>
              {canOperate && (
                <Button
                  variant="destructive"
                  disabled={submitting}
                  onClick={() => handleUnload(selectedSlot.location)}
                  className="text-rose-600 hover:text-white hover:bg-rose-600"
                >
                  {submitting ? 'Unloading...' : 'Unload Pallet'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Load Pallet Dialog */}
      <Dialog open={loadOpen} onOpenChange={setLoadOpen} title="Load Pallet at A1">
        <form onSubmit={handleLoadSubmit} className="space-y-3">
          {loadError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {loadError}
            </div>
          )}
          <div className="space-y-1">
            <label htmlFor="pallet_number" className="text-sm font-medium text-slate-700">
              Pallet Number
            </label>
            <Input
              id="pallet_number"
              required
              value={palletNumber}
              onChange={(e) => setPalletNumber(e.target.value)}
              placeholder="e.g. PLT-2001"
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="barcode" className="text-sm font-medium text-slate-700">
              Barcode
            </label>
            <Input
              id="barcode"
              required
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="e.g. BC-99001"
              className="font-mono"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="item_name" className="text-sm font-medium text-slate-700">
              Item / Product Name
            </label>
            <Input
              id="item_name"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Steel Bearings"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="quantity" className="text-sm font-medium text-slate-700">
                Quantity
              </label>
              <Input
                id="quantity"
                type="number"
                min={1}
                max={100000}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="destination" className="text-sm font-medium text-slate-700">
                Destination
              </label>
              <select
                id="destination"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm font-mono"
              >
                {freeSlots.map((s) => (
                  <option key={s.location} value={s.location}>
                    {s.location}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 mt-1 -mx-5 px-5 -mb-5 pb-4 bg-slate-50">
            <Button type="button" variant="outline" onClick={() => setLoadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !destination}>
              {submitting ? 'Loading...' : 'Submit Load'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
