# Changes: what the Agent may change, and what it leaves behind

This section answers two of the four questions a Security reviewer asks, listed on [this folder's first page](README.md#the-four-questions), *what the Agent can run* and *what is logged*, for the three tools that change rows. It covers the Server's code as it stands. The Azure kit installs an earlier image, release 0.3.1, which has none of these tools and runs only at `read-only`. Reads through `query` are in [queries.md](queries.md), and what the Agent can see is in [visibility.md](visibility.md).

## In short

- A Deployment changes nothing unless the Operator raises its **Permission tier** above `read-only`, the default, **and** your Database administrator grants the Database account `INSERT`, `UPDATE` or `DELETE`. Each needs the other.
- At a tier that allows them, the Agent has three tools: `insert_rows` adds rows, `update_rows` changes the rows whose keys it gives, and `delete_rows` removes them. `query` never changes anything, at any tier.
- Each call changes **at most 100 rows**, of **one Visible table**, inside **one transaction**: every row is made, or none is.
- There is **no undo**, and **no approval step** in the Server. What the Agent sends within the tier and the grants is done. An AI tool may ask the Staff member first; the Server cannot make it.
- Every call leaves **one Audit record**, with the table, every column it names, and its values, each replaced by `<redacted>` while Redaction is on. On Cloudflare that holds only on **Workers Paid**: Workers Free allows about 10 ms of CPU a request, too little to record a change of many rows, so a change can be made and the Worker stopped before it is recorded. Check the plan on the [settings sheet](settings-sheet.md) before you approve a tier above `read-only`.

## The tiers

| tier | tools offered |
|---|---|
| `read-only`, the default | `list_tables`, `query` |
| `read-write` | those, and `insert_rows` and `update_rows` |
| `read-write-delete` | those, and `delete_rows` |
| `full` | the same as `read-write-delete` in this release |

The Operator sets the tier in `PERMISSION_TIER`, and it takes effect when the Deployment is deployed again. A tool the tier does not allow is not offered to the AI tool. A call that names it anyway is refused with "This Deployment does not allow changes of this kind.", leaves an Audit record, and sends nothing to the database.

The tier only allows. What can actually change is what the Database account is granted: a write the account has no grant for is refused by the database, as "The database refused this for lack of permission.", and changes nothing. A reviewer who wants only some tables to change has the Database administrator grant `INSERT`, `UPDATE` and `DELETE` on those tables alone. The [settings sheet](settings-sheet.md) gives the SQL that lists every table the account may change.

## What a change may name

- **Only Visible tables and columns,** the ones `list_tables` shows. A hidden table or column gets exactly the same refusal as one that does not exist, and it names neither.
- **A key for each row to update or delete.** It must be the table's primary key, every column of it, and every key column must be Visible. `list_tables` marks those columns `"key": true`. A table with no such key cannot be updated or deleted from, and the Agent is told "This table has no key the tool can use."
- **Values the database converts.** Each value is sent as a parameter, never written into the SQL. A number that JSON cannot carry exactly, a whole number past 9,007,199,254,740,991 or a fraction with more than 15 significant digits, is refused, and the Agent sends it as a string instead. A column of a type `query` cannot read cannot be written either.
- **Names up to 128 characters.**

## What can reach further than the Agent sees

The Server checks the names the Agent sends. The database then does what it was set up to do with the change, and that can reach tables the Agent cannot see:
- a **trigger** on a Visible table runs, with its owner's rights;
- a foreign key's **cascade** (`ON DELETE CASCADE`, `ON UPDATE CASCADE`) changes or deletes the rows that refer to the changed one, in whatever table they are;
- **defaults**, identity columns and sequences fill the columns the Agent leaves out. On PostgreSQL, a column filled from a sequence also needs `USAGE` on that sequence.

**A reviewer should review triggers and cascades on every table the account may change,** as part of the grants. An error from one of them, such as a constraint it breaks, reaches the Agent as one fixed sentence, "The database refused the change because it breaks a rule on the data.", which names no table, column or constraint.

## What the Agent is told

The answer gives counts, never values: `inserted`, or `updated` or `deleted` with `not_found`, the place in the list of each key that matched no row. It gives no row as it was before, and no key the database made. The Agent reads those, if it needs them, with `query`.

A change that fails rolls back whole, and the Agent gets the same fixed sentences as for a query.

## What a change's Audit record holds

In addition to what every Audit record holds (visibility.md):

| holds | never holds |
|---|---|
| the schema, the table and every column name the call gave | any row the database returned |
| each value, or `<redacted>` in its place while Redaction is on, the default | the database driver's error text |
| each Statement that ran: its SQL with `$1` or `@p1` where each value went, and the rows it changed | a value written into the SQL |
| the outcome: done (with the row count), refused (with its class), or database error (with its class) | |

A Statement of a change that rolled back is recorded with 0 rows, because it changed nothing. On MS SQL Server, a Statement's row count is its own rows only, not rows a trigger changed.

A record is at most 64 KiB. Past that, its longest strings are cut, values included, each marked `…[cut]`. If that is not enough, as with many rows of a wide table, the last rows or keys are left out whole and counted in one marker, `…[cut: N more]`. Either way the record says `shortened: true`, and its outcome and Statements stay. **On Azure, a record over about 16 KB arrives in Log Analytics as several rows** ([azure.md](azure.md) says what that means), and a change of many rows can make one, even with Redaction on.

## MS SQL Server

The Database account check, which refuses an account that holds anything beyond a listed set, follows the tier: `read-write` also allows `INSERT` and `UPDATE`, and `read-write-delete` and `full` also allow `DELETE`, on the same tables and schemas as `SELECT`. An account holding a grant beyond its tier is refused, and every question answers 503 until the grant or the tier changes, so the Operator raises the tier before the grants are made, and the Database administrator revokes them before the tier is lowered. [visibility.md](visibility.md) gives the whole list.

## What was tested

In the project's own tests, against PostgreSQL and MS SQL Server in containers, a tier run tries every tool at each of the four tiers, and requires that nothing above the tier is ever changed, and that `query` refuses every change. The visibility run, at each tier, requires that no change names a hidden object, including the error from a foreign key to a hidden table. The runs on the test Deployments are in [evidence.md](evidence.md).
