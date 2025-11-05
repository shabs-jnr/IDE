import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI } from '../shared/types/electron-api';


const electronAPI: ElectronAPI = {
  project: {
    create: (projectData) => ipcRenderer.invoke('project:create', projectData),
    open: (projectPath) => ipcRenderer.invoke('project:open', projectPath),
    getCurrent: () => ipcRenderer.invoke('project:get-current'),
  },
  file: {
    save: (filePath, content) => ipcRenderer.invoke('file:save', filePath, content),
    read: (filePath) => ipcRenderer.invoke('file:read', filePath),
    list: (directoryPath) => ipcRenderer.invoke('file:list', directoryPath),
    create: (filePath, content = '') => ipcRenderer.invoke('file:create', filePath, content),
  },
  tools: {
    yosysSynthesize: (config) => ipcRenderer.invoke('tool:yosys:synthesize', config),
    runSynthesis: (filePath) => ipcRenderer.invoke('tool:yosys:run-synthesis', filePath),
    openroadRun: (config) => ipcRenderer.invoke('tool:openroad:run', config),
    openstaAnalyze: (config) => ipcRenderer.invoke('tool:opensta:analyze', config),
    magicCheck: (config) => ipcRenderer.invoke('tool:magic:check', config),
    checkToolAvailability: () => ipcRenderer.invoke('tool:check-availability'),
  },
  dialog: {
    openProject: () => ipcRenderer.invoke('dialog:open-project'),
    saveFile: (options) => ipcRenderer.invoke('dialog:save-file', options),
  },
  on: (channel, callback) => {
    const validChannels = [
      'menu:new-project',
      'menu:open-project',
      'menu:rtl-generator',
      'menu:run-synthesis',
      'menu:run-pnr',
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_, ...args) => callback(...args));
    }
  },
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Project management
  project: {
    create: (projectData: any) => ipcRenderer.invoke('project:create', projectData),
    open: (projectPath: string) => ipcRenderer.invoke('project:open', projectPath),
    getCurrent: () => ipcRenderer.invoke('project:get-current'),
  },

  // File operations
  file: {
    save: (filePath: string, content: string) => ipcRenderer.invoke('file:save', filePath, content),
    read: (filePath: string) => ipcRenderer.invoke('file:read', filePath),
    list: (directoryPath: string) => ipcRenderer.invoke('file:list', directoryPath),
    create: (filePath: string, initialContent?: string) => ipcRenderer.invoke('file:create', filePath, initialContent || ''),
  },

  // AI operations
  ai: {
    generateRTL: (prompt: string) => ipcRenderer.invoke('ai:generate-rtl', prompt),
    analyzeReport: (reportPath: string, toolType: string) => ipcRenderer.invoke('ai:analyze-report', reportPath, toolType),
  },

  // EDA Tool operations
  tools: {
    yosysSynthesize: (config: any) => ipcRenderer.invoke('tool:yosys:synthesize', config),
    runSynthesis: (filePath: string) => ipcRenderer.invoke('tool:yosys:run-synthesis', filePath),
    openroadRun: (config: any) => ipcRenderer.invoke('tool:openroad:run', config),
    openstaAnalyze: (config: any) => ipcRenderer.invoke('tool:opensta:analyze', config),
    magicCheck: (config: any) => ipcRenderer.invoke('tool:magic:check', config),
    checkToolAvailability: () => ipcRenderer.invoke('tool:check-availability'),
  },

  // Dialog operations
  dialog: {
    openProject: () => ipcRenderer.invoke('dialog:open-project'),
    saveFile: (options: any) => ipcRenderer.invoke('dialog:save-file', options),
  },

  // Event listeners
  on: (channel: string, callback: Function) => {
    const validChannels = [
      'menu:new-project',
      'menu:open-project',
      'menu:rtl-generator',
      'menu:run-synthesis',
      'menu:run-pnr',
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  },

  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
});

// Type definitions for the exposed API
declare global {
  interface Window {
    electronAPI: {
      project: {
        create: (projectData: any) => Promise<any>;
        open: (projectPath: string) => Promise<any>;
        getCurrent: () => Promise<any>;
      };
      file: {
        save: (filePath: string, content: string) => Promise<boolean>;
        read: (filePath: string) => Promise<string>;
        list: (directoryPath: string) => Promise<string[]>;
        create: (filePath: string, initialContent?: string) => Promise<boolean>;
      };
      ai: {
        generateRTL: (prompt: string) => Promise<any>;
        analyzeReport: (reportPath: string, toolType: string) => Promise<any>;
      };
      tools: {
        yosysSynthesize: (config: any) => Promise<any>;
        runSynthesis: (filePath: string) => Promise<boolean>;
        openroadRun: (config: any) => Promise<any>;
        openstaAnalyze: (config: any) => Promise<any>;
        magicCheck: (config: any) => Promise<any>;
      };
      dialog: {
        openProject: () => Promise<any>;
        saveFile: (options: any) => Promise<any>;
      };
      on: (channel: string, callback: Function) => void;
      removeAllListeners: (channel: string) => void;
    };
  }
}

