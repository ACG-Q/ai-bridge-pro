/**
 * 主题类型定义
 */

/**
 * 主题模式
 */
export type Theme = 'light' | 'dark' | 'system';

/**
 * 主题配置
 */
export interface ThemeConfig {
  theme: Theme;
}

/**
 * 获取主题的返回类型
 */
export interface GetThemeResult {
  theme: Theme;
}
