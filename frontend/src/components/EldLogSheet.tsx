import React, { useState } from 'react';
import { CheckCircle2, FileText, MapPin } from 'lucide-react';

interface Segment {
  status: 'OFF_DUTY' | 'SLEEPER_BERTH' | 'DRIVING' | 'ON_DUTY';
  start_min: number;
  end_min: number;
  mins: number;
  location: string;
  remark: string;
}

interface Remark {
  time: string;
  minute: number;
  location: string;
  note: string;
}

export interface DailyLog {
  day_number: number;
  date: string;
  month: string;
  day: string;
  year: string;
  from_location: string;
  to_location: string;
  total_miles: number;
  segments: Segment[];
  remarks: Remark[];
  totals: {
    off_duty: number;
    sleeper_berth: number;
    driving: number;
    on_duty: number;
    total: number;
  };
  recap: {
    on_duty_today: number;
    cycle_used_total: number;
    available_tomorrow: number;
  };
}

const ROW_INDEX: Record<Segment['status'], number> = {
  OFF_DUTY: 0,
  SLEEPER_BERTH: 1,
  DRIVING: 2,
  ON_DUTY: 3,
};

const STATUS_LABELS: Record<Segment['status'], string> = {
  OFF_DUTY: 'Off Duty',
  SLEEPER_BERTH: 'Sleeper Berth',
  DRIVING: 'Driving',
  ON_DUTY: 'On Duty (Not Driving)',
};

const formatMins = (m: number) => {
  const hr = Math.floor(m / 60);
  const mn = m % 60;
  return `${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
};

export const EldLogSheet: React.FC<{ log: DailyLog }> = ({ log }) => {
  const [hoveredSeg, setHoveredSeg] = useState<Segment | null>(null);

  // Screen SVG coordinates
  const leftMargin = 152;
  const gridWidth = 720;
  const topMargin = 38;
  const rowHeight = 34;
  const gridHeight = rowHeight * 4;

  const getX = (minute: number) => leftMargin + (minute / 1440) * gridWidth;
  const getY = (status: Segment['status']) => topMargin + ROW_INDEX[status] * rowHeight + rowHeight / 2;

  // Print Paper-Log SVG coordinates (matches Blank Paper Log_2.png)
  const pLeft = 112;
  const pWidth = 720;
  const pTop = 34;
  const pRowH = 26;
  const pGridH = pRowH * 4;

  const getPrintX = (minute: number) => pLeft + (minute / 1440) * pWidth;
  const getPrintY = (status: Segment['status']) => pTop + ROW_INDEX[status] * pRowH + pRowH / 2;

  return (
    <>
      {/* =========================================================
          1. ON-SCREEN SAAS VIEW (Hidden during PDF Export / Print)
         ========================================================= */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden text-slate-900 no-print">
        {/* Light Blue Clean Sheet Header */}
        <div className="bg-blue-50/80 border-b border-blue-200/80 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-sm text-slate-900 block">
                U.S. DOT Driver&apos;s Daily Log — Sheet #{log.day_number}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                24-Hour Record of Duty Status (49 CFR § 395.8)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="bg-white border border-blue-200/90 px-3 py-1.5 rounded-lg font-mono font-semibold text-slate-700">
              Date: {log.month}/{log.day}/{log.year}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/90 px-3 py-1.5 rounded-lg font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 24.00h Verified
            </span>
          </div>
        </div>

        <div className="p-6">
          {/* Carrier & Trip Metadata Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-5 mb-5 border-b border-slate-100 text-sm">
            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Origin / From
                  </span>
                  <span className="font-bold text-slate-900 text-sm truncate block mt-0.5">{log.from_location}</span>
                </div>
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Destination / To
                  </span>
                  <span className="font-bold text-slate-900 text-sm truncate block mt-0.5">{log.to_location}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-blue-50/50 border border-blue-200/80 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 block">
                      Miles Today
                    </span>
                    <span className="text-lg font-extrabold text-slate-900">{log.total_miles} mi</span>
                  </div>
                  <span className="text-[11px] font-mono bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md font-bold">
                    CMV
                  </span>
                </div>
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Tractor / Trailer
                  </span>
                  <span className="text-sm font-bold text-slate-900 mt-0.5 block">UNIT #402 / TRL #89</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between bg-slate-50/80 border border-slate-200/80 rounded-xl p-4 text-xs space-y-2.5">
              <div className="flex justify-between border-b border-slate-200/80 pb-2">
                <span className="text-slate-500 font-medium">Motor Carrier:</span>
                <span className="font-semibold text-slate-900">RouteGuard Interstate Freight LLC</span>
              </div>
              <div className="flex justify-between border-b border-slate-200/80 pb-2">
                <span className="text-slate-500 font-medium">Main Office &amp; Terminal:</span>
                <span className="font-semibold text-slate-900">Dallas, TX (Central Time Standard)</span>
              </div>
              <div className="flex justify-between items-center pt-0.5">
                <span className="text-slate-500 font-medium">Driver Certification:</span>
                <span className="font-serif italic text-sm text-slate-700 border-b border-slate-300 px-2">
                  J. Doe — Certified True &amp; Correct
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Hover Inspector Bar */}
          <div className="mb-2.5 h-8 flex items-center justify-between px-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            {hoveredSeg ? (
              <div className="flex items-center gap-2 text-slate-800 font-medium">
                <span className="inline-block w-2 h-2 rounded-full bg-blue-600" />
                <strong className="text-blue-700">{STATUS_LABELS[hoveredSeg.status]}</strong>
                <span className="font-mono text-slate-500">
                  ({formatMins(hoveredSeg.start_min)} – {formatMins(hoveredSeg.end_min)} • {(hoveredSeg.mins / 60).toFixed(2)} hrs)
                </span>
                <span className="text-slate-600 hidden sm:inline">— {hoveredSeg.remark}</span>
              </div>
            ) : (
              <span className="text-slate-400">
                Hover over any blue duty line segment on the 24-hour grid to inspect timestamps &amp; remarks
              </span>
            )}
          </div>

          {/* 24-Hour DOT Graph Grid SVG */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white p-2.5">
            <svg viewBox="0 0 955 224" className="w-full min-w-[800px] h-auto select-none">
              <rect x={leftMargin} y={12} width={gridWidth} height={26} rx={4} fill="#1e3a8a" />
              {Array.from({ length: 25 }).map((_, hr) => {
                const x = leftMargin + (hr / 24) * gridWidth;
                const label = hr === 0 || hr === 24 ? 'Mid' : hr === 12 ? 'Noon' : hr > 12 ? `${hr - 12}` : `${hr}`;
                const anchor = hr === 0 ? 'start' : hr === 24 ? 'end' : 'middle';
                const xOffset = hr === 0 ? 5 : hr === 24 ? -5 : 0;
                return (
                  <text
                    key={hr}
                    x={x + xOffset}
                    y={28}
                    fill="#f8fafc"
                    fontSize="9.5"
                    fontWeight="600"
                    textAnchor={anchor}
                  >
                    {label}
                  </text>
                );
              })}
              <text x={leftMargin + gridWidth + 42} y={28} fill="#1e293b" fontSize="10" fontWeight="700" textAnchor="middle">
                TOTAL
              </text>

              {['1. Off Duty', '2. Sleeper Berth', '3. Driving', '4. On Duty (Not Driving)'].map((label, idx) => (
                <text
                  key={label}
                  x={leftMargin - 10}
                  y={topMargin + idx * rowHeight + rowHeight / 2 + 4}
                  fontSize="11"
                  fontWeight="600"
                  fill="#334155"
                  textAnchor="end"
                >
                  {label}
                </text>
              ))}

              {[0, 1, 2, 3].map((rowIdx) => {
                const yTop = topMargin + rowIdx * rowHeight;
                return (
                  <g key={rowIdx}>
                    <rect
                      x={leftMargin}
                      y={yTop}
                      width={gridWidth}
                      height={rowHeight}
                      fill={rowIdx % 2 === 0 ? '#ffffff' : '#f8fafc'}
                      stroke="#64748b"
                      strokeWidth="1"
                    />
                    {Array.from({ length: 96 }).map((_, q) => {
                      const x = leftMargin + (q / 96) * gridWidth;
                      const isHour = q % 4 === 0;
                      const isHalf = q % 2 === 0 && !isHour;
                      const tickLen = isHour ? rowHeight : isHalf ? rowHeight * 0.55 : rowHeight * 0.3;
                      return (
                        <line
                          key={q}
                          x1={x}
                          y1={yTop}
                          x2={x}
                          y2={yTop + tickLen}
                          stroke={isHour ? '#64748b' : '#cbd5e1'}
                          strokeWidth={isHour ? '1' : '0.75'}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {log.segments.map((seg, i) => {
                const x1 = getX(seg.start_min);
                const x2 = getX(seg.end_min);
                const y = getY(seg.status);
                const prevSeg = i > 0 ? log.segments[i - 1] : null;
                const prevY = prevSeg ? getY(prevSeg.status) : y;
                const isHovered = hoveredSeg === seg;

                return (
                  <g
                    key={i}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredSeg(seg)}
                    onMouseLeave={() => setHoveredSeg(null)}
                  >
                    {prevSeg && prevY !== y && (
                      <line x1={x1} y1={prevY} x2={x1} y2={y} stroke="#2563eb" strokeWidth="3" />
                    )}
                    <line
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y}
                      stroke={isHovered ? '#1d4ed8' : '#2563eb'}
                      strokeWidth={isHovered ? '5' : '3.2'}
                      strokeLinecap="round"
                    />
                    <line x1={x1} y1={y} x2={x2} y2={y} stroke="transparent" strokeWidth="14" />
                  </g>
                );
              })}

              {[
                log.totals.off_duty,
                log.totals.sleeper_berth,
                log.totals.driving,
                log.totals.on_duty,
              ].map((val, idx) => (
                <text
                  key={idx}
                  x={leftMargin + gridWidth + 42}
                  y={topMargin + idx * rowHeight + rowHeight / 2 + 4}
                  fontSize="12"
                  fontWeight="700"
                  fill="#0f172a"
                  textAnchor="middle"
                >
                  {val.toFixed(2)}
                </text>
              ))}
              <text
                x={leftMargin + gridWidth + 42}
                y={topMargin + gridHeight + 20}
                fontSize="12"
                fontWeight="800"
                fill="#059669"
                textAnchor="middle"
              >
                = {log.totals.total.toFixed(2)}
              </text>

              <text x={leftMargin - 10} y={topMargin + gridHeight + 20} fontSize="11" fontWeight="700" fill="#475569" textAnchor="end">
                REMARKS
              </text>
              {log.remarks.map((r, idx) => {
                const x = getX(r.minute);
                return (
                  <g key={idx}>
                    <line
                      x1={x}
                      y1={topMargin + gridHeight}
                      x2={x}
                      y2={topMargin + gridHeight + 11}
                      stroke="#dc2626"
                      strokeWidth="1.5"
                    />
                    <circle cx={x} cy={topMargin + gridHeight + 11} r="2.8" fill="#dc2626" />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Bottom Remarks & 70-Hour/8-Day Recap */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-5 pt-4 border-t border-slate-100 text-xs">
            <div className="lg:col-span-7">
              <h4 className="font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-500" /> Duty Status Change Remarks
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                {log.remarks.map((r, i) => (
                  <div key={i} className="bg-slate-50/80 border border-slate-200/80 rounded-xl px-3 py-2 flex items-start gap-2.5">
                    <span className="font-mono font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded text-[11px]">
                      {r.time}
                    </span>
                    <div className="leading-snug">
                      <div className="font-semibold text-slate-800">{r.location}</div>
                      <div className="text-slate-500 text-[11px]">{r.note}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-50 border border-slate-200/90 text-slate-900 p-4 rounded-xl flex flex-col justify-between">
              <div>
                <h4 className="font-semibold uppercase tracking-wider text-slate-500 text-[11px] mb-3">
                  70 Hour / 8 Day Cycle Recap
                </h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-slate-600">
                    <span>On-duty hours today (Lines 3 &amp; 4):</span>
                    <strong className="text-slate-900 font-mono">{log.recap.on_duty_today.toFixed(2)} hrs</strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>A. Total hours last 8 days incl. today:</span>
                    <strong className="text-amber-700 font-mono">{log.recap.cycle_used_total.toFixed(2)} hrs</strong>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                    <span className="font-semibold text-slate-800">B. Available tomorrow (70 - A):</span>
                    <strong className="text-emerald-700 font-mono font-bold">{log.recap.available_tomorrow.toFixed(2)} hrs</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          2. OFFICIAL DOT PAPER LOG PRINT LAYOUT (Shown ONLY in PDF)
          Matches Employer's Blank Paper Log_2.png Reference
         ========================================================= */}
      <div className="hidden print-only bg-white text-black font-sans break-after-page">
        {/* Top Row: Title, Date Underlines, Original/Duplicate Notice */}
        <div className="flex justify-between items-start mb-2">
          <div>
            <h1 className="text-2xl font-black tracking-tight leading-none">Drivers Daily Log</h1>
            <p className="text-[11px] font-bold text-center mt-0.5">(24 hours)</p>
          </div>

          <div className="flex items-end gap-1.5 text-xs font-bold pt-1">
            <div className="text-center">
              <div className="border-b-2 border-black w-14 text-center font-mono text-sm">{log.month}</div>
              <div className="text-[9px] font-normal mt-0.5">(month)</div>
            </div>
            <span className="pb-3.5 text-base font-bold">/</span>
            <div className="text-center">
              <div className="border-b-2 border-black w-14 text-center font-mono text-sm">{log.day}</div>
              <div className="text-[9px] font-normal mt-0.5">(day)</div>
            </div>
            <span className="pb-3.5 text-base font-bold">/</span>
            <div className="text-center">
              <div className="border-b-2 border-black w-16 text-center font-mono text-sm">{log.year}</div>
              <div className="text-[9px] font-normal mt-0.5">(year)</div>
            </div>
          </div>

          <div className="text-[9.5px] leading-snug">
            <p>
              <strong>Original</strong> — File at home terminal.
            </p>
            <p>
              <strong>Duplicate</strong> — Driver retains in his/her possession for 8 days.
            </p>
          </div>
        </div>

        {/* From / To Underlined Row */}
        <div className="grid grid-cols-2 gap-6 mb-3 text-xs">
          <div className="flex items-baseline gap-2">
            <span className="font-bold">From:</span>
            <span className="border-b-2 border-black flex-1 font-semibold px-2">{log.from_location}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-bold">To:</span>
            <span className="border-b-2 border-black flex-1 font-semibold px-2">{log.to_location}</span>
          </div>
        </div>

        {/* Middle Boxes (Miles & Unit) + Carrier Right Lines */}
        <div className="grid grid-cols-12 gap-5 mb-3 text-xs">
          <div className="col-span-5 space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="border-2 border-black h-9 flex items-center justify-center font-bold text-sm">
                  {log.total_miles}
                </div>
                <div className="text-[9px] font-bold text-center mt-0.5">Total Miles Driving Today</div>
              </div>
              <div>
                <div className="border-2 border-black h-9 flex items-center justify-center font-bold text-sm">
                  {log.total_miles}
                </div>
                <div className="text-[9px] font-bold text-center mt-0.5">Total Mileage Today</div>
              </div>
            </div>

            <div>
              <div className="border-2 border-black h-9 flex items-center justify-center font-bold text-xs">
                UNIT #402 / TRL #89
              </div>
              <div className="text-[9px] font-bold text-center leading-tight mt-0.5">
                Truck/Tractor and Trailer Numbers or
                <br />
                License Plate(s)/State (show each unit)
              </div>
            </div>
          </div>

          <div className="col-span-7 flex flex-col justify-between pt-1">
            <div>
              <div className="border-b-2 border-black text-center font-bold text-xs pb-0.5">
                RouteGuard Interstate Freight LLC
              </div>
              <div className="text-[9px] font-bold text-center mt-0.5">Name of Carrier or Carriers</div>
            </div>
            <div>
              <div className="border-b-2 border-black text-center font-semibold text-xs pb-0.5">
                Dallas, TX 75201
              </div>
              <div className="text-[9px] font-bold text-center mt-0.5">Main Office Address</div>
            </div>
            <div>
              <div className="border-b-2 border-black text-center font-semibold text-xs pb-0.5">
                Dallas, TX (Central Time Standard)
              </div>
              <div className="text-[9px] font-bold text-center mt-0.5">Home Terminal Address</div>
            </div>
          </div>
        </div>

        {/* Classic Black-Header 24-Hour DOT Graph */}
        <div className="w-full">
          <svg viewBox="0 0 885 162" className="w-full h-auto">
            {/* Solid Black Header Bar */}
            <rect x={pLeft} y={4} width={pWidth + 53} height={28} fill="#000000" />
            {Array.from({ length: 25 }).map((_, hr) => {
              const x = pLeft + (hr / 24) * pWidth;
              if (hr === 0 || hr === 24) {
                return (
                  <g key={hr}>
                    <text x={x} y={16} fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">
                      Mid-
                    </text>
                    <text x={x} y={26} fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">
                      night
                    </text>
                  </g>
                );
              }
              const label = hr === 12 ? 'Noon' : hr > 12 ? `${hr - 12}` : `${hr}`;
              return (
                <text key={hr} x={x} y={25} fill="#ffffff" fontSize="9" fontWeight="bold" textAnchor="middle">
                  {label}
                </text>
              );
            })}
            <text x={pLeft + pWidth + 28} y={16} fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">
              Total
            </text>
            <text x={pLeft + pWidth + 28} y={26} fill="#ffffff" fontSize="8" fontWeight="bold" textAnchor="middle">
              Hours
            </text>

            {/* Left Duty Row Labels */}
            <text x={6} y={pTop + 16} fontSize="9.5" fontWeight="bold" fill="#000000">
              1. Off Duty
            </text>
            <text x={6} y={pTop + pRowH + 12} fontSize="9.5" fontWeight="bold" fill="#000000">
              2. Sleeper
            </text>
            <text x={16} y={pTop + pRowH + 22} fontSize="9.5" fontWeight="bold" fill="#000000">
              Berth
            </text>
            <text x={6} y={pTop + pRowH * 2 + 16} fontSize="9.5" fontWeight="bold" fill="#000000">
              3. Driving
            </text>
            <text x={6} y={pTop + pRowH * 3 + 12} fontSize="9.5" fontWeight="bold" fill="#000000">
              4. On Duty
            </text>
            <text x={14} y={pTop + pRowH * 3 + 22} fontSize="9" fontWeight="bold" fill="#000000">
              (not driving)
            </text>

            {/* Grid Rows & 15-Minute Ticks */}
            {[0, 1, 2, 3].map((rowIdx) => {
              const yTop = pTop + rowIdx * pRowH;
              return (
                <g key={rowIdx}>
                  <rect
                    x={pLeft}
                    y={yTop}
                    width={pWidth}
                    height={pRowH}
                    fill="#ffffff"
                    stroke="#000000"
                    strokeWidth="1.2"
                  />
                  {Array.from({ length: 96 }).map((_, q) => {
                    const x = pLeft + (q / 96) * pWidth;
                    const isHour = q % 4 === 0;
                    const isHalf = q % 2 === 0 && !isHour;
                    const tickLen = isHour ? pRowH : isHalf ? pRowH * 0.62 : pRowH * 0.35;
                    return (
                      <line
                        key={q}
                        x1={x}
                        y1={yTop}
                        x2={x}
                        y2={yTop + tickLen}
                        stroke="#000000"
                        strokeWidth={isHour ? '1.1' : '0.6'}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Bold Duty Status Step Line */}
            {log.segments.map((seg, i) => {
              const x1 = getPrintX(seg.start_min);
              const x2 = getPrintX(seg.end_min);
              const y = getPrintY(seg.status);
              const prevSeg = i > 0 ? log.segments[i - 1] : null;
              const prevY = prevSeg ? getPrintY(prevSeg.status) : y;
              return (
                <g key={i}>
                  {prevSeg && prevY !== y && (
                    <line x1={x1} y1={prevY} x2={x1} y2={y} stroke="#1d4ed8" strokeWidth="2.8" />
                  )}
                  <line x1={x1} y1={y} x2={x2} y2={y} stroke="#1d4ed8" strokeWidth="3" />
                </g>
              );
            })}

            {/* Right-Side Underlined Totals */}
            {[
              log.totals.off_duty,
              log.totals.sleeper_berth,
              log.totals.driving,
              log.totals.on_duty,
            ].map((val, idx) => {
              const yLine = pTop + idx * pRowH + pRowH - 4;
              return (
                <g key={idx}>
                  <text
                    x={pLeft + pWidth + 28}
                    y={yLine - 3}
                    fontSize="10"
                    fontWeight="bold"
                    fill="#000000"
                    textAnchor="middle"
                  >
                    {val.toFixed(2)}
                  </text>
                  <line
                    x1={pLeft + pWidth + 8}
                    y1={yLine}
                    x2={pLeft + pWidth + 48}
                    y2={yLine}
                    stroke="#000000"
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}

            {/* Double-Underlined Grand Total */}
            <text
              x={pLeft + pWidth + 28}
              y={pTop + pGridH + 14}
              fontSize="10"
              fontWeight="black"
              fill="#000000"
              textAnchor="middle"
            >
              {log.totals.total.toFixed(2)}
            </text>
            <line
              x1={pLeft + pWidth + 8}
              y1={pTop + pGridH + 17}
              x2={pLeft + pWidth + 48}
              y2={pTop + pGridH + 17}
              stroke="#000000"
              strokeWidth="1.2"
            />
            <line
              x1={pLeft + pWidth + 8}
              y1={pTop + pGridH + 20}
              x2={pLeft + pWidth + 48}
              y2={pTop + pGridH + 20}
              stroke="#000000"
              strokeWidth="1.2"
            />

            {/* Remarks Drop-Ticks */}
            {log.remarks.map((r, idx) => {
              const x = getPrintX(r.minute);
              return (
                <line
                  key={idx}
                  x1={x}
                  y1={pTop + pGridH}
                  x2={x}
                  y2={pTop + pGridH + 14}
                  stroke="#000000"
                  strokeWidth="1.2"
                />
              );
            })}
          </svg>
        </div>

        {/* Remarks & Shipping Documents Bracket Section */}
        <div className="mt-1">
          <div className="font-bold text-xs mb-1">Remarks</div>
          <div className="grid grid-cols-12 gap-3 border-b-2 border-black pb-2">
            {/* Left Shipping Documents L-Bracket */}
            <div className="col-span-3 border-l-4 border-b-4 border-black pl-2 pb-1.5 pt-2 text-[10px] space-y-2">
              <div className="font-bold leading-tight">
                Shipping
                <br />
                Documents:
              </div>
              <div>
                <div className="border-b border-black font-mono text-[9px] pb-0.5">
                  BOL-2026-{log.day_number}04
                </div>
                <div className="text-[8px] font-bold">DVL or Manifest No. or</div>
              </div>
              <div>
                <div className="border-b border-black text-[9px] pb-0.5">General Freight</div>
                <div className="text-[8px] font-bold">Shipper &amp; Commodity</div>
              </div>
            </div>

            {/* Right Duty Change Remarks List */}
            <div className="col-span-9 flex flex-col justify-between">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[9.5px]">
                {log.remarks.map((r, idx) => (
                  <div key={idx} className="border-b border-gray-300 pb-0.5">
                    <span className="font-mono font-bold">{r.time}</span> —{' '}
                    <span className="font-semibold">{r.location}</span> ({r.note})
                  </div>
                ))}
              </div>
              <div className="text-center text-[9px] font-bold mt-2">
                Enter name of place you reported and where released from work and when and where each change of duty occurred.
                <br />
                Use time standard of home terminal.
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Horizontal Recap Table (Matches Blank Paper Log_2.png) */}
        <div className="grid grid-cols-12 gap-2 pt-2 text-[8.5px] leading-tight border-b-4 border-black pb-2">
          <div className="col-span-2 flex flex-col justify-between">
            <div className="font-bold">
              Recap:
              <br />
              Complete at
              <br />
              end of day
            </div>
            <div>
              <div className="border-b-2 border-black text-center font-bold text-[10px] pb-0.5">
                {log.recap.on_duty_today.toFixed(2)}
              </div>
              <div className="font-bold mt-0.5">
                On duty hours today, Total lines 3 &amp; 4
              </div>
            </div>
          </div>

          {/* 70 Hour / 8 Day Drivers Columns */}
          <div className="col-span-4 border-l border-gray-400 pl-2">
            <div className="font-bold mb-1">70 Hour / 8 Day Drivers</div>
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <div className="font-bold underline">A.</div>
                <div className="border-b-2 border-black text-center font-bold text-[10px] py-0.5">
                  {log.recap.cycle_used_total.toFixed(2)}
                </div>
                <div className="mt-0.5">A. Total hours on duty last 7 days including today.</div>
              </div>
              <div>
                <div className="font-bold underline">B.</div>
                <div className="border-b-2 border-black text-center font-bold text-[10px] py-0.5">
                  {log.recap.available_tomorrow.toFixed(2)}
                </div>
                <div className="mt-0.5">B. Total hours available tomorrow 70 hr. minus A*</div>
              </div>
              <div>
                <div className="font-bold underline">C.</div>
                <div className="border-b-2 border-black text-center font-bold text-[10px] py-0.5">
                  {log.recap.cycle_used_total.toFixed(2)}
                </div>
                <div className="mt-0.5">C. Total hours on duty last 5 days including today.</div>
              </div>
            </div>
          </div>

          {/* 60 Hour / 7 Day Drivers Columns */}
          <div className="col-span-4 border-l border-gray-400 pl-2">
            <div className="font-bold mb-1">60 Hour / 7 Day Drivers</div>
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <div className="font-bold underline">A.</div>
                <div className="border-b-2 border-black text-center text-[10px] py-0.5 text-gray-400">—</div>
                <div className="mt-0.5">A. Total hours on duty last 8 days including today.</div>
              </div>
              <div>
                <div className="font-bold underline">B.</div>
                <div className="border-b-2 border-black text-center text-[10px] py-0.5 text-gray-400">—</div>
                <div className="mt-0.5">B. Total hours available tomorrow 60 hr. minus A*</div>
              </div>
              <div>
                <div className="font-bold underline">C.</div>
                <div className="border-b-2 border-black text-center text-[10px] py-0.5 text-gray-400">—</div>
                <div className="mt-0.5">C. Total hours on duty last 7 days including today.</div>
              </div>
            </div>
          </div>

          {/* 34-Hour Restart Note */}
          <div className="col-span-2 border-l border-gray-400 pl-2 font-bold">
            *If you took 34 consecutive hours off duty you have 60/70 hours available
          </div>
        </div>
      </div>
    </>
  );
};