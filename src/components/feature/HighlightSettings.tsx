import { readHighlightColor, readTheme, readUiStyle } from "@/services/people/profile";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { HighlightPicker } from "@/components/layout/HighlightPicker";
import { ThemePicker } from "@/components/layout/ThemePicker";
import { StylePicker } from "@/components/layout/StylePicker";

export const APPEARANCE_SETTINGS_CARD = {
  title: "Appearance",
  description: "Light or dark theme, flat or soft style, and your highlight colour.",
} as const;

export async function HighlightSettings({ userId, settingsHref }: { userId: string; settingsHref: string }) {
  const [theme, uiStyle, highlight] = await Promise.all([
    readTheme(userId),
    readUiStyle(userId),
    readHighlightColor(userId),
  ]);

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[{ label: "Settings", href: settingsHref }, { label: APPEARANCE_SETTINGS_CARD.title }]}
          />
        }
        title={APPEARANCE_SETTINGS_CARD.title}
        description="Only changes how the app looks for you."
      />
      <Card>
        <CardHeader title="Theme" className="border-b border-border" />
        <CardBody>
          <ThemePicker initial={theme} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Style" className="border-b border-border" />
        <CardBody>
          <StylePicker initial={uiStyle} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Highlight Colour" className="border-b border-border" />
        <CardBody>
          <HighlightPicker initial={highlight} />
        </CardBody>
      </Card>
    </>
  );
}
