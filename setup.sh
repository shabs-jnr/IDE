#!/bin/bash

# EDA IDE Setup Script
# This script sets up the development environment for EDA IDE

set -e

echo "🚀 Setting up EDA IDE Development Environment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm first."
    exit 1
fi

echo "✅ npm $(npm -v) detected"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create necessary directories
echo "📁 Creating project directories..."
mkdir -p dist/main
mkdir -p dist/renderer
mkdir -p database/chroma
mkdir -p logs
mkdir -p temp

# Check for EDA tools
echo "🔧 Checking for EDA tools..."

check_tool() {
    if command -v "$1" &> /dev/null; then
        echo "✅ $1 found: $(which $1)"
        return 0
    else
        echo "⚠️  $1 not found in PATH"
        return 1
    fi
}

TOOLS_FOUND=0
check_tool "yosys" && ((TOOLS_FOUND++))
check_tool "openroad" && ((TOOLS_FOUND++))
check_tool "sta" && ((TOOLS_FOUND++))
check_tool "magic" && ((TOOLS_FOUND++))

if [ $TOOLS_FOUND -eq 0 ]; then
    echo "⚠️  No EDA tools found. Please install YOSYS, OPEN-ROAD, OPEN-STA, and MAGIC."
    echo "   You can still use the IDE for RTL generation and project management."
elif [ $TOOLS_FOUND -lt 4 ]; then
    echo "⚠️  Some EDA tools are missing. Full functionality requires all tools."
else
    echo "✅ All EDA tools found!"
fi

# Check for Sky130 PDK
echo "🔬 Checking for Sky130 PDK..."
if [ -d "/usr/share/pdk/sky130A" ] || [ -d "/opt/pdk/sky130A" ]; then
    echo "✅ Sky130 PDK found"
else
    echo "⚠️  Sky130 PDK not found. Please install Sky130 PDK for full functionality."
fi

# Create environment file template
echo "📝 Creating environment configuration template..."
cat > .env.template << EOF
# EDA IDE Environment Configuration

# AI Configuration
GEMINI_API_KEY=your_gemini_api_key_here

# EDA Tool Paths (optional, will use PATH if not specified)
YOSYS_PATH=/usr/bin/yosys
OPENROAD_PATH=/usr/bin/openroad
OPENSTA_PATH=/usr/bin/sta
MAGIC_PATH=/usr/bin/magic

# Sky130 PDK Path
SKY130_PDK_PATH=/usr/share/pdk/sky130A

# Database Configuration
VECTOR_DB_PATH=./database/chroma
EOF

# Create gitignore if it doesn't exist
if [ ! -f ".gitignore" ]; then
    echo "📝 Creating .gitignore..."
    cat > .gitignore << EOF
# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Build outputs
dist/
release/
build/

# Environment files
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Database
database/chroma/
*.db
*.sqlite

# Logs
logs/
*.log

# Temporary files
temp/
*.tmp
*.temp

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo
*~

# Project specific
outputs/
reports/
EOF
fi

# Build the project
echo "🔨 Building the project..."
npm run build

if [ $? -eq 0 ]; then
    echo "✅ Build successful!"
else
    echo "❌ Build failed. Please check the error messages above."
    exit 1
fi

echo ""
echo "🎉 EDA IDE setup complete!"
echo ""
echo "Next steps:"
echo "1. Copy .env.template to .env and configure your settings"
echo "2. Set your Gemini API key in .env for AI features"
echo "3. Run 'npm run dev' to start the development server"
echo "4. Run 'npm start' to launch the application"
echo ""
echo "For more information, see README.md and docs/README.md"
echo ""
echo "Happy coding! 🚀"





