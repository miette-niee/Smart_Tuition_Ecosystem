import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { MaterialGrid } from "@/components/feature/MaterialGrid";
import type { getClassMaterialsForStudent } from "@/services/queries/student";

export function ClassMaterials({
  materials,
}: {
  materials: Awaited<ReturnType<typeof getClassMaterialsForStudent>>;
}) {
  return (
    <Card>
      <CardHeader title="Uploaded Materials" description="Added by your tutor." />
      <CardBody>
        {materials.length === 0 ? (
          <EmptyState
            title="Nothing Here Yet"
            description="Materials your tutor adds for this class appear here."
          />
        ) : (
          <MaterialGrid materials={materials} />
        )}
      </CardBody>
    </Card>
  );
}
