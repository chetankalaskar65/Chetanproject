# K7 ITsolutions

Engineering college management for web, Android and Windows. Owner: **Chetan Kalaskar**.

## Start locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the public values from your Supabase project. Never add service-role keys or private keys to browser environment files.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/202612280001_initial_schema.sql`.
3. Configure email/password authentication.
4. Assign the first OWNER using an authorized, server-side SQL/dashboard operation. The app has no public owner-registration function.
5. Add public values to `.env.local`.

## Commands

```bash
npm test
npm run build
npm run android:sync
npm run electron:dev
```

GitHub Actions builds web tests, Android APK and Windows desktop artifacts.
