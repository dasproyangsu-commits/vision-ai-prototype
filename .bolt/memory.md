# Project memory

## Product intent & audience

- **VISIONAID-AI**: AI application with user authentication and activity tracking
- Target users sign up, sign in, and sign out; each auth event is recorded for the user's own activity history
- Welcome/landing screen is the primary entry point before authentication

## Brand personality & voice

- Beautiful, production-grade design — explicitly not cookie-cutter
- Privacy-forward messaging (privacy panel on welcome screen)
- Sci-fi / cosmic aesthetic (galaxy starfield theme)

## Visual design & UX direction

- **Welcome screen structure**: compact header → hero statement → privacy panel → wide glowing continue button
- **Galaxy background**: static, GPU-light starfield with subtle orbital lines; avoided per-star independent animation and heavy blur layers to reduce lag/glitches
- Aesthetic: glowing accents, cosmic depth, polished animation kept minimal for performance
- **Home screen**: displays latest account activity history scoped to the signed-in user
- **App logo**: dedicated VISIONAID-AI mark — golden eye with central light, royal-blue galaxy background, orbit rings, and stars
  - Used as shared in-app mark across welcome screen, sign-in/sign-up screens, and main app header
  - Also serves as browser tab favicon / app icon

## Decisions, constraints & rationale

- **Framework**: Vite + React, JSX, Tailwind CSS, Lucide React icons, `@/` path alias → `src/`
- No extra UI/icon packages unless absolutely necessary
- **Activity database**: private table records signup, signin, signout events per user; activity scoped to authenticated user only
- **Performance**: replaced animated starfield + multiple blur layers with static starfield + lighter effects to fix jitter and lag
- **Logo asset**: created as dedicated project asset (not a generic icon) to establish consistent brand identity across all screens and browser chrome
- Type checks and production build pass

## Open questions & assumptions

- Database/backend choice and implementation details not explicitly specified — assumed integrated auth + data layer exists
- Reference image was described verbally; exact match fidelity unverified
- "Track sign ins logins" assumed to mean per-user auth event history (not admin-level analytics)
- Logo file format and storage location not explicitly specified — assumed bundled within `src/` assets