import { useState } from "react";
import TypingIcon from "../../assets/icons/typing.svg?react";
import type { AppConfig } from "../../components/Dock/Dock";
import Dock from "../../components/Dock/Dock";
import Window from "../../components/Window/Window";
import Cursor from "../../components/Cursor/Cursor";
import "./DesktopView.css";

const AVAILABLE_APPS: AppConfig[] = [
    { id: "app-1", label: "Window 1", icon: TypingIcon },
    { id: "app-2", label: "Window 2", icon: TypingIcon },
    { id: "app-3", label: "Window 3", icon: TypingIcon },
];

export interface WindowInstance {
    instanceId: string;
    appId: string;
    title: string;
    isMinimized: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
}

const ASPECT_RATIO = 16 / 9;
const SCREEN_WIDTH_RATIO = 0.5;
const MIN_WIDTH = 480;
const MIN_HEIGHT = 270;
const DOCK_SAFE_AREA = 110;
const CASCADE_STEP = 35;

const getDefaultWindowBounds = () => {
    const maxAvailableHeight = Math.max(
        MIN_HEIGHT,
        window.innerHeight - DOCK_SAFE_AREA
    );

    let width = window.innerWidth * SCREEN_WIDTH_RATIO;
    let height = width / ASPECT_RATIO;

    if (height > maxAvailableHeight) {
        height = maxAvailableHeight;
        width = height * ASPECT_RATIO;
    }

    width = Math.round(Math.max(MIN_WIDTH, width));
    height = Math.round(Math.max(MIN_HEIGHT, height));

    const centerX = Math.max(20, Math.round((window.innerWidth - width) / 2));
    const centerY = Math.max(
        20,
        Math.round((window.innerHeight - DOCK_SAFE_AREA - height) / 2)
    );

    return { width, height, centerX, centerY };
};

const DesktopView = () => {
    const [openWindows, setOpenWindows] = useState<WindowInstance[]>([]);

    const handleAppClick = (appId: string, appTitle: string) => {
        setOpenWindows((prev) => {
            const existingWindow = prev.find((w) => w.appId === appId);

            if (!existingWindow) {
                const { width, height, centerX, centerY } =
                    getDefaultWindowBounds();

                const visibleWindows = prev.filter((w) => !w.isMinimized);
                const lastWindow = visibleWindows[visibleWindows.length - 1];

                let startX = lastWindow ? lastWindow.x + CASCADE_STEP : centerX;
                let startY = lastWindow ? lastWindow.y + CASCADE_STEP : centerY;

                if (
                    startX + width > window.innerWidth - 20 ||
                    startY + height > window.innerHeight - DOCK_SAFE_AREA
                ) {
                    startX = 40;
                    startY = 40;
                }

                const newInstance: WindowInstance = {
                    instanceId: crypto.randomUUID(),
                    appId: appId,
                    title: appTitle,
                    isMinimized: false,
                    x: startX,
                    y: startY,
                    width,
                    height,
                };
                return [...prev, newInstance];
            } else {
                if (existingWindow.isMinimized) {
                    const filtered = prev.filter(
                        (w) => w.instanceId !== existingWindow.instanceId,
                    );
                    return [
                        ...filtered,
                        { ...existingWindow, isMinimized: false },
                    ];
                } else {
                    const visibleWindows = prev.filter((w) => !w.isMinimized);
                    const topWindow = visibleWindows[visibleWindows.length - 1];
                    const isCurrentlyFocused =
                        topWindow &&
                        topWindow.instanceId === existingWindow.instanceId;

                    if (isCurrentlyFocused) {
                        return prev.map((w) =>
                            w.instanceId === existingWindow.instanceId
                                ? { ...w, isMinimized: true }
                                : w,
                        );
                    } else {
                        const filtered = prev.filter(
                            (w) => w.instanceId !== existingWindow.instanceId,
                        );
                        return [...filtered, existingWindow];
                    }
                }
            }
        });
    };

    const handleFocus = (instanceId: string) => {
        setOpenWindows((prev) => {
            const windowToMove = prev.find((w) => w.instanceId === instanceId);
            if (!windowToMove) return prev;

            const filtered = prev.filter((w) => w.instanceId !== instanceId);
            return [...filtered, windowToMove];
        });
    };

    const handleClose = (instanceId: string) => {
        setOpenWindows((prev) => {
            const remainingWindows = prev.filter(
                (w) => w.instanceId !== instanceId,
            );
            return remainingWindows;
        });
    };

    const handleMinimize = (instanceId: string) => {
        setOpenWindows((prev) =>
            prev.map((w) =>
                w.instanceId === instanceId ? { ...w, isMinimized: true } : w,
            ),
        );
    };

    const handleMaximize = (_instanceId: string) => {
        // Incoming
    };

    const handleDrag = (instanceId: string, newX: number, newY: number) => {
        setOpenWindows((prev) =>
            prev.map((w) =>
                w.instanceId === instanceId
                    ? { ...w, x: newX, y: newY }
                    : w
            )
        );
    };

    const handleResize = (
        instanceId: string,
        newX: number,
        newY: number,
        newWidth: number,
        newHeight: number
    ) => {
        setOpenWindows((prev) =>
            prev.map((w) =>
                w.instanceId === instanceId
                    ? {
                          ...w,
                          x: newX,
                          y: newY,
                          width: newWidth,
                          height: newHeight,
                      }
                    : w
            )
        );
    };

    return (
        <div className="desktop-view">
            <div className="desktop-workspace">
                {openWindows.map((win, index) => (
                    <Window
                        key={win.instanceId}
                        title={win.title}
                        x={win.x}
                        y={win.y}
                        width={win.width}
                        height={win.height}
                        style={{
                            display: win.isMinimized ? "none" : "flex",
                            zIndex: 10 + index,
                            position: "absolute",
                            left: `${win.x}px`,
                            top: `${win.y}px`,
                            width: `${win.width}px`,
                            height: `${win.height}px`,
                        }}
                        onFocus={() => handleFocus(win.instanceId)}
                        onMinimize={() => handleMinimize(win.instanceId)}
                        onMaximize={() => handleMaximize(win.instanceId)}
                        onClose={() => handleClose(win.instanceId)}
                        onDrag={(newX, newY) => handleDrag(win.instanceId, newX, newY)}
                        onResize={(newX, newY, newWidth, newHeight) =>
                            handleResize(win.instanceId, newX, newY, newWidth, newHeight)
                        }
                    >
                        <p>Contenu de {win.title}</p>
                    </Window>
                ))}
            </div>

            <Dock
                apps={AVAILABLE_APPS}
                openWindows={openWindows}
                onAppClick={handleAppClick}
            />

            <Cursor />
        </div>
    );
};

export default DesktopView;