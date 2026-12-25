import React, { useState, useEffect, useRef } from 'react';
import CloseIcon from "../../assets/icons/close.svg?react";
import MaximizeIcon from "../../assets/icons/maximize.svg?react";
import ReduceIcon from "../../assets/icons/reduce.svg?react";
import RestoreIcon from "../../assets/icons/restore.svg?react";
import './Window.css';

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const RESIZE_DIRECTIONS: ResizeDirection[] = [
    'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'
];

const MIN_WIDTH = 480;
const MIN_HEIGHT = 270;

interface WindowProps {
    title: string;
    x: number;
    y: number;
    width: number;
    height: number;
    isMaximized?: boolean;
    style?: React.CSSProperties;
    children: React.ReactNode;
    onFocus: () => void;
    onMaximize: () => void;
    onMinimize: () => void;
    onClose: () => void;
    onDrag: (newX: number, newY: number) => void;
    onResize: (newX: number, newY: number, newWidth: number, newHeight: number) => void;
}

const Window: React.FC<WindowProps> = ({
    title,
    x,
    y,
    width,
    height,
    isMaximized = false,
    style,
    children,
    onFocus,
    onMaximize,
    onMinimize,
    onClose,
    onDrag,
    onResize,
}) => {
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef({ mouseX: 0, mouseY: 0, windowX: 0, windowY: 0 });
    const [resizeDir, setResizeDir] = useState<ResizeDirection | null>(null);
    const resizeStartRef = useRef({
        mouseX: 0,
        mouseY: 0,
        windowX: 0,
        windowY: 0,
        windowWidth: 0,
        windowHeight: 0,
    });

    const handleMouseDown = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('button')) return;

        onFocus();
        setIsDragging(true);
        dragStartRef.current = {
            mouseX: e.clientX,
            mouseY: e.clientY,
            windowX: x,
            windowY: y,
        };
    };

    const handleDoubleClick = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('button')) return;

        setIsDragging(false);
        onFocus();
        onMaximize();
    };

    const handleResizeMouseDown = (
        e: React.MouseEvent,
        direction: ResizeDirection
    ) => {
        e.stopPropagation();
        e.preventDefault();

        onFocus();
        setResizeDir(direction);
        resizeStartRef.current = {
            mouseX: e.clientX,
            mouseY: e.clientY,
            windowX: x,
            windowY: y,
            windowWidth: width,
            windowHeight: height,
        };
    };

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - dragStartRef.current.mouseX;
            const deltaY = e.clientY - dragStartRef.current.mouseY;

            const newX = dragStartRef.current.windowX + deltaX;
            const newY = Math.max(0, dragStartRef.current.windowY + deltaY);

            onDrag(newX, newY);
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, onDrag]);

    useEffect(() => {
        if (!resizeDir) return;

        const handleMouseMove = (e: MouseEvent) => {
            const start = resizeStartRef.current;
            const deltaX = e.clientX - start.mouseX;
            const deltaY = e.clientY - start.mouseY;

            let newX = start.windowX;
            let newY = start.windowY;
            let newWidth = start.windowWidth;
            let newHeight = start.windowHeight;

            // Est (droite)
            if (resizeDir.includes('e')) {
                newWidth = Math.max(MIN_WIDTH, start.windowWidth + deltaX);
            }

            // Sud (bas)
            if (resizeDir.includes('s')) {
                newHeight = Math.max(MIN_HEIGHT, start.windowHeight + deltaY);
            }

            // Ouest (gauche) : on décale X pour garder le bord droit fixe
            if (resizeDir.includes('w')) {
                const proposedWidth = start.windowWidth - deltaX;
                if (proposedWidth >= MIN_WIDTH) {
                    newWidth = proposedWidth;
                    newX = start.windowX + deltaX;
                } else {
                    newWidth = MIN_WIDTH;
                    newX = start.windowX + (start.windowWidth - MIN_WIDTH);
                }
            }

            // Nord (haut) : on décale Y et on bloque à 0 (haut de l'écran)
            if (resizeDir.includes('n')) {
                const proposedHeight = start.windowHeight - deltaY;
                const proposedY = start.windowY + deltaY;

                if (proposedHeight >= MIN_HEIGHT) {
                    if (proposedY >= 0) {
                        newHeight = proposedHeight;
                        newY = proposedY;
                    } else {
                        newY = 0;
                        newHeight = start.windowHeight + start.windowY;
                    }
                } else {
                    newHeight = MIN_HEIGHT;
                    newY = start.windowY + (start.windowHeight - MIN_HEIGHT);
                }
            }

            onResize(newX, newY, newWidth, newHeight);
        };

        const handleMouseUp = () => {
            setResizeDir(null);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [resizeDir, onResize]);

    return (
        <div 
            className={`window ${isMaximized ? 'is-maximized' : ''}`} 
            style={style} 
            onMouseDown={onFocus}
        >
            <div 
                className="window-header" 
                onMouseDown={handleMouseDown}
                onDoubleClick={handleDoubleClick}
            >
                <div className="window-title">
                    <span>\{title}</span>
                </div>
                <div className="window-controls">
                    <div className="button-reduce">
                        <button onClick={onMinimize}><ReduceIcon /></button>
                    </div>
                    <div className="button-maximize">
                        <button onClick={onMaximize}>
                            {isMaximized ? <RestoreIcon /> : <MaximizeIcon />}
                        </button>
                    </div>
                    <div className="button-close">
                        <button onClick={onClose}><CloseIcon /></button>
                    </div>
                </div>
            </div>
            <div className="window-content">
                {children}
            </div>
            {RESIZE_DIRECTIONS.map((dir) => (
                <div
                    key={dir}
                    className={`resize-handle resize-${dir}`}
                    onMouseDown={(e) => handleResizeMouseDown(e, dir)}
                />
            ))}
        </div>
    );
};

export default Window;