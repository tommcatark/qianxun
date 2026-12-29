DO $$ BEGIN
    EXECUTE format('ALTER DATABASE %I SET app.sync_node = %L', current_database(), 'office');
END $$;
