// Use global React provided by bootstrap to avoid CDN imports and CSP problems
let React;
if (typeof window !== 'undefined' && window.React) {
    React = window.React;
} else {
    React = { createElement: () => { throw new Error('React not available - run npm install or start dev server'); } };
}

export default function MainView({ onStart = () => {}, onAPIKeyHelp = () => {}, isInitializing = false, onLayoutModeChange = () => {}, showApiKeyError = false }) {
    React.useEffect(() => {
        function handleKeydown(e) {
            const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
            const isStartShortcut = isMac ? e.metaKey && e.key === 'Enter' : e.ctrlKey && e.key === 'Enter';
            if (isStartShortcut) {
                e.preventDefault();
                onStart();
            }
        }

        document.addEventListener('keydown', handleKeydown);
        // On mount, load layout mode
        const savedLayoutMode = localStorage.getItem('layoutMode');
        if (savedLayoutMode && savedLayoutMode !== 'normal') {
            onLayoutModeChange(savedLayoutMode);
        }

        return () => document.removeEventListener('keydown', handleKeydown);
    }, [onStart, onLayoutModeChange]);

    function handleInput(e) {
        localStorage.setItem('apiKey', e.target.value);
    }

    function triggerApiKeyError() {
        // Visuals handled by parent via prop; nothing to do here in prototype
    }

    function getStartButtonText() {
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        if (isMac) return 'Start Session (Cmd+Enter)';
        return 'Start Session (Ctrl+Enter)';
    }

    return React.createElement('div', { style: { height: '100%', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 500 } },
        React.createElement('div', { style: { fontSize: 24, marginBottom: 8, fontWeight: 600, marginTop: 'auto' } }, 'Welcome'),
        React.createElement('div', { style: { display: 'flex', gap: 12, marginBottom: 20 } },
            React.createElement('input', { type: 'password', placeholder: 'Enter your Gemini API Key', defaultValue: localStorage.getItem('apiKey') || '', onInput: handleInput, className: showApiKeyError ? 'api-key-error' : '' , style: { flex: 1, padding: 10, borderRadius: 8 } }),
            React.createElement('button', { onClick: onStart, disabled: isInitializing, style: { padding: '8px 16px', borderRadius: 8 } }, getStartButtonText())
        ),
        React.createElement('p', { style: { color: 'rgba(255,255,255,0.6)', fontSize: 14, marginBottom: 24 } }, 'dont have an api key? ', React.createElement('span', { style: { color: '#007aff', textDecoration: 'underline', cursor: 'pointer' }, onClick: onAPIKeyHelp }, 'get one here'))
    );
}
