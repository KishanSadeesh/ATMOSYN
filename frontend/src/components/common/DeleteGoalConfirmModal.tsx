import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';

const SKIP_DELETE_CONFIRM_KEY = 'atmosyn_skip_delete_goal_confirm';

export function shouldSkipDeleteConfirm(): boolean {
  try {
    return localStorage.getItem(SKIP_DELETE_CONFIRM_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSkipDeleteConfirm(skip: boolean): void {
  try {
    if (skip) {
      localStorage.setItem(SKIP_DELETE_CONFIRM_KEY, 'true');
    } else {
      localStorage.removeItem(SKIP_DELETE_CONFIRM_KEY);
    }
  } catch {}
}

interface DeleteGoalConfirmModalProps {
  goalTitle: string;
  onConfirm: (dontAskAgain: boolean) => void;
  onCancel: () => void;
}

export const DeleteGoalConfirmModal: React.FC<DeleteGoalConfirmModalProps> = ({
  goalTitle,
  onConfirm,
  onCancel,
}) => {
  const [dontAskAgain, setDontAskAgain] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-goal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-xl p-6 text-slate-900"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h4 id="delete-goal-title" className="text-sm font-extrabold text-slate-900">
              Delete Goal?
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Are you sure you want to delete <span className="font-semibold text-slate-700">&ldquo;{goalTitle}&rdquo;</span>?
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 my-4 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
          />
          <span>Don&apos;t ask me again</span>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(dontAskAgain)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
};
