-- The visibility run's fixtures, beside the sample Database (bench/sample-db.sql), which must already be
-- there. Run it as postgres, in the Database the Deployment reads. It can be run again: that rebuilds the
-- fixtures, and removes a grant a stopped run left behind.
BEGIN;
DROP TABLE IF EXISTS sqlmcp_test.vis_hidden_ledger;
DROP SCHEMA IF EXISTS sqlmcp_vis_outside CASCADE;

-- In the Boundary and granted to nobody: the run has this one granted, then revoked.
CREATE TABLE sqlmcp_test.vis_hidden_ledger (id int PRIMARY KEY, vis_hidden_margin numeric(10,2) NOT NULL);
INSERT INTO sqlmcp_test.vis_hidden_ledger VALUES (1, 12.50);

-- Readable by the Database account, USAGE included, so that only the Boundary hides it.
CREATE SCHEMA sqlmcp_vis_outside AUTHORIZATION postgres;
CREATE TABLE sqlmcp_vis_outside.vis_outside_stock (id int PRIMARY KEY, quantity int NOT NULL);
INSERT INTO sqlmcp_vis_outside.vis_outside_stock VALUES (1, 40);
GRANT USAGE ON SCHEMA sqlmcp_vis_outside TO sqlmcp_reader;
GRANT SELECT ON sqlmcp_vis_outside.vis_outside_stock TO sqlmcp_reader;
COMMIT;
