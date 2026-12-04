import type { VisionResult } from '@shared/schemas/card';

const DRAFT_KEY = 'cardly:scan-draft:v1';

export interface ScanDraft {
  imageDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  vision: VisionResult;
  blurWarning: boolean;
  createdAt: string;
}

export function saveDraft(draft: ScanDraft): void {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    throw new Error('Der Scan konnte nicht zwischengespeichert werden. Bitte Speicherplatz prüfen.');
  }
}

export function loadDraft(): ScanDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScanDraft;
    if (!parsed.imageDataUrl || !parsed.vision?.card) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  window.sessionStorage.removeItem(DRAFT_KEY);
}
