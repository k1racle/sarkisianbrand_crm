DO $migration$
BEGIN
  IF current_user = 'postgres'
    AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sarkisian')
  THEN
    GRANT USAGE ON SCHEMA public TO sarkisian;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sarkisian;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sarkisian;

    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sarkisian;
    ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO sarkisian;
  END IF;
END;
$migration$;
