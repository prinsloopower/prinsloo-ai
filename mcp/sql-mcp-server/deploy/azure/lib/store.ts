import { type Files, SetupStopped } from "./deps.js";
import type { ValueName } from "./values.js";

/** What setup keeps between runs, in `<app name>.setup.json`. It never holds a secret. */
export type Saved = {
  values: Partial<Record<ValueName, string>>;
  /** When this Deployment was last chosen with `set app-name`: the forms work on the latest. */
  chosenAt: number;
  /** The latest plan, not yet approved. */
  plan?: PlanRecord;
  /** The plan `apply` was told to run, until it finishes. */
  approved?: PlanRecord;
  /** The latest list of what `remove` would delete, and whether it was told to. */
  removal?: RemovalRecord;
  /** A firewall rule this computer opened and has not yet removed. */
  openRule?: { subscription: string; group: string; server: string; name: string };
  /** The Entra registration setup made. */
  registration?: { id: string; clientId: string };
};

export type PlanRecord = {
  code: string;
  /** New for each plan, so a code never comes back. */
  random: string;
  /** A digest of what the Deployment will be. */
  target: string;
  /** Whether setup could read the Database when it made the plan. */
  databaseRead: boolean;
};

/** A removal's code is a digest of the list it showed, so it has no target of its own. */
export type RemovalRecord = Omit<PlanRecord, "target"> & { approved?: boolean };

export const setupPath = (app: string) => `${app}.setup.json`;
export const basePath = (app: string) => `${app}.base.bicepparam`;
export const appPath = (app: string) => `${app}.app.bicepparam`;
const SETUP_FILE = /^([a-z0-9-]+)\.setup\.json$/;

export class Store {
  constructor(private readonly files: Files) {}

  read(app: string): Saved | undefined {
    const text = this.files.read(setupPath(app));
    if (text === undefined) return undefined;
    try {
      const saved = JSON.parse(text) as Saved;
      if (saved.values && typeof saved.values === "object") return saved;
    } catch {
      // Falls through to the one message for a file that cannot be used.
    }
    throw new SetupStopped(`${setupPath(app)} cannot be read. Delete it and give the values again: setup finds what it has already made in Azure by its tag.`);
  }

  /** Reads the file again before each change, because another run of setup may have written to it. */
  update(app: string, change: (saved: Saved) => void): Saved {
    const saved = this.read(app) ?? { values: {}, chosenAt: 0 };
    change(saved);
    this.files.write(setupPath(app), `${JSON.stringify(saved, null, 2)}\n`);
    return saved;
  }

  /** The app name of the Deployment the forms work on: the one chosen last. */
  current(): string | undefined {
    const apps = this.files.list().flatMap((f) => SETUP_FILE.exec(f)?.[1] ?? []);
    return apps.map((app) => ({ app, at: this.read(app)!.chosenAt })).sort((a, b) => b.at - a.at)[0]?.app;
  }

  require(): { app: string; saved: Saved } {
    const app = this.current();
    if (!app) throw new SetupStopped("No Deployment is chosen yet. Give its name first: npm run setup:azure -- set app-name <name>");
    return { app, saved: this.read(app)! };
  }

  /**
   * Chooses a Deployment by name. A name that is new takes over the values given so far, unless they
   * belong to a Deployment whose plan was already run.
   */
  choose(app: string, now: number): void {
    const before = this.current();
    const saved = before ? this.read(before)! : undefined;
    const renames = before !== undefined && before !== app && !this.read(app) && !saved!.approved && !saved!.registration && this.files.read(basePath(before)) === undefined;
    this.update(app, (s) => {
      if (renames) s.values = { ...saved!.values };
      s.values["app-name"] = app;
      s.chosenAt = now;
      if (before !== app) delete s.plan;
    });
    if (renames) this.files.remove(setupPath(before));
  }
}
