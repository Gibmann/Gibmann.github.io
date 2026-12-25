import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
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

interface SlotMetrics {
    centerX: number;
    width: number;
}

interface DragState {
    id: string;
    startIndex: number;
    targetIndex: number;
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

const Dock = forwardRef<HTMLDivElement, DockProps>(
    ({ apps, openWindows, onAppClick, onReorder }, ref) => {
        const [items, setItems] = useState<AppConfig[]>(apps);
        const [drag, setDrag] = useState<DragState | null>(null);
        const [disableTransition, setDisableTransition] = useState(false);

        const internalDockRef = useRef<HTMLDivElement | null>(null);
        const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
        const dragRef = useRef<DragState | null>(null);
        const itemsRef = useRef<AppConfig[]>(items);
        const slotMetricsRef = useRef<SlotMetrics[]>([]);

        const setDockNode = useCallback(
            (node: HTMLDivElement | null) => {
                internalDockRef.current = node;
                if (typeof ref === "function") {
                    ref(node);
                } else if (ref) {
                    ref.current = node;
                }
            },
            [ref]
        );

        useEffect(() => {
            setItems(apps);
        }, [apps]);

        useEffect(() => {
            itemsRef.current = items;
        }, [items]);

        useEffect(() => {
            dragRef.current = drag;
        }, [drag]);

        const measureSlots = useCallback(() => {
            const metrics: SlotMetrics[] = [];
            for (let i = 0; i < itemsRef.current.length; i++) {
                const el = itemRefs.current[i];
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                metrics.push({
                    centerX: rect.left + rect.width / 2,
                    width: rect.width,
                });
            }
            slotMetricsRef.current = metrics;
        }, []);

        useEffect(() => {
            const handleResize = () => {
                measureSlots();
            };

            window.addEventListener("resize", handleResize);
            return () => {
                window.removeEventListener("resize", handleResize);
            };
        }, [measureSlots]);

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

        const computeTargetIndex = (pointerX: number, fallbackIndex: number) => {
            const metrics = slotMetricsRef.current;
            if (metrics.length === 0) return fallbackIndex;

            let bestIndex = 0;
            let minDist = Math.abs(pointerX - metrics[0].centerX);

            for (let i = 1; i < metrics.length; i++) {
                const dist = Math.abs(pointerX - metrics[i].centerX);
                if (dist < minDist) {
                    minDist = dist;
                    bestIndex = i;
                }
            }

            return bestIndex;
        };

        const handlePointerDown = (
            e: React.PointerEvent<HTMLDivElement>,
            app: AppConfig,
            index: number
        ) => {
            if (e.button !== 0) return;

            measureSlots();

            const rect = e.currentTarget.getBoundingClientRect();
            const initialState: DragState = {
                id: app.id,
                startIndex: index,
                targetIndex: index,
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
                    measureSlots();
                    const dockRect = internalDockRef.current?.getBoundingClientRect();

                    if (dockRect) {
                        isOutside =
                            e.clientX < dockRect.left - DOCK_HIT_MARGIN ||
                            e.clientX > dockRect.right + DOCK_HIT_MARGIN ||
                            e.clientY < dockRect.top - DOCK_HIT_MARGIN ||
                            e.clientY > dockRect.bottom + DOCK_HIT_MARGIN;
                    }

                    if (!isOutside) {
                        targetIndex = computeTargetIndex(e.clientX, current.startIndex);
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
                        const clickedApp = itemsRef.current.find(
                            (a) => a.id === current.id
                        );
                        if (clickedApp) {
                            onAppClick(clickedApp.id, clickedApp.label);
                        }
                    } else if (
                        !current.isOutside &&
                        current.targetIndex !== current.startIndex
                    ) {
                        const nextItems = [...itemsRef.current];
                        const [moved] = nextItems.splice(current.startIndex, 1);
                        nextItems.splice(current.targetIndex, 0, moved);

                        setDisableTransition(true);
                        setItems(nextItems);
                        onReorder?.(nextItems);

                        requestAnimationFrame(() => {
                            measureSlots();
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
        }, [isPointerActive, measureSlots, onAppClick, onReorder]);

        const getItemTransform = (index: number) => {
            if (!drag || !drag.isDragging || drag.isOutside) return "translateX(0px)";

            const { startIndex, targetIndex } = drag;
            const metrics = slotMetricsRef.current;
            if (metrics.length === 0) return "translateX(0px)";

            const defaultStep =
                metrics.length > 1
                    ? Math.abs(metrics[1].centerX - metrics[0].centerX)
                    : metrics[0].width + 14;

            if (index === startIndex) {
                const deltaCenter =
                    metrics[targetIndex].centerX - metrics[startIndex].centerX;
                return `translateX(${deltaCenter}px)`;
            }

            if (startIndex < targetIndex && index > startIndex && index <= targetIndex) {
                return `translateX(-${defaultStep}px)`;
            }

            if (startIndex > targetIndex && index >= targetIndex && index < startIndex) {
                return `translateX(${defaultStep}px)`;
            }

            return "translateX(0px)";
        };

        const draggedApp = drag?.isDragging
            ? items.find((a) => a.id === drag.id)
            : null;

        return (
            <>
                <div
                    ref={setDockNode}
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
    }
);

Dock.displayName = "Dock";

export default Dock;