import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface SynthesisConfig {
  rtlFiles: string[];
  projectPath: string;
  topModule?: string;
  optimizationLevel?: number;
  technology?: string;
  outputFormat?: 'verilog' | 'json';
}

export interface SynthesisResult {
  netlistFile: string;
  reportFile: string;
  logFile: string;
  statistics: {
    cells: number;
    nets: number;
    area: number;
    timing: any;
  };
  warnings: string[];
  errors: string[];
}

export class YosysAgent extends EventEmitter {
  private yosysPath: string;
  private isAvailable: boolean = false;

  constructor(yosysPath?: string) {
    super();
    this.yosysPath = yosysPath || 'yosys';
    this.checkAvailability();
  }

  private async checkAvailability(): Promise<void> {
    try {
      await this.runCommand(['--version']);
      this.isAvailable = true;
      console.log('YOSYS is available');
    } catch (error) {
      console.warn('YOSYS not available - will show warning in UI');
      this.isAvailable = false;
    }
  }

  async synthesize(config: SynthesisConfig): Promise<SynthesisResult> {
    if (!this.isAvailable) {
      throw new Error('YOSYS is not available. Please install YOSYS and ensure it is in PATH.');
    }

    try {
      const scriptPath = await this.generateSynthesisScript(config);
      const result = await this.runSynthesis(scriptPath, config);
      
      this.emit('synthesisComplete', result);
      return result;
    } catch (error) {
      console.error('YOSYS synthesis error:', error);
      this.emit('synthesisError', error);
      throw error;
    }
  }

  private async generateSynthesisScript(config: SynthesisConfig): Promise<string> {
    const scriptContent = this.createSynthesisScript(config);
    const scriptPath = path.join(config.projectPath, 'scripts', 'synthesis.tcl');
    
    await fs.ensureDir(path.dirname(scriptPath));
    await fs.writeFile(scriptPath, scriptContent, 'utf8');
    
    return scriptPath;
  }

  private createSynthesisScript(config: SynthesisConfig): string {
    const { rtlFiles, topModule, optimizationLevel = 2, technology = 'sky130' } = config;
    
    let script = `# YOSYS Synthesis Script
# Generated for ${technology} technology
# Optimization level: ${optimizationLevel}

# Read RTL files
`;

    // Add read commands for each RTL file
    rtlFiles.forEach(file => {
      script += `read_verilog ${file}\n`;
    });

    script += `
# Set top module
${topModule ? `hierarchy -top ${topModule}` : 'hierarchy -auto-top'}

# Technology mapping for ${technology}
read_liberty -lib ${this.getTechnologyLibPath(technology)}

# Synthesis and optimization
proc
opt -${optimizationLevel}
wreduce
peepopt
opt_clean
techmap
opt -${optimizationLevel}

# Write netlist
write_verilog -noattr ${path.join(config.projectPath, 'outputs', 'synthesized.v')}
write_json ${path.join(config.projectPath, 'outputs', 'synthesized.json')}

# Generate statistics
stat
`;

    return script;
  }

  private getTechnologyLibPath(technology: string): string {
    const libPaths: Record<string, string> = {
      sky130: '/usr/share/pdk/sky130A/libs.ref/sky130_fd_sc_hd/lib/sky130_fd_sc_hd__tt_025C_1v80.lib',
      // Add other technology paths as needed
    };
    return libPaths[technology] || libPaths.sky130;
  }

  private async runSynthesis(scriptPath: string, config: SynthesisConfig): Promise<SynthesisResult> {
    return new Promise((resolve, reject) => {
      const logPath = path.join(config.projectPath, 'logs', 'yosys_synthesis.log');
      const reportPath = path.join(config.projectPath, 'reports', 'synthesis_report.txt');
      
      const args = ['-s', scriptPath];
      const process = spawn(this.yosysPath, args, {
        cwd: config.projectPath,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      process.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      process.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      process.on('close', async (code) => {
        try {
          // Save logs
          await fs.ensureDir(path.dirname(logPath));
          await fs.writeFile(logPath, stdout + '\n' + stderr, 'utf8');

          // Parse results
          const result = await this.parseSynthesisResults(stdout, stderr, config);
          
          // Save report
          await fs.ensureDir(path.dirname(reportPath));
          await fs.writeFile(reportPath, this.generateReport(result), 'utf8');

          if (code === 0) {
            resolve(result);
          } else {
            reject(new Error(`YOSYS synthesis failed with code ${code}`));
          }
        } catch (error) {
          reject(error);
        }
      });

      process.on('error', (error) => {
        reject(error);
      });
    });
  }

  private async parseSynthesisResults(stdout: string, stderr: string, config: SynthesisConfig): Promise<SynthesisResult> {
    const warnings = this.extractWarnings(stderr);
    const errors = this.extractErrors(stderr);
    const statistics = this.parseStatistics(stdout);

    return {
      netlistFile: path.join(config.projectPath, 'outputs', 'synthesized.v'),
      reportFile: path.join(config.projectPath, 'reports', 'synthesis_report.txt'),
      logFile: path.join(config.projectPath, 'logs', 'yosys_synthesis.log'),
      statistics,
      warnings,
      errors,
    };
  }

  private extractWarnings(stderr: string): string[] {
    const warningRegex = /Warning: (.+)/g;
    const warnings: string[] = [];
    let match;
    
    while ((match = warningRegex.exec(stderr)) !== null) {
      warnings.push(match[1].trim());
    }
    
    return warnings;
  }

  private extractErrors(stderr: string): string[] {
    const errorRegex = /Error: (.+)/g;
    const errors: string[] = [];
    let match;
    
    while ((match = errorRegex.exec(stderr)) !== null) {
      errors.push(match[1].trim());
    }
    
    return errors;
  }

  private parseStatistics(stdout: string): any {
    // Parse YOSYS statistics output
    const stats: any = {
      cells: 0,
      nets: 0,
      area: 0,
      timing: {},
    };

    // Extract cell count
    const cellMatch = stdout.match(/Number of cells:\s*(\d+)/);
    if (cellMatch) {
      stats.cells = parseInt(cellMatch[1]);
    }

    // Extract net count
    const netMatch = stdout.match(/Number of nets:\s*(\d+)/);
    if (netMatch) {
      stats.nets = parseInt(netMatch[1]);
    }

    return stats;
  }

  private generateReport(result: SynthesisResult): string {
    return `# YOSYS Synthesis Report
Generated: ${new Date().toISOString()}

## Statistics
- Cells: ${result.statistics.cells}
- Nets: ${result.statistics.nets}
- Area: ${result.statistics.area}

## Warnings (${result.warnings.length})
${result.warnings.map(w => `- ${w}`).join('\n')}

## Errors (${result.errors.length})
${result.errors.map(e => `- ${e}`).join('\n')}

## Files Generated
- Netlist: ${result.netlistFile}
- Log: ${result.logFile}
`;
  }

  private async runCommand(args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const process = spawn(this.yosysPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
      let stdout = '';
      let stderr = '';

      process.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      process.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      process.on('close', (code) => {
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(stderr));
        }
      });
    });
  }

  isYosysAvailable(): boolean {
    return this.isAvailable;
  }

  setYosysPath(path: string): void {
    this.yosysPath = path;
    this.checkAvailability();
  }
}
