-- Keep previously unassessed material distinct from new documents.
ALTER TABLE zhiyu.document ALTER COLUMN mastery SET DEFAULT 0;
