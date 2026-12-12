import React, { useState } from 'react';
import { Copy, Download, Printer, Share2 } from 'lucide-react';
import type { PrintFormat, ShopInfo } from '../types/pharmacy';
import { DraggableModal } from './DraggableModal';

export interface PrintDoc {
  title: string;
  bodyHtml: string;
  plainText: string;
  defaultFormat?: PrintFormat;
}

interface PrintPreviewModalProps {
  doc: PrintDoc | null;
  shopInfo: ShopInfo;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({ doc, shopInfo, onClose, onNotify }) => {
  const [format, setFormat] = useState<PrintFormat>(doc?.defaultFormat || shopInfo.printFormat || 'A4');

  if (!doc) return null;

  const isPos = format === 'POS80' || format === 'POS58';

  const fullHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${doc.title}</title><style>
    *{box-sizing:border-box}
    body{font-family:'Plus Jakarta Sans',sans-serif;margin:0;padding:${isPos ? '6px' : '16px'};color:#0f172a;background:#fff;font-size:${format === 'POS58' ? '10px' : format === 'POS80' ? '11.5px' : format === 'A5' ? '11.5px' : '13px'}}
    .hdr{text-align:center;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:10px}
    h2{margin:0;font-size:${isPos ? '15px' : '20px'}}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th,td{border:1px solid #cbd5e1;padding:${isPos ? '3px 2px' : '6px'};text-align:left}
    th{background:#f1f5f9}
    .r{text-align:right}.c{text-align:center}
    @page{size:${format === 'A5' ? 'A5' : format === 'POS80' ? '80mm auto' : format === 'POS58' ? '58mm auto' : 'A4'};margin:${isPos ? '2mm' : '8mm'}}
  </style></head><body>
    <div class="hdr">
      ${shopInfo.logo ? `<img src="${shopInfo.logo}" style="max-height:${isPos ? '42px' : '60px'};object-fit:contain;margin-bottom:4px" />` : ''}
      <h2>${shopInfo.name || 'PharmaCare Pro'}</h2>
      ${shopInfo.address ? `<div style="font-size:11px;color:#334155">${shopInfo.address}</div>` : ''}
      ${shopInfo.phone ? `<div style="font-size:11px;color:#334155">Phone: ${shopInfo.phone}</div>` : ''}
      <small style="color:#475569">${doc.title} · ${new Date().toLocaleString()}</small>
    </div>
    ${doc.bodyHtml}
  </body></html>`;

  const handlePrint = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const idoc = iframe.contentWindow?.document;
    if (idoc) {
      idoc.open();
      idoc.write(fullHtml);
      idoc.close();
      iframe.contentWindow?.focus();
      setTimeout(() => {
        try {
          iframe.contentWindow?.print();
        } catch {
          window.print();
        }
        setTimeout(() => iframe.remove(), 1500);
      }, 250);
    } else {
      window.print();
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Document saved for offline viewing/printing.');
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: doc.title, text: doc.plainText });
        return;
      } catch {
        // fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(doc.plainText);
      onNotify('Summary copied to clipboard for WhatsApp / SMS sharing.');
    } catch {
      onNotify('Could not share automatically. Use Copy Text.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(doc.plainText);
      onNotify('Receipt / report text copied!');
    } catch {
      onNotify('Clipboard access denied.');
    }
  };

  return (
    <DraggableModal
      open={!!doc}
      onClose={onClose}
      title={doc.title}
      subtitle="Print, Save or Share"
      maxWidthClass="max-w-3xl"
      zIndex={130}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={format}
            onChange={e => setFormat(e.target.value as PrintFormat)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800"
          >
            <option value="A4">A4 Full Page</option>
            <option value="A5">A5 Half Page</option>
            <option value="POS80">POS 80mm Thermal</option>
            <option value="POS58">POS 58mm Thermal</option>
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[42px] px-3.5 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Save
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold flex items-center gap-1.5"
            >
              <Copy className="w-4 h-4" /> Copy
            </button>
          </div>
        </div>
      }
    >
      <div
        className={`mx-auto bg-white border border-slate-200 rounded-2xl p-4 shadow-sm overflow-x-auto ${
          format === 'POS58' ? 'max-w-[240px]' : format === 'POS80' ? 'max-w-[320px]' : 'w-full'
        }`}
      >
        <div className="text-center border-b-2 border-slate-900 pb-2 mb-3">
          {shopInfo.logo && (
            <img src={shopInfo.logo} alt={shopInfo.name} className="max-h-14 mx-auto mb-1 object-contain" />
          )}
          <h2 className="text-lg font-extrabold text-slate-900">{shopInfo.name || 'PharmaCare Pro'}</h2>
          {shopInfo.address && <p className="text-xs text-slate-600">{shopInfo.address}</p>}
          {shopInfo.phone && <p className="text-xs text-slate-600">Phone: {shopInfo.phone}</p>}
          <p className="text-[11px] text-slate-500 mt-1">{doc.title} · {new Date().toLocaleString()}</p>
        </div>
        <div
          className="prose prose-sm max-w-none [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-xs [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1.5 [&_td]:text-xs [&_.r]:text-right [&_.c]:text-center"
          dangerouslySetInnerHTML={{ __html: doc.bodyHtml }}
        />
      </div>
    </DraggableModal>
  );
};
