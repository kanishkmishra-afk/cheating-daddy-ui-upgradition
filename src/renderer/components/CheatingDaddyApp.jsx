// Use the React instance provided by the bootstrap (window.React).
// Avoid importing from CDN here to respect CSP and prevent duplicate bundles.
let React, useEffect, useState, useRef;
if (typeof window !== 'undefined' && window.React) {
    React = window.React;
    useEffect = React.useEffect;
    useState = React.useState;
    useRef = React.useRef;
} else {
    const missing = () => { throw new Error('React is not available. Ensure `src/renderer/index.js` loads React (run `npm install` or use the dev flow).'); };
    React = { createElement: missing, useEffect: missing, useState: missing, useRef: missing };
    useEffect = React.useEffect; useState = React.useState; useRef = React.useRef;
}

export default function CheatingDaddyApp() {
    // Mirror many of the reactive properties from the Lit component
    const [currentView, setCurrentView] = useState(localStorage.getItem('onboardingCompleted') ? 'main' : 'onboarding');
    const [statusText, setStatusText] = useState('');
    const [startTime, setStartTime] = useState(null);
    const [isRecording, setIsRecording] = useState(false);
    const [sessionActive, setSessionActive] = useState(false);
    const [selectedProfile, setSelectedProfile] = useState(localStorage.getItem('selectedProfile') || 'interview');
    const [selectedLanguage, setSelectedLanguage] = useState(localStorage.getItem('selectedLanguage') || 'en-US');
    const [responses, setResponses] = useState([]);
    const [currentResponseIndex, setCurrentResponseIndex] = useState(-1);
    const [selectedScreenshotInterval, setSelectedScreenshotInterval] = useState(localStorage.getItem('selectedScreenshotInterval') || '5');
    const [selectedImageQuality, setSelectedImageQuality] = useState(localStorage.getItem('selectedImageQuality') || 'medium');
    const [layoutMode, setLayoutMode] = useState(localStorage.getItem('layoutMode') || 'normal');
    const [advancedMode, setAdvancedMode] = useState(localStorage.getItem('advancedMode') === 'true');
    const [shouldAnimateResponse, setShouldAnimateResponse] = useState(false);

    // Internal flags similar to the Lit class
    const awaitingNewResponse = useRef(false);
    const currentResponseIsComplete = useRef(true);

    // Apply layout mode to document root (same behavior as Lit component)
    useEffect(() => {
        if (layoutMode === 'compact') {
            document.documentElement.classList.add('compact-layout');
        } else {
            document.documentElement.classList.remove('compact-layout');
        }
    }, [layoutMode]);

    // IPC listeners and lifecycle
    useEffect(() => {
        if (!window.require) return;
        const { ipcRenderer } = window.require('electron');

        const onUpdateResponse = (_, response) => {
            setResponse(response);
        };

        const onUpdateStatus = (_, status) => {
            setStatus(status);
        };

        const onClickThrough = (_, isEnabled) => {
            // Not used heavily here, but could toggle pointer events
            // For now we just log
            console.log('click-through-toggled:', isEnabled);
        };

        ipcRenderer.on('update-response', onUpdateResponse);
        ipcRenderer.on('update-status', onUpdateStatus);
        ipcRenderer.on('click-through-toggled', onClickThrough);

        return () => {
            ipcRenderer.removeListener('update-response', onUpdateResponse);
            ipcRenderer.removeListener('update-status', onUpdateStatus);
            ipcRenderer.removeListener('click-through-toggled', onClickThrough);
        };
    }, []);

    // Notify main process when currentView changes (like Lit's updated())
    useEffect(() => {
        if (!window.require) return;
        try {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.send('view-changed', currentView);
        } catch (err) {
            console.warn('Failed to send view-changed:', err);
        }
    }, [currentView]);

    function setStatus(text) {
        setStatusText(text);
        if (text.includes('Ready') || text.includes('Listening') || text.includes('Error')) {
            currentResponseIsComplete.current = true;
            console.log('[setStatus] Marked current response as complete');
        }
    }

    function setResponse(response) {
        const isFillerResponse =
            response.length < 30 &&
            (response.toLowerCase().includes('hmm') ||
                response.toLowerCase().includes('okay') ||
                response.toLowerCase().includes('next') ||
                response.toLowerCase().includes('go on') ||
                response.toLowerCase().includes('continue'));

        if (awaitingNewResponse.current || responses.length === 0) {
            setResponses(prev => [...prev, response]);
            setCurrentResponseIndex(prev => prev + 1);
            awaitingNewResponse.current = false;
            currentResponseIsComplete.current = false;
            console.log('[setResponse] Pushed new response:', response);
        } else if (!currentResponseIsComplete.current && !isFillerResponse && responses.length > 0) {
            // Update last response
            setResponses(prev => {
                const copy = prev.slice();
                copy[copy.length - 1] = response;
                return copy;
            });
            console.log('[setResponse] Updated last response:', response);
        } else {
            setResponses(prev => [...prev, response]);
            setCurrentResponseIndex(prev => prev + 1);
            currentResponseIsComplete.current = false;
            console.log('[setResponse] Added response as new:', response);
        }
        setShouldAnimateResponse(true);
    }

    // Handlers adapted from the Lit component
    async function handleStart() {
        const apiKey = (localStorage.getItem('apiKey') || '').trim();
        if (!apiKey) {
            console.warn('API key missing; cannot start');
            // In the Lit app, this triggers an API key error animation on main view.
            return;
        }

        try {
            if (window.cheddar && window.cheddar.initializeGemini) {
                await window.cheddar.initializeGemini(selectedProfile, selectedLanguage);
            }
            if (window.cheddar && window.cheddar.startCapture) {
                window.cheddar.startCapture(selectedScreenshotInterval, selectedImageQuality);
            }
            setResponses([]);
            setCurrentResponseIndex(-1);
            setStartTime(Date.now());
            setCurrentView('assistant');
            setSessionActive(true);
            setIsRecording(true);
        } catch (error) {
            console.error('Error starting session:', error);
            setStatus('Error starting session: ' + error.message);
        }
    }

    async function handleClose() {
        if (currentView === 'customize' || currentView === 'help' || currentView === 'history') {
            setCurrentView('main');
        } else if (currentView === 'assistant') {
            if (window.cheddar && window.cheddar.stopCapture) {
                window.cheddar.stopCapture();
            }
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                try {
                    await ipcRenderer.invoke('close-session');
                } catch (err) {
                    console.error('Error closing session via ipc:', err);
                }
            }
            setSessionActive(false);
            setCurrentView('main');
        } else {
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                try {
                    await ipcRenderer.invoke('quit-application');
                } catch (err) {
                    console.error('Error quitting application:', err);
                }
            }
        }
    }

    async function handleHideToggle() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            try {
                await ipcRenderer.invoke('toggle-window-visibility');
            } catch (err) {
                console.error('Error toggling window visibility:', err);
            }
        }
    }

    async function handleSendText(message) {
        try {
            const result = await (window.cheddar?.sendTextMessage ? window.cheddar.sendTextMessage(message) : { success: false, error: 'no cheddar' });

            if (!result.success) {
                console.error('Failed to send message:', result.error);
                setStatus('Error sending message: ' + result.error);
            } else {
                setStatus('Message sent...');
                awaitingNewResponse.current = true;
            }
        } catch (err) {
            console.error('Error sending text:', err);
            setStatus('Error sending message: ' + err.message);
        }
    }

    // Small UI to exercise the behaviors; pointer-events are enabled on this
    return (
        <div style={{ position: 'absolute', right: 12, bottom: 12, pointerEvents: 'auto', zIndex: 9999 }}>
            <div style={{ background: 'rgba(0,0,0,0.6)', color: 'white', padding: 12, borderRadius: 8, minWidth: 300 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 700 }}>React prototype</div>
                    <div style={{ fontSize: 12, opacity: 0.8 }}>{currentView}</div>
                </div>

                <div style={{ marginTop: 8, fontSize: 12, opacity: 0.9 }}>{statusText || 'Idle'}</div>

                <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                    <button onClick={handleStart} style={{ padding: '6px 10px' }}>Start</button>
                    <button onClick={handleHideToggle} style={{ padding: '6px 10px' }}>Hide</button>
                    <button onClick={handleClose} style={{ padding: '6px 10px' }}>Close</button>
                </div>

                <div style={{ marginTop: 10 }}>
                    <label style={{ fontSize: 12 }}>Send message:</label>
                    <MessageSender onSend={handleSendText} />
                </div>

                <div style={{ marginTop: 10, maxHeight: 180, overflow: 'auto' }}>
                    {responses.map((r, i) => (
                        <div key={i} style={{ fontSize: 12, marginTop: 6, background: 'rgba(255,255,255,0.03)', padding: 6, borderRadius: 4 }}>{r}</div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function MessageSender({ onSend }) {
    const [text, setText] = useState('');
    return (
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input value={text} onChange={e => setText(e.target.value)} style={{ flex: 1, padding: 6, borderRadius: 4 }} />
            <button onClick={() => { if (text.trim()) { onSend(text.trim()); setText(''); } }} style={{ padding: '6px 10px' }}>Send</button>
        </div>
    );
}
