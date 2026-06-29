#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const OUTPUT_DIR = path.join(ROOT, 'webapp');
const STATIC_DIR = path.join(__dirname, 'webapp-static');

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/&[^;]+;/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function titleFromFilename(filename) {
  return filename
    .replace(/\.md$/i, '')
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function extractTitle(markdown) {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : null;
}

function walkMarkdownFiles(dir, base = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkMarkdownFiles(fullPath, base));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push({
        absolutePath: fullPath,
        relativePath: path.relative(base, fullPath).split(path.sep).join('/'),
      });
    }
  }

  return files;
}

function buildNavTree(docs) {
  const root = { name: 'root', children: new Map(), docs: [] };

  for (const doc of docs) {
    const parts = doc.relativePath.replace(/\.md$/i, '').split('/');
    let node = root;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!node.children.has(part)) {
        node.children.set(part, { name: part, children: new Map(), docs: [] });
      }
      node = node.children.get(part);
    }

    node.docs.push(doc);
  }

  return root;
}

function navNodeToJson(node) {
  return {
    name: node.name === 'root' ? null : titleFromFilename(node.name),
    slug: node.name === 'root' ? null : node.name,
    docs: node.docs.map((doc) => ({
      slug: doc.slug,
      title: doc.title,
      path: doc.relativePath,
    })),
    children: [...node.children.values()].map(navNodeToJson),
  };
}

marked.use({
  renderer: {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const id = slugify(text.replace(/<[^>]*>/g, ''));
      return `<h${depth} id="${id}">${text}</h${depth}>\n`;
    },
  },
});

marked.setOptions({
  gfm: true,
});

function buildDocs() {
  if (!fs.existsSync(DOCS_DIR)) {
    console.error(`Docs directory not found: ${DOCS_DIR}`);
    process.exit(1);
  }

  const markdownFiles = walkMarkdownFiles(DOCS_DIR);
  if (markdownFiles.length === 0) {
    console.warn('No markdown files found in docs/.');
  }

  const docs = markdownFiles.map(({ absolutePath, relativePath }) => {
    const raw = fs.readFileSync(absolutePath, 'utf8');
    const slug = relativePath.replace(/\.md$/i, '');
    const title = extractTitle(raw) || titleFromFilename(path.basename(relativePath));
    const markdown = raw.trim() ? raw : '_No content yet._';
    const html = marked.parse(markdown);

    return {
      slug,
      title,
      relativePath,
      html,
    };
  });

  const nav = navNodeToJson(buildNavTree(docs));
  const defaultSlug = docs[0]?.slug ?? null;

  return { docs, nav, defaultSlug };
}

function writeOutput({ docs, nav, defaultSlug }) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const file of ['styles.css', 'app.js']) {
    fs.copyFileSync(path.join(STATIC_DIR, file), path.join(OUTPUT_DIR, file));
  }

  const template = fs.readFileSync(path.join(STATIC_DIR, 'index.template.html'), 'utf8');
  const payload = JSON.stringify({ docs, nav, defaultSlug }).replace(/</g, '\\u003c');

  const html = template.replace('__DOCS_DATA__', payload);
  fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), html);

  console.log(`Built webapp with ${docs.length} document(s) -> ${OUTPUT_DIR}`);
  for (const doc of docs) {
    console.log(`  - ${doc.relativePath}`);
  }
}

const data = buildDocs();
writeOutput(data);
