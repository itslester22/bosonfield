import React from 'react';
import { CopilotContent } from '../components/ai/CopilotDrawer';

export const ChatPage: React.FC = () => {
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', maxWidth: '960px', margin: '0 auto', width: '100%' }}>
      <CopilotContent fullPage />
    </div>
  );
};

export default ChatPage;
