// Nightly backup at 01:00 UTC (03:00 in Sofia in winter, 04:00 in summer). See shared/backup.mts.
import type { Config } from "@netlify/functions";
import { runBackup } from "../shared/backup.mts";

export default async () => {
  const r = await runBackup();
  console.log(`backup ${r.date}: ${r.nProj} projects, ${r.size} bytes, removed ${r.removed.length} old`);
};

export const config: Config = { schedule: "0 1 * * *" };
