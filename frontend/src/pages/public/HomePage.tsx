import { useEffect, useState } from 'react';
import { publicApi } from '../../api/publicApi';
import { extractApiError } from '../../api/client';
import type { HomeData, SkillGroup } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { Hero } from '../../components/home/Hero';
import {
  ApproachStageSection,
  CoreScrollytellingSection,
  FaqSection,
  ManifestoSection,
  PrecisionBentoSection,
  StackPlaygroundSection,
  TelemetryAchieveSection,
} from '../../components/home/AboutMeSections';
import { WorkSection } from '../../components/home/WorkSection';
import { intro } from '../../content/me';

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [skills, setSkills] = useState<SkillGroup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    setError(null);
    publicApi
      .getHome()
      .then(setData)
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    publicApi
      .getProfile()
      .then((profile) => setSkills(profile.skills))
      .catch(() => {});
  }, []);

  return (
    <div className="w-full">
      <PageMeta title="Home" description={data?.profile.headline || intro} />

      {/* 1. Optical Teal/Cyan Precision Hero with 3D BW.lab Sculpture */}
      <Hero name={data?.profile.name || 'BW'} />

      {/* 2. Blur-to-Sharp Optical Focus Manifesto (Weekends signature) */}
      <ManifestoSection />

      {/* 3. 4-Column Viewfinder Stage + Continuous Rolling Ruler (iCore signature) */}
      <ApproachStageSection />

      {/* 4. 3-Tone Staggered Hardware Bento (iCore signature) */}
      <PrecisionBentoSection />

      {/* 5. Deep Dark Split Scrollytelling + Cyan Progress Bar (Soijeong strength) */}
      <CoreScrollytellingSection competencies={data?.profile.coreCompetencies ?? []} />

      {/* 6. Featured Projects + Cleanroom IT Lab / Now Tabs */}
      <WorkSection data={data} loading={loading} error={error} onRetry={load} />

      {/* 7. Giant Background Type Behind Telemetry KPI Cards (Weekends signature) */}
      <TelemetryAchieveSection />

      {/* 8. Interactive Draggable Tech Stack Playground (Weekends tactile vibe) */}
      <StackPlaygroundSection skills={skills} />

      {/* 9. Dark 3D Dotted Globe + Neon-Cyan Fade Glass FAQ Stage (iCore signature) */}
      <FaqSection dark />
    </div>
  );
}
