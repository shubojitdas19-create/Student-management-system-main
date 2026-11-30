# 06-examination-results — Examination & Results

This directory is the logical domain boundary for the `Examination & Results` section.

## Submodule ownership
- `exams/`
- `online-exams/`
- `question-bank/`
- `results/`
- `performance/`

## Existing Next.js App Router runtime files
- `src/app/admin/exams/page.tsx`
- `src/app/admin/online-exams/page.tsx`
- `src/app/admin/question-bank/page.tsx`
- `src/app/admin/results/page.tsx`
- `src/app/admin/performance/page.tsx`

## Routing and migration rule
The existing `src/app/admin/**` pages remain the runtime source of truth. These domain folders establish the requested numbered organization without duplicating or moving route implementations in a way that could break imports, App Router behavior, or Supabase workflows. Migrate implementation into this domain only through a tested refactor that updates imports, route composition, authorization, and tests together.

## Data and security
- Reuse existing Supabase clients and current table relationships.
- Preserve institute scoping and existing Row Level Security.
- Do not introduce client-side service-role keys.
- Do not create speculative database tables; add migrations only after confirming the deployed schema.
