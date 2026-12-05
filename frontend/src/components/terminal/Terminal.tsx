import React, { useEffect, useRef } from 'react';
import { Terminal as XTerm } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import 'xterm/css/xterm.css';
import { theme } from '../../styles/theme';

interface TerminalProps {
  roomId: string;
  userId: string;
}

export const Terminal: React.FC<TerminalProps> = ({ roomId, userId }) => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!terminalRef.current) return;

    // Initialize XTerm
    const xterm = new XTerm({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Consolas, "Courier New", monospace',
      theme: {
        background: theme.bg.primary,
        foreground: theme.text.primary,
        cursor: theme.colors.acidLime,
        selectionBackground: theme.colors.electricBlue + '40', // 40 = 25% opacity
        black: '#000000',
        red: '#ff6b6b',
        green: theme.colors.acidLime,
        yellow: '#ffd93d',
        blue: theme.colors.electricBlue,
        magenta: '#a78bfa',
        cyan: '#06b6d4',
        white: '#e5e7eb',
        brightBlack: '#6b7280',
        brightRed: '#ff8787',
        brightGreen: '#d4ff24',
        brightYellow: '#ffe066',
        brightBlue: '#3b82f6',
        brightMagenta: '#c4b5fd',
        brightCyan: '#22d3ee',
        brightWhite: '#f9fafb',
      },
      rows: 30,
      cols: 100,
    });

    // Add addons
    const fitAddon = new FitAddon();
    xterm.loadAddon(fitAddon);
    xterm.loadAddon(new WebLinksAddon());

    // Open terminal
    xterm.open(terminalRef.current);
    fitAddon.fit();

    // Store refs
    xtermRef.current = xterm;
    fitAddonRef.current = fitAddon;

    // Welcome message
    xterm.writeln('\x1b[1;32mMultiCoder Terminal\x1b[0m');
    xterm.writeln('\x1b[90mConnecting to backend...\x1b[0m');
    xterm.writeln('');

    // Connect to WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.hostname}:8080/terminal?roomId=${roomId}`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      xterm.writeln('\x1b[32m✓ Connected to terminal server\x1b[0m');
      xterm.writeln('');
      
      // Send init message
      ws.send(JSON.stringify({ type: 'init', roomId, userId }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        
        switch (msg.type) {
          case 'connected':
            xterm.writeln(`\x1b[90mSession ID: ${msg.sessionId}\x1b[0m`);
            xterm.writeln('');
            break;
          
          case 'output':
            // Write PTY output to terminal
            xterm.write(msg.data);
            break;
          
          case 'error':
            xterm.writeln(`\x1b[31mError: ${msg.message}\x1b[0m`);
            break;
        }
      } catch (err) {
        console.error('Failed to parse terminal message:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('Terminal WebSocket error:', err);
      xterm.writeln('\x1b[31m✗ Connection error\x1b[0m');
    };

    ws.onclose = () => {
      xterm.writeln('');
      xterm.writeln('\x1b[33m⚠ Disconnected from server\x1b[0m');
    };

    // Handle user input - send to backend
    const disposable = xterm.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // Handle terminal resize
    const handleResize = () => {
      fitAddon.fit();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'resize',
          cols: xterm.cols,
          rows: xterm.rows,
        }));
      }
    };
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      disposable.dispose();
      window.removeEventListener('resize', handleResize);
      ws.close();
      xterm.dispose();
    };
  }, [roomId, userId]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: theme.bg.primary,
        padding: '10px',
      }}
    >
      <div
        ref={terminalRef}
        style={{
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
};
