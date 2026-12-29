-- Emergency pause only. Retain all logs, timestamps and Flyway history.
BEGIN;
ALTER TABLE zhiyu.topic DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.document DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.task DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.conversation DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.profile DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.review DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.review_card DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.review_record DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.chat_session DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.chat_message DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.chat_citation DISABLE TRIGGER sync_delete;
ALTER TABLE zhiyu.conversation DISABLE TRIGGER touch_unlinked;
COMMIT;
