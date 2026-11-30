"use client";

import React, { useState } from "react";
import { withBasePath } from "../../lib/basePath";

interface PersonAvatarProps {
    systemId?: number | string | null;
    name: string;
    hasThumbnail?: boolean;
    thumbnailVersion?: number | null;
    previewSrc?: string | null;
    size?: "sm" | "md" | "lg" | "xl";
    className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PersonAvatarProps["size"]>, string> = {
    sm: "w-6 h-6 text-[10px]",
    md: "w-10 h-10 text-xs",
    lg: "w-16 h-16 text-base",
    xl: "w-20 h-20 text-lg",
};

function getInitials(name: string): string {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PersonAvatar: React.FC<PersonAvatarProps> = ({
    systemId,
    name,
    hasThumbnail = false,
    thumbnailVersion,
    previewSrc,
    size = "md",
    className = "",
}) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    const serverSrc =
        systemId != null && systemId !== "" && hasThumbnail
            ? withBasePath(`/api/persons/${encodeURIComponent(String(systemId))}/thumbnail${
                  thumbnailVersion ? `?v=${thumbnailVersion}` : ""
              }`)
            : null;

    const activeSrc = previewSrc || serverSrc;
    const sizeClass = SIZE_CLASSES[size];

    if (activeSrc && failedSrc !== activeSrc) {
        return (
            <img
                src={activeSrc}
                alt={name || "Person thumbnail"}
                loading="lazy"
                decoding="async"
                onError={() => setFailedSrc(activeSrc)}
                className={`${sizeClass} rounded-full object-cover shrink-0 border border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-700 ${className}`}
            />
        );
    }

    return (
        <div
            aria-label={name || "Person"}
            className={`${sizeClass} rounded-full shrink-0 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 font-semibold flex items-center justify-center select-none ${className}`}
        >
            {getInitials(name)}
        </div>
    );
};
