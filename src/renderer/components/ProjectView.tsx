import React, { useState, useEffect, useCallback } from 'react';
import styled from 'styled-components';
import { ProjectData } from '../../main/project-manager';
import * as path from 'path';
import { RTLGeneratorAgent } from '../../agents/rtl-generator/rtl-generator-agent';

// Import the shared Electron API types
import type { ElectronAPI } from '@/types/electron-api';

// Extend the Window interface to include our electronAPI
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
// Extend the Window interface to include our electronAPI
declare global {
  interface Window {
    electronAPI: {
      project: {
        create: (projectData: any) => Promise<{ success: boolean; error?: string }>;
        open: (projectPath: string) => Promise<{ success: boolean; data?: any; error?: string }>;
        getCurrent: () => Promise<{ success: boolean; data?: any; error?: string }>;
      };
      file: {
        save: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>;
        read: (filePath: string) => Promise<{ success: boolean; data?: string; error?: string }>;
        list: (directoryPath: string) => Promise<{ success: boolean; data?: string[]; error?: string }>;
        create: (filePath: string, content?: string) => Promise<{ success: boolean; error?: string }>;
      };
      tools: {
        yosysSynthesize: (config: any) => Promise<any>;
        runSynthesis: (filePath: string) => Promise<{ success: boolean; data?: any; error?: string }>;
        openroadRun: (config: any) => Promise<any>;
        openstaAnalyze: (config: any) => Promise<any>;
        magicCheck: (config: any) => Promise<any>;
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
      dialog: {
        openProject: () => Promise<any>;
        saveFile: (options: any) => Promise<any>;
      };
      on: (channel: string, callback: Function) => void;
      removeAllListeners: (channel: string) => void;
    };
  }
}

// Helper type for API responses
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

// Interfaces
interface ChatMessage {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
}

interface ProjectViewProps {
  project: ProjectData;
}

// Styled Components
const ProjectContainer = styled.div`
  display: flex;
  height: 100vh;
  width: 100vw;
  background-color: #1e1e1e;
  color: #ffffff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  overflow: hidden;
`;

const EditorWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const Sidebar = styled.div`
  width: 300px;
  background-color: #252526;
  border-right: 1px solid #3e3e42;
  display: flex;
  flex-direction: column;
`;

const SidebarHeader = styled.div`
  padding: 16px;
  border-bottom: 1px solid #3e3e42;
  background-color: #2d2d30;
`;

const ProjectName = styled.h2`
  margin: 0 0 4px 0;
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
`;

const ProjectPath = styled.div`
  color: #cccccc;
  font-size: 12px;
  word-break: break-all;
`;

const FileTree = styled.div`
  flex: 1;
  padding: 8px;
  overflow-y: auto;
`;

const FileItem = styled.div<{ isSelected: boolean }>`
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  background-color: ${props => props.isSelected ? '#37373d' : 'transparent'};
  color: ${props => props.isSelected ? '#ffffff' : '#cccccc'};
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 2px 0;
  
  &:hover {
    background-color: #2a2d2e;
  }
`;

const EditorArea = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: #1e1e1e;
  overflow: hidden;
`;

const EditorToolbar = styled.div`
  display: flex;
  padding: 8px 16px;
  background-color: #252526;
  border-bottom: 1px solid #3e3e42;
`;

const ToolButton = styled.button`
  background-color: #0e639c;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 6px 12px;
  margin-right: 8px;
  font-size: 13px;
  cursor: pointer;
  display: flex;
  align-items: center;
  
  &:disabled {
    background-color: #3c3c3c;
    color: #858585;
    cursor: not-allowed;
  }
  
  &:hover:not(:disabled) {
    background-color: #1177bb;
  }
`;

const EditorContent = styled.div`
  flex: 1;
  padding: 16px;
  overflow: auto;
  background-color: #1e1e1e;
  color: #d4d4d4;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.5;
  white-space: pre-wrap;
`;

const AIAssistantPanel = styled.div<{ isOpen: boolean }>`
  width: 350px;
  background-color: #252526;
  border-left: 1px solid #3e3e42;
  display: flex;
  flex-direction: column;
  transition: transform 0.3s ease;
  transform: ${props => props.isOpen ? 'translateX(0)' : 'translateX(100%)'};
`;

const AIAssistantHeader = styled.div`
  padding: 12px 16px;
  border-bottom: 1px solid #3e3e42;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #2d2d30;
`;

const AIAssistantTitle = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #ffffff;
`;

const ToggleButton = styled.button`
  background: none;
  border: none;
  color: #cccccc;
  cursor: pointer;
  font-size: 16px;
  padding: 4px;
  
  &:hover {
    color: #ffffff;
  }
`;

const ChatContainer = styled.div`
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const MessageBubble = styled.div<{ isUser: boolean }>`
  max-width: 80%;
  padding: 8px 12px;
  border-radius: 8px;
  background-color: ${props => props.isUser ? '#0e639c' : '#2d2d30'};
  color: ${props => props.isUser ? '#ffffff' : '#d4d4d4'};
  align-self: ${props => props.isUser ? 'flex-end' : 'flex-start'};
  font-size: 14px;
  line-height: 1.4;
  word-wrap: break-word;
`;
const [toolStatus, setToolStatus] = useState<ToolStatus>({
  yosys: false,
  openroad: false,
  opensta: false,
  magic: false,
});
const InputContainer = styled.div`
  padding: 12px;
  border-top: 1px solid #3e3e42;
  background-color: #252526;
`;

const MessageInput = styled.textarea`
  width: 100%;
  min-height: 80px;
  padding: 8px 12px;
  border: 1px solid #3e3e42;
  border-radius: 4px;
  background-color: #3c3c3c;
  color: #d4d4d4;
  font-family: inherit;
  font-size: 14px;
  line-height: 1.5;
  resize: none;
  outline: none;
  
  &:focus {
    border-color: #0078d4;
  }
`;

const SendButton = styled.button`
  margin-top: 8px;
  padding: 6px 12px;
  background-color: #0e639c;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  align-self: flex-end;
  
  &:disabled {
    background-color: #3c3c3c;
    color: #858585;
    cursor: not-allowed;
  }
  
  &:hover:not(:disabled) {
    background-color: #1177bb;
  }
`;

const StatusBar = styled.div`
  padding: 4px 12px;
  background-color: #0078d4;
  color: white;
  font-size: 12px;
  display: flex;
  justify-content: space-between;
`;

const StatusItem = styled.span`
  margin-right: 16px;
`;

const ProjectView: React.FC<ProjectViewProps> = ({ project }) => {
  // State management
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [fileTree, setFileTree] = useState<string[]>([]);
  const [rtlGenerator, setRTLGenerator] = useState<RTLGeneratorAgent | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isAIChatOpen, setIsAIChatOpen] = useState(true);
  const [toolStatus, setToolStatus] = useState({
    yosys: false,
    openroad: false,
    opensta: false,
    magic: false
  });

  // Load file tree on component mount
  useEffect(() => {
    const loadFileTree = async () => {
      try {
        const response = await window.electronAPI.file.list(project.path) as unknown as ApiResponse<string[]>;
        if (response.success) {
          setFileTree(response.data || []);
        } else {
          throw new Error(response.error || 'Failed to load file tree');
        }
      } catch (err) {
        console.error('Failed to load file tree:', err);
        setError(err instanceof Error ? err.message : 'Failed to load project files');
      }
    };

    loadFileTree();
  }, [project.path]);

  // Handle file selection
  const handleFileSelect = async (filePath: string) => {
    try {
      const response = await window.electronAPI.file.read(filePath) as unknown as ApiResponse<string>;
      if (response.success) {
        setSelectedFile(filePath);
        setFileContent(response.data || '');
      } else {
        throw new Error(response.error || 'Failed to read file');
      }
    } catch (err) {
      console.error('Failed to read file:', err);
      setError(err instanceof Error ? err.message : `Failed to read file: ${filePath}`);
    }
  };

  // Save current file
  const handleSaveFile = async () => {
    if (!selectedFile) return;
    
    try {
      const response = await window.electronAPI.file.save(selectedFile, fileContent);
      if (response.success) {
        setSuccess('File saved successfully');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        throw new Error(response.error || 'Failed to save file');
      }
    } catch (err) {
      console.error('Failed to save file:', err);
      setError(err instanceof Error ? err.message : 'Failed to save file');
    }
  };

  // Generate RTL code
  const handleGenerateRTL = async () => {
    if (!aiPrompt.trim() || !rtlGenerator) return;
    
    setIsGenerating(true);
    setError(null);
    
    try {
      if (!rtlGenerator.isInitialized) {
        throw new Error('RTL Generator is not properly initialized');
      }
      
      const response = await rtlGenerator.generateCode(aiPrompt, {
        technology: project.technology,
        projectPath: project.path,
      });
      
      // Save generated RTL to a file
      const fileName = `generated_${Date.now()}.v`;
      const filePath = path.join(project.path, 'src', fileName);
      const result = await window.electronAPI.file.create(filePath, response.content || '');
      
      if (result.success) {
        // Update file tree and select the new file
        const filesResponse = await window.electronAPI.file.list(project.path);
        if (filesResponse.success && filesResponse.data) {
          setFileTree(filesResponse.data);
          await handleFileSelect(filePath);
          setSuccess('RTL generated successfully');
          setTimeout(() => setSuccess(null), 3000);
        } else {
          throw new Error(filesResponse.error || 'Failed to update file list');
        }
      } else {
        throw new Error(result.error || 'Failed to save generated RTL');
      }
    } catch (err) {
      console.error('Error generating RTL:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate RTL');
    } finally {
      setIsGenerating(false);
    }
  };

  // Run synthesis
  const handleRunSynthesis = async () => {
    if (!selectedFile) {
      setError('Please select a file to synthesize');
      return;
    }
    
    try {
      const response = await window.electronAPI.tools.runSynthesis(selectedFile);
      if (response.success) {
        setSuccess('Synthesis completed successfully');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        throw new Error(response.error || 'Synthesis failed');
      }
    } catch (err) {
      console.error('Synthesis error:', err);
      setError(err instanceof Error ? err.message : 'Failed to run synthesis');
    }
  };
const checkTools = async () => {
  try {
    const response = await window.electronAPI.tools.checkToolAvailability();
    if (response.success) {
      setToolStatus(response.data || {
        yosys: false,
        openroad: false,
        opensta: false,
        magic: false,
      });
    } else {
      throw new Error(response.error);
    }
  } catch (error) {
    console.error('Failed to check tool availability:', error);
    setToolStatus({
      yosys: false,
      openroad: false,
      opensta: false,
      magic: false,
    });
  }
};
  // Handle chat message send
  const handleSendMessage = async () => {
    if (!currentMessage.trim()) return;
    
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: currentMessage,
      isUser: true,
      timestamp: new Date()
    };
    
    setChatMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    useEffect(() => {
  // Other initialization code...
  checkTools();
}, []);
    // Simulate AI response
    setTimeout(() => {
      const aiMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        content: 'I am an AI assistant. How can I help you with your RTL design today?',
        isUser: false,
        timestamp: new Date()
      };
      setChatMessages(prev => [...prev, aiMessage]);
    }, 1000);
  };

  // Handle key down in message input
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Check tool availability on component mount
  useEffect(() => {
    const checkTools = async () => {
      try {
        // Cast the response to our ApiResponse type
        const response = await (window.electronAPI.tools as any).checkToolAvailability() as ApiResponse<{
          yosys: boolean;
          openroad: boolean;
          opensta: boolean;
          magic: boolean;
        }>;

        if (response.success) {
          setToolStatus({
            yosys: response.data?.yosys || false,
            openroad: response.data?.openroad || false,
            opensta: response.data?.opensta || false,
            magic: response.data?.magic || false
          });
        } else {
          throw new Error(response.error || 'Failed to check tool availability');
        }
      } catch (err) {
        console.error('Failed to check tool availability:', err);
        // Set default tool status to false if check fails
        setToolStatus({
          yosys: false,
          openroad: false,
          opensta: false,
          magic: false
        });
      }
    };
    
    checkTools();
  }, []);

  return (
    <ProjectContainer>
      <Sidebar>
        <SidebarHeader>
          <ProjectName>{project.name}</ProjectName>
          <ProjectPath>{project.path}</ProjectPath>
        </SidebarHeader>
        <FileTree>
          {fileTree.map((file, index) => (
            <FileItem 
              key={index} 
              isSelected={file === selectedFile}
              onClick={() => handleFileSelect(file)}
            >
              {path.basename(file)}
            </FileItem>
          ))}
        </FileTree>
      </Sidebar>
      
      <EditorWrapper>
        <EditorToolbar>
          <ToolButton onClick={handleSaveFile} disabled={!selectedFile}>
            Save
          </ToolButton>
          <ToolButton onClick={handleGenerateRTL} disabled={isGenerating}>
            {isGenerating ? 'Generating...' : 'Generate RTL'}
          </ToolButton>
          <ToolButton 
            onClick={handleRunSynthesis} 
            disabled={!selectedFile || !toolStatus.yosys}
            title={toolStatus.yosys ? '' : 'Yosys not available'}
          >
            Run Synthesis
          </ToolButton>
        </EditorToolbar>
        
        <EditorContent>
          {selectedFile ? (
            <pre>{fileContent}</pre>
          ) : (
            <div>Select a file to edit</div>
          )}
        </EditorContent>
        
        <StatusBar>
          <div>
            <StatusItem>File: {selectedFile ? path.basename(selectedFile) : 'None'}</StatusItem>
            <StatusItem>Status: {isGenerating ? 'Processing...' : 'Ready'}</StatusItem>
          </div>
          <div>
            <StatusItem>Yosys: {toolStatus.yosys ? '✅' : '❌'}</StatusItem>
            <StatusItem>OpenROAD: {toolStatus.openroad ? '✅' : '❌'}</StatusItem>
            <StatusItem>OpenSTA: {toolStatus.opensta ? '✅' : '❌'}</StatusItem>
            <StatusItem>Magic: {toolStatus.magic ? '✅' : '❌'}</StatusItem>
          </div>
        </StatusBar>
      </EditorWrapper>
      
      <AIAssistantPanel isOpen={isAIChatOpen}>
        <AIAssistantHeader>
          <AIAssistantTitle>AI Assistant</AIAssistantTitle>
          <ToggleButton onClick={() => setIsAIChatOpen(false)}>×</ToggleButton>
        </AIAssistantHeader>
        
        <ChatContainer>
          {chatMessages.map((message) => (
            <MessageBubble key={message.id} isUser={message.isUser}>
              {message.content}
            </MessageBubble>
          ))}
        </ChatContainer>
        
        <InputContainer>
          <MessageInput
            value={currentMessage}
            onChange={(e) => setCurrentMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me anything about your RTL design..."
            rows={3}
          />
          <ToolButton 
  onClick={handleRunSynthesis} 
  disabled={!selectedFile || !toolStatus.yosys}
  title={toolStatus.yosys ? '' : 'Yosys not available'}
>
  Run Synthesis
</ToolButton>
          <SendButton 
            onClick={handleSendMessage} 
            disabled={!currentMessage.trim() || isGenerating}
          >
            Send
          </SendButton>
        </InputContainer>
      </AIAssistantPanel>
      
      {!isAIChatOpen && (
        <button 
          onClick={() => setIsAIChatOpen(true)}
          style={{
            position: 'absolute',
            right: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            background: '#0e639c',
            color: 'white',
            border: 'none',
            padding: '8px',
            cursor: 'pointer',
            borderTopLeftRadius: '4px',
            borderBottomLeftRadius: '4px',
          }}
        >
          AI
        </button>
      )}
      
      {error && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: '#f8d7da',
          color: '#721c24',
          padding: '12px 24px',
          borderRadius: '4px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>⚠️</span>
          <span>{error}</span>
          <button 
            onClick={() => setError(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#721c24',
              cursor: 'pointer',
              marginLeft: '12px',
              fontWeight: 'bold'
            }}
          >
            ×
          </button>
        </div>
      )}
      
      {success && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: '#d4edda',
          color: '#155724',
          padding: '12px 24px',
          borderRadius: '4px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>✓</span>
          <span>{success}</span>
          <button 
            onClick={() => setSuccess(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#155724',
              cursor: 'pointer',
              marginLeft: '12px',
              fontWeight: 'bold'
            }}
          >
            ×
          </button>
        </div>
      )}
    </ProjectContainer>
  );
};

export default ProjectView;
