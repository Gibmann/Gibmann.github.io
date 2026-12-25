import React, { useEffect, useRef, useState } from "react";
import CursorDefault from "../../assets/icons/cursor-default.svg?react";
import CursorX from "../../assets/icons/resize-x.svg?react";
import CursorY from "../../assets/icons/resize-y.svg?react";
import "./Cursor.css";

type CursorType = "default" | "ns" | "ew" | "nwse" | "nesw";

const getCursorTypeFromElement = (el: HTMLElement | null): CursorType => {
    if (!el) return "default";
    const handle = el.closest(".resize-handle");
    if (!handle) return "default";

    if (handle.classList.contains("resize-n") || handle.classList.contains("resize-s")) {
        return "ns";
    }
    if (handle.classList.contains("resize-e") || handle.classList.contains("resize-w")) {
        return "ew";
    }
    if (handle.classList.contains("resize-nw") || handle.classList.contains("resize-se")) {
        return "nwse";
    }
    if (handle.classList.contains("resize-ne") || handle.classList.contains("resize-sw")) {
        return "nesw";
    }
    return "default";
};

const CustomCursor: React.FC = () => {
    const cursorRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const lockedCursorRef = useRef<CursorType | null>(null);
    const [cursorType, setCursorType] = useState<CursorType>("default");
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const setOpacity = (value: "0" | "1") => {
            if (cursorRef.current) {
                cursorRef.current.style.opacity = value;
            }
            if (svgRef.current) {
                svgRef.current.style.opacity = value;
            }
            setIsVisible(value === "1");
        };

        const hideIfNotLocked = () => {
            if (!lockedCursorRef.current) {
                setOpacity("0");
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            const outside =
                e.clientX <= 0 ||
                e.clientY <= 0 ||
                e.clientX >= window.innerWidth ||
                e.clientY >= window.innerHeight;

            if (outside) {
                hideIfNotLocked();
                return;
            }

            setOpacity("1");

            if (cursorRef.current) {
                cursorRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
            }

            if (lockedCursorRef.current) return;

            const target = e.target as HTMLElement | null;
            const nextType = getCursorTypeFromElement(target);
            setCursorType((prev) => (prev !== nextType ? nextType : prev));
        };

        const handleMouseDown = (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            const type = getCursorTypeFromElement(target);

            if (type !== "default") {
                lockedCursorRef.current = type;
                setCursorType(type);
            }
        };

        const handleMouseUp = (e: MouseEvent) => {
            if (lockedCursorRef.current) {
                lockedCursorRef.current = null;
                const target = e.target as HTMLElement | null;
                setCursorType(getCursorTypeFromElement(target));
            }
        };

        const handleMouseOut = (e: MouseEvent) => {
            if (!e.relatedTarget) {
                hideIfNotLocked();
            }
        };

        const handleWindowBlur = () => {
            setOpacity("0");
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                setOpacity("0");
            }
        };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mousedown", handleMouseDown, true);
        window.addEventListener("mouseup", handleMouseUp);
        window.addEventListener("mouseout", handleMouseOut);
        document.documentElement.addEventListener("mouseleave", hideIfNotLocked);
        document.addEventListener("mouseleave", hideIfNotLocked);
        window.addEventListener("blur", handleWindowBlur);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mousedown", handleMouseDown, true);
            window.removeEventListener("mouseup", handleMouseUp);
            window.removeEventListener("mouseout", handleMouseOut);
            document.documentElement.removeEventListener("mouseleave", hideIfNotLocked);
            document.removeEventListener("mouseleave", hideIfNotLocked);
            window.removeEventListener("blur", handleWindowBlur);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, []);

    const renderIcon = () => {
        switch (cursorType) {
            case "ns":
                return <CursorX ref={svgRef} className="cursor-svg cursor-resize cursor-centered" />;
            case "ew":
                return <CursorX ref={svgRef} className="cursor-svg cursor-resize cursor-centered cursor-rotate-90" />;
            case "nwse":
                return <CursorY ref={svgRef} className="cursor-svg cursor-resize cursor-centered" />;
            case "nesw":
                return <CursorY ref={svgRef} className="cursor-svg cursor-resize cursor-centered cursor-rotate-90" />;
            default:
                return <CursorDefault ref={svgRef} className="cursor-svg cursor-default-offset" />;
        }
    };

    return (
        <div
            ref={cursorRef}
            className={`custom-cursor ${isVisible ? "visible" : ""}`}
            style={{ opacity: isVisible ? 1 : 0 }}
        >
            {renderIcon()}
        </div>
    );
};

export default CustomCursor;