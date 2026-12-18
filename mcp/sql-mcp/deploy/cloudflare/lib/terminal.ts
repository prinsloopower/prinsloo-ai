import { createInterface } from "node:readline";
import { type Prompt, SetupStopped } from "./setup.js";

/**
 * One line from the terminal; a hidden prompt echoes nothing of what is typed. Ctrl-C, or the input
 * closing, stops setup with a message rather than leaving the question unanswered.
 */
export function terminalAsk(o: { /** The command as typed after `npm`, such as `run setup -- signin`. */ command: string; interrupted: string; onInterrupt?: () => void }): (p: Prompt) => Promise<string> {
  const tty = Boolean(process.stdin.isTTY);
  return (p) => {
    // Without a TTY (Git Bash's mintty, for one), the terminal itself echoes input, so nothing here can hide it.
    if (p.hidden && !tty) {
      throw new SetupStopped(
        `This terminal cannot hide what you type, and the next answer is a secret. ` +
          `Run the same command in PowerShell or Windows Terminal, or in Git Bash as: winpty npm.cmd ${o.command}`,
      );
    }
    const options = p.choices ? ` [${p.choices.join(" / ")}]` : "";
    const fallback = p.default ? ` (${p.default})` : "";
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
    if (p.hidden) {
      // readline has no option to hide input. Replacing its private echo, after the prompt is written,
      // is the usual way to do it in Node, and is deliberate here.
      const internal = rl as unknown as { _writeToOutput: (s: string) => void };
      const write = internal._writeToOutput.bind(rl);
      let prompted = false;
      internal._writeToOutput = (s) => {
        if (!prompted) write(s);
        prompted = true;
      };
    }
    return new Promise((resolve, reject) => {
      let answered = false;
      rl.on("SIGINT", () => {
        o.onInterrupt?.();
        rl.close();
      });
      rl.on("close", () => {
        if (!answered) reject(new SetupStopped(o.interrupted));
      });
      rl.question(`${p.text}${options}${fallback}: `, (answer) => {
        answered = true;
        rl.close();
        if (p.hidden) process.stdout.write("\n");
        resolve(answer.trim() || p.default || "");
      });
    });
  };
}
