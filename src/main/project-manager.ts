import * as fs from 'fs-extra';
import * as path from 'path';

// Simple UUID v4 implementation
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export interface ProjectData {
  id: string;
  name: string;
  path: string;
  createdAt: Date;
  lastModified: Date;
  description?: string;
  technology: string;
  settings: ProjectSettings;
}

export interface ProjectSettings {
  sky130PDK: {
    enabled: boolean;
    path?: string;
  };
  tools: {
    yosys: {
      enabled: boolean;
      path?: string;
    };
    openroad: {
      enabled: boolean;
      path?: string;
      dockerImage?: string;
    };
    opensta: {
      enabled: boolean;
      path?: string;
    };
    magic: {
      enabled: boolean;
      path?: string;
    };
  };
  ai: {
    geminiApiKey?: string;
    vectorDatabase: {
      enabled: boolean;
      path?: string;
    };
  };
}

export class ProjectManager {
  private currentProject: ProjectData | null = null;
  private readonly projectConfigFile = 'eda-project.json';

  async createProject(projectData: Partial<ProjectData>): Promise<ProjectData> {
    // If no path provided, create a default path
    let projectPath = projectData.path || '';
    if (!projectPath) {
      const projectName = projectData.name || 'Untitled Project';
      const sanitizedName = projectName.replace(/[^a-zA-Z0-9-_]/g, '_');
      projectPath = path.join(process.cwd(), 'projects', sanitizedName);
    }

    const project: ProjectData = {
      id: generateUUID(),
      name: projectData.name || 'Untitled Project',
      path: projectPath,
      createdAt: new Date(),
      lastModified: new Date(),
      description: projectData.description || '',
      technology: projectData.technology || 'sky130',
      settings: {
        sky130PDK: {
          enabled: true,
        },
        tools: {
          yosys: { enabled: true },
          openroad: { enabled: true },
          opensta: { enabled: true },
          magic: { enabled: true },
        },
        ai: {
          vectorDatabase: { enabled: true },
        },
        ...projectData.settings,
      },
    };

    // Create project directory structure
    await this.createProjectStructure(project.path);

    // Save project configuration
    await this.saveProjectConfig(project);

    this.currentProject = project;
    return project;
  }

  async openProject(projectPath: string): Promise<ProjectData | null> {
    try {
      const configPath = path.join(projectPath, this.projectConfigFile);
      
      if (!await fs.pathExists(configPath)) {
        throw new Error('Not a valid EDA project directory');
      }

      const configData = await fs.readJson(configPath);
      const project: ProjectData = {
        ...configData,
        path: projectPath,
        lastModified: new Date(),
      };

      this.currentProject = project;
      return project;
    } catch (error) {
      console.error('Error opening project:', error);
      return null;
    }
  }

  getCurrentProject(): ProjectData | null {
    return this.currentProject;
  }

  async saveFile(filePath: string, content: string): Promise<boolean> {
    try {
      if (!this.currentProject) {
        throw new Error('No project is currently open');
      }

      const fullPath = path.join(this.currentProject.path, filePath);
      await fs.ensureDir(path.dirname(fullPath));
      await fs.writeFile(fullPath, content, 'utf8');
      
      // Update project last modified
      if (this.currentProject) {
        this.currentProject.lastModified = new Date();
        await this.saveProjectConfig(this.currentProject);
      }

      return true;
    } catch (error) {
      console.error('Error saving file:', error);
      return false;
    }
  }

  async readFile(filePath: string): Promise<string> {
    try {
      if (!this.currentProject) {
        throw new Error('No project is currently open');
      }

      const fullPath = path.join(this.currentProject.path, filePath);
      return await fs.readFile(fullPath, 'utf8');
    } catch (error) {
      console.error('Error reading file:', error);
      throw error;
    }
  }

  async listFiles(directoryPath: string): Promise<string[]> {
    try {
      if (!this.currentProject) {
        throw new Error('No project is currently open');
      }

      const fullPath = path.join(this.currentProject.path, directoryPath);
      const files = await fs.readdir(fullPath);
      return files;
    } catch (error) {
      console.error('Error listing files:', error);
      return [];
    }
  }

  async createFile(filePath: string, content: string = ''): Promise<{ success: boolean; error?: string }> {
    try {
      const fullPath = path.join(this.currentProject?.path || '', filePath);
      
      // Check if file already exists
      if (await fs.pathExists(fullPath)) {
        return { success: false, error: 'File already exists' };
      }
      
      // Ensure directory exists
      const dir = path.dirname(fullPath);
      await fs.promises.mkdir(dir, { recursive: true });
      
      await fs.promises.writeFile(fullPath, content, 'utf-8');
      return { success: true };
    } catch (error) {
      console.error('Error creating file:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      };
    }
  }

  private async createProjectStructure(projectPath: string): Promise<void> {
    const directories = [
      'src',           // RTL source files
      'constraints',   // Timing and design constraints
      'scripts',       // Tool scripts
      'outputs',       // Tool outputs
      'reports',       // Analysis reports
      'logs',          // Tool logs
      'temp',          // Temporary files
      'database',      // Vector database
    ];

    for (const dir of directories) {
      await fs.ensureDir(path.join(projectPath, dir));
    }

    // Create initial files
    const initialFiles = {
      'src/README.md': '# RTL Source Files\n\nPlace your Verilog/SystemVerilog files here.',
      'constraints/README.md': '# Constraints\n\nPlace your timing and design constraint files here.',
      'scripts/README.md': '# Scripts\n\nPlace your tool scripts here.',
      'outputs/README.md': '# Outputs\n\nTool outputs will be saved here.',
      'reports/README.md': '# Reports\n\nAnalysis reports will be saved here.',
      '.gitignore': `# EDA IDE Project
outputs/
temp/
logs/
database/
*.log
*.tmp
`,
    };

    for (const [filePath, content] of Object.entries(initialFiles)) {
      await fs.writeFile(path.join(projectPath, filePath), content, 'utf8');
    }
  }

  private async saveProjectConfig(project: ProjectData): Promise<void> {
    const configPath = path.join(project.path, this.projectConfigFile);
    await fs.writeJson(configPath, project, { spaces: 2 });
  }

  async updateProjectSettings(settings: Partial<ProjectSettings>): Promise<void> {
    if (!this.currentProject) {
      throw new Error('No project is currently open');
    }

    this.currentProject.settings = {
      ...this.currentProject.settings,
      ...settings,
    };

    await this.saveProjectConfig(this.currentProject);
  }
}
