# 0002: Health checks that tell the truth

**Decision:** two endpoints.

- `/health/live` says the process is running.
- `/health` says the app can do its job: PostgreSQL answers and pgvector is enabled. If not, it returns
  503.

**Why:** an app that cannot reach its database is not healthy, even if the process is running. The two
checks are separate because restarting the app does not fix a database that is down.

**Safety:** the real error goes to the log only. It can contain the host and user name.
