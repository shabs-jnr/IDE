// Shared type definitions for Electron API

// Base interface that matches the preload.ts definitions
interface BaseElectronAPI {
  project: {
    create: (projectData: any) => Promise<any>;
    open: (projectPath: string) => Promise<any>;
    getCurrent: () => Promise<any>;
  };
  file: {
    save: (filePath: string, content: string) => Promise<boolean>;
    read: (filePath: string) => Promise<string>;
    list: (directoryPath: string) => Promise<string[]>;
    create: (filePath: string, content?: string) => Promise<boolean>;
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
}

// Extended interface with our custom types
export interface ElectronAPI extends BaseElectronAPI {
  // Project management
  project: {
    create: (projectData: any) => Promise<{ success: boolean; error?: string }>;
    open: (projectPath: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    getCurrent: () => Promise<{ success: boolean; data?: any; error?: string }>;
  };

  // File operations
  file: {
    save: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
    read: (filePath: string) => Promise<{ success: boolean; data?: string; error?: string }>;
    list: (directoryPath: string) => Promise<{ success: boolean; data?: string[]; error?: string }>;
    create: (filePath: string, content?: string) => Promise<{ success: boolean; error?: string }>;
  };

  // AI operations
  ai: {
    generateRTL: (prompt: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    analyzeReport: (reportPath: string, toolType: string) => Promise<{ success: boolean; data?: any; error?: string }>;
  };

  // EDA Tool operations
  tools: {
    yosysSynthesize: (config: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    runSynthesis: (filePath: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    openroadRun: (config: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    openstaAnalyze: (config: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    magicCheck: (config: any) => Promise<{ success: boolean; data?: any; error?: string }>;
    checkToolAvailability: () => Promise<{
      success: boolean;
      data?: {
        yosys: boolean;
        openroad: boolean;
        opensta: boolean;
        magic: boolean;
      };
      error?: string;
    }>;
  };

  // Dialog operations
  dialog: {
    openProject: () => Promise<{ success: boolean; data?: any; error?: string }>;
    saveFile: (options: any) => Promise<{ success: boolean; data?: any; error?: string }>;
  };

  // Event listeners
  on: (channel: string, callback: Function) => void;
  removeAllListeners: (channel: string) => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
