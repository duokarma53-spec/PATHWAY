"use client";

import * as React from "react";
import { Download, Lock, HardDrive, FileText, ShieldCheck, AlertTriangle } from "lucide-react";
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
      <DialogContent className="sm:max-w-[780px] bg-[#15100D] border border-white/[0.12] text-[#F8F5F1] rounded-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2 pr-6 truncate">
            <FileText className="h-4 w-4 text-[#FF8A35] shrink-0" />
            <span className="truncate">{doc.fileName}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#897B70] flex flex-wrap items-center gap-2">
            <span>{doc.studentName}</span>
            <span>•</span>
            <span>{doc.category}</span>
            <span>•</span>
            <span>{doc.fileSize}</span>
            <StatusBadge status={doc.status} />
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-[260px] rounded-xl border border-white/[0.08] bg-[#0F0B08] p-3">
          {doc.storageMode === "requested" ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <AlertTriangle className="h-8 w-8 text-amber-400" />
              <p className="text-sm font-semibold text-[#F8F5F1]">Requested Document — Pending Upload</p>
              <p className="text-xs text-[#897B70] max-w-md">
                This entry was requested from mobile or CRM checklist. Attach the actual file from the office laptop to store it in the Local Vault.
              </p>
            </div>
          ) : !canAccessLocalFile ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Lock className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-[#F8F5F1]">
                Stored Locally on {doc.vaultLabel || "Office Laptop"}
              </p>
              <p className="text-xs text-[#897B70] max-w-md leading-relaxed">
                To keep student KYC documents private and stay within free cloud limits, raw files are never uploaded to the cloud and cannot be downloaded on mobile. Open Pathway on <strong className="text-[#F8F5F1]">{doc.vaultLabel || "the host laptop"}</strong> to view or download this file.
              </p>
              <div className="w-full max-w-md rounded-xl bg-[#16100C] border border-white/[0.08] p-3 text-left text-[11px] space-y-1.5 font-mono text-[#BDB0A4]">
                <div><span className="text-[#897B70]">Host Vault:</span> {doc.vaultLabel || "Local Laptop"}</div>
                <div><span className="text-[#897B70]">Disk Path:</span> {doc.localRelativePath || "—"}</div>
                <div><span className="text-[#897B70]">Size:</span> {doc.fileSize}</div>
                {doc.expiryDate && <div><span className="text-[#897B70]">Expiry:</span> {doc.expiryDate}</div>}
                {doc.notes && <div><span className="text-[#897B70]">Notes:</span> {doc.notes}</div>}
              </div>
            </div>
          ) : !previewFile || !objectUrl ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <AlertTriangle className="h-8 w-8 text-rose-400" />
              <p className="text-sm font-semibold text-[#F8F5F1]">File Missing From Disk</p>
              <p className="text-xs text-[#897B70] max-w-md">
                Expected at <code className="text-[#BDB0A4]">{doc.localRelativePath}</code>. If you moved or renamed it on disk, re-upload it to restore the link.
              </p>
            </div>
          ) : isImage ? (
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={objectUrl}
                alt={doc.fileName}
                className="max-h-[60vh] w-auto rounded-lg object-contain"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={doc.fileName}
              className="w-full h-[60vh] rounded-lg bg-white"
            />
          ) : (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 space-y-3">
              <ShieldCheck className="h-8 w-8 text-emerald-400" />
              <p className="text-sm font-semibold text-[#F8F5F1]">
                Ready on Local Vault ({doc.fileSize})
              </p>
              <p className="text-xs text-[#897B70]">
                Inline preview is supported for PDF and image files. Use Download to open this file locally.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5 text-[11px] text-[#897B70]">
            <HardDrive className="h-3.5 w-3.5 text-[#FF8A35]" />
            <span>{doc.vaultLabel ? `Vault: ${doc.vaultLabel}` : "Metadata synced via Supabase"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose} className="text-xs text-[#BDB0A4]">
              Close
            </Button>
            {canAccessLocalFile && previewFile && onDownloadLocal && (
              <Button
                onClick={onDownloadLocal}
                className="bg-gradient-to-r from-[#FF6B00] to-[#FF8A35] text-white text-xs font-semibold rounded-xl"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" /> Save / Open File
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
