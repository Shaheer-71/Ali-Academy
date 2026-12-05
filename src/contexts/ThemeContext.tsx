import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ThemeColors {
    primary: string;
    secondary: string;
    background: string;
    cardBackground: string;
    text: string;
    textSecondary: string;
    border: string;
    success: string;
    warning: string;
    error: string;
    info: string;
    gradientLight: string;
    gradientDark: string;
}

interface ThemeContextType {
    isDark: boolean;
    toggleTheme: () => void;
    colors: ThemeColors;
}

const lightColors: ThemeColors = {
    primary: '#0D2C4C',        // Logo deep navy (shield outer)
    secondary: '#7FB8D9',      // Logo sky blue (ribbon)
    background: '#FFFFFF',
    cardBackground: '#F2F6F9', // Light blue-gray
    text: '#0A1F33',           // Logo near-black navy
    textSecondary: '#4C6B85',  // Muted navy-blue for secondary text
    border: '#D6E3EC',
    success: '#7FB8D9',
    warning: '#7FB8D9',
    error: '#0D2C4C',          // Stays consistent to logo identity
    info: '#164A6E',           // Mid navy-blue (shield inner)
    gradientLight: '#1A4E76',  // Slightly lighter than primary, for a subtle sheen
    gradientDark: '#081F36',   // Slightly darker than primary, same hue family
};

const darkColors: ThemeColors = {
    primary: '#2C6E96',        // Brighter navy-blue accent, visible on dark bg
    secondary: '#7FB8D9',      // Logo sky blue for contrast pop

    background: '#0A1620',     // Deep navy (not flat black), keeps brand tint
    cardBackground: '#152C40', // Clearly elevated navy card surface

    text: '#E9F1F7',           // Soft white-blue
    textSecondary: '#8CACC2',  // Muted sky-blue for secondary text

    border: '#22415A',         // Visible navy-tinted border

    success: '#7FB8D9',
    warning: '#7FB8D9',
    error: '#E9F1F7',
    info: '#7FB8D9',
    gradientLight: '#3E86B5',  // Slightly lighter than primary, for a subtle sheen
    gradientDark: '#1D4F6E',   // Slightly darker than primary, same hue family
};


const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        loadTheme();
    }, []);

    const loadTheme = async () => {
        try {
            const savedTheme = await AsyncStorage.getItem('theme');
            if (savedTheme) {
                setIsDark(savedTheme === 'dark');
            }
        } catch (error) {
            console.warn('Error loading theme:', error);
        }
    };

    const toggleTheme = async () => {
        try {
            const newTheme = !isDark;
            setIsDark(newTheme);
            await AsyncStorage.setItem('theme', newTheme ? 'dark' : 'light');
        } catch (error) {
            console.warn('Error saving theme:', error);
        }
    };

    const colors = isDark ? darkColors : lightColors;

    return (
        <ThemeContext.Provider value={{ isDark, toggleTheme, colors }}>
            {children}
        </ThemeContext.Provider>
    );
};
