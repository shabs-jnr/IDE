import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface OpenSTAConfig {
  netlistFile: string;
  constraints: string[];
  projectPath: string;
  technology?: string;
}

export interface OpenSTAResult {
  reportFile: string;
  logFile: string;
  timingViolations: any[];
  statistics: any;
}

export class OpenSTAAgent extends EventEmitter {
  private openstaPath: string;
  private isAvailable: boolean = false;

  constructor(openstaPath?: string) {
    super();
    this.openstaPath = openstaPath || 'sta';
    this.checkAvailability();
  }

  private async checkAvailability(): Promise<void> {
    try {
      await this.runCommand(['--version']);
      this.isAvailable = true;
      console.log('OPEN-STA is available');
    } catch (error) {
      console.warn('OPEN-STA not available - will show warning in UI');
      this.isAvailable = false;
    }
  }

  async analyzeTiming(config: OpenSTAConfig): Promise<OpenSTAResult> {
    try {
      const scriptPath = await this.generateSTAScript(config);
      const result = await this.runSTA(scriptPath, config);
      
      this.emit('timingAnalysisComplete', result);
      return result;
    } catch (error) {
      console.error('OPEN-STA analysis error:', error);
      this.emit('timingError', error);
      throw error;
    }
  }

  private async generateSTAScript(config: OpenSTAConfig): Promise<string> {
    const scriptContent = this.createSTAScript(config);
    const scriptPath = path.join(config.projectPath, 'scripts', 'sta.tcl');
    
    await fs.ensureDir(path.dirname(scriptPath));
    await fs.writeFile(scriptPath, scriptContent, 'utf8');
    
    return scriptPath;
  }

  private createSTAScript(config: OpenSTAConfig): string {
    const { netlistFile, constraints, technology = 'sky130' } = config;
    
    return `# OPEN-STA Timing Analysis Script
# Technology: ${technology}

# Read libraries
read_liberty ${this.getLibPath(technology)}

# Read netlist
read_verilog ${netlistFile}
link_design

# Read constraints
${constraints.map(c => `read_sdc ${c}`).join('\n')}

# Update timing
update_timing

# Generate reports
report_timing -format text > ${path.join(config.projectPath, 'reports', 'timing_report.txt')}
report_constraint -all_violators > ${path.join(config.projectPath, 'reports', 'constraint_violations.txt')}

exit
`;
  }

  private getLibPath(technology: string): string {
    const libPaths: Record<string, string> = {
      sky130: '/usr/share/pdk/sky130A/libs.ref/sky130_fd_sc_hd/lib/sky130_fd_sc_hd__tt_025C_1v80.lib',
    };
    return libPaths[technology] || libPaths.sky130;
  }

  private async runSTA(scriptPath: string, config: OpenSTAConfig): Promise<OpenSTAResult> {
    return new Promise((resolve, reject) => {
      const logPath = path.join(config.projectPath, 'logs', 'opensta.log');
      
      const args = ['-c', scriptPath];
      const process = spawn(this.openstaPath, args, {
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
          await fs.ensureDir(path.dirname(logPath));
          await fs.writeFile(logPath, stdout + '\n' + stderr, 'utf8');

          const result: OpenSTAResult = {
            reportFile: path.join(config.projectPath, 'reports', 'timing_report.txt'),
            logFile: logPath,
            timingViolations: this.parseViolations(stdout),
            statistics: this.parseStatistics(stdout),
          };

          if (code === 0) {
            resolve(result);
          } else {
            reject(new Error(`OPEN-STA analysis failed with code ${code}`));
          }
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  private parseViolations(stdout: string): any[] {
    // Parse timing violations from OPEN-STA output
    return [];
  }

  private parseStatistics(stdout: string): any {
    return {
      // Parse OPEN-STA statistics
      worstSlack: 0,
      totalViolations: 0,
    };
  }

  private async runCommand(args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const process = spawn(this.openstaPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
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
}
