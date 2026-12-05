-- Runs once, the first time the PostgreSQL volume is created.
-- Gives local/CI test runs a throwaway database separate from the application database.
CREATE DATABASE library_test;
GRANT ALL PRIVILEGES ON DATABASE library_test TO library;
