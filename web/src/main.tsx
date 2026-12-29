import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Broken } from './pages/Broken';
import { BOARDS, CONVERSATION, CONVERSATIONS, EXAMPLE, NEW, NEW_BOARD, STARTERS, TALE, usePath } from './router';
import './styles/tokens.css';
import './styles/studio.css';
import './styles/controls.css';

const App = lazy(() => import('./App').then((m) => ({ default: m.App })));
const LandingPage = lazy(() => import('./landing/LandingPage').then((m) => ({ default: m.LandingPage })));
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const NewPage = lazy(() => import('./pages/NewPage').then((m) => ({ default: m.NewPage })));
const StartersPage = lazy(() => import('./pages/StartersPage').then((m) => ({ default: m.StartersPage })));
const JoinPage = lazy(() => import('./pages/JoinPage').then((m) => ({ default: m.JoinPage })));
const CardPage = lazy(() => import('./pages/CardPage').then((m) => ({ default: m.CardPage })));
const ExamplePage = lazy(() => import('./pages/ExamplePage').then((m) => ({ default: m.ExamplePage })));
const TalePage = lazy(() => import('./tale/TalePage').then((m) => ({ default: m.TalePage })));
const RoomPage = lazy(() => import('./pages/RoomPage').then((m) => ({ default: m.RoomPage })));

function screenFor(path: string) {
  const [, room, view, which] = /^\/c\/([^/]+)(?:\/(postcards|missed|day)(?:\/([^/]+))?)?$/.exec(path) ?? [];
  const [, token] = /^\/join\/([^/]+)$/.exec(path) ?? [];
  const [, card] = /^\/card\/([^/]+)$/.exec(path) ?? [];
  const [, code] = /^\/start\/([^/]+)$/.exec(path) ?? [];
  if (code || path === '/start') return <NewPage key={code} board={false} code={decodeURIComponent(code ?? '')} />;
  if (card) return <CardPage key={card} id={card} />;
  if (room) return <RoomPage key={room} id={room} view={view as 'postcards' | 'missed' | 'day' | undefined} which={which} />;
  if (token || path === '/join') return <JoinPage key={token} token={token ?? ''} />;
  switch (path) {
    case CONVERSATION: return <App />;
    case NEW: return <NewPage key="memory" board={false} />;
    case NEW_BOARD: return <NewPage key="board" board />;
    case EXAMPLE: return <ExamplePage />;
    case TALE: return <TalePage />;
    case STARTERS: return <StartersPage />;
    case BOARDS: return <HomePage key="boards" boards />;
    case CONVERSATIONS: return <HomePage key="conversations" boards={false} />;
    default: return <LandingPage />;
  }
}

function Screens() {
  const path = usePath().replace(/\/+$/, '');
  return <Broken key={path}><Suspense>{screenFor(path)}</Suspense></Broken>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Screens /></StrictMode>);
