import { EventEmitter } from 'events';
import { RTLGeneratorAgent } from '../rtl-generator/rtl-generator-agent';
import { YosysAgent } from '../yosys/yosys-agent';
import { OpenRoadAgent } from '../openroad/openroad-agent';
import { OpenSTAAgent } from '../opensta/opensta-agent';
import { MagicAgent } from '../magic/magic-agent';
import { AnalysisAgent } from '../analysis/analysis-agent';
import { VectorDatabase } from '../../database/vector-database';

export interface AgentConfig {
  geminiApiKey?: string;
  vectorDatabasePath?: string;
  toolPaths?: {
    yosys?: string;
    openroad?: string;
    opensta?: string;
    magic?: string;
  };
}

export interface WorkflowContext {
  projectPath: string;
  currentStage: WorkflowStage;
  files: {
    rtl?: string[];
    netlist?: string;
    constraints?: string[];
    gdsii?: string;
    reports?: string[];
  };
  settings: any;
}

export enum WorkflowStage {
  RTL_GENERATION = 'rtl_generation',
  SYNTHESIS = 'synthesis',
  FLOORPLANNING = 'floorplanning',
  PLACEMENT = 'placement',
  CTS = 'cts',
  ROUTING = 'routing',
  TIMING_ANALYSIS = 'timing_analysis',
  DRC_CHECK = 'drc_check',
  LVS_CHECK = 'lvs_check',
  COMPLETE = 'complete',
}

export class AgentOrchestrator extends EventEmitter {
  private rtlGenerator: RTLGeneratorAgent;
  private yosysAgent: YosysAgent;
  private openroadAgent: OpenRoadAgent;
  private openstaAgent: OpenSTAAgent;
  private magicAgent: MagicAgent;
  private analysisAgent: AnalysisAgent;
  private vectorDatabase: VectorDatabase;
  private currentContext: WorkflowContext | null = null;

  constructor(config?: AgentConfig) {
    super();
    
    // Initialize vector database
    this.vectorDatabase = new VectorDatabase(config?.vectorDatabasePath);
    
    // Use provided API key or fall back to environment variable
    const apiKey = config?.geminiApiKey || process.env.GEMINI_API_KEY;
    this.rtlGenerator = new RTLGeneratorAgent(apiKey);
    this.yosysAgent = new YosysAgent(config?.toolPaths?.yosys);
    this.openroadAgent = new OpenRoadAgent(config?.toolPaths?.openroad);
    this.openstaAgent = new OpenSTAAgent(config?.toolPaths?.opensta);
    this.magicAgent = new MagicAgent(config?.toolPaths?.magic);
    this.analysisAgent = new AnalysisAgent();

    this.setupAgentEventHandlers();
  }

  private setupAgentEventHandlers(): void {
    // RTL Generator events
    this.rtlGenerator.on('codeGenerated', (data: any) => {
      this.emit('rtlGenerated', data);
    });

    this.rtlGenerator.on('error', (error: any) => {
      this.emit('rtlGenerationError', error);
    });

    // YOSYS events
    this.yosysAgent.on('synthesisComplete', (data: any) => {
      this.emit('synthesisComplete', data);
    });

    this.yosysAgent.on('synthesisError', (error: any) => {
      this.emit('synthesisError', error);
    });

    // OPEN-ROAD events
    this.openroadAgent.on('floorplanComplete', (data: any) => {
      this.emit('floorplanComplete', data);
    });

    this.openroadAgent.on('placementComplete', (data: any) => {
      this.emit('placementComplete', data);
    });

    this.openroadAgent.on('routingComplete', (data: any) => {
      this.emit('routingComplete', data);
    });

    this.openroadAgent.on('pnrError', (error: any) => {
      this.emit('pnrError', error);
    });

    // OPEN-STA events
    this.openstaAgent.on('timingAnalysisComplete', (data: any) => {
      this.emit('timingAnalysisComplete', data);
    });

    this.openstaAgent.on('timingError', (error: any) => {
      this.emit('timingError', error);
    });

    // MAGIC events
    this.magicAgent.on('drcComplete', (data: any) => {
      this.emit('drcComplete', data);
    });

    this.magicAgent.on('lvsComplete', (data: any) => {
      this.emit('lvsComplete', data);
    });

    this.magicAgent.on('checkError', (error: any) => {
      this.emit('checkError', error);
    });
  }

  async initializeContext(projectPath: string, settings: any): Promise<void> {
    this.currentContext = {
      projectPath,
      currentStage: WorkflowStage.RTL_GENERATION,
      files: {},
      settings,
    };

    // Initialize vector database for the project
    await this.vectorDatabase.initialize(projectPath);
    
    this.emit('contextInitialized', this.currentContext);
  }

  async generateRTL(prompt: string): Promise<any> {
    if (!this.currentContext) {
      throw new Error('No workflow context initialized');
    }

    try {
      // Generate RTL code using AI
      const rtlCode = await this.rtlGenerator.generateCode(prompt, {
        technology: 'sky130',
        projectPath: this.currentContext.projectPath,
      });

      // Store in vector database for future reference
      await this.vectorDatabase.storeCode(rtlCode.content, {
        type: 'rtl',
        prompt,
        technology: 'sky130',
        timestamp: new Date(),
      });

      // Update context
      this.currentContext.files.rtl = this.currentContext.files.rtl || [];
      this.currentContext.files.rtl.push(rtlCode.fileName);

      return rtlCode;
    } catch (error) {
      console.error('RTL generation error:', error);
      throw error;
    }
  }

  async runYosysSynthesis(config: any): Promise<any> {
    if (!this.currentContext) {
      throw new Error('No workflow context initialized');
    }

    try {
      this.currentContext.currentStage = WorkflowStage.SYNTHESIS;
      
      const result = await this.yosysAgent.synthesize({
        rtlFiles: this.currentContext.files.rtl || [],
        projectPath: this.currentContext.projectPath,
        ...config,
      });

      // Update context with netlist
      this.currentContext.files.netlist = result.netlistFile;

      return result;
    } catch (error) {
      console.error('YOSYS synthesis error:', error);
      throw error;
    }
  }

  async runOpenRoad(config: any): Promise<any> {
    if (!this.currentContext) {
      throw new Error('No workflow context initialized');
    }

    try {
      this.currentContext.currentStage = WorkflowStage.FLOORPLANNING;
      
      const result = await this.openroadAgent.runPlaceAndRoute({
        netlistFile: this.currentContext.files.netlist,
        constraints: this.currentContext.files.constraints || [],
        projectPath: this.currentContext.projectPath,
        ...config,
      });

      // Update context with GDSII file
      this.currentContext.files.gdsii = result.gdsiiFile;

      return result;
    } catch (error) {
      console.error('OPEN-ROAD error:', error);
      throw error;
    }
  }

  async runOpenSTA(config: any): Promise<any> {
    if (!this.currentContext) {
      throw new Error('No workflow context initialized');
    }

    try {
      this.currentContext.currentStage = WorkflowStage.TIMING_ANALYSIS;
      
      const result = await this.openstaAgent.analyzeTiming({
        netlistFile: this.currentContext.files.netlist,
        constraints: this.currentContext.files.constraints || [],
        projectPath: this.currentContext.projectPath,
        ...config,
      });

      // Update context with reports
      this.currentContext.files.reports = this.currentContext.files.reports || [];
      this.currentContext.files.reports.push(result.reportFile);

      return result;
    } catch (error) {
      console.error('OPEN-STA error:', error);
      throw error;
    }
  }

  async runMagicCheck(config: any): Promise<any> {
    if (!this.currentContext) {
      throw new Error('No workflow context initialized');
    }

    try {
      this.currentContext.currentStage = WorkflowStage.DRC_CHECK;
      
      const result = await this.magicAgent.runDRCAndLVS({
        netlistFile: this.currentContext.files.netlist,
        gdsiiFile: this.currentContext.files.gdsii,
        projectPath: this.currentContext.projectPath,
        ...config,
      });

      // Update context with reports
      this.currentContext.files.reports = this.currentContext.files.reports || [];
      this.currentContext.files.reports.push(result.drcReport);
      this.currentContext.files.reports.push(result.lvsReport);

      return result;
    } catch (error) {
      console.error('MAGIC check error:', error);
      throw error;
    }
  }

  async analyzeReport(reportPath: string, toolType: string): Promise<any> {
    try {
      const analysis = await this.analysisAgent.analyzeReport(reportPath, toolType);
      
      // Store analysis in vector database
      await this.vectorDatabase.storeAnalysis(JSON.stringify(analysis), {
        toolType,
        reportPath,
        timestamp: new Date(),
        violations: analysis.summary.violations,
        warnings: analysis.summary.warnings,
      });

      return analysis;
    } catch (error) {
      console.error('Report analysis error:', error);
      throw error;
    }
  }

  async detectWorkflowStage(): Promise<WorkflowStage> {
    if (!this.currentContext) {
      return WorkflowStage.RTL_GENERATION;
    }

    // Analyze current project state to determine workflow stage
    const hasRTL = this.currentContext.files.rtl && this.currentContext.files.rtl.length > 0;
    const hasNetlist = !!this.currentContext.files.netlist;
    const hasGDSII = !!this.currentContext.files.gdsii;
    const hasReports = this.currentContext.files.reports && this.currentContext.files.reports.length > 0;

    if (!hasRTL) return WorkflowStage.RTL_GENERATION;
    if (!hasNetlist) return WorkflowStage.SYNTHESIS;
    if (!hasGDSII) return WorkflowStage.FLOORPLANNING;
    if (!hasReports) return WorkflowStage.TIMING_ANALYSIS;
    
    return WorkflowStage.COMPLETE;
  }

  getCurrentContext(): WorkflowContext | null {
    return this.currentContext;
  }

  async cleanup(): Promise<void> {
    await this.vectorDatabase.close();
    this.removeAllListeners();
  }
}
