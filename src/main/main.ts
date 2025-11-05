import { app, BrowserWindow, Menu, ipcMain, dialog } from 'electron';
import * as path from 'path';
import { ProjectManager } from './project-manager';
import { FileWatcher } from './file-watcher';
import { AgentOrchestrator } from '../agents/orchestrator/orchestrator';

class EDAMainProcess {
  private mainWindow: BrowserWindow | null = null;
  private projectManager: ProjectManager;
  private fileWatcher: FileWatcher;
  private agentOrchestrator: AgentOrchestrator;

  constructor() {
    this.projectManager = new ProjectManager();
    this.fileWatcher = new FileWatcher();
    this.agentOrchestrator = new AgentOrchestrator();
    this.setupIPC();
  }

  private createWindow(): void {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1200,
      minHeight: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js'),
      },
      titleBarStyle: 'default',
      show: false,
    });

    // Load the renderer
    if (process.env.NODE_ENV === 'development') {
      this.mainWindow.loadURL('http://localhost:3000');
      this.mainWindow.webContents.openDevTools();
    } else {
      this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }

    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow?.show();
    });

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });
  }

  private setupIPC(): void {
    // Project management IPC
    ipcMain.handle('project:create', async (event, projectData) => {
      const project = await this.projectManager.createProject(projectData);
      if (project) {
        // Initialize orchestrator context for the new project
        await this.agentOrchestrator.initializeContext(project.path, project.settings);
      }
      return project;
    });

    ipcMain.handle('project:open', async (event, projectPath) => {
      const project = await this.projectManager.openProject(projectPath);
      if (project) {
        // Initialize orchestrator context for the opened project
        await this.agentOrchestrator.initializeContext(project.path, project.settings);
      }
      return project;
    });

    ipcMain.handle('project:get-current', () => {
      return this.projectManager.getCurrentProject();
    });

    // File operations IPC
    ipcMain.handle('file:save', async (event, filePath, content) => {
      return await this.projectManager.saveFile(filePath, content);
    });

    ipcMain.handle('file:read', async (event, filePath) => {
      return await this.projectManager.readFile(filePath);
    });

    ipcMain.handle('file:list', async (event, directoryPath) => {
      return await this.projectManager.listFiles(directoryPath);
    });

    ipcMain.handle('file:create', async (event, filePath, initialContent = '') => {
      return await this.projectManager.createFile(filePath, initialContent);
    });

    // AI Agent IPC
    ipcMain.handle('ai:generate-rtl', async (event, prompt) => {
      // Ensure context is initialized before generating RTL
      const currentProject = this.projectManager.getCurrentProject();
      if (currentProject && !this.agentOrchestrator.getCurrentContext()) {
        await this.agentOrchestrator.initializeContext(currentProject.path, currentProject.settings);
      }
      return await this.agentOrchestrator.generateRTL(prompt);
    });

    ipcMain.handle('ai:analyze-report', async (event, reportPath, toolType) => {
      return await this.agentOrchestrator.analyzeReport(reportPath, toolType);
    });

    // EDA Tool IPC
    ipcMain.handle('tool:yosys:synthesize', async (event, config) => {
      return await this.agentOrchestrator.runYosysSynthesis(config);
    });

    ipcMain.handle('tool:openroad:run', async (event, config) => {
      return await this.agentOrchestrator.runOpenRoad(config);
    });

    ipcMain.handle('tool:opensta:analyze', async (event, config) => {
      return await this.agentOrchestrator.runOpenSTA(config);
    });

    ipcMain.handle('tool:magic:check', async (event, config) => {
      return await this.agentOrchestrator.runMagicCheck(config);
    });

    // Dialog IPC
    ipcMain.handle('dialog:open-project', async () => {
      const result = await dialog.showOpenDialog(this.mainWindow!, {
        properties: ['openDirectory'],
        title: 'Open EDA Project',
      });
      return result;
    });

    ipcMain.handle('dialog:save-file', async (event, options) => {
      const result = await dialog.showSaveDialog(this.mainWindow!, options);
      return result;
    });
  }
// In your main process file
ipcMain.handle('file:list', async (_, directoryPath) => {
  try {
    const files = await fs.readdir(directoryPath);
    return { success: true, data: files };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Similar for other handlers
  private createMenu(): void {
    const template: Electron.MenuItemConstructorOptions[] = [
      {
        label: 'File',
        submenu: [
          {
            label: 'New Project',
            accelerator: 'CmdOrCtrl+Shift+N',
            click: () => {
              this.mainWindow?.webContents.send('menu:new-project');
            },
          },
          {
            label: 'Open Project',
            accelerator: 'CmdOrCtrl+O',
            click: async () => {
              const result = await dialog.showOpenDialog(this.mainWindow!, {
                properties: ['openDirectory'],
                title: 'Open EDA Project',
              });
              if (!result.canceled && result.filePaths.length > 0) {
                this.mainWindow?.webContents.send('menu:open-project', result.filePaths[0]);
              }
            },
          },
          { type: 'separator' },
          {
            label: 'Exit',
            accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
            click: () => {
              app.quit();
            },
          },
        ],
      },
      {
        label: 'Edit',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
        ],
      },
      {
        label: 'View',
        submenu: [
          { role: 'reload' },
          { role: 'forceReload' },
          { role: 'toggleDevTools' },
          { type: 'separator' },
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' },
        ],
      },
      {
        label: 'Tools',
        submenu: [
          {
            label: 'RTL Generator',
            accelerator: 'CmdOrCtrl+Shift+R',
            click: () => {
              this.mainWindow?.webContents.send('menu:rtl-generator');
            },
          },
          {
            label: 'Run Synthesis',
            accelerator: 'CmdOrCtrl+Shift+S',
            click: () => {
              this.mainWindow?.webContents.send('menu:run-synthesis');
            },
          },
          {
            label: 'Run P&R',
            accelerator: 'CmdOrCtrl+Shift+P',
            click: () => {
              this.mainWindow?.webContents.send('menu:run-pnr');
            },
          },
        ],
      },
      {
        label: 'Help',
        submenu: [
          {
            label: 'About EDA IDE',
            click: () => {
              dialog.showMessageBox(this.mainWindow!, {
                type: 'info',
                title: 'About EDA IDE',
                message: 'EDA IDE v1.0.0',
                detail: 'AI-powered EDA IDE for RTL-to-GDSII workflow with Sky130 PDK',
              });
            },
          },
        ],
      },
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
  }

  public initialize(): void {
    app.whenReady().then(() => {
      this.createWindow();
      this.createMenu();

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          this.createWindow();
        }
      });
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.on('before-quit', () => {
      this.fileWatcher.stopWatching();
      this.agentOrchestrator.cleanup();
    });
  }
}

// Initialize the application
const edaApp = new EDAMainProcess();
edaApp.initialize();

