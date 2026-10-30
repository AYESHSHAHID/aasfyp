alter table outbox_jobs add column if not exists max_attempts integer not null default 5;
alter table outbox_jobs add column if not exists retry_at timestamptz;
alter table outbox_jobs add column if not exists last_error text;
alter table outbox_jobs add column if not exists failed_at timestamptz;
alter table outbox_jobs add column if not exists locked_by text;

update outbox_jobs
set retry_at = coalesce(retry_at, available_at)
where retry_at is null;

alter table outbox_jobs drop constraint if exists outbox_jobs_status_check;
alter table outbox_jobs drop constraint if exists outbox_jobs_attempts_check;
alter table outbox_jobs drop constraint if exists outbox_jobs_max_attempts_check;
alter table outbox_jobs add constraint outbox_jobs_status_check
  check (status in ('pending', 'processing', 'completed', 'failed', 'dead_letter'));
alter table outbox_jobs add constraint outbox_jobs_attempts_check check (attempts >= 0);
alter table outbox_jobs add constraint outbox_jobs_max_attempts_check check (max_attempts > 0);

create index if not exists outbox_jobs_claim_idx
  on outbox_jobs(status, coalesce(retry_at, available_at), created_at);
create index if not exists outbox_jobs_failed_idx
  on outbox_jobs(organization_id, status, failed_at desc);