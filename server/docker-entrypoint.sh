#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "Applying Prisma database migrations..."
  npx prisma migrate deploy
  echo "Seeding greeting card catalog..."
  node dist/prisma/seed.js
fi

exec "$@"
