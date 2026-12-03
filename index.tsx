import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Content marked [data-reveal] is only hidden when we know motion will run to reveal it.
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('motion-ok');
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error("Could not find root element");

const root = ReactDOM.createRoot(rootElement);
root.render(<App />);
