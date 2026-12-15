import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { GameRoomPage } from './pages/GameRoomPage';
import { HomePage } from './pages/HomePage';
import { GameProvider } from './store/gameStore';

export function App() {
  return (
    <GameProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/room/:roomCode" element={<GameRoomPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </GameProvider>
  );
}

export default App;
