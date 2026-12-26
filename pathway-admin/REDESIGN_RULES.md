# Pathway CRM Redesign Rules

Follow these rules in every phase without exception:

1. Keep all existing features, routes, permissions and data.
2. Never show fake numbers in the app. Use real queries, with loading, empty and error states.
3. Never delete data or weaken Supabase row level security.
4. Show the user any SQL or migration before running it.
5. Work only on the phase given, then stop and list changed files.
