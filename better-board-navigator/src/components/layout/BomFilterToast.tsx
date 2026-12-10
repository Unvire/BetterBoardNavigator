import { useState, useEffect, useMemo } from 'react';
import { useBoardStore } from '../../store/boardStore';
import { EyeOff, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isHiddenByBomFilter } from '../../utils/boardUtils';

const AUTO_HIDE_MS = 6000;

export default function BomFilterToast() {
  const { t } = useTranslation();
  const {
    boardData,
    partNumbers,
    hideUnassignedPNs,
    toggleHideUnassignedPNs,
    isDarkMode
  } = useBoardStore();

  const [dismissed, setDismissed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [partNumbers, boardData]);

  const unassignedCount = useMemo(() => {
    if (!boardData || !partNumbers) return 0;
    return Object.entries(boardData.components).filter(([name, comp]) =>
      isHiddenByBomFilter(name, comp, true, partNumbers)
    ).length;
  }, [boardData, partNumbers]);

  const isVisible =
    Boolean(boardData && partNumbers && hideUnassignedPNs && unassignedCount > 0) &&
    !dismissed;

  useEffect(() => {
    if (!isVisible || isHovered) return;
    const timer = setTimeout(() => setDismissed(true), AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [isVisible, isHovered]);

  if (!isVisible) return null;

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-full border shadow-md backdrop-blur-md text-xs transition-opacity opacity-80 hover:opacity-100 ${
        isDarkMode
          ? 'bg-slate-900/80 border-slate-700/80 text-slate-300'
          : 'bg-white/85 border-slate-200 text-slate-600'
      }`}
    >
      <EyeOff size={13} className="opacity-60 shrink-0" />

      <span>{t('bom_toast.hidden_info', { count: unassignedCount })}</span>

      <button
        onClick={toggleHideUnassignedPNs}
        className="font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
      >
        {t('bom_toast.show_all')}
      </button>

      <button
        onClick={() => setDismissed(true)}
        className="opacity-50 hover:opacity-100 transition-opacity cursor-pointer"
        title={t('bom_toast.dismiss')}
      >
        <X size={13} />
      </button>
    </div>
  );
}