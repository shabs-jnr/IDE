import {
  LanguagePlugin,
  SyntaxHighlighter,
  Linter,
  Formatter,
  AutoComplete,
  ToolIntegration,
  HighlightedCode,
  Token,
  LintResult,
  Diagnostic,
  Range,
  FormatOptions,
  CompletionItem,
  HoverInfo,
  AIContext,
  PortDefinition,
  SignalDefinition,
  ValidationResult,
} from './plugin-manager';

export class VerilogPlugin implements LanguagePlugin {
  name = 'verilog';
  version = '1.0.0';
  extensions = ['.v', '.verilog'];
  language = 'verilog';

  syntaxHighlighter: SyntaxHighlighter = new VerilogSyntaxHighlighter();
  linter: Linter = new VerilogLinter();
  formatter: Formatter = new VerilogFormatter();
  autoComplete: AutoComplete = new VerilogAutoComplete();
  toolIntegration: ToolIntegration = new VerilogToolIntegration();

  aiContextProvider = (code: string): AIContext => {
    const ports = this.toolIntegration.extractPorts(code);
    const signals: SignalDefinition[] = [];

    // Extract signal definitions
    const lines = code.split('\n');
    for (const line of lines) {
      const wireMatch = line.match(/wire\s+(?:\[([^\]]+)\]\s+)?(\w+)/);
      const regMatch = line.match(/reg\s+(?:\[([^\]]+)\]\s+)?(\w+)/);

      if (wireMatch) {
        signals.push({
          name: wireMatch[2],
          type: 'wire',
          width: this.parseWidth(wireMatch[1]),
        });
      }

      if (regMatch) {
        signals.push({
          name: regMatch[2],
          type: 'reg',
          width: this.parseWidth(regMatch[1]),
        });
      }
    }

    return {
      language: 'verilog',
      codeType: code.includes('testbench') ? 'testbench' : 'module',
      ports,
      signals,
      metadata: {
        hasClock: code.includes('clk'),
        hasReset: code.includes('reset') || code.includes('rst'),
        isCombinational: !code.includes('always'),
      },
    };
  };

  private parseWidth(widthStr: string | undefined): number {
    if (!widthStr) return 1;
    
    const match = widthStr.match(/(\d+):(\d+)/);
    if (match) {
      return parseInt(match[1]) - parseInt(match[2]) + 1;
    }
    
    return 1;
  }
}

class VerilogSyntaxHighlighter implements SyntaxHighlighter {
  private keywords = [
    'module', 'endmodule', 'input', 'output', 'inout', 'wire', 'reg',
    'parameter', 'localparam', 'always', 'assign', 'if', 'else', 'case',
    'begin', 'end', 'posedge', 'negedge', 'initial', 'forever', 'repeat',
    'while', 'for', 'function', 'endfunction', 'task', 'endtask'
  ];

  private operators = ['=', '<=', '>=', '<=', '==', '!=', '&&', '||', '!', '&', '|', '^', '~'];

  highlight(code: string): HighlightedCode {
    const lines = code.split('\n');
    const tokens: Token[] = [];
    let position = 0;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      const lineTokens = this.tokenizeLine(line, lineIndex, position);
      tokens.push(...lineTokens);
      position += line.length + 1; // +1 for newline
    }

    return { tokens, lines };
  }

  private tokenizeLine(line: string, lineIndex: number, startPosition: number): Token[] {
    const tokens: Token[] = [];
    let position = 0;

    // Simple tokenization - can be enhanced with proper regex
    const words = line.split(/(\s+|[(){}[\];,])/);
    
    for (const word of words) {
      if (!word.trim()) continue;

      const token: Token = {
        type: this.getTokenType(word),
        value: word,
        start: startPosition + position,
        end: startPosition + position + word.length,
        line: lineIndex,
        column: position,
      };

      tokens.push(token);
      position += word.length;
    }

    return tokens;
  }

  private getTokenType(word: string): string {
    if (this.keywords.includes(word)) return 'keyword';
    if (this.operators.includes(word)) return 'operator';
    if (/^\d+$/.test(word)) return 'number';
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(word)) return 'identifier';
    if (word.startsWith('//')) return 'comment';
    if (word.startsWith('/*')) return 'comment';
    if (/^['"]/.test(word)) return 'string';
    return 'text';
  }

  getTokenAt(code: string, position: number): Token | null {
    const lines = code.split('\n');
    let currentPos = 0;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      if (position >= currentPos && position <= currentPos + line.length) {
        const tokens = this.tokenizeLine(line, lineIndex, currentPos);
        for (const token of tokens) {
          if (position >= token.start && position <= token.end) {
            return token;
          }
        }
      }
      currentPos += line.length + 1;
    }

    return null;
  }
}

class VerilogLinter implements Linter {
  lint(code: string): LintResult[] {
    const results: LintResult[] = [];
    const lines = code.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for common Verilog issues
      if (line.includes('always @') && !line.includes('begin')) {
        results.push({
          severity: 'warning',
          message: 'Consider adding begin/end block for always statement',
          line: i + 1,
          column: 0,
        });
      }

      if (line.includes('wire') && line.includes('reg')) {
        results.push({
          severity: 'error',
          message: 'Cannot declare both wire and reg for the same signal',
          line: i + 1,
          column: 0,
        });
      }

      // Check for missing semicolons
      if (line.trim() && !line.trim().endsWith(';') && 
          !line.trim().endsWith('{') && !line.trim().endsWith('}') &&
          !line.trim().startsWith('//') && !line.trim().startsWith('/*')) {
        results.push({
          severity: 'warning',
          message: 'Missing semicolon',
          line: i + 1,
          column: line.length,
        });
      }
    }

    return results;
  }

  getDiagnostics(code: string): Diagnostic[] {
    return this.lint(code).map(result => ({
      severity: result.severity,
      message: result.message,
      range: {
        startLine: result.line - 1,
        startColumn: result.column,
        endLine: result.endLine ? result.endLine - 1 : result.line - 1,
        endColumn: result.endColumn || result.column,
      },
    }));
  }
}

class VerilogFormatter implements Formatter {
  format(code: string, options?: FormatOptions): string {
    const indentSize = options?.indentSize || 2;
    const useTabs = options?.useTabs || false;
    const indent = useTabs ? '\t' : ' '.repeat(indentSize);
    
    const lines = code.split('\n');
    const formattedLines: string[] = [];
    let indentLevel = 0;

    for (const line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) {
        formattedLines.push('');
        continue;
      }

      // Decrease indent for end statements
      if (trimmedLine.startsWith('end') || trimmedLine.startsWith('endmodule')) {
        indentLevel = Math.max(0, indentLevel - 1);
      }

      // Add indented line
      formattedLines.push(indent.repeat(indentLevel) + trimmedLine);

      // Increase indent for begin statements
      if (trimmedLine.includes('begin') || trimmedLine.includes('module')) {
        indentLevel++;
      }
    }

    return formattedLines.join('\n');
  }

  formatRange(code: string, range: Range, options?: FormatOptions): string {
    const lines = code.split('\n');
    const selectedLines = lines.slice(range.startLine, range.endLine + 1);
    const formattedSelection = this.format(selectedLines.join('\n'), options);
    
    return [
      ...lines.slice(0, range.startLine),
      ...formattedSelection.split('\n'),
      ...lines.slice(range.endLine + 1),
    ].join('\n');
  }
}

class VerilogAutoComplete implements AutoComplete {
  private keywords = [
    'module', 'endmodule', 'input', 'output', 'inout', 'wire', 'reg',
    'parameter', 'localparam', 'always', 'assign', 'if', 'else', 'case',
    'begin', 'end', 'posedge', 'negedge', 'initial', 'forever', 'repeat',
    'while', 'for', 'function', 'endfunction', 'task', 'endtask'
  ];

  getCompletions(code: string, position: number): CompletionItem[] {
    const completions: CompletionItem[] = [];

    // Add keyword completions
    for (const keyword of this.keywords) {
      completions.push({
        label: keyword,
        kind: 'keyword',
        detail: 'Verilog keyword',
        insertText: keyword,
      });
    }

    // Add common patterns
    completions.push(
      {
        label: 'always_comb',
        kind: 'snippet',
        detail: 'Combinational always block',
        insertText: 'always_comb begin\n\t$0\nend',
      },
      {
        label: 'always_ff',
        kind: 'snippet',
        detail: 'Sequential always block',
        insertText: 'always_ff @(posedge clk) begin\n\t$0\nend',
      }
    );

    return completions;
  }

  getHoverInfo(code: string, position: number): HoverInfo | null {
    // Simple hover implementation
    const lines = code.split('\n');
    let currentPos = 0;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      if (position >= currentPos && position <= currentPos + line.length) {
        const word = this.getWordAtPosition(line, position - currentPos);
        if (word && this.keywords.includes(word)) {
          return {
            contents: `Verilog keyword: ${word}`,
          };
        }
      }
      currentPos += line.length + 1;
    }

    return null;
  }

  private getWordAtPosition(line: string, position: number): string | null {
    const words = line.split(/\s+/);
    let currentPos = 0;
    
    for (const word of words) {
      if (position >= currentPos && position <= currentPos + word.length) {
        return word;
      }
      currentPos += word.length + 1;
    }
    
    return null;
  }
}

class VerilogToolIntegration implements ToolIntegration {
  generateConstraints(rtlCode: string): string {
    // Extract clock and port information from RTL
    const ports = this.extractPorts(rtlCode);
    let constraints = '';

    // Generate basic timing constraints
    constraints += '# Generated timing constraints\n';
    constraints += 'create_clock -period 10.0 -name clk [get_ports clk]\n';
    
    for (const port of ports) {
      if (port.direction === 'input') {
        constraints += `set_input_delay -clock clk 1.0 [get_ports ${port.name}]\n`;
      } else if (port.direction === 'output') {
        constraints += `set_output_delay -clock clk 1.0 [get_ports ${port.name}]\n`;
      }
    }

    return constraints;
  }

  validateSyntax(code: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic syntax validation
    if (!code.includes('module') || !code.includes('endmodule')) {
      errors.push('Missing module declaration');
    }

    if (code.includes('always') && !code.includes('begin')) {
      warnings.push('Consider adding begin/end block for always statement');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  extractPorts(code: string): PortDefinition[] {
    const ports: PortDefinition[] = [];
    const lines = code.split('\n');

    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Match port declarations
      const inputMatch = trimmedLine.match(/input\s+(?:\[([^\]]+)\]\s+)?(\w+)/);
      const outputMatch = trimmedLine.match(/output\s+(?:\[([^\]]+)\]\s+)?(\w+)/);
      const inoutMatch = trimmedLine.match(/inout\s+(?:\[([^\]]+)\]\s+)?(\w+)/);

      if (inputMatch) {
        ports.push({
          name: inputMatch[2],
          direction: 'input',
          width: this.parseWidth(inputMatch[1]),
        });
      }

      if (outputMatch) {
        ports.push({
          name: outputMatch[2],
          direction: 'output',
          width: this.parseWidth(outputMatch[1]),
        });
      }

      if (inoutMatch) {
        ports.push({
          name: inoutMatch[2],
          direction: 'inout',
          width: this.parseWidth(inoutMatch[1]),
        });
      }
    }

    return ports;
  }

  private parseWidth(widthStr: string | undefined): number {
    if (!widthStr) return 1;
    
    const match = widthStr.match(/(\d+):(\d+)/);
    if (match) {
      return parseInt(match[1]) - parseInt(match[2]) + 1;
    }
    
    return 1;
  }
}

