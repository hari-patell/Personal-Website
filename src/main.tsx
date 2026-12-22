import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from './contexts/ThemeContext';
import App from './App.tsx';
import './index.css';

// Disable automatic scroll restoration by the browser
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

// While running locally, show changes to posts as they're saved
import.meta.hot?.on('blog:changed', () => location.reload());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>
);
