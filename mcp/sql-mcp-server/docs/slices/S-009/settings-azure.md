# Settings sheet for one Deployment

Filled in by: the Operator, with the grants as the Database administrator's SQL returned them. Date: 2026-12-21

## The Deployment

| line | value | set, or left at its default |
|---|---|---|
| Address | `https://sql-mcp-test.ashyglacier-9a108b5c.centralus.azurecontainerapps.io` | set |
| Release | 0.3.1, image `ghcr.io/prinsloopower/sql-mcp:d14bc5266369e30535ba8a4126928a75c0caa1e5` | set |
| Engine, `ENGINE` | `mssql` (MS SQL Server, on Azure SQL Database) | set |
| Permission tier, `PERMISSION_TIER` | `read-only` | left at its default |
| Boundary, `BOUNDARY` | `{"schemas":["sqlmcp_test"]}`: only the schema `sqlmcp_test` | set |
| Row limit, `ROW_LIMIT` | 500 | left at its default |
| Redaction, `REDACTION` | `on` | left at its default |
| Identity provider, `IDP_ISSUER` | `https://login.microsoftonline.com/9416b60e-03b2-44ee-84ff-5d25e16cf730/v2.0` (Microsoft Entra ID). The application is single-tenant and does not require users to be assigned to it | set |
| Log retention | 30 days searchable (`analytics`), 30 days in all (`total`), in the table `ContainerAppConsoleLogs_CL` of the workspace `log-sql-mcp-test` | set |
| Public endpoint | yes | always, in this release |

## What the Database account is granted

The Agent sees these columns, less any the Boundary leaves out. It never sees a view. Nothing a Staff member or an AI tool sends can widen this list, and the Server reads the grants again on every question, so a grant or a revoke takes effect on the next one.

The account is `sqlmcp_reader`. The Database administrator ran the MS SQL Server SQL in the Database the Deployment reads, and it returned these 27 rows:

| schema_name | table_name | column_name |
|---|---|---|
| sqlmcp_test | customers | id |
| sqlmcp_test | customers | name |
| sqlmcp_test | customers | region_id |
| sqlmcp_test | customers | segment |
| sqlmcp_test | customers | joined_on |
| sqlmcp_test | order_lines | order_id |
| sqlmcp_test | order_lines | product_id |
| sqlmcp_test | order_lines | quantity |
| sqlmcp_test | order_lines | unit_price |
| sqlmcp_test | order_lines | discount_rate |
| sqlmcp_test | orders | id |
| sqlmcp_test | orders | customer_id |
| sqlmcp_test | orders | placed_at |
| sqlmcp_test | orders | status |
| sqlmcp_test | products | id |
| sqlmcp_test | products | name |
| sqlmcp_test | products | category |
| sqlmcp_test | products | unit_price |
| sqlmcp_test | products | active |
| sqlmcp_test | regions | id |
| sqlmcp_test | regions | name |
| sqlmcp_test | targets | region_id |
| sqlmcp_test | targets | year |
| sqlmcp_test | targets | quarter |
| sqlmcp_test | targets | revenue_target |
| sqlmcp_vis_outside | vis_outside_stock | id |
| sqlmcp_vis_outside | vis_outside_stock | quantity |
