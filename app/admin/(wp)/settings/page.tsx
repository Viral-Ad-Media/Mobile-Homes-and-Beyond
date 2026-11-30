import { requireUser } from "@/lib/auth";
import { getSettings, siteInfo } from "@/lib/content";
import SettingsForm from "../../_components/SettingsForm";

export const metadata = { title: "General Settings" };

export default async function General() {
  await requireUser("manage_options");
  return (
    <div className="wrap">
      <h1>General Settings</h1>
      <SettingsForm tab="general" s={await getSettings()} siteUrl={siteInfo.url} />
    </div>
  );
}
