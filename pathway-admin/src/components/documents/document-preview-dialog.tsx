"use client";

import * as React from "react";
import { Download, ExternalLink, Lock, HardDrive, FileText, ShieldCheck, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StudentDocument } from "@/lib/crm-types";

interface DocumentPreviewDialogProps {
  doc: StudentDocument | null;
  previewFile: File | null;
  canAccessLocalFile: boolean;
  onClose: () => void;
  onDownloadLocal?: () => void;
}

export function DocumentPreviewDialog({
  doc,
  previewFile,
  canAccessLocalFile,
  onClose,
  onDownloadLocal,
}: DocumentPreviewDialogProps) {
  const [objectUrl, setObjectUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!previewFile) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(previewFile);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewFile]);

  if (!doc) return null;

  const isImage =
    doc.mimeType.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(doc.fileName);
  const isPdf = doc.mimeType === "application/pdf" || /\.pdf$/i.test(doc.fileName);

  return (
    <Dialog open={Boolean(doc)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[780px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[8px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-start gap-2 pr-6 min-w-0">
            <FileText className="h-4 w-4 text-[var(--ds-accent)] shrink-0 mt-0.5" />
            <span className="break-words [overflow-wrap:anywhere] min-w-0">{doc.fileName}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--ds-text-secondary)] flex flex-wrap items-center gap-2">
            <span>{doc.studentName}</span>
            <span>•</span>
            <span>{doc.category}</span>
            <span>•</span>
            <span>{doc.fileSize}</span>
            <StatusBadge status={doc.status} />
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-[260px] rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] p-3">
          {doc.storageMode === "requested" ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <AlertTriangle className="h-8 w-8 text-[var(--ds-warning)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">Requested Document — Pending Upload</p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md">
                This entry was requested from mobile or CRM checklist. Attach the actual file from the office laptop to store it in the Local Vault.
              </p>
            </div>
          ) : !canAccessLocalFile ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="h-12 w-12 rounded-[8px] bg-[var(--ds-warning-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-warning)]">
                <Lock className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-[var(--ds-text)]">
                Stored Locally on {doc.vaultLabel || "Office Laptop"}
              </p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md leading-relaxed">
                To keep student KYC documents private and stay within free cloud limits, raw files are never uploaded to the cloud and cannot be downloaded on mobile. Open Pathway on <strong className="text-[var(--ds-text)]">{doc.vaultLabel || "the host laptop"}</strong> to view or download this file.
              </p>
              <div className="w-full max-w-md rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] p-3 text-left text-[12px] space-y-1.5 tabular-nums text-[var(--ds-text-secondary)]">
                <div><span className="text-[var(--ds-text-secondary)]">Host Vault:</span> {doc.vaultLabel || "Local Laptop"}</div>
                <div><span className="text-[var(--ds-text-secondary)]">Disk Path:</span> {doc.localRelativePath || "—"}</div>
                <div><span className="text-[var(--ds-text-secondary)]">Size:</span> {doc.fileSize}</div>
                {doc.expiryDate && <div><span className="text-[var(--ds-text-secondary)]">Expiry:</span> {doc.expiryDate}</div>}
                {doc.notes && <div><span className="text-[var(--ds-text-secondary)]">Notes:</span> {doc.notes}</div>}
              </div>
            </div>
          ) : !previewFile || !objectUrl ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <AlertTriangle className="h-8 w-8 text-[var(--ds-danger)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">File Missing From Disk</p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md">
                Expected at <code className="text-[var(--ds-text-secondary)]">{doc.localRelativePath}</code>. If you moved or renamed it on disk, re-upload it to restore the link.
              </p>
            </div>
          ) : isImage ? (
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={objectUrl}
                alt={doc.fileName}
                className="max-h-[60vh] w-auto rounded-[4px] object-contain"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={doc.fileName}
              className="w-full h-[60vh] rounded-[4px] bg-white"
            />
          ) : (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-3">
              <ShieldCheck className="h-8 w-8 text-[var(--ds-success)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">
                Ready on Local Vault ({doc.fileSize})
              </p>
              <p className="text-xs text-[var(--ds-text-secondary)]">
                Inline preview is supported for PDF and image files. Use Download to open this file locally.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--ds-text-secondary)]">
            <HardDrive className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
            <span>{doc.vaultLabel ? `Folder: ${doc.vaultLabel}` : "Document details saved"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" onClick={onClose} className="text-xs text-[var(--ds-text-secondary)]">
              Close
            </Button>
            {canAccessLocalFile && objectUrl && (
              <Button
                variant="outline"
                onClick={() => window.open(objectUrl, "_blank", "noopener,noreferrer")}
                className="text-xs font-semibold rounded-[8px]"
              >
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open in New Tab
              </Button>
            )}
            {canAccessLocalFile && previewFile && onDownloadLocal && (
              <Button
                onClick={onDownloadLocal}
                className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs font-semibold rounded-[8px]"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" /> Save / Download
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
