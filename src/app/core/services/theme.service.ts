import { effect, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';
/** @deprecated use {@link ThemeMode} */
export type Theme = ThemeMode;

/** Available color/feel palettes. */
export type Palette =
  | 'professional'
  | 'sloopy'
  | 'corporate'
  | 'nature'
  | 'techy'
  | 'oldschool'
  | 'zeus';

export interface PaletteMeta {
  id: Palette;
  label: string;
  description: string;
  /** Representative accent color for the picker swatch. */
  swatch: string;
}

const MODE_KEY = 'open_il.theme';
const PALETTE_KEY = 'open_il.palette';
const PALETTE_CLASSES = [
  'theme-professional',
  'theme-sloopy',
  'theme-corporate',
  'theme-nature',
  'theme-techy',
  'theme-oldschool',
  'theme-zeus',
];

/**
 * Appearance controller. Two orthogonal axes, both persisted and reflected on
 * `<html>`:
 *  - **mode**: `light` / `dark`  → toggles the `.dark` class.
 *  - **palette**: corporate / techy / oldschool / zeus → swaps the `theme-*`
 *    class, which re-points the design tokens (colors, fonts, radii, shadows)
 *    defined in styles.css. Each palette has both a light and dark variant.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly palettes: readonly PaletteMeta[] = [
    { id: 'professional', label: 'Professional', description: 'Material — clean Google look', swatch: '#1a73e8' },
    { id: 'sloopy', label: 'Sloopy', description: 'Clean and familiar', swatch: '#0067c0' },
    { id: 'corporate', label: 'Corporate', description: 'Clean, professional blue', swatch: '#2490ef' },
    { id: 'nature', label: 'Nature', description: 'A drop of coolness', swatch: '#10b981' },
    { id: 'techy', label: 'Techy', description: 'Cyan on near-black', swatch: '#06b6d4' },
    { id: 'oldschool', label: 'OldSchool', description: 'Warm sepia & serif', swatch: '#c8862a' },
    { id: 'zeus', label: 'Zeus', description: 'Marble & gold', swatch: '#c2941a' },
  ];

  readonly mode = signal<ThemeMode>(this.readMode());
  readonly palette = signal<Palette>(this.readPalette());

  /** Back-compat alias — existing callers read `theme()`. */
  readonly theme = this.mode;

  constructor() {
    effect(() => {
      const mode = this.mode();
      document.documentElement.classList.toggle('dark', mode === 'dark');
      localStorage.setItem(MODE_KEY, mode);
    });

    effect(() => {
      const palette = this.palette();
      const root = document.documentElement;
      root.classList.remove(...PALETTE_CLASSES);
      root.classList.add(`theme-${palette}`);
      localStorage.setItem(PALETTE_KEY, palette);
    });
  }

  toggle(): void {
    this.mode.update((m) => (m === 'dark' ? 'light' : 'dark'));
  }

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }

  setPalette(palette: Palette): void {
    this.palette.set(palette);
  }

  private readMode(): ThemeMode {
    const stored = localStorage.getItem(MODE_KEY) as ThemeMode | null;
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private readPalette(): Palette {
    const stored = localStorage.getItem(PALETTE_KEY) as Palette | null;
    return this.palettes.some((p) => p.id === stored) ? (stored as Palette) : 'corporate';
  }
}
