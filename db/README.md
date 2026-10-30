# Local PostgreSQL

Start the open-source local database with:

```powershell
docker compose up -d postgres
```

Configure `DATABASE_URL` in `.env.local`, then apply all pending, numbered
migrations (including analytics migration 007) with:

```powershell
npm run db:migrate
```

The migration runner tracks applied files in `schema_migrations`, applies each
file transactionally, and connects directly to `DATABASE_URL`; Docker is not
required when using a hosted PostgreSQL service. It intentionally fails rather
than silently falling back to in-memory storage when database configuration is
missing.
