create table public.shared_photos (
    id uuid primary key default gen_random_uuid(),
    mission_id text not null,
    zone text not null,
    photo_url text not null,
    created_at timestamptz not null default now()
);

create index shared_photos_mission_created_at_idx
    on public.shared_photos (mission_id, created_at desc);

alter table public.shared_photos enable row level security;
revoke all on table public.shared_photos from public, anon, authenticated, service_role;
grant select, insert on table public.shared_photos to service_role;

-- 공개 URL로 사진을 읽고, 파일 관리는 서버에서 한다.
create policy shared_photos_server_only
    on storage.objects
    as restrictive
    for all
    to anon, authenticated
    using (bucket_id <> 'shared-photos')
    with check (bucket_id <> 'shared-photos');
