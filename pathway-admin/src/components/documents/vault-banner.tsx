"use client";

import * as React from "react";
import {
  HardDrive,
  Lock,
  Unlock,
  Smartphone,
  RefreshCw,
  FolderCheck,
  Download,
  Unlink,
  CloudOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocalVault } from "@/lib/local-vault/vault-context";
import { formatBytesSize, exportVaultManifestJson } from "@/lib/local-vault/documents-service";
import type { StudentDocument } from "@/lib/crm-types";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface VaultBannerProps {
  documents?: StudentDocument[];
  onVerifyIntegrity?: () => void;
  verifying?: boolean;
}

export function VaultBanner({ documents = [], onVerifyIntegrity, verifying }: VaultBannerProps) {
  const {
    status,
    vaultMeta,
    stats,
    pendingSyncCount,
    linkVault,
    unlockVault,
    disconnectVault,
    reconcileVault,
  } = useLocalVault();

  const [showLinkDialog, setShowLinkDialog] = React.useState(false);
  const [deviceLabel, setDeviceLabel] = React.useState("Office Laptop Vault");
  const [busy, setBusy] = React.useState(false);

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const manifest = await linkVault(deviceLabel);
      if (manifest) {
        toast.success(`Linked local folder as "${manifest.label}"`);
        setShowLinkDialog(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not link local folder";
      if (!msg.toLowerCase().includes("abort")) {
        toast.error(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async () => {
    setBusy(true);
    try {
      const ok = await unlockVault();
      if (ok) {
        toast.success("Local Vault unlocked and reconciled");
      } else {
        toast.error("Permission denied for local vault folder");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async () => {
    setBusy(true);
    try {
      const res = await reconcileVault();
      toast.success(
        `Vault synced (${res.syncedOfflineCount} offline queued, ${res.trashedCount} trashed)`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="glass-panel p-4 sm:p-5">
        <div className="relative z-[3] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {status === "unlocked" ? (
              <div className="h-9 w-9 rounded-[12px] bg-[#59AD58]/16 border border-[#59AD58]/32 flex items-center justify-center text-[#256D24] shrink-0">
                <FolderCheck className="h-4.5 w-4.5" />
              </div>
            ) : status === "locked" ? (
              <div className="h-9 w-9 rounded-[12px] bg-[#D8A65E]/18 border border-[#D8A65E]/34 flex items-center justify-center text-[#8B5912] shrink-0">
                <Lock className="h-4.5 w-4.5" />
              </div>
            ) : status === "unsupported" ? (
              <div className="h-9 w-9 rounded-[12px] bg-[#E99445]/16 border border-[#E99445]/30 flex items-center justify-center text-[#B45D14] shrink-0">
                <Smartphone className="h-4.5 w-4.5" />
              </div>
            ) : (
              <div className="h-9 w-9 rounded-[12px] bg-[#E99445]/16 border border-[#E99445]/30 flex items-center justify-center text-[#B45D14] shrink-0">
                <HardDrive className="h-4.5 w-4.5" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs sm:text-sm font-bold text-[var(--ds-text)] truncate">
                  {status === "unlocked" && `Local Vault Connected: ${vaultMeta?.label || "Laptop"}`}
                  {status === "locked" && "Local Vault Paused (Permission Needed)"}
                  {status === "unlinked" && "Laptop Local Vault Not Linked"}
                  {status === "unsupported" && "Metadata & Review Mode (Mobile / Read-Only)"}
                </p>

                {pendingSyncCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)] border border-[var(--ds-border)] text-[10px] font-semibold">
                    <CloudOff className="h-3 w-3" /> {pendingSyncCount} Pending Sync
                  </span>
                )}
              </div>

              <p className="text-[11px] text-[var(--ds-text-secondary)] mt-0.5">
                {status === "unlocked" &&
                  `${stats ? `${stats.totalFiles} local files • ${formatBytesSize(stats.totalBytes, false)} on this computer` : "Ready"} — Saved in your Student Documents folder.`}
                {status === "locked" &&
                  "Click Unlock Vault once to access, preview, and upload heavy PDFs from your laptop folder."}
                {status === "unlinked" &&
                  "Link a folder on your laptop (e.g. D:\\PathwayVault) to store heavy student files locally with instant speed."}
                {status === "unsupported" &&
                  "Raw heavy files stay on the office laptop SSD. You can view details, verify statuses, and request documents from here."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {status === "unlinked" && (
              <Button
                size="sm"
                onClick={() => setShowLinkDialog(true)}
                className="h-8 text-xs rounded-[9999px]"
              >
                <HardDrive className="h-3.5 w-3.5 mr-1.5" /> Link Local Folder
              </Button>
            )}

            {status === "locked" && (
              <>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={handleUnlock}
                  className="h-8 text-xs rounded-[9999px]"
                >
                  <Unlock className="h-3.5 w-3.5 mr-1.5" /> Unlock Vault
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowLinkDialog(true)}
                  className="h-8 text-xs rounded-[9999px]"
                >
                  Switch Folder
                </Button>
              </>
            )}

            {status === "unlocked" && (
              <>
                {onVerifyIntegrity && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={verifying || busy}
                    onClick={onVerifyIntegrity}
                    className="h-8 text-xs rounded-[9999px]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${verifying ? "animate-spin" : ""}`} />
                    Verify Disk
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={handleReconcile}
                  className="h-8 text-xs rounded-[9999px]"
                >
                  Sync
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setShowLinkDialog(true)}
                  className="h-8 text-xs rounded-[9999px]"
                >
                  <HardDrive className="h-3.5 w-3.5 mr-1.5" /> Change Folder
                </Button>

                {documents.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      exportVaultManifestJson(documents, vaultMeta?.label);
                      toast.success("Exported document backup list");
                    }}
                    className="h-8 text-xs rounded-[9999px]"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Backup List
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await disconnectVault();
                    toast.success("Unlinked folder from this browser (files remain safely on disk)");
                  }}
                  title="Unlink folder from browser"
                  className="h-8 w-8 p-0 text-[#77736C] hover:text-[#B45D14] rounded-full"
                >
                  <Unlink className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-bold flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[#B45D14] shrink-0" />
              <span>Link Storage Folder</span>
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#6B665F]">
              Choose a dedicated folder on this computer (for example, D:\Pathway CRM Documents). Actual files stay strictly on this computer.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLinkSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[12.5px] font-medium text-[#33312E]">Computer Label</Label>
              <Input
                value={deviceLabel}
                onChange={(e) => setDeviceLabel(e.target.value)}
                placeholder="e.g. Office Computer"
                required
                className="rounded-[12px] h-10 text-[13.5px]"
              />
              <p className="text-[11.5px] text-[#77736C]">
                Shown on mobile so staff know which computer holds the student files.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLinkDialog(false)}
                className="rounded-full text-[13px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#E99445] hover:bg-[#DF8633] text-white rounded-full text-[13px] font-semibold"
              >
                {busy ? "Opening Folder Picker..." : "Choose Folder"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
