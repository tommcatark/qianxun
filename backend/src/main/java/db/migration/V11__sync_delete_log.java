package db.migration;

import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

public class V11__sync_delete_log extends BaseJavaMigration {
    private String script() {
        try (var in = getClass().getResourceAsStream("/postgres/V11__sync_delete_log.sql")) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8).replace("\r\n", "\n");
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    @Override public Integer getChecksum() {
        var crc = new CRC32();
        crc.update(script().getBytes(StandardCharsets.UTF_8));
        return (int) crc.getValue();
    }

    @Override public void migrate(Context ctx) throws Exception {
        var db = ctx.getConnection();
        if (!"PostgreSQL".equals(db.getMetaData().getDatabaseProductName())) return;
        try (var stmt = db.createStatement()) {
            stmt.execute(script());
        }
    }
}
