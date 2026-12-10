# Design: ChaiUI

The chaicode.com look, through the ChaiUI design system (https://ui.chaicode.com). Theme pieces live in
`ui/chai/`, registry components in `ui/chai/ui/`, and landing blocks in `ui/chai/blocks/` (adapted to Next
links).

- Dark by default on neutral near-black, with a light theme.
- Manrope for text, Montserrat for titles, Onest for the wordmark.
- One cream highlight phrase per paragraph.
- Hairline cards with no shadows.
- One solid button per screen (asymmetric corners), outline buttons beside it.
- Orange is never a fill (only the logo, link hovers, the badge glint and the footer hairline).
- Status is text or a thin outline, never a filled pill.
- Copy is in sentence case, with no em dashes and no all-caps eyebrows.
- Motion is subtle and respects `prefers-reduced-motion`.

## Accessibility

Responsive, keyboard accessible ([workspace.md](./workspace.md) lists the shortcuts), WCAG AA contrast and
visible focus.
