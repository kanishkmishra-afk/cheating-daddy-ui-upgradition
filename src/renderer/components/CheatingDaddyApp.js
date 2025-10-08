// Use the React instance provided by the bootstrap (window.React).
// This avoids bare imports under file:// and prevents CSP blocks for CDN imports.
let React;
if (typeof window !== 'undefined' && window.React) {
    React = window.React;
} else {
    // Fallback to a lazy getter that will error during render if React is unavailable
    React = (function missingReactProxy() {
        const handler = function() { throw new Error('React is not available. Ensure `src/renderer/index.js` has loaded React (run `npm install` or use dev flow).'); };
        return new Proxy({}, { get: () => handler, apply: () => handler });
    })();
}
import MainView from './MainView.js';
import AssistantView from './AssistantView.js';

function MessageSender({ onSend }) {
    let input;
    return React.createElement('div', { style: { display: 'flex', gap: 6, marginTop: 6 } },
        React.createElement('input', { ref: el => input = el, style: { flex: 1, padding: 6, borderRadius: 4 } }),
        React.createElement('button', { onClick: () => { if (input && input.value.trim()) { onSend(input.value.trim()); input.value = ''; } }, style: { padding: '6px 10px' } }, 'Send')
    );
}

export default function CheatingDaddyApp() {
    const [currentView, setCurrentView] = React.useState(localStorage.getItem('onboardingCompleted') ? 'main' : 'onboarding');
    const [statusText, setStatusText] = React.useState('');
    const [responses, setResponses] = React.useState([]);

    // Index of the currently displayed response; initialize to -1 (none)
    const [currentResponseIndex, setCurrentResponseIndex] = React.useState(-1);
    // Whether newly arriving responses should animate into view
    const [shouldAnimateResponse, setShouldAnimateResponse] = React.useState(false);

    const awaitingNewResponse = React.useRef(false);
    const currentResponseIsComplete = React.useRef(true);

    React.useEffect(() => {
        if (!window.require) return;
        const { ipcRenderer } = window.require('electron');

        const onUpdateResponse = (_, response) => {
            setResponses(prev => {
                const next = [...prev, response];
                // If there was no response selected, move to the new one
                if (currentResponseIndex < 0) {
                    setCurrentResponseIndex(next.length - 1);
                }
                // Signal animation for incoming response
                setShouldAnimateResponse(true);
                return next;
            });
        };
        const onUpdateStatus = (_, status) => setStatusText(status);

        ipcRenderer.on('update-response', onUpdateResponse);
        ipcRenderer.on('update-status', onUpdateStatus);

        return () => {
            ipcRenderer.removeListener('update-response', onUpdateResponse);
            ipcRenderer.removeListener('update-status', onUpdateStatus);
        };
    }, []);

    function setStatus(text) {
        setStatusText(text);
        if (text.includes('Ready') || text.includes('Listening') || text.includes('Error')) {
            currentResponseIsComplete.current = true;
        }
    }

    // Expose a minimal API for legacy renderer.js to call into this React app
    React.useEffect(() => {
        try {
            window.__cheddarReactApi = {
                setStatus: (t) => setStatus(t),
                setResponse: (r) => {
                    setResponses(prev => [...prev, r]);
                }
            };
        } catch (e) {
            console.warn('Could not set window.__cheddarReactApi', e);
        }
        return () => {
            try { if (window.__cheddarReactApi) delete window.__cheddarReactApi; } catch (e) {}
        };
    }, []);

    async function handleStart() {
        try {
            const apiKey = (localStorage.getItem('apiKey') || '').trim();
            if (!apiKey) {
                setStatus('Please provide an API key');
                return;
            }
            if (window.cheddar && typeof window.cheddar.initializeGemini === 'function') await window.cheddar.initializeGemini('interview', 'en-US');
            if (window.cheddar && typeof window.cheddar.startCapture === 'function') window.cheddar.startCapture('5', 'medium');
            setResponses([]);
            setCurrentResponseIndex(-1);
            setCurrentView('assistant');
        } catch (err) {
            console.warn('handleStart failed', err);
            setStatus('Failed to start session: ' + (err && err.message ? err.message : 'unknown'));
        }
    }

    async function handleClose() {
        if (currentView === 'assistant') {
            if (window.cheddar && window.cheddar.stopCapture) window.cheddar.stopCapture();
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                try { await ipcRenderer.invoke('close-session'); } catch {};
            }
            setCurrentView('main');
        } else {
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                try { await ipcRenderer.invoke('quit-application'); } catch {};
            }
        }
    }

    async function handleSendText(message) {
        try {
            const fn = window.cheddar?.sendTextMessage;
            if (!fn) {
                setStatus('No sendTextMessage implementation available');
                return;
            }
            const result = await fn(message);
            if (!result || !result.success) {
                const errMsg = result?.error || 'unknown';
                setStatus('Error sending message: ' + errMsg);
                console.warn('sendTextMessage failed:', result);
            } else {
                setStatus('Message sent...');
                awaitingNewResponse.current = true;
            }
        } catch (err) {
            console.warn('handleSendText caught', err);
            setStatus('Error sending message: ' + (err && err.message ? err.message : 'unknown'));
        }
    }

    // Simple Error Boundary component to avoid blank UI on render errors
    function ErrorBoundary({ children }) {
        const [hasError, setHasError] = React.useState(false);
        const [errMsg, setErrMsg] = React.useState('');
        React.useEffect(() => {
            const handler = (e) => {
                console.error('Uncaught error in React tree', e.error || e);
                setErrMsg(e && e.error && e.error.message ? e.error.message : String(e));
                setHasError(true);
            };
            window.addEventListener('error', handler);
            window.addEventListener('unhandledrejection', handler);
            return () => {
                window.removeEventListener('error', handler);
                window.removeEventListener('unhandledrejection', handler);
            };
        }, []);

        if (hasError) {
            return React.createElement('div', { style: { position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.85)', color: 'white', padding: 20, zIndex: 10000 } },
                React.createElement('div', null, React.createElement('h2', null, 'Application error'), React.createElement('pre', null, errMsg))
            );
        }
        return children;
    }

    return React.createElement('div', { style: { position: 'absolute', right: 12, bottom: 12, pointerEvents: 'auto', zIndex: 9999 } },
        React.createElement('div', { style: { background: 'rgba(0,0,0,0.6)', color: 'white', padding: 12, borderRadius: 8, minWidth: 300 } },
            React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                React.createElement('div', { style: { fontWeight: 700 } }, 'React prototype'),
                React.createElement('div', { style: { fontSize: 12, opacity: 0.8 } }, currentView)
            ),
            React.createElement('div', { style: { marginTop: 8, fontSize: 12, opacity: 0.9 } }, statusText || 'Idle'),
            currentView === 'main' ? React.createElement(MainView, { onStart: handleStart, onAPIKeyHelp: () => { if (window.require) window.require('electron').ipcRenderer.invoke('open-external', 'https://cheatingdaddy.com/help/api-key'); }, isInitializing: false, onLayoutModeChange: (mode) => { localStorage.setItem('layoutMode', mode); }, showApiKeyError: false }) : null,
            currentView === 'assistant' ? React.createElement(AssistantView, { responses: responses, currentResponseIndex:  currentResponseIndex, selectedProfile: 'interview', onSendText: handleSendText, shouldAnimateResponse: shouldAnimateResponse }) : null,
            React.createElement('div', { style: { marginTop: 8, display: 'flex', gap: 8 } },
                React.createElement('button', { onClick: handleStart, style: { padding: '6px 10px' } }, 'Start'),
                React.createElement('button', { onClick: () => { if (window.require) window.require('electron').ipcRenderer.invoke('toggle-window-visibility'); }, style: { padding: '6px 10px' } }, 'Hide'),
                React.createElement('button', { onClick: handleClose, style: { padding: '6px 10px' } }, 'Close'),
                React.createElement('button', { onClick: () => {
                    // Mock a response locally for testing without Gemini
                    const fake = 'This is a mocked response at ' + new Date().toLocaleTimeString();
                    setResponses(prev => [...prev, fake]);
                    setStatus('Mock response added');
                }, style: { padding: '6px 10px' } }, 'Mock response')
            ),
            React.createElement('div', { style: { marginTop: 10 } }, React.createElement('label', { style: { fontSize: 12 } }, 'Send message:'), React.createElement(MessageSender, { onSend: handleSendText })),
            React.createElement('div', { style: { marginTop: 10, maxHeight: 180, overflow: 'auto' } }, responses.map((r, i) => React.createElement('div', { key: i, style: { fontSize: 12, marginTop: 6, background: 'rgba(255,255,255,0.03)', padding: 6, borderRadius: 4 } }, r)))
        )
    );
}
