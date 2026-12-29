"use client";

import * as React from "react";
import { Download, ExternalLink, Lock, HardDrive, FileText, ShieldCheck, AlertTriangle, Share2 } from "lucide-react";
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
import { isIOSBrowser } from "@/lib/local-vault/vault-fs";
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
  const isIOS = React.useMemo(() => isIOSBrowser(), []);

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
      <DialogContent className="w-[calc(100vw-24px)] sm:max-w-[780px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[18px] max-h-[92dvh] flex flex-col p-4 sm:p-6">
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

        <div className="flex-1 overflow-y-auto min-h-[220px] rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-bg)] p-3 pw-ios-scroll">
          {doc.storageMode === "requested" ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-5 space-y-2">
              <AlertTriangle className="h-8 w-8 text-[var(--ds-warning)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">Requested Document — Pending Upload</p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md">
                This entry was requested from the checklist. Attach the actual file on this device or the office computer to save it locally.
              </p>
            </div>
          ) : !canAccessLocalFile ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-5 space-y-3">
              <div className="h-12 w-12 rounded-[10px] bg-[var(--ds-warning-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-warning)]">
                <Lock className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-[var(--ds-text)]">
                Stored Locally on {doc.vaultLabel || "another device"}
              </p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md leading-relaxed">
                Student documents stay private on the device where they were added (never uploaded to the cloud). Open Pathway on <strong className="text-[var(--ds-text)]">{doc.vaultLabel || "the host device"}</strong> to view or share this file.
              </p>
              <div className="w-full max-w-md rounded-[10px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-3 text-left text-[12px] space-y-1.5 tabular-nums text-[var(--ds-text-secondary)]">
                <div><span className="font-medium text-[var(--ds-text)]">Host Device:</span> {doc.vaultLabel || "Local Device"}</div>
                <div><span className="font-medium text-[var(--ds-text)]">Folder Path:</span> {doc.localRelativePath || "—"}</div>
                <div><span className="font-medium text-[var(--ds-text)]">Size:</span> {doc.fileSize}</div>
                {doc.expiryDate && <div><span className="font-medium text-[var(--ds-text)]">Expiry:</span> {doc.expiryDate}</div>}
                {doc.notes && <div><span className="font-medium text-[var(--ds-text)]">Notes:</span> {doc.notes}</div>}
              </div>
            </div>
          ) : !previewFile || !objectUrl ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-5 space-y-2">
              <AlertTriangle className="h-8 w-8 text-[var(--ds-danger)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">File Missing on This Device</p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-md">
                Expected at <code className="break-all">{doc.localRelativePath}</code>. If you moved or deleted it, add the file again to restore the link.
              </p>
            </div>
          ) : isImage ? (
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={objectUrl}
                alt={doc.fileName}
                className="max-h-[58dvh] w-auto rounded-[8px] object-contain"
              />
            </div>
          ) : isPdf && !isIOS ? (
            <iframe
              src={objectUrl}
              title={doc.fileName}
              className="w-full h-[58dvh] rounded-[8px] bg-white"
            />
          ) : isPdf && isIOS ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-5 space-y-3">
              <FileText className="h-10 w-10 text-[#B45D14]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">
                PDF Ready on This Device ({doc.fileSize})
              </p>
              <p className="text-xs text-[var(--ds-text-secondary)] max-w-xs leading-relaxed">
                Tap <strong>Open PDF</strong> to view and zoom in Safari, or <strong>Share / Save</strong> to send via WhatsApp or save to Files.
              </p>
            </div>
          ) : (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-5 space-y-3">
              <ShieldCheck className="h-8 w-8 text-[var(--ds-success)]" />
              <p className="text-sm font-semibold text-[var(--ds-text)]">
                Ready Locally ({doc.fileSize})
              </p>
              <p className="text-xs text-[var(--ds-text-secondary)]">
                Use Share / Save below to open this file on your device or send it to WhatsApp.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--ds-text-secondary)]">
            <HardDrive className="h-3.5 w-3.5 text-[var(--ds-accent)] shrink-0" />
            <span className="truncate">{doc.vaultLabel ? `Device: ${doc.vaultLabel}` : "Stored locally"}</span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose} className="text-xs text-[var(--ds-text-secondary)] rounded-full">
              Close
            </Button>
            {canAccessLocalFile && objectUrl && (
              <Button
                variant="outline"
                onClick={() => window.open(objectUrl, "_blank", "noopener,noreferrer")}
                className="text-xs font-semibold rounded-full"
              >
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> {isPdf && isIOS ? "Open PDF" : "Open"}
              </Button>
            )}
            {canAccessLocalFile && previewFile && onDownloadLocal && (
              <Button
                onClick={onDownloadLocal}
                className="bg-[#E99445] hover:bg-[#DF8633] text-white text-xs font-semibold rounded-full"
              >
                <Share2 className="h-3.5 w-3.5 mr-1.5 sm:hidden" />
                <Download className="h-3.5 w-3.5 mr-1.5 hidden sm:inline" />
                <span>Share / Save</span>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
