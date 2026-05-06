import { SiteSettings } from "../models/SiteSettings";

export type SiteSettingsPayload = {
  nigerianFreeProgramEnabled: boolean;
};

export async function getSiteSettings(): Promise<SiteSettingsPayload> {
  const settings = await SiteSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default", nigerianFreeProgramEnabled: true } },
    { upsert: true, new: true }
  );

  return {
    nigerianFreeProgramEnabled: settings.nigerianFreeProgramEnabled,
  };
}

export async function updateSiteSettings(updates: Partial<SiteSettingsPayload>) {
  const settings = await SiteSettings.findOneAndUpdate(
    { key: "default" },
    {
      $set: updates,
      $setOnInsert: { key: "default" },
    },
    { upsert: true, new: true }
  );

  return {
    nigerianFreeProgramEnabled: settings.nigerianFreeProgramEnabled,
  };
}
