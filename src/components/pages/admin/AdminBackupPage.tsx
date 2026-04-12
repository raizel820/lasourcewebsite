'use client';

import { useState, useCallback, useRef } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Loader2,
  Database,
  HardDrive,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const ADMIN_HEADERS = { Authorization: 'Bearer admin-token' };

export function AdminBackupPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // States
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [lastResult, setLastResult] = useState<{
    type: 'download' | 'restore' | 'reset';
    success: boolean;
    message: string;
    details?: Record<string, string>;
  } | null>(null);

  // ---- DOWNLOAD BACKUP ----
  const handleDownload = useCallback(async () => {
    setDownloading(true);
    setLastResult(null);
    try {
      const res = await fetch('/api/backup', {
        headers: ADMIN_HEADERS,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create backup');
      }

      // Get filename from Content-Disposition header
      const disposition = res.headers.get('content-disposition') || '';
      const filenameMatch = disposition.match(/filename="(.+?)"/);
      const filename = filenameMatch ? filenameMatch[1] : `lasource-backup-${Date.now()}.zip`;

      // Download the file
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setLastResult({
        type: 'download',
        success: true,
        message: `Backup downloaded: ${filename}`,
      });
      toast.success('Backup downloaded successfully!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Download failed';
      setLastResult({ type: 'download', success: false, message });
      toast.error(message);
    } finally {
      setDownloading(false);
    }
  }, []);

  // ---- RESTORE BACKUP ----
  const handleRestore = useCallback(async () => {
    if (!selectedFile) {
      toast.error('Please select a backup file first');
      return;
    }

    setRestoring(true);
    setLastResult(null);
    try {
      const formData = new FormData();
      formData.append('backup', selectedFile);

      const res = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Restore failed');
      }

      setLastResult({
        type: 'restore',
        success: true,
        message: data.message || 'Backup restored successfully!',
        details: {
          Database: data.dbRestored ? 'Restored' : 'Not found in backup',
          Files: `${data.filesRestored || 0} files restored`,
          'Total entries': String(data.totalEntries || 0),
        },
      });

      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      toast.success('Backup restored! Restart the app for database changes to take effect.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Restore failed';
      setLastResult({ type: 'restore', success: false, message });
      toast.error(message);
    } finally {
      setRestoring(false);
    }
  }, [selectedFile]);

  // ---- RESET APP ----
  const handleReset = useCallback(async (resetFiles: boolean) => {
    setResetting(true);
    setLastResult(null);
    try {
      const res = await fetch('/api/backup/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
        body: JSON.stringify({ resetFiles }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Reset failed');
      }

      setLastResult({
        type: 'reset',
        success: true,
        message: data.message || 'App reset completed!',
        details: data.details,
      });

      toast.success('App has been reset. You may need to re-run database setup.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Reset failed';
      setLastResult({ type: 'reset', success: false, message });
      toast.error(message);
    } finally {
      setResetting(false);
    }
  }, []);

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Backup & Restore</h1>
        <p className="text-muted-foreground mt-1">
          Create full backups, restore from backup files, or reset the application.
        </p>
      </div>

      {/* Result Banner */}
      {lastResult && (
        <div
          className={`flex items-start gap-3 p-4 rounded-lg border ${
            lastResult.success
              ? 'bg-green-50 border-green-200 text-green-800 dark:bg-green-950 dark:border-green-800 dark:text-green-200'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200'
          }`}
        >
          {lastResult.success ? (
            <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 mt-0.5 shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm">{lastResult.message}</p>
            {lastResult.details && (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {Object.entries(lastResult.details).map(([key, val]) => (
                  <div key={key} className="text-xs bg-white/50 dark:bg-black/20 rounded px-2 py-1">
                    <span className="font-medium">{key}:</span> {val}
                  </div>
                ))}
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLastResult(null)}
            className="shrink-0 cursor-pointer"
          >
            Dismiss
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ---- DOWNLOAD BACKUP ---- */}
        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Download Backup</CardTitle>
                <CardDescription>Create a full backup of your app</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                <span>SQLite Database</span>
              </div>
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4" />
                <span>All uploaded files</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground bg-muted rounded-md p-3">
              Creates a .zip file containing the complete database and all uploaded images, PDFs,
              and documents. Use this file to restore the app on any server.
            </p>
            <Button
              onClick={handleDownload}
              disabled={downloading}
              className="w-full cursor-pointer"
              size="lg"
            >
              {downloading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Backup...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Download Full Backup (.zip)
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* ---- RESTORE BACKUP ---- */}
        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg">Restore Backup</CardTitle>
                <CardDescription>Restore from a backup file</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border-2 border-dashed rounded-lg p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              {selectedFile ? (
                <div className="flex items-center gap-3">
                  <FileArchive className="h-8 w-8 text-amber-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="cursor-pointer shrink-0"
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-center cursor-pointer"
                >
                  <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium">Click to select backup file</p>
                  <p className="text-xs text-muted-foreground mt-1">.zip files only (max 500 MB)</p>
                </button>
              )}
            </div>

            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/50 rounded-md p-3">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-500" />
              <span>
                Restoring will <strong>overwrite</strong> the current database and uploaded files.
                This action cannot be undone. The app should be restarted after restore.
              </span>
            </div>

            <Button
              onClick={handleRestore}
              disabled={restoring || !selectedFile}
              className="w-full cursor-pointer"
              size="lg"
              variant="outline"
            >
              {restoring ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Restoring Backup...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Restore from Backup
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ---- RESET APP ---- */}
      <Card className="border-2 border-red-200 dark:border-red-900">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-lg text-red-600 dark:text-red-400">Reset Application</CardTitle>
              <CardDescription>
                Erase all data and start fresh
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This will <strong>permanently delete</strong> all data from the database and optionally
            remove all uploaded files. This cannot be undone. Make sure to download a backup first!
          </p>

          <div className="flex flex-wrap gap-3">
            {/* Reset data only */}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={resetting}
                  variant="destructive"
                  className="cursor-pointer"
                  size="lg"
                >
                  {resetting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="mr-2 h-4 w-4" />
                  )}
                  Reset Database Only
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                    Reset Database?
                  </AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-2">
                      <p>
                        This will <strong>delete all data</strong> from the database including:
                      </p>
                      <ul className="list-disc list-inside text-sm space-y-1 ml-2">
                        <li>All machines, production lines, and categories</li>
                        <li>All news posts, projects, and services</li>
                        <li>All partners, FAQs, and leads</li>
                        <li>All service inquiries</li>
                        <li>Site settings</li>
                      </ul>
                      <p className="font-semibold text-red-600 dark:text-red-400">
                        Uploaded files (images, PDFs) will NOT be deleted.
                      </p>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => handleReset(false)}
                    className="cursor-pointer bg-destructive text-white hover:bg-destructive/90"
                  >
                    Yes, Reset Database
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            {/* Full reset */}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={resetting}
                  variant="destructive"
                  className="cursor-pointer"
                  size="lg"
                >
                  {resetting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="mr-2 h-4 w-4" />
                  )}
                  Full Reset (Data + Files)
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                    Full Application Reset?
                  </AlertDialogTitle>
                  <AlertDialogDescription asChild>
                    <div className="space-y-2">
                      <p>
                        This will <strong>permanently delete everything</strong>:
                      </p>
                      <ul className="list-disc list-inside text-sm space-y-1 ml-2">
                        <li>All database data (machines, news, leads, settings, etc.)</li>
                        <li>All uploaded files (images, PDFs, documents)</li>
                        <li>Everything in the uploads folder</li>
                      </ul>
                      <p className="font-bold text-red-600 dark:text-red-400 text-base">
                        This action CANNOT be undone!
                      </p>
                    </div>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => handleReset(true)}
                    className="cursor-pointer bg-destructive text-white hover:bg-destructive/90"
                  >
                    Yes, Reset Everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">How It Works</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <Badge variant="outline" className="text-xs">1</Badge>
                Download
              </div>
              <p className="text-muted-foreground text-xs">
                Creates a .zip archive with the database and all uploaded files.
                The file is named with a timestamp for easy identification.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <Badge variant="outline" className="text-xs">2</Badge>
                Store Safely
              </div>
              <p className="text-muted-foreground text-xs">
                Keep the backup file in a safe location. You can store multiple
                backups with different timestamps.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <Badge variant="outline" className="text-xs">3</Badge>
                Restore Anytime
              </div>
              <p className="text-muted-foreground text-xs">
                Upload any backup .zip file to restore the app to that exact state.
                Database and files will be replaced.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
