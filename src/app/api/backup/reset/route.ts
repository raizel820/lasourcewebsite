import { NextRequest, NextResponse } from 'next/server';
import { join } from 'path';
import { existsSync, readdirSync, statSync, rmSync, mkdirSync, writeFileSync } from 'fs';

// Admin auth
function isAdmin(req: NextRequest): boolean {
  return req.headers.get('authorization') === 'Bearer admin-token';
}

function deleteDirRecursive(dirPath: string) {
  if (!existsSync(dirPath)) return;
  const entries = readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      deleteDirRecursive(fullPath);
    } else {
      rmSync(fullPath);
    }
  }
  rmSync(dirPath);
}

// POST /api/backup/reset — Reset app data (database + uploaded files)
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const resetFiles = body.resetFiles !== false; // default true

    const projectRoot = process.cwd();
    const dbPath = join(projectRoot, 'db', 'custom.db');
    const uploadsDir = join(projectRoot, 'public', 'uploads');
    const results: Record<string, string> = {};

    // Reset database: overwrite with a fresh empty copy
    if (existsSync(dbPath)) {
      try {
        rmSync(dbPath);
        // Create fresh empty SQLite db
        writeFileSync(dbPath, Buffer.alloc(0));
        results.database = 'Database file removed and recreated (empty)';
      } catch (err) {
        console.error('Failed to reset database:', err);
        return NextResponse.json(
          { error: 'Failed to reset database' },
          { status: 500 }
        );
      }
    } else {
      results.database = 'No database file found';
    }

    // Reset uploaded files
    if (resetFiles && existsSync(uploadsDir)) {
      try {
        deleteDirRecursive(uploadsDir);
        mkdirSync(uploadsDir, { recursive: true });
        results.files = 'All uploaded files removed';
      } catch (err) {
        console.error('Failed to reset files:', err);
        results.files = 'Partial: some files could not be removed';
      }
    } else if (resetFiles) {
      results.files = 'No uploads directory found';
    }

    return NextResponse.json({
      success: true,
      message: 'App reset completed. Please reinitialize the database schema.',
      details: results,
    });
  } catch (error) {
    console.error('Reset error:', error);
    return NextResponse.json({ error: 'Failed to reset app' }, { status: 500 });
  }
}
