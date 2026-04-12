import { NextRequest, NextResponse } from 'next/server';
import archiver from 'archiver';
import { readdir, stat } from 'fs/promises';
import { createReadStream, existsSync } from 'fs';
import { join } from 'path';

// Admin auth
function isAdmin(req: NextRequest): boolean {
  return req.headers.get('authorization') === 'Bearer admin-token';
}

// GET /api/backup — Download full backup as ZIP (DB + uploads)
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const projectRoot = process.cwd();
  const dbPath = join(projectRoot, 'db', 'custom.db');
  const uploadsDir = join(projectRoot, 'public', 'uploads');

  // Verify database exists
  if (!existsSync(dbPath)) {
    return NextResponse.json({ error: 'Database file not found' }, { status: 500 });
  }

  // Collect all upload files recursively
  const filesToBackup: Array<{ absolute: string; relative: string }> = [];

  async function collectFiles(dir: string, base: string) {
    if (!existsSync(dir)) return;
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        const relPath = join(base, entry.name);
        if (entry.isDirectory()) {
          await collectFiles(fullPath, relPath);
        } else {
          filesToBackup.push({ absolute: fullPath, relative: relPath });
        }
      }
    } catch {
      // skip if directory not accessible
    }
  }

  await collectFiles(uploadsDir, 'uploads');

  // Create ZIP in memory
  const chunks: Buffer[] = [];
  const archive = archiver('zip', { zlib: { level: 9 } });

  return new Promise<Response>((resolve) => {
    archive.on('data', (chunk: Buffer) => chunks.push(chunk));
    archive.on('end', () => {
      const zipBuffer = Buffer.concat(chunks);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = `lasource-backup-${timestamp}.zip`;

      resolve(
        new NextResponse(zipBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Content-Length': String(zipBuffer.length),
          },
        })
      );
    });

    archive.on('error', (err) => {
      console.error('Backup error:', err);
      resolve(
        NextResponse.json({ error: 'Failed to create backup' }, { status: 500 })
      );
    });

    // Add database file
    stat(dbPath)
      .then((s) => {
        archive.append(createReadStream(dbPath), {
          name: 'database/custom.db',
          size: s.size,
        });
      })
      .catch(() => {
        // fallback
        archive.file(dbPath, { name: 'database/custom.db' });
      });

    // Add all upload files
    for (const file of filesToBackup) {
      archive.file(file.absolute, { name: `public/${file.relative}` });
    }

    // Add a manifest with backup info
    archive.append(
      JSON.stringify(
        {
          version: 1,
          timestamp: new Date().toISOString(),
          app: 'LA SOURCE MACHIEN',
          filesCount: filesToBackup.length,
          fileNames: filesToBackup.map((f) => f.relative),
        },
        null,
        2
      ),
      { name: 'backup-manifest.json' }
    );

    archive.finalize();
  });
}
