import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

/**
 * PrimeNG theme preset — Aura tuned to the open_il brand so PrimeNG components
 * (select, datepicker, multiselect, tables, trees, dialogs, …) match the
 * Tailwind design system.
 *
 * The values point at the app's live CSS variables (`--surface`, `--content`,
 * `--line`, `--color-primary-*`, …) which are redefined per theme and per
 * dark-mode. A single mapping therefore follows *every* theme variant
 * automatically — we never hard-code light/dark colours. Because the colours
 * are var-driven, the `light` and `dark` colour schemes carry identical
 * definitions (the variables themselves do the switching).
 */

/** Colour tokens shared by both schemes (resolved from live CSS variables). */
const colors = {
  // Match the Tailwind `.input` control: surface bg, themed border, primary
  // focus. Applied to every form input (select, datepicker, inputtext, …).
  formField: {
    background: 'var(--surface)',
    disabledBackground: 'var(--surface-inset)',
    filledBackground: 'var(--surface-inset)',
    filledHoverBackground: 'var(--surface-inset)',
    filledFocusBackground: 'var(--surface)',
    borderColor: 'var(--line-strong)',
    hoverBorderColor: 'var(--color-primary-400)',
    focusBorderColor: 'var(--color-primary-500)',
    invalidBorderColor: 'var(--color-danger-500, #ef4444)',
    color: 'var(--content)',
    disabledColor: 'var(--content-subtle)',
    placeholderColor: 'var(--content-subtle)',
    invalidPlaceholderColor: 'var(--color-danger-500, #ef4444)',
    iconColor: 'var(--content-muted)',
    floatLabelColor: 'var(--content-muted)',
    floatLabelFocusColor: 'var(--color-primary-600)',
    floatLabelActiveColor: 'var(--content-muted)',
    floatLabelInvalidColor: 'var(--color-danger-500, #ef4444)',
  },
  // Surfaces shared by panels / cards / menus.
  content: {
    background: 'var(--surface)',
    hoverBackground: 'var(--surface-muted)',
    borderColor: 'var(--line)',
    color: 'var(--content)',
    hoverColor: 'var(--content)',
  },
  // Overlay panels: select dropdown, datepicker calendar, popovers, dialogs.
  overlay: {
    select: {
      background: 'var(--surface)',
      borderColor: 'var(--line)',
      color: 'var(--content)',
    },
    popover: {
      background: 'var(--surface)',
      borderColor: 'var(--line)',
      color: 'var(--content)',
    },
    modal: {
      background: 'var(--surface)',
      borderColor: 'var(--line)',
      color: 'var(--content)',
    },
  },
  // Option rows inside dropdowns / multiselects / autocompletes.
  list: {
    option: {
      focusBackground: 'var(--surface-muted)',
      selectedBackground: 'var(--color-primary-50)',
      selectedFocusBackground: 'var(--color-primary-100)',
      color: 'var(--content)',
      focusColor: 'var(--content)',
      selectedColor: 'var(--color-primary-700)',
      selectedFocusColor: 'var(--color-primary-700)',
    },
    optionGroup: {
      background: 'transparent',
      color: 'var(--content-muted)',
    },
  },
};

export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#edf5ff',
      100: '#d7e9ff',
      200: '#b4d6ff',
      300: '#84bcff',
      400: '#4f9bfb',
      500: '#2490ef',
      600: '#1577d6',
      700: '#115fae',
      800: '#134e8a',
      900: '#143f6e',
      950: '#0f3257',
    },

    // Layout tokens for all form fields — density matched to the `.input`
    // control (h-8, rounded-md, 2px primary focus ring).
    formField: {
      paddingX: '0.625rem',
      paddingY: '0.375rem',
      sm: { paddingX: '0.5rem', paddingY: '0.25rem' },
      lg: { paddingX: '0.75rem', paddingY: '0.5rem' },
      borderRadius: 'var(--radius-md)',
      transitionDuration: '0.15s',
      focusRing: {
        width: '2px',
        style: 'solid',
        color: 'color-mix(in srgb, var(--color-primary-500) 22%, transparent)',
        offset: '0',
        shadow: 'none',
      },
    },

    colorScheme: {
      light: colors,
      dark: colors,
    },
  },
});
