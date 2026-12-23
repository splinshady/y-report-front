import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  CheckIcon,
  CircleAlertIcon,
  ClockIcon,
  FileTextIcon,
  Loader2Icon,
  RefreshCwIcon,
  XIcon,
} from "lucide-react";
import { attachmentMessages } from "../../messages/attachment";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "./attachment";

export type FileAttachmentUploadState = "idle" | "uploading" | "processing" | "error" | "done";

function readUploadState({
  invalid,
  saving,
  hasFile,
  hasPreview,
}: {
  invalid: boolean;
  saving: boolean;
  hasFile: boolean;
  hasPreview: boolean;
}): FileAttachmentUploadState {
  if (invalid) {
    return "error";
  }
  if (saving && hasFile) {
    return "uploading";
  }
  if (!hasFile && hasPreview) {
    return "done";
  }
  return "idle";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} Б`;
  }
  if (bytes < 1024 * 1024) {
    const kilobytes = bytes / 1024;
    return `${kilobytes < 10 ? kilobytes.toFixed(1) : Math.round(kilobytes)} КБ`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function mediaForState(state: FileAttachmentUploadState) {
  if (state === "uploading") {
    return <Loader2Icon data-slot="spinner" className="animate-spin" />;
  }
  if (state === "processing") {
    return <FileTextIcon />;
  }
  if (state === "error") {
    return <CircleAlertIcon />;
  }
  if (state === "done") {
    return <CheckIcon />;
  }
  return <ClockIcon />;
}

function descriptionForState(
  state: FileAttachmentUploadState,
  progress: number | undefined,
  sizeLabel: string | null,
  errorText: string | null,
) {
  if (state === "error") {
    return errorText ?? attachmentMessages.failed;
  }
  if (state === "uploading") {
    return progress == null
      ? attachmentMessages.uploading
      : attachmentMessages.uploadingProgress(progress);
  }
  if (state === "processing") {
    return attachmentMessages.processing;
  }
  if (state === "done") {
    return sizeLabel ? attachmentMessages.uploaded(sizeLabel) : attachmentMessages.ready;
  }
  return attachmentMessages.ready;
}

export function FileAttachment({
  id,
  file,
  previewUrl,
  accept,
  invalid = false,
  errorText = null,
  saving = false,
  emptyTitle,
  progress,
  "aria-describedby": describedBy,
  onFileChange,
}: {
  id: string;
  file: File | null;
  previewUrl?: string | null;
  accept?: string;
  invalid?: boolean;
  errorText?: string | null;
  saving?: boolean;
  emptyTitle: string;
  progress?: number;
  "aria-describedby"?: string;
  onFileChange: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const imageSrc = objectUrl ?? previewUrl ?? null;
  const hasFile = file != null;
  const hasPreview = Boolean(imageSrc);
  const title = file?.name ?? emptyTitle;
  const sizeLabel = file ? formatBytes(file.size) : null;

  const state = readUploadState({ invalid, saving, hasFile, hasPreview });
  const canPick = state !== "uploading" && state !== "processing";
  const showClear = hasFile || Boolean(previewUrl);
  const showRetry = state === "error";

  function openPicker() {
    inputRef.current?.click();
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.currentTarget.files?.[0] ?? null;
    onFileChange(next);
  }

  function clear() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onFileChange(null);
  }

  return (
    <Attachment state={state} className="w-full max-w-full min-w-0">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`sr-only ${invalid ? "border-destructive" : ""}`}
        onChange={handleChange}
      />
      <AttachmentMedia variant={hasPreview && state !== "error" ? "image" : "icon"}>
        {hasPreview && state !== "error" ? (
          <img src={imageSrc ?? undefined} alt="" />
        ) : (
          mediaForState(state)
        )}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{title}</AttachmentTitle>
        <AttachmentDescription>
          {hasFile || hasPreview || invalid
            ? descriptionForState(state, progress, sizeLabel, errorText)
            : attachmentMessages.choose}
        </AttachmentDescription>
      </AttachmentContent>
      {showClear || showRetry ? (
        <AttachmentActions>
          {showRetry ? (
            <AttachmentAction
              type="button"
              aria-label={attachmentMessages.retry(title)}
              onClick={openPicker}
            >
              <RefreshCwIcon />
            </AttachmentAction>
          ) : null}
          {showClear ? (
            <AttachmentAction type="button" aria-label={attachmentMessages.remove(title)} onClick={clear}>
              <XIcon />
            </AttachmentAction>
          ) : null}
        </AttachmentActions>
      ) : null}
      {canPick ? (
        <AttachmentTrigger aria-label={attachmentMessages.choose} onClick={openPicker} />
      ) : null}
    </Attachment>
  );
}
