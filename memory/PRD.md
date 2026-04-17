# GroupPulse — WhatsApp Group Manager Dashboard PRD

## Original Problem Statement
Production-grade WhatsApp group management platform with React frontend, FastAPI backend, MongoDB. Features: WhatsApp connection (mocked), member management, subscriptions (Stripe), moderation (3-strike), analytics, leaderboard, AI daily summaries, audit log, settings, public insights.

## Architecture
- Frontend: React (CRA) on port 3000
- Backend: FastAPI on port 8001
- Database: MongoDB (grouppulse)
- WhatsApp: MOCKED within FastAPI (abstracted behind service interface for easy swap)
- AI: Emergent LLM Key + GPT-4o-mini via emergentintegrations
- Payments: Stripe via emergentintegrations (test key)
- Auth: JWT with httpOnly cookies + bcrypt

## User Personas
- **Admin**: Group owner who manages members, subscriptions, moderation, analytics
- **Public Viewer**: Anyone who can see group insights and leaderboard without auth

## Core Requirements (Static)
1. JWT auth with admin seeding
2. Dashboard with key metrics
3. WhatsApp connection management (mock)
4. Member CRUD with search/filter
5. Message viewing with filters
6. Subscription management with Stripe
7. 3-strike moderation system
8. Analytics with charts (Recharts)
9. Leaderboard with scoring
10. AI-powered daily summaries
11. Audit log with CSV export
12. Admin settings management
13. Public insights view
14. Seed data (30 members, 550 messages, 10 summaries, 50 audit logs)

## What's Been Implemented (2026-04-17)
- [x] Full FastAPI backend with 40+ endpoints
- [x] JWT auth with admin seeding and cookie-based sessions
- [x] All 13 frontend pages with dark mode design
- [x] Seed data auto-generation on startup
- [x] WhatsApp mock service with QR code, connection flow
- [x] Member management with search, filter, warn, kick
- [x] Analytics with 5 chart types (volume, hours, media ratio, activity, growth)
- [x] Leaderboard with scoring formula (msgs×1 + media×2 + reactions×3 + streak×1)
- [x] AI summary generation via emergentintegrations
- [x] Stripe payment link generation
- [x] Moderation with 3-strike system and ban list
- [x] Audit log with filtering and CSV export
- [x] Settings page with timezone, subscription, welcome message, API keys
- [x] Public insights page (no auth required)
- [x] Dark/light mode toggle
- [x] Responsive sidebar navigation

## Test Results
- Backend: 41/41 tests passed (100%)
- Frontend: 15/15 features verified (100%)

## Prioritized Backlog

### P0 (Critical)
- None remaining - core MVP complete

### P1 (Important)
- Real WhatsApp Node.js service integration (swap mock adapter)
- Scheduled daily summary generation (APScheduler cron job)
- Subscription reminder automation (3 days before, due date, grace period)
- Stripe webhook signature verification
- Member profile pictures

### P2 (Nice to Have)
- Password reset flow
- Bulk member import/export
- Custom moderation rules
- Message analytics per member
- Notification system
- Mobile-responsive improvements
- Rate limiting on API endpoints

## Next Tasks
1. Integrate real WhatsApp Node.js service (wwebjs)
2. Add APScheduler for automated daily summaries and subscription reminders
3. Enhance Stripe webhook handling with signature verification
4. Add member profile picture support
5. Implement password reset flow
