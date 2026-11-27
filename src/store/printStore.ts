// Travail d'impression en cours (PDF par l'impression du navigateur, décision 21).
import { create } from 'zustand';
import type { Play } from '../domain/types';

export interface PrintJob {
  title: string;
  plays: Play[];
  /** Page de couverture avec sommaire (playbook). */
  cover: boolean;
}

export const usePrintStore = create<{ job: PrintJob | null }>(() => ({ job: null }));
