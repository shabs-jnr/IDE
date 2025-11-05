import { EventEmitter } from 'events';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface RTLGenerationConfig {
  technology: string;
  projectPath: string;
  style?: 'behavioral' | 'structural' | 'mixed';
  optimization?: 'area' | 'speed' | 'balanced';
}

export interface GeneratedRTL {
  fileName: string;
  content: string;
  description: string;
  ports: PortDefinition[];
  testbench?: string;
  metadata: {
    technology: string;
    generatedAt: Date;
    prompt: string;
  };
}

export interface PortDefinition {
  name: string;
  direction: 'input' | 'output' | 'inout';
  width: number;
  description?: string;
}

export class RTLGeneratorAgent extends EventEmitter {
  private genAI: GoogleGenerativeAI | null = null;
  private apiKey: string | null = null;
  private initializationError: string | null = null;
  private _isInitialized: boolean = false;

  constructor(apiKey?: string) {
    super();
    try {
      const key = apiKey || process.env.GEMINI_API_KEY;
      if (!key) {
        throw new Error('GEMINI_API_KEY not provided in environment variables or constructor');
      }
      this.initializeGemini(key);
    } catch (error) {
      this.initializationError = error instanceof Error ? error.message : 'Unknown initialization error';
      console.error('Failed to initialize RTLGeneratorAgent:', this.initializationError);
      this.emit('error', this.initializationError);
    }
  }

  private initializeGemini(apiKey: string): void {
    try {
      this.apiKey = apiKey;
      this.genAI = new GoogleGenerativeAI(apiKey);
      this._isInitialized = true;
      this.emit('initialized');
      console.log('Gemini API initialized successfully');
    } catch (error) {
      this.initializationError = error instanceof Error ? error.message : 'Failed to initialize Gemini API';
      this._isInitialized = false;
      console.error('Gemini API initialization error:', this.initializationError);
      this.emit('error', this.initializationError);
    }
  }

  public isReady(): boolean {
    return this._isInitialized && this.genAI !== null;
  }

  public getInitializationError(): string | null {
    return this.initializationError;
  }

  public get isInitialized(): boolean {
    return this._isInitialized && this.genAI !== null;
  }

  async generateCode(prompt: string, config: RTLGenerationConfig): Promise<GeneratedRTL> {
    // If no API key is available, use fallback generation
    if (!this.genAI) {
      console.log('No Gemini API key provided, using fallback RTL generation');
      return this.generateFallbackRTL(prompt, config);
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      
      // Create enhanced prompt with context
      const enhancedPrompt = this.createEnhancedPrompt(prompt, config);
      
      const result = await model.generateContent(enhancedPrompt);
      const response = await result.response;
      const generatedText = response.text();

      // Parse the generated code
      const parsedRTL = this.parseGeneratedCode(generatedText, prompt, config);
      
      // Save the generated file
      await this.saveGeneratedFile(parsedRTL, config.projectPath);

      this.emit('codeGenerated', parsedRTL);
      return parsedRTL;

    } catch (error) {
      console.error('RTL generation error:', error);
      console.log('Falling back to template-based generation');
      return this.generateFallbackRTL(prompt, config);
    }
  }

  private createEnhancedPrompt(userPrompt: string, config: RTLGenerationConfig): string {
    const systemPrompt = `You are an expert RTL designer specializing in ${config.technology} technology. 
Generate high-quality Verilog/SystemVerilog code based on user requirements.

Guidelines:
1. Use ${config.technology} technology-specific optimizations
2. Follow ${config.style || 'behavioral'} coding style
3. Optimize for ${config.optimization || 'balanced'} (area/speed)
4. Include proper comments and documentation
5. Use appropriate naming conventions
6. Include parameter definitions where applicable
7. Generate both module and testbench when appropriate

Format your response as:
\`\`\`verilog
// Module: [module_name]
// Description: [brief description]
// Technology: ${config.technology}
// Generated: [timestamp]

module [module_name] (
    // Port declarations
);
    // Implementation
endmodule
\`\`\`

\`\`\`verilog
// Testbench for [module_name]
module tb_[module_name]();
    // Testbench implementation
endmodule
\`\`\`

PORT_DEFINITIONS:
[port_name]: [direction] [width] - [description]

User Request: ${userPrompt}`;

    return systemPrompt;
  }

  private parseGeneratedCode(generatedText: string, originalPrompt: string, config: RTLGenerationConfig): GeneratedRTL {
    // Extract module code
    const moduleMatch = generatedText.match(/```verilog\n([\s\S]*?)\n```/);
    const moduleCode = moduleMatch ? moduleMatch[1] : generatedText;

    // Extract testbench code
    const testbenchMatch = generatedText.match(/```verilog\n([\s\S]*?)\n```/g);
    const testbenchCode = testbenchMatch && testbenchMatch.length > 1 ? testbenchMatch[1] : undefined;

    // Extract module name
    const moduleNameMatch = moduleCode.match(/module\s+(\w+)\s*\(/);
    const moduleName = moduleNameMatch ? moduleNameMatch[1] : 'generated_module';

    // Extract port definitions
    const ports = this.extractPortDefinitions(moduleCode);

    // Generate filename
    const fileName = `${moduleName}.v`;

    return {
      fileName,
      content: moduleCode,
      description: this.extractDescription(moduleCode),
      ports,
      testbench: testbenchCode,
      metadata: {
        technology: config.technology,
        generatedAt: new Date(),
        prompt: originalPrompt,
      },
    };
  }

  private extractPortDefinitions(moduleCode: string): PortDefinition[] {
    const ports: PortDefinition[] = [];
    
    // Extract port declarations
    const portRegex = /(input|output|inout)\s+(?:\[([^\]]+)\]\s+)?(\w+)/g;
    let match;

    while ((match = portRegex.exec(moduleCode)) !== null) {
      const direction = match[1] as 'input' | 'output' | 'inout';
      const widthStr = match[2];
      const name = match[3];

      let width = 1;
      if (widthStr) {
        // Parse width expression like "7:0" or "N-1:0"
        const widthMatch = widthStr.match(/(\d+):(\d+)/);
        if (widthMatch) {
          width = parseInt(widthMatch[1]) - parseInt(widthMatch[2]) + 1;
        }
      }

      ports.push({
        name,
        direction,
        width,
      });
    }

    return ports;
  }

  private extractDescription(moduleCode: string): string {
    const descMatch = moduleCode.match(/\/\/\s*Description:\s*(.+)/);
    return descMatch ? descMatch[1].trim() : 'Generated RTL module';
  }

  private async saveGeneratedFile(rtl: GeneratedRTL, projectPath: string): Promise<void> {
    const srcDir = path.join(projectPath, 'src');
    await fs.ensureDir(srcDir);

    // Save main module
    const modulePath = path.join(srcDir, rtl.fileName);
    await fs.writeFile(modulePath, rtl.content, 'utf8');

    // Save testbench if available
    if (rtl.testbench) {
      const testbenchFileName = `tb_${rtl.fileName}`;
      const testbenchPath = path.join(srcDir, testbenchFileName);
      await fs.writeFile(testbenchPath, rtl.testbench, 'utf8');
    }

    // Save metadata
    const metadataPath = path.join(srcDir, `${path.parse(rtl.fileName).name}.json`);
    await fs.writeFile(metadataPath, JSON.stringify(rtl.metadata, null, 2), 'utf8');
  }

  async generateConstraintFile(rtl: GeneratedRTL, config: RTLGenerationConfig): Promise<string> {
    if (!this.genAI) {
      throw new Error('Gemini API not initialized');
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      
      const prompt = `Generate a timing constraint file (.sdc) for the following ${config.technology} module:

Module: ${rtl.fileName}
Ports: ${JSON.stringify(rtl.ports, null, 2)}

Requirements:
1. Use ${config.technology} technology-specific timing constraints
2. Include clock definitions
3. Include input/output delays
4. Include false paths and multicycle paths where appropriate
5. Follow industry standard SDC format

Generate only the SDC content without markdown formatting.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();

    } catch (error) {
      console.error('Constraint generation error:', error);
      throw error;
    }
  }

  async optimizeCode(rtl: GeneratedRTL, optimizationGoal: 'area' | 'speed' | 'power'): Promise<GeneratedRTL> {
    if (!this.genAI) {
      throw new Error('Gemini API not initialized');
    }

    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      
      const prompt = `Optimize the following Verilog code for ${optimizationGoal} optimization:

\`\`\`verilog
${rtl.content}
\`\`\`

Technology: ${rtl.metadata.technology}

Provide the optimized code with explanations of the optimizations made.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const optimizedText = response.text();

      // Parse optimized code
      const optimizedRTL = this.parseGeneratedCode(optimizedText, `Optimize for ${optimizationGoal}`, {
        technology: rtl.metadata.technology,
        projectPath: '',
        optimization: optimizationGoal as any,
      });

      return optimizedRTL;

    } catch (error) {
      console.error('Code optimization error:', error);
      throw error;
    }
  }

  setApiKey(apiKey: string): void {
    this.initializeGemini(apiKey);
  }


  private generateFallbackRTL(prompt: string, config: RTLGenerationConfig): GeneratedRTL {
    // Generate RTL based on common patterns
    const moduleName = this.extractModuleNameFromPrompt(prompt);
    const rtlCode = this.generateTemplateRTL(moduleName, prompt, config);
    
    const parsedRTL: GeneratedRTL = {
      fileName: `${moduleName}.v`,
      content: rtlCode,
      description: `Generated ${moduleName} module`,
      ports: this.extractPortDefinitions(rtlCode),
      metadata: {
        technology: config.technology,
        generatedAt: new Date(),
        prompt: prompt,
      },
    };

    // Save the generated file
    this.saveGeneratedFile(parsedRTL, config.projectPath).catch(console.error);
    
    this.emit('codeGenerated', parsedRTL);
    return parsedRTL;
  }

  private extractModuleNameFromPrompt(prompt: string): string {
    const lowerPrompt = prompt.toLowerCase();
    
    if (lowerPrompt.includes('counter')) return 'counter';
    if (lowerPrompt.includes('multiplexer') || lowerPrompt.includes('mux')) return 'multiplexer';
    if (lowerPrompt.includes('shift register')) return 'shift_register';
    if (lowerPrompt.includes('adder')) return 'adder';
    if (lowerPrompt.includes('flip flop') || lowerPrompt.includes('ff')) return 'flip_flop';
    if (lowerPrompt.includes('decoder')) return 'decoder';
    if (lowerPrompt.includes('encoder')) return 'encoder';
    
    return 'generated_module';
  }

  private generateTemplateRTL(moduleName: string, prompt: string, config: RTLGenerationConfig): string {
    const templates: { [key: string]: string } = {
      counter: `// Module: counter
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module counter (
    input wire clk,
    input wire rst_n,
    input wire enable,
    output reg [3:0] count
);

always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        count <= 4'b0000;
    end else if (enable) begin
        count <= count + 1'b1;
    end
end

endmodule`,

      multiplexer: `// Module: multiplexer
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module multiplexer (
    input wire [1:0] sel,
    input wire [7:0] data0,
    input wire [7:0] data1,
    input wire [7:0] data2,
    input wire [7:0] data3,
    output reg [7:0] out
);

always @(*) begin
    case (sel)
        2'b00: out = data0;
        2'b01: out = data1;
        2'b10: out = data2;
        2'b11: out = data3;
        default: out = 8'b00000000;
    endcase
end

endmodule`,

      shift_register: `// Module: shift_register
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module shift_register (
    input wire clk,
    input wire rst_n,
    input wire shift_en,
    input wire data_in,
    output reg [7:0] data_out
);

always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        data_out <= 8'b00000000;
    end else if (shift_en) begin
        data_out <= {data_out[6:0], data_in};
    end
end

endmodule`,

      adder: `// Module: adder
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module adder (
    input wire [7:0] a,
    input wire [7:0] b,
    input wire cin,
    output wire [7:0] sum,
    output wire cout
);

assign {cout, sum} = a + b + cin;

endmodule`,

      flip_flop: `// Module: flip_flop
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module flip_flop (
    input wire clk,
    input wire rst_n,
    input wire d,
    output reg q
);

always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        q <= 1'b0;
    end else begin
        q <= d;
    end
end

endmodule`,

      decoder: `// Module: decoder
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module decoder (
    input wire [2:0] sel,
    output reg [7:0] out
);

always @(*) begin
    out = 8'b00000000;
    out[sel] = 1'b1;
end

endmodule`,

      encoder: `// Module: encoder
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module encoder (
    input wire [7:0] in,
    output reg [2:0] out
);

always @(*) begin
    casez (in)
        8'b00000001: out = 3'b000;
        8'b00000010: out = 3'b001;
        8'b00000100: out = 3'b010;
        8'b00001000: out = 3'b011;
        8'b00010000: out = 3'b100;
        8'b00100000: out = 3'b101;
        8'b01000000: out = 3'b110;
        8'b10000000: out = 3'b111;
        default: out = 3'b000;
    endcase
end

endmodule`,

      generated_module: `// Module: generated_module
// Description: ${prompt}
// Technology: ${config.technology}
// Generated: ${new Date().toISOString()}

module generated_module (
    input wire clk,
    input wire rst_n,
    input wire enable,
    output reg out
);

always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        out <= 1'b0;
    end else if (enable) begin
        out <= ~out;
    end
end

endmodule`
    };

    return templates[moduleName] || templates.generated_module;
  }
}

