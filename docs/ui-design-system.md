# AuctionMesh — UI engineering and design system v2

## Visual direction
**Goal:** premium sports-auction control center with the usability of a SaaS dashboard.
The design is intentionally **not green-themed** and does not rely on a generic neon cyber dashboard.

- Canvas: cool off-white \`#f8f8fc\`, white cards.
- Primary text: deep ink \`#1b1c32\`.
- Brand and interactive primary: cobalt-indigo \`#6857e8\`.
- Live/sport accent: warm orange \`#ff8a62\`.
- Muted dividers \`#e9e8f2\` and text \`#83839c\`.
- Stage panel: night-navy to indigo gradient. This is one dramatic emphasis panel, not an all-dark application.
- Default theme is light. The optional dark mode uses its own coherent token set.

## Framework choices
- **Next.js 15 + React 19 + TypeScript**: router, Vercel deployment, React client state.
- **Tailwind CSS v4**: typography, breakpoints, grid, responsive layouts, design tokens.
- **shadcn-style components with Radix UI primitives**: buttons/badges/cards plus accessible dialog, tabs and progress.
- **CVA, clsx, tailwind-merge**: component variants and conflict-free utility class composition.
- **Sonner**: async actions, accepted bids and error toast notifications.
- **Recharts**: budget utilization bars and roster distribution chart.
- **Lucide React**: cohesive icon language.
- **next-themes**: optional light/dark theme, light is default.

The locally owned component sources live in \`apps/web/src/components/ui/\`. This is consistent with the shadcn copy-and-own model; the project does not import an all-in-one commercial template.

## Architecture of UI
\`\`\`
apps/web/src/
├── app/
│   ├── page.tsx               # Dashboard composition + navigation
│   ├── layout.tsx             # Metadata and providers
│   └── globals.css            # Tailwind v4 / light-dark tokens
├── components/
│   ├── theme-provider.tsx
│   ├── ui/                    # Reusable Radix/shadcn-style primitives
│   └── auction/
│       ├── entry-screen.tsx
│       ├── dashboard-shell.tsx
│       ├── auction-stage.tsx
│       ├── player-market.tsx
│       ├── franchise.tsx
│       ├── analytics.tsx
│       ├── activity-feed.tsx
│       ├── results.tsx
│       ├── strategy-panel.tsx
│       ├── share-dialog.tsx
│       └── wordmark.tsx
├── hooks/use-auction-room.ts  # Session, REST, WSS and reconnect logic
└── lib/
    ├── api.ts
    ├── types.ts
    └── utils.ts
\`\`\`

## Information architecture
1. **Entry:** create room / join room, input validation, clear invite code.
2. **Overview:** room metrics, featured active player, bid execution, teams, strategy and live event log.
3. **Players:** catalog search/sort/role filters, profile dialog, host nomination.
4. **Franchises:** current budget, utilization and acquired team rosters.
5. **Analytics:** spend chart, roster composition, activity and optimization insights.
6. **Results:** provisional/final team standings, notable bids, shared summary and CSV export.
7. **Responsive:** full desktop sidebar, stacked tablet grids, mobile bottom nav and touch-friendly CTA.

## Interaction semantics
- Only connected, authorized host can nominate/close/finish. Backend still owns final authority.
- Bid UI calculates the next minimum; backend validates it again.
- A button is disabled when already leading, short on credits, roster full or no active lot.
- Every state change updates via REST + committed WSS snapshots.
- Reconnect re-fetches persisted room state, not client-local guesses.
- Inviting a friend shares room code/link, not a session secret.
- Optimizer displays actual C++ algorithm results, not invented LLM suggestions.
- User and player names are text, not HTML. All athlete profiles are fictional placeholders.

## Accessibility and QA next
- Audit focus, modal close, labels, dialogs, table semantics and input errors.
- Verify screen-reader announcements of live bids and toast feedback.
- Test contrast ratio and keyboard-only controls.
- Capture browser screenshots at 1440, 1024, 768 and 390px widths.
- Verify 200/401/403/409 responses and animation-reduced preferences.
- Test service cold starts, reconnect, and websocket tickets expiring.

## Inspirations considered
- shadcn/ui for component composition and Radix semantics: https://ui.shadcn.com
- MyAuctionVerse for host controls and simultaneous participant bidding: https://www.myauctionverse.com
- Fantasy auction UX case study for separating live drafting from analytics: https://thefinch.design/our-portfolio/my-fantasy-leauge/

These are architectural/interaction references, not copied proprietary markup or design assets.
