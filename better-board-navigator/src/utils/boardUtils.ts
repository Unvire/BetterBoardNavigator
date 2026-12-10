import type { BoardData, Component } from '../types/board';
import type { BOMItem } from '../store/boardStore';

const MECHANICAL_PREFIX_RE = /^(FID|FD|FM|MH|MTG|HOLE|TOOL|MARK)/i;
const KNOWN_TP_PREFIXES = new Set(['TP', 'T', 'W', 'S', 'P', 'PP', 'ICT']);

export function isTestPoint(compName: string, comp: Component): boolean {
  const pins = comp.pins ? Object.values(comp.pins) : [];

  if (pins.length !== 1) return false;

  if (MECHANICAL_PREFIX_RE.test(compName)) return false;

  if (pins[0]?.net) return true;

  return /^(TP|ICT|PP)\d+/i.test(compName);
}


export function getTestPointPrefix(boardData: BoardData): string {
  const counts: Record<string, number> = {};

  Object.entries(boardData.components).forEach(([name, comp]) => {
    if (!isTestPoint(name, comp)) return;
    const match = name.match(/^[a-zA-Z]+/);
    if (match) {
      const prefix = match[0].toUpperCase();
      counts[prefix] = (counts[prefix] || 0) + 1;
    }
  });

  const sorted = Object.entries(counts).sort(([prefA, countA], [prefB, countB]) => {
    if (countB !== countA) return countB - countA;
    return Number(KNOWN_TP_PREFIXES.has(prefB)) - Number(KNOWN_TP_PREFIXES.has(prefA));
  });

  if (sorted.length > 0) return sorted[0][0];
  return boardData.mostCommonPrefix || 'TP';
}

export function isHiddenByBomFilter(compName: string, comp: Component, hideUnassignedPNs: boolean, 
    partNumbers: Record<string, BOMItem> | null, active?: { selected?: Set<string>; inspected?: string[] } ): boolean {

  if (!hideUnassignedPNs) return false;
  if (partNumbers && partNumbers[compName]?.partNumber) return false;

  if (isTestPoint(compName, comp)) return false;

  if (active?.selected?.has(compName) || active?.inspected?.includes(compName)) {
    return false;
  }

  return true;
}