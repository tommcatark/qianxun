\set ON_ERROR_STOP on
SET search_path=zhiyu,public;
SET plpgsql.check_asserts=on;
DO $$ BEGIN
 ASSERT current_database()='sync_qa' AND NOT EXISTS(TABLE sync_delete_log);
 ASSERT (SELECT count(*) FROM pg_trigger WHERE tgname='sync_delete')=11;
END $$;
INSERT INTO task(id,title,planned_on,minutes) SELECT n,'test',current_date,10 FROM generate_series(101,112) n;
UPDATE task SET title='new';
DO $$ BEGIN
 ASSERT NOT EXISTS(TABLE sync_delete_log);
 BEGIN
  DELETE FROM task WHERE id=101;
  ASSERT false;
 EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM LIKE '%app.sync_node%'; END;
 PERFORM set_config('app.sync_node','bad',true);
 BEGIN
  DELETE FROM task WHERE id=101;
  ASSERT false;
 EXCEPTION WHEN raise_exception THEN ASSERT SQLERRM LIKE '%app.sync_node%'; END;
 ASSERT (SELECT count(*) FROM task)=12;
END $$;
\ir ../tools/sync/office.sql
\connect -
SET search_path=zhiyu,public;
SET plpgsql.check_asserts=on;
BEGIN;
DELETE FROM task WHERE id=101;
DO $$ BEGIN ASSERT (SELECT count(*) FROM sync_delete_log)=1; END $$;
ROLLBACK;
DO $$ BEGIN ASSERT EXISTS(SELECT FROM task WHERE id=101) AND NOT EXISTS(TABLE sync_delete_log); END $$;
ALTER TABLE sync_delete_log ADD CONSTRAINT simulate_failure CHECK(false);
DO $$ BEGIN
 BEGIN DELETE FROM task WHERE id=101; ASSERT false;
 EXCEPTION WHEN check_violation THEN ASSERT SQLERRM LIKE '%simulate_failure%'; END;
 ASSERT EXISTS(SELECT FROM task WHERE id=101);
END $$;
ALTER TABLE sync_delete_log DROP CONSTRAINT simulate_failure;
DELETE FROM task WHERE id=101;
DELETE FROM task WHERE id=101;
DO $$ BEGIN ASSERT (SELECT count(*) FROM sync_delete_log WHERE source_node='office' AND record_id='101')=1; END $$;
DELETE FROM task WHERE id BETWEEN 102 AND 111;
CREATE TEMP TABLE task_tmp AS TABLE task;
DELETE FROM task_tmp;
DO $$ BEGIN ASSERT (SELECT count(*) FROM sync_delete_log)=11; END $$;
INSERT INTO document(id,topic_id,title,title_key,summary,body,advice,minutes,score)
 SELECT n,1,'doc'||n,'key'||n,'s','b','a',1,50 FROM generate_series(61,62)n;
INSERT INTO task(title,document_id,planned_on,minutes) VALUES('a',61,current_date,1),('b',62,current_date,1);
INSERT INTO review(document_id,question,due_on) VALUES(61,'q',current_date),(62,'q',current_date);
INSERT INTO conversation(question,answer,source,document_id,update_time) VALUES('q','a','s',61,'2000-01-01');
DELETE FROM document WHERE id=61;
DO $$ BEGIN
 ASSERT (SELECT count(*) FROM sync_delete_log)=13;
 ASSERT EXISTS(SELECT FROM review WHERE document_id=61);
 ASSERT NOT EXISTS(SELECT FROM task WHERE document_id=61);
END $$;
DELETE FROM review WHERE document_id=61;
DO $$ BEGIN
 ASSERT (SELECT count(*) FROM sync_delete_log)=14;
 ASSERT EXISTS(SELECT FROM sync_delete_log WHERE table_name='review' AND record_id='61');
 ASSERT EXISTS(SELECT FROM conversation WHERE document_id IS NULL AND update_time>'2001-01-01');
END $$;
BEGIN;
SET LOCAL app.sync_replay='on';
DELETE FROM document WHERE id=62;
COMMIT;
DO $$ BEGIN
 ASSERT NOT EXISTS(SELECT FROM task WHERE document_id=62);
 ASSERT (SELECT count(*) FROM sync_delete_log)=14;
END $$;
DELETE FROM task WHERE id=112;
DO $$ BEGIN ASSERT (SELECT count(*) FROM sync_delete_log)=15; END $$;
\ir ../tools/sync/home.sql
\connect -
SET search_path=zhiyu,public;
SET plpgsql.check_asserts=on;
INSERT INTO chat_session(id,title,scope) VALUES('12345678-abcd-1234-abcd-123456789012','test','ALL');
DELETE FROM chat_session;
DO $$ BEGIN
 ASSERT EXISTS(SELECT FROM sync_delete_log WHERE source_node='home' AND table_name='chat_session' AND record_id='12345678-abcd-1234-abcd-123456789012');
 ASSERT (SELECT count(DISTINCT event_id) FROM sync_delete_log)=16;
END $$;
\ir ../tools/sync/disable.sql
\echo PASS
