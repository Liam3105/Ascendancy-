import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

function configureDevelopmentCertificate() {
  if (process.env.NODE_EXTRA_CA_CERTS) {
    return;
  }

  const certificatePath = resolve(".ascendancy-local", "avg-root.pem");
  if (existsSync(certificatePath)) {
    process.env.NODE_EXTRA_CA_CERTS = certificatePath;
    console.log("Using the trusted local development certificate.");
  }
}

configureDevelopmentCertificate();

const nextCli = resolve("node_modules", "next", "dist", "bin", "next");
const next = spawn(
  process.execPath,
  [nextCli, "dev", "--turbopack", ...process.argv.slice(2)],
  {
    env: process.env,
    stdio: "inherit",
  },
);

next.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  }
  process.exit(code ?? 0);
});
