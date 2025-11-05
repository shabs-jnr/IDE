import { GoogleGenerativeAI } from '@google/generative-ai';
import { RTLGeneratorConfig } from './config';

export class RTLGenerator {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not set in environment variables');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: RTLGeneratorConfig.modelName,
      generationConfig: {
        temperature: RTLGeneratorConfig.temperature,
        maxOutputTokens: RTLGeneratorConfig.maxOutputTokens,
      },
      safetySettings: RTLGeneratorConfig.safetySettings,
    });
  }

  async generateRTL(prompt: string, context?: string): Promise<string> {
    try {
      const fullPrompt = this.buildPrompt(prompt, context);
      const result = await this.model.generateContent(fullPrompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error('Error generating RTL:', error);
      throw new Error(`Failed to generate RTL: ${error.message}`);
    }
  }

  private buildPrompt(prompt: string, context?: string): string {
    let fullPrompt = `You are an expert RTL designer. Generate synthesizable Verilog/SystemVerilog code for the following description. 
    Follow these guidelines:
    1. Use proper module declaration with parameters if needed
    2. Include appropriate input/output ports with correct directions and widths
    3. Use proper coding style and indentation
    4. Add comments to explain the functionality
    5. Ensure the code is synthesizable
    `;

    if (context) {
      fullPrompt += `\n\nContext:\n${context}\n\n`;
    }

    fullPrompt += `\n\nGenerate RTL for: ${prompt}`;
    return fullPrompt;
  }
}

export default RTLGenerator;
