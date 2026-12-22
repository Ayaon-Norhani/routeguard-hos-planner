import { Plus } from 'lucide-react';

interface Props {
  miles: number;
  drivingHours: number;
  days: number;
  fuelStops: number;
  remainingCycle: number;
  onNewTrip: () => void;
}

export function TripSummary({ miles, drivingHours, days, fuelStops, remainingCycle, onNewTrip }: Props) {
  const stats = [
    ['Distance', miles.toLocaleString(), 'mi'],
    ['Driving time', drivingHours, 'hrs'],
    ['Schedule', days, days === 1 ? 'day' : 'days'],
    ['Fuel stops', fuelStops, ''],
  ];
  const remainingPercent = Math.max(0, Math.min(100, (remainingCycle / 70) * 100));

  return (
    <section className="no-print overflow-hidden rounded-2xl bg-brand-dark p-2 text-white shadow-xl shadow-brand-dark/15">
      <div className="rounded-xl border-2 border-white/25 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">Trip dashboard</h1>
            <p className="mt-1 text-sm text-emerald-100/80">Property-carrying, 70-hour / 8-day hours of service</p>
          </div>
          <button type="button" onClick={onNewTrip} className="flex cursor-pointer items-center gap-2 rounded-full bg-signal px-5 py-3 text-sm font-bold text-black hover:brightness-105">
            <Plus className="h-4 w-4" /> Plan a new trip
          </button>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-4">
          {stats.map(([label, value, unit]) => (
            <div key={label}>
              <dt className="text-sm text-emerald-100/70">{label}</dt>
              <dd className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">
                {value} <span className="text-base font-semibold text-emerald-100/70">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-8">
          <div className="mb-2 flex justify-between text-sm">
            <span>Cycle hours remaining</span>
            <strong className="tabular-nums">{remainingCycle.toFixed(1)} of 70</strong>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-signal" style={{ width: `${remainingPercent}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}