import { useEffect, useState } from 'react';
import { TOAST_EVENT_NAME } from './toast';
import './ToastHost.css';

export default function ToastHost() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    function handleEvent(event) {
      const { message, kind = 'info', duration = 4000 } = event.detail || {};
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((previous) => [...previous, { id, message, kind }]);
      setTimeout(() => {
        setToasts((previous) => previous.filter((item) => item.id !== id));
      }, duration);
    }

    window.addEventListener(TOAST_EVENT_NAME, handleEvent);
    return () => window.removeEventListener(TOAST_EVENT_NAME, handleEvent);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toasts.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`toast toast-${item.kind}`}
          onClick={() =>
            setToasts((previous) => previous.filter((t) => t.id !== item.id))
          }
        >
          {item.message}
        </button>
      ))}
    </div>
  );
}
