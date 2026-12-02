#!/usr/bin/env bash
set -euo pipefail

# 既存のdev DBを変更せず、同じイメージの一時コンテナ内だけで検証する。
repo_root=$(cd "$(dirname "$0")/../.." && pwd)
image_id=$(docker inspect --format '{{.Image}}' receipt-dev-db)
test_container=$(docker run -d --rm --network none -e POSTGRES_PASSWORD=receipt-test-only "$image_id")
cleanup() { docker rm -f "$test_container" >/dev/null 2>&1 || true; }
trap cleanup EXIT
for attempt in $(seq 1 30); do
  # 初期化中に一時起動するUnix socketではなく、本起動後のTCP待受を確認する。
  if docker exec "$test_container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  if [ "$attempt" -eq 30 ]; then echo 'test-db=not-ready' >&2; exit 1; fi
  sleep 1
done

docker cp "$repo_root/backend/prisma/migrations/20261202090000_db_managed_receipt_prompts/migration.sql" "$test_container:/tmp/migration.sql" >/dev/null
for db in receipt_success receipt_invalid; do
  docker exec "$test_container" createdb -U postgres "$db"
  docker exec -i "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d "$db" <<'SQL'
CREATE TABLE "FamilyGroup" (id SERIAL PRIMARY KEY);
CREATE TABLE "PromptTemplate" (
  id SERIAL PRIMARY KEY, "familyGroupId" INTEGER NOT NULL REFERENCES "FamilyGroup"(id),
  key TEXT NOT NULL, name TEXT NOT NULL DEFAULT 'default', description TEXT,
  "systemPrompt" TEXT NOT NULL, "domainHints" JSONB, "isActive" BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE "ApiUsageLog" (id SERIAL PRIMARY KEY);
INSERT INTO "FamilyGroup" (id) VALUES (1), (2);
INSERT INTO "PromptTemplate" ("familyGroupId",key,name,"systemPrompt","domainHints","isActive",version) VALUES
  (1,'RECEIPT_ANALYSIS','custom-one','CUSTOM_ONE','{"shop":"one"}',true,4),
  (2,'RECEIPT_ANALYSIS','custom-two','CUSTOM_TWO','{"shop":"two"}',true,2),
  (1,'RECEIPT_ANALYSIS','older','OLDER',NULL,false,1);
SQL
done

docker exec "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d receipt_success -f /tmp/migration.sql
docker exec -i "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d receipt_success <<'SQL'
DO $$ BEGIN
  IF (SELECT count(*) FROM "PromptTemplate" WHERE key='RECEIPT_ANALYSIS' AND "isActive") <> 2 THEN RAISE EXCEPTION 'active count'; END IF;
  IF (SELECT count(*) FROM "PromptTemplate" WHERE key='RECEIPT_ANALYSIS_REPAIR' AND "isActive") <> 2 THEN RAISE EXCEPTION 'repair count'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "PromptTemplate" WHERE "familyGroupId"=1 AND name='custom-one' AND NOT "isActive" AND "systemPrompt"='CUSTOM_ONE') THEN RAISE EXCEPTION 'original not preserved'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "PromptTemplate" WHERE "familyGroupId"=1 AND "isActive" AND key='RECEIPT_ANALYSIS' AND "systemPrompt" LIKE 'CUSTOM_ONE%' AND "domainHints"='{"shop":"one"}'::jsonb AND version=5) THEN RAISE EXCEPTION 'household customization lost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "PromptTemplate" WHERE "familyGroupId"=2 AND "isActive" AND key='RECEIPT_ANALYSIS' AND "systemPrompt" LIKE 'CUSTOM_TWO%' AND "domainHints"='{"shop":"two"}'::jsonb AND version=3) THEN RAISE EXCEPTION 'household separation lost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "PromptTemplate" WHERE name='older' AND "systemPrompt"='OLDER' AND NOT "isActive") THEN RAISE EXCEPTION 'older version changed'; END IF;
END $$;
BEGIN;
SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('prompt:1:RECEIPT_ANALYSIS'));
UPDATE "PromptTemplate" SET "isActive"=false WHERE "familyGroupId"=1 AND key='RECEIPT_ANALYSIS';
INSERT INTO "PromptTemplate" ("familyGroupId",key,name,"systemPrompt","isActive",version) VALUES (1,'RECEIPT_ANALYSIS','new','NEW',true,6);
ROLLBACK;
DO $$ BEGIN
  IF (SELECT count(*) FROM "PromptTemplate" WHERE "familyGroupId"=1 AND key='RECEIPT_ANALYSIS' AND "isActive") <> 1 THEN RAISE EXCEPTION 'activation rollback lost active version'; END IF;
  IF EXISTS (SELECT 1 FROM "PromptTemplate" WHERE name='new') THEN RAISE EXCEPTION 'activation rollback retained new version'; END IF;
END $$;
SQL

docker exec "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d receipt_invalid -c "UPDATE \"PromptTemplate\" SET \"isActive\"=true WHERE name='older'"
if docker exec "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d receipt_invalid -f /tmp/migration.sql >/dev/null 2>&1; then
  echo 'ambiguous-state=unexpected-success' >&2; exit 1
fi
docker exec -i "$test_container" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d receipt_invalid <<'SQL'
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='ApiUsageLog' AND column_name='repairPromptTemplateId') THEN RAISE EXCEPTION 'migration was not rolled back'; END IF;
  IF (SELECT count(*) FROM "PromptTemplate" WHERE "familyGroupId"=1 AND key='RECEIPT_ANALYSIS' AND "isActive") <> 2 THEN RAISE EXCEPTION 'original records changed'; END IF;
END $$;
SQL
echo 'prompt-migration-isolated-test=passed'
