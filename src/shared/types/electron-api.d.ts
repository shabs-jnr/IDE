// src/shared/types/electron-api.d.ts
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ToolStatus {
  yosys: boolean;
  openroad: boolean;
  opensta: boolean;
  magic: boolean;
}

export interface ElectronAPI {
  project: {
    create: (projectData: any) => Promise<ApiResponse>;
    open: (projectPath: string) => Promise<ApiResponse<any>>;
    getCurrent: () => Promise<ApiResponse<any>>;
  };
  file: {
    save: (filePath: string, content: string) => Promise<ApiResponse>;
    read: (filePath: string) => Promise<ApiResponse<string>>;
    list: (directoryPath: string) => Promise<ApiResponse<string[]>>;
    create: (filePath: string, content?: string) => Promise<ApiResponse>;
  };
  tools: {
    yosysSynthesize: (config: any) => Promise<ApiResponse>;
    runSynthesis: (filePath: string) => Promise<ApiResponse>;
    openroadRun: (config: any) => Promise<ApiResponse>;
    openstaAnalyze: (config: any) => Promise<ApiResponse>;
    magicCheck: (config: any) => Promise<ApiResponse>;
    checkToolAvailability: () => Promise<ApiResponse<ToolStatus>>;
  };
  dialog: {
    openProject: () => Promise<ApiResponse>;
    saveFile: (options: any) => Promise<ApiResponse>;
  };
  on: (channel: string, callback: Function) => void;
  removeAllListeners: (channel: string) => void;
}