import { useEffect, useRef, useState } from "react";
import Widget from "../Widget/Widget";
import "./Dock.css";

export interface AppConfig {
    id: string;
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

interface WindowState {
    appId: string;
    isMinimized: boolean;
}

interface DockProps {
    apps: AppConfig[];
    openWindows: WindowState[];
    onAppClick: (appId: string, appTitle: string) => void;
    onReorder?: (newApps: AppConfig[]) => void;
}

interface DragState {
    id: string;
    startIndex: number; // Position fixe d'origine dans le DOM
    targetIndex: number; // Position cible calculée en direct
    slotSize: number; // Largeur d'un widget + gap (14px)
    startX: number;
    startY: number;
    pointerX: number;
    pointerY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    isDragging: boolean;
    isOutside: boolean;
}

const DRAG_THRESHOLD = 6;
const DOCK_HIT_MARGIN = 16;
const DOCK_GAP = 14; // Doit correspondre au gap de .dock-apps dans Dock.css

const Dock = ({ apps, openWindows, onAppClick, onReorder }: DockProps) => {
    const [items, setItems] = useState<AppConfig[]>(apps);
    const [drag, setDrag] = useState<DragState | null>(null);
    const [disableTransition, setDisableTransition] = useState(false);

    const dockRef = useRef<HTMLDivElement | null>(null);
    const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
    const dragRef = useRef<DragState | null>(null);
    const itemsRef = useRef<AppConfig[]>(items);

    useEffect(() => {
        setItems(apps);
    }, [apps]);

    useEffect(() => {
        itemsRef.current = items;
    }, [items]);

    useEffect(() => {
        dragRef.current = drag;
    }, [drag]);

    // Masquer le curseur partout pendant le drag
    useEffect(() => {
        if (drag?.isDragging) {
            document.body.classList.add("is-dock-dragging");
        } else {
            document.body.classList.remove("is-dock-dragging");
        }

        return () => {
            document.body.classList.remove("is-dock-dragging");
        };
    }, [drag?.isDragging]);

    const handlePointerDown = (
        e: React.PointerEvent<HTMLDivElement>,
        app: AppConfig,
        index: number
    ) => {
        if (e.button !== 0) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const initialState: DragState = {
            id: app.id,
            startIndex: index,
            targetIndex: index,
            slotSize: rect.width + DOCK_GAP,
            startX: e.clientX,
            startY: e.clientY,
            pointerX: e.clientX,
            pointerY: e.clientY,
            offsetX: e.clientX - rect.left,
            offsetY: e.clientY - rect.top,
            width: rect.width,
            height: rect.height,
            isDragging: false,
            isOutside: false,
        };

        setDrag(initialState);
    };

    const isPointerActive = drag !== null;

    useEffect(() => {
        if (!isPointerActive) return;

        const handlePointerMove = (e: PointerEvent) => {
            const current = dragRef.current;
            if (!current) return;

            const dist = Math.hypot(
                e.clientX - current.startX,
                e.clientY - current.startY
            );
            const activeDragging = current.isDragging || dist > DRAG_THRESHOLD;

            let targetIndex = current.startIndex;
            let isOutside = false;

            if (activeDragging) {
                const dockRect = dockRef.current?.getBoundingClientRect();

                if (dockRect) {
                    isOutside =
                        e.clientX < dockRect.left - DOCK_HIT_MARGIN ||
                        e.clientX > dockRect.right + DOCK_HIT_MARGIN ||
                        e.clientY < dockRect.top - DOCK_HIT_MARGIN ||
                        e.clientY > dockRect.bottom + DOCK_HIT_MARGIN;
                }

                if (!isOutside) {
                    // On calcule la nouvelle position à partir du déplacement horizontal
                    const deltaX = e.clientX - current.startX;
                    const offsetSlots = Math.round(deltaX / current.slotSize);
                    const maxIndex = itemsRef.current.length - 1;
                    targetIndex = Math.max(
                        0,
                        Math.min(maxIndex, current.startIndex + offsetSlots)
                    );
                }
            }

            setDrag({
                ...current,
                targetIndex,
                pointerX: e.clientX,
                pointerY: e.clientY,
                isDragging: activeDragging,
                isOutside,
            });
        };

        const handlePointerUp = () => {
            const current = dragRef.current;
            if (current) {
                if (!current.isDragging) {
                    // Simple clic
                    const clickedApp = itemsRef.current.find(
                        (a) => a.id === current.id
                    );
                    if (clickedApp) {
                        onAppClick(clickedApp.id, clickedApp.label);
                    }
                } else if (!current.isOutside && current.targetIndex !== current.startIndex) {
                    // Fin du drag : on réordonne le DOM une seule fois sans transition
                    const nextItems = [...itemsRef.current];
                    const [moved] = nextItems.splice(current.startIndex, 1);
                    nextItems.splice(current.targetIndex, 0, moved);

                    setDisableTransition(true);
                    setItems(nextItems);
                    onReorder?.(nextItems);

                    // Réactive la transition à la frame suivante
                    requestAnimationFrame(() => {
                        setDisableTransition(false);
                    });
                }
            }
            setDrag(null);
        };

        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("pointercancel", handlePointerUp);

        return () => {
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", handlePointerUp);
            window.removeEventListener("pointercancel", handlePointerUp);
        };
    }, [isPointerActive, onAppClick, onReorder]);

    // Calcule le décalage CSS (en pixels) pour chaque widget pendant le drag
    const getItemTransform = (index: number) => {
        if (!drag || !drag.isDragging || drag.isOutside) return "translateX(0px)";

        const { startIndex, targetIndex, slotSize } = drag;

        // Le widget tenu (invisible) suit l'espace vide
        if (index === startIndex) {
            return `translateX(${(targetIndex - startIndex) * slotSize}px)`;
        }

        // Déplacement vers la droite : les widgets entre start et target glissent à gauche
        if (startIndex < targetIndex && index > startIndex && index <= targetIndex) {
            return `translateX(-${slotSize}px)`;
        }

        // Déplacement vers la gauche : les widgets entre target et start glissent à droite
        if (startIndex > targetIndex && index >= targetIndex && index < startIndex) {
            return `translateX(${slotSize}px)`;
        }

        return "translateX(0px)";
    };

    const draggedApp = drag?.isDragging
        ? items.find((a) => a.id === drag.id)
        : null;

    return (
        <>
            <div
                ref={dockRef}
                className={`dock ${drag?.isDragging ? "is-dragging" : ""}`}
            >
                <div className="dock-apps">
                    {items.map((app, index) => {
                        const isOpen = openWindows.some(
                            (w) => w.appId === app.id && !w.isMinimized
                        );
                        const isPlaceholder =
                            drag?.isDragging && drag.id === app.id;

                        return (
                            <div
                                key={app.id}
                                ref={(el) => {
                                    itemRefs.current[index] = el;
                                }}
                                className={`dock-item ${isPlaceholder ? "is-placeholder" : ""} ${disableTransition ? "no-transition" : ""}`}
                                style={{
                                    transform: getItemTransform(index),
                                }}
                                onPointerDown={(e) =>
                                    handlePointerDown(e, app, index)
                                }
                            >
                                <Widget
                                    icon={app.icon}
                                    label={app.label}
                                    isActive={isOpen}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>

            {drag && draggedApp && (
                <div
                    className={`dock-drag-ghost ${drag.isOutside ? "is-outside" : ""}`}
                    style={{
                        left: `${drag.pointerX - drag.offsetX}px`,
                        top: `${drag.pointerY - drag.offsetY}px`,
                        width: `${drag.width}px`,
                        height: `${drag.height}px`,
                    }}
                >
                    <Widget
                        icon={draggedApp.icon}
                        label={draggedApp.label}
                        isActive={openWindows.some(
                            (w) =>
                                w.appId === draggedApp.id && !w.isMinimized
                        )}
                    />
                </div>
            )}
        </>
    );
};

export default Dock;