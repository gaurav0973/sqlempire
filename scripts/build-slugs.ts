/**
 * Writes content/generated/slugs.json: the problem and lesson slugs (and each lesson's task count) that
 * the progress API accepts. The API imports this file, so it never reads the content folder at request
 * time. A test fails if the committed file is out of date.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeKnownSlugs } from "../content/slugs";

const known = computeKnownSlugs();
writeFileSync(
  join(process.cwd(), "content", "generated", "slugs.json"),
  JSON.stringify(known, null, 2) + "\n",
);
console.log(
  `✓ known slugs: ${known.problems.length} problems, ${Object.keys(known.lessons).length} lessons`,
);
