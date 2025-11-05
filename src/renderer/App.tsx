import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import styled from 'styled-components';
import WelcomeScreen from './components/WelcomeScreen';
import ProjectView from './components/ProjectView';
import { ProjectData } from '../main/project-manager';

const AppContainer = styled.div`
  height: 100vh;
  width: 100vw;
  background-color: #1e1e1e;
  color: #ffffff;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
`;

const App: React.FC = () => {
  const [currentProject, setCurrentProject] = useState<ProjectData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if there's a current project
    const checkCurrentProject = async () => {
      try {
        const project = await window.electronAPI.project.getCurrent();
        if (project) {
          setCurrentProject(project);
        }
      } catch (error) {
        console.error('Error checking current project:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkCurrentProject();

    // Listen for menu events
    const handleNewProject = () => {
      setCurrentProject(null);
    };

    const handleOpenProject = (projectPath: string) => {
      window.electronAPI.project.open(projectPath).then((project) => {
        if (project) {
          setCurrentProject(project);
        }
      });
    };

    window.electronAPI.on('menu:new-project', handleNewProject);
    window.electronAPI.on('menu:open-project', handleOpenProject);

    return () => {
      window.electronAPI.removeAllListeners('menu:new-project');
      window.electronAPI.removeAllListeners('menu:open-project');
    };
  }, []);

  const handleProjectCreated = (project: ProjectData) => {
    setCurrentProject(project);
  };

  const handleProjectOpened = (project: ProjectData) => {
    setCurrentProject(project);
  };

  if (isLoading) {
    return (
      <AppContainer>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          fontSize: '18px'
        }}>
          Loading EDA IDE...
        </div>
      </AppContainer>
    );
  }

  return (
    <AppContainer>
      <Routes>
        <Route 
          path="/" 
          element={
            currentProject ? (
              <Navigate to="/project" replace />
            ) : (
              <WelcomeScreen 
                onProjectCreated={handleProjectCreated}
                onProjectOpened={handleProjectOpened}
              />
            )
          } 
        />
        <Route 
          path="/project" 
          element={
            currentProject ? (
              <ProjectView project={currentProject} />
            ) : (
              <Navigate to="/" replace />
            )
          } 
        />
      </Routes>
    </AppContainer>
  );
};

export default App;

