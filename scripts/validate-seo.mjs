import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const notes = [];

const walk = (dir, out = []) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
};

const htmlFiles = walk(root).filter((file) => file.endsWith(".html"));
const rel = (file) => path.relative(root, file).replaceAll("\\", "/");

const publicPath = (file) => {
  const name = rel(file);
  if (name === "index.html") return "/";
  if (name.endsWith("/index.html")) return `/${name.slice(0, -"index.html".length)}`;
  return `/${name}`;
};

const resolveHref = (fromFile, href) => {
  const clean = href.split("#")[0].split("?")[0];
  if (!clean) return null;
  if (clean.startsWith("/")) return path.normalize(path.join(root, clean));
  return path.normalize(path.join(path.dirname(fromFile), clean));
};

const exists = (target) => {
  if (!target) return true;
  if (fs.existsSync(target) || fs.existsSync(path.join(target, "index.html")) || fs.existsSync(`${target}.html`)) return true;
  return false;
};

const descriptions = new Map();
const linked = new Set(["/"]);
const titles = [];

const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
for (const loc of locs) {
  if (!loc.startsWith("https://communityarts.org.uk/")) errors.push(`sitemap host: ${loc}`);
  if (loc.includes("www.")) errors.push(`sitemap www: ${loc}`);
  const urlPath = loc.slice("https://communityarts.org.uk".length) || "/";
  const file = urlPath.endsWith("/")
    ? path.join(root, urlPath.slice(1), "index.html")
    : path.join(root, urlPath.slice(1));
  if (!fs.existsSync(file)) errors.push(`sitemap missing file: ${loc}`);
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const name = rel(file);
  const noindex = /name="robots"[^>]*content="[^"]*noindex|content="[^"]*noindex[^"]*"[^>]*name="robots"/i.test(html);
  const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (html.includes("www.communityarts.org.uk")) errors.push(`${name}: www host`);
  if (/<a\b[^>]*>\s*<a\b/i.test(html)) errors.push(`${name}: nested anchor`);
  if (/"@type"\s*:\s*"Event"/.test(html)) errors.push(`${name}: Event structured data`);

  for (const script of scripts) {
    let data;
    try {
      data = JSON.parse(script[1].trim());
    } catch (error) {
      errors.push(`${name}: JSON.parse ${error.message}`);
      continue;
    }
    if (JSON.stringify(data).includes("www.communityarts.org.uk")) errors.push(`${name}: www in JSON-LD`);
    const nodes = Array.isArray(data["@graph"]) ? data["@graph"] : [data];
    const postings = nodes.filter((node) => node?.["@type"] === "BlogPosting");
    if (postings.length > 1) errors.push(`${name}: ${postings.length} BlogPosting nodes`);
    if (postings.length === 1) {
      const types = nodes.map((node) => node["@type"]);
      if (nodes.length !== 2 || types[0] !== "BlogPosting" || types[1] !== "BreadcrumbList") {
        errors.push(`${name}: graph is ${types.join(", ")}`);
      }
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      if (canonical !== postings[0].url) errors.push(`${name}: canonical does not match JSON-LD url`);
      if (!noindex && canonical && !locs.includes(canonical)) errors.push(`${name}: canonical missing from sitemap`);
    }
  }

  const bodies = [...html.matchAll(/<div class="(?:prose|dj-prose)"[^>]*>([\s\S]*?)<\/div>\s*(?:<div id="entry-media"|<nav class=")/g)];
  for (const body of bodies) {
    if (/<h1\b/i.test(body[1])) errors.push(`${name}: secondary h1 in article body`);
  }

  for (const image of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\balt=/.test(image[0])) errors.push(`${name}: image missing alt attribute`);
  }

  for (const href of html.matchAll(/\shref="([^"]+)"/g)) {
    const value = href[1];
    if (/^(?:mailto:|tel:|javascript:|#)/.test(value)) continue;
    if (/^https?:\/\//.test(value)) {
      if (value.includes("www.communityarts.org.uk")) errors.push(`${name}: www link ${value}`);
      continue;
    }
    const target = resolveHref(file, value);
    if (!exists(target)) errors.push(`${name}: broken link ${value}`);
    const clean = value.split("#")[0].split("?")[0];
    if (!clean) continue;
    const absolute = clean.startsWith("/")
      ? clean
      : path.posix.join(`/${path.dirname(name).replaceAll("\\", "/")}`, clean).replace(/\/index\.html$/, "/");
    const normalised = path.posix.normalize(absolute).replace(/\/index\.html$/, "/");
    linked.add(normalised.endsWith("/") || normalised === "/" ? normalised : normalised);
    if (fs.existsSync(path.join(root, normalised.replace(/^\//, ""), "index.html"))) {
      linked.add(normalised.endsWith("/") ? normalised : `${normalised}/`);
    }
  }

  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || publicPath(file);
  if (description && !noindex) {
    const pages = descriptions.get(description) || [];
    pages.push(name);
    descriptions.set(description, pages);
  }

  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] || "";
  if (!noindex && title.length > 70) titles.push(`${title.length}  ${title}`);
}

for (const [description, pages] of descriptions) {
  if (pages.length > 1) notes.push(`duplicate description (${pages.length}): ${pages.join(", ")}`);
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const noindex = /noindex/i.test(html.match(/<meta name="robots"[^>]*>/)?.[0] || "");
  if (noindex) continue;
  const page = publicPath(file);
  const variants = new Set([page, page.endsWith("/") ? page.slice(0, -1) : `${page}/`, `/${rel(file)}`]);
  if (![...variants].some((item) => linked.has(item))) notes.push(`no internal link to ${page}`);
}

const tower = fs.readFileSync(path.join(root, "tower", "index.html"), "utf8");
if (!/name="robots" content="noindex"/i.test(tower)) errors.push("tower/index.html is indexable");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
if (!home.includes("id=\"tower-participation\"")) errors.push("homepage has no crawlable Tower description");
if (locs.some((loc) => loc.includes("/tower/"))) errors.push("sitemap includes the embedded Tower page");

if (errors.length) {
  console.error(errors.map((item) => `ERROR ${item}`).join("\n"));
  if (notes.length) console.error(notes.map((item) => `NOTE ${item}`).join("\n"));
  process.exit(1);
}

console.log(`SEO validation passed (${htmlFiles.length} HTML files, ${locs.length} sitemap URLs).`);
if (titles.length) console.log(["Document titles over 70 characters, left unchanged:", ...titles].join("\n"));
if (notes.length) console.log(notes.map((item) => `NOTE ${item}`).join("\n"));
