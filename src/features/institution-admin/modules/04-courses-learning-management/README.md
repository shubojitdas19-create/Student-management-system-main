# 04-courses-learning-management — Courses & Learning Management

This directory is the logical domain boundary for the `Courses & Learning Management` section.

## Submodule ownership
- `courses/`
- `study-material/`
- `lms/`
- `homework/`
- `library/`

## Existing Next.js App Router runtime files
- `src/app/admin/courses/page.tsx`
- `src/app/admin/study-material/page.tsx`
- `src/app/admin/lms/page.tsx`
- `src/app/admin/homework/page.tsx`
- `src/app/admin/library/page.tsx`

## Routing and migration rule
The existing `src/app/admin/**` pages remain the runtime source of truth. These domain folders establish the requested numbered organization without duplicating or moving route implementations in a way that could break imports, App Router behavior, or Supabase workflows. Migrate implementation into this domain only through a tested refactor that updates imports, route composition, authorization, and tests together.

## Data and security
- Reuse existing Supabase clients and current table relationships.
- Preserve institute scoping and existing Row Level Security.
- Do not introduce client-side service-role keys.
- Do not create speculative database tables; add migrations only after confirming the deployed schema.
