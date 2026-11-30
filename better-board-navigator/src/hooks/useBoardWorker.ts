import {useCallback } from 'react';
import { useBoardStore } from '../store/boardStore';
import type { BOMItem } from '../store/boardStore';
import type { BoardData } from '../types/board';

let workerInstance: Worker | null = null;
let pendingBom: Record<string, BOMItem> | null = null;

function normalizeBom(rawJson: Record<string, any>): Record<string, BOMItem> {
  const normalized: Record<string, BOMItem> = {};

  Object.entries(rawJson).forEach(([comp, data]) => {
    if (typeof data === 'string') {
      normalized[comp] = { partNumber: data };
    } else {
      normalized[comp] = {
        partNumber: data?.partNumber || '',
        description: data?.description || ''
      };
    }
  });
  return normalized;
}


function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../workers/pyodideWorker.ts', import.meta.url), {
      type: 'module'
    });

    workerInstance.onmessage = (event) => {
      const { type, status, payload, message } = event.data;
      const store = useBoardStore.getState();

      if (type === 'STATUS') store.setWorkerStatus(status); 
      else if (type === 'RESULT') {
        store.setWorkerStatus('idle');

        if (payload.boardData) store.setBoardData(payload.boardData as BoardData);

        if (pendingBom) {
          store.setPartNumbers(pendingBom);
          pendingBom = null;
        }
      } else if (type === 'ERROR') {
        pendingBom = null;
        store.setWorkerStatus('error');
        store.setWorkerError(message);
        console.error("Pyodide worker error:", message);
      }
    };

    workerInstance.onerror = (error) => {
      pendingBom = null;
      console.error("Pyodide CRITICAL error:", error.message);
      useBoardStore.getState().setWorkerStatus('error');
    };

    workerInstance.onmessageerror = (error) => {
      pendingBom = null;
      console.error("Pyodide deserializing error", error);
      useBoardStore.getState().setWorkerStatus('error');
    };
  }

  return workerInstance;
}


export function useBoardWorker() {
  const status = useBoardStore((state) => state.workerStatus);

  const processFiles = useCallback((files: FileList | File[], bomData: Record<string, BOMItem> | null = null) => {
    const store = useBoardStore.getState();
    if (store.workerStatus !== 'idle' && store.workerStatus !== 'error') return;

    const worker = getWorker();
    pendingBom = bomData;

    store.setWorkerStatus('loading_pyodide');
    store.setWorkerError(null);

    if (store.partNumbers) store.setPartNumbers(null);
    if (store.highlightedPartNumber) store.setHighlightedPartNumber(null);

    worker.postMessage({
      type: 'PROCESS_FILES',
      files: Array.from(files),
      baseUrl: import.meta.env.BASE_URL
    });
  }, []);

  const loadDemo = useCallback(async () => {
    const store = useBoardStore.getState();
    if (store.workerStatus !== 'idle' && store.workerStatus !== 'error') return;

    try {
      const base = import.meta.env.BASE_URL;
      const [cadRes, bomRes] = await Promise.all([
        fetch(`${base}cad_files/demo.cad`),
        fetch(`${base}cad_files/demo_bom.json`)
      ]);

      if (!cadRes.ok) {
        throw new Error(`Failed to fetch demo.cad (HTTP ${cadRes.status})`);
      }

      const cadBlob = await cadRes.blob();
      const demoFile = new File([cadBlob], 'demo.cad');

      let demoBom: Record<string, BOMItem> | null = null;
      if (bomRes.ok) {
        const rawBom = await bomRes.json();
        demoBom = normalizeBom(rawBom);
      }

      processFiles([demoFile], demoBom);
    } catch (err: any) {
      pendingBom = null;
      store.setWorkerStatus('error');
      store.setWorkerError(err.message || 'Could not load demo files');
      console.error("Demo load error:", err);
    }
  }, [processFiles]);

  return { status, processFiles, loadDemo };
}