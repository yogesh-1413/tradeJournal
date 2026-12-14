import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  LayoutDashboard, PlusCircle, History as HistoryIcon, Settings as SettingsIcon,
  TrendingUp, TrendingDown, Target, Award, Flame, Snowflake, Star, Search,
  Download, X, Copy, RotateCcw, Save, Activity, Percent, Clock, BarChart3,
  Sparkles, Trash2, ChevronDown, Wallet, Gauge, Trophy, ShieldAlert, Shield, Filter,
  ArrowUpRight, ArrowDownRight, Zap, LogOut, Menu, Moon, Sun,SquareArrowOutUpRight,Bitcoin,RotateCw,
  Coins,
  DollarSign,
  Image as ImageIcon,
  Upload,
  Eye,
  Loader2,
  ExternalLink
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, ScatterChart, Scatter
} from "recharts";

import { isFirebaseConfigured, auth, db } from "./firebase";
import FirebaseConfigModal from "./FirebaseConfigModal";
import AuthPage from "./AuthPage";
import { 
  collection, doc, getDoc, setDoc, deleteDoc, onSnapshot, query, writeBatch 
} from "firebase/firestore";
import { onAuthStateChanged, signOut } from "firebase/auth";
import BackToTop from "./backToTop";
import RiskRewardScatter from "./RiskRewardScatter";
import EquityCurve from "./EquityCurve";
import WinLossPie from "./WinLossPie";
import ProfitBySession from "./ProfitBySession";
import ProfitByWeekday from "./ProfitByWeekday";
import LongShortWinRate from "./LongShortWinRate";
import PnLDistribution from "./PnLDistribution";
import DrawdownCurve from "./DrawdownCurve";
import HoldingTimeVsPnL from "./HoldingTimeVsPnL";
import EquityCurveByTrade from "./EquityCurveByTrade";
import AccountGrowth from "./AccountGrowth";
/* ============================== TOKENS ============================== */
const C_DARK = {
  bg: "#0A0A0C",
  surface: "#111114",
  surface2: "#17171B",
  border: "#26262C",
  borderLite: "#323238",
  text: "#F2F1ED",
  textDim: "#9A9AA2",
  textFaint: "#b1b1b9",
  amber: "#1D4ED8", // Rich Cobalt blue
  amberDim: "rgba(37,99,235,0.10)",
  amberBorder: "rgba(37,99,235,0.35)",
  green: "#1D4ED8", // Bold dark blue
  greenDim: "rgba(29,78,216,0.10)",
  greenBorder: "rgba(29,78,216,0.35)",
  red: "#F5455C",
  redDim: "rgba(245,69,92,0.10)",
  redBorder: "rgba(245,69,92,0.35)",
  blue: "#1E40AF",
};

const C_LIGHT = {
  bg: "#F2F1ED",
  surface: "#FFFFFF",
  surface2: "#E6E5E0",
  border: "#CCCCCC",
  borderLite: "#BBBBBB",
  text: "#0A0A0C",
  textDim: "#44444A",
  textFaint: "#77777D",
  amber: "#1D4ED8", // Deep blue
  amberDim: "rgba(29,78,216,0.10)",
  amberBorder: "rgba(29,78,216,0.35)",
  green: "#1E3A8A", // Bold dark blue
  greenDim: "rgba(30,58,138,0.10)",
  greenBorder: "rgba(30,58,138,0.35)",
  red: "#D32F2F",
  redDim: "rgba(211,47,47,0.10)",
  redBorder: "rgba(211,47,47,0.25)",
  blue: "#1E3A8A",
};

export const ColorContext = React.createContext(C_DARK);

const getInputStyle = (C) => ({ width: "100%", background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 11px", color: C.text, fontSize: 13.5, fontFamily: FONT.body });

export const FONT = {
  display: "'Space Grotesk', sans-serif",
  body: "'Inter', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

const ASSETS = ["BTCUSDT","ETHUSDT","SOLUSDT","XAUUSD","EURUSD","NASDAQ","NIFTY","Custom"];
const STRATEGIES = ["Breakout","Pullback","Scalping","Swing","ICT-FVG","Liquidity Sweep","Custom"];
const TIMEFRAMES = ["1m","3m","5m","15m","30m","1H","4H","Daily"];
const MISTAKE_OPTIONS = ["Entered Early","Exited Early","Moved Stop Loss","Ignored Trend","Over Leveraged","FOMO","Overtrading","No Mistake"];
const WEEKDAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

const EXCHANGES = ["Bybit", "Binance", "CoinDCX", "CoinSwitch", "Mudrex", "Coinbase"];
const EXCHANGE_LINKS = {
  "Bybit": "https://www.bybit.com",
  "Binance": "https://www.binance.com",
  "CoinDCX": "https://coindcx.com",
  "CoinSwitch": "https://coinswitch.co",
  "Mudrex": "https://mudrex.com",
  "Coinbase": "https://www.coinbase.com"
};

function getExchangeLink(name) {
  if (!name) return "https://www.binance.com";
  return EXCHANGE_LINKS[name] || `https://www.${name.toLowerCase()}.com`;
}

const DEFAULT_SETTINGS = {
  defaultExchange: "Binance",
  defaultMarket: "Crypto",
  defaultLeverage: 1,
  accountCurrency: "USD",
  defaultEntryFeePercent: 0.03,
  defaultExitFeePercent: 0.03,
  startingBalance: 10000,
  monthlyGoal: 1000,
  dailyMaxLoss: 300,
  riskPercent: 1,
  defaultAccount: "Personal",
  accounts: [
    { name: "Personal", startingBalance: 10 }
  ],
  transfers: []
};

function getDefaultAccountName(settings) {
  const accs = settings?.accounts || [];
  if (settings?.defaultAccount && accs.some((a) => a.name === settings.defaultAccount)) {
    return settings.defaultAccount;
  }
  const personal = accs.find((a) => a.name.toLowerCase() === "personal");
  if (personal) return personal.name;
  return accs.length ? accs[0].name : "Personal";
}

function resolveTradeAccount(t, settings) {
  if (t?.account && String(t.account).trim() !== "") {
    return t.account;
  }
  return getDefaultAccountName(settings);
}

const emptyDraft = (settings) => ({
  id: null,
  date: new Date().toISOString().slice(0, 10),
  entryTime: "",
  exitTime: new Date().toTimeString().slice(0,5),
  asset: "SOLUSDT",
  customAsset: "",
  direction: "Long",
  entryPrice: "",
  exitPrice: "",
  size: "",
  leverage: settings.defaultLeverage || 1,
  strategy: "ICT-FVG",
  customStrategy: "",
  timeframe: "1m",
  rating: 3,
  mistakes: [],
  notes: "",
  screenshotUrl: "",
  hasScreenshot: false,
  partials: [],
  entryFee: "",
  exitFee: "",
  isBreakeven: false,
  account: getDefaultAccountName(settings),
});

async function compressImageToDataUrl(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not read image file."));
      image.src = objectUrl;
    });

    const renderScaled = (maxDim, mime, quality) => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not supported in this browser.");
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL(mime, quality);
    };

    const webpProbe = renderScaled(1600, "image/webp", 0.8);
    const mime = webpProbe.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
    const maxSafeChars = 680000;

    const attempts = [
      [1600, 0.82],
      [1600, 0.72],
      [1400, 0.65],
      [1200, 0.58],
      [1000, 0.5],
    ];

    let best = mime === "image/webp" ? webpProbe : renderScaled(1600, mime, 0.82);
    for (const [maxDim, quality] of attempts) {
      const candidate = renderScaled(maxDim, mime, quality);
      best = candidate;
      if (candidate.length <= maxSafeChars) {
        return candidate;
      }
    }

    if (best.length > 900000) {
      throw new Error("Image is too large even after compression. Please choose a smaller screenshot.");
    }
    return best;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/* ============================== CALC ENGINE ============================== */
function assetName(t){ return t.asset === "Custom" ? (t.customAsset || "Custom") : t.asset; }
function strategyName(t){ return t.strategy === "Custom" ? (t.customStrategy || "Custom") : t.strategy; }

function calcDurationMin(t) {
  if (!t.entryTime || !t.exitTime || typeof t.entryTime !== "string" || typeof t.exitTime !== "string" || !t.entryTime.includes(":") || !t.exitTime.includes(":")) {
    return 0;
  }
  const [eh, em] = t.entryTime.split(":").map(Number);
  const [xh, xm] = t.exitTime.split(":").map(Number);
  if (isNaN(eh) || isNaN(em) || isNaN(xh) || isNaN(xm)) {
    return 0;
  }
  let start = eh * 60 + em, end = xh * 60 + xm;
  if (end < start) end += 24 * 60;
  return Math.max(end - start, 0);
}

function calcSession(entryTime, entryDate = new Date()) {
    if (!entryTime || typeof entryTime !== "string" || !entryTime.includes(":")) {
        return "Unknown";
    }
    // Parse entry date
    const baseDate = new Date(entryDate);
    if (isNaN(baseDate.getTime())) {
        return "Unknown";
    }
    const y = baseDate.getFullYear();
    const m = String(baseDate.getMonth() + 1).padStart(2, "0");
    const d = String(baseDate.getDate()).padStart(2, "0");

    // Convert IST time to UTC
    const utc = new Date(`${y}-${m}-${d}T${entryTime}:00+05:30`);
    if (isNaN(utc.getTime())) {
        return "Unknown";
    }

    // Get decimal hour in a timezone
    function getTzHour(date, timeZone) {
        const formatter = new Intl.DateTimeFormat("en-US", {
            timeZone,
            hour: "numeric",
            minute: "numeric",
            hour12: false
        });

        const parts = formatter.formatToParts(date);
        const hour = Number(parts.find(p => p.type === "hour").value);
        const minute = Number(parts.find(p => p.type === "minute").value);

        return hour + minute / 60;
    }

    // Check if current time is within a range
    function isBetween(hour, start, end) {
        if (start < end)
            return hour >= start && hour < end;
        return hour >= start || hour < end;
    }

    // Local market times
    const londonHour = getTzHour(utc, "Europe/London");
    const nyHour = getTzHour(utc, "America/New_York");
    const tokyoHour = getTzHour(utc, "Asia/Tokyo");
    const sydneyHour = getTzHour(utc, "Australia/Sydney");

    // Official stock market sessions
    const londonOpen = isBetween(londonHour, 8.0, 16.5);     // LSE: 08:00 - 16:30
    const nyOpen = isBetween(nyHour, 9.5, 16.0);             // NYSE: 09:30 - 16:00
    const tokyoOpen = isBetween(tokyoHour, 9.0, 15.0);       // TSE: 09:00 - 15:00
    const sydneyOpen = isBetween(sydneyHour, 10.0, 16.0);    // ASX: 10:00 - 16:00

    // London/NYSE overlap
    if (londonOpen && nyOpen)
        return "London/NYSE Overlap";

    if (nyOpen)
        return "NYSE";

    if (londonOpen)
        return "London";

    if (tokyoOpen)
        return "Tokyo";

    if (sydneyOpen)
        return "Sydney";

    return "After Hours";
}

function calcPnL(t, settings) {
  const entry = Number(t.entryPrice) || 0;
  const totalSize = Number(t.size) || 0;
  const lev = Number(t.leverage) || 1;

  const entryFeePct = t.entryFeePercent !== undefined 
    ? t.entryFeePercent 
    : (settings.defaultEntryFeePercent !== undefined 
        ? settings.defaultEntryFeePercent 
        : (settings.feePercent !== undefined ? settings.feePercent / 2 : 0.03));

  const exitFeePct = t.exitFeePercent !== undefined 
    ? t.exitFeePercent 
    : (settings.defaultExitFeePercent !== undefined 
        ? settings.defaultExitFeePercent 
        : (settings.feePercent !== undefined ? settings.feePercent / 2 : 0.03));

  let gross = 0;
  let totalFees = 0;
  let totalExitedSize = 0;

  const partials = t.partials || [];
  const processedPartials = [];
  
  partials.forEach((p) => {
    const pSize = Number(p.size) || 0;
    const pPrice = Number(p.price) || 0;
    if (pSize > 0 && pPrice > 0) {
      processedPartials.push({ size: pSize, price: pPrice });
      totalExitedSize += pSize;
    }
  });

  // Calculate gross PnL
  processedPartials.forEach((p) => {
    const rawMove = t.direction === "Long" ? p.price - entry : entry - p.price;
    gross += rawMove * p.size;
  });

  const remainingSize = Math.max(0, totalSize - totalExitedSize);
  if (remainingSize > 0) {
    const exit = Number(t.exitPrice) || 0;
    const rawMove = t.direction === "Long" ? exit - entry : entry - exit;
    gross += rawMove * remainingSize;
  }

  // Determine fees (Manual entry vs Auto-calculated)
  const hasManualEntryFee = t.entryFee !== undefined && t.entryFee !== "";
  const hasManualExitFee = t.exitFee !== undefined && t.exitFee !== "";

  if (hasManualEntryFee || hasManualExitFee) {
    totalFees = (Number(t.entryFee) || 0) + (Number(t.exitFee) || 0);
  } else {
    // Auto-calculate fees using separate entry and exit percentages
    processedPartials.forEach((p) => {
      const entryNotional = entry * p.size;
      const exitNotional = p.price * p.size;
      totalFees += entryNotional * (entryFeePct / 100) + exitNotional * (exitFeePct / 100);
    });

    if (remainingSize > 0) {
      const exit = Number(t.exitPrice) || 0;
      const entryNotional = entry * remainingSize;
      const exitNotional = exit * remainingSize;
      totalFees += entryNotional * (entryFeePct / 100) + exitNotional * (exitFeePct / 100);
    }
  }

  const net = gross - totalFees;
  const notional = entry * totalSize;
  const margin = lev > 0 ? notional / lev : notional;
  const pnlPercent = margin ? (net / margin) * 100 : 0;

  return { gross, fees: totalFees, net, pnlPercent };
}

function enrich(trades, settings) {
  return trades
    .map((t) => {
      const { net, pnlPercent, gross, fees } = calcPnL(t, settings);
      const isBreakeven = t.isBreakeven || (gross === 0 && Number(t.exitPrice) > 0) || (Number(t.exitPrice) > 0 && Math.abs(gross) <= (Number(t.entryPrice) * Number(t.size) * 0.0005));
      const isWin = net > 0 && !isBreakeven;
      return {
        ...t,
        durationMin: calcDurationMin(t),
        session: calcSession(t.entryTime),
        pnl: net,
        pnlPercent,
        gross,
        fees,
        isWin,
        isBreakeven,
        weekday: WEEKDAYS[new Date(t.date + "T00:00:00").getDay()],
        entryHour: Number(t.entryTime.split(":")[0]),
      };
    })
    .sort((a, b) => (a.date + a.entryTime).localeCompare(b.date + b.entryTime));
}

function groupSum(list, keyFn) {
  const map = {};
  for (const t of list) {
    const k = keyFn(t);
    if (!map[k]) map[k] = { key: k, net: 0, count: 0, wins: 0 };
    map[k].net += t.pnl;
    map[k].count += 1;
    if (t.isWin) map[k].wins += 1;
  }
  return Object.values(map).map((v) => ({ ...v, winRate: v.count ? (v.wins / v.count) * 100 : 0 }));
}

export function buildEquityTimeline(trades, transfers = [], startingBalance = 0) {
  const startBal = Number(startingBalance) || 0;
  const events = [
    ...(trades || []).map((t, idx) => ({
      kind: "trade",
      sortKey: `${t.date || ""}T${t.entryTime || "00:00"}_1_${String(idx).padStart(6, "0")}`,
      trade: t,
    })),
    ...(transfers || []).map((tr, idx) => ({
      kind: "transfer",
      sortKey: `${tr.date || ""}T${tr.time || "00:00"}_0_${String(idx).padStart(6, "0")}`,
      transfer: tr,
    })),
  ].sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let equity = startBal;
  let peak = equity;
  let maxDD = 0;
  let twrFactor = 1;
  let cumulativePnL = 0;
  let totalDeposits = 0;
  let totalWithdrawals = 0;
  let tradeIdx = 0;

  const timeline = [{
    label: "Start",
    tradeIndex: 0,
    equity: Number(equity.toFixed(2)),
    drawdown: 0,
    growth: 0,
    date: "start",
    isStart: true,
  }];

  events.forEach((ev) => {
    if (ev.kind === "transfer") {
      const tr = ev.transfer;
      const amt = Math.abs(Number(tr.amount) || 0);
      if (amt <= 0) return;
      const isWdr = tr.type === "withdrawal";
      const delta = isWdr ? -amt : amt;
      if (isWdr) {
        totalWithdrawals += amt;
        equity += delta;
        // Withdrawing funds should not create artificial trading drawdown
        peak = Math.max(equity, peak + delta);
      } else {
        totalDeposits += amt;
        equity += delta;
        // Depositing funds preserves existing dollar drawdown from peak
        peak += delta;
      }
      const dd = peak > 0 ? ((equity - peak) / peak) * 100 : 0;
      const growth = (twrFactor - 1) * 100;
      timeline.push({
        label: isWdr ? "-Wdr" : "+Dep",
        isTransfer: true,
        transferType: tr.type,
        transferAmount: amt,
        transferDelta: delta,
        transferNote: tr.note || "",
        equity: Number(equity.toFixed(2)),
        drawdown: Number(dd.toFixed(2)),
        growth: Number(growth.toFixed(2)),
        date: tr.date || "",
      });
    } else {
      const t = ev.trade;
      tradeIdx += 1;
      const pnl = Number(t.pnl) || 0;
      const preEquity = equity;
      equity += pnl;
      cumulativePnL += pnl;
      peak = Math.max(peak, equity);
      maxDD = Math.max(maxDD, peak - equity);

      if (preEquity > 0) {
        twrFactor *= Math.max(0, 1 + pnl / preEquity);
      }
      const dd = peak > 0 ? ((equity - peak) / peak) * 100 : 0;
      const growth = preEquity > 0
        ? (twrFactor - 1) * 100
        : (cumulativePnL / Math.max(1, startBal + totalDeposits)) * 100;

      timeline.push({
        label: `#${tradeIdx}`,
        tradeIndex: tradeIdx,
        isTrade: true,
        equity: Number(equity.toFixed(2)),
        drawdown: Number(dd.toFixed(2)),
        growth: Number(growth.toFixed(2)),
        date: t.date,
        asset: t.asset,
        pnl,
      });
    }
  });

  return {
    timeline,
    tradeTimeline: timeline.filter((p) => p.isStart || p.isTrade),
    currentEquity: Number(equity.toFixed(2)),
    maxDD,
    totalDeposits,
    totalWithdrawals,
    netTransfers: totalDeposits - totalWithdrawals,
  };
}

function computeStats(rawTrades, settings) {
  const trades = enrich(rawTrades, settings);
  const total = trades.length;
  const wins = trades.filter((t) => t.isWin);
  const breakevens = trades.filter((t) => t.isBreakeven);
  const losses = trades.filter((t) => !t.isWin && !t.isBreakeven);
  const netProfit = trades.reduce((s, t) => s + t.pnl, 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = losses.reduce((s, t) => s + t.pnl, 0);
  const winRate = total ? (wins.length / total) * 100 : 0;
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? Math.abs(grossLoss) / losses.length : 0;
  const largestWin = wins.length ? Math.max(...wins.map((t) => t.pnl)) : 0;
  const largestLoss = losses.length ? Math.min(...losses.map((t) => t.pnl)) : 0;
  const profitFactor = grossLoss !== 0 ? grossProfit / Math.abs(grossLoss) : grossProfit > 0 ? Infinity : 0;
  const expectancy = (winRate / 100) * avgWin - (1 - winRate / 100) * avgLoss;
  const avgDuration = total ? trades.reduce((s, t) => s + t.durationMin, 0) / total : 0;
  const avgPositionSize = total ? trades.reduce((s, t) => s + ((Number(t.size) || 0) * (Number(t.entryPrice) || 0)), 0) / total : 0;

  // equity curve + cashflow-adjusted drawdown
  const {
    timeline: curve,
    currentEquity: equity,
    maxDD,
    totalDeposits,
    totalWithdrawals,
    netTransfers,
  } = buildEquityTimeline(trades, settings.activeTransfers || [], settings.startingBalance || 0);
  const recoveryFactor = (maxDD > 0 && netProfit > 0) ? netProfit / maxDD : netProfit > 0 ? Infinity : 0;

  // streaks
  let curStreak = 0, curType = null, maxWinStreak = 0, maxLossStreak = 0, runW = 0, runL = 0;
  trades.forEach((t) => {
    if (t.isWin) { runW += 1; runL = 0; maxWinStreak = Math.max(maxWinStreak, runW); }
    else { runL += 1; runW = 0; maxLossStreak = Math.max(maxLossStreak, runL); }
  });
  for (let i = trades.length - 1; i >= 0; i--) {
    const isWin = trades[i].isWin;
    if (curType === null) { curType = isWin; curStreak = 1; }
    else if (curType === isWin) { curStreak += 1; }
    else break;
  }

  const byAsset = groupSum(trades, assetName).sort((a, b) => b.net - a.net);
  const byStrategy = groupSum(trades, strategyName).sort((a, b) => b.net - a.net);
  const byWeekday = groupSum(trades, (t) => t.weekday).sort((a, b) => WEEKDAYS.indexOf(a.key) - WEEKDAYS.indexOf(b.key));
  const byHour = groupSum(trades, (t) => t.entryHour);
  const byTimeframe = groupSum(trades, (t) => t.timeframe).sort((a, b) => b.net - a.net);
  const bySession = groupSum(trades, (t) => t.session).sort((a, b) => b.net - a.net);

  const longTrades = trades.filter((t) => t.direction === "Long");
  const shortTrades = trades.filter((t) => t.direction === "Short");
  const longWinRate = longTrades.length ? (longTrades.filter((t) => t.isWin).length / longTrades.length) * 100 : 0;
  const shortWinRate = shortTrades.length ? (shortTrades.filter((t) => t.isWin).length / shortTrades.length) * 100 : 0;

  const mostTraded = [...byAsset].sort((a, b) => b.count - a.count)[0];
  const bestAsset = byAsset[0];
  const worstAsset = byAsset[byAsset.length - 1];
  const bestStrategy = byStrategy[0];
  const worstStrategy = byStrategy[byStrategy.length - 1];
  const bestDay = [...byWeekday].sort((a, b) => b.net - a.net)[0];
  const worstDay = [...byWeekday].sort((a, b) => a.net - b.net)[0];

  const dailyMap = groupSum(trades, (t) => t.date).sort((a, b) => a.key.localeCompare(b.key));
  const monthlyMap = groupSum(trades, (t) => t.date.slice(0, 7)).sort((a, b) => a.key.localeCompare(b.key));

  // R:R & Sharpe
  const avgRR = avgLoss > 0 ? avgWin / avgLoss : 0;
  const pnlList = trades.map((t) => t.pnl);
  let sharpe = 0;
  if (total > 0) {
    const mean = netProfit / total;
    const variance = pnlList.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / total;
    const stdDev = Math.sqrt(variance);
    sharpe = stdDev > 0 ? mean / stdDev : 0;
  }

  // scores (0-100, heuristic)
  const disciplineScore = total ? Math.max(0, 100 - trades.filter((t) => t.mistakes.length > 0 && !t.mistakes.includes("No Mistake")).length / total * 100) : 0;
  const riskScore = Math.max(0, 100 - Math.min(100, (avgLoss && avgWin) ? Math.max(0, (avgLoss / (avgWin || 1) - 1) * 60) : 0));
  const performanceScore = Math.max(0, Math.min(100, winRate * 0.5 + Math.min(profitFactor, 3) * 16.6));
  const mistakeCounts = {};
  trades.forEach((t) => {
    if (t.mistakes && Array.isArray(t.mistakes)) {
      t.mistakes.forEach((m) => {
        if (m && m !== "No Mistake" && m !== "None") {
          mistakeCounts[m] = (mistakeCounts[m] || 0) + 1;
        }
      });
    }
  });
  const sortedMistakes = Object.entries(mistakeCounts)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
  return {
    trades, total, wins, losses, breakevens, netProfit, grossProfit, grossLoss, winRate, avgWin, avgLoss,
    largestWin, largestLoss, profitFactor, expectancy, avgDuration, avgPositionSize, curve, maxDD,
    recoveryFactor, curStreak, curType, maxWinStreak, maxLossStreak, byAsset, byStrategy, byWeekday,
    byHour, byTimeframe, bySession, longWinRate, shortWinRate, mostTraded, bestAsset, worstAsset,
    bestStrategy, worstStrategy, bestDay, worstDay, dailyMap, monthlyMap, disciplineScore, riskScore,
    performanceScore, currentEquity: equity, avgRR, sharpe, sortedMistakes,
    totalDeposits, totalWithdrawals, netTransfers
  };
}

function generateInsights(s) {
  const out = [];
  if (s.total < 3) return out;
  if (s.bySession.length) {
    const best = [...s.bySession].sort((a, b) => b.net - a.net)[0];
    if (best.net > 0) out.push({ icon: Zap, text: `You perform best during the ${best.key} session, netting ${fmt$(best.net)} across ${best.count} trades.` });
  }
  if (s.longWinRate && s.shortWinRate) {
    if (Math.abs(s.longWinRate - s.shortWinRate) > 8) {
      const better = s.longWinRate > s.shortWinRate ? "Long" : "Short";
      out.push({ icon: TrendingUp, text: `Your ${better} trades outperform the other side — ${better === "Long" ? s.longWinRate.toFixed(0) : s.shortWinRate.toFixed(0)}% win rate.` });
    }
  }
  if (s.bestAsset && s.bestAsset.count >= 3) {
    out.push({ icon: Target, text: `${s.bestAsset.key} is your strongest asset — ${s.bestAsset.winRate.toFixed(0)}% win rate, ${fmt$(s.bestAsset.net)} net.` });
  }
  if (s.bestStrategy) {
    out.push({ icon: Award, text: `${s.bestStrategy.key} is your most profitable strategy, contributing ${fmt$(s.bestStrategy.net)} in net P&L.` });
  }
  if (s.worstDay && s.worstDay.net < 0) {
    out.push({ icon: ShieldAlert, text: `Most losses cluster on ${s.worstDay.key}s — consider trading lighter size that day.` });
  }
  if (s.avgLoss > s.avgWin && s.avgWin > 0) {
    out.push({ icon: TrendingDown, text: `Your average losing trade (${fmt$(s.avgLoss)}) is larger than your average win (${fmt$(s.avgWin)}) — tighten stop-loss discipline.` });
  }
  if (s.byTimeframe.length) {
    const best = [...s.byTimeframe].sort((a, b) => b.winRate - a.winRate)[0];
    if (best.count >= 3) out.push({ icon: Sparkles, text: `You trade significantly better on the ${best.key} timeframe — ${best.winRate.toFixed(0)}% win rate.` });
  }
  return out.slice(0, 6);
}

/* ============================== SMALL UI ============================== */
export const Card = ({ children, style, className = "" }) => {
  const C = React.useContext(ColorContext);
  return (
    <div
      className={`rounded-2xl ${className}`}
      style={{ background: C.surface, border: `1px solid ${C.border}`, ...style }}
    >
      {children}
    </div>
  );
};

const fmt$ = (n) => {
  const num = Number(n) || 0;
  const abs = Math.abs(num);
  const maxDec = abs < 1000 ? 2 : 0;
  const rounded = Number(abs.toFixed(maxDec));
  const sign = num < 0 && rounded > 0 ? "-$" : "$";
  return sign + rounded.toLocaleString(undefined, { maximumFractionDigits: maxDec });
};
const fmtPct = (n) => `${n >= 0 ? "" : ""}${n.toFixed(1)}%`;

function KpiCard({ label, value, sub, icon: Icon, tone }) {
  const C = React.useContext(ColorContext);
  const valColor = tone === "down" ? C.red : C.text;
  return (
    <Card style={{ padding: "18px 20px" }}>
      <div className="flex items-center justify-between mb-3">
        <span style={{ color: C.textFaint, fontFamily: FONT.body, fontSize: 12, letterSpacing: 0.4, textTransform: "uppercase" }}>{label}</span>
        <div style={{ 
          width: 28, 
          height: 28, 
          borderRadius: 8, 
          background: "rgba(29, 78, 216, 0.12)", 
          border: "1px solid rgba(29, 78, 216, 0.25)",
          display: "flex", 
          alignItems: "center", 
          justifyContent: "center",
          flexShrink: 0
        }}>
          <Icon size={14} style={{ color: "#3B82F6" }} />
        </div>
      </div>
      <div style={{ fontFamily: FONT.mono, fontSize: 22, fontWeight: 600, color: valColor }}>{value}</div>
      {sub && <div style={{ fontFamily: FONT.body, fontSize: 12, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </Card>
  );
}

export function SectionTitle({ children, icon: Icon }) {
  const C = React.useContext(ColorContext);
  return (
    <div className="flex items-center gap-2 mb-4">
      {Icon && <Icon size={16} style={{ color: C.amber }} />}
      <h3 style={{ fontFamily: FONT.display, fontSize: 15, fontWeight: 600, color: C.text, letterSpacing: 0.2 }}>{children}</h3>
    </div>
  );
}

export function ChartTooltip({ active, payload, label }) {
  const C = React.useContext(ColorContext);
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  return (
    <div style={{ background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 10, padding: "8px 12px" }}>
      <div style={{ fontFamily: FONT.mono, fontSize: 11, color: C.textDim, marginBottom: 2 }}>
        {label}{point?.date && point.date !== "start" ? ` (${point.date})` : ""}
      </div>
      {point?.isTransfer && (
        <div style={{ fontFamily: FONT.mono, fontSize: 12, color: point.transferType === "withdrawal" ? C.red : "#3B82F6", fontWeight: 600, marginBottom: 2 }}>
          {point.transferType === "withdrawal" ? "Withdrawal" : "Deposit"}: {point.transferType === "withdrawal" ? "-" : "+"}{fmt$(point.transferAmount)}
          {point.transferNote ? ` (${point.transferNote})` : ""}
        </div>
      )}
      {payload.map((p, i) => {
        let displayVal = p.value;
        const key = p.dataKey || "";
        const name = p.name || "";

        if (key === "equity" || key === "net" || key === "pnl") {
          displayVal = typeof p.value === "number" ? fmt$(p.value) : p.value;
        } else if (key === "winRate" || name.toLowerCase().includes("win rate") || name.toLowerCase().includes("winrate")) {
          displayVal = typeof p.value === "number" ? `${p.value.toFixed(1)}%` : p.value;
        } else if (key === "count" || key === "value") {
          displayVal = typeof p.value === "number" ? `${p.value} trades` : p.value;
        } else if (typeof p.value === "number") {
          displayVal = p.value;
        }

        const labelName = name === "count" ? "Trades" : (name === "value" ? "Trades" : name);

        return (
          <div key={i} style={{ fontFamily: FONT.mono, fontSize: 13, color: p.color || C.text, fontWeight: 600 }}>
            {labelName ? `${labelName}: ` : ""}{displayVal}
          </div>
        );
      })}
    </div>
  );
}

/* ============================== APP ============================== */
export default function TradingJournal() {
  const [page, setPage] = useState("dashboard");
  const [trades, setTrades] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState(() => emptyDraft(DEFAULT_SETTINGS));
  const [pendingImageFile, setPendingImageFile] = useState(null);
  const [existingImagePreviewUrl, setExistingImagePreviewUrl] = useState("");
  const [removedExistingImage, setRemovedExistingImage] = useState(false);
  const [isSavingTrade, setIsSavingTrade] = useState(false);
  const imageCacheRef = useRef({});
  const editingTradeIdRef = useRef(null);
  const [timeFilter, setTimeFilter] = useState("All Time");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [toast, setToast] = useState(null);
  const [lastDeleted, setLastDeleted] = useState(null);
  const fileAnchor = useRef(null);

  const [firebaseConfigured, setFirebaseConfigured] = useState(isFirebaseConfigured);
  const [user, setUser] = useState(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [dbLoaded, setDbLoaded] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("journal_theme") || "dark");

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("journal_theme", next);
  };

  const C = theme === "light" ? C_LIGHT : C_DARK;

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2525); };

  // Hook into auth state changed
  useEffect(() => {
    if (!firebaseConfigured) {
      setAuthLoaded(true);
      setDbLoaded(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoaded(true);
      if (!currentUser) {
        setDbLoaded(true);
      }
    });

    return () => unsubscribe();
  }, [firebaseConfigured]);

  // Sync with Firestore when authenticated user is present
  useEffect(() => {
    if (!user) {
      setTrades([]);
      setSettings(DEFAULT_SETTINGS);
      return;
    }

    setDbLoaded(false);

    // Migration helper to sync old window.storage data to Firebase Firestore
    const migrateLocalData = async (uid) => {
      try {
        const localTradesVal = await window.storage?.get("trades").catch(() => null);
        const localSettingsVal = await window.storage?.get("settings").catch(() => null);
        
        if (localTradesVal || localSettingsVal) {
          const batch = writeBatch(db);
          let migratedAny = false;

          if (localTradesVal) {
            const localTrades = JSON.parse(localTradesVal.value);
            if (Array.isArray(localTrades) && localTrades.length > 0) {
              localTrades.forEach((t) => {
                const { id, ...data } = t;
                const docId = id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
                batch.set(doc(db, "users", uid, "trades", docId), data);
              });
              migratedAny = true;
            }
          }

          if (localSettingsVal) {
            const localSettings = JSON.parse(localSettingsVal.value);
            if (localSettings) {
              batch.set(doc(db, "users", uid, "settings", "default"), localSettings);
              migratedAny = true;
            }
          }

          if (migratedAny) {
            await batch.commit();
            await window.storage?.remove("trades").catch(() => null);
            await window.storage?.remove("settings").catch(() => null);
            showToast("Migrated local journal data to Firebase!");
          }
        }
      } catch (e) {
        console.error("Migration failed:", e);
      }
    };

    migrateLocalData(user.uid);

    // 1. Listen to trades subcollection
    const tradesQuery = query(collection(db, "users", user.uid, "trades"));
    const unsubTrades = onSnapshot(tradesQuery, (snapshot) => {
      const fetchedTrades = [];
      snapshot.forEach((doc) => {
        fetchedTrades.push({ id: doc.id, ...doc.data() });
      });
      setTrades(fetchedTrades);
    }, (err) => {
      console.error("Trades snapshot error:", err);
    });

    // 2. Listen to settings document
    const settingsDoc = doc(db, "users", user.uid, "settings", "default");
    const unsubSettings = onSnapshot(settingsDoc, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        let accs = Array.isArray(data.accounts) ? [...data.accounts] : [];
        if (accs.length === 0) {
          accs = DEFAULT_SETTINGS.accounts;
        } else if (data.defaultAccount === undefined && !accs.some((a) => a.name.toLowerCase() === "personal")) {
          // Ensure Personal account exists and is default on first migration
          accs = [{ name: "Personal", startingBalance: 10 }, ...accs];
        }
        const nextSettings = {
          ...DEFAULT_SETTINGS,
          ...data,
          accounts: accs,
          transfers: Array.isArray(data.transfers) ? data.transfers : [],
          defaultAccount: data.defaultAccount || (accs.find((a) => a.name.toLowerCase() === "personal")?.name || accs[0].name),
        };
        setSettings(nextSettings);
        setDraft((prev) => (!prev.id && !prev.entryPrice && !prev.exitPrice && !prev.size) ? { ...prev, account: getDefaultAccountName(nextSettings) } : prev);
      } else {
        setSettings(DEFAULT_SETTINGS);
      }
      setDbLoaded(true);
    }, (err) => {
      console.error("Settings snapshot error:", err);
      setDbLoaded(true);
    });

    return () => {
      unsubTrades();
      unsubSettings();
    };
  }, [user]);

  // Combined loaded state
  useEffect(() => {
    if (authLoaded && dbLoaded) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [authLoaded, dbLoaded]);

  const persistSettings = async (next) => {
    if (!user) return;
    try {
      await setDoc(doc(db, "users", user.uid, "settings", "default"), next);
      showToast("Settings saved");
    } catch (e) {
      console.error("Error saving settings:", e);
      showToast("Error saving settings");
    }
  };

  const loadTradeImage = async (trade) => {
    if (!trade) return "";
    if (trade.screenshotUrl) return trade.screenshotUrl;
    if (!user || !trade.id || !trade.hasScreenshot) return "";
    if (imageCacheRef.current[trade.id]) return imageCacheRef.current[trade.id];
    const snap = await getDoc(doc(db, "users", user.uid, "tradeImages", trade.id));
    if (snap.exists() && snap.data()?.dataUrl) {
      const url = snap.data().dataUrl;
      imageCacheRef.current[trade.id] = url;
      return url;
    }
    return "";
  };

  const saveTrade = async () => {
    if (isSavingTrade) return;
    if (!draft.date || !draft.entryTime || !draft.entryPrice || !draft.exitPrice || !draft.size || !draft.direction) {
      showToast("Date, Entry Time, Entry Price, Exit Price, Size, and Direction are required");
      return;
    }
    if (!user) return;
    setIsSavingTrade(true);
    const activeAccounts = settings.accounts || [];
    const defaultAccountName = getDefaultAccountName(settings);
    const isEditing = Boolean(draft.id);
    const tradeId = draft.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6));

    const record = { 
      ...draft, 
      entryFeePercent: settings.defaultEntryFeePercent !== undefined ? settings.defaultEntryFeePercent : 0.03,
      exitFeePercent: settings.defaultExitFeePercent !== undefined ? settings.defaultExitFeePercent : 0.03,
      account: draft.account && activeAccounts.some(a => a.name === draft.account) 
        ? draft.account 
        : defaultAccountName
    };

    try {
      if (pendingImageFile) {
        const compressedDataUrl = await compressImageToDataUrl(pendingImageFile);
        await setDoc(doc(db, "users", user.uid, "tradeImages", tradeId), {
          dataUrl: compressedDataUrl,
          updatedAt: new Date().toISOString(),
        });
        imageCacheRef.current[tradeId] = compressedDataUrl;
        record.hasScreenshot = true;
        record.screenshotUrl = "";
      } else if (removedExistingImage) {
        await deleteDoc(doc(db, "users", user.uid, "tradeImages", tradeId)).catch(() => {});
        delete imageCacheRef.current[tradeId];
        record.hasScreenshot = false;
        record.screenshotUrl = "";
      } else {
        record.hasScreenshot = Boolean(draft.hasScreenshot || draft.screenshotUrl);
      }

      const { id: _id, screenshotPath: _sp, ...data } = record;
      await setDoc(doc(db, "users", user.uid, "trades", tradeId), data);

      showToast(isEditing ? "Trade updated" : "Trade saved");
      editingTradeIdRef.current = null;
      setDraft(emptyDraft(settings));
      setPendingImageFile(null);
      setExistingImagePreviewUrl("");
      setRemovedExistingImage(false);
    } catch (e) {
      console.error("Error saving trade:", e);
      showToast(e?.message?.includes("too large") ? e.message : "Error saving trade");
    } finally {
      setIsSavingTrade(false);
    }
  };

  const deleteTrade = async (id) => {
    if (!user) return;
    const targetTrade = trades.find((t) => t.id === id);
    try {
      await deleteDoc(doc(db, "users", user.uid, "trades", id));
      showToast("Trade deleted");
      setLastDeleted({ trade: targetTrade, all: trades });
    } catch (e) {
      console.error("Error deleting trade:", e);
      showToast("Error deleting trade");
    }
  };

  const undoDelete = async () => {
    if (lastDeleted && user) {
      try {
        const { id, ...data } = lastDeleted.trade;
        await setDoc(doc(db, "users", user.uid, "trades", id), data);
        setLastDeleted(null);
        showToast("Delete undone");
      } catch (e) {
        console.error("Error undoing delete:", e);
        showToast("Error undoing delete");
      }
    }
  };

  const duplicateLast = () => {
    if (!trades.length) { showToast("No previous trade to duplicate"); return; }
    const last = trades[trades.length - 1];
    editingTradeIdRef.current = null;
    setDraft({ ...last, id: null, date: new Date().toISOString().slice(0, 10), screenshotUrl: "", hasScreenshot: false });
    setPendingImageFile(null);
    setExistingImagePreviewUrl("");
    setRemovedExistingImage(false);
    showToast("Duplicated previous trade");
  };

  const editTrade = (t) => {
    editingTradeIdRef.current = t.id;
    setDraft({ ...emptyDraft(settings), ...t });
    setPendingImageFile(null);
    setRemovedExistingImage(false);
    setExistingImagePreviewUrl(t.screenshotUrl || "");
    setPage("entry");
    if (!t.screenshotUrl && t.hasScreenshot) {
      loadTradeImage(t)
        .then((url) => {
          if (editingTradeIdRef.current === t.id && url) {
            setExistingImagePreviewUrl(url);
          }
        })
        .catch((err) => console.error("Failed to load trade image for edit:", err));
    }
  };

  const [selectedAccount, setSelectedAccount] = useState("All");

  // 1. Filter trades and transfers by selected account first
  const filteredByAccount = useMemo(() => {
    if (selectedAccount === "All") return trades;
    return trades.filter((t) => resolveTradeAccount(t, settings) === selectedAccount);
  }, [trades, selectedAccount, settings]);

  const filteredTransfersByAccount = useMemo(() => {
    const all = settings.transfers || [];
    if (selectedAccount === "All") return all;
    return all.filter((tr) => (tr.account || getDefaultAccountName(settings)) === selectedAccount);
  }, [settings, selectedAccount]);

  // 2. Resolve settings per account (overriding startingBalance)
  const resolvedSettings = useMemo(() => {
    if (selectedAccount === "All") return settings;
    const accConfig = settings.accounts?.find(a => a.name === selectedAccount);
    if (accConfig) {
      return { ...settings, startingBalance: accConfig.startingBalance !== undefined && accConfig.startingBalance !== "" ? Number(accConfig.startingBalance) : 0 };
    }
    return settings;
  }, [settings, selectedAccount]);

  const matchesTimeRange = useMemo(() => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const start = (d) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - d).toISOString().slice(0, 10);
    return (dateStr) => {
      if (timeFilter === "All Time") return true;
      const d = dateStr || "";
      if (timeFilter === "Today") return d === today;
      if (timeFilter === "Last 7 Days") return d >= start(7);
      if (timeFilter === "Last 30 Days") return d >= start(30);
      if (timeFilter === "This Month") return d.slice(0, 7) === today.slice(0, 7);
      if (timeFilter === "YTD") return d.slice(0, 4) === today.slice(0, 4);
      if (timeFilter === "Custom") {
        if (customStart && customEnd) return d >= customStart && d <= customEnd;
        if (customStart) return d >= customStart;
        if (customEnd) return d <= customEnd;
        return true;
      }
      return true;
    };
  }, [timeFilter, customStart, customEnd]);

  const filteredByTime = useMemo(
    () => (timeFilter === "All Time" ? filteredByAccount : filteredByAccount.filter((t) => matchesTimeRange(t.date))),
    [filteredByAccount, timeFilter, matchesTimeRange]
  );

  const filteredTransfersByTime = useMemo(
    () => (timeFilter === "All Time" ? filteredTransfersByAccount : filteredTransfersByAccount.filter((tr) => matchesTimeRange(tr.date))),
    [filteredTransfersByAccount, timeFilter, matchesTimeRange]
  );

  const allTimeSettings = useMemo(
    () => ({ ...resolvedSettings, activeTransfers: filteredTransfersByAccount }),
    [resolvedSettings, filteredTransfersByAccount]
  );
  const timeFilteredSettings = useMemo(
    () => ({ ...resolvedSettings, activeTransfers: filteredTransfersByTime }),
    [resolvedSettings, filteredTransfersByTime]
  );

  const allTimeStats = useMemo(() => computeStats(filteredByAccount, allTimeSettings), [filteredByAccount, allTimeSettings]);
  const stats = useMemo(() => computeStats(filteredByTime, timeFilteredSettings), [filteredByTime, timeFilteredSettings]);
  const insights = useMemo(() => generateInsights(stats), [stats]);

  const exportCSV = () => {
    const header = ["Account","Date","Entry","Exit","Asset","Direction","Strategy","Timeframe","Entry Price","Exit Price","Size","Leverage","Net PnL","PnL %","Rating","Mistakes","Notes"];
    const rows = trades.map((t) => {
      const { net, pnlPercent } = calcPnL(t, settings);
      return [resolveTradeAccount(t, settings), t.date, t.entryTime, t.exitTime, assetName(t), t.direction, strategyName(t), t.timeframe, t.entryPrice, t.exitPrice, t.size, t.leverage, net.toFixed(2), pnlPercent.toFixed(2), t.rating, (t.mistakes || []).join("|"), (t.notes || "").replace(/,/g, ";")].join(",");
    });
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = fileAnchor.current;
    a.href = url; a.download = "trading-journal.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  if (!firebaseConfigured) {
    return <FirebaseConfigModal onConfigured={() => setFirebaseConfigured(true)} />;
  }

  if (!authLoaded) {
    return (
      <div style={{ background: C.bg, minHeight: 500 }} className="flex items-center justify-center w-screen h-screen">
        <div style={{ color: C.amber, fontFamily: FONT.mono, fontSize: 13 }}>Initializing Auth…</div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (!dbLoaded) {
    return (
      <div style={{ background: C.bg, minHeight: 500 }} className="flex items-center justify-center w-screen h-screen">
        <div style={{ color: C.amber, fontFamily: FONT.mono, fontSize: 13 }}>Loading Journal Data…</div>
      </div>
    );
  }

  const nav = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "entry", label: "New Trade", icon: PlusCircle },
    { id: "history", label: "History", icon: HistoryIcon },
    { id: "settings", label: "Settings", icon: SettingsIcon },
  ];

  return (
    <ColorContext.Provider value={C}>
    <div style={{ background: C.bg, fontFamily: FONT.body, color: C.text }} className="w-screen h-screen overflow-hidden flex flex-col md:flex-row">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: ${C.borderLite}; border-radius: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        input, select, textarea { outline: none; }
        input::placeholder, textarea::placeholder { color: ${C.textFaint}; }
      `}</style>
      <a ref={fileAnchor} style={{ display: "none" }} />

      {/* Mobile Top Header */}
      <div 
        className="flex md:hidden items-center justify-between p-4 border-b flex-shrink-0" 
        style={{ background: C.surface, borderColor: C.border }}
      >
        <div className="flex items-center gap-2">
          <div style={{ width: 24, height: 24, borderRadius: 6, background: C.amberDim, border: `1px solid ${C.amberBorder}` }} className="flex items-center justify-center">
            <Activity size={13} style={{ color: C.amber }} />
          </div>
          <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 14 }}>Trade Journal</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={toggleTheme} 
            className="p-1.5 rounded-lg flex items-center justify-center" 
            style={{ color: C.textDim, background: "transparent", border: "none", cursor: "pointer" }}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button 
            onClick={() => setSidebarOpen(true)} 
            className="p-1.5 rounded-lg flex items-center justify-center" 
            style={{ color: C.textDim, background: "transparent", border: `1px solid ${C.border}`, cursor: "pointer" }}
          >
            <Menu size={16} />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <div 
        style={{ 
          width: 208, 
          borderRight: `1px solid ${C.border}`, 
          background: C.surface,
          zIndex: 50,
        }} 
        className={`flex-shrink-0 flex flex-col p-4 h-full overflow-y-auto transition-transform duration-300
          fixed md:static inset-y-0 left-0 
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        `}
      >
        <div className="flex items-center justify-between mb-8 px-1">
          <div className="flex items-center gap-2">
            <div style={{ width: 28, height: 28, borderRadius: 8, background: C.amberDim, border: `1px solid ${C.amberBorder}` }} className="flex items-center justify-center">
              <Activity size={15} style={{ color: C.amber }} />
            </div>
            <span style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 15 }}>Trade Journal</span>
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={toggleTheme} 
              className="p-1 rounded-lg flex items-center justify-center" 
              style={{ color: C.textDim, background: "transparent", border: "none", cursor: "pointer" }}
            >
              {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <button 
              onClick={() => setSidebarOpen(false)} 
              className="md:hidden p-1 flex items-center justify-center" 
              style={{ color: C.textDim, background: "transparent", border: "none", cursor: "pointer" }}
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          {nav.map((n) => {
            const active = page === n.id;
            return (
              <button
                key={n.id}
                onClick={() => { setPage(n.id); setSidebarOpen(false); }}
                className="flex items-center gap-2.5 rounded-lg transition-colors"
                style={{
                  padding: "9px 12px",
                  background: active ? C.amberDim : "transparent",
                  color: active ? C.amber : C.textDim,
                  border: active ? `1px solid ${C.amberBorder}` : "1px solid transparent",
                  fontFamily: FONT.body, fontSize: 13.5, fontWeight: 500, cursor: "pointer", textAlign: "left",
                }}
              >
                <n.icon size={15} />
                {n.label}
              </button>
            );
          })}
          <a
            href="https://www.tradingview.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-2.5 rounded-lg transition-colors hover:text-blue-500"
            style={{
              padding: "9px 12px",
              background: "transparent",
              color: C.textDim,
              border: "1px solid transparent",
              fontFamily: FONT.body, fontSize: 13.5, fontWeight: 500, cursor: "pointer",
              textDecoration: "none",
            }}
          >
            <TrendingUp size={15} />
            <span>TradingView</span>
            <SquareArrowOutUpRight size={13} style={{ marginLeft: "auto", opacity: 0.6 }} />
          </a>
           <a
            href={getExchangeLink(settings.defaultExchange)}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-2.5 rounded-lg transition-colors hover:text-blue-500"
            style={{
              padding: "9px 12px",
              background: "transparent",
              color: C.textDim,
              border: "1px solid transparent",
              fontFamily: FONT.body, fontSize: 13.5, fontWeight: 500, cursor: "pointer",
              textDecoration: "none",
            }}
          >
            <Bitcoin size={15} />
            <span>{settings.defaultExchange || "Exchange"}</span>
            <SquareArrowOutUpRight size={13} style={{ marginLeft: "auto", opacity: 0.6 }} />
          </a>
           <a
            href="https://www.hyrotrader.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-2.5 rounded-lg transition-colors hover:text-blue-500"
            style={{
              padding: "9px 12px",
              background: "transparent",
              color: C.textDim,
              border: "1px solid transparent",
              fontFamily: FONT.body, fontSize: 13.5, fontWeight: 500, cursor: "pointer",
              textDecoration: "none",
            }}
          >
            <DollarSign size={15} />
            <span>PropFirm</span>
            <SquareArrowOutUpRight size={13} style={{ marginLeft: "auto", opacity: 0.6 }} />
          </a>
          </div>

          <div className="mt-auto pt-4" style={{ borderTop: `1px solid ${C.border}` }}>
            <div style={{ fontFamily: FONT.mono, fontSize: 13, color: C.textFaint, padding: "4px 12px" }}>
              EQUITY {selectedAccount !== "All" ? <span style={{ fontSize: 10, color: C.textDim }}>({selectedAccount})</span> : ""}
            </div>
            <div style={{ fontFamily: FONT.mono, fontSize: 18, fontWeight: 700, color: allTimeStats.netProfit >= 0 ? C.green : C.red, padding: "0 12px" }}>
              {fmt$(allTimeStats.currentEquity)}
            </div>
            {allTimeStats.netTransfers !== 0 && (
              <div style={{ fontFamily: FONT.mono, fontSize: 10.5, color: C.textDim, padding: "2px 12px 0" }}>
                P&L: {allTimeStats.netProfit >= 0 ? "+" : ""}{fmt$(allTimeStats.netProfit)}
              </div>
            )}
            <button onClick={exportCSV} className="flex items-center gap-2 mt-4 w-full rounded-lg" style={{ padding: "8px 12px", background: "transparent", border: `1px solid ${C.border}`, color: C.textDim, fontSize: 12.5, cursor: "pointer" }}>
              <Download size={13} /> Export CSV
            </button>

            {/* User Profile Info */}
            <div className="mt-4 pt-4 flex flex-col gap-2" style={{ borderTop: `1px solid ${C.border}` }}>
              <div className="flex items-center gap-2 px-1">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="profile" style={{ width: 24, height: 24, borderRadius: "50%", border: `1px solid ${C.amberBorder}` }} />
                ) : (
                  <div style={{ width: 24, height: 24, borderRadius: "50%", background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }} className="flex justify-center items-center">
                    <span style={{ fontSize: 10, fontWeight: "bold", color: C.textDim }}>{user.isAnonymous ? "G" : (user.email ? user.email[0].toUpperCase() : "U")}</span>
                  </div>
                )}
                <div className="flex-1 min-w-0 text-left">
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {user.isAnonymous ? "Guest User" : "Yogesh"}
                  </div>
                  <div style={{ fontSize: 10, color: C.textFaint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {user.isAnonymous ? "Temporary session" : user.email}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => signOut(auth)} 
                className="flex items-center gap-2 w-full rounded-lg text-left" 
                style={{ padding: "6px 12px", background: "transparent", border: "none", color: C.red, fontSize: 12, cursor: "pointer" }}
              >
                <LogOut size={13} /> Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* MAIN */}
        <div id="main-scroll-container" className="flex-1 min-w-0 h-full overflow-y-auto" style={{ padding: "24px 28px" }}>
          {page === "dashboard" && (
            <DashboardPage 
              stats={stats} 
              insights={insights} 
              timeFilter={timeFilter} 
              setTimeFilter={setTimeFilter} 
              settings={timeFilteredSettings} 
              customStart={customStart}
              setCustomStart={setCustomStart}
              customEnd={customEnd}
              setCustomEnd={setCustomEnd}
              selectedAccount={selectedAccount}
              setSelectedAccount={setSelectedAccount}
              transfers={settings.transfers || []}
              onUpdateTransfers={(nextTransfers) => persistSettings({ ...settings, transfers: nextTransfers })}
            />
          )}
          {page === "entry" && (
            <EntryPage
              draft={draft}
              setDraft={setDraft}
              onSave={saveTrade}
              onDuplicate={duplicateLast}
              onReset={() => {
                editingTradeIdRef.current = null;
                setDraft(emptyDraft(settings));
                setPendingImageFile(null);
                setExistingImagePreviewUrl("");
                setRemovedExistingImage(false);
              }}
              settings={settings}
              pendingImageFile={pendingImageFile}
              setPendingImageFile={(file) => {
                setPendingImageFile(file);
                if (file) setRemovedExistingImage(false);
              }}
              existingImageUrl={existingImagePreviewUrl}
              onRemoveExistingImage={() => {
                if (draft.hasScreenshot || draft.screenshotUrl) setRemovedExistingImage(true);
                setPendingImageFile(null);
                setExistingImagePreviewUrl("");
                setDraft({ ...draft, screenshotUrl: "", hasScreenshot: false });
              }}
              isSaving={isSavingTrade}
              onNotify={showToast}
            />
          )}
          {page === "history" && (
            <HistoryPage
              trades={trades}
              settings={settings}
              onEdit={editTrade}
              onDelete={deleteTrade}
              lastDeleted={lastDeleted}
              onUndo={undoDelete}
              onLoadImage={loadTradeImage}
            />
          )}
          {page === "settings" && <SettingsPage settings={settings} onSave={persistSettings} />}
          <BackToTop />
        </div>

      {toast && (
        <div style={{ position: "fixed", bottom: 20, right: 20, background: C.surface2, border: `1px solid ${C.amberBorder}`, color: C.text, padding: "10px 16px", borderRadius: 10, fontFamily: FONT.body, fontSize: 13, zIndex: 50 }}>
          {toast}
        </div>
      )}
    </div>
    </ColorContext.Provider>
  );
}

/* ============================== TRANSFERS ============================== */
function TransfersManager({ accounts = [], transfers = [], defaultAccount = "Personal", onChangeTransfers, filterAccount = "All" }) {
  const C = React.useContext(ColorContext);
  const inputStyle = getInputStyle(C);
  const initialAcc = filterAccount !== "All" ? filterAccount : defaultAccount;
  const [account, setAccount] = useState(initialAcc);
  const [type, setType] = useState("deposit");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [note, setNote] = useState("");

  useEffect(() => {
    setAccount(filterAccount !== "All" ? filterAccount : defaultAccount);
  }, [filterAccount, defaultAccount]);

  const handleAdd = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num <= 0) return;
    const newTransfer = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      account: account || defaultAccount,
      type,
      amount: num,
      date: date || new Date().toISOString().slice(0, 10),
      time: time || "00:00",
      note: note.trim(),
    };
    onChangeTransfers([...transfers, newTransfer]);
    setAmount("");
    setNote("");
  };

  const visibleTransfers = [...transfers]
    .filter((tr) => filterAccount === "All" || tr.account === filterAccount)
    .sort((a, b) => `${b.date || ""}${b.time || ""}`.localeCompare(`${a.date || ""}${a.time || ""}`));

  return (
    <div>
      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-5">
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Account</label>
          <select style={inputStyle} value={account} onChange={(e) => setAccount(e.target.value)}>
            {accounts.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Type</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setType("deposit")}
              className="flex-1 rounded-lg"
              style={{
                padding: "9px 10px",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                background: type === "deposit" ? C.greenDim : C.surface2,
                color: type === "deposit" ? "#3B82F6" : C.textDim,
                border: `1px solid ${type === "deposit" ? C.greenBorder : C.border}`,
              }}
            >
              + Deposit
            </button>
            <button
              type="button"
              onClick={() => setType("withdrawal")}
              className="flex-1 rounded-lg"
              style={{
                padding: "9px 10px",
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                background: type === "withdrawal" ? C.redDim : C.surface2,
                color: type === "withdrawal" ? C.red : C.textDim,
                border: `1px solid ${type === "withdrawal" ? C.redBorder : C.border}`,
              }}
            >
              - Withdraw
            </button>
          </div>
        </div>
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Amount ($)</label>
          <input type="number" step="any" min="0.01" placeholder="e.g. 50" style={inputStyle} value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Date</label>
          <input type="date" style={inputStyle} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Time</label>
          <input type="time" style={inputStyle} value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Note (Optional)</label>
          <input type="text" placeholder="e.g. Top up capital" style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="sm:col-span-2 md:col-span-3 flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg"
            style={{ padding: "8px 16px", background: C.amber, color: "#FFFFFF", fontWeight: 600, fontSize: 12.5, border: "none", cursor: "pointer" }}
          >
            <PlusCircle size={14} /> {type === "deposit" ? "Add Deposit" : "Record Withdrawal"}
          </button>
        </div>
      </form>

      {visibleTransfers.length > 0 ? (
        <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
          {visibleTransfers.map((tr) => {
            const isWdr = tr.type === "withdrawal";
            return (
              <div
                key={tr.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
                style={{ background: C.surface2, border: `1px solid ${C.border}` }}
              >
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <span style={{ fontSize: 11, fontFamily: FONT.mono, color: C.textDim }}>{tr.date}</span>
                  <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 20, background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
                    {tr.account}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 600, fontFamily: FONT.mono, color: isWdr ? C.red : "#3B82F6" }}>
                    {isWdr ? "-" : "+"}{fmt$(tr.amount)}
                  </span>
                  {tr.note && <span style={{ fontSize: 12, color: C.textFaint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tr.note}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => onChangeTransfers(transfers.filter((x) => x.id !== tr.id))}
                  style={{ background: "transparent", border: "none", color: C.textDim, cursor: "pointer", padding: 4 }}
                  title="Delete transfer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ fontSize: 12.5, color: C.textFaint, textAlign: "center", padding: "14px 0", border: `1px dashed ${C.border}`, borderRadius: 10 }}>
          No deposits or withdrawals recorded yet.
        </div>
      )}
    </div>
  );
}

/* ============================== DASHBOARD ============================== */
const TIME_FILTERS = ["Today","Last 7 Days","Last 30 Days","This Month","YTD","All Time","Custom"];

function DashboardPage({ stats, insights, timeFilter, setTimeFilter, settings, customStart, setCustomStart, customEnd, setCustomEnd, selectedAccount, setSelectedAccount, transfers = [], onUpdateTransfers }) {
  const C = React.useContext(ColorContext);
  const [activeTab, setActiveTab] = React.useState("dashboard");
  const [fundsOpen, setFundsOpen] = React.useState(false);

  const pieData = [
    { name: "Wins", value: stats.wins.length, color: C.green },
    { name: "Losses", value: stats.losses.length, color: C.red },
  ];
  const dirData = [
    { name: "Long", winRate: stats.longWinRate },
    { name: "Short", winRate: stats.shortWinRate },
  ];


  const header = (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-5">
      <div>
        <h2 style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 700 }}>Analytics</h2>
        <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginTop: 2 }}>
          {stats.total > 0 ? `Performance across ${stats.total} trades` : "No trades found in this range"}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 justify-end flex-wrap">
        {/* Account Selector */}
        <select 
          value={selectedAccount} 
          onChange={(e) => setSelectedAccount(e.target.value)}
          style={{
            padding: "6px 12px",
            borderRadius: 10,
            background: C.surface,
            border: `1px solid ${C.border}`,
            color: C.text,
            fontSize: 12,
            fontFamily: FONT.body,
            fontWeight: 500,
            cursor: "pointer",
            outline: "none"
          }}
        >
          <option value="All">All Accounts</option>
          {(settings.accounts || []).map(acc => (
            <option key={acc.name} value={acc.name}>{acc.name}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setFundsOpen(true)}
          className="flex items-center gap-1.5 rounded-xl"
          style={{
            padding: "6px 12px",
            background: C.surface2,
            border: `1px solid ${C.border}`,
            color: C.text,
            fontSize: 12,
            fontFamily: FONT.body,
            fontWeight: 500,
            cursor: "pointer",
          }}
          title="Record deposits or withdrawals without affecting trading P&L"
        >
          <Wallet size={13} style={{ color: "#3B82F6" }} /> Deposit / Withdraw
        </button>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: C.surface2, border: `1px solid ${C.border}` }}>
          <button
            onClick={() => setActiveTab("dashboard")}
            style={{
              padding: "5px 12px", borderRadius: 8, fontSize: 12, fontFamily: FONT.body, cursor: "pointer",
              background: activeTab === "dashboard" ? C.surface : "transparent",
              color: activeTab === "dashboard" ? C.amber : C.textDim,
              border: `1px solid ${activeTab === "dashboard" ? C.border : "transparent"}`,
              fontWeight: activeTab === "dashboard" ? 600 : 500,
            }}
          >
            Dashboard Stats
          </button>
          <button
            onClick={() => setActiveTab("detailed")}
            style={{
              padding: "5px 12px", borderRadius: 8, fontSize: 12, fontFamily: FONT.body, cursor: "pointer",
              background: activeTab === "detailed" ? C.surface : "transparent",
              color: activeTab === "detailed" ? C.amber : C.textDim,
              border: `1px solid ${activeTab === "detailed" ? C.border : "transparent"}`,
              fontWeight: activeTab === "detailed" ? 600 : 500,
            }}
          >
            Detailed Stats
          </button>
        </div>
        {timeFilter === "Custom" && (
          <div className="flex items-center gap-2">
            <input 
              type="date" 
              style={getInputStyle(C)} 
              value={customStart || ""} 
              onChange={(e) => setCustomStart(e.target.value)} 
              className="py-1.5 px-2 text-xs" 
            />
            <span style={{ color: C.textFaint, fontSize: 12 }}>to</span>
            <input 
              type="date" 
              style={getInputStyle(C)} 
              value={customEnd || ""} 
              onChange={(e) => setCustomEnd(e.target.value)} 
              className="py-1.5 px-2 text-xs" 
            />
          </div>
        )}
        <div className="flex gap-1 flex-wrap justify-end">
          {TIME_FILTERS.map((f) => (
            <button key={f} onClick={() => setTimeFilter(f)}
              style={{
                padding: "6px 11px", borderRadius: 8, fontSize: 12, fontFamily: FONT.body, cursor: "pointer",
                background: timeFilter === f ? C.amberDim : "transparent",
                color: timeFilter === f ? C.amber : C.textDim,
                border: `1px solid ${timeFilter === f ? C.amberBorder : C.border}`,
              }}>{f}</button>
          ))}
        </div>
      </div>
    </div>
  );

  const fundsModal = fundsOpen && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={() => setFundsOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl p-5"
        style={{ background: C.surface, border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 style={{ fontFamily: FONT.display, fontSize: 17, fontWeight: 700, color: C.text }}>Account Deposits & Withdrawals</h3>
            <p style={{ fontFamily: FONT.body, fontSize: 12, color: C.textDim, marginTop: 2 }}>
              Updates your account equity without counting transfers as trading profit or loss.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFundsOpen(false)}
            style={{ background: "transparent", border: "none", color: C.textDim, cursor: "pointer", padding: 4 }}
          >
            <X size={18} />
          </button>
        </div>
        <TransfersManager
          accounts={settings.accounts || []}
          transfers={transfers}
          defaultAccount={getDefaultAccountName(settings)}
          filterAccount={selectedAccount}
          onChangeTransfers={onUpdateTransfers}
        />
      </div>
    </div>
  );

  if (stats.total === 0) {
    return (
      <div>
        {fundsModal}
        {header}
        <div className="flex flex-col items-center justify-center rounded-2xl" style={{ minHeight: 380, border: `1px dashed ${C.border}`, background: C.surface }}>
          <BarChart3 size={32} style={{ color: C.textFaint }} className="mb-4" />
          <div style={{ fontFamily: FONT.display, fontSize: 17, color: C.text, fontWeight: 600 }}>No trades found</div>
          <div style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginTop: 4 }}>
            {timeFilter === "Custom" 
              ? "Try adjusting your custom date range or log some trades." 
              : `You haven't logged any trades for ${timeFilter === "Today" ? "today" : timeFilter.toLowerCase()}.`}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {fundsModal}
      {header}

      {/* KPI GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <KpiCard label="Net Profit" value={fmt$(stats.netProfit)} icon={Wallet} tone={stats.netProfit >= 0 ? "up" : "down"} sub={`Total trades : ${stats.total}${stats.netTransfers !== 0 ? " · Excl. transfers" : ""}`} />
        <KpiCard label="Win Rate" value={`${stats.winRate.toFixed(1)}%`} icon={Target} sub={`${stats.wins.length} W / ${stats.losses.length} L / ${stats.breakevens.length} BE`} />
        <KpiCard label="Profit Factor" value={isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : "∞"} icon={Gauge} />
        <KpiCard label="Max Drawdown" value={fmt$(-stats.maxDD)} icon={TrendingDown} tone="down" />
        <KpiCard label="Avg Win" value={fmt$(stats.avgWin)} icon={ArrowUpRight} tone="up" />
        <KpiCard label="Avg Loss" value={fmt$(-stats.avgLoss)} icon={ArrowDownRight} tone="down" />
        <KpiCard label="Largest Win" value={fmt$(stats.largestWin)} icon={Trophy} tone="up" />
        <KpiCard label="Largest Loss" value={fmt$(stats.largestLoss)} icon={ShieldAlert} tone="down" />
        <KpiCard label="Win Streak" value={stats.curType ? stats.curStreak : 0} icon={Snowflake} tone="up" />
        <KpiCard label="Loss Streak" value={!stats.curType ? stats.curStreak : 0} icon={Flame} tone="down" />
        <KpiCard label="Avg Duration" value={`${Math.round(stats.avgDuration)}m`} icon={Clock} />
        <KpiCard label="Avg R:R Ratio" value={stats.avgRR ? stats.avgRR.toFixed(2) : "—"} icon={Target} sub="Risk efficiency" />
        {/* <KpiCard label="Sharpe Ratio" value={stats.sharpe ? stats.sharpe.toFixed(2) : "—"} icon={Activity} sub="Risk-adjusted stability" /> */}
      </div>

      {activeTab === "dashboard" ? (
        <>
          {/* CHARTS ROW 1 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
            <EquityCurve stats={stats} />
            <WinLossPie stats={stats} />
          </div>

          {/* CHARTS ROW 2 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
            <ProfitBySession stats={stats} />
            <ProfitByWeekday stats={stats} />
            <LongShortWinRate stats={stats} />
            <Card style={{ padding: 18 }}>
              <SectionTitle icon={Trophy}>Performance Score</SectionTitle>
              <ScoreBar label="Performance" value={stats.performanceScore} />
              <ScoreBar label="Discipline" value={stats.disciplineScore} />
              <ScoreBar label="Risk Management" value={stats.riskScore} />
            </Card>
            <Card style={{ padding: 18 }}>
              <SectionTitle icon={Wallet}>Snapshot</SectionTitle>
              <div className="flex flex-col gap-2.5">
                <Row label="Expectancy / trade" value={fmt$(stats.expectancy)} />
                <Row label="Recovery Factor" value={isFinite(stats.recoveryFactor) ? stats.recoveryFactor.toFixed(2) : "∞"} />
                <Row label="Avg Position Size" value={fmt$(stats.avgPositionSize)} />
                <Row label="Monthly Goal" value={`${fmt$(settings.monthlyGoal)}`} />
                {(stats.totalDeposits > 0 || stats.totalWithdrawals > 0) && (
                  <Row label="Net Transfers" value={`${stats.netTransfers >= 0 ? "+" : ""}${fmt$(stats.netTransfers)}`} />
                )}
              </div>
            </Card>
            <Card style={{ padding: 18 }}>
              <SectionTitle icon={ShieldAlert}>Mistakes Tracker</SectionTitle>
              <div className="flex flex-col gap-2.5">
                {stats.sortedMistakes && stats.sortedMistakes.length > 0 ? (
                  stats.sortedMistakes.slice(0, 4).map((m, i) => (
                    <Row key={i} label={m.key} value={`${m.count} ${m.count === 1 ? "trade" : "trades"}`} />
                  ))
                ) : (
                  <div style={{ color: C.green, fontSize: 13, display: "flex", alignItems: "center", gap: 8, height: "100%", marginTop: 24, justifyContent: "center" }} className="flex justify-center items-center">
                    <Award size={16} />
                    <span>Excellent discipline! No mistakes logged.</span>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : (
        <>
          {/* DETAILED STATS ROW */}
          <div className="grid grid-cols-2 md:grid-cols-2 gap-3 mb-3">
            <EquityCurveByTrade trades={stats.trades} settings={settings} />
            <RiskRewardScatter trades={stats.trades} type="size" />
            <DrawdownCurve trades={stats.trades} settings={settings} />
            {/* <RiskRewardScatter trades={stats.trades} type="risk" /> */}
            <AccountGrowth trades={stats.trades} settings={settings} />
            <PnLDistribution trades={stats.trades} />
            <HoldingTimeVsPnL trades={stats.trades} />
          </div>
        </>
      )}

      {/* INSIGHTS */}
      {insights.length > 0 && (
        <Card style={{ padding: 18 }}>
          <SectionTitle icon={Sparkles}>Insights</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insights.map((ins, i) => (
              <div key={i} className="flex items-start gap-3 rounded-xl" style={{ padding: 14, background: C.surface2, border: `1px solid ${C.border}` }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: C.amberDim, flexShrink: 0 }} className="flex items-center justify-center">
                  <ins.icon size={14} style={{ color: C.amber }} />
                </div>
                <p style={{ fontSize: 13, color: C.textDim, lineHeight: 1.5 }}>{ins.text}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
      
    </div>
  );
}

function ScoreBar({ label, value }) {
  const C = React.useContext(ColorContext);
  const color = value >= 66 ? C.green : value >= 40 ? C.amber : C.red;
  return (
    <div className="mb-3">
      <div className="flex justify-between mb-1">
        <span style={{ fontSize: 12, color: C.textDim }}>{label}</span>
        <span style={{ fontSize: 12, fontFamily: FONT.mono, color }}>{value.toFixed(0)}</span>
      </div>
      <div style={{ height: 6, background: C.surface2, borderRadius: 4, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${Math.min(100, Math.max(0, value))}%`, background: color, borderRadius: 4 }} />
      </div>
    </div>
  );
}
function Row({ label, value }) {
  const C = React.useContext(ColorContext);
  return (
    <div className="flex justify-between items-center">
      <span style={{ fontSize: 12.5, color: C.textDim }}>{label}</span>
      <span style={{ fontSize: 13, fontFamily: FONT.mono, color: C.text }}>{value}</span>
    </div>
  );
}

/* ============================== ENTRY FORM ============================== */
function Field({ label, children, span }) {
  const C = React.useContext(ColorContext);
  return (
    <div style={{ gridColumn: span ? `span ${span}` : undefined }}>
      <label style={{ display: "block", fontSize: 11.5, color: C.textFaint, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</label>
      {children}
    </div>
  );
}

function EntryPage({
  draft,
  setDraft,
  onSave,
  onDuplicate,
  onReset,
  settings,
  pendingImageFile,
  setPendingImageFile,
  existingImageUrl,
  onRemoveExistingImage,
  isSaving,
  onNotify,
}) {
  const C = React.useContext(ColorContext);
  const inputStyle = getInputStyle(C);
  const fileInputRef = useRef(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!pendingImageFile) {
      setLocalPreviewUrl("");
      return;
    }
    const objUrl = URL.createObjectURL(pendingImageFile);
    setLocalPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [pendingImageFile]);

  const handleSelectImageFile = (file) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      onNotify?.("Please select a valid image file (PNG, JPG, WEBP, GIF).");
      return;
    }
    const maxBytes = 15 * 1024 * 1024;
    if (file.size > maxBytes) {
      onNotify?.("Image size must be 15 MB or smaller.");
      return;
    }
    setPendingImageFile(file);
  };

  const activePreviewUrl = localPreviewUrl || existingImageUrl || draft.screenshotUrl;

  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });
  const { net, pnlPercent } = calcPnL(draft, settings);
  const duration = draft.entryTime && draft.exitTime ? calcDurationMin(draft) : 0;
  const session = draft.entryTime ? calcSession(draft.entryTime) : "";
  const toggleMistake = (m) => {
    if (m === "No Mistake") { setDraft({ ...draft, mistakes: draft.mistakes.includes("No Mistake") ? [] : ["No Mistake"] }); return; }
    const cur = draft.mistakes.filter((x) => x !== "No Mistake");
    setDraft({ ...draft, mistakes: cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m] });
  };

  return (
    <div className="w-auto">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 700 }}>{draft.id ? "Edit Trade" : "New Trade"}</h2>
          <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginTop: 2 }}>Log the trade — everything else is calculated automatically.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onDuplicate} className="flex items-center gap-1.5 rounded-lg" style={{ padding: "8px 12px", border: `1px solid ${C.border}`, color: C.textDim, fontSize: 12.5, background: "transparent", cursor: "pointer" }}><Copy size={13} />Duplicate Last</button>
          <button onClick={onReset} className="flex items-center gap-1.5 rounded-lg" style={{ padding: "8px 12px", border: `1px solid ${C.border}`, color: C.textDim, fontSize: 12.5, background: "transparent", cursor: "pointer" }}><RotateCcw size={13} />Reset</button>
        </div>
      </div>

      <Card style={{ padding: 22 }}>
        <SectionTitle>Basic Information</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
          <Field label="Account">
            <select 
              style={inputStyle} 
              value={draft.account && (settings.accounts || []).some(a => a.name === draft.account) ? draft.account : getDefaultAccountName(settings)} 
              onChange={set("account")}
            >
              {(settings.accounts || []).map((acc) => (
                <option key={acc.name} value={acc.name}>{acc.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Date"><input type="date" style={inputStyle} value={draft.date} onChange={set("date")} /></Field>
          <Field label="Entry Time"><input type="time" style={inputStyle} value={draft.entryTime} onChange={set("entryTime")} /></Field>
          <Field label="Exit Time">
            <div className="flex gap-1.5">
              <input type="time" style={inputStyle} value={draft.exitTime} onChange={set("exitTime")} />
              <button 
                type="button"
                onClick={() => {
                  const now = new Date();
                  const hh = String(now.getHours()).padStart(2, "0");
                  const mm = String(now.getMinutes()).padStart(2, "0");
                  setDraft({ ...draft, exitTime: `${hh}:${mm}` });
                }}
                className="flex items-center justify-center rounded-lg transition-colors hover:text-amber-500"
                style={{
                  padding: "9px 11px",
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  color: C.textDim,
                  cursor: "pointer"
                }}
                title="Fetch current time"
              >
                <RotateCw size={14} />
              </button>
            </div>
          </Field>
          <Field label="Direction">
            <div className="flex gap-2">
              {["Long", "Short"].map((d) => (
                <button key={d} onClick={() => setDraft({ ...draft, direction: d })} style={{
                  flex: 1, padding: "9px 0", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer",
                  background: draft.direction === d ? (d === "Long" ? C.greenDim : C.redDim) : C.surface2,
                  color: draft.direction === d ? (d === "Long" ? C.green : C.red) : C.textDim,
                  border: `1px solid ${draft.direction === d ? (d === "Long" ? C.greenBorder : C.redBorder) : C.border}`,
                }}>{d}</button>
              ))}
            </div>
          </Field>
          <Field label="Asset">
            <select style={inputStyle} value={draft.asset} onChange={set("asset")}>
              {ASSETS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Field>
          {draft.asset === "Custom" && (
            <Field label="Custom Asset Name"><input style={inputStyle} placeholder="e.g. DOGEUSDT" value={draft.customAsset} onChange={set("customAsset")} /></Field>
          )}
          <Field label="Timeframe">
            <select style={inputStyle} value={draft.timeframe} onChange={set("timeframe")}>
              {TIMEFRAMES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Strategy">
            <select style={inputStyle} value={draft.strategy} onChange={set("strategy")}>
              {STRATEGIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          {draft.strategy === "Custom" && (
            <Field label="Custom Strategy Name"><input style={inputStyle} placeholder="e.g. Order Block" value={draft.customStrategy} onChange={set("customStrategy")} /></Field>
          )}
        </div>

        <SectionTitle>Trade Details</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 mb-6">
          <Field label="Entry Price"><input type="number" step="any" style={inputStyle} value={draft.entryPrice} onChange={set("entryPrice")} placeholder="0.00" /></Field>
          <Field label="Exit Price">
            <div className="flex gap-1.5">
              <input type="number" step="any" style={inputStyle} value={draft.exitPrice} onChange={set("exitPrice")} placeholder="0.00" />
              <button 
                type="button"
                onClick={() => {
                  setDraft({ 
                    ...draft, 
                    exitPrice: draft.entryPrice,
                    isBreakeven: true
                  });
                }}
                className="flex items-center justify-center rounded-lg transition-colors hover:text-amber-500"
                style={{
                  padding: "9px 11px",
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  color: C.textDim,
                  cursor: "pointer"
                }}
                title="Set to entry price (Breakeven)"
              >
                <Shield size={14} />
              </button>
            </div>
          </Field>
          <Field label="Position Size">
            <input 
              type="number" 
              step="any" 
              style={inputStyle} 
              value={draft.size} 
              onChange={(e) => {
                const newSize = e.target.value;
                const total = Number(newSize) || 0;
                const updatedPartials = (draft.partials || []).map((p) => {
                  const pct = p.percent || (draft.size > 0 && p.size > 0 ? ((Number(p.size) / Number(draft.size)) * 100).toFixed(1) : "");
                  if (pct !== "") {
                    const sz = total > 0 ? ((Number(pct) / 100) * total).toFixed(4) : "";
                    return { ...p, size: sz, percent: pct };
                  }
                  return p;
                });
                setDraft({ ...draft, size: newSize, partials: updatedPartials });
              }} 
              placeholder="0.00" 
            />
          </Field>
          <Field label="Leverage (optional)"><input type="number" step="any" style={inputStyle} value={draft.leverage} onChange={set("leverage")} placeholder="1" /></Field>
          <Field label="Entry Fee (optional)"><input type="number" step="any" style={inputStyle} value={draft.entryFee || ""} onChange={set("entryFee")} placeholder="Auto" /></Field>
          <Field label="Exit Fee (optional)"><input type="number" step="any" style={inputStyle} value={draft.exitFee || ""} onChange={set("exitFee")} placeholder="Auto" /></Field>
          <Field label="Breakeven?">
            <button 
              type="button"
              onClick={() => setDraft({ ...draft, isBreakeven: !draft.isBreakeven })}
              className="w-full rounded-lg transition-all font-semibold text-xs text-center"
              style={{
                padding: "9.5px 0",
                background: draft.isBreakeven ? C.amberDim : C.surface2,
                color: draft.isBreakeven ? C.amber : C.textDim,
                border: `1px solid ${draft.isBreakeven ? C.amberBorder : C.border}`,
                cursor: "pointer"
              }}
            >
              {draft.isBreakeven ? "Marked Breakeven" : "No"}
            </button>
          </Field>
        </div>

        <SectionTitle>Partial Exits (Optional)</SectionTitle>
        <div className="mb-6">
          <p style={{ fontSize: 12.5, color: C.textDim, marginBottom: 12 }}>
            Record partial profit-taking (scaling out) at different price points. 
            Remaining position size (if any) is assumed to be closed at the main Exit Price.
          </p>
          
          <div className="flex flex-col gap-2 mb-3">
            {(draft.partials || []).map((p, idx) => {
              const currentPercent = p.percent || (Number(draft.size) > 0 && Number(p.size) > 0 ? ((Number(p.size) / Number(draft.size)) * 100).toFixed(1) : "");
              return (
                <div key={idx} className="flex gap-2 items-end">
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: 10.5, color: C.textFaint, display: "block", marginBottom: 3 }}>Exit Size</label>
                    <input 
                      type="number" 
                      step="any" 
                      placeholder="Size" 
                      style={inputStyle} 
                      value={p.size} 
                      onChange={(e) => {
                        const sz = e.target.value;
                        const total = Number(draft.size) || 0;
                        const pct = total > 0 && sz !== "" ? ((Number(sz) / total) * 100).toFixed(1) : "";
                        const updated = [...draft.partials];
                        updated[idx] = { ...updated[idx], size: sz, percent: pct };
                        setDraft({ ...draft, partials: updated });
                      }} 
                    />
                  </div>
                  <div style={{ width: 85 }}>
                    <label style={{ fontSize: 10.5, color: C.textFaint, display: "block", marginBottom: 3 }}>Exit %</label>
                    <input 
                      type="number" 
                      step="any" 
                      placeholder="%" 
                      style={inputStyle} 
                      value={currentPercent} 
                      onChange={(e) => {
                        const pct = e.target.value;
                        const total = Number(draft.size) || 0;
                        const sz = total > 0 && pct !== "" ? ((Number(pct) / 100) * total).toFixed(4) : "";
                        const updated = [...draft.partials];
                        updated[idx] = { ...updated[idx], percent: pct, size: sz };
                        setDraft({ ...draft, partials: updated });
                      }} 
                    />
                  </div>
                  <div style={{ flex: 1.5 }}>
                    <label style={{ fontSize: 10.5, color: C.textFaint, display: "block", marginBottom: 3 }}>Exit Price</label>
                    <input 
                      type="number" 
                      step="any" 
                      placeholder="Price" 
                      style={inputStyle} 
                      value={p.price} 
                      onChange={(e) => {
                        const updated = [...draft.partials];
                        updated[idx] = { ...updated[idx], price: e.target.value };
                        setDraft({ ...draft, partials: updated });
                      }} 
                    />
                  </div>
                  <button 
                    onClick={() => {
                      const updated = (draft.partials || []).filter((_, i) => i !== idx);
                      setDraft({ ...draft, partials: updated });
                    }}
                    className="p-2.5 rounded-lg flex items-center justify-center"
                    style={{ background: "transparent", border: `1px solid ${C.border}`, color: C.red, cursor: "pointer" }}
                    title="Remove Partial Exit"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          
          <div className="flex gap-3 items-center flex-wrap">
            <button 
              onClick={() => {
                const currentPartials = draft.partials || [];
                setDraft({ ...draft, partials: [...currentPartials, { size: "", price: "", percent: "" }] });
              }}
              className="flex items-center gap-1.5 rounded-lg font-medium"
              style={{ padding: "8px 14px", border: `1px solid ${C.border}`, color: C.textDim, fontSize: 12.5, background: C.surface2, cursor: "pointer" }}
            >
              + Add Partial Exit
            </button>
            
            {Number(draft.size) > 0 && (() => {
              const totalExited = (draft.partials || []).reduce((acc, p) => acc + (Number(p.size) || 0), 0);
              const remaining = Math.max(0, Number(draft.size) - totalExited);
              return (
                <span style={{ fontSize: 12, color: C.textFaint, fontFamily: FONT.mono }}>
                  Remaining size closed at Exit Price: {remaining.toFixed(4)} / {Number(draft.size)}
                </span>
              );
            })()}
          </div>
        </div>

        {/* Auto calc panel */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 rounded-xl" style={{ padding: 14, background: C.surface2, border: `1px solid ${C.border}` }}>
          <AutoStat label="Net P&L" value={fmt$(net)} color={net >= 0 ? C.green : C.red} />
          <AutoStat label="ROI %" value={fmtPct(pnlPercent)} color={pnlPercent >= 0 ? C.green : C.red} />
          <AutoStat label="Duration" value={`${duration}m`} color={C.text} />
          <AutoStat label="Session" value={session} color={C.text} />
        </div>

        <SectionTitle>Review</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <Field label="Trade Rating">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setDraft({ ...draft, rating: n })} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 2 }}>
                  <Star size={20} fill={n <= draft.rating ? C.amber : "none"} color={n <= draft.rating ? C.amber : C.textFaint} />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Trade Screenshot (optional)">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectImageFile(file);
                e.target.value = "";
              }}
            />
            {!activePreviewUrl ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleSelectImageFile(file);
                }}
                className="flex items-center gap-3 rounded-xl transition-colors"
                style={{
                  padding: "11px 14px",
                  background: isDragging ? C.amberDim : C.surface2,
                  border: `1px dashed ${isDragging ? C.amber : C.borderLite}`,
                  cursor: "pointer",
                }}
              >
                <div
                  className="flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ width: 34, height: 34, background: C.amberDim, color: C.amber }}
                >
                  <Upload size={16} />
                </div>
                <div className="min-w-0">
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>
                    Click or drop chart screenshot
                  </div>
                  <div style={{ fontSize: 11.5, color: C.textFaint }}>
                    PNG, JPG, WEBP • Auto-compressed & saved in Firestore
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="flex items-center justify-between gap-3 rounded-xl"
                style={{
                  padding: "8px 10px",
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="rounded-lg overflow-hidden flex-shrink-0"
                    style={{
                      width: 52,
                      height: 40,
                      border: `1px solid ${C.borderLite}`,
                      background: C.bg,
                      cursor: "pointer",
                      padding: 0,
                    }}
                    title="Preview image"
                  >
                    <img
                      src={activePreviewUrl}
                      alt="Trade screenshot preview"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  </button>
                  <div className="min-w-0">
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: C.text,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {pendingImageFile ? pendingImageFile.name : "Uploaded screenshot"}
                    </div>
                    <div style={{ fontSize: 11, color: C.textFaint }}>
                      {pendingImageFile
                        ? `${(pendingImageFile.size / 1024).toFixed(0)} KB • Compresses on save`
                        : "Saved in Firestore"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="flex items-center gap-1 rounded-lg"
                    style={{
                      padding: "5px 9px",
                      fontSize: 11.5,
                      fontWeight: 600,
                      background: C.amberDim,
                      border: `1px solid ${C.amberBorder}`,
                      color: C.amber,
                      cursor: "pointer",
                    }}
                  >
                    <Eye size={12} /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg"
                    style={{
                      padding: "5px 9px",
                      fontSize: 11.5,
                      background: "transparent",
                      border: `1px solid ${C.border}`,
                      color: C.textDim,
                      cursor: "pointer",
                    }}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveExistingImage}
                    className="rounded-lg"
                    style={{
                      padding: "5px 7px",
                      background: "transparent",
                      border: `1px solid ${C.border}`,
                      color: C.red,
                      cursor: "pointer",
                    }}
                    title="Remove screenshot"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )}
          </Field>
        </div>
        <Field label="Mistakes">
          <div className="flex flex-wrap gap-2 mb-6">
            {MISTAKE_OPTIONS.map((m) => {
              const active = draft.mistakes.includes(m);
              return (
                <button key={m} onClick={() => toggleMistake(m)} style={{
                  padding: "6px 12px", borderRadius: 20, fontSize: 12, cursor: "pointer",
                  background: active ? C.amberDim : "transparent", color: active ? C.amber : C.textDim,
                  border: `1px solid ${active ? C.amberBorder : C.border}`,
                }}>{m}</button>
              );
            })}
          </div>
        </Field>
        <Field label="Notes">
          <textarea style={{ ...inputStyle, minHeight: 80, resize: "vertical" }} value={draft.notes} onChange={set("notes")} placeholder="What went well, what didn't, lessons learned..." />
        </Field>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-2 rounded-lg"
            style={{
              padding: "10px 20px",
              background: C.amber,
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: 13.5,
              border: "none",
              cursor: isSaving ? "not-allowed" : "pointer",
              opacity: isSaving ? 0.75 : 1,
            }}
          >
            {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {isSaving
              ? (pendingImageFile ? "Uploading & Saving..." : "Saving...")
              : (draft.id ? "Update Trade" : "Save Trade")}
          </button>
        </div>
      </Card>
      {previewOpen && activePreviewUrl && (
        <ImagePreviewModal
          url={activePreviewUrl}
          title={`${assetName(draft)} • ${draft.direction}`}
          subtitle={pendingImageFile ? pendingImageFile.name : draft.date}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
function AutoStat({ label, value, color }) {
  const C = React.useContext(ColorContext);
  return (
    <div>
      <div style={{ fontSize: 10.5, color: C.textFaint, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 3 }}>{label}</div>
      <div style={{ fontFamily: FONT.mono, fontSize: 16, fontWeight: 700, color }}>{value}</div>
    </div>
  );
}

/* ============================== IMAGE MODAL ============================== */
function ImagePreviewModal({ url, title, subtitle, loading = false, error = "", onClose }) {
  const C = React.useContext(ColorContext);
  const imgRef = useRef(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
    if (url && imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [url]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const isDataUrl = typeof url === "string" && url.startsWith("data:");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trade Screenshot Preview"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(5, 5, 8, 0.82)", backdropFilter: "blur(6px)" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col rounded-2xl overflow-hidden shadow-2xl"
        style={{
          background: C.surface,
          border: `1px solid ${C.border}`,
          maxWidth: "92vw",
          maxHeight: "90vh",
          minWidth: 320,
        }}
      >
        <div
          className="flex items-center justify-between gap-4"
          style={{
            padding: "12px 16px",
            borderBottom: `1px solid ${C.border}`,
            background: C.surface2,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ImageIcon size={16} style={{ color: C.amber, flexShrink: 0 }} />
            <div className="min-w-0">
              <div
                style={{
                  fontFamily: FONT.display,
                  fontSize: 14,
                  fontWeight: 700,
                  color: C.text,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {title || "Trade Screenshot"}
              </div>
              {subtitle && (
                <div style={{ fontSize: 11.5, fontFamily: FONT.mono, color: C.textDim }}>
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {url && !loading && !error && (
              isDataUrl ? (
                <a
                  href={url}
                  download={`${(title || "trade-screenshot").replace(/[^a-zA-Z0-9_-]/g, "_")}.webp`}
                  className="inline-flex items-center gap-1 rounded-lg"
                  style={{
                    padding: "5px 10px",
                    fontSize: 12,
                    color: C.textDim,
                    border: `1px solid ${C.border}`,
                    textDecoration: "none",
                  }}
                  title="Download screenshot"
                >
                  <Download size={12} /> Save
                </a>
              ) : (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg"
                  style={{
                    padding: "5px 10px",
                    fontSize: 12,
                    color: C.textDim,
                    border: `1px solid ${C.border}`,
                    textDecoration: "none",
                  }}
                  title="Open original image in new tab"
                >
                  <ExternalLink size={12} /> Open
                </a>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close image preview"
              className="inline-flex items-center gap-1 rounded-lg"
              style={{
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 600,
                background: C.surface,
                border: `1px solid ${C.borderLite}`,
                color: C.text,
                cursor: "pointer",
              }}
            >
              <X size={14} /> Close
            </button>
          </div>
        </div>

        <div
          className="relative flex items-center justify-center p-3 overflow-auto"
          style={{ background: "#070709", minHeight: 220 }}
        >
          {(loading || (url && !imgLoaded && !imgError && !error)) && (
            <div className="flex items-center gap-2 py-12 px-8" style={{ color: C.textDim, fontSize: 13 }}>
              <Loader2 size={16} className="animate-spin" /> Loading image...
            </div>
          )}
          {(error || imgError) ? (
            <div className="py-12 px-8 text-center" style={{ color: C.red, fontSize: 13 }}>
              {error || "Could not load image preview."}
            </div>
          ) : url ? (
            <img
              ref={imgRef}
              src={url}
              alt={title || "Trade screenshot"}
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              style={{
                display: imgLoaded ? "block" : "none",
                maxWidth: "88vw",
                maxHeight: "76vh",
                objectFit: "contain",
                borderRadius: 8,
              }}
            />
          ) : null}
        </div>

        <div
          className="flex items-center justify-end"
          style={{
            padding: "8px 16px",
            borderTop: `1px solid ${C.border}`,
            background: C.surface2,
            fontSize: 11,
            color: C.textFaint,
          }}
        >
          Press Esc to close
        </div>
      </div>
    </div>
  );
}

/* ============================== HISTORY ============================== */
function HistoryPage({ trades, settings, onEdit, onDelete, lastDeleted, onUndo, onLoadImage }) {
  const C = React.useContext(ColorContext);
  const inputStyle = getInputStyle(C);
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("All");
  const [assetFilter, setAssetFilter] = useState("All");
  const [dirFilter, setDirFilter] = useState("All");
  const [previewState, setPreviewState] = useState(null);
  const activePreviewIdRef = useRef(null);

  const openTradeImage = async (trade) => {
    activePreviewIdRef.current = trade.id;
    if (trade.screenshotUrl) {
      setPreviewState({ trade, url: trade.screenshotUrl, loading: false, error: "" });
      return;
    }
    setPreviewState({ trade, url: "", loading: true, error: "" });
    try {
      const url = await onLoadImage(trade);
      if (activePreviewIdRef.current !== trade.id) return;
      if (url) {
        setPreviewState({ trade, url, loading: false, error: "" });
      } else {
        setPreviewState({ trade, url: "", loading: false, error: "Screenshot not found." });
      }
    } catch (e) {
      console.error("Error loading trade screenshot:", e);
      if (activePreviewIdRef.current === trade.id) {
        setPreviewState({ trade, url: "", loading: false, error: "Failed to load screenshot." });
      }
    }
  };

  const closeTradeImage = () => {
    activePreviewIdRef.current = null;
    setPreviewState(null);
  };

  const enriched = useMemo(() => enrich(trades, settings), [trades, settings]);
  const filtered = enriched.filter((t) => {
    const accName = resolveTradeAccount(t, settings);
    if (accountFilter !== "All" && accName !== accountFilter) return false;
    if (assetFilter !== "All" && assetName(t) !== assetFilter) return false;
    if (dirFilter !== "All" && t.direction !== dirFilter) return false;
    if (search && !(
      assetName(t).toLowerCase().includes(search.toLowerCase()) ||
      accName.toLowerCase().includes(search.toLowerCase()) ||
      (t.notes || "").toLowerCase().includes(search.toLowerCase())
    )) return false;
    return true;
  }).sort((a, b) => (b.date + b.entryTime).localeCompare(a.date + a.entryTime));

  const accountOptions = ["All", ...Array.from(new Set([
    ...(settings.accounts || []).map((a) => a.name),
    ...enriched.map((t) => resolveTradeAccount(t, settings)),
  ]))];
  const assetOptions = ["All", ...Array.from(new Set(enriched.map(assetName)))];

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 700 }}>Trade History</h2>
          <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginTop: 2 }}>{filtered.length} of {trades.length} trades</p>
        </div>
        {lastDeleted && (
          <button onClick={onUndo} className="flex items-center gap-1.5 rounded-lg" style={{ padding: "7px 12px", border: `1px solid ${C.amberBorder}`, color: C.amber, fontSize: 12.5, background: C.amberDim, cursor: "pointer" }}>
            <RotateCcw size={13} /> Undo Delete
          </button>
        )}
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <div className="flex items-center gap-2 rounded-lg" style={{ padding: "0 10px", background: C.surface2, border: `1px solid ${C.border}` }}>
          <Search size={14} style={{ color: C.textFaint }} />
          <input placeholder="Search asset, account or notes..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ background: "transparent", border: "none", padding: "8px 4px", color: C.text, fontSize: 13, width: 220 }} />
        </div>
        <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} style={{ ...inputStyle, width: 190 }}>
          {accountOptions.map((acc) => <option key={acc} value={acc}>{acc === "All" ? "All Accounts" : acc}</option>)}
        </select>
        <select value={assetFilter} onChange={(e) => setAssetFilter(e.target.value)} style={{ ...inputStyle, width: 140 }}>
          {assetOptions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={dirFilter} onChange={(e) => setDirFilter(e.target.value)} style={{ ...inputStyle, width: 120 }}>
          {["All", "Long", "Short"].map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                {["Date", "Account", "Asset", "Dir", "Strategy", "TF", "Net P&L", "Rating", "Notes", "Image", ""].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: 11, color: C.textFaint, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const accName = resolveTradeAccount(t, settings);
                const isPersonal = accName.toLowerCase().includes("personal");
                return (
                <tr key={t.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                  <td style={{ padding: "10px 14px", fontSize: 12.5, fontFamily: FONT.mono, color: C.textDim, whiteSpace: "nowrap" }}>{t.date}</td>
                  <td style={{ padding: "10px 14px" }}>
                    <span style={{
                      fontSize: 11,
                      padding: "2px 9px",
                      borderRadius: 20,
                      whiteSpace: "nowrap",
                      fontWeight: 500,
                      background: isPersonal ? "rgba(59, 130, 246, 0.12)" : C.surface2,
                      border: `1px solid ${isPersonal ? "rgba(59, 130, 246, 0.30)" : C.borderLite}`,
                      color: isPersonal ? "#3B82F6" : C.text,
                    }}>
                      {accName}
                    </span>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: 13, fontWeight: 600 }}>{assetName(t)}</td>
                  <td style={{ padding: "10px 14px" }}>
                    <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 20, background: t.direction === "Long" ? C.greenDim : C.redDim, color: t.direction === "Long" ? C.green : C.red }}>{t.direction}</span>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: 12.5, color: C.textDim }}>{strategyName(t)}</td>
                  <td style={{ padding: "10px 14px", fontSize: 12.5, color: C.textDim, fontFamily: FONT.mono }}>{t.timeframe}</td>
                  <td style={{ padding: "10px 14px", fontSize: 13, fontFamily: FONT.mono, fontWeight: 700, color: t.pnl >= 0 ? C.green : C.red, whiteSpace: "nowrap" }}>
                    {fmt$(t.pnl)}
                    {t.partials && t.partials.length > 0 && (
                      <span style={{ fontSize: 9, marginLeft: 6, padding: "1px 4px", borderRadius: 4, background: C.surface2, border: `1px solid ${C.border}`, color: C.textDim, fontWeight: 600 }}>Scaled</span>
                    )}
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <div className="flex">{[1,2,3,4,5].map((n) => <Star key={n} size={11} fill={n <= t.rating ? C.amber : "none"} color={n <= t.rating ? C.amber : C.textFaint} />)}</div>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: 12, color: C.textFaint, maxWidth: 180, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.notes}</td>
                  <td style={{ padding: "10px 14px" }}>
                    {(t.hasScreenshot || t.screenshotUrl) ? (
                      <button
                        type="button"
                        onClick={() => openTradeImage(t)}
                        className="inline-flex items-center gap-1.5 rounded-lg transition-colors"
                        style={{
                          padding: "4px 10px",
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: C.amberDim,
                          border: `1px solid ${C.amberBorder}`,
                          color: C.amber,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <ImageIcon size={12} /> View Image
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: C.textFaint }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <div className="flex gap-2">
                      <button onClick={() => onEdit(t)} style={{ background: "transparent", border: "none", color: C.textDim, cursor: "pointer" }}><SettingsIcon size={14} /></button>
                      <button onClick={() => onDelete(t.id)} style={{ background: "transparent", border: "none", color: C.red, cursor: "pointer" }}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              );})}
              {filtered.length === 0 && (
                <tr><td colSpan={11} style={{ padding: 32, textAlign: "center", color: C.textFaint, fontSize: 13 }}>No trades match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      {previewState && (
        <ImagePreviewModal
          url={previewState.url}
          loading={previewState.loading}
          error={previewState.error}
          title={`${assetName(previewState.trade)} • ${previewState.trade.direction}`}
          subtitle={`${previewState.trade.date} • ${fmt$(previewState.trade.pnl)}`}
          onClose={closeTradeImage}
        />
      )}
    </div>
  );
}

/* ============================== SETTINGS ============================== */
function SettingsPage({ settings, onSave }) {
  const C = React.useContext(ColorContext);
  const inputStyle = getInputStyle(C);
  const [local, setLocal] = useState(settings);
  useEffect(() => { setLocal(settings); }, [settings]);
  const set = (k) => (e) => setLocal({ ...local, [k]: e.target.value });
  const save = () => {
    const cleanAccounts = (local.accounts || []).map((a, idx) => ({
      name: (a.name || "").trim() || `Account ${idx + 1}`,
      startingBalance: Number(a.startingBalance) || 0,
    }));
    const defaultAcc = cleanAccounts.some((a) => a.name === local.defaultAccount)
      ? local.defaultAccount
      : (cleanAccounts[0]?.name || "Personal");
    onSave({
      ...local,
      defaultLeverage: Number(local.defaultLeverage) || 1,
      defaultEntryFeePercent: Number(local.defaultEntryFeePercent) || 0,
      defaultExitFeePercent: Number(local.defaultExitFeePercent) || 0,
      startingBalance: Number(local.startingBalance) || 0,
      monthlyGoal: Number(local.monthlyGoal) || 0,
      dailyMaxLoss: Number(local.dailyMaxLoss) || 0,
      riskPercent: Number(local.riskPercent) || 0,
      defaultAccount: defaultAcc,
      accounts: cleanAccounts,
    });
  };

  const activeDefaultAccount = getDefaultAccountName(local);

  return (
    <div className="min-w-3xl overflow-hidden pb-10">
      <h2 style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Settings</h2>
      <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginBottom: 20 }}>Defaults used to auto-populate trade entry and calculations.</p>
      
      <Card style={{ padding: 22 }}>
        <SectionTitle icon={SettingsIcon}>General Defaults</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Default Exchange">
            <select style={inputStyle} value={local.defaultExchange} onChange={set("defaultExchange")}>
              {EXCHANGES.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </Field>
          <Field label="Default Market"><input  style={inputStyle} value={local.defaultMarket} onChange={set("defaultMarket") } /></Field>
          <Field label="Default Leverage"><input type="number" style={inputStyle} value={local.defaultLeverage} onChange={set("defaultLeverage")} /></Field>
          <Field label="Account Currency"><input style={inputStyle} value={local.accountCurrency} onChange={set("accountCurrency")} /></Field>
          <Field label="Default Entry Fee %"><input type="number" step="0.001" style={inputStyle} value={local.defaultEntryFeePercent || ""} onChange={set("defaultEntryFeePercent")} /></Field>
          <Field label="Default Exit Fee %"><input type="number" step="0.001" style={inputStyle} value={local.defaultExitFeePercent || ""} onChange={set("defaultExitFeePercent")} /></Field>
          <Field label="Starting Account Balance (Fallback)"><input type="number" style={inputStyle} value={local.startingBalance} onChange={set("startingBalance")} /></Field>
          <Field label="Monthly Profit Goal"><input type="number" style={inputStyle} value={local.monthlyGoal} onChange={set("monthlyGoal")} /></Field>
          <Field label="Daily Max Loss"><input type="number" style={inputStyle} value={local.dailyMaxLoss} onChange={set("dailyMaxLoss")} /></Field>
          <Field label="Preferred Risk %"><input type="number" step="0.1" style={inputStyle} value={local.riskPercent} onChange={set("riskPercent")} /></Field>
        </div>
      </Card>

      <Card style={{ padding: 22, marginTop: 20 }}>
        <SectionTitle icon={PlusCircle}>Prop Firm / Trading Accounts</SectionTitle>
        <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginBottom: 16 }}>
          Manage your accounts and their starting balances. The analytics dashboard automatically calculates drawdown and equity relative to these starting balances.
        </p>

        <div className="flex flex-col gap-3.5 mb-5">
          {(local.accounts || []).map((acc, idx) => {
            const isDefault = activeDefaultAccount === acc.name;
            return (
            <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex-grow">
                <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Account Name</label>
                <input 
                  type="text" 
                  style={inputStyle} 
                  value={acc.name} 
                  onChange={(e) => {
                    const nextName = e.target.value;
                    const nextAccs = [...(local.accounts || [])];
                    const wasDefault = activeDefaultAccount === acc.name;
                    nextAccs[idx] = { ...acc, name: nextName };
                    setLocal({
                      ...local,
                      accounts: nextAccs,
                      defaultAccount: wasDefault ? nextName : local.defaultAccount,
                    });
                  }} 
                  placeholder="e.g. Personal or 100k Challenge" 
                />
              </div>
              <div style={{ width: 190 }}>
                <label style={{ display: "block", fontSize: 11, color: C.textFaint, marginBottom: 4, textTransform: "uppercase" }}>Starting Balance ($)</label>
                <input 
                  type="number" 
                  step="any"
                  style={inputStyle} 
                  value={acc.startingBalance} 
                  onChange={(e) => {
                    const raw = e.target.value;
                    const nextAccs = [...(local.accounts || [])];
                    nextAccs[idx] = { ...acc, startingBalance: raw === "" ? "" : Number(raw) };
                    setLocal({ ...local, accounts: nextAccs });
                  }} 
                  placeholder="10" 
                />
              </div>
              <button
                type="button"
                onClick={() => setLocal({ ...local, defaultAccount: acc.name })}
                className="self-end rounded-lg flex items-center justify-center"
                style={{
                  background: isDefault ? C.amberDim : C.surface2,
                  border: `1px solid ${isDefault ? C.amberBorder : C.border}`,
                  color: isDefault ? "#3B82F6" : C.textDim,
                  cursor: isDefault ? "default" : "pointer",
                  height: 38,
                  padding: "0 12px",
                  fontSize: 12,
                  fontWeight: isDefault ? 600 : 500,
                  whiteSpace: "nowrap"
                }}
                title={isDefault ? "Default account for new trades" : "Set as default account"}
              >
                {isDefault ? "Default" : "Set Default"}
              </button>
              <button 
                type="button"
                onClick={() => {
                  const nextAccs = (local.accounts || []).filter((_, i) => i !== idx);
                  const nextDefault = activeDefaultAccount === acc.name ? (nextAccs[0]?.name || "Personal") : local.defaultAccount;
                  setLocal({ ...local, accounts: nextAccs, defaultAccount: nextDefault });
                }}
                className="self-end p-2.5 rounded-lg hover:text-red-500 flex items-center justify-center"
                style={{ 
                  background: C.surface2, 
                  border: `1px solid ${C.border}`, 
                  color: C.textDim, 
                  cursor: "pointer", 
                  height: 38, 
                  width: 38
                }}
                title="Delete Account"
                disabled={(local.accounts || []).length <= 1}
              >
                <Trash2 size={15} />
              </button>
            </div>
          );})}
        </div>

        <button 
          type="button"
          onClick={() => {
            const nextAccs = [...(local.accounts || []), { name: `Account ${(local.accounts || []).length + 1}`, startingBalance: 10000 }];
            setLocal({ ...local, accounts: nextAccs });
          }}
          className="flex items-center gap-1.5 rounded-lg"
          style={{ 
            padding: "8px 14px", 
            border: `1px solid ${C.border}`, 
            color: C.text, 
            fontSize: 12.5, 
            background: C.surface2, 
            cursor: "pointer" 
          }}
        >
          <PlusCircle size={14} /> Add Account
        </button>
      </Card>

      <Card style={{ padding: 22, marginTop: 20 }}>
        <SectionTitle icon={Wallet}>Account Deposits & Withdrawals</SectionTitle>
        <p style={{ fontFamily: FONT.body, fontSize: 13, color: C.textDim, marginBottom: 16 }}>
          Log capital added to or withdrawn from your accounts (such as topping up a Personal account). Transfers adjust equity without inflating or distorting trading profit. Click Save All Settings below after editing here.
        </p>
        <TransfersManager
          accounts={local.accounts || []}
          transfers={local.transfers || []}
          defaultAccount={activeDefaultAccount}
          onChangeTransfers={(nextTransfers) => setLocal({ ...local, transfers: nextTransfers })}
        />
      </Card>

      <div className="flex justify-end mt-5">
        <button onClick={save} className="flex items-center gap-2 rounded-lg" style={{ padding: "10px 22px", background: C.amber, color: "#FFFFFF", fontWeight: 700, fontSize: 13.5, border: "none", cursor: "pointer" }}>
          <Save size={15} /> Save All Settings
        </button>
      </div>
    </div>
  );
}