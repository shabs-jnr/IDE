import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface MagicConfig {
  netlistFile: string;
  gdsiiFile: string;
  projectPath: string;
  technology?: string;
}

export interface MagicResult {
  drcReport: string;
  lvsReport: string;
  logFile: string;
  violations: any[];
}

export class MagicAgent extends EventEmitter {
  private magicPath: string;
  private netgenPath: string;
  private isAvailable: boolean = false;

  constructor(magicPath?: string, netgenPath?: string) {
    super();
    this.magicPath = magicPath || 'magic';
    this.netgenPath = netgenPath || 'netgen';
    this.checkAvailability();
  }

  private async checkAvailability(): Promise<void> {
    try {
      await this.runCommand(this.magicPath, ['-v']);
      await this.runCommand(this.netgenPath, ['-v']);
      this.isAvailable = true;
      console.log('MAGIC/NETGEN is available');
    } catch (error) {
      console.warn('MAGIC/NETGEN not available - will show warning in UI');
      this.isAvailable = false;
    }
  }

  async runDRCAndLVS(config: MagicConfig): Promise<MagicResult> {
    try {
      const drcResult = await this.runDRC(config);
      const lvsResult = await this.runLVS(config);
      
      const result: MagicResult = {
        drcReport: drcResult.reportFile,
        lvsReport: lvsResult.reportFile,
        logFile: path.join(config.projectPath, 'logs', 'magic.log'),
        violations: [...drcResult.violations, ...lvsResult.violations],
      };

      this.emit('drcComplete', drcResult);
      this.emit('lvsComplete', lvsResult);
      
      return result;
    } catch (error) {
      console.error('MAGIC check error:', error);
      this.emit('checkError', error);
      throw error;
    }
  }

  private async runDRC(config: MagicConfig): Promise<{ reportFile: string; violations: any[] }> {
    const scriptPath = await this.generateDRCScript(config);
    const reportPath = path.join(config.projectPath, 'reports', 'drc_report.txt');
    
    return new Promise((resolve, reject) => {
      const args = ['-noconsole', '-dnull', scriptPath];
      const process = spawn(this.magicPath, args, {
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
          await fs.writeFile(reportPath, stdout + '\n' + stderr, 'utf8');
          
          const violations = this.parseDRCViolations(stdout);
          
          resolve({
            reportFile: reportPath,
            violations,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  private async runLVS(config: MagicConfig): Promise<{ reportFile: string; violations: any[] }> {
    const scriptPath = await this.generateLVSScript(config);
    const reportPath = path.join(config.projectPath, 'reports', 'lvs_report.txt');
    
    return new Promise((resolve, reject) => {
      const args = ['-batch', scriptPath];
      const process = spawn(this.netgenPath, args, {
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
          await fs.writeFile(reportPath, stdout + '\n' + stderr, 'utf8');
          
          const violations = this.parseLVSViolations(stdout);
          
          resolve({
            reportFile: reportPath,
            violations,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  private async generateDRCScript(config: MagicConfig): Promise<string> {
    const scriptContent = `# MAGIC DRC Script
load ${config.gdsiiFile}
drc check
drc catchup
drc count
quit
`;
    
    const scriptPath = path.join(config.projectPath, 'scripts', 'drc.tcl');
    await fs.ensureDir(path.dirname(scriptPath));
    await fs.writeFile(scriptPath, scriptContent, 'utf8');
    
    return scriptPath;
  }

  private async generateLVSScript(config: MagicConfig): Promise<string> {
    const scriptContent = `# NETGEN LVS Script
lvs ${config.gdsiiFile} ${config.netlistFile} ${this.getTechFile(config.technology || 'sky130')} lvs_report.txt
quit
`;
    
    const scriptPath = path.join(config.projectPath, 'scripts', 'lvs.tcl');
    await fs.ensureDir(path.dirname(scriptPath));
    await fs.writeFile(scriptPath, scriptContent, 'utf8');
    
    return scriptPath;
  }

  private getTechFile(technology: string): string {
    const techFiles: Record<string, string> = {
      sky130: '/usr/share/pdk/sky130A/libs.tech/netgen/sky130_setup.tcl',
    };
    return techFiles[technology] || techFiles.sky130;
  }

  private parseDRCViolations(output: string): any[] {
    // Parse DRC violations from MAGIC output
    return [];
  }

  private parseLVSViolations(output: string): any[] {
    // Parse LVS violations from NETGEN output
    return [];
  }

  private async runCommand(command: string, args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const process = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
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
