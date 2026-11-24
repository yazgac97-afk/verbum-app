import { html, raw, esc } from '../core/util.js';
import { L } from '../core/state.js';
import {
  Sun, BookOpen, Network, GraduationCap, Feather, Mic, MessagesSquare, Scale, Library, Star, Sparkles, Dumbbell, Repeat,
  Quote, Folder, ChartColumn, Settings, Search, Menu, Plus, Volume2, Bookmark, Check, X, ArrowRight, ArrowLeft, Upload,
  Globe, Moon, Zap, Users, Layers, Square, Trash2, Pencil, Pin, ChevronRight, ChevronDown, PanelLeft, KeyRound, Eye, EyeOff,
  Clipboard, RefreshCw, Compass, SlidersHorizontal, Maximize2, Minimize2, PictureInPicture2, PanelRight, History, Undo2, Copy,
  Play, Pause, SkipForward, Lightbulb, Command, Wifi, NotebookPen, Highlighter, Languages, GripVertical, ZoomIn, ZoomOut,
  LocateFixed, Map as MapIcon, LogOut, Palette, Contrast, Type, House, Info, TriangleAlert, CircleCheck, CircleX, Ellipsis,
  ArrowUp, Brain, Flame, Clock, TrendingUp, Target, Rows3, LayoutGrid, Minus, ChevronLeft, ExternalLink, Download, FileText,
  ArrowDown, Send, ArrowUpRight, CalendarDays, MoveRight,
} from 'lucide';

// Lucide outline icons (ISC licence) — imported per icon so the bundle only carries what is used.
const LUCIDE = {
  sun: Sun, book: BookOpen, tree: Network, cap: GraduationCap, quill: Feather, mic: Mic, chat: MessagesSquare, scale: Scale,
  library: Library, star: Star, spark: Sparkles, dumbbell: Dumbbell, repeat: Repeat, quote: Quote, folder: Folder, chart: ChartColumn,
  gear: Settings, search: Search, menu: Menu, plus: Plus, speaker: Volume2, bookmark: Bookmark, check: Check, x: X, arrow: ArrowRight,
  back: ArrowLeft, upload: Upload, download: Download, globe: Globe, moon: Moon, bolt: Zap, users: Users, layers: Layers, stop: Square,
  trash: Trash2, edit: Pencil, pin: Pin, chevron: ChevronRight, chevdown: ChevronDown, chevleft: ChevronLeft, sidebar: PanelLeft,
  key: KeyRound, eye: Eye, eyeoff: EyeOff, clipboard: Clipboard, refresh: RefreshCw, compass: Compass, sliders: SlidersHorizontal,
  expand: Maximize2, shrink: Minimize2, float: PictureInPicture2, dock: PanelRight, history: History, undo: Undo2, copy: Copy,
  play: Play, pause: Pause, skip: SkipForward, bulb: Lightbulb, command: Command, wifi: Wifi, note: NotebookPen, highlight: Highlighter,
  translate: Languages, grip: GripVertical, zoomin: ZoomIn, zoomout: ZoomOut, target: LocateFixed, map: MapIcon, logout: LogOut,
  palette: Palette, contrast: Contrast, type: Type, home: House, info: Info, warn: TriangleAlert, ok: CircleCheck, err: CircleX,
  more: Ellipsis, up: ArrowUp, brain: Brain, flame: Flame, clock: Clock, trend: TrendingUp, goal: Target, rows: Rows3, grid: LayoutGrid,
  minus: Minus, external: ExternalLink, file: FileText, down: ArrowDown, send: Send, open: ArrowUpRight, calendar: CalendarDays,
};
const attrs = (o) => Object.entries(o).map(([k, v]) => `${k}="${esc(String(v))}"`).join(' ');
const nodeSvg = (n) => (Array.isArray(n) ? n.map((c) => `<${c[0]} ${attrs(c[1])}/>`).join('') : '');
const cache = {};
export const icon = (name, cls = '') => raw(cache[name + '|' + cls] ||= `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${nodeSvg(LUCIDE[name] || LUCIDE.more)}</svg>`);

// Provenance badges — the spec's A/B/C/D distinction, shown everywhere content appears.
export function srcBadge(kind, title) {
  const map = {
    A: [L('Kaynakta açıkça var', 'Explicitly in source'), 'a'],
    B: [L('Kaynaktan sentez', 'Synthesis of source'), 'b'],
    C: [L('Genel bilgi', 'General knowledge'), 'c'],
    D: [L('AI örneği', 'AI-created example'), 'd'],
    DICT: [L('Sözlük kaynağı', 'Dictionary source'), 'a'],
    AI: [L('AI açıklaması · doğrulanmamış', 'AI explanation · unverified'), 'd'],
    DISPUTED: [L('Tartışmalı', 'Disputed'), 'warn'],
  };
  const [label, cls] = map[kind] || [kind, 'c'];
  return html`<span class="badge ${cls}" title="${title || ''}">${label}</span>`;
}

export function modal(contentHtml, { onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal fade-in">${contentHtml}</div>`;
  const close = () => { back.remove(); onClose && onClose(); };
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(back);
  return { el: back.firstElementChild, close };
}

export function confirmBox(text) {
  return new Promise((resolve) => {
    const m = modal(`<p class="lede">${esc(text)}</p><div class="row" style="justify-content:flex-end;margin-top:16px">
      <button class="btn" data-no>${esc(L('Vazgeç', 'Cancel'))}</button><button class="btn primary" data-yes>${esc(L('Onayla', 'Confirm'))}</button></div>`,
      { onClose: () => resolve(false) });
    m.el.querySelector('[data-no]').onclick = () => { m.close(); };
    m.el.querySelector('[data-yes]').onclick = () => { resolve(true); m.el.parentElement.remove(); };
  });
}

export function spinner(text) { return html`<span class="row muted small"><span class="spinner"></span>${text || L('Yükleniyor…', 'Loading…')}</span>`; }

export function emptyState(title, body, actionHtml = '') {
  return html`<div class="empty"><h3>${title}</h3><p>${body}</p>${raw(String(actionHtml))}</div>`;
}

export function progressBar(frac) {
  const p = Math.max(0, Math.min(1, frac || 0)) * 100;
  return html`<div class="progress"><i style="width:${p.toFixed(1)}%"></i></div>`;
}
