import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Touch Tournament Manager - PrimeNG theme
 *
 * Brand palette:
 * - Navy: #102A43
 * - Turquoise: #16B8A6
 * - Orange: #F28C28
 */
const TouchTournamentTheme = definePreset(Aura, {
  primitive: {
    navy: {
      50: '#F1F6FA',
      100: '#DDEAF3',
      200: '#B9D2E4',
      300: '#8FB6CF',
      400: '#6599B9',
      500: '#3F789B',
      600: '#2A5D7E',
      700: '#1D4966',
      800: '#153A54',
      900: '#102A43',
      950: '#081B2D',
    },
    turquoise: {
      50: '#E8FBF8',
      100: '#C8F4EE',
      200: '#91E9DE',
      300: '#5DDBCD',
      400: '#31C9B8',
      500: '#16B8A6',
      600: '#109A8C',
      700: '#0E7B72',
      800: '#105F5A',
      900: '#124E4B',
      950: '#062E2D',
    },
    orange: {
      50: '#FFF7ED',
      100: '#FFEDD5',
      200: '#FED7AA',
      300: '#FDBA74',
      400: '#FB923C',
      500: '#F28C28',
      600: '#D97706',
      700: '#B45309',
      800: '#92400E',
      900: '#78350F',
      950: '#431407',
    },
  },
  semantic: {
    primary: {
      50: '{turquoise.50}',
      100: '{turquoise.100}',
      200: '{turquoise.200}',
      300: '{turquoise.300}',
      400: '{turquoise.400}',
      500: '{turquoise.500}',
      600: '{turquoise.600}',
      700: '{turquoise.700}',
      800: '{turquoise.800}',
      900: '{turquoise.900}',
      950: '{turquoise.950}',
    },
    focusRing: {
      width: '2px',
      style: 'solid',
      color: '{turquoise.500}',
      offset: '2px',
      shadow: 'none',
    },
    formField: {
      hoverBorderColor: '{turquoise.500}',
      focusBorderColor: '{turquoise.500}',
      invalidBorderColor: '{red.500}',
    },
    colorScheme: {
      light: {
        surface: {
          0: '#FFFFFF',
          50: '#F7FAFC',
          100: '#EDF2F7',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#102A43',
          950: '#081B2D',
        },
        primary: {
          color: '{turquoise.600}',
          contrastColor: '#FFFFFF',
          hoverColor: '{turquoise.700}',
          activeColor: '{turquoise.800}',
        },
        highlight: {
          background: '{turquoise.50}',
          focusBackground: '{turquoise.100}',
          color: '{navy.900}',
          focusColor: '{navy.950}',
        },
      },
      dark: {
        surface: {
          0: '#081B2D',
          50: '#102A43',
          100: '#153A54',
          200: '#1D4966',
          300: '#2A5D7E',
          400: '#3F789B',
          500: '#6599B9',
          600: '#8FB6CF',
          700: '#B9D2E4',
          800: '#DDEAF3',
          900: '#F1F6FA',
          950: '#FFFFFF',
        },
        primary: {
          color: '{turquoise.400}',
          contrastColor: '{navy.950}',
          hoverColor: '{turquoise.300}',
          activeColor: '{turquoise.200}',
        },
        highlight: {
          background: 'color-mix(in srgb, {turquoise.500} 20%, transparent)',
          focusBackground: 'color-mix(in srgb, {turquoise.400} 30%, transparent)',
          color: '{turquoise.100}',
          focusColor: '{turquoise.50}',
        },
      },
    },
  },
  components: {
    button: {
      colorScheme: {
        light: {
          root: {
            primary: {
              background: '{turquoise.600}',
              hoverBackground: '{turquoise.700}',
              activeBackground: '{turquoise.800}',
              borderColor: '{turquoise.600}',
              hoverBorderColor: '{turquoise.700}',
              activeBorderColor: '{turquoise.800}',
              color: '#FFFFFF',
              hoverColor: '#FFFFFF',
              activeColor: '#FFFFFF',
            },
            warn: {
              background: '{orange.500}',
              hoverBackground: '{orange.600}',
              activeBackground: '{orange.700}',
              borderColor: '{orange.500}',
              hoverBorderColor: '{orange.600}',
              activeBorderColor: '{orange.700}',
              color: '#FFFFFF',
              hoverColor: '#FFFFFF',
              activeColor: '#FFFFFF',
            },
          },
        },
      },
    },
    card: {
      root: {
        borderRadius: '12px',
      },
    },
  },
});

export default TouchTournamentTheme;
