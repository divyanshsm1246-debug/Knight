import React from 'react';
import { KnightProvider, useKnight } from './context/KnightContext';
import { AuthView } from './pages/AuthView';
import { Dashboard } from './pages/Dashboard';
import { TerminalPage } from './pages/TerminalPage';
import { StudioPage } from './pages/StudioPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { LivePreviewPage } from './pages/LivePreviewPage';
import { ArcadePage } from './pages/ArcadePage';
import { HardwarePage } from './pages/HardwarePage';
import { KnightAppPage } from './pages/KnightAppPage';
import { CommPage } from './pages/CommPage';
import { SocialPage } from './pages/SocialPage';
import { NotesPage } from './pages/NotesPage';
import { LinkDeployerPage } from './pages/LinkDeployerPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutAiPage, AboutPage, NotFoundPage } from './pages/InfoPages';
import { ToastContainer, FloatingDeviceControls } from './components/ToastContainer';
import { KnightVoiceHud } from './components/KnightVoiceHud';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { NotificationsModal } from './components/NotificationsModal';
import { EditProfileModal, ProfileModal, PublicProfileModal } from './components/ProfileModals';
import {
  AccountOpenModal,
  BusinessModal,
  DeviceModal,
  FeedbackModal,
  MicModals,
} from './components/UtilityModals';
import { NewProjectModal } from './components/NewProjectModal';
import { VideoCodeModal } from './components/VideoCodeModal';

const KnightShell: React.FC = () => {
  const { currentUser, activePage } = useKnight();

  const renderPage = () => {
    if (!currentUser) return <AuthView />;
    switch (activePage) {
      case 'dashboard':
        return <Dashboard />;
      case 'terminalPage':
        return <TerminalPage />;
      case 'studioPage':
        return <StudioPage />;
      case 'projectsPage':
        return <ProjectsPage />;
      case 'projectDetailPage':
        return <ProjectDetailPage />;
      case 'previewPage':
        return <LivePreviewPage />;
      case 'arcadePage':
        return <ArcadePage />;
      case 'hardwarePage':
        return <HardwarePage />;
      case 'knightAppPage':
        return <KnightAppPage />;
      case 'commPage':
        return <CommPage />;
      case 'socialPage':
        return <SocialPage />;
      case 'notesPage':
        return <NotesPage />;
      case 'linkDeployerPage':
        return <LinkDeployerPage />;
      case 'settingsPage':
        return <SettingsPage />;
      case 'aboutPage':
        return <AboutPage />;
      case 'aboutAiPage':
        return <AboutAiPage />;
      default:
        return <NotFoundPage />;
    }
  };

  return (
    <>
      {renderPage()}
      <FloatingDeviceControls />
      <KnightVoiceHud />
      <CommandPaletteModal />
      <NotificationsModal />
      <ProfileModal />
      <EditProfileModal />
      <PublicProfileModal />
      <DeviceModal />
      <FeedbackModal />
      <AccountOpenModal />
      <BusinessModal />
      <MicModals />
      <NewProjectModal />
      <VideoCodeModal />
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => (
  <KnightProvider>
    <KnightShell />
  </KnightProvider>
);

export default App;
