const fs = require("node:fs");
const path = require("node:path");
const { name, repository } = require("../package.json");
const { description } = require("../context7.json");

process.chdir(path.resolve(__dirname, ".."));
const skill = ".agents/skills/" + name;
if (process.argv.includes("--pack")) {
  // Keep the source discoverable on GitHub and expose it to skills sync in npm.
  for (const file of ["SKILL.md", "references/compatibility.md", "references/performance.md", "references/verification.md"]) {
    const dest = path.join("dist/skills", name, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(skill, file), dest);
  }
  return;
}

const base = repository.baseUrl + "/blob/master/";
const raw = base.replace("github.com", "raw.githubusercontent.com").replace("/blob/", "/");
// Docs7 renders both the shared Markdown guides and site-only MDX pages.
const pages = require("../docs/docs.json").navigation.groups.flatMap(group => group.pages);
const sources = fs.readdirSync("docs").filter(file => /\.mdx?$/.test(file));
if (new Set(pages).size !== pages.length || sources.length !== pages.length ||
    pages.some(page => !sources.includes(page + ".md") && !sources.includes(page + ".mdx"))) {
  throw new Error("List each guide exactly once in docs/docs.json");
}
const docs = pages.map(page => "docs/" + page + ".md").filter(file => fs.existsSync(file));
const header = "# " + name + "\n\n> " + description + "\n";
const index = [header, "## Documentation\n"];
const full = [header];
for (const file of docs) {
  const body = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")
    .replace(/^---\ntitle: (.+)\n---\n/, "# $1\n").trim();
  const title = body.split("\n")[0].replace(/^# /, "");
  index.push("- [" + title + "](" + raw + file + ")");
  // Resolve document-relative links before combining the individual guides.
  full.push(body.replace(/\]\((?!https?:)([^)]+)\)/g, (_, link) =>
    "](" + new URL(link, base + file).href + ")"));
}
index.push("\n## Optional\n", "- [Complete documentation](" + raw + "llms-full.txt)",
  "- [Agent skill](" + raw + skill + "/SKILL.md)", "- [npm](https://www.npmjs.com/package/" + name + ")");

for (const [file, content] of [["llms.txt", index.join("\n")], ["llms-full.txt", full.join("\n\n")]]) {
  const text = content + "\n";
  if (process.argv.includes("--check")) {
    if (fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") !== text)
      throw new Error("Run npm run docs:agents to update " + file);
  } else {
    fs.writeFileSync(file, text);
  }
}
