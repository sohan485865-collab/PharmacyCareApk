import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripHorizontal, Maximize2, Minimize2, Minus, X } from 'lucide-react';

interface DraggableModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  zIndex?: number;
  minimizable?: boolean;
  onFocus?: () => void;
}

export const DraggableModal: React.FC<DraggableModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'max-w-2xl',
  zIndex = 60,
  minimizable = true,
  onFocus,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragState = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setMinimized(false);
      setOffset({ x: 0, y: 0 });
    }
  }, [open]);

  const clampOffset = useCallback((nx: number, ny: number) => {
    const el = boxRef.current;
    if (!el) return { x: nx, y: ny };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();
    const maxShiftX = Math.max(40, (vw - Math.min(rect.width, vw - 16)) / 2 + rect.width * 0.35);
    const maxShiftY = Math.max(40, (vh - Math.min(rect.height, vh - 16)) / 2 + rect.height * 0.3);
    return {
      x: Math.max(-maxShiftX, Math.min(maxShiftX, nx)),
      y: Math.max(-maxShiftY, Math.min(maxShiftY, ny)),
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, a')) return;
    if (expanded) return;
    onFocus?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragState.current;
    if (!d || !d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    setOffset(clampOffset(d.origX + dx, d.origY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragState.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragState.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  if (!open) return null;

  if (minimized) {
    return (
      <div
        style={{ zIndex: zIndex + 10 }}
        className="fixed bottom-20 right-3 sm:bottom-5 sm:right-5 flex items-center gap-1 rounded-2xl bg-slate-900 text-white px-3 py-2 shadow-xl border border-slate-700"
      >
        <button
          type="button"
          onClick={() => {
            setMinimized(false);
            onFocus?.();
          }}
          className="flex items-center gap-2 text-xs font-semibold min-h-[36px] px-1.5 text-left max-w-[190px] truncate"
        >
          <Maximize2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="truncate">{title}</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close minimized modal"
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl hover:bg-slate-800 text-slate-300"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      style={{ zIndex }}
      className="fixed inset-0 flex items-center justify-center p-2 sm:p-4 bg-slate-950/55 backdrop-blur-[2px]"
      onMouseDown={e => {
        if (e.target === e.currentTarget) {
          onFocus?.();
        }
      }}
    >
      <div
        ref={boxRef}
        style={
          expanded
            ? undefined
            : { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
        }
        onPointerDown={() => onFocus?.()}
        className={`w-full ${
          expanded ? 'h-[94dvh] max-w-5xl' : `${maxWidthClass} max-h-[90dvh]`
        } bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden transition-shadow`}
      >
        {/* Drag Handle Header - touch-action: none enables smooth mobile finger drag */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3 bg-slate-900 text-white cursor-grab active:cursor-grabbing select-none shrink-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <GripHorizontal className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate leading-tight">{title}</h3>
              {subtitle && <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {minimizable && (
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title="Minimize"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 active:scale-95 transition"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setExpanded(v => !v);
                setOffset({ x: 0, y: 0 });
              }}
              title={expanded ? 'Restore Size' : 'Expand'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 active:scale-95 transition"
            >
              {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white active:scale-95 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 text-sm text-slate-800">
          {children}
        </div>

        {footer && (
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 bg-slate-50 border-t border-slate-200 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
