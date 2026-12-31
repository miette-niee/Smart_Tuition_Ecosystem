import { Role } from "@prisma/client";
import { requireRole } from "@/middleware/auth/guards";
import { readSidebarOrder } from "@/services/people/profile";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { NAV_BY_ROLE } from "@/components/layout/nav";
import { SidebarOrderEditor } from "@/components/feature/SidebarOrderEditor";
import { getHiddenNavHrefs } from "@/services/queries/roleNav";

export default async function StudentSidebarOrderPage() {
  const user = await requireRole(Role.STUDENT);

  const [savedOrder, hiddenHrefs] = await Promise.all([
    readSidebarOrder(user.id),
    getHiddenNavHrefs(Role.STUDENT),
  ]);

  const defaultItems = NAV_BY_ROLE[Role.STUDENT].filter(
    (item) => !hiddenHrefs.includes(item.href),
  );
  const items =
    savedOrder.length > 0
      ? [
          ...savedOrder
            .map((href) => defaultItems.find((item) => item.href === href))
            .filter((item): item is (typeof defaultItems)[number] => !!item),
          ...defaultItems.filter((item) => !savedOrder.includes(item.href)),
        ]
      : defaultItems;

  return (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            items={[
              { label: "Settings", href: "/student/settings" },
              { label: "Sidebar Order" },
            ]}
          />
        }
        title="Sidebar Order"
        description="Personal preference for how your side menu is arranged."
      />

      <Card>
        <CardHeader
          title="Order"
          description="Drag an item to reorder it. Saves your own order — nobody else's menu changes."
        />
        <CardBody>
          <SidebarOrderEditor items={items.map(({ href, label }) => ({ href, label }))} />
        </CardBody>
      </Card>
    </>
  );
}
