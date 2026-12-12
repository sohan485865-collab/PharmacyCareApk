import React, { useEffect, useRef, useState } from 'react';
import { Camera, ScanLine } from 'lucide-react';
import { DraggableModal } from './DraggableModal';

interface CameraScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (rawText: string) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({ open, onClose, onScan }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const [status, setStatus] = useState('Starting camera...');
  const [manualText, setManualText] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatus('Camera unavailable here. Use manual barcode/text input below.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BD = (window as unknown as { BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        if (!BD) {
          setStatus('Live preview active. If auto-scan is unsupported on this WebView, type/paste barcode below.');
          return;
        }
        const detector = new BD({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'data_matrix', 'upc_a', 'upc_e'],
        });
        setStatus('Point camera at medicine barcode or QR code...');
        timerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes && codes.length > 0 && codes[0].rawValue) {
              onScan(codes[0].rawValue);
              onClose();
            }
          } catch {
            // ignore frame detect error
          }
        }, 350);
      } catch (err) {
        setStatus(`Camera permission denied or unavailable (${(err as Error)?.message || 'no camera'}).`);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, onClose, onScan]);

  return (
    <DraggableModal open={open} onClose={onClose} title="Barcode & Pack Scanner" maxWidthClass="max-w-md" zIndex={110}>
      <div className="space-y-3">
        <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-56 h-28 border-2 border-teal-400/80 rounded-xl shadow-[0_0_0_9999px_rgba(15,23,42,0.25)]" />
          </div>
          <div className="absolute bottom-2 left-2 right-2 text-center">
            <span className="inline-flex items-center gap-1.5 bg-slate-900/80 text-white text-[11px] px-2.5 py-1 rounded-lg">
              <Camera className="w-3.5 h-3.5 text-teal-400" />
              {status}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700">
            Manual Barcode / GS1 / Pack Text (e.g. Sergel 20mg Exp 12/2027)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualText}
              onChange={e => setManualText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && manualText.trim()) {
                  onScan(manualText.trim());
                  setManualText('');
                  onClose();
                }
              }}
              placeholder="Scan or type barcode / medicine text..."
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="button"
              onClick={() => {
                if (!manualText.trim()) return;
                onScan(manualText.trim());
                setManualText('');
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <ScanLine className="w-4 h-4" />
              Apply
            </button>
          </div>
        </div>
      </div>
    </DraggableModal>
  );
};
