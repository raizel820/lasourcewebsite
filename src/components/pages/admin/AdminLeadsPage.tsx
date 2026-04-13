'use client';

import { useState, useEffect, useCallback } from 'react';
import { Trash2, Loader2, Eye, Mail, Phone, Building, FileText, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { getLocalizedValue } from '@/lib/helpers';

const ADMIN_HEADERS = { Authorization: 'Bearer admin-token' };

interface LeadItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string;
  subject: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  machine: { id: string; name: string; slug: string } | null;
}

interface ServiceInquiryItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  serviceId: string;
  service: { id: string; title: string; formType: string } | null;
  pdfUrl: string | null;
  pdfName: string | null;
  itemsList: string | null;
  generalDescription: string | null;
  totalCapacity: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

interface ParsedItem {
  name: string;
  quantity?: string;
  brand?: string;
  specs?: string;
}

const STATUS_OPTIONS = ['new', 'contacted', 'qualified', 'closed'] as const;

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  new: 'default',
  contacted: 'secondary',
  qualified: 'outline',
  closed: 'secondary',
};

export function AdminLeadsPage() {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [inquiries, setInquiries] = useState<ServiceInquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingInq, setLoadingInq] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [inqStatusFilter, setInqStatusFilter] = useState<string>('all');
  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);
  const [selectedInquiry, setSelectedInquiry] = useState<ServiceInquiryItem | null>(null);
  const [deleteItem, setDeleteItem] = useState<{ type: 'lead' | 'inquiry'; id: string; name: string } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  const filteredLeads = leads.filter(item => {
    if (statusFilter && statusFilter !== 'all' && item.status !== statusFilter) return false;
    return true;
  });

  const filteredInquiries = inquiries.filter(item => {
    if (inqStatusFilter && inqStatusFilter !== 'all' && item.status !== inqStatusFilter) return false;
    return true;
  });

  const fetchLeads = useCallback(async () => {
    try {
      const res = await fetch('/api/leads?limit=100', { headers: ADMIN_HEADERS });
      if (res.ok) {
        const data = await res.json();
        setLeads(data.data || []);
      }
    } catch {
      toast.error('Failed to fetch leads');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchInquiries = useCallback(async () => {
    try {
      const res = await fetch('/api/service-inquiries?limit=100', { headers: ADMIN_HEADERS });
      if (res.ok) {
        const data = await res.json();
        setInquiries(data.data || []);
      }
    } catch {
      toast.error('Failed to fetch service inquiries');
    } finally {
      setLoadingInq(false);
    }
  }, []);

  useEffect(() => { fetchLeads(); fetchInquiries(); }, [fetchLeads, fetchInquiries]);

  const handleLeadStatusChange = async (leadId: string, newStatus: string) => {
    setUpdatingStatus(leadId);
    try {
      const res = await fetch('/api/leads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
        body: JSON.stringify({ id: leadId, status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Status updated to ${newStatus}`);
        fetchLeads();
      } else {
        toast.error('Failed to update status');
      }
    } catch {
      toast.error('An error occurred');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleInquiryStatusChange = async (inquiryId: string, newStatus: string) => {
    setUpdatingStatus(inquiryId);
    try {
      const res = await fetch(`/api/service-inquiries/${inquiryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Status updated to ${newStatus}`);
        fetchInquiries();
      } else {
        toast.error('Failed to update status');
      }
    } catch {
      toast.error('An error occurred');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleInquiryNotes = async (inquiryId: string, notes: string) => {
    try {
      const res = await fetch(`/api/service-inquiries/${inquiryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        toast.success('Notes saved');
        fetchInquiries();
      }
    } catch {
      toast.error('Failed to save notes');
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    try {
      const endpoint = deleteItem.type === 'lead'
        ? `/api/leads`
        : `/api/service-inquiries/${deleteItem.id}`;

      const method = deleteItem.type === 'lead' ? 'PUT' : 'DELETE';
      const body = deleteItem.type === 'lead'
        ? JSON.stringify({ id: deleteItem.id, status: 'deleted' })
        : undefined;

      const res = await fetch(endpoint, {
        method,
        headers: deleteItem.type === 'lead'
          ? { 'Content-Type': 'application/json', ...ADMIN_HEADERS }
          : ADMIN_HEADERS,
        ...(body && { body }),
      });

      if (res.ok) {
        toast.success(`${deleteItem.type === 'lead' ? 'Lead' : 'Inquiry'} deleted`);
        if (deleteItem.type === 'lead') fetchLeads();
        else fetchInquiries();
      } else {
        toast.error('Failed to delete');
      }
    } catch {
      toast.error('An error occurred');
    }
    setDeleteItem(null);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Leads & Inquiries</h1>
          <p className="text-muted-foreground">Manage contact form submissions and service requests</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline">{leads.length} Contact Leads</Badge>
          <Badge variant="outline">{inquiries.length} Service Inquiries</Badge>
        </div>
      </div>

      <Tabs defaultValue="inquiries">
        <TabsList>
          <TabsTrigger value="leads" className="gap-2">
            <Mail className="h-4 w-4" />
            Contact Leads
            {leads.length > 0 && <Badge variant="secondary" className="ml-1">{leads.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="inquiries" className="gap-2">
            <Wrench className="h-4 w-4" />
            Service Inquiries
            {inquiries.length > 0 && <Badge variant="secondary" className="ml-1">{inquiries.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* Contact Leads Tab */}
        <TabsContent value="leads" className="mt-4 space-y-4">
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground">Filter:</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="border rounded-lg">
              <ScrollArea className="max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLeads.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          No leads found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredLeads.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell className="font-medium">{lead.name}</TableCell>
                          <TableCell className="max-w-[150px] truncate">{lead.email || '-'}</TableCell>
                          <TableCell className="max-w-[120px] truncate">{lead.phone || '-'}</TableCell>
                          <TableCell className="max-w-[150px] truncate">
                            {lead.subject || lead.message.slice(0, 40) + '...'}
                          </TableCell>
                          <TableCell className="text-sm whitespace-nowrap">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            {updatingStatus === lead.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Select
                                value={lead.status}
                                onValueChange={(v) => handleLeadStatusChange(lead.id, v)}
                              >
                                <SelectTrigger className="w-28 h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map((s) => (
                                    <SelectItem key={s} value={s}>
                                      {s.charAt(0).toUpperCase() + s.slice(1)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button size="sm" variant="ghost" onClick={() => setSelectedLead(lead)} className="cursor-pointer">
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setDeleteItem({ type: 'lead', id: lead.id, name: lead.name })} className="cursor-pointer text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          )}
        </TabsContent>

        {/* Service Inquiries Tab */}
        <TabsContent value="inquiries" className="mt-4 space-y-4">
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground">Filter:</Label>
            <Select value={inqStatusFilter} onValueChange={setInqStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loadingInq ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="border rounded-lg">
              <ScrollArea className="max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInquiries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          No service inquiries found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredInquiries.map((inq) => {
                        const serviceTitle = inq.service
                          ? getLocalizedValue(inq.service.title, 'fr')
                          : 'Unknown';
                        const parsedItems = tryParseItems(inq.itemsList);
                        const itemCount = parsedItems.length;
                        return (
                          <TableRow key={inq.id}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                {inq.name}
                                {inq.status === 'new' && (
                                  <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[120px] truncate">{inq.company || '-'}</TableCell>
                            <TableCell className="max-w-[150px] truncate">{serviceTitle}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px]">
                                {inq.service?.formType === 'import' ? 'Import'
                                  : inq.service?.formType === 'maintenance' ? 'Maintenance'
                                  : 'General'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="text-[10px]">
                                {itemCount} {itemCount === 1 ? 'item' : 'items'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm whitespace-nowrap">
                              {new Date(inq.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              {updatingStatus === inq.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Select
                                  value={inq.status}
                                  onValueChange={(v) => handleInquiryStatusChange(inq.id, v)}
                                >
                                  <SelectTrigger className="w-28 h-8">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {STATUS_OPTIONS.map((s) => (
                                      <SelectItem key={s} value={s}>
                                        {s.charAt(0).toUpperCase() + s.slice(1)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button size="sm" variant="ghost" onClick={() => setSelectedInquiry(inq)} className="cursor-pointer">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setDeleteItem({ type: 'inquiry', id: inq.id, name: inq.name })} className="cursor-pointer text-destructive hover:text-destructive">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Lead Detail Dialog */}
      <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Lead Details</DialogTitle>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">{selectedLead.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant={STATUS_COLORS[selectedLead.status] || 'secondary'}>
                    {selectedLead.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{selectedLead.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{selectedLead.phone || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Company</p>
                  <p className="font-medium">{selectedLead.company || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">{new Date(selectedLead.createdAt).toLocaleString()}</p>
                </div>
              </div>

              {selectedLead.subject && (
                <div>
                  <p className="text-sm text-muted-foreground">Subject</p>
                  <p className="font-medium">{selectedLead.subject}</p>
                </div>
              )}

              <Separator />

              <div>
                <p className="text-sm text-muted-foreground">Message</p>
                <div className="mt-1 rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
                  {selectedLead.message}
                </div>
              </div>

              {selectedLead.notes && (
                <div>
                  <p className="text-sm text-muted-foreground">Notes</p>
                  <p className="text-sm">{selectedLead.notes}</p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Select
                  value={selectedLead.status}
                  onValueChange={(v) => {
                    handleLeadStatusChange(selectedLead.id, v);
                    setSelectedLead({ ...selectedLead, status: v });
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Service Inquiry Detail Dialog */}
      <Dialog open={!!selectedInquiry} onOpenChange={() => setSelectedInquiry(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Service Inquiry Details</DialogTitle>
          </DialogHeader>
          {selectedInquiry && (
            <div className="space-y-4">
              {/* Customer Info */}
              <div>
                <h4 className="text-sm font-semibold mb-2">Customer Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Name</p>
                    <p className="font-medium">{selectedInquiry.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Status</p>
                    <Badge variant={STATUS_COLORS[selectedInquiry.status] || 'secondary'}>
                      {selectedInquiry.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium">{selectedInquiry.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Phone</p>
                    <p className="font-medium">{selectedInquiry.phone || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Company</p>
                    <p className="font-medium">{selectedInquiry.company || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Submitted</p>
                    <p className="font-medium">{new Date(selectedInquiry.createdAt).toLocaleString()}</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Service Info */}
              <div>
                <h4 className="text-sm font-semibold mb-2">Service Details</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Service</p>
                    <p className="font-medium">
                      {selectedInquiry.service
                        ? getLocalizedValue(selectedInquiry.service.title, 'fr')
                        : 'Unknown'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Form Type</p>
                    <Badge variant="outline">
                      {selectedInquiry.service?.formType === 'import' ? 'Import'
                        : selectedInquiry.service?.formType === 'maintenance' ? 'Maintenance'
                        : 'General'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* PDF */}
              {selectedInquiry.pdfUrl && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Attached PDF</p>
                    <a
                      href={selectedInquiry.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      {selectedInquiry.pdfName || 'View PDF'}
                    </a>
                  </div>
                </>
              )}

              {/* Items List (the customer's requested items) */}
              {selectedInquiry.itemsList && (
                <>
                  <Separator />
                  <div>
                    <h4 className="text-sm font-semibold mb-2">
                      {selectedInquiry.service?.formType === 'import'
                        ? 'Items to Import'
                        : selectedInquiry.service?.formType === 'maintenance'
                          ? 'Items to Maintain'
                          : 'Requested Items'}
                    </h4>
                    <div className="space-y-2">
                      {tryParseItems(selectedInquiry.itemsList).map((item, i) => (
                        <div key={i} className="rounded-md border p-3 bg-muted/30 space-y-1">
                          <div className="flex items-center justify-between">
                            <p className="font-medium text-sm">{item.name}</p>
                            {item.quantity && (
                              <Badge variant="secondary" className="text-[10px]">
                                Qty: {item.quantity}
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {item.brand && (
                              <span><strong>Brand:</strong> {item.brand}</span>
                            )}
                            {item.specs && (
                              <span><strong>Specs:</strong> {item.specs}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Additional Details */}
              {(selectedInquiry.generalDescription || selectedInquiry.totalCapacity) && (
                <>
                  <Separator />
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Additional Details</h4>
                    <div className="space-y-3">
                      {selectedInquiry.totalCapacity && (
                        <div>
                          <p className="text-sm text-muted-foreground">Desired Capacity</p>
                          <p className="text-sm">{selectedInquiry.totalCapacity}</p>
                        </div>
                      )}
                      {selectedInquiry.generalDescription && (
                        <div>
                          <p className="text-sm text-muted-foreground">Additional Notes</p>
                          <div className="mt-1 rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
                            {selectedInquiry.generalDescription}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Notes */}
              {selectedInquiry.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground">Admin Notes</p>
                    <p className="text-sm">{selectedInquiry.notes}</p>
                  </div>
                </>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t">
                <div className="flex-1 mr-4">
                  <Label className="text-sm text-muted-foreground">Admin Notes</Label>
                  <Textarea
                    value={selectedInquiry.notes || ''}
                    onChange={(e) => {
                      setSelectedInquiry({ ...selectedInquiry, notes: e.target.value });
                    }}
                    placeholder="Add internal notes..."
                    rows={2}
                    className="mt-1"
                  />
                </div>
                <div className="flex flex-col gap-2 shrink-0 pt-5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleInquiryNotes(selectedInquiry.id, selectedInquiry.notes || '')}
                    className="cursor-pointer"
                  >
                    Save Notes
                  </Button>
                  <Select
                    value={selectedInquiry.status}
                    onValueChange={(v) => {
                      handleInquiryStatusChange(selectedInquiry.id, v);
                      setSelectedInquiry({ ...selectedInquiry, status: v });
                    }}
                  >
                    <SelectTrigger className="w-32 h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteItem} onOpenChange={() => setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteItem?.type === 'lead' ? 'Lead' : 'Inquiry'}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this {deleteItem?.type || 'item'} from {deleteItem?.name || ''}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="cursor-pointer bg-destructive text-white hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function tryParseItems(itemsList: string | null): ParsedItem[] {
  if (!itemsList) return [];
  try {
    const parsed = JSON.parse(itemsList);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}
