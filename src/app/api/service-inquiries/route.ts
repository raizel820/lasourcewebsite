import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Admin auth helper
function isAdmin(req: NextRequest): boolean {
  const auth = req.headers.get('authorization');
  return auth === 'Bearer admin-token';
}

// GET /api/service-inquiries - List inquiries (admin auth required)
export async function GET(req: NextRequest) {
  try {
    if (!isAdmin(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: Record<string, unknown> = {};
    if (status && status !== 'all') {
      where.status = status;
    }

    const [data, total] = await Promise.all([
      db.serviceInquiry.findMany({
        where,
        include: { service: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.serviceInquiry.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      pageTotal: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Error fetching service inquiries:', error);
    return NextResponse.json({ error: 'Failed to fetch service inquiries' }, { status: 500 });
  }
}

// POST /api/service-inquiries - Create inquiry (public)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      email,
      phone,
      company,
      serviceId,
      pdfUrl,
      pdfName,
      productionLineId,
      productionLineName,
      productionLineCapacity,
      machinesList,
      generalDescription,
      totalCapacity,
    } = body;

    if (!name || !serviceId) {
      return NextResponse.json({ error: 'Name and serviceId are required' }, { status: 400 });
    }

    const inquiry = await db.serviceInquiry.create({
      data: {
        name,
        email: email || null,
        phone: phone || null,
        company: company || null,
        serviceId,
        pdfUrl: pdfUrl || null,
        pdfName: pdfName || null,
        productionLineId: productionLineId || null,
        productionLineName: productionLineName || null,
        productionLineCapacity: productionLineCapacity || null,
        machinesList: machinesList || null,
        generalDescription: generalDescription || null,
        totalCapacity: totalCapacity || null,
      },
      include: { service: true },
    });

    return NextResponse.json({ data: inquiry }, { status: 201 });
  } catch (error) {
    console.error('Error creating service inquiry:', error);
    return NextResponse.json({ error: 'Failed to create service inquiry' }, { status: 500 });
  }
}
