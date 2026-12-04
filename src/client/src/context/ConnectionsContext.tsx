import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { apiFetch } from '../services/api';
import { useAuth } from './AuthContext';
import { useBots } from './BotContext';

/**
 * Chat connection row from `GET /api/bots/:id/connections`.
 * @interface ChatConnection
 * @property {number} id - Connection identifier.
 * @property {number} bot_id - Owning bot id.
 * @property {string} chat_id - Numeric chat id (with `-100…`) or `@username`.
 * @property {string} title - Human-readable chat title.
 * @property {string} type - `channel`, `group`, or `supergroup`.
 * @property {string | null} username - Public username without the @.
 * @property {number} is_active - Active flag (1/0).
 * @property {string | null} created_at - Creation timestamp.
 */
export interface ChatConnection {
  id: string;
  bot_id: number;
  botId?: string;
  chat_id: string;
  chatId?: string;
  title: string;
  type: string;
  username: string | null;
  is_active: number;
  isActive?: number;
  created_at: string | null;
  createdAt?: string | null;
}

/**
 * Connections context value: the active bot's group/channel address book.
 * @interface ConnectionsContextValue
 * @property {ChatConnection[]} connections - Connection rows.
 * @property {boolean} loading - True until the first load settles.
 * @property {() => void} refresh - Reloads the list from the API.
 */
interface ConnectionsContextValue {
  connections: ChatConnection[];
  loading: boolean;
  loadError: boolean;
  refresh: (targetBotId?: string) => Promise<ChatConnection[]>;
}

const ConnectionsContext = createContext<ConnectionsContextValue>({
  connections: [],
  loading: true,
  loadError: false,
  refresh: () => Promise.resolve([]),
});

/**
 * Provides the active bot's chat connections so every module page can power
 * its target-chat dropdowns from one shared list.
 * @param {object} props - Component props.
 * @param {React.ReactNode} props.children - Wrapped application tree.
 * @returns {React.ReactElement} The provider element.
 */
export function ConnectionsProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const { authenticated } = useAuth();
  const { activeBot } = useBots();
  const [connections, setConnections] = useState<ChatConnection[]>([]);
  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState(false);
  const seq = useRef(0);
  const fetchConnections = useCallback((targetBotId: string) => {
    const request = ++seq.current;
    setLoading(true);
    setLoadError(false);
    return apiFetch<ChatConnection[]>(`/api/bots/${targetBotId}/connections`)
      .then((rows) => {
        if (request !== seq.current) return rows;
        setConnections(rows);
        setLoading(false);
        return rows;
      })
      .catch(() => {
        if (request !== seq.current) return [];
        setLoadError(true);
        setConnections([]);
        setLoading(false);
        return [];
      });
  }, []);

  const refresh = useCallback(
    (targetBotId?: string) => {
      const id = targetBotId || activeBot?.id;
      if (!id) {
        setConnections([]);
        setLoading(false);
        return Promise.resolve([]);
      }
      return fetchConnections(id);
    },
    [activeBot?.id, fetchConnections],
  );

  useEffect(() => {
    if (!authenticated) {
      seq.current++;
      setConnections([]);
      setLoading(false);
      setLoadError(false);
      return;
    }
    if (activeBot?.id) {
      void fetchConnections(activeBot.id);
    } else {
      seq.current++;
      setLoadError(false);
      setConnections([]);
      setLoading(false);
    }
  }, [authenticated, activeBot?.id, fetchConnections]);

  const value = useMemo(
    () => ({ connections, loading, refresh, loadError }),
    [connections, loading, refresh, loadError],
  );

  return <ConnectionsContext.Provider value={value}>{children}</ConnectionsContext.Provider>;
}

/**
 * Accesses the shared chat connections of the active bot.
 * @returns {ConnectionsContextValue} Connection list and refresh handle.
 */
export function useConnections(): ConnectionsContextValue {
  return useContext(ConnectionsContext);
}

/**
 * Builds the dashboard route of the Connections module for a bot.
 * @param {number} botId - Active bot id.
 * @returns {string} Route path.
 */
export function connectionsRoute(botId: string): string {
  return `/bots/${botId}/m/connections`;
}
