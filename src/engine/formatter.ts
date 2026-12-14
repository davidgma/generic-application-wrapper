/**
 * Official Documentation:
 * - Prettier Browser / Standalone API: https://prettier.io/docs/en/browser.html
 * - SQLite SQL Syntax & Lexical Elements: https://www.sqlite.org/lang.html
 */

interface SqlSegment {
  type: 'code' | 'protected';
  text: string;
}

/**
 * Splits a SQL script into alternating 'code' and 'protected' segments where 'protected'
 * covers single-quoted string literals ('...'), double-quoted/backtick/bracketed identifiers,
 * line comments (-- ...), and block comments (/* ... *\/).
 */
function tokenizeSqlSegments(sql: string): SqlSegment[] {
  const segments: SqlSegment[] = [];
  let buf = '';
  let i = 0;

  const flushCode = () => {
    if (buf) {
      segments.push({ type: 'code', text: buf });
      buf = '';
    }
  };

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1] || '';

    // Line comment: -- ... \n
    if (ch === '-' && next === '-') {
      flushCode();
      const start = i;
      i += 2;
      while (i < sql.length && sql[i] !== '\n') i++;
      segments.push({ type: 'protected', text: sql.slice(start, i) });
      continue;
    }

    // Block comment: /* ... */
    if (ch === '/' && next === '*') {
      flushCode();
      const start = i;
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      if (i < sql.length) i += 2;
      segments.push({ type: 'protected', text: sql.slice(start, i) });
      continue;
    }

    // Quoted string literal or quoted identifier ('...', "...", `...`) with doubled-quote escapes
    if (ch === "'" || ch === '"' || ch === '`') {
      flushCode();
      const quote = ch;
      const start = i;
      i++;
      while (i < sql.length) {
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      segments.push({ type: 'protected', text: sql.slice(start, i) });
      continue;
    }

    // Bracketed identifier: [...]
    if (ch === '[') {
      flushCode();
      const start = i;
      i++;
      while (i < sql.length && sql[i] !== ']') i++;
      if (i < sql.length) i++;
      segments.push({ type: 'protected', text: sql.slice(start, i) });
      continue;
    }

    buf += ch;
    i++;
  }

  flushCode();
  return segments;
}

export class CodeFormatter {
  public static async format(code: string, language: 'typescript' | 'sql' | 'json'): Promise<string> {
    if (!code || !code.trim()) return code;

    if (language === 'json') {
      try {
        const parsed = JSON.parse(code);
        return JSON.stringify(parsed, null, 2);
      } catch {
        return code;
      }
    }

    if (language === 'typescript') {
      try {
        // Dynamically load Prettier standalone and TypeScript/Babel parsers only when formatting code
        const [prettierMod, babelMod, estreeMod] = await Promise.all([
          import('prettier/standalone'),
          import('prettier/plugins/babel'),
          import('prettier/plugins/estree'),
        ]);
        const prettier = prettierMod.default || prettierMod;
        const parserBabel = babelMod.default || babelMod;
        const parserEstree = estreeMod.default || estreeMod;

        const formatted = await prettier.format(code, {
          parser: 'babel-ts',
          plugins: [parserBabel as any, parserEstree as any],
          semi: true,
          singleQuote: true,
          tabWidth: 2,
          trailingComma: 'es5',
          printWidth: 90,
        });
        return formatted;
      } catch (e) {
        console.warn('Prettier format warning:', e);
        return code;
      }
    }

    if (language === 'sql') {
      return CodeFormatter.formatSql(code);
    }

    return code;
  }

  public static formatSql(sql: string): string {
    // Ordered longest-first so compound clauses (e.g. LEFT JOIN, UNION ALL) match before shorter keywords
    const keywords = [
      'FULL OUTER JOIN',
      'LEFT OUTER JOIN',
      'RIGHT OUTER JOIN',
      'CREATE TABLE',
      'CREATE INDEX',
      'CREATE VIEW',
      'DELETE FROM',
      'INSERT INTO',
      'ALTER TABLE',
      'DROP TABLE',
      'INNER JOIN',
      'RIGHT JOIN',
      'CROSS JOIN',
      'LEFT JOIN',
      'UNION ALL',
      'GROUP BY',
      'ORDER BY',
      'SELECT',
      'VALUES',
      'UPDATE',
      'HAVING',
      'OFFSET',
      'WHERE',
      'LIMIT',
      'UNION',
      'FROM',
      'JOIN',
      'SET',
    ];

    const keywordPattern = new RegExp(
      `(^|\\s+)(${keywords.map((kw) => kw.replace(/\s+/g, '\\s+')).join('|')})(?=\\s+|$)`,
      'gi'
    );

    const segments = tokenizeSqlSegments(sql.trim());
    const rebuilt = segments
      .map((seg) => {
        if (seg.type === 'protected') return seg.text;
        return seg.text.replace(keywordPattern, (_match, _prefix, found: string) => {
          const normalized = found.replace(/\s+/g, ' ').toUpperCase();
          return `\n${normalized}`;
        });
      })
      .join('');

    // Clean up trailing whitespace and collapse consecutive blank lines without touching literal contents
    return rebuilt
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();
  }
}
