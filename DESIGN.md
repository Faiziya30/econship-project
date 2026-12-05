# TradeTrust visual system

## Foundations

- **Type:** Instrument Serif for display headings and Inter for interface text. Body copy uses a 16px base with a 1.6 line height; display sizes scale fluidly. Scores and monetary values use tabular numerals.
- **Color:** Ink `#0A1628`, navy `#0F1F33`, emerald `#0F9D6E` (hover `#0B8A60`), mint `#E6F6EF`, paper `#F7F5F0`, white cards, and muted text `#4B5B6E`. Emerald text uses the darker `--emerald-text` token for contrast, while filled emerald buttons use the dedicated `--emerald-foreground` token to retain readable contrast on both button shades. Semantic colors are success `#12B76A`, warning `#F79009`, danger `#F04438`, and info `#2E90FA`.
- **Dark mode:** The app starts from the operating-system preference and offers a persistent sun/moon control. Theme values are defined with CSS custom properties in `client/src/styles.scss`.
- **Space and shape:** A 4px spacing scale, 10/16/24px radii, 1200px content width, and responsive page gutters.
- **Depth and motion:** Soft, medium, and lifted layered shadows include a subtle inset card highlight. Motion uses the shared easing and duration tokens; reduced-motion preferences remove nonessential motion and transforms.

## Components

Buttons have a 44px minimum height and visible emerald keyboard focus. Form controls are 48px high with 16px text. Shared styles cover cards, badges, validation messages, loading skeletons, tooltips, empty states, and toast surfaces. Decorative and action icons use the inline Lucide-style SVG sprite in `client/src/app/app.ts`; icons inherit their color and remain hidden from assistive technology when decorative.
