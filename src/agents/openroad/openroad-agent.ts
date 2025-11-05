import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import * as fs from 'fs-extra';
import * as path from 'path';

export interface OpenRoadConfig {
  netlistFile: string;
  constraints: string[];
  projectPath: string;
  technology?: string;
  dieArea?: { width: number; height: number };
}

export interface OpenRoadResult {
  gdsiiFile: string;
  reportFiles: string[];
  logFile: string;
  statistics: any;
}

export class OpenRoadAgent extends EventEmitter {
  private openroadPath: string;
  private dockerImage: string;
  private isAvailable: boolean = false;

  constructor(openroadPath?: string, dockerImage?: string) {
    super();
    this.openroadPath = openroadPath || 'openroad';
    this.dockerImage = dockerImage || 'openroad/flow-scripts';
    this.checkAvailability();
  }

  private async checkAvailability(): Promise<void> {
    try {
      await this.runCommand(['--version']);
      this.isAvailable = true;
      console.log('OPEN-ROAD is available');
    } catch (error) {
      console.warn('OPEN-ROAD not available - will show warning in UI');
      this.isAvailable = false;
    }
  }

  async runPlaceAndRoute(config: OpenRoadConfig): Promise<OpenRoadResult> {
    try {
      const scriptPath = await this.generatePnRScript(config);
      const result = await this.runPnR(scriptPath, config);
      
      this.emit('routingComplete', result);
      return result;
    } catch (error) {
      console.error('OPEN-ROAD P&R error:', error);
      this.emit('pnrError', error);
      throw error;
    }
  }

  private async generatePnRScript(config: OpenRoadConfig): Promise<string> {
    const scriptContent = this.createPnRScript(config);
    const scriptPath = path.join(config.projectPath, 'scripts', 'pnr.tcl');
    
    await fs.ensureDir(path.dirname(scriptPath));
    await fs.writeFile(scriptPath, scriptContent, 'utf8');
    
    return scriptPath;
  }

  private createPnRScript(config: OpenRoadConfig): string {
    const { netlistFile, constraints, technology = 'sky130' } = config;
    
    return `# OPEN-ROAD Place and Route Script
# Technology: ${technology}

# Read design
read_lef ${this.getLEFPath(technology)}
read_liberty ${this.getLibPath(technology)}
read_verilog ${netlistFile}

# Read constraints
${constraints.map(c => `read_sdc ${c}`).join('\n')}

# Link design
link_design

# Floorplan
floorplan -utilization 0.5 -aspect_ratio 1 -core_space 2

# Place
place_pins -random
global_placement -skip_initial_place
detailed_placement

# CTS
clock_tree_synthesis -root_buf CLKBUF_X1

# Route
global_routing
detailed_routing

# Write outputs
write_def ${path.join(config.projectPath, 'outputs', 'final.def')}
write_gds ${path.join(config.projectPath, 'outputs', 'final.gds')}

# Generate reports
report_design_area
report_timing
`;
  }

  private getLEFPath(technology: string): string {
    const lefPaths: Record<string, string> = {
      sky130: '/usr/share/pdk/sky130A/libs.ref/sky130_fd_sc_hd/lef/sky130_fd_sc_hd.lef',
    };
    return lefPaths[technology] || lefPaths.sky130;
  }

  private getLibPath(technology: string): string {
    const libPaths: Record<string, string> = {
      sky130: '/usr/share/pdk/sky130A/libs.ref/sky130_fd_sc_hd/lib/sky130_fd_sc_hd__tt_025C_1v80.lib',
    };
    return libPaths[technology] || libPaths.sky130;
  }

  private async runPnR(scriptPath: string, config: OpenRoadConfig): Promise<OpenRoadResult> {
    return new Promise((resolve, reject) => {
      const logPath = path.join(config.projectPath, 'logs', 'openroad_pnr.log');
      
      const args = ['-no_init', '-exit', scriptPath];
      const process = spawn(this.openroadPath, args, {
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

          const result: OpenRoadResult = {
            gdsiiFile: path.join(config.projectPath, 'outputs', 'final.gds'),
            reportFiles: [
              path.join(config.projectPath, 'reports', 'area_report.txt'),
              path.join(config.projectPath, 'reports', 'timing_report.txt'),
            ],
            logFile: logPath,
            statistics: this.parseStatistics(stdout),
          };

          if (code === 0) {
            resolve(result);
          } else {
            reject(new Error(`OPEN-ROAD P&R failed with code ${code}`));
          }
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  private parseStatistics(stdout: string): any {
    return {
      // Parse OPEN-ROAD statistics
      area: 0,
      timing: {},
    };
  }

  private async runCommand(args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const process = spawn(this.openroadPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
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
