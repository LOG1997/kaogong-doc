// .vitepress/plugins/markmap-filter-plugin.ts
import type MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";
import type StateCore from "markdown-it/lib/rules_core/state_core.mjs";

/**
 * 所有会触发「文档隐藏、导图保留」的标记。
 * 精确字符串匹配（区分大小写与空格），新增标记直接往数组里加即可。
 */
const MARKERS: readonly string[] = [
  "<!-- markmap:only -->",
  // '<!-- markmap:hidden -->',
  // '<!-- map-only -->',
];

const RULE_NAME = "markmap_only_filter";

function hasMarker(content: string): boolean {
  return MARKERS.some((marker) => content.includes(marker));
}

export default function markmapFilterPlugin(md: any): void {
  md.core.ruler.push(RULE_NAME, (state: StateCore) => {
    const tokens = state.tokens;
    const filtered: Token[] = [];
    let skipLevel: number | null = null;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      if (skipLevel !== null) {
        if (token.type === "heading_open") {
          const level = parseInt(token.tag.slice(1), 10);
          if (!Number.isNaN(level) && level <= skipLevel) {
            skipLevel = null;
          } else {
            continue;
          }
        } else {
          continue;
        }
      }

      if (token.type === "heading_open") {
        const inlineToken = tokens[i + 1];
        if (
          inlineToken &&
          inlineToken.type === "inline" &&
          hasMarker(inlineToken.content)
        ) {
          const level = parseInt(token.tag.slice(1), 10);
          if (!Number.isNaN(level)) {
            skipLevel = level;
            continue;
          }
        }
      }

      filtered.push(token);
    }

    state.tokens = filtered;
  });
}
