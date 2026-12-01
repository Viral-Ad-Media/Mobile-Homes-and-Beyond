import { requireUser } from "@/lib/auth";
import { getWidgets } from "@/lib/content";
import WidgetsEditor from "../../_components/WidgetsEditor";

export const metadata = { title: "Widgets" };

export default async function Widgets() {
  await requireUser("edit_theme_options");
  return (
    <div className="wrap">
      <h1>Widgets</h1>
      <WidgetsEditor initial={await getWidgets("footer")} />
    </div>
  );
}
