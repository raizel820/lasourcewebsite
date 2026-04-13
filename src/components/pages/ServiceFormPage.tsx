'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowLeft, CheckCircle, Upload, X, Loader2, Plus, Trash2 } from 'lucide-react';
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

interface CustomerItem {
  id: string;
  name: string;
  quantity: string;
  brand: string;
  specs: string;
}

export function ServiceFormPage() {
  const { locale, currentSlug, setCurrentPage } = useAppStore();
  const t = getTranslations(locale);
  const sf = t.serviceForm;

  const [services, setServices] = useState<ServiceItem[]>([]);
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
  const [customerItems, setCustomerItems] = useState<CustomerItem[]>([]);
  const [generalDescription, setGeneralDescription] = useState('');
  const [totalCapacity, setTotalCapacity] = useState('');

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch services
  useEffect(() => {
    const fetchData = async () => {
      try {
        const servicesRes = await fetch('/api/services?status=published');
        if (servicesRes.ok) {
          const data = await servicesRes.json();
          setServices(data.data || []);
          // Auto-select service from slug
          if (currentSlug && data.data) {
            const found = data.data.find((s: ServiceItem) => s.id === currentSlug);
            if (found) setSelectedServiceId(found.id);
          }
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

  // Dynamic item list management
  const addCustomerItem = useCallback(() => {
    setCustomerItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}`, name: '', quantity: '', brand: '', specs: '' },
    ]);
  }, []);

  const removeCustomerItem = useCallback((itemId: string) => {
    setCustomerItems((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const updateCustomerItem = useCallback(
    (itemId: string, field: keyof CustomerItem, value: string) => {
      setCustomerItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const handlePdfChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setPdfUrl(null);
      setErrors((prev) => ({ ...prev, pdf: '' }));
    },
    [sf.errorFile]
  );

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
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      newErrors.email = sf.errorEmail;
    if (!selectedServiceId) newErrors.service = sf.errorService;
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, email, selectedServiceId, sf]);

  const handleSubmit = useCallback(async () => {
    if (!validate()) return;

    setSubmitting(true);
    try {
      const uploadedUrl = await uploadPdf();

      // Build items list — only include items that have at least a name
      const validItems = customerItems
        .filter((item) => item.name.trim())
        .map((item) => ({
          name: item.name.trim(),
          quantity: item.quantity.trim() || undefined,
          brand: item.brand.trim() || undefined,
          specs: item.specs.trim() || undefined,
        }));

      const body = {
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        serviceId: selectedServiceId,
        pdfUrl: uploadedUrl || null,
        pdfName: pdfName || null,
        itemsList: validItems.length > 0 ? JSON.stringify(validItems) : null,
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
  }, [
    validate,
    uploadPdf,
    customerItems,
    name,
    email,
    phone,
    company,
    selectedServiceId,
    pdfName,
    generalDescription,
    totalCapacity,
    sf,
  ]);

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
        <p className="text-muted-foreground mb-8">
          {sf.success.split('!').slice(1).join('!').trim()}
        </p>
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
              setCustomerItems([]);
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

  const isImportOrMaintenance = formType === 'import' || formType === 'maintenance';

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
                      {svc.formType === 'import'
                        ? sf.typeImport
                        : svc.formType === 'maintenance'
                          ? sf.typeMaintenance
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
              onChange={(e) => {
                setName(e.target.value);
                setErrors((p) => ({ ...p, name: '' }));
              }}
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
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: '' }));
                }}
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

      {/* Dynamic fields based on formType: Import / Maintenance — customer lists their own items */}
      {isImportOrMaintenance && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {formType === 'import' ? sf.importFields : sf.maintenanceFields}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {formType === 'import' ? sf.importSubtitle : sf.maintenanceSubtitle}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Items List */}
            <div>
              <Label className="mb-3 block">
                {formType === 'import' ? sf.importFields : sf.maintenanceFields}
              </Label>

              {customerItems.length === 0 ? (
                <div className="text-center py-6 border-2 border-dashed rounded-lg">
                  <p className="text-sm text-muted-foreground mb-3">{sf.noItems}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCustomerItem}
                    className="cursor-pointer"
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    {sf.addItem}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {customerItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="border rounded-lg p-4 bg-muted/30 space-y-3 relative"
                    >
                      {/* Item header with index and remove */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">
                          #{index + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeCustomerItem(item.id)}
                          className="cursor-pointer text-muted-foreground hover:text-destructive h-7 w-7 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      {/* Item Name */}
                      <div>
                        <Label className="text-xs text-muted-foreground">
                          {sf.itemName} *
                        </Label>
                        <Input
                          value={item.name}
                          onChange={(e) =>
                            updateCustomerItem(item.id, 'name', e.target.value)
                          }
                          placeholder={sf.itemNamePlaceholder}
                          className="mt-1"
                        />
                      </div>

                      {/* Quantity + Brand row */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-muted-foreground">
                            {sf.itemQuantity}
                          </Label>
                          <Input
                            value={item.quantity}
                            onChange={(e) =>
                              updateCustomerItem(item.id, 'quantity', e.target.value)
                            }
                            placeholder={sf.itemQuantityPlaceholder}
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">
                            {sf.itemBrand}
                          </Label>
                          <Input
                            value={item.brand}
                            onChange={(e) =>
                              updateCustomerItem(item.id, 'brand', e.target.value)
                            }
                            placeholder={sf.itemBrandPlaceholder}
                            className="mt-1"
                          />
                        </div>
                      </div>

                      {/* Specifications */}
                      <div>
                        <Label className="text-xs text-muted-foreground">
                          {sf.itemSpecs}
                        </Label>
                        <Input
                          value={item.specs}
                          onChange={(e) =>
                            updateCustomerItem(item.id, 'specs', e.target.value)
                          }
                          placeholder={sf.itemSpecsPlaceholder}
                          className="mt-1"
                        />
                      </div>
                    </div>
                  ))}

                  {/* Add another item button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCustomerItem}
                    className="cursor-pointer w-full border-dashed"
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    {sf.addItem}
                  </Button>
                </div>
              )}
            </div>

            {/* Desired Capacity (import only) */}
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

            {/* Additional Notes */}
            <div>
              <Label>
                {formType === 'maintenance'
                  ? sf.maintenanceDescOptional
                  : sf.generalDescription}
              </Label>
              <Textarea
                value={generalDescription}
                onChange={(e) => setGeneralDescription(e.target.value)}
                placeholder={sf.generalDescriptionPlaceholder}
                rows={4}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* General form — simple description */}
      {formType === 'general' && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{sf.generalDescription}</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={generalDescription}
              onChange={(e) => setGeneralDescription(e.target.value)}
              placeholder={sf.generalDescriptionPlaceholder}
              rows={5}
            />
          </CardContent>
        </Card>
      )}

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
              <Button
                variant="ghost"
                size="sm"
                onClick={removePdf}
                className="cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div>
              <label className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <span className="text-sm font-medium">{sf.uploadPdf}</span>
                <span className="text-xs text-muted-foreground mt-1">
                  {sf.uploadPdfHint}
                </span>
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
