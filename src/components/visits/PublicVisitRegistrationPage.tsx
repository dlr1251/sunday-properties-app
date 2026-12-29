import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BRAND_LOGO, BRAND_NAME } from '@/constants/brand';
import { supabase } from '@/lib/supabase';
import {
  PUBLIC_PROPERTY_SELECT,
  mapPublicProperty,
} from '@/lib/propertyPrivacy';
import { applyPropertyKeyFilter, propertyKeyRedirectPath, propertyPath } from '@/utils/propertyPath';
import { PublicVisitRegistrationForm } from './PublicVisitRegistrationForm';
import { VisitPropertySummary, type VisitSummaryProperty } from './VisitPropertySummary';

export function PublicVisitRegistrationPage() {
  const { t } = useTranslation();
  const { propertyId = '' } = useParams();
  const navigate = useNavigate();
  const [property, setProperty] = useState<VisitSummaryProperty | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const redirectTo = propertyKeyRedirectPath(propertyId, '/visita');
    if (redirectTo) {
      navigate(`${redirectTo}${window.location.search}`, { replace: true });
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const query = applyPropertyKeyFilter(
        supabase.from('properties').select(PUBLIC_PROPERTY_SELECT),
        propertyId,
      );
      const { data, error } = await query.eq('status', 'published').maybeSingle();
      if (cancelled) return;
      if (error || !data) {
        setProperty(null);
        setLoading(false);
        return;
      }
      setProperty(mapPublicProperty(data) as VisitSummaryProperty);
      setLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [propertyId, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <AlertCircle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">{t('visitRegistration.notFoundTitle')}</h1>
        <p className="mt-2 text-muted-foreground">{t('visitRegistration.notFoundBody')}</p>
        <Button asChild className="mt-6">
          <Link to="/properties">{t('visitRegistration.backToListings')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-background">
      <div className="bg-brand-hero">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <img
            src={BRAND_LOGO.white}
            alt={BRAND_NAME}
            className="mb-4 h-10 w-auto sm:h-12"
          />
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="-ml-2 mb-3 text-white/90 hover:bg-white/10 hover:text-white"
          >
            <Link to={propertyPath(property)}>
              <ArrowLeft className="h-4 w-4" />
              {t('visitRegistration.backToProperty')}
            </Link>
          </Button>
          <h1 className="font-display text-3xl font-semibold text-white sm:text-4xl">
            {t('visitRegistration.pageTitle')}
          </h1>
          <p className="mt-2 text-lg text-white/90">{property.title}</p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
          <VisitPropertySummary property={property} />
          <Card className="p-4 sm:p-6 lg:sticky lg:top-24">
            <p className="mb-6 text-base leading-relaxed text-muted-foreground">
              {t('visitRegistration.intro')}
            </p>
            <PublicVisitRegistrationForm propertyId={property.id} propertyTitle={property.title} />
          </Card>
        </div>
      </div>
    </div>
  );
}
