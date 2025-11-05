import React, { useState } from 'react';
import styled from 'styled-components';
import { ProjectData } from '../../main/project-manager';

const WelcomeContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
`;

const Logo = styled.div`
  font-size: 4rem;
  font-weight: bold;
  margin-bottom: 1rem;
  color: #ffffff;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
`;

const Subtitle = styled.div`
  font-size: 1.2rem;
  margin-bottom: 3rem;
  color: #e0e0e0;
  text-align: center;
`;

const ButtonContainer = styled.div`
  display: flex;
  gap: 2rem;
  margin-bottom: 2rem;
`;

const ActionButton = styled.button`
  padding: 1rem 2rem;
  font-size: 1.1rem;
  font-weight: 600;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.3);

  &:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  }

  &:active {
    transform: translateY(0);
  }
`;

const SettingsButton = styled.button`
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.1);
  color: #e0e0e0;
  border: 1px solid rgba(255, 255, 255, 0.2);

  &:hover {
    background: rgba(255, 255, 255, 0.2);
  }
`;

const Modal = styled.div<{ isOpen: boolean }>`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: ${props => props.isOpen ? 'flex' : 'none'};
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background: #2d2d2d;
  padding: 2rem;
  border-radius: 12px;
  width: 90%;
  max-width: 500px;
  border: 1px solid #404040;
`;

const ModalTitle = styled.h2`
  margin: 0 0 1.5rem 0;
  color: #ffffff;
  font-size: 1.5rem;
`;

const FormGroup = styled.div`
  margin-bottom: 1.5rem;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 0.5rem;
  color: #e0e0e0;
  font-weight: 500;
`;

const Input = styled.input`
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #555;
  border-radius: 6px;
  background: #1e1e1e;
  color: #ffffff;
  font-size: 1rem;

  &:focus {
    outline: none;
    border-color: #667eea;
  }
`;

const TextArea = styled.textarea`
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #555;
  border-radius: 6px;
  background: #1e1e1e;
  color: #ffffff;
  font-size: 1rem;
  resize: vertical;
  min-height: 80px;

  &:focus {
    outline: none;
    border-color: #667eea;
  }
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
`;

const ModalButton = styled.button<{ variant?: 'primary' | 'secondary' }>`
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s ease;

  ${props => props.variant === 'primary' ? `
    background: #667eea;
    color: #ffffff;
    
    &:hover {
      background: #5a6fd8;
    }
  ` : `
    background: #555;
    color: #ffffff;
    
    &:hover {
      background: #666;
    }
  `}
`;

interface WelcomeScreenProps {
  onProjectCreated: (project: ProjectData) => void;
  onProjectOpened: (project: ProjectData) => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onProjectCreated, onProjectOpened }) => {
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isOpening, setIsOpening] = useState(false);

  const [newProjectData, setNewProjectData] = useState({
    name: '',
    path: '',
    description: '',
    technology: 'sky130',
  });

  const handleCreateProject = async () => {
    if (!newProjectData.name.trim()) {
      alert('Please enter a project name');
      return;
    }

    setIsCreating(true);
    try {
      const project = await window.electronAPI.project.create(newProjectData);
      if (project) {
        onProjectCreated(project);
        setShowNewProjectModal(false);
        setNewProjectData({ name: '', path: '', description: '', technology: 'sky130' });
      }
    } catch (error) {
      console.error('Error creating project:', error);
      alert('Failed to create project');
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenProject = async () => {
    setIsOpening(true);
    try {
      const result = await window.electronAPI.dialog.openProject();
      if (!result.canceled && result.filePaths.length > 0) {
        const project = await window.electronAPI.project.open(result.filePaths[0]);
        if (project) {
          onProjectOpened(project);
        }
      }
    } catch (error) {
      console.error('Error opening project:', error);
      alert('Failed to open project');
    } finally {
      setIsOpening(false);
    }
  };

  const handleBrowsePath = async () => {
    try {
      const result = await window.electronAPI.dialog.openProject();
      if (!result.canceled && result.filePaths.length > 0) {
        setNewProjectData(prev => ({ ...prev, path: result.filePaths[0] }));
      }
    } catch (error) {
      console.error('Error browsing path:', error);
    }
  };

  return (
    <WelcomeContainer>
      <Logo>EDA IDE</Logo>
      <Subtitle>
        AI-powered EDA IDE for RTL-to-GDSII workflow<br />
        with Sky130 PDK integration
      </Subtitle>
      
      <ButtonContainer>
        <ActionButton onClick={() => setShowNewProjectModal(true)}>
          Create New Project
        </ActionButton>
        <ActionButton onClick={handleOpenProject} disabled={isOpening}>
          {isOpening ? 'Opening...' : 'Open Project'}
        </ActionButton>
      </ButtonContainer>

      <SettingsButton onClick={() => setShowSettingsModal(true)}>
        Settings
      </SettingsButton>

      {/* New Project Modal */}
      <Modal isOpen={showNewProjectModal}>
        <ModalContent>
          <ModalTitle>Create New Project</ModalTitle>
          
          <FormGroup>
            <Label>Project Name</Label>
            <Input
              type="text"
              value={newProjectData.name}
              onChange={(e) => setNewProjectData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Enter project name"
            />
          </FormGroup>

          <FormGroup>
            <Label>Project Path</Label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Input
                type="text"
                value={newProjectData.path}
                onChange={(e) => setNewProjectData(prev => ({ ...prev, path: e.target.value }))}
                placeholder="Select project directory"
                style={{ flex: 1 }}
              />
              <ModalButton onClick={handleBrowsePath}>
                Browse
              </ModalButton>
            </div>
          </FormGroup>

          <FormGroup>
            <Label>Description (Optional)</Label>
            <TextArea
              value={newProjectData.description}
              onChange={(e) => setNewProjectData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Enter project description"
            />
          </FormGroup>

          <FormGroup>
            <Label>Technology</Label>
            <Input
              type="text"
              value={newProjectData.technology}
              onChange={(e) => setNewProjectData(prev => ({ ...prev, technology: e.target.value }))}
              placeholder="sky130"
            />
          </FormGroup>

          <ButtonGroup>
            <ModalButton onClick={() => setShowNewProjectModal(false)}>
              Cancel
            </ModalButton>
            <ModalButton variant="primary" onClick={handleCreateProject} disabled={isCreating}>
              {isCreating ? 'Creating...' : 'Create Project'}
            </ModalButton>
          </ButtonGroup>
        </ModalContent>
      </Modal>

      {/* Settings Modal */}
      <Modal isOpen={showSettingsModal}>
        <ModalContent>
          <ModalTitle>Settings</ModalTitle>
          <p style={{ color: '#e0e0e0' }}>
            Settings panel will be implemented in the next phase.
          </p>
          <ButtonGroup>
            <ModalButton onClick={() => setShowSettingsModal(false)}>
              Close
            </ModalButton>
          </ButtonGroup>
        </ModalContent>
      </Modal>
    </WelcomeContainer>
  );
};

export default WelcomeScreen;
