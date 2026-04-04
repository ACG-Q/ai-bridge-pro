export interface IgnoreRule {
  pattern: string;
  isNegation: boolean;
  isDirectoryOnly: boolean;
  regex: RegExp;
  rawRule: string;
  isValid: boolean;
  error?: string;
}

export function parseIgnoreRules(rules: string[] | Record<number, string>): IgnoreRule[] {
  const rulesArray = Array.isArray(rules) ? rules : Object.values(rules);
  
  return rulesArray
    .map((rule) => rule.trim())
    .filter((rule) => rule && !rule.startsWith('#'))
    .map((rawRule) => {
      let pattern = rawRule;
      let isNegation = false;
      let isDirectoryOnly = false;

      if (pattern.startsWith('!')) {
        isNegation = true;
        pattern = pattern.slice(1);
      }

      if (pattern.endsWith('/')) {
        isDirectoryOnly = true;
        pattern = pattern.slice(0, -1);
      }

      if (!pattern || pattern.length === 0) {
        return {
          pattern: rawRule,
          isNegation,
          isDirectoryOnly,
          regex: new RegExp('^$'),
          rawRule,
          isValid: false,
          error: '规则不能为空',
        };
      }

      const { regex, error } = patternToRegex(pattern);

      return {
        pattern,
        isNegation,
        isDirectoryOnly,
        regex,
        rawRule,
        isValid: !error,
        error,
      };
    });
}

function patternToRegex(pattern: string): { regex: RegExp; error?: string } {
  let regexStr = pattern;

  try {
    if (pattern.startsWith('**/')) {
      regexStr = '(?:.*/)?' + escapeRegex(pattern.slice(3));
    } else if (pattern.endsWith('/**')) {
      regexStr = escapeRegex(pattern.slice(0, -3)) + '(?:/.*)?';
    } else if (pattern.startsWith('**')) {
      regexStr = '(?:.*/)?' + escapeRegex(pattern.slice(3));
    } else if (pattern.includes('**')) {
      regexStr = pattern
        .split('/')
        .map((part) => {
          if (part === '**') return '.*';
          return escapeRegex(part);
        })
        .join('/');
      regexStr = '(?:' + regexStr + '|(?:.*/)?)';
    } else {
      const parts = regexStr.split('/');
      if (parts.length > 1) {
        regexStr =
          '(?:.*/)?' +
          parts.map((p) => (p === '**' ? '.*' : escapeRegex(p))).join('/');
      } else {
        regexStr = '(?:.*/)?' + escapeRegex(pattern);
      }
    }

    regexStr = '^' + regexStr + '$';
    return { regex: new RegExp(regexStr) };
  } catch (e) {
    return {
      regex: new RegExp('^$'),
      error: `无效的正则模式：${(e as Error).message}`,
    };
  }
}

function escapeRegex(str: string): string {
  return str.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
}

export function matchesIgnore(
  path: string,
  rules: IgnoreRule[],
  isDirectory = false
): boolean {
  let matched = false;

  for (const rule of rules) {
    if (rule.isNegation) continue;

    if (rule.isDirectoryOnly && !isDirectory) continue;

    if (rule.regex.test(path) || rule.regex.test(path.split('/').pop() || '')) {
      matched = true;
    }
  }

  for (const rule of rules) {
    if (!rule.isNegation) continue;

    if (rule.isDirectoryOnly && !isDirectory) continue;

    if (rule.regex.test(path) || rule.regex.test(path.split('/').pop() || '')) {
      matched = false;
    }
  }

  return matched;
}

export function getRuleType(
  rule: string
): 'directory' | 'file' | 'negation' | 'glob' {
  if (rule.startsWith('!')) return 'negation';
  if (rule.endsWith('/')) return 'directory';
  if (rule.includes('**') || rule.includes('*')) return 'glob';
  return 'file';
}
