# EDA IDE Development

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- EDA Tools (YOSYS, OPEN-ROAD, OPEN-STA, MAGIC)
- Sky130 PDK

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```

### Build
```bash
npm run build
```

## Project Structure

- `src/main/` - Electron main process
- `src/renderer/` - React UI
- `src/agents/` - AI agents
- `src/plugins/` - Language plugins
- `src/database/` - Vector database
- `src/tools/` - EDA tool wrappers

## Configuration

### EDA Tools
Configure tool paths in project settings or environment variables.

### AI Integration
Set Gemini API key in settings for AI features.

## Architecture

### Multi-Agent System
- Orchestrator: Workflow coordination
- RTL Generator: AI code generation
- Analysis: Report parsing
- Tool Agents: EDA tool integration

### Plugin System
Extensible architecture for different HDLs and tools.

## Development Guidelines

1. Follow TypeScript best practices
2. Use React hooks and functional components
3. Implement proper error handling
4. Add comprehensive logging
5. Write unit tests for critical functions

## Testing

```bash
npm test
```

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Add tests
5. Submit PR

