import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Truck,
  LayoutDashboard,
  Navigation,
  Map as MapIcon,
  FileText,
  Printer,
  History,
  ShieldCheck,
  Sparkles,
  Clock,
  Route,
  Fuel,
  Gauge,
  Plus,
  ChevronRight,
  MapPin,
  Layers,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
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
    label: 'Midwest Corridor (1,000 mi)',
    current_location: 'Dallas, TX',
    pickup_location: 'Oklahoma City, OK',
    dropoff_location: 'Chicago, IL',
    current_cycle_used: 12.5,
    rest_strategy: 'STANDARD_10',
  },
  {
    label: 'Cross-Country Haul (2,800 mi • Fuel + Multi-Day)',
    current_location: 'Los Angeles, CA',
    pickup_location: 'Phoenix, AZ',
    dropoff_location: 'New York, NY',
    current_cycle_used: 18.0,
    rest_strategy: 'STANDARD_10',
  },
  {
    label: 'High Cycle (65/70 Hrs • 34-Hr Restart)',
    current_location: 'Atlanta, GA',
    pickup_location: 'Nashville, TN',
    dropoff_location: 'Denver, CO',
    current_cycle_used: 65.0,
    rest_strategy: 'SPLIT_7_3',
  },
];

const STOP_BADGE_COLORS: Record<string, string> = {
  START: 'bg-slate-800 text-white',
  PICKUP: 'bg-[#1e3a8a] text-white',
  DROPOFF: 'bg-emerald-600 text-white',
  FUEL: 'bg-amber-500 text-white',
  REST: 'bg-indigo-600 text-white',
  BREAK: 'bg-sky-600 text-white',
};

type NavTab = 'overview' | 'planner' | 'route' | 'logs';

const EMPTY_FORM = {
  current_location: '',
  pickup_location: '',
  dropoff_location: '',
  current_cycle_used: 0,
  rest_strategy: 'STANDARD_10',
};

const formatTripDate = (trip: TripRecord) => {
  const rawDate = trip.created_at || trip.plan_data?.daily_logs?.[0]?.date;
  if (!rawDate) {
    return new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
};

export default function App() {
  const getInitialTab = (): NavTab => {
    const hash = window.location.hash.replace('#', '') as NavTab;
    return ['overview', 'planner', 'route', 'logs'].includes(hash) ? hash : 'overview';
  };

  const [activeTab, setActiveTab] = useState<NavTab>(getInitialTab);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTrip, setActiveTrip] = useState<TripRecord | null>(null);
  const [recentTrips, setRecentTrips] = useState<TripRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<number | 'ALL'>('ALL');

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
    try {
      const res = await axios.get(`${API_URL}/api/trips/`);
      setRecentTrips(res.data);
      if (res.data.length > 0 && !activeTrip) {
        setActiveTrip(res.data[0]);
      }
    } catch {
      // Ignore while backend wakes up
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveTab(getInitialTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const submitTrip = async (payload: typeof form) => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_URL}/api/trips/`, payload);
      setActiveTrip(res.data);
      setSelectedDay('ALL');
      changeTab('overview');
      fetchHistory();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to plan trip. Verify locations and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitTrip(form);
  };

  const handlePlanNewTrip = () => {
    setForm(EMPTY_FORM);
    setError('');
    changeTab('planner');
  };

  const applyPreset = (preset: (typeof PRESET_ROUTES)[number]) => {
    const nextForm = {
      current_location: preset.current_location,
      pickup_location: preset.pickup_location,
      dropoff_location: preset.dropoff_location,
      current_cycle_used: preset.current_cycle_used,
      rest_strategy: preset.rest_strategy,
    };
    setForm(nextForm);
    submitTrip(nextForm);
  };

  const tripData = activeTrip?.plan_data;
  const remainingCycle = tripData ? tripData.summary.remaining_cycle_hrs : 70 - form.current_cycle_used;
  const usedCycle = Math.max(0, Number((70 - remainingCycle).toFixed(1)));
  const fuelStopsCount = tripData ? tripData.stops.filter((s) => s.type === 'FUEL').length : 0;

  // SVG Donut Gauge math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const remainingRatio = Math.max(0, Math.min(1, remainingCycle / 70));
  const strokeDashoffset = circumference * (1 - remainingRatio);

  const visibleLogs =
    tripData && selectedDay !== 'ALL'
      ? tripData.daily_logs.filter((l) => l.day_number === selectedDay)
      : tripData?.daily_logs || [];

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'planner', label: 'Trip Planner', icon: <Navigation className="w-4 h-4" /> },
    { id: 'route', label: 'Route & Stops', icon: <MapIcon className="w-4 h-4" /> },
    {
      id: 'logs',
      label: 'ELD Daily Logs',
      icon: <FileText className="w-4 h-4" />,
      badge: tripData ? `${tripData.daily_logs.length}` : undefined,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex font-sans antialiased">
      {/* Left SaaS Sidebar — Clean Aligned Brand & Compliance Footer */}
      <aside className="w-64 bg-white border-r border-slate-200/90 hidden lg:flex flex-col justify-between shrink-0 sticky top-0 h-screen no-print">
        <div>
          {/* Aligned Logo & Brand Name */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 p-2 rounded-xl shadow-sm shrink-0 flex items-center justify-center">
              <Truck className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">RouteGuard ELD</span>
          </div>

          {/* Navigation Menu */}
          <div className="px-3 py-5">
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => changeTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-50/90 text-[#1e3a8a] font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={isActive ? 'text-[#1e3a8a]' : 'text-slate-400'}>{item.icon}</span>
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="text-[11px] font-semibold bg-[#1e3a8a] text-white px-2 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    ) : (
                      isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#1e3a8a]" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Compliance Card */}
        <div className="p-4 border-t border-slate-100">
          <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-3.5 text-xs space-y-1">
            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> FMCSA 49 CFR § 395
            </div>
            <p className="text-slate-500 leading-relaxed text-[11px]">
              Property-carrying 70-hr / 8-day rule engine with automatic 1,000-mi fueling &amp; rest breaks.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="bg-white/95 backdrop-blur border-b border-slate-200/80 px-6 py-3.5 sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Workspace</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-900">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          {/* Mobile Brand & Nav */}
          <div className="flex lg:hidden items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 mr-2">
              <div className="bg-gradient-to-br from-blue-500 to-blue-700 p-1.5 rounded-lg">
                <Truck className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-sm text-slate-900">RouteGuard ELD</span>
            </div>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => changeTab(item.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                    activeTab === item.id ? 'bg-white text-[#1e3a8a] font-semibold shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-emerald-50 text-emerald-700 border border-emerald-200/90 px-3 py-1.5 rounded-full font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Live HOS Engine
            </span>
            {tripData && (
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl border border-slate-200 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" /> Export PDF
              </button>
            )}
          </div>
        </header>

        <main className="max-w-6xl w-full mx-auto px-6 py-7 space-y-6">
          {/* Greeting & Primary CTA Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 no-print">
            <div>
              <div className="text-xs font-medium text-slate-400 mb-1">{todayFormatted}</div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                RouteGuard ELD
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                FMCSA Property-Carrying 70-Hr/8-Day HOS Route &amp; Log Engine
              </p>
            </div>
            <button
              type="button"
              onClick={handlePlanNewTrip}
              className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-2xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Plan a new trip
            </button>
          </div>

          {/* 4 KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Total Trip Distance</span>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-slate-500">
                  <Route className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold tracking-tight text-slate-900">
                  {tripData ? `${tripData.summary.total_miles} mi` : '0 mi'}
                </div>
                <div className="text-xs text-emerald-600 font-medium mt-1">
                  {tripData ? `${tripData.daily_logs.length} day(s) scheduled` : 'Ready to calculate'}
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Remaining Cycle</span>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-slate-500">
                  <Gauge className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold tracking-tight text-slate-900">
                  {remainingCycle.toFixed(1)} hrs
                </div>
                <div className="text-xs text-slate-400 font-medium mt-1">of 70-hour / 8-day cycle</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Total Driving Time</span>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-slate-500">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold tracking-tight text-slate-900">
                  {tripData ? `${tripData.summary.total_driving_hrs} hrs` : '11.0 hrs'}
                </div>
                <div className="text-xs text-emerald-600 font-medium mt-1">11-hr daily cap enforced</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Scheduled Fuel Stops</span>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-slate-500">
                  <Fuel className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold tracking-tight text-slate-900">
                  {fuelStopsCount} {fuelStopsCount === 1 ? 'stop' : 'stops'}
                </div>
                <div className="text-xs text-slate-400 font-medium mt-1">1 stop every 1,000 miles</div>
              </div>
            </div>
          </div>

          {/* Trip Planner Input Panel */}
          {(activeTab === 'overview' || activeTab === 'planner') && (
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-6 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Sparkles className="w-3.5 h-3.5 text-[#1e3a8a]" /> Quick Test Scenarios
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_ROUTES.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      disabled={loading}
                      onClick={() => applyPreset(p)}
                      className="text-xs font-medium bg-slate-50 hover:bg-blue-50 hover:text-[#1e3a8a] hover:border-blue-200 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-full transition cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Current Location
                    </label>
                    <input
                      type="text"
                      required
                      value={form.current_location}
                      onChange={(e) => setForm({ ...form, current_location: e.target.value })}
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-[#1e3a8a] outline-none transition"
                      placeholder="e.g. Dallas, TX"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Pickup Location
                    </label>
                    <input
                      type="text"
                      required
                      value={form.pickup_location}
                      onChange={(e) => setForm({ ...form, pickup_location: e.target.value })}
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-[#1e3a8a] outline-none transition"
                      placeholder="e.g. Oklahoma City, OK"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Dropoff Location
                    </label>
                    <input
                      type="text"
                      required
                      value={form.dropoff_location}
                      onChange={(e) => setForm({ ...form, dropoff_location: e.target.value })}
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-[#1e3a8a] outline-none transition"
                      placeholder="e.g. Chicago, IL"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Cycle Used (0–70 Hrs)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="70"
                      required
                      value={form.current_cycle_used}
                      onChange={(e) => setForm({ ...form, current_cycle_used: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-[#1e3a8a] outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Rest Strategy
                    </label>
                    <select
                      value={form.rest_strategy}
                      onChange={(e) => setForm({ ...form, rest_strategy: e.target.value })}
                      className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-[#1e3a8a] outline-none transition"
                    >
                      <option value="STANDARD_10">Standard 10-Hr Reset</option>
                      <option value="SPLIT_7_3">Sleeper Split (7 + 3 Hrs)</option>
                    </select>
                  </div>
                </div>

                {error && (
                  <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl text-xs font-medium">
                    {error}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  {recentTrips.length > 0 ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 overflow-x-auto">
                      <History className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="font-medium">Quick load:</span>
                      {recentTrips.slice(0, 3).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => selectTripRecord(t)}
                          className="bg-slate-50 hover:bg-blue-50 hover:text-[#1e3a8a] hover:border-blue-200 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition cursor-pointer"
                        >
                          {t.current_location} → {t.dropoff_location}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2.5 ml-auto">
                    {(form.current_location || form.pickup_location || form.dropoff_location) && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm(EMPTY_FORM);
                          setError('');
                        }}
                        className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Clear
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="bg-[#1e3a8a] hover:bg-[#1e40af] disabled:opacity-60 text-white font-semibold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-2xs transition cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {loading ? 'Simulating Route & Logs...' : 'Generate Route & ELD Logs'}
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          {/* Overview Split Grid: Route at a Glance + Circular HOS Donut Card */}
          {tripData && (activeTab === 'overview' || activeTab === 'route') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
              <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-base text-slate-900">Your route at a glance</h2>
                    <p className="text-xs text-slate-500">
                      {activeTrip?.current_location} → {activeTrip?.pickup_location} → {activeTrip?.dropoff_location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => changeTab('logs')}
                    className="text-xs font-semibold text-[#1e3a8a] hover:text-blue-700 flex items-center gap-1 transition cursor-pointer"
                  >
                    View daily logs <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <RouteMap coordinates={tripData.route_coordinates} stops={tripData.stops} />
              </div>

              {/* Right Column: Circular HOS Donut Gauge + Stops List */}
              <div className="lg:col-span-4 space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">Hours of service</h3>
                      <p className="text-xs text-slate-400">70-hour / 8-day cycle status</p>
                    </div>
                    <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                      Compliant
                    </span>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke="#e2e8f0"
                          strokeWidth="8"
                        />
                        <circle
                          cx="48"
                          cy="48"
                          r={radius}
                          fill="none"
                          stroke="#1e3a8a"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-base font-bold text-slate-900">{remainingCycle.toFixed(0)}h</span>
                        <span className="text-[10px] text-slate-400 font-medium">remaining</span>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="text-slate-400">70-hour cycle</div>
                        <div className="font-semibold text-slate-900">{usedCycle}h / 70h used</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Rest strategy</div>
                        <div className="font-semibold text-slate-900">
                          {tripData.summary.rest_strategy === 'SPLIT_7_3' ? '7+3 Sleeper Split' : '10-Hr Standard'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs max-h-[300px] flex flex-col">
                  <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-500 mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1e3a8a]" /> Scheduled Stops
                    </span>
                    <span className="text-slate-400">{tripData.stops.length} total</span>
                  </h3>
                  <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
                    {tripData.stops.map((s, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{s.title}</span>
                          <span
                            className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                              STOP_BADGE_COLORS[s.type] || 'bg-slate-600 text-white'
                            }`}
                          >
                            {s.type}
                          </span>
                        </div>
                        <div className="text-[#1e3a8a] font-medium">{s.location}</div>
                        <div className="text-slate-400 font-mono text-[10px]">{s.time}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Recent Trips Table Section on Main Dashboard */}
          {activeTab === 'overview' && (
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden no-print">
              <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">Recent Trips</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Your latest activity on the road</p>
                </div>
                {recentTrips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => changeTab('logs')}
                    className="text-xs font-semibold text-[#1e3a8a] hover:text-blue-700 flex items-center gap-1 transition cursor-pointer"
                  >
                    View all <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {recentTrips.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs text-slate-500">
                  No trips recorded yet. Use the Trip Planner above to generate your first route and ELD logs.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-6">Trip</th>
                        <th className="py-3 px-6">Route</th>
                        <th className="py-3 px-6">Date</th>
                        <th className="py-3 px-6">Distance</th>
                        <th className="py-3 px-6">Status</th>
                        <th className="py-3 px-4 text-right" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {recentTrips.slice(0, 5).map((trip) => {
                        const isSelected = activeTrip?.id === trip.id;
                        const miles = trip.plan_data?.summary?.total_miles;
                        return (
                          <tr
                            key={trip.id}
                            onClick={() => selectTripRecord(trip)}
                            className={`transition cursor-pointer ${
                              isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3.5 px-6 font-semibold text-[#1e3a8a] whitespace-nowrap">
                              RG-{2000 + trip.id}
                            </td>
                            <td className="py-3.5 px-6 font-medium text-slate-900 whitespace-nowrap">
                              <span>{trip.current_location}</span>
                              <span className="text-slate-400 mx-2">→</span>
                              <span>{trip.dropoff_location}</span>
                            </td>
                            <td className="py-3.5 px-6 text-xs text-slate-500 whitespace-nowrap">
                              {formatTripDate(trip)}
                            </td>
                            <td className="py-3.5 px-6 text-xs font-medium text-slate-600 whitespace-nowrap">
                              {miles ? `${miles} mi` : '—'}
                            </td>
                            <td className="py-3.5 px-6 whitespace-nowrap">
                              {isSelected ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-[#1e3a8a] border border-blue-200/80">
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                  Completed
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right text-slate-400">
                              <ChevronRight className="w-4 h-4 inline" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Daily ELD Log Sheets Section */}
          {tripData && (activeTab === 'overview' || activeTab === 'logs') && (
            <section className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#1e3a8a]" />
                  Driver&apos;s Daily Logs ({tripData.daily_logs.length}{' '}
                  {tripData.daily_logs.length === 1 ? 'Sheet' : 'Sheets'})
                </h2>

                {tripData.daily_logs.length > 1 && (
                  <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setSelectedDay('ALL')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        selectedDay === 'ALL'
                          ? 'bg-[#1e3a8a] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      All Sheets ({tripData.daily_logs.length})
                    </button>
                    {tripData.daily_logs.map((l) => (
                      <button
                        key={l.day_number}
                        type="button"
                        onClick={() => setSelectedDay(l.day_number)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          selectedDay === l.day_number
                            ? 'bg-[#1e3a8a] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Day {l.day_number}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-6">
                {visibleLogs.map((log) => (
                  <EldLogSheet key={log.day_number} log={log} />
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}