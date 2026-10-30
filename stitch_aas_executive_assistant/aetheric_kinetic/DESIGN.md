---
name: Aetheric Kinetic
colors:
  surface: '#0f1419'
  surface-dim: '#0f1419'
  surface-bright: '#353940'
  surface-container-lowest: '#0a0e14'
  surface-container-low: '#181c22'
  surface-container: '#1c2026'
  surface-container-high: '#262a30'
  surface-container-highest: '#31353b'
  on-surface: '#dfe2eb'
  on-surface-variant: '#bfc7d4'
  inverse-surface: '#dfe2eb'
  inverse-on-surface: '#2c3137'
  outline: '#89919e'
  outline-variant: '#404752'
  surface-tint: '#9fcaff'
  primary: '#9fcaff'
  on-primary: '#003259'
  primary-container: '#2e9eff'
  on-primary-container: '#00335c'
  inverse-primary: '#0061a5'
  secondary: '#e0b6ff'
  on-secondary: '#4c007d'
  secondary-container: '#7200b9'
  on-secondary-container: '#d9a8ff'
  tertiary: '#ffb779'
  on-tertiary: '#4c2700'
  tertiary-container: '#e58100'
  on-tertiary-container: '#4e2900'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d2e4ff'
  primary-fixed-dim: '#9fcaff'
  on-primary-fixed: '#001d36'
  on-primary-fixed-variant: '#00497e'
  secondary-fixed: '#f2daff'
  secondary-fixed-dim: '#e0b6ff'
  on-secondary-fixed: '#2e004e'
  on-secondary-fixed-variant: '#6c00ae'
  tertiary-fixed: '#ffdcc1'
  tertiary-fixed-dim: '#ffb779'
  on-tertiary-fixed: '#2e1500'
  on-tertiary-fixed-variant: '#6c3a00'
  background: '#0f1419'
  on-background: '#dfe2eb'
  surface-variant: '#31353b'
typography:
  display-xl:
    fontFamily: Hanken Grotesk
    fontSize: 96px
    fontWeight: '700'
    lineHeight: 90%
    letterSpacing: -0.04em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 48px
    fontWeight: '600'
    lineHeight: 100%
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 105%
    letterSpacing: -0.02em
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 160%
    letterSpacing: 0em
  label-caps:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 100%
    letterSpacing: 0.4em
  mono-ui:
    fontFamily: jetbrainsMono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 140%
    letterSpacing: 0em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 8px
  container-max: 1440px
  gutter: 24px
  margin-desktop: 80px
  margin-mobile: 20px
---

## Brand & Style
The design system embodies a "Hyper-Premium Tech-Noir" aesthetic, positioning the product at the intersection of high-fashion editorial and futuristic artificial intelligence. The personality is elite, mysterious, and highly technical, yet humanized through warm-black undertones and soft atmospheric light.

The visual style is a blend of **Glassmorphism** and **Minimalism**, characterized by deep obsidian surfaces, razor-sharp typography, and translucent glass layers. A subtle fractal noise texture (3% opacity) is applied globally to eliminate digital sterility and provide a tactile, film-grain quality. The emotional response should be one of "exclusive intelligence"—the feeling of interacting with a high-end, bespoke digital artifact.

## Colors
The palette is rooted in a "Deep Obsidian" foundation. The base background (#0A0508) provides a sophisticated, warm-toned darkness that avoids the harshness of pure black. 

- **Primary Text:** A soft off-white (#F5F2F6) ensures high contrast without eye strain.
- **Body Text:** A muted violet-grey (#C7C0CC) creates clear hierarchy.
- **Accents:** Electric Blue and Violet/Magenta are reserved for high-impact moments: interactive states, data visualization, and atmospheric gradients. 
- **Glass System:** Use semi-transparent white borders (14–22% opacity) to define layers, rather than solid fills.

## Typography
The typography system uses **Hanken Grotesk** (as a high-quality alternative to Satoshi) to achieve a modern, geometric, and professional tone. 

- **Display & Headlines:** Use tight line-heights (90-100%) and negative letter-spacing for a sophisticated "Awwwards" editorial feel.
- **Labels:** Labels use massive tracking (0.4em) and uppercase styling to create a technical, "data-stamped" appearance.
- **Body:** Prioritize legibility with a generous 160% line-height.
- **Auxiliary:** Use a monospaced font sparingly for technical data or versioning to reinforce the AI/Developer-centric nature of the agency.

## Layout & Spacing
The layout follows a **Fluid Grid** model with a maximum container width of 1440px. Use a 12-column system for desktop and a 4-column system for mobile. 

- **Margins:** Generous outer margins (80px) on desktop create a sense of exclusivity and "breathable" luxury.
- **Rhythm:** Use an 8px incremental scale for all internal padding and margins. 
- **Asymmetry:** Occasionally break the grid with offset glass panels to evoke a more dynamic, bespoke editorial feel.

## Elevation & Depth
Depth is not communicated through traditional shadows, but through **Tonal Layering** and **Glassmorphism**.

1.  **Level 0 (Base):** #0A0508 with fractal noise.
2.  **Level 1 (Panels):** Semi-transparent fills (4–8% white) with a 20px backdrop blur and a 1px border at 18% opacity.
3.  **Level 2 (Modals/Popovers):** Higher opacity fills (12% white) with 40px backdrop blur and a subtle Electric Blue glow (10% opacity, 60px spread) positioned behind the element to simulate atmospheric light.
4.  **Atmospheric Gradients:** Large, ultra-soft radial gradients of #2E9EFF and #8B2FD1 should be placed deep in the background (underneath panels) to provide "bottom-lit" illumination.

## Shapes
The design system utilizes **Soft** geometry (4px–8px radius). This slight rounding softens the technical edge of the monochrome aesthetic, making the UI feel refined rather than aggressive. 

Interactive elements like buttons should maintain a consistent 4px radius, while large container panels may use up to 12px (rounded-lg) to create a distinct nesting hierarchy.

## Components
- **Buttons:** Primary buttons use a solid #F5F2F6 background with black text. Secondary buttons are "Ghost" style: 1px borders (#F5F2F6 at 20% opacity) with a hover state that activates a subtle Electric Blue inner glow.
- **Glass Cards:** Always include a 1px top-left highlight border (white, 22%) and a bottom-right "shadow" border (black, 40%) to simulate physical thickness.
- **Input Fields:** Minimalist design—bottom border only (#C7C0CC at 30% opacity). On focus, the border transitions to Electric Blue with a faint vertical light beam animation.
- **Chips/Badges:** Use the `label-caps` typography. Backgrounds should be 10% opacity versions of the accent colors (Blue or Violet) with a 100% opacity matching border.
- **Progress Bars:** Ultra-thin (2px) lines using a gradient from #2E9EFF to #8B2FD1.
- **Cursor:** Custom circular cursor (inverted color or soft glow) to enhance the immersive agency experience.