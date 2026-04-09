'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowLeft, CheckCircle, Upload, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useAppStore } from '@/lib/store';
import { getTranslations } from '@/lib/i18n';
import { getLocalizedValue } from '@/lib/helpers';
import { cn } from '@/lib/utils';

interface ServiceItem {
  id: string;
  title: string;
  description: string;
  icon: string | null;
  formType: string;
}

interface MachineItem {
  id: string;
  name: string;
  slug: string;
}

interface ProductionLineItem {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export function ServiceFormPage() {
  const { locale, currentSlug, setCurrentPage } = useAppStore();
  const t = getTranslations(locale);
  const sf = t.serviceForm;

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [machines, setMachines] = useState<MachineItem[]>([]);
  const [productionLines, setProductionLines] = useState<ProductionLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Form state
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [productionLineId, setProductionLineId] = useState('');
  const [productionLineDesc, setProductionLineDesc] = useState('');
  const [selectedMachineIds, setSelectedMachineIds] = useState<string[]>([]);
  const [generalDescription, setGeneralDescription] = useState('');
  const [totalCapacity, setTotalCapacity] = useState('');

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [servicesRes, machinesRes, plRes] = await Promise.all([
          fetch('/api/services?status=published'),
          fetch('/api/machines?status=published&limit=100'),
          fetch('/api/production-lines?status=published&limit=50'),
        ]);

        if (servicesRes.ok) {
          const data = await servicesRes.json();
          setServices(data.data || []);
          // Auto-select service from slug
          if (currentSlug && data.data) {
            const found = data.data.find((s: ServiceItem) => s.id === currentSlug);
            if (found) setSelectedServiceId(found.id);
          }
        }
        if (machinesRes.ok) {
          const data = await machinesRes.json();
          setMachines(data.data || []);
        }
        if (plRes.ok) {
          const data = await plRes.json();
          setProductionLines(data.data || []);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [currentSlug]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId),
    [services, selectedServiceId]
  );

  const formType = selectedService?.formType || 'general';

  const toggleMachine = useCallback((machineId: string) => {
    setSelectedMachineIds((prev) =>
      prev.includes(machineId)
        ? prev.filter((id) => id !== machineId)
        : [...prev, machineId]
    );
  }, []);

  const handlePdfChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error(sf.errorFile);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error(sf.errorFile);
      return;
    }

    setPdfFile(file);
    setPdfName(file.name);
    setPdfUrl(null); // will be uploaded on submit
    setErrors((prev) => ({ ...prev, pdf: '' }));
  }, [sf.errorFile]);

  const removePdf = useCallback(() => {
    setPdfFile(null);
    setPdfName(null);
    setPdfUrl(null);
  }, []);

  const uploadPdf = useCallback(async (): Promise<string | null> => {
    if (!pdfFile) return pdfUrl;
    try {
      const formData = new FormData();
      formData.append('file', pdfFile);
      formData.append('folder', 'service-inquiries');
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        return data.url;
      }
      return null;
    } catch {
      return null;
    }
  }, [pdfFile, pdfUrl]);

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = sf.errorName;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = sf.errorEmail;
    if (!selectedServiceId) newErrors.service = sf.errorService;
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, email, selectedServiceId, sf]);

  const handleSubmit = useCallback(async () => {
    if (!validate()) return;

    setSubmitting(true);
    try {
      const uploadedUrl = await uploadPdf();

      const machinesList = selectedMachineIds.length > 0
        ? JSON.stringify(
            selectedMachineIds
              .map((id) => {
                const m = machines.find((mc) => mc.id === id);
                return m ? { id: m.id, name: m.name } : null;
              })
              .filter(Boolean)
          )
        : null;

      const selectedPL = productionLines.find((pl) => pl.id === productionLineId);

      const body = {
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        serviceId: selectedServiceId,
        pdfUrl: uploadedUrl || null,
        pdfName: pdfName || null,
        productionLineId: productionLineId || null,
        productionLineName: selectedPL ? selectedPL.name : null,
        productionLineCapacity: productionLineDesc || null,
        machinesList,
        generalDescription: generalDescription.trim() || null,
        totalCapacity: totalCapacity.trim() || null,
      };

      const res = await fetch('/api/service-inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setSubmitted(true);
        toast.success(sf.success);
      } else {
        toast.error('Failed to submit request');
      }
    } catch {
      toast.error('An error occurred');
    } finally {
      setSubmitting(false);
    }
  }, [validate, uploadPdf, selectedMachineIds, machines, productionLines, productionLineId, productionLineDesc, name, email, phone, company, selectedServiceId, pdfName, generalDescription, totalCapacity, sf]);

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Skeleton className="h-10 w-48 mb-4" />
        <Skeleton className="h-5 w-80 mb-8" />
        <Card>
          <CardContent className="p-6 space-y-6">
            <Skeleton className="h-10 w-full" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-32" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-lg text-center">
        <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-6" />
        <h1 className="text-2xl font-bold mb-3">{sf.success.split('!')[0]}!</h1>
        <p className="text-muted-foreground mb-8">{sf.success.split('!').slice(1).join('!').trim()}</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="outline"
            onClick={() => {
              setSubmitted(false);
              setName('');
              setEmail('');
              setPhone('');
              setCompany('');
              setSelectedServiceId('');
              setPdfFile(null);
              setPdfUrl(null);
              setPdfName(null);
              setProductionLineId('');
              setProductionLineDesc('');
              setSelectedMachineIds([]);
              setGeneralDescription('');
              setTotalCapacity('');
            }}
            className="cursor-pointer"
          >
            {sf.newRequest}
          </Button>
          <Button onClick={() => setCurrentPage('home')} className="cursor-pointer">
            {sf.backHome}
          </Button>
        </div>
      </div>
    );
  }

  const selectedPL = productionLines.find((pl) => pl.id === productionLineId);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      {/* Header */}
      <div className="mb-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentPage('home')}
          className="mb-4 cursor-pointer -ml-2"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {sf.backHome}
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">{sf.title}</h1>
        <p className="text-muted-foreground mt-2">{sf.subtitle}</p>
      </div>

      {/* Service Selection */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{sf.serviceDetails}</CardTitle>
        </CardHeader>
        <CardContent>
          <Select
            value={selectedServiceId}
            onValueChange={setSelectedServiceId}
          >
            <SelectTrigger className={cn(errors.service && 'border-destructive')}>
              <SelectValue placeholder={sf.selectService} />
            </SelectTrigger>
            <SelectContent>
              {services.map((svc) => (
                <SelectItem key={svc.id} value={svc.id}>
                  <span className="flex items-center gap-2">
                    {getLocalizedValue(svc.title, locale)}
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 ml-1">
                      {svc.formType === 'import' ? sf.typeImport
                        : svc.formType === 'maintenance' ? sf.typeMaintenance
                        : sf.typeGeneral}
                    </Badge>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.service && (
            <p className="text-sm text-destructive mt-1">{errors.service}</p>
          )}
        </CardContent>
      </Card>

      {/* Customer Info */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{sf.customerInfo}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="name">{sf.fullName} *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: '' })); }}
              placeholder={sf.fullName}
              className={cn(errors.name && 'border-destructive')}
            />
            {errors.name && (
              <p className="text-sm text-destructive mt-1">{errors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="email">{sf.emailAddress}</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: '' })); }}
                placeholder={sf.emailAddress}
                className={cn(errors.email && 'border-destructive')}
              />
              {errors.email && (
                <p className="text-sm text-destructive mt-1">{errors.email}</p>
              )}
            </div>
            <div>
              <Label htmlFor="phone">{sf.phoneNumber}</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={sf.phoneNumber}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="company">{sf.companyName}</Label>
            <Input
              id="company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={sf.companyName}
            />
          </div>
        </CardContent>
      </Card>

      {/* PDF Upload */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{sf.uploadPdf}</CardTitle>
        </CardHeader>
        <CardContent>
          {pdfName ? (
            <div className="flex items-center gap-3 p-3 bg-muted rounded-md">
              <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
              <span className="text-sm flex-1 truncate">{pdfName}</span>
              <Button variant="ghost" size="sm" onClick={removePdf} className="cursor-pointer text-muted-foreground hover:text-destructive shrink-0">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div>
              <label className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <span className="text-sm font-medium">{sf.uploadPdf}</span>
                <span className="text-xs text-muted-foreground mt-1">{sf.uploadPdfHint}</span>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handlePdfChange}
                  className="hidden"
                />
              </label>
              {errors.pdf && (
                <p className="text-sm text-destructive mt-2">{errors.pdf}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dynamic fields based on formType */}
      {(formType === 'import' || formType === 'maintenance') && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {formType === 'import' ? sf.importFields : sf.maintenanceFields}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Production Line Select */}
            {formType === 'import' && (
              <div>
                <Label>{sf.productionLine}</Label>
                <Select value={productionLineId} onValueChange={setProductionLineId}>
                  <SelectTrigger>
                    <SelectValue placeholder={sf.selectProductionLine} />
                  </SelectTrigger>
                  <SelectContent>
                    {productionLines.map((pl) => (
                      <SelectItem key={pl.id} value={pl.id}>
                        {getLocalizedValue(pl.name, locale)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Description & Capacity (import) */}
            {formType === 'import' && (
              <div>
                <Label>{sf.productionLineDesc}</Label>
                <Textarea
                  value={productionLineDesc}
                  onChange={(e) => setProductionLineDesc(e.target.value)}
                  placeholder={sf.productionLineDescPlaceholder}
                  rows={3}
                />
              </div>
            )}

            {/* Machines Multi-select */}
            <div>
              <Label className="mb-3 block">{sf.listMachines}</Label>
              <div className="max-h-48 overflow-y-auto rounded-md border p-3 space-y-2 custom-scrollbar">
                {machines.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{sf.noFile}</p>
                ) : (
                  machines.map((machine) => (
                    <label
                      key={machine.id}
                      className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedMachineIds.includes(machine.id)}
                        onCheckedChange={() => toggleMachine(machine.id)}
                      />
                      <span className="text-sm">{getLocalizedValue(machine.name, locale)}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* General Description */}
            <div>
              <Label>{formType === 'maintenance' ? sf.maintenanceDescOptional : sf.generalDescription}</Label>
              <Textarea
                value={generalDescription}
                onChange={(e) => setGeneralDescription(e.target.value)}
                placeholder={sf.generalDescriptionPlaceholder}
                rows={4}
              />
            </div>

            {/* Total Capacity (import only) */}
            {formType === 'import' && (
              <div>
                <Label htmlFor="capacity">{sf.totalCapacity}</Label>
                <Input
                  id="capacity"
                  value={totalCapacity}
                  onChange={(e) => setTotalCapacity(e.target.value)}
                  placeholder={sf.totalCapacityPlaceholder}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Submit */}
      <Button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full cursor-pointer"
        size="lg"
      >
        {submitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {sf.submitting}
          </>
        ) : (
          sf.submit
        )}
      </Button>
    </div>
  );
}
