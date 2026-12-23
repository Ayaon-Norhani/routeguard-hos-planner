import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import axios from 'axios';
import {
  LayoutDashboard,
  Navigation,
  Map as MapIcon,
  FileText,
  History,
  Sparkles,
  ChevronRight,
  MapPin,
  Layers,
  ArrowRight,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import { AppShell } from './components/AppShell';
import { TripSummary } from './components/TripSummary';
import { RouteMap, type Stop } from './components/RouteMap';
import { EldLogSheet, type DailyLog } from './components/EldLogSheet';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

interface TripRecord {
  id: number;
  current_location: string;
  pickup_location: string;
  dropoff_location: string;
  current_cycle_used: number;
  rest_strategy: string;
  created_at?: string;
  plan_data: {
    summary: {
      total_miles: number;
      total_driving_hrs: number;
      total_days: number;
      remaining_cycle_hrs: number;
      rest_strategy: string;
    };
    route_coordinates: [number, number][];
    stops: Stop[];
    daily_logs: DailyLog[];
  };
}

const PRESET_ROUTES = [
  {
    label: 'Midwest corridor',
    current_location: 'Dallas, TX',
    pickup_location: 'Oklahoma City, OK',
    dropoff_location: 'Chicago, IL',
    current_cycle_used: 12.5,
    rest_strategy: 'STANDARD_10',
  },
  {
    label: 'Cross-country haul',
    current_location: 'Los Angeles, CA',
    pickup_location: 'Phoenix, AZ',
    dropoff_location: 'New York, NY',
    current_cycle_used: 18,
    rest_strategy: 'STANDARD_10',
  },
  {
    label: 'High cycle restart',
    current_location: 'Atlanta, GA',
    pickup_location: 'Nashville, TN',
    dropoff_location: 'Denver, CO',
    current_cycle_used: 65,
    rest_strategy: 'SPLIT_7_3',
  },
];

const LOCATION_FIELDS = [
  ['current_location', 'Current location'],
  ['pickup_location', 'Pickup location'],
  ['dropoff_location', 'Dropoff location'],
] as const;

const TABS = ['overview', 'planner', 'route', 'logs'] as const;
type NavTab = (typeof TABS)[number];

const EMPTY_FORM = {
  current_location: '',
  pickup_location: '',
  dropoff_location: '',
  current_cycle_used: 0,
  rest_strategy: 'STANDARD_10',
};

const CARD = 'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6';
const INPUT =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white';
const CHIP =
  'cursor-pointer rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium hover:border-brand hover:text-brand disabled:opacity-60';

const getTabFromHash = (): NavTab => {
  const hash = window.location.hash.replace('#', '') as NavTab;
  return TABS.includes(hash) ? hash : 'overview';
};

const formatTripDate = (trip: TripRecord) => {
  const rawDate = trip.created_at || trip.plan_data?.daily_logs?.[0]?.date;
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(getTabFromHash);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTrip, setActiveTrip] = useState<TripRecord | null>(null);
  const [recentTrips, setRecentTrips] = useState<TripRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | 'ALL'>('ALL');
  const [serverStatus, setServerStatus] = useState<'ready' | 'waking' | 'offline'>('ready');

  const changeTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.history.replaceState(null, '', tab === 'overview' ? window.location.pathname : `#${tab}`);
  };

  const selectTripRecord = (trip: TripRecord) => {
    setActiveTrip(trip);
    setSelectedDay('ALL');
    setForm({
      current_location: trip.current_location,
      pickup_location: trip.pickup_location,
      dropoff_location: trip.dropoff_location,
      current_cycle_used: trip.current_cycle_used,
      rest_strategy: trip.rest_strategy || 'STANDARD_10',
    });
  };

  const fetchHistory = async () => {
    const res = await axios.get<TripRecord[]>(`${API_URL}/api/trips/`, { timeout: 15000 });
    setRecentTrips(res.data);
    setActiveTrip((current) => current ?? res.data[0] ?? null);
  };

  useEffect(() => {
    let timer: number | undefined;
    let cancelled = false;

    const connect = async (retriesLeft: number) => {
      try {
        await fetchHistory();
        if (!cancelled) setServerStatus('ready');
      } catch {
        if (cancelled) return;
        setServerStatus(retriesLeft > 0 ? 'waking' : 'offline');
        if (retriesLeft > 0) timer = window.setTimeout(() => connect(retriesLeft - 1), 5000);
      }
    };

    connect(12);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveTab(getTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const submitTrip = async (payload: typeof form) => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.post<TripRecord>(`${API_URL}/api/trips/`, payload);
      setActiveTrip(res.data);
      setSelectedDay('ALL');
      changeTab('overview');
      fetchHistory().catch(() => {});
    } catch (err) {
      if (axios.isAxiosError(err) && !err.response) {
        setError(`Can't reach the API at ${API_URL}. Check that the backend is running.`);
      } else {
        const message = axios.isAxiosError(err) ? err.response?.data?.error : undefined;
        setError(message ?? 'Failed to plan trip. Verify locations and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitTrip(form);
  };

  const handlePlanNewTrip = () => {
    setForm(EMPTY_FORM);
    setError('');
    changeTab('planner');
  };

  const applyPreset = ({ label: _label, ...trip }: (typeof PRESET_ROUTES)[number]) => {
    setForm(trip);
    submitTrip(trip);
  };

  const tripData = activeTrip?.plan_data;
  const remainingCycle = tripData?.summary.remaining_cycle_hrs ?? 70 - form.current_cycle_used;
  const fuelStopsCount = tripData?.stops.filter((s) => s.type === 'FUEL').length ?? 0;
  const visibleLogs =
    tripData?.daily_logs.filter((l) => selectedDay === 'ALL' || l.day_number === selectedDay) ?? [];

  const navItems: { id: NavTab; label: string; icon: ReactNode; badge?: string }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'planner', label: 'Planner', icon: <Navigation className="h-4 w-4" /> },
    { id: 'route', label: 'Route', icon: <MapIcon className="h-4 w-4" /> },
    {
      id: 'logs',
      label: 'Daily logs',
      icon: <FileText className="h-4 w-4" />,
      badge: tripData ? `${tripData.daily_logs.length}` : undefined,
    },
  ];

  return (
    <AppShell items={navItems} active={activeTab} onChange={changeTab} canExport={!!tripData}>
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {serverStatus !== 'ready' && (
          <p role="status" className="no-print flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-red-700">
            <TriangleAlert className="h-5 w-5 shrink-0" />
            {serverStatus === 'waking'
              ? 'Please wait. The server is starting up. Your trips will appear automatically once it is ready.'
              : "The server isn't responding. Please refresh the page in a moment."}
          </p>
        )}
        <TripSummary
          miles={tripData?.summary.total_miles ?? 0}
          drivingHours={tripData?.summary.total_driving_hrs ?? 0}
          days={tripData?.daily_logs.length ?? 0}
          fuelStops={fuelStopsCount}
          remainingCycle={remainingCycle}
          onNewTrip={handlePlanNewTrip}
        />

        {(activeTab === 'overview' || activeTab === 'planner') && (
          <section className={`${CARD} no-print`}>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto flex items-center gap-2 text-lg font-bold">
                <Sparkles className="h-4 w-4 text-brand" /> Plan your route
              </h2>
              {PRESET_ROUTES.map((p) => (
                <button key={p.label} type="button" disabled={loading} onClick={() => applyPreset(p)} className={CHIP}>
                  {p.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {LOCATION_FIELDS.map(([key, label]) => (
                  <label key={key} className="text-sm font-medium text-slate-600">
                    {label}
                    <input
                      required
                      value={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      className={INPUT}
                    />
                  </label>
                ))}
                <label className="text-sm font-medium text-slate-600">
                  Cycle hours used
                  <input
                    type="number"
                    min="0"
                    max="70"
                    step="0.5"
                    required
                    value={form.current_cycle_used}
                    onChange={(e) => setForm({ ...form, current_cycle_used: parseFloat(e.target.value) || 0 })}
                    className={INPUT}
                  />
                </label>
                <label className="text-sm font-medium text-slate-600">
                  Rest strategy
                  <select
                    value={form.rest_strategy}
                    onChange={(e) => setForm({ ...form, rest_strategy: e.target.value })}
                    className={INPUT}
                  >
                    <option value="STANDARD_10">Standard 10-hr reset</option>
                    <option value="SPLIT_7_3">Sleeper split (7 + 3)</option>
                  </select>
                </label>
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {recentTrips.length > 0 && <History className="h-4 w-4 text-slate-400" />}
                {recentTrips.slice(0, 3).map((t) => (
                  <button key={t.id} type="button" onClick={() => selectTripRecord(t)} className={CHIP}>
                    {t.current_location} to {t.dropoff_location}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setForm(EMPTY_FORM);
                    setError('');
                  }}
                  className={`${CHIP} ml-auto flex items-center gap-1.5`}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Clear
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="cursor-pointer rounded-full bg-brand px-6 py-3 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60"
                >
                  {loading ? 'Generating…' : 'Generate route and logs'}
                </button>
              </div>
            </form>
          </section>
        )}

        {tripData && (activeTab === 'overview' || activeTab === 'route') && (
          <div className="no-print grid gap-6 lg:grid-cols-3">
            <section className={`${CARD} lg:col-span-2`}>
              <h2 className="text-lg font-bold">Your route</h2>
              <p className="mb-4 text-sm text-slate-500">
                {activeTrip?.current_location} to {activeTrip?.pickup_location} to {activeTrip?.dropoff_location}
                {tripData.summary.rest_strategy === 'SPLIT_7_3' ? ' (7+3 sleeper split)' : ' (10-hour reset)'}
              </p>
              <RouteMap coordinates={tripData.route_coordinates} stops={tripData.stops} />
            </section>

            <section className={CARD}>
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
                <MapPin className="h-4 w-4 text-brand" /> Stops
              </h2>
              <ol className="max-h-[480px] space-y-4 overflow-y-auto">
                {tripData.stops.map((s, i) => (
                  <li key={i} className="border-l-2 border-brand pl-3 text-sm">
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-brand">{s.location}</div>
                    <div className="text-xs text-slate-500">{s.time}</div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}

        {activeTab === 'overview' && (
          <section className={`${CARD} no-print`}>
            <h2 className="mb-3 text-lg font-bold">Recent trips</h2>
            {recentTrips.length === 0 && (
              <p className="text-sm text-slate-500">No trips yet. Plan your first route above.</p>
            )}
            <ul className="divide-y divide-slate-100">
              {recentTrips.slice(0, 5).map((trip) => (
                <li key={trip.id}>
                  <button
                    type="button"
                    onClick={() => selectTripRecord(trip)}
                    aria-pressed={activeTrip?.id === trip.id}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50"
                  >
                    <span className="flex-1">
                      <span className="block font-semibold">
                        {trip.current_location} to {trip.dropoff_location}
                      </span>
                      <span className="text-xs text-slate-500">
                        RG-{2000 + trip.id}, {formatTripDate(trip)}
                      </span>
                    </span>
                    <span className="tabular-nums">{trip.plan_data?.summary?.total_miles} mi</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tripData && (activeTab === 'overview' || activeTab === 'logs') && (
          <section className="space-y-4">
            <div className="no-print flex flex-wrap items-center gap-2">
              <h2 className="mr-auto flex items-center gap-2 text-lg font-bold">
                <Layers className="h-5 w-5 text-brand" /> Daily logs
              </h2>
              {(['ALL', ...tripData.daily_logs.map((l) => l.day_number)] as const).map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`${CHIP} ${selectedDay === day ? 'bg-brand !text-white' : 'bg-white'}`}
                >
                  {day === 'ALL' ? 'All days' : `Day ${day}`}
                </button>
              ))}
              {activeTab !== 'logs' && (
                <button
                  type="button"
                  onClick={() => changeTab('logs')}
                  className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-brand"
                >
                  Logs only <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
            {visibleLogs.map((log) => (
              <EldLogSheet key={log.day_number} log={log} />
            ))}
          </section>
        )}
      </main>
    </AppShell>
  );
}