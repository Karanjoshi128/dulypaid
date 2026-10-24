# Source this to point the app and Prisma at the throwaway local database:
#   source scripts/local-env.sh
# Shell variables override .env files in both Next.js and the Prisma CLI.
export DATABASE_URL="postgresql://postgres@127.0.0.1:55432/bahi_dev?schema=app"
export DIRECT_URL="postgresql://postgres@127.0.0.1:55432/bahi_dev?schema=app"
export APP_URL="http://localhost:3000"
export CRON_SECRET="local-cron-secret"
export NEXT_PUBLIC_SUPABASE_URL=""
export NEXT_PUBLIC_SUPABASE_ANON_KEY=""
