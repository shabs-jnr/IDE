# EDA Tools Installation Guide

## 🛠️ Required EDA Tools

Your EDA IDE requires the following open-source EDA tools to function properly:

### 1. YOSYS (RTL Synthesis)
**Download**: https://github.com/YosysHQ/yosys
**Windows Installation**:
```bash
# Using Chocolatey
choco install yosys

# Or download from GitHub releases
# https://github.com/YosysHQ/yosys/releases
```

### 2. OPEN-ROAD (Place & Route)
**Download**: https://github.com/The-OpenROAD-Project/OpenROAD
**Windows Installation**:
```bash
# Using conda
conda install -c conda-forge openroad

# Or use Docker
docker pull openroad/flow-scripts
```

### 3. OPEN-STA (Static Timing Analysis)
**Download**: https://github.com/The-OpenROAD-Project/OpenSTA
**Windows Installation**:
```bash
# Using conda
conda install -c conda-forge opensta

# Or build from source
```

### 4. MAGIC (Layout Editor & DRC)
**Download**: https://github.com/RTimothyEdwards/magic
**Windows Installation**:
```bash
# Using MSYS2
pacman -S magic

# Or build from source
```

### 5. Sky130 PDK
**Download**: https://github.com/google/skywater-pdk
**Installation**:
```bash
git clone https://github.com/google/skywater-pdk.git
cd skywater-pdk
make timing
```

## 🚀 Quick Setup (Recommended)

### Option 1: Use Conda (Easiest)
```bash
# Install conda if you don't have it
# Download from: https://docs.conda.io/en/latest/miniconda.html

# Create EDA environment
conda create -n eda-tools python=3.9
conda activate eda-tools

# Install tools
conda install -c conda-forge yosys openroad opensta magic
```

### Option 2: Use Docker
```bash
# Pull EDA tools container
docker pull openroad/flow-scripts

# Run with volume mount
docker run -it -v $(pwd):/workspace openroad/flow-scripts
```

### Option 3: Windows Subsystem for Linux (WSL2)
```bash
# Install WSL2
wsl --install

# Install tools in WSL2
sudo apt update
sudo apt install yosys openroad opensta magic
```

## 🔧 Configuration

After installing the tools, update your system PATH to include:
- YOSYS installation directory
- OPEN-ROAD installation directory  
- OPEN-STA installation directory
- MAGIC installation directory

## ✅ Verification

Test your installation:
```bash
yosys --version
openroad --version
sta --version
magic -v
```

## 🆘 Troubleshooting

### Common Issues:

1. **"Command not found" errors**:
   - Add tool directories to your system PATH
   - Restart your terminal/IDE after PATH changes

2. **Permission errors**:
   - Run as administrator (Windows)
   - Check file permissions

3. **Missing dependencies**:
   - Install required system libraries
   - Use package managers (conda, chocolatey, etc.)

### Getting Help:
- Check tool documentation
- Visit GitHub issues for each tool
- Join EDA community forums

## 🎯 Next Steps

Once tools are installed:
1. Restart EDA IDE
2. Check tool status in the status bar
3. Try generating RTL code with AI
4. Run synthesis workflow

**Note**: You can still use the AI RTL generator and project management features even without the EDA tools installed!




