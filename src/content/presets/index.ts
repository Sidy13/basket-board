// Playbooks prêts à l'emploi : des systèmes écrits d'avance, installés à la demande dans la
// bibliothèque (jamais automatiquement, voir règles 38 et 39).
import type { Play } from '../../domain/types';
import type { Position } from '../../domain/types';
import { buildPlay, presetPlayId, type PlaySpec } from './builder';
import { G_OFFBALL_SLUG, G_OFFBALL_SPECS } from './gOffBall';
import { SG_OFFBALL_SLUG, SG_OFFBALL_SPECS } from './sgOffBall';
import { C_OFFBALL_SLUG, C_OFFBALL_SPECS } from './cOffBall';
import { F_OFFBALL_SLUG, F_OFFBALL_SPECS } from './fOffBall';
import { PF_OFFBALL_SLUG, PF_OFFBALL_SPECS } from './pfOffBall';

export interface PresetPlaybook {
  /** Id stable du playbook installé et préfixe des id de ses systèmes. */
  slug: string;
  title: string;
  description: string;
  /** Poste dont le déplacement sans balle est le sujet du playbook. */
  focus: Position;
  specs: readonly PlaySpec[];
}

export const PRESET_PLAYBOOKS: readonly PresetPlaybook[] = [
  {
    slug: G_OFFBALL_SLUG,
    title: 'Meneur sans balle',
    description:
      'Huit situations où le 1 joue sans le ballon : passe et coupe, UCLA, drive des partenaires, déni, pin-down, écran fantôme, remise. Chaque système a son explication.',
    focus: 'G',
    specs: G_OFFBALL_SPECS,
  },
  {
    slug: SG_OFFBALL_SLUG,
    title: 'Arrière sans balle',
    description:
      'Huit situations où le 2 joue sans le ballon : pin-down (curl et fade), backdoor, glissade vers le coin, écran aveugle, zipper, double écran, sortie sur double-équipe. Chaque système a son explication.',
    focus: 'SG',
    specs: SG_OFFBALL_SPECS,
  },
  {
    slug: F_OFFBALL_SLUG,
    title: 'Ailier sans balle',
    description:
      "Huit situations où le 3 joue sans le ballon : coupe de ligne de fond, coupe en V, coupe du coin, écran sur le ballon (roll et pop), plongée sur le poste haut, sorties du coin et sur l'arc. Chaque système a son explication.",
    focus: 'F',
    specs: F_OFFBALL_SPECS,
  },
  {
    slug: C_OFFBALL_SLUG,
    title: 'Pivot sans balle',
    description:
      'Huit situations où le 5 joue sans le ballon : écran sur le ballon (roll et pop), flash au poste haut, lob, haut-bas, traversée de la raquette, passe de sortie sur la ligne de fond, suiveur. Chaque système a son explication.',
    focus: 'C',
    specs: C_OFFBALL_SPECS,
  },
  {
    slug: PF_OFFBALL_SLUG,
    title: 'Ailier fort sans balle',
    description:
      'Dix situations où le 4 joue sans le ballon : écrans et sorties, coupes, spacing sur les drives, lectures contre la défense. Chaque système a son explication.',
    focus: 'PF',
    specs: PF_OFFBALL_SPECS,
  },
];

export const presetPlaybookId = (preset: PresetPlaybook) => `preset-${preset.slug}`;

export const findPreset = (slug: string) => PRESET_PLAYBOOKS.find((p) => p.slug === slug);

/** Construit les systèmes d'un preset, dans l'ordre des pages. Lève une erreur si un système est invalide. */
export function buildPresetPlays(preset: PresetPlaybook, nowIso: string): Play[] {
  return preset.specs.map((spec) => buildPlay(preset.slug, spec, nowIso));
}

export const presetPlayIds = (preset: PresetPlaybook) =>
  preset.specs.map((spec) => presetPlayId(preset.slug, spec.slug));
