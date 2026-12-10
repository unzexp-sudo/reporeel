import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import postgres from "postgres";

/**
 * Database objects that Drizzle cannot express: extensions, partial and GIN
 * indexes, the search_tsv trigger, updated_at triggers and the append-only
 * audit log. Idempotent, run after `drizzle-kit migrate` (spec section 8).
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const sql = postgres(url, { max: 1, onnotice: () => {} });

  console.log("[db-extras] extensions");
  await sql.unsafe(`create extension if not exists pg_trgm;`);

  console.log("[db-extras] updated_at trigger function");
  await sql.unsafe(`
    create or replace function set_updated_at() returns trigger as $$
    begin
      new.updated_at = now();
      return new;
    end;
    $$ language plpgsql;
  `);
  await sql.unsafe(`
    do $$
    declare t text;
    begin
      foreach t in array array['repos','videos','collections','lists','profiles','site_settings']
      loop
        execute format('drop trigger if exists %I_updated_at on %I', t, t);
        execute format('create trigger %I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
      end loop;
    end $$;
  `);

  console.log("[db-extras] search_tsv trigger");
  await sql.unsafe(`
    create or replace function repos_search_tsv_update() returns trigger as $$
    begin
      new.search_tsv :=
        setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(new.owner, '') || ' ' || coalesce(new.name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(new.tagline, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(new.summary, '')), 'C') ||
        setweight(
          to_tsvector(
            'english',
            coalesce(array_to_string(new.topics, ' '), '') || ' ' || coalesce(new.description, '')
          ),
          'D'
        );
      return new;
    end;
    $$ language plpgsql;
  `);
  await sql.unsafe(`
    drop trigger if exists repos_search_tsv on repos;
    create trigger repos_search_tsv
      before insert or update of title, owner, name, tagline, summary, topics, description
      on repos for each row execute function repos_search_tsv_update();
  `);

  console.log("[db-extras] audit_log append-only trigger");
  await sql.unsafe(`
    create or replace function audit_log_append_only() returns trigger as $$
    begin
      raise exception 'audit_log is append-only (spec section 8)';
    end;
    $$ language plpgsql;
  `);
  await sql.unsafe(`
    drop trigger if exists audit_log_no_update on audit_log;
    create trigger audit_log_no_update
      before update or delete on audit_log
      for each row execute function audit_log_append_only();
  `);

  console.log("[db-extras] indexes");
  await sql.unsafe(`
    create index if not exists repos_search_gin on repos using gin (search_tsv);
    create index if not exists repos_title_trgm on repos using gin (title gin_trgm_ops);
    create index if not exists repos_pub_new on repos (published_at desc, id) where status = 'published';
    create index if not exists repos_pub_stars on repos (stars desc, id) where status = 'published';
    create index if not exists repos_pub_trend on repos (trending_score desc, id) where status = 'published';
    create index if not exists repos_pub_saves on repos (save_count desc, id) where status = 'published';
    create unique index if not exists repo_primary_category_uq on repo_categories (repo_id) where is_primary;
    create index if not exists repo_categories_category_idx on repo_categories (category_id);
    create index if not exists repo_goals_goal_idx on repo_goals (goal_id);
    create index if not exists collection_items_position_idx on collection_items (collection_id, position);
    create index if not exists list_items_position_idx on list_items (list_id, position);
    create index if not exists lists_user_idx on lists (user_id, created_at desc);
    create index if not exists reports_status_idx on reports (status, created_at desc);
    create index if not exists repo_requests_votes_idx on repo_requests (status, vote_count desc);
    create index if not exists videos_repo_idx on videos (repo_id, version desc);
    create index if not exists ai_usage_ts_idx on ai_usage (ts desc);
    create index if not exists audit_log_ts_idx on audit_log (ts desc);
  `);

  // Backfill search vectors so fixtures are searchable immediately.
  console.log("[db-extras] backfill search_tsv");
  await sql.unsafe(`
    update repos set updated_at = updated_at
    where search_tsv is null;
  `);

  await sql.end({ timeout: 5 });
  console.log("[db-extras] done");
}

main().catch((error) => {
  console.error("[db-extras] failed", error);
  process.exit(1);
});
