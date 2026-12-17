-- 018_dedupe_seeded_defaults.sql
-- server.js seeded the six default pipeline stages with ON CONFLICT DO NOTHING,
-- but pipeline_stages had no unique key, so every server restart added six
-- more rows and the Sales Pipeline board showed repeated columns.
-- This keeps the oldest row for each stage name, moves any deals pointing at a
-- duplicate onto that row, deletes the duplicates and adds a unique index so
-- the seed can never duplicate again. Safe to re-run.

UPDATE pipeline_deals d
   SET stage_id = k.keep_id
  FROM (SELECT id, MIN(id) OVER (PARTITION BY name) AS keep_id FROM pipeline_stages) k
 WHERE d.stage_id = k.id
   AND k.id <> k.keep_id;

DELETE FROM pipeline_stages s
 USING (SELECT id, MIN(id) OVER (PARTITION BY name) AS keep_id FROM pipeline_stages) k
 WHERE s.id = k.id
   AND k.id <> k.keep_id;

CREATE UNIQUE INDEX IF NOT EXISTS pipeline_stages_name_key ON pipeline_stages (name);

-- The default lead scoring rules had the same problem: eight more rows on every
-- restart, and the scorer adds up every active rule, so each lead was scored
-- once per restart. Only exact copies of a rule are removed; any rule that was
-- edited by hand (different points, field or value) is kept.
UPDATE score_history h
   SET rule_id = k.keep_id
  FROM (SELECT id,
               MIN(id) OVER (PARTITION BY name, rule_type, field_name, operator,
                                          COALESCE(value, ''), points) AS keep_id
          FROM scoring_rules) k
 WHERE h.rule_id = k.id
   AND k.id <> k.keep_id;

DELETE FROM scoring_rules s
 USING (SELECT id,
               MIN(id) OVER (PARTITION BY name, rule_type, field_name, operator,
                                          COALESCE(value, ''), points) AS keep_id
          FROM scoring_rules) k
 WHERE s.id = k.id
   AND k.id <> k.keep_id;
