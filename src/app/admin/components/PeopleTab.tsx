"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LkpPerson, useAdmin } from "../../../hooks/useAdmin";
import { useAuth } from "../../../hooks/useAuth";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";
import { useToast } from "../../context/ToastContext";
import { useTranslations } from "../../hooks/useTranslations";
import { PersonAvatar } from "../../components/PersonAvatar";
import { Spinner } from "../../components/Spinner";
import { withBasePath } from "../../../lib/basePath";
import { isEnglishPersonName } from "../../../lib/personName";

const ITEMS_PER_PAGE = 20;
const MAX_THUMBNAIL_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".heic", ".heif"]);

type SortColumn = "system_id" | "name_english" | "name_arabic" | "last_update";
type ModalState = { mode: "add" } | { mode: "edit"; person: LkpPerson } | null;

function formatDate(value: string | null): string {
    if (!value) return "-";
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleString();
}

function isSupportedImageFile(file: File): boolean {
    if (file.type && file.type.startsWith("image/")) return true;
    const dotIndex = file.name.lastIndexOf(".");
    if (dotIndex === -1) return false;
    return ALLOWED_IMAGE_EXTS.has(file.name.slice(dotIndex).toLowerCase());
}

export default function PeopleTab() {
    const router = useRouter();
    const { user } = useAuth();
    const lang = user?.lang || "en";
    const t = useTranslations(lang as "en" | "ar");
    const { showToast } = useToast();

    const {
        useLkpPersons,
        addLkpPerson,
        isAddingLkpPerson,
        updateLkpPerson,
        isUpdatingLkpPerson,
        deleteLkpPerson,
        isDeletingLkpPerson,
        resetPersonEmbeddings,
        isResettingPersonEmbeddings,
        uploadPersonThumbnail,
        isUploadingPersonThumbnail,
        deletePersonThumbnail,
        isDeletingPersonThumbnail,
    } = useAdmin();

    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebouncedValue(search, 300);
    const [sortBy, setSortBy] = useState<SortColumn>("name_english");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

    const [modalState, setModalState] = useState<ModalState>(null);
    const [nameEnglish, setNameEnglish] = useState("");
    const [nameArabic, setNameArabic] = useState("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [removeExistingThumbnail, setRemoveExistingThumbnail] = useState(false);
    const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<LkpPerson | null>(null);
    const [resetTarget, setResetTarget] = useState<LkpPerson | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const isSubmitting =
        isAddingLkpPerson ||
        isUpdatingLkpPerson ||
        isUploadingPersonThumbnail ||
        isDeletingPersonThumbnail;

    // Create and revoke object URL for the selected local thumbnail file
    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(selectedFile);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [selectedFile]);

    // Reset to first page when search or sort criteria change
    useEffect(() => {
        setPage(1);
    }, [debouncedSearch, sortBy, sortOrder]);

    const { data, isLoading, isFetching } = useLkpPersons(
        page,
        debouncedSearch,
        sortBy,
        sortOrder,
        true
    );

    const people = data?.persons || [];
    const total = data?.total || 0;
    const hasMore = data?.has_more || false;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));

    // Clamp current page if deletions shrink the total page count
    useEffect(() => {
        if (!isLoading && page > totalPages) {
            setPage(totalPages);
        }
    }, [isLoading, page, totalPages]);

    const resetModalFields = useCallback(() => {
        setModalState(null);
        setNameEnglish("");
        setNameArabic("");
        setSelectedFile(null);
        setRemoveExistingThumbnail(false);
        setIsDraggingPhoto(false);
        setFormError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }, []);

    const closeFormModal = useCallback(() => {
        if (isSubmitting) return;
        resetModalFields();
    }, [isSubmitting, resetModalFields]);

    // Close open dialogs on Escape unless a mutation is currently in flight
    useEffect(() => {
        if (!modalState && !deleteTarget && !resetTarget) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            if (modalState && !isSubmitting) {
                closeFormModal();
            } else if (deleteTarget && !isDeletingLkpPerson) {
                setDeleteTarget(null);
            } else if (resetTarget && !isResettingPersonEmbeddings) {
                setResetTarget(null);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [modalState, deleteTarget, resetTarget, isSubmitting, isDeletingLkpPerson, isResettingPersonEmbeddings, closeFormModal]);

    const openAddModal = () => {
        resetModalFields();
        setModalState({ mode: "add" });
    };

    const openEditModal = (person: LkpPerson) => {
        resetModalFields();
        setNameEnglish(person.name_english || "");
        setNameArabic(person.name_arabic || "");
        setModalState({ mode: "edit", person });
    };

    const viewPersonDocuments = (person: LkpPerson) => {
        const params = new URLSearchParams();
        if (person.name_english) params.set("personEnglish", person.name_english);
        if (person.name_arabic) params.set("personArabic", person.name_arabic);
        router.push(`/?${params.toString()}`);
    };

    const handleSelectThumbnailFile = (file: File | null | undefined) => {
        if (!file) return;
        if (!isSupportedImageFile(file)) {
            setFormError(t("invalidImageFile") || "Please select a valid image file");
            return;
        }
        if (file.size > MAX_THUMBNAIL_BYTES) {
            setFormError(t("imageTooLarge") || "Image must be 10 MB or smaller");
            return;
        }
        setFormError(null);
        setSelectedFile(file);
        setRemoveExistingThumbnail(false);
    };

    const handleRemoveThumbnail = () => {
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        if (modalState?.mode === "edit" && modalState.person.has_thumbnail) {
            setRemoveExistingThumbnail(true);
        }
    };

    const handleSort = (column: SortColumn) => {
        if (sortBy === column) {
            setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortBy(column);
            setSortOrder(column === "last_update" || column === "system_id" ? "desc" : "asc");
        }
    };

    const renderSortIndicator = (column: SortColumn) => {
        if (sortBy !== column) return null;
        return <span className="ml-1">{sortOrder === "asc" ? "↑" : "↓"}</span>;
    };

    const handleSavePerson = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!modalState) return;

        const trimmedEnglish = nameEnglish.trim();
        const trimmedArabic = nameArabic.trim();

        if (!trimmedEnglish) {
            setFormError(t("englishNameRequired") || "English name is required");
            return;
        }
        if (!isEnglishPersonName(trimmedEnglish)) {
            setFormError(t("personNameEnglishLettersOnly") || "Use English letters only, with spaces, apostrophes, hyphens, or periods as needed.");
            return;
        }

        setFormError(null);
        try {
            if (modalState.mode === "add") {
                const res = await addLkpPerson({
                    name_english: trimmedEnglish,
                });
                const createdPerson: LkpPerson | undefined = res?.person;

                if (selectedFile && createdPerson?.system_id != null) {
                    try {
                        await uploadPersonThumbnail({
                            systemId: createdPerson.system_id,
                            file: selectedFile,
                        });
                    } catch (thumbErr: any) {
                        const partialMsg =
                            thumbErr?.message ||
                            t("thumbnailUploadPartialError") ||
                            "Person was saved, but thumbnail upload failed. You can retry below.";
                        // Switch to edit mode so retrying uploads the thumbnail rather than creating a duplicate person
                        setModalState({ mode: "edit", person: createdPerson });
                        setFormError(partialMsg);
                        showToast(partialMsg, "error");
                        return;
                    }
                }

                showToast(t("personAddedSuccess") || "Person added successfully", "success");
            } else {
                const targetId = modalState.person.system_id;
                await updateLkpPerson({
                    system_id: targetId,
                    name_english: trimmedEnglish,
                    name_arabic: trimmedArabic,
                });

                if (selectedFile) {
                    await uploadPersonThumbnail({ systemId: targetId, file: selectedFile });
                } else if (removeExistingThumbnail && modalState.person.has_thumbnail) {
                    await deletePersonThumbnail(targetId);
                }

                showToast(t("personUpdatedSuccess") || "Person updated successfully", "success");
            }

            resetModalFields();
        } catch (err: any) {
            const msg = err?.message || "Operation failed";
            setFormError(msg);
            showToast(msg, "error");
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteLkpPerson(deleteTarget.system_id);
            showToast(t("personDeletedSuccess") || "Person deleted successfully", "success");
            setDeleteTarget(null);
        } catch (err: any) {
            showToast(err?.message || "Failed to delete person", "error");
        }
    };

    const handleConfirmReset = async () => {
        if (!resetTarget) return;
        try {
            const result = await resetPersonEmbeddings({
                systemId: resetTarget.system_id,
                nameEnglish: resetTarget.name_english,
            });
            const message = result.deleted_count === null
                ? t("resetEmbeddingsCountUnavailable")
                : result.deleted_count === 0
                    ? t("resetEmbeddingsNoneFound")
                    : t("resetEmbeddingsSuccess");
            showToast(message, result.deleted_count === null || result.deleted_count === 0 ? "warning" : "success");
            setResetTarget(null);
        } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : t("resetEmbeddingsFailed"), "error");
        }
    };

    const goToPage = (nextPage: number) => {
        if (nextPage >= 1 && nextPage <= totalPages) {
            setPage(nextPage);
        }
    };

    const modalHasThumbnailPreview =
        !!previewUrl ||
        (modalState?.mode === "edit" && !!modalState.person.has_thumbnail && !removeExistingThumbnail);

    return (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
            {/* Header with Search and Add Button */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                            {t("peopleList") || "People List"}
                        </h2>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                            ({total} {t("total") || "total"})
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {t("peopleListDesc") || "Manage people from LKP_PERSON available for tagging in pictures."}
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                    <div className="relative">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t("searchPeoplePlaceholder") || "Search by English or Arabic name..."}
                            className="w-full sm:w-72 px-3 py-2 pl-9 pr-8 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
                        />
                        <Image
                            src={withBasePath('/search-icon.svg')}
                            alt=""
                            width={16}
                            height={16}
                            className="absolute left-3 top-2.5 h-4 w-4 text-gray-400 dark:invert"
                        />
                        {isFetching ? (
                            <div className="absolute right-2.5 top-2.5">
                                <Image src={withBasePath('/icons/spinner.svg')} alt="" width={16} height={16} className="animate-spin h-4 w-4" />
                            </div>
                        ) : search ? (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label={t("clear") || "Clear"}
                                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                            >
                                <Image src={withBasePath('/icons/close.svg')} alt="" width={16} height={16} className="h-4 w-4 dark:invert" />
                            </button>
                        ) : null}
                    </div>

                    <button
                        type="button"
                        onClick={openAddModal}
                        className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap"
                    >
                        <Image src={withBasePath('/icons/plus.svg')} alt="" width={16} height={16} className="h-4 w-4 invert" />
                        {t("addPerson") || "Add Person"}
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                            <th
                                onClick={() => handleSort("system_id")}
                                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer select-none hover:text-gray-700 dark:hover:text-white"
                            >
                                ID{renderSortIndicator("system_id")}
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t("thumbnail") || "Thumbnail"}
                            </th>
                            <th
                                onClick={() => handleSort("name_english")}
                                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer select-none hover:text-gray-700 dark:hover:text-white"
                            >
                                {t("englishName") || "English Name"}{renderSortIndicator("name_english")}
                            </th>
                            <th
                                onClick={() => handleSort("name_arabic")}
                                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer select-none hover:text-gray-700 dark:hover:text-white"
                            >
                                {t("arabicName") || "Arabic Name"}{renderSortIndicator("name_arabic")}
                            </th>
                            <th
                                onClick={() => handleSort("last_update")}
                                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer select-none hover:text-gray-700 dark:hover:text-white"
                            >
                                {t("lastUpdated") || "Last Updated"}{renderSortIndicator("last_update")}
                            </th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                                {t("actions") || "Actions"}
                            </th>
                        </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                        {people.map((person) => (
                            <tr
                                key={person.system_id}
                                onDoubleClick={() => openEditModal(person)}
                                title="Double-click to edit"
                                className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700"
                            >
                                <td className="px-6 py-3 whitespace-nowrap text-sm font-mono text-gray-500 dark:text-gray-400">
                                    {person.system_id}
                                </td>
                                <td className="px-6 py-3 whitespace-nowrap">
                                    <PersonAvatar
                                        systemId={person.system_id}
                                        name={person.name_english || person.name_arabic}
                                        hasThumbnail={person.has_thumbnail}
                                        thumbnailVersion={person.thumbnail_version}
                                        size="md"
                                    />
                                </td>
                                <td className="px-6 py-3 text-sm font-medium text-gray-900 dark:text-white">
                                    {person.name_english || "-"}
                                </td>
                                <td className="px-6 py-3 text-sm text-gray-700 dark:text-gray-200" dir="rtl" lang="ar">
                                    {person.name_arabic || <span className="text-gray-400 dark:text-gray-500" dir="ltr">-</span>}
                                </td>
                                <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                    {formatDate(person.last_update)}
                                </td>
                                <td onDoubleClick={(event) => event.stopPropagation()} className="px-6 py-3 whitespace-nowrap text-right text-sm font-medium space-x-3">
                                    <button
                                        type="button"
                                        onClick={() => viewPersonDocuments(person)}
                                        className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                                    >
                                        {t("viewDocuments") || "View Documents"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEditModal(person)}
                                        className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                                    >
                                        {t("edit") || "Edit"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setResetTarget(person)}
                                        disabled={!person.name_english}
                                        className="text-amber-600 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-300 disabled:opacity-50"
                                    >
                                        {t("resetEmbeddings")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeleteTarget(person)}
                                        className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                                    >
                                        {t("delete") || "Delete"}
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {people.length === 0 && !isLoading && (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                    {debouncedSearch
                                        ? t("noPeopleMatch") || "No people match your search"
                                        : t("noPeopleFound") || "No people found"}
                                </td>
                            </tr>
                        )}

                        {isLoading && people.length === 0 && (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                    <Spinner size="sm" center />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {total > ITEMS_PER_PAGE && (
                <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                        {t("showing") || "Showing"} {(page - 1) * ITEMS_PER_PAGE + 1}{" "}
                        {t("to") || "to"} {Math.min(page * ITEMS_PER_PAGE, total)}{" "}
                        {t("of") || "of"} {total}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => goToPage(1)}
                            disabled={page === 1 || isFetching}
                            className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 dark:text-gray-300"
                        >
                            {t("first") || "First"}
                        </button>
                        <button
                            type="button"
                            onClick={() => goToPage(page - 1)}
                            disabled={page === 1 || isFetching}
                            className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 dark:text-gray-300"
                        >
                            {t("previous") || "Previous"}
                        </button>
                        <span className="px-3 py-1 text-sm text-gray-700 dark:text-gray-300">
                            {t("page") || "Page"} {page} {t("of") || "of"} {totalPages}
                        </span>
                        <button
                            type="button"
                            onClick={() => goToPage(page + 1)}
                            disabled={!hasMore || isFetching}
                            className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 dark:text-gray-300"
                        >
                            {t("next") || "Next"}
                        </button>
                        <button
                            type="button"
                            onClick={() => goToPage(totalPages)}
                            disabled={page === totalPages || isFetching}
                            className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 dark:text-gray-300"
                        >
                            {t("last") || "Last"}
                        </button>
                    </div>
                </div>
            )}

            {/* Add / Edit Person Modal */}
            {modalState && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) closeFormModal();
                    }}
                >
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-lg overflow-hidden">
                        <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                                {modalState.mode === "add"
                                    ? t("addPerson") || "Add Person"
                                    : `${t("editPerson") || "Edit Person"} (#${modalState.person.system_id})`}
                            </h3>
                            <button
                                type="button"
                                onClick={closeFormModal}
                                disabled={isSubmitting}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-50"
                                aria-label={t("close") || "Close"}
                            >
                                <Image src={withBasePath('/icons/close.svg')} alt="" width={24} height={24} className="h-6 w-6 dark:invert" />
                            </button>
                        </div>

                        <form onSubmit={handleSavePerson}>
                            <div className="p-6 space-y-4">
                                {formError && (
                                    <div className="p-3 rounded-md bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
                                        {formError}
                                    </div>
                                )}

                                {/* Thumbnail Picker */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t("personThumbnail") || "Person Thumbnail"}
                                    </label>
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDraggingPhoto(true);
                                        }}
                                        onDragLeave={(e) => {
                                            e.preventDefault();
                                            setIsDraggingPhoto(false);
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            setIsDraggingPhoto(false);
                                            handleSelectThumbnailFile(e.dataTransfer.files?.[0]);
                                        }}
                                        className={`flex items-center gap-4 p-3 rounded-lg border-2 border-dashed transition-colors ${
                                            isDraggingPhoto
                                                ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                                                : "border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/40"
                                        }`}
                                    >
                                        <PersonAvatar
                                            systemId={modalState.mode === "edit" ? modalState.person.system_id : null}
                                            name={nameEnglish || nameArabic || "?"}
                                            hasThumbnail={
                                                modalState.mode === "edit" &&
                                                !!modalState.person.has_thumbnail &&
                                                !removeExistingThumbnail
                                            }
                                            thumbnailVersion={
                                                modalState.mode === "edit" ? modalState.person.thumbnail_version : null
                                            }
                                            previewSrc={previewUrl}
                                            size="xl"
                                        />

                                        <div className="flex-1 min-w-0 space-y-2">
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*,.heic,.heif"
                                                onChange={(e) => handleSelectThumbnailFile(e.target.files?.[0])}
                                                className="hidden"
                                            />
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => fileInputRef.current?.click()}
                                                    disabled={isSubmitting}
                                                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                                                >
                                                    {modalHasThumbnailPreview
                                                        ? t("changePhoto") || "Change Photo"
                                                        : t("choosePhoto") || "Choose Photo"}
                                                </button>
                                                {modalHasThumbnailPreview && (
                                                    <button
                                                        type="button"
                                                        onClick={handleRemoveThumbnail}
                                                        disabled={isSubmitting}
                                                        className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-50"
                                                    >
                                                        {t("removePhoto") || "Remove Photo"}
                                                    </button>
                                                )}
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                {selectedFile
                                                    ? selectedFile.name
                                                    : t("thumbnailHint") || "JPG, PNG, WEBP, GIF, or HEIC (max 10 MB)"}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label
                                        htmlFor="lkp-person-name-english"
                                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                                    >
                                        {t("englishName") || "English Name"} <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        id="lkp-person-name-english"
                                        type="text"
                                        dir="ltr"
                                        autoFocus
                                        required
                                        value={nameEnglish}
                                        onChange={(e) => setNameEnglish(e.target.value)}
                                        placeholder={t("enterEnglishName") || "Enter English name..."}
                                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                    {nameEnglish.trim() && !isEnglishPersonName(nameEnglish) && (
                                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                                            {t("personNameEnglishLettersOnly") || "Use English letters only, with spaces, apostrophes, hyphens, or periods as needed."}
                                        </p>
                                    )}
                                    {modalState.mode === "add" && (
                                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                            {t("arabicNameAutoTranslated") || "The Arabic name will be translated automatically."}
                                        </p>
                                    )}
                                </div>

                                {modalState.mode === "edit" && (
                                    <div>
                                        <label
                                            htmlFor="lkp-person-name-arabic"
                                            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                                        >
                                            {t("arabicName") || "Arabic Name"}
                                        </label>
                                        <input
                                            id="lkp-person-name-arabic"
                                            type="text"
                                            dir="rtl"
                                            lang="ar"
                                            value={nameArabic}
                                            onChange={(e) => setNameArabic(e.target.value)}
                                            placeholder={t("enterArabicName") || "Enter Arabic name..."}
                                            className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end gap-3 p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                                <button
                                    type="button"
                                    onClick={closeFormModal}
                                    disabled={isSubmitting}
                                    className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white font-medium disabled:opacity-50"
                                >
                                    {t("cancel") || "Cancel"}
                                </button>
                                <button
                                    type="submit"
                                    disabled={!isEnglishPersonName(nameEnglish) || isSubmitting}
                                    className={`px-6 py-2 text-white rounded-lg font-medium flex items-center gap-2 disabled:bg-gray-400 disabled:cursor-not-allowed ${
                                        modalState.mode === "add"
                                            ? "bg-green-600 hover:bg-green-700"
                                            : "bg-blue-600 hover:bg-blue-700"
                                    }`}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Image src={withBasePath('/icons/spinner.svg')} alt="" width={16} height={16} className="animate-spin h-4 w-4 invert" />
                                            {modalState.mode === "add" ? (t("adding") || "Adding...") : (t("saving") || "Saving...")}
                                        </>
                                    ) : modalState.mode === "add" ? (
                                        t("addPerson") || "Add Person"
                                    ) : (
                                        t("saveChanges") || "Save Changes"
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {resetTarget && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="reset-embeddings-title"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !isResettingPersonEmbeddings) setResetTarget(null);
                    }}
                >
                    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full shadow-xl border border-gray-200 dark:border-gray-700">
                        <h3 id="reset-embeddings-title" className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                            {t("resetEmbeddings")}
                        </h3>
                        <p className="text-gray-600 dark:text-gray-300 text-sm mb-3">
                            {t("resetEmbeddingsConfirm")}
                        </p>
                        <p className="font-medium text-gray-900 dark:text-white mb-3" dir="auto">{resetTarget.name_english}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
                            {t("resetEmbeddingsNote")}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button type="button" onClick={() => setResetTarget(null)} disabled={isResettingPersonEmbeddings}
                                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white disabled:opacity-50">
                                {t("cancel")}
                            </button>
                            <button type="button" onClick={handleConfirmReset} disabled={isResettingPersonEmbeddings}
                                className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed">
                                {isResettingPersonEmbeddings ? t("resettingEmbeddings") : t("resetEmbeddings")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !isDeletingLkpPerson) {
                            setDeleteTarget(null);
                        }
                    }}
                >
                    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full shadow-xl border border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                            {t("confirmDeleteTitle") || "Confirm Delete"}
                        </h3>
                        <p className="text-gray-600 dark:text-gray-300 text-sm mb-3">
                            {t("confirmDeletePersonMessage") || "Are you sure you want to delete this person from the picture tagging list?"}
                        </p>
                        <div className="p-3 mb-4 rounded-md bg-gray-50 dark:bg-gray-700/60 border border-gray-200 dark:border-gray-600 text-sm flex items-center gap-3">
                            <PersonAvatar
                                systemId={deleteTarget.system_id}
                                name={deleteTarget.name_english || deleteTarget.name_arabic}
                                hasThumbnail={deleteTarget.has_thumbnail}
                                thumbnailVersion={deleteTarget.thumbnail_version}
                                size="md"
                            />
                            <div className="min-w-0 space-y-0.5">
                                <div className="font-medium text-gray-900 dark:text-white truncate">{deleteTarget.name_english}</div>
                                {deleteTarget.name_arabic && (
                                    <div className="text-gray-600 dark:text-gray-300 truncate" dir="rtl" lang="ar">
                                        {deleteTarget.name_arabic}
                                    </div>
                                )}
                            </div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
                            {t("confirmDeletePersonNote") || "This removes the person from LKP_PERSON autocomplete options. Existing picture titles are not modified."}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                disabled={isDeletingLkpPerson}
                                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white disabled:opacity-50"
                            >
                                {t("cancel") || "Cancel"}
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={isDeletingLkpPerson}
                                className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                            >
                                {isDeletingLkpPerson ? (t("deleting") || "Deleting...") : (t("delete") || "Delete")}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
