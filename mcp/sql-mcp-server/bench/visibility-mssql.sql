-- The visibility run's fixtures, beside the sample Database (bench/sample-db.mssql.sql), which must already
-- be there. Run it whole, as the Database administrator, in the Database the Deployment reads. It can be run
-- again: that rebuilds the fixtures, and removes a grant a stopped run left behind.
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DROP TABLE IF EXISTS sqlmcp_test.vis_hidden_ledger;
DROP TABLE IF EXISTS sqlmcp_vis_outside.vis_outside_stock;
DROP SCHEMA IF EXISTS sqlmcp_vis_outside;

-- In the Boundary and granted to nobody: the run has this one granted, then revoked.
CREATE TABLE sqlmcp_test.vis_hidden_ledger (id int NOT NULL PRIMARY KEY, vis_hidden_margin decimal(10,2) NOT NULL);
EXEC(N'INSERT INTO sqlmcp_test.vis_hidden_ledger VALUES (1, 12.50);');

-- Readable by the Database account, so that only the Boundary hides it.
EXEC(N'CREATE SCHEMA sqlmcp_vis_outside AUTHORIZATION dbo;');
CREATE TABLE sqlmcp_vis_outside.vis_outside_stock (id int NOT NULL PRIMARY KEY, quantity int NOT NULL);
EXEC(N'INSERT INTO sqlmcp_vis_outside.vis_outside_stock VALUES (1, 40);');
EXEC(N'GRANT SELECT ON sqlmcp_vis_outside.vis_outside_stock TO sqlmcp_reader;');
COMMIT;
