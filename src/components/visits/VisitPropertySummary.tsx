import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Bath,
  Bed,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Square,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ImageLightbox } from '@/components/properties/detail/ImageLightbox';
import { PropertyDetailMap } from '@/components/maps/PropertyDetailMap';
import { formatArea, formatCurrency, formatListingPrice } from '@/utils/format';
import { propertyPath } from '@/utils/propertyPath';
import { publicLocationLabel, sanitizePublicDescription } from '@/utils/publicLocation';

export type VisitSummaryProperty = {
  id: string;
  slug?: string | null;
  title: string;
  neighborhood?: string | null;
  city?: string | null;
  images?: unknown;
  listing_type?: string | null;
  price?: number | string | null;
  rent_monthly?: number | string | null;
  property_type?: string | null;
  area?: number | string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  parking?: number | null;
  admin_fee?: number | string | null;
  monthly_costs?: number | string | null;
  floor?: number | null;
  total_floors?: number | null;
  year_built?: number | null;
  strata?: number | null;
  features?: string[] | null;
  virtual_tour?: string | null;
  coordinates?: { lat: number; lng: number } | null;
};

function imageUrls(images: unknown): string[] {
  const list = Array.isArray(images) ? images : [];
  const urls: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) urls.push(item.trim());
    else if (item && typeof item === 'object') {
      const record = item as { url?: unknown; src?: unknown };
      if (typeof record.url === 'string' && record.url.trim()) urls.push(record.url.trim());
      else if (typeof record.src === 'string' && record.src.trim()) urls.push(record.src.trim());
    }
  }
  return urls;
}

function presentNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function Spec({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2">
      <span className="mt-0.5 text-primary">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-semibold leading-snug">{value}</p>
      </div>
    </div>
  );
}

export function VisitPropertySummary({ property }: { property: VisitSummaryProperty }) {
  const { t } = useTranslation();
  const images = imageUrls(property.images);
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const locationLabel = publicLocationLabel(property);
  const amenities = (property.features || [])
    .map((feature) => sanitizePublicDescription(feature))
    .filter(Boolean);
  const listingPath = propertyPath(property);
  const virtualTour = isHttpUrl(property.virtual_tour) ? property.virtual_tour : null;
  const viewHref = virtualTour || listingPath;
  const viewIsExternal = Boolean(virtualTour);
  const typeKey = property.property_type
    ? `properties.types.${property.property_type}`
    : '';
  const typeLabel = property.property_type
    ? t(typeKey, { defaultValue: property.property_type })
    : null;
  const adminFee = presentNumber(property.admin_fee) ?? presentNumber(property.monthly_costs);
  const parking = presentNumber(property.parking);
  const bedrooms = presentNumber(property.bedrooms);
  const bathrooms = presentNumber(property.bathrooms);
  const areaLabel = formatArea(property.area);
  const floor = presentNumber(property.floor);
  const totalFloors = presentNumber(property.total_floors);
  const yearBuilt = presentNumber(property.year_built);
  const strata = presentNumber(property.strata);

  const specs: Array<{ icon: React.ReactNode; label: string; value: string }> = [];
  if (typeLabel) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.type'),
      value: typeLabel,
    });
  }
  if (property.listing_type) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.listingType'),
      value: t(`properties.listingTypes.${property.listing_type}`, {
        defaultValue: property.listing_type,
      }),
    });
  }
  if (areaLabel) {
    specs.push({
      icon: <Square className="h-4 w-4" />,
      label: t('properties.area'),
      value: areaLabel,
    });
  }
  if (bedrooms != null) {
    specs.push({
      icon: <Bed className="h-4 w-4" />,
      label: t('properties.bedrooms'),
      value: String(bedrooms),
    });
  }
  if (bathrooms != null) {
    specs.push({
      icon: <Bath className="h-4 w-4" />,
      label: t('properties.bathrooms'),
      value: String(bathrooms),
    });
  }
  if (parking != null) {
    specs.push({
      icon: <Car className="h-4 w-4" />,
      label: t('properties.parking'),
      value: String(parking),
    });
  }
  if (adminFee != null) {
    specs.push({
      icon: <Wallet className="h-4 w-4" />,
      label: t('visitRegistration.sheet.adminFee'),
      value: formatCurrency(adminFee),
    });
  }
  if (floor != null) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.floor'),
      value: totalFloors != null ? `${floor} / ${totalFloors}` : String(floor),
    });
  } else if (totalFloors != null) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.floors'),
      value: String(totalFloors),
    });
  }
  if (yearBuilt != null) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.yearBuilt'),
      value: String(yearBuilt),
    });
  }
  if (strata != null) {
    specs.push({
      icon: <Building2 className="h-4 w-4" />,
      label: t('visitRegistration.sheet.strata'),
      value: String(strata),
    });
  }

  return (
    <div className="space-y-4" data-testid="visit-property-summary">
      <Card className="overflow-hidden">
        {images.length > 0 ? (
          <div className="relative">
            <button
              type="button"
              className="block w-full"
              onClick={() => setLightbox(true)}
              aria-label={t('visitRegistration.galleryOpen')}
            >
              <img
                src={images[index]}
                alt={property.title}
                className="h-52 w-full object-cover sm:h-72"
              />
            </button>
            {images.length > 1 && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/85 hover:bg-white"
                  onClick={() => setIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))}
                  aria-label={t('properties.previousImage')}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/85 hover:bg-white"
                  onClick={() => setIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))}
                  aria-label={t('properties.nextImage')}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <div className="absolute bottom-2 right-2 rounded bg-black/55 px-2 py-0.5 text-xs text-white">
                  {index + 1} / {images.length}
                </div>
              </>
            )}
            {images.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto bg-muted/40 p-2">
                {images.map((image, imageIndex) => (
                  <button
                    key={`${image}-${imageIndex}`}
                    type="button"
                    onClick={() => setIndex(imageIndex)}
                    className={`h-12 w-12 shrink-0 overflow-hidden rounded border-2 ${
                      imageIndex === index ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img src={image} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center bg-muted text-sm text-muted-foreground">
            {t('visitRegistration.noPhotos')}
          </div>
        )}
        <div className="space-y-3 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold leading-snug text-foreground">{property.title}</h2>
            <p className="mt-1 text-xl font-bold text-primary">{formatListingPrice(property)}</p>
            {locationLabel && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" />
                {locationLabel}
              </p>
            )}
          </div>
          {amenities.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">{t('properties.amenities')}</h3>
              <div className="flex flex-wrap gap-1.5">
                {amenities.map((amenity) => (
                  <Badge key={amenity} variant="secondary">
                    {amenity}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {specs.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">{t('visitRegistration.sheet.title')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {specs.map((spec) => (
                  <Spec key={`${spec.label}-${spec.value}`} {...spec} />
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {viewIsExternal ? (
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <a href={viewHref} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  {t('visitRegistration.viewTour')}
                </a>
              </Button>
            ) : (
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to={listingPath}>{t('visitRegistration.viewListing')}</Link>
              </Button>
            )}
            {viewIsExternal && (
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to={listingPath}>{t('visitRegistration.viewListing')}</Link>
              </Button>
            )}
          </div>
        </div>
      </Card>

      <PropertyDetailMap
        propertyId={property.id}
        title={property.title}
        neighborhood={property.neighborhood || undefined}
        city={property.city || undefined}
        coordinates={property.coordinates}
      />

      {images.length > 0 && (
        <ImageLightbox
          images={images}
          isOpen={lightbox}
          initialIndex={index}
          onClose={() => setLightbox(false)}
          propertyTitle={property.title}
        />
      )}
    </div>
  );
}
