import { createContext, useContext, useState, type ReactNode } from 'react';
import { useAppContext } from '@/app/providers/AppContext';
import type { CopilotReply } from './copilotService';

interface Turn {
  question: string;
  reply: CopilotReply;
}

interface Session {
  turns: Turn[];
  record: (turn: Turn) => void;
  clear: () => void;
}

const CopilotSession = createContext<Session | undefined>(undefined);

export function CopilotSessionProvider({ children }: { children: ReactNode }) {
  const { sessionUserId: token, role } = useAppContext();
  const [identity, setIdentity] = useState({ role, token });
  const [turns, setTurns] = useState<Turn[]>([]);
  // Clear conversation state before rendering a changed identity.
  if (identity.role !== role || identity.token !== token) {
    setIdentity({ role, token });
    setTurns([]);
  }
  return (
    <CopilotSession.Provider value={{
      turns,
      record: (turn) => setTurns((current) => [...current.slice(-19), turn]),
      clear: () => setTurns([]),
    }}>
      {children}
    </CopilotSession.Provider>
  );
}

export function useCopilotSession() {
  const session = useContext(CopilotSession);
  if (!session) throw new Error('Falta la sesión de BAQ Copilot.');
  return session;
}
