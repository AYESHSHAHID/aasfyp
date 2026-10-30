---
name: Autonomous AI Suite
colors:
  surface: '#13121b'
  surface-dim: '#13121b'
  surface-bright: '#393842'
  surface-container-lowest: '#0e0d16'
  surface-container-low: '#1b1b24'
  surface-container: '#1f1f28'
  surface-container-high: '#2a2933'
  surface-container-highest: '#35343e'
  on-surface: '#e4e1ee'
  on-surface-variant: '#c7c4d8'
  inverse-surface: '#e4e1ee'
  inverse-on-surface: '#302f39'
  outline: '#918fa1'
  outline-variant: '#464555'
  surface-tint: '#c4c0ff'
  primary: '#c4c0ff'
  on-primary: '#2000a4'
  primary-container: '#8781ff'
  on-primary-container: '#1b0091'
  inverse-primary: '#4f44e2'
  secondary: '#bdf4ff'
  on-secondary: '#00363d'
  secondary-container: '#00e3fd'
  on-secondary-container: '#00616d'
  tertiary: '#ffb785'
  on-tertiary: '#502500'
  tertiary-container: '#db761f'
  on-tertiary-container: '#461f00'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e3dfff'
  primary-fixed-dim: '#c4c0ff'
  on-primary-fixed: '#100069'
  on-primary-fixed-variant: '#3622ca'
  secondary-fixed: '#9cf0ff'
  secondary-fixed-dim: '#00daf3'
  on-secondary-fixed: '#001f24'
  on-secondary-fixed-variant: '#004f58'
  tertiary-fixed: '#ffdcc6'
  tertiary-fixed-dim: '#ffb785'
  on-tertiary-fixed: '#301400'
  on-tertiary-fixed-variant: '#713700'
  background: '#13121b'
  on-background: '#e4e1ee'
  surface-variant: '#35343e'
  deep-charcoal: '#0A0C14'
  soft-gray-blue: '#F0F2F5'
  glass-border: rgba(255, 255, 255, 0.12)
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-caps:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1.0'
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 32px
---

# Design System: AAS (Autonomous AI Suite)

## Brand Identity
- **Name:** AAS (Autonomous AI Suite)
- **Personality:** Premium, executive, calm, confident, professional.
- **Visual Style:** Glassmorphism + Minimalism. Frosted surfaces, subtle motion, and high clarity.

## Color Palette
### Core Colors
- **Deep Charcoal/Navy (Base):** `#0A0C14` - Main background.
- **Soft Gray-Blue (Light Mode Base):** `#F0F2F5` - Alternative background.
- **Soft Violet (Primary Accent):** `#6C63FF` - Used for primary actions and "AI" active states.
- **Cyan (Secondary Accent):** `#00E5FF` - Used sparingly for status highlights and active states.

### Glass Surfaces
- **Frosted Panel:** Semi-transparent white or dark overlay with high background-blur.
- **Panel Border:** 1px linear gradient (White 8–15% opacity).
- **Surface Glow:** Soft inner glow on hover (Soft Violet or Cyan tint).

## Typography
- **Font Family:** Inter or Satoshi (Clean sans-serif).
- **Scale:** Restrained. 3 sizes max per screen.
- **Weights:** Bold for display headings, Regular for body/labels.
- **Line Height:** Generous (1.5 - 1.6).

## Grid & Spacing
- **Base Grid:** 8pt grid system.
- **Radius:** 16px - 24px for all panels and cards.
- **Whitespace:** Generous. Cards never touch screen edges.

## Components & Patterns
- **Sidebar:** Collapsible glass panel. Icons (Lucide) with subtle glow underline for active states.
- **Cards:** Modular glass panels. Minimal internal padding. No internal borders.
- **AI Chat:** Floating glass panel. Asymmetric rounded bubbles.
- **Buttons:** Solid accent for primary CTA, Glass-frosted for secondary.
- **Notifications:** Subtle bell with numeric badge in top bar.

## Iconography
- **Library:** Lucide Icons (consistent stroke weight).
- **Social Platforms:** Simple-icons or official brand SVGs for authenticity.
- **AI Indicator:** Standalone AAS glyph (rounded square/hexagon with pulse line). No robot/sparkle icons.
