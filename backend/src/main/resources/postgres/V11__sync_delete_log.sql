SET LOCAL lock_timeout = '5s';

CREATE TABLE zhiyu.sync_delete_log (
    event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_node varchar(20) NOT NULL CHECK (source_node IN ('office','home')),
    table_name varchar(63) NOT NULL,
    record_id varchar(64) NOT NULL,
    deleted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX idx_sync_delete_log_node_time ON zhiyu.sync_delete_log(source_node, deleted_at, event_id);
CREATE INDEX idx_sync_delete_log_record ON zhiyu.sync_delete_log(table_name, record_id);

CREATE FUNCTION zhiyu.fn_sync_delete_log() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    node text;
    pk text;
BEGIN
    IF current_setting('app.sync_replay', true) = 'on' THEN
        RETURN OLD;
    END IF;
    node := current_setting('app.sync_node', true);
    IF node IS NULL OR node NOT IN ('office','home') THEN
        RAISE EXCEPTION 'Missing or invalid app.sync_node: configure office or home on database % and reconnect', current_database();
    END IF;
    -- Read only the key, without serializing large text columns.
    CASE TG_ARGV[0]
        WHEN 'id' THEN pk := OLD.id::text;
        WHEN 'document_id' THEN pk := OLD.document_id::text;
        ELSE RAISE EXCEPTION 'Unsupported delete key on %', TG_TABLE_NAME;
    END CASE;
    INSERT INTO zhiyu.sync_delete_log(source_node, table_name, record_id)
    VALUES (node, TG_TABLE_NAME, pk);
    RETURN OLD;
END;
$$;

CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.topic
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.document
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.task
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.conversation
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.profile
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.review
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('document_id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.review_card
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.review_record
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.chat_session
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.chat_message
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');
CREATE TRIGGER sync_delete AFTER DELETE ON zhiyu.chat_citation
    FOR EACH ROW EXECUTE FUNCTION zhiyu.fn_sync_delete_log('id');

ALTER TABLE zhiyu.conversation ADD COLUMN IF NOT EXISTS update_time timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE FUNCTION zhiyu.touch_unlinked_conversation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.update_time := clock_timestamp();
    RETURN NEW;
END;
$$;
CREATE TRIGGER touch_unlinked BEFORE UPDATE OF document_id ON zhiyu.conversation
    FOR EACH ROW WHEN (OLD.document_id IS NOT NULL AND NEW.document_id IS NULL)
    EXECUTE FUNCTION zhiyu.touch_unlinked_conversation();
