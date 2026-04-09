import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Admin auth helper
function isAdmin(req: NextRequest): boolean {
  const auth = req.headers.get('authorization');
  return auth === 'Bearer admin-token';
}

// GET /api/service-inquiries/[id] - Get single inquiry (admin)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isAdmin(_req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const inquiry = await db.serviceInquiry.findUnique({
      where: { id },
      include: { service: true },
    });

    if (!inquiry) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    return NextResponse.json({ data: inquiry });
  } catch (error) {
    console.error('Error fetching service inquiry:', error);
    return NextResponse.json({ error: 'Failed to fetch service inquiry' }, { status: 500 });
  }
}

// PUT /api/service-inquiries/[id] - Update inquiry (admin)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isAdmin(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    const existing = await db.serviceInquiry.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    const inquiry = await db.serviceInquiry.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: body.status }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
      include: { service: true },
    });

    return NextResponse.json({ data: inquiry });
  } catch (error) {
    console.error('Error updating service inquiry:', error);
    return NextResponse.json({ error: 'Failed to update service inquiry' }, { status: 500 });
  }
}

// DELETE /api/service-inquiries/[id] - Delete inquiry (admin)
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isAdmin(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await db.serviceInquiry.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    await db.serviceInquiry.delete({ where: { id } });

    return NextResponse.json({ message: 'Service inquiry deleted successfully' });
  } catch (error) {
    console.error('Error deleting service inquiry:', error);
    return NextResponse.json({ error: 'Failed to delete service inquiry' }, { status: 500 });
  }
}
