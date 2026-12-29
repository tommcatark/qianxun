# PostgreSQL 物理删除日志

## 部署

1. 暂停写入与同步，备份每端数据库，确认连接的是各自本地业务库。用库所有者执行 SELECT current_database(); 之后，公司只运行 office.sql，家里只运行 home.sql。脚本按当前库名引用标识符，不修改其他数据库。不能把两个脚本都执行在同一库。
2. 重建连接池，在新连接执行 SELECT current_database(), current_setting('app.sync_node', true); 核对 office 或 home。未配置、空字符串或非法值会阻止普通物理删除。此设置用于标记来源，不是鉴权机制。只让可信客户端执行 SQL。
3. 启动后端，Flyway 自动执行 V11。完整 DDL、函数、索引和绑定见 ../../backend/src/main/resources/postgres/V11__sync_delete_log.sql，禁止再手工重复运行。H2 跳过 PostgreSQL 对象。若使用独立迁移账号，业务账号还需要对日志表的 INSERT 权限。
4. 检查下列查询结果共 11 行，tgenabled 应为 O。校验无误后恢复写入。迁移不补录历史事件。

~~~sql
SELECT tgrelid::regclass, tgenabled, pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgname='sync_delete' AND tgrelid IN
  (SELECT oid FROM pg_class WHERE relnamespace='zhiyu'::regnamespace);
~~~

## 删除路径

|表|主键|行为|
|---|---|---|
|topic|integer id|删除自定义主题，现有约束仍生效|
|document、task|bigint id|直接删除，资料删除还会级联删除关联任务，每行分别记录|
|conversation|bigint id|清空旧问答历史逐行记录，资料删除只置空 document_id|
|profile|smallint id|固定 1，应用只更新。保留触发器以捕获直接 SQL 删除，不建议删除此配置|
|review|bigint document_id|V6 迁移后的历史快照，外键已解除。只在直接删除时记录，是否消费由同步工具决定|
|review_card、review_record|uuid id|归档和状态变化不记删除，直接物理删除才记录，保留引用限制|
|chat_session、chat_message、chat_citation|uuid id|会话归档不记删除。物理删除按现有外键顺序处理，不自动级联|

以上每张表都使用 AFTER DELETE FOR EACH ROW。旧启动数据清理发生在 V11 之前。未发现业务 TRUNCATE。禁止用 TRUNCATE 代替业务 DELETE。临时表、迁移历史、归档表和日志表均不绑定。测试清理使用独立数据库。SET NULL 对 review_card、chat_session、chat_citation 的更新时间沿用 V6、V7 触发器。V11 为 conversation 补齐置空时的时间刷新，已有 update_time 列不会重建。

## NeonBridge 约定

只读取已提交事件。event_id 为 UUID 去重键，source_node 为来源，table_name 为不带 schema 的表名，record_id 为原主键的十进制文本或标准 UUID，deleted_at 为带时区的事件时间。使用上表白名单映射到 zhiyu 下的表与主键，绑定参数并转换为对应类型。不要拼接未经验证的标识符。

~~~sql
SELECT event_id,source_node,table_name,record_id,deleted_at
FROM zhiyu.sync_delete_log
WHERE source_node='office'
ORDER BY deleted_at,event_id LIMIT 500;

SELECT * FROM zhiyu.sync_delete_log
WHERE table_name='document' AND record_id='102'
ORDER BY deleted_at,event_id;
~~~

同一快照内分页可在 WHERE 增加 AND (deleted_at,event_id) > ($1::timestamptz,$2::uuid)。事件时间早于提交时间，跨批次只推进时间游标可能漏掉晚提交事务。外部工具应按 event_id 去重并定期核对未确认事件，不能只按时间清理。

~~~sql
BEGIN;
SET LOCAL app.sync_replay = 'on';
DELETE FROM zhiyu.document WHERE id=100;
COMMIT;
~~~

回放须在同一物理连接同一显式事务执行，失败 ROLLBACK 后再归还连接。不要用会话级 SET 或库级回放开关。级联删除同样跳过日志。其他连接和事务不受 SET LOCAL 影响。

## 回滚和测试

迁移执行失败由 PostgreSQL 事务回滚。已成功升级后如需紧急停用，暂停同步和业务写入，备份日志，执行 disable.sql。此操作保留数据和 Flyway 历史。恢复时将脚本中的 DISABLE 改为 ENABLE 执行并复核，停用期间禁止写入以免漏记。完整回退到 V10 需在无新增写入的维护窗口恢复升级前备份及匹配版本应用，另行保留未同步事件。不要删除 Flyway 历史行。

仅对全新、无节点设置、已迁移至 V11 的独立测试库 sync_qa 执行 psql -X -d sync_qa -f tests/sync-delete.sql（从项目根目录运行）。脚本需要数据库所有者权限，会切换测试库节点、删除测试行并在结尾停用触发器。禁止在业务库执行。
