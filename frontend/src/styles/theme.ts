/**
 * MultiCoder Theme - Custom Color Palette
 * Based on the reference design with Acid Lime accents and Electric Blue buttons
 */

export const theme = {
  colors: {
    // Brand colors
    acidLime: '#D4FF24',
    electricBlue: '#1558C9',
    midnightBlack: '#030407',
  },
    
  // Background variations (very dark)
  bg: {
    primary: '#0a0e14',      // Main background (darkest)
    secondary: '#0f1419',    // Slightly elevated
    tertiary: '#13171d',     // Cards, panels
    elevated: '#1a1f28',     // Hover states
    input: '#0a0e14',        // Form inputs
    header: '#030407',       // Top header bar
    hover: '#252a33',        // Hover background
  },
  
  // Text
  text: {
    primary: '#e8eaed',      // Main text (bright white)
    secondary: '#9ca3af',    // Secondary text
    tertiary: '#6b7280',     // Muted text
    accent: '#D4FF24',       // Accent text (acid lime)
    code: '#D4FF24',         // Code highlighting
  },
  
  // Borders (subtle, barely visible)
  border: {
    subtle: '#1a1f28',       // Very subtle borders
    default: '#252a33',      // Default borders
    focus: '#D4FF24',        // Focused elements (acid lime)
    accent: '#D4FF24',       // Accent borders
  },
  
  // Status colors
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#1558C9',
  
  // Interactive elements
  interactive: {
    primary: '#1558C9',           // Primary buttons (electric blue)
    primaryHover: '#1a6ae3',      // Primary hover
    secondary: '#1a1f28',         // Secondary buttons
    secondaryHover: '#252a33',    // Secondary hover
    accent: '#D4FF24',            // Accent buttons (acid lime)
    accentHover: '#e5ff5c',       // Accent hover
    danger: '#dc2626',            // Danger buttons
    dangerHover: '#ef4444',       // Danger hover
  },
  
  // Code editor specific
  editor: {
    background: '#0a0e14',
    lineNumber: '#4b5563',
    selection: '#1558C9',
    cursor: '#D4FF24',
    activeLine: '#0f1419',
    gutter: '#0a0e14',
  },
  
  // Sidebar
  sidebar: {
    background: '#0a0e14',
    border: '#1a1f28',
    itemHover: '#13171d',
    itemActive: '#1a1f28',
    itemActiveAccent: '#D4FF24',
  },
  
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '20px',
    '2xl': '24px',
    '3xl': '32px',
    '4xl': '48px',
  },
  
  borderRadius: {
    sm: '4px',
    md: '6px',
    lg: '8px',
    xl: '12px',
    full: '9999px',
  },
  
  fontSize: {
    xs: '11px',
    sm: '12px',
    base: '13px',
    md: '14px',
    lg: '16px',
    xl: '18px',
    '2xl': '20px',
    '3xl': '24px',
  },
  
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.5)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.6)',
    glow: '0 0 20px rgba(212, 255, 36, 0.4)',
    glowBlue: '0 0 20px rgba(21, 88, 201, 0.5)',
  },
  
  transitions: {
    fast: '100ms ease',
    normal: '200ms ease',
    slow: '300ms ease',
  },
};

export type Theme = typeof theme;
