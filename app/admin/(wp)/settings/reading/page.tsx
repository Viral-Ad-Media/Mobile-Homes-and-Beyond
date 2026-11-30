import { requireUser } from "@/lib/auth";
import { getSettings, siteInfo } from "@/lib/content";
import SettingsForm from "../../../_components/SettingsForm";

export const metadata = { title: "Reading Settings" };

export default async function Reading() {
  await requireUser("manage_options");
  return (
    <div className="wrap">
      <h1>Reading Settings</h1>
      <SettingsForm tab="reading" s={await getSettings()} siteUrl={siteInfo.url} />
    </div>
  );
}
