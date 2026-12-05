"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TRIGRAMS } from "@/lib/iching";
import { COMPASS_TRIGRAMS, MOUNTAINS_24, mountainAt, norm, smoothHeading, trigramAt, zuoXiang } from "@/lib/divination/five";
import type { KuaReading } from "@/lib/divination/kua";
import { calculateTrueSolarTime } from "@/lib/ziwei/true-solar-time";
import { useLocale } from "@/components/LocaleProvider";
import { MOUNTAIN_EN } from "@/lib/divination/five";
import { BAZHAI_EN, BRANCH_PINYIN, DIRECTION_EN, TRIGRAM_EN, trigramEn } from "@/lib/i18n/terms-en";

const useEn = () => useLocale().locale === "en";
/** "Sheng Qi · Vitality" → "Vitality". */
const starWord = (name: string) => (BAZHAI_EN[name]?.name ?? name).split(" · ").pop() ?? name;
function zxEn(deg: number) {
    const z = zuoXiang(deg);
    return `Sits ${MOUNTAIN_EN[z.sittingMountain]}, faces ${MOUNTAIN_EN[z.facingMountain]}`;
}

// ─── Phone compass ─────────────────────────────────────────────────────────

type CompassStatus = "idle" | "starting" | "active" | "denied" | "unsupported";

interface OrientationEventIOS extends DeviceOrientationEvent { webkitCompassHeading?: number }

/**
 * Live magnetic heading of the top edge of the phone.
 * iOS: DeviceOrientationEvent.requestPermission() (needs a tap) + webkitCompassHeading.
 * Android/Chrome: deviceorientationabsolute, heading = 360 − alpha.
 * Corrected for screen rotation, smoothed on the shortest arc. Falls back to manual after 3 s.
 */
export function useCompass() {
    const [heading, setHeading] = useState<number | null>(null);
    const [status, setStatus] = useState<CompassStatus>("idle");
    const last = useRef<number | null>(null);
    const cleanup = useRef<() => void>(() => {});

    const onReading = useCallback((raw: number) => {
        const angle = typeof screen !== "undefined" && screen.orientation ? screen.orientation.angle : 0;
        last.current = smoothHeading(last.current, raw + angle);
        setHeading(last.current);
        setStatus("active");
    }, []);

    const start = useCallback(async () => {
        if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") { setStatus("unsupported"); return; }
        setStatus("starting");
        const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<"granted" | "denied"> };
        if (typeof DOE.requestPermission === "function") {
            try {
                if ((await DOE.requestPermission()) !== "granted") { setStatus("denied"); return; }
            } catch { setStatus("denied"); return; }
        }
        const ios = (e: Event) => {
            const h = (e as OrientationEventIOS).webkitCompassHeading;
            if (typeof h === "number" && !Number.isNaN(h)) onReading(h);
        };
        const absolute = (e: Event) => {
            const ev = e as DeviceOrientationEvent;
            if (typeof ev.alpha === "number" && (ev.absolute || e.type === "deviceorientationabsolute")) onReading(360 - ev.alpha);
        };
        window.addEventListener("deviceorientation", ios);
        window.addEventListener("deviceorientationabsolute", absolute);
        window.addEventListener("deviceorientation", absolute);
        const timer = window.setTimeout(() => { if (last.current === null) setStatus("unsupported"); }, 3000);
        cleanup.current = () => {
            window.clearTimeout(timer);
            window.removeEventListener("deviceorientation", ios);
            window.removeEventListener("deviceorientationabsolute", absolute);
            window.removeEventListener("deviceorientation", absolute);
        };
    }, [onReading]);

    useEffect(() => () => cleanup.current(), []);

    const setManual = useCallback((deg: number) => { last.current = norm(deg); setHeading(last.current); }, []);
    return { heading, status, start, setManual };
}

// ─── 罗盘 dial ─────────────────────────────────────────────────────────────

const CX = 160, CY = 160;
// Rounded so server and browser render identical coordinates (avoids hydration mismatches)
const r2 = (x: number) => Math.round(x * 100) / 100;
const polar = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [r2(CX + r * Math.cos(a)), r2(CY + r * Math.sin(a))] as const;
};
function sector(r1: number, r2: number, from: number, to: number) {
    const [x1, y1] = polar(r2, from), [x2, y2] = polar(r2, to), [x3, y3] = polar(r1, to), [x4, y4] = polar(r1, from);
    const large = to - from > 180 ? 1 : 0;
    return `M${x1} ${y1} A${r2} ${r2} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 ${large} 0 ${x4} ${y4} Z`;
}

/** The dial rotates so that its north points to magnetic north; the red pointer is where the phone faces. */
export function LuopanDial({ heading, kua }: { heading: number; kua?: KuaReading | null }) {
    const star = (t: string) => kua?.directions.find((d) => d.trigram === t);
    const en = useEn();
    return (
        <svg viewBox="0 0 320 320" className="mx-auto w-full max-w-[340px] select-none" role="img" aria-label={`${en ? "Compass" : "罗盘"} ${Math.round(heading)}°`}>
            <defs>
                <radialGradient id="lp-wood" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#F4E7C3" /><stop offset="100%" stopColor="#D9BE7A" />
                </radialGradient>
            </defs>
            <circle cx={CX} cy={CY} r={156} fill="#0B1B33" />
            <g transform={`rotate(${-heading} ${CX} ${CY})`} style={{ transition: "transform 120ms linear" }}>
                <circle cx={CX} cy={CY} r={150} fill="url(#lp-wood)" stroke="#8A6D2B" strokeWidth={1.5} />
                {/* degrees */}
                {Array.from({ length: 72 }, (_, i) => {
                    const d = i * 5, [x1, y1] = polar(150, d), [x2, y2] = polar(d % 30 ? 145 : 140, d);
                    return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5B4A1E" strokeWidth={d % 30 ? 0.6 : 1.2} />;
                })}
                {Array.from({ length: 12 }, (_, i) => {
                    const d = i * 30, [x, y] = polar(132, d);
                    const cardinal = (en ? { 0: "N", 90: "E", 180: "S", 270: "W" } : { 0: "北", 90: "东", 180: "南", 270: "西" } as Record<number, string>)[d as 0];
                    return (
                        <text key={d} x={x} y={y} fontSize={cardinal ? 11 : 7} fontWeight={cardinal ? 700 : 400} textAnchor="middle" dominantBaseline="central"
                            fill={d === 0 ? "#9B1C1C" : "#5B4A1E"} transform={`rotate(${d} ${x} ${y})`}>{cardinal ?? d}</text>
                    );
                })}
                {/* 二十四山 */}
                {MOUNTAINS_24.map((m, i) => {
                    const c = i * 15, [x, y] = polar(110, c);
                    return (
                        <g key={m}>
                            <path d={sector(98, 122, c - 7.5, c + 7.5)} fill={i % 2 ? "#EAD9A6" : "#F3E6BE"} stroke="#B89A55" strokeWidth={0.5} />
                            <text x={x} y={y} fontSize={en ? 6.5 : 10} textAnchor="middle" dominantBaseline="central" fill="#0B1B33" className={en ? undefined : "font-serif-cn"} transform={`rotate(${c} ${x} ${y})`}>{en ? MOUNTAIN_EN[m] : m}</text>
                        </g>
                    );
                })}
                {/* 后天八卦 + 命卦 八宅星 */}
                {COMPASS_TRIGRAMS.map((t, i) => {
                    const c = i * 45, s = star(t);
                    const [x, y] = polar(82, c), [xs, ys] = polar(60, c);
                    const fill = !s ? "#F8F1DC" : s.auspicious ? "#C8A75B" : "#CBD5E1";
                    return (
                        <g key={t}>
                            <path d={sector(46, 97, c - 22.5, c + 22.5)} fill={fill} stroke="#8A6D2B" strokeWidth={0.8} />
                            <text x={x} y={y} fontSize={13} textAnchor="middle" dominantBaseline="central" fill="#0B1B33" transform={`rotate(${c} ${x} ${y})`}>
                                {TRIGRAMS[t].symbol}{en ? <tspan fontSize={8}> {TRIGRAM_EN[t]?.pinyin}</tspan> : t}
                            </text>
                            {s && <text x={xs} y={ys} fontSize={en ? 7 : 9} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill={s.auspicious ? "#0B1B33" : "#64748B"} className={en ? undefined : "font-serif-cn"} transform={`rotate(${c} ${xs} ${ys})`}>{en ? starWord(s.name) : s.name}</text>}
                        </g>
                    );
                })}
                <circle cx={CX} cy={CY} r={45} fill="#0B1B33" />
                <path d={`M${CX} ${CY - 40} L${CX + 5} ${CY} L${CX - 5} ${CY} Z`} fill="#9B1C1C" />
                <path d={`M${CX} ${CY + 40} L${CX + 5} ${CY} L${CX - 5} ${CY} Z`} fill="#E2E8F0" />
            </g>
            {/* fixed facing pointer (top of phone) */}
            <path d={`M${CX} 2 L${CX + 9} 20 L${CX - 9} 20 Z`} fill="#E11D48" />
            <line x1={CX} y1={20} x2={CX} y2={CY - 46} stroke="#E11D48" strokeWidth={1.5} strokeDasharray="3 3" />
            <circle cx={CX} cy={CY} r={18} fill="#C8A75B" />
            <text x={CX} y={CY + 1} fontSize={11} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#0B1B33">{Math.round(heading)}°</text>
        </svg>
    );
}

/** Dial + controls + 坐向 readout; `onCapture` records the current facing. */
export function Luopan({ kua, onCapture, captured }: { kua?: KuaReading | null; onCapture?: (deg: number) => void; captured?: number | null }) {
    const { heading, status, start, setManual } = useCompass();
    const h = heading ?? 0;
    const zx = zuoXiang(h);
    const s = kua?.directions.find((d) => d.trigram === trigramAt(h));
    const en = useEn();
    return (
        <div>
            <LuopanDial heading={h} kua={kua} />
            <div className="mt-3 text-center text-sm" aria-live="polite">
                {en ? (
                    <>
                        <p className="font-display text-lg font-bold text-[#0B1B33]">Facing {MOUNTAIN_EN[mountainAt(h).name]} · {zxEn(h)}</p>
                        <p className="text-xs text-slate-500">
                            {Math.round(h)}° (magnetic north) · {DIRECTION_EN[TRIGRAMS[trigramAt(h)].direction]}, {trigramEn(trigramAt(h))} sector{s ? ` · for you this is ${BAZHAI_EN[s.name]?.name ?? s.name} (${s.auspicious ? "good" : "bad"})` : ""}
                        </p>
                    </>
                ) : (
                    <>
                        <p className="font-serif-cn text-lg font-bold text-[#0B1B33]">向{mountainAt(h).name} · {zx.label}</p>
                        <p className="text-xs text-slate-500">
                            {Math.round(h)}°（磁北）· {TRIGRAMS[trigramAt(h)].direction} {trigramAt(h)}宫{s ? ` · 对你为${s.name}方${s.auspicious ? "（吉）" : "（凶）"}` : ""}
                        </p>
                    </>
                )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {status !== "active" && (
                    <button type="button" onClick={start} disabled={status === "starting"}
                        className="rounded-lg bg-[#0B1B33] px-4 py-2 text-sm font-semibold text-[#C8A75B] disabled:opacity-50">
                        {status === "starting" ? (en ? "Sensing…" : "感应中…") : (en ? "Enable phone compass" : "启用手机罗盘")}
                    </button>
                )}
                {onCapture && (
                    <button type="button" onClick={() => onCapture(h)}
                        className="rounded-lg bg-[#C8A75B] px-4 py-2 text-sm font-semibold text-[#0B1B33]">{en ? "Record this facing (door / desk)" : "记录此朝向（大门 / 书桌）"}</button>
                )}
            </div>
            {(status === "unsupported" || status === "denied" || status === "idle") && (
                <label className="mt-3 block text-center text-xs text-slate-500">
                    {en
                        ? <>{status === "denied" ? "Sensor permission denied. " : status === "unsupported" ? "No compass sensor on this device. " : ""}Turn manually:</>
                        : <>{status === "denied" ? "未获传感器权限，" : status === "unsupported" ? "此设备无罗盘传感器，" : ""}手动转动：</>}
                    <input type="range" min={0} max={359} value={Math.round(h)} onChange={(e) => setManual(Number(e.target.value))} className="ml-2 w-48 align-middle accent-[#C8A75B]" />
                </label>
            )}
            {status === "active" && <p className="mt-2 text-center text-[11px] text-slate-400">{en ? "Hold the phone flat with its top pointing the way you are measuring; keep away from metal and appliances." : "手机平放，机顶指向所测方向；远离金属与电器以免磁偏。"}</p>}
            {captured !== null && captured !== undefined && (
                <p className="mt-2 text-center text-xs text-[#7A5C14]">{en ? <>Recorded: {zxEn(captured)} ({Math.round(captured)}°)</> : <>已记录：{zuoXiang(captured).label}（{Math.round(captured)}°）</>}</p>
            )}
        </div>
    );
}

// ─── Location pin ──────────────────────────────────────────────────────────

export interface Pin { latitude: number; longitude: number; accuracy: number }

export function LocationPin({ pin, onPin }: { pin: Pin | null; onPin: (p: Pin | null) => void }) {
    const [state, setState] = useState<"idle" | "locating" | "error">("idle");
    const [error, setError] = useState<string | null>(null);
    const [now, setNow] = useState(() => new Date());
    const en = useEn();
    useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);

    function locate() {
        if (!("geolocation" in navigator)) { setState("error"); setError(en ? "This browser does not support location" : "此浏览器不支持定位"); return; }
        setState("locating"); setError(null);
        navigator.geolocation.getCurrentPosition(
            (p) => { onPin({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }); setState("idle"); },
            (e) => { setState("error"); setError(e.code === e.PERMISSION_DENIED ? (en ? "Location permission denied" : "未获定位权限") : (en ? "Could not get location — try again" : "定位失败，请重试")); },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
        );
    }

    const solar = pin ? calculateTrueSolarTime({
        year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(),
        clockHour: now.getHours(), clockMinute: now.getMinutes(),
        longitude: pin.longitude, utcOffsetMinutes: -now.getTimezoneOffset(),
    }) : null;
    const pad = (n: number) => String(n).padStart(2, "0");
    const d = 0.01;

    return (
        <div>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={locate} disabled={state === "locating"}
                    className="rounded-lg border border-[#0B1B33] px-3 py-2 text-sm font-semibold text-[#0B1B33] disabled:opacity-50">
                    📍 {state === "locating" ? (en ? "Locating…" : "定位中…") : pin ? (en ? "Locate again" : "重新定位") : (en ? "Use my current location" : "定位当前位置")}
                </button>
                {pin && <button type="button" onClick={() => onPin(null)} className="text-xs text-slate-400 underline">{en ? "Clear" : "清除"}</button>}
                {error && <span className="text-xs text-rose-600">{error}</span>}
            </div>
            {pin && solar && (
                <div className="mt-3">
                    {en ? (
                    <p className="text-xs text-slate-600">
                        {pin.latitude.toFixed(4)}°, {pin.longitude.toFixed(4)}° (±{Math.round(pin.accuracy)} m) · true solar time here
                        <b className="mx-1 text-[#0B1B33]">{pad(solar.hour)}:{pad(solar.minute)}</b>
                        ({BRANCH_PINYIN["子丑寅卯辰巳午未申酉戌亥"[solar.branch]]} hour, {Math.round(solar.totalCorrectionMinutes) > 0 ? "+" : ""}{Math.round(solar.totalCorrectionMinutes)} min vs. the clock)
                    </p>
                    ) : (
                    <p className="text-xs text-slate-600">
                        {pin.latitude.toFixed(4)}°, {pin.longitude.toFixed(4)}°（±{Math.round(pin.accuracy)} m）· 此地真太阳时
                        <b className="mx-1 font-serif-cn text-[#0B1B33]">{pad(solar.hour)}:{pad(solar.minute)}</b>
                        （{"子丑寅卯辰巳午未申酉戌亥"[solar.branch]}时，较钟表 {Math.round(solar.totalCorrectionMinutes) > 0 ? "+" : ""}{Math.round(solar.totalCorrectionMinutes)} 分）
                    </p>
                    )}
                    <iframe title="location" loading="lazy" className="mt-2 h-44 w-full rounded-lg border border-slate-200"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${pin.longitude - d},${pin.latitude - d},${pin.longitude + d},${pin.latitude + d}&layer=mapnik&marker=${pin.latitude},${pin.longitude}`} />
                </div>
            )}
        </div>
    );
}
