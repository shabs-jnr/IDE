export interface LanguagePlugin {
  name: string;
  version: string;
  extensions: string[];
  language: string;
  
  // Language features
  syntaxHighlighter: SyntaxHighlighter;
  linter: Linter;
  formatter: Formatter;
  autoComplete: AutoComplete;
  
  // AI integration
  aiContextProvider: (code: string) => AIContext;
  
  // Tool integration
  toolIntegration: ToolIntegration;
}

export interface SyntaxHighlighter {
  highlight(code: string): HighlightedCode;
  getTokenAt(code: string, position: number): Token | null;
}

export interface Linter {
  lint(code: string): LintResult[];
  getDiagnostics(code: string): Diagnostic[];
}

export interface Formatter {
  format(code: string, options?: FormatOptions): string;
  formatRange(code: string, range: Range, options?: FormatOptions): string;
}

export interface AutoComplete {
  getCompletions(code: string, position: number): CompletionItem[];
  getHoverInfo(code: string, position: number): HoverInfo | null;
}

export interface ToolIntegration {
  generateConstraints(rtlCode: string): string;
  validateSyntax(code: string): ValidationResult;
  extractPorts(code: string): PortDefinition[];
}

export interface HighlightedCode {
  tokens: Token[];
  lines: string[];
}

export interface Token {
  type: string;
  value: string;
  start: number;
  end: number;
  line: number;
  column: number;
}

export interface LintResult {
  severity: 'error' | 'warning' | 'info';
  message: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
}

export interface Diagnostic {
  severity: 'error' | 'warning' | 'info';
  message: string;
  range: Range;
  source?: string;
}

export interface Range {
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
}

export interface FormatOptions {
  indentSize?: number;
  useTabs?: boolean;
  maxLineLength?: number;
}

export interface CompletionItem {
  label: string;
  kind: string;
  detail?: string;
  documentation?: string;
  insertText?: string;
  sortText?: string;
}

export interface HoverInfo {
  contents: string;
  range?: Range;
}

export interface AIContext {
  language: string;
  codeType: 'module' | 'testbench' | 'constraint' | 'script';
  ports: PortDefinition[];
  signals: SignalDefinition[];
  metadata: Record<string, any>;
}

export interface PortDefinition {
  name: string;
  direction: 'input' | 'output' | 'inout';
  width: number;
  type?: string;
  description?: string;
}

export interface SignalDefinition {
  name: string;
  type: string;
  width: number;
  description?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export class PluginManager {
  private plugins: Map<string, LanguagePlugin> = new Map();
  private activePlugin: LanguagePlugin | null = null;

  registerPlugin(plugin: LanguagePlugin): void {
    this.plugins.set(plugin.name, plugin);
    console.log(`Registered plugin: ${plugin.name} v${plugin.version}`);
  }

  unregisterPlugin(pluginName: string): void {
    if (this.plugins.has(pluginName)) {
      this.plugins.delete(pluginName);
      console.log(`Unregistered plugin: ${pluginName}`);
    }
  }

  getPlugin(pluginName: string): LanguagePlugin | undefined {
    return this.plugins.get(pluginName);
  }

  getPluginByExtension(extension: string): LanguagePlugin | undefined {
    for (const plugin of this.plugins.values()) {
      if (plugin.extensions.includes(extension)) {
        return plugin;
      }
    }
    return undefined;
  }

  getAllPlugins(): LanguagePlugin[] {
    return Array.from(this.plugins.values());
  }

  setActivePlugin(pluginName: string): boolean {
    const plugin = this.plugins.get(pluginName);
    if (plugin) {
      this.activePlugin = plugin;
      return true;
    }
    return false;
  }

  getActivePlugin(): LanguagePlugin | null {
    return this.activePlugin;
  }

  // Utility methods for working with plugins
  highlightCode(code: string, language: string): HighlightedCode | null {
    const plugin = this.getPluginByExtension(language);
    if (plugin) {
      return plugin.syntaxHighlighter.highlight(code);
    }
    return null;
  }

  lintCode(code: string, language: string): LintResult[] {
    const plugin = this.getPluginByExtension(language);
    if (plugin) {
      return plugin.linter.lint(code);
    }
    return [];
  }

  formatCode(code: string, language: string, options?: FormatOptions): string {
    const plugin = this.getPluginByExtension(language);
    if (plugin) {
      return plugin.formatter.format(code, options);
    }
    return code;
  }

  getCompletions(code: string, position: number, language: string): CompletionItem[] {
    const plugin = this.getPluginByExtension(language);
    if (plugin) {
      return plugin.autoComplete.getCompletions(code, position);
    }
    return [];
  }

  getAIContext(code: string, language: string): AIContext | null {
    const plugin = this.getPluginByExtension(language);
    if (plugin) {
      return plugin.aiContextProvider(code);
    }
    return null;
  }
}

