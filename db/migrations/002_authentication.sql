alter table users add column if not exists password_hash text;

update roles set description = 'Organization owner' where name = 'owner' and description = '';