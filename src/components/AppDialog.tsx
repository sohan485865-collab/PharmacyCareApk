import React from 'react';
import { DraggableModal } from './DraggableModal';

export interface DialogState {
  open: boolean;
  mode: 'alert' | 'confirm';
  title: string;
  message: string;
  onResolve?: (ok: boolean) => void;
}

export const AppDialog: React.FC<{
  state: DialogState;
  onClose: (result: boolean) => void;
}> = ({ state, onClose }) => {
  return (
    <DraggableModal
      open={state.open}
      onClose={() => onClose(false)}
      title={state.title || (state.mode === 'confirm' ? 'Confirm' : 'Notice')}
      maxWidthClass="max-w-md"
      zIndex={150}
      minimizable={false}
      footer={
        <div className="flex justify-end gap-2">
          {state.mode === 'confirm' && (
            <button
              type="button"
              onClick={() => onClose(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-100 active:scale-[0.98]"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={() => onClose(true)}
            className="min-h-[44px] px-5 rounded-xl bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 active:scale-[0.98]"
          >
            {state.mode === 'confirm' ? 'Yes / Confirm' : 'OK'}
          </button>
        </div>
      }
    >
      <p className="text-slate-700 whitespace-pre-line leading-relaxed">{state.message}</p>
    </DraggableModal>
  );
};
