alter table vault_documents add column if not exists tags jsonb not null default '[]'::jsonb;
alter table vault_documents add column if not exists wiki_links jsonb not null default '[]'::jsonb;
alter table vault_documents add column if not exists imported_at timestamptz;
alter table vault_documents add column if not exists exported_at timestamptz;

alter table vault_chunks add column if not exists chunk_index integer not null default 0;

create index if not exists vault_documents_org_updated_idx
  on vault_documents(organization_id, updated_at desc);
create index if not exists vault_documents_tags_idx
  on vault_documents using gin(tags);
create index if not exists vault_chunks_search_idx
  on vault_chunks using gin(search_vector);
create unique index if not exists vault_chunks_document_index_idx
  on vault_chunks(document_id, chunk_index);