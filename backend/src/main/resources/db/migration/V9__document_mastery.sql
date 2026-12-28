-- NULL means not assessed. The original score is only used for topic recommendations.
ALTER TABLE zhiyu.document ADD COLUMN mastery INTEGER
    CONSTRAINT document_mastery_level CHECK (mastery IN (0, 25, 50, 75, 100));
