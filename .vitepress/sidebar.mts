// docs/.vitepress/sidebar.mts
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DefaultTheme } from "vitepress";

type SidebarItem = DefaultTheme.SidebarItem;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// ========= 仅新增：统一配置 =========
const DOC_CONFIGS = {
    base: {
        contentRoot: path.resolve(__dirname, "../docs/base"),
        basePrefix: "/kaogong-doc/base",
    },
    whis: {
        contentRoot: path.resolve(__dirname, "../docs/whis"),
        basePrefix: "/kaogong-doc/whis",
    },
    pis: {
        contentRoot: path.resolve(__dirname, "../docs/pis"),
        basePrefix: "/kaogong-doc/pis",
    },
} as const;

const IGNORE_DIRS = new Set<string>([
    ".vitepress",
    "public",
    "node_modules",
    "images",
]);

// 忽略的文件（README、LICENSE，以及我们自动生成的目录页本身）
const IGNORE_FILES = new Set<string>(["README.md", "LICENSE.md", "目录.md"]);

// 自动生成的“全部目录”页
const INDEX_FILE = "目录.md";
const INDEX_LINK = "/目录";

function getTitle(filePath: string, fallback: string): string {
    try {
        const content = fs.readFileSync(filePath, "utf-8");
        const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        if (match) {
            const titleMatch = match[1].match(/^title:\s*(.+)$/m);
            if (titleMatch) {
                return titleMatch[1].trim().replace(/^['"]|['"]$/g, "");
            }
        }
    } catch { }
    return fallback;
}
function toUrl(
    fullPath: string,
    isIndex: boolean,
    contentRootPath: string,
): string {
    // 相对 contentRoot 的路径，如 "常识/人体/人体健康.md"
    let rel = path.relative(contentRootPath, fullPath).replace(/\\/g, "/");

    // 保险：万一 contentRoot 算错，把可能出现的 docs/ 前缀剥掉
    rel = rel.replace(/^docs\//, "");

    if (isIndex) {
        const dir = path.dirname(rel);
        return dir === "." ? "/" : `/${dir}/`;
    }
    return `/${rel.replace(/\.md$/, "")}`;
}
function buildItems(
    dir: string,
    extraIgnore: string[] = [],
    root: string = DOC_CONFIGS.base.contentRoot,
): SidebarItem[] {
    const ignoreFiles = new Set([...IGNORE_FILES, ...extraIgnore]);
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const dirs: fs.Dirent[] = [];
    const files: fs.Dirent[] = [];
    let indexFile: fs.Dirent | null = null;

    for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;

        if (entry.isDirectory()) {
            if (IGNORE_DIRS.has(entry.name)) continue;
            dirs.push(entry);
        } else if (entry.isFile() && entry.name.endsWith(".md")) {
            if (ignoreFiles.has(entry.name)) continue;
            if (entry.name === "index.md") {
                indexFile = entry;
            } else {
                files.push(entry);
            }
        }
    }

    dirs.sort((a, b) => a.name.localeCompare(b.name, "zh"));
    files.sort((a, b) => a.name.localeCompare(b.name, "zh"));

    const items: SidebarItem[] = [];

    // 1. index.md 最先
    if (indexFile) {
        const fullPath = path.join(dir, indexFile.name);
        const link = toUrl(fullPath, true, root);
        const text = getTitle(fullPath, "概述");
        items.push({ text, link });
    }

    // 2. 子目录
    for (const d of dirs) {
        const children = buildItems(path.join(dir, d.name), [], root);
        if (children.length > 0) {
            items.push({ text: d.name, collapsed: true, items: children });
        }
    }

    // 3. 普通文件
    for (const f of files) {
        const fullPath = path.join(dir, f.name);
        const link = toUrl(fullPath, false, root);
        const fallbackText = f.name.replace(/\.md$/, "");
        const text = getTitle(fullPath, fallbackText);
        items.push({ text, link });
    }

    return items;
}

/**
 * 把 sidebar 树渲染成 markdown 列表
 */
function renderItems(items: SidebarItem[], depth = 0, basePrefix: string,): string {
    const pad = "  ".repeat(depth);
    let out = `${pad}<ul>\n`;

    for (const item of items) {
        if (item.link) {
            const href = `${basePrefix}${item.link}`.replace(/\/+/g, "/");
            out += `${pad}  <li><a href="${href}">${item.text ?? item.link}</a></li>\n`;
        } else if (item.text && item.items && item.items.length > 0) {
            out += `${pad}  <li class="toc-branch">\n`;
            out += `${pad}    <details>\n`;
            out += `${pad}      <summary><strong>${item.text}</strong></summary>\n`;
            out += renderItems(item.items, depth + 3, basePrefix);
            out += `${pad}    </details>\n`;
            out += `${pad}  </li>\n`;
        } else if (item.text) {
            out += `${pad}  <li><strong>${item.text}</strong></li>\n`;
        }
    }

    out += `${pad}</ul>\n`;
    return out;
}
/**
 * 为单个目录生成 index.md（展示该目录下的层级结构）
 * @param dir 目标目录
 * @param overwrite 是否覆盖已存在的 index.md
 */
function writeDirIndex(dir: string, overwrite = false, basePrefix: string): void {
    const indexPath = path.join(dir, "index.md");
    if (!overwrite && fs.existsSync(indexPath)) return;

    // 关键：排除 index.md 自身，避免它出现在自己的目录里
    const items = buildItems(dir, ["index.md"]);
    if (items.length === 0) return;

    const dirName = path.basename(dir);
    const body = renderItems(items, 0, basePrefix);
    const content = `---
title: ${dirName}目录
---

# ${dirName}目录

> 本页由 \`sidebar.mts\` 自动生成，请勿手动修改。

<div class="auto-toc-page">
${body}
</div>

<style>
.auto-toc-page ul { list-style: none; padding-left: 16px; margin: 4px 0; }
.auto-toc-page .vp-doc > ul, .auto-toc-page .vp-doc ul > li > ul { padding-left: 0; }
.auto-toc-page .toc-branch > details {
  margin: 4px 0;
  border-left: 2px solid var(--vp-c-divider);
  padding-left: 10px;
}
.auto-toc-page .toc-branch > details > summary { cursor: pointer; padding: 2px 0; }
</style>`;
    fs.writeFileSync(indexPath, content, "utf-8");
}

/**
 * 只为 root 下的第一层子目录生成 index.md，不递归
 */
function writeAllDirIndexes(root: string, overwrite = false, basePrefix: string): void {
    const subs = fs
        .readdirSync(root, { withFileTypes: true })
        .filter(
            (e) =>
                e.isDirectory() && !e.name.startsWith(".") && !IGNORE_DIRS.has(e.name),
        );

    for (const sub of subs) {
        writeDirIndex(path.join(root, sub.name), overwrite, basePrefix);
    }
}

/**
 * 写出“全部目录”页面
 */
function writeIndexPage(rootDir: string, items: SidebarItem[], basePrefix: string): void {
    const body = renderItems(items, 0, basePrefix);
    const content = `---
title: 全部目录
---

# 全部目录

> 本页由 \`sidebar.mts\` 自动生成，请勿手动修改。

<div class="auto-toc-page">
${body}
</div>

<style>
.auto-toc-page .toc-branch > details {
  margin: 4px 0;
  border-left: 2px solid var(--vp-c-divider);
  padding-left: 10px;
}
.auto-toc-page .toc-branch > details > summary {
  cursor: pointer;
  padding: 2px 0;
}

/* 去掉圆点，用 padding-left 保留层级缩进 */
.auto-toc-page ul {
  list-style: none;
  padding-left: 16px;
  margin: 4px 0;
}
/* 最外层不留左内边距，避免整体右移 */
.auto-toc-page .vp-doc ul > li > ul,
.auto-toc-page .vp-doc > ul {
  padding-left: 0;
}

.auto-toc-page .toc-branch > details > summary::-webkit-details-marker {
  display: none;
}
</style>`;

    fs.writeFileSync(path.join(rootDir, INDEX_FILE), content, "utf-8");
}

export function generateBaseSidebar(): SidebarItem[] {
    const cfg = DOC_CONFIGS.base;
    writeAllDirIndexes(cfg.contentRoot, true, cfg.basePrefix);
    const items = buildItems(cfg.contentRoot, [], cfg.contentRoot);
    const body = renderItems(items, 0, cfg.basePrefix);
    writeIndexPage(cfg.contentRoot, items, cfg.basePrefix);

    // 在侧边栏顶部加一个入口
    const list = [{ text: "📖 全部目录", link: INDEX_LINK }, ...items];
    return list;
}

export function generateWhisSidebar(): SidebarItem[] {
    // 第三个参数传 whisContentRoot，让 link 相对于 whis 根目录
    const cfg = DOC_CONFIGS.whis;
    const items = buildItems(cfg.contentRoot, [], cfg.contentRoot);
    return [...items];
}

export function generatePisSidebar(): SidebarItem[] {
    const cfg = DOC_CONFIGS.pis;
    writeAllDirIndexes(cfg.contentRoot, true, cfg.basePrefix);
    const items = buildItems(cfg.contentRoot, [], cfg.contentRoot);
    writeIndexPage(cfg.contentRoot, items, cfg.basePrefix);

    // 在侧边栏顶部加一个入口
    const list = [{ text: "📖 全部目录", link: INDEX_LINK }, ...items];
    return list;
}

// 导出给 config 用，方便 nav 里引用
export const allIndexLink = INDEX_LINK;
