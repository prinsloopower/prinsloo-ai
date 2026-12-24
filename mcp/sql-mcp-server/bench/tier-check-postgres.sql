-- The tier run's own table, in the test Database. Run as the Database administrator; running it again starts it afresh.
-- The run changes only this table. Its one seed row is the row every change above the tier is tried on.
-- Grants beyond SELECT are not made here: give the Database account INSERT and UPDATE on this table, and DELETE at read-write-delete,
-- as the operator guide's steps for raising the tier say.
DROP TABLE IF EXISTS sqlmcp_test.tier_check;
CREATE TABLE sqlmcp_test.tier_check (
  id integer PRIMARY KEY,
  note varchar(100),
  changed_on date
);
INSERT INTO sqlmcp_test.tier_check (id, note) VALUES (1, 'tier check seed row');
GRANT SELECT ON sqlmcp_test.tier_check TO sqlmcp_reader;
