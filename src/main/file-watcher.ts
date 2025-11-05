import * as chokidar from 'chokidar';
import * as path from 'path';
import { EventEmitter } from 'events';

export interface FileChangeEvent {
  type: 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir';
  path: string;
  relativePath: string;
  stats?: any;
}

export class FileWatcher extends EventEmitter {
  private watcher: chokidar.FSWatcher | null = null;
  private projectPath: string | null = null;
  private isWatching: boolean = false;

  startWatching(projectPath: string): void {
    if (this.isWatching) {
      this.stopWatching();
    }

    this.projectPath = projectPath;
    
    // Watch project directory with specific patterns
    this.watcher = chokidar.watch(projectPath, {
      ignored: [
        /(^|[\/\\])\../, // ignore dotfiles
        /node_modules/,
        /\.git/,
        /outputs\/.*\.log$/,
        /temp\/.*$/,
        /database\/.*$/,
      ],
      persistent: true,
      ignoreInitial: true,
      followSymlinks: false,
    });

    this.watcher
      .on('add', (filePath, stats) => this.handleFileEvent('add', filePath, stats))
      .on('change', (filePath, stats) => this.handleFileEvent('change', filePath, stats))
      .on('unlink', (filePath) => this.handleFileEvent('unlink', filePath))
      .on('addDir', (dirPath) => this.handleFileEvent('addDir', dirPath))
      .on('unlinkDir', (dirPath) => this.handleFileEvent('unlinkDir', dirPath))
      .on('error', (error) => {
        console.error('File watcher error:', error);
        this.emit('error', error);
      })
      .on('ready', () => {
        console.log('File watcher ready');
        this.isWatching = true;
        this.emit('ready');
      });

    console.log(`Started watching project: ${projectPath}`);
  }

  stopWatching(): void {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
    this.isWatching = false;
    this.projectPath = null;
    console.log('Stopped file watching');
  }

  private handleFileEvent(type: FileChangeEvent['type'], filePath: string, stats?: any): void {
    if (!this.projectPath) return;

    const relativePath = path.relative(this.projectPath, filePath);
    
    const event: FileChangeEvent = {
      type,
      path: filePath,
      relativePath,
      stats,
    };

    // Emit specific events for different file types
    this.emit('fileChange', event);
    
    // Emit specific events based on file extension
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.v':
      case '.sv':
        this.emit('rtlFileChange', event);
        break;
      case '.sdc':
        this.emit('constraintFileChange', event);
        break;
      case '.tcl':
        this.emit('scriptFileChange', event);
        break;
      case '.log':
        this.emit('logFileChange', event);
        break;
      case '.json':
        this.emit('configFileChange', event);
        break;
    }

    // Emit events based on directory
    if (relativePath.startsWith('src/')) {
      this.emit('sourceFileChange', event);
    } else if (relativePath.startsWith('outputs/')) {
      this.emit('outputFileChange', event);
    } else if (relativePath.startsWith('reports/')) {
      this.emit('reportFileChange', event);
    }
  }

  isCurrentlyWatching(): boolean {
    return this.isWatching;
  }

  getWatchedPath(): string | null {
    return this.projectPath;
  }

  // Method to manually trigger file analysis
  async analyzeFile(filePath: string): Promise<any> {
    if (!this.projectPath) {
      throw new Error('No project is being watched');
    }

    const relativePath = path.relative(this.projectPath, filePath);
    const ext = path.extname(filePath).toLowerCase();
    
    return {
      path: filePath,
      relativePath,
      extension: ext,
      isRTL: ['.v', '.sv'].includes(ext),
      isConstraint: ext === '.sdc',
      isScript: ext === '.tcl',
      isConfig: ext === '.json',
      directory: path.dirname(relativePath),
    };
  }
}

