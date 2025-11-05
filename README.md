# EDA IDE - AI-Powered EDA Development Environment

An intelligent Integrated Development Environment (IDE) specifically designed for the RTL-to-GDSII workflow with Sky130 PDK integration. Built with Electron, TypeScript, and React, featuring a multi-agent AI system for automated assistance throughout the design process.

## 🚀 Features

### Core IDE Features
- **Project Management**: Create, open, and manage EDA projects with structured directories
- **File System Watcher**: Real-time monitoring of project files and changes
- **Multi-language Support**: Verilog and SystemVerilog with syntax highlighting and linting
- **Plugin Architecture**: Extensible system for different hardware description languages

### AI-Powered Assistance
- **RTL Code Generation**: Generate Verilog/SystemVerilog code using Gemini API
- **Intelligent Analysis**: Parse and analyze tool reports with AI-powered suggestions
- **Context-Aware Help**: AI assistant that understands your design context
- **Automated Constraint Generation**: Generate timing and design constraints automatically

### EDA Tool Integration
- **YOSYS**: RTL synthesis with netlist generation
- **OPEN-ROAD**: Floorplanning, placement, routing, and CTS
- **OPEN-STA**: Static timing analysis
- **MAGIC**: DRC checking and LVS verification with NETGEN

### Multi-Agent System
- **Orchestrator Agent**: Coordinates workflow and tool execution
- **RTL Generator Agent**: AI-powered code generation
- **Analysis Agent**: Intelligent report parsing and suggestions
- **Tool Agents**: Specialized agents for each EDA tool
- **Vector Database**: Semantic search and code retrieval

## 🛠️ Technology Stack

- **Frontend**: React, TypeScript, Styled Components
- **Backend**: Electron, Node.js
- **AI Integration**: Google Gemini API, ChromaDB
- **EDA Tools**: YOSYS, OPEN-ROAD, OPEN-STA, MAGIC
- **Build System**: Webpack, TypeScript Compiler

## 📦 Installation

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- EDA Tools (YOSYS, OPEN-ROAD, OPEN-STA, MAGIC)
- Sky130 PDK

### Setup
1. Clone the repository:
```bash
git clone <repository-url>
cd eda-ide
```

2. Install dependencies:
```bash
npm install
```

3. Configure EDA tools and Sky130 PDK paths in settings

4. Set up Gemini API key for AI features

5. Build and run:
```bash
npm run dev
```

## 🏗️ Project Structure

```
eda-ide/
├── src/
│   ├── main/                 # Electron main process
│   │   ├── main.ts          # Main application entry
│   │   ├── project-manager.ts # Project management
│   │   └── file-watcher.ts  # File system monitoring
│   ├── renderer/             # React UI components
│   │   ├── components/       # UI components
│   │   ├── styles/          # CSS styles
│   │   └── App.tsx          # Main React app
│   ├── agents/               # AI agents
│   │   ├── orchestrator/    # Workflow coordination
│   │   ├── rtl-generator/   # RTL code generation
│   │   ├── yosys/           # YOSYS integration
│   │   ├── openroad/        # OPEN-ROAD integration
│   │   ├── opensta/         # OPEN-STA integration
│   │   ├── magic/           # MAGIC integration
│   │   └── analysis/        # Report analysis
│   ├── plugins/              # Language plugins
│   │   ├── verilog-plugin.ts # Verilog support
│   │   └── plugin-manager.ts # Plugin system
│   ├── database/              # Vector database
│   │   └── vector-database.ts # ChromaDB integration
│   └── tools/                # EDA tool wrappers
├── package.json
├── tsconfig.json
└── webpack.config.js
```

## 🔧 Configuration

### EDA Tools Configuration
Configure tool paths in project settings:
```json
{
  "tools": {
    "yosys": {
      "enabled": true,
      "path": "/usr/bin/yosys"
    },
    "openroad": {
      "enabled": true,
      "path": "/usr/bin/openroad",
      "dockerImage": "openroad/flow-scripts"
    },
    "opensta": {
      "enabled": true,
      "path": "/usr/bin/sta"
    },
    "magic": {
      "enabled": true,
      "path": "/usr/bin/magic"
    }
  }
}
```

### AI Configuration
Set up Gemini API key for AI features:
```json
{
  "ai": {
    "geminiApiKey": "your-api-key-here",
    "vectorDatabase": {
      "enabled": true,
      "path": "./database/chroma"
    }
  }
}
```

## 🚀 Usage

### Creating a New Project
1. Launch EDA IDE
2. Click "Create New Project"
3. Enter project name and select directory
4. Choose technology (default: sky130)
5. Click "Create Project"

### RTL Code Generation
1. Open the AI Assistant panel
2. Describe the circuit you want to generate
3. Click "Generate RTL" or use quick actions
4. Review and modify the generated code

### Running EDA Tools
1. **Synthesis**: Click "Run Synthesis" to synthesize RTL with YOSYS
2. **Place & Route**: Click "Run P&R" to run OPEN-ROAD
3. **Timing Analysis**: Click "Timing Analysis" to run OPEN-STA
4. **DRC/LVS**: Click "DRC/LVS" to run MAGIC checks

### AI Analysis
- Reports are automatically analyzed by AI agents
- Suggestions and recommendations appear in the AI Assistant
- Context-aware help based on your design

## 🔌 Plugin Development

### Creating a Language Plugin
```typescript
export class CustomLanguagePlugin implements LanguagePlugin {
  name = 'custom-language';
  version = '1.0.0';
  extensions = ['.custom'];
  language = 'custom';

  syntaxHighlighter: SyntaxHighlighter = new CustomSyntaxHighlighter();
  linter: Linter = new CustomLinter();
  formatter: Formatter = new CustomFormatter();
  autoComplete: AutoComplete = new CustomAutoComplete();
  aiContextProvider = (code: string) => this.provideAIContext(code);
  toolIntegration: ToolIntegration = new CustomToolIntegration();
}
```

## 🤖 AI Agent Development

### Creating a Custom Agent
```typescript
export class CustomAgent extends EventEmitter {
  async processData(data: any): Promise<any> {
    // Implement your agent logic
    this.emit('processingComplete', result);
    return result;
  }
}
```

## 📊 Workflow Stages

1. **RTL Generation**: AI-assisted Verilog/SystemVerilog code generation
2. **Synthesis**: YOSYS synthesis to generate netlist
3. **Floorplanning**: OPEN-ROAD floorplanning and placement
4. **Routing**: OPEN-ROAD routing and CTS
5. **Timing Analysis**: OPEN-STA static timing analysis
6. **DRC/LVS**: MAGIC design rule checking and layout vs. schematic
7. **Completion**: Final GDSII file generation

## 🐛 Troubleshooting

### Common Issues
- **Tool Not Found**: Ensure EDA tools are installed and in PATH
- **API Key Error**: Verify Gemini API key is correctly configured
- **Permission Issues**: Check file permissions for project directory
- **Docker Issues**: Ensure Docker is running for OPEN-ROAD

### Debug Mode
Run with debug logging:
```bash
npm run dev -- --debug
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Sky130 PDK team for the open-source PDK
- OpenROAD project for the open-source EDA tools
- Google for the Gemini AI API
- Electron and React communities

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Join our community discussions

---

**EDA IDE** - Empowering hardware designers with AI-powered tools for the modern RTL-to-GDSII workflow.

