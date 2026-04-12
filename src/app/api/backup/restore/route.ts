import { NextRequest, NextResponse } from 'next/server';
import AdmZip from 'adm-zip';
import { join } from 'path';
import { mkdirSync, writeFileSync } from 'fs';

// Admin auth
function isAdmin(req: NextRequest): boolean {
  return req.headers.get('authorization') === 'Bearer admin-token';
}

// POST /api/backup/restore — Upload ZIP and restore data + files
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('backup') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No backup file provided' }, { status: 400 });
    }

    if (!file.name.endsWith('.zip')) {
      return NextResponse.json({ error: 'File must be a .zip archive' }, { status: 400 });
    }

    // Size limit: 500MB
    if (file.size > 500 * 1024 * 1024) {
      return NextResponse.json({ error: 'Backup file too large (max 500MB)' }, { status: 400 });
    }

    const projectRoot = process.cwd();
    const buffer = Buffer.from(await file.arrayBuffer());
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();

    let dbRestored = false;
    let filesRestored = 0;
    const restoredPaths: string[] = [];

    for (const entry of entries) {
      if (entry.isDirectory) continue;

      const entryPath = entry.entryName;

      // Restore database
      if (entryPath === 'database/custom.db') {
        const targetDbPath = join(projectRoot, 'db', 'custom.db');
        try {
          writeFileSync(targetDbPath, entry.getData());
          dbRestored = true;
          restoredPaths.push(entryPath);
        } catch (err) {
          console.error('Failed to restore database:', err);
          return NextResponse.json(
            { error: 'Failed to restore database file' },
            { status: 500 }
          );
        }
        continue;
      }

      // Restore upload files (files under public/)
      if (entryPath.startsWith('public/')) {
        const relativePath = entryPath.replace('public/', '');
        const targetPath = join(projectRoot, 'public', relativePath);
        const targetDir = targetPath.substring(0, targetPath.lastIndexOf('/'));

        try {
          mkdirSync(targetDir, { recursive: true });
          writeFileSync(targetPath, entry.getData());
          filesRestored++;
          restoredPaths.push(relativePath);
        } catch (err) {
          console.error(`Failed to restore file ${entryPath}:`, err);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Backup restored successfully',
      dbRestored,
      filesRestored,
      totalEntries: entries.length,
    });
  } catch (error) {
    console.error('Restore error:', error);
    return NextResponse.json({ error: 'Failed to restore backup' }, { status: 500 });
  }
}
